const assert = require('node:assert/strict');
const {readFileSync, mkdirSync} = require('node:fs');
const {join} = require('node:path');
const {pathToFileURL} = require('node:url');
const {chromium} = require('playwright');
const [file,channel] = process.argv.slice(2);
const url = pathToFileURL(file).href;
const sample = (name, data) => ({name,mimeType:'text/calendar',buffer:Buffer.from(data)});
const cal = items => 'BEGIN:VCALENDAR\r\nVERSION:2.0\r\n'+items.map(x=>'BEGIN:VJOURNAL\r\n'+x+'\r\nEND:VJOURNAL').join('\r\n')+'\r\nEND:VCALENDAR';
const files = [
  sample('春山.ics',cal([
    'SUMMARY:雨后小记\nDESCRIPTION:茶\\n湖边\\, 风\nUID:river\nDTSTART;TZID=Asia/Shanghai:20260408T083000',
    'SUMMARY:By the lake\nDESCRIPTION:A quiet afternoon.\\nA second line.\nUID:lake\nDTSTART:20260408T170000Z'])),
  sample('Notes.ics',cal(['SUMMARY:Notes <img src=x>\nUID:lake\nDTSTAMP:20260501T120000Z'])),
  sample('Events.ics','BEGIN:VCALENDAR\nBEGIN:VEVENT\nSUMMARY:no\nEND:VEVENT\nEND:VCALENDAR')
];
async function run() {
  assert.ok(['msedge','chrome'].includes(channel));
  const browser = await chromium.launch({channel,headless:true});
  try {
    const context = await browser.newContext({offline:true,locale:'zh-CN',acceptDownloads:true});
    const p = await context.newPage();
    p.setDefaultTimeout(12000);
    // Enable file picker interception before sending keyboard events.
    p.on('filechooser',()=>{});
    const errors=[];
    p.on('pageerror',e=>errors.push(String(e)));
    p.on('request',r=>{if (/^https?:/.test(r.url())) errors.push(r.url());});
    const el = s=>p.locator(s);
    const click = s=>el(s).click();
    const shot = async name=>{
      if (!process.env.DIARY_SHOTS) return;
      mkdirSync(process.env.DIARY_SHOTS,{recursive:true});
      await p.screenshot({path:join(process.env.DIARY_SHOTS,name+'.png')});
    };
    const size = async (width,height)=>{
      await p.setViewportSize({width,height});
      await p.evaluate(()=>document.fonts.ready);
    };
    const layout = async ()=>{
      assert.ok(await p.evaluate(()=>innerWidth<=900 || document.body.scrollHeight<=innerHeight+1), 'Keep the desktop toolbar in view');
      assert.ok(await p.evaluate(()=>document.querySelector('#monthName').offsetHeight<=36),'Month fits');
      const bad = await p.evaluate(()=>[document.documentElement,...document.querySelectorAll('button,main,article,section,aside,dl,header,footer,input,select')]
        .filter(e=>e.clientWidth && e.scrollWidth>e.clientWidth+2 && e.tagName!=='INPUT')
        .map(e=>[e.id||e.tagName,e.clientWidth,e.scrollWidth]));
      assert.deepEqual(bad,[]);
    };
    const audit = async ()=>{
      await p.addScriptTag({path:require.resolve('axe-core/axe.min.js')});
      const report=await p.evaluate(async()=> (await axe.run()).violations.map(v=>[v.id,v.nodes.map(n=>[n.target,n.failureSummary]).slice(0,3)]));
      assert.deepEqual(report,[]);
    };
    const download = async selector=>{
      const future=p.waitForEvent('download');
      await click(selector);
      const d=await future;
      return [d.suggestedFilename(),readFileSync(await d.path())];
    };
    const language=async lang=>assert.equal(await el('html').getAttribute('lang'),lang);
    const show = async selector=>el(selector).waitFor({state:'visible'});
    const rows = ()=>el('#list .entry').count();
    await size(1440,888);
    await p.goto(url);
    await language('en');
    assert.match(await p.title(),/LXDiaryQuay/);
    assert.ok(await rows()>=6);
    await shot('en');
    await layout();
    await audit();
    await click('#zh');
    await language('zh-CN');
    await click('[data-day="2025-10-11"]');
    await el('#metadata summary').click();
    await shot('zh');
    await audit();
    await p.reload();
    await language('zh-CN');
    await click('#en');
    await p.reload();
    await language('en');
    await p.evaluate(()=>localStorage.setItem('LXDiaryQuay.language','bad'));
    await p.reload();
    await language('en');
    await click('#back');
    assert.equal(await el('#month').inputValue(),'2025-09');
    await layout();
    await click('#forward');
    assert.equal(await el('#month').inputValue(),'2025-10');
    await click('#help');
    await show('dialog[open]');
    await audit();
    await p.keyboard.press('Escape');
    assert.equal(await el('dialog[open]').count(),0);
    await el('#search').fill('no-such-sample-entry');
    assert.equal(await rows(),0);
    assert.ok(await el('#zip').isDisabled());
    await click('#reset');
    assert.ok(await rows()>=6);
    await click('#next');
    await click('#previous');
    await click('#calendar button.day.multiple');
    const same=await rows();
    assert.equal(same,2);
    await click('#all');
    await click('#sort');
    await click('#sort');
    const [,demo]=await download('#zip');
    assert.ok(demo.readUInt16LE(demo.length-12)>=6);
    await size(1440,888);
    await el('#search').fill('lake');
    assert.equal(await rows(),4);
    await el('#list .entry').nth(1).click();
    await el('#metadata summary').click();
    await download('#zip');
    assert.equal(await el('#total').textContent(),'4');
    await shot('action');
    await click('#reset');
    for (const width of [1440,1280,960,720]) {
      await size(width,width===720?500:800);
      for(const lang of ['zh','en']) {
        await click('#'+lang);
        await layout();
      }
    }
    await el('#help').focus();
    await p.keyboard.press('Tab');
    assert.ok(await el('#open').evaluate(e=>e===document.activeElement));
    const chooser=p.waitForEvent('filechooser',{timeout:12000});
    await p.keyboard.press('Enter');
    await (await chooser).setFiles(files);
    await show('[data-day="2026-04-08"]');
    assert.equal(await rows(),3);
    await click('[data-slot="2"]');
    assert.equal(await rows(),1);
    await click('#all');
    await click('[data-day="2026-04-08"]');
    assert.equal(await rows(),2);
    await el('#search').fill('茶');
    assert.equal(await rows(),1);
    await click('#zh');
    assert.equal(await el('#search').inputValue(),'茶');
    assert.equal(await el('#title').textContent(),'雨后小记');
    const [mdName,md] = await download('#md');
    assert.match(mdName,/\.md$/);
    assert.ok(md.toString().includes('茶\n湖边, 风'));
    assert.ok(md.toString().includes('Asia/Shanghai'));
    await click('#reset');
    await click('#undated');
    assert.equal(await rows(),1);
    assert.equal(await el('#title').textContent(),'Notes <img src=x>');
    assert.equal(await el('article img').count(),0);
    await click('#all');
    await click('#en');
    await el('#list .entry').nth(1).focus();
    await p.keyboard.press('Enter');
    assert.equal(await el('#title').textContent(),'雨后小记');
    const [name,zip]=await download('#zip');
    assert.match(name,/\.zip$/);
    assert.equal(zip.readUInt16LE(zip.length-12),3);
    assert.ok(zip.includes(Buffer.from('春山.ics')));
    if (process.env.DIARY_ZIP) require('node:fs').writeFileSync(process.env.DIARY_ZIP,zip);
    assert.equal(await p.evaluate(()=>localStorage.length),1);
    await layout();
    await audit();
    await el('#files').setInputFiles(sample('broken.ics','BEGIN:VCALENDAR\nBEGIN:VJOURNAL'));
    await show('#issues');
    await p.waitForFunction(()=>document.querySelector('#issues').textContent.includes('broken.ics'));
    assert.equal(await rows(),3);
    await el('#files').setInputFiles(sample('Long.ics',cal(['SUMMARY:'+'文'.repeat(250)+'\nDESCRIPTION:'+'Q'.repeat(900)+'\nUID:'+'q'.repeat(800)])));
    await p.waitForFunction(()=>document.querySelector('#title').textContent.startsWith('文'));
    await layout();
    await click('#metadata summary');
    await layout();
    await audit();
    await click('#clear');
    assert.equal(await rows(),0);
    assert.ok(await el('#zip').isDisabled());
    assert.equal(await el('#date').textContent(),'');
    assert.ok(!(await el('main').innerHTML()).includes('Long.ics'));
    await audit();
    await click('#sample');
    assert.ok(await rows()>=6);
    await el('#files').setInputFiles(Array.from({length:101},()=>files[1]));
    await p.waitForFunction(()=>document.querySelector('#issues').textContent.includes('100 files'));
    assert.equal(await rows(),12);
    await el('#files').setInputFiles(files[2]);
    await p.waitForFunction(()=>document.querySelector('#issues').textContent.includes('No VJOURNAL'));
    assert.equal(await rows(),12);
    const longName='a'.repeat(180)+'.ics';
    const large=sample(longName,cal(Array.from({length:61},(_,i)=>'UID:'+i+'\nSUMMARY:Part '+i+'\nDTSTART:20260304')));
    await el('#files').setInputFiles([large,large]);
    await p.waitForFunction(()=>document.querySelector('#total').textContent==='122');
    await layout();
    const sourceNames=await el('#sources button span').allTextContents();
    assert.notEqual(sourceNames[0],sourceNames[1]);
    assert.equal(await rows(),60);
    await click('.more');
    assert.equal(await rows(),120);
    await el('#list .entry').nth(119).focus();
    await p.keyboard.press('ArrowDown');
    assert.equal(await el('#title').textContent(),'Part 59');
    await click('#zh');
    assert.equal(await el('#title').textContent(),'Part 59');
    await layout();
    const [,all]=await download('#zip');
    assert.equal(all.readUInt16LE(all.length-12),122);
    await p.addInitScript(()=>Object.defineProperty(window,'localStorage',{get(){throw new Error('denied');}}));
    await p.reload();
    await language('en');
    await click('#zh');
    await language('zh-CN');
    await p.reload();
    await language('en');
    await p.evaluate(()=>{
      const dt=new DataTransfer();
      dt.items.add(new File(['BEGIN:VCALENDAR\nBEGIN:VJOURNAL\nSUMMARY:From disk\nDTSTART:20250229\nEND:VJOURNAL\nEND:VCALENDAR'],'drop.ics'));
      document.dispatchEvent(new DragEvent('drop',{dataTransfer:dt,bubbles:true,cancelable:true}));
    });
    await p.waitForFunction(()=>document.querySelector('#title').textContent==='From disk');
    assert.match(await el('#date').textContent(),/Invalid DTSTART/);
    assert.deepEqual(errors,[]);
    console.log(channel, browser.version(), 'offline, en/zh-CN, axe, sample, files, download, keyboard, 1440/1280/960/720, storage OK');
  } finally { await browser.close(); }
}
run().catch(e=>{console.error(e);process.exitCode=1;});
