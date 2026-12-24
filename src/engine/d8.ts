// Classic script so the lesson works directly from a local file.
namespace D8 {
  const directions = [
    [-1, 0, '↑'], [-1, 1, '↗'], [0, 1, '→'], [1, 1, '↘'],
    [1, 0, '↓'], [1, -1, '↙'], [0, -1, '←'], [-1, -1, '↖']
  ] as const;

  export interface Neighbor {
    readonly index: number;
    readonly arrow: string;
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

  // The model uses small integer heights. Keep twice the squared drop exact.
  const maxHeight = Math.floor(Math.sqrt(Number.MAX_SAFE_INTEGER / 8));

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
      let receiver: Neighbor | null = null;
      let best = 0;
      let tied = false;
      for (const [dr, dc, arrow] of directions) {
        const z = grid[r + dr]?.[c + dc];
        if (z === undefined) continue;
        const drop = height - z;
        const diagonal = dr !== 0 && dc !== 0;
        const distance = diagonal ? Math.SQRT2 : 1;
        const neighbor = {
          index: (r + dr) * width + c + dc, arrow, height: z,
          drop, distance, slope: drop / distance,
          rotation: Math.atan2(dr, dc) * 180 / Math.PI
        };
        neighbors.push(neighbor);
        if (drop <= 0) continue;
        // 2 × slope² preserves positive slope order without rounding.
        const score = drop * drop * (diagonal ? 1 : 2);
        if (score > best) {
          best = score;
          receiver = neighbor;
          tied = false;
        } else if (score === best) {
          tied = true; // Clockwise from north, first maximum wins.
        }
      }
      const edge = r === 0 || c === 0 || r === grid.length - 1 || c === width - 1;
      const stop = receiver ? null : neighbors.some(n => n.drop === 0) ? 'flat' : edge ? 'edge' : 'pit';
      return {height, neighbors, receiver, tied, stop};
    }));
  }
}
