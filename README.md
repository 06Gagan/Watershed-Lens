# Watershed Lens

**If you widen the search around a stream gauge, will the suggested point still measure the same land?**

Watershed Lens is a three-question offline lesson for people learning to read drainage maps. Follow a raindrop to a bridge, find the land that feeds that bridge, then see what happens when a mapping tool searches farther away.

## Try the lesson

1. Download and extract the repository, or clone it.
2. Open [index.html](index.html) from the local folder in a browser. No build, account or network connection is required.
3. Predict the answer before selecting **Show me**. Use **Try again** to repeat a question. Use Tab and Enter to navigate, or expand **Read the map in words** for a text description.

In the last challenge, compare **Narrow search** and **Widen search**. Watch the flag, the solid ring and the arrows. Which of them moves? Choose one square and trace its water to explain your answer.

Open **Why this arrow?** to inspect the selected square. Start at B3 for all eight neighbors. Select A1 for a corner or E2 for a stop. The outline shows the inspected cell. The blue drop stays at its original source.

## What the sketch models

A watershed is all the land that drains through a chosen point. The lesson computes D8 directions from a synthetic 5×5 height grid. Each square contributes one unit of area, including the selected square itself. The count tells you how much land drains through a point. It cannot tell you the river's flow rate.

The lesson runs locally and saves no attempt history. It does not verify real station coordinates or predict floods.

## Develop and verify

Keep `assets/d8.js` with the HTML when copying the lesson. This compiled file makes offline launch possible. Edit [the TypeScript source](src/engine/d8.ts) and rebuild instead of editing the generated script.

With Node.js and npm installed, run `npm ci` once and `npm test` from the repository root. This rebuilds the browser script, audits the reference data and checks the solver on seven terrains. Commit the rebuilt script alongside any solver change.

## Project notes

- [A01 · Lesson design, model rules and verification](docs/A01.md)
- [A02 · Derive the arrows from elevation and check seven reference terrains](docs/A02.md)
- [Contribution and evidence guidelines](AGENTS.md)
