---
name: lens-investigate-terrain
description: Investigate a Watershed Lens 5 by 5 challenge or the Crater Lake two-cell example. Compare nominal and stable inverse edits, first changed D8 decisions and elevation error bounds.
---

# Investigate a terrain edit

Run from the repository root after dependency setup. The helper reads the shipped engine and accepts the built-in example or a local challenge JSON. It never edits the saved case.

```sh
node .agents/skills/lens-investigate-terrain/scripts/compare.cjs crater 0.05
```

Replace `crater` with the challenge path when supplied. The second argument is an assumed symmetric error per height in metres, between 0 and 1. Convert centimetres first. Use 0.05 only as a labeled illustration when no bound is specified.

- Report the start, first rim goal, original route, budget and minimum plan. Explain the first changed arrow using the competing slopes or a stop. For pairs check each edit alone.
- Compare the stable minimum with the original budget. The helper examines plans up to 10 m with the same limits and locks. It displays one representative and the number of ties. If the nominal edit fails, show the adverse route and whether it still reaches the goal. A different route may reach the same cell.
- Distinguish preserving every step from guaranteeing an outlet. The error range is an assumption and the sum of height changes is a classroom cost. Keep the grade on recorded heights. See [the worked example](../../../docs/ELEVATION.md#stable-routes-under-elevation-errors).
- For solver changes verify with `node --test --test-name-pattern="Crater Lake C5|stable search|pruning preserves" tests/d8.test.cjs`. Check bundle freshness with `npm run verify` before attributing results to edited TypeScript.
