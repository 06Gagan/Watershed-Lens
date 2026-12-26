// Local evaluation kit from the current working tree. No Git or network operations.
const fs=require('node:fs');
const path=require('node:path');
const {execFileSync}=require('node:child_process');
const root=path.resolve(__dirname,'..');
const parent=path.join(root,'releases');
fs.mkdirSync(parent,{recursive:true});
const folder=fs.mkdtempSync(path.join(parent,'review-'));
const app=path.join(folder,'Participant');
const key=path.join(folder,'Facilitator');
fs.mkdirSync(path.join(app,'assets'),{recursive:true});
fs.mkdirSync(key);
for(const name of ['index.html','assets/d8.js','assets/terrain.js'])
  fs.copyFileSync(path.join(root,name),path.join(app,name));
fs.copyFileSync(path.join(root,'docs/review/START.txt'),path.join(app,'START.txt'));
for(const name of ['review-a.csv','review-b.csv'])
  fs.copyFileSync(path.join(root,'fixtures',name),path.join(app,name));
for(const name of ['REVIEW.md','observations.csv'])
  fs.copyFileSync(path.join(root,'docs/review',name),path.join(key,name));
const entry=path.join(app,'index.html');
execFileSync(process.execPath,['tests/workflow.cjs',entry,key],{cwd:root,stdio:'inherit'});
console.log(folder);
