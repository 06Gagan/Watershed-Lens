const assert=require('node:assert/strict');
module.exports=async function inspectShortcuts(p){
 const original=p.viewportSize();
 const press=id=>p.locator('#'+id).press('Enter');
 const focused=async id=>{
  const result=await p.evaluate(()=>{
   const el=document.activeElement,r=el.getBoundingClientRect();
   return [el.id,el.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2))];
  });
  assert.deepEqual(result,[id,true]);
 };
 await p.goto(p.url());
 await p.setViewportSize({width:320,height:740});
 await press('openElevation');
 await p.waitForSelector('#demCanvas');
 await press('geoLab > summary');
 assert.ok(await p.isHidden('#inspectLinks'));
 await press('geoExample');
 await p.waitForSelector('#inspectLinks');
 await press('jumpBasins');
 await focused('basinSummary');
 assert.ok((await p.locator('#pixelThumb').boundingBox()).y<80);
 await press('toggleThumb');
 assert.ok(await p.isHidden('#pixelThumb'));
 await press('returnToMap');
 await focused('demCanvas');
 await p.keyboard.press('ArrowRight');
 assert.equal(await p.innerText('#pixelAddress'),await p.innerText('#demCell'));
 await press('toggleThumb');
 assert.ok(await p.isVisible('#pixelThumb'));
 for(const width of [320,390,1366]){
  await p.setViewportSize({width,height:660});
  await press('jumpEvidence');
  await focused('geoReference');
  await press('jumpSearch');
  await focused('geoArea');
  await press('jumpProject');
  assert.ok(await p.locator('#projectDesk > summary').evaluate(e=>e===document.activeElement));
  assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 }
 await p.fill('#geoRadius','179');
 assert.ok(await p.isHidden('#inspectLinks'));
 assert.equal(await p.inputValue('#geoRadius'),'179');
 await p.setViewportSize(original);
 await p.goto(p.url());
 console.log('PASS mobile map return, collapse, pixel tracking and gauge navigation');
};
