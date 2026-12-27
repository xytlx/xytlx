'use strict';
const {chromium}=require('playwright');
const fs=require('node:fs'),path=require('node:path');
const {pathToFileURL}=require('node:url');
const assert=require('node:assert/strict');
const {spawnSync}=require('node:child_process');
const os=require('node:os');
function checkExport(buf,req,expected){
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'lx-cross-'));
  const file=path.join(dir,'catalog.json');
  fs.writeFileSync(file,buf);
  try{
    const handshake={jsonrpc:'2.0',id:0,method:'initialize',params:{
      protocolVersion:'2025-11-25',capabilities:{},clientInfo:{name:'editor-test',version:'1'}}};
    const input=[handshake,{jsonrpc:'2.0',method:'notifications/initialized'},req,
      {jsonrpc:'2.0',id:2,method:'resources/read',params:req.params.arguments}].map(x=>JSON.stringify(x)).join('\n')+'\n';
    const run=spawnSync(process.execPath,[path.join(process.env.ADAPTER_DIR||path.resolve(__dirname,'../adapter'),'main.cjs'),
      '--catalog',file],{input,encoding:'utf8',timeout:8000});
    assert.equal(run.status,0,run.stderr);
    const [,tool,native]=run.stdout.trim().split('\n').map(x=>JSON.parse(x));
    assert.equal(tool.result.content[0].text,expected);
    assert.deepEqual(tool.result.structuredContent,native.result);
  }finally{fs.unlinkSync(file);fs.rmdirSync(dir);}
}
const [file,channel='msedge']=process.argv.slice(2);
const url=pathToFileURL(path.resolve(file)).href;
const shots=process.env.SHOTS;
const key='LXResourceCairnlet.lang';
const size={width:1440,height:960};
const sample=JSON.parse(fs.readFileSync(path.join(__dirname,'../adapter/sample.json')));
const textFile=(name,s)=>({name,mimeType:'text/plain',buffer:Buffer.from(s)});
const files=[
  textFile('Station notes.md','# North station\n\nThe recorder starts at sunrise.\nCheck the ridge sensor first.\n\nNext visit — 18 May'),
  textFile('Survey grid.csv','point,zone,count\nA01,north,17\nB12,south,8'),
  textFile('Basin map.json','{"basins":["Fern","Alder","Stone"]}'),
  textFile('溪流观测.txt','东侧浅滩记录了三处水纹。🌊\n下午复测，下游仍可见。'),
  textFile('Transect B.txt','Moss cover increased near the lower bend.'),
  textFile('Species key.md','## Lichens\nFollow the shaded trail.')];
