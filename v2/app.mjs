import {MAX_NOTE,MAX_ZIP,MAX_FILES} from './core.mjs';
const $=id=>document.getElementById(id);let notes=[],backups=[],zipBytes=0,inventory=0,worker,epoch=0,report,page=0;
function stop(){epoch++;worker?.terminate();worker=null;}
function job(data){return new Promise((resolve,reject)=>{worker=new Worker('./worker.mjs',{type:'module'});worker.onmessage=e=>{worker.terminate();worker=null;e.data.error?reject(Error(e.data.error)):resolve(e.data);};worker.onerror=()=>{worker?.terminate();worker=null;reject(Error('Worker failed. Reset and retry.'));};worker.postMessage(data);});}
function fill(id,list){$(id).replaceChildren(...list.map((r,i)=>new Option(r.label,String(i))));if(list.length)$(id).selectedIndex=0;}
function clearResult(){report=null;$('result').hidden=true;$('export').disabled=true;$('rows').textContent='';$('sourceA').textContent='';$('sourceB').textContent='';}
async function select(event,role){stop();clearResult();const generation=epoch;const errors=[];for(const file of event.target.files){try{
 if(++inventory>MAX_FILES)throw Error('Session inventory exceeds 10,000 entries. Reset to choose fewer files.');
 const label=file.webkitRelativePath||file.name;
 if(/\.zip$/i.test(file.name)&&role==='backup'){
 if(file.size>MAX_ZIP||zipBytes+file.size>MAX_ZIP)throw Error('ZIP session exceeds 64 MiB. Reset to select another archive.');
 const {entries}=await job({type:'index',file});if(generation!==epoch)return;
 if(!entries.length)throw Error('No supported TXT notes in this ZIP.');
 if(inventory+entries.length>MAX_FILES)throw Error('Session inventory exceeds 10,000 entries.');
 inventory+=entries.length;zipBytes+=file.size;entries.forEach((entry,index)=>backups.push({file,entry,index,label:label+' / '+entry.name}));
 }else{if(!/\.txt$/i.test(file.name))throw Error('Unsupported file type');if(file.size>MAX_NOTE)throw Error('Note exceeds 12 MiB');(role==='note'?notes:backups).push({file,label});}
 }catch(e){errors.push(file.name+': '+e.message);}}
 fill('left',notes);fill('right',backups);$('status').textContent=`${notes.length} notes, ${backups.length} backup candidates. `+errors.join('\n');event.target.value='';}
$('notes').onchange=e=>select(e,'note');$('backups').onchange=$('folder').onchange=e=>select(e,'backup');
$('compare').onclick=async()=>{stop();clearResult();const generation=epoch,a=notes[$('left').value],b=backups[$('right').value];if(!a||!b){$('status').textContent='Select a note and a backup candidate.';return;}$('status').textContent='Comparing locally…';try{const result=await job({type:'compare',a,b});if(generation!==epoch)return;report={note:a.label,backup:b.label,...result};page=0;$('identity').textContent=result.identical?'Byte-identical':'Original bytes differ';$('sourceA').textContent=result.left;$('sourceB').textContent=result.right;$('result').hidden=false;$('export').disabled=false;$('status').textContent=`Comparison complete: ${result.rows.length} unmatched lines.`;render();}catch(e){if(generation===epoch)$('status').textContent=e.message;}};
function render(){const rows=report.rows;$('rows').textContent=rows.slice(page*200,(page+1)*200).map(r=>`${r.side} L${r.line}: ${r.text}`).join('\n')||'No unmatched text lines.';$('page').textContent=`Page ${page+1} of ${Math.max(1,Math.ceil(rows.length/200))}`;$('prev').disabled=page===0;$('next').disabled=(page+1)*200>=rows.length;}
$('prev').onclick=()=>{page--;render();};$('next').onclick=()=>{page++;render();};
$('cancel').onclick=()=>{stop();$('status').textContent='Cancelled.';};
$('reset').onclick=()=>{stop();notes=[];backups=[];zipBytes=inventory=0;clearResult();fill('left',[]);fill('right',[]);for(const id of ['notes','backups','folder'])$(id).value='';$('status').textContent='Workspace cleared.';};
for(const id of ['left','right'])$(id).onchange=()=>{stop();clearResult();$('status').textContent='Selection changed. Compare to review this pair.';};
$('export').onclick=()=>{if(!report)return;const url=URL.createObjectURL(new Blob([JSON.stringify({format:'FileRang V2 comparison',...report},null,2)],{type:'application/json'}));const link=document.createElement('a');link.href=url;link.download='filerang-comparison.json';link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);};
