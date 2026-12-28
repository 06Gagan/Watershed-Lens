const assert=require('node:assert/strict');

module.exports=async function learningPath(page){
  await require('./depth.cjs')(page);
  await require('./practice.cjs')(page);
  await require('./worksheet.cjs')(page);
  await require('./handoff.cjs')(page);
  await require('./investigate.cjs')(page);

  // Exercise all three expansions together, including back-navigation on phones.
  await page.setViewportSize({width:320,height:740});
  await page.goto(page.url());
  await page.click('#dropPractice > summary');
  await page.click('#classroom > summary');
  await page.click('#inspection > summary');
  await page.click('#codeDepth');
  const checkAccessibility=page.context().browser().browserType().name()==='chromium';
  if(checkAccessibility)await page.addScriptTag({path:require.resolve('axe-core/axe.min.js')});
  async function audit(){
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    if(checkAccessibility){
      const issues=await page.evaluate(async()=> (await axe.run()).violations.map(v=>[v.id,v.nodes.map(n=>n.target)]));
      assert.deepEqual(issues,[]);
    }
  }
  await audit();
  await page.click('#analyze');
  await page.click('#investigationGuide > summary');
  await page.selectOption('#investigationChoice','largest');
  await audit();
  await page.click('#learn');
  for(let i=0;i<2;i++){
    await page.getByRole('button',{name:'Show me',exact:true}).click();
    await page.getByRole('button',{name:'Next challenge →',exact:true}).click();
  }
  assert.ok(await page.isHidden('#slopePanel'));
  assert.equal(await page.locator('#slopeBars > div').count(),0);
  assert.equal(await page.textContent('#slopeRule'),'');
  assert.ok(await page.isHidden('#investigationGuide'));
  console.log('PASS combined learning panels, mobile layout and protected B3 prediction');
};
