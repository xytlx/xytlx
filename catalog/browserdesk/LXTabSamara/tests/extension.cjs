const {launch,shot,check,channel,assert,fs}=require('./support.cjs');
const {checkDialogs,observeConfirmation,assertCleared}=require('./dialogs.cjs');
const path=require('node:path');
const folder=path.resolve(process.argv[2]||'extension');
const titles=['How a river finds its course','Drawing a watershed','Field notes from the delta','Inside a shifting estuary','A guide to tidal marshes','Reading the floodplain','The life of a sandbar'];
const hosts=['atlas.test','atlas.test','fieldnotes.test','tides.test','tides.test','fieldnotes.test','atlas.test'];
const entries=titles.map((t,i)=>'<p><a href="'+(i?'https://'+hosts[i]+'/journal/'+t.toLowerCase().replaceAll(' ','-'):'../river')+'">'+t+'</a></p>').join('');
const source='<base href="https://atlas.test/books/"><a href="/outside">Outside</a><section>'+entries+
  '<a href="/river">Repeated</a><a href="javascript:void(0)">Invalid</a><a href="https://x:y@denied.test">Private</a></section>';
async function main() {
  assert.ok(fs.existsSync(path.join(folder,'manifest.json')),'unpacked toolbar action must be available');
  const manifest=JSON.parse(fs.readFileSync(path.join(folder,'manifest.json')));
  assert.deepEqual(manifest.permissions.slice().sort(),['activeTab','scripting']);
  assert.ok(!manifest.host_permissions && !manifest.content_scripts && !manifest.commands);
  const {context,errors}=await launch(true);
  try {
    const requests=[];
    await context.route(/^https?:/, async route=>{
      const url=route.request().url();
      const page=url==='https://seed.test/'?source:url==='https://other.test/'?'<a href="https://other.test/private">Other</a>':'Destination';
      if(page==='Destination') requests.push(url);
      await route.fulfill({contentType:'text/html',body:page});
    });
    const first=context.pages()[0], second=await context.newPage();
    await second.goto('https://other.test/');
    await first.goto('https://seed.test/');
    await first.bringToFront();
    const cdp=await context.browser().newBrowserCDPSession();
    const {id}=await cdp.send('Extensions.loadUnpacked',{path:folder});
    const isWorker=w=>w.url()==='chrome-extension://'+id+'/worker.js';
    const worker=context.serviceWorkers().find(isWorker) || await context.waitForEvent('serviceworker',isWorker);
    assert.ok(await worker.evaluate(()=>chrome.action.onClicked.hasListeners()));
    console.log('Installed',manifest.name,'with toolbar listener');
    async function invoke(tab) {
      await tab.bringToFront();
      console.log('Triggering on',tab.url());
      const {targetInfos}=await cdp.send('Target.getTargets',{filter:[{type:'tab'}]});
      const targetInfo=targetInfos.find(t=>t.url===tab.url());
      assert.ok(targetInfo,'active synthetic tab');
      const [ui]=await Promise.all([context.waitForEvent('page'),
        cdp.send('Extensions.triggerAction',{id,targetId:targetInfo.targetId})]);
      await ui.waitForURL('chrome-extension://'+id+'/**');
      await ui.waitForSelector('body[data-ready]');
      return ui;
    }
    await first.evaluate(()=>getSelection().selectAllChildren(document.querySelector('section')));
    const ui=await invoke(first);
    const text=await ui.locator('body').innerText();
    assert.ok(text.includes(titles[0]) && !text.includes('Outside') && !text.includes('Other'),text);
    assert.equal(await ui.locator('#choices input').count(),7);
    assert.equal(await ui.locator('html').getAttribute('lang'),'en');
    assert.equal(await ui.title(),'LXTabSamara');
    assert.match(text,/2 rejected/);
    assert.match(text,/1 duplicate/);
    await ui.selectOption('#domain','tides.test');
    assert.equal(await ui.locator('#choices input:visible').count(),2);
    await ui.selectOption('#domain','');
    await ui.locator('#choices input').last().uncheck();
    await ui.click('#add');
    assert.equal(await ui.locator('#queue .entry').count(),5);
    assert.deepEqual(requests,[]);
    await check(ui);
    const count=context.pages().length;
    const [tab]=await Promise.all([context.waitForEvent('page'),ui.click('#next')]);
    await tab.waitForURL('https://atlas.test/river');
    assert.equal(context.pages().length,count+1);
    assert.deepEqual(requests,['https://atlas.test/river']);
    assert.equal(first.url(),'https://seed.test/');
    assert.equal(second.url(),'https://other.test/');
    await ui.bringToFront();
    await ui.locator('#lead').getByText(titles[1]).waitFor();
    await ui.mouse.move(10,10);
    await shot(ui,'action-'+channel);
    for(const factor of [1.25,2,1]) {
      const zoom=await ui.evaluate(async z=>{
        const tab=await chrome.tabs.getCurrent();
        await chrome.tabs.setZoom(tab.id,z);
        return chrome.tabs.getZoom(tab.id);
      },factor);
      assert.ok(Math.abs(zoom-factor)<0.01);
      await check(ui);
    }
    const [dl]=await Promise.all([ui.waitForEvent('download'),ui.click('#export')]);
    const result=JSON.parse(fs.readFileSync(await dl.path(),'utf8'));
    assert.equal(result.done[0].item.url,'https://atlas.test/river');
    assert.equal(result.pending.length,5);
    await ui.click('#zh');
    await ui.click('#undo');
    await ui.locator('#lead').getByText(titles[0]).waitFor();
    await observeConfirmation(ui);
    await ui.click('#clear'); await ui.click('#confirm');
    assert.equal(await ui.locator('#choices input').count(),0);
    assert.equal(await ui.locator('#text').inputValue(),'');
    assert.ok(!await ui.evaluate(()=>document.body.textContent.includes('fieldnotes.test')));
    assert.ok(!(await ui.locator('body').innerText()).includes('atlas.test'));
    assert.deepEqual(await ui.evaluate(()=>[Object.values(localStorage),sessionStorage.length,location.hash]),[['zh-CN'],0,'']);
    await assertCleared(ui);
    await checkDialogs(ui);
    const protectedTab=await context.newPage();
    await protectedTab.goto('chrome://version/');
    const denied=await invoke(protectedTab);
    assert.match(await denied.innerText('#status'),/无法读取/);
    await denied.fill('#text','https://recover.test');
    await denied.click('#review');
    await denied.click('#add');
    assert.match(await denied.innerText('#lead'),/recover.test/);
    const manual=await invoke(second);
    assert.equal(await manual.locator('#choices input').count(),1);
    assert.equal(await manual.locator('#choices :checked').count(),0);
    await manual.locator('#choices input').check();
    await manual.click('#add');
    assert.match(await manual.innerText('#lead'),/other.test/);
    await manual.click('#en');
    await manual.reload();
    await manual.waitForSelector('body[data-ready]');
    assert.ok(!(await manual.innerText('body')).includes('other.test'));
    assert.deepEqual(requests,['https://atlas.test/river']);
    assert.deepEqual(errors,[]);
    console.log('PASS toolbar, selection, isolation, permissions, single open, undo, clear, restrictions, manual recovery');
  }finally{await context.close();}
}
main().catch(e=>{console.error(e); process.exitCode=1;});
