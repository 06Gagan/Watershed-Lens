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
ADJACENT = {"north": (175, 172), "south": (176, 172)}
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
    if case == "filled":
        # Compare both first steps on the synthetic relief used by pysheds.
        y, x = point[0]-1, point[1]-1
        assert heights[y,x] == heights[y-1,x+1] == heights[y,x+1]
        ne = (routed[y,x]-routed[y-1,x+1])/np.sqrt(2)
        east = routed[y,x]-routed[y,x+1]
        print("Flat control, artificial drops per pixel NE and E", float(ne), float(east))
        assert east > 0 and east >= ne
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


def compare_angles(z, affine, crs):
    vf = ViewFinder(affine=affine, shape=z.shape, crs=crs, nodata=-9999.)
    model = Grid(viewfinder=vf)
    dem = Raster(z.astype(float), viewfinder=vf)
    expected = np.asarray(model.flowdir(dem, routing="dinf"))[1:-1, 1:-1]
    angles = np.array(json.loads((OUT / "raw-angles.json").read_text())).reshape(z.shape)
    actual = angles[1:-1, 1:-1]
    assert np.isfinite(expected).all()
    assert np.array_equal(actual < 0, expected < 0)
    moving = expected >= 0
    diff = np.abs(actual[moving] - expected[moving])
    error = np.minimum(diff, 2*np.pi - diff)
    print("D-infinity interior", moving.sum(), "directions,", (~moving).sum(),
          "stops, discrepancies", (error > 1e-10).sum(), "max radians", error.max(), flush=True)
    # Lens keeps a tied D8 edge first. pysheds visits facets from east.
    # Accept different angles only after proving both maximize the same slope.
    rows = []
    for r, c in np.argwhere(moving)[error > 1e-10] + 1:
        ring = [float(z[r+dy,c+dx]) for dy,dx in OFFSETS]
        center = float(z[r,c])
        candidates = []
        for side in range(0,8,2):
            for turn in (-1,1):
                diag = (side + turn) % 8
                u, v = center-ring[side], ring[side]-ring[diag]
                angle = np.clip(np.arctan2(v,u), 0, np.pi/4)
                score = (u+v)**2 if angle == np.pi/4 else 2*u*u if angle == 0 else 2*(u*u+v*v)
                if u*np.cos(angle) + v*np.sin(angle) > 0:
                    candidates.append((score, ((2-side)*np.pi/4-turn*angle) % (2*np.pi)))
        maximum = max(score for score, _ in candidates)
        winners = [a for score,a in candidates if score == maximum]
        lens, gis = actual[r-1,c-1], expected[r-1,c-1]
        for chosen in (lens, gis):
            assert any(abs(a-chosen)<1e-10 for a in winners), (r,c,chosen,winners)
        rows.append([r+1,c+1,round(np.degrees(lens),6),round(np.degrees(gis),6),"equal maximum slope"])
    with (OUT / "dinf-differences.csv").open("w", newline="") as report:
        writer = csv.writer(report)
        writer.writerow(["row","column","lens_degrees","pysheds_degrees","reason"])
        writer.writerows(rows)
    assert len(rows) == 75
    print("Verified equal-slope alternatives", len(rows))


