'use strict';
const {chromium}=require('playwright');
const fs=require('node:fs');
const path=require('node:path');
const os=require('node:os');
const {pathToFileURL}=require('node:url');
const a=require('node:assert/strict');
const [html,channel='msedge']=process.argv.slice(2);
const url=pathToFileURL(path.resolve(html)).href;
const images=process.env.SEDGE_SHOTS;
const axe=process.env.SEDGE_AXE;
const errors=[],network=[];
const log=console.log;
async function main(){
  a.ok(fs.existsSync(html),'Build the offline workspace first');
  const browser=await chromium.launch({channel,headless:true,args:['--disable-background-networking','--disable-extensions']});
  try {
    log(os.type(),os.release(),channel,browser.version(),process.version);
    const context=await browser.newContext({offline:true,locale:'zh-CN',viewport:{width:1440,height:940}});
    context.setDefaultTimeout(6000);
    await context.route(/^https?:/,route=>{network.push(route.request().resourceType());return route.abort();});
    const page=await context.newPage();
    page.on('pageerror',e=>errors.push(e.message));
    const el=s=>page.locator(s), click=s=>el(s).click();
    const button=x=>click('[data-do="'+x+'"]');
    const count=async n=>a.equal(await el('.record').count(),n);
    const lang=async l=>a.equal(await el('html').getAttribute('lang'),l);
    async function shot(name){
      if(images)await page.screenshot({path:path.join(images,name+'.png'),animations:'disabled'});
    }
    async function audit(label){
      if(!axe)return;
      if(!await page.evaluate(()=>!!window.axe))await page.evaluate(fs.readFileSync(axe,'utf8'));
      const result=await page.evaluate(async()=> (await window.axe.run()).violations.map(v=>[v.id,v.nodes.slice(0,3).map(n=>[n.target,n.failureSummary])]));
      log(label,'axe',JSON.stringify(result));
      if(result.length)errors.push([label,result]);
    }
    async function download(action){
      await button('export');
      const [dl]=await Promise.all([page.waitForEvent('download'),button(action)]);
      const data=fs.readFileSync(await dl.path(),'utf8');
      return data;
    }
    await page.goto(url);await lang('en');await count(5);
    a.equal(await page.evaluate(()=>localStorage.length),0);
    a.match(await el('body').ariaSnapshot(),/heading "Review ledger"/);
    await shot('en');await audit('start');
    await el('#zh').focus();await page.keyboard.press('Enter');await lang('zh-CN');
    await page.reload();await lang('zh-CN');await click('#en');await lang('en');
    await button('merge');await click('input[name=target][value="d1"]');
    await button('apply');await count(4);
    a.equal(await el('.proof').count(),3);
    await button('plan');await shot('action');await audit('plan');
    await page.keyboard.press('Escape');
    await el('[data-do=split]').first().click();await count(5);
    await button('exclude');a.equal(await el('.record.selected .decision').innerText(),'Excluded');
    await button('undo');await count(5);
    await button('undo');await count(4);
    await button('undo');await count(5);
    await el('.record').nth(1).click();await button('keep');
    await click('#zh');a.match(await el('.record.selected').innerText(),/已保留/);
    await audit('Chinese');
    const json=JSON.parse(await download('json'));
    a.equal(json.report.distinct,5);
    a.match(await download('md'),/复核清单/);
    await click('#en');await button('rules');
    await el('#coverage').fill('6');await el('#distinct').fill('5');await button('apply');
    a.match(await el('#plan').innerText(),/Both targets/);
    await button('sample');await button('cancel');
    a.match(await el('#plan').innerText(),/Both targets/);
    await button('sample');await button('apply');
    await button('overlap');await count(2);await button('all');await count(5);
    await el('.round').first().click();await count(3);await el('.round').first().click();await count(5);
    await el('#search').fill('none_here');await count(0);await click('#zh');a.equal(await el('#search').inputValue(),'none_here');
    await click('#en');await el('#search').fill('');
    await button('import');
    await el('#payload').fill('{');
    await button('apply');a.match(await el('#problem').innerText(),/JSON/);
    await click('#dlgZh');a.equal(await el('#payload').inputValue(),'{');await click('#dlgEn');
    const file='src/'+'x'.repeat(112)+'.js';
    const s={files:[file,'校验.md'],rounds:[]};
    await el('#payload').fill(JSON.stringify(s));await button('apply');await count(0);
    await button('append');await button('template');
    a.equal(JSON.parse(await el('#payload').inputValue()).reviewed[0],file);
    const custom={name:'自定义',reviewed:[file],findings:[
      {id:'X',file,start:12,end:12,severity:'high',rule:'Layout',summary:'<img src=x onerror=alert(1)>',evidence:'示例 \n  abc'}]};
    await el('#payload').fill(JSON.stringify(custom));await button('apply');await count(1);
    a.equal(await el('.record img').count(),0);
    a.match(await el('.record').innerText(),/<img/);
    await button('import');await el('#payload').fill('{}');await button('apply');
    a.match(await el('#problem').innerText(),/Invalid/);await button('cancel');await count(1);
    const metrics=await context.newCDPSession(page);
    for(const [w,h,z] of [[960,800,1],[1280,860,1],[1440,940,1],[1280,900,1.25],[1280,900,2]]){
      await page.setViewportSize({width:Math.floor(w/z),height:Math.floor(h/z)});
      await metrics.send('Emulation.setDeviceMetricsOverride',{
        width:Math.floor(w/z),height:Math.floor(h/z),deviceScaleFactor:z,mobile:false
      });
      a.equal(await page.evaluate(()=>window.devicePixelRatio),z);
      for(const id of ['zh','en']){
        await click('#'+id);
        const bad=await page.evaluate(()=>Array.from(document.querySelectorAll('html,.record,aside,.proof,header,main,button'))
          .filter(e=>e.clientWidth>0&&e.scrollWidth>e.clientWidth+2).map(e=>e.className||e.tagName));
        a.deepEqual(bad,[],w+' at '+z+' '+id+' overflow');
      }
      log('desktop CSS viewport',w,h,z);
    }
    await metrics.send('Emulation.clearDeviceMetricsOverride');
    await metrics.detach();
    const own=JSON.parse(await download('json'));
    a.deepEqual(own.session.rounds[0],custom);
    await button('import');
    await el('#picker').setInputFiles({name:'return.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(json))});
    await page.waitForFunction(()=>document.querySelector('#payload').value.includes('a1'));
    await button('apply');
    if(await el('[data-do=apply]').isVisible())await button('apply');
    await count(5);
    a.deepEqual(JSON.parse(await download('json')).report,json.report);
    await page.setViewportSize({width:1440,height:940});
    await button('new');
    await el('#inventory').fill('src/notes.js\nsrc/calendar.js\nsrc/layout.js\nsrc/toolbar.js');
    await click('#dlgZh');a.match(await el('#inventory').inputValue(),/notes.js/);
    await button('apply');
    if(await el('[data-do=apply]').isVisible())await button('apply');
    await count(0);
    await button('append');await button('manual');
    await el('#roundName').fill('草稿编辑');
    await el('[name=reviewed]').nth(1).check();
    await button('moreFinding');
    a.equal(await el('[name=file]').inputValue(),'1');
    await el('[name=file]').selectOption('0');
    await el('[name=summary]').fill('切换标签后未保存的内容消失');
    await el('[name=evidence]').fill('编辑一条笔记，切换到预览，再返回编辑页。文字恢复到上次保存的版本。');
    await el('[name=rule]').fill('DRAFT');
    await el('[name=start]').fill('18');await el('[name=end]').fill('22');
    await el('[name=severity]').selectOption('high');
    await click('#dlgEn');await click('#dlgZh');
    a.match(await el('[name=evidence]').inputValue(),/笔记/);
    await button('moreFinding');await el('[data-do=removeFinding]').last().click();
    await audit('entry');
    await button('apply');await count(1);
    await button('new');await el('#inventory').fill('unrelated.js');await button('apply');
    await button('back');a.equal(await el('#inventory').inputValue(),'unrelated.js');
    await button('back');await count(1);
    const entered=JSON.parse(await download('raw'));
    a.equal(entered.rounds[0].reviewed.length,2);
    a.equal(entered.rounds[0].findings[0].start,18);
    await button('append');await button('manual');
    await el('[name=reviewed]').nth(2).check();await button('apply');
    await button('append');await button('manual');
    await el('[name=reviewed]').nth(3).check();await button('apply');
    a.match(await el('#plan').innerText(),/均已达到/);
    await download('json');
    const fixture=require('../web/sample.json');
    const labels=['首轮通读','状态切换','日期与边界'];
    const samples=[
      ['切换标签后未保存的笔记消失','输入一段文字，切换到预览再返回编辑页。笔记回到了上次保存的内容。'],
      ['周报合计仍包含已隐藏的条目','隐藏周五的记录后，底部总计仍然加上了周五的工时。'],
      ['撤销操作后光标跳到第一行','在第八行撤销编辑，内容恢复，光标却跳到第一行。'],
      ['切换标签后未保存的笔记消失','第二轮在两个标签之间往返，仍可复现。只有上次保存后输入的内容丢失。'],
      ['切换标签时草稿缓冲区被清空','保存之前重建草稿，原有内容丢失。'],
      ['周报合计仍包含已隐藏的条目','当前四条记录合计 26 小时，页脚却显示 32 小时。'],
      ['本地午夜的月份标签仍按 UTC 显示','在东部时区六月第一天的凌晨，月份标签仍然是五月。']
    ];
    let position=0;
    fixture.rounds.forEach((r,i)=>{
      r.name=labels[i];r.findings.forEach(f=>{[f.summary,f.evidence]=samples[position++];});
    });
    fixture.rounds.push({name:'导出与打印',reviewed:fixture.files.slice(-2),findings:[]});
    fixture.goals.distinct=4;
    fixture.decisions.push({ids:['d1'],status:'exclude'});
    await button('import');
    await el('#payload').fill(JSON.stringify(fixture));await button('apply');
    await el('.record').first().click();await button('keep');
    await click('#en');await click('#zh');
    a.match(await el('#plan').innerText(),/均已达到/);
    await shot('zh');await audit('custom');
    await download('json');
    await click('#en');
    await button('help');await page.keyboard.press('Escape');
    await page.evaluate(()=>localStorage.setItem('LXReviewSedge.lang','invalid'));
    await page.reload();await lang('en');
    await context.addInitScript(()=>Object.defineProperty(window,'localStorage',{get(){throw Error('blocked');}}));
    await page.reload();await lang('en');await click('#zh');await lang('zh-CN');await count(5);
    await page.reload();await lang('en');
    a.deepEqual(network,[]);a.deepEqual(errors,[]);
    log('PASS offline, languages, keyboard, decisions, planning, import, recovery and downloads');
  } finally {await browser.close();}
}
main().catch(e=>{console.error(e);process.exitCode=1;});
