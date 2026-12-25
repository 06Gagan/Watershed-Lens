const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const {cases} = require('../fixtures/a02.json');
const source = fs.readFileSync(require.resolve('../assets/d8.js'), 'utf8');

function load(script) {
  const context = {};
  vm.runInNewContext(script, context);
  return context.D8;
}
const engine = load(source);

// Independent small-grid reference. Use actual distance and a clockwise scan
// from north. Walk each source forward, recording it at every point it visits.
function reference(grid) {
  const w = grid[0].length;
  const offsets = [[-1,0],[-1,1],[0,1],[1,1],[1,0],[1,-1],[0,-1],[-1,-1]];
  const next = grid.flat().map((height, i) => {
    const row = Math.floor(i / w), col = i % w;
    let best = 0, target = -1;
    for (const [dy, dx] of offsets) {
      const z = grid[row + dy]?.[col + dx];
      if (z === undefined) continue;
      const slope = (height - z) / Math.hypot(dx, dy);
      if (slope > best) {
        best = slope;
        target = (row + dy) * w + col + dx;
      }
    }
    return target;
  });
  const members = next.map(() => []);
  for (let start = 0; start < next.length; start++) {
    for (let i = start; i !== -1; i = next[i]) members[i].push(start);
  }
  return {next, members};
}

function check(model, grid, expected, label) {
  const cells = model.route(grid);
  const flow = model.accumulate(cells);
  assert.equal(new Set(flow.entry).size,cells.length,label+' unique DFS positions');
  let terminalSum = 0;
  for (const [i, target] of expected.next.entries()) {
    const point = label + ' cell ' + i;
    assert.equal(cells[i].receiver?.index ?? -1, target, point + ' receiver');
    const path = [];
    for (let j=i; j!==-1; j=expected.next[j]) path.push(j);
    assert.deepEqual([...model.trace(cells,i)],path,point+' forward trace');
    assert.equal(flow.counts[i], expected.members[i].length, point + ' count');
    for (const source of expected.next.keys()) {
      assert.equal(model.reaches(flow,source,i),expected.members[i].includes(source),
        point+' indexed membership from '+source);
    }
    assert.deepEqual([...model.watershed(flow, i)].sort((a,b) => a-b),
      expected.members[i], point + ' members');
    if (target === -1) terminalSum += flow.counts[i];
  }
  assert.equal(terminalSum, cells.length, label);
}

test('trace includes a stationary source and rejects invalid or cyclic routes', () => {
  const single = engine.route([[1]]);
  assert.deepEqual([...engine.trace(single,0)],[0]);
  for (const i of [-1,0.5,1,NaN]) assert.throws(()=>engine.trace(single,i),/outside terrain/);
  assert.throws(()=>engine.trace([{receiver:{index:1}}],0),/outside terrain/);
  assert.throws(()=>engine.trace([{receiver:{index:1}},{receiver:{index:0}}],0),/cycle/);
});

function terrain(seed) {
  let state = Math.imul(seed, 0x9e3779b1);
  function draw(n) {
    state = (Math.imul(1664525, state) + 1013904223) >>> 0;
    return Math.floor(state / 2 ** 32 * n);
  }
  const h = 1 + draw(7), w = 1 + draw(7);
  return Array.from({length: h}, () => Array.from({length: w}, () => draw(17) - 8));
}

test('every outlet matches independent walks before and after a height shift', () => {
  function verify(grid, name) {
    const expected = reference(grid);
    check(engine, grid, expected, name);
    check(engine, grid.map(row => row.map(z => z + 100)), expected, name + ' shifted');
  }
  for (const {name, heights} of cases) verify(heights, name);
  for (let seed = 1; seed <= 256; seed++) verify(terrain(seed), 'seed ' + seed);
});

test('raw drop can preserve both terminal basins while breaking interior routes', () => {
  // Change only an isolated copy. Fail loudly if the scoring expression changes.
  const broken = source.replace('drop * drop * (diagonal ? 1 : 2)', 'drop');
  assert.notEqual(broken, source, 'Update the mutation for the current D8 score');
  const mutant = load(broken);
  const grid = cases.find(c => c.name === 'twin-valleys').heights;
  const expected = reference(grid);
  const cells = mutant.route(grid);
  const flow = mutant.accumulate(cells);
  const changed = cells.filter((cell, i) => (cell.receiver?.index ?? -1) !== expected.next[i]);
  assert.equal(changed.length, 12);
  for (const outlet of [21, 23]) {
    assert.equal(cells[outlet].receiver, null);
    assert.deepEqual([...mutant.watershed(flow, outlet)].sort((a,b) => a-b), expected.members[outlet]);
  }
  assert.throws(() => check(mutant, grid, expected, 'Twin Valleys'), /receiver/);
  const sample = terrain(1);
  assert.deepEqual(sample, [[5, -7], [0, -7]]);
  assert.throws(() => check(mutant, sample, reference(sample), 'seed 1'), {
    message: /seed 1 cell 1 count/, actual: 3, expected: 2
  });
});
