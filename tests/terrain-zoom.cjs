// Test the actual GeoTIFF import, canvas and marker without network or private data.
const assert = require('node:assert/strict');

async function checkZoom(page) {
  const {writeArrayBuffer} = await import('geotiff');
  const canvas = page.locator('#demCanvas');
  async function check(row, col, x, y) {
    assert.equal(await page.innerText('#demCell'), 'Row '+row+' · Column '+col);
    const point = await canvas.evaluate(c => {
      const frame = c.getBoundingClientRect();
      const cursor = document.getElementById('demCursor').getBoundingClientRect();
      return [(cursor.x + cursor.width/2 - frame.x)/frame.width,
              (cursor.y + cursor.height/2 - frame.y)/frame.height];
    });
    const zoom = await page.innerText('#demScale');
    for (const [i, expected] of [x,y].entries()) {
      const actual = point[i];
      assert.ok(actual > 0 && actual < 1, zoom+' marker outside canvas at '+point);
      if (expected !== undefined) assert.ok(Math.abs(actual-expected)<0.001,
        zoom+' marker at '+point+' expected '+[x,y]);
    }
  }

  for (const [width,height] of [[5,5],[7,9],[256,256]]) {
    const name = 'slope-'+width+'x'+height+'.tif';
    const data = Float32Array.from({length:width*height},(_,i)=>i);
    const tif = writeArrayBuffer(data,{width,height,ModelPixelScale:[80,80,0],
      ModelTiepoint:[0,0,0,562400,4764780,0],GTModelTypeGeoKey:1,GTRasterTypeGeoKey:1,
      ProjectedCSTypeGeoKey:32610,VerticalUnitsGeoKey:9001});
    await page.setInputFiles('#demFile',{name,mimeType:'image/tiff',buffer:Buffer.from(tif)});
    await page.locator('#demTitle').filter({hasText:name}).waitFor();
    const row = Math.floor(height/2)+1, col = Math.floor(width/2)+1;
    const center = await page.innerText('#demCenter');
    await check(row,col,(col-.5)/width,(row-.5)/height);
    for (const level of [2,4]) {
      await page.click('#demIn');
      assert.equal(await page.innerText('#demScale'),level+'×');
      await check(row,col,.5,.5);
      assert.equal(await page.innerText('#demCenter'),center);
    }
    // Clicking inside a fractional crop must pick the cell under the pointer.
    const crop = await canvas.boundingBox();
    // Aim at the center of the expected cell. Browser clicks round to CSS pixels,
    // which can cross a boundary at 76% when the header changes height.
    const dx=Math.round(width*.26/4),dy=Math.round(height*.26/4);
    const position=width===256?{x:crop.width*(.5+4*dx/width),y:crop.height*(.5+4*dy/height)}
      :{x:crop.width*.76,y:crop.height*.76};
    await canvas.click({position});
    await check(row+dy,col+dx);
    await page.click('#demMiddle');
    await check(row,col,.5,.5);
    if (width===256) {
      await page.click('#demIn');
      assert.equal(await page.innerText('#demScale'),'8×');
      await check(row,col,.5,.5);
      await page.click('#demOut');
    }
    await canvas.press('ArrowRight');
    await check(row,col+1);
    await canvas.press('ArrowDown');
    await check(row+1,col+1);
    await page.click('#demCorner');
    await check(1,1,2/width,2/height);
    // Pick a point away from pixel boundaries in the upper-left viewport.
    const box = await canvas.boundingBox();
    await canvas.click({position:{x:box.width*.68,y:box.height*.68}});
    await check(1+Math.floor(height*.68/4),1+Math.floor(width*.68/4));
    await page.click('#demPeak');
    await check(height,width,1-2/width,1-2/height);
    await page.click('#demOut');
    await page.click('#demOut');
    await check(height,width,1-.5/width,1-.5/height);
  }
  console.log('PASS elevation zoom, cursor, arrow keys and clicks on three grids');
}
module.exports = checkZoom;
