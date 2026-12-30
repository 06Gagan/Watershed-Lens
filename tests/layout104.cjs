const assert=require('node:assert/strict');

module.exports=async function elevationLayout(page){
 const original=page.viewportSize();
 await page.setViewportSize({width:1366,height:660});
 await page.goto(page.url());
 await page.click('#openElevation');
 const map=page.locator('#demCanvas');
 await map.waitFor();
 const press=id=>page.locator('#'+id).press('Enter');
 await press('taskRouting');
 await press('demRun');
 await page.waitForSelector('#demMost');
 let below;
 for(const [width,height] of [[1366,649],[1366,650],[1366,660],[1366,500],[761,500],[1920,1080]]){
  await page.setViewportSize({width,height});
  await page.evaluate(()=>scrollTo(0,300));
  const box=await map.boundingBox();
  const left=await page.locator('#terrainMap').boundingBox();
  const zoom=await page.locator('#demZoomGroup').boundingBox();
  const size=width+' × '+height;
  assert.ok(box.y>=0&&box.y+box.height<=height,'Map stays in view at '+size);
  assert.ok(zoom.y>=0&&zoom.y+zoom.height<=height,'Zoom stays reachable at '+size);
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'Page fits at '+size);
  if(height===649)below=box.width;
  if(height===650)assert.ok(Math.abs(box.width-below)<=2,'One extra pixel cannot shrink the map');
  if(height===660)assert.ok(box.width>=left.width*.85,'Map uses at least 85% of its column');
  if(width===1366&&height===500){
   await press('demIn');
   assert.equal(await page.innerText('#demScale'),'2×');
   const initial=await page.innerText('#demCell');
   await map.press('ArrowRight');
   assert.notEqual(await page.innerText('#demCell'),initial);
   await press('demOut');
   await page.evaluate(()=>scrollTo(0,document.body.scrollHeight));
   const credit=await page.locator('#demCredit a').boundingBox();
   assert.ok(credit.y>=0&&credit.y+credit.height<=height,'Map footer reachable');
  }
 }
 await page.setViewportSize(original);
 console.log('PASS continuous Elevation sizing, map visibility and short-screen keyboard controls');
};
