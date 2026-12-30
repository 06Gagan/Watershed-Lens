const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm');
const files=vm.runInNewContext(fs.readFileSync(require.resolve('../src/ui/elevation/projects.js'),'utf8')+'\nInvestigationFiles',{TextEncoder});
const first={index:12,cells:2,distanceM:0,areaKm2:.02,boundary:0,verdict:'small'};
const second={index:13,cells:3,distanceM:100,areaKm2:.03,boundary:0,verdict:'match'};
const report={
 schema:'watershed-lens/gauge-1',origin:'User point',stationId:null,reportedAreaKm2:null,
 point:{east:500250,north:4600250},radiusM:110,minAreaKm2:.01,minCells:1,
 clipped:false,noData:false,ties:1,
 grid:{width:5,height:5,west:500000,north:4600500,size:100,epsg:32610,source:'Local GeoTIFF'},
 surface:'original',resolveFlats:false,evidence:{area:.03,tolerance:0,source:null,simulated:false},
 total:2,survivors:1,uncertain:0,nearest:12,largest:13,winner:13,overlap:{shared:2,union:3},
 truncated:false,candidates:[first,second],outcome:'unique-match',
 reason:'One modeled candidate fits the supplied evidence. Verify against field records.'
};
const wrap=r=>files.parse(JSON.stringify(r));
test('saved evidence comparisons require a distinct winner and consistent D8 counts',()=>{
 const base={...report,largest:17,total:3,
  candidates:[first,second,{...second,index:17,cells:5,areaKm2:.05,verdict:'large'}],
  overlap:{shared:2,union:5}};
 const near={pair:'near',shared:0,union:5};
 const large={pair:'large',shared:3,union:5};
 for(const comparison of [near,large]){
  const restored=wrap({...base,comparison}).entries[0].report;
  assert.equal(JSON.stringify(restored.comparison),JSON.stringify(comparison));
 }
 for(const comparison of [null,{...near,pair:'rules'},{...near,union:6},{...near,shared:1,union:4},
  {...large,pair:'near'},{...near,extra:1}])assert.throws(()=>wrap({...base,comparison}));
 assert.throws(()=>wrap({...report,comparison:near}),/comparison pair/);
});
test('single legacy gauge report and newer project snapshots remain independent',()=>{
 const a=wrap(report);
 assert.equal(a.entries[0].label,'User point');
 const b=structuredClone(report);
 b.grid.datasetId='ab'.repeat(32);
 const p=files.make(' Two searches ',[...a.entries,{label:'Second',report:b}]);
 b.point.east=0;
 a.entries[0].report.candidates.length=0;
 assert.equal(p.name,'Two searches');
 assert.equal(p.entries[0].report.candidates.length,2);
 assert.equal(p.entries[1].report.point.east,500250);
 assert.deepEqual(files.parse('\uFEFF'+JSON.stringify(p)),p);
 assert.equal(files.make('Empty',[]).entries.length,0);
});
test('station punctuation survives a round trip and a surface must be plain text',()=>{
 const manual={...report,origin:'Local station',stationId:'Local <test>'};
 const restored=wrap(manual).entries[0];
 assert.equal(restored.label,'Local station');
 assert.equal(restored.report.stationId,manual.stationId);
 assert.throws(()=>wrap({...report,surface:['filled with protected pixel 1']}),/surface/);
});
test('absent candidates, conflicting observations and inconclusive matches retain their outcomes',()=>{
 const empty={...report,total:0,survivors:0,nearest:-1,largest:-1,winner:-1,overlap:null,ties:0,
  candidates:[],outcome:'no-hit',reason:'No qualifying stream center in the search.'};
 assert.equal(wrap(empty).entries[0].report.outcome,'no-hit');
 const conflict={...report,winner:-1,survivors:0,outcome:'conflict',
  evidence:{...report.evidence,area:.04},candidates:[first,{...second,verdict:'small'}],
  reason:'No candidate fits all evidence. Check the point, threshold and observations.'};
 assert.equal(wrap(conflict).entries[0].report.outcome,'conflict');
 const partial={...report,winner:-1,uncertain:1,outcome:'inconclusive',
  candidates:[first,{...second,boundary:1,verdict:'partial'}],
  reason:'Inconclusive · an edge or gap limits the upstream area.'};
 assert.equal(wrap(partial).entries[0].report.uncertain,1);
});
test('malformed, oversized and structurally inconsistent projects are rejected',()=>{
 for(const bad of ['{}','null','broken','a'.repeat(files.maxBytes+1),'µ'.repeat(files.maxBytes/2+1)])
  assert.throws(()=>files.parse(bad));
 for(const bad of ['','a'.repeat(81),'<script>','a\nb'])assert.throws(()=>files.make(bad,[]));
 assert.throws(()=>files.make('Test',Array(13).fill({label:'A',report})));
 for(const edit of [
  {winner:-1},{winner:12},{nearest:13},{largest:12},{overlap:{shared:1,union:4}},
  {total:3},{survivors:0},{uncertain:1},{ties:2},{clipped:true},{noData:true},
  {radiusM:99},{minCells:2},{point:{east:0,north:0}},{grid:{...report.grid,datasetId:'abc'}},
  {evidence:{...report.evidence,area:-1}},{surface:'filled with protected pixel 100'},
  {extra:'arbitrary'},{outcome:'conflict'},{candidates:[first,first]}, {truncated:true}
 ])assert.throws(()=>wrap({...report,...edit}));
 for(const edit of [{areaKm2:.2},{distanceM:1},{boundary:4},{index:30},{verdict:'match'}])
  assert.throws(()=>wrap({...report,candidates:[{...first,...edit},second]}));
});
