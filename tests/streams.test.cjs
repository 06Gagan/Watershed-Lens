const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm');
const read=name=>fs.readFileSync(require.resolve(name));
const streams=vm.runInNewContext(read('../src/ui/elevation/streams.js')+'\nGeoStreams');

// Centers at 50, 150 and 250 m on each axis. Ignore the masked corner
// even when it carries a spurious high count.
const dem={west:0,east:300,north:300,south:0,width:3,height:3,size:100,
 valid:Uint8Array.of(0,1,1,1,1,1,1,1,1)};
const flow={counts:Uint32Array.of(99,2,1,2,1,4,3,1,1),
 boundary:Uint8Array.of(0,2,1,3,0,1,1,1,1)};
const grid=streams.extract(dem,flow,.02);
const search=(x,y,r)=>streams.snap(dem,flow,grid.mask,x,y,r);

test('inclusive stream threshold excludes NoData and tracks area per cell',()=>{
 assert.equal(grid.minCells,2);
 assert.equal(grid.total,4);
 assert.deepEqual([...grid.mask],[0,1,0,1,0,1,1,0,0]);
 const higher=streams.extract(dem,flow,.020000001);
 assert.equal(higher.total,2);
 assert.equal(streams.extract(dem,flow,1).total,0);
 assert.equal(streams.extract({...dem,size:80},flow,.0192).minCells,3);
});

test('snap measures from the original point, includes the circle and breaks ties by area then index',()=>{
 const a=search(150,150,100);
 assert.equal(a.index,5);
 assert.equal(a.candidates,3);
 assert.equal(a.ties,3);
 assert.equal(a.areaKm2,.04);
 assert.equal(a.boundary,1);
 assert.equal(a.noData,false);
 assert.equal(a.clipped,false);
 assert.equal(search(100,200,71).index,1);
 const near=search(140,150,100);
 assert.equal(near.index,3);
 assert.equal(near.distance,90);
 assert.equal(near.boundary,3);
 assert.equal(search(50,150,0).distance,0);
});

test('empty searches never move the point and report search hazards separately',()=>{
 const a=search(50,250,51);
 assert.equal(a.noData,true);
 assert.equal(a.clipped,true);
 assert.equal(a.index,-1);
 assert.equal(a.distance,null);
 assert.equal(a.areaKm2,null);
 assert.equal(a.ties,0);
 assert.equal(a.boundary,0);
 assert.equal(search(150,150,99.99).candidates,0);
 for(const [x,y,r] of [[300,100,2],[10,0,2],[50,50,-1],[50,50,Infinity],[NaN,20,2]])
  assert.throws(()=>search(x,y,r));
 for(const threshold of [0,-1,NaN,Infinity])assert.throws(()=>streams.extract(dem,flow,threshold));
 assert.throws(()=>streams.snap(dem,flow,[],20,10,10));
});

test('Crater Lake raw D8 snaps to a cell whose area agrees with a forward trace',async()=>{
 const {fromArrayBuffer}=await import('geotiff');
 const bytes=read('../fixtures/crater-lake.tif');
 const tif=await fromArrayBuffer(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.length));
 const image=await tif.getImage(),[values]=await image.readRasters();
 const [west,south,east,north]=image.getBoundingBox();
 const g={west,south,east,north,width:256,height:256,size:80,valid:new Uint8Array(65536).fill(1)};
 const context={};
 vm.runInNewContext(read('../assets/d8.js').toString(),context);
 const f=context.TerrainGrid.route(g.width,g.height,values,g.valid);
 const {mask,minCells,total}=streams.extract(g,f,1);
 assert.equal(minCells,157);
 assert.equal(total,2126);
 const at=r=>streams.snap(g,f,mask,570000,4763000,r);
 assert.equal(at(200).index,-1);
 const pick=at(700);
 assert.equal(pick.index,6240);
 assert.equal(pick.distance,Math.hypot(120,180));
 assert.equal(pick.candidates,16);
 assert.equal(pick.areaKm2,1.4976);
 let contributors=0;
 for(let start=0;start<values.length;start++){
  let i=start;
  while(i>=0&&i!==pick.index)i=f.next[i];
  if(i===pick.index)contributors++;
 }
 assert.equal(contributors,234);
 assert.equal(contributors*80*80/1e6,pick.areaKm2);
});
