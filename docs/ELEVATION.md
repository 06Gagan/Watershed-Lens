# Elevation grid · Crater Lake, Oregon

The [National Park Service lake report](https://irma.nps.gov/DataStore/FileSource/Get/2224301?filename=IRMA2224301.pdf) describes a caldera about 10 km across without a surface outlet. The 20.48 km square sample surrounds the lake and rim. Do not infer that all depressions in an elevation model are errors, or that the surrounding slopes drain into the lake.

## Provenance

The [sample](../fixtures/crater-lake.tif) derives from the [USGS 3D Elevation Program](https://www.usgs.gov/3d-elevation-program), available without use restrictions. This [image service request](https://elevation.nationalmap.gov/arcgis/rest/services/3DEPElevation/ImageServer/exportImage?bbox=562400,4744300,582880,4764780&bboxSR=32610&imageSR=32610&size=256,256&format=tiff&pixelType=F32&interpolation=RSP_BilinearInterpolation&renderingRule=%7B%22rasterFunction%22%3A%22None%22%7D&f=image) selects unshaded elevations, bilinear interpolation, a 256 × 256 output and WGS 84 / UTM zone 10N (EPSG 32610). The 80 m spacing is the requested output resolution. The live mosaic can change. Lens bundles the checked bytes for offline use.

The source TIFF had no band unit tag. Based on the [service's elevation units](https://www.arcgis.com/home/item.html?id=3b6deb8d13a74b898b4364be458c08c6), the curated file sets the band unit to metres. It uses uncompressed Float32 strips, declares −9999 as NoData and preserves the original transform and all 65,536 samples. The source mask was valid everywhere. No elevations were filled, removed or routed. A vertical datum is not inferred.

| File | SHA-256 |
| --- | --- |
| Service output | `b595f9bdb2c2f5e249d9b2cacfa1844a4badef9ee252990e155c2c34171f1bb0` |
| Bundled TIFF | `e0a3f87b2ed4b3d81a5b8e77bcde21b76484b63d0b5583c890507ddb9ecbca65` |

## GIS checks

Rasterio 1.5.2 with GDAL 3.12.2 read bounds of 562400–582880 m east and 4744300–4764780 m north. The following one-based display locations use pixel centers. Elevations are rounded for display.

| Row, column | East (m) | North (m) | Elevation (m) |
| --- | ---: | ---: | ---: |
| 1, 1 | 562440 | 4764740 | 1683.463 |
| 129, 129 | 572680 | 4754500 | 1880.510 |
| 151, 224 | 580280 | 4752740 | 2714.419 |
| 256, 256 | 582840 | 4744340 | 1639.348 |

For zero-based row r and column c, the center is (west + (c + 0.5) × spacing, north − (r + 0.5) × spacing). The west and north edges belong to the grid. East and south are excluded. The model tests round-trip every center. As a crop check, the eight-connected component at or below 2000 m containing the middle pixel spans rows 73–179 and columns 71–190. This is a threshold check, not a delineated catchment.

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

### Local benchmark

Run `npm run benchmark:terrain` after building. These are example timings from offline Chromium 145.0.7632.6 on Windows, with Node 24.12.0 for memory checks. Larger squares repeat the sample as a computational load. They have no geographic interpretation.

| Grid | Median worker compute | Median launch through result | Worker arrays | Peak Node process RSS |
| --- | ---: | ---: | ---: | ---: |
| 256 × 256 | 11.4 ms | 17.4 ms | 1.1875 MiB | 65.1 MiB |
| 512 × 512 | 34.5 ms | 40.4 ms | 4.75 MiB | 69.5 MiB |
| 1024 × 1024 | 97.4 ms | 105.0 ms | 19 MiB | 89.3 MiB |

Timing uses five fresh browser workers per size and excludes file decoding and painting. Cancellation was checked at each size, including a simulated late reply. The cancel call returned in at most 0.1 ms in this run. This measures the request only, not operating system cleanup.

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
| Edge fill, strict D8 | 129, 129 | 0 | 0 | 1 / 1 | 1 / 1 |
| Edge fill, each tool resolves flats | 129, 129 | 1,866 | 3,092 | 36 / 38 | 1 / 73 |

Across all 65,536 Crater Lake cells the two independent fills agree in elevation before flat routing. The strict runs also agree on every receiver and count. The raw basin covers 6,602 × 80 × 80 m² = 42.2528 km² within the crop. Its edge warning still matters.

After flat resolution, the center goes northeast to (128, 130) in Lens and east to (129, 130) in pysheds. Both end at (5, 256). Upstream, the two areas are 0.2304 and 0.2432 km². The sole shared pixel is the center, so overlap is 1/73 or 1.37%. A shared final stop can hide a different branch. This example is an artificial fill scenario. It cannot establish a real lake outlet.

Lens uses a decreasing hop count and retains every downhill choice. [pysheds 0.5](https://pypi.org/project/pysheds/0.5/) adds a small gradient before recomputing slopes. The [per-cell report](crater-flat-differences.csv) separates 1,758 choices involving a level move, 108 other changed downhill choices, and 1,623 cells with unchanged receivers but different counts or membership. Categories describe observed differences. They do not identify a correct real-world flow path.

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

After routing, select a valid pixel and open **Export this pixel’s watershed**. File names record the surface, routing mode and one-based selection. Save the original terrain separately.

- **Basin GeoTIFF** uses the original UTM grid. Values are 1 inside, 0 outside and 255 for NoData. Open it over the original DEM in a GIS.
- **Grid CSV** lists valid pixels with active heights, receiver coordinates (blank at stops), contributing counts, basin membership and selected pixel. Boundary flags 1, 2 and 3 mean edge, missing neighbor or both anywhere upstream. Flat steps are blank for strict D8, −2 for closed flats, −1 for other terrain, 0 at exits and positive for level crossings.
- **Route GeoJSON** uses Proj4js to transform every downstream pixel center to WGS 84 longitude and latitude in [GeoJSON order](https://www.rfc-editor.org/rfc/rfc7946#section-4). A stop exports as a Point. Longer paths export as a LineString.

Generated files go to the browser download folder during manual use and to the ignored private/gis-results folder during testing. Rasterio checks grid alignment and missing pixels. Pyproj independently checks every exported vertex within 0.0000001 degree on the northern and southern UTM examples. Large CSV or route downloads can briefly occupy the browser while serializing.
