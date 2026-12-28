// Use the same Node executable on Windows and Unix. No shell or network setup.
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const {spawnSync} = require('node:child_process');
const root = path.resolve(__dirname, '..');

function run(label, ...args) {
  console.log('\n' + label);
  const child = spawnSync(process.execPath, args, {cwd:root, stdio:'inherit'});
  if (child.error) throw child.error;
  if (child.status !== 0) throw new Error(label + ' failed (' + (child.signal || child.status) + ')');
}

function verify(tmp) {
  const fixture = path.join(root, 'fixtures/a02.json');
  let input = fixture;
  if (process.argv.includes('--wrong-pine')) {
    const data = JSON.parse(fs.readFileSync(fixture, 'utf8'));
    const pine = data.cases.find(c => c.name === 'twin-valleys').counts[4];
    if (pine[1] !== 10) throw new Error('Expected a clean Pine fixture before the negative control');
    pine[1] = 11;
    input = path.join(tmp, 'wrong-pine.json');
    fs.writeFileSync(input, JSON.stringify(data));
    console.log('Negative control · temporary Pine count changed from 10 to 11');
  }
  run('Reference terrains', 'tests/a02-reference.cjs', input);
  if (input !== fixture) throw new Error('The fixture audit accepted the incorrect Pine count');

  // Compare in memory so verification cannot silently repair stale output.
  require('../scripts/ui.cjs').check();
  console.log('Offline page matches src/ui');

  // Compile away from the checkout so a stale checked-in script cannot repair itself.
  const fresh = path.join(tmp, 'fresh.js');
  run('TypeScript build', require.resolve('typescript/bin/tsc'), '-p', 'tsconfig.json', '--outFile', fresh);
  const bundle = path.join(root, 'assets/d8.js');
  const normalized = file => fs.readFileSync(file, 'utf8').replace(/\r\n/g, '\n');
  if (normalized(bundle) !== normalized(fresh)) {
    throw new Error('assets/d8.js is out of date. Run npm run build and review the changes.');
  }
  run('Model, scenario, evidence and skill tests', '--test', 'tests/d8.test.cjs', 'tests/a05.test.cjs', 'tests/cases.test.cjs', 'tests/stations.test.cjs', 'tests/evidence.test.cjs', 'tests/skills.test.cjs', 'tests/codex-check.test.cjs', 'tests/ui.test.cjs', 'tests/projection.test.cjs', 'tests/streams.test.cjs');

  run('Outlet comparison and station linkage', '--test', 'tests/candidates.test.cjs', 'tests/basins.test.cjs', 'tests/linkstation.test.cjs');
  run('Large grids, resolution and depression scenarios','--test','tests/large-route.test.cjs','tests/resolution.test.cjs','tests/depressions.test.cjs');
  run('Monte Carlo membership and validation','--test','tests/trials.test.cjs','tests/validation.test.cjs');
  run('Investigation projects and grounded explanations','--test','tests/projects.test.cjs','tests/datasets.test.cjs','tests/advisor.test.cjs');
  run('Investigation screening, text reports and assistant reliability','--test','tests/flags.test.cjs','tests/brief.test.cjs','tests/advisor-eval.test.cjs');
  const lesson = path.join(tmp, 'lesson');
  fs.mkdirSync(path.join(lesson, 'assets'), {recursive:true});
  const entry = path.join(lesson, 'index.html');
  fs.copyFileSync(path.join(root, 'index.html'), entry);
  fs.copyFileSync(bundle, path.join(lesson, 'assets/d8.js'));
  const terrain=path.join(root,'assets/terrain.js');
  if(normalized(terrain)!==require('../scripts/terrain.cjs')())throw new Error('Rebuild assets/terrain.js with npm run build.');
  fs.copyFileSync(terrain,path.join(lesson,'assets/terrain.js'));
  run('Offline lesson', 'tests/a09-browser.cjs', entry);
  run('Investigation and candidate tables', 'tests/workflow.cjs', entry);
  console.log('\nPASS Watershed Lens verification');
}

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'watershed-verify-'));
try {
  verify(tmp);
} catch (error) {
  console.error('FAIL', error.message);
  process.exitCode = 1;
} finally {
  fs.rmSync(tmp, {recursive:true, force:true});
}
