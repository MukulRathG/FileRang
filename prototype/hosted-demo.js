'use strict';
// A browser-only sample workspace. This adapter never calls a cleanup backend.
(() => {
  const originalFetch = window.fetch.bind(window);
  const ready = originalFetch('/demo-data.json').then(r => {if (!r.ok) throw new Error('Sample data unavailable'); return r.json();});
  let removed = new Set(), connected = {downloads:true,backups:true}, tickets = new Map();
  const inventory = data => ({files:data.files.filter(f=>connected[f.role] && !removed.has(f.id)),
    roots:Object.fromEntries(Object.entries(connected).filter(([,active])=>active).map(([role])=>[role,{path:`Sample/${role === 'downloads' ? 'Downloads' : 'Backups'}`} ])),warnings:[]});
  window.fetch = async (url, options = {}) => {
    if (typeof url !== 'string' || !url.startsWith('/api/')) return originalFetch(url,options);
    let status = 200, result;
    try {
      const data = await ready, input = JSON.parse(options.body || '{}');
      if (url === '/api/setup') result = {token:'sample-only',liveEnabled:false,demo:true};
      else if (url.endsWith('/disconnect')) {connected = {downloads:false,backups:false}; tickets.clear(); result=inventory(data);}
      else if (url.endsWith('/pick') || url.endsWith('/connect')) {
        if (!['downloads','backups'].includes(input.role)) throw new Error('Choose a sample folder.');
        connected[input.role] = true; tickets.clear(); result=inventory(data);
      } else if (url.endsWith('/refresh')) {tickets.clear(); result=inventory(data);}
      else if (url.endsWith('/read')) {
        const file = inventory(data).files.find(f=>f.id===input.downloadId && f.role==='downloads');
        if (!file) throw new Error('Select a sample download.'); result={file,summary:file.summary};
      } else if (url.endsWith('/compare')) {
        const pair = data.comparisons[`${input.downloadId}:${input.backupId}`];
        if (!pair || !connected.downloads || !connected.backups || removed.has(input.downloadId)) throw new Error('Choose connected sample notes.');
        tickets.clear(); const ticket = crypto.randomUUID(); tickets.set(ticket,pair); result={...pair,ticket};
      } else if (url.endsWith('/recycle')) {
        const pair = tickets.get(input.ticket); tickets.delete(input.ticket);
        if (!pair?.deletionReady || input.confirm !== true || removed.has(pair.download.id)) throw new Error('Compare identical sample notes and approve the simulated cleanup.');
        removed.add(pair.download.id); result={message:'Simulation complete. Sample download removed from this page. No real files were changed. Use Reset sample files to restore it.',inventory:inventory(data)};
      } else throw new Error('This action is unavailable in the hosted sample demo.');
    } catch (error) {status=400; result={error:error.message};}
    return new Response(JSON.stringify(result),{status,headers:{'Content-Type':'application/json'}});
  };
  document.getElementById('reset-demo').onclick = () => location.reload();
})();
