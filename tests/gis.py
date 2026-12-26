"""Compare offline browser downloads with pysheds on the same pixel grids."""
import csv
import json
import os
import subprocess
import sys
from importlib.metadata import version
from pathlib import Path

os.environ.setdefault("NUMBA_NUM_THREADS", "2")
import numpy as np
import rasterio
from pyproj import Transformer
from pysheds.grid import Grid
from pysheds.sview import Raster, ViewFinder

OUT = Path("private/gis-results")
SAMPLE = Path("fixtures/crater-lake.tif")
# One-based fixed pour points, independent of any future change in the UI peak.
POINTS = {"slope": (5, 5), "gap": (5, 5), "raw": (14, 244),
          "control": (129, 129), "filled": (129, 129)}
CODES = (64, 128, 1, 2, 4, 8, 16, 32)
OFFSETS = ((-1,0),(-1,1),(0,1),(1,1),(1,0),(1,-1),(0,-1),(-1,-1))


def fixture(name):
    r, c = np.indices((5, 5))
    z = (80 - 11*r - 3*c).astype("float32")
    if name == "gap":
        z[2, 2] = -9999
    with rasterio.open(OUT / (name+".tif"), "w", driver="GTiff", width=5, height=5,
                       count=1, dtype=z.dtype, nodata=-9999, crs="EPSG:32755",
                       transform=rasterio.transform.from_origin(500000, 5000000, 80, 80)) as ds:
        ds.write(z, 1)
        ds.set_band_unit(1, "m")


def reference(z, valid, transform, crs, case, point):
    vf = ViewFinder(affine=transform, shape=z.shape, crs=crs, nodata=-9999.)
    dem = Raster(z.astype(float), viewfinder=vf)
    grid = Grid(viewfinder=vf)
    if case in ("control", "filled"):
        dem = grid.fill_depressions(dem)
    heights = np.array(dem)
    routed = grid.resolve_flats(dem, eps=1e-5) if case=="filled" else dem
    directions = np.array(grid.flowdir(routed, dirmap=CODES, nodata_out=0))
    # catchment clears the outer rim. Give it a disposable rim of missing cells.
    padded = np.pad(directions, 1)
    vf = ViewFinder(affine=transform * rasterio.Affine.translation(-1, -1),
                    shape=padded.shape, crs=crs, nodata=0)
    grid = Grid(viewfinder=vf)
    acc = grid.accumulation(Raster(padded.copy(), viewfinder=vf), dirmap=CODES)
    basin = grid.catchment(point[1], point[0], Raster(padded.copy(), viewfinder=vf),
                           xytype="index", dirmap=CODES)
    receiver = np.full(z.shape, -1)
    idx = np.arange(z.size).reshape(z.shape)
    for code, (dr, dc) in zip(CODES, OFFSETS):
        use = directions == code
        receiver[use] = idx[use] + dr*z.shape[1] + dc
    assert np.all(directions[valid] != 0)
    return heights, receiver, np.asarray(acc)[1:-1,1:-1], np.asarray(basin)[1:-1,1:-1].astype(bool)


def trace(nxt, start):
    path = []
    while start >= 0:
        assert len(path) < nxt.size
        path.append(int(start))
        start = nxt.flat[start]
    return path


