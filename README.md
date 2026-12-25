# Watershed Lens

**If you widen the search around a stream gauge, will the suggested point still measure the same land?**

Watershed Lens is an offline lesson for people learning to read drainage maps. Follow a raindrop, find the land that feeds a bridge, then decide whether a mapping tool's suggestion fits the purpose of a gauge.

**First visit** · Start with Learn below. **Teaching a class** · [Teacher guide and answers](docs/TEACHER.md). **Reviewing the build** · [Evidence by stage](docs/A11.md).

## Try the lesson

1. Download and extract the repository, or clone it. For the lesson alone, keep `index.html` beside the `assets` folder containing `d8.js`.
2. Double-click [index.html](index.html) in the extracted folder. A browser should show a 5×5 map and **Where will the drop go?** If a repository page shows HTML code, open the local file instead. If the grid is blank, check that `assets/d8.js` is present. No build, account or network connection is required to play.
3. In **Learn**, predict the answer or use **Show me** (**Skip and reveal** on the search question). Use **Try again** to repeat a question. Use Tab and Enter to navigate, or expand **Read the map in words** for a text description.

A **gauge** is a place where water is measured. A **watershed** is all the land draining through a chosen point. Read A1 as row A, column 1. Each arrow gives the next step downhill. **Count** tells you how many squares drain through a cell, including itself.

In the fourth challenge, answer or skip the prediction, then compare **Narrow search** and **Widen search**. Watch the flag, the solid ring and the arrows. Which of them moves? Use one drop's path to justify your choice of gauge in the fifth challenge.

Open **Why this arrow?** to inspect the selected square. Start at B3 for all eight neighbors. Select A1 for a corner or E2 for a stop. The outline shows the inspected cell. The blue drop stays at its original source.

After question five, choose **Finish** for a reflection about rain at E1. Compare D2 and E2 before revealing the contributing areas. The inspector pauses during the B3 and E1 predictions and returns after you answer.

## Explore the same map in Analyze

Choose **Analyze** at any time. Turn on **Cell IDs** and inspect B3. On the keyboard, Tab into the map, move with the arrow keys and press Enter or Space to inspect. Switch between **Arrows**, **Elevation** and **Count**. The blue drop stays at A1.

Try **Outlets** and compare **Radius 1** with **Radius 2**. The flag marks the fixed gauge. The ring marks the highest ranked candidate. A center on the dashed circle qualifies. Larger contributing areas rank first, followed by shorter distance, then row and column order.

Change **Compare from** between E2 and D2. This selects the original watershed for comparison. The search always starts at E2. Read the symbols against the proposed watershed. Shared (=) cells feed both points, lost (−) cells feed only the original point, gained (+) cells feed only the proposed point and outside (·) cells feed neither. These labels describe changes in which land is counted. The terrain stays fixed.

Switch back to **Learn** to resume the same question. **Start over** returns to the first question. To follow the calculation one cell at a time, try **Flow queue**.

## Follow a path and try a new map

In **Analyze → Inspect**, focus **Follow A1** and use the left and right arrows. The blue circle follows the drop. The purple outline stays on the inspected cell. Compare the two slopes at A1, follow the route to its end and use **Back to A1** to return.

Open **Junction** to try a separate 4×4 map. Choose a gauge for each source, type the route from A2 through your first gauge and choose a point that receives both paths. Select a reason before checking. The exercise gives one point for each of three gauge choices, the route and the reason.

The first unaided result lasts only while the page is open. Using a hint or revealing answers makes subsequent attempts practice. Switching maps or starting over clears the inputs and feedback. Refreshing starts a new session, so the first-try label cannot establish that a learner has never seen this terrain.

## Watch the flow queue

Open **Flow queue**. Each cell starts with 1 for its own area. Cells with no incoming arrows enter the queue first. At each step the cell at the front passes its full count downstream. Its receiver joins the back of the queue once every incoming arrow has delivered a count.

Compare **B2 waiting** and **B2 ready**. Which input was missing? Use **Next cell** to see when B2 passes its full count downstream.

The sequence of processed cells is a **topological order**. Every cell comes before its downstream neighbor. Independent branches can finish in different orders and still give the same totals. To highlight the watershed of a selected point, the lesson follows incoming arrows backward.

## What the model assumes

Twin Valleys (5×5) and Junction (4×4) are synthetic height grids. Under the [D8 rules](docs/A02.md), each equal-area square sends its contribution to the steepest downhill neighbor. A diagonal travels √2 times as far as a side step. Exact ties go clockwise from north. A cell with no lower neighbor stops, including on a flat or in a pit. Counts measure contributing area. They cannot tell you a river's flow rate.

The lesson runs locally and writes no attempt history to disk. It does not verify real station coordinates or predict floods.

## Develop and verify

Keep `assets/d8.js` with the HTML when copying the lesson. This compiled file makes offline launch possible. Edit the TypeScript for [flow directions](src/engine/d8.ts) or [accumulation and watersheds](src/engine/accumulation.ts), then rebuild.

For development, install Node.js and npm, then run `npm ci` and `npx playwright install chromium` once from the repository root. Setup may download dependencies. The lesson itself needs only a browser.

Run **`npm run verify`** before sharing a change. It audits the fixtures, compares a fresh TypeScript build with the saved browser script, runs the model tests and opens an isolated two-file lesson in offline Chromium. A failed check returns a nonzero exit code. See [verification results and negative control](docs/A10.md).

When editing TypeScript, use `npm test` to rebuild the browser script and run the model tests without Chromium. Commit the rebuilt script alongside the source change.

The [A05 tests](tests/a05.test.cjs) independently trace every source on seven terrains and 256 seeded grids. They compare every receiver, count and upstream set, then repeat after raising all heights by 100. The [evidence index](docs/A11.md) explains the deliberate routing error used to check the tests.

## Project notes

- [A01 · Lesson design, model rules and verification](docs/A01.md)
- [A02 · Derive the arrows from elevation and check seven reference terrains](docs/A02.md)
- [A09 · Keyboard, prediction and map review](docs/A09.md)
- [A10 · Repeatable offline verification](docs/A10.md)
- [A12 · Package and check the offline ZIP](docs/A12.md)
- [Contribution and evidence guidelines](AGENTS.md)
