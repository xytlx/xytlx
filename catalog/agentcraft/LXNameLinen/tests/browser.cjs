'use strict';
// Run in a temporary profile. The clipboard sink keeps tests off your OS clipboard.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
const url=pathToFileURL(path.resolve(process.argv[2] || 'LXNameLinen.html')).href;
const channel=process.argv[3] || 'msedge';
const screenshots=process.env.LINEN_SHOTS;
const axe=process.env.LINEN_AXE;
const source='Please draft a short invitation for the spring exhibition.\n\nRin Vale will host the opening. Send the final text to rin@example.test and call +1 202-555-0125 if the date changes.\n\nUse the notes in /home/rin/Show/brief.txt. Keep the sign-off from Rin Vale.';
const zhText='请把这份交接记录整理成一封简短的邮件。\n\n顾小满负责校对第二版样稿。请把修改意见发到 proof@example.test，紧急事项请拨打 010-55550123。\n\n资料在 /home/proof/样稿/第二版 中。请保留顾小满的署名。';
async function main(){
  const browser=await chromium.launch({channel,headless:true});
  const failures=[];
  try{
    console.log(channel,browser.version());
    const ctx=await browser.newContext({offline:true,locale:'zh-CN',viewport:{width:1440,height:900}});
    ctx.on('request',r=>{if(/^https?:/.test(r.url())) failures.push('network');});
    await ctx.addInitScript(()=>{
      Object.defineProperty(navigator,'clipboard',{value:{writeText:async t=>{
        if(window.deny) throw Error('denied');
        window.sink=t;
      }}});
    });
    const p=await ctx.newPage();
    p.setDefaultTimeout(4500);
    p.on('pageerror',e=>{failures.push(e.message);console.error(e.message);});
    const el=s=>p.locator(s);
    const click=s=>el(s).click();
    const fill=(s,v)=>el(s).fill(v);
    const txt=s=>el(s).textContent();
    const lang=()=>el('html').getAttribute('lang');
    const snap=async name=>{
      if(screenshots) await p.screenshot({path:path.join(screenshots,name+'.png'),animations:'disabled'});
    };
    async function audit(label) {
      if(!axe) return;
      if(!await p.evaluate(()=>!!window.axe)) await p.addScriptTag({content:fs.readFileSync(axe,'utf8')});
      const violations=await p.evaluate(async()=> (await axe.run()).violations.map(v=>[v.id,v.nodes.slice(0,3).map(n=>[n.target,n.failureSummary])]));
      if(violations.length) {console.error(label,JSON.stringify(violations));failures.push(label);}
      else console.log('axe clean',label);
    }
    async function layout() {
      for(const [w,z] of [[1440,1],[1280,1],[960,1],[1280,1.25],[1440,2],[960,2]]){
        await p.setViewportSize({width:w,height:900});
        await p.evaluate(s=>document.documentElement.style.zoom=s,z);
        const overflow=await p.evaluate(()=>document.documentElement.scrollWidth>window.innerWidth+1 ||
          [...document.querySelectorAll('button:not(.hit),h1,h2')].some(b=>b.offsetWidth>0 && b.scrollWidth>b.clientWidth+2));
        assert.equal(overflow,false,'layout '+w+' zoom '+z);
        await el('#zh').focus();
        await el('#en').focus();
      }
      await p.evaluate(()=>document.documentElement.style.zoom='1');
      await p.setViewportSize({width:1440,height:900});
    }
    await p.goto(url);
    assert.equal(await lang(),'en');
    assert.ok(await el('#original .hit').count()>=5);
    assert.equal(await p.evaluate(()=>localStorage.length),0);
    await snap('en'); await audit('example'); await layout();
    await click('#sample');
    await click('#edit'); await click('#back');
    assert.ok(await el('#fiction').isVisible(),'return to labeled example');
    await click('#new');
    await click('#review');
    await el('#error').waitFor(); assert.ok((await txt('#error')).trim());
    await fill('#input','a'.repeat(50001)); await click('#review');
    await el('#error').waitFor(); assert.match(await txt('#error'),/50,000/);
    await fill('#input','<img src=x onerror=alert(1)>');
    await click('#review'); await el('#original').waitFor(); assert.equal(await el('#original img').count(),0);
    assert.ok(await el('#copy').isDisabled());
    await click('#edit'); await fill('#input',source); await fill('#terms','Rin Vale');
    await click('#zh'); assert.equal(await lang(),'zh-CN'); assert.equal(await el('#input').inputValue(),source);
    await click('#en'); await snap('editor'); await audit('editor'); await layout();
    await el('#review').press('Enter');
    await el('#original .hit').first().waitFor();
    assert.equal(await el('#original .hit').count(),5);
    await click('#original .hit:nth-of-type(2)');
    assert.equal(await txt('#masked .hit.current'),'[EMAIL_02]');
    await click('#masked .hit:nth-of-type(3)');
    assert.match(await txt('#original .hit.current'),/202/);
    await click('#next'); await click('#prev'); await click('#toggle');
    assert.match(await txt('#masked'),/202/);
    await click('#copy'); await click('#cancel');
    assert.equal(await p.evaluate(()=>window.sink),undefined);
    await click('#copy'); await click('#confirm');
    assert.equal(await p.evaluate(()=>window.sink),await txt('#masked'));
    await click('#toggle'); await click('#copy');
    const safe=await txt('#masked');
    assert.doesNotMatch(safe,/Rin Vale|rin@|202|\/home/);
    assert.equal(await p.evaluate(()=>window.sink),safe);
    await audit('review');
    await click('#restore');
    await fill('#reply',safe+' [NAME_999]');
    await click('#reveal');
    assert.equal(await txt('#restored'),source+' [NAME_999]');
    assert.equal(await p.evaluate(()=>window.sink),safe);
    await fill('#reply','[NAME_02] will host the spring exhibition. Please RSVP to [EMAIL_02] or call [PHONE_02] with any questions.');
    await click('#reveal');
    assert.ok((await txt('#restored')).includes('Rin Vale will host the spring exhibition.'));
    await snap('action'); await audit('reply');
    await fill('#reply','[NAME_999]'); await click('#reveal');
    assert.equal(await txt('#restored'),'');
    assert.ok((await txt('#replyError')).length>0);
    await p.keyboard.press('Escape');
    await click('#edit'); await fill('#input','unsaved draft'); await click('#back');
    await click('#cancel'); assert.equal(await el('#input').inputValue(),'unsaved draft');
    await click('#back'); await click('#confirm');
    await click('#new'); await click('#cancel');
    assert.equal(await txt('#masked'),safe);
    await p.evaluate(()=>window.deny=true);
    await click('#copy'); await el('#manual').waitFor();
    assert.equal(await el('#manual').inputValue(),safe);
    await p.keyboard.press('Escape');
    await click('#new'); await click('#confirm');
    await el('#file').setInputFiles({name:'demo.txt',mimeType:'text/plain',buffer:Buffer.from([0xff])});
    await el('#error').waitFor();
    await el('#file').setInputFiles({name:'draft.txt',mimeType:'text/plain',buffer:Buffer.from(zhText)});
    await p.waitForFunction(()=>document.querySelector('#input').value.includes('交接'));
    await fill('#terms','顾小满');
    await el('#zh').focus(); await p.keyboard.press('Space');
    await click('#review');
    await el('#masked .hit').first().waitFor();
    await el('#original .hit').last().press('Enter');
    assert.equal(await lang(),'zh-CN');
    await snap('zh'); await audit('Chinese'); await layout();
    await click('#en'); await click('#zh');
    assert.equal(await txt('#original'),zhText);
    await click('#help'); await audit('guide'); await p.keyboard.press('Escape');
    await p.reload();
    assert.equal(await lang(),'zh-CN');
    assert.doesNotMatch(await txt('#original'),/顾小满/);
    assert.deepEqual(await p.evaluate(()=>Object.values(localStorage)),['zh-CN']);
    await p.evaluate(()=>localStorage.setItem(localStorage.key(0),'bad'));
    await p.reload(); assert.equal(await lang(),'en');
    await p.addInitScript(()=>{Storage.prototype.setItem=()=>{throw Error('write blocked');};});
    await p.reload(); await click('#zh'); assert.equal(await lang(),'zh-CN');
    await p.reload(); assert.equal(await lang(),'en');
    await p.addInitScript(()=>Object.defineProperty(window,'localStorage',{get(){throw Error('blocked');}}));
    await p.reload(); await click('#zh'); assert.equal(await lang(),'zh-CN');
    await p.reload(); assert.equal(await lang(),'en');
    assert.deepEqual(failures,[]);
    console.log('PASS offline, sample, editor, recovery, review, copy payload, restore, localization, keyboard and zoom');
  } finally {await browser.close();}
}
main().catch(e=>{console.error(e);process.exitCode=1;});