def compare(name, point):
    with rasterio.open(SAMPLE if name in ("raw","control","filled") else OUT / (name+".tif")) as ds:
        z, valid, affine, crs = ds.read(1), ds.read_masks(1) != 0, ds.transform, ds.crs
    w = z.shape[1]
    index = (point[0]-1)*w + point[1]-1
    def read(ext):
        return OUT / (name+"-lens."+ext)
    with rasterio.open(read("tif")) as ds:
        assert ds.transform == affine and ds.crs == crs and ds.nodata == 255 and ds.shape == z.shape
        mask = ds.read(1)
        assert np.array_equal(mask == 255, ~valid)
        basin = mask == 1
    nxt, counts = np.full(z.shape, -1), np.zeros(z.shape, dtype=int)
    heights = np.full(z.shape, np.nan)
    with read("csv").open() as table:
        for row in csv.DictReader(table):
            p = int(row["row"])-1, int(row["column"])-1
            assert valid[p] and counts[p] == 0 and mask[p] == int(row["in_basin"])
            assert int(row["selected"]) == (p[0]*w+p[1] == index)
            heights[p], counts[p] = float(row["height_m"]), int(row["cells"])
            if row["next_row"]:
                nxt[p] = (int(row["next_row"])-1)*w + int(row["next_column"])-1
    assert np.array_equal(counts > 0, valid)
    assert counts.flat[index] == basin.sum()
    feature = json.loads(read("geojson").read_text())
    path = trace(nxt, index)
    to_lonlat = Transformer.from_crs(crs, 4326, always_xy=True)
    coords = [to_lonlat.transform(*(affine*(j%w+.5,j//w+.5))) for j in path]
    geom = feature["geometry"]
    assert geom["type"] == ("Point" if len(path)==1 else "LineString")
    np.testing.assert_allclose(geom["coordinates"], coords[0] if len(path)==1 else coords, atol=1e-7, rtol=0)
    assert feature["properties"]["area_m2"] == basin.sum()*abs(affine.determinant)

    ref_z, ref, acc, catch = reference(z, valid, affine, crs, name, point)
    assert catch.sum() == acc.flat[index]
    dz, arrows, areas = (heights != ref_z)&valid, (nxt != ref)&valid, (counts != acc)&valid
    diff = dz | arrows | areas | (catch != basin)
    def cell(j):
        return "stop" if j < 0 else f"r{j//w+1}c{j%w+1}"
    with (OUT / (name+"-differences.csv")).open("w", newline="") as report:
        writer = csv.writer(report)
        writer.writerow(["row","col","lens_m","gis_m","lens_next","gis_next","lens_count","gis_count","lens_basin","gis_basin","diagnosis"])
        for i in np.flatnonzero(diff):
            reason = "surface differs" if dz.flat[i] else "different contributing paths"
            if arrows.flat[i] and not dz.flat[i]:
                level = any(j>=0 and heights.flat[j]==heights.flat[i] for j in [nxt.flat[i],ref.flat[i]])
                reason = "level routing differs" if level else "downhill choice differs after flat resolution"
            writer.writerow([i//w+1,i%w+1,heights.flat[i],ref_z.flat[i],cell(nxt.flat[i]),cell(ref.flat[i]),
                             counts.flat[i],int(acc.flat[i]),int(basin.flat[i]),int(catch.flat[i]),reason])
    other = trace(ref, index)
    common = int((basin & catch).sum())
    union = int((basin | catch).sum())
    print(name, "height/arrow/count differences", dz.sum(), arrows.sum(), areas.sum(),
          "basins", basin.sum(), catch.sum(), "intersection/union", common, union,
          "same path", path==other, "stops", cell(path[-1]), cell(other[-1]), flush=True)
    assert not dz.any()
    if name != "filled":
        assert not diff.any() and path == other
    else:
        assert (arrows.sum(), areas.sum(), basin.sum(), catch.sum(), common, union) == (1866,3092,36,38,1,73)
        assert (cell(path[1]),cell(other[1])) == ("r128c130","r129c130")
        assert cell(path[-1]) == cell(other[-1]) == "r5c256"
        assert (OUT / "filled-differences.csv").read_text() == Path("docs/crater-flat-differences.csv").read_text()


if __name__ == "__main__":
    if not __debug__ or version("pysheds") != "0.5":
        raise RuntimeError("Use pysheds 0.5 with Python assertions enabled.")
    OUT.mkdir(parents=True, exist_ok=True)
    fixture("slope")
    fixture("gap")
    subprocess.run(["node", "tests/gis-exports.cjs", str(OUT), *sys.argv[1:]], check=True)
    for case, outlet in POINTS.items():
        compare(case, outlet)
