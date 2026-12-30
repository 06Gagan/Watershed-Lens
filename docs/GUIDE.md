# Watershed Lens user guide

[Open Watershed Lens](https://06gagan.github.io/Watershed-Lens/) · [Offline downloads](../README.md#open-the-app) · [Learn](#try-the-lesson) · [Analyze](#explore-the-same-map-in-analyze) · [Terrain lab](#experiment-in-terrain-lab) · [Elevation](#inspect-a-real-elevation-grid) · [Stations](#inspect-published-river-station-records)

## Choose a workspace

For a quick start, choose **Read an arrow**. To practise comparing search rules, choose **Compare outlets**. **Locate a gauge** takes you straight to the Elevation search and keeps an existing draft. You can also answer the first challenge immediately.

**Beginner** — Open Learn and follow the arrows from the drop to a bridge. **Practice** — Open Analyze and compare outlets on that same map. **Advanced** — Try the fictional records in Stations or open Elevation to locate a gauge on real terrain.

For a gauge investigation, ask about A, B or a unique radius in the selected pair. Check the selected pixel and its area in Export before downloading. A suggested stream pixel can differ from the selected one. Save project JSON and check the file before leaving. Browser recovery is optional and a warning on exit depends on your browser.

Learn, Analyze, Stations and Elevation are in the main navigation. Open **More** for Terrain lab, Cases, Junction, Flow queue and Start over. Press Escape or click outside More to close the extra tools. The active secondary workspace appears beside the app name. Cancel a prediction warning opened from More to return keyboard focus there.

On Twin Valleys, Elevation and the upstream-share map, arrow keys move one cell. Home and End reach the ends of a row. Ctrl+Home and Ctrl+End go to the first and last cells. In Twin Valleys press Enter to select the focused square. Elevation updates the selected pixel as you move. In the sensitivity close-up, moving the source stays inside the displayed window and keeps the target fixed.

In **Stations**, open **Try screening · 10 fictional stations** to explore thresholds without a file. At 1 km and 10%, six examples are flagged. At 2 km and 20%, one is flagged. The two incomplete examples stay separate. These rows never enter imported records, blind review or exported review files.

## Try the lesson

1. On GitHub Pages, go straight to step 3. For offline use, extract the entire offline ZIP or clone the repository. Keep `index.html` beside the `assets` folder containing `d8.js` and `terrain.js`.
2. Double-click [index.html](../index.html) in the extracted folder. A browser should show a 5×5 map and **Where will the drop go?** If a repository page shows HTML code, open the local file instead. If the grid is blank, check that `assets/d8.js` is present. No build, account or network connection is required to play.
3. In **Learn**, predict the answer or use **Show me** (**Skip and reveal** on the search question). Use **Try again** to repeat a question. Use Tab and Enter to navigate, or expand **Read the map in words** for a text description.

A wrong prediction gives a hint. Try another answer or choose **Show me** to see the reasoning. For the search question use **Skip and reveal**.

A **gauge** is a place where water is measured. A **watershed** is all the land draining through a chosen point. Read A1 as row A, column 1. Each arrow gives the next step downhill. **Count** tells you how many squares drain through a cell, including itself.

In the fourth challenge, answer or skip the prediction, then compare **Narrow search** and **Widen search**. Watch the flag, the solid ring and the arrows. Which of them moves? Use one drop's path to justify your choice of gauge in the fifth challenge.

After the final prediction, choose **Trace E1 in Analyze**. This sets the drop source and inspected cell to E1, opens Compare with D2 → E2 and restarts the trace. Your notes, evidence and search settings stay in place. Use the header’s **Analyze** button instead to resume your existing investigation unchanged.

Try **Swap**. Watch the two gained cells become two lost cells while the drop still travels from E1 to E2. Choose **Inspect** to step through that path. Return to **Learn** to revisit your answer.

Open **Why this arrow?** to inspect the selected square. Start at B3 for all eight neighbors. Select A1 for a corner or E2 for a stop. The outline shows the inspected cell. The blue drop stays at its original source.

### Predict on unfamiliar grids

Expand **Predict the next step · 4 new grids** in Learn. Read the center height. Choose a neighbor or select the center to stop. These 3×3 windows use the same strict D8 rule as Twin Valleys and have their own heights. Your first correct choices, answers after a hint or retry, and revealed explanations are counted separately. **Practice again** resets those counts. Practice stays in this page and is excluded from investigation exports.

Read **Skills this round** to choose what to review. A first try describes this run only. Repeating gives you the same grids.

In **Learn → Classroom**, print a blank worksheet or save a plain text practice record after finishing at least one grid. Explain one choice and check the preview before sharing. The file includes unfinished skills and excludes investigation notes. **Practice again**, **Start over** and reloading clear the page record. Keep a copy if you need it.

### From an arrow to the algorithm

In **Learn**, select B3 and open **Why this arrow?**. **Arrow** names the chosen direction. **Slopes** lets you select a neighbor on a small height grid. The dashed outline on the map and the highlighted table row follow the same neighbor. **Algorithm** replays the routing scan clockwise from north. Choose **Next neighbor** to advance, or choose a neighbor to jump directly to its decision. **Finish scan** shows the final direction or stop.

Select the southeast neighbor C4 under **Slopes**. Compare its bar with B4, then choose **Trace this choice in Algorithm** to enter the scan at that same neighbor. Use the slider to step backward to B4 and forward to C4. The comparison changes from the final winner to the best option found before that step. Bars scale to the slopes being compared. Level and uphill steps have no positive bar.

| Step from B3 | Drop | Distance | Slope | Decision |
| --- | ---: | ---: | ---: | --- |
| 1 · North to A3 | 7 − 8 = −1 | 1 | −1 | Skip the uphill step. |
| 2 · Northeast to A4 | 7 − 4 = 3 | √2 | 2.121 | First downhill choice. |
| 3 · East to B4 | 7 − 3 = 4 | 1 | 4 | Replace A4. |
| 4 · Southeast to C4 | 7 − 2 = 5 | √2 | 3.536 | Keep B4. The longer step reduces the slope. |

The remaining four neighbors do not beat B4. The engine compares positive slopes using twice their squared values, which preserves their order on the integer grid. The inspector rounds only the displayed values. Ties keep the first maximum. A stop has no downhill receiver.

**Open this cell in Analyze** keeps the inspected cell and drop source. On the B3 and E1 predictions, the inspector pauses and Analyze asks before revealing the full map. Returning to Learn resumes the unanswered prediction.

Switch **Map** to **D8 codes** to see the direction numbers. East is 1 and southeast is 2. The numbers encode compass directions, so a larger code does not mean a steeper slope. See the [USGS D8 code table](https://pubs.usgs.gov/tm/tm6-a31/tm6a31.pdf#page=44) and [Esri flow direction documentation](https://doc.esri.com/en/arcgis-online/latest/analyze/flow-direction-raster-function.html). The dot is this lesson’s stop symbol. The lesson uses its own boundary and tie rules.

After question five, choose **Finish** for a reflection about rain at E1. Compare D2 and E2 before revealing the contributing areas. The inspector pauses during the B3 and E1 predictions and returns after you answer.

## Explore the same map in Analyze

Open **Guided investigations**. Try **Test the largest area**, then **Follow the arrows**. Both use C2, radius 3 and minimum count 8. Compare each pick with the reported point, then trace B1. Which pick still captures that rain? **Find the control** takes you to the next setting. Use **Back to guided steps** near the map to return. Changing an answer’s inputs updates the instructions.

Choosing a guide leaves the case alone. Changes you make with the normal controls update the current case. Save your original investigation before experimenting if you need both versions. Replaying a case closes the guide.

Choose **Analyze** at any time. Turn on **Cell IDs** and inspect B3. On the keyboard, Tab into the map, move with the arrow keys and press Enter or Space to inspect. Switch between **Arrows**, **Elevation** and **Count**. Inspecting a cell leaves the blue drop at its current source.

Choose **Start at B3** above the map to move the drop. Follow B3 → B4 → C4 → D4 → E4 to Reed. Use **Drop source** to try any of the 25 cells directly. Starting at a bridge gives a one-cell path because there is no lower neighbor. Changing the source keeps the arrows, contributing counts and search center at Pine unchanged.

Try **Outlets** and compare **Radius 1** with **Radius 2**. The flag marks the fixed gauge. The ring marks the highest ranked candidate. A center on the dashed circle qualifies. Larger contributing areas rank first, followed by shorter distance, then row and column order.

Change **Compare from** between E2 and D2. This selects the original watershed for comparison. The search always starts at E2. Read the symbols against the proposed watershed. Shared (=) cells feed both points, lost (−) cells feed only the original point, gained (+) cells feed only the proposed point and outside (·) cells feed neither. These labels describe changes in which land is counted. The terrain stays fixed.

Switch back to **Learn** to resume the same question with its scripted drop. Return to **Analyze** to continue from your chosen source, path step, comparison point and radius. **Start over** returns to the first question and resets the analysis source to A1. To follow the calculation one cell at a time, try **Flow queue**.

### Why three outlet rules can disagree

Open **Analyze → Rules**, also available from **Outlets → Compare three outlet rules**. The reported location B2 is an estimate of where a gauge might lie. It has its own path and is independent of the drop in Inspect and the fixed Pine example in Outlets. Click the map or change **Reported** to move it.

Start with radius 3 and minimum count 9. Only three cell centers fall inside or on the circle and meet that threshold. The count includes the candidate itself and all upstream contributors, even those beyond the circle. The threshold defines a teaching example of a stream. Counts do not measure discharge.

| Rule | Pick | Distance from B2 | Count | Why |
| --- | --- | ---: | ---: | --- |
| Nearest | C4 | √5 | 9 | Shortest straight line. Ties favor larger counts, then row and column. |
| Largest | D4 | √8 | 12 | Largest count. Ties favor shorter distances, then row and column. |
| First along flow | E2 | 3 | 10 | First eligible cell on B2 → C2 → D2 → E2, starting with B2 itself. |

Select each rule to move the ring. Use **Compare** in the explanation to see how the proposed location changes contributing land. A suggestion alone cannot establish where a real gauge belongs.

Try radius 2, √5, √8 and 3 in sequence. At 2 there are no candidates. At √5 C4 enters. At √8 D4 joins, yet neither is on B2's path. The downstream rule shows **None** until E2 enters at 3. Open **When does the answer change?** to see the results at each entry distance, including larger radii. **Restore B2 example** restores the three-way disagreement.

The radius menu lists the distinct center distances available on this grid. The engine sorts eligible cells by squared distance and processes equal-distance cells together. It keeps the earliest eligible path position, the closest cell and the highest count as the disk expands. Changing radius uses a binary search over those saved steps. Moving the reported point or changing the threshold rebuilds the steps. Neither operation reroutes the terrain.

### Test upstream evidence

In **Analyze → Rules**, restore the B2 example and choose **Clear evidence**. A site record might say that a tributary enters the stream above the gauge. Set its landmark to **Must reach**. If the tributary joins below the gauge, choose **Must miss**. Leave unverified claims on **Unknown**. A modeled path alone cannot verify the site record.

The table shows the model's answer for each eligible gauge, even those no rule picked. A cross marks a contradiction. The ring still shows the selected rule's original suggestion. Use **Trace A1** or **Trace D5** to follow a landmark instead of the reported point. Press the same button again to return to the reported path.

| A1 | D5 | Gauges still possible at radius 3 and minimum count 9 |
| --- | --- | --- |
| Unknown | Unknown | C4, D4, E2 |
| Must reach | Unknown | E2 |
| Must miss | Must reach | D4 |
| Must miss | Must miss | C4 |
| Must reach | Must reach | None. A1 drains to Pine and D5 drains to Reed. |

Try radius √13 with A1 unknown and D5 required. Add E5 and set it to **Must miss**. Only D4 fits, even though the three rules pick C4, E4 and E2. D5 reaches D4 before E4, while E5 joins at E4. A unique match is conditional on the evidence, search limits and model.

Changing the reported point, radius or threshold keeps the evidence in place. **Restore B2 example** restores search settings. **Clear evidence** removes added landmarks and returns A1 and D5 to Unknown, including clearing their source notes. Save a JSON case before clearing, starting over or reloading if you need to keep the investigation.

### Save or replay an investigation

Open **Analyze → Save or replay a case**. Add a source for each observation and a short note about what still needs checking. These are plain text fields with limits of 160 characters per reference and 1,000 for notes. Omit angle brackets and sensitive information. The files stay on your device until you share them.

| Output | What it contains |
| --- | --- |
| **Save JSON** | A replayable investigation with the original terrain, methods, settings, observations, skipped questions, references, notes, analysis view and calculated results. |
| **Export CSV** | One row per eligible candidate, including squared distances, counts, rule matches, evidence checks and failed landmarks. Free text is omitted. An empty search produces a header only. |
| **Review report** or **Print report** | A human-readable explanation of the paths, alternatives, evidence, remaining candidates and limitations. Use the browser print dialog to save a PDF. |

Try a round trip. In Rules use the B2 example with radius 3, minimum 9 and A1 set to Must reach. Save JSON. Start over, reopen Analyze and choose the file under **Open a JSON case**. Review the calculation check before selecting **Replace current analysis**. E2 should be the only match, although the nearest rule still suggests C4. You can cancel without replacing anything.

The [case reader](../src/cases.ts) accepts version 1 Twin Valleys files up to 64 KiB. It checks the 5×5 heights and routing assumptions against the built-in model. Cell references in JSON are zero-based, row by row from A1. The Rules field `limit` stores squared radius, so 9 means radius 3. The fixed Pine example uses a separate radius. The engine reruns the calculations and lists changed result fields or a changed engine version before applying the case. Agreement only shows that the stored calculations reproduce. It cannot verify the origin of observations.

Replay restores the analysis state. Lesson answers, Junction scores, queue playback, scrolling and session history are outside this format.

### Choose the next question

In **Test upstream evidence**, answer from a site record or another independent observation. **Yes** sets **Must reach** and **No** sets **Must miss**. The buttons preview which gauges would remain. **I don’t know** skips that landmark without ruling anything out. Use **Revisit skipped questions** to make those landmarks available again. You can also edit an answer directly.

For each unanswered, available landmark, split the remaining candidates into those its path reaches and those it misses. The score is the smaller group size. A higher score guarantees more eliminations whichever answer is given. Ties go to the first cell in row order. The score treats each candidate equally and makes no probability claim.

Try three examples with the B2 pin and cleared evidence.

| Radius | Minimum count | What to try |
| --- | ---: | --- |
| 3 | 9 | A1 and D5 each split three candidates 1–2. Answer No for A1 and Yes for D5 to isolate D4. |
| √13 | 9 | D5 splits four candidates evenly. Yes keeps D4 and E4. No keeps C4 and E2. |
| √13 | 12 | A1 misses both remaining gauges and D5 reaches both. Add E5 to distinguish D4 from E4. |

If no cells qualify, check search settings. If the evidence rules out every eligible cell, the app highlights one conflicting subset. Removing any one of those requirements makes that subset feasible. Other conflicts can still exist in the full evidence. A single remaining gauge is conditional on the model and observations.

### Compare any two points

Open **Analyze → Compare**. The square marks **From** and the ring marks **To**. Choose any two cells, including points partway down a stream. This pair is independent of the radius search in Outlets. The terrain and arrows stay fixed.

| From → To | Shared | Lost | Gained | Outside |
| --- | ---: | ---: | ---: | ---: |
| D2 → E2 | 8 | 0 | 2 | 15 |
| E2 → D2 | 8 | 2 | 0 | 15 |
| E2 → E4 | 0 | 10 | 15 | 0 |
| E2 → E2 | 10 | 0 | 0 | 15 |

Try **Trace from E1** for D2 → E2. E1 drains directly to E2, so D2 misses that drop. **Swap** reverses the comparison and keeps the drop in place. When the two points differ, the app offers the first changed source in row order. Tracing it is optional.

Open **Why does this cell count?** to see the upstream index. Each cell's donors are the neighbors with arrows pointing into it. Starting at each terminal, a depth-first walk visits each donor branch completely before moving to its sibling. This gives each watershed consecutive positions in the Euler tour index. For Pine the first ten positions are shown below.

```text
Position   0   1   2   3   4   5   6   7   8   9
Cell      E2  D2  C2  B2  A2  A1  B1  C1  D1  E1
```

D2 covers positions 1 through 8. E2 covers 0 through 9. E1 is at 9, so it belongs only to E2. The code tests `entry[gauge] <= entry[source] < entry[gauge] + count[gauge]` as two comparisons. This works because each cell has at most one receiver and contributes exactly one count including itself. Rebuild the index if routing changes. Fractional or weighted accumulation would need different handling.

The index costs O(N) time and space to build. A membership query takes O(1). Coloring all N cells still takes O(N). The separate reverse queue walk remains available for listing upstream cells and checking the indexed answers.

## Follow a path and try a new map

In **Analyze → Inspect**, choose A1 as the source, focus **Follow A1** and use the left and right arrows. The blue circle follows the drop. The purple outline stays on the inspected cell. Compare the two slopes at A1, follow the route to its end and use **Back to A1** to return. The controls follow your selected source and are disabled for a one-cell path.

Open **Junction** to try a separate 4×4 map. Choose a gauge for each source, type the route from A2 through your first gauge and choose a point that receives both paths. Select a reason before checking. The exercise gives one point for each of three gauge choices, the route and the reason.

The first unaided result lasts only while the page is open. Using a hint or revealing answers makes subsequent attempts practice. Switching maps or starting over clears the inputs and feedback. Refreshing starts a new session, so the first-try label cannot establish that a learner has never seen this terrain.

## Experiment in Terrain lab

Open **Terrain lab** and start at B3 in Twin Valleys. The solid profile follows the selected rule. The dashed line shows the other rule where paths differ. Click a point or use the **Follow the path** slider to locate it on the grid. The horizontal axis adds the distance between cell centers, including √2 for each diagonal. The vertical axis shows elevation. A drop that starts at a stop has one point.

| Rule | Route from B3 | First step | Total distance |
| --- | --- | --- | --- |
| D8 slope | B3 → B4 → C4 → D4 → E4 | East, slope 4 | 4 |
| Raw drop, deliberately flawed | B3 → C4 → D4 → E4 | Southeast, slope 5 ÷ √2 ≈ 3.54 | √2 + 2 |

Switch rules and check **Compare contributing counts**. Twelve arrows and eight counts change. Each source still reaches the same bridge. Trace C3 or C5 to see why C4 loses two contributions. An unchanged outlet total does not prove the interior routes are correct.

Choose **Three columns** to predict a destination using heights before the arrows appear. Try **Diagonal**, **Equal slopes**, **Pit** and **Flat** for other edge cases. Opening **Junction** in the lab exposes its paths and makes later Junction attempts practice for this page session.

**Reset terrain** restores the current example and the slope rule. The [lab](../src/terrain-lab.ts) is a teaching sandbox. Switching examples leaves the Analyze case alone. Lab selections are outside the JSON case format.

### Lower one cell and follow a distant drop

In **Terrain lab → Twin Valleys → Edit terrain**, the drop starts at A1, the changed cell is B3 and the gauge is E2. The two presets use the same original height of 7. Both runs use steepest-slope D8. Select a tile to change the traced source without moving the gauge or changing an elevation.

| B3 height | Changed arrows | Changed counts | Changed final stops | Sources lost at E2 |
| --- | ---: | ---: | ---: | ---: |
| 7 | 0 | 0 | 0 | 0 |
| 5 | 1 | 1 | 0 | 0 |
| 3 | 4 | 10 | 4 | 4 |

Select **B3 → 5** and inspect **Arrows**. B3 now skips B4 but still reaches Reed. Select **B3 → 3** and compare **Arrows** with **Final stops**. A1 still points at A2. At A2 the new diagonal to B3 drops 2 over √2, beating the straight drop of 1 toward B2. A1 now drains to E4. B2 has a tie between east and south. The clockwise scan selects east, so the displayed totals depend on that convention.

Switch to **Gauge** and change E2 to E4. The four sources lost by Pine are gained by Reed. A gauge can also be an interior point, so a changed route can affect gauge membership without changing the final stop.

To try a custom edit, choose a cell, enter a whole-number height from −99 to 99 and select **Apply**. Each experiment changes one cell relative to the fixed example. Choosing a new edit cell restores the previous one. **Undo** steps back through changes. **Reset terrain** clears that history and exits the editor. Switching examples also clears edits. The original map and saved cases stay unchanged.

Only the edited cell and its immediate neighbors can change their next arrow under this rule. Upstream routes and downstream counts can change farther away. For these small grids the lab recomputes routing and accumulation, then compares each source's final stop and gauge membership across the two runs.

### Which cells depend on a tie?

In **Terrain lab → Twin Valleys → Uncertainty**, select **Try the B2 fork**. This sets B3 to 3, starts at B1 and selects Pine (E2). Switch between **Reaches E2** and **Misses E2**. B1 always flows to B2. From there the drop of 1 over one cell is identical toward B3 and C2. Going east sends both sources to Reed. Going south sends both to Pine. Pine gets either 6 or 8 cells, never 7.

The map holds elevations fixed and keeps every equally steep positive downhill choice. Start at the gauge, which counts itself even if flow continues through it. Every other stop, including a flat without a downhill exit, misses. Work upstream once all possible next cells are classified. If all must reach the gauge, the current cell **must** too. If none can reach it, the cell **cannot**. Otherwise it **might**. Two branches can rejoin, so a tie alone does not imply uncertainty.

The reverse queue takes O(V + E) time and space for V cells and E steepest links. Each example path follows a compatible choice at each step. The counts bound contributing area in cells under independent tie choices. They give neither probabilities nor estimates of elevation error. Analyze and saved cases retain the clockwise rule.

### How sensitive is a watershed to one height?

Open **Terrain lab → Elevation sensitivity**. Pick C4, choose 1 unit and **Lower**, then select A4 on the map. C4 falls from 2 to 1, level with D4. Strict downhill routing stops at C4. Read the E4 row in the table. Of the 15 sources originally reaching Reed, 9 now stop at C4 and 6 still reach Reed. Pine keeps 10. The highest accumulation within two cells of E2 switches from Reed to Pine.

**This edit** shows the old and new final stops. **All trials** counts how often each starting cell changes stop when any one height varies. The table and trace still describe the selected edit. The challenge accepts any offered one-cell change that redirects at least four sources, including changes that create a new stop.

Each sweep resets to the original example, applies either +1 or −1 to each cell separately (or ±2 instead), and uses clockwise D8 throughout. Twin Valleys has 50 trials at each step size. At ±1, 16 trials change final stops and another 4 change arrows without changing stops. The proposal changes in 6 trials, which can overlap those groups. Other examples center the search on the original example source's final stop. The sweep does not model simultaneous errors, resolve flats or assign probabilities. It leaves the editor and saved cases unchanged.

## Assign a teaching case

Open **Cases** and give the learner a fixed case ID from the same version of the app. WL1 and WL2 use different edits of Twin Valleys. Reserve WL3 (Stone Creek) for a first attempt on unfamiliar terrain. Ask the learner to predict whether a drop must, might or cannot reach the gauge and to justify the prediction with a path, slope or stopping rule.

Choose **Check response** and then **Save response** before trying again. The offline JSON contains the case ID, prediction, written explanation, hint flag and practice flag. Omit names and personal details. To review it, open **Cases → Instructor tools → Replay a response** and choose the file. The app restores the exercise and recomputes the key. Compare the learner's explanation against the paths. Did they consider all equally steep branches and explain any stop? Only the prediction is scored automatically.

**Reveal answer key** shows the paths without requiring a response. Viewing a key, replaying a file or checking an answer marks subsequent attempts for that case as practice on this page. Hint use is recorded separately for each attempt. Reloading clears this history. Files are editable, and “no hint” only means the in-app hint was not opened during that attempt. Use these records for discussion, not as proof of independent work.

## Watch the flow queue

Open **Flow queue**. Each cell starts with 1 for its own area. Cells with no incoming arrows enter the queue first. At each step the cell at the front passes its full count downstream. Its receiver joins the back of the queue once every incoming arrow has delivered a count.

Compare **B2 waiting** and **B2 ready**. Which input was missing? Use **Next cell** to see when B2 passes its full count downstream.

The sequence of processed cells is a **topological order**. Every cell comes before its downstream neighbor. Independent branches can finish in different orders and still give the same totals. To highlight the watershed of a selected point, the lesson follows incoming arrows backward.

## What the model assumes

Twin Valleys (5×5) and Junction (4×4) are synthetic height grids. Under the [D8 rules](A02.md), each equal-area square sends its contribution to the steepest downhill neighbor. A diagonal travels √2 times as far as a side step. Exact ties go clockwise from north. A cell with no lower neighbor stops, including on a flat or in a pit. Counts measure contributing area. They cannot tell you a river's flow rate.

Learn and Terrain lab use synthetic grids. Elevation uses a bundled USGS sample or a supported local GeoTIFF. **Stations** reads published metadata separately. Lesson progress stays in the current page. Choosing **Save response** downloads a file that includes the learner's explanation and hint use. Keep personal information out of saved files. Watershed Lens does not verify real station coordinates or predict floods.

## Inspect a real elevation grid

### Compare grid size, depressions and routing

Choose **Elevation → Routing → Compare grid size, depressions and routing**. Select **Dutton Creek candidate** and **Run comparison**. Read the first group of bars to see how area changes with grid size. In the third group the grid stays fixed and only the routing method changes. Save the JSON before changing targets.

Try **Lake center** next. Compare the two fill rules. Water on a flat lake surface is a useful reminder that a modeled stop can represent a real depression. The [experiment notes](ELEVATION.md#compare-terrain-assumptions) explain the units and limits.

### Inspect an uncertain boundary

In **Elevation → Routing**, open **Watershed uncertainty · Monte Carlo** and choose **Use Dutton Creek candidate**. Keep ±1 m, 24 trials and seed 42. Select **Run trials → Find a variable cell**. Row 184, column 68 drains to the target in 12 of 24 trials. Move with the arrow keys and use **Return to target** to check the fixed outlet. The preview crops to the sampled footprint. The GeoTIFF retains the full grid.

Save both files before editing. Change the error to zero and run again. The same 728 pixels should contribute every time. Change only the seed to explore sampling variability with a nonzero error.

For a separate check, choose **Run D8 → Scientific validation → Check current D8**. Compare the count from forward paths with the stored accumulation. The live check follows the current surface and routing settings. The simulation always starts from the original terrain. See [trial assumptions](ELEVATION.md#uncertainty-and-validation).

### Locate a gauge

On a fresh page, choose **Elevation → Inspect → Locate a gauge → Try sample point**. The point is fictional. The original USGS elevations are real. The app calculates D8 locally and draws modeled channels in blue. Compare the reported circle with the suggested diamond in the close-up.

At 1 km² and 300 m, the nearest of ten candidate centers is about 119 m away. Reduce the radius to 100 m and select **Find nearest stream**. No center qualifies. Restore 300 m and raise the area threshold to see which channels disappear. Use **Inspect suggested pixel on main map** to follow the proposed cell without changing the reported coordinates.

### Compare candidate basins

Choose **Try sample point** on the original terrain. Scroll to **Which stream fits?**. The nearest and largest cells lie on separate streams. Check the map and the shared cell count. Try **Simulated 4.2 km² ±1%** to test all ten centers. A third candidate fits. Compare its basin with the nearest one. All 631 cells of the smaller basin drain through the evidence match.

To challenge the result, inspect the largest candidate in row 183, column 192. Choose **Use selected pixel as upstream**. No candidate fits both clues. Clear evidence to start again.

Open **Use a station record** and choose **USGS · Dutton Creek**. Check coverage with the default 1 km² threshold and 300 m radius. The record has no drainage area. Seven centers qualify and the app keeps the choice open. You can also enter a local record or use a selection from Stations on an overlapping terrain. Check the linked ID after a transfer. Failed transfers preserve the previous search.

### Save a gauge investigation

Open **Save investigation report** below the results. Both exports keep the nearest versus largest comparison. If you compare an outlet with a distinct evidence match, the report also saves that selected pair. The overlap question uses the saved selection by default. Older files contain the original rule comparison only. A search with no hits can still be saved. After editing the point or evidence, run the search or test the candidates again.

Try a **synthetic** reference area of 2.1056 km² at 0% tolerance for Dutton Creek on the original terrain (300 m radius, 1 km² threshold). This is a test value, not a field measurement. Nearest versus evidence match shares 0 of 1,057 cells. Nearest versus largest shares 728 of 732. Add the report before changing the comparison to keep the first result. In Export, verify the target before downloading. You can keep a manual selection or explicitly choose the nearest or evidence pixel.

After saving a project, check the downloaded JSON before confirming. A download request alone does not verify that a file reached your device.

Review coordinates and station IDs before sharing. Keep the source terrain separately. The report records the calculation and cannot restore a workspace. The [GIS comparison](ELEVATION.md#check-the-investigation-reports) explains the independent checks.

### Find an investigation

When a gauge search has candidates, use **Search**, **Evidence**, **Basins** and **Project** to jump within Inspect. On phones, the small map tracks the selected pixel. **Back to map** focuses the full map. **Hide preview** leaves the row and column visible. On short landscape screens these controls scroll with the page.

In **Elevation → Inspect → Where to start**, choose a stream search, the Blackwood Creek comparison or a saved project. Each shortcut opens its controls without running a search or replacing your grid. The map shows the selected cell and active task. On wide, tall screens it stays in view as you scroll through the controls.

In **More**, use Tab or the up and down arrows to move between tools. Home and End jump to the first and last actions. Escape returns focus to More. The menu floats over the page so the map stays in place.

### Compare saved investigations

In Elevation → Inspect, open **Locate a gauge** and apply the Dutton Creek station. Open the investigation project from the search result and add the current report. Change the radius from 300 m to 100 m, run the search again and add the second report. Ask “Why did the candidates disappear?” The nearest qualifying cell center is about 213.37 m away. The wider search finds seven candidates and the narrower one finds none. Neither search confirms the gauge location.

Reports stay fixed while you edit the map or load another terrain. Select A and B to see the change from A to B. Different terrain fingerprints trigger a warning. Unknown fingerprints, different points, station identities or incompatible grids prevent numerical comparisons of outcomes. Basin overlap compares two outlets within the same saved search.

The offline assistant recognizes English questions about rankings, area, settings, evidence, overlap and comparisons. Answers use recorded measurements. A file can be internally consistent even if its data are inaccurate.

Use **Save project JSON** before reloading. Opening a project or gauge report appends snapshots to this tab, up to 12 reports and 4 MiB. The file includes labels, station identifiers and coordinates. Check them before sharing. To reproduce routing, keep the original terrain separately.

### Recover a project

Open **Investigation project → Browser recovery** and select **Autosave this project** to keep one local copy of saved gauge reports. Autosave starts off. It stops on reload, restore or starting a new project. Choose **Restore copy** to replace the project in your tab after confirmation. **Forget copy** removes the browser copy and leaves your open project intact.

The copy includes coordinates, IDs and labels. It excludes terrain files, unsaved searches, questions and notes. Other pages on the same origin and anyone using your browser profile may be able to read it. Avoid sensitive records and shared computers. Storage can be blocked, full or cleared. Keep a JSON download and the original terrain for reliable recovery.

### Review findings and share a report

Under **Review findings**, open each flag for its measured evidence and suggested next step. For Dutton Creek the first flag explains the radius change. The other two show why neither search identifies a unique outlet. Changing the radius alone should preserve every inner candidate in the larger search. If saved results disagree, repeat both searches on the original terrain. Shortened lists can hide differences.

Choose **No comparison** in B for a single investigation. Open **Preview and download investigation report** to check the selected reports, measurements, terrain fingerprints and limitations. The text download matches the preview. It includes coordinates, identifiers and labels. Questions and private notes stay out of the report. Use JSON to reopen the project.

### Inspect pixels

Choose **Elevation** to open Crater Lake, Oregon. Compare **Middle pixel** with **Highest pixel**. Click the grid, use the arrow keys or enter easting and northing in the displayed projection. Rows and columns start at 1. The lookup returns the center of the containing pixel. A gray NoData cell has no usable elevation. The sample represents the lake surface, not its depth.

The four task buttons share one map. Tap a pixel or use the arrow keys, zoom in and switch tasks. The pixel, zoom and any completed routing stay in place. The main map always provides **Run D8** and **Resolve flats**.

| Task | What to try |
| --- | --- |
| **Inspect** | Find a pixel by easting and northing. Check the grid bounds, pixel size and units. |
| **Routing** | Compare fill choices, D8 and split flow. Open the sensitivity exercise for fractional share exports. |
| **Challenge** | Edit a local 5×5 example. Choose **Use selected pixel** to build a challenge at your location instead. |
| **Export** | Save the sample TIFF or run D8 and choose a valid pixel to export its basin, route or grid. Check edge warnings before using the area. |

Choose **Challenge → Try challenge**. Steer the drop from C3 to E4 by changing one interior height. To author a different challenge, choose **Edit challenge**, select a pixel on the main map and choose **Use selected pixel**. Set an edge goal, move the start or lock cells. [How the search and saved challenges work](ELEVATION.md#one-cell-inverse-design).

Choose **Two-cell example** to steer the same drop to C5. Test a change on the grid, then add a **Second cell**. Both changes share a 2 m budget. After testing, [inspect the first changed step](ELEVATION.md#explain-a-trial) and expand **Check all eight slopes** to see why the arrow moved. [Compare the individual and combined routes](ELEVATION.md#two-cell-inverse-design). Increase **Total budget** to 10 m to see [how the solver skips 4,826 of 5,200 plans](ELEVATION.md#search-optimization).

After reaching the goal, expand **Will this route survive elevation errors?** and compare ±1 cm with ±5 cm. [Find the cheapest stable route](ELEVATION.md#stable-routes-under-elevation-errors) without changing the challenge grade.

For a repeatable exercise, choose **Edit challenge → Generate a solvable challenge**. On the original Crater Lake example with a 3 m budget and no extra locks, enter seed **9** and choose **Generate pair**. Set **Accept** to **Only a minimum edit** to practice finding the smallest change that works.

Select **Run D8** and then **Highest pixel**. Follow the orange route with **Next downhill**. Switch between **Heights** and **Accumulation**, or zoom around the selected cell. **Largest count** finds the pixel receiving the most contributing cells. Try **Middle pixel** to see why a flat can stop flow. The map counts cells including the selected one. The area uses their projected footprints.

At **Highest pixel**, choose **Routing → Compare D8 and split flow**. With slope power 1, the west arrow receives 20.3% in the split model. Choose it to compare the two contributing areas. Return to the highest pixel and try power 2. [How the split works](ELEVATION.md#fractional-routing).

At the same peak, choose **D∞ · angle**. The arrow points between west and northwest. Follow either branch and compare its upstream total with D8. [Why the angle gives a 72/28 split](ELEVATION.md#d-infinity).

On the original surface, open **Routing → How sensitive is this watershed? → Try lake example**. Compare the three powers. Click the small map to inspect a source while keeping the target fixed. The large elevation map changes the target. [Read the sensitivity example](ELEVATION.md#sensitivity-to-slope-power).

Choose **Routing methods → Target close-up**. Switch between D8, D∞ and MFD. At the example target, 71 pixels can contribute under D∞. Their combined shares amount to 9.519 full pixels. [Compare the three upstream maps](ELEVATION.md#upstream-contribution-by-method).

Try **Middle pixel → Preserve lake → Fill to grid edges**. Compare the two columns and switch between **Heights**, **Filled heights** and **Fill depth**. Each scenario starts from the original grid. **Run D8** uses the original surface in Heights and the filled copy in either fill view. The fill-depth layer shows the elevation added to the model. It does not predict lake depth or flooding.

Try **Heights → Middle pixel → Resolve flats**. The original lake stays closed. Now choose **Fill to grid edges → Resolve flats → Next level step**. The center starts 45 steps from a downhill exit. The fill created this possible route. **Preserve lake → Resolve flats** keeps the center closed. An area warning means some upstream terrain may lie outside the available data.

Choose **Export** after routing to save the upstream mask, grid CSV or downstream GeoJSON. At the edge-filled middle pixel, **Resolve flats → How does pysheds compare here?** shows how two routes can reach the same stop with very different upstream areas. See the [independent GIS comparison](ELEVATION.md#independent-gis-comparison).

**Save sample TIFF** exports the original bundled GeoTIFF. **Open a local elevation GeoTIFF** reads compatible files offline. For an imported grid, **Preserve selected pixel** treats one valid pixel as an additional endpoint. This choice needs independent evidence. The Oregon grid is independent of the Indian gauges. See [data source, GIS checks, benchmarks and supported inputs](ELEVATION.md).

Return to **Routing** and open **Are we counting flow twice? → Compare next D8 cell**. Switch between the three routing methods. Watch how much passes through both points and how much reaches either point when counted once. [Check the calculation](ELEVATION.md#counting-two-points-once).

Use **Export the comparison** for a projected share GeoTIFF and a five-model CSV with balance checks and optional two-point results. [Inspect the exported fields and validation](ELEVATION.md#export-and-verify-a-fractional-comparison).

Under **Routing**, open **Does the grid steer flow?** Rotate a synthetic plane from 22° to 23° north of east. Compare the final direction and sideways spread under D8, D∞ and MFD. Switch to a cone or bowl to see how diverging and converging slopes change the result. [Experiment and limits](ELEVATION.md#directional-bias).

## Inspect published river station records

Open **Stations** and choose the extracted `stations_ghi.txt` from Gopi Goteti's [GHI v2301 archive](https://zenodo.org/records/7563600) (2023, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)). The table is not bundled. After obtaining the file, you can work offline. Search for Neeleswaram or Watrak Dam. Compare the CWC point with the landmark and the separate GHI and MERIT locations. The two distances both start at the reported CWC point. They measure different displacements.

The reader expects UTF-8, pipes and the 45 [published field names](https://zenodo.org/api/records/7563600/files/Readme.txt/content). It accepts up to 1 MiB and 645 unique rows, including smaller extracts. It keeps original strings, displays units and maps empty numeric fields to unknown. Area discrepancies are signed fractions. A recorded zero remains zero. Inspect the source fields and line number before interpreting a surprising value. The app checks format and selected values without authenticating the file.

The complete table contains 645 stations. The screening view combines 213 G1 and 259 G2 records. The remaining 173 G3 records are available under **All groups**. Lens adds a search and group view to the published values. No new coordinates, watershed boundaries or drainage areas are calculated here. See the [GHI methods paper](https://doi.org/10.5194/essd-15-4389-2023) for the authors' procedure.

### Compare Neeleswaram and Watrak Dam

Select **Compare Neeleswaram and Watrak Dam** after importing a table containing `wfrs_neele` and `saba_watra`. Both charts use the same scale within each view. Each circle marks that station's CWC coordinates. Switch from **Landmark and GHI** to **GHI and MERIT** to inspect the two network locations. The scale adjusts for the selected points. Dashed segments connect published coordinates. They do not show a channel, a catchment boundary or a physical move.

At Neeleswaram, the town landmark is west of CWC while the GHI point is southeast. At Watrak Dam, both points lie west, but at different latitudes. Compare the plotted offsets with the published distances in [Goteti's GHI v2301 table](https://zenodo.org/records/7563600) and [figures 5–6](https://essd.copernicus.org/articles/15/4389/2023/essd-15-4389-2023.html). These fields alone cannot establish the correct gauge location.

Lens estimates local offsets in kilometres using a spherical radius of 6,371 km. North is radius times the latitude difference in radians. East is radius times the longitude difference in radians times the cosine of CWC latitude. The plotted offsets use rounded decimal coordinates. The distance labels retain the published values. Area bars start at zero with a common maximum. Lens computes the signed difference as GHI area minus CWC area and divides by CWC area for the relative change. Missing inputs remain unknown, as does a percentage with zero baseline. Expand **Source fields and calculation** to check the inputs.

### Screen stations for review

Choose **Stations → Records → Screening subset · G1 + G2**. Lens flags a station if the published relocation (`ghi_reloc`) exceeds the distance limit **or** the absolute published area discrepancy (`discGC`) exceeds the percentage limit divided by 100. Equality does not trigger a flag. A blank input puts the row under **Incomplete** for separate inspection. G3 stays outside this exercise. Neither the landmark distance nor a percentage recomputed from rounded areas enters the test.

These are experimental workload settings, independent of GHI quality groups. Compare the counts on the full [GHI v2301 table](https://zenodo.org/records/7563600) before choosing how many records to inspect.

| Limits | Distance only | Area only | Both | Unflagged | Flagged |
| --- | ---: | ---: | ---: | ---: | ---: |
| 0.5 km, 10% | 48 | 87 | 11 | 326 | 146 |
| 1 km, 5% | 14 | 175 | 7 | 276 | 196 |
| 1 km, 10% | 18 | 95 | 3 | 356 | 116 |
| 2 km, 10% | 5 | 97 | 1 | 369 | 103 |

At 1 km and 10%, compare Watrak Dam (distance), Altuma (area), Rui (both) and Neeleswaram (neither). The counts cover the entire eligible table. Search narrows the selected list. A flag calls for inspection and does not establish an error. Check some unflagged records too.

Open **Reviewer notes** to record reasoning and the next evidence needed. Typing starts an unresolved review. Mark it reviewed when finished. These statuses are independent of the automatic flags. Changing thresholds leaves existing notes intact. Editing a review saves the current limits with it.

Use **Review files → Export reviews CSV** before reloading. The page holds notes in memory only. Import the exported UTF-8 CSV after loading the same station table. Lens checks IDs, groups, relocation and discrepancy, and rejects conflicting reviews without changing existing notes. The file includes free text, so omit personal details. Quoted notes may include commas and newlines. A protective apostrophe on certain leading characters is removed on reimport.

To run the full table audit, set the `GHI_TABLE` environment variable to the extracted file path and run `npm run verify`. Without it, verification uses synthetic rows for the station checks.

### Run a blind station review

Open **Stations → Blind station review** on a fresh page before loading the regular station list. Choose the original GHI table inside the dialog. Each person checks eight practice notes against published coordinates and landmark distances. Lens adds a direction plot when both coordinates are available. The table view presents the same numbers. Corrections and screening flags appear after all eight decisions are locked.

See the [facilitator protocol](STATION-PILOT.md) for the two review orders, timing rules and interpretation. This exercise tests evidence reading. It cannot validate river gauge locations or establish analyst productivity on its own.
