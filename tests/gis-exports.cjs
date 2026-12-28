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
  const angles=await page.evaluate(()=>{
   const {width,height,values,valid}=dem;
   return Array.from(valid,(_,i)=>TerrainGrid.split(width,height,values,valid,i,'dinf').angle??-1);
  });
  require('node:fs').writeFileSync(path.join(dir,'raw-angles.json'),JSON.stringify(angles));
  async function exportPixel(name){
   console.log(name,await page.innerText('#demCell'),await page.innerText('#demFlowInfo'));
   await page.click('#taskExport');
   for(const [button,ext] of [['Mask','tif'],['Path','geojson'],['Table','csv']]){
    const download=page.waitForEvent('download');
    await page.click('#gis'+button);
    await (await download).saveAs(path.join(dir,name+'-lens.'+ext));
   }
  }
  for(const name of ['raw','control','filled','slope','gap']){
   if(name==='control'){
    await page.click('#demMiddle');
    await page.click('#taskRouting');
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
   await exportPixel(name);
   if(name==='raw'){
    await page.click('#taskRouting');
    await page.click('#mcLab > summary');
    await page.click('#mcCreek');
    for(const error of ['1','0']){
     await page.fill('#mcError',error);
     await page.click('#mcRun');
     await page.waitForSelector('#mcResults:visible');
     for(const [id,ext] of [['mcRaster','tif'],['mcSave','json']]){
      const event=page.waitForEvent('download');
      await page.click('#'+id);
      await (await event).saveAs(path.join(dir,'mc-'+error+'.'+ext));
     }
    }
    await page.click('#mcLab > summary');
    // Locate the first pixel in UTM metres, then step one 80 m cell south.
    await page.click('#taskInspect');
    await page.click('#geoLab > summary');
    for(const key of ['example','dutton']){
     if(key==='example'){
      await page.click('#geoExample');
      await page.click('#geoTrial');
      await page.click('#geoReport > summary');
     }else{
      await page.click('#linkStation > summary');
      await page.click('#linkApply');
     }
     const event=page.waitForEvent('download');
     await page.click('#geoJson');
     const file=path.join(dir,key+'-report.json');
     await (await event).saveAs(file);
     const fs=require('node:fs');
     const report=JSON.parse(fs.readFileSync(file,'utf8'));
     for(const i of new Set([report.nearest,report.largest,report.winner])){
      if(i<0)continue;
      const mask=await page.evaluate(index=>Array.from(basinMask(dem,demFlow,index)),i);
      fs.writeFileSync(path.join(dir,'basin-'+i+'.bin'),Buffer.from(mask));
     }
    }
    await page.click('#geoLab > summary');
    await page.fill('#demX','576120');
    await page.fill('#demY','4750820');
    await page.click('#demLookup button');
    await exportPixel('north');
    await page.locator('#demCanvas').press('ArrowDown');
    await exportPixel('south');
   }
   if(name==='raw'||name==='gap'){
    await page.click('#taskRouting');
    await page.click('#senseLab > summary');
    if(name==='raw')await page.click('#senseDemo');
    await page.waitForSelector('#senseReport:visible');
    await page.click('#shareExports > summary');
    const save=async(button,suffix)=>{
     const event=page.waitForEvent('download');
     await page.click(button);
     const file=await event;
     await file.saveAs(path.join(dir,name+'-'+suffix));
    };
    await save('#saveComparison','comparison.csv');
    for(const [j,model] of ['mfd-p1','mfd-p2','mfd-p4','d8','dinf'].entries()){
     if(j===3)await page.click('#byMethod');
     await page.locator('#senseChoices button').nth(j%3).click();
     await save('#saveShare',model+'.tif');
    }
    await page.click('#byPower');
    await page.click('#shareExports > summary');
    await page.click('#senseLab > summary');
   }
  }
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
