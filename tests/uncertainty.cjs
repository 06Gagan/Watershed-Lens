const assert=require('node:assert/strict'),fs=require('node:fs/promises');
module.exports=async page=>{
 await page.goto(page.url());
 await page.setViewportSize({width:320,height:740});
 const press=id=>page.locator('#'+id).press('Enter');
 const text=id=>page.innerText('#'+id);
 async function sample(){
  await press('mcRun');
  await page.waitForSelector('#mcResults:visible',{timeout:20000});
  const [file]=await Promise.all([page.waitForEvent('download'),press('mcSave')]);
  return JSON.parse(await fs.readFile(await file.path(),'utf8'));
 }
 await press('openElevation');
 await page.waitForSelector('#demCanvas');
 await press('taskRouting');
 await press('mcLab > summary');
 await press('mcCreek');
 const result=await sample();
 assert.deepEqual([result.originalCells,result.target,result.always,result.sometimes],[728,49986,4,787]);
 assert.equal(result.counts.length,24);
 assert.match(await text('frequencyReadout'),/24 of 24/);
 await press('frequencyVariable');
 assert.match(await text('frequencyReadout'),/12 of 24/);
 await page.keyboard.press('ArrowRight');
 assert.match(await text('frequencyReadout'),/Column 69/);
 await press('frequencyTarget');
 assert.match(await text('frequencyReadout'),/Target/);
 assert.ok(await page.evaluate(()=>selectedPixel===49986&&!demFlow&&document.documentElement.scrollWidth<=innerWidth));
 assert.deepEqual(await sample(),result);
 await press('scienceValidation > summary');
 assert.ok(await page.isDisabled('#validationRun'));
 await press('demRun');
 await page.waitForSelector('#validationRun:enabled');
 await press('validationRun');
 assert.match(await text('validationTrace'),/728 .*728/);
 assert.match(await text('validationStatus'),/passed/);
 await press('validationHistory > summary');
 if(page.context().browser().browserType().name()==='chromium'){
  await page.addScriptTag({path:require.resolve('axe-core/axe.min.js')});
  assert.deepEqual(await page.evaluate(async()=> (await axe.run()).violations.map(v=>[v.id,v.nodes[0].target])),[]);
 }
 await page.fill('#mcError','0');
 assert.ok(await page.isHidden('#mcResults'));
 const exact=await sample();
 assert.ok(exact.counts.every(n=>n===728));
 assert.ok(await page.isHidden('#frequencyVariable'));
 await page.fill('#mcTrials','201');
 await press('mcRun');
 assert.match(await text('mcStatus'),/1–200/);
 await page.fill('#mcTrials','24');
 await page.evaluate(()=>{el('mcRun').click();el('mcStop').click()});
 assert.match(await text('mcStatus'),/canceled/);
 await page.evaluate(()=>{el('mcRun').click();el('demCorner').click()});
 assert.ok(await page.isHidden('#mcResults'));
 assert.ok(await page.isHidden('#validationResults'));
 await press('validationRun');
 assert.match(await text('validationBoundary'),/grid edge/);
 console.log('PASS Monte Carlo repeatability, frequency keyboard, control, cancellation and live D8 validation');
};
