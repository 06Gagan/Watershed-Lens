// A02 fixture audit. Independent of the sketch and any future production solver.
// Verify the stated arrows by squared slope, then count visits by forward walks.
const assert = require('node:assert/strict');
const data = JSON.parse(require('node:fs').readFileSync(
  process.argv[2] || require.resolve('../fixtures/a02.json'), 'utf8'));
assert.equal(data.model, 'strict-d8-unit-v1');

const offsets = {
  '↑': [-1, 0], '↗': [-1, 1], '→': [0, 1], '↘': [1, 1],
  '↓': [1, 0], '↙': [1, -1], '←': [0, -1], '↖': [-1, -1]
};
const expectedNames = ['twin-valleys', 'diagonal', 'junction', 'north', 'tie', 'pit', 'flat'];
assert.deepEqual(data.cases.map(t => t.name).sort(), expectedNames.sort());

function check({name, heights, arrows, counts}) {
  const h = heights.length, w = heights[0].length;
  assert(h > 0 && w > 0);
  assert(heights.every(row => row.length === w && row.every(Number.isSafeInteger)));
  assert.equal(arrows.length, h);
  assert(arrows.every(row => row.length === w));
  const cells = Array.from({length: h * w}, (_, i) => i);
  const y = i => Math.floor(i / w), x = i => i % w;
  const label = i => String.fromCharCode(65 + y(i)) + (x(i) + 1);
  const receiver = cells.map(i => {
    const r = y(i), c = x(i);
    let top = 0, direction = '·', next = -1;
    for (const [symbol, [dr, dc]] of Object.entries(offsets)) {
      const neighbor = heights[r + dr]?.[c + dc];
      if (neighbor === undefined) continue;
      const drop = heights[r][c] - neighbor;
      if (drop <= 0) continue;
      // Twice the squared slope is integral on these small integer grids.
      const score = drop * drop * (dr && dc ? 1 : 2);
      if (score > top) {
        top = score;
        direction = symbol;
        next = i + dr * w + dc;
      }
    }
    assert.equal(arrows[r][c], direction, name + ' ' + label(i));
    return next;
  });
  const visits = heights.map(row => row.map(() => 0));
  const paths = cells.map(start => {
    const path = [];
    for (let i = start; i >= 0; i = receiver[i]) {
      assert(path.length < cells.length, name + ' cycle');
      visits[y(i)][x(i)]++;
      path.push(label(i));
    }
    return path;
  });
  assert.deepEqual(visits, counts, name + ' inclusive counts');
  const totals = cells.filter(i => receiver[i] === -1).map(i => visits[y(i)][x(i)]);
  assert.equal(totals.reduce((a, b) => a + b, 0), cells.length);
  const sources = outlet => paths.filter(p => p.includes(outlet)).map(p => p[0]);
  if (name === 'twin-valleys') {
    const distance2 = i => (y(i) - 4) ** 2 + (x(i) - 1) ** 2;
    const count = i => visits[y(i)][x(i)];
    const rank = r => cells.filter(i => distance2(i) <= r * r)
      .sort((a,b) => count(b) - count(a) || distance2(a) - distance2(b) || a - b).map(label);
    assert.deepEqual(rank(1), ['E2','D2','E1','E3']);
    assert.deepEqual(rank(2), ['E4','E2','D2','C2','E1','E3','D1','D3']);
    assert.equal(sources('E2').filter(v => sources('E4').includes(v)).length, 0);
    assert.deepEqual(sources('E2').filter(v => !sources('D2').includes(v)), ['E1','E2']);
  }
  if (name === 'junction') {
    assert.deepEqual(paths[1], ['A2','A3','B3','C3','D2']);
    assert.deepEqual(sources('B2'), ['B1','B2']);
    assert.equal(sources('B3').length, 6);
    assert.equal(sources('D2').length, 16);
  }
  console.log('PASS', name, cells.length, 'cells');
  return cells.length;
}

console.log(data.cases.map(check).reduce((a,b) => a + b, 0), 'cells verified');
