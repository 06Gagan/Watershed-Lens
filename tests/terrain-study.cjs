const assert=require('node:assert/strict');
const fs=require('node:fs/promises');
module.exports=async page=>{
 await page.goto(page.url());
 await page.setViewportSize({width:320,height:740});
 const press=id=>page.locator('#'+id).press('Enter');
 await press('openElevation');
 await page.waitForSelector('#demCanvas');
 await press('taskRouting');
 await press('scienceLab > summary');
 await press('studyCreek');
 const read=async()=>{
  await press('scienceRun');
  await page.waitForSelector('#scienceResults:visible',{timeout:30000});
  const [file]=await Promise.all([page.waitForEvent('download'),press('scienceSave')]);
  return JSON.parse(await fs.readFile(await file.path(),'utf8'));
 };
 const a=await read();
 assert.equal(a.target,49986);
 assert.deepEqual(a.scales.map(x=>x.areaKm2),[4.6592,4.7616,4.1984]);
 assert.equal(a.scales[0].bytes,1048576);
 assert.equal(a.fill.changedRoutes,0);
 assert.deepEqual(a.runs.map(r=>r.method),['d8','dinf',2]);
 for(const [i,r] of a.runs.entries()){
  assert.ok(Math.abs(r.areaKm2-[4.6592,3.320718061,2.413277932][i])<1e-7);
  assert.ok(Math.abs(r.terminalTotal-65536)<.000066);
  assert.equal(r.times.length,3);
  assert.equal(r.medianMs,r.times.sort((a,b)=>a-b)[1]);
 }
 assert.ok(await page.evaluate(()=>!demFlow&&!flood&&!conditioned&&selectedPixel===49986&&document.documentElement.scrollWidth<=innerWidth));
 if(page.context().browser().browserType().name()==='chromium'){
  await page.addScriptTag({path:require.resolve('axe-core/axe.min.js')});
  assert.deepEqual(await page.evaluate(async()=> (await axe.run()).violations.map(v=>[v.id,v.nodes[0].target])),[]);
 }
 await press('studyLake');
 assert.ok(await page.isHidden('#scienceSave'));
 const lake=await read();
 assert.equal(lake.fill.changedRoutes,9253);
 assert.equal(lake.fill.edge.targetCells,36);
 assert.equal(lake.fill.protected.targetCells,1);
 // Force cancellation before any worker reply and invalidate a running target.
 await page.evaluate(()=>{el('scienceRun').click();el('scienceStop').click()});
 assert.match(await page.innerText('#scienceStatus'),/canceled/);
 await page.evaluate(()=>{el('scienceRun').click();el('demCorner').click()});
 assert.ok(await page.isHidden('#scienceResults'));
 assert.ok(await page.isHidden('#scienceStop'));
 assert.match(await page.innerText('#sciencePoint'),/row 1, column 1/);
 console.log('PASS Dutton scales and method balance, lake protection, study isolation, mobile export and cancellation');
};
