// Export in Chromium and open the same bytes in a different browser offline.
const {chromium,firefox}=require('playwright');
const {pathToFileURL}=require('node:url');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const entry=pathToFileURL(process.argv[2]||require.resolve('../index.html')).href;
async function run(engine,fn){
  const browser=await engine.launch();
  try{
    const page=await browser.newPage({viewport:{width:360,height:780}});
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    page.setDefaultTimeout(5000);
    await page.context().setOffline(true);
    await page.goto(entry);
    await page.click('#analyze');
    await fn(page);
    assert.deepEqual(errors,[]);
  }finally{await browser.close()}
}
async function download(page,id){
  const [file]=await Promise.all([page.waitForEvent('download'),page.click(id)]);
  return fs.readFileSync(await file.path());
}
async function open(page,buffer){
  await page.setInputFiles('#readCase',{name:'test.json',mimeType:'application/json',buffer});
  await page.waitForFunction(()=>!document.querySelector('#pendingCase').hidden ||
    document.querySelector('#caseStatus').textContent.includes('Cannot open case'));
}
(async()=>{
  let bytes;
  await run(chromium,async p=>{
    await p.click('#useCell');
    await p.click('#codeDepth');
    await p.click('#compass [data-step="3"]');
    await p.locator('#traceStep').press('ArrowRight');
    await p.selectOption('#layer','Count');
    await p.check('#labels');
    await p.click('#outletsView');
    await p.click('#r2');
    await p.selectOption('#baseline','16');
    await p.click('#compareView');
    await p.selectOption('#fromGauge','13');
    await p.click('#rulesView');
    await p.click('#largest');
    await p.click('#yesNext');
    await p.click('#proof0');
    await p.click('#caseTools summary');
    await p.fill('#ref0','Synthetic exercise · A1 upstream');
    await p.fill('#caseNotes','A1 must reach this gauge.');
    bytes=await download(p,'#saveCase');
    assert.deepEqual(JSON.parse(bytes).results.fits,[21]);
    assert.match((await download(p,'#saveTable')).toString(),/B2,9,9,E2,9,10/);
    await p.click('#seeReport');
    assert.match(await p.innerText('#previewReport'),/Remaining: E2/);
    assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    await p.evaluate(()=>{window.print=()=>{}});
    await p.click('#printCase');
    await p.emulateMedia({media:'print'});
    assert.ok(await p.isVisible('#printReport'));
    assert.equal(await p.isVisible('#valleys'),false);
    assert.match(await p.innerText('#printReport'),/Synthetic exercise/);
  });
  await run(firefox,async p=>{
    await p.click('#caseTools summary');
    await open(p,bytes);
    assert.match(await p.textContent('#caseStatus'),/match the new calculation/);
    await p.click('#applyCase');
    assert.match(await p.textContent('#factSummary'),/Only E2 fits/);
    assert.equal(await p.inputValue('#ref0'),'Synthetic exercise · A1 upstream');
    assert.equal(await p.inputValue('#caseNotes'),'A1 must reach this gauge.');
    assert.equal(await p.inputValue('#layer'),'Count');
    assert.deepEqual(JSON.parse(await download(p,'#saveCase')),JSON.parse(bytes));
    await p.click('#inspectView');
    assert.equal(await p.inputValue('#traceStep'),'1');
    assert.match(await p.textContent('#scanResult'),/Step 4 of 8/);
    await p.click('#outletsView');
    assert.equal(await p.inputValue('#baseline'),'16');
    assert.match(await p.textContent('#proposal'),/Suggested E4/);
    await p.click('#compareView');
    assert.equal(await p.inputValue('#fromGauge'),'13');
    const changed=JSON.parse(bytes);
    changed.engine='lens-d8-0';
    changed.results.fits=[13];
    await open(p,Buffer.from(JSON.stringify(changed)));
    assert.match(await p.textContent('#caseStatus'),/Engine changed.*differ for fits/);
    await p.click('#cancelCase');
    assert.equal(await p.getAttribute('#compareView','aria-pressed'),'true');
    for(const bad of [Buffer.from('{'),Buffer.alloc(65537)]){
      await open(p,bad);
      assert.match(await p.textContent('#caseStatus'),/Cannot open case/);
      assert.equal(await p.inputValue('#caseNotes'),'A1 must reach this gauge.');
      assert.equal(await p.isVisible('#pendingCase'),false);
    }
  });
  console.log('PASS Chromium to Firefox offline replay, CSV, print layout, drift and invalid imports');
})().catch(e=>{console.error(e);process.exitCode=1});
