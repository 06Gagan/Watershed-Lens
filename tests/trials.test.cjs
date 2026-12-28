const test=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm'),fs=require('node:fs');
const read=file=>fs.readFileSync(require.resolve(file),'utf8');
const body=read('../src/ui/elevation/routing.js');
const mask=vm.runInNewContext(body.slice(body.indexOf('function basinMask('),
 body.indexOf('function exportShares('))+'\nbasinMask');
const route=vm.runInNewContext(read('../assets/d8.js')+'\nTerrainGrid.route');
const source=vm.runInNewContext(read('../src/ui/elevation/trials.js')+'\nscienceTrials.toString()');
const run=vm.runInNewContext('('+source+')');
const opts={seed:0,errorM:.25,trials:32};
const grid={width:3,height:3,size:80,values:Int16Array.from([-1,1,0,1,0,1,0,1,0]),
 valid:new Uint8Array(9).fill(1)};

test('sampled memberships match independent forward traces in each realization',()=>{
 const original=structuredClone(grid);
 const hits=Array(9).fill(0),counts=[],progress=[];
 const trace=(w,h,z,valid,flats)=>{
  assert.equal(flats,false);
  assert.ok(z.every((v,i)=>Math.abs(v-grid.values[i])<=opts.errorM));
  const f=route(w,h,z,valid,flats);
  if(z===grid.values)return f; // Original reference, outside the random sample.
  let total=0;
  for(let i=0;i<9;i++){
   let j=i;
   while(j>=0&&j!==4)j=f.next[j];
   if(j===4){hits[i]++;total++}
  }
  counts.push(total);
  return f;
 };
 const result=run(grid,4,opts,trace,mask,k=>progress.push(k));
 assert.deepEqual(progress,Array.from({length:32},(_,i)=>i+1));
 assert.deepEqual([...result.hits],hits);
 assert.deepEqual([...result.counts],counts);
 assert.equal(result.always,1);
 assert.ok(result.sometimes>0&&result.never>0);
 assert.equal(result.always+result.sometimes+result.never,9);
 assert.equal(result.meanKm2,hits.reduce((a,b)=>a+b)/32*.0064);
 assert.equal(result.minKm2,Math.min(...counts)*.0064);
 assert.equal(result.maxKm2,Math.max(...counts)*.0064);
 assert.equal(result.edgeRuns,counts.filter(n=>n>1).length);
 assert.equal(result.gapRuns,0);
 assert.deepEqual(run(grid,4,opts,route,mask),result);
 assert.notDeepEqual([...run(grid,4,{...opts,seed:1},route,mask).counts],counts);
 assert.deepEqual(grid,original);
});

test('zero error reproduces strict routing with gaps even at the trial limit',()=>{
 const g={...grid,values:Float32Array.from([5,5,5,5,0,5,5,5,NaN]),valid:Uint8Array.from([1,1,1,1,1,1,1,1,0])};
 const options={errorM:0,seed:4294967295,trials:200},progress=[];
 const r=run(g,4,options,route,mask,k=>progress.push(k));
 assert.deepEqual([...r.hits],[200,200,200,200,200,200,200,200,0]);
 assert.deepEqual([...r.counts],Array(200).fill(8));
 assert.deepEqual([r.always,r.sometimes,r.never,r.edgeRuns,r.gapRuns],[8,0,0,200,200]);
 assert.equal(progress.length,200);
 assert.equal(progress.at(-1),200);
 const noisy=run(g,4,opts,route,mask);
 assert.equal(noisy.hits[8],0);
 assert.equal(noisy.always,8);
 assert.equal(noisy.never,0);
});

test('invalid trial settings and inconsistent basin masks cannot generate results',()=>{
 for(const invalid of [{seed:1.5},{seed:-1},{seed:2**32},{trials:0},{trials:201},{trials:.5},
                       {errorM:NaN},{errorM:101},{errorM:-.1}]){
  assert.throws(()=>run(grid,4,{...opts,...invalid},route,mask),/Choose/);
 }
 assert.throws(()=>run({...grid,size:0},4,opts,route,mask),/grid/);
 assert.throws(()=>run({...grid,valid:new Uint8Array(9)},4,opts,route,mask),/target/);
 assert.throws(()=>run(grid,4,opts,route,()=>new Uint8Array(9)),/mask disagrees/);
});
