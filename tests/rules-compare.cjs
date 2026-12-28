const assert=require('node:assert/strict');

module.exports=async function rulesCompare(page){
  const click=id=>page.click('#'+id);
  async function pair(from,to){
    const labels=await page.locator('#pairTools option:checked').allTextContents();
    assert.deepEqual(labels,[from,to]);
    assert.match(await page.textContent('#pair'),new RegExp('^'+from+' .*→ '+to+' '));
  }
  await page.reload();
  await click('analyze');
  await click('rulesView');
  for(const [rule,target] of [['largest','D4'],['nearest','C4'],['downstream','E2']]){
    await click(rule);
    await click('compareView');
    await pair('B2',target);
    await click('rulesView');
  }
  // The other rules have a pick, but the active downstream rule has none.
  await page.selectOption('#limit','8');
  await click('compareView');
  await pair('B2','E2');
  assert.match(await page.innerText('#pairNotice'),/No rule pick/);
  await click('swap');
  await pair('E2','B2');
  assert.equal(await page.isVisible('#pairNotice'),false);
  await click('inspectView');
  await click('compareView');
  await pair('E2','B2');

  await click('rulesView');
  await page.selectOption('#limit','9');
  await click('largest');
  await page.selectOption('#fact0','required');
  await click('compareFit');
  await pair('B2','E2');
  await click('rulesView');
  await click('checkPick');
  await pair('B2','D4');
  // A1 is index zero, a valid target even though it is falsy in JavaScript.
  await click('rulesView');
  await click('clearFacts');
  await page.selectOption('#pin','0');
  await page.selectOption('#minimum','1');
  await click('nearest');
  await click('compareView');
  await pair('A1','A1');
  await click('rulesView');
  await page.selectOption('#pin','16');
  await page.selectOption('#minimum','9');
  await click('downstream');
  await click('compareView');
  await pair('D2','E2');
  console.log('PASS Rules to Compare, no pick, manual pair and explicit evidence choice');
};
