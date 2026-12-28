const assert=require('node:assert/strict');

module.exports=async function mobileLearn(page){
  const handoff=page.getByRole('button',{name:'Trace E1 in Analyze',exact:true});
  async function transfer(){
    assert.equal(await handoff.count(),1,'Offer the E1 investigation after answering');
    await handoff.press('Enter');
    assert.equal(await page.getAttribute('#compareView','aria-pressed'),'true');
    assert.equal(await page.inputValue('#source'),'20');
    assert.equal(await page.inputValue('#cell'),'20');
    assert.equal(await page.inputValue('#fromGauge'),'16');
    assert.equal(await page.inputValue('#toGauge'),'21');
    assert.match(await page.textContent('#pathInfo'),/E1 → E2/);
    assert.deepEqual(await page.locator('#groups b').allTextContents(),['8','0','2','15']);
    assert.equal(await page.evaluate(()=>document.activeElement.id),'fromGauge');
    const box=await page.locator('#fromGauge').boundingBox();
    assert.ok(box.y>=0 && box.y+box.height<=page.viewportSize().height);
  }
  for(const [width,height] of [[320,740],[360,780],[390,844]]){
    await page.setViewportSize({width,height});
    await page.goto(page.url());
    for(const answer of ['Pine bridge','Both left columns','East to B4','Reed wins','Keep Pine','E2']){
      // Read geometry before Playwright can scroll a button into view.
      const state=await page.evaluate(()=> {
        const box=s=>document.querySelector(s).getBoundingClientRect();
        const buttons=Array.from(document.querySelectorAll('#choices button'),b=>b.getBoundingClientRect());
        return {top:box('#question').top,prompt:box('#prompt').bottom,map:box('#map').top,
          bottom:box('#map').bottom,first:buttons[0].top,last:buttons.at(-1).bottom,
          target:Math.min(...buttons.map(b=>b.height)),width:document.documentElement.scrollWidth};
      });
      assert.ok(state.top>=0 && state.prompt<=state.map && state.bottom<=state.first &&
        state.last<=height && state.width<=width && state.target>=44,
        width+' '+answer+' '+JSON.stringify(state));
      if(answer==='East to B4'||answer==='E2'){
        assert.equal(await handoff.count(),0);
        assert.ok(await page.isHidden('#targets'));
        assert.ok(await page.isHidden('#inspection'));
      }
      await page.getByRole('button',{name:answer,exact:true}).click();
      const feedback=await page.locator('#feedback').boundingBox();
      assert.ok(feedback.y>=0 && feedback.y+feedback.height<=height,'feedback visible after '+answer);
      if(answer!=='E2')await page.getByRole('button',{name:answer==='Keep Pine'?'Finish':'Next challenge →',exact:true}).click();
    }
    await transfer();
    await page.click('#swap');
    assert.deepEqual(await page.locator('#groups b').allTextContents(),['8','2','0','15']);
    assert.equal(await page.inputValue('#source'),'20');
    await page.click('#learn');
    assert.deepEqual(await page.locator('#groups b').allTextContents(),['8','0','2','15']);
    assert.match(await page.innerText('#feedback'),/You got it/);
    console.log('PASS mobile Learn',width,height);
  }
  await page.setViewportSize({width:1100,height:900});
  await page.waitForSelector('#valleys > #lessonMap');
  await page.setViewportSize({width:360,height:780});
  await page.waitForSelector('#lesson > #lessonMap');
  assert.equal(await page.innerText('#question'),'Which gauge includes E1?');
  await page.click('#moreTools');
  await page.click('#toggleQueue');
  await page.waitForSelector('#valleys > #lessonMap');
  await page.click('#moreTools');
  await page.click('#toggleQueue');
  await page.waitForSelector('#lesson > #lessonMap');
  await page.click('#analyze');
  await page.waitForSelector('#valleys > #lessonMap');
  assert.equal(await page.locator('#map').count(),1);

  // Resume an unrelated investigation, then explicitly replace just the trace and pair.
  await page.setViewportSize({width:1100,height:900});
  await page.selectOption('#fromGauge','6');
  await page.selectOption('#toGauge','18');
  await page.selectOption('#source','0');
  await page.click('#inspectView');
  await page.locator('#traceStep').press('End');
  await page.click('#rulesView');
  await page.selectOption('#fact0','required');
  await page.click('#caseTools summary');
  await page.fill('#caseNotes','Keep the field record');
  await page.fill('#ref0','A1 field note');
  await page.click('#learn');
  await page.getByRole('button',{name:'Try again',exact:true}).click();
  assert.equal(await handoff.count(),0);
  await page.getByRole('button',{name:'D2',exact:true}).click();
  await transfer();
  const saved=await page.evaluate(()=>currentSnapshot());
  assert.equal(saved.view.step,0);
  assert.deepEqual(saved.results.path,[20,21]);
  assert.equal(saved.notes,'Keep the field record');
  assert.equal(saved.analysis.facts[0].reference,'A1 field note');
  assert.equal(saved.analysis.facts[0].rule,'required');
  await page.click('#inspectView');
  assert.match(await page.innerText('#traceLabel'),/^E1/);
  await page.click('#learn');
  assert.match(await page.innerText('#feedback'),/Check the path/);
  console.log('PASS E1 handoff, reset, retained evidence and return to Learn');
};
