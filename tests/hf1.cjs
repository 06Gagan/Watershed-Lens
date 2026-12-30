const assert=require('node:assert/strict');
module.exports=async function paths(p){
 const viewport=p.viewportSize();
 const box=id=>p.locator('#'+id).boundingBox();
 for(const [width,height] of [[320,740],[683,384],[1366,768],[1920,1080]]){
  await p.setViewportSize({width,height});
  await p.goto(p.url());
  assert.deepEqual(await p.locator('.pathLevel').allInnerTexts().then(tags=>tags.map(s=>s.split(' · ')[0])),['Beginner','Practice','Advanced','Advanced']);
  if(width===320)assert.ok((await box('choices')).y+(await box('choices')).height<=height);
  await p.click('#analyze');
  await p.evaluate(()=>scrollTo(0,document.documentElement.scrollHeight));
  const map=await box('board');
  if(width>760)assert.ok(map.y>=0&&map.y+map.height<=height,JSON.stringify(map));
  await p.locator('#openStations').press('Enter');
  await p.click('#stationPractice > summary');
  const table=await box('stationPractice'),file=await box('stationFile');
  assert.ok(width>760?file.x>table.x+table.width:file.y>=table.y+table.height);
  assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 }
 await p.setViewportSize(viewport);
 await p.goto(p.url());
};
