// Real 256² grid plus repeated samples for load tests only. No timing gates.
const fs=require('node:fs');
const vm=require('node:vm');
const {execFileSync}=require('node:child_process');
const {pathToFileURL}=require('node:url');
const assert=require('node:assert/strict');
const {Worker}=require('node:worker_threads');

function memoryRun(size,mode){
  const context={};
  vm.runInNewContext(fs.readFileSync(require.resolve('../assets/d8.js'),'utf8'),context);
  const values=new Float32Array(size*size),valid=new Uint8Array(size*size).fill(1);
  const bytes=fs.readFileSync(0);
  const sample=new Float32Array(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.length));
  assert.equal(sample.length,65536);
  for(let i=0;i<values.length;i++)values[i]=sample[i%256+256*(Math.floor(i/size)%256)];
  const rss=()=>process.resourceUsage().maxRSS/1024;
  if(mode==='objects'){
    const heights=Array.from({length:size},(_,i)=>Array.from(values.subarray(i*size,(i+1)*size),Math.round));
    const start=performance.now();
    const cells=context.D8.route(heights),flow=context.D8.accumulate(cells);
    const result={ms:performance.now()-start,peakMiB:rss()};
    // The reference accepts integers only. Compare both engines on identical rounded values.
    const rounded=values.map(Math.round),typedStart=performance.now();
    const typed=context.TerrainGrid.route(size,size,rounded,valid);
    result.typedMs=performance.now()-typedStart;
    cells.forEach((cell,i)=>{
      assert.equal(typed.next[i],cell.receiver?.index??-1);
      assert.equal(typed.counts[i],flow.counts[i]);
    });
    console.log(JSON.stringify(result));
    return;
  }
  const source='const route='+context.TerrainGrid.route.toString()+
    ';const {parentPort}=require("node:worker_threads");parentPort.once("message",g=>{'+
    'const r=route(g.size,g.size,g.v,g.mask);parentPort.postMessage(r,[r.next.buffer,r.counts.buffer])})';
  const worker=new Worker(source,{eval:true});
  const v=values.slice(),mask=valid.slice();
  worker.once('message',r=>{
    assert.equal(r.cells,values.length);
    assert.equal(r.bytes,(size<=256?16:18)*r.cells);
    console.log(JSON.stringify({peakMiB:rss(),workerMiB:r.bytes/1048576}));
  });
  worker.postMessage({size,v,mask},[v.buffer,mask.buffer]);
}

async function benchmark(){
  const {chromium}=require('playwright');
  const browser=await chromium.launch();
  try{
    const page=await browser.newPage({offline:true});
    await page.goto(pathToFileURL(require.resolve('../index.html')).href);
    await page.click('#openElevation');
    await page.waitForSelector('#demInfo:visible');
    const sample=await page.evaluate(()=>Array.from(dem.values));
    const input=Buffer.from(new Float32Array(sample).buffer);
    const child=(size,mode)=>JSON.parse(execFileSync(process.execPath,[__filename,String(size),mode],{input}));
    console.log('Chromium',browser.version(),'Node',process.version);
    console.log('Rounded 256² object reference, every receiver and count checked',child(256,'objects'));
    for(const size of [256,512,1024]){
      const stats=await page.evaluate(async size=>{
        const g={width:size,height:size,count:size*size,values:new Float32Array(size*size),valid:new Uint8Array(size*size).fill(1)};
        for(let i=0;i<g.values.length;i++)g.values[i]=dem.values[i%256+256*(Math.floor(i/size)%256)];
        const elapsed=[],compute=[],launch=[];
        function response(worker){
          return new Promise((resolve,reject)=>{
            const timer=setTimeout(()=>{worker.terminate();reject(Error('Worker timeout after 120 seconds'))},120000);
            worker.onmessage=e=>{clearTimeout(timer);resolve(e.data)};
            worker.onerror=worker.onmessageerror=e=>{clearTimeout(timer);reject(Error(e.message||'Worker response failed'))};
          }).finally(()=>worker.terminate());
        }
        for(let i=0;i<5;i++){
          const start=performance.now(),w=launchRouting(g);
          launch.push(performance.now()-start);
          const result=await response(w);
          elapsed.push(performance.now()-start);compute.push(result.elapsed);
          if(result.cells!==size*size||result.bytes!==(size<=256?16:18)*result.cells)throw Error('Unexpected D8 array budget');
        }
        let ticks=0,largestGap=0;
        const t0=performance.now();
        let last=t0;
        function sampleGap(){
          const time=performance.now();
          largestGap=Math.max(largestGap,time-last);
          last=time;
        }
        const timer=setInterval(()=>{ticks++;sampleGap()},10);
        let result;
        try{result=await response(launchRouting(g,null,false,0,192*size+198))}
        finally{clearInterval(timer);sampleGap()}
        const comparisonMs=performance.now()-t0;
        const mapBytes=[result.one,result.two,result.four,result.d8,result.dinf].reduce((sum,v)=>sum+v.byteLength,0);
        if(mapBytes!==40*size*size)throw Error('Unexpected share array budget');
        if(result.cells!==size*size||result.totals.length!==5||
           result.terminalTotals.length!==5||result.terminalTotals.some(n=>!Number.isFinite(n)||Math.abs(n-size*size)>1e-9*size*size))
          throw Error('Incomplete model comparison');
        const original=dem;
        dem=g;startRouting();
        const old=activeRoute,late=old.onmessage;
        const t=performance.now();cancelRouting();
        const cancelMs=performance.now()-t;
        dem=original;
        late({data:{cells:0}});
        if(activeRoute||demFlow||!el('demRunStatus').textContent.includes('canceled'))throw Error('Cancellation failed');
        const median=a=>a.sort((x,y)=>x-y)[2];
        return {elapsedMs:median(elapsed),slowestMs:Math.max(...elapsed),computeMs:median(compute),
          launchMs:median(launch),comparisonMs,shareMiB:mapBytes/1048576,ticks,maxGapMs:largestGap,cancelMs};
      },size);
      console.log(size,{...stats,...child(size,'typed')});
    }
  }finally{await browser.close()}
}
if(process.argv[2])memoryRun(Number(process.argv[2]),process.argv[3]);
else benchmark().catch(e=>{console.error(e);process.exitCode=1});
