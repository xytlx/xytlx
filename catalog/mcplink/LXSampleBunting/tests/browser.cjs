'use strict';
const {chromium}=require('playwright');
const {pathToFileURL}=require('node:url');
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
async function main(){
  const [file,channel='chrome']=process.argv.slice(2);
  assert.ok(fs.existsSync(file),'build the standalone page first');
  assert.ok(['chrome','msedge'].includes(channel));
  const b=await chromium.launch({channel,headless:true,timeout:120000});
  try{
    const ctx=await b.newContext({locale:'zh-CN',viewport:{width:1440,height:952}});
    const p=await ctx.newPage(), errors=[],network=[];
    p.setDefaultTimeout(30000);
    p.on('pageerror',e=>errors.push(String(e)));
    p.on('request',r=>{if(/^https?:/.test(r.url()))network.push(r.url())});
    const url=pathToFileURL(path.resolve(file)).href;
    const loc=s=>p.locator(s), click=s=>loc(s).click();
    async function shot(name){
      if(process.env.LXSB_SHOTS) await p.screenshot({path:path.join(process.env.LXSB_SHOTS,name+'.png'),animations:'disabled'});
    }
    async function audit(){
      if(!process.env.AXE_PATH)return;
      await p.evaluate(fs.readFileSync(process.env.AXE_PATH,'utf8'));
      const issues=await p.evaluate(async()=> (await window.axe.run()).violations.map(v=>[v.id,v.nodes.map(n=>n.target)]));
      assert.deepEqual(issues,[]);
    }
    const lang=async l=>assert.equal(await loc('html').getAttribute('lang'),l);
    const status=async s=>loc('#state[data-status="'+s+'"]').waitFor();
    const fit=async()=>assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    await p.goto(url);await lang('en');await fit();await shot('en');await audit();
    const tree=await loc('body').ariaSnapshot();
    assert.match(tree,/heading "Sampling round trip"/);
    assert.match(tree,/button "Run simulation"/);
    await click('#theme');await audit();await shot('dark');await click('#theme');
    assert.equal(await p.evaluate(()=>localStorage.getItem('lxsb.language')),null);
    await click('#run');await status('matched');await shot('action');await audit();
    await click('#request');assert.match(await loc('#json').innerText(),/sampling\/createMessage/);
    await click('#response');assert.match(await loc('#json').innerText(),/assistant/);
    await click('#summary');
    await click('#add');assert.equal(await loc('.message').count(),2);await loc('.remove').last().click();
    const text=' Δ <img src=x onerror=alert(1)> 检查精确回包\n  ';
    await loc('.message').first().fill(text);
    await loc('#reply').fill('已收到 Δ');
    await click('#zh');await lang('zh-CN');assert.equal(await loc('.message').first().inputValue(),text);
    await click('#run');await status('matched');await audit();
    assert.match(await loc('#detail').innerText(),/已收到/);
    await click('#en');await lang('en');await status('matched');
    const dl=p.waitForEvent('download');await click('#save');
    const trace=JSON.parse(fs.readFileSync(await (await dl).path(),'utf8'));
    assert.equal(trace.request.params.messages[0].content.text,text);
    assert.equal(trace.response.result.content.text,'已收到 Δ');
    assert.equal(trace.request.id,trace.response.id);
    await click('#replay');await status('matched');
    await loc('#steps button').first().click();assert.ok(await loc('#detail').isVisible());
    await click('#summary');
    await loc('.message').first().fill('请确认本次采样的观测编号为 B-042。');
    await loc('#reply').fill('已核对观测编号 B-042。');
    await click('#zh');await click('#run');await status('matched');await shot('zh');await click('#en');
    for(const s of ['refused','mismatch','unsupported','timeout']){
      await loc('#scenario').selectOption(s);await click('#run');await status(s);
      if(s==='unsupported')assert.ok(await loc('#request').isDisabled());
      if(s==='mismatch'){await shot('mismatch');await audit()}
      if(s==='timeout'){
        assert.equal(await loc('#stage').getAttribute('data-route'),'cancel');
        assert.equal(await loc('#response').innerText(),'Cancellation JSON');
        await click('#response');assert.match(await loc('#json').innerText(),/notifications\/cancelled/);
      }
    }
    await click('#run');await status('running');
    await click('#zh');await lang('zh-CN');await click('#cancel');
    await click('#en');await status('cancelled');
    await loc('.message').first().fill('  ');await click('#run');await status('invalid');
    await loc('.message').first().fill('restored');await loc('#scenario').selectOption('matched');
    await click('#run');await status('matched');
    await loc('#tokens').focus();await p.keyboard.press('Alt+/');await loc('#query').fill('message');await p.keyboard.press('Enter');
    assert.ok(await loc('.message').first().evaluate(el=>el===document.activeElement));
    await p.keyboard.press('Alt+/');await p.keyboard.press('Escape');
    assert.ok(await loc('.message').first().evaluate(el=>el===document.activeElement));
    await click('#help');await loc('#guide[open]').waitFor();await p.keyboard.press('Escape');
    await click('#reset');await click('#keep');assert.equal(await loc('.message').first().inputValue(),'restored');
    await click('#reset');await click('#replace');assert.notEqual(await loc('.message').first().inputValue(),'restored');
    await click('#zh');await p.reload();await lang('zh-CN');
    for(const width of [1100,840,720]){await p.setViewportSize({width,height:768});await fit()}
    await p.evaluate(()=>localStorage.setItem('lxsb.language','invalid'));await p.reload();await lang('en');await fit();
    await p.setViewportSize({width:1280,height:800});
    await p.evaluate(()=>document.documentElement.style.fontSize='200%');await fit();
    await p.addInitScript(()=>Object.defineProperty(window,'localStorage',{get(){throw Error('denied')}}));
    await p.reload();await lang('en');await click('#zh');await lang('zh-CN');await click('#run');await status('matched');
    assert.deepEqual(errors,[]);assert.deepEqual(network,[]);
    console.log(JSON.stringify({channel,version:b.version(),network,errors,axe:!!process.env.AXE_PATH,passed:true}));
  } finally {await b.close()}
}
main().catch(e=>{console.error(e);process.exitCode=1});
