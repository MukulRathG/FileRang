'use strict';
const fs = require('node:fs');
const path = require('node:path');
const prompt = fs.readFileSync(path.join(__dirname, 'model-prompt.txt'), 'utf8');
const promptV2 = fs.readFileSync(path.join(__dirname, 'model-prompt-v2.txt'), 'utf8');
const promptV3 = fs.readFileSync(path.join(__dirname, 'model-prompt-v3.txt'), 'utf8');
const { applyIdentityEvidenceCheck } = require('./identity-evidence');
const { evidenceSchema,applyExplicitIdentityCheck } = require('./explicit-identity-evidence');
const schema = { type: 'object', additionalProperties: false, properties: {
  relation: { type: 'string', enum: ['same','related','different','unclear'] },
  identity: { type: 'string', enum: ['possible_match','different_note','unclear'] },
  confidence: { type: 'string', enum: ['high','medium','low'] },
  explanation: { type: 'string' },
  downloadEvidence: { type: 'array', items: { type: 'string' } },
  backupEvidence: { type: 'array', items: { type: 'string' } }
}, required: ['relation','identity','confidence','explanation','downloadEvidence','backupEvidence'] };
function validate(result, pair, options = {}) {
  if (!result || typeof result !== 'object') throw new Error('Invalid model result');
  for (const name of ['relation','identity','confidence']) {
    if (!schema.properties[name].enum.includes(result[name])) throw new Error('Invalid model enum');
  }
  if (typeof result.explanation !== 'string' || !result.explanation.trim()) throw new Error('Missing explanation');
  for (const [key, source] of [['downloadEvidence',pair.download],['backupEvidence',pair.backup]]) {
    if (!Array.isArray(result[key]) || result[key].some(q => typeof q !== 'string' || !q.trim() || !source.includes(q))) throw new Error('Ungrounded evidence quote');
    const needsEvidence = options.allowMissingEvidence ? false : options.allowUnclearWithoutEvidence ? result.identity !== 'unclear' : result.relation !== 'unclear' || result.identity !== 'unclear';
    if (needsEvidence && !result[key].length) throw new Error('Missing decision evidence');
  }
  if (result.identity === 'possible_match' && result.relation !== 'same') throw new Error('Inconsistent match decision');
  return result;
}
async function apiError(response) {
  let body;
  try { body = await response.json(); } catch { body = null; }
  // Keep only known codes, never the raw message (which may echo credentials).
  const codes = new Set(['insufficient_quota','credit_balance_exhausted','organization_spend_limit_exceeded','project_spend_limit_exceeded','api_key_spend_limit_exceeded','organization_usage_limit_exceeded','rate_limit_exceeded','slow_down','invalid_api_key','model_not_found']);
  const types = new Set(['insufficient_quota','rate_limit_error','invalid_request_error','authentication_error','server_error','RESOURCE_EXHAUSTED','UNAUTHENTICATED','PERMISSION_DENIED','INVALID_ARGUMENT','NOT_FOUND','UNAVAILABLE']);
  const code = codes.has(body?.error?.code) ? body.error.code : null;
  const rawType = body?.error?.type || body?.error?.status;
  const type = types.has(rawType) ? rawType : null;
  const retry = response.headers?.get('retry-after');
  const retryAfterSeconds = retry && /^\d+(\.\d+)?$/.test(retry) ? Math.min(86400, Number(retry)) : null;
  const error = new Error(`Model request failed: HTTP ${response.status}${code ? ' ('+code+')' : ''}`);
  error.apiError = { status: response.status, code, type, retryAfterSeconds };
  return error;
}
function modelConfig(options = {}) {
  const provider = options.provider || process.env.MODEL_PROVIDER || 'openai';
  if (!['openai','gemini','ollama','local-openai'].includes(provider)) throw new Error('Unsupported model provider');
  const local = ['ollama','local-openai'].includes(provider);
  const model = options.model || (local ? process.env.LOCAL_LLM_MODEL : provider === 'gemini' ? process.env.GEMINI_MODEL : process.env.OPENAI_MODEL);
  if (provider === 'gemini') {
    if (!model || !/^(?:models\/)?gemini-[A-Za-z0-9._-]+$/.test(model)) throw new Error('Configure a valid GEMINI_MODEL.');
    return {provider,model,local:false,url:`https://generativelanguage.googleapis.com/v1beta/models/${model.replace(/^models\//,'')}:generateContent`};
  }
  if (!model) throw new Error(local ? 'Configure LOCAL_LLM_MODEL.' : 'Configure OPENAI_API_KEY and OPENAI_MODEL locally before the live run.');
  if (!local) return { provider, model, local: false, url: 'https://api.openai.com/v1/responses' };
  if (/(?:^|[-:])cloud$/i.test(model)) throw new Error('A cloud model tag is not a locally hosted model.');
  const url = new URL(options.baseUrl || process.env.LOCAL_LLM_URL || (provider === 'ollama' ? 'http://127.0.0.1:11434' : 'http://127.0.0.1:1234/v1'));
  if (!['http:','https:'].includes(url.protocol) || !['localhost','127.0.0.1','[::1]'].includes(url.hostname) || url.username || url.password || url.search || url.hash) throw new Error('Local model endpoint must be a loopback URL without credentials, query or fragment.');
  return { provider, model, local: true, url: url.href.replace(/\/$/,'') + (provider === 'ollama' ? '/api/chat' : '/chat/completions') };
}
async function analyzeModel(pair, options = {}) {
  const config = modelConfig(options);
  if (config.local) return analyzeLocal(pair, config, options);
  if (config.provider === 'gemini') return analyzeGemini(pair, config, options);
  const apiKey = options.apiKey || process.env.OPENAI_API_KEY;
  const model = options.model || process.env.OPENAI_MODEL;
  if (!apiKey || !model) throw new Error('Configure OPENAI_API_KEY and OPENAI_MODEL locally before the live run.');
  const send = options.fetch || globalThis.fetch;
  const started = Date.now();
  const response = await send('https://api.openai.com/v1/responses', {
    method: 'POST', signal: AbortSignal.timeout(60000), headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ model, store: false, instructions: prompt,
      input: JSON.stringify({ download: pair.download, backup: pair.backup }),
      max_output_tokens: 3000,
      text: { format: { type: 'json_schema', name: 'note_comparison', strict: true, schema } }
    })
  });
  if (!response.ok) throw await apiError(response);
  const body = await response.json();
  if (body.status !== 'completed') throw new Error('Model response incomplete');
  const parts = (body.output || []).flatMap(item => item.content || []);
  if (parts.some(p => p.type === 'refusal')) throw new Error('Model declined the comparison');
  const text = parts.filter(p => p.type === 'output_text').map(p => p.text).join('');
  const result = validate(JSON.parse(text), pair);
  return { ...result, latencyMs: Date.now() - started, responseId: body.id, returnedModel: body.model, usage: body.usage };
}
async function analyzeGemini(pair, config, options) {
  const apiKey = options.apiKey || process.env.GEMINI_API_KEY;
  if (!apiKey) throw new Error('Configure GEMINI_API_KEY locally. OpenAI credentials are never reused.');
  const started=Date.now();
  const v3=options.promptVersion==='v3';
  const responseSchema=v3?{...schema,properties:{...schema.properties,identityEvidence:evidenceSchema},required:[...schema.required,'identityEvidence']}:schema;
  const response=await (options.fetch || globalThis.fetch)(config.url,{
    method:'POST',redirect:'error',signal:AbortSignal.timeout(60000),
    headers:{'Content-Type':'application/json','x-goog-api-key':apiKey},
    body:JSON.stringify({systemInstruction:{parts:[{text:v3?promptV3:options.promptVersion==='v2'?promptV2:prompt}]},contents:[{role:'user',parts:[{text:JSON.stringify({download:pair.download,backup:pair.backup})}]}],generationConfig:{maxOutputTokens:3000,responseMimeType:'application/json',responseJsonSchema:responseSchema}})
  });
  if(!response.ok) throw await apiError(response);
  const body=await response.json(),candidate=body.candidates?.[0];
  if(body.promptFeedback?.blockReason || candidate?.finishReason!=='STOP') throw new Error('Gemini response incomplete or blocked');
  const content=(candidate.content?.parts||[]).filter(p=>!p.thought&&typeof p.text==='string').map(p=>p.text).join('');
  let parsed;
  try {parsed=JSON.parse(content);} catch {throw new Error('Gemini returned invalid JSON');}
  const raw=validate(parsed,pair,{allowUnclearWithoutEvidence:options.promptVersion==='v2'||v3,allowMissingEvidence:v3});
  const result=v3?{...applyExplicitIdentityCheck(raw,pair),rawDecision:raw}:options.promptVersion==='v2'?{...applyIdentityEvidenceCheck(raw,pair),rawDecision:raw}:raw;
  return {...result,latencyMs:Date.now()-started,responseId:body.responseId||null,returnedModel:body.modelVersion||config.model,provider:'gemini',usage:body.usageMetadata};
}
async function analyzeLocal(pair, config, options) {
  const started = Date.now();
  const messages = [{role:'system',content:prompt},{role:'user',content:JSON.stringify({download:pair.download,backup:pair.backup})}];
  const payload = config.provider === 'ollama' ? {model:config.model,messages,stream:false,format:schema,options:{num_predict:3000}} : {model:config.model,messages,stream:false,max_tokens:3000,response_format:{type:'json_schema',json_schema:{name:'note_comparison',strict:true,schema}}};
  const timeout = Number(options.timeoutMs || process.env.LOCAL_LLM_TIMEOUT_MS || 120000);
  if (!Number.isInteger(timeout) || timeout < 1000 || timeout > 300000) throw new Error('Local timeout must be 1000–300000 milliseconds.');
  const response = await (options.fetch || globalThis.fetch)(config.url, {method:'POST',redirect:'error',signal:AbortSignal.timeout(timeout),headers:{'Content-Type':'application/json'},body:JSON.stringify(payload)});
  if (!response.ok) throw await apiError(response);
  const body = await response.json();
  let content, usage;
  if (config.provider === 'ollama') {
    if (body.done !== true || body.done_reason === 'length') throw new Error('Local response incomplete');
    content = body.message?.content;
    usage = {input_tokens:body.prompt_eval_count,output_tokens:body.eval_count};
  } else {
    const choice = body.choices?.[0];
    if (choice?.finish_reason !== 'stop' || choice.message?.refusal) throw new Error('Local response incomplete or refused');
    content = choice.message?.content;
    usage = body.usage;
  }
  let parsed;
  try { parsed = JSON.parse(content); } catch { throw new Error('Local model returned invalid JSON'); }
  const result = validate(parsed, pair);
  return {...result,latencyMs:Date.now()-started,responseId:body.id||null,returnedModel:body.model||config.model,provider:config.provider,usage};
}
module.exports = { analyzeModel, modelConfig, validate, schema, prompt };
