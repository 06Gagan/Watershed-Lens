const fs=require('node:fs');
const path=require('node:path');
const assert=require('node:assert/strict');
const {createHash}=require('node:crypto');
const {execFileSync}=require('node:child_process');
const root=path.resolve(__dirname,'../../../..');
const files=['START-HERE.txt','index.html','assets/d8.js','assets/terrain.js'];
const run=(cmd,...args)=>execFileSync(cmd,args,{cwd:root,maxBuffer:16*1024*1024});
const git=(...args)=>run('git',...args).toString().trim();

// tar probes several formats. Require the ZIP structure and commit comment
// written by this project's git archive before asking tar to read members.
function checkFormat(bytes,commit){
  const end=bytes.length-22-commit.length;
  assert.ok(end>0 && bytes.readUInt32LE(0)===0x04034b50 &&
    bytes.readUInt32LE(end)===0x06054b50 &&
    bytes.readUInt16LE(end+20)===commit.length,'Expected a Git-generated ZIP');
  assert.equal(bytes.toString('utf8',end+22),commit,'ZIP commit differs from manifest');
  const offset=bytes.readUInt32LE(end+16);
  assert.ok(offset+bytes.readUInt32LE(end+12)===end && offset+4<=end &&
    bytes.readUInt32LE(offset)===0x02014b50,'Invalid ZIP central directory');
}

function audit(directory){
  if(!directory)throw new Error('Provide a local package directory.');
  const dir=path.resolve(directory);
  const m=JSON.parse(fs.readFileSync(path.join(dir,'manifest.json'),'utf8'));
  assert.match(m.commit,/^[0-9a-f]{40}$/);
  assert.match(m.version,/^\d+\.\d+\.\d+$/);
  assert.equal(git('rev-parse','--verify',m.commit+'^{commit}'),m.commit);
  assert.equal(JSON.parse(git('show',m.commit+':package.json')).version,m.version);
  const folder='Watershed-Lens-v'+m.version;
  assert.equal(m.archive,folder+'.zip');
  assert.deepEqual([...m.files].sort(),[...files].sort());
  const zip=path.join(dir,m.archive);
  const bytes=fs.readFileSync(zip);
  const digest=createHash('sha256').update(bytes).digest('hex');
  assert.equal(digest,m.sha256,'Archive checksum differs from manifest');
  assert.equal(fs.readFileSync(zip+'.sha256','utf8').trim(),digest+'  '+m.archive,'Checksum sidecar differs');
  checkFormat(bytes,m.commit);
  const members=run('tar','-tf',zip).toString().trimEnd().split(/\r?\n/);
  const expected=[folder+'/',folder+'/assets/',...files.map(f=>folder+'/'+f)];
  assert.deepEqual(members.sort(),expected.sort(),'Unexpected archive members');
  for(const file of files){
    const data=run('tar','-xOf',zip,folder+'/'+file);
    assert.ok(data.equals(run('git','show',m.commit+':'+file)),file+' differs from Git');
  }
  return {commit:m.commit,version:m.version,sha256:digest,matchedFiles:files.length,
    matchesHead:git('rev-parse','HEAD')===m.commit,recordedChecks:m.checks};
}
module.exports=audit;
if(require.main===module){
  try{console.log(JSON.stringify(audit(process.argv[2]),null,2));}
  catch(e){console.error(e.message);process.exitCode=1;}
}
