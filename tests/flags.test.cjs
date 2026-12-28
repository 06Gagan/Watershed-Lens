const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm');
const source=['projects','datasets','flags'].map(name=>
 fs.readFileSync(require.resolve('../src/ui/elevation/'+name+'.js'),'utf8')).join('\n');
const {scan,parse}=vm.runInNewContext(source+'\n({...InvestigationFlags,...InvestigationFiles})',{TextEncoder});
const first={index:12,cells:2,distanceM:25,areaKm2:.02,boundary:0,verdict:'match'};
const base={
 schema:'watershed-lens/gauge-1',origin:'User point',stationId:null,reportedAreaKm2:null,
 point:{east:500225,north:4600250},radiusM:50,minAreaKm2:.01,minCells:1,
 clipped:false,noData:false,ties:1,
 grid:{width:5,height:5,west:500000,north:4600500,size:100,epsg:32610,source:'Local GeoTIFF',datasetId:'a'.repeat(64)},
 surface:'original',resolveFlats:false,evidence:{area:.02,tolerance:0,source:null,simulated:false},
 total:1,survivors:1,uncertain:0,nearest:12,largest:12,winner:12,overlap:{shared:2,union:2},
 truncated:false,candidates:[first],outcome:'unique-match',reason:'Imported explanation ignored.'
};
const empty={radiusM:20,total:0,survivors:0,ties:0,nearest:-1,largest:-1,winner:-1,
 candidates:[],overlap:null,outcome:'no-hit'};
const report=overrides=>parse(JSON.stringify({...base,...overrides})).entries[0].report;
test('radius sensitivity is order-independent, read-only and cites the measured distance',()=>{
 const a=report(),b=report(empty),before=JSON.stringify([a,b]);
 assert.equal(scan(a).length,0);
 const flags=scan(a,b);
 assert.deepEqual(flags[0],scan(b,a)[0]);
 assert.match(flags[0].evidence,/20 m · 0.*50 m · 1.*25 m/);
 assert.match(flags[1].title,/B · No qualifying center/);
 assert.doesNotMatch(JSON.stringify(flags),/Imported explanation/);
 assert.equal(JSON.stringify([a,b]),before);
});
test('withhold radius attribution for unknown or different files, coverage gaps and changed inputs',()=>{
 for(const change of [{grid:{...base.grid,datasetId:null}},{grid:{...base.grid,datasetId:'b'.repeat(64)}},
  {noData:true},{surface:'filled to edges'},{point:{...base.point,east:500224}},{minAreaKm2:.009}]){
  const flags=scan(report(),report({...empty,...change}));
  assert.ok(flags.every(f=>!f.title.startsWith('A + B')));
 }
});
test('larger disk losing cells and an inclusive radius mismatch both need review',()=>{
 for(const radiusM of [25,100]){
  const f=scan(report(),report({...empty,radiusM}))[0];
  assert.match(f.title,/Inconsistent nested/);
 }
});
test('equal counts and the same nearest center can conceal changed cell membership',()=>{
 const pair=(radiusM,index)=>report({radiusM,total:2,survivors:2,winner:-1,outcome:'inconclusive',
  candidates:[first,{...first,index,distanceM:Math.hypot(25,100)}]});
 assert.match(scan(pair(110,7),pair(125,17))[0].title,/Inconsistent nested/);
 assert.ok(scan(pair(110,7),pair(125,7)).every(f=>!f.title.startsWith('A + B')));
});
test('cell rounding can make a reference area impossible even above the stream threshold',()=>{
 const conflict=report({minAreaKm2:.011,minCells:2,evidence:{...base.evidence,area:.015},
  candidates:[{...first,verdict:'large'}],outcome:'conflict',survivors:0,winner:-1});
 const flags=scan(conflict);
 assert.match(flags[0].evidence,/2 cells.*0.02 km².*0.015 km²/);
 assert.match(flags[1].title,/Evidence conflict/);
});
test('equal distances across disjoint modeled basins and coverage limits stay distinct',()=>{
 const r=report({point:{...base.point,east:500200},total:2,survivors:2,ties:2,
  outcome:'inconclusive',winner:-1,nearest:11,largest:11,overlap:{shared:2,union:2},
  candidates:[{...first,index:11,distanceM:50},{...first,distanceM:50}]});
 assert.match(scan(r)[0].title,/Distance tie/);
 const pair=report({total:2,survivors:2,radiusM:100,winner:-1,outcome:'inconclusive',
  evidence:{...base.evidence,tolerance:60},largest:11,overlap:{shared:0,union:5},uncertain:1,
  candidates:[first,{...first,index:11,distanceM:75,cells:3,areaKm2:.03,boundary:1,verdict:'partial'}]});
 const flags=scan(pair);
 assert.equal(flags[0].level,'Limit');
 assert.match(flags[1].evidence,/0 of 5/);
 assert.match(flags[2].evidence,/2 of 2/);
});
