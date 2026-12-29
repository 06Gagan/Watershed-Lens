// Pass actual downloaded gauge projects between clean browser profiles.
const assert=require('node:assert/strict');
const fs=require('node:fs/promises');
const {pathToFileURL}=require('node:url');
const {chromium,firefox,webkit}=require('playwright');
const entry=pathToFileURL(process.argv[2]||require.resolve('../index.html')).href;

async function check(engine,previous,closeLoop=false){
 const browser=await engine.launch();
 try{
  // Playwright WebKit's offline emulation can prevent even file: navigation.
  // Monitor every engine for accidental network requests, including worker requests.
  const context=await browser.newContext({offline:engine!==webkit,viewport:{width:390,height:844}});
  const failures=[];
  context.on('request',r=>{if(/^https?:/.test(r.url()))failures.push(r.url())});
  context.on('weberror',err=>failures.push(err.error().message));
  const page=await context.newPage();
  page.setDefaultTimeout(15000);
  await page.goto(entry);
  if(previous){
   await page.click('#openElevation');
   await page.click('#projectDesk > summary');
   await page.setInputFiles('#deskFile',{name:'transfer.json',mimeType:'application/json',buffer:Buffer.from(previous.raw)});
   await page.waitForSelector('#deskPair:visible');
   await page.click('#deskReport > summary');
   await page.waitForSelector('#deskDownload:enabled');
   assert.equal(await page.textContent('#deskPreview'),previous.text);
   const [file]=await Promise.all([page.waitForEvent('download'),page.click('#deskDownload')]);
   assert.equal(await fs.readFile(await file.path(),'utf8'),previous.text);
   console.log('PASS identical Dutton report',previous.from,'→',engine.name());
  }
  let project;
  if(!closeLoop){
   project=await require('./projects-browser.cjs')(page);
   project.from=engine.name();
   if(engine===webkit){
    await require('./mobile-learn.cjs')(page);
    await require('./discover14.cjs')(page);
    await require('./geo-report.cjs')(page);
    await require('./terrain14.cjs')(page);
   }
  }
  assert.deepEqual(failures,[]);
  console.log('PASS',engine.name(),browser.version(),'without HTTP requests or page errors');
  return project;
 }finally{await browser.close()}
}
(async()=>{
 let project;
 for(const engine of [chromium,firefox,webkit])project=await check(engine,project);
 await check(chromium,project,true);
})().catch(err=>{console.error(err);process.exitCode=1});