def compare_shares(name, z, valid, affine, crs):
    """Independent vectorized slopes, then height-ordered propagation without a queue."""
    height, width = z.shape
    point = (193, 199) if name == "raw" else (5, 5)
    target = (point[0]-1)*width + point[1]-1
    h = np.where(valid, z.astype(float), np.inf)
    padded = np.pad(h, 1, constant_values=np.inf)
    neighbors = np.stack([padded[1+y:1+y+height, 1+x:1+x+width] for y,x in OFFSETS])
    with np.errstate(invalid="ignore"):
        drops = np.where(valid, np.maximum(h-neighbors, 0), 0)
    slopes = drops / np.hypot(*np.array(OFFSETS).T)[:,None,None]
    edges = np.eye(8)[slopes.argmax(axis=0)].transpose(2,0,1)
    edges[:,slopes.max(axis=0)==0] = 0
    inf = edges.copy()
    best = np.max(drops**2 / np.array([1,2]*4)[:,None,None], axis=0)
    for k in range(8):
        side, diagonal = (k,k+1) if k%2==0 else ((k+1)%8,k)
        along = drops[side]
        across = drops[diagonal]-along
        score = along**2 + across**2
        win = (across>0)&(across<along)&(score>best)
        part = np.arctan2(across[win],along[win])*4/np.pi
        inf[:,win] = 0
        inf[side,win],inf[diagonal,win] = 1-part,part
        best[win] = score[win]
    with (OUT / (name+"-comparison.csv")).open() as table:
        rows = list(csv.DictReader(table))
    assert [r["model"] for r in rows] == ["mfd-p1","mfd-p2","mfd-p4","d8","dinf"]
    order = np.argsort(h.ravel())
    offsets = np.array([y*width+x for y,x in OFFSETS])
    for row in rows:
        model = row["model"]
        if model.startswith("mfd"):
            weights = slopes**int(model[-1])
            weights /= np.where(weights.sum(axis=0)>0,weights.sum(axis=0),1)
        else:
            weights = edges if model=="d8" else inf
        w = weights.reshape(8,-1)
        # All paths in the same elevation group are independent.
        shares = np.zeros(z.size)
        shares[target] = 1
        for i in order:
            if i == target:
                continue
            for d in range(8):
                if w[d,i]:
                    shares[i] += w[d,i]*shares[i+offsets[d]]
        with rasterio.open(OUT / (name+"-"+model+".tif")) as ds:
            assert ds.transform == affine and ds.crs == crs and ds.nodata == -1
            assert ds.dtypes == ("float32",) and ds.shape == z.shape
            saved = ds.read(1)
            assert np.array_equal(saved == -1, ~valid)
            np.testing.assert_allclose(saved[valid], shares[valid.ravel()], rtol=1e-6, atol=1e-12)
        assert (int(row["target_row"]),int(row["target_col"])) == point
        assert int(row["reachable"]) == np.count_nonzero(shares)
        assert int(row["inputs"]) == valid.sum()
        np.testing.assert_allclose(float(row["terminal_total"]),valid.sum(),rtol=1e-9)
        np.testing.assert_allclose(float(row["equivalent_cells"]),shares.sum(),rtol=1e-9)
        np.testing.assert_allclose(float(row["area_m2"]),shares.sum()*abs(affine.determinant),rtol=1e-9)
        print(name, model, "share grid and area verified", shares.sum(), flush=True)


def compare(name, point):
    with rasterio.open(OUT / (name+".tif") if name in ("slope","gap") else SAMPLE) as ds:
        z, valid, affine, crs = ds.read(1), ds.read_masks(1) != 0, ds.transform, ds.crs
    if name == "raw":
        compare_angles(z, affine, crs)
    if name in ("raw", "gap"):
        compare_shares(name, z, valid, affine, crs)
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
        shared_path = set(other[1:])
        join = next(j for j in path[1:] if j in shared_path)
        assert (cell(join),path.index(join),other.index(join)) == ("r125c134",5,5)
        print("First shared downstream cell", cell(join), "after", path.index(join), other.index(join), "steps")
        assert not np.any((basin & catch).ravel()[np.arange(z.size) != index])
        assert (OUT / "filled-differences.csv").read_text() == Path("docs/crater-flat-differences.csv").read_text()
    return basin, path


