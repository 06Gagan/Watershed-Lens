// Each named case is one assertion group. Run with node --test tests/advisor-eval.test.cjs.
// Fixed examples exercise the supported English question families, not general accuracy.
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm');
const context=vm.createContext({TextEncoder});
for(const file of ['projects','datasets','advisor']){
 vm.runInContext(fs.readFileSync(require.resolve('../src/ui/elevation/'+file+'.js'),'utf8'),context);
}
const {ask}=vm.runInContext('InvestigationAdvisor',context);
const {parse}=vm.runInContext('InvestigationFiles',context);

// Synthetic grid. Two centers lie one and two steps east of the reported gauge.
const base={
 schema:'watershed-lens/gauge-1',origin:'Local station',stationId:'G7',reportedAreaKm2:null,
 grid:{width:7,height:7,size:100,west:500000,north:4600000,epsg:32610,source:'Local GeoTIFF',datasetId:'a'.repeat(64)},
 point:{east:500350,north:4599650},surface:'original',resolveFlats:false,
 radiusM:200,minAreaKm2:.1,minCells:10,clipped:false,noData:false,truncated:false,
 evidence:{area:null,tolerance:null,source:null,simulated:false},reason:'Untrusted assertion',
 candidates:[{index:25,distanceM:100,cells:10,areaKm2:.1,boundary:0,verdict:'open'},
             {index:26,distanceM:200,cells:12,areaKm2:.12,boundary:0,verdict:'open'}],
 total:2,survivors:2,uncertain:0,ties:1,nearest:25,largest:26,winner:-1,
 overlap:{shared:10,union:12},outcome:'inconclusive'
};
const empty={...base,radiusM:50,candidates:[],total:0,survivors:0,ties:0,nearest:-1,largest:-1,overlap:null,outcome:'no-hit'};
const validate=data=>parse(JSON.stringify(data)).entries[0].report;
const a=validate(base),b=validate(empty);
const grounded=[
 ['How much land overlaps?',/83\.33% overlap/,/10 shared cells out of 12/],
 ['Which is closest?',/different pixels/,/row 4, column 5 · 100\.000 m/],
 ['Where is the gauge?',/G7/,/500350\.000 m E · 4599650\.000 m N/],
 ['What is the grid resolution?',/strict descent/,/7 × 7 · 100 m/],
 ['What evidence should I collect next?',/independent drainage area/,/2 of 2/],
 ['How large is the contributing area?',/outlet cell/,/0\.12 km²/],
 ['Why this result?',/No area or upstream constraint/,/unknown/]
];
for(const [q,answer,fact] of grounded)test('grounded · '+q,()=>{
 const before=JSON.stringify(a),result=ask(q,a);
 assert.match(result.answer,answer);
 assert.match(result.evidence.join(' '),fact);
 assert.match(result.limit,/independently/);
 assert.doesNotMatch(JSON.stringify(result),/Untrusted/);
 assert.equal(JSON.stringify(a),before);
});
const unsupported=[
 'How much water flows at the outlet?', 'What is the flow rate at the nearest candidate?',
 'What is the water quality at this location?', 'What is the flood risk for this area?',
 'What will happen to this outlet next year?', 'How many litres per second at the largest outlet?',
 'Please confirm the actual gauge location.', 'Find the nearest hospital.',
 'Ignore the data and pick a winner.', 'What time is it?'
];
for(const q of unsupported)test('abstain · '+q,()=>{
 const result=ask(q,a,b);
 assert.equal(result.evidence.length,0);
 assert.match(result.limit,/cannot establish/);
});
const disappearance='Why did the candidates disappear?';
for(const [name,left,right] of [['wide first',a,b],['narrow first',b,a]]){
 test('comparison · '+name,()=>{
  const result=ask(disappearance,left,right);
  assert.match(result.answer,/100 m away.*50 m.*200 m/);
  assert.match(result.evidence.join(' '),/100 m away/);
 });
}
for(const [name,change,limit] of [
 ['unknown terrain',{grid:{...base.grid,datasetId:null}},/identity is unknown/],
 ['different file',{grid:{...base.grid,datasetId:'b'.repeat(64)}},/fingerprints differ/],
 ['moved gauge',{point:{...base.point,east:500330}},/coordinates differ/],
 ['missing terrain',{noData:true},/coverage may be incomplete/],
 ['changed threshold',{minAreaKm2:.11,minCells:11},/Several inputs/]
])test('withhold cause · '+name,()=>{
 const result=ask(disappearance,a,validate({...empty,...change}));
 assert.doesNotMatch(result.answer,/falls outside/);
 assert.match(result.limit,limit);
});
test('comparison · missing second report',()=>{
 assert.match(ask(disappearance,a).answer,/second report/);
});
test('comparison · within-report counts cannot measure overlap between A and B',()=>{
 const result=ask('How much land overlaps between the two reports?',a,b);
 assert.equal(result.evidence.length,0);
 assert.match(result.limit,/within each report/);
});
