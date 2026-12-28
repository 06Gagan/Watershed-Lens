const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm');
const read=file=>fs.readFileSync(require.resolve(file));
const context={};
for(const file of ['streams','candidates'])
 vm.runInNewContext(read('../src/ui/elevation/'+file+'.js').toString(),context);
const api=vm.runInNewContext('GeoCandidates',context);
const grid={width:5,height:5,west:0,east:500,south:0,north:500,size:100,valid:new Uint8Array(25).fill(1)};
const flow={counts:new Uint32Array(25).fill(1),next:new Int32Array(25).fill(-1),boundary:new Uint8Array(25)};
flow.counts[11]=flow.counts[13]=2;
flow.next[6]=11;
flow.next[8]=13;
const mask=new Uint8Array(25);
mask[11]=mask[12]=mask[13]=1;
const compare=(evidence,r=100,x=250)=>api.compare(grid,flow,mask,{east:x,north:250},r,evidence);

test('nearest and largest are independent rankings, not proof',()=>{
 const a=compare({});
 assert.deepEqual([a.nearest,a.largest,a.total,a.survivors,a.winner],[12,11,3,3,-1]);
 assert.equal(compare({},110,260).largest,13);
 assert.equal(compare({},0).winner,-1);
 assert.equal(compare({source:8}).winner,13);
 assert.equal(compare({area:.02,tolerance:0}).survivors,2);
 assert.equal(compare({area:.01,source:8}).survivors,0);
 assert.match(api.check(grid,flow,13,{source:6}),/misses/);
 assert.equal(compare({area:.01,tolerance:0}).winner,12);
 assert.equal(compare({area:.02,tolerance:50}).survivors,3);
 assert.throws(()=>compare({source:25}));
 assert.throws(()=>compare({area:0}));
 assert.throws(()=>compare({area:.01,tolerance:-1}));
});

test('incomplete terrain cannot support a unique area match',()=>{
 const f={...flow,boundary:flow.boundary.slice()};
 f.boundary[12]=2;
 const point={east:250,north:250};
 const a=api.compare(grid,f,mask,point,100,{area:.03});
 assert.deepEqual([a.winner,a.uncertain,a.survivors],[-1,1,1]);
 assert.match(api.check(grid,f,12,{area:.03}),/Uncertain/);
 assert.equal(api.compare(grid,f,mask,point,100,{area:.005}).survivors,0);
 assert.equal(compare({source:8},251).winner,-1);
 const gap={...grid,valid:grid.valid.slice()};
 gap.valid[7]=0;
 assert.equal(api.compare(gap,flow,mask,point,100,{source:8}).winner,-1);
});

test('Crater Lake evidence finds a third center, then a contrary trace rules it out',async()=>{
 const {fromArrayBuffer}=await import('geotiff');
 const b=read('../fixtures/crater-lake.tif');
 const image=await(await fromArrayBuffer(b.buffer.slice(b.byteOffset,b.byteOffset+b.length))).getImage();
 const [west,south,east,north]=image.getBoundingBox(),[values]=await image.readRasters();
 const g={west,south,east,north,width:256,height:256,size:80,valid:new Uint8Array(values.length).fill(1)};
 vm.runInNewContext(read('../assets/d8.js').toString(),context);
 const f=context.TerrainGrid.route(g.width,g.height,values,g.valid);
 const channels=vm.runInNewContext('GeoStreams',context).extract(g,f,1).mask;
 const at=e=>api.compare(g,f,channels,{east:577490.963,north:4750177.001},300,e);
 const simulated={area:4.2,tolerance:1};
 const c=at(simulated);
 assert.deepEqual([c.nearest,c.largest,c.total,c.winner],[47035,46783,10,47549]);
 assert.equal(at({...simulated,source:47035}).winner,47549);
 assert.equal(at({source:46013}).survivors,4);
 assert.equal(at({...simulated,source:46013}).survivors,0);
});
