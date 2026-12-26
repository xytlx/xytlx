'use strict';
const { chromium } = require('playwright');
const { pathToFileURL } = require('node:url');
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const [, , target, channel] = process.argv;
assert.ok(['msedge', 'chrome'].includes(channel));
assert.ok(path.isAbsolute(target) && fs.existsSync(target), 'Expected a built HTML file');
const axe = process.env.AXE_PATH || (() => {
  try { return require.resolve('axe-core/axe.min.js'); } catch { return ''; }
})();
const output = process.env.CAPTURE_DIR;
const file = (name, xml) => ({ name, mimeType:'application/xml', buffer:Buffer.from(xml) });
const waypoint = (name, lat, lon, note) => '<wpt lat="'+lat+'" lon="'+lon+'"><name>'+name+
  '</name><ele>30.48</ele><type>Hills</type><desc>'+note+'</desc></wpt>';
const gpx = file('Hills.gpx', '<?xml version="1.0"?><gpx xmlns="http://www.topografix.com/GPX/1/1" xmlns:x="urn:other">'+
  waypoint('Cedar Pass','35.57','108.4','West entrance') + waypoint('Cloud Lake','34','110','Still water') +
  waypoint('Bad','91','0','') + waypoint('Missing','0','','') +
  '<trk><trkseg><trkpt lat="3" lon="4"><name>TRACK</name></trkpt></trkseg></trk>'+
  '<rte><rtept lat="5" lon="0"/></rte><extensions><wpt lat="3" lon="7"/></extensions>'+
  '<x:wpt lat="3" lon="9"/><link href="https://example.invalid/ignore"/></gpx>');
const kml = file('River.kml','<k:kml xmlns:k="http://www.opengis.net/kml/2.2" xmlns:gx="http://www.google.com/kml/ext/2.2">'+
  '<k:Document><k:Folder><k:name>河谷</k:name><k:Folder><k:name>Bridges</k:name>'+
  '<k:Placemark><k:name>Cedar Pass</k:name><k:description>Crossing &amp; steps</k:description>'+
  '<k:Point><k:altitudeMode>absolute</k:altitudeMode><k:coordinates>109.6,35.23,70</k:coordinates></k:Point></k:Placemark>'+
  '<k:Placemark><k:name>石桥</k:name><k:description><![CDATA[<img src="https://example.invalid/pixel">桥边]]></k:description>'+
  '<k:MultiGeometry><k:Point><k:coordinates>108.97,35.41</k:coordinates></k:Point>'+
  '<k:LineString><k:coordinates>1,2 3,4</k:coordinates></k:LineString></k:MultiGeometry></k:Placemark>'+
  '<k:Placemark><gx:Track><gx:coord>1 2 3</gx:coord></gx:Track></k:Placemark>'+
  '<k:Placemark><k:Point><k:coordinates>1,2 3,4</k:coordinates></k:Point></k:Placemark>'+
  '<k:NetworkLink><k:Link><k:href>https://example.invalid/no</k:href></k:Link></k:NetworkLink>'+
  '</k:Folder></k:Folder></k:Document></k:kml>');
const bad = [
  file('unsafe.gpx','<!DOCTYPE gpx [<!ENTITY a SYSTEM "https://example.invalid/">]><gpx>&a;</gpx>'),
  file('broken.kml','<kml><Placemark></kml>'),
  file('tracks.gpx','<gpx><trk><trkseg><trkpt lat="1" lon="0"/></trkseg></trk></gpx>'),
  file('fake.kml','<kml xmlns="urn:invalid"><Placemark><Point><coordinates>1,2</coordinates></Point></Placemark></kml>'),
  file('bad.gpx','<gpx><wpt lat="8" lon="432"/></gpx>'),
  file('utf.gpx',[0xff,0xff]), file('unrelated.txt','<gpx/>')
];

