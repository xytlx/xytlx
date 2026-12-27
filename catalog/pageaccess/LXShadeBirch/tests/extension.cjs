const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), os = require('node:os');
const {chromium} = require('playwright');
const dir = path.resolve(process.argv[2]), channel = process.argv[3];
const capture = process.env.LX_SHOTS;
const card = (title,site='ridge.example',extra='')=>'<div class="link-preview" style="margin-bottom: 12px"><a href="https://'+site+'/story?ref=hidden#private"><img alt="" src="'+scene+'"><div><small>'+site+'</small><h3>'+title+'</h3></div></a>'+extra+'</div>';
const scene = 'data:image/svg+xml;base64,'+fs.readFileSync('src/range.svg').toString('base64');
const fixture = ()=>'<!doctype html><html lang="en"><title>Reading journal</title><style>'+
  'body{background:#f3f1ea;color:#253436;margin:0;font:17px/1.5 Georgia}main{width:min(760px,55%);margin:4% 0 5% 9%}header{border-bottom:3px double;padding-bottom:12px;display:flex;justify-content:space-between}h1{font-size:46px;margin:20px 0 6px}h3{margin:4px 0;font-size:24px}p{margin:14px 0}small,header{font:600 13px/1.6 Arial;letter-spacing:1.4px;color:#455f59}a{display:block;background:#fff;color:inherit;text-decoration:none}img{width:100%;height:180px;object-fit:cover;display:block}a div{padding:10px 22px}#extra{margin-top:160px}</style>'+
  '<main><header><strong>FIELD JOURNAL</strong><span>Sample page &nbsp; / &nbsp; 07</span></header><article><h1>Notes from the high country</h1><p>A reading list for the long trail north, from the first pine stands to the last ice fields.</p>'+
  card('Across the northern divide')+card('A field guide to the timberline')+
  '<p>At the head of the valley, two rivers meet. These maps follow the water to the coast.</p>'+
  card('Where the meltwater goes','delta.example')+card('The changing shape of a river','maps.example')+
  '</article><div id="extra"><nav>'+card('Nav')+'</nav>'+card('Has controls','a.example','<button>Play</button>')+
  card('Same site','journal.example')+card('Ambiguous','b.example','<a href="https://other.example">Other</a>')+
  card('Tiny').replace('margin-bottom: 12px','height:34px;overflow:hidden')+card('Ordinary').replace('link-preview','illustration')+
  card('Avatar').replace('<img','<img class="avatar"')+card('Story').replace('<div class="link-preview"','<article class="link-preview"').replace('</a></div>','</a></article>')+
  '<a href="https://example.org">inline</a></div></main></html>';
