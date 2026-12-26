const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');
async function snapshot(page,file) {
  if(process.env.PRISM_SHOTS) {
    await page.mouse.move(1,1);
    await page.screenshot({path:path.join(process.env.PRISM_SHOTS,file+'.png'),animations:'disabled'});
  }
}
async function audit(page) {
  const file=process.env.AXE_PATH || process.env.AXE_JS;
  if(!file) return;
  await page.evaluate(fs.readFileSync(file,'utf8'));
  const results=await page.evaluate(async()=>{
    const result=await window.axe.run(document);
    return result.violations.map(v=>[v.id,v.nodes.map(n=>n.target+': '+n.failureSummary).slice(0,3)]);
  });
  assert.deepEqual(results,[]);
  console.log('axe',await page.evaluate(()=>window.axe.version),'zero violations');
}
async function fits(page) {
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1 &&
    [...document.querySelectorAll('button,select,article,aside,nav')].every(el=>!el.clientWidth||el.scrollWidth<=el.clientWidth+2)),true,'layout overflow');
}
module.exports={snapshot,audit,fits};
