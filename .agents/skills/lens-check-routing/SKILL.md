---
name: lens-check-routing
description: Audit strict D8 receivers, accumulation and watershed membership in Watershed Lens when arrows, ties or contributing areas disagree. For inverse edit costs use lens-investigate-terrain.
---

# Check strict D8

Work from the Watershed Lens repository root. Name the input and distinguish a teaching fixture from a raw, filled or flat-resolved grid. Use [the D8 rules](../../../docs/A02.md) for strict descent.

1. Run `node tests/a02-reference.cjs` and `node --test tests/a05.test.cjs`. The fixture check walks expected arrows. The second command checks the compiled engine and mutates an isolated copy to expose a misleading success at the terminal basins.
2. For a disputed cell, compare each positive drop divided by the step length (1 or √2). Preserve clockwise order from north for exact ties. Show the first conflicting receiver, then follow that change downstream. Compare inclusive upstream membership as well as the count. Do not infer discharge.
3. If the elevation raster implementation is involved, also run `node --test --test-name-pattern="typed D8|raw Float32|flat routing|flat arcs" tests/d8.test.cjs`. Separate NoData, rim rules and flat resolution from strict slope errors.
4. Use `npm run verify` to check the committed bundles against the source before claiming parity. A rebuild first could erase the discrepancy. If a check fails, report the fixture, first mismatching value, command and scope. Distinguish the deliberate mutation from a real defect.
