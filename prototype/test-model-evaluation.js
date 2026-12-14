'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { analyzeModel, modelConfig, validate, prompt } = require('./model-analyzer');
const { summarize } = require('./compare-analyzers');
const pair = { download: 'A source passage.', backup: 'A copied source passage.' };
const valid = { relation: 'same', identity: 'possible_match', confidence: 'high', explanation: 'The passage corresponds.', downloadEvidence: ['source passage'], backupEvidence: ['source passage'] };
const completed = result => ({ ok: true, json: async () => ({ status: 'completed', id: 'mock-id', model: 'mock-only', output: [{ content: [{ type: 'output_text', text: JSON.stringify(result) }] }] }) });
test('adapter sends only note text; evidence-grounded structured result is returned', async () => {
  let sent;
  const result = await analyzeModel({ ...pair, id: 'secret-answer-id', expected: 'different_note' }, { apiKey: 'mock-key', model: 'mock-only', fetch: async (url, options) => {
    sent = JSON.parse(options.body);
    assert.equal(url, 'https://api.openai.com/v1/responses');
    return completed(valid);
  } });
  assert.deepEqual(JSON.parse(sent.input), pair);
  assert(!sent.input.includes('expected'));
  assert.equal(sent.store, false);
  assert.equal(sent.text.format.strict, true);
  assert(!Object.hasOwn(sent, 'tools'));
  assert.equal(result.identity, 'possible_match');
});
test('invented evidence and contradictory match decisions are rejected', () => {
  assert.throws(() => validate({ ...valid, downloadEvidence: ['invented quote'] }, pair), /Ungrounded/);
  assert.throws(() => validate({ ...valid, relation: 'different' }, pair), /Inconsistent/);
  assert.throws(() => validate({ ...valid, backupEvidence: [] }, pair), /Missing decision evidence/);
});
test('HTTP errors never echo server body or credentials', async () => {
  await assert.rejects(analyzeModel(pair, { apiKey:'mock-secret', model:'mock-only', fetch:async()=>({ok:false,status:401,json:async()=>({secret:'mock-secret'})}) }), error => error.message === 'Model request failed: HTTP 401');
});
test('refusals and incomplete responses stay errors, not safe abstentions', async () => {
  for (const body of [{status:'incomplete'}, {status:'completed',output:[{content:[{type:'refusal'}]}]}]) {
    await assert.rejects(analyzeModel(pair, {apiKey:'mock',model:'mock-only',fetch:async()=>({ok:true,json:async()=>body})}));
  }
});
test('429 diagnostics distinguish quota from throttling without storing raw messages', async () => {
  for (const code of ['insufficient_quota','rate_limit_exceeded','credit_balance_exhausted']) {
    await assert.rejects(analyzeModel(pair, {apiKey:'mock-secret',model:'mock-only',fetch:async()=>({ok:false,status:429,headers:{get:()=> '12'},json:async()=>({error:{code,type:'insufficient_quota',message:'mock-secret echoed by server'}})})}), error => {
      assert.equal(error.apiError.code, code);
      assert.equal(error.apiError.retryAfterSeconds,12);
      assert(!JSON.stringify(error).includes('mock-secret'));
      assert(!error.message.includes('mock-secret'));
      return true;
    });
  }
});
test('confident wrong matches use known negative denominator; unknown truth is separate', () => {
  const result = summarize([
    {id:'p03',relation:'same',identity:'possible_match',confidence:'high'},
    {id:'p13',relation:'same',identity:'different_note',confidence:'high'},
    {id:'p01',relation:'same',identity:'possible_match',confidence:'high'},
    {id:'p14',relation:'same',identity:'possible_match',confidence:'high'},
    {id:'p02',error:'invalid output'}
  ]);
  assert.deepEqual(result.highConfidenceWrongMatches, {numerator:1,denominator:2,rate:0.5});
  assert.deepEqual(result.errorsAmongHighConfidenceSuggestions, {numerator:1,denominator:2,rate:0.5});
  assert.equal(result.unsupportedHighConfidenceSuggestions,1);
  assert.equal(result.errors,1);
  assert.equal(result.identityAbstentions,0);
});
test('baseline confidence is unavailable and empty denominators have no fabricated zero rate', () => {
  const result = summarize([{id:'p01',relation:'unclear',identity:'unclear',confidence:null}]);
  assert.equal(result.highConfidenceWrongMatches,null);
  assert.equal(result.wrongMatchSuggestions.rate,null);
});
test('Ollama receives the frozen prompt and schema without an OpenAI credential', async () => {
  const result = await analyzeModel(pair,{provider:'ollama',model:'local-test',fetch:async(url,options)=>{
    assert.equal(url,'http://127.0.0.1:11434/api/chat');
    assert(!options.headers.Authorization);
    assert.equal(options.redirect,'error');
    const request=JSON.parse(options.body);
    assert.equal(request.stream,false);
    assert.equal(request.messages[0].content,prompt);
    assert.deepEqual(JSON.parse(request.messages[1].content),pair);
    assert.equal(request.format.additionalProperties,false);
    return {ok:true,json:async()=>({done:true,done_reason:'stop',model:'local-test',message:{content:JSON.stringify(valid)},prompt_eval_count:20,eval_count:40})};
  }});
  assert.equal(result.identity,'possible_match');
  assert.equal(result.provider,'ollama');
  assert.equal(result.usage.input_tokens,20);
});
test('local OpenAI-compatible servers use chat completions and structured output', async () => {
  const result = await analyzeModel(pair,{provider:'local-openai',model:'loaded-local-test',baseUrl:'http://localhost:1234/v1',fetch:async(url,options)=>{
    assert.equal(url,'http://localhost:1234/v1/chat/completions');
    assert(!options.headers.Authorization);
    const request=JSON.parse(options.body);
    assert.equal(request.messages[0].content,prompt);
    assert.equal(request.response_format.json_schema.strict,true);
    return {ok:true,json:async()=>({id:'mock-local',model:'loaded-local-test',choices:[{finish_reason:'stop',message:{content:JSON.stringify(valid)}}]})};
  }});
  assert.equal(result.provider,'local-openai');
});
test('local adapters reject remote URLs, credential URLs and cloud tags',()=>{
  for(const baseUrl of ['https://api.openai.com/v1','http://127.0.0.1.evil.test/v1','http://secret@localhost:1234/v1','http://localhost:1234/v1?key=secret']){
    assert.throws(()=>modelConfig({provider:'local-openai',model:'test',baseUrl}),/loopback/);
  }
  assert.throws(()=>modelConfig({provider:'ollama',model:'example:cloud'}),/cloud model tag/);
  assert.throws(()=>modelConfig({provider:'ollama',model:'example:8b-cloud'}),/cloud model tag/);
});
test('local adapters count malformed or truncated responses as errors',async()=>{
  for (const body of [{done:false},{done:true,done_reason:'length'},{done:true,message:{content:'not JSON'}},{done:true,message:{content:JSON.stringify({...valid,backupEvidence:['invented']})}}]) {
    await assert.rejects(analyzeModel(pair,{provider:'ollama',model:'local-test',fetch:async()=>({ok:true,json:async()=>body})}));
  }
  await assert.rejects(analyzeModel(pair,{provider:'local-openai',model:'local-test',fetch:async()=>({ok:true,json:async()=>({choices:[{finish_reason:'length',message:{content:JSON.stringify(valid)}}]})})}));
});
test('Gemini uses its own API key, frozen prompt, note-only input and JSON schema',async()=>{
  const result=await analyzeModel({...pair,expected:'different_note'},{provider:'gemini',model:'gemini-test',apiKey:'mock-gemini-key',fetch:async(url,options)=>{
    assert.equal(url,'https://generativelanguage.googleapis.com/v1beta/models/gemini-test:generateContent');
    assert(!url.includes('mock-gemini-key'));
    assert.equal(options.headers['x-goog-api-key'],'mock-gemini-key');
    assert(!options.headers.Authorization);
    const body=JSON.parse(options.body);
    assert.equal(body.systemInstruction.parts[0].text,prompt);
    assert.deepEqual(JSON.parse(body.contents[0].parts[0].text),pair);
    assert.equal(body.generationConfig.responseMimeType,'application/json');
    assert.equal(body.generationConfig.responseJsonSchema.additionalProperties,false);
    return {ok:true,json:async()=>({candidates:[{finishReason:'STOP',content:{parts:[{thought:true,text:'ignored private analysis'},{text:JSON.stringify(valid)}]}}],modelVersion:'gemini-test'})};
  }});
  assert.equal(result.provider,'gemini');
  assert.equal(result.identity,'possible_match');
  assert(!JSON.stringify(result).includes('ignored private analysis'));
});
test('Gemini rejects blocked, truncated and ungrounded outputs',async()=>{
  for (const body of [{promptFeedback:{blockReason:'SAFETY'}},{candidates:[{finishReason:'MAX_TOKENS'}]},{candidates:[{finishReason:'STOP',content:{parts:[{text:JSON.stringify({...valid,downloadEvidence:['invented']})}]}}]}]){
    await assert.rejects(analyzeModel(pair,{provider:'gemini',model:'gemini-test',apiKey:'mock-key',fetch:async()=>({ok:true,json:async()=>body})}));
  }
});
