"""Run from the project root after build:ui. --write regenerates the comparison."""
import json
import sys
import subprocess
from pathlib import Path
import numpy as np
import rasterio
from rasterio.features import rasterize
from rasterio.warp import transform_geom
from pyproj import Transformer

with rasterio.open("fixtures/blackwood.tif") as ds:
    assert ds.shape == (256, 256) and ds.crs.to_epsg() == 32610
    assert ds.bounds == (735300, 4324500, 748100, 4337300) and ds.read_masks(1).all()
    z = ds.read(1)
    assert np.isfinite(z).all()
    geom = json.loads(Path("fixtures/blackwood.geojson").read_text())["features"][0]["geometry"]
    polygon = transform_geom(4326, ds.crs, geom)
    ref = rasterize([polygon], out_shape=z.shape, transform=ds.transform).ravel().astype(bool)
    east, north = Transformer.from_crs(4326, ds.crs, always_xy=True).transform(-120.162114680634,39.1073850242111)

payload = dict(values=z.ravel().tolist(), point=dict(east=east, north=north))
runs = json.loads(subprocess.check_output(["node","tests/blackwood.cjs"], input=json.dumps(payload).encode()))

def spans(mask):
    return np.flatnonzero(np.diff(np.r_[False,mask,False])).tolist()

assert ref.any() and not ref.reshape(z.shape)[[0,-1]].any() and not ref.reshape(z.shape)[:,[0,-1]].any()
for pair in runs:
    for case in pair:
        mask = np.array(case.pop("mask"), dtype=bool)
        assert mask.sum() == case["count"] and mask[case["i"]]
        case.update(spans=spans(mask), shared=int((mask & ref).sum()), union=int((mask | ref).sum()))
        print(case["i"], case["boundary"], case["count"]*.0025, case["shared"],case["union"],case["shared"]/case["union"])
data = dict(reference=spans(ref), runs=runs)
source = "const BlackwoodData="+json.dumps(data,separators=(",",":"))+";\n"
target = Path("src/ui/elevation/blackwood-data.js")
if "--write" in sys.argv:
    target.write_text(source,encoding="utf8")
else:
    assert target.read_text(encoding="utf8") == source, "Blackwood results changed"
