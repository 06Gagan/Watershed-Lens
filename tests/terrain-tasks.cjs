const assert=require('node:assert/strict');

module.exports=async function terrainTasks(page){
  await page.setViewportSize({width:1366,height:768});
  await page.goto(page.url());
  await page.click('#openElevation');
  await page.waitForSelector('#demCanvas');
  const task=async name=>{
    const button=page.locator('#demTasks').getByRole('button',{name,exact:true});
    await button.press('Enter');
    assert.equal(await button.getAttribute('aria-pressed'),'true');
    assert.equal(await page.locator('#demTasks [aria-pressed=true]').count(),1);
    assert.equal(await page.locator('[data-terrain-panel]:visible').count(),1);
    assert.ok(await page.isVisible('#demCanvas'));
    assert.ok(await page.isVisible('#demReadout'));
  };
  assert.equal(await page.getAttribute('#taskInspect','aria-pressed'),'true');
  await page.click('#demPeak');
  await page.click('#demIn');
  const pixel=await page.innerText('#demCell');
  await task('Export');
  assert.match(await page.innerText('#exportHint'),/Run D8/);
  assert.ok(await page.isHidden('#gisMask'));
  await task('Routing');
  await page.click('#demRun');
  await page.waitForSelector('#demMost:visible');
  const result=await page.innerText('#demFlowInfo');
  assert.match(result,/contributing/);
  await task('Challenge');
  await page.waitForSelector('#scenarioBoard:visible');
  await page.selectOption('#scenarioBudget','4');
  await task('Export');
  assert.ok(await page.isVisible('#gisMask'));
  assert.ok(await page.isHidden('#exportHint'));
  await task('Challenge');
  assert.equal(await page.inputValue('#scenarioBudget'),'4');
  await task('Inspect');
  assert.equal(await page.innerText('#demCell'),pixel);
  assert.equal(await page.innerText('#demScale'),'2×');
  assert.equal(await page.innerText('#demFlowInfo'),result);
  await page.click('#demCorner');
  await task('Export');
  assert.match(await page.innerText('#edgeWarning'),/grid edge/);
  await page.setViewportSize({width:320,height:740});
  for(const name of ['Inspect','Routing','Challenge','Export']){
    await task(name);
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),name);
  }
  console.log('PASS terrain tasks, keyboard, zoom, routing, draft and edge warning');
};
