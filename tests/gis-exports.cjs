const {chromium}=require('playwright');
const path=require('node:path');
const dir=process.argv[2];
(async()=>{
 const browser=await chromium.launch();
 try{
  const page=await browser.newPage({offline:true});
  page.setDefaultTimeout(6000);
  await page.goto(require('node:url').pathToFileURL(path.resolve(process.argv[3] || 'index.html')).href);
  await page.click('#openElevation');
  await page.waitForSelector('#demInfo:visible');
  for(const name of ['raw','control','filled','slope','gap']){
   if(name==='control'){
    await page.click('#demMiddle');
    await page.click('#fillEdges');
    await page.waitForSelector('#fillEdges[aria-pressed=true]');
   }
   if(name==='slope'||name==='gap'){
    await page.setInputFiles('#demFile',path.join(dir,name+'.tif'));
    await page.getByText(name+'.tif',{exact:true}).waitFor();
   }
   await page.click(name==='filled'?'#resolveFlats':'#demRun');
   await page.waitForSelector(name==='filled'?'#flatLayer[aria-pressed=true]':'#demMost:visible');
   await page.click(name==='raw'?'#demMost':'#demMiddle');
   if(name==='slope'||name==='gap')await page.evaluate(()=>selectPixel(dem.width*dem.height-1,true));
   console.log(name,await page.innerText('#demCell'),await page.innerText('#demFlowInfo'));
   if(!await page.locator('#gisPanel').evaluate(el=>el.open))await page.click('#gisPanel summary');
   for(const [button,ext] of [['Mask','tif'],['Path','geojson'],['Table','csv']]){
    const download=page.waitForEvent('download');
    await page.click('#gis'+button);
    await (await download).saveAs(path.join(dir,name+'-lens.'+ext));
   }
  }
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
