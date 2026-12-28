const assert=require('node:assert/strict');

module.exports=async function practice(page){
  await page.setViewportSize({width:320,height:740});
  await page.goto(page.url());
  const click=name=>page.getByRole('button',{name,exact:true}).click();
  await click('More');
  await page.keyboard.press('Escape');
  assert.equal(await page.getAttribute('#moreTools','aria-expanded'),'false');
  const hints=new Set();
  for(const [wrong,right] of [
    [['Reed bridge'],'Pine bridge'],
    [['Only the stream','The whole valley map'],'Both left columns'],
    [['Southeast to C4'],'East to B4'],
    [['Pine still wins','The arrows turn'],'Reed wins'],
    [['Move to Reed'],'Keep Pine']
  ]){
    for(const choice of wrong){
      await click(choice);
      const hint=await page.innerText('#feedback');
      assert.match(hint,/^Hint/);
      assert.ok(!hints.has(hint));
      hints.add(hint);
      assert.equal(await page.locator('#actions button').count(),0);
      if(right==='East to B4')assert.ok(await page.isHidden('#inspection'));
    }
    await click(right);
    assert.match(await page.innerText('#feedback'),/You got it/);
    if(right!=='Keep Pine')await click('Next challenge →');
  }
  await click('Stations');
  await page.click('#stationPractice summary');
  assert.equal(await page.locator('#practiceRows tr').count(),10);
  assert.match(await page.innerText('#practiceResult'),/^6 of 10 flagged · 2 missing/);
  assert.equal(await page.locator('#practiceRows tr').nth(1).getAttribute('data-bucket'),'neither');
  await page.selectOption('#practiceKm','2');
  await page.selectOption('#practicePct','20');
  assert.match(await page.innerText('#practiceResult'),/^1 of 10/);
  assert.ok(await page.isHidden('#stationControls'));
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  console.log('PASS seven distinct hints, retries, keyboard menu and isolated fictional screening');
};
