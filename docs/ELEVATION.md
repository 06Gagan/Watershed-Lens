# Elevation grid · Crater Lake, Oregon

The [National Park Service lake report](https://irma.nps.gov/DataStore/FileSource/Get/2224301?filename=IRMA2224301.pdf) describes a caldera about 10 km across without a surface outlet. The 20.48 km square sample surrounds the lake and rim. Do not infer that all depressions in an elevation model are errors, or that the surrounding slopes drain into the lake.

## Provenance

The [sample](../fixtures/crater-lake.tif) derives from the [USGS 3D Elevation Program](https://www.usgs.gov/3d-elevation-program), available without use restrictions. This [image service request](https://elevation.nationalmap.gov/arcgis/rest/services/3DEPElevation/ImageServer/exportImage?bbox=562400,4744300,582880,4764780&bboxSR=32610&imageSR=32610&size=256,256&format=tiff&pixelType=F32&interpolation=RSP_BilinearInterpolation&renderingRule=%7B%22rasterFunction%22%3A%22None%22%7D&f=image) selects unshaded elevations, bilinear interpolation, a 256 × 256 output and WGS 84 / UTM zone 10N (EPSG 32610). The 80 m spacing is the requested output resolution. The live mosaic can change. Lens bundles the checked bytes for offline use.

The source TIFF had no band unit tag. Based on the [service's elevation units](https://www.arcgis.com/home/item.html?id=3b6deb8d13a74b898b4364be458c08c6), the curated file sets the band unit to metres. It uses uncompressed Float32 strips, declares −9999 as NoData and preserves the original transform and all 65,536 samples. The source mask was valid everywhere. No elevations were filled, removed or routed. A vertical datum is not inferred.

| File | SHA-256 |
| --- | --- |
| Service output | `b595f9bdb2c2f5e249d9b2cacfa1844a4badef9ee252990e155c2c34171f1bb0` |
| Bundled TIFF | `e0a3f87b2ed4b3d81a5b8e77bcde21b76484b63d0b5583c890507ddb9ecbca65` |

## Blackwood Creek comparison

Choose **Elevation → Inspect → Check a real basin**. This offline example is separate from the editable terrain. Two outlet rules and two terrain treatments use the same 300 m radius and 1 km² threshold. Ranking uses neither reference area nor reference mask.

The [USGS gauge](https://waterdata.usgs.gov/monitoring-location/USGS-10336660/) reports 11.2 mi², about 29.008 km². The [station point](https://api.waterdata.usgs.gov/ogcapi/v0/collections/monitoring-locations/items/USGS-10336660?f=json) is projected to UTM 10N. The [NLDI polygon](https://api.water.usgs.gov/nldi/linked-data/nwissite/USGS-10336660/basin?f=json&simplified=false) is an external modeled reference assembled from upstream catchments for a linked reach. It may extend beyond the gauge. Neither the boundary nor the terrain constitutes a field survey. The two references can differ in area.

The [3DEP elevation request](https://elevation.nationalmap.gov/arcgis/rest/services/3DEPElevation/ImageServer/exportImage?bbox=735300,4324500,748100,4337300&bboxSR=32610&imageSR=32610&size=256,256&format=tiff&pixelType=F32&interpolation=RSP_BilinearInterpolation&renderingRule=%7B%22rasterFunction%22%3A%22None%22%7D&f=image) produced the [fixed raster](../fixtures/blackwood.tif). The GIS test reads this service TIFF directly. It projects the [saved polygon](../fixtures/blackwood.geojson) and counts contained pixel centers. Each pixel represents 0.0025 km². Signed error divides modeled minus published area by published area. Overlap divides the intersection by the union. The map shows the two one-sided differences separately.

Run `python tests/blackwood.py` in the GIS environment after building. This sends the elevation samples to the offline app, recomputes four D8 masks and checks the stored results. To deliberately refresh, run with `--write`, rebuild the UI and repeat the check. At the nearest center, strict descent gives 3.415 km² and 11.12% overlap. Filling to edges and resolving flats gives 29.1175 km² and 94.26% overlap. The joint change cannot isolate the effect of filling alone or justify filling every natural depression.

### Flat routing control

At Crater Lake row 129 column 129, the center and both first receivers have equal filled heights. Lens prioritizes fewer flat steps to an exit, then distance from higher ground and traversal order. On the artificial pysheds gradient, east drops about 0.000030 per grid step versus 0.0000212 for northeast after diagonal scaling. These are numerical routing gradients. The paths rejoin at row 125 column 134 after five steps, yet their upstream masks share only the selected cell. The GIS test preserves this disagreement.

## Locate a gauge on the grid

The offline basemap shades the original terrain. Its coordinates, scale and grid north use the grid transform. Modeled channels follow the active D8 calculation, including any fill or flat handling. They can include internal stops. Neither channel presence nor discharge is measured here.

GPS entry accepts latitude then longitude in WGS 84 for UTM zone 10N (EPSG:32610). Proj4js converts to projected metres. Other supported UTM grids use their own projected coordinates. The west and north edges belong to the grid. East and south are excluded. A point on NoData cannot initiate a search.

The minimum inclusive count is the area threshold divided by the cell area, rounded up. At 80 m spacing, 1 km² requires 157 cells. The raw sample has 2,126 qualifying cells. Rank centers inside or on the search circle by projected distance from the reported point. Equal distances prefer more contributing cells, then earlier row and column. No qualifying center means no proposal. Warnings distinguish an incomplete search from upstream area touching the grid edge or missing data.

For the simulated point 42.900270°, −122.050825° on raw D8, a 300 m search at 1 km² suggests row 184, column 188. Its 631 cells cover 4.0384 km². A larger radius may reach a neighboring catchment. Check the intended tributary independently before using a proposed outlet. The [projection controls](../tests/projection.test.cjs), [forward trace](../tests/streams.test.cjs) and [browser exercise](../tests/geography.cjs) check the computation.

## Compare proposals with evidence

The largest rule maximizes contributing area, then prefers smaller distance and earlier row and column. Both rankings use the same radius and minimum area. Evidence tests every qualifying cell. A known upstream pixel must drain through the candidate. An area tolerance of 1% around 4.2 km² accepts 4.158–4.242 km² inclusive. This teaching example uses a simulated observation. Set tolerance from the quality of the actual reference when available.

If missing upstream terrain could explain a low count, the area check stays uncertain. A search that crosses the grid or includes a missing center cannot establish a unique match. The paired map follows incoming D8 arrows from each outlet and counts both exclusive and shared cells. Overlap is the intersection divided by the union.

The [USGS Dutton Creek record](https://api.waterdata.usgs.gov/ogcapi/v0/collections/monitoring-locations/items/USGS-425327122100600?f=json) gives a mapped stream location with original datum NAD83 and reported accuracy of ±1 arcsecond. Lens projects its GeoJSON coordinates into the grid. No drainage area accompanies this record. On raw Crater Lake terrain at 1 km² and 300 m, the nearest of seven qualifying centers lies about 213 m away. This is a modeled offset. It does not establish a survey error or a correct relocation.

Station transfer projects WGS 84 coordinates into the loaded UTM grid and checks coverage and valid data. GHI selections use the reported CWC point and area when available. Oregon terrain cannot validate an Indian station. Manual inputs stay local. Editing the reported coordinates clears the station association and evidence.

## Check the investigation reports

The [browser export driver](../tests/gis-exports.cjs) saves both JSON reports and five upstream masks under the ignored GIS results folder. Run the [GIS environment commands](#reproduce) to compare them with [an independent calculation](../tests/gis.py). It projects the two locations with pyproj, scans all 65,536 centers using NumPy and checks each upstream cell against pysheds on the original terrain.

| Raw D8, 300 m radius, minimum 1 km² | Centers | Nearest distance | Shared / union | Outcome |
| --- | ---: | ---: | ---: | --- |
| Dutton Creek | 7 | 213.373 m | 728 / 732 | Inconclusive without additional evidence |
| Simulated point, 4.2 km² ±1% | 10 | 119.178 m | 0 / 1,414 | A third candidate at row 186, column 190 |

These are repeatable computational checks on the same terrain. They cannot validate which cell corresponds to a field gauge. Distances use projected metres. The comparison allows 1 mm numerical difference. This tolerance describes software agreement, not positional accuracy.

The JSON format `watershed-lens/gauge-1` uses zero-based row-major pixel indexes with −1 for an absent pick and null for unused evidence. The text view uses one-based rows and columns. A candidate's boundary flags mark upstream contact with the edge (1), missing data (2) or both (3). The `overlap` field compares nearest and largest. When a distinct evidence match is selected for comparison, the optional `comparison` field holds the selected pair and its shared and union counts. The pair code `near` compares nearest with the match, and `large` compares largest with the match. Older files only retain the rule comparison. When a search exceeds 1,000 candidates, the report retains the first 1,000 in grid order plus named picks. The truncated flag indicates omissions. Counts and decisions use every candidate.

## GIS checks

Rasterio 1.5.2 with GDAL 3.12.2 read bounds of 562400–582880 m east and 4744300–4764780 m north. The following one-based display locations use pixel centers. Elevations are rounded for display.

| Row, column | East (m) | North (m) | Elevation (m) |
| --- | ---: | ---: | ---: |
| 1, 1 | 562440 | 4764740 | 1683.463 |
| 129, 129 | 572680 | 4754500 | 1880.510 |
| 151, 224 | 580280 | 4752740 | 2714.419 |
| 256, 256 | 582840 | 4744340 | 1639.348 |

For zero-based row r and column c, the center is (west + (c + 0.5) × spacing, north − (r + 0.5) × spacing). The west and north edges belong to the grid. East and south are excluded. The model tests round-trip every center. As a crop check, the eight-connected component at or below 2000 m containing the middle pixel spans rows 73–179 and columns 71–190. This is a threshold check, not a delineated catchment.

## One-cell inverse design

Forward routing asks where a drop goes on a given surface. Inverse design starts with a desired destination and searches for an edit that produces it. In **Elevation → Challenge**, the example uses the original Crater Lake heights around row 192, column 194. Within this 5 × 5 window letters run down and numbers run right. The starting route is C3 → D4 → E5. Try to reach E4 within a three-metre budget.

**Author.** Use the example or select a pixel on the main map and choose **Use selected pixel**. The window must have 25 valid cells and always uses the original heights. Choose any interior start and any rim goal. Lock interior cells to protect them. The start and rim are always protected. Set a budget from one to ten metres.

**Solve.** The [solver](../src/scenario.ts) tests every permitted cell at every positive and negative whole-metre change within the budget. With eight editable cells and a budget of three, that is 48 trials. Each trial copies or restores the original values. Strict D8 follows the steepest downhill slope, using the same diagonal correction and clockwise tie rule as the main grid. A trial succeeds when the first rim cell reached is the goal. An interior pit or flat can stop the path early. Heights are displayed to one decimal and calculated with Float32 grid values.

**Generate.** Open **Generate a solvable challenge**, enter a seed from 1 to 999999 and choose **Generate pair**. The solver lists unlocked interior starts in row order. For each start it lists distinct reachable rim goals in row order, skipping the original destination. The seed selects a pair by counting from 1 and wrapping around. On the default window with no extra locks and a 3 m budget there are 12 pairs. Seeds 9 and 21 both select C3 → E4. **Next pair** advances through the list. Changing the budget, locks, start or goal clears the active seed.

**Play.** Choose **Try challenge**, select an editable cell and a signed change, then choose **Test edit**. By default any edit reaching the goal passes. **Only a minimum edit** accepts every solution tied for the smallest absolute change. For example, lowering D3 by 3 m reaches E4 in the seed 9 exercise. Lowering D3 by 2 m or raising D4 by 2 m also works and both pass the minimum rule. After an attempt, **Show minimum edits** reveals the tied solutions. Optimality applies only to this discrete one-cell search. The first rim contact describes a local crossing. It says nothing about the final basin outlet or the feasibility of a physical change.

**Share.** An already satisfied or impossible goal cannot be saved. **Save challenge** downloads a versioned JSON file containing the 25 heights in row-major order, zero-based start and goal indices, locked indices and budget. Share only heights you have permission to distribute. **Open challenge JSON** checks the rules and runs the solver again before starting a fresh trial. It leaves the main terrain unchanged. The file does not include answers or personal details. This is a practice activity with accessible solutions, unsuitable for secure grading.

Version 2 also stores the grading rule and an optional seed. When a seed is present, opening the file verifies that it reproduces the saved pair. Version 1 challenges still accept any edit reaching the goal.

## Two-cell inverse design

Choose **Elevation → Challenge → Two-cell example**. The Crater Lake window stays the same. This time the goal is C5. Select C4 on the grid, keep −1 m and test. Then select D4 under **Second cell**, choose +1 m and test again.

| C4 | D4 | First rim contact along the D8 route | Total change |
| --- | --- | --- | --- |
| unchanged | unchanged | C3 → D4 → E5 | 0 m |
| −1 m | unchanged | C3 → D4 → E5 | 1 m |
| unchanged | +1 m | C3 → D4 → E5 | 1 m |
| −1 m | +1 m | C3 → C4 → C5 | 2 m |

C4 is a horizontal step from C3. D4 is a diagonal step, so divide its drop by √2. Lowering C4 increases its slope from about 2.38 to 3.38 metres per cell width. Raising D4 decreases its slope from about 4.06 to 3.35. Only together do they make C4 steeper. The model applies both changes to a fresh copy before tracing a drop. The total is the sum of absolute height changes, a classroom measure of effort that does not estimate excavation volume or construction cost.

For a custom exercise choose **Up to two**. A single edit can still win. With eight editable cells and a 2 m budget there are 32 single edits and 28 distinct pairs of cells with four sign choices each. Of the 144 possible plans, 94 need a route calculation. Every single edit fails, so the example requires two cells. Even at the maximum 10 m budget the search stays within 5,200 plans per start. The minimum rule accepts all ties at the lowest total change, regardless of the number of cells.

Version 3 files use the two-cell limit and retain the grading rule and optional seed. Seeds select from the solvable pairs for that limit. Switching limits clears the seed. Versions 1 and 2 keep their original one-cell rules.

### Explain a trial

After **Test**, look for the outlined decision cell. Follow the original and trial paths together until their next steps differ. This is the first place the edit changes the route. A stop counts as a decision. If the path stays the same, the panel inspects the first interior step at or beside an edit, or the start if both changes are distant.

In the two-cell example the turn happens at C3. The horizontal drop to C4 grows from 2.382 to 3.382 m. The diagonal drop to D4 shrinks from 5.740 to 4.740 m. Divide that second drop by √2 and the trial scores are 3.382 toward C4 and 3.352 toward D4, in metres per cell width. The gap is about 0.030. Rounding the displayed heights before calculating can hide a close result.

Expand **Check all eight slopes** to see the other candidates. Negative values point uphill, zero is level and a check mark identifies the D8 choice. The decision comes from the same full-precision routing calculation as the trace. If two steps tie for steepest descent, the first clockwise from north wins.

For a pair, the panel also reruns each change separately against the original window. Compare their first rim contacts with the combined result. This tests whether either of those particular changes was enough. Proving that every single edit fails within budget requires the wider search.

### Stable routes under elevation errors

After a trial reaches its goal, expand **Will this route survive elevation errors?**. In the two-cell example, compare ±1 cm and ±5 cm for C4 −1 m and D4 +1 m. At ±5 cm, even raising the recorded height of C4 alone by 0.05 m reduces its score to about 3.332. D4 wins at 3.352 and the drop returns to E5.

**Find minimum stable plan** searches up to 10 m while respecting the current cell limit and locks. It minimizes the sum of absolute edits among plans reaching the goal whose entire D8 path stays fixed. If an alternative fits your budget, select it to replay. Otherwise the panel shows the extra cost. Grading and saved challenge rules still use the recorded heights. The practice error range is local to this comparison.

| Assumed error per cell | Cheapest stable changes | Route |
| --- | --- | --- |
| ±1 cm | C4 −1 m, D4 +1 m | C3 → C4 → C5 |
| ±5 cm | C4 −1 m, D4 +2 m | C3 → C4 → C5 |
| ±25 cm | D3 +1 m, D4 +4 m | C3 → C4 → C5 |
| ±50 cm | B4 −5 m, D4 +1 m | C3 → B4 → C5 |

**Error model.** Each edited grid height, including unmodified cells, can vary independently within the chosen interval. Endpoints are rounded to Float32. Multiple errors can occur together. Planned changes are fixed. Locked cells cannot be edited but still carry uncertainty. These ranges illustrate sensitivity and do not estimate actual survey accuracy or probabilities.

**Worst case.** For each step, raise the intended neighbor to its upper limit and lower all competitors to their lower limits. Test both limits of the source height. The difference between two signed slopes is linear in the source height plus a constant, so its minimum occurs at an endpoint. The chosen step must also remain downhill. The normal D8 tie rule applies. A failure shows one reproducible route under the adverse heights. A changed path can still reach the same goal.

**Pruning.** The cost bound uses only stable solutions. Once a single edit reaches the goal, even an off-path raise can protect that route against a competing slope. Those second edits stay in the search.

### Search optimization

Open **Two-cell example**, then change **Total budget**. Watch the search bar before choosing **Try challenge**. The counts cover candidate plans and exclude the original route.

| Budget | Possible plans | Traced | Skipped by route | Skipped by cost |
| --- | ---: | ---: | ---: | ---: |
| 2 m | 144 | 94 | 50 | 0 |
| 3 m | 384 | 156 | 96 | 132 |
| 10 m | 5,200 | 374 | 174 | 4,652 |

**Branch.** Trace each single change once. Each branch keeps that change and tries a second cell later in grid order. This avoids testing both orders of the same pair. At 10 m, lowering B4 by 5 m works alone. A solution using two cells still costs less.

**Prune by route.** After lowering C4 by 1 m, the route is still C3 → D4 → E5. Raising B3 cannot make it more attractive at any step. Raising D4 can change the route because it is on the path. An off-path cut can matter only if it creates or improves a downhill option beside an interior step, including a final interior stop. The solver traces uncertain cases using the usual D8 tie rule.

**Bound by cost.** A working plan gives an upper bound on the minimum. The sum of the first edit size and the smallest remaining second edit size gives a lower bound on that part of the branch. Skip the remaining pairs only when this lower bound strictly exceeds the best cost. Equal-cost plans remain eligible. The solver checks cost first, so the two skipped counts never overlap. For seed generation, a cheap route to one goal says nothing about another goal. Only route pruning applies there.

These figures measure avoided D8 traces. Runtime also depends on path length and search overhead.

## Raw flow routing

Each pixel has one index, row × width + column, using zero-based coordinates. The worker reads the eight valid neighbors clockwise from north. Among positive drops it maximizes twice the squared slope, omitting the common pixel width. A diagonal gets the squared drop and a cardinal step gets twice that value. Scores use JavaScript double precision on the stored heights with no rounding or tolerance. The first exactly equal maximum wins. Missing cells have receiver −2 and zero count. Valid stops have receiver −1.

Each valid pixel starts with count 1. A queue starts with cells that have no incoming arrows. Each forwards its full count once, then releases its receiver after the last incoming count arrives. All arrows strictly descend. The worker checks that every valid pixel was processed and that all terminal counts sum to the valid pixel total. Work and storage are linear in grid size.

On Crater Lake, raw routing stops at 8,282 cells, including many lake pixels. The largest count is 6,602 cells. A stop can be a flat, pit or edge with no lower neighbor. It need not be a real outlet. Counts may omit upstream terrain beyond edges or gaps. The orange overlay shows up to 4,096 steps. Logarithmic shading helps show small channels. The numeric counts remain unscaled.

Routing runs in a local Web Worker. The page retains the elevation and mask for inspection and transfers copies to the worker. Canceling, changing the input or leaving Elevation terminates the active worker. Only the current job can publish results. Canvas draws a crop of the cached layer at up to 1024 pixels along its longer axis. Zoom changes the view only. File decoding and layer painting still run on the main thread.

### Routing across a flat

**Resolve flats** keeps every strict downhill arrow and works on the currently selected surface. Within each connected set of exactly equal stored heights, mark every pixel with a lower valid neighbor as step zero. A multi-source breadth-first search counts the fewest eight-neighbor moves to any such exit. A diagonal and a side move each count as one step here. These are hop counts, not distances in metres.

A level arrow goes to a neighbor one step closer to an exit. A second search measures steps from flat pixels bordering higher ground. Prefer the eligible neighbor farther from this high margin, then use clockwise order from north. This simplified rule uses the two directions described by [Barnes, Lehman and Mulla](https://arxiv.org/abs/1511.04433) with exit distance taking priority. It leaves heights unchanged. Every arrow decreases either elevation or, at equal elevation, the exit step count. A cycle is therefore impossible.

A flat without an exit retains separate stops. The closed count includes only pixels in multi-pixel flats. Isolated pits also stop. The original lake contains 8,050 connected equal pixels with no exit. Filling to grid edges produces a 9,379-pixel plateau with one downhill exit. From the middle pixel the first step goes from 45 to 44. Across the whole grid this scenario adds 9,675 level arrows and leaves 106 stops. Preserving the lake adds 297 arrows elsewhere and leaves 8,156 stops. These routes depend on the chosen surface.

Both routing modes mark valid cells touching the grid edge or a missing neighbor and pass both flags downstream during accumulation. Lens retains the within-grid count with a warning about possible missing contributions. The warning is conservative. Neither boundary supplies an artificial receiver. See [TauDEM on edge contamination](https://hydrology.usu.edu/taudem/taudem5/help53/D8ContributingArea.html).

## Fractional routing

Open **Routing → Compare D8 and split flow** to compare strict D8 with slope-weighted multiple flow direction (MFD) on the same surface. The panel uses the original elevations or the active filled copy, even on the fill-depth view. It always skips equal heights, including when the main map resolves flats. The orange path, accumulation layer and basin mask use the main map's D8 routing method. The separate comparison panel exports fractional shares.

For each lower valid neighbor, compute slope = elevation drop / center distance. A side move crosses one pixel width and a diagonal crosses √2 widths. For power p, divide each slope raised to p by the sum of all positive slopes raised to p. Common width cancels on square cells. The implementation scales by the largest slope before exponentiation. Power 1 gives proportional shares. Powers 2 and 4 favor steeper slopes. These are sensitivity settings without site calibration. Equal steepest slopes retain equal shares at every power.

For example, two lower neighbors with slopes 3 and 1 receive 75% and 25% at power 1. Squaring gives weights 9 and 1, so they receive 90% and 10%. Both branches receive a share in one run. A tie experiment instead asks which paths could occur across different single-receiver runs.

At Crater Lake row 151, column 224, all eight neighbors are lower. West receives 20.3% at power 1 and 28.6% at power 2. At power 1 the western neighbor collects about 1.604 cell equivalents including its own unit and contributions from all incoming paths. Multiply by 6,400 m² per cell for the sample's modeled contributing area. Rounded shares may sum to slightly above or below 100%.

Each valid pixel starts with one unit. A worker processes each pixel after all higher neighbors have contributed. It compares the sum at all stops with the input count at a relative tolerance of 10⁻⁹. Summing intermediate gauges would double-count contributions. The worker also tracks possible upstream truncation by grid edges or gaps. The test suite checks independent path enumeration on two rotated planes, a cone and a bowl.

### D-infinity

In **Compare D8 and split flow**, choose **D∞ · angle**. Each of eight triangular facets joins the center, a side neighbor and an adjacent diagonal. On a square grid let a be the drop from center to side and b the drop from side to diagonal. Divide both by the pixel width for slope components. When 0 < b < a, the steepest direction is inside the triangle, at atan2(b, a) from the side. Otherwise the best downhill direction on that triangle lies on a boundary. Lens compares all valid edges and all interior candidates. See [Tarboton's facet method](https://hydrology.usu.edu/taudem/taudem5/help53/DInfinityFlowDirections.html) and [angular proportions](https://hydrology.usu.edu/taudem/taudem5/help53/DInfinityContributingArea.html).

At the highest original pixel (151, 224), moving west drops 55.406 m. From that neighbor to the northwest corner the additional drop is 12.376 m. The angle is 12.592° north of west, or 167.408° counterclockwise from east. Dividing 12.592° by 45° assigns 28.0% to northwest and the remaining 72.0% to west. A direction along one edge gives that neighbor 100%. The worker accumulates cell equivalents, including the selected cell. This differs in units from specific catchment area per unit contour length.

Lens uses strict descent. A gap excludes any triangle touching it. Available downhill edges still compete. An exactly tied D8 edge wins first, then clockwise processing from north breaks remaining ties. The app flags such choices. The slope-power experiment remains specific to MFD. Main-map traces and binary basin masks remain D8.

The [GIS test](../tests/gis.py) compares raw D∞ directions against pysheds 0.5 over the 254 × 254 interior. The outer ring has incomplete neighborhoods and is excluded. Both identify the same 8,207 stops. Of 56,309 moving cells, 56,234 angles agree within 10⁻¹⁰ radians. For the other 75, a separate calculation verifies that both choices attain the same maximum slope. At row 75, column 160 Lens chooses south and pysheds chooses west. The test writes coordinates and angles to `private/gis-results/dinf-differences.csv`. See the [75 tied cases](crater-dinf-differences.csv). This pysheds check covers directions only. The separate NumPy check below covers fractional contributions.

### Sensitivity to slope power

In **How sensitive is this watershed?**, choose **Try lake example** on the original Crater Lake grid. Row 193, column 199 is a deliberately sensitive example, selected for its large change away from grid boundaries. It is a model target with no surveyed gauge attached. Use the main map to try another target. Selecting a source on the smaller map leaves the target fixed.

| Slope power | Effective area at the target | Share arriving from row 190, column 198 |
| --- | ---: | ---: |
| 1 | 3.364 km² | 33.3% |
| 2 | 1.910 km² | 18.9% |
| 4 | 0.5365 km² | 4.9% |

All three settings allow the same 3,390 cells to reach this target. At power 1 their fractions add up to 525.623 equivalent full cells. Multiplying by 0.0064 km² per cell gives 3.364 km². The spread is the largest effective area minus the smallest across all three runs. The amount can also rise or reverse direction. At row 151, column 223 the equivalent cell counts go from 1.604 to 1.568 to 1.655.

The target receives its own unit, even if it drains farther downhill. Other stops contribute zero to it. Walk backward through the topological order. For each source, multiply its share to each lower neighbor by that neighbor's fraction reaching the target, then add the products. This includes paths that split and rejoin. The worker checks that the sum over all sources matches forward accumulation at the target to a relative tolerance of 10⁻⁹. Reachability is counted separately so a tiny fraction rounding to zero cannot remove a connected cell from the count.

Each map uses the same crop and square-root color scale. The orange ring starts at a source with the largest absolute difference between its highest and lowest shares. Arrow keys inspect other sources. The results compare three model settings on one surface. They do not estimate the probability of a flow path or establish which power best fits observed conditions.

### Upstream contribution by method

Choose **How sensitive is this watershed? → Try lake example → Routing methods** on the original grid. Keep the target at row 193, column 199. **Target close-up** shows up to 21 × 21 pixels around it. The totals continue to cover the entire input grid. The black cross is the target. Move the orange ring to inspect a source across all three methods.

| Method | Pixels with a path to the target | Sum of arriving shares in cell equivalents | Effective area |
| --- | ---: | ---: | ---: |
| Strict D8 | 4 | 4 | 0.0256 km² |
| D∞ | 71 | 9.519 | 0.06092 km² |
| MFD, power 1 | 3,390 | 525.623 | 3.364 km² |

Each pixel starts with one unit. For a target farther downhill, multiply shares along each path and add across paths. If a source sends 60% to one branch and 40% to another, and each branch sends half to the same target, the source delivers 0.6 × 0.5 + 0.4 × 0.5 = 0.5. At 80 m spacing, that source contributes 3,200 m². This is [fractional upslope dependence](https://hydrology.usu.edu/taudem/taudem5/help53/DInfinityUpslopeDependence.html) for a single target.

The worker checks each reverse sum against forward accumulation. The target always contributes one full unit to itself. Only positive shares establish connectivity. The comparison excludes level crossings even when the main map resolves flats. It keeps raw and filled surfaces separate. Switching methods reuses the computed maps. Changing the main target or surface starts a new calculation. **Largest share change** selects a source with the widest difference across the three displayed models.

The area spread describes model disagreement. Independent observations would be needed to choose the best model at this site. The main map and exported basin mask still use D8.

### Counting two points once

From the original **Try lake example** target, choose **Routing methods → Are we counting flow twice? → Compare next D8 cell**. This pins A at row 193, column 199 and selects B at row 194, column 199. Strict D8 chooses the pair once. Switching methods keeps the points fixed. To investigate other pairs, choose **Pin A** or **Replace A** and select B on the main map. Changing the grid or elevation surface, or closing the sensitivity panel, clears the pin.

| Model | A | B | Through both | Through either, counted once |
| --- | ---: | ---: | ---: | ---: |
| D8 | 4 | 1,619 | 4 | 1,619 |
| D∞ | 9.519 | 1,639.462 | 9.519 | 1,639.462 |
| MFD power 1 | 525.623 | 1,612.128 | 459.414 | 1,678.337 |

Values are rounded cell equivalents. With strictly downhill routing a path can visit both points in only one order. If A drains toward B, multiply the total at A by the fraction from A reaching B. Subtract this shared contribution from A + B. For MFD power 1 that fraction is about 87.404%. The result covers about 10.741 km² at 6,400 m² per cell. Reversing the selection gives the same combined area.

Two branches can begin at the same source without passing through both points. Their separate shares add directly. The striped segment of the bar counts only contributions that pass through both. The tests independently route each unit until it first encounters either point and compare the total with the subtraction method.

**Check the whole grid** sums only final stops. On the original sample, 65,536 input units reach 8,282 stops in total across the grid under each strict routing model. The worker checks the sum against the valid cell count within a relative tolerance of one part per billion. The balance describes contributions inside the available raster. It cannot establish the extent of missing upstream terrain or measured discharge.

## Directional bias

Open **Elevation → Does the grid steer flow?** under the main map. A synthetic surface gives us a known downhill line to compare against. The controls leave the loaded grid, selected target and GIS exports unchanged. This experiment explores [directional bias in routing on regular grids](https://esurf.copernicus.org/articles/13/239/2025/) using a single moving unit. The study evaluates contributing area, a different measurement.

The white dot starts with one unit. At each move every occupied pixel distributes its current share using the chosen routing method. Incoming shares combine before the next move. The dashed line shows the downhill direction at the source. The solid line joins the weighted centers, ending at the orange dot. The shaded squares show where the unit ends up.

| Plane at 20°, ten moves | Direction to final center | Sideways offset in cell widths | Sideways spread in cell widths |
| --- | ---: | ---: | ---: |
| D8 | 0.00° | 3.42 right | 0.00 |
| D∞ | 23.96° | 0.76 left | 1.48 |
| MFD, power 1 | 20.00° | 0.00 | 2.34 |

D8 chooses the nearest compass direction on a plane. Increasing the angle from 22° to 23° changes the chosen direction from east to northeast. D∞ computes the correct local angle of 20° and assigns 20/45 of the unit to northeast. Both neighbors are one column east, but only northeast moves one row north. The direction to the resulting center is therefore atan(20/45), about 23.96°. A correct local angle and a shift in the final center can coexist.

The grid has 23 × 23 unit squares with east and north coordinates relative to the center. For a unit downhill vector u and position r, the plane height is −r·u. Cone height is −|r + 18u| and bowl height is |r − 18u|. Ten moves stay inside the grid and cannot reach either radial center. Each move checks conservation of the unit. A diagonal covers √2 cell widths and a side move covers one. Comparing equal numbers of moves does not compare travel times.

Offset is the signed perpendicular distance of the weighted center from the reference line, positive to the left looking downhill. Spread is the weighted standard deviation of final positions projected onto that perpendicular axis. A single angle or a small offset alone cannot rank models for real terrain.

## Export and verify a fractional comparison

Open **How sensitive is this watershed? → Export the comparison**. The active target is the pixel selected on the main map. The small map inspects individual sources without moving that target.

- **Share GeoTIFF** saves the active method's full grid in the source projection as Float32. Each pixel contains its fractional contribution to the target, from 0 to 1. Missing pixels have value −1. The target is 1 even if it drains farther. The close-up only affects the display.
- **Comparison CSV** saves one row each for MFD powers 1, 2 and 4, strict D8 and D∞. It includes the surface, grid origin, cell size, one-based target, reachable count, full-precision totals, projected area, boundary flags and terminal check. When a different A is pinned it also reports the fractions in both directions, shared contributions and the combined total. Save the source terrain alongside the CSV to reproduce a comparison.

The GIS test opens ten actual share downloads in Rasterio for the original lake target and a southern UTM fixture with a missing center. NumPy computes independent reference weights from neighboring elevations and propagates target shares in elevation order. It checks every valid exported pixel at relative tolerance 10⁻⁶ and absolute tolerance 10⁻¹², metadata and missing pixels, then checks CSV areas and totals at relative tolerance 10⁻⁹. This is a second implementation of the Lens conventions. It is separate from the pysheds angle comparison and supplies no field calibration.

## Compare terrain assumptions

In **Elevation → Routing**, expand **Compare grid size, depressions and routing**. Each run uses a copy of the original heights. The shortcuts move the main cursor. The study leaves the current routing and any filled copy intact. Change the selected pixel to discard the result. Save the JSON first to retain the measurements.

* **Resolution.** Align 2 × 2 and 4 × 4 blocks at the northwest corner and take Float32 mean heights. Omit incomplete strips at the east and south. Any missing height invalidates its entire block. Track the block containing the original target. An unavailable target has no area estimate. The larger footprint can collect different land even without moving the ground point.
* **Depressions.** Compare edge-only Priority-Flood with a second run that also seeds the target at its original elevation. Resolve flats on each result. The first changed direction is in row-major order. Protecting a pixel does not force it to be an outlet. The lake-center example changes 9,253 flow directions. These are alternative model assumptions.
* **Methods.** Run strict D8, D∞ and MFD with slope power 2 on the native grid. Multiply the inclusive contribution by cell area. Each method must conserve one input unit per valid cell across all stops within a relative tolerance of 10⁻⁹. A warm-up precedes three timed rounds with rotating order. The worker reports median kernel time, excluding startup, transfer and rendering.

At the Dutton Creek candidate (row 196, column 67), strict D8 yields 4.6592, 4.7616 and 4.1984 km² at 80, 160 and 320 m respectively. At 80 m, D∞ gives about 3.321 km² and MFD about 2.413 km². The latter two weight land by the fraction reaching this target. No measured discharge or verified catchment area is implied.

## Uncertainty and validation

The Monte Carlo experiment fixes the selected outlet and perturbs every valid elevation, including the outlet, independently within a uniform ±error range. Each trial starts from the original surface, uses Float64 perturbed heights and routes strict D8. Missing cells stay missing. The model permits 1–200 trials, a 0–100 m half-range and an unsigned 32-bit seed. Mulberry32 samples valid cells in row-major order. At zero error the identical result is reused. Keep the original terrain and settings for reproduction.

For each cell, divide the number of trials reaching the outlet by the total trials. The resulting frequency describes the chosen model and sample. It is distinct from fractional routing within a single trial. The elevation errors are hypothetical and ignore spatial correlation. A boundary can change substantially when an upstream channel diverts or a small pit forms. The minimum and maximum describe the sampled range, not a confidence interval.

The JSON records the zero-based row-major target, grid geometry, parameters, original count, per-trial contributing counts, area summaries in km² and coverage warnings. The Float32 GeoTIFF stores frequencies from 0 to 1 with −1 for NoData. The [GIS check](../tests/gis.py) verifies the raster transform, totals and zero-error mask against the raw pysheds catchment.

The live dashboard memoizes forward paths across the current D8 graph. It checks valid neighbors, cycles, terminal totals, target membership and upstream coverage flags. A pass establishes internal consistency only. The historical GIS comparisons are separate. Independent tools can disagree when resolving filled flats.

## Local D8 benchmark

The v0.11 worker packs pending donor counts into unused flag bits during traversal. Queues use 16-bit pixel addresses through 65,536 cells and 32-bit addresses above that size. On Float32 terrain, strict D8 arrays occupy 16 or 18 bytes per pixel respectively. Flat resolution adds eight bytes per pixel. A local Chromium run measured 1, 4.5 and 18 MiB of strict D8 arrays at 256², 512² and 1024². These figures exclude browser overhead and other active models.

See [large terrain verification](PERFORMANCE.md) for current measurements, timer checks and cancellation behavior.

### Historical comparison before the queue change

These earlier timings used offline Chromium 145.0.7632.6 on Windows, with Node 24.12.0 for memory checks. Larger squares repeat the sample as a computational load. They have no geographic interpretation.

| Grid | Median worker compute | Median launch through result | Worker arrays | Peak Node process RSS |
| --- | ---: | ---: | ---: | ---: |
| 256 × 256 | 11.4 ms | 17.4 ms | 1.1875 MiB | 65.1 MiB |
| 512 × 512 | 34.5 ms | 40.4 ms | 4.75 MiB | 69.5 MiB |
| 1024 × 1024 | 97.4 ms | 105.0 ms | 19 MiB | 89.3 MiB |

The same benchmark also times one five-model comparison per size, including worker launch and transfer. The observed times were 309 ms, 976 ms and 4,633 ms respectively. Five Float64 share maps alone occupy 40 MiB at 1024 × 1024. Pinning another target can retain another five maps. The D8 memory figures above exclude this comparison.

D8 timing uses five fresh browser workers per size and excludes file decoding and painting. Cancellation was checked at each size, including a simulated late reply. The cancel call returned in at most 0.1 ms in this run. This measures the request only, not operating system cleanup.

The benchmark uses strict D8 with 19 bytes of arrays per Float32 pixel. Resolving flats adds two 32-bit distances for a total of 27 bytes per pixel during computation. The separate RSS measurement uses a fresh Node process and worker thread per size, including runtime overhead and retained inputs. It is not a measurement of total browser memory. On the same rounded 256 × 256 elevations, one Node reference run took 511.5 ms for the teaching model and 25.9 ms for the typed kernel. Every receiver and count matched. Rounding is only for this comparison because the teaching model accepts integer heights.

## Priority-Flood experiments

[Barnes, Lehman and Mulla](https://arxiv.org/abs/1511.04463) describe starting at the edges and processing the lowest frontier first. Lens uses a binary min-heap and eight neighbors. A newly reached cell keeps the greater of its own elevation and the current frontier height. This finds the lowest possible maximum height along a path to an allowed endpoint. Raising a 2 m pit to its lowest spill at 5 m adds 3 m. Each pixel enters the heap once. For N pixels the worst-case cost is O(N log N) time and O(N) storage.

All valid outer-edge pixels are fixed endpoints. NoData pixels are barriers, including interior holes. Diagonal contact counts as connected. Isolated components with no endpoint retain their original elevations and have unknown fill depth. They are excluded from change totals. The copied surface never lowers a value. Repeating the calculation on that surface with the same endpoints makes no additional changes.

The **Preserve lake** scenario adds the original height at row 129, column 129 as an internal endpoint. This protects the connected lake surface in this sample without requiring a lake polygon. For other rasters, the selected pixel serves this role. An endpoint constrains the fill calculation only. It does not force a D8 receiver or label an entire lake. A later fill replaces the previous copy and always starts from the original.

| Crater Lake scenario | Pixels raised | Changed area | Model fill volume | Increase at center |
| --- | ---: | ---: | ---: | ---: |
| Grid edges only | 9,700 | 62.08 km² | 8,635,385,298 m³ | 151.328 m |
| Preserve lake center | 322 | 2.0608 km² | 5,765,932 m³ | 0 m |

Each raised pixel adds 6,400 m² to changed area. Volume sums elevation increase times projected pixel area. The depth colors rescale to the largest increase in each scenario. Read the numeric values when comparing maps. These volumes describe terrain edits, not actual water storage. A level path can still stop under strict downhill D8.

Depth alone cannot identify an error. Check independent evidence such as a mapped lake and outlet, ground surveys, a culvert inventory or a second elevation source. A surveyed culvert under an embankment can point to a missing connection. A known closed lake can justify preservation. If uncertain, retain both scenarios for comparison. The remaining 322 changes have not been individually verified.

## Import limits

[GeoTIFF.js](https://github.com/geotiffjs/geotiff.js) reads a local file up to 8 MiB, at most 1024 rows and 1024 columns. Use one uncompressed grayscale Int16, UInt16 or Float32 band with square north-up PixelIsArea cells, a single tie point and pixel scale. WGS 84 UTM zones 1–60 north or south are accepted in metres. Heights need an explicit metre vertical GeoKey or GDAL band UNITTYPE. Conversion, rotation, overviews, auxiliary masks, sparse blocks and scale or offset corrections are outside this reader. External sidecars are not read. Encode missing samples in the file's GDAL NoData tag.

The view displays the file's own projected coordinates. Do not enter latitude and longitude. The optional sample is embedded by [the local bundle script](../scripts/terrain.cjs) so opening the page from disk needs no server.

## Independent GIS comparison

Run **Elevation → Middle pixel → Fill to grid edges → Resolve flats**. Open **How does pysheds compare here?** at row 129, column 129. This is a fixed comparison for the bundled terrain. The page runs offline. Python is only needed to regenerate the reference results.

### Read the results

The same cells must drain to the same pixel for two watersheds to agree exactly. Overlap here means shared cells divided by all cells in either basin (Jaccard index). The downstream check compares every pixel on the route from the selected point, including its final stop.

| Surface and method | Selected row, column | Different arrows | Different counts | Lens / pysheds basin cells | Shared / union |
| --- | --- | ---: | ---: | ---: | ---: |
| 5 × 5 slope, strict D8 | 5, 5 | 0 | 0 | 25 / 25 | 25 / 25 |
| Same slope with missing center | 5, 5 | 0 | 0 | 24 / 24 | 24 / 24 |
| Original Crater Lake, strict D8 | 14, 244 | 0 | 0 | 6,602 / 6,602 | 6,602 / 6,602 |
| Original, northern point | 175, 172 | 0 | 0 | 77 / 77 | 77 / 77 |
| Original, southern point | 176, 172 | 0 | 0 | 77 / 77 | 77 / 77 |
| Edge fill, strict D8 | 129, 129 | 0 | 0 | 1 / 1 | 1 / 1 |
| Edge fill, each tool resolves flats | 129, 129 | 1,866 | 3,092 | 36 / 38 | 1 / 73 |

Across all 65,536 Crater Lake cells the two independent fills agree in elevation before flat routing. The strict runs also agree on every receiver and count. The raw basin covers 6,602 × 80 × 80 m² = 42.2528 km² within the crop. Its edge warning still matters.

After flat resolution, the center goes northeast to (128, 130) in Lens and east to (129, 130) in pysheds. Both end at (5, 256). Upstream, the two areas are 0.2304 and 0.2432 km². The sole shared pixel is the center, so overlap is 1/73 or 1.37%. A shared final stop can hide a different branch. This example is an artificial fill scenario. It cannot establish a real lake outlet.

Lens uses a decreasing hop count and retains every downhill choice. [pysheds 0.5](https://pypi.org/project/pysheds/0.5/) adds a small gradient before recomputing slopes. The [per-cell report](crater-flat-differences.csv) separates 1,758 choices involving a level move, 108 other changed downhill choices, and 1,623 cells with unchanged receivers but different counts or membership. Categories describe observed differences. They do not identify a correct real-world flow path.

### Same area, different land

In **Elevation**, load Crater Lake, choose **Heights → Run D8** and open **Inspect**. Enter easting 576120 and northing 4750820 in metres (EPSG:32610) and choose **Find pixel**. At row 175, column 172, choose **Export → Basin GeoTIFF**. Focus the map with Tab and press ↓ once to move 80 m south. Export the basin for row 176, column 172 as well.

Each point receives 77 cells (0.4928 km²). The routes meet immediately at row 176, column 173 and follow the same 32 pixels to row 195, column 199. Yet the two upstream masks share **0 of 154 cells**. Neither touches the grid edge. An area check or a shared downstream stop would miss this one-pixel location error.

The table compares Lens with pysheds at **each** location. The zero overlap compares the **two locations** with each other. The [browser driver](../tests/gis-exports.cjs) exports both masks, routes and grid tables for the [independent computation](../tests/gis.py). The pair was selected from the sample for its equal counts. This is a reproducible software check on real terrain, not a held-out observation of a field gauge.

### Reproduce

From the repository root with Node, Chromium for Playwright and Python 3.13 on Windows, run the following. Installation needs network access. The comparison itself works offline. Initial Numba compilation can take several minutes.

```powershell
npm ci
npx playwright install chromium
npm run build
python -m venv private/gis55
private/gis55/Scripts/python.exe -m pip install -r tests/requirements-gis.txt
private/gis55/Scripts/python.exe tests/gis.py
```

The [browser driver](../tests/gis-exports.cjs) downloads actual files in a fresh offline Chromium session. The [comparison](../tests/gis.py) reads the source separately and runs pysheds flowdir, accumulation and catchment. Both use north-first clockwise D8, pixel centers, one contribution per valid pixel including the selected pixel, no stream threshold or snapping, and no forced outward flow. The test converts direction codes to receiver indices and normalizes pit and flat stops. A missing rim protects the original grid edges when pysheds clears its catchment perimeter. Fill runs use grid edges only. The final run uses pysheds resolve_flats with epsilon 0.00001. Protected sinks and arbitrary user rasters have no independent parity claim.

### Export another location

After routing, select a valid pixel and choose **Export**. File names record the surface, routing mode and one-based selection. Save the original terrain separately.

- **Basin GeoTIFF** uses the original UTM grid. Values are 1 inside, 0 outside and 255 for NoData. Open it over the original DEM in a GIS.
- **Grid CSV** lists valid pixels with active heights, receiver coordinates (blank at stops), contributing counts, basin membership and selected pixel. Boundary flags 1, 2 and 3 mean edge, missing neighbor or both anywhere upstream. Flat steps are blank for strict D8, −2 for closed flats, −1 for other terrain, 0 at exits and positive for level crossings.
- **Route GeoJSON** uses Proj4js to transform every downstream pixel center to WGS 84 longitude and latitude in [GeoJSON order](https://www.rfc-editor.org/rfc/rfc7946#section-4). A stop exports as a Point. Longer paths export as a LineString.

Generated files go to the browser download folder during manual use and to the ignored private/gis-results folder during testing. Rasterio checks grid alignment and missing pixels. Pyproj independently checks every exported vertex within 0.0000001 degree on the northern and southern UTM examples. Large CSV or route downloads can briefly occupy the browser while serializing.
