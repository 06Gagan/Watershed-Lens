const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm');
const {compare}=vm.runInNewContext(fs.readFileSync(require.resolve('../src/ui/elevation/datasets.js'),'utf8')+'\nDatasetComparison');
const example=()=>({
 schema:'watershed-lens/gauge-1',stationId:'test',origin:'Local station',reportedAreaKm2:null,
 grid:{west:1000,north:2000,size:100,width:4,height:4,epsg:32610,source:'Local GeoTIFF',datasetId:'a'.repeat(64)},
 point:{east:1150,north:1850},radiusM:120,minAreaKm2:.02,surface:'original',resolveFlats:false,
 outcome:'inconclusive',total:2,survivors:2,uncertain:0,nearest:5,largest:6,winner:-1,
 evidence:{source:null,area:null,tolerance:10,simulated:false},overlap:{shared:2,union:3},
 candidates:[{index:5,distanceM:0,areaKm2:.02,cells:2,boundary:0},{index:6,distanceM:100,areaKm2:.03,cells:3,boundary:0}]
});
const row=(result,label)=>result.rows.find(r=>r.label===label);
test('fixed-point differences use B minus A, with no cross-basin overlap claim',()=>{
 const a=example(),b=example();
 b.grid.datasetId='b'.repeat(64);
 b.candidates[1].areaKm2=.04;b.candidates[1].cells=4;b.overlap.union=4;
 const old=structuredClone([a,b]);
 const r=compare(a,b);
 assert.match(r.warnings.join(' '),/fingerprints differ/);
 assert.equal(row(r,'Largest upstream area').change,'+0.01 km²');
 assert.equal(row(compare(b,a),'Largest upstream area').change,'-0.01 km²');
 assert.equal(row(r,'Nearest vs largest overlap').change,'Within each report');
 assert.equal(row(r,'Nearest').a,'Row 2, column 2');
 assert.equal(row(r,'Nearest distance').a,'0 m');
 assert.ok(r.rows.every(o=>['label','a','b','change'].every(k=>typeof o[k]==='string')));
 assert.deepEqual([a,b],old);
});
test('station, point, geometry and unknown identity suppress result deltas',()=>{
 for(const edit of [b=>b.stationId='other',b=>b.point.east+=1,b=>b.grid.west-=10,
  b=>b.grid.size=50,b=>b.grid.epsg=32611,b=>delete b.grid.datasetId,b=>b.grid.datasetId=null]){
  const b=example();edit(b);
  const r=compare(example(),b);
  assert.ok(r.warnings.length>0);
  assert.match(r.summary,/Side by side/);
  for(const label of ['Largest','Largest upstream area','Nearest distance','Stream candidates'])
   assert.equal(row(r,label).change,'—');
 }
});
test('no-hit and partial coverage stay visible without inventing an outlet',()=>{
 const a=example(),b={...example(),radiusM:1,outcome:'no-hit',nearest:-1,largest:-1,candidates:[],total:0,survivors:0,overlap:null};
 const r=compare(a,b);
 assert.equal(row(r,'Nearest').b,'None');
 assert.equal(row(r,'Nearest distance').change,'—');
 assert.equal(row(r,'Stream candidates').change,'-2');
 assert.equal(row(r,'Nearest vs largest overlap').b,'—');
 a.candidates[0].boundary=1;a.clipped=true;a.truncated=true;
 const limited=compare(a,example());
 assert.equal(row(limited,'Nearest upstream area').change,'—');
 assert.match(limited.warnings.join(' '),/shortened/);
 assert.match(limited.warnings.join(' '),/coverage may be incomplete/);
});
test('settings distinguish simulated evidence from the reported station area',()=>{
 const b=example();b.evidence={source:5,area:.03,tolerance:1,simulated:true};
 b.outcome='unique-match';b.winner=6;b.survivors=1;b.resolveFlats=true;
 const r=compare(example(),b);
 assert.match(r.summary,/terrain processing, evidence/);
 assert.match(row(r,'Area evidence').b,/simulated/);
 assert.equal(row(r,'Reported station area').b,'—');
 assert.equal(row(r,'Evidence match').b,'Row 2, column 3');
 assert.equal(row(r,'Remaining candidates').change,'-1');
});
