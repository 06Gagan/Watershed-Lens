"use strict";
// Classic script so the lesson works directly from a local file.
var D8;
(function (D8) {
    const directions = [
        [-1, 0, '↑'], [-1, 1, '↗'], [0, 1, '→'], [1, 1, '↘'],
        [1, 0, '↓'], [1, -1, '↙'], [0, -1, '←'], [-1, -1, '↖']
    ];
    // The model uses small integer heights. Keep twice the squared drop exact.
    const maxHeight = Math.floor(Math.sqrt(Number.MAX_SAFE_INTEGER / 8));
    function route(grid) {
        const width = grid[0]?.length;
        if (!width)
            throw new RangeError('Expected a nonempty height grid');
        for (const row of grid) {
            if (!Array.isArray(row) || row.length !== width)
                throw new RangeError('Expected equal row lengths');
            for (const z of row) {
                if (!Number.isInteger(z) || Math.abs(z) > maxHeight) {
                    throw new RangeError('Expected small integer heights');
                }
            }
        }
        return grid.flatMap((row, r) => row.map((height, c) => {
            const neighbors = [];
            let receiver = null;
            let best = 0;
            let tied = false;
            for (const [dr, dc, arrow] of directions) {
                const z = grid[r + dr]?.[c + dc];
                if (z === undefined)
                    continue;
                const drop = height - z;
                const diagonal = dr !== 0 && dc !== 0;
                const distance = diagonal ? Math.SQRT2 : 1;
                const neighbor = {
                    index: (r + dr) * width + c + dc, arrow, height: z,
                    drop, distance, slope: drop / distance,
                    rotation: Math.atan2(dr, dc) * 180 / Math.PI
                };
                neighbors.push(neighbor);
                if (drop <= 0)
                    continue;
                // 2 × slope² preserves positive slope order without rounding.
                const score = drop * drop * (diagonal ? 1 : 2);
                if (score > best) {
                    best = score;
                    receiver = neighbor;
                    tied = false;
                }
                else if (score === best) {
                    tied = true; // Clockwise from north, first maximum wins.
                }
            }
            const edge = r === 0 || c === 0 || r === grid.length - 1 || c === width - 1;
            const stop = receiver ? null : neighbors.some(n => n.drop === 0) ? 'flat' : edge ? 'edge' : 'pit';
            return { height, neighbors, receiver, tied, stop };
        }));
    }
    D8.route = route;
})(D8 || (D8 = {}));
var D8;
(function (D8) {
    // A cell belongs to exactly one group, including cells outside both basins.
    function compareWatersheds(flow, baseline, proposal) {
        const before = watershed(flow, baseline);
        const after = watershed(flow, proposal);
        const groups = { shared: new Set(), lost: new Set(),
            gained: new Set(), outside: new Set() };
        flow.counts.forEach((_, i) => {
            const group = before.has(i) ? (after.has(i) ? 'shared' : 'lost')
                : (after.has(i) ? 'gained' : 'outside');
            groups[group].add(i);
        });
        return groups;
    }
    D8.compareWatersheds = compareWatersheds;
    // Include centers on the boundary. Row-major index resolves the final tie.
    function rankOutlets(counts, width, anchor, radius) {
        if (!Number.isInteger(width) || width <= 0 || counts.length % width ||
            !Number.isInteger(anchor) || anchor < 0 || anchor >= counts.length ||
            !Number.isFinite(radius) || radius < 0)
            throw new RangeError('Invalid outlet search');
        const distance2 = (i) => (i % width - anchor % width) ** 2 +
            (Math.floor(i / width) - Math.floor(anchor / width)) ** 2;
        return counts.map((count, index) => ({ index, count, distance2: distance2(index) }))
            .filter(point => point.distance2 <= radius ** 2)
            .sort((a, b) => b.count - a.count || a.distance2 - b.distance2 || a.index - b.index);
    }
    D8.rankOutlets = rankOutlets;
    // Kahn's algorithm. Each cell contributes its own square exactly once.
    function accumulate(cells) {
        const donors = cells.map(() => []);
        cells.forEach(({ receiver }, i) => {
            if (!receiver)
                return;
            const j = receiver.index;
            if (!Number.isInteger(j) || j < 0 || j >= cells.length) {
                throw new RangeError('Receiver outside terrain');
            }
            donors[j].push(i);
        });
        const counts = cells.map(() => 1);
        const pending = donors.map(list => list.length);
        // FIFO in row-major order for reproducible playback. Retain the consumed
        // prefix as the topological order rather than shifting the array.
        const order = [];
        pending.forEach((n, i) => { if (n === 0)
            order.push(i); });
        const tail = [order.length];
        for (let head = 0; head < order.length; head++) {
            const i = order[head];
            const target = cells[i].receiver;
            if (target) {
                const j = target.index;
                counts[j] = counts[j] + counts[i];
                pending[j] = pending[j] - 1;
                if (pending[j] === 0)
                    order.push(j);
            }
            tail.push(order.length);
        }
        if (order.length !== cells.length)
            throw new Error('Cycle in drainage graph');
        return { donors, counts, order, tail };
    }
    D8.accumulate = accumulate;
    // The graph has already passed the cycle check. Walk only the selected basin.
    function watershed(flow, outlet) {
        if (!Number.isInteger(outlet) || outlet < 0 || outlet >= flow.donors.length) {
            throw new RangeError('Outlet outside terrain');
        }
        const members = new Set([outlet]);
        const queue = [outlet];
        for (let head = 0; head < queue.length; head++) {
            for (const i of flow.donors[queue[head]]) {
                members.add(i);
                queue.push(i);
            }
        }
        return members;
    }
    D8.watershed = watershed;
})(D8 || (D8 = {}));
var Junction;
(function (Junction) {
    Junction.heights = [[18, 10, 5, 11], [18, 7, 4, 10], [13, 3, 3, 8], [8, 0, 3, 7]];
    Junction.cells = D8.route(Junction.heights);
    Junction.flow = D8.accumulate(Junction.cells);
    Junction.nameOf = (i) => 'ABCD'[Math.floor(i / 4)] + (i % 4 + 1);
    function trace(start) {
        const path = [];
        for (let i = start; i >= 0; i = Junction.cells[i].receiver?.index ?? -1)
            path.push(Junction.nameOf(i));
        return path;
    }
    Junction.paths = [trace(1), trace(4)];
    Junction.branches = Junction.paths.map(path => path.find(id => id === 'B2' || id === 'B3'));
    Junction.meeting = Junction.paths[0].find(id => Junction.paths[1].includes(id));
    const expected = Junction.paths[0].slice(0, Junction.paths[0].indexOf(Junction.branches[0]) + 1);
    const parse = (route) => route.trim().toUpperCase().split(/[\s,→>\-]+/);
    function validRoute(route) {
        return parse(route).every(id => /^[A-D][1-4]$/.test(id));
    }
    Junction.validRoute = validRoute;
    function grade(a, b, both, route, reason) {
        const steps = parse(route);
        return {
            first: a === Junction.branches[0], second: b === Junction.branches[1], combined: both === Junction.meeting,
            path: steps.length === expected.length && steps.every((id, i) => id === expected[i]),
            reason: reason === 'paths'
        };
    }
    Junction.grade = grade;
    // Leaving the map discards inputs. Exposure and first results last for this page only.
    class Session {
        constructor() {
            this.exposed = false;
            this.locked = false;
        }
        get practice() { return this.exposed; }
        hint() { this.exposed = true; }
        clear() { this.locked = false; }
        submit(...answers) {
            if (this.locked || answers.some(s => !s.trim()) || !validRoute(answers[3]))
                return;
            const result = grade(...answers);
            if (!this.exposed)
                this.first = Object.freeze(result);
            this.exposed = this.locked = true;
            return result;
        }
    }
    Junction.Session = Session;
})(Junction || (Junction = {}));
