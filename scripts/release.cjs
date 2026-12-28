// Local builds only. Never tag, push or upload from this script.
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const {createHash} = require('node:crypto');
const {execFileSync} = require('node:child_process');
const assert = require('node:assert/strict');
const root = path.resolve(__dirname,'..');
const run = (cmd,...args) => execFileSync(cmd,args,{cwd:root,encoding:'utf8'}).trim();
const git = (...args) => run('git',...args);
const node = (...args) => execFileSync(process.execPath,args,{cwd:root,stdio:'inherit'});
const sha256 = file => createHash('sha256').update(fs.readFileSync(file)).digest('hex');
const files = ['START-HERE.txt','index.html','assets/d8.js','assets/terrain.js'];

function build(tmp) {
  const commit = git('rev-parse','HEAD');
  const version = JSON.parse(git('show',commit+':package.json')).version;
  assert.match(version,/^\d+\.\d+\.\d+$/);
  const name = 'Watershed-Lens-v'+version;
  const zip = path.join(tmp,name+'.zip');
  function checkSource() {
    assert.equal(git('rev-parse','HEAD'),commit,'Source commit changed during verification');
    assert.equal(git('status','--porcelain','--untracked-files=normal'),'','Review untracked files and commit intended changes first');
  }
  checkSource();
  node('tests/verify.cjs');
  git('-c','core.autocrlf=false','archive','--format=zip','--prefix='+name+'/',
    '--output='+zip,commit,'--',...files);
  const entries = run('tar','-tf',zip).split(/\r?\n/).filter(p=>!p.endsWith('/'));
  assert.deepEqual(entries.sort(), files.map(p=>name+'/'+p).sort());
  run('tar','-xf',zip,'-C',tmp);
  const extracted = path.join(tmp,name);
  for (const file of files) {
    const actual = path.join(extracted,file);
    assert.ok(fs.lstatSync(actual).isFile());
    // Compare raw bytes without buffering a second copy of the embedded raster.
    assert.equal(git('hash-object','--no-filters',actual),git('rev-parse',commit+':'+file),
      file+' differs from the source commit');
  }
  console.log('Testing extracted ZIP');
  node('tests/a09-browser.cjs',path.join(extracted,'index.html'));
  node('tests/replay-browser.cjs',path.join(extracted,'index.html'));
  node('tests/workflow.cjs',path.join(extracted,'index.html'));
  if(process.env.GIS_PYTHON){
    execFileSync(process.env.GIS_PYTHON,['tests/gis.py',path.join(extracted,'index.html')],
      {cwd:root,stdio:'inherit'});
  }
  checkSource();
  const dir = path.join(root,'releases',name+'-'+commit.slice(0,12));
  const digest = sha256(zip);
  const dest = path.join(dir,path.basename(zip));
  fs.mkdirSync(dir,{recursive:true});
  function save(file,bytes) {
    if (fs.existsSync(file)) {
      assert.ok(fs.readFileSync(file).equals(bytes),'Existing release differs. Preserve it and check the version.');
    } else fs.writeFileSync(file,bytes,{flag:'wx'});
  }
  save(dest,fs.readFileSync(zip));
  save(dest+'.sha256',Buffer.from(digest+'  '+path.basename(dest)+'\n'));
  save(path.join(dir,'manifest.json'),Buffer.from(JSON.stringify({
    version,commit,archive:path.basename(dest),sha256:digest,files,
    checks:['npm run verify','extracted files match Git','offline Chromium on extracted ZIP','investigation workflows on extracted ZIP',
      ...(process.env.GIS_PYTHON?['pysheds 0.5 directions, NumPy share grids and GIS exports on extracted ZIP']:[]),
      ...(process.env.GHI_TABLE?['GHI v2301 table audit and scripted station reviews on extracted ZIP']:[]),
      'offline Chromium to Firefox replay, fractional exports and stale reply checks on extracted ZIP']
  },null,2)+'\n'));
  console.log('PASS',dest,'\nSource',commit,'\nSHA-256',digest);
}

const tmp = fs.mkdtempSync(path.join(os.tmpdir(),'watershed-release-'));
try { build(tmp); }
finally { fs.rmSync(tmp,{recursive:true,force:true}); }
