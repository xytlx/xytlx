'use strict';
const {chromium} = require('playwright');
const {pathToFileURL} = require('node:url');
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const [file,channel] = process.argv.slice(2);
const url = pathToFileURL(file).href;
const qa = process.env.LX_Q;
async function test() {
  assert.ok(fs.existsSync(file),'Missing offline workbench');
  const browser = await chromium.launch({channel,headless:true});
  console.log(channel,browser.version());
  try {
    const ctx = await browser.newContext({offline:true,locale:'zh-CN',viewport:{width:1440,height:900}});
    const page = await ctx.newPage();
    const errors=[];
    page.setDefaultTimeout(14000);
    page.on('pageerror',e=>errors.push(e.message));
    page.on('request',r=>{if(/^https?:/.test(r.url()))errors.push(r.url())});
    const at=id=>page.locator('#'+id);
    const click=id=>at(id).click();
    const val=id=>at(id).inputValue();
    const lang=()=>page.locator('html').getAttribute('lang');
    const shot=async name=>{ if(qa && channel==='chrome')await page.screenshot({path:path.join(qa,name+'.png')}); };
    const check=async()=>{
      const overflow=await page.evaluate(()=>[...document.querySelectorAll('button:not([hidden]),h1,h2,label')].filter(el=>el.clientWidth&&el.scrollWidth>el.clientWidth+2).map(el=>el.outerHTML.slice(0,85)));
      assert.deepEqual(overflow,[]);
      assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'viewport overflow');
    };
    const axe=async()=>{
      if(!process.env.LX_AXE)return;
      await page.addScriptTag({path:process.env.LX_AXE});
      const results=await page.evaluate(async()=> (await axe.run()).violations.map(v=>[v.id,v.nodes.slice(0,2).map(n=>[n.target,n.failureSummary])]));
      assert.deepEqual(results,[]);
    };
    await page.goto(url);
    assert.match(await page.title(),/LXColumnIlex/);
    assert.equal(await lang(),'en');
    assert.ok((await val('output')).split('\n').length>=5);
    await check();
    assert.ok(await page.evaluate(()=>document.querySelector('#save').getBoundingClientRect().bottom<=innerHeight && document.documentElement.scrollHeight<=innerHeight+1),'The full toolbar must be visible on first launch');
    await shot('en');await axe();
    const original=await val('output');
    await click('zh');assert.equal(await lang(),'zh-CN');
    assert.equal(await val('output'),original);
    await page.reload();assert.equal(await lang(),'zh-CN');
    await click('en'); await click('install');
    assert.match(await at('guide').innerText(),/Load unpacked/);
    await page.keyboard.press('Escape');
    await click('paste'); await click('apply');
    assert.ok(await at('problem').innerText());
    const raw='A\t东🌿\r\nB\t西e\u0301\r\nC';
    await at('entry').fill(raw);await click('apply');
    const box=await at('surface').boundingBox();
    async function drag(x,y,u,v){
      await page.mouse.move(box.x+(x-.5)*10,box.y+(y-.5)*30);
      await page.mouse.down();await page.mouse.move(box.x+(u-.5)*10,box.y+(v-.5)*30,{steps:6});await page.mouse.up();
    }
    await drag(6,3,5,1);
    assert.equal(await val('output'),'东\n西\n  ');
    await page.keyboard.press('Shift+ArrowLeft');
    assert.equal(await val('output'),' 东\n 西\n   ');
    await page.keyboard.press('ArrowRight');
    assert.equal(await val('output'),'东');
    await drag(5,1,8,3);
    const expected='东🌿\n西e\u0301 \n    ';
    assert.equal(await val('output'),expected);
    await click('zh');assert.equal(await val('output'),expected);
    await click('copy');
    await page.waitForFunction(()=>document.querySelector('#notice').textContent.includes('已复制'));
    await click('paste');await at('entry').focus();await page.keyboard.press('Control+v');
    assert.equal(await val('entry'),expected);
    await page.keyboard.press('Escape');
    const save=page.waitForEvent('download');await click('save');
    const data=await save;assert.equal(fs.readFileSync(await data.path(),'utf8'),expected);
    await at('tab').selectOption('8');assert.notEqual(await val('output'),expected);
    await at('tab').selectOption('4');assert.equal(await val('output'),expected);
    await click('sample');await click('keep');assert.equal(await val('output'),expected);
    const upload=async buffer=>at('file').setInputFiles({name:'weather.log',mimeType:'text/plain',buffer});
    for(const input of [Buffer.from([0xff,0xfe]),Buffer.from('X\0Y'),Buffer.alloc(0),Buffer.alloc(1048577,65)]){
      await upload(input);
      await page.waitForFunction(()=>document.querySelector('#notice').dataset.kind==='error');
      assert.equal(await val('output'),expected);
    }
    await upload(Buffer.from('ab\tcd\r\nxx\tbb'));
    await click('replace');assert.equal(await val('output'),'ab  cd\nxx  bb');
    await click('sample');await click('replace');
    await at('tab').selectOption('4');
    await at('surface').scrollIntoViewIfNeeded();
    await page.mouse.move(1,1);
    await page.evaluate(()=>document.activeElement.blur());
    await check();
    const sampleRows=['南湾','东岬','西岛','北岸','南港','长堤','月湾','东礁','灯塔','河口','海湾','沙洲','石滩','西港','南岸'];
    const report=['记录时间    测站      观测项目        采样值       单位     接收状态',
      ...sampleRows.map((name,i)=>'08:'+String(10+i)+':00    '+name+'      '+['海水温度','平均风速','海面气压','有效波高','相对湿度'][i%5]+'        '+['16.7',' 8.3','1007','1.54','  68'][i%5]+'         '+['°C  ','m/s ','hPa ','m   ','%   '][i%5]+'     '+(i%6?'已接收':'待复核'))].join('\r\n');
    await at('file').setInputFiles({name:'近岸观测示例.log',mimeType:'text/plain',buffer:Buffer.from(report)});
    await page.waitForFunction(()=>document.querySelector('#name').textContent==='近岸观测示例.log');
    const bounds=async(id,n)=>{await at(id).fill(String(n));await at(id).press('Tab')};
    await bounds('y',2);await bounds('v',12);await bounds('x',13);await bounds('u',14);
    assert.equal(await val('output'),sampleRows.slice(0,11).map(s=>s[0]).join('\n'));
    await bounds('u',16);
    assert.equal(await val('output'),sampleRows.slice(0,11).join('\n'));
    await click('editor');assert.equal(await val('entry'),report.replaceAll('\r\n','\n'));await page.keyboard.press('Escape');
    await page.evaluate(()=>document.activeElement.blur());
    await page.mouse.move(1,1);
    await check();await shot('zh');await axe();
    await click('sample');await click('replace');
    const tree=await page.locator('body').ariaSnapshot();
    assert.match(tree,/LXColumnIlex/);assert.match(tree,/复制选区/);
    for (const [width,zoom] of [[960,1],[1280,1.25],[1440,2],[1280,1],[960,2]]) {
      await page.setViewportSize({width,height:900});
      await page.evaluate(z=>document.documentElement.style.zoom=z,zoom);
      for(const l of ['en','zh']){
        console.log('layout',width,zoom,l);await click(l);await check();
        await at('grid').scrollIntoViewIfNeeded();
        const rect=await at('surface').boundingBox();
        await page.mouse.click(rect.x+15*zoom,rect.y+15*zoom);
        assert.equal(await val('output'),'T');
        await at('grid').focus();await page.keyboard.press('Home');
        await page.keyboard.press('Shift+ArrowRight');
        assert.equal((await val('output')).length,2);
        await click('help');assert.ok(await at('guide').isVisible());await page.keyboard.press('Escape');
      }
    }
    await page.evaluate(()=>document.documentElement.style.zoom=1);
    await page.setViewportSize({width:1280,height:800});
    await upload(Buffer.from('0123456789'.repeat(25)+'\n'+'hello\n'.repeat(470)+'last'));
    await page.waitForFunction(()=>document.querySelector('#name').textContent==='weather.log');
    assert.ok(await page.evaluate(()=>document.querySelector('#grid').scrollHeight>10000&&document.documentElement.scrollHeight<=innerHeight+1));
    await at('grid').focus();await page.keyboard.press('Control+End');await page.keyboard.press('Home');
    assert.equal(await val('output'),'l');
    await page.keyboard.press('Control+Home');await page.keyboard.press('End');
    assert.equal(await val('output'),'9');
    await page.evaluate(()=>localStorage.setItem('LXColumnIlex.lang','zz'));
    await page.reload();assert.equal(await lang(),'en');
    await page.addInitScript(()=>{Object.defineProperty(window,'localStorage',{get(){throw Error('disabled')}});
      Object.defineProperty(navigator,'clipboard',{value:{writeText:async()=>{throw Error('blocked')}}});});
    await page.reload();assert.equal(await lang(),'en');await click('zh');
    assert.equal(await lang(),'zh-CN');await click('copy');
    await page.waitForFunction(()=>document.activeElement.id==='output');
    assert.equal(await at('output').evaluate(e=>e.selectionEnd), (await val('output')).length);
    await page.reload();assert.equal(await lang(),'en');
    await click('sample');
    assert.ok(await val('output'));
    assert.deepEqual(errors,[]);
    console.log('PASS offline, sample, drag, keyboard, copy/paste, TXT, file recovery, locales, blocked APIs, desktop widths and CSS zoom',process.env.LX_AXE?'with axe':'');
  } finally { await browser.close(); }
}
test().catch(e=>{console.error(e);process.exitCode=1;});
