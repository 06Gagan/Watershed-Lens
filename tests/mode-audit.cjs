const assert = require('node:assert/strict');

// Chromium offline check. Axe cannot tell whether keyboard focus is covered or offscreen.
module.exports = async function modeAudit(page) {
  const viewport = page.viewportSize();
  try {
    await page.setViewportSize({width:320,height:740});
    await page.emulateMedia({forcedColors:'active',reducedMotion:'reduce'});
    if (!await page.evaluate(() => !!window.axe))
      await page.addScriptTag({path:require.resolve('axe-core/axe.min.js')});
    assert.ok(await page.evaluate(() => matchMedia('(forced-colors: active)').matches));
    const nav = page.getByRole('navigation',{name:'Workspaces'});
    const enter = name => nav.getByRole('button',{name,exact:true}).press('Enter');
    async function focus(label, selector) {
      const actual = await page.evaluate(selector => {
        const a = document.activeElement, r = a.getBoundingClientRect(), s = getComputedStyle(a);
        const hit = document.elementFromPoint(r.left+r.width/2,r.top+r.height/2);
        return {
          target:a.matches(selector) ? true : a.id || a.tagName,
          visible:a.contains(hit),
          outline:s.outlineStyle !== 'none' && parseFloat(s.outlineWidth)>0
        };
      }, selector);
      assert.deepEqual(actual,{target:true,visible:true,outline:true},label+' focus '+selector);
    }
    for (const [name,entry,first,extra] of [
      ['Learn','#learn','#targets button'],
      ['Analyze','#analyze','#guideLearn'],
      ['Stations','#stationHeading','summary'],
      ['Elevation','#demTitle','#demRun'],
      ['Terrain lab','#labTitle','#lab button',true],
      ['Cases','#teachHeading','#teachSeed',true],
      ['Junction','#junctionTitle','#rainA',true],
      ['Flow queue','#moreTools','#position',true]
    ]) {
      if (extra) await enter('More');
      await enter(name);
      if (name === 'Elevation') await page.waitForSelector('#demInfo:visible');
      await focus(name,entry);
      const issues = await page.evaluate(async () => (await axe.run()).violations.map(v =>
        [v.id,v.nodes.map(n => n.target)]));
      assert.deepEqual(issues,[],name+' in forced colors');
      // Some modes leave focus in the header. Walk past those shortcuts without a mouse.
      for (let i=0; i<6; i++) {
        await page.keyboard.press('Tab');
        if (!await page.evaluate(() => document.activeElement.closest('nav') !== null)) break;
      }
      await focus(name,first);
      const control = await page.evaluateHandle(() => document.activeElement);
      await page.keyboard.press('Tab');
      assert.ok(await control.evaluate(a => document.activeElement !== a && document.activeElement !== document.body),name+' advances');
      await page.keyboard.press('Shift+Tab');
      assert.ok(await control.evaluate(a => document.activeElement === a),name+' returns');
      await control.dispose();
      await focus(name,first);
    }
    console.log('PASS forced colors, axe and two-way keyboard focus in eight workspaces');
  } finally {
    await page.emulateMedia({forcedColors:null,reducedMotion:null});
    if (viewport) await page.setViewportSize(viewport);
  }
};
