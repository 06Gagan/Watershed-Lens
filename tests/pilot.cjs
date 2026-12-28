// Offline rehearsal only. Use disposable browser downloads.
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');
const {pathToFileURL} = require('node:url');
const {chromium} = require('playwright');
const source = process.argv[2]==='--source';
const root = source?path.resolve(__dirname,'../docs/review'):path.resolve(process.argv[2]);
const build = source?'rehearsal':JSON.parse(fs.readFileSync(path.join(root,'manifest.json'),'utf8')).appCommit.slice(0,12);

async function run(browser,track) {
  const page=await browser.newPage({offline:true,viewport:{width:360,height:780}});
  const errors=[];
  page.setDefaultTimeout(3500);
  page.on('pageerror',err=>errors.push(err.message));
  page.on('request',r=>{if(!r.url().startsWith('file:'))errors.push(r.url())});
  await page.goto(pathToFileURL(path.join(root,'facilitator.html')).href);
  if(source)await page.fill('#build',build);
  await page.selectOption('#track',track);
  assert.equal(await page.inputValue('#build'),build);
  assert.equal(await page.locator('details[open]').count(),0);
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
  if(track==='analyst'){
    const second=page.locator('fieldset').last();
    assert.match(await second.locator('details').first().textContent(),/Water from D5/);
    assert.match(await second.locator('details').last().textContent(),/Only C4/);
  }
  await page.fill('[name=session]','X00');
  await page.fill('[name=context]','Synthetic test');
  await page.locator('.start').first().click();
  assert.match(await page.innerText('#message'),/permission/);
  await page.check('#consent');
  await page.locator('.start').first().click();
  assert.ok(await page.isDisabled('#track'));
  await page.locator('.stop').first().click();
  await page.selectOption('[name=task1_outcome]','Assisted correct');
  await page.selectOption('[name=task2_outcome]','Skipped');
  await page.click('#save');
  assert.match(await page.innerText('#message'),/help given/);
  await page.fill('[name=task1_help]','Rehearsal');
  const [download]=await Promise.all([page.waitForEvent('download'),page.click('#save')]);
  const data=JSON.parse(fs.readFileSync(await download.path(),'utf8'));
  assert.equal(data.build,build);
  assert.equal(data.track,track);
  assert.equal(data.task1_help,'Rehearsal');
  assert.match(data.task1_time,/^\d+ s$/);
  assert.equal(data.task2_time,'Not timed');
  assert.equal(data.task2_outcome,'Skipped');
  assert.deepEqual(errors,[]);
  await page.close();
  console.log('PASS offline facilitator rehearsal',track);
}
(async()=>{
  const browser=await chromium.launch();
  try{for(const track of ['learner','analyst'])await run(browser,track)}
  finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
