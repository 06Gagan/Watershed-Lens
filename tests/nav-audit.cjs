const assert=require('node:assert/strict');

module.exports=async function navAudit(page){
  await page.goto(page.url());
  const key=name=>page.keyboard.press(name);
  const activate=id=>page.locator('#'+id).press('Enter');
  const active=()=>page.evaluate(()=>document.activeElement.id);
  const more=page.locator('#moreTools');
  const open=async()=>{
    await activate('moreTools');
    assert.equal(await more.getAttribute('aria-expanded'),'true');
    assert.ok(await page.isVisible('#extraTools'));
  };
  for(const [width,height] of [[320,740],[568,320],[1366,768]]){
    await page.setViewportSize({width,height});
    const before=await page.locator('header').boundingBox();
    await open();
    assert.equal((await page.locator('header').boundingBox()).height,before.height);
    const nav=page.getByRole('navigation',{name:'Workspaces'});
    assert.deepEqual(await nav.locator(':scope > button').evaluateAll(bs=>bs.map(b=>b.firstChild.textContent)),
      ['Learn','Analyze','Stations','Elevation','More']);
    const sizes=await nav.locator('button').evaluateAll(buttons=>buttons.map(b=>{
      const box=b.getBoundingClientRect();
      return box.height>=44&&box.left>=0&&box.right<=innerWidth;
    }));
    assert.ok(sizes.every(Boolean),'Visible navigation at '+width);
    await key('Tab');
    assert.equal(await active(),'openLab');
    await key('Escape');
    assert.equal(await active(),'moreTools');
    assert.ok(await page.isHidden('#extraTools'));
  }

  await open();
  await page.locator('header b').click();
  assert.equal(await more.getAttribute('aria-expanded'),'false');
  await more.press('ArrowDown');
  for(const [arrow,target] of [['ArrowDown','openTeaching'],['End','reset'],['ArrowUp','toggleQueue'],['Home','openLab'],['Escape','moreTools']]){
    await key(arrow);
    assert.equal(await active(),target);
  }
  for(const [id,name] of [['openLab','Terrain lab'],['openTeaching','Cases'],['openJunction','Junction'],['toggleQueue','Flow queue']]){
    await open();
    await activate(id);
    assert.ok(await page.isHidden('#extraTools'));
    assert.equal(await page.innerText('#currentTool'),name);
    assert.equal(await more.getAttribute('aria-describedby'),'currentTool');
  }
  await activate('learn');
  assert.ok(await page.isHidden('#currentTool'));
  assert.equal(await more.getAttribute('aria-describedby'),null);

  for(let i=0;i<2;i++){
    await page.getByRole('button',{name:'Show me',exact:true}).click();
    await page.getByRole('button',{name:'Next challenge →',exact:true}).click();
  }
  for(const [id,keyName] of [['openLab','Escape'],['openTeaching','Enter']]){
    await open();
    await activate(id);
    await page.waitForSelector('#revealDialog');
    await key(keyName);
    await page.waitForSelector('#revealDialog',{state:'hidden'});
    assert.equal(await active(),'moreTools');
    assert.ok(await page.isHidden('#extraTools'));
    assert.ok(await page.isHidden('#inspection'));
  }
  console.log('PASS navigation sizing, workspace context and canceled prediction focus');
};
