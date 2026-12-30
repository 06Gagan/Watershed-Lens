const assert=require('node:assert/strict');
const fs=require('node:fs/promises');

module.exports=async function geoReport(page){
 await page.goto(page.url());
 await page.setViewportSize({width:320,height:740});
 const press=id=>page.locator('#'+id).press('Enter');
 const panel=page.locator('#geoReport');
 // Pace the burst of keyboard exports on fast runners. Still require a real
 // download from each individual keypress and verify the resulting bytes.
 let nextExport=0;
 async function save(id){
  const delay=nextExport-performance.now();
  if(delay>0)await new Promise(resolve=>setTimeout(resolve,delay));
  nextExport=performance.now()+160;
  const [file]=await Promise.all([page.waitForEvent('download'),press(id)]);
  const contents=await fs.readFile(await file.path(),'utf8');
  assert.doesNotMatch(contents,/private-sentinel/);
  return contents;
 }
 async function inspect(){
  await panel.waitFor({state:'visible'});
  if(!await panel.evaluate(node=>node.open))await press('geoReport > summary');
  const preview=await page.innerText('#geoPreview');
  assert.ok(preview.trim().length>0);
  assert.equal(await save('geoText'),await page.textContent('#geoPreview'));
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  return JSON.parse(await save('geoJson'));
 }
 await press('openElevation');
 await page.waitForSelector('#demCanvas');
 await press('blackwood > summary');
 await page.waitForSelector('#bwResult:not(:empty)');
 for(const [surface,rule,area,overlap] of [[0,0,'3.4150','11.12'],[0,1,'3.4750','11.31'],[1,0,'29.1175','94.26'],[1,1,'29.1775','94.44']]){
  await page.selectOption('#bwSurface',{index:surface});
  await page.selectOption('#bwRule',{index:rule});
  const result=await page.innerText('#bwResult');
  assert.ok(result.includes(area+' km²')&&result.includes(overlap+'%'),result);
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 }
 await press('blackwood > summary');
 await press('geoLab > summary');
 assert.ok(await panel.isHidden());
 await page.locator('#caseNotes').evaluate(node=>node.value='private-sentinel');
 await page.locator('#linkId').evaluate(node=>node.value='private-sentinel');
 await press('geoExample');
 await page.waitForSelector('#geoBasins:visible');
 await press('geoTrial');
 const trial=await inspect();
 assert.match(await page.innerText('#geoLimits'),/Practice scenario/);
 assert.equal(trial.outcome,'unique-match');
 await page.selectOption('#geoPair','near');
 assert.deepEqual((await inspect()).overlap,trial.overlap);
 assert.equal(trial.stationId,null);
 assert.equal(trial.evidence.simulated,true);
 assert.deepEqual([trial.evidence.area,trial.evidence.tolerance],[4.2,1]);
 assert.deepEqual([trial.radiusM,trial.minAreaKm2,trial.total,trial.survivors],[300,1,10,1]);
 assert.deepEqual([trial.nearest,trial.largest,trial.winner],[47035,46783,47549]);
 assert.equal(trial.overlap.shared,0);
 assert.equal(trial.overlap.union,1414);
 assert.equal(new Set(trial.candidates.map(c=>c.index)).size,10);
 assert.equal(trial.candidates.find(c=>c.index===trial.winner).cells,656);
 await page.fill('#geoTolerance','10');
 assert.ok(await panel.isHidden());
 await press('geoTest');
 assert.equal((await inspect()).winner,-1);
 await page.fill('#geoRadius','100');
 assert.ok(await panel.isHidden());
 await press('geoFind');
 const empty=await inspect();
 assert.equal(empty.outcome,'no-hit');
 assert.deepEqual([empty.radiusM,empty.total,empty.survivors],[100,0,0]);
 assert.deepEqual([empty.nearest,empty.largest,empty.winner],[-1,-1,-1]);
 assert.deepEqual(empty.candidates,[]);
 assert.equal(empty.overlap,null);
 await page.fill('#geoRadius','300');
 await press('linkStation > summary');
 await press('linkApply');
 const dutton=await inspect();
 assert.match(await page.innerText('#geoLimits'),/No published area.*No independent boundary/);
 assert.equal(dutton.outcome,'inconclusive');
 assert.deepEqual(dutton.overlap,{shared:728,union:732});
 assert.equal(dutton.stationId,'USGS-425327122100600');
 assert.equal(dutton.evidence.area,null);
 assert.equal(dutton.evidence.simulated,false);
 assert.deepEqual([dutton.total,dutton.survivors,dutton.nearest,dutton.winner],[7,7,49986,-1]);
 assert.ok(Math.abs(dutton.candidates.find(c=>c.index===49986).distanceM-213.373)<.001);
 // Synthetic evidence picks a disjoint 329-cell basin. The two default rules
 // instead share 728/732 cells. Neither comparison may overwrite the other.
 await page.fill('#geoReference','2.1056');
 await page.fill('#geoTolerance','0');
 await press('geoTest');
 await page.selectOption('#geoPair','near');
 assert.match(await page.innerText('#basinSummary'),/0 cells of 1057/);
 const disjoint=await inspect();
 assert.deepEqual(disjoint.comparison,{pair:'near',shared:0,union:1057});
 assert.deepEqual(disjoint.overlap,dutton.overlap);
 assert.match(await page.innerText('#geoPreview'),/Nearest vs evidence match.*0 shared cells of 1057/i);
 await press('projectDesk > summary');
 await press('deskAdd');
 await page.selectOption('#geoPair','large');
 assert.deepEqual((await inspect()).comparison,{pair:'large',shared:0,union:1061});
 await page.selectOption('#geoPair','rules');
 const {comparison,...defaultPair}=disjoint;
 assert.deepEqual(await inspect(),defaultPair);
 const project=await save('deskSave');
 assert.deepEqual(JSON.parse(project).entries[0].report,disjoint);
 page.once('dialog',d=>d.accept());
 await press('deskNew');
 await page.setInputFiles('#deskFile',{name:'case.json',mimeType:'application/json',buffer:Buffer.from(project)});
 await page.waitForSelector('#deskReview:visible');
 await press('deskReport > summary');
 await page.waitForSelector('#deskDownload:enabled');
 assert.match(await save('deskDownload'),/Nearest vs evidence match.*0 shared cells of 1057/i);
 for(const [q,expected] of [
  ['How much land overlaps between nearest and evidence match?',/\b0%/],
  ['How much land overlaps?',/\b0%/],
  ['How much land overlaps between largest and nearest?',/99\.45%/]
 ]){
  await page.fill('#deskQuestion',q);
  await press('deskQuestion');
  assert.match(await page.innerText('#deskReply'),expected);
 }
 page.once('dialog',d=>d.accept());
 await press('deskNew');
 await press('projectDesk > summary');
 await page.fill('#geoX','0');
 assert.ok(await page.isHidden('#geoLimits'));
 await press('geoFind');
 assert.ok(await panel.isHidden());
 await press('geoExample');
 await press('geoTrial');
 await page.locator('#geoRanks button').nth(1).press('Enter');
 await press('geoTrace');
 const conflict=await inspect();
 assert.equal(conflict.outcome,'conflict');
 assert.equal(conflict.survivors,0);
 assert.equal(conflict.evidence.source,46783);
 await page.fill('#geoTolerance','101');
 await press('geoTest');
 assert.ok(await panel.isHidden());
 console.log('PASS keyboard report downloads, preview, privacy, stale edits, no hit and Dutton Creek');
};
