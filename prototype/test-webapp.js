'use strict';
const test = require('node:test'), assert = require('node:assert/strict'), vm = require('node:vm'), fs = require('node:fs');
async function app() {
  const elements = new Map();
  function element() {return {value:'',checked:false,disabled:false,hidden:false,textContent:'',dataset:{},children:[],replaceChildren(...children){this.children=children;},append(...children){this.children.push(...children);},setAttribute(k,v){this[k]=v;}};}
  const get = id => {if(!elements.has(id))elements.set(id,element());return elements.get(id);};
  const download = {id:'d',role:'downloads',name:'note.txt',path:'C:\\Downloads\\note.txt',relative:'note.txt',kind:'file',bytes:30};
  const backup = {id:'b',role:'backups',name:'note.txt',path:'D:\\Backups\\note.txt',relative:'note.txt',kind:'file',bytes:30};
  const inventory = {files:[download,backup],roots:{downloads:{path:'C:\\Downloads'},backups:{path:'D:\\Backups'}},warnings:[]};
  const summary = {task:'Example task',lines:2,characters:30,excerpt:'Useful text.'};
  const pair = {ticket:'ticket',download:{...download,text:'Heading\nUseful text.',summary},backup:{...backup,text:'Heading\nUseful text.',summary},changes:[],identical:true,deletionReady:true,deletionReason:'Ready for a separate decision.'};
  const calls=[];
  const context = vm.createContext({document:{getElementById:get,createElement:element},window:{addEventListener(){}},navigator:{},fetch:async (url,opts)=>{
    calls.push({url,body:opts?.body});
    let data = url === '/api/setup' ? {token:'token',liveEnabled:false} : url.endsWith('/compare') ? pair : url.endsWith('/read') ? {summary} : inventory;
    return {ok:true,json:async()=>data};
  }});
  vm.runInContext(fs.readFileSync(require.resolve('./webapp.js'),'utf8'),context);
  await new Promise(resolve=>setImmediate(resolve));
  return {get,calls,pair};
}
test('folder inventory renders real locations and makes no cloud requests',async()=>{
  const {get,calls}=await app();
  assert.equal(get('downloads-root').textContent,'C:\\Downloads'); assert.equal(get('inventory').children.length,2);
  assert.equal(calls.some(c=>c.url==='/api/analyze'),false);
});
test('Recycle Bin action requires reading a pair, recognition, confidence, confirmation and separate approval',async()=>{
  const {get,calls}=await app();
  await get('download-list').children[0].onclick(); await get('candidate-list').children[0].onclick();
  assert.equal(get('recycle').disabled,true);
  get('real-recognize').checked=true; get('real-confidence').value='Confident'; get('real-confidence').onchange();
  assert.equal(get('real-confirm').disabled,false); assert.equal(get('recycle').disabled,true);
  get('real-confirm').onclick(); assert.equal(get('recycle-approve').disabled,false); assert.equal(get('recycle').disabled,true);
  get('recycle-approve').checked=true; get('recycle-approve').onchange(); assert.equal(get('recycle').disabled,false);
  get('real-confidence').value='Unsure'; get('real-confidence').onchange(); assert.equal(get('recycle').disabled,true);
  assert.equal(calls.some(c=>c.url.endsWith('/recycle')),false);
});
test('differing notes cannot enable recycling even after human confirmation',async()=>{
  const {get,pair}=await app(); pair.identical=false; pair.deletionReady=false; pair.changes=[{side:'download',line:2,text:'Important new detail'}];
  await get('download-list').children[0].onclick(); await get('candidate-list').children[0].onclick();
  get('real-recognize').checked=true; get('real-confidence').value='Confident'; get('real-confidence').onchange(); get('real-confirm').onclick();
  assert.equal(get('recycle-approve').disabled,true); assert.equal(get('recycle').disabled,true); assert.equal(get('changes').children.length,1);
});