def compare_investigations():
    """Rebuild the searches from fixed inputs without using the reported picks."""
    with rasterio.open(SAMPLE) as ds:
        z, valid, affine, crs = ds.read(1), ds.read_masks(1) != 0, ds.transform, ds.crs
    _, nxt, acc, _ = reference(z, valid, affine, crs, "raw", POINTS["raw"])
    to_grid = Transformer.from_crs(4326, crs, always_xy=True)
    row, col = np.indices(z.shape)
    x, y = affine * (col+.5, row+.5)
    area = acc * abs(affine.determinant) / 1e6
    for name, lon, lat, station in [
        ("dutton", -122.168380555556, 42.8908722222222, "USGS-425327122100600"),
        ("example", -122.050825, 42.900270, None),
    ]:
        report = json.loads((OUT / f"{name}-report.json").read_text(encoding="utf-8"))
        assert report["stationId"] == station
        assert report["radiusM"] == 300 and report["minAreaKm2"] == 1
        east, north = to_grid.transform(lon, lat)
        np.testing.assert_allclose([report["point"][k] for k in ("east", "north")],
                                   [east, north], atol=.001, rtol=0)
        # Scan every center, independently of the app's bounded search window.
        distance = np.hypot(x-east, y-north)
        ids = np.flatnonzero(valid & (area >= 1) & (distance <= 300)).tolist()
        assert len(ids) == (7 if station else 10)
        assert not np.any(valid & (area >= 1) & (distance <= 100))
        assert sorted(c["index"] for c in report["candidates"]) == ids
        assert report["total"] == len(ids)
        for candidate in report["candidates"]:
            i = candidate["index"]
            assert candidate["cells"] == acc.flat[i]
            np.testing.assert_allclose(candidate["areaKm2"], area.flat[i], atol=1e-10, rtol=0)
            np.testing.assert_allclose(candidate["distanceM"], distance.flat[i], atol=.001, rtol=0)
        nearest = min(ids, key=lambda i: (distance.flat[i], -acc.flat[i], i))
        largest = min(ids, key=lambda i: (-acc.flat[i], distance.flat[i], i))
        assert report["nearest"] == nearest and report["largest"] == largest
        # The USGS record supplies no area. Only the synthetic case uses 4.2 km² ±1%.
        remaining = ids if station else [i for i in ids if 4.158 <= area.flat[i] <= 4.242]
        winner = -1 if station else remaining[0]
        assert len(remaining) == (7 if station else 1)
        assert report["survivors"] == len(remaining) and report["winner"] == winner
        masks = {}
        for i in {nearest, largest, winner} - {-1}:
            r, c = divmod(i, z.shape[1])
            _, _, _, mask = reference(z, valid, affine, crs, "raw", (r+1, c+1))
            actual = np.fromfile(OUT / f"basin-{i}.bin", dtype=np.uint8).reshape(z.shape)
            np.testing.assert_array_equal(actual, mask)
            assert mask.sum() == acc.flat[i]
            masks[i] = mask
        shared = int((masks[nearest] & masks[largest]).sum())
        union = int((masks[nearest] | masks[largest]).sum())
        assert (shared, union) == (report["overlap"]["shared"], report["overlap"]["union"])
        if station:
            assert (shared, union) == (728, 732)
        else:
            assert (shared, union) == (0, 1414) and winner not in (nearest, largest)
            # Contrary evidence: a drop starting on the largest stream misses the match.
            assert winner in trace(nxt, nearest) and winner not in trace(nxt, largest)
            assert masks[winner].flat[nearest] and not masks[winner].flat[largest]
        print(name, "verified centers", len(ids), "nearest distance (m)", distance.flat[nearest],
              "shared/union", shared, union, "evidence pick", winner, flush=True)


def compare_trials():
    with rasterio.open(SAMPLE) as ds:
        affine, crs = ds.transform, ds.crs
        _, _, _, baseline = reference(ds.read(1), ds.read_masks(1) != 0, affine, crs, "raw", (196, 67))
    for error in (0, 1):
        summary = json.loads((OUT / f"mc-{error}.json").read_text(encoding="utf-8"))
        assert summary["target"] == 49986 and summary["originalCells"] == baseline.sum()
        assert summary["errorM"] == error and summary["trials"] == 24
        with rasterio.open(OUT / f"mc-{error}.tif") as ds:
            assert ds.transform == affine and ds.crs == crs and ds.nodata == -1
            freq = ds.read(1).astype(float)
        assert np.all((freq >= 0) & (freq <= 1)) and freq.flat[49986] == 1
        hits = np.rint(freq * 24)
        np.testing.assert_allclose(hits, freq * 24, atol=1e-6, rtol=0)
        assert hits.sum() == sum(summary["counts"])
        assert np.count_nonzero((hits > 0) & (hits < 24)) == summary["sometimes"]
        if error == 0:
            np.testing.assert_array_equal(freq, baseline)
        print("Verified Monte Carlo raster and counts, error", error, flush=True)


def compare_adjacent():
    # The individual comparisons above establish exact agreement with pysheds.
    # Contrast the two sites to catch a one-cell shift even when area matches.
    north, first = compare("north", ADJACENT["north"])
    south, second = compare("south", ADJACENT["south"])
    assert north.sum() == south.sum() == 77
    for mask in (north, south):
        assert not mask[[0,-1],:].any() and not mask[:,[0,-1]].any()
    assert first[1:] == second[1:] and len(first) == 33
    assert divmod(first[1], north.shape[1]) == (175,172)  # one-based r176c173
    shared, union = int((north & south).sum()), int((north | south).sum())
    assert (shared, union) == (0, 154)
    print("Adjacent basins: equal area, intersection/union", shared, union,
          "shared path after first step", len(first)-1, flush=True)


if __name__ == "__main__":
    if not __debug__ or version("pysheds") != "0.5":
        raise RuntimeError("Use pysheds 0.5 with Python assertions enabled.")
    OUT.mkdir(parents=True, exist_ok=True)
    fixture("slope")
    fixture("gap")
    subprocess.run(["node", "tests/gis-exports.cjs", str(OUT), *sys.argv[1:]], check=True)
    for case, outlet in POINTS.items():
        compare(case, outlet)
    compare_adjacent()
    compare_investigations()
    compare_trials()