async function run() {
  const browser = await chromium.launch({channel, headless:true});
  console.log(process.platform, channel, browser.version(), 'offline');
  const failures = [];
  try {
    const context = await browser.newContext({ offline:true, locale:'zh-CN', acceptDownloads:true });
    // Chromium may render its own downloads panel during a CSV save.
    const checkRequest=req=>{
      if(!/^(file|data|blob|edge|chrome):/.test(req.url())) failures.push(req.url());
    };
    context.on('request', checkRequest);
    let page = await context.newPage();
    page.setDefaultTimeout(5000);
    page.on('pageerror', err => failures.push(String(err)));
    const at = sel => page.locator(sel);
    const click = sel => at(sel).click();
    const lang = () => at('html').getAttribute('lang');
    const count = async n => {
      await page.waitForFunction(n => document.querySelectorAll('#rows .entry').length === n, n);
      assert.equal(await at('#rows .entry').count(), n);
    };
    const screen = async name => {
      if(output) await page.screenshot({path:path.join(output,name+'.png'), animations:'disabled'});
    };
    const layout = async (width, height) => {
      await page.setViewportSize({width,height});
      const over = await page.evaluate(() => {
        const all = [document.documentElement,...document.querySelectorAll('button, h1, h2, h3, dt, dd, .toolbar, main, aside, .content, dialog[open]')];
        return all.filter(e => !e.classList.contains('sr') && e.clientWidth && e.scrollWidth > e.clientWidth+2)
          .map(e => [e.id||e.className||e.tagName,e.scrollWidth,e.clientWidth]);
      });
      assert.deepEqual(over, [], width+' overflow '+JSON.stringify(over));
      for (const s of ['#en','#zh']) assert.ok(await at(s).isVisible());
    };
    const accessibility = async () => {
      if(!axe) return console.log('axe skipped (supply AXE_PATH)');
      if (!await page.evaluate(() => Boolean(window.axe))) {
        await page.evaluate(fs.readFileSync(axe,'utf8'));
      }
      const {violations,version} = await page.evaluate(async () => {
        const r = await window.axe.run(document);
        return {version:window.axe.version, violations:r.violations.map(v => [v.id,v.nodes.slice(0,4).map(n => [n.target,n.failureSummary])])};
      });
      console.log('axe',version,await lang(),violations.length);
      assert.deepEqual(violations,[]);
    };
    async function download() {
      const [d] = await Promise.all([page.waitForEvent('download'), click('#export')]);
      assert.match(d.suggestedFilename(),/\.csv$/i);
      const text = fs.readFileSync(await d.path(),'utf8');
      await d.delete();
      return text;
    }
    const open = async list => {
      await at('#files').setInputFiles(list);
      await page.waitForFunction(() => !document.querySelector('#import').disabled);
    };
    const url=pathToFileURL(target).href;
    await page.setViewportSize({width:1440,height:960});
    await page.goto(url);
    assert.match(await page.title(),/LXPlaceQuill/);
    assert.equal(await at('meta[name=version]').getAttribute('content'),'0.1.0');
    assert.ok(fs.readFileSync(target,'utf8').includes('Copyright (c) 2026 xytlx'));
    assert.equal(await lang(),'en');
    assert.equal(await page.evaluate(() => localStorage.length),0);
    await count(12);
    await screen('en');
    await accessibility();
    await page.keyboard.press('Tab');
    assert.ok(await at('#help').evaluate(e => document.activeElement===e));
    await page.keyboard.press('Enter');
    assert.ok(await at('dialog[open]').isVisible());
    await accessibility();
    await page.keyboard.press('Escape');
    assert.equal((await download()).trim().split('\r\n').length,13);
    await page.keyboard.press('/');
    assert.ok(await at('#query').evaluate(e => document.activeElement === e));
    await at('#query').fill('zzzz-no-result');
    await count(0);
    assert.ok(await at('#export').isDisabled());
    await click('#reset');
    await count(12);
    await click('#same');
    await count(4);
    assert.match(await at('#rows').innerText(),/46\.5062/);
    assert.match(await at('#rows').innerText(),/46\.4701/);
    await at('#order').selectOption('original');
    assert.match(await at('#rows .entry').first().innerText(),/Stone Gate/);
    await at('#order').selectOption('alpha');
    await screen('action');
    await click('#all');
    await count(12);
    await click('#zh');
    assert.equal(await lang(),'zh-CN');
    const frame=await at('#plot canvas').boundingBox();
    await at('#plot canvas').click({position:{x:frame.width*0.1,y:frame.height*(.12+.76*(46.5702-46.5222)/(46.5702-46.3967))}});
    assert.match(await at('#detail').innerText(),/Slate Bend/);
    await at('#rows .entry').nth(2).click();
    await screen('zh');
    await accessibility();
    for(const size of [[1440,1000],[1280,800],[960,700],[720,500]]) {
      await layout(...size);
      if(size[0]===720) await screen('zoom');
      const bounds=await page.evaluate(() => {
        const box=document.querySelector('#rows').getBoundingClientRect();
        const entries=[...document.querySelectorAll('.entry')].map(e=>e.getBoundingClientRect());
        const active=document.querySelector('.entry[aria-pressed=true]').getBoundingClientRect();
        return [entries.some(e=>e.top<box.bottom-1 && e.bottom>box.bottom+1),
          active.top>=box.top-1 && active.bottom<=box.bottom+1];
      });
      assert.deepEqual(bounds,[false,true],'Uncut sample rows and visible selection at '+size[0]);
    }
    const second=await context.newPage();
    await second.goto(url);
    assert.equal(await second.locator('html').getAttribute('lang'),'zh-CN');
    await second.close();
    await page.reload();
    assert.equal(await lang(),'zh-CN');
    await click('#en');
    await page.reload();
    assert.equal(await lang(),'en');
    const [picker] = await Promise.all([page.waitForEvent('filechooser'),click('#import')]);
    assert.ok(picker.isMultiple());
    await picker.setFiles(bad);
    await page.waitForFunction(() => !document.querySelector('#import').disabled);
    await count(12);
    await click('#report');
    const report = await at('dialog[open]').innerText();
    for(const f of bad) assert.ok(report.includes(f.name),f.name);
    await page.keyboard.press('Escape');
    await page.evaluate(() => {
      const read=File.prototype.arrayBuffer;
      File.prototype.arrayBuffer=async function(){
        if(this.name==='River.kml') {
          File.prototype.arrayBuffer=read;
          await new Promise(resolve=>window.resumeRead=resolve);
        }
        return read.call(this);
      };
    });
    await at('#files').setInputFiles([gpx,kml,...bad]);
    await page.waitForFunction(() => !!window.resumeRead);
    await click('#zh');
    assert.equal(await lang(),'zh-CN');
    await count(12);
    assert.ok(await at('#export').isDisabled());
    await click('#en');
    assert.deepEqual(failures,[]);
    await page.evaluate(() => window.resumeRead());
    await page.waitForFunction(() => !document.querySelector('#import').disabled);
    await count(4);
    await click('#report');
    const summary=await at('dialog[open]').innerText();
    assert.match(summary,/Hills\.gpx/);
    assert.match(summary,/River\.kml/);
    assert.match(summary,/invalid/i);
    assert.match(summary,/Invalid points 2/);
    assert.match(summary,/Other features skipped 2/);
    assert.match(summary,/Invalid points 1/);
    await accessibility();
    await page.keyboard.press('Escape');
    await click('#same');
    await count(2);
    await at('#rows .entry').first().focus();
    await page.keyboard.press('ArrowDown');
    assert.match(await at('#detail').innerText(),/109\.6/);
    await at('#query').fill('河谷 steps');
    await count(1);
    await click('#zh');
    assert.equal(await at('#query').inputValue(),'河谷 steps');
    assert.match(await at('#detail').innerText(),/35\.23/);
    assert.match(await at('#detail').innerText(),/河谷 \/ Bridges/);
    const cn = await download();
    assert.ok(cn.includes('名称') && cn.includes('Cedar Pass') && !cn.includes('West entrance'));
    assert.equal(cn.trim().split('\r\n').length,2);
    await accessibility();
    await click('#compare');
    await count(2);
    await click('#en');
    await click('#all');
    await count(4);
    await at('#query').fill('桥边');
    await count(1);
    assert.equal(await at('#detail img, #detail a').count(),0);
    await at('#query').fill('HILLS west');
    await count(1);
    await click('#unit');
    assert.match(await at('#detail').innerText(),/100 ft/);
    await click('#zh');
    assert.match(await at('#detail').innerText(),/100 ft/);
    await click('#en');
    const out = await download();
    assert.ok(out.includes('Hills.gpx') && out.includes('100') && !out.includes('TRACK'));
    await click('#all');
    await count(4);
    await at('#categories button').filter({hasText:'Hills'}).click();
    await count(2);
    await click('#all');
    await at('#sources button').filter({hasText:'River.kml'}).click();
    await count(2);
    await click('#all');
    for(const size of [[720,500],[960,680],[1280,800],[1440,960]]) {
      await layout(...size);
      if(size[0]===720) await screen('zoom-import');
    }
    await screen('imported');
    await accessibility();
    assert.equal((await download()).trim().split('\r\n').length,5);
    await open([file('Hills.gpx','<gpx>'+waypoint('Long'.repeat(85),'0','0','水'.repeat(300))+'</gpx>')]);
    await count(5);
    await at('#query').fill('LongLong');
    await count(1);
    await layout(720,500);
    await click('#clear');
    await page.keyboard.press('Escape');
    await count(1);
    await click('#clear');
    await click('#confirm');
    await count(0);
    assert.equal(await at('#readout').textContent(),'');
    assert.equal(await at('#body').textContent(),'');
    await click('#sample');
    await count(12);
    assert.equal(await page.evaluate(() => localStorage.length),1);
    await page.close();
    const reopened=await context.newPage();
    await reopened.goto(url);
    assert.equal(await reopened.locator('html').getAttribute('lang'),'en');
    page=reopened;
    page.setDefaultTimeout(5000);
    page.on('pageerror', err => failures.push(String(err)));
    const tmp=fs.mkdtempSync(path.join(require('node:os').tmpdir(),'place-index-'));
    const more=path.join(tmp,'sub');
    fs.mkdirSync(more);
    const fixture=[[path.join(tmp,'A.gpx'),gpx.buffer],[path.join(more,'A.gpx'),gpx.buffer],
      [path.join(tmp,'note.txt'),Buffer.from('private')]];
    try {
      for(const [name,data] of fixture) fs.writeFileSync(name,data);
      const [dir]=await Promise.all([page.waitForEvent('filechooser'),click('#folder')]);
      await dir.setFiles(tmp);
      await count(4);
      const result=await download();
      assert.ok(!result.includes(tmp) && !result.includes('private'));
      assert.match(await at('#sources').innerText(),/#2/);
      for(const [name,data] of fixture) assert.deepEqual(fs.readFileSync(name),data);
    } finally {
      for(const [name] of fixture) if(fs.existsSync(name))fs.unlinkSync(name);
      fs.rmdirSync(more);
      fs.rmdirSync(tmp);
    }
    await page.reload();
    await page.evaluate(xml => {
      const transfer=new DataTransfer();
      transfer.items.add(new File([xml],'Batch.gpx'));
      document.dispatchEvent(new DragEvent('drop',{dataTransfer:transfer,bubbles:true,cancelable:true}));
    },'<gpx>'+Array.from({length:126},(_,i)=>waypoint('Sample '+i,'0',String(i),'Drop')).join('')+'</gpx>');
    await count(60);
    assert.equal((await download()).trim().split('\r\n').length,127);
    await at('#query').fill('Sample 125');
    await count(1);
    assert.match(await at('#detail').innerText(),/125° E/);
    await click('#clear');
    await click('#confirm');
    await open([file('Nested.kml','<kml>'+'<Folder>'.repeat(70)+'</Folder>'.repeat(70)+'</kml>'),
      file('tooBig.gpx',Buffer.alloc(8*1024*1024+1))]);
    await count(0);
    await click('#report');
    assert.equal(await at('dialog .error').count(),2);
    await page.keyboard.press('Escape');
    await page.evaluate(() => localStorage.setItem(localStorage.key(0),'xx'));
    await page.reload();
    assert.equal(await lang(),'en');
    await page.addInitScript(() => Object.defineProperty(window,'localStorage',{get(){throw new Error('blocked');}}));
    await page.reload();
    assert.equal(await lang(),'en');
    await click('#zh');
    assert.equal(await lang(),'zh-CN');
    await click('#en');
    await count(12);
    await context.close();
    const magnified=await browser.newContext({offline:true,viewport:{width:720,height:500},deviceScaleFactor:2});
    magnified.on('request',checkRequest);
    page=await magnified.newPage();
    page.on('pageerror',err=>failures.push(String(err)));
    page.setDefaultTimeout(6000);
    await page.goto(url);
    await open([gpx,kml]);
    await count(4);
    await click('#same');
    await count(2);
    await click('#zh');
    await layout(720,500);
    await screen('zoom-2x');
    assert.ok(await at('#rows').evaluate(e=>e.scrollHeight<=e.clientHeight+1),'Both comparison rows visible at 200%');
    await accessibility();
    await at('#query').fill('河谷');
    await count(1);
    assert.ok((await download()).includes('Crossing & steps'));
    await at('#unit').scrollIntoViewIfNeeded();
    await click('#unit');
    assert.match(await at('#detail').innerText(),/229\.66 ft/);
    await click('#en');
    await page.keyboard.press('/');
    await page.keyboard.press('Escape');
    await count(2);
    await layout(720,500);
    await magnified.close();
    assert.deepEqual(failures,[]);
    console.log('PASS sample, both languages, keyboard, batch, errors, duplicate names, filters, CSV, width matrix, preferences, no external requests');
  } finally { await browser.close(); }
}
run().catch(error => { console.error(error); process.exitCode=1; });
