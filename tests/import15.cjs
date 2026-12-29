const assert=require('node:assert/strict');

module.exports=async function importRecovery(p){
 await p.goto(p.url());
 await p.click('#openElevation');
 await p.waitForSelector('#demCanvas');
 // Rejecting an oversized replacement must leave the actual routing worker alive.
 const active=await p.evaluate(async()=>{
  document.getElementById('demRun').click();
  const worker=activeRoute;
  await loadElevation({size:8388609});
  return !!worker&&activeRoute===worker;
 });
 assert.ok(active);
 await p.waitForSelector('#demMost:visible');
 await p.click('#geoLab > summary');
 await p.click('#geoExample');
 await p.waitForSelector('#deskAdd:enabled',{state:'attached'});
 await p.click('#projectJump');
 await p.click('#deskAdd');
 const prior=await p.innerText('#deskFocus');
 const pixel=await p.innerText('#demCell');
 await p.setInputFiles('#demFile',{name:'short.tif',mimeType:'image/tiff',buffer:Buffer.from('II')});
 await p.locator('#demStatus').filter({hasText:/TIFF header.*Previous grid retained/}).waitFor();
 assert.equal(await p.innerText('#demCell'),pixel);
 assert.ok(await p.isEnabled('#deskAdd'));
 assert.ok(await p.isEnabled('#demAccum'));
 const malformed=Buffer.concat([Buffer.from('{"schema":"watershed-lens/project-1","name":"'),Buffer.from([255]),Buffer.from('","entries":[]}')]);
 await p.setInputFiles('#deskFile',{name:'invalid.json',mimeType:'application/json',buffer:malformed});
 await p.locator('#deskStatus').filter({hasText:/Import failed.*UTF-8/}).waitFor();
 assert.equal(await p.innerText('#deskFocus'),prior);
 // Two valid replacements may finish out of order.
 const title=await p.evaluate(async()=>{
  let finish;
  const delayed=new Promise(resolve=>{finish=resolve});
  const first=loadElevation({name:'older.tif',arrayBuffer:()=>delayed});
  const bytes=sampleBytes().buffer;
  await loadElevation(new File([bytes],'newer.tif'));
  finish(bytes);
  await first;
  return document.getElementById('demTitle').textContent;
 });
 assert.equal(title,'newer.tif');
 assert.ok(await p.isDisabled('#deskAdd'));
 assert.equal(await p.innerText('#deskFocus'),prior);
 console.log('PASS invalid TIFF during routing, bad UTF-8, latest import wins and saved report isolation');
};
