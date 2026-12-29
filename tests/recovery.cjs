const assert=require('node:assert/strict');

module.exports=async function recovery(page){
 // A separate browser profile protects any recovery copy in the calling context.
 const p=await page.context().browser().newPage({offline:true,viewport:{width:320,height:740}});
 p.setDefaultTimeout(7000);
 const key='watershed-lens/project-recovery-1';
 const read=()=>p.evaluate(k=>localStorage.getItem(k),key);
 const press=id=>p.locator('#'+id).press('Enter');
 const confirm=async(id,ok=true)=>{
  p.once('dialog',d=>ok?d.accept():d.dismiss());
  await press(id);
 };
 async function open(){
  await press('openElevation');
  await p.waitForSelector('#demCanvas');
  await press('projectDesk > summary');
  await press('deskRecovery > summary');
 }
 try{
  await p.goto(page.url());
  await open();
  await p.fill('#deskName','Synthetic review');
  assert.equal(await read(),null);
  await press('deskAuto');
  assert.equal(JSON.parse(await read()).name,'Synthetic review');
  await press('geoLab > summary');
  await press('geoExample');
  await p.waitForSelector('#deskAdd:enabled');
  await press('deskAdd');
  await p.fill('#deskQuestion','private-sentinel');
  await p.fill('#deskName','Synthetic revision');
  const raw=await read(),saved=JSON.parse(raw);
  assert.equal(saved.entries.length,1);
  assert.equal(saved.entries[0].report.origin,'Simulated point');
  assert.doesNotMatch(raw,/private-sentinel/);
  assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  await p.goto(p.url());
  await open();
  assert.ok(await p.isHidden('#deskReview'));
  await p.fill('#deskName','Keep this');
  await confirm('deskAuto',false);
  assert.equal(await read(),raw);
  await confirm('deskRestore',false);
  assert.equal(await p.inputValue('#deskName'),'Keep this');
  await confirm('deskRestore');
  assert.equal(await p.inputValue('#deskName'),'Synthetic revision');
  assert.ok(await p.isVisible('#deskReview'));
  await confirm('deskForget',false);
  assert.equal(await read(),raw);
  await confirm('deskForget');
  assert.equal(await read(),null);
  assert.ok(await p.isVisible('#deskReview'));
  await press('deskAuto');
  await p.evaluate(k=>localStorage.setItem(k,'broken'),key);
  await p.fill('#deskName','Recoverable tab');
  assert.equal(await read(),'broken');
  await press('deskRestore');
  assert.match(await p.innerText('#deskRecoveryNote'),/Invalid recovery/);
  assert.equal(await p.inputValue('#deskName'),'Recoverable tab');
  await confirm('deskForget');
  await p.evaluate(()=>{Storage.prototype.setItem=()=>{throw new Error('quota')}});
  await press('deskAuto');
  assert.match(await p.innerText('#deskRecoveryNote'),/stopped/);
  await p.evaluate(()=>Object.defineProperty(window,'localStorage',{get(){throw new Error('blocked')}}));
  await press('deskAuto');
  assert.match(await p.innerText('#deskRecoveryState'),/unavailable/);
  assert.ok(await p.isVisible('#deskReview'));
  console.log('PASS opt-in recovery, stale copy protection, restore, forget and blocked storage');
 }finally{await p.close()}
};
