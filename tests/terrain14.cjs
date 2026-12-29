const assert=require('node:assert/strict');

module.exports=async function terrainDashboard(page){
 await page.setViewportSize({width:1366,height:768});
 await page.goto(page.url());
 await page.click('#openElevation');
 await page.waitForSelector('#demCanvas');
 assert.match(await page.innerText('#demSize'),/256 × 256.*80 m.*32610/);
 await page.locator('#demCanvas').press('ArrowRight');
 const checkPixel=async()=>{
  const pixel=await page.innerText('#demCell');
  const value=await page.innerText('#demHeight');
  assert.equal(await page.textContent('#demMapPixel'),pixel+' · '+value);
 };
 await checkPixel();
 await page.locator('#taskRouting').press('Enter');
 assert.equal(await page.textContent('#demMapTask'),'Routing');
 await page.locator('#terrainData').scrollIntoViewIfNeeded();
 const frame=await page.locator('#demFrame').boundingBox();
 assert.ok(frame.y>=0&&frame.y+frame.height<=768,'The wide map remains visible while reviewing routing.');
 for(const [width,height] of [[761,690],[568,320],[390,844],[320,740]]){
  await page.setViewportSize({width,height});
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'Terrain width '+width);
  const zoom=await page.locator('#demZoomGroup').boundingBox();
  assert.ok(zoom.height<=55,'Zoom controls stay together at '+width);
 }
 await page.locator('#taskInspect').press('Enter');
 assert.equal(await page.textContent('#demMapTask'),'Inspect');
 await checkPixel();
 console.log('PASS terrain dashboard, sticky map, active pixel and grouped zoom');
};
