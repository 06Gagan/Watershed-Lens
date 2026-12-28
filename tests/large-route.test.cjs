const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm');
const context={};
vm.runInNewContext(fs.readFileSync(require.resolve('../assets/d8.js'),'utf8'),context);
// Exercise the worker's standalone copy, without helpers in the bundle.
const run=vm.runInNewContext('('+context.TerrainGrid.route.toString()+')');

test('queue handles the last address at and beyond the 16-bit grid limit',()=>{
 for(const [width,height] of [[256,256],[257,256],[1024,1024]]){
  const n=width*height;
  // Monotone eastward channels. Each last pixel receives its entire row.
  const z=Float32Array.from({length:n},(_,i)=>width-i%width);
  const valid=new Uint8Array(n).fill(1);
  const f=run(width,height,z,valid);
  assert.equal(f.bytes,n*(n<=65536?16:18));
  assert.equal(f.cells,n);
  assert.equal(f.stops,height);
  assert.equal(f.peak,width-1);
  for(let i=0;i<n;i++){
   const col=i%width;
   assert.equal(f.counts[i],col+1);
   assert.equal(f.next[i],col===width-1?-1:i+1);
   assert.equal(f.boundary[i],1);
  }
 }
});

test('pending counts clear after eight inflows and flat routing preserves edge and gap flags',()=>{
 const sink=run(3,3,Float32Array.of(5,5,5,5,0,5,5,5,5),new Uint8Array(9).fill(1));
 assert.equal(sink.counts[4],9);
 assert.equal(sink.boundary[4],1);
 for(const w of [256,257]){
  const n=w*256,z=new Float32Array(n).fill(1),valid=new Uint8Array(n).fill(1);
  valid[w+1]=0;
  z[n-1]=0;
  const f=run(w,256,z,valid,true);
  assert.equal(f.bytes,n*(n<=65536?24:26));
  assert.equal(f.counts[n-1],n-1);
  assert.equal(f.boundary[n-1],3);
  assert.equal(f.boundary[w+1],0);
  assert.ok(f.boundary.every(bits=>bits<=3));
 }
});
