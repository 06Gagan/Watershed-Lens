const assert=require('node:assert/strict');
const fs=require('node:fs/promises');
module.exports=async page=>{
 await page.goto(page.url());
 await page.locator('#classroom > summary').press('Enter');
 const save=page.locator('#savePractice'),reason=page.locator('#practiceReason');
 assert.ok(await save.isDisabled());
 await page.locator('#caseNotes').evaluate(n=>n.value='Private investigation');
 await page.locator('#dropPractice > summary').press('Enter');
 await page.locator('#dropReveal').press('Enter');
 await reason.fill('Slope = drop ÷ distance. <b>√2</b>');
 const text=await page.textContent('#practicePreview');
 assert.match(text,/Revealed/);
 assert.equal(text.match(/Unfinished/g).length,3);
 assert.match(text,/÷ distance\. <b>√2<\/b>/);
 assert.doesNotMatch(text,/Private investigation/);
 const [file]=await Promise.all([page.waitForEvent('download'),save.press('Enter')]);
 assert.equal(file.suggestedFilename(),'watershed-practice.txt');
 assert.equal(await fs.readFile(await file.path(),'utf8'),text);
 for(let i=0;i<3;i++){
  await page.click('#dropNext');
  await page.click('#dropReveal');
 }
 await page.click('#dropNext');
 assert.equal(await reason.inputValue(),'');
 assert.ok(await save.isDisabled());
 await reason.fill('temporary');
 await page.click('#moreTools');
 await page.click('#reset');
 assert.equal(await reason.inputValue(),'');
 assert.ok(await save.isDisabled());
 console.log('PASS practice record preview, download, privacy and reset');
};
