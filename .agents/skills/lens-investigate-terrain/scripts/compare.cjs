const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const root=path.resolve(__dirname,'../../../..');
const context={};
vm.runInNewContext(fs.readFileSync(path.join(root,'assets/d8.js'),'utf8'),context);
const S=context.Scenario;
const address=i=>i===null?'stop':String.fromCharCode(65+Math.floor(i/5))+(i%5+1);
const describe=p=>({costMetres:p.cost,route:p.path.map(address),
  edits:[p,p.second].filter(Boolean).map(e=>({cell:address(e.cell),metres:e.delta}))});

async function load(input) {
  if(input!=='crater'){
    const stat=fs.statSync(input);
    if(!stat.isFile()||stat.size>8192)throw new Error('Expected a challenge file up to 8 KiB.');
    return S.read(fs.readFileSync(input,'utf8'));
  }
  const {fromArrayBuffer}=await import('geotiff');
  const bytes=fs.readFileSync(path.join(root,'fixtures/crater-lake.tif'));
  const image=await (await fromArrayBuffer(Uint8Array.from(bytes).buffer)).getImage();
  const [z]=await image.readRasters({window:[191,189,196,194]});
  return {...S.windowAt(5,5,z,new Uint8Array(25).fill(1),12),
    version:3,goal:14,budget:2,grading:'minimum',seed:null};
}
async function compare(input,error){
  if(!input||!Number.isFinite(error)||error<0||error>1)
    throw new Error('Supply crater or a challenge path and an error in metres from 0 to 1.');
  const c=await load(input);
  const {before,optimal}=S.solve(c);
  const p=optimal[0];
  if(!p)throw new Error('No nominal solution in the supplied budget.');
  const {explanation:x}=S.grade(c,p.cell,p.delta,p.second);
  const stress=S.stress(c,p,error);
  const stable=S.robust({...c,budget:10},error);
  return {start:address(c.start),goal:address(c.goal),budgetMetres:c.budget,errorMetres:error,
    original:before.map(address),nominal:{...describe(p),ties:optimal.length},
    decision:{at:address(x.at),before:address(x.before.next),after:address(x.after.next),
      tiedBefore:x.before.tied,tiedAfter:x.after.tied,
      slopes:x.neighbors.filter(n=>[x.before.next,x.after.next].includes(n.target))
        .map(n=>({to:address(n.target),before:n.before.slope,after:n.after.slope}))},
    alone:x.alone.map(describe),
    nominalStable:stress.stable,
    counterexample:stress.stable?null:{at:address(stress.at),route:stress.example.map(address),stillReaches:stress.stillReaches},
    searchLimitMetres:10,stable:stable.minimum===null?null:{
      ...describe(stable.optimal[0]),ties:stable.optimal.length,overBudgetMetres:Math.max(0,stable.minimum-c.budget)}};
}
module.exports=compare;
if(require.main===module){
  const [input,value]=process.argv.slice(2);
  compare(input,value?.trim()?Number(value):NaN).then(result=>console.log(JSON.stringify(result,null,2)))
    .catch(e=>{console.error(e.message);process.exitCode=1});
}
