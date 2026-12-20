const fs=require('node:fs'),path=require('node:path');
const out=path.resolve('artifacts/v2');fs.mkdirSync(out,{recursive:true});
for(const name of ['index.html','app.mjs','core.mjs','worker.mjs','fflate.mjs','style.css','FFLATE-LICENSE','vercel.json'])fs.copyFileSync(path.join(__dirname,name),path.join(out,name));
console.log(out);
