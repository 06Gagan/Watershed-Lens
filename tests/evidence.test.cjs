const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const os=require('node:os');
const path=require('node:path');
const {execFileSync}=require('node:child_process');
const {run,observe}=require('../scripts/evidence.cjs');

function fixture(t) {
  const root=fs.mkdtempSync(path.join(os.tmpdir(),'lens-record-'));
  t.after(()=>fs.rmSync(root,{recursive:true,force:true}));
  const put=(name,value)=>fs.writeFileSync(path.join(root,name),value);
  const git=(...args)=>execFileSync('git',args,{cwd:root,stdio:'ignore'});
  git('init','-q');
  put('.gitignore','private/\n');
  fs.mkdirSync(path.join(root,'tests'));
  put('tests/a02-reference.cjs','process.exit(0)');
  put('tests/verify.cjs','process.exit(0)');
  git('add','.gitignore','tests');
  git('-c','user.name=Fixture','-c','user.email=fixture@example.invalid','-c','commit.gpgsign=false',
    '-c','core.hooksPath=disabled-hooks','commit','-qm','Synthetic test only');
  const record=(...args)=>run(root,['01.1',...args]);
  const read=()=>fs.readFileSync(path.join(root,'private/development/01.1.jsonl'),'utf8').trim()
    .split('\n').map(s=>JSON.parse(s));
  return {root,put,record,read};
}

test('record only the current active settings, never a prior turn or message',t=>{
  const {root,put}=fixture(t);
  const id='12345678-1234-1234-1234-123456789012';
  const events=[];
  function add(type,payload) {
    events.push(JSON.stringify({type,payload}));
    put('rollout-test-'+id+'.jsonl',events.join('\n'));
  }
  add('event_msg',{type:'task_started',turn_id:'a'});
  add('turn_context',{turn_id:'a',model:'example',effort:'medium',cwd:'private'});
  add('response_item',{type:'message',content:'private'});
  assert.deepEqual(observe(root,id),{type:'settings',source:'session',model:'example',
    effort:'medium',choice:'observed',reason:'unavailable'});
  add('event_msg',{type:'task_complete'});
  assert.throws(()=>observe(root,id),/current/);
  add('event_msg',{type:'task_started',turn_id:'b'});
  assert.throws(()=>observe(root,id),/current/);
  assert.throws(()=>observe(root,'*'),/active/);
});

test('preserve corrections and distinguish chosen settings from observations',t=>{
  const {root,record,read}=fixture(t);
  assert.throws(()=>run(root,['../outside','start','Build','test']),/ID/);
  assert.throws(()=>record('start','Unknown','task'),/Use one/);
  record('start','Build','exercise');
  assert.throws(()=>record('start','Build','duplicate'),/already/);
  assert.throws(()=>record('finish','result','limits'),/settings/);
  record('settings','unavailable','unavailable');
  record('choose','example','high','Synthetic choice for this test');
  record('capability','Test','terminal','exercise the fixture');
  record('human','Review','test input','change','observed');
  record('finding','Review','different input','fix','rerun');
  record('feedback','Review','Review A','test feedback','evaluated');
  record('decision','Plan','Review A','owner chose a follow-up');
  assert.throws(()=>record('check','unknown'),/Choose/);
  assert.throws(()=>record('finish','result','limits'),/repeat/);
  assert.equal(record('check','reference'),0);
  record('finish','result','limits');
  const rows=read();
  assert.equal(rows[1].choice,'observed');
  assert.equal(rows[2].choice,'deliberate');
  assert.deepEqual(rows.slice(4,8).map(e=>e.type),['human','finding','supplied-feedback','human-decision']);
  assert.equal(rows[6].source,'Review A');
  assert.equal(rows[7].input,rows[6].source);
  assert.throws(()=>record('check','reference'),/closed/);
});

test('failed checks, edits and in-run source changes require another check',t=>{
  const {record,read,put}=fixture(t);
  record('start','Test','verify closure');
  record('settings','example','medium');
  record('capability','Test','terminal','verify');
  const finish=()=>record('finish','done','fixture only');
  put('tests/a02-reference.cjs',"if(!require('node:fs').existsSync('private/ready'))process.exit(3)");
  assert.equal(record('check','reference'),1);
  record('check','verify');
  assert.throws(finish,/repeat/);
  put('private/ready','yes');
  record('check','reference');
  put('new-file','changed');
  assert.throws(finish,/repeat/);
  put('tests/verify.cjs',"require('node:fs').writeFileSync('new-file','during check')");
  assert.equal(record('check','verify'),1);
  assert.equal(read().at(-1).unchanged,false);
  record('check','verify');
  record('check','reference');
  finish();
  assert.equal(read().find(e=>e.type==='check').exit,3);
});
