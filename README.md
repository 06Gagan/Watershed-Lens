# Watershed Lens

**If I widen the search around a stream gauge, will it still measure the same land?**

An offline lesson for beginners learning to read watersheds. Start with a drop of rain. Follow it downhill, then turn the question around and find all the land feeding one gauge. Widen the search without changing the terrain and use a single path to explain the result.

## Scope

A learner should be able to defend an outlet choice on an unfamiliar map. A basin is the upstream land whose paths pass through that outlet. A drop moves along the arrows. The search circle changes which outlets are eligible. It cannot redirect water.

The first lesson uses synthetic, equal-area cells and a known station. Real station verification, GPS correction, flood prediction and professional mapping are outside this release.

## Project record

- [A01 · Problem and interface research](docs/A01.md)
- [Development and evidence practices](AGENTS.md)

Earlier local research, teaching examples and feasibility demos predate this repository. The public history starts with the scope decision and explicitly identifies prior work. No classroom outcomes have been measured.

## Try the design sketch

Download the repository, extract it and open [index.html](index.html) in a browser. No build, sign-in or internet connection is required. Try a prediction before choosing Show me. Use Tab and Enter to navigate. The sketch keeps no attempt history.

This is a three-question interface experiment using fixed arrows. The first two columns feed Pine and the other three feed Reed. A cell counts itself. A circular search around Pine includes boundary cells, ranks by upstream count, then distance and reading order. The suggested bridge changes when the radius grows from one to two squares.

For a smoke check, try an incorrect prediction, retry, advance twice, compare both radii, finish and replay. Confirm that the flag and arrows stay fixed as the suggestion moves. A fresh-map assessment and a full terrain solver are future work.
