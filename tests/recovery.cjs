const assert=require('node:assert/strict');

module.exports=async function recovery(page){
 // A separate browser profile protects any recovery copy in the calling context.
 const p=await page.context().browser().newPage({offline:true,viewport:{width:320,height:740}});
 p.setDefaultTimeout(7000);
 const key='watershed-lens/project-recovery-1';
 const read=()=>p.evaluate(k=>localStorage.getItem(k),key);
 const protectedOnExit=()=>p.evaluate(()=>!window.dispatchEvent(new Event('beforeunload',{cancelable:true})));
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
  assert.equal(await protectedOnExit(),true);
  assert.match(await p.innerText('#deskCount'),/Only in this tab/);
  assert.equal(await read(),null);
  await press('deskAuto');
  assert.equal(JSON.parse(await read()).name,'Synthetic review');
  assert.equal(await protectedOnExit(),false);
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
  assert.equal(await protectedOnExit(),false);
  assert.match(await p.innerText('#deskCount'),/Recovery copy up to date/);
  assert.equal(await p.inputValue('#deskName'),'Synthetic revision');
  assert.ok(await p.isVisible('#deskReview'));
  await confirm('deskForget',false);
  assert.equal(await read(),raw);
  await confirm('deskForget');
  assert.equal(await read(),null);
  assert.equal(await protectedOnExit(),true);
  assert.ok(await p.isVisible('#deskReview'));
  // A browser can cancel a download after the application requests it.
  await p.evaluate(()=>{
   document.addEventListener('click',function block(event){
    if(!event.target.matches('a[download]'))return;
    event.preventDefault();
    document.removeEventListener('click',block,true);
    document.body.dataset.downloadBlocked='yes';
   },true);
  });
  await press('deskSave');
  assert.equal(await p.getAttribute('body','data-download-blocked'),'yes');
  assert.equal(await protectedOnExit(),true);
  assert.match(await p.innerText('#deskCount'),/Download requested/);
  assert.ok(await p.isVisible('#deskConfirmSave'));
  await p.fill('#deskName','Changed since download');
  assert.ok(await p.isHidden('#deskConfirmSave'));
  assert.equal(await protectedOnExit(),true);
  const [download]=await Promise.all([p.waitForEvent('download'),press('deskSave')]);
  assert.equal(await download.failure(),null);
  assert.equal(await protectedOnExit(),true);
  assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  await press('deskConfirmSave');
  assert.equal(await protectedOnExit(),false);
  assert.equal(await p.evaluate(()=>document.activeElement.id),'deskSave');
  assert.match(await p.innerText('#deskCount'),/You confirmed/);
  await p.fill('#deskName','New edits');
  assert.equal(await protectedOnExit(),true);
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
  assert.equal(await protectedOnExit(),true);
  assert.ok(await p.isVisible('#deskReview'));
  console.log('PASS opt-in recovery, stale copy protection, restore, forget, blocked storage and download confirmation');
 }finally{await p.close()}
};
