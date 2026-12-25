const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const {cases} = require('../fixtures/a02.json');
const context = {};
vm.runInNewContext(fs.readFileSync(require.resolve('../assets/d8.js'), 'utf8'), context);
const {route, accumulate, watershed} = context.D8;

test('clockwise scan agrees with all eight arrow directions and D8 codes',()=>{
  const targets=[1,2,5,8,7,6,3,0], codes=[64,128,1,2,4,8,16,32];
  for(const [k,target] of targets.entries()){
    const grid=[[5,5,5],[5,4,5],[5,5,5]];
    grid[Math.floor(target/3)][target%3]=0;
    const cell=route(grid)[4], steps=context.D8.explain(cell);
    assert.equal(steps.length,8);
    assert.equal(steps.at(-1).best,cell.receiver);
    assert.equal(cell.receiver.index,target);
    assert.equal(cell.receiver.arrow,'↑↗→↘↓↙←↖'[k]);
    assert.equal(cell.receiver.code,codes[k]);
    assert.equal(steps[k].decision,'replace');
  }
});

test('decision replay explains diagonal rejection, ties and stops',()=>{
  const {explain}=context.D8;
  const cells=route(cases.find(c=>c.name==='twin-valleys').heights);
  const steps=explain(cells[7]);
  assert.equal(steps[2].best.index,8);
  assert.equal(steps[3].neighbor.slope,5/Math.SQRT2);
  assert.equal(steps[3].decision,'keep');
  assert.equal(steps[3].best.index,8);
  assert.ok(explain(cells[21]).every(step=>step.decision==='skip'&&step.best===null));
  const tie=explain(route([[2,1,2],[2,2,1],[2,2,2]])[4]);
  assert.equal(tie[2].decision,'tie');
  assert.equal(tie[2].best.index,1);
  for(const {heights} of cases)for(const cell of route(heights)){
    assert.equal(explain(cell).at(-1)?.best??null,cell.receiver);
  }
});

test('Junction checks both routes, the meeting point and the reason separately', () => {
  const j = context.Junction;
  assert.deepEqual(JSON.parse(JSON.stringify(j.heights)), cases.find(c => c.name === 'junction').heights);
  assert.deepEqual(Array.from(j.paths, p => p.join(' ')), ['A2 A3 B3 C3 D2','B1 B2 C2 D2']);
  assert.deepEqual([5,6,13].map(i => j.flow.counts[i]), [2,6,16]);
  assert.ok(Object.values(j.grade('B3','B2','D2','a2 → a3 → b3','paths')).every(Boolean));
  assert.ok(Object.values(j.grade('B2','B3','C3','A2 B3','distance')).every(v => !v));
});

test('practice never overwrites the first response, even after reset', () => {
  const valid = ['B3','B2','D2','A2 A3 B3','paths'];
  const session = new context.Junction.Session();
  assert.equal(session.submit('B3','B2','D2',' ','paths'), undefined);
  assert.equal(session.submit('B3','B2','D2','A2 Z9','paths'), undefined);
  assert.equal(session.practice, false);
  session.submit('B2', ...valid.slice(1));
  assert.equal(session.submit(...valid), undefined);
  session.clear();
  assert.equal(session.practice, true);
  assert.equal(session.submit(...valid).first, true);
  assert.equal(session.first.first, false);
  const assisted = new context.Junction.Session();
  assisted.hint();
  assisted.clear();
  assisted.submit(...valid);
  assert.equal(assisted.first, undefined);
});

test('E1 joins below D2 and the two Junction branches meet only at D2', () => {
  const twin = route(cases.find(c => c.name === 'twin-valleys').heights);
  const flow = accumulate(twin);
  assert.equal(twin[20].receiver.index, 21);
  assert.equal(watershed(flow,16).has(20), false);
  assert.equal(watershed(flow,21).has(20), true);
  const j = context.Junction;
  assert.equal(context.D8.compareWatersheds(j.flow,5,6).shared.size, 0);
  assert.deepEqual(j.paths[0].filter(id => j.paths[1].includes(id)).join(), 'D2');
});

