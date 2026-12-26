namespace D8 {
  type Reach = 'must' | 'might' | 'cannot';

  export function uncertainty(cells: readonly Cell[], gauge: number) {
    function check(i: number) {
      if (!Number.isInteger(i) || !cells[i]) throw new RangeError('Point outside terrain');
    }
    check(gauge);
    const choices = cells.map(steepest);
    const parents = cells.map((): number[] => []);
    const ready: number[] = [];
    const pending = choices.map((next, i) => {
      if (!next.length) ready.push(i);
      for (const j of next) parents[j]!.push(i);
      return next.length;
    });
    // Reverse the full downhill graph. Every branch must finish before its parent.
    const status: Reach[] = [];
    const counts = {must: 0, might: 0, cannot: 0};
    for (const i of ready) {
      const next = choices[i]!;
      const result = i === gauge ? 'must'
        : next.every(j => status[j] === 'cannot') ? 'cannot'
        : next.every(j => status[j] === 'must') ? 'must' : 'might';
      status[i] = result;
      counts[result]++;
      for (const j of parents[i]!) if (--pending[j]! === 0) ready.push(j);
    }
    if (ready.length !== cells.length) throw new Error('Cycle in steepest routes');

    function witness(source: number, hit: boolean): number[] | null {
      check(source);
      const excluded = hit ? 'cannot' : 'must';
      if (status[source] === excluded) return null;
      const path = [source];
      let i = source;
      while (i !== gauge && choices[i]!.length) {
        i = choices[i]!.find(j => status[j] !== excluded)!;
        path.push(i);
      }
      return path;
    }
    return {choices, status, counts, witness};
  }
}
