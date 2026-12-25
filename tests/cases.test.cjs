const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm');
const context={};
vm.runInNewContext(fs.readFileSync(require.resolve('../assets/d8.js'),'utf8'),context);
const api=context.LensCase;
const make=()=>JSON.parse(JSON.stringify(api.capture({
  source:7,baseline:16,radius:2,from:13,to:21,pin:6,limit:9,minimum:9,
  rule:'largest',landmark:0,skipped:[19],facts:[
    {source:0,rule:'required',reference:'Exercise A1'},
    {source:19,rule:'unknown',reference:''}]
},{tab:'rules',layer:'Count',labels:true,cell:7,depth:'code',step:2,scan:3,inspector:false},'Check the bridge.')));
test('case replay recomputes results and reports drift without trusting saved outcomes',()=>{
  const data=make();
  assert.deepEqual(data.results.fits,[21]);
  assert.equal(api.replay(JSON.stringify(data)).changes.length,0);
  data.results.fits=[13];
  data.engine='lens-d8-0';
  const replay=api.replay(JSON.stringify(data));
  assert.equal(replay.previousEngine,'lens-d8-0');
  assert.deepEqual([...replay.changes],['fits']);
  assert.deepEqual([...replay.current.results.fits],[21]);
  assert.match(api.report(replay.current),/Remaining: E2/);
});
test('unrecognized or unsafe cases fail validation',()=>{
  for(const change of [
    s=>s.schema='watershed-lens/999',s=>s.model.heights.pop(),s=>s.model.heights[0][0]=0,
    s=>s.model.routing='other',s=>s.analysis.skipped=[0],s=>s.analysis.pin=25,
    s=>s.analysis.limit=7,s=>s.analysis.facts.push(s.analysis.facts[0]),s=>s.analysis.facts[1].reference='<img>',
    s=>s.notes='a'.repeat(1001),s=>s.view.step=25,s=>s.view.scan=9,s=>s.view.tab='bad',
    s=>s.analysis.facts[0].rule='bad',s=>s.analysis.extra=1,s=>s.results=null
  ]){
    const data=make();change(data);
    assert.throws(()=>api.replay(JSON.stringify(data)),String(change));
  }
  assert.throws(()=>api.replay(JSON.stringify(make()).replace('"limit":9','"limit":1e999')));
  assert.throws(()=>api.replay(' '.repeat(65537)));
  assert.throws(()=>api.replay('{'));
});
test('CSV contains calculated candidate rows and no free text',()=>{
  const data=make();
  data.notes='=untrusted';
  data.analysis.facts[0].reference='=untrusted';
  const csv=api.csv(data);
  assert.doesNotMatch(csv,/untrusted/);
  assert.equal(csv.trim().split('\r\n').length,4);
  assert.match(csv,/B2,9,9,E2,9,10,no,no,yes,yes,,yes,no/);
});
