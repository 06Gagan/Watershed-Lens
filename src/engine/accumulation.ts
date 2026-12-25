namespace D8 {
  // A cell belongs to exactly one group, including cells outside both basins.
  export function compareWatersheds(flow: Flow, baseline: number, proposal: number) {
    checkPoint(flow, baseline);
    checkPoint(flow, proposal);
    const groups = {shared: new Set<number>(), lost: new Set<number>(),
      gained: new Set<number>(), outside: new Set<number>()};
    flow.counts.forEach((_, i) => {
      const before = inside(flow, i, baseline), after = inside(flow, i, proposal);
      const group = before ? (after ? 'shared' : 'lost') : (after ? 'gained' : 'outside');
      groups[group].add(i);
    });
    return groups;
  }

  export interface Flow {
    readonly entry: readonly number[];
    readonly donors: readonly (readonly number[])[];
    readonly counts: readonly number[];
    readonly order: readonly number[];
    // Queue tail after k cells have been processed, including the initial state.
    readonly tail: readonly number[];
  }

  // Include centers on the boundary. Row-major index resolves the final tie.
  export function rankOutlets(counts: readonly number[], width: number, anchor: number, radius: number) {
    if (!Number.isInteger(width) || width <= 0 || counts.length % width ||
        !Number.isInteger(anchor) || anchor < 0 || anchor >= counts.length ||
        !Number.isFinite(radius) || radius < 0) throw new RangeError('Invalid outlet search');
    const distance2 = (i: number) => (i % width - anchor % width) ** 2 +
      (Math.floor(i / width) - Math.floor(anchor / width)) ** 2;
    return counts.map((count, index) => ({index, count, distance2: distance2(index)}))
      .filter(point => point.distance2 <= radius ** 2)
      .sort((a,b) => b.count - a.count || a.distance2 - b.distance2 || a.index - b.index);
  }

  interface SearchStep {
    readonly distance2: number;
    readonly size: number;
    readonly nearest: number | null;
    readonly largest: number | null;
    readonly downstream: number | null;
  }

  // Distances are squared cell widths. Each step includes the whole boundary.
  export function outletSweep(cells: readonly Cell[], flow: Flow, width: number, anchor: number, minimum: number) {
    if (!Number.isInteger(width) || width <= 0 || cells.length % width ||
        cells.length !== flow.counts.length || !Number.isInteger(minimum) || minimum < 1)
      throw new RangeError('Invalid outlet sweep');
    checkPoint(flow,anchor);
    const path = trace(cells,anchor);
    const order = new Map(path.map((index,step)=>[index,step]));
    const pool = flow.counts.flatMap((count,index)=>count < minimum ? [] : [{
      index, count, step:order.get(index) ?? Infinity,
      distance2:(index%width-anchor%width)**2 +
        (Math.floor(index/width)-Math.floor(anchor/width))**2
    }]).sort((a,b)=>a.distance2-b.distance2 || b.count-a.count || a.index-b.index);
    const steps: SearchStep[] = [];
    let largest: number | null = null, downstream: number | null = null;
    let bestStep = Infinity;
    pool.forEach((p,i)=>{
      // Distance and row order already break equal-count ties.
      if (largest === null || p.count > flow.counts[largest]!) largest = p.index;
      if (p.step < bestStep) {
        downstream = p.index;
        bestStep = p.step;
      }
      if (pool[i+1]?.distance2 !== p.distance2)
        steps.push({distance2:p.distance2,size:i+1,nearest:pool[0]!.index,largest,downstream});
    });
    return {path,pool,steps};
  }

  export function outletsAt(sweep: ReturnType<typeof outletSweep>, radius2: number): SearchStep {
    if (!Number.isFinite(radius2) || radius2 < 0) throw new RangeError('Invalid squared radius');
    let lo=0, hi=sweep.steps.length;
    while (lo < hi) {
      const mid=Math.floor((lo+hi)/2);
      if (sweep.steps[mid]!.distance2 <= radius2) lo=mid+1;
      else hi=mid;
    }
    return sweep.steps[lo-1] ?? {distance2:0,size:0,nearest:null,largest:null,downstream:null};
  }

  // Kahn's algorithm. Each cell contributes its own square exactly once.
  export function accumulate(cells: readonly Cell[]): Flow {
    const donors = cells.map((): number[] => []);
    cells.forEach(({receiver}, i) => {
      if (!receiver) return;
      const j = receiver.index;
      if (!Number.isInteger(j) || j < 0 || j >= cells.length) {
        throw new RangeError('Receiver outside terrain');
      }
      donors[j]!.push(i);
    });

    const counts = cells.map(() => 1);
    const pending = donors.map(list => list.length);
    // FIFO in row-major order for reproducible playback. Retain the consumed
    // prefix as the topological order rather than shifting the array.
    const order: number[] = [];
    pending.forEach((n, i) => { if (n === 0) order.push(i); });
    const tail = [order.length];
    for (let head = 0; head < order.length; head++) {
      const i = order[head]!;
      const target = cells[i]!.receiver;
      if (target) {
        const j = target.index;
        counts[j] = counts[j]! + counts[i]!;
        pending[j] = pending[j]! - 1;
        if (pending[j] === 0) order.push(j);
      }
      tail.push(order.length);
    }
    if (order.length !== cells.length) throw new Error('Cycle in drainage graph');
    // Reverse D8 is a forest. Finish each donor subtree before the next sibling.
    // Push in reverse to visit donors in row-major order, even on deep channels.
    const entry: number[] = [];
    let position = 0;
    const stack: number[] = [];
    cells.forEach((cell, root) => {
      if (cell.receiver) return;
      stack.push(root);
      while (stack.length) {
        const node = stack.pop()!;
        entry[node] = position++;
        const children = donors[node]!;
        for (let k = children.length-1; k >= 0; k--) stack.push(children[k]!);
      }
    });
    return {donors, counts, order, tail, entry};
  }

  function checkPoint(flow: Flow, point: number) {
    if (!Number.isInteger(point) || point < 0 || point >= flow.entry.length)
      throw new RangeError('Point outside terrain');
  }

  // Each cell counts once, so the inclusive count is also the subtree length.
  // This identity requires single-receiver routing and unweighted accumulation.
  function inside(flow: Flow, source: number, gauge: number): boolean {
    const start = flow.entry[gauge]!, position = flow.entry[source]!;
    return start <= position && position < start + flow.counts[gauge]!;
  }

  export function reaches(flow: Flow, source: number, gauge: number): boolean {
    checkPoint(flow, source);
    checkPoint(flow, gauge);
    return inside(flow, source, gauge);
  }

  export interface Landmark {
    readonly source: number;
    readonly rule: 'required' | 'excluded' | 'unknown';
  }

  // Hits follow landmark order. Failures identify every contradicting source.
  // Check the whole eligible pool, even cells that no selection rule picked.
  export function checkEvidence(flow: Flow, gauges: readonly number[], facts: readonly Landmark[]) {
    const seen = new Set<number>();
    for (const {source,rule} of facts) {
      checkPoint(flow, source);
      if (seen.has(source) || !['required','excluded','unknown'].includes(rule))
        throw new RangeError('Invalid landmark evidence');
      seen.add(source);
    }
    return gauges.map(gauge => {
      checkPoint(flow, gauge);
      const failures: number[] = [];
      const hits = facts.map(({source,rule}) => {
        const hit = inside(flow,source,gauge);
        if ((rule === 'required' && !hit) || (rule === 'excluded' && hit)) failures.push(source);
        return hit;
      });
      return {gauge,hits,failures};
    });
  }

  // Ask only about listed landmarks. Skipping a question never eliminates a gauge.
  export function adviseEvidence(flow: Flow, gauges: readonly number[], facts: readonly Landmark[],
                                 skipped: readonly number[] = []) {
    const rows = checkEvidence(flow, gauges, facts);
    if (!rows.length) return {rows, kind:'empty'} as const;
    const remaining = rows.filter(row => !row.failures.length);
    if (!remaining.length) {
      // Remove redundant facts while every candidate still fails at least once.
      // The result is inclusion-minimal. Other conflicting subsets may exist.
      const failures = rows.map(row => new Set(row.failures));
      const conflict: Landmark[] = [];
      for (const fact of facts) {
        if (fact.rule === 'unknown') continue;
        if (failures.some(set => set.size === 1 && set.has(fact.source))) conflict.push(fact);
        else for (const set of failures) set.delete(fact.source);
      }
      return {rows, kind:'conflict', conflict} as const;
    }
    if (remaining.length === 1) return {rows, kind:'single', gauge:remaining[0]!.gauge} as const;

    const unavailable = new Set(skipped);
    let best = -1, score = 0, hasSplit = false;
    for (const [i,fact] of facts.entries()) {
      if (fact.rule !== 'unknown') continue;
      const yes = remaining.reduce((n,row) => n + Number(row.hits[i]),0);
      const guaranteed = Math.min(yes,remaining.length-yes);
      if (!guaranteed) continue;
      hasSplit = true;
      if (unavailable.has(fact.source)) continue;
      if (guaranteed > score || (guaranteed === score && fact.source < facts[best]!.source)) {
        best = i;
        score = guaranteed;
      }
    }
    if (best < 0) return {rows,kind:hasSplit?'skipped':'indistinguishable'} as const;
    const yes: number[] = [], no: number[] = [];
    for (const row of remaining) (row.hits[best] ? yes : no).push(row.gauge);
    return {rows,kind:'question',source:facts[best]!.source,yes,no,score} as const;
  }

  // The graph has already passed the cycle check. Walk only the selected basin.
  export function watershed(flow: Flow, outlet: number): Set<number> {
    if (!Number.isInteger(outlet) || outlet < 0 || outlet >= flow.donors.length) {
      throw new RangeError('Outlet outside terrain');
    }
    const members = new Set([outlet]);
    const queue = [outlet];
    for (let head = 0; head < queue.length; head++) {
      for (const i of flow.donors[queue[head]!]!) {
        members.add(i);
        queue.push(i);
      }
    }
    return members;
  }
}
