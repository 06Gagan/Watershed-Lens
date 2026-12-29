const assert=require('node:assert/strict');

module.exports=async function discover(page){
 await page.goto(page.url());
 const press=id=>page.locator('#'+id).press('Enter');
 await press('openElevation');
 await page.waitForSelector('#demCanvas');
 const pixel=await page.innerText('#demCell');
 for(const [width,height] of [[320,740],[1366,768]]){
  await page.setViewportSize({width,height});
  for(const [button,panel] of [['guideGauge','geoLab'],['guideBasin','blackwood'],['guideProject','projectDesk']]){
   await press('terrainGuide > summary');
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
   await press(button);
   assert.ok(await page.locator('#'+panel).evaluate(node=>node.open&&document.activeElement===node.querySelector('summary')));
   assert.ok(await page.isHidden('#'+button));
   assert.equal(await page.innerText('#demCell'),pixel);
   if(panel==='geoLab'&&width===320)await page.fill('#geoRadius','175');
   assert.equal(await page.inputValue('#geoRadius'),'175');
   assert.ok(await page.isHidden('#geoReport'));
  }
 }
 console.log('PASS guided terrain destinations, keyboard focus and draft preservation');
};