test('same, nested and separate watersheds match forward paths for every outlet pair', () => {
  const cells = route(cases.find(c => c.name === 'twin-valleys').heights);
  const flow = accumulate(cells);
  const paths = cells.map((_, i) => {
    const path = [];
    for (let j = i; j !== undefined; j = cells[j].receiver?.index) path.push(j);
    return path;
  });
  for (const a of cells.keys()) for (const b of cells.keys()) {
    const groups = context.D8.compareWatersheds(flow, a, b);
    for (const [i, path] of paths.entries()) {
      const hits = Object.keys(groups).filter(key => groups[key].has(i));
      const expected = ['outside','gained','lost','shared'][2 * path.includes(a) + Number(path.includes(b))];
      assert.deepEqual(hits, [expected], a + ' to ' + b + ' source ' + i);
    }
  }
  const compare = (a,b) => context.D8.compareWatersheds(flow, a, b);
  assert.equal(compare(21,21).shared.size, 10);
  assert.deepEqual([...compare(16,21).gained], [20,21]);
  assert.equal(compare(16,21).shared.size, 8);
  assert.equal(compare(21,23).shared.size, 0);
  assert.equal(compare(21,23).lost.size, 10);
  assert.equal(compare(21,23).gained.size, 15);
});

test('Pine stays fixed while Reed enters the search on the radius-two boundary', () => {
  const cells = route(cases.find(c => c.name === 'twin-valleys').heights);
  const before = cells.map(c => c.receiver?.index);
  const {counts} = accumulate(cells);
  const rank = r => Array.from(context.D8.rankOutlets(counts, 5, 21, r), p => p.index);
  assert.deepEqual(rank(0), [21]);
  assert.deepEqual(rank(1), [21,16,20,22]);
  assert.equal(rank(1.99).includes(23), false);
  assert.deepEqual(rank(2), [23,21,16,11,20,22,15,17]);
  assert.deepEqual(cells.map(c => c.receiver?.index), before);
});

test('three rules share an inclusive disk and can disagree or abstain', () => {
  const d = context.D8;
  const cells=route(cases.find(c=>c.name==='twin-valleys').heights);
  const flow=accumulate(cells);
  const sweep=d.outletSweep(cells,flow,5,6,9);
  const picks=r2=>{
    const s=d.outletsAt(sweep,r2);
    return [s.nearest,s.largest,s.downstream,s.size];
  };
  assert.deepEqual(picks(4),[null,null,null,0]);
  assert.deepEqual(picks(5),[13,13,null,1]);
  assert.deepEqual(picks(8),[13,18,null,2]);
  assert.deepEqual(picks(9),[13,18,21,3]);
  assert.deepEqual(picks(13),[13,23,21,4]);
  assert.equal(d.outletsAt(d.outletSweep(cells,flow,5,6,1),0).downstream,6);
  assert.equal(d.outletsAt(d.outletSweep(cells,flow,5,6,16),32).size,0);
  for (const bad of [0,-1,1.5,NaN]) assert.throws(()=>d.outletSweep(cells,flow,5,6,bad),/Invalid/);
  assert.throws(()=>d.outletsAt(sweep,-1),/Invalid/);
});

test('sweep agrees with fresh disk searches for every Twin Valleys pin, threshold and radius event', () => {
  const d=context.D8;
  const cells=route(cases.find(c=>c.name==='twin-valleys').heights);
  const flow=accumulate(cells);
  const ids=[...cells.keys()];
  for(const pin of ids){
    const distance=i=>Math.hypot(i%5-pin%5, Math.floor(i/5)-Math.floor(pin/5));
    const path=[];
    for(let i=pin;i!==undefined;i=cells[i].receiver?.index)path.push(i);
    for(let min=1;min<=16;min++){
      const sweep=d.outletSweep(cells,flow,5,pin,min);
      assert.equal(new Set(sweep.steps.map(s=>s.distance2)).size,sweep.steps.length);
      for(let r2=0;r2<=32;r2++){
        const pool=ids.filter(i=>flow.counts[i]>=min && distance(i)<=Math.sqrt(r2)+1e-12);
        const near=pool.slice().sort((a,b)=>distance(a)-distance(b)||flow.counts[b]-flow.counts[a]||a-b);
        const large=pool.slice().sort((a,b)=>flow.counts[b]-flow.counts[a]||distance(a)-distance(b)||a-b);
        const result=d.outletsAt(sweep,r2);
        assert.deepEqual([result.nearest,result.largest,result.downstream,result.size],
          [near[0]??null,large[0]??null,path.find(i=>pool.includes(i))??null,pool.length]);
      }
    }
  }
});

