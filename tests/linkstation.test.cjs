const test=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const fs=require('node:fs');
const source=fs.readFileSync(require.resolve('../src/ui/elevation/linkstation.js'),'utf8');
const {project,dutton}=vm.runInNewContext(source+'\nGeoStation',{proj4:require('proj4')});
const grid={west:562400,east:582880,north:4764780,south:4744300,width:256,size:80,
 epsg:32610,valid:new Uint8Array(256*256).fill(1)};

test('Dutton Creek projects inside the Crater Lake sample without inventing drainage area',()=>{
 const station=project(grid,dutton);
 assert.equal(station.id,'USGS-425327122100600');
 assert.equal(station.area,null);
 assert.ok(Math.abs(station.east-567903.945)<.001&&Math.abs(station.north-4749031.869)<.001);
 const valid=grid.valid.slice();
 valid[196*256+68]=0;
 assert.throws(()=>project({...grid,valid},dutton),/NoData/);
});

test('station rejects gaps in metadata and out-of-coverage points',()=>{
 for(const override of [{lat:12,lon:76},{lat:40},{lon:null},{lat:NaN},{id:' '},{area:0},{area:-1},{area:Infinity}])
  assert.throws(()=>project(grid,{...dutton,...override}));
});

test('manual station in a southern UTM grid preserves reported area',()=>{
 const g={...grid,epsg:32756,west:499900,east:500100,south:6680000,north:6682000,width:2,size:100};
 const point=project(g,{id:' local ',lat:-30,lon:153,area:4.5});
 assert.equal(point.id,'local');
 assert.equal(point.area,4.5);
 assert.ok(Math.abs(point.east-500000)<.001&&Math.abs(point.north-6681214.647)<.001);
});
