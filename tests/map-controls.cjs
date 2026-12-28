const assert=require('node:assert/strict');

module.exports=async function mapControls(page){
  await page.goto(page.url());
  await page.click('#analyze');
  const focused=()=>page.locator('#targets button:focus').evaluate(b=>Array.from(b.parentElement.children).indexOf(b));
  await page.locator('#targets button').nth(7).focus();
  for(const [key,index] of [['Home',5],['ArrowLeft',5],['End',9],['ArrowRight',9],
                            ['Control+End',24],['ArrowDown',24],['Control+Home',0],['ArrowUp',0]]){
    await page.keyboard.press(key);
    assert.equal(await focused(),index);
  }
  assert.equal(await page.inputValue('#cell'),'7','moving focus alone must not inspect a cell');
  await page.keyboard.press('Enter');
  assert.equal(await page.inputValue('#cell'),'0');

  await page.click('#openElevation');
  await page.waitForSelector('#demCanvas');
  await page.click('#demIn');
  const grid=page.locator('#demCanvas');
  for(const [key,row,col] of [['End',129,256],['ArrowRight',129,256],['Home',129,1],
                               ['Control+End',256,256],['Control+Home',1,1]]){
    await grid.press(key);
    assert.equal(await page.innerText('#demCell'),'Row '+row+' · Column '+col);
  }
  assert.equal(await page.innerText('#demScale'),'2×');

  await page.click('#taskRouting');
  await page.click('#senseLab > summary');
  await page.click('#senseDemo');
  await page.waitForSelector('#senseZoom:visible');
  await page.click('#senseZoom');
  const target=await page.innerText('#demCell');
  const map=page.locator('#senseMap');
  async function position(){
    const m=/row (\d+), column (\d+)/.exec(await page.innerText('#senseSource'));
    return [+m[1],+m[2]];
  }
  await map.press('Control+Home');
  const first=await position();
  await map.press('ArrowLeft');
  await map.press('ArrowUp');
  assert.deepEqual(await position(),first);
  await map.press('Control+End');
  const last=await position();
  assert.deepEqual(last,[first[0]+20,first[1]+20]);
  await map.press('Home');
  assert.deepEqual(await position(),[last[0],first[1]]);
  assert.equal(await page.innerText('#demCell'),target);
  console.log('PASS map row edges, corners, zoom and bounded source-only movement');
};
