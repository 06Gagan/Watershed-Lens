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
