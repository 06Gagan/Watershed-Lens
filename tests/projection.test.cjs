const test=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const fs=require('node:fs');
const code=fs.readFileSync(require.resolve('../src/ui/elevation/projection.js'),'utf8');
const load=context=>vm.runInNewContext(code+'\nGeoProjection',context);
const projection=load({proj4:require('proj4')});

test('UTM 10N and geographic coordinates agree with independent Crater Lake controls',()=>{
 // pyproj 3.8.0, PROJ 9.8.1. Transformer.from_crs(32610,4326,always_xy=True)
 // returns longitude, latitude. Rows below use latitude, longitude as in the UI.
 for(const [east,north,lat,lon] of [
  [562400,4764780,43.03314361376632,-122.23402405080778],
  [582880,4744300,42.846787945957296,-121.98569230814039],
  [576120,4750820,42.906197580975345,-122.06752826817053],
  [562440,4764740,43.03278015738336,-122.23353756582439],
  [572640,4754540,42.94003219153513,-122.10967097554193],
  [582840,4744340,42.84715243799934,-121.98617587377461]
 ]){
  const xy=projection.forward(lat,lon),ll=projection.inverse(east,north);
  assert.ok(Math.hypot(xy.east-east,xy.north-north)<0.001);
  assert.ok(Math.abs(ll.lat-lat)<1e-8&&Math.abs(ll.lon-lon)<1e-8);
 }
});

test('zone edges round-trip while reversed axes and outside coordinates fail',()=>{
 for(const lat of [0,84])for(const lon of [-126,-120]){
  const {east,north}=projection.forward(lat,lon);
  const p=projection.inverse(east,north);
  assert.ok(Math.abs(p.lat-lat)<1e-8&&Math.abs(p.lon-lon)<1e-8);
 }
 for(const pair of [[-122,43],[43,122],[-1,-123],[85,-123],[0,-119],[NaN,-122],['43',-122]])
  assert.throws(()=>projection.forward(...pair),/zone 10N/);
 for(const pair of [[4750820,576120],[200000,9000000],[500000,-1],[NaN,0],[500000,Infinity]])
  assert.throws(()=>projection.inverse(...pair),/zone 10N/);
});

test('offline projection waits for the local terrain bundle',()=>{
 const context={},p=load(context);
 assert.throws(()=>p.forward(43,-122),/Load the elevation/);
 context.proj4=require('proj4');
 assert.equal(p.forward(0,-123).east,500000);
});
