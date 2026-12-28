const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm');
const read=file=>fs.readFileSync(require.resolve('../src/ui/elevation/'+file),'utf8');
const routing=read('routing.js');
const mask=routing.slice(routing.indexOf('function basinMask('),routing.indexOf('function exportShares('));
const basins=vm.runInNewContext(mask+'\n'+read('basins.js')+'\nGeoBasins');
// First and third columns run south. Cell 1 joins 4, then 7, then 8.
const grid={width:3,height:3,valid:[1,1,0,1,1,1,1,1,1]};
const flow={next:[3,4,-1,6,7,8,-1,8,-1],counts:[1,1,0,2,2,1,3,3,5]};
test('paired basin membership matches downstream traces for all outlet pairs',()=>{
 function reaches(i,outlet){
  while(i>=0&&i!==outlet)i=flow.next[i];
  return i===outlet;
 }
 const valid=grid.valid.flatMap((ok,i)=>ok?[i]:[]);
 for(const a of valid)for(const b of valid){
  const pair=basins.compare(grid,flow,a,b);
  const expected=grid.valid.map((ok,i)=>ok?Number(reaches(i,a))+2*Number(reaches(i,b)):255);
  assert.deepEqual([...pair.mask],expected);
  assert.equal(pair.shared,expected.filter(x=>x===3).length);
  assert.equal(pair.union,expected.filter(x=>x>0&&x<4).length);
 }
});
test('equal counts can hide separate catchments, and missing outlets are rejected',()=>{
 const pair=basins.compare(grid,flow,6,7);
 assert.deepEqual([pair.shared,pair.union,pair.left,pair.right,pair.top,pair.bottom],[0,6,0,1,0,2]);
 assert.throws(()=>basins.compare(grid,flow,6,2),/valid routed/);
 assert.throws(()=>basins.compare(grid,flow,-1,6),/valid routed/);
});
