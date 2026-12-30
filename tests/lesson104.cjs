const assert=require('node:assert/strict');

module.exports=async function lesson104(page){
 const viewport=page.viewportSize();
 const press=name=>page.getByRole('button',{name,exact:true}).press('Enter');
 const anchors=async()=> (await page.locator('#map text').allTextContents()).filter(s=>/^[A-E][1-5]$/.test(s));
 const next=async()=>{
  await press('Next challenge →');
  assert.equal(await page.evaluate(()=>document.activeElement.id),'question');
 };
 for(const [width,height] of [[320,740],[1366,660]]){
  await page.setViewportSize({width,height});
  await page.goto(page.url());
  await press('Pine bridge');
  await next();
  assert.equal(await page.locator('#drop').count(),0);
  assert.deepEqual(await anchors(),['A1','A3','A5']);
  assert.match(await page.textContent('#mapdesc'),/Rain falls on every square/);
  assert.match(await page.innerText('#legend'),/A1, A3 and A5/);
  await press('Both left columns');
  assert.equal(await page.locator('#drop').count(),1);
  await next();
  await press('Southeast to C4');
  for(const layer of ['Arrows','D8 codes','Elevation','Count']){
   await page.selectOption('#layer',layer);
   assert.equal(await page.locator('#drop').count(),0);
   assert.deepEqual(await anchors(),['B3','B4','C4']);
   const description=await page.textContent('#mapdesc');
   assert.match(description,/B3.*B4.*diagonal.*C4/);
   assert.doesNotMatch(description,/A1|B3 drains|east wins/i);
   assert.ok(await page.isHidden('#inspection'));
   assert.ok(await page.isHidden('#targets'));
   assert.equal(await page.locator('#map').getByText('?',{exact:true}).count(),1);
  }
  await page.selectOption('#layer','Arrows');
  await press('East to B4');
  assert.match(await page.textContent('#mapdesc'),/B3 drains east to B4/);
  await next();
  assert.equal(await page.locator('#drop').count(),1);
  assert.equal(await page.isChecked('#labels'),false);
 }
 await page.setViewportSize(viewport);
 await page.goto(page.url());
 console.log('PASS multiple rain starts and protected B3 comparison on narrow and short screens');
};
