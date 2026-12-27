'use strict';
const {chromium}=require('playwright'),a=require('node:assert/strict');
const fs=require('node:fs'), path=require('node:path'), {pathToFileURL}=require('node:url');
const [file,channel='chrome']=process.argv.slice(2);
const url=pathToFileURL(file).href;
async function test(){
  a.ok(fs.existsSync(file),'missing offline application');
  const browser=await chromium.launch({channel,headless:true});
  try{
    const ctx=await browser.newContext({locale:'zh-CN',offline:true,viewport:{width:1440,height:1160}});
    const requests=[],errors=[];
    ctx.on('request',r=>{if(/^https?:/.test(r.url()))requests.push(r.url());});
    const p=await ctx.newPage();p.setDefaultTimeout(25000);
    p.on('pageerror',e=>errors.push(e.message));
    const el=id=>p.locator('#'+id),click=id=>el(id).click();
    const lang=()=>p.locator('html').getAttribute('lang');
    const snap=async name=>{if(process.env.SHOTS)await p.screenshot({path:path.join(process.env.SHOTS,name+'.png')});};
    await p.goto(url);a.equal(await lang(),'en');
    a.ok(await p.locator('.point').count()>2);
    const audit=async label=>{
      if(!process.env.AXE_PATH)return;
      if(!await p.evaluate(()=>!!window.axe))await p.evaluate(fs.readFileSync(process.env.AXE_PATH,'utf8'));
      const result=await p.evaluate(async()=>(await window.axe.run()).violations.map(x=>[x.id,x.nodes.map(n=>[n.target,n.failureSummary])]));
      a.deepEqual(result,[],label+' '+JSON.stringify(result));
      console.log('axe',label,'0 violations');
    };
    a.ok((await p.locator('body').ariaSnapshot()).includes('Import data'));
    await audit('English');
    await snap('en');
    await p.locator('.point').first().focus();await p.keyboard.press('Enter');
    a.ok(await el('trace').isVisible());
    await audit('Inspector');await p.keyboard.press('Escape');
    await p.locator('.point').first().click();await p.mouse.move(5,5);await snap('action');
    await click('next');await click('prev');
    await p.keyboard.press('Escape');await click('zh');a.equal(await lang(),'zh-CN');
    await el('metric').selectOption('throughput');await click('summary');await p.mouse.move(5,5);await audit('Chinese');await snap('zh');
    await click('en');a.equal(await el('metric').inputValue(),'throughput');
    await click('zh');await p.reload();a.equal(await lang(),'zh-CN');
    await click('en');await click('example');await click('import');
    await el('source').fill('[]');await click('map');await p.waitForFunction(()=>document.getElementById('problem').textContent.includes('array'));
    a.equal(await el('source').inputValue(),'[]');await audit('Import error');
    await el('source').fill('team,case,seconds,u\nA,a,1,s\nA,b,2,s\nA,c,3,s\nA,d,4,s\nA,e,55,s');
    await click('map');await el('mgroup').selectOption('team');await el('mvalue').selectOption('seconds');
    await el('mid').selectOption('case');await el('munit').selectOption('u');await click('analyze');
    await p.locator('.point').first().click();a.match(await el('trace').innerText(),/55/);
    await p.keyboard.press('Escape');

    const download=async kind=>{
      await click('export');
      const [file]=await Promise.all([p.waitForEvent('download'),click('save'+kind)]);
      return fs.readFileSync(await file.path(),'utf8');
    };
    const svg=await download('svg');
    a.ok(await p.evaluate(s=>{
      const doc=new DOMParser().parseFromString(s,'image/svg+xml');
      return !doc.querySelector('parsererror,script,foreignObject')&&doc.querySelector('desc').textContent.includes('Median')&&!!doc.querySelector('title');
    },svg));
    a.match(await download('csv'),/"A","seconds","s","5","1","2","3","4","4","2","-1","7","1"/);
    const index=JSON.parse(await download('json'));
    a.equal(index.outliers[0].row,6);a.equal(index.outliers[0].id,'e');
    await click('example');a.match(await el('meta').innerText(),/Pasted records/);a.doesNotMatch(await el('meta').innerText(),/1 groups/);
    await click('import');
    const fileData=[...Array.from({length:10},(_,i)=>({group:'=2+1',value:i<8?0:45,id:'<b>'+i,unit:'ms'})),
      {group:'<svg onload="throw 1">',value:4,unit:'ms'},{group:'B',value:3,unit:'s'},
      {group:'B',value:'bad',unit:'ms'},{group:'D',value:5}];
    await el('file').setInputFiles({name:'混合.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(fileData))});
    await p.waitForFunction(()=>document.getElementById('filename').textContent==='混合.json');
    await click('map');await el('mvalue').waitFor();
    await p.locator('#load .swap').click();a.equal(await el('mvalue').inputValue(),'value');
    await p.locator('#load .swap').click();
    p.once('dialog',d=>d.accept());
    await click('analyze');a.match(await el('warning').innerText(),/Multiple units/);
    a.match(await el('table').innerText(),/Invalid decimal/);
    a.match(await download('csv'),/"'=2\+1"/);
    const safe=await download('svg');a.ok(!safe.includes('<svg onload'));
    a.equal(JSON.parse(await download('json')).outliers.length,2);
    await click('outliers');await p.locator('#table button').first().click();
    await click('next');a.match(await el('trace').innerText(),/<b>9/);
    await p.locator('#trace .swap').click();a.match(await el('trace').innerText(),/<b>9/);
    await p.keyboard.press('Escape');await click('en');
    await el('unit').selectOption('s');a.match(await el('meta').innerText(),/1 valid/);
    await el('unit').selectOption('ms');await el('sort').selectOption('count');
    await click('filter');await p.locator('#content input').last().uncheck();await click('apply');
    a.equal(JSON.parse(await download('json')).groups.length,2);
    await click('remap');await el('mvalue').selectOption('group');await click('analyze');
    a.match(await el('problem').innerText(),/distinct/);
    await p.keyboard.press('Escape');
    p.once('dialog',d=>d.accept());await click('example');
    await click('import');await el('source').fill('group,value\nA,7\nB,');
    await click('map');await click('analyze');await click('summary');a.match(await el('table').innerText(),/No valid values/);
    await click('remap');await el('mlabel').fill('ms');await click('analyze');
    a.match(await el('plot').textContent(),/ms/);
    await p.evaluate(()=>localStorage.setItem('LXTraceSumac.language','other'));await p.reload();a.equal(await lang(),'en');
    await p.addInitScript(()=>Object.defineProperty(window,'localStorage',{get(){throw new Error('disabled');}}));
    await p.reload();a.equal(await lang(),'en');await click('zh');a.equal(await lang(),'zh-CN');
    await p.reload();a.equal(await lang(),'en');
    for(const width of [960,1280,1440]){
      await p.setViewportSize({width,height:900});
      for(const zoom of [1,1.25,2]){
        await p.evaluate(z=>document.body.style.zoom=z,zoom);
        for(const button of ['zh','en']){
          await click(button);
          a.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),width+' @ '+zoom+' '+button);
          a.ok(await el('import').isVisible());
        }
      }
    }
    await p.evaluate(()=>document.body.style.zoom=1);
    await click('help');a.match(await el('tools').innerText(),/Type 7/);await p.keyboard.press('Escape');
    await click('import');await el('source').fill('group,value\nA,NaN\nB,');await click('map');await click('analyze');
    a.match(await el('plot').innerText(),/No valid/);await click('export');a.ok(await el('savesvg').isDisabled());await p.keyboard.press('Escape');
    console.log('Desktop widths 960/1280/1440, CSS zoom 100/125/200%, offline requests',requests.length);
    a.deepEqual(requests,[]);a.deepEqual(errors,[]);
    console.log(channel,browser.version(),'offline checks passed');
  }finally{await browser.close();}
}
test().catch(e=>{console.error(e);process.exitCode=1;});
