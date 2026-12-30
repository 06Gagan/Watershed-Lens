const assert=require('node:assert/strict');

module.exports=async function onboarding(page){
 const previous=page.viewportSize();
 const press=id=>page.locator('#'+id).press('Enter');
 for(const [width,height] of [[320,740],[1366,660]]){
  await page.setViewportSize({width,height});
  await page.goto(page.url());
  const paths=page.getByRole('group',{name:'Choose a starting point'});
  for(const [name,level] of [['Read an arrow','Start here'],['Compare outlets','Practice'],['Locate a gauge','Real terrain']]){
   const button=paths.getByRole('button',{name,exact:true});
   assert.ok(await button.isVisible());
   assert.equal(await button.locator('small').innerText(),level);
   assert.ok((await button.boundingBox()).height>=44);
  }
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  const arrived=()=>page.waitForFunction(()=>document.querySelector('#geoLab').open&&
   document.activeElement===document.querySelector('#geoLab > summary'));
  await press('guideReal');
  await arrived();
  await page.fill('#geoRadius','175');
  await press('taskExport');
  await press('learn');
  await press('guideReal');
  await arrived();
  assert.equal(await page.inputValue('#geoRadius'),'175');
  assert.ok(await page.isHidden('#geoReport'));
  assert.equal(await page.getAttribute('#taskInspect','aria-pressed'),'true');
 }
 await page.setViewportSize(previous);
 await page.goto(page.url());
 console.log('PASS task levels and keyboard handoff to a new and existing gauge draft');
};
