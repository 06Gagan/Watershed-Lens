const assert=require('node:assert/strict');

module.exports=async function keyboardFocus(page){
  const landscape={width:568,height:320};
  async function activate(id){
    for(let i=0;i<50;i++){
      if(await page.evaluate(()=>document.activeElement.id)===id){
        await page.keyboard.press('Enter');
        return;
      }
      await page.keyboard.press('Tab');
    }
    assert.fail('Tab did not reach '+id);
  }
  async function visible(id){
    // Measuring the active element directly avoids locator actions that scroll it into view.
    const box=await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>{
      const el=document.activeElement;
      const {left,top,right,bottom}=el.getBoundingClientRect();
      resolve({id:el.id,left,top,right,bottom,width:innerWidth,height:innerHeight,
        keyboard:el.matches(':focus-visible')});
    })));
    assert.equal(box.id,id);
    assert.ok(box.keyboard && box.left>=0 && box.top>=0 && box.right<=box.width &&
      box.bottom<=box.height && box.bottom>box.top && box.right>box.left,JSON.stringify(box));
  }
  await page.setViewportSize(landscape);
  await page.reload();
  await activate('analyze');
  await activate('compareView');
  await visible('fromGauge');
  for(const [key,id] of [['Tab','swap'],['Tab','toGauge'],['Shift+Tab','swap'],['Shift+Tab','fromGauge']]){
    await page.keyboard.press(key);
    await visible(id);
  }
  await page.setViewportSize({width:360,height:780});
  await visible('fromGauge');
  await page.setViewportSize(landscape);
  await visible('fromGauge');
  await activate('rulesView');
  await visible('pin');
  await page.reload();
  await activate('analyze');
  await activate('guideRules');
  await activate('guideApply');
  await visible('pin');
  console.log('PASS keyboard focus in Compare, Rules and B2 demo handoff');
};
