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
    function scan(neighbors, steps, choices) {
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
                    if (choices) {
                        choices.length = 0;
                        choices.push(neighbor.index);
                    }
                    tied = false;
                    decision = 'replace';
                }
                else if (score === best) {
                    tied = true;
                    choices?.push(neighbor.index);
                    decision = 'tie';
                }
                else
                    decision = 'keep';
            }
            steps?.push({ neighbor, best: receiver, decision });
        }
        return { receiver, tied };
    }
    function steepest(cell) {
        const choices = [];
        scan(cell.neighbors, undefined, choices);
        return choices;
    }
    D8.steepest = steepest;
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
    function uncertainty(cells, gauge) {
        function check(i) {
            if (!Number.isInteger(i) || !cells[i])
                throw new RangeError('Point outside terrain');
        }
        check(gauge);
        const choices = cells.map(D8.steepest);
        const parents = cells.map(() => []);
        const ready = [];
        const pending = choices.map((next, i) => {
            if (!next.length)
                ready.push(i);
            for (const j of next)
                parents[j].push(i);
            return next.length;
        });
        // Reverse the full downhill graph. Every branch must finish before its parent.
        const status = [];
        const counts = { must: 0, might: 0, cannot: 0 };
        for (const i of ready) {
            const next = choices[i];
            const result = i === gauge ? 'must'
                : next.every(j => status[j] === 'cannot') ? 'cannot'
                    : next.every(j => status[j] === 'must') ? 'must' : 'might';
            status[i] = result;
            counts[result]++;
            for (const j of parents[i])
                if (--pending[j] === 0)
                    ready.push(j);
        }
        if (ready.length !== cells.length)
            throw new Error('Cycle in steepest routes');
        function witness(source, hit) {
            check(source);
            const excluded = hit ? 'cannot' : 'must';
            if (status[source] === excluded)
                return null;
            const path = [source];
            let i = source;
            while (i !== gauge && choices[i].length) {
                i = choices[i].find(j => status[j] !== excluded);
                path.push(i);
            }
            return path;
        }
        return { choices, status, counts, witness };
    }
    D8.uncertainty = uncertainty;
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
// Version 1 supports the fixed Twin Valleys lesson. No files or URLs are resolved.
var LensCase;
(function (LensCase) {
    LensCase.heights = [
        [9, 5, 8, 4, 9], [8, 4, 7, 3, 8], [7, 3, 6, 2, 7], [6, 2, 5, 1, 6], [5, 1, 4, 0, 5]
    ];
    LensCase.maxBytes = 65536;
    LensCase.engine = 'lens-d8-1';
    const schema = 'watershed-lens/1';
    const model = {
        terrain: 'Twin Valleys', heights: LensCase.heights, coordinates: 'zero-based row-major, A1 top left',
        units: 'synthetic heights, cell widths, contributing cells including self',
        routing: 'strict D8, no fill, first steepest clockwise from north',
        search: 'inclusive center distance, limit is squared radius, path includes pin',
        ranking: 'nearest then larger count or largest then nearer, final tie row-major',
        fixedGauge: 21
    };
    function requireValid(ok, message) {
        if (!ok)
            throw new Error(message);
    }
    function keys(value, names) {
        const allowed = names.split(' ');
        requireValid(value && typeof value === 'object' && !Array.isArray(value) &&
            Object.keys(value).length === allowed.length &&
            allowed.every(k => Object.prototype.hasOwnProperty.call(value, k)), 'Missing or unexpected case fields.');
    }
    function plain(value, max) {
        requireValid(typeof value === 'string' && value.length <= max &&
            !/[<>\x00-\x08\x0b\x0c\x0e-\x1f]/.test(value), 'Use plain text within the length limits, without angle brackets.');
    }
    function cell(i) { return Number.isInteger(i) && i >= 0 && i < 25; }
    const limits = new Set(LensCase.heights.flat().map((_, i) => (i % 5) ** 2 + Math.floor(i / 5) ** 2));
    function validate(a, v, notes) {
        keys(a, 'source baseline radius from to pin limit minimum rule landmark facts skipped');
        keys(v, 'tab layer labels cell step depth scan inspector');
        plain(notes, 1000);
        requireValid([a.source, a.from, a.to, a.pin, v.cell].every(cell) &&
            [16, 21].includes(a.baseline) && [1, 2].includes(a.radius) && limits.has(a.limit) &&
            Number.isInteger(a.minimum) && a.minimum >= 1 && a.minimum <= 25 &&
            ['nearest', 'largest', 'downstream'].includes(a.rule), 'Invalid cell or search setting.');
        requireValid(Array.isArray(a.facts) && a.facts.length <= 25 && Array.isArray(a.skipped) &&
            a.skipped.length <= 25, 'Invalid evidence list.');
        const seen = new Set();
        for (const f of a.facts) {
            keys(f, 'source rule reference');
            requireValid(cell(f.source) && !seen.has(f.source) &&
                ['unknown', 'required', 'excluded'].includes(f.rule), 'Invalid or duplicate landmark.');
            seen.add(f.source);
            plain(f.reference, 160);
        }
        requireValid((a.landmark === null || seen.has(a.landmark)) &&
            new Set(a.skipped).size === a.skipped.length &&
            a.skipped.every(i => a.facts.some(f => f.source === i && f.rule === 'unknown')), 'Invalid skipped or traced landmark.');
        requireValid(['inspect', 'compare', 'outlets', 'rules'].includes(v.tab) &&
            ['Arrows', 'Elevation', 'Count', 'D8 codes'].includes(v.layer) &&
            ['arrow', 'math', 'code'].includes(v.depth) && typeof v.labels === 'boolean' &&
            typeof v.inspector === 'boolean' && Number.isInteger(v.step) && v.step >= 0 &&
            Number.isInteger(v.scan) && v.scan >= 0, 'Invalid view settings.');
    }
    function capture(a, v, notes) {
        validate(a, v, notes);
        const cells = D8.route(LensCase.heights), flow = D8.accumulate(cells);
        const path = D8.trace(cells, a.source);
        requireValid(v.step < path.length && v.scan <= cells[v.cell].neighbors.length, 'Invalid replay step.');
        const sweep = D8.outletSweep(cells, flow, 5, a.pin, a.minimum);
        const picks = D8.outletsAt(sweep, a.limit);
        const pool = sweep.pool.slice(0, picks.size);
        const advice = D8.adviseEvidence(flow, pool.map(p => p.index), a.facts, a.skipped);
        const candidates = advice.rows.map((row, i) => ({
            gauge: row.gauge, count: pool[i].count, distance2: pool[i].distance2,
            hits: row.hits, failures: row.failures
        }));
        const comparison = D8.compareWatersheds(flow, a.from, a.to);
        const results = {
            path, pinPath: sweep.path, nearest: picks.nearest, largest: picks.largest, downstream: picks.downstream,
            candidates, fits: candidates.filter(p => !p.failures.length).map(p => p.gauge),
            status: advice.kind, question: advice.kind === 'question' ? advice.source : null,
            conflict: advice.kind === 'conflict' ? advice.conflict.map(f => f.source) : [],
            pinePick: D8.rankOutlets(flow.counts, 5, 21, a.radius)[0].index,
            comparison: [comparison.shared.size, comparison.lost.size, comparison.gained.size, comparison.outside.size]
        };
        return { schema, engine: LensCase.engine, model, analysis: a, view: v, notes, results };
    }
    LensCase.capture = capture;
    // Compare by field, independent of JSON property order. The trusted shape
    // bounds traversal depth. Imported results never drive the map or report.
    function same(expected, value) {
        if (!expected || typeof expected !== 'object')
            return expected === value;
        if (!value || typeof value !== 'object' || Array.isArray(value) !== Array.isArray(expected))
            return false;
        return Object.keys(value).length === Object.keys(expected).length &&
            Object.entries(expected).every(([k, v]) => same(v, value[k]));
    }
    function replay(text) {
        requireValid(text.length <= LensCase.maxBytes, 'Case exceeds the size limit.');
        let saved;
        try {
            saved = JSON.parse(text, (_key, value) => {
                if (typeof value === 'number' && !Number.isFinite(value))
                    throw new Error();
                if (typeof value === 'string' && /[<>]/.test(value))
                    throw new Error();
                return value;
            });
        }
        catch {
            throw new Error('Invalid JSON, markup or numeric value.');
        }
        keys(saved, 'schema engine model analysis view notes results');
        requireValid(saved.schema === schema, 'Unsupported case format.');
        requireValid(same(model, saved.model), 'Unsupported terrain or model. Expected the original 5×5 Twin Valleys grid.');
        requireValid(typeof saved.engine === 'string' && /^[a-zA-Z0-9.-]{1,48}$/.test(saved.engine), 'Invalid engine identifier.');
        const current = capture(saved.analysis, saved.view, saved.notes);
        const changes = Object.entries(current.results).filter(([key, value]) => !same(value, saved.results?.[key])).map(([key]) => key);
        requireValid(saved.results && typeof saved.results === 'object' && !Array.isArray(saved.results), 'Missing saved results.');
        keys(saved.results, Object.keys(current.results).join(' '));
        return { current, changes, previousEngine: saved.engine };
    }
    LensCase.replay = replay;
    const label = (i) => i === null ? 'None' : 'ABCDE'[Math.floor(i / 5)] + (i % 5 + 1);
    // Only fixed labels and calculated fields enter the spreadsheet.
    function csv(s) {
        const a = s.analysis, r = s.results;
        const lines = [['reported', 'radius_squared', 'minimum_count', 'candidate', 'distance_squared', 'count',
                'nearest', 'largest', 'first_downstream', 'consistent', 'failed_landmarks',
                ...a.facts.map(f => label(f.source) + '_' + f.rule)]];
        for (const p of r.candidates) {
            lines.push([label(a.pin), String(a.limit), String(a.minimum), label(p.gauge), String(p.distance2), String(p.count),
                ...[r.nearest, r.largest, r.downstream].map(i => i === p.gauge ? 'yes' : 'no'),
                p.failures.length ? 'no' : 'yes', p.failures.map(label).join(' '), ...p.hits.map(hit => hit ? 'yes' : 'no')]);
        }
        return lines.map(row => row.join(',')).join('\r\n') + '\r\n';
    }
    LensCase.csv = csv;
    function report(s) {
        const a = s.analysis, r = s.results;
        const route = (path) => path.map(label).join(' → ');
        const cells = D8.route(LensCase.heights);
        return [
            'Twin Valleys · Synthetic 5×5 terrain · ' + s.engine,
            'Reported gauge ' + label(a.pin) + ' · radius ' + Math.sqrt(a.limit).toFixed(3) + ' cell widths (√' + a.limit + ') · minimum ' + a.minimum + ' cells including self',
            'Reported path: ' + route(r.pinPath),
            'Nearest ' + label(r.nearest) + ' · Largest ' + label(r.largest) + ' · First downstream ' + label(r.downstream),
            '', 'Evidence and modeled paths',
            ...a.facts.map(f => label(f.source) + ' · ' + f.rule + (a.skipped.includes(f.source) ? ' (skipped)' : '') +
                ' · ' + (f.reference || 'No source recorded') + '\n' + route(D8.trace(cells, f.source))),
            '', 'Candidate review',
            ...r.candidates.map(p => label(p.gauge) + ' · ' + p.count + ' cells · ' +
                (p.failures.length ? 'conflicts with ' + p.failures.map(label).join(', ') : 'consistent')),
            !r.candidates.length ? 'No eligible cell. Check the search settings.' :
                r.fits.length ? 'Remaining: ' + r.fits.map(label).join(', ') : 'No match. Review ' + r.conflict.map(label).join(', ') + '.',
            r.question === null ? '' : 'Next question: should ' + label(r.question) + ' reach the gauge?',
            '', 'Additional checks',
            'Drop: ' + route(r.path),
            'Pine search · radius ' + a.radius + ' · proposal ' + label(r.pinePick) + ' · reference ' + label(a.baseline),
            label(a.from) + ' → ' + label(a.to) + ' · shared / lost / gained / outside: ' + r.comparison.join(' / '),
            '', 'Notes', s.notes || 'None', '', 'Routing method · ' + model.routing + '.',
            'A match depends on the evidence and search limits. Counts measure contributing cells, not discharge.'
        ].join('\n');
    }
    LensCase.report = report;
})(LensCase || (LensCase = {}));
// Teaching sandbox. The case reader and the outlet investigator use D8.route only.
var TerrainLab;
(function (TerrainLab) {
    TerrainLab.examples = [
        { id: 'twin-valleys', name: 'Twin Valleys', heights: LensCase.heights, source: 7 },
        { id: 'north', name: 'Three columns', heights: [[7, 0, 7], [8, 2, 8], [9, 4, 9], [10, 6, 10]], source: 10 },
        { id: 'diagonal', name: 'Diagonal', heights: [[11, 11, 11], [11, 10, 6], [11, 11, 4]], source: 4 },
        { id: 'junction', name: 'Junction', heights: Junction.heights, source: 1 },
        { id: 'tie', name: 'Equal slopes', heights: [[8, 4, 8], [8, 6, 4], [8, 8, 8]], source: 4 },
        { id: 'pit', name: 'Pit', heights: [[6, 5, 6], [5, 1, 5], [6, 5, 6]], source: 4 },
        { id: 'flat', name: 'Flat', heights: [[4, 4], [4, 4]], source: 0 }
    ];
    // Deliberate misconception: ignore the distance to a diagonal neighbor.
    function rawDrop(cells) {
        return cells.map(cell => {
            const lower = cell.neighbors.filter(n => n.drop > 0);
            if (!lower.length)
                return cell;
            const receiver = lower.reduce((best, n) => n.drop > best.drop ? n : best);
            return { ...cell, receiver, tied: lower.some(n => n !== receiver && n.drop === receiver.drop) };
        });
    }
    function run(cells) {
        const flow = D8.accumulate(cells);
        const end = [];
        for (let k = flow.order.length - 1; k >= 0; k--) {
            const i = flow.order[k], next = cells[i].receiver;
            end[i] = next ? end[next.index] : i;
        }
        return { cells, flow, end };
    }
    function compare(heights) {
        const slope = run(D8.route(heights));
        const raw = run(rawDrop(slope.cells));
        return { slope, raw, ...differences(slope, raw) };
    }
    TerrainLab.compare = compare;
    function differences(before, after) {
        const arrows = [], destinations = [], counts = [];
        before.cells.forEach((cell, i) => {
            if (cell.receiver?.index !== after.cells[i].receiver?.index)
                arrows.push(i);
            if (before.end[i] !== after.end[i])
                destinations.push(i);
            if (before.flow.counts[i] !== after.flow.counts[i])
                counts.push(i);
        });
        return { arrows, destinations, counts };
    }
    // Compare one height against the original grid. Never layer edits or mix in raw drop.
    class Edit {
        constructor(grid, index) {
            this.grid = grid;
            this.history = [];
            this.before = run(D8.route(grid));
            this.state = this.calculate(index, this.original(index));
        }
        original(index) {
            if (!Number.isInteger(index) || !this.before.cells[index])
                throw new RangeError('Invalid terrain cell');
            return this.before.cells[index].height;
        }
        calculate(index, height) {
            const initial = this.original(index);
            let after = this.before;
            if (height !== initial) {
                const width = this.grid[0].length;
                const copy = this.grid.map(row => [...row]);
                copy[Math.floor(index / width)][index % width] = height;
                after = run(D8.route(copy));
            }
            return { index, height, after, changes: differences(this.before, after) };
        }
        get current() { return this.state; }
        get canUndo() { return this.history.length > 0; }
        set(index, height) {
            const old = this.state;
            if (old.index === index && old.height === height)
                return;
            const next = this.calculate(index, height);
            this.history.push({ index: old.index, height: old.height });
            this.state = next;
        }
        undo() {
            const previous = this.history.pop();
            if (previous)
                this.state = this.calculate(previous.index, previous.height);
        }
        membership(gauge) {
            this.original(gauge);
            const gained = [], lost = [];
            this.before.cells.forEach((_, i) => {
                const original = D8.reaches(this.before.flow, i, gauge);
                const edited = D8.reaches(this.state.after.flow, i, gauge);
                if (original !== edited)
                    (edited ? gained : lost).push(i);
            });
            return { gained, lost };
        }
        divergence(source) {
            return D8.trace(this.before.cells, source).find(i => this.before.cells[i].receiver?.index !== this.state.after.cells[i].receiver?.index);
        }
    }
    TerrainLab.Edit = Edit;
    // Independent single-cell perturbations on the small teaching grids.
    function sensitivity(grid, anchor, step) {
        if (step !== 1 && step !== 2)
            throw new RangeError('Use a step of 1 or 2');
        const editor = new Edit(grid, anchor), before = editor.before;
        const propose = (model) => D8.rankOutlets(model.flow.counts, grid[0].length, anchor, 2)[0].index;
        const baseline = propose(before);
        const affected = before.cells.map(() => 0);
        const trials = before.cells.flatMap((cell, index) => [-step, step].map(delta => {
            editor.set(index, cell.height + delta);
            const { changes, after } = editor.current;
            for (const i of changes.destinations)
                affected[i]++;
            const proposal = propose(after);
            const transitions = new Map();
            before.end.forEach((from, i) => {
                const to = after.end[i];
                if (!transitions.has(from))
                    transitions.set(from, new Map());
                const row = transitions.get(from);
                row.set(to, (row.get(to) ?? 0) + 1);
            });
            return { index, delta, after, changes, proposal, transitions,
                success: changes.destinations.length >= 4 };
        }));
        return { before, anchor, baseline, affected, trials,
            flips: trials.filter(t => t.proposal !== baseline).length,
            switches: trials.filter(t => t.changes.destinations.length > 0).length,
            arrowOnly: trials.filter(t => t.changes.arrows.length && !t.changes.destinations.length).length };
    }
    TerrainLab.sensitivity = sensitivity;
    function profile(cells, source) {
        let distance = 0;
        return D8.trace(cells, source).map(index => {
            const { height, receiver } = cells[index];
            const point = { index, height, distance };
            distance += receiver?.distance ?? 0;
            return point;
        });
    }
    TerrainLab.profile = profile;
})(TerrainLab || (TerrainLab = {}));
var Teaching;
(function (Teaching) {
    function valley(i, height) {
        const rows = LensCase.heights.map(row => Array.from(row));
        rows[Math.floor(i / 5)][i % 5] = height;
        return rows;
    }
    // Fixed seeds. Version the response format when prompts or terrain change.
    Teaching.seeds = [
        { id: 'WL1', title: 'Twin Valleys · Reed', grid: valley(13, 1), source: 3, gauge: 23,
            setup: 'C4 was lowered from 2 to 1. The map shows the new heights.',
            hint: 'Compare the heights of C4 and D4. Does a level step count as downhill?',
            why: 'C4 and D4 are level. C4 has no lower neighbor, so the route stops before Reed.' },
        { id: 'WL2', title: 'Twin Valleys · Pine', grid: valley(7, 3), source: 5, gauge: 21,
            setup: 'B3 was lowered from 7 to 3. No tie direction has been chosen.',
            hint: 'At B2, compare the east and south slopes. Follow each steepest option.',
            why: 'B2 can send the drop east or south at slope 1. One route misses Pine. The heights alone leave the outcome unresolved.' },
        { id: 'WL3', title: 'Transfer · Stone Creek', grid: [[9, 3, 9], [2, 9, 2], [9, 1, 9]], source: 1, gauge: 7,
            setup: 'Use the same rule on a new terrain. No tie direction has been chosen.',
            hint: 'Keep following each branch after the first step. Compare where they end.',
            why: 'Both diagonal choices at A2 drop 1 over √2. They rejoin at C2, so the first direction is uncertain but the destination is certain.' }
    ];
    Teaching.options = ['must', 'might', 'cannot'];
    function key(seed) {
        const cells = D8.route(seed.grid);
        const result = D8.uncertainty(cells, seed.gauge);
        // Enumerate only the tiny, curated examples to show reconverging paths too.
        function paths(i) {
            const next = result.choices[i];
            if (i === seed.gauge || !next.length)
                return [[i]];
            return next.flatMap(j => paths(j).map(path => [i, ...path]));
        }
        return { answer: result.status[seed.source], paths: paths(seed.source) };
    }
    Teaching.key = key;
    function read(value) {
        if (!value || typeof value !== 'object')
            throw new Error('Invalid response');
        const { format, id, choice, reason, hint, practice } = value;
        const seed = Teaching.seeds.find(s => s.id === id);
        if (format !== 'watershed-teaching-1' || !seed || typeof choice !== 'string' || !Teaching.options.includes(choice) ||
            typeof reason !== 'string' || !reason.trim() || reason.length > 600 ||
            typeof hint !== 'boolean' || typeof practice !== 'boolean')
            throw new Error('Invalid teaching response');
        return { format, id: seed.id, choice, reason: reason.trim(), hint, practice };
    }
    Teaching.read = read;
})(Teaching || (Teaching = {}));
// Goteti (2023), GHI v2301, stations_ghi.txt. Preserve the source columns
// alongside typed measurements. Never reconstruct originals from decimal values.
var Stations;
(function (Stations) {
    Stations.source = {
        citation: 'Gopi Goteti (2023) · GHI v2301 · stations_ghi.txt',
        archive: 'https://zenodo.org/records/7563600',
        dictionary: 'https://zenodo.org/api/records/7563600/files/Readme.txt/content',
        license: 'https://creativecommons.org/licenses/by/4.0/'
    };
    Stations.columns = [
        'ghi_stn_id', 'riv_basin', 'cwc_state', 'cwc_site_name', 'cwc_dist', 'cwc_type1', 'cwc_area',
        'cwc_river', 'cwc_type2', 'cwc_grid_ref', 'cwc_lat_orig', 'cwc_lon_orig', 'cwc_lat', 'cwc_lon',
        'ghi_bas_name', 'ghi_bas_id', 'hydrosh_pf', 'ghi_locchk', 'ghi_rivchk', 'ghi_lmark',
        'ghi_lmark_lat', 'ghi_lmark_lon', 'ghi_lmark_dist', 'ghi_lat', 'ghi_lon', 'ghi_reloc',
        'merit_lat', 'merit_lon', 'ghi_area', 'merit_area', 'discGC', 'discGM', 'ghi_netchk', 'merit_netchk',
        'qc1', 'qc2', 'qc3', 'qc4', 'qc5', 'qc6', 'qc7', 'qc8', 'qc9', 'qc10', 'ghi_group'
    ];
    Stations.units = {
        cwc_lat: '°', cwc_lon: '°', ghi_lmark_lat: '°', ghi_lmark_lon: '°', ghi_lat: '°', ghi_lon: '°',
        merit_lat: '°', merit_lon: '°', ghi_lmark_dist: 'km', ghi_reloc: 'km',
        cwc_area: 'km²', ghi_area: 'km²', merit_area: 'km²', discGC: 'fraction', discGM: 'fraction'
    };
    Stations.comparisonIds = ['wfrs_neele', 'saba_watra'];
    function compare(row) {
        const v = row.values;
        // Local tangent-plane approximation for short offsets, in kilometres.
        const degree = 6371 * Math.PI / 180;
        function offset(lat, lon) {
            if (lat === null || lon === null || v.cwc_lat === null || v.cwc_lon === null)
                return null;
            return { east: (lon - v.cwc_lon) * degree * Math.cos(v.cwc_lat * Math.PI / 180),
                north: (lat - v.cwc_lat) * degree };
        }
        const difference = v.cwc_area === null || v.ghi_area === null ? null : v.ghi_area - v.cwc_area;
        return { row, difference, percent: difference === null || !v.cwc_area ? null : 100 * difference / v.cwc_area,
            landmark: offset(v.ghi_lmark_lat, v.ghi_lmark_lon),
            ghi: offset(v.ghi_lat, v.ghi_lon), merit: offset(v.merit_lat, v.merit_lon) };
    }
    Stations.compare = compare;
    function parse(text) {
        const lines = text.replace(/^\uFEFF/, '').split(/\r\n?|\n/);
        const header = lines[0].split('|');
        if (header.length !== Stations.columns.length || Stations.columns.some(name => !header.includes(name)))
            throw new Error('Expected the 45 pipe-separated GHI v2301 column names in stations_ghi.txt.');
        const positions = Stations.columns.map(name => header.indexOf(name));
        const rows = [];
        const groups = { G1: 0, G2: 0, G3: 0 };
        const seen = new Set();
        for (let i = 1; i < lines.length; i++) {
            const line = i + 1;
            if (!lines[i].trim())
                continue;
            if (rows.length >= 645)
                throw new Error('GHI v2301 contains at most 645 station records.');
            const fields = lines[i].split('|');
            if (fields.length !== Stations.columns.length)
                throw new Error('Line ' + line + ' needs 45 fields.');
            const raw = {};
            Stations.columns.forEach((key, j) => raw[key] = fields[positions[j]]);
            const id = raw.ghi_stn_id, group = raw.ghi_group;
            if (!/^[a-z0-9]{4}_[a-z0-9]{5}$/.test(id))
                throw new Error('Invalid ghi_stn_id on line ' + line + '.');
            if (seen.has(id))
                throw new Error('Duplicate station ' + id + ' on line ' + line + '.');
            seen.add(id);
            if (group !== 'G1' && group !== 'G2' && group !== 'G3')
                throw new Error('Invalid ghi_group on line ' + line + '.');
            const values = {};
            for (const key of Object.keys(Stations.units)) {
                const token = raw[key].trim();
                if (!token) {
                    values[key] = null;
                    continue;
                }
                const n = Number(token);
                const outside = Stations.units[key] === '°' ? Math.abs(n) > (key.endsWith('_lat') ? 90 : 180) :
                    Stations.units[key] !== 'fraction' && n < 0;
                if (!/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/.test(token) || !Number.isFinite(n) || outside)
                    throw new Error('Invalid ' + key + ' on line ' + line + '.');
                values[key] = n;
            }
            groups[group]++;
            rows.push({ id, line, raw, values, group });
        }
        if (!rows.length)
            throw new Error('The table has no station rows.');
        return { rows, groups, screening: rows.filter(row => row.group !== 'G3'), source: Stations.source };
    }
    Stations.parse = parse;
})(Stations || (Stations = {}));
var Stations;
(function (Stations) {
    Stations.buckets = ['distance', 'area', 'both', 'neither', 'missing'];
    function validateLimits({ km, percent }) {
        if (![0.5, 1, 2].includes(km) || ![5, 10, 20].includes(percent))
            throw new Error('Unsupported screening limits.');
    }
    function screen(rows, limits) {
        validateLimits(limits);
        const counts = { distance: 0, area: 0, both: 0, neither: 0, missing: 0 };
        const byId = new Map();
        for (const row of rows) {
            if (row.group === 'G3')
                continue;
            const { ghi_reloc: d, discGC: a } = row.values;
            // Compare the published fraction before rounding for display.
            const area = a !== null && Math.abs(a) > limits.percent / 100;
            const bucket = d === null || a === null ? 'missing' : d > limits.km ?
                (area ? 'both' : 'distance') : (area ? 'area' : 'neither');
            counts[bucket]++;
            byId.set(row.id, bucket);
        }
        return { counts, byId, flagged: counts.distance + counts.area + counts.both };
    }
    Stations.screen = screen;
    const header = 'ghi_stn_id,ghi_group,ghi_reloc,discGC,limit_km,limit_percent,status,rationale,next_evidence';
    // Quoting alone does not keep a spreadsheet from interpreting a formula.
    function quote(value) {
        const safe = /^[\s=+@'\-]/.test(value) ? "'" + value : value;
        return '"' + safe.replace(/"/g, '""') + '"';
    }
    function note(value) {
        const text = value.replace(/^'(?=[\s=+@'\-])/, '');
        if (text.length > 1000 || text.includes('\0'))
            throw new Error('Invalid note or more than 1,000 characters.');
        return text;
    }
    function reviewCsv(rows, reviews) {
        const lines = [header];
        for (const row of rows) {
            const r = reviews.get(row.id);
            if (!r || row.group === 'G3')
                continue;
            lines.push([row.id, row.group, row.values.ghi_reloc, row.values.discGC, r.km, r.percent,
                r.status, quote(r.rationale), quote(r.next)].join(','));
        }
        return lines.join('\r\n') + '\r\n';
    }
    Stations.reviewCsv = reviewCsv;
    // Read our fixed CSV dialect, allowing commas, escaped quotes and multiline notes.
    function readReviews(text, rows) {
        const csv = text.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n');
        if (!csv.startsWith(header + '\n'))
            throw new Error('Choose a Lens station review CSV.');
        const eligible = new Map(rows.filter(r => r.group !== 'G3').map(r => [r.id, r]));
        const result = new Map();
        let i = header.length + 1;
        const malformed = () => new Error('Invalid CSV at record ' + (result.size + 1) + '.');
        while (i < csv.length) {
            const fields = [];
            for (let k = 0; k < 9; k++) {
                let field = '';
                if (csv[i] === '"') {
                    i++;
                    while (true) {
                        const end = csv.indexOf('"', i);
                        if (end < 0)
                            throw malformed();
                        field += csv.slice(i, end);
                        i = end + 1;
                        if (csv[i] !== '"')
                            break;
                        field += '"';
                        i++;
                    }
                }
                else {
                    const start = i;
                    while (i < csv.length && csv[i] !== ',' && csv[i] !== '\n') {
                        if (csv[i] === '"')
                            throw malformed();
                        i++;
                    }
                    field = csv.slice(start, i);
                }
                fields.push(field);
                if (k < 8 ? csv[i] !== ',' : i < csv.length && csv[i] !== '\n')
                    throw malformed();
                i++;
            }
            const [id, group, d, a, km, p, status, reason, next] = fields;
            const row = eligible.get(id);
            if (!row || result.has(row.id))
                throw new Error('Unknown, excluded or duplicate station in review CSV.');
            if (row.group !== group || String(row.values.ghi_reloc ?? '') !== d || String(row.values.discGC ?? '') !== a)
                throw new Error('Screening inputs differ for ' + row.id + '.');
            if (status !== 'reviewed' && status !== 'unresolved')
                throw malformed();
            const limits = { km: Number(km), percent: Number(p) };
            validateLimits(limits);
            result.set(row.id, { ...limits, status, rationale: note(reason), next: note(next) });
        }
        if (!result.size)
            throw new Error('No review rows found.');
        return result;
    }
    Stations.readReviews = readReviews;
})(Stations || (Stations = {}));
var Pilot;
(function (Pilot) {
    // One pair per screening stratum. These notes are exercises, not observations.
    const pairs = [
        ['goda_kapsi', 'narm_dahiw', 'SE', 1],
        ['cauv_chunc', 'goda_saiga', 'SW', 1],
        ['narm_maalp', 'penn_rayac', 'SW', 3],
        ['goda_cherr', 'sube_jaypu', 'SW', 2]
    ];
    const sequence = [0, 3, 4, 7, 2, 5, 6, 1];
    function prepare(rows, order) {
        const plan = sequence.map((n, i) => {
            const [one, two, quadrant, limit] = pairs[Math.floor(n / 2)];
            const row = rows.find(r => r.id === (n % 2 ? two : one));
            if (!row || row.group === 'G3')
                throw new Error('Load the full GHI v2301 table to include all eight cases.');
            const v = row.values;
            const hidden = n === 4 || n === 5;
            if (v.cwc_lat === null || v.cwc_lon === null || v.ghi_lmark_dist === null ||
                v.ghi_lmark_lat === null || v.ghi_lmark_lon === null || v.ghi_reloc === null || v.discGC === null)
                throw new Error('The pilot requires complete source measurements.');
            // Explicit allowlist. No names, correction fields, groups or derived flags.
            return { method: (i % 2 === 0) === (order === 'A') ? 'Table' : 'Lens', id: row.id,
                lat: v.cwc_lat, lon: v.cwc_lon, landLat: hidden ? null : v.ghi_lmark_lat,
                landLon: hidden ? null : v.ghi_lmark_lon, distance: v.ghi_lmark_dist, quadrant, limit };
        });
        return plan;
    }
    Pilot.prepare = prepare;
    function answer(t) {
        if (t.distance > t.limit)
            return 'conflicts';
        if (t.landLat === null || t.landLon === null)
            return 'unresolved';
        const north = t.landLat - t.lat, east = t.landLon - t.lon;
        return north !== 0 && east !== 0 && (north > 0 ? 'N' : 'S') + (east > 0 ? 'E' : 'W') === t.quadrant ? 'supports' : 'conflicts';
    }
    Pilot.answer = answer;
    function report(plan, responses, rows) {
        if (plan.length !== 8 || responses.length !== 8)
            throw new Error('Finish all eight decisions before revealing results.');
        const flags = Stations.screen(rows, { km: 1, percent: 10 }).byId;
        const cases = plan.map((trial, i) => {
            const response = responses[i], expected = answer(trial);
            const wrong = response.decision !== expected;
            const bucket = flags.get(trial.id);
            return { trial, response, expected, bucket, wrong,
                falseCertainty: wrong && response.decision !== 'unresolved' && response.confidence === 'high',
                disagreement: response.action === 'unresolved' ? null : (response.action === 'check') !== (bucket !== 'neither') };
        });
        const summary = ['Table', 'Lens'].map(method => {
            const set = cases.filter(c => c.trial.method === method);
            const times = set.filter(c => !c.wrong).map(c => c.response.seconds).sort((a, b) => a - b);
            const mid = Math.floor(times.length / 2);
            return { method, count: set.length, minutes: set.reduce((s, c) => s + c.response.seconds, 0) / 60,
                medianCorrectSeconds: !times.length ? null : times.length % 2 ? times[mid] : (times[mid - 1] + times[mid]) / 2,
                errors: set.filter(c => c.wrong).length, falseCertainty: set.filter(c => c.falseCertainty).length,
                unresolved: set.filter(c => c.response.action === 'unresolved').length,
                disagreements: set.filter(c => c.disagreement === true).length };
        });
        return { cases, summary };
    }
    Pilot.report = report;
    // Recompute from the active dataset. Never trust scores supplied in a file.
    function compareRuns(files, rows) {
        const orders = new Set();
        const runs = files.map(file => {
            if (!file || typeof file !== 'object')
                throw new Error('Invalid run.');
            const { format, order, practice, interruptions, cases } = file;
            if (format !== 'station-pilot-1' || (order !== 'A' && order !== 'B') || orders.has(order) ||
                !Array.isArray(cases) || cases.length !== 8)
                throw new Error('Choose one order A and one order B run.');
            if (practice !== false || interruptions !== 0)
                throw new Error('Exclude practice and interrupted runs from timed comparisons.');
            orders.add(order);
            const plan = prepare(rows, order);
            const responses = plan.map((trial, i) => {
                const item = cases[i], r = item?.response;
                if (!item?.trial || Object.entries(trial).some(([key, value]) => item.trial[key] !== value) ||
                    !r || !['supports', 'conflicts', 'unresolved'].includes(r.decision) ||
                    !['high', 'medium', 'low'].includes(r.confidence) || !['check', 'defer', 'unresolved'].includes(r.action) ||
                    typeof r.reason !== 'string' || !r.reason.trim() || r.reason.length > 600 ||
                    !Number.isFinite(r.seconds) || r.seconds < 0)
                    throw new Error('Invalid response or station evidence mismatch.');
                return r;
            });
            return report(plan, responses, rows);
        });
        if (runs.length !== 2)
            throw new Error('Two runs required.');
        let findings = 0, actions = 0, matched = 0, faster = 0;
        runs[0].cases.forEach((a, i) => {
            const b = runs[1].cases[i];
            if (a.response.decision !== b.response.decision)
                findings++;
            if (a.response.action !== b.response.action)
                actions++;
            if (!a.wrong && !b.wrong) {
                matched++;
                const [lens, table] = a.trial.method === 'Lens' ? [a, b] : [b, a];
                if (lens.response.seconds < table.response.seconds)
                    faster++;
            }
        });
        const totals = ['Table', 'Lens'].map((method, i) => {
            const a = runs[0].summary[i], b = runs[1].summary[i];
            return { method, minutes: a.minutes + b.minutes, errors: a.errors + b.errors,
                falseCertainty: a.falseCertainty + b.falseCertainty, unresolved: a.unresolved + b.unresolved };
        });
        return { findings, actions, matched, faster, totals };
    }
    Pilot.compareRuns = compareRuns;
})(Pilot || (Pilot = {}));
var TerrainGrid;
(function (TerrainGrid) {
    // Barnes, Lehman & Mulla, Priority-Flood. Keep this self-contained for file:// workers.
    function priorityFlood(width, height, values, valid, size, anchor = -1) {
        const n = width * height;
        if (![width, height].every(v => Number.isInteger(v) && v > 0 && v <= 1024) || values.length !== n ||
            valid.length !== n || !Number.isFinite(size) || size <= 0)
            throw new RangeError('Invalid grid for filling.');
        if (anchor !== -1 && (!Number.isInteger(anchor) || !valid[anchor]))
            throw new RangeError('Choose a valid protected pixel.');
        const filled = values.slice(), depth = new Float64Array(n).fill(NaN);
        const heap = new Uint32Array(n);
        let length = 0, changed = 0, unreached = 0, deepest = -1, sum = 0;
        function push(i) {
            let k = length++;
            while (k > 0) {
                const parent = (k - 1) >> 1;
                if (filled[heap[parent]] <= filled[i])
                    break;
                heap[k] = heap[parent];
                k = parent;
            }
            heap[k] = i;
        }
        function pop() {
            const root = heap[0], last = heap[--length];
            let k = 0;
            while (2 * k + 1 < length) {
                let child = 2 * k + 1;
                if (child + 1 < length && filled[heap[child + 1]] < filled[heap[child]])
                    child++;
                if (filled[last] <= filled[heap[child]])
                    break;
                heap[k] = heap[child];
                k = child;
            }
            heap[k] = last;
            return root;
        }
        // Valid outer edges and any protected endpoint keep their original heights.
        for (let i = 0; i < n; i++) {
            if (!valid[i])
                continue;
            if (!Number.isFinite(values[i]))
                throw new Error('Invalid elevation.');
            if (i === anchor || i < width || i >= n - width || i % width === 0 || i % width === width - 1) {
                depth[i] = 0;
                push(i);
            }
            else
                unreached++;
        }
        while (length) {
            const i = pop(), row = Math.floor(i / width), col = i % width;
            for (let r = Math.max(0, row - 1); r <= Math.min(height - 1, row + 1); r++) {
                for (let c = Math.max(0, col - 1); c <= Math.min(width - 1, col + 1); c++) {
                    const j = r * width + c;
                    if (!valid[j] || !Number.isNaN(depth[j]))
                        continue;
                    // First encounter from the lowest frontier gives the minimum spill level.
                    filled[j] = Math.max(values[j], filled[i]);
                    const delta = filled[j] - values[j];
                    depth[j] = delta;
                    unreached--;
                    if (delta > 0) {
                        changed++;
                        sum += delta;
                        if (deepest < 0 || delta > depth[deepest])
                            deepest = j;
                    }
                    push(j);
                }
            }
        }
        // An isolated valid component has no known spill level. Leave its heights intact.
        return { filled, depth, changed, unreached, deepest, anchor, maxDepth: deepest < 0 ? 0 : depth[deepest],
            area: changed * size * size, volume: sum * size * size };
    }
    TerrainGrid.priorityFlood = priorityFlood;
    // Self-contained so the offline page can also run this function in a Blob worker.
    function route(width, height, values, valid, resolveFlats = false) {
        const n = width * height;
        if (!Number.isInteger(width) || !Number.isInteger(height) || width < 1 || height < 1 ||
            width > 1024 || height > 1024 || values.length !== n || valid.length !== n)
            throw new RangeError('Invalid terrain dimensions.');
        const next = new Int32Array(n), counts = new Uint32Array(n);
        // The largest queued index is n - 1. Keep head and tail as numbers.
        const queue = n <= 65536 ? new Uint16Array(n) : new Uint32Array(n);
        // Low bits flag the outer edge (1) and a missing neighbor (2). During
        // accumulation the same byte also counts up to eight pending neighbors.
        // Only cells with zero pending neighbors leave the queue, so all returned
        // flags and every byte propagated downstream contain just the low bits.
        const incoming = 4;
        const boundary = new Uint8Array(n);
        const steps = resolveFlats ? new Int32Array(n).fill(-1) : null;
        const away = resolveFlats ? new Int32Array(n).fill(-1) : null;
        const dy = [-1, -1, 0, 1, 1, 1, 0, -1], dx = [0, 1, 1, 1, 0, -1, -1, -1];
        let cells = 0, stops = 0, tail = 0, head = 0, peak = -1;
        for (let i = 0; i < n; i++) {
            if (!valid[i]) {
                next[i] = -2;
                continue;
            }
            if (!Number.isFinite(values[i]))
                throw new Error('Invalid height in routing grid.');
            cells++;
            counts[i] = 1;
            const col = i % width, row = (i - col) / width;
            let best = 0, target = -1, level = false, higher = false;
            for (let k = 0; k < 8; k++) {
                const r = row + dy[k], c = col + dx[k];
                if (r < 0 || r >= height || c < 0 || c >= width) {
                    boundary[i] |= 1;
                    continue;
                }
                const j = r * width + c;
                if (!valid[j]) {
                    boundary[i] |= 2;
                    continue;
                }
                const drop = values[i] - values[j];
                if (drop === 0) {
                    level = true;
                    continue;
                }
                if (drop < 0) {
                    higher = true;
                    continue;
                }
                // Compare in double precision using the stored heights. First exact maximum wins.
                const score = drop * drop * (k % 2 ? 1 : 2);
                if (score > best) {
                    best = score;
                    target = j;
                }
            }
            next[i] = target;
            if (level && steps && away) {
                steps[i] = target >= 0 ? 0 : -2; // -2 remains only for closed flat cells.
                if (higher)
                    away[i] = 0;
            }
            if (target < 0)
                stops++;
            else
                boundary[target] += incoming;
        }
        // Multi-source BFS within exact-height components. Reuse the accumulation queue.
        function distances(rank) {
            let first = 0, last = 0;
            for (let i = 0; i < n; i++)
                if (rank[i] === 0)
                    queue[last++] = i;
            while (first < last) {
                const i = queue[first++], row = Math.floor(i / width), col = i % width;
                for (let k = 0; k < 8; k++) {
                    const r = row + dy[k], c = col + dx[k];
                    if (r < 0 || r >= height || c < 0 || c >= width)
                        continue;
                    const j = r * width + c;
                    if (!valid[j] || rank[j] >= 0 || values[j] !== values[i])
                        continue;
                    rank[j] = rank[i] + 1;
                    queue[last++] = j;
                }
            }
        }
        let resolved = 0, closed = 0, longest = -1;
        if (steps && away) {
            distances(steps);
            distances(away);
            for (let i = 0; i < n; i++) {
                if (steps[i] === -2)
                    closed++;
                if (steps[i] <= 0)
                    continue;
                const row = Math.floor(i / width), col = i % width;
                let target = -1;
                // Shortest hop count first, then farther from higher ground, then clockwise.
                for (let k = 0; k < 8; k++) {
                    const r = row + dy[k], c = col + dx[k];
                    if (r < 0 || r >= height || c < 0 || c >= width)
                        continue;
                    const j = r * width + c;
                    if (values[j] !== values[i] || steps[j] !== steps[i] - 1)
                        continue;
                    if (target < 0 || away[j] > away[target])
                        target = j;
                }
                if (target < 0)
                    throw new Error('Missing downhill path across flat.');
                next[i] = target;
                boundary[target] += incoming;
                stops--;
                resolved++;
                if (longest < 0 || steps[i] > steps[longest])
                    longest = i;
            }
        }
        for (let i = 0; i < n; i++)
            if (valid[i] && boundary[i] < incoming)
                queue[tail++] = i;
        let total = 0;
        while (head < tail) {
            const i = queue[head++], j = next[i];
            if (peak < 0 || counts[i] > counts[peak])
                peak = i;
            if (j < 0) {
                total += counts[i];
                continue;
            }
            counts[j] += counts[i];
            boundary[j] = (boundary[j] - incoming) | boundary[i];
            if (boundary[j] < incoming)
                queue[tail++] = j;
        }
        if (head !== cells || total !== cells)
            throw new Error('Incomplete flow accumulation.');
        return { next, counts, peak, stops, cells, boundary, steps, resolved, closed, longest,
            bytes: boundary.byteLength + (steps?.byteLength ?? 0) + (away?.byteLength ?? 0) + values.byteLength + valid.byteLength +
                next.byteLength + counts.byteLength + queue.byteLength };
    }
    TerrainGrid.route = route;
    // Clockwise from north. Reuse the buffers across cells in the worker.
    function split(width, height, z, valid, i, p, targets = new Int32Array(8), shares = new Float64Array(8)) {
        if (p !== 'd8' && p !== 'dinf' && ![1, 2, 4].includes(p))
            throw new RangeError('Choose power 1, 2 or 4.');
        const y = Math.floor(i / width), x = i % width;
        let best = -1, max = 0, flags = 0;
        shares.fill(0);
        targets.fill(-1);
        let angle = null, tied = false;
        if (valid[i])
            for (let k = 0; k < 8; k++) {
                const r = y + (k === 0 || k === 1 || k === 7 ? -1 : k >= 3 && k <= 5 ? 1 : 0);
                const c = x + (k >= 1 && k <= 3 ? 1 : k >= 5 ? -1 : 0);
                if (r < 0 || r >= height || c < 0 || c >= width) {
                    flags |= 1;
                    continue;
                }
                const j = r * width + c;
                if (!valid[j]) {
                    flags |= 2;
                    continue;
                }
                const drop = z[i] - z[j];
                if (drop <= 0)
                    continue;
                targets[k] = j;
                // Common cell size cancels. Compare squared slopes as in strict D8.
                const score = drop * drop * (k % 2 ? 1 : 2);
                shares[k] = score;
                if (score > max) {
                    best = k;
                    max = score;
                    tied = false;
                }
                else if (score === max)
                    tied = true;
            }
        if (best >= 0 && p === 'dinf') {
            // All facet boundaries have already competed as D8 edges. Only a
            // gradient strictly inside a 45-degree sector can improve that choice.
            let side = best, diagonal = -1, part = 0;
            for (let k = 0; k < 8; k++) {
                const a = k % 2 ? (k + 1) % 8 : k, b = k % 2 ? k : k + 1;
                const u = targets[a], v = targets[b];
                if (u < 0 || v < 0)
                    continue;
                const along = z[i] - z[u], across = z[u] - z[v];
                if (across <= 0 || across >= along)
                    continue;
                const score = 2 * (along * along + across * across);
                if (score === max)
                    tied = true;
                if (score <= max)
                    continue;
                max = score;
                side = a;
                diagonal = b;
                tied = false;
                part = Math.atan2(across, along) / (Math.PI / 4);
            }
            shares.fill(0);
            shares[side] = 1 - part;
            if (diagonal >= 0)
                shares[diagonal] = part;
            const direction = side + ((side + 1) % 8 === diagonal ? part : -part);
            angle = ((10 - direction) % 8) * (Math.PI / 4); // Counterclockwise from east.
        }
        else if (best >= 0 && p === 'd8') {
            shares.fill(0);
            shares[best] = 1;
        }
        else if (best >= 0 && typeof p === 'number') {
            let sum = 0;
            for (let k = 0; k < 8; k++) {
                shares[k] = (shares[k] / max) ** (p / 2);
                sum += shares[k];
            }
            for (let k = 0; k < 8; k++)
                shares[k] /= sum;
        }
        return { shares, targets, best, flags, angle, tied };
    }
    TerrainGrid.split = split;
    function fractional(width, height, z, valid, p, distribute = split, target = -1) {
        const n = width * height;
        if (![width, height].every(v => Number.isInteger(v) && v > 0 && v <= 1024) || z.length !== n || valid.length !== n)
            throw new RangeError('Invalid grid for fractional flow.');
        if (p !== 'd8' && p !== 'dinf' && ![1, 2, 4].includes(p))
            throw new RangeError('Choose power 1, 2 or 4.');
        const counts = new Float64Array(n), strict = new Uint32Array(n), boundary = new Uint8Array(n);
        const queue = new Uint32Array(n), pending = new Uint8Array(n);
        const targets = new Int32Array(8), shares = new Float64Array(8);
        let head = 0, tail = 0, cells = 0, stops = 0, total = 0;
        for (let i = 0; i < n; i++)
            if (valid[i]) {
                if (!Number.isFinite(z[i]))
                    throw new Error('Invalid elevation.');
                cells++;
                counts[i] = strict[i] = 1;
                const { flags } = distribute(width, height, z, valid, i, p, targets, shares);
                boundary[i] = flags;
                for (const j of targets)
                    if (j >= 0)
                        pending[j]++;
            }
        for (let i = 0; i < n; i++)
            if (valid[i] && !pending[i])
                queue[tail++] = i;
        // Keep all downhill targets in the queue, including zero-share edges.
        // Strict D8 and D-infinity may choose entirely different receivers.
        while (head < tail) {
            const i = queue[head++];
            const { best } = distribute(width, height, z, valid, i, p, targets, shares);
            if (best < 0) {
                total += counts[i];
                stops++;
                continue;
            }
            strict[targets[best]] += strict[i];
            for (let k = 0; k < 8; k++) {
                const j = targets[k];
                if (j < 0)
                    continue;
                counts[j] += counts[i] * shares[k];
                if (shares[k] > 0)
                    boundary[j] |= boundary[i];
                if (--pending[j] === 0)
                    queue[tail++] = j;
            }
        }
        if (head !== cells || Math.abs(total - cells) > 1e-9 * cells)
            throw new Error('Fractional mass check failed.');
        // Visit receivers before donors. The target absorbs its own unit even
        // when it has lower neighbors. Track reachability separately from rounding.
        let fraction = null, reachable = 0;
        if (target !== -1) {
            if (!Number.isInteger(target) || !valid[target])
                throw new RangeError('Choose a valid target.');
            fraction = new Float64Array(n);
            fraction[target] = 1;
            pending[target] = 1;
            let sum = 0;
            for (let pos = tail - 1; pos >= 0; pos--) {
                const i = queue[pos];
                if (i !== target) {
                    distribute(width, height, z, valid, i, p, targets, shares);
                    for (let k = 0; k < 8; k++) {
                        const j = targets[k];
                        if (j < 0 || !pending[j] || shares[k] === 0)
                            continue;
                        pending[i] = 1;
                        fraction[i] += shares[k] * fraction[j];
                    }
                }
                if (pending[i])
                    reachable++;
                sum += fraction[i];
            }
            if (Math.abs(sum - counts[target]) > 1e-9 * counts[target])
                throw new Error('Upstream share check failed.');
        }
        return { counts, strict, boundary, total, cells, stops, p, fraction, reachable };
    }
    TerrainGrid.fractional = fractional;
    function sensitivity(width, height, z, valid, target, run = fractional, distribute = split) {
        if (!Number.isInteger(target) || !valid[target])
            throw new RangeError('Choose a valid target.');
        const totals = [], maps = [];
        const reaches = [], warnings = [], terminalTotals = [];
        let cells = 0, stops = 0;
        for (const p of [1, 2, 4, 'd8', 'dinf']) {
            const f = run(width, height, z, valid, p, distribute, target);
            totals.push(f.counts[target]);
            maps.push(f.fraction);
            reaches.push(f.reachable);
            warnings.push(f.boundary[target]);
            cells = f.cells;
            stops = f.stops;
            terminalTotals.push(f.total);
        }
        // Precompute a witness for the power sweep and for each MFD setting
        // compared with D8 and D-infinity. Keep all maps on one spatial extent.
        const examples = [target, target, target, target], ranges = [0, 0, 0, 0];
        let left = target % width, right = left, top = Math.floor(target / width), bottom = top;
        for (let i = 0; i < z.length; i++) {
            const a = maps[0][i], b = maps[1][i], c = maps[2][i], d = maps[3][i], e = maps[4][i];
            if (!(a || b || c || d || e))
                continue;
            const x = i % width, y = Math.floor(i / width);
            left = Math.min(left, x);
            right = Math.max(right, x);
            top = Math.min(top, y);
            bottom = Math.max(bottom, y);
            for (let k = 0; k < 4; k++) {
                const m = k ? maps[k - 1][i] : a;
                const spread = k ? Math.max(m, d, e) - Math.min(m, d, e) : Math.max(a, b, c) - Math.min(a, b, c);
                if (spread > ranges[k]) {
                    ranges[k] = spread;
                    examples[k] = i;
                }
            }
        }
        const x = Math.max(0, left - 2), y = Math.max(0, top - 2);
        return { target, totals, reaches, warnings, examples, cells, stops, terminalTotals, x, y, w: Math.min(width, right + 3) - x, h: Math.min(height, bottom + 3) - y,
            one: maps[0], two: maps[1], four: maps[2], d8: maps[3], dinf: maps[4] };
    }
    TerrainGrid.sensitivity = sensitivity;
    // For strictly descending flow, a path may hit both points in only one
    // order. Sum the path mass visiting either point, counting each path once.
    function gaugeBalance(a, b, model) {
        if (a.target === b.target)
            throw new RangeError('Select two different pixels.');
        if (!Number.isInteger(model) || model < 0 || model > 4 || a.cells !== b.cells || a.one.length !== b.one.length)
            throw new RangeError('Use the same grid and model for both pixels.');
        const map = (f) => [f.one, f.two, f.four, f.d8, f.dinf][model];
        const ab = map(b)[a.target], ba = map(a)[b.target];
        if (ab > 0 && ba > 0)
            throw new Error('Two-way flow violates strict descent.');
        const first = a.totals[model], second = b.totals[model];
        const shared = first * ab + second * ba;
        const combined = first + second - shared;
        if (!Number.isFinite(combined) || shared < 0 || shared > Math.min(first, second) + 1e-9 * a.cells ||
            combined > a.cells * (1 + 1e-9))
            throw new Error('Inconsistent two-point balance.');
        return { first, second, ab, ba, shared, combined, warning: a.warnings[model] | b.warnings[model] };
    }
    TerrainGrid.gaugeBalance = gaugeBalance;
    // A one-unit pulse on a known surface. Ten moves of any length stay
    // inside the grid and cannot reach the radial surfaces' center.
    function directionTrial(shape, degrees, steps, p) {
        if (!['plane', 'cone', 'bowl'].includes(shape) || !Number.isFinite(degrees) || degrees < 0 || degrees > 90 ||
            !Number.isInteger(steps) || steps < 1 || steps > 10 || ![1, 2, 4].includes(p))
            throw new RangeError('Invalid direction experiment.');
        const width = 23, center = 11, n = width * width, start = center * width + center;
        const theta = degrees * Math.PI / 180;
        const east = degrees === 90 ? 0 : Math.cos(theta), north = degrees === 45 ? east : Math.sin(theta);
        const z = new Float32Array(n), valid = new Uint8Array(n).fill(1);
        const sign = shape === 'cone' ? -1 : 1;
        for (let i = 0; i < n; i++) {
            const x = i % width - center, y = center - Math.floor(i / width);
            z[i] = shape === 'plane' ? -(x * east + y * north) :
                sign * Math.hypot(x - sign * 18 * east, y - sign * 18 * north);
        }
        function transport(method) {
            let mass = new Float64Array(n), next = new Float64Array(n);
            const path = [{ x: 0, y: 0 }], targets = new Int32Array(8), shares = new Float64Array(8);
            mass[start] = 1;
            for (let move = 0; move < steps; move++) {
                next.fill(0);
                for (let i = 0; i < n; i++)
                    if (mass[i]) {
                        const { best } = split(width, width, z, valid, i, method, targets, shares);
                        if (best < 0)
                            throw new Error('Unexpected stop in direction experiment.');
                        for (let k = 0; k < 8; k++)
                            if (shares[k] > 0)
                                next[targets[k]] += mass[i] * shares[k];
                    }
                [mass, next] = [next, mass];
                let x = 0, y = 0, total = 0;
                for (let i = 0; i < n; i++)
                    if (mass[i]) {
                        x += mass[i] * (i % width - center);
                        y += mass[i] * (center - Math.floor(i / width));
                        total += mass[i];
                    }
                if (Math.abs(total - 1) > 1e-10)
                    throw new Error('Direction experiment lost mass.');
                path.push({ x, y });
            }
            const { x, y } = path[steps];
            const offset = y * east - x * north;
            let variance = 0;
            for (let i = 0; i < n; i++)
                if (mass[i]) {
                    const cross = (center - Math.floor(i / width)) * east - (i % width - center) * north;
                    variance += mass[i] * (cross - offset) ** 2;
                }
            return { path, mass, offset, spread: Math.sqrt(variance), angle: Math.atan2(y, x) * 180 / Math.PI };
        }
        return { width, center, east, north, runs: [transport('d8'), transport('dinf'), transport(p)] };
    }
    TerrainGrid.directionTrial = directionTrial;
    function validate(h) {
        const { width, height, keys, tie, scale } = h;
        if (![width, height].every(n => Number.isInteger(n) && n >= 1 && n <= 1024))
            throw new Error('Use a grid up to 1024 × 1024 pixels.');
        if (h.extra || h.bands !== 1 || h.photo !== 1 || h.compression !== 1 ||
            !(h.bits === 16 && [1, 2].includes(h.format) || h.bits === 32 && h.format === 3))
            throw new Error('Use one uncompressed grayscale Int16, UInt16 or Float32 image without masks or overviews.');
        const epsg = keys.ProjectedCSTypeGeoKey ?? 0;
        if (keys.GTModelTypeGeoKey !== 1 || !Number.isInteger(epsg) ||
            !(epsg >= 32601 && epsg <= 32660 || epsg >= 32701 && epsg <= 32760) ||
            (keys.ProjLinearUnitsGeoKey ?? 9001) !== 9001)
            throw new Error('Use a WGS 84 UTM grid in metres. Geographic degrees and other projections are unsupported.');
        if (keys.GTRasterTypeGeoKey !== 1 || h.orientation !== 1 || h.rotated || !tie || tie.length !== 6 ||
            !scale || scale.length !== 3 || !Array.from(tie).every(Number.isFinite) ||
            !Array.from(scale).every(Number.isFinite) || scale[0] <= 0 || scale[0] !== scale[1])
            throw new Error('Use north-up, square PixelIsArea cells with one tie point and no rotation.');
        const vertical = keys.VerticalUnitsGeoKey;
        if ((vertical !== undefined && vertical !== 9001) || (h.unit !== undefined && !/^(m|metres?|meters?)$/i.test(h.unit.trim())) ||
            (vertical === undefined && !h.unit) || h.scaled || scale[2] !== 0 || tie[2] !== 0 || tie[5] !== 0)
            throw new Error('Elevations must explicitly use metres with no scale or offset. Check the band unit or vertical GeoKey.');
        const size = scale[0], west = tie[3] - tie[0] * size, north = tie[4] + tie[1] * size;
        const east = west + width * size, south = north - height * size;
        if (![west, north, east, south].every(Number.isFinite) || east <= west || south >= north)
            throw new Error('Invalid projected bounds.');
        const token = h.noData?.replace(/\0+$/, '').trim();
        let noData = null;
        if (token !== undefined) {
            if (!/^(?:nan|[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?)$/i.test(token))
                throw new Error('Invalid NoData value.');
            noData = h.format === 3 ? Math.fround(Number(token)) : Number(token);
            if (h.format !== 3 && !Number.isInteger(noData) || Math.abs(noData) === Infinity)
                throw new Error('Invalid NoData value.');
        }
        return { width, height, epsg, size, west, north, east, south, noData };
    }
    TerrainGrid.validate = validate;
    function center(g, row, col) {
        if (!Number.isInteger(row) || !Number.isInteger(col) || row < 0 || col < 0 || row >= g.height || col >= g.width)
            throw new RangeError('Cell outside this grid.');
        return { x: g.west + (col + 0.5) * g.size, y: g.north - (row + 0.5) * g.size };
    }
    TerrainGrid.center = center;
    function locate(g, x, y) {
        if (!(x >= g.west && x < g.east && y <= g.north && y > g.south))
            throw new RangeError('Point outside this grid.');
        return { row: Math.floor((g.north - y) / g.size), col: Math.floor((x - g.west) / g.size) };
    }
    TerrainGrid.locate = locate;
    function inspect(grid, values) {
        if (values.length !== grid.width * grid.height)
            throw new Error('Incomplete elevation grid.');
        const valid = new Uint8Array(values.length);
        let min = Infinity, max = -Infinity, count = 0, peak = 0;
        values.forEach((z, i) => {
            if (z === grid.noData || Number.isNaN(z) && Number.isNaN(grid.noData))
                return;
            if (!Number.isFinite(z))
                throw new Error('Non-finite elevation without a matching NoData tag.');
            valid[i] = 1;
            count++;
            min = Math.min(z, min);
            if (z > max) {
                max = z;
                peak = i;
            }
        });
        if (!count)
            throw new Error('This grid contains only NoData.');
        return { ...grid, values, valid, min, max, count, peak };
    }
    TerrainGrid.inspect = inspect;
})(TerrainGrid || (TerrainGrid = {}));
// A local crossing ends at the first cell on the rim. No cropped edge is
// treated as a physical outlet or used to make a downhill decision.
var Scenario;
(function (Scenario) {
    Scenario.inside = (i) => Number.isInteger(i) && i >= 6 && i <= 18 && i % 5 !== 0 && i % 5 !== 4;
    Scenario.rim = (i) => Number.isInteger(i) && i >= 0 && i < 25 && !Scenario.inside(i);
    Scenario.editable = (c, i) => Scenario.inside(i) && i !== c.start && !c.locked.includes(i);
    const valid = new Uint8Array(25).fill(1);
    function windowAt(width, height, z, mask, center) {
        const r = Math.floor(center / width), col = center % width;
        if (!Number.isInteger(center) || r < 2 || col < 2 || r >= height - 2 || col >= width - 2)
            throw new Error('Pick a pixel at least two cells inside the grid.');
        const heights = Array.from({ length: 25 }, (_, i) => {
            const j = center + (Math.floor(i / 5) - 2) * width + i % 5 - 2;
            if (!mask[j] || !Number.isFinite(z[j]))
                throw new Error('Choose a 5 × 5 window without missing heights.');
            return z[j];
        });
        return { version: 1, heights, start: 12, goal: 23, budget: 3, locked: [] };
    }
    Scenario.windowAt = windowAt;
    function validate(c) {
        if (!c || (c.version !== 1 && c.version !== 2 && c.version !== 3) ||
            (c.version !== 1 && ((c.grading !== 'reach' && c.grading !== 'minimum') ||
                (c.seed !== null && (!Number.isInteger(c.seed) || c.seed < 1 || c.seed > 999999)))) ||
            !Array.isArray(c.heights) || c.heights.length !== 25 ||
            !c.heights.every(x => Number.isFinite(x) && Math.fround(x) === x) ||
            !Scenario.inside(c.start) || !Scenario.rim(c.goal) || !Number.isInteger(c.budget) || c.budget < 1 || c.budget > 10 ||
            !Array.isArray(c.locked) || c.locked.length > 8 || new Set(c.locked).size !== c.locked.length ||
            !c.locked.every(i => Scenario.inside(i) && i !== c.start))
            throw new Error('Invalid scenario. Check the 25 heights, start, goal, locks and budget.');
    }
    function trace(c, z) {
        let i = c.start;
        const path = [i];
        while (Scenario.inside(i)) {
            const { targets, best } = TerrainGrid.split(5, 5, z, valid, i, 'd8');
            if (best < 0)
                break;
            i = targets[best];
            path.push(i);
        }
        return path;
    }
    const costOf = (edit) => Math.abs(edit.delta);
    // An off-path cell can only divert the current trace by becoming a
    // downhill neighbor. Keep uncertain cases (including slope ties) for D8.
    function mayDivert(path, z, j, delta) {
        if (path.includes(j))
            return true;
        if (delta > 0)
            return false;
        const lowered = Math.fround(z[j] + delta);
        for (const i of path)
            if (Scenario.inside(i) && lowered < z[i] &&
                Math.abs(i % 5 - j % 5) <= 1 && Math.abs(Math.floor(i / 5) - Math.floor(j / 5)) <= 1)
                return true;
        return false;
    }
    function validateError(error) {
        if (!Number.isFinite(error) || error < 0 || error > 1)
            throw new Error('Use an elevation error between 0 and 1 m.');
    }
    // For each step make the intended neighbor as high as possible and
    // all competitors as low as possible. For fixed neighbor heights each
    // signed slope difference is affine in the shared source elevation.
    // Both source endpoints therefore suffice, including diagonal steps.
    function stability(c, z, path, error) {
        const low = Float32Array.from(z, h => h - error);
        for (let k = 0; k + 1 < path.length; k++) {
            const at = path[k], expected = path[k + 1];
            const worst = low.slice();
            worst[expected] = z[expected] + error;
            for (const sign of [-1, 1]) {
                worst[at] = z[at] + sign * error;
                const { best, targets } = TerrainGrid.split(5, 5, worst, valid, at, 'd8');
                const next = best < 0 ? null : targets[best];
                if (next !== expected) {
                    const example = trace(c, worst);
                    return { stable: false, at, expected, next, example, sourceSign: sign,
                        stillReaches: example[example.length - 1] === c.goal };
                }
            }
        }
        return { stable: true };
    }
    // Generation needs every reachable goal, so only a single-goal search
    // may use the cost of a solution to prune more expensive branches.
    function scan(c, allGoals = false, error) {
        const z = new Float32Array(c.heights), before = trace(c, z);
        const cells = Array.from({ length: 25 }, (_, i) => i).filter(i => Scenario.editable(c, i));
        const goals = new Set(), optimal = [], branches = [];
        let checked = 0, byCost = 0, byRoute = 0, best = Infinity;
        function record(plan) {
            checked++;
            const end = plan.path[plan.path.length - 1];
            if (!Scenario.rim(end) || end === before[before.length - 1])
                return;
            if (allGoals) {
                goals.add(end);
                return;
            }
            if (end !== c.goal || plan.cost > best)
                return;
            if (error !== undefined && !stability(c, z, plan.path, error).stable)
                return;
            if (plan.cost < best) {
                best = plan.cost;
                optimal.length = 0;
            }
            optimal.push(plan);
        }
        // Keep all singles, even expensive ones. A feasible single proves a
        // second cell is optional even if the cheapest solution uses two.
        for (let size = 1; size <= c.budget; size++)
            for (const cell of cells) {
                for (const delta of [-size, size]) {
                    z[cell] = c.heights[cell] + delta;
                    const plan = { cell, delta, cost: size, path: trace(c, z) };
                    record(plan);
                    z[cell] = c.heights[cell];
                    if (c.version === 3 && size < c.budget)
                        branches.push(plan);
                }
            }
        const singleWorks = optimal.length > 0;
        for (const first of branches) {
            const { cell, delta, cost } = first;
            z[cell] = c.heights[cell] + delta;
            for (const j of cells)
                if (j > cell) {
                    const remaining = c.budget - cost;
                    for (let d = 1; d <= remaining; d++) {
                        // All larger magnitudes in this branch are also too expensive.
                        if (cost + d > best) {
                            byCost += 2 * (remaining - d + 1);
                            break;
                        }
                        for (const change of [-d, d]) {
                            // An edit leaving the nominal route unchanged may protect it
                            // from errors. Retain those pairs when the first edit succeeds.
                            const protect = error !== undefined && first.path[first.path.length - 1] === c.goal;
                            if (!protect && !mayDivert(first.path, z, j, change)) {
                                byRoute++;
                                continue;
                            }
                            z[j] = c.heights[j] + change;
                            record({ cell, delta, second: { cell: j, delta: change }, cost: cost + d, path: trace(c, z) });
                            z[j] = c.heights[j];
                        }
                    }
                }
            z[cell] = c.heights[cell];
        }
        return { before, checked, byCost, byRoute, total: checked + byCost + byRoute, goals,
            already: before[before.length - 1] === c.goal, minimum: best === Infinity ? null : best,
            requiresPair: optimal.length > 0 && !singleWorks, optimal };
    }
    function solve(c) {
        validate(c);
        const { goals, ...result } = scan(c);
        return result;
    }
    Scenario.solve = solve;
    function robust(c, error) {
        validate(c);
        validateError(error);
        const { optimal, minimum, checked } = scan(c, false, error);
        return { optimal, minimum, checked };
    }
    Scenario.robust = robust;
    function stress(c, edit, error) {
        validateError(error);
        const { z } = editedGrid(c, edit.cell, edit.delta, edit.second);
        const path = trace(c, z);
        if (path[path.length - 1] !== c.goal)
            throw new Error('First reach the goal on the recorded heights.');
        return stability(c, z, path, error);
    }
    Scenario.stress = stress;
    function generate(c, seed) {
        validate(c);
        if (!Number.isInteger(seed) || seed < 1 || seed > 999999)
            throw new Error('Use a whole seed from 1 to 999999.');
        const pairs = [];
        for (let start = 6; start <= 18; start++)
            if (Scenario.inside(start) && !c.locked.includes(start)) {
                const { goals } = scan({ ...c, start }, true);
                for (const goal of [...goals].sort((a, b) => a - b))
                    pairs.push({ start, goal });
            }
        if (!pairs.length)
            throw new Error('No solvable pairs. Increase the budget, unlock cells or try another window.');
        const index = (seed - 1) % pairs.length;
        const challenge = { version: c.version === 3 ? 3 : 2, seed, grading: c.version === 1 ? 'reach' : c.grading,
            heights: c.heights.slice(), locked: c.locked.slice(), budget: c.budget, ...pairs[index] };
        return { challenge, index, count: pairs.length };
    }
    Scenario.generate = generate;
    function editedGrid(c, cell, delta, second) {
        validate(c);
        if (second && (c.version !== 3 || second.cell === cell))
            throw new Error('A second edit needs a different cell and a two-cell challenge.');
        const z = new Float32Array(c.heights);
        let cost = 0;
        for (const edit of second ? [{ cell, delta }, second] : [{ cell, delta }]) {
            if (!Scenario.editable(c, edit.cell) || !Number.isInteger(edit.delta) || edit.delta === 0 || Math.abs(edit.delta) > c.budget)
                throw new Error('Pick an unlocked interior cell and a nonzero whole-metre edit within budget.');
            z[edit.cell] = z[edit.cell] + edit.delta;
            cost += costOf(edit);
        }
        if (cost > c.budget)
            throw new Error('The combined change exceeds the budget.');
        return { z, cost };
    }
    function attempt(c, cell, delta, second) {
        const { z, cost } = editedGrid(c, cell, delta, second);
        const path = trace(c, z);
        return { cell, delta, second, cost, path, success: path[path.length - 1] === c.goal };
    }
    Scenario.attempt = attempt;
    // Inspect only the submitted trial. The search never builds explanations.
    function explain(c, before, trial) {
        const { cell, delta, second, path } = trial;
        const original = new Float32Array(c.heights), { z } = editedGrid(c, cell, delta, second);
        const edits = second ? [{ cell, delta }, second] : [{ cell, delta }];
        // A missing successor means that the drop stopped inside the window.
        const pivot = before.find((i, k) => Scenario.inside(i) && before[k + 1] !== path[k + 1]);
        const nearby = (i, j) => Math.abs(i % 5 - j % 5) <= 1 &&
            Math.abs(Math.floor(i / 5) - Math.floor(j / 5)) <= 1;
        const affected = before.find(i => Scenario.inside(i) && edits.some(e => nearby(i, e.cell)));
        const at = pivot ?? affected ?? c.start;
        function decision(grid) {
            const { targets, best, tied } = TerrainGrid.split(5, 5, grid, valid, at, 'd8');
            return { next: best < 0 ? null : targets[best], tied };
        }
        const neighbors = [-5, -4, 1, 6, 5, 4, -1, -6].map((offset, k) => {
            const target = at + offset, distance = k % 2 ? Math.SQRT2 : 1;
            function measure(grid) {
                const drop = grid[at] - grid[target];
                return { drop, slope: drop / distance };
            }
            return { target, distance, before: measure(original), after: measure(z) };
        });
        const alone = second ? edits.map(e => attempt(c, e.cell, e.delta)) : [];
        return { at, changed: pivot !== undefined, nearby: affected !== undefined,
            before: decision(original), after: decision(z), neighbors, alone };
    }
    function grade(c, cell, delta, second) {
        const trial = attempt(c, cell, delta, second);
        const { minimum, before } = solve(c);
        if (minimum === null)
            throw new Error('Choose a solvable challenge first.');
        const optimal = trial.success && trial.cost === minimum;
        return { ...trial, explanation: explain(c, before, trial), optimal, accepted: trial.success && (c.version === 1 || c.grading === 'reach' || optimal) };
    }
    Scenario.grade = grade;
    function read(text) {
        if (text.length > 8192)
            throw new Error('Scenario exceeds 8 KiB.');
        const data = JSON.parse(text);
        const keys = data?.version !== 1 ? 'budget,goal,grading,heights,locked,seed,start,version' : 'budget,goal,heights,locked,start,version';
        if (!data || Object.keys(data).sort().join(',') !== keys)
            throw new Error('Expected a Watershed Lens scenario file.');
        if (solve(data).minimum === null)
            throw new Error('The file needs a solvable goal that requires an edit.');
        if (data.version !== 1 && data.seed !== null) {
            const { challenge } = generate(data, data.seed);
            if (data.start !== challenge.start || data.goal !== challenge.goal)
                throw new Error('The saved seed does not reproduce the start and goal.');
        }
        return data;
    }
    Scenario.read = read;
})(Scenario || (Scenario = {}));
