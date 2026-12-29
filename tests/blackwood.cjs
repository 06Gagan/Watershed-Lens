const {chromium}=require('playwright');
(async()=>{
 const input=JSON.parse(require('fs').readFileSync(0,'utf8'));
 const b=await chromium.launch();
 try{
  const p=await b.newPage({offline:true});
  await p.goto(require('url').pathToFileURL(require.resolve('../index.html')).href);
  await p.click('#openElevation');
  await p.waitForSelector('#demInfo:visible');
  const runs=await p.evaluate(({values,point})=>{
   const valid=new Uint8Array(65536).fill(1),z=new Float32Array(values);
   const g={valid,size:50,width:256,height:256,west:735300,east:748100,north:4337300,south:4324500};
   const filled=TerrainGrid.priorityFlood(256,256,z,valid,50).filled;
   return [false,true].map(conditioned=>{
    const f=TerrainGrid.route(256,256,conditioned?filled:z,valid,conditioned);
    const {mask}=GeoStreams.extract(g,f,1);
    const {nearest,largest,total}=GeoCandidates.compare(g,f,mask,point,300,{});
    return [nearest,largest].map(i=>{
     if(i<0)throw Error('No qualifying outlet');
     return {i,total,count:f.counts[i],boundary:f.boundary[i],mask:Array.from(basinMask(g,f,i))};
    });
   });
  },input);
  process.stdout.write(JSON.stringify(runs));
 }finally{await b.close()}
})();