test('landmark filters explain every rejection and leave raw outlet picks intact', () => {
  const d=context.D8;
  const cells=route(cases.find(c=>c.name==='twin-valleys').heights);
  const flow=accumulate(cells);
  const sweep=d.outletSweep(cells,flow,5,6,9);
  const picks=d.outletsAt(sweep,9);
  const eligible=sweep.pool.slice(0,picks.size).map(p=>p.index);
  const evaluate=(a,b)=>d.checkEvidence(flow,eligible,[{source:0,rule:a},{source:19,rule:b}]);
  const fits=(a,b)=>Array.from(evaluate(a,b).filter(r=>!r.failures.length),r=>r.gauge);
  assert.deepEqual(fits('unknown','unknown'),[13,18,21]);
  assert.deepEqual(fits('required','unknown'),[21]);
  assert.deepEqual(fits('excluded','unknown'),[13,18]);
  assert.deepEqual(fits('excluded','excluded'),[13]);
  assert.deepEqual(fits('excluded','required'),[18]);
  assert.deepEqual(fits('required','required'),[]);
  assert.deepEqual(Array.from(evaluate('required','required'),r=>[...r.failures]),[[0,19],[0],[19]]);
  assert.deepEqual([picks.nearest,picks.largest,picks.downstream],[13,18,21]);
  // E4 enters and wins on count. The unpicked D4 is still a valid gauge.
  const wider=d.outletsAt(sweep,13);
  assert.deepEqual([wider.nearest,wider.largest,wider.downstream],[13,23,21]);
  const rows=d.checkEvidence(flow,sweep.pool.slice(0,wider.size).map(p=>p.index),
    [{source:19,rule:'required'},{source:24,rule:'excluded'}]);
  assert.deepEqual(Array.from(rows.filter(r=>!r.failures.length),r=>r.gauge),[18]);
  assert.equal(d.checkEvidence(flow,[],[]).length,0);
  assert.throws(()=>d.checkEvidence(flow,[13],[{source:0,rule:'guess'}]),/Invalid/);
});

test('all gauge and landmark pairs agree with forward paths, including the source itself',()=>{
  const d=context.D8;
  const cells=route(cases.find(c=>c.name==='twin-valleys').heights);
  const flow=accumulate(cells), ids=[...cells.keys()];
  for(const rule of ['required','excluded','unknown']){
    const rows=d.checkEvidence(flow,ids,ids.map(source=>({source,rule})));
    for(const row of rows)for(const i of ids){
      const hit=d.trace(cells,i).includes(row.gauge);
      assert.equal(row.hits[i],hit);
      assert.equal(row.failures.includes(i),rule==='required'?!hit:rule==='excluded'&&hit);
    }
  }
});

test('question choice maximizes the smaller partition, respects skips and recomputes after answers',()=>{
  const d=context.D8;
  const flow=accumulate(route(cases.find(c=>c.name==='twin-valleys').heights));
  const ask=(gauges,a='unknown',b='unknown',skip=[])=>d.adviseEvidence(flow,gauges,
    [{source:19,rule:b},{source:0,rule:a}],skip);
  const three=[13,18,21];
  const q=ask(three);
  assert.equal(q.kind,'question');
  assert.equal(q.source,0);
  assert.deepEqual([...q.yes],[21]);
  assert.deepEqual([...q.no],[13,18]);
  const balanced=ask([...three,23]);
  assert.equal(balanced.source,19);
  assert.deepEqual([...balanced.yes],[18,23]);
  assert.deepEqual([...balanced.no],[13,21]);
  assert.equal(ask(three,'excluded').source,19);
  assert.equal(ask(three,'unknown','unknown',[0]).source,19);
  assert.equal(ask(three,'unknown','unknown',[0,19]).kind,'skipped');
  assert.equal(ask([13,8]).kind,'indistinguishable');
  assert.equal(ask([]).kind,'empty');
  assert.equal(ask(three,'required').gauge,21);
  assert.equal(ask([13]).kind,'single');
});

