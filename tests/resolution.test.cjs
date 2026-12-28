const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm');
const code=fs.readFileSync(require.resolve('../src/ui/elevation/resolution.js'),'utf8');
// Match the worker's standalone serialization, including its lack of DOM globals.
const fn=vm.runInNewContext(code+'\nscienceGrid');
const scale=vm.runInNewContext('('+fn.toString()+')');
function fixture(width,height){
 return {width,height,size:80,west:562400,north:4764780,
  values:Int16Array.from({length:width*height},(_,i)=>i-10),
  valid:new Uint8Array(width*height).fill(1)};
}

test('native and mean grids retain the NW origin, target block and total area',()=>{
 const g=fixture(4,4),original=structuredClone(g);
 const native=scale(g,14,1),half=scale(g,14,2),quarter=scale(g,14,4);
 assert.equal(native.values,g.values);
 assert.equal(native.valid,g.valid);
 assert.deepEqual([...half.values],[-7.5,-5.5,.5,2.5]);
 assert.deepEqual([...quarter.values],[-2.5]);
 assert.deepEqual([native.target,half.target,quarter.target],[14,3,0]);
 for(const grid of [native,half,quarter]){
  assert.equal(grid.west,g.west);
  assert.equal(grid.north,g.north);
  assert.equal(grid.cells*grid.size**2,16*80**2);
  assert.equal(grid.cropped+grid.missing,0);
 }
 assert.deepEqual(g,original);
});

test('missing heights mask entire blocks and cropped strips never wrap to another row',()=>{
 const g=fixture(5,5);
 g.valid[0]=0;
 g.values[0]=-9999;
 const half=scale(g,6,2);
 assert.deepEqual([...half.valid],[0,1,1,1]);
 assert.deepEqual([half.cells,half.missing,half.cropped,half.target],[3,1,9,-1]);
 assert.deepEqual([...half.values].slice(1),[-5,3,5]);
 for(const i of [4,20,24,25,-1])assert.equal(scale(g,i,2).target,-1);
 assert.equal(scale(g,18,2).target,3);
 assert.equal(scale(g,0,1).target,-1);
 assert.equal(scale(g,18,4).cells,0);
 const tiny=scale(fixture(3,8),1,4);
 assert.deepEqual([tiny.target,tiny.cells,tiny.cropped],[-1,0,24]);
 assert.throws(()=>scale(g,1,3),/scale/);
 assert.throws(()=>scale({...g,width:2},1,2),/grid/);
});

test('Crater Lake coarsening keeps the Dutton search pixel in its containing block',async()=>{
 const {fromArrayBuffer}=await import('geotiff');
 const b=fs.readFileSync(require.resolve('../fixtures/crater-lake.tif'));
 const image=await(await fromArrayBuffer(b.buffer.slice(b.byteOffset,b.byteOffset+b.length))).getImage();
 const [values]=await image.readRasters();
 const grid={...fixture(256,256),values};
 const target=195*256+66;
 for(const factor of [2,4]){
  const g=scale(grid,target,factor);
  const row=Math.floor(195/factor),col=Math.floor(66/factor);
  const original=[...values].filter((_,i)=>Math.floor(i/256/factor)===row&&Math.floor((i%256)/factor)===col);
  assert.equal(g.target,row*g.width+col);
  assert.equal(g.values[g.target],Math.fround(original.reduce((a,b)=>a+b)/original.length));
  assert.equal(g.cells,(256/factor)**2);
 }
});
