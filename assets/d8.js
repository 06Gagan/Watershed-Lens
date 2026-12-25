"use strict";
// Classic script so the lesson works directly from a local file.
var D8;
(function (D8) {
    const directions = [
        [-1, 0, '↑', 'North', 64], [-1, 1, '↗', 'Northeast', 128],
        [0, 1, '→', 'East', 1], [1, 1, '↘', 'Southeast', 2],
        [1, 0, '↓', 'South', 4], [1, -1, '↙', 'Southwest', 8],
        [0, -1, '←', 'West', 16], [-1, -1, '↖', 'Northwest', 32]
    ];
    // Follow existing receivers, including the source and the final stop.
    function trace(cells, source) {
        const path = [];
        let i = source;
        while (true) {
            if (!Number.isInteger(i) || i < 0 || i >= cells.length) {
                throw new RangeError('Trace point outside terrain');
            }
            if (path.length >= cells.length)
                throw new Error('Receiver cycle in trace');
            path.push(i);
            const receiver = cells[i].receiver;
            if (!receiver)
                return path;
            i = receiver.index;
        }
    }
    D8.trace = trace;
    // The model uses small integer heights. Keep twice the squared drop exact.
    const maxHeight = Math.floor(Math.sqrt(Number.MAX_SAFE_INTEGER / 8));
    // Only the inspected cell needs a replay. Both modes use the routing scan.
    function scan(neighbors, steps) {
        let receiver = null;
        let best = 0, tied = false;
        for (const neighbor of neighbors) {
            const { drop } = neighbor;
            let decision = 'skip';
            if (drop > 0) {
                const diagonal = neighbor.distance !== 1;
                // 2 × slope² preserves positive slope order without rounding.
                const score = drop * drop * (diagonal ? 1 : 2);
                if (score > best) {
                    best = score;
                    receiver = neighbor;
                    tied = false;
                    decision = 'replace';
                }
                else if (score === best) {
                    tied = true;
                    decision = 'tie';
                }
                else
                    decision = 'keep';
            }
            steps?.push({ neighbor, best: receiver, decision });
        }
        return { receiver, tied };
    }
    function explain(cell) {
        const steps = [];
        scan(cell.neighbors, steps);
        return steps;
    }
    D8.explain = explain;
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
            for (const [dr, dc, arrow, direction, code] of directions) {
                const z = grid[r + dr]?.[c + dc];
                if (z === undefined)
                    continue;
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
            const { receiver, tied } = scan(neighbors);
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
        checkPoint(flow, baseline);
        checkPoint(flow, proposal);
        const groups = { shared: new Set(), lost: new Set(),
            gained: new Set(), outside: new Set() };
        flow.counts.forEach((_, i) => {
            const before = inside(flow, i, baseline), after = inside(flow, i, proposal);
            const group = before ? (after ? 'shared' : 'lost') : (after ? 'gained' : 'outside');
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
    // Distances are squared cell widths. Each step includes the whole boundary.
    function outletSweep(cells, flow, width, anchor, minimum) {
        if (!Number.isInteger(width) || width <= 0 || cells.length % width ||
            cells.length !== flow.counts.length || !Number.isInteger(minimum) || minimum < 1)
            throw new RangeError('Invalid outlet sweep');
        checkPoint(flow, anchor);
        const path = D8.trace(cells, anchor);
        const order = new Map(path.map((index, step) => [index, step]));
        const pool = flow.counts.flatMap((count, index) => count < minimum ? [] : [{
                index, count, step: order.get(index) ?? Infinity,
                distance2: (index % width - anchor % width) ** 2 +
                    (Math.floor(index / width) - Math.floor(anchor / width)) ** 2
            }]).sort((a, b) => a.distance2 - b.distance2 || b.count - a.count || a.index - b.index);
        const steps = [];
        let largest = null, downstream = null;
        let bestStep = Infinity;
        pool.forEach((p, i) => {
            // Distance and row order already break equal-count ties.
            if (largest === null || p.count > flow.counts[largest])
                largest = p.index;
            if (p.step < bestStep) {
                downstream = p.index;
                bestStep = p.step;
            }
            if (pool[i + 1]?.distance2 !== p.distance2)
                steps.push({ distance2: p.distance2, size: i + 1, nearest: pool[0].index, largest, downstream });
        });
        return { path, pool, steps };
    }
    D8.outletSweep = outletSweep;
    function outletsAt(sweep, radius2) {
        if (!Number.isFinite(radius2) || radius2 < 0)
            throw new RangeError('Invalid squared radius');
        let lo = 0, hi = sweep.steps.length;
        while (lo < hi) {
            const mid = Math.floor((lo + hi) / 2);
            if (sweep.steps[mid].distance2 <= radius2)
                lo = mid + 1;
            else
                hi = mid;
        }
        return sweep.steps[lo - 1] ?? { distance2: 0, size: 0, nearest: null, largest: null, downstream: null };
    }
    D8.outletsAt = outletsAt;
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
        // Reverse D8 is a forest. Finish each donor subtree before the next sibling.
        // Push in reverse to visit donors in row-major order, even on deep channels.
        const entry = [];
        let position = 0;
        const stack = [];
        cells.forEach((cell, root) => {
            if (cell.receiver)
                return;
            stack.push(root);
            while (stack.length) {
                const node = stack.pop();
                entry[node] = position++;
                const children = donors[node];
                for (let k = children.length - 1; k >= 0; k--)
                    stack.push(children[k]);
            }
        });
        return { donors, counts, order, tail, entry };
    }
    D8.accumulate = accumulate;
    function checkPoint(flow, point) {
        if (!Number.isInteger(point) || point < 0 || point >= flow.entry.length)
            throw new RangeError('Point outside terrain');
    }
    // Each cell counts once, so the inclusive count is also the subtree length.
    // This identity requires single-receiver routing and unweighted accumulation.
    function inside(flow, source, gauge) {
        const start = flow.entry[gauge], position = flow.entry[source];
        return start <= position && position < start + flow.counts[gauge];
    }
    function reaches(flow, source, gauge) {
        checkPoint(flow, source);
        checkPoint(flow, gauge);
        return inside(flow, source, gauge);
    }
    D8.reaches = reaches;
    // Hits follow landmark order. Failures identify every contradicting source.
    // Check the whole eligible pool, even cells that no selection rule picked.
    function checkEvidence(flow, gauges, facts) {
        const seen = new Set();
        for (const { source, rule } of facts) {
            checkPoint(flow, source);
            if (seen.has(source) || !['required', 'excluded', 'unknown'].includes(rule))
                throw new RangeError('Invalid landmark evidence');
            seen.add(source);
        }
        return gauges.map(gauge => {
            checkPoint(flow, gauge);
            const failures = [];
            const hits = facts.map(({ source, rule }) => {
                const hit = inside(flow, source, gauge);
                if ((rule === 'required' && !hit) || (rule === 'excluded' && hit))
                    failures.push(source);
                return hit;
            });
            return { gauge, hits, failures };
        });
    }
    D8.checkEvidence = checkEvidence;
    // Ask only about listed landmarks. Skipping a question never eliminates a gauge.
    function adviseEvidence(flow, gauges, facts, skipped = []) {
        const rows = checkEvidence(flow, gauges, facts);
        if (!rows.length)
            return { rows, kind: 'empty' };
        const remaining = rows.filter(row => !row.failures.length);
        if (!remaining.length) {
            // Remove redundant facts while every candidate still fails at least once.
            // The result is inclusion-minimal. Other conflicting subsets may exist.
            const failures = rows.map(row => new Set(row.failures));
            const conflict = [];
            for (const fact of facts) {
                if (fact.rule === 'unknown')
                    continue;
                if (failures.some(set => set.size === 1 && set.has(fact.source)))
                    conflict.push(fact);
                else
                    for (const set of failures)
                        set.delete(fact.source);
            }
            return { rows, kind: 'conflict', conflict };
        }
        if (remaining.length === 1)
            return { rows, kind: 'single', gauge: remaining[0].gauge };
        const unavailable = new Set(skipped);
        let best = -1, score = 0, hasSplit = false;
        for (const [i, fact] of facts.entries()) {
            if (fact.rule !== 'unknown')
                continue;
            const yes = remaining.reduce((n, row) => n + Number(row.hits[i]), 0);
            const guaranteed = Math.min(yes, remaining.length - yes);
            if (!guaranteed)
                continue;
            hasSplit = true;
            if (unavailable.has(fact.source))
                continue;
            if (guaranteed > score || (guaranteed === score && fact.source < facts[best].source)) {
                best = i;
                score = guaranteed;
            }
        }
        if (best < 0)
            return { rows, kind: hasSplit ? 'skipped' : 'indistinguishable' };
        const yes = [], no = [];
        for (const row of remaining)
            (row.hits[best] ? yes : no).push(row.gauge);
        return { rows, kind: 'question', source: facts[best].source, yes, no, score };
    }
    D8.adviseEvidence = adviseEvidence;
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
