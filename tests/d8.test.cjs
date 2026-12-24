const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const {cases} = require('../fixtures/a02.json');
const context = {};
vm.runInNewContext(fs.readFileSync(require.resolve('../assets/d8.js'), 'utf8'), context);
const {route} = context.D8;

for (const {name, heights, arrows, counts} of cases) {
  test(name + ' matches every arrow, path count and receiver', () => {
    const cells = route(heights);
    const width = heights[0].length;
    const visits = Array(cells.length).fill(0);
    for (const [i, cell] of cells.entries()) {
      const arrow = arrows[Math.floor(i / width)][i % width];
      assert.equal(cell.receiver?.arrow ?? '·', arrow);
      if (cell.receiver) {
        const n = cell.receiver;
        assert.ok(cell.neighbors.includes(n));
        assert.equal(cells[n.index].height, n.height);
        assert.ok(n.drop > 0);
        assert.equal(n.slope, Math.max(...cell.neighbors.map(v => v.slope)));
      }
      let steps = 0;
      for (let j = i; j !== undefined; j = cells[j].receiver?.index) {
        assert.ok(++steps <= cells.length);
        visits[j]++;
      }
    }
    assert.deepEqual(visits, counts.flat());
  });
}

test('corner proof and interior proof use valid neighbors only', () => {
  const cells = route(cases.find(f => f.name === 'twin-valleys').heights);
  assert.equal(cells[0].neighbors.length, 3);
  assert.equal(cells[7].neighbors.length, 8);
  assert.equal(cells[7].receiver.index, 8);
  assert.equal(cells[7].receiver.slope, 4);
  assert.equal(cells[7].neighbors.find(n => n.index === 13).slope, 5 / Math.SQRT2);
  assert.equal(cells[21].stop, 'edge');
});

test('ties, flats and pits remain distinguishable', () => {
  const fixture = name => route(cases.find(f => f.name === name).heights);
  assert.equal(fixture('tie')[4].tied, true);
  assert.equal(fixture('tie')[4].receiver.arrow, '↑');
  assert.equal(fixture('pit')[4].stop, 'pit');
  assert.equal(fixture('flat')[0].stop, 'flat');
  assert.equal(route([[0]])[0].receiver, null);
});

test('strict descent respects height translation and signed elevations', () => {
  const h = [[9, 5], [8, 4]];
  const receivers = grid => Array.from(route(grid), c => c.receiver?.index);
  assert.deepEqual(receivers(h), receivers(h.map(row => row.map(z => z - 8))));
});

test('invalid grids are rejected before routing', () => {
  for (const grid of [[], [[]], [[1], [1,2]], [[NaN]], [[Infinity]], [[1.2]], [[2 ** 26]]]) {
    assert.throws(() => route(grid), {name: 'RangeError'});
  }
});
