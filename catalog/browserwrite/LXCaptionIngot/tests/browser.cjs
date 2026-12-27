'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
const {chromium}=require('playwright');
const url=pathToFileURL(path.resolve(process.argv[2])).href, channel=process.argv[3]||'chrome';
const out=process.env.SHOTS;
(async()=>{
  const browser=await chromium.launch({channel,headless:true});
  try{
    console.log(channel,browser.version());
    const ctx=await browser.newContext({offline:true,locale:'zh-CN',viewport:{width:1440,height:900}});
    const errors=[];
    await ctx.route(/^https?:/,async r=>{errors.push(r.request().url());await r.abort();});
    const p=await ctx.newPage();
    p.setDefaultTimeout(40000);
    p.on('pageerror',e=>errors.push(e.message));
    const by=id=>p.locator('#'+id);
    const snap=async name=>{if(out) await p.screenshot({path:path.join(out,name+'.png'),fullPage:true});};
    const lang=async value=>assert.equal(await p.locator('html').getAttribute('lang'),value);
    await p.goto(url);
    await lang('en');
    assert.equal(await p.evaluate(()=>localStorage.length),0);
    await snap('en');
    await by('sample').focus();
    await p.keyboard.press('Enter');
    await p.waitForSelector('.frame');
    await by('zh').click();await lang('zh-CN');
    await by('title').fill('湖畔记录');
    await by('folder').fill('素材/湖区');
    await p.locator('.frame input').first().fill('远山与湖面');
    await snap('zh');
    const links=async()=> (await p.locator('.link code').allTextContents()).join('\n\n');
    const original=await links();
    await by('en').focus();await p.keyboard.press('Enter');await lang('en');
    assert.equal(await links(),original);
    assert.equal(await by('title').inputValue(),'湖畔记录');
    assert.equal(await p.locator('.frame input').first().inputValue(),'远山与湖面');
    await by('help').click();
    assert.ok(await by('guide').isVisible());
    await p.keyboard.press('Escape');
    assert.ok(await by('guide').isHidden());
    assert.match(await p.locator('body').ariaSnapshot(),/Image tray/);
    if(process.env.AXE){
      await p.evaluate(fs.readFileSync(process.env.AXE,'utf8'));
      const problems=await p.evaluate(async()=> (await axe.run()).violations.map(v=>[v.id,v.nodes.map(n=>n.target)]));
      assert.deepEqual(problems,[]);console.log('axe clean');
    }
    await by('date').fill('2026-12-24');
    await by('conflicts').locator('summary').click();
    await by('used').fill('湖畔记录-2026-12-24-001.PNG\n湖畔记录-2026-12-24-003.png');
    assert.match(await by('skip').innerText(),/2 existing/);
    assert.match(await links(),/湖畔记录-2026-12-24-002.png/);
    await by('used').fill('x'.repeat(16001));
    assert.ok(await by('save').isDisabled());
    await by('used').fill('湖畔记录-2026-12-24-001.PNG\n湖畔记录-2026-12-24-003.png');
    await by('folder').fill('../escape');
    assert.ok(await by('save').isDisabled());
    assert.ok(await by('copy').isDisabled());
    await by('folder').fill('素材/Day 1');
    await by('start').fill('9999');
    assert.ok(await by('md').isDisabled());
    await by('start').fill('1');
    const download=async id=>{
      const [item]=await Promise.all([p.waitForEvent('download'),by(id).click()]);
      return fs.readFileSync(await item.path());
    };
    const data=await download('save');
    const md=await download('md');
    assert.equal(md.toString(),await links()+'\n');
    const entries=new Map();
    let i=0;
    while(data.readUInt32LE(i)===0x04034b50){
      const size=data.readUInt32LE(i+18), offset=i+30+data.readUInt16LE(i+26);
      entries.set(data.subarray(i+30,offset).toString(),data.subarray(offset,offset+size));
      i=offset+size;
    }
    assert.equal(entries.size,4);
    assert.deepEqual(entries.get('links.md'),md);
    for(const m of md.toString().matchAll(/\]\(([^)]+)\)/g))
      assert.equal(entries.get(decodeURIComponent(m[1])).readUInt32BE(0),0x89504e47);
    if(out)fs.writeFileSync(path.join(out,'output.zip'),data);
    // Exercise the copy handler and fallback without touching the desktop clipboard.
    await p.evaluate(()=>Object.defineProperty(navigator,'clipboard',{configurable:true,value:{
      writeText:async text=>{window.copiedText=text;}
    }}));
    await by('copy').click();
    assert.equal(await p.evaluate(()=>window.copiedText),await links());
    await p.evaluate(()=>Object.defineProperty(navigator,'clipboard',{value:undefined}));
    await by('copy').click();
    assert.equal(await by('manual').inputValue(),await links());
    assert.equal(await by('manual').evaluate(el=>el.selectionEnd), (await links()).length);
    await by('clear').click();
    assert.equal(await p.locator('.frame').count(),3);
    p.once('dialog',d=>d.accept());
    await by('clear').click();
    assert.equal(await p.locator('.frame').count(),0);
    await by('zh').click();
    const reopened=await ctx.newPage();await reopened.goto(url);
    assert.equal(await reopened.locator('html').getAttribute('lang'),'zh-CN');
    await reopened.close();
    await p.evaluate(()=>localStorage.setItem('LXCaptionIngot.language','xyz'));
    await p.reload();await lang('en');
    await p.evaluate(()=>document.dispatchEvent(new ClipboardEvent('paste',{clipboardData:new DataTransfer()})));
    assert.match(await by('status').innerText(),/No image/);
    const bad={name:'looks.png',mimeType:'image/png',buffer:Buffer.from('<svg/>')};
    const png=entries.get('素材/Day 1/湖畔记录-2026-12-24-002.png');
    const ok={name:'same.png',mimeType:'image/png',buffer:png};
    await by('files').setInputFiles(Array(13).fill({...bad,buffer:Buffer.from('x')}));
    assert.match(await by('feedback').innerText(),/12 images/);
    await by('files').setInputFiles([bad]);
    await p.waitForFunction(()=>document.getElementById('status').textContent.includes('valid'));
    assert.equal(await p.locator('.frame').count(),0);
    await by('files').setInputFiles([ok,ok]);
    await p.waitForFunction(()=>document.querySelectorAll('.frame').length===2);
    await by('files').setInputFiles([ok,bad]);
    await p.waitForFunction(()=>document.getElementById('status').textContent.includes('valid'));
    assert.equal(await p.locator('.frame').count(),2);
    await p.evaluate(async()=>{
      const canvas=document.createElement('canvas');canvas.width=120;canvas.height=50;
      const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/jpeg'));
      const dt=new DataTransfer();dt.items.add(new File([blob],'camera.jpg',{type:'image/jpeg'}));
      document.dispatchEvent(new ClipboardEvent('paste',{clipboardData:dt}));
    });
    await p.waitForFunction(()=>document.querySelectorAll('.frame').length===3);
    assert.match(await p.locator('.details').last().innerText(),/120 × 50/);
    await p.evaluate(async()=>{
      const canvas=document.createElement('canvas');
      const blob=await new Promise(resolve=>canvas.toBlob(resolve));
      const dt=new DataTransfer();dt.items.add(new File([blob],'drop.png',{type:'image/png'}));
      document.dispatchEvent(new DragEvent('drop',{dataTransfer:dt}));
    });
    await p.waitForFunction(()=>document.querySelectorAll('.frame').length===4);
    await p.locator('.remove').first().click();assert.equal(await p.locator('.frame').count(),4);
    p.once('dialog',d=>d.accept());await p.locator('.remove').first().click();
    assert.equal(await p.locator('.frame').count(),3);
    await by('title').fill('InternationalConferenceRésumé'.repeat(2));
    for(const id of ['zh','en']){
      await by(id).click();
      for(const width of [960,1280,1440]){
        for(const scale of [1,1.25,2]){
          await p.setViewportSize({width:Math.floor(width/scale),height:Math.floor(900/scale)});
          const overflow=await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1);
          assert.equal(overflow,false,id+' overflow '+width+' / '+scale);
        }
      }
    }
    const blocked=await browser.newContext({offline:true,locale:'zh-CN'});
    await blocked.addInitScript(()=>Object.defineProperty(window,'localStorage',{get(){throw new DOMException('blocked','SecurityError');}}));
    const x=await blocked.newPage();await x.goto(url);
    assert.equal(await x.locator('html').getAttribute('lang'),'en');
    await x.locator('#zh').click();
    assert.equal(await x.locator('html').getAttribute('lang'),'zh-CN');
    await x.locator('#sample').click();await x.waitForSelector('.frame');
    await x.reload();
    assert.equal(await x.locator('html').getAttribute('lang'),'en');
    await blocked.close();
    console.log('Offline sample, ZIP contents, names, paste/drop, rejection, recovery, keyboard, storage and desktop reflow');
    assert.deepEqual(errors,[]);
    console.log('PASS',channel);
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