(async()=>{
  const browser=await chromium.launch({channel,headless:true});
  const errors=[];
  try{
    const context=await browser.newContext({offline:true,locale:'zh-CN',viewport:size,acceptDownloads:true});
    const page=await context.newPage();
    page.setDefaultTimeout(5000);
    page.on('pageerror',e=>errors.push(e.message));
    page.on('request',r=>{if(/^https?:/.test(r.url())) errors.push('Network request');});
    const el=id=>page.locator('#'+id),click=id=>el(id).click(),fill=(id,v)=>el(id).fill(v);
    const lang=()=>page.locator('html').getAttribute('lang');
    const shot=async name=>{
      await page.mouse.move(0,0);
      if(shots) await page.screenshot({path:path.join(shots,name+'.png')});
    };
    const audit=async()=>{
      if(!process.env.AXE_PATH) return;
      await page.evaluate(fs.readFileSync(process.env.AXE_PATH,'utf8'));
      const issues=await page.evaluate(async()=> (await axe.run()).violations.map(v=>[v.id,v.nodes.slice(0,3).map(n=>[n.target,n.failureSummary])]));
      if(issues.length)errors.push(issues);
    };
    const download=async()=>{
      const wait=page.waitForEvent('download');await click('export');
      const d=await wait;assert.equal(d.suggestedFilename(),'catalog.json');
      return fs.readFileSync(await d.path());
    };
    const open=async(id,files)=>{
      const wait=page.waitForEvent('filechooser');await click(id);
      await (await wait).setFiles(files);
      await page.waitForFunction(()=>!document.querySelector('#add').disabled);
    };
    await page.goto(url);
    assert.equal(await lang(),'en');assert.equal(await page.evaluate(k=>localStorage.getItem(k),key),null);
    assert.equal(await el('name').inputValue(),sample.resources[0].name);
    await shot('en');await audit();
    const tree=await page.locator('body').ariaSnapshot();
    assert.equal(tree.split('region "Documents 6"').length-1,1);
    assert.ok(await page.locator('#health svg').evaluate(s=>s.getBoundingClientRect().width<24));
    await page.evaluate(()=>Object.defineProperty(navigator,'clipboard',{value:{writeText:async s=>window.copied=s}}));
    await click('copy');
    const copied=await page.evaluate(()=>window.copied);
    assert.ok(!copied.includes('\n'));
    assert.deepEqual(JSON.parse(copied),JSON.parse(await el('request').textContent()));
    await click('expand');assert.equal(await el('expanded').textContent(),sample.resources[0].text);
    await page.keyboard.press('Escape');
    await fill('find','way');assert.equal(await page.locator('tbody button').count(),1);
    await fill('find','');
    assert.deepEqual(JSON.parse(await download()),sample);
    await fill('name','Edited sample');
    await open('add',files);
    assert.ok(await el('ask').isVisible());
    await click('cancel');assert.equal(await el('name').inputValue(),'Edited sample');
    await open('add',files);await click('confirm');
    assert.equal(await el('name').inputValue(),files[0].name);
    await click('dismiss');await click('tools');await click('range');
    await fill('offset','17');await fill('limit','62');
    assert.equal(await el('response').textContent(),files[0].buffer.toString().slice(17,79));
    const req=JSON.parse(await el('request').textContent());
    assert.equal(req.method,'tools/call');assert.equal(req.params.name,'read_resource');
    await el('limit').blur();await shot('action');await audit();
    assert.ok(await el('response').evaluate(n=>n.getBoundingClientRect().bottom<innerHeight));
    await click('copyText');assert.equal(await page.evaluate(()=>window.copied),files[0].buffer.toString().slice(17,79));
    await click('native');assert.equal(JSON.parse(await el('request').textContent()).method,'resources/read');
    await fill('offset','9999');assert.ok(await el('copy').isDisabled());
    await click('range');
    await page.locator('tbody button').nth(3).focus();await page.keyboard.press('Enter');
    await click('zh');assert.equal(await lang(),'zh-CN');
    assert.equal(await el('response').textContent(),files[3].buffer.toString());
    await shot('zh');await audit();
    await fill('name',files[0].name);assert.ok(await el('export').isDisabled());
    await click('en');assert.equal(await el('name').inputValue(),files[0].name);
    await fill('name','河流 #1?');await el('mime').selectOption('text/markdown');
    assert.match(await el('uri').textContent(),/%20%231%3F/);
    await open('add',[textFile('invalid.txt',[255])]);
    assert.ok(await el('notice').isVisible());
    await open('add',[textFile('same.txt',files[0].buffer)]);
    assert.match(await el('health').textContent(),/identical/i);
    await click('remove');await page.keyboard.press('Escape');
    assert.equal(await el('name').inputValue(),'same.txt');
    await click('remove');await click('confirm');
    const out=await download(), data=JSON.parse(out);
    assert.equal(data.resources.length,6);
    assert.deepEqual(data.resources[3],{name:'河流 #1?',mimeType:'text/markdown',text:files[3].buffer.toString()});
    checkExport(out,req,files[0].buffer.toString().slice(17,79));
    if(shots) fs.writeFileSync(path.join(shots,'export.json'),out);
    await click('clear');await click('confirm');assert.ok(await el('export').isDisabled());await audit();
    await open('open',[textFile('catalog.json',out)]);
    assert.equal(await el('name').inputValue(),files[0].name);
    await fill('name','Draft');await click('sample');await click('cancel');
    assert.equal(await el('name').inputValue(),'Draft');
    await click('sample');await click('confirm');
    await open('add',[textFile('ok.txt','ok'),textFile('too-big.txt',Buffer.alloc(262145,65))]);
    assert.equal(await el('name').inputValue(),sample.resources[0].name);
    await open('add',[textFile('literal.txt','<img src=x onerror=alert(1)>\r\n🌲'),textFile('literal.txt','other')]);
    assert.equal(await el('response').textContent(),'<img src=x onerror=alert(1)>\r\n🌲');
    assert.equal(await el('response').locator('img').count(),0);
    assert.ok(await el('export').isDisabled());
    await fill('name','literal #1');assert.ok(await el('export').isEnabled());
    await open('open',[textFile('bad.json','{"version":1}')]);
    assert.equal(await el('name').inputValue(),'literal #1');
    await click('guide');assert.ok(await el('help').isVisible());await page.keyboard.press('Escape');
    await click('zh');await page.reload();assert.equal(await lang(),'zh-CN');
    await page.evaluate(k=>localStorage.setItem(k,'xx'),key);await page.reload();assert.equal(await lang(),'en');
    await page.addInitScript(()=>Object.defineProperty(window,'localStorage',{get(){throw Error('blocked');}}));
    await page.reload();await click('zh');assert.equal(await lang(),'zh-CN');
    await click('en');await fill('name','文'.repeat(119));
    const cdp=await context.newCDPSession(page);
    for(const [w,z] of [[960,1],[1280,1],[1440,1],[1280,1.25],[1280,2],[960,2]]){
      await cdp.send('Emulation.setDeviceMetricsOverride',{width:w/z|0,height:900/z|0,deviceScaleFactor:z,mobile:false});
      for(const id of ['en','zh']){
        await click(id);
        assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true,w+' @ '+z+' '+id);
        await click('tools');await click('native');
      }
    }
    assert.deepEqual(errors,[]);
    console.log(channel,browser.version(),'PASS offline UI, sample, range, export, reload, keyboard, desktop widths and zoom equivalents. Axe:',!!process.env.AXE_PATH);
  } finally {await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
