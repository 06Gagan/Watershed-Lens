# Teacher guide · Watershed Lens

## One change, two routes

Open **Learn → Classroom → Print blank D8 worksheet**. Ask learners to draw both arrows and justify any change before comparing answers. Both grids use unit squares with north up.

In A, east wins with (14 − 9) ÷ 1 = 5. Northeast gives 7 ÷ √2 ≈ 4.95. In B, only the northeast height changes from 7 to 6. Its slope rises to 8 ÷ √2 ≈ 5.66 and beats east. Ask why rounding too early could hide the first difference.

For the separate interactive grids, ask learners to save their practice record before repeating. Use their explanation to discuss one decision. A first try can follow earlier practice on the same grids. The text file is editable and cannot certify mastery.

**Answer key included.** Give learners the [walkthrough](../README.md) and the extracted lesson. Keep this page separate until they have made their predictions.

## Assign a terrain exercise

Ask learners to open **Cases** and select the assigned ID before looking at the corresponding lab. Reserve WL3 for a map they have not seen. Ask for a route and the reason it terminates or branches. After **Check response**, have them choose **Save response** before retrying. Review the JSON in **Cases → Instructor tools → Replay a response**. Analyze case files use a different format.

| ID | Key | Evidence to look for |
| --- | --- | --- |
| WL1 | Cannot reach E4 | A4 → B4 → C4. C4 and D4 are level at 1. Strict downhill routing stops at C4. |
| WL2 | Might reach E2 | B1 → B2 can continue through C2 to E2 or through B3 to E4. Both first steps out of B2 have slope 1. |
| WL3 | Must reach C2 | A2 → B1 → C2 and A2 → B3 → C2. The two equal diagonal slopes lead to the same gauge. |

Score the explanation separately from the prediction. A correct choice with only one branch traced is incomplete for WL2 and WL3. The hint flag records in-app help on that attempt. Reloading clears the page history and saved files are editable.

## Run a short lab

The goal is to defend a gauge choice with a route. Open `index.html` locally. Begin in **Learn** with **Arrows** selected. Ask learners to point at the next square before naming a bridge. A grid address reads row first, then column.

When the search widens, ask “Which mark moved?” Follow up with “What evidence would convince you to move the gauge?” Ask for one source cell and its path. The flag marks the observed station, the circle limits candidate centers and the ring marks the proposal. Land outside the circle can feed a candidate inside it.

## Twin Valleys key

| Prompt | Expected decision | Evidence to ask for |
| --- | --- | --- |
| 1 · Follow the drop | Pine | A1 → A2 → B2 → C2 → D2 → E2. |
| 2 · Find the contributing land | Both left columns | Hillside cells feed the stream. Five rows of two cells give 10. |
| 3 · Compare slopes at B3 | East to B4 | East drops 4 over 1. Southeast drops 5 over √2, giving about 3.54. |
| 4 · Predict the search | Reed at radius 2 | E4 lies exactly on the boundary. Its 15 cells outrank Pine's 10. |
| 5 · Match the records | Keep Pine | A1 still reaches E2 and misses E4. The two watersheds share zero cells. |
| Finish · Include E1 | E2 | E1 → E2 bypasses D2. All eight cells feeding D2 stay. E1 and E2 join. |

To demonstrate the difference between replacing and extending a watershed, open **Analyze → Outlets**. The search remains centered on Pine. Change **Compare from** to choose the original point for the comparison.

| Compare from | Radius | Proposal | Shared | Lost | Gained | Outside |
| --- | ---: | --- | ---: | ---: | ---: | ---: |
| E2 | 1 | E2 | 10 | 0 | 0 | 15 |
| E2 | 2 | E4 | 0 | 10 | 15 | 0 |
| D2 | 1 | E2 | 8 | 0 | 2 | 15 |
| D2 | 2 | E4 | 0 | 8 | 15 | 2 |

Each row accounts for all 25 squares. Lost and gained refer to which land is counted. The terrain and arrows stay fixed.

## Junction · Five points

Open **Junction**. Ask learners to trace each branch separately before pressing **Check answers**. The two sources share a downstream destination even though the upstream gauges sample different land.

Score the gauge choice and the rule separately. A learner who selects B2 and correctly identifies the rule can earn 4/5 while still missing a source. Ask them to trace A2 and point to the first square it shares with the path from B1. If they choose D2 for the wrong reason, ask them to prove both paths pass through it.

| One point each | Answer |
| --- | --- |
| Gauge for A2 | B3. B2 is closer but misses the drop. |
| Route to that gauge | Enter `A2 A3 B3`. Stop at the first gauge. |
| Gauge for B1 | B2. The route continues through C2. |
| Gauge for both | D2. The full routes are A2 → A3 → B3 → C3 → D2 and B1 → B2 → C2 → D2. |
| Reason | Both paths pass through it. |

Use the result to discuss the specific mistake. If a learner picks the nearest site, ask where the first arrow points. If they always reject the larger area, ask which point sees both branches. The score checks the choices and typed path. Ask for an explanation in the learner's own words separately.

**Session limits.** A hint makes the attempt practice. After the first check, retries remain practice, including after **Start over**. Leaving Junction clears the form and visible feedback. Reloading clears the session, including its first score. Use a fresh page for each learner. The app cannot establish prior exposure or measure learning gains.

## Where the explanation stops

These are equal-area synthetic cells. A count includes the cell itself. It is neither a measured flow rate nor a flood forecast. Pine is given as a known station. For an uncertain real coordinate, ask for station records, a mapped crossing or other independent location evidence before deciding which stream was intended.

See the [model contract](A02.md) for tie, pit and flat rules and the [verification guide](A10.md) for reproducible checks.
