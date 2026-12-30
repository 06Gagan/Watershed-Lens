const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm');
const context=vm.createContext({TextEncoder});
for(const key of ['projects','datasets','flags','brief'])
 vm.runInContext(fs.readFileSync(require.resolve('../src/ui/elevation/'+key+'.js'),'utf8'),context);
const {create}=vm.runInContext('InvestigationBrief',context);
const {make}=vm.runInContext('InvestigationFiles',context);
function example(){
 const report={
  schema:'watershed-lens/gauge-1',origin:'Local station',stationId:'Creek',reportedAreaKm2:.03,
  point:{east:500250,north:4600250},radiusM:110,minAreaKm2:.01,minCells:1,
  clipped:false,noData:false,ties:1,
  grid:{width:5,height:5,size:100,west:500000,north:4600500,epsg:32610,source:'Local GeoTIFF',datasetId:'a'.repeat(64)},
  surface:'original',resolveFlats:false,evidence:{area:.03,tolerance:0,source:13,simulated:false},
  total:1,survivors:1,uncertain:0,nearest:13,largest:13,winner:13,overlap:{shared:3,union:3},
  truncated:false,candidates:[{index:13,cells:3,distanceM:100,areaKm2:.03,boundary:0,verdict:'match'}],
  outcome:'unique-match',reason:'Untrusted imported explanation.'
 };
 const empty={...report,radiusM:90,total:0,survivors:0,nearest:-1,largest:-1,winner:-1,overlap:null,
  ties:0,candidates:[],outcome:'no-hit'};
 return make('Study',[{label:'Wide',report},{label:'Narrow',report:empty}]).entries;
}
test('round Dutton coordinates for readers and separate outlet ambiguity from coverage',()=>{
 const [a]=example();
 const r=a.report;
 Object.assign(r,{origin:'USGS Dutton Creek',stationId:'USGS-425327122100600',
  point:{east:500250.12345678,north:4600250.87654321},outcome:'inconclusive',
  total:7,survivors:7,winner:-1,evidence:{area:null,source:null,simulated:false}});
 const before=JSON.stringify(r),text=create('Study',a);
 assert.match(text,/500250 m E · 4600251 m N.*USGS source accuracy ±1 arcsecond/);
 assert.match(text,/7 of 7 candidates remain · outlet unresolved · no reference area tested/);
 assert.doesNotMatch(text,/0 uncertain|12345678|87654321/);
 assert.equal(JSON.stringify(r),before);
 Object.assign(r.evidence,{area:.03,tolerance:10});
 assert.match(create('Study',a),/0 area checks limited by incomplete coverage/);
 r.uncertain=1;
 assert.match(create('Study',a),/1 area check limited by incomplete coverage/);
});
test('single investigation separates modeled measurements from untrusted text',()=>{
 const [a]=example();
 a.notes='Private sentinel';
 const before=JSON.stringify(a);
 const text=create('Study',a);
 assert.equal(text,create('Study',a));
 assert.equal(JSON.stringify(a),before);
 assert.match(text,/Evidence match · row 3, column 4 · 100 m away · 3 cells · 0.03 km²/);
 assert.match(text,/Required upstream cell · row 3, column 4/);
 assert.match(text,/Area filter · 0.03 km² ±0%/);
 assert.match(text,/Terrain SHA-256 · a{64}/);
 assert.match(text,/original terrain/);
 assert.doesNotMatch(text,/COMPARISON|Private sentinel|Untrusted|undefined|NaN/);
});
test('paired brief preserves selection order, signed changes and screening evidence',()=>{
 const [a,b]=example(),text=create('Study',a,b);
 assert.match(text,/A · Wide[\s\S]*B · Narrow/);
 assert.match(text,/Stream candidates \(B − A\) · -1/);
 assert.match(text,/Radius sensitivity[\s\S]*Nearest center at 100 m/);
 assert.match(create('Study',b,a),/Stream candidates \(B − A\) · \+1/);
});
test('missing terrain identity withholds outcome differences and radius attribution',()=>{
 const [a,b]=example();
 delete b.report.grid.datasetId;
 const text=create('Study',a,b);
 assert.match(text,/Terrain SHA-256 · unknown/);
 assert.match(text,/Result differences are withheld/);
 assert.doesNotMatch(text,/Stream candidates \(B − A\)|Radius sensitivity/);
});