(async()=>{
  const profile=fs.mkdtempSync(path.join(process.env.LX_PROFILE_DIR || os.tmpdir(),'birch-'));
  const ctx=await chromium.launchPersistentContext(profile,{channel,headless:true,locale:'zh-CN',
    viewport:{width:1440,height:900},args:['--enable-automation','--enable-unsafe-extension-debugging','--disable-background-networking','--no-first-run'],
    ignoreDefaultArgs:['--disable-extensions']});
  try{
    ctx.setDefaultTimeout(7000);
    const page=ctx.pages()[0], cdp=await ctx.browser().newBrowserCDPSession();
    console.log(channel,(await cdp.send('Browser.getVersion')).product);
    const {id}=await cdp.send('Extensions.loadUnpacked',{path:dir});
    const manifest=JSON.parse(fs.readFileSync(path.join(dir,'manifest.json'),'utf8'));
    assert.deepEqual(manifest.permissions.sort(),['activeTab','scripting','storage']);
    assert.ok(!manifest.host_permissions && !manifest.content_scripts && !manifest.commands);
    assert.equal(manifest.action.default_title,'LXShadeBirch');
    const run=async p=>{
      await p.bringToFront();
      const tabs=await cdp.send('Target.getTargets',{filter:[{type:'tab'}]});
      const active=tabs.targetInfos.find(t=>t.embedderData?.tabActive);
      assert.equal(active.url,p.url());
      await cdp.send('Extensions.triggerAction',{id,targetId:active.targetId});
    };
    let leaks=[];
    await ctx.route('**/*',r=>{
      if(r.request().url()==='https://journal.example/')return r.fulfill({contentType:'text/html',body:fixture()});
      if (/^https?:/.test(r.request().url())) {leaks.push(r.request().url());return r.abort()}
      return r.continue();
    });
    const other=await ctx.newPage();
    for(const p of [other,page]) await p.goto('https://journal.example/');
    await ctx.setOffline(true);
    const panel=page.locator('[data-lx-panel]'), rows=page.locator('[data-lx-row]');
    const original=await page.locator('main').innerHTML(), extra=await page.locator('#extra').innerHTML();
    assert.equal(await panel.count(),0);
    await run(page);
    await panel.waitFor();
    const count=async n=>page.waitForFunction(n=>document.querySelectorAll('[data-lx-row]').length===n,n);
    await panel.locator('#total').getByText('4',{exact:false}).waitFor();
    assert.equal(await panel.getAttribute('lang'),'en');
    await count(0);
    assert.equal(await panel.locator('#site').evaluate(el=>el===el.getRootNode().activeElement),true);
    assert.equal((await panel.locator('section').ariaSnapshot()).includes('All sites'),true);
    await panel.locator('#site').selectOption('ridge.example');
    await panel.locator('#fold').click();
    await count(2);
    assert.equal(await other.locator('[data-lx-panel],[data-lx-row]').count(),0);
    assert.equal(await page.locator('#extra').innerHTML(),extra);
    const first=rows.first();
    assert.match(await first.locator('a').innerText(),/northern divide/);
    assert.equal(await first.locator('a').getAttribute('href'),'https://ridge.example/story');
    assert.doesNotMatch(await panel.locator('section').innerText(),/hidden|private/);
    await first.locator('button').focus();await page.keyboard.press('Enter');await count(1);
    await panel.locator('#site').selectOption('');
    await panel.locator('#fold').click();await count(4);
    await first.locator('button').click();await count(3);
    await page.mouse.move(32,32);
    if(capture)await page.screenshot({path:path.join(capture,'action.png')});
    if(process.env.LX_AXE) {
      await page.evaluate(fs.readFileSync(process.env.LX_AXE,'utf8'));
      const issues=await page.evaluate(async()=>(await axe.run('[data-lx-panel],[data-lx-row]')).violations.map(i=>[i.id,i.nodes[0].failureSummary]));
      assert.deepEqual(issues,[]);
    }
    await panel.locator('#zh').click();await count(3);
    await panel.locator('#move').click();assert.ok((await panel.boundingBox()).x<50);
    await panel.locator('#move').click();
    for(const width of [960,1280,1440]){
      await page.setViewportSize({width,height:900});
      assert.ok(await panel.locator('section').evaluate(el=>el.scrollWidth<=el.clientWidth));
    }
    await panel.getByRole('button',{name:'全部还原并退出'}).waitFor();
    await panel.locator('#list button').first().click();await count(4);
    await page.locator('article').first().evaluate((a,html)=>a.insertAdjacentHTML('beforeend',html),card('New card'));
    await count(5);
    const last=page.locator('article .link-preview').last();
    await last.locator('h3').evaluate(el=>el.textContent='Edited heading');
    await rows.last().getByText('Edited heading').waitFor();
    await last.locator('a').evaluate(a=>a.href='https://journal.example/local');
    await count(4);assert.ok(await last.isVisible());
    await last.evaluate(el=>el.remove());
    await panel.locator('#min').click();await panel.locator('#min').click();
    await run(page);assert.equal(await panel.count(),1);
    await panel.locator('#restore').click();await panel.waitFor({state:'detached'});
    assert.equal(await page.locator('main').innerHTML(),original);
    await run(page);await panel.locator('#zh[aria-pressed="true"]').waitFor();
    await panel.locator('#en').click();
    await panel.locator('#restore').click();
    await page.locator('main').evaluate(el=>el.replaceChildren());
    await run(page);
    await panel.getByText(/No matching preview/).waitFor();
    await page.locator('main').evaluate((el,html)=>el.insertAdjacentHTML('beforeend',html),card('Late arrival'));
    await panel.locator('#list button').first().click();await count(1);
    await page.locator('.link-preview').evaluate(el=>el.insertAdjacentHTML('beforeend','<button>New control</button>'));
    await count(0);
    assert.ok(await page.locator('.link-preview').isVisible());
    await panel.locator('#restore').click();
    await page.goto('about:blank');
    const help=ctx.waitForEvent('page');
    await run(page);
    const guide=await help;
    await guide.locator('#zh').waitFor();
    const decoded=await guide.evaluate(async()=>{
      const active=chrome.runtime.getManifest();
      const sizes=[];
      for(const size of [16,32,48,128]){
        const file=active.icons[size];
        const image=new Image();
        image.src=chrome.runtime.getURL(file);
        await image.decode();
        sizes.push([file,active.action.default_icon[size],image.naturalWidth,image.naturalHeight]);
      }
      return sizes;
    });
    assert.deepEqual(decoded,[16,32,48,128].map(n=>[n+'.png',n+'.png',n,n]));
    console.log('Decoded extension and toolbar PNGs:',decoded.map(row=>row.slice(2).join('x')).join(', '));
    await guide.locator('#zh').click();await guide.getByText(/普通网页/).first().waitFor();
    await guide.locator('#en').click();
    await guide.evaluate(async()=>chrome.storage.local.set({lang:'invalid'}));
    await guide.reload();await guide.locator('#en[aria-pressed=true]').waitFor();
    await guide.addInitScript(()=>Object.defineProperty(chrome.storage.local,'get',{value:async()=>{throw new Error('Disabled')}}));
    await guide.addInitScript(()=>Object.defineProperty(chrome.storage.local,'set',{value:async()=>{throw new Error('Disabled')}}));
    await guide.reload();await guide.locator('#zh').click();await guide.locator('#notice').getByText(/本次/).waitFor();
    await guide.locator('#en').click();
    await page.goto('https://journal.example/');await run(page);await panel.waitFor();
    await panel.locator('#restore').click();
    assert.deepEqual(leaks,[]);
    console.log('PASS action, page isolation, selection, dynamic updates, undo, language, restrictions, offline');
  }finally{await ctx.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
