'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
const {chromium}=require('playwright');
const html=process.argv[2],channel=process.argv[3];
assert.ok(fs.existsSync(html),'A standalone offline HTML file is required');
const url=pathToFileURL(html).href;
const pref='LXHuddleMantle.lang';
const dir=process.env.RELAY_SHOTS;
const axe=process.env.AXE_JS;
function returnedPacket(packet){
  const {spawnSync}=require('node:child_process');
  const entry=path.join(process.env.RELAY_ADAPTER||path.resolve(__dirname,'../adapter'),'main.cjs');
  const invoke=(id,name,args)=>({id,method:'tools/call',params:{name,arguments:args}});
  const spec={room:packet.room.id,role:'Atlas'};
  const calls=[
    {id:1,method:'initialize',params:{protocolVersion:'2025-11-25',capabilities:{},clientInfo:{name:'Test',version:'1'}}},
    {method:'notifications/initialized'},
    invoke(2,'import_packet',{...spec,packet}),
    invoke(3,'reply',{room:spec.room,from:spec.role,parent:packet.messages[3].id,text:'Reply from a separate process.'}),
    invoke(4,'export_packet',{room:spec.room,role:'Pixel',root:packet.messages[0].id})
  ];
  const input=calls.map(call=>JSON.stringify({jsonrpc:'2.0',...call})).join('\n')+'\n';
  const result=spawnSync(process.execPath,[entry],{input,encoding:'utf8',timeout:5000});
  assert.equal(result.status,0);
  const reply=result.stdout.trim().split('\n').map(line=>JSON.parse(line));
  assert.deepEqual(reply.map(r=>r.id),[1,2,3,4]);
  assert.ok(reply.slice(1).every(r=>r.result&&!r.result.isError));
  return reply[3].result.content[0].text;
}
async function run(){
  const browser=await chromium.launch({channel,headless:true});
  console.log(channel,browser.version(),process.platform);
  const errors=[];
  try{
    const context=await browser.newContext({locale:'zh-CN',offline:true,viewport:{width:1440,height:900}});
    context.setDefaultTimeout(15000);
    context.on('request',r=>{if(/^https?:/.test(r.url()))errors.push(r.url())});
    context.on('page',p=>p.on('pageerror',e=>errors.push(e.message)));
    const page=await context.newPage();
    await page.goto(url);
    const el=sel=>page.locator(sel);
    const click=sel=>el(sel).click();
    const shot=async name=>{
      if(dir)await page.screenshot({path:path.join(dir,name+'.png'),animations:'disabled'});
    };
    async function audit(p){
      if(!axe)return;
      await p.evaluate(fs.readFileSync(axe,'utf8'));
      const problems=await p.evaluate(async()=> (await window.axe.run()).violations.map(v=>[v.id,v.nodes.slice(0,4).map(n=>[n.target,n.failureSummary])]));
      assert.deepEqual(problems,[]);
    }
    const language=()=>el('html').getAttribute('lang');
    assert.equal(await language(),'en');
    assert.equal(await page.evaluate(k=>localStorage.getItem(k),pref),null);
    await el('#answer').waitFor();
    await shot('en');
    await audit(page);
    await click('#sample');
    assert.ok(await el('.thread').count()>=5);
    await el('#answer').fill('保留 draft');
    await el('#zh').focus();await page.keyboard.press('Enter');
    assert.equal(await language(),'zh-CN');
    assert.equal(await el('#answer').inputValue(),'保留 draft');
    await click('#en');
    assert.equal(await el('#answer').inputValue(),'保留 draft');
    await el('#answer').fill('');
    await click('#zh');await page.reload();
    assert.equal(await language(),'zh-CN');
    await page.evaluate(k=>localStorage.setItem(k,'xx'),pref);await page.reload();
    assert.equal(await language(),'en');
    await el('#search').fill('does-not-match');
    assert.equal(await el('.thread').count(),0);
    await el('#search').fill('');
    await click('#sent');await click('#received');await click('#all');
    await click('#help'); await page.keyboard.press('Escape');
    await el('#answer').fill('Keep it on one line. The heron needs room below it.');
    await el('#answer').press('Control+Enter');
    assert.match(await el('#chain').innerText(),/needs room/);
    await click('[data-role="1"]');
    await el('.ack').last().click();
    await click('#export');
    await el('#target').selectOption({label:'Atlas'});
    await shot('action');
    await audit(page);
    const downloading=page.waitForEvent('download');
    await click('#download');
    const packet=JSON.parse(fs.readFileSync(await (await downloading).path(),'utf8'));
    assert.equal(packet.recipient,'Atlas');
    assert.equal(packet.messages.at(-1).kind,'ack');
    assert.equal(new Set(packet.messages.map(m=>m.root)).size,1);
    await click('#newRoom');
    await el('#roomName').fill('潮汐图鉴 · 终校');
    await el('#roles').fill('主编,主编');
    await click('#confirm');
    assert.ok(await el('#fault').innerText());
    await el('#roles').fill('主编，插画师，校对，资料员');
    await click('#confirm');
    assert.equal(await el('.thread').count(),0);
    await click('#compose');
    await el('#subject').fill('封面用哪一版插图？');
    await el('#question').fill('两版都保留了潮间带。白鹭和灯塔，你更推荐哪一版？');
    await click('dialog [data-lang="zh-CN"]');
    assert.equal(await el('#subject').inputValue(),'封面用哪一版插图？');
    await click('#confirm');
    await click('[data-role="1"]');
    await el('#answer').fill('我选白鹭。读者能从鸟的大小，直观判断旁边礁石的尺度。');
    await click('#send');
    await click('[data-role="0"]');await el('.ack').last().click();
    await el('#answer').fill('好的。扉页还需要补一张栖息地示意图吗？');
    await click('#send');
    await click('[data-role="1"]');
    await el('#status').waitFor({state:'hidden'});
    await shot('zh'); await audit(page);
    await click('#compose');await el('#subject').fill('x'.repeat(96));
    await el('#question').fill('<img src=x onerror=alert(1)> & <script>oops</script>');
    await click('#confirm');
    assert.equal(await el('#chain img').count(),0);
    assert.match(await el('#chain').innerText(),/onerror/);
    await click('#import');
    await el('#payload').fill('bad'); await click('#inspect');
    assert.ok(await el('#fault').innerText());
    await el('#packetFile').setInputFiles({name:'input.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(packet))});
    await el('#expected').waitFor();
    await el('#expected').selectOption({label:'Pixel'});
    await click('#confirm');
    assert.ok(await el('#fault').innerText());
    await el('#expected').selectOption({label:'Atlas'});
    await click('#confirm');
    assert.match(await el('#chain').innerText(),/needs room/);
    // Same message IDs are legal in a different room. Neither drafts nor a
    // chosen reply target may follow them into a different conversation.
    await el('#answer').fill('Private draft');
    const other=structuredClone(packet);
    other.room.id='separate';
    for(const m of other.messages)m.room=other.room.id;
    await click('#import');await el('#payload').fill(JSON.stringify(other));
    await click('#inspect');await el('#expected').selectOption({label:'Atlas'});
    await click('#confirm');
    assert.equal(await el('#answer').inputValue(),'','Draft crossed a room boundary');
    await el('#room').selectOption(packet.room.id);
    assert.equal(await el('#answer').inputValue(),'Private draft');
    await click('#en');await click('#export');
    assert.doesNotMatch(await el('#summary').innerText(),/1 threads/);
    await page.keyboard.press('Escape');
    const returned=returnedPacket(packet);
    await click('#import');await el('#payload').fill(returned);
    await click('#inspect');await el('#expected').selectOption({label:'Pixel'});await click('#confirm');
    assert.match(await el('#chain').innerText(),/Reply from a separate process/);
    assert.equal(await el('article').count(),7);
    await click('#import');await el('#payload').fill(returned);
    await click('#inspect');await el('#expected').selectOption({label:'Pixel'});await click('#confirm');
    assert.equal(await el('article').count(),7);
    assert.match(await el('#status').innerText(),/7 duplicates/);
    const fresh=await context.newPage();
    await fresh.addInitScript(()=>Object.defineProperty(window,'localStorage',{get(){throw new Error('blocked')}}));
    await fresh.goto(url);
    await fresh.click('#zh');assert.equal(await fresh.locator('html').getAttribute('lang'),'zh-CN');
    await fresh.reload();assert.equal(await fresh.locator('html').getAttribute('lang'),'en');
    await fresh.click('#export');
    assert.equal(await fresh.locator('#target option:enabled').count(),2,'Scope must not widen by changing recipient');
    await fresh.selectOption('#scope','every');
    assert.equal(await fresh.locator('#target option:enabled').count(),4);
    await fresh.selectOption('#target',{label:'Sage'});
    const sage=JSON.parse(await fresh.locator('#json').inputValue());
    assert.ok(sage.messages.length&&sage.messages.every(m=>[m.to,m.from].includes('Sage')));
    await fresh.keyboard.press('Escape');
    if(typeof fresh.locator('body').ariaSnapshot==='function'){
      const tree=await fresh.locator('body').ariaSnapshot();
      assert.match(tree,/button "Send reply"/);
      assert.match(tree,/heading "Cover illustration"/);
    }
    for(const width of [960,1280,1440]){
      for(const scale of [1,1.25,2]){
        await fresh.setViewportSize({width,height:900});
        await fresh.evaluate(z=>{document.documentElement.style.zoom=z},scale);
        for(const id of ['#zh','#en']){
          await fresh.click(id);
          assert.ok(await fresh.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2),width+' / '+scale);
          await fresh.click('#compose');
          assert.ok(await fresh.locator('#confirm').isVisible());
          await fresh.keyboard.press('Escape');
        }
      }
    }
    // Effective layout widths for desktop page zoom, in addition to CSS zoom.
    await fresh.evaluate(()=>{document.documentElement.style.zoom=1});
    for(const scale of [1.25,2]){
      for(const width of [960,1280,1440]){
        await fresh.setViewportSize({width:Math.floor(width/scale),height:Math.floor(900/scale)});
        assert.ok(await fresh.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
        await fresh.fill('#answer','A short reply');
        await fresh.click('#send');
        assert.match(await fresh.locator('#chain').innerText(),/A short reply/);
      }
    }
    assert.deepEqual(errors,[]);
    console.log('PASS offline, role exchange, file round trip, locale, keyboard, storage, desktop zoom',axe?'and axe':'');
  }finally{await browser.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1});
