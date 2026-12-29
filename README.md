# Watershed Lens

**What if the nearest stream is in the wrong watershed?** Follow a drop, compare possible gauge locations and check which land drains through each one. Watershed Lens runs offline in a browser.

[Open Watershed Lens](https://06gagan.github.io/Watershed-Lens/) · [Download offline v0.7.0](https://github.com/06Gagan/Watershed-Lens/releases/download/v0.7.0/Watershed-Lens-v0.7.0.zip) · [User guide](docs/GUIDE.md) · [Codex Evidence Pack](docs/A11.md) · [Verification runs](https://github.com/06Gagan/Watershed-Lens/actions/workflows/ci.yml)

## Open the app

| Choose a build | First activity |
| --- | --- |
| [Open Watershed Lens](https://06gagan.github.io/Watershed-Lens/) | Start in Learn and choose **Read an arrow**. For the gauge investigation, open **Analyze → Compare outlets**. |
| [Current source ZIP](https://github.com/06Gagan/Watershed-Lens/archive/refs/heads/main.zip) | Includes the guided demos shown below. Select **Read an arrow** in Guided demos, predict the first step and take the same cell into **Analyze**. |
| [Published v0.7.0 release](https://github.com/06Gagan/Watershed-Lens/releases/tag/v0.7.0) | Smaller learner package. Start with **Learn** and compare the narrow and wide searches in challenge four. This version predates the guided demos. |

For offline use, extract the entire ZIP. Open `index.html` locally and keep the `assets` folder beside it. The first screen asks **Where will the drop go?** No build, sign-in or server is needed.

## One gauge, three answers

A bridge survey places a gauge near B2 on a synthetic map. Open **Compare outlets** on GitHub Pages or in the current source build. Keep the minimum count at nine and move the radius from two to three cell widths.

![Twin Valleys at radius three. Nearest picks C4, largest picks D4, and following the path from B2 picks E2.](docs/outlet-demo.png)

**Why do they disagree?** C4 is closest. D4 drains the most land among the candidates, including land beyond the search circle. E2 lies on the path from B2. The search changes which sites qualify. The arrows stay fixed.

Try the sample record requiring flow from A1. Which candidate survives? Choose **Use B2 settings in Rules** to explore further. The sample record stays in the demo and your own evidence stays in the investigation.

## Choose a question

| Question | Walkthrough |
| --- | --- |
| Why does a shorter step beat a larger drop? | [From an arrow to the D8 algorithm](docs/GUIDE.md#from-an-arrow-to-the-algorithm) |
| Which observation would distinguish two gauges? | [Test upstream evidence](docs/GUIDE.md#test-upstream-evidence) and [replay a case](docs/GUIDE.md#save-or-replay-an-investigation) |
| Can one elevation change a distant path? | [Terrain lab](docs/GUIDE.md#lower-one-cell-and-follow-a-distant-drop) |
| Will a two-cell edit work despite measurement errors? | [Crater Lake inverse design](docs/ELEVATION.md#stable-routes-under-elevation-errors) |
| What if flow splits between cells? | [Compare routing methods](docs/ELEVATION.md#fractional-routing) |
| Which real station records warrant review? | [Compare Neeleswaram and Watrak Dam](docs/GUIDE.md#compare-neeleswaram-and-watrak-dam) using the separate GHI table |
| How do I run a classroom exercise? | [Teacher guide and answers](docs/TEACHER.md) |

Counts represent contributing cells. The model cannot verify a real gauge location or predict flooding. See [assumptions](docs/GUIDE.md#what-the-model-assumes) and [data sources](docs/ELEVATION.md#provenance). Keep personal information out of exported notes.

## Review the project

Check the [tested builds and CI runs](docs/A11.md#verified-builds) or download the [v0.7.0 manifest](https://github.com/06Gagan/Watershed-Lens/releases/download/v0.7.0/manifest.json). Follow the [eight lifecycle stages](docs/A11.md#eight-stage-walkthrough), [owner decisions](docs/A11.md#project-owner-contributions) and [model and effort record](docs/A11.md#model-and-effort-record). The synthetic terrain and radius exercise predate the repository. [A01](docs/A01.md#design-record) describes that starting point.

## License and data

The original Watershed Lens code is available under the [MIT License](LICENSE). The offline page carries the notice. Third-party components retain their own terms. [The terrain builder](scripts/terrain.cjs) includes dependency notices in `assets/terrain.js`. See the [USGS sample provenance](docs/ELEVATION.md#provenance) and [GHI station data attribution](docs/GUIDE.md#inspect-published-river-station-records). The full station table is a separate download.

## Develop and verify

Edit the six screens in [src/ui](src/ui), then run `npm run build:ui` and commit the rebuilt `index.html` with the source. The [page shell](src/ui/shell.html) lists the components in startup order. See [how the offline page is assembled](docs/DEVELOPMENT.md#edit-a-screen).

Keep both scripts in `assets` with the HTML. Run `npm run build` after changing TypeScript, the bundled GeoTIFF or the pinned GeoTIFF.js package. The elevation script loads on demand and contains third-party notices.

For development, use Node.js 24, Git and npm, then run `npm ci` and `npx playwright install chromium` once from the repository root. Setup may download dependencies. The lesson itself needs only a browser.

Run **`npm run verify`** before sharing a change. It audits the fixtures, checks both browser bundles, runs the model and development recorder tests and opens the isolated lesson in offline Chromium. A failed check returns a nonzero exit code. See [verification results and negative control](docs/A10.md).

For branch and pull request checks, see the [GitHub Actions workflow](.github/workflows/ci.yml) and [how to read a CI result](docs/A10.md#github-actions-ci). The workflow checks the committed browser bundles before any in-place rebuild.

When editing TypeScript, use `npm test` to rebuild the browser script and run the model tests without Chromium. This shorter command omits the recorder tests. Commit rebuilt assets alongside the source change.

For cross-browser replay, install the additional test browser with `npx playwright install firefox` and run `npm run verify:replay`. This exports in Chromium and reopens in Firefox with both browsers offline.

For the three-engine project check, also install `npx playwright install webkit` and run `npm run verify:compat`. See the [large terrain checks](docs/PERFORMANCE.md) for worker timing, memory accounting and cancellation.

### Run a local investigation review

For a first visit, use the [guided demo pilot](docs/review/FIRST-USE.md) before showing any controls. Run `python scripts/pilot.py` with Python 3 and Node.js to package the committed app separately from the facilitator sheet.

After verification, run `node scripts/review.cjs` to prepare a fresh local folder under `releases`. It tests the copied offline app against two plain candidate tables and saves the actual JSON cases, CSV exports and reports. The Participant folder contains the app, exercises and tables. Keep the Facilitator folder separate until the session ends. See the [independent review guide](docs/review/REVIEW.md) for the answer key and proposed pilot.

The [A05 tests](tests/a05.test.cjs) independently trace every source on seven terrains and 256 seeded grids. They compare every receiver, count and upstream set, then repeat after raising all heights by 100. The [evidence index](docs/A11.md) explains the deliberate routing error used to check the tests.

## Project notes

- [A01 · Lesson design, model rules and verification](docs/A01.md)
- [A02 · Derive the arrows from elevation and check seven reference terrains](docs/A02.md)
- [A09 · Keyboard, prediction and map review](docs/A09.md)
- [A10 · Repeatable offline verification](docs/A10.md)
- [A11 · Codex Evidence Pack](docs/A11.md)
- [Codex skill examples](docs/DEVELOPMENT.md#use-a-repository-skill)
- [Optional headless skill checks and review](docs/DEVELOPMENT.md#headless-skill-checks-and-review)
- [Development evidence guide](docs/DEVELOPMENT.md)
- [A12 · Package and check the offline ZIP](docs/A12.md)
- [Contribution and evidence guidelines](AGENTS.md)
