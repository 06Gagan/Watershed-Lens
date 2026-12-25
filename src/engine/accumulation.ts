namespace D8 {
  // A cell belongs to exactly one group, including cells outside both basins.
  export function compareWatersheds(flow: Flow, baseline: number, proposal: number) {
    const before = watershed(flow, baseline);
    const after = watershed(flow, proposal);
    const groups = {shared: new Set<number>(), lost: new Set<number>(),
      gained: new Set<number>(), outside: new Set<number>()};
    flow.counts.forEach((_, i) => {
      const group = before.has(i) ? (after.has(i) ? 'shared' : 'lost')
        : (after.has(i) ? 'gained' : 'outside');
      groups[group].add(i);
    });
    return groups;
  }

  export interface Flow {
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
    return {donors, counts, order, tail};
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
