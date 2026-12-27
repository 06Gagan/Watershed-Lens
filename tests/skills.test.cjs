const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const os=require('node:os');
const path=require('node:path');
const {execFileSync}=require('node:child_process');
const {createHash}=require('node:crypto');
const compare=require('../.agents/skills/lens-investigate-terrain/scripts/compare.cjs');
const audit=require('../.agents/skills/lens-audit-release/scripts/audit.cjs');

function scratch(t){
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'lens-skill-'));
  t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
  return dir;
}

test('terrain skill distinguishes an adverse route from a feasible budget',async()=>{
  const r=await compare('crater',0.05);
  assert.equal(r.nominal.costMetres,2);
  assert.equal(r.decision.at,'C3');
  assert.deepEqual([...r.counterexample.route],['C3','D4','E5']);
  assert.equal(r.counterexample.stillReaches,false);
  assert.equal(r.stable.costMetres,3);
  assert.equal(r.stable.overBudgetMetres,1);
  assert.equal((await compare('crater',0.01)).nominalStable,true);
  assert.equal((await compare('crater',1)).stable,null);
  await assert.rejects(compare('crater',-1),/error in metres/);
});

test('terrain skill preserves user challenges and rejects an embedded answer',async t=>{
  const file=path.join(scratch(t),'challenge.json');
  const data={version:1,start:12,goal:23,budget:3,locked:[],
    heights:[93,91,88,84,80,91,88,87,83,78,89,86,84,82,76,88,84,81,78,74,86,82,79,75,72]};
  fs.writeFileSync(file,JSON.stringify(data));
  const result=await compare(file,0);
  assert.equal(result.goal,'E4');
  assert.ok(result.nominal.ties>=2);
  assert.equal(result.nominal.costMetres,result.stable.costMetres);
  assert.equal(fs.readFileSync(file,'utf8'),JSON.stringify(data));
  fs.writeFileSync(file,JSON.stringify({...data,answer:17}));
  await assert.rejects(compare(file,0),/scenario file/);
});

test('release skill rejects bad checksums and disguised non-ZIP content',t=>{
  const dir=scratch(t);
  const git=(...args)=>execFileSync('git',args,{cwd:path.join(__dirname,'..'),encoding:'utf8'}).trim();
  const commit=git('rev-parse','HEAD');
  const version=JSON.parse(git('show','HEAD:package.json')).version;
  const archive='Watershed-Lens-v'+version+'.zip';
  const files=['START-HERE.txt','index.html','assets/d8.js','assets/terrain.js'];
  const write=sha256=>fs.writeFileSync(path.join(dir,'manifest.json'),
    JSON.stringify({version,commit,archive,files,sha256}));
  const zip=path.join(dir,archive);
  fs.writeFileSync(zip,'altered bytes');
  write('0'.repeat(64));
  assert.throws(()=>audit(dir),/Archive checksum/);
  write(createHash('sha256').update(fs.readFileSync(zip)).digest('hex'));
  fs.writeFileSync(zip+'.sha256','stale');
  assert.throws(()=>audit(dir),/Checksum sidecar/);
  fs.writeFileSync(zip+'.sha256',createHash('sha256').update(fs.readFileSync(zip)).digest('hex')+'  '+archive);
  assert.throws(()=>audit(dir),/Git-generated ZIP/);
});
