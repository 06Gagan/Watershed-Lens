// Follow the public controls. Plain candidate tables are the independent baseline.
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const {pathToFileURL}=require('node:url');
const {chromium}=require('playwright');
const entry=pathToFileURL(process.argv[2]||require.resolve('../index.html')).href;
const output=process.argv[3];
const id=name=>5*('ABCDE'.indexOf(name[0]))+Number(name[1])-1;
const scenarios=[
  {key:'a',pin:'B2',limit:13,picks:['C4','E4','E2'],required:'D5',excluded:'E5',fit:'D4',groups:['0','4','12','9']},
  {key:'b',pin:'C3',limit:5,picks:['C4','E4','C4'],required:'A3',excluded:'D5',fit:'C4',groups:['1','0','8','16']}
];
async function download(page,button){
  const [d]=await Promise.all([page.waitForEvent('download'),page.click(button)]);
  return fs.readFileSync(await d.path());
}
async function run(browser,s,width,height){
  const p=await browser.newPage({viewport:{width,height}});
  const errors=[];
  p.on('pageerror',err=>errors.push(err.message));
  p.setDefaultTimeout(4000);
  await p.context().setOffline(true);
  await p.goto(entry);
  const press=name=>p.getByRole('button',{name,exact:true}).click();
  for(const answer of ['Pine bridge','Both left columns','East to B4','Reed wins','Keep Pine']){
    await press(answer);
    assert.match(await p.textContent('#feedback'),/You got it/);
    await press(answer==='Keep Pine'?'Finish':'Next challenge →');
  }
  await press('E2');
  await press('Analyze');
  await press('Rules');
  await p.selectOption('#pin',String(id(s.pin)));
  await p.selectOption('#limit',String(s.limit));
  await p.click('#reviewFacts');
  assert.equal(await p.evaluate(()=>document.activeElement.id),'adviceTitle');
  const picks=()=>p.locator('#picks b').allTextContents();
  assert.deepEqual(await picks(),s.picks);
  for(const [name,rule] of [[s.required,'required'],[s.excluded,'excluded']]){
    const i=id(name);
    if(!await p.isVisible('#fact'+i))await p.selectOption('#addFact',String(i));
    await p.selectOption('#fact'+i,rule);
    if(rule==='required'){
      assert.match(await p.textContent('#factSummary'),/possible gauges/);
      assert.equal(await p.isVisible('#compareFit'),false);
    }
  }
  await p.click('#proof'+id(s.required));
  assert.deepEqual(await picks(),s.picks);
  assert.ok((await p.innerText('#ruleTools')).includes('Only '+s.fit+' fits'),'Keep the evidence result beside a traced path');
  assert.equal(await p.isVisible('#compareFit'),true);
  for(const selector of ['#map','#compareFit']){
    const box=await p.locator(selector).boundingBox();
    assert.ok(box.y>=-1 && box.y+box.height<=height+1,selector+' should be in view at '+width);
  }
  await p.click('#compareFit');
  assert.deepEqual(await p.locator('#groups b').allTextContents(),s.groups);
  await press('Rules');
  await p.click('#openCaseTools');
  await p.fill('#ref'+id(s.required),'Exercise '+s.key+' · upstream record');
  await p.fill('#ref'+id(s.excluded),'Exercise '+s.key+' · downstream record');
  await p.fill('#caseNotes',s.required+' must reach the gauge. '+s.excluded+' must miss it.');
  const json=await download(p,'#saveCase'), csv=await download(p,'#saveTable');
  const saved=JSON.parse(json);
  assert.deepEqual(saved.results.fits,[id(s.fit)]);
  const [header,...rows]=csv.toString().trim().split(/\r?\n/).map(line=>line.split(','));
  const table=fs.readFileSync(path.join(__dirname,'../fixtures/review-'+s.key+'.csv'),'utf8').trim().split(/\r?\n/).slice(1);
  assert.equal(rows.length,table.length);
  for(const line of table){
    const [name,distance,count,onPath,req,exc]=line.split(',');
    const row=rows.find(r=>r[3]===name);
    const d2=distance.startsWith('sqrt')?Number(distance.slice(5,-1)):Number(distance)**2;
    assert.deepEqual([Number(row[4]),row[5],saved.results.pinPath.includes(id(name))?'yes':'no',
      row[header.indexOf(s.required+'_required')],row[header.indexOf(s.excluded+'_excluded')]],
      [d2,count,onPath,req,exc],name);
    assert.equal(row[9],name===s.fit?'yes':'no');
  }
  await p.reload();
  await press('Analyze');
  await p.click('#caseTools summary');
  await p.setInputFiles('#readCase',{name:'replay.json',mimeType:'application/json',buffer:json});
  await p.click('#applyCase');
  assert.match(await p.textContent('#caseStatus'),/match the new calculation/);
  assert.deepEqual(JSON.parse(await download(p,'#saveCase')),saved);
  await p.click('#seeReport');
  assert.ok((await p.textContent('#previewReport')).includes('Remaining: '+s.fit));
  assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  assert.deepEqual(errors,[]);
  if(output){
    fs.writeFileSync(path.join(output,'case-'+s.key+'.json'),json);
    fs.writeFileSync(path.join(output,'candidates-'+s.key+'.csv'),csv);
    fs.writeFileSync(path.join(output,'report-'+s.key+'.txt'),await p.textContent('#previewReport'));
  }
  console.log('PASS',s.key,width+'x'+height,'lesson, rules, evidence, comparison, CSV baseline and offline replay');
  await p.close();
}
(async()=>{
  const b=await chromium.launch();
  try{
    for(const s of scenarios)for(const [w,h] of [[320,740],[360,780],[1100,900]])await run(b,s,w,h);
  }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
