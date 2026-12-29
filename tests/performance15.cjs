const assert=require('node:assert/strict');

// One maximum-size, analytic terrain. Leave timing thresholds to device-specific tests.
module.exports=async function workerCheck(page){
  await page.goto(page.url());
  await page.click('#openElevation');
  await page.waitForSelector('#demInfo:visible');
  const stats=await page.evaluate(async()=>{
    const width=1024,n=width*width,values=new Float32Array(n),valid=new Uint8Array(n).fill(1);
    for(let i=0;i<n;i++)values[i]=width-i%width;
    const original=dem,g={width,height:width,count:n,values,valid,size:1};
    // Cancel synchronously so even fast workers cannot post back before cancellation.
    let late;
    try{
      dem=g;
      el('demRun').click();
      if(!activeRoute||el('demCancel').hidden)throw Error('No running worker');
      late=activeRoute.onmessage;
      el('demCancel').click();
      if(activeRoute||!el('demCancel').hidden||el('demRun').hidden)throw Error('Cancel controls');
    }finally{dem=original}
    // The reply from the canceled job must not terminate its replacement.
    el('demRun').click();
    const retry=activeRoute;
    late({data:{cells:0}});
    if(!retry||activeRoute!==retry||demFlow)throw Error('Stale reply replaced the retry');
    const read=worker=>new Promise((resolve,reject)=>{
      const timeout=setTimeout(()=>reject(Error('No worker response in 60 seconds')),60000);
      const finish=fn=>event=>{clearTimeout(timeout);fn(event)};
      worker.addEventListener('message',finish(e=>resolve(e.data)),{once:true});
      worker.addEventListener('error',finish(e=>reject(Error(e.message))),{once:true});
      worker.addEventListener('messageerror',finish(()=>reject(Error('Unreadable result'))),{once:true});
    });
    await read(retry);
    if(activeRoute||demFlow?.cells!==original.count)throw Error('Retry failed');
    const start=performance.now(),w=launchRouting(g,null,true);
    let ticks=0;
    const clock=setInterval(()=>ticks++,10);
    let result,elapsed;
    try{
      result=await read(w);
      elapsed=performance.now()-start;
    }finally{clearInterval(clock);w.terminate()}
    if(g.values.length!==n||g.valid.length!==n)throw Error('Map inputs detached');
    for(let i=0;i<n;i++){
      const col=i%width;
      if(result.counts[i]!==col+1||result.next[i]!== (col===width-1?-1:i+1)||
          values[i]!==width-col||valid[i]!==1)throw Error('Eastward route or input changed at '+i);
    }
    const returned=[result.counts,result.next,result.steps,result.boundary].reduce((sum,a)=>sum+a.byteLength,0);
    return {cells:result.cells,stops:result.stops,bytes:result.bytes,returned,ticks,ms:Math.round(elapsed)};
  });
  assert.equal(stats.cells,1024**2);
  assert.equal(stats.stops,1024);
  assert.equal(stats.bytes,26*1024**2);
  assert.equal(stats.returned,13*1024**2);
  console.log('PASS 1024² worker, cancel and retry, 26 MiB arrays, 13 MiB returned, 10 ms timer callbacks',stats.ticks,'in',stats.ms,'ms');
};
