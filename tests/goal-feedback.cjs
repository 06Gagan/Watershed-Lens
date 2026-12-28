const assert=require('node:assert/strict');

module.exports=async function goalFeedback(page){
  await page.reload();
  await page.click('#openElevation');
  await page.waitForSelector('#demCanvas');
  await page.click('#taskChallenge');
  await page.click('#scenarioDemo');
  const feedback=page.locator('#scenarioFeedback');
  async function play(grading){
    await page.selectOption('#scenarioGrade',grading);
    await page.click('#scenarioPlay');
    await page.locator('#scenarioBoard button').nth(17).press('Enter'); // D3
  }
  async function check(delta,accepted,message){
    await page.selectOption('#scenarioDelta',delta);
    assert.equal(await feedback.textContent(),'');
    assert.equal(await feedback.getAttribute('data-pass'),null);
    await page.click('#scenarioApply');
    assert.equal(await feedback.getAttribute('data-pass'),String(accepted));
    const color=await feedback.evaluate(el=>getComputedStyle(el).backgroundColor);
    assert.equal(color,accepted?'rgb(229, 242, 235)':'rgb(255, 242, 217)',await feedback.innerText());
    assert.match(await feedback.innerText(),message);
  }
  await play('minimum');
  await check('-1',false,/Goal missed.*E5.*E4/);
  await check('-3',false,/Goal reached.*smaller edit is required/);
  await check('-2',true,/Accepted.*minimum/);
  await page.click('#scenarioEdit');
  await play('reach');
  await check('-3',true,/Accepted.*smaller/);
  await check('-1',false,/Goal missed/);
  console.log('PASS Crater Lake feedback text, rendered colors, resets and both grading modes');
};
