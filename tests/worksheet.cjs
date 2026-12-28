const assert=require('node:assert/strict');

module.exports=async function worksheet(page){
 await page.setViewportSize({width:320,height:740});
 await page.goto(page.url());
 const panel=page.locator('#classroom');
 await panel.locator(':scope > summary').press('Enter');
 assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 const before=await page.evaluate(()=>currentSnapshot());
 const print=panel.locator('#printWorksheet');
 const copy=page.locator('body > .d8Worksheet');
 await page.evaluate(()=>{window.print=()=>{window.printRequested=true}});
 try{
  await print.press('Enter');
  assert.ok(await page.evaluate(()=>window.printRequested));
  await page.emulateMedia({media:'print'});
  assert.ok(await copy.isVisible());
  assert.ok(await panel.isHidden());
  assert.equal(await copy.locator('button,input,textarea').count(),0);
  assert.deepEqual(await copy.locator('td').allTextContents(),
    [15,13,7,14,14,9,13,12,15,15,13,6,14,14,9,13,12,15].map(String));
  await page.evaluate(()=>window.dispatchEvent(new Event('afterprint')));
  assert.equal(await copy.count(),0);
  assert.ok(await panel.isVisible());
  assert.deepEqual(await page.evaluate(()=>currentSnapshot()),before);
 }finally{
  await page.emulateMedia({media:'screen'});
  await page.goto(page.url());
 }
 console.log('PASS blank D8 worksheet, mobile keyboard, print isolation and restoration');
};
