// Run directly against the checkout or supply an isolated lesson entry file.
const assert = require('node:assert/strict');
const {pathToFileURL} = require('node:url');
const {chromium} = require('playwright');

async function review(browser) {
  const page = await browser.newPage({viewport:{width:360,height:780}});
  page.setDefaultTimeout(3500);
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('requestfailed', request => errors.push('Failed request ' + request.url()));
  const entry = pathToFileURL(process.argv[2] || require.resolve('../index.html'));
  const files = new Set([entry.href, new URL('assets/d8.js',entry).href]);
  page.on('request', request => {
    if (!files.has(request.url())) errors.push('Unexpected resource ' + request.url());
  });
  await page.context().setOffline(true);
  await page.goto(entry.href);
  assert.deepEqual(errors,[]);
  await page.addScriptTag({path:require.resolve('axe-core/axe.min.js')});
  const key = name => page.keyboard.press(name);
  const active = () => page.evaluate(() => document.activeElement.id);
  async function press(name) {
    await page.getByRole('button',{name,exact:true}).focus();
    await key('Enter');
  }
  async function audit(label) {
    const violations = await page.evaluate(async () => (await axe.run()).violations.map(v => v.id));
    assert.deepEqual(violations, [], label);
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), label);
    console.log('PASS',label);
  }

  await audit('Learn');
  await press('Analyze');
  await page.locator('#traceStep').focus();
  for (const id of ['A1','A2','B2','C2','D2','E2']) {
    assert.equal((await page.textContent('#traceLabel')).split(' ')[0],id);
    if (id !== 'E2') await key('ArrowRight');
  }
  await press('Back to A1');
  await page.locator('#targets [tabindex="0"]').focus();
  await key('ArrowRight');
  assert.equal(await page.inputValue('#cell'),'7');
  await key('Space');
  assert.equal(await page.inputValue('#cell'),'8');
  await key('ArrowLeft');
  await key('Enter');
  for (const layer of ['Elevation','Count','Arrows']) {
    await page.selectOption('#layer',layer);
    assert.match(await page.textContent('#equation'),/B3 → B4/);
  }
  await page.setViewportSize({width:640,height:850});
  await page.evaluate(() => document.body.style.zoom='2');
  await audit('Inspect at 200% CSS zoom');
  await page.evaluate(() => document.body.style.zoom='1');
  await page.setViewportSize({width:320,height:740});
  await press('Outlets');
  const totals = () => page.locator('#groups b').allTextContents();
  assert.deepEqual(await totals(), ['10','0','0','15']);
  await press('Radius 2');
  assert.deepEqual(await totals(), ['0','10','15','0']);
  await audit('Outlets');
  await press('Inspect');
  await press('Learn');
  for (let i=0;i<2;i++) {
    await press('Show me');
    await press('Next challenge →');
    assert.equal(await active(),'question');
  }
  await press('Analyze');
  await press('Learn');
  assert.equal(await page.isVisible('#equation'),false);
  assert.equal(await page.textContent('#equation'),'');
  await audit('B3 prediction');
  for (const choice of ['East to B4','Reed wins','Keep Pine']) {
    await press(choice);
    await press(choice==='Keep Pine'?'Finish':'Next challenge →');
  }
  assert.equal(await page.isVisible('#comparison'),false);
  await press('D2');
  assert.match(await page.textContent('#feedback'),/Check the path/);
  await press('Try again');
  assert.equal(await page.textContent('#feedback'),'');
  await press('E2');
  assert.deepEqual(await totals(), ['8','0','2','15']);
  assert.match(await page.textContent('#feedback'),/You got it/);
  await audit('E1 comparison');
  await press('Try Junction');
  await audit('Junction');
  for (const [id,value] of Object.entries({rainA:'B3',rainB:'B2',rainBoth:'D2',reason:'paths'}))
    await page.selectOption('#'+id,value);
  await page.fill('#routeAnswer','A2 Z9');
  await press('Check answers');
  assert.equal(await page.isVisible('#result'),false);
  await page.fill('#routeAnswer','A2 A3 B3');
  await press('Check answers');
  assert.match(await page.textContent('#result'),/First try · 5/);
  await press('Flow queue');
  await press('Totals');
  await press('Back');
  await press('Next cell');
  assert.equal(await active(),'position');
  await key('Home');
  await press('Next cell');
  await press('Back');
  assert.equal(await active(),'position');
  await audit('Queue');
  await press('Junction');
  assert.equal(await page.inputValue('#routeAnswer'),'');
  assert.equal(await page.isVisible('#result'),false);
  await press('Start over');
  assert.equal(await active(),'question');
  assert.deepEqual(errors,[]);
}

(async () => {
  const browser = await chromium.launch();
  try { await review(browser); } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode=1; });