test('conflict is infeasible and dropping any one reported condition restores a match within that subset',()=>{
  const d=context.D8;
  const flow=accumulate(route(cases.find(c=>c.name==='twin-valleys').heights));
  const gauges=[13,18,21];
  const facts=[0,19,1].map(source=>({source,rule:'required'}));
  const result=d.adviseEvidence(flow,gauges,facts);
  assert.equal(result.kind,'conflict');
  assert.equal(result.conflict.length,2);
  const possible=subset=>d.checkEvidence(flow,gauges,subset).some(row=>!row.failures.length);
  assert.equal(possible(result.conflict),false);
  for(const f of result.conflict)assert.ok(possible(result.conflict.filter(g=>g!==f)));
  assert.equal(d.adviseEvidence(flow,[13,18],facts.slice(0,1)).conflict.length,1);
});

test('equal area favors nearer centers, then the first cell in row order', () => {
  const rank = context.D8.rankOutlets;
  assert.deepEqual(Array.from(rank([5,5,5], 3, 1, 1), p => p.index), [1,0,2]);
  assert.throws(() => rank([1], 1, 0, -1), /Invalid/);
});

for (const {name, heights, arrows, counts} of cases) {
  test(name + ' matches every arrow, path count and receiver', () => {
    const cells = route(heights);
    const width = heights[0].length;
    const visits = Array(cells.length).fill(0);
    const sources = cells.map(() => []);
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
        sources[j].push(i);
      }
    }
    assert.deepEqual(visits, counts.flat());
    const flow = accumulate(cells);
    assert.deepEqual([...flow.counts], visits);
    assert.equal(new Set(flow.order).size, cells.length);
    const processed = new Set();
    let terminalSum = 0;
    for (const [step, i] of flow.order.entries()) {
      assert.ok(flow.tail[step] > step);
      const ready = cells.flatMap((_, j) =>
        !processed.has(j) && flow.donors[j].every(d => processed.has(d)) ? [j] : []);
      assert.deepEqual([...flow.order.slice(step, flow.tail[step])].sort((a,b) => a-b), ready);
      processed.add(i);
      assert.deepEqual([...watershed(flow, i)].sort((a,b) => a-b), sources[i]);
      if (!cells[i].receiver) terminalSum += flow.counts[i];
    }
    assert.equal(terminalSum, cells.length);
    assert.equal(flow.tail.at(-1), cells.length);
  });
}

test('B2 waits for both B1 and A2 and joins the back of the queue once', () => {
  const {order, tail, donors, counts} = accumulate(route(cases.find(f => f.name === 'twin-valleys').heights));
  assert.deepEqual([...donors[6]], [1, 5]);
  assert.equal(tail[0], 15);
  assert.equal(order[15], 1);
  assert.ok(order.indexOf(6) >= tail[order.indexOf(5) + 1]);
  assert.equal(order[tail[order.indexOf(1) + 1] - 1], 6);
  assert.equal(counts[6], 4);
});

test('bad edges and cycles cannot silently produce partial results', () => {
  const to = index => ({receiver: {index}});
  assert.throws(() => accumulate([to(1), to(0), to(0)]), /Cycle/);
  assert.throws(() => accumulate([to(1)]), /outside/);
  assert.throws(() => watershed(accumulate(route([[3]])), -1), /outside/);
});

test('Twin Valleys has contiguous upstream intervals in reverse DFS order', () => {
  const flow = accumulate(route(cases.find(c=>c.name==='twin-valleys').heights));
  const {reaches} = context.D8;
  assert.deepEqual([21,16,11,6,1,0,5,10,15,20].map(i=>flow.entry[i]),[0,1,2,3,4,5,6,7,8,9]);
  assert.equal(reaches(flow,20,16),false);
  assert.equal(reaches(flow,20,21),true);
  for (const bad of [-1,25,NaN,1.5]) {
    assert.throws(()=>reaches(flow,bad,0),/outside terrain/);
    assert.throws(()=>reaches(flow,0,bad),/outside terrain/);
  }
});

test('a long channel uses iterative traversal', () => {
  const n = 20000;
  const flow = accumulate(Array.from({length: n}, (_, i) => ({
    receiver: i ? {index: i - 1} : null
  })));
  assert.equal(flow.counts[0], n);
  assert.equal(watershed(flow, 0).size, n);
  assert.equal(context.D8.reaches(flow,n-1,0),true);
});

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
