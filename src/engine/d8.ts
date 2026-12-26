// Classic script so the lesson works directly from a local file.
namespace D8 {
  const directions = [
    [-1, 0, '↑', 'North', 64], [-1, 1, '↗', 'Northeast', 128],
    [0, 1, '→', 'East', 1], [1, 1, '↘', 'Southeast', 2],
    [1, 0, '↓', 'South', 4], [1, -1, '↙', 'Southwest', 8],
    [0, -1, '←', 'West', 16], [-1, -1, '↖', 'Northwest', 32]
  ] as const;

  export interface Neighbor {
    readonly index: number;
    readonly arrow: string;
    readonly direction: string;
    readonly code: number;
    readonly height: number;
    readonly drop: number;
    readonly distance: number;
    readonly slope: number;
    readonly rotation: number;
  }

  export interface Cell {
    readonly height: number;
    readonly neighbors: readonly Neighbor[];
    readonly receiver: Neighbor | null;
    readonly tied: boolean;
    readonly stop: 'flat' | 'pit' | 'edge' | null;
  }

  // Follow existing receivers, including the source and the final stop.
  export function trace(cells: readonly Cell[], source: number): readonly number[] {
    const path: number[] = [];
    let i = source;
    while (true) {
      if (!Number.isInteger(i) || i < 0 || i >= cells.length) {
        throw new RangeError('Trace point outside terrain');
      }
      if (path.length >= cells.length) throw new Error('Receiver cycle in trace');
      path.push(i);
      const receiver = cells[i]!.receiver;
      if (!receiver) return path;
      i = receiver.index;
    }
  }

  // The model uses small integer heights. Keep twice the squared drop exact.
  const maxHeight = Math.floor(Math.sqrt(Number.MAX_SAFE_INTEGER / 8));

  interface ScanStep {
    readonly neighbor: Neighbor;
    readonly best: Neighbor | null;
    readonly decision: 'skip' | 'replace' | 'tie' | 'keep';
  }

  // Only the inspected cell needs a replay. Both modes use the routing scan.
  function scan(neighbors: readonly Neighbor[], steps?: ScanStep[], choices?: number[]) {
    let receiver: Neighbor | null = null;
    let best = 0, tied = false;
    for (const neighbor of neighbors) {
      const {drop} = neighbor;
      let decision: ScanStep['decision'] = 'skip';
      if (drop > 0) {
        const diagonal = neighbor.distance !== 1;
        // 2 × slope² preserves positive slope order without rounding.
        const score = drop * drop * (diagonal ? 1 : 2);
        if (score > best) {
          best = score;
          receiver = neighbor;
          if (choices) {
            choices.length = 0;
            choices.push(neighbor.index);
          }
          tied = false;
          decision = 'replace';
        } else if (score === best) {
          tied = true;
          choices?.push(neighbor.index);
          decision = 'tie';
        } else decision = 'keep';
      }
      steps?.push({neighbor, best:receiver, decision});
    }
    return {receiver,tied};
  }

  export function steepest(cell: Cell): number[] {
    const choices: number[] = [];
    scan(cell.neighbors, undefined, choices);
    return choices;
  }

  export function explain(cell: Cell): readonly ScanStep[] {
    const steps: ScanStep[] = [];
    scan(cell.neighbors,steps);
    return steps;
  }

  export function route(grid: readonly (readonly number[])[]): readonly Cell[] {
    const width = grid[0]?.length;
    if (!width) throw new RangeError('Expected a nonempty height grid');
    for (const row of grid) {
      if (!Array.isArray(row) || row.length !== width) throw new RangeError('Expected equal row lengths');
      for (const z of row) {
        if (!Number.isInteger(z) || Math.abs(z) > maxHeight) {
          throw new RangeError('Expected small integer heights');
        }
      }
    }

    return grid.flatMap((row, r) => row.map((height, c): Cell => {
      const neighbors: Neighbor[] = [];
      for (const [dr, dc, arrow, direction, code] of directions) {
        const z = grid[r + dr]?.[c + dc];
        if (z === undefined) continue;
        const drop = height - z;
        const diagonal = dr !== 0 && dc !== 0;
        const distance = diagonal ? Math.SQRT2 : 1;
        const neighbor = {
          index: (r + dr) * width + c + dc, arrow, direction, code, height: z,
          drop, distance, slope: drop / distance,
          rotation: Math.atan2(dr, dc) * 180 / Math.PI
        };
        neighbors.push(neighbor);
      }
      const {receiver,tied} = scan(neighbors);
      const edge = r === 0 || c === 0 || r === grid.length - 1 || c === width - 1;
      const stop = receiver ? null : neighbors.some(n => n.drop === 0) ? 'flat' : edge ? 'edge' : 'pit';
      return {height, neighbors, receiver, tied, stop};
    }));
  }
}
