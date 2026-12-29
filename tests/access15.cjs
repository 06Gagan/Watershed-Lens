const assert=require('node:assert/strict');

// Open controls that are collapsed during the first-screen accessibility check.
module.exports=async function access15(page){
 const viewport=page.viewportSize();
 const press=id=>page.locator('#'+id).press('Enter');
 const scan=async label=>{
  const result=await page.evaluate(async()=>{
   const issues=(await axe.run()).violations.map(v=>[v.id,v.nodes.map(n=>n.target)]);
   return {issues,overflow:document.documentElement.scrollWidth>innerWidth};
  });
  assert.deepEqual(result,{issues:[],overflow:false},label);
 };
 const tab=async id=>{
  await page.keyboard.press('Tab');
  const state=await page.evaluate(()=>{
   const e=document.activeElement,r=e.getBoundingClientRect();
   return [e.id,e.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2)),
    parseFloat(getComputedStyle(e).outlineWidth)>0];
  });
  assert.deepEqual(state,[id,true,true],'Tab to '+id);
 };
 try{
  await page.setViewportSize({width:320,height:740});
  await page.goto(page.url());
  await page.addScriptTag({path:require.resolve('axe-core/axe.min.js')});
  await press('analyze');
  await press('rulesView');
  await scan('Rules');
  await press('guideRules');
  await tab('guideRadius');
  await page.keyboard.press('ArrowRight');
  assert.match(await page.getAttribute('#guideRadius','aria-valuetext'),/cell widths/);
  await scan('Compare outlets dialog');
  await page.keyboard.press('Escape');
  await press('openElevation');
  await page.waitForSelector('#demCanvas');
  await press('terrainGuide > summary');
  await tab('guideGauge');
  await scan('Where to start');
  await page.keyboard.press('Enter');
  await press('geoExample');
  await page.waitForSelector('#projectJump');
  await press('projectJump');
  await press('deskAdd');
  await press('deskRecovery > summary');
  await tab('deskAuto');
  await press('deskReport > summary');
  await page.waitForSelector('#deskDownload:enabled');
  await tab('deskDownload');
  await tab('deskPreview');
  await scan('Open recovery and report preview');
  await page.setViewportSize({width:568,height:320});
  await press('blackwood > summary');
  assert.ok((await page.locator('#blackwood > summary').boundingBox()).height>=44);
  await tab('bwSurface');
  await tab('bwRule');
  await page.emulateMedia({forcedColors:'active'});
  await press('taskRouting');
  for(const group of ['demTasks','demLayers','analysisTasks']){
   if(group==='analysisTasks')await press('analyze');
   const cue=await page.locator('#'+group+' button[aria-pressed=true]').evaluate(el=>getComputedStyle(el).textDecorationLine);
   assert.match(cue,/underline/,group+' needs a non-color active cue');
  }
  console.log('PASS expanded controls, axe, landscape keyboard focus and forced-color selection cues');
 }finally{
  await page.emulateMedia({forcedColors:null});
  if(viewport)await page.setViewportSize(viewport);
 }
};
