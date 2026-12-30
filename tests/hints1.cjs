const assert=require('node:assert/strict');

module.exports=async function radiusAndTransfer(page){
  await page.setViewportSize({width:320,height:740});
  await page.goto(page.url());
  const choose=name=>page.getByRole('button',{name,exact:true}).click();
  const ids=async()=> (await page.locator('#map text').allTextContents()).filter(t=>/^[A-E][1-5]$/.test(t)).sort();
  await choose('Reed bridge');
  assert.ok((await ids()).includes('A1'));
  for(const answer of ['Pine bridge','Both left columns','East to B4']){
    await choose(answer);
    await choose('Next challenge →');
  }
  const preview=page.locator('#radiusPreview');
  assert.ok(await preview.isHidden());
  await choose('Pine still wins');
  assert.ok(await preview.isVisible());
  await preview.press('Enter');
  assert.equal(await preview.getAttribute('aria-pressed'),'true');
  assert.equal(await page.inputValue('#layer'),'Count');
  assert.equal(await page.getAttribute('#outerRadius','r'),'160');
  assert.equal(await page.locator('#map circle[r="80"]').count(),1);
  assert.match(await page.textContent('#mapdesc'),/Pine count 10, Reed count 15/);
  assert.doesNotMatch(await page.innerText('#feedback'),/wins|winner|you got it/i);
  assert.ok(await page.isHidden('#comparison'));
  assert.equal(await page.locator('#actions button').count(),0);
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  await preview.press('Space');
  assert.equal(await page.locator('#outerRadius').count(),0);
  assert.equal(await page.inputValue('#layer'),'Arrows');
  await preview.press('Enter');
  await choose('Reed wins');
  assert.ok(await preview.isHidden());
  assert.equal(await page.inputValue('#layer'),'Arrows');
  for(const answer of ['Next challenge →','Keep Pine','Finish','E2','Trace E1 in Analyze'])await choose(answer);
  assert.equal(await page.evaluate(()=>document.activeElement.id),'fromGauge');
  assert.deepEqual(await ids(),['D2','E1','E2']);
  assert.deepEqual(await page.locator('#groups b').allTextContents(),['8','0','2','15']);
  await page.click('#swap');
  assert.deepEqual(await ids(),['D2','E1','E2']);
  await page.click('#inspectView');
  assert.deepEqual(await ids(),[]);
  assert.equal(await page.isChecked('#labels'),false);
  console.log('PASS radius preview, protected prediction and E1 comparison landmarks');
};
