'use strict';
const {chromium}=require('playwright');
const {pathToFileURL}=require('node:url');
const path=require('node:path');
const fs=require('node:fs');
const assert=require('node:assert/strict');
const [file,channel='msedge']=process.argv.slice(2);
const url=pathToFileURL(file).href;
const captures=process.env.FJORD_CAPTURES;
const pref='LXOutputFjord.language';
const take=async(page,name)=>{
  if(captures) await page.screenshot({path:path.join(captures,name+'.png'),animations:'disabled'});
};
async function audit(page,label){
  if(!process.env.AXE_PATH) return;
  await page.evaluate(fs.readFileSync(process.env.AXE_PATH,'utf8'));
  const issues=await page.evaluate(async()=> (await axe.run()).violations.map(v=>[v.id,v.nodes.slice(0,3).map(n=>[n.target,n.failureSummary])]));
  assert.deepEqual(issues,[],label+' '+JSON.stringify(issues));
}
async function run(){
  assert.ok(fs.existsSync(file),'build the offline application first');
  const browser=await chromium.launch({channel,headless:true});
  try {
    const requests=[],faults=[];
    const ctx=await browser.newContext({locale:'zh-CN',offline:true,viewport:{width:1440,height:900}});
    ctx.on('request',r=>{if(!/^(file|data|blob):/.test(r.url()))requests.push(r.url())});
    ctx.on('page',p=>p.on('pageerror',e=>faults.push(e.message)));
    await ctx.route(/^https?:/,route=>route.abort());
    const p=await ctx.newPage();
    p.setDefaultTimeout(20000);
    const L=q=>p.locator(q);
    const click=q=>L(q).click();
    const lang=()=>L('html').getAttribute('lang');
    const wait=()=>p.waitForFunction(()=>document.body.dataset.ready==='yes');
    async function upload(raw,name='试验.ipynb'){
      const [chooser]=await Promise.all([p.waitForEvent('filechooser'),click('#open')]);
      await chooser.setFiles({name,mimeType:'application/json',buffer:Buffer.from(raw)});
      await wait();
    }
    const save=async()=>{
      const [download]=await Promise.all([p.waitForEvent('download'),click('#export')]);
      assert.equal(download.suggestedFilename(),'report.html');
      const where=(await download.path())+'.html';
      await download.saveAs(where);
      return {where,html:fs.readFileSync(where,'utf8')};
    };
    await p.goto(url);await wait();
    assert.equal(await lang(),'en');
    assert.equal(await p.evaluate(()=>localStorage.length),0);
    assert.ok(await L('#paper img').evaluate(el=>el.naturalWidth>300));
    await take(p,'en');
    assert.ok((await L('#rows').innerText()).includes('Station summary'));
    assert.ok((await L('meta[http-equiv]').getAttribute('content')).includes("script-src 'sha256-"));
    assert.match(await L('#panel').ariaSnapshot(),/checkbox "Cell 2 · Code"/);
    await click('#focus');assert.ok(await L('#panel').isHidden());await click('#focus');
    await click('#rows .row:nth-child(2) button');
    assert.ok((await L('#detail').innerText()).includes('plot_tides'));
    await p.keyboard.press('Escape');
    await audit(p,'sample');
    await click('#errors');
    assert.equal(await L('#rows .row').count(),1);
    await click('#columns button:last-child');
    assert.equal(await L('#i6-output').isChecked(),true);
    await click('#columns button:last-child');
    await click('#blank');
    assert.equal(await L('#rows .row').count(),1);
    await click('#all');
    await click('#i1-code');
    await click('#i1-run');
    await click('#zoomIn');
    await click('#zh');
    assert.equal(await lang(),'zh-CN');
    assert.ok(await L('#i1-code').isChecked());
    assert.ok(await L('#i1-run').isChecked());
    assert.equal(await L('#zoom').innerText(),'110%');
    await click('#zoom');
    await L('#scroll').evaluate(e=>e.scrollTop=335);
    await take(p,'zh');
    await audit(p,'Chinese');
    await p.reload();await wait();
    assert.equal(await lang(),'zh-CN');
    await click('#en');
    await L('#help').focus();await p.keyboard.press('Enter');
    await L('#guide[open]').waitFor();await p.keyboard.press('Escape');
    await click('#i1-code');await click('#i1-run');
    await click('#preview');
    await L('#proof[open]').waitFor();
    await take(p,'action');
    await audit(p,'print preview');
    await p.keyboard.press('Escape');
    await click('#reset');
    assert.equal(await L('#i1-code').isChecked(),false);
    for(const [width,height,zoom] of [[960,720,1],[1280,800,1],[1440,900,1.25],[1440,900,2],[960,720,2]]){
      await p.setViewportSize({width,height});
      await p.evaluate(z=>document.documentElement.style.zoom=z,zoom);
      for(const key of ['zh','en']){
        await click('#'+key);
        const bad=await p.evaluate(()=>['html','body','header','#tools','#sheet','#panel','#rows','#paper'].filter(s=>{
          const e=document.querySelector(s);return !e||e.scrollWidth>e.clientWidth+2;
        }));
        assert.deepEqual(bad,[],[width,zoom,key,bad].join(' '));
        await click('#errors');await click('#all');
      }
      await p.evaluate(()=>document.documentElement.style.zoom='1');
      await p.setViewportSize({width:Math.floor(width/zoom),height:Math.floor(height/zoom)});
      assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
      await click('#preview');await p.keyboard.press('Escape');
    }
    await p.setViewportSize({width:1280,height:850});
    const longNotebook=JSON.stringify({nbformat:4,cells:Array.from({length:30},(_,i)=>({
      cell_type:'code',source:'x = '+i,execution_count:i,outputs:[{output_type:'stream',name:'stdout',text:'Row '+i}]
    }))});
    await upload(longNotebook);
    await click('#i29-code');
    assert.ok(await L('#scroll').evaluate(e=>e.scrollTop>0));
    await click('#zh');assert.ok(await L('#i29-code').isChecked());
    await click('#en');
    const pixels=await p.evaluate(()=>{
      const c=document.createElement('canvas');c.width=37;c.height=23;
      const g=c.getContext('2d');g.fillStyle='#ad2570';g.fillRect(0,0,37,23);
      return ['image/png','image/jpeg'].map(m=>c.toDataURL(m).split(',')[1]);
    });
    const binary=Buffer.from(pixels[1],'base64');
    const jpg=Buffer.concat([binary.subarray(0,2),Buffer.from([255,254,0,12]),Buffer.from('DROP_JMETA'),binary.subarray(2)]).toString('base64');
    const code=(source,outputs)=>({cell_type:'code',execution_count:93527,source,outputs});
    const image=data=>({output_type:'display_data',data});
    const data=JSON.stringify({nbformat:4,metadata:{s:'DROP_META'},cells:[
      {cell_type:'markdown',source:['# 概览\n','<img src="https://example.invalid/x">']},
      code('DROP_SOURCE',[{output_type:'stream',text:'保留数据</pre><script>throw 1</script>'},
        image({'image/png':pixels[0],'text/plain':'DROP_FALLBACK'}),image({'image/jpeg':jpg}),
        image({'image/svg+xml':'DROP_SVG','text/html':'DROP_HTML','application/javascript':'DROP_JS'}),
        image({'image/png':Buffer.from('<svg/>').toString('base64')})]),
      code('DROP_SECOND',[{output_type:'execute_result',data:{'text/plain':['DROP_OUTPUT']}}]),
      code('DROP_DEBUG',[{output_type:'error',ename:'Boom',traceback:['DROP_TRACE']}]),
      {cell_type:'raw',source:'末尾'}, {cell_type:'markdown',source:' '}]});
    await upload(data,'汉'.repeat(96)+'.ipynb');
    assert.equal(await L('#rows .row').count(),6);
    assert.ok(await L('#skipped').isVisible());
    await L('#i2-output').focus();
    await p.keyboard.press('Space');
    assert.equal(await L('#i2-output').isChecked(),false);
    await click('#zh'); await click('#errors');
    await audit(p,'synthetic import');
    await click('#preview');
    const content=await L('#proof .paper').textContent();
    assert.ok(content.includes('保留数据')&&!content.includes('DROP_'));
    const pdf=await p.pdf({format:'A4',printBackground:true});
    assert.ok(pdf.length>1000);
    if(captures)fs.writeFileSync(path.join(captures,'proof.pdf'),pdf);
    await p.keyboard.press('Escape');
    const {where,html}=await save();
    assert.doesNotMatch(html,/DROP_|93527|<script|<svg|<a |<iframe|<object|<link|<video/i);
    assert.match(html,/概览[\s\S]+保留数据[\s\S]+末尾/);
    assert.match(html,/lang="zh-CN"/);
    const page=await ctx.newPage();page.setDefaultTimeout(15000);
    await page.goto(pathToFileURL(where).href);
    assert.equal(await page.locator('main').textContent(),content);
    assert.equal(await page.locator('script,svg,iframe,a,object,link,form,[onerror],[onclick]').count(),0);
    const imgs=await page.locator('img').evaluateAll(imgs=>imgs.map(i=>[i.naturalWidth,i.naturalHeight,i.src]));
    assert.equal(imgs.length,2);
    for (const [w,h,src] of imgs){
      assert.equal(w*h,37*23);assert.match(src,/^data:image\/(jpeg|png);base64,/);
      assert.ok(!Buffer.from(src.split(',')[1],'base64').includes('DROP_JMETA'));
    }
    await page.close();
    await click('#en');
    assert.equal(await L('#i2-output').count(),0);
    await click('#all');
    assert.equal(await L('#i2-output').isChecked(),false);
    await click('#i1-code');
    const second=await save();
    assert.match(second.html,/DROP_SOURCE/);
    assert.doesNotMatch(second.html,/DROP_OUTPUT|DROP_SECOND|DROP_TRACE|DROP_META|93527/);
    await click('#i1-code');
    for(const invalid of ['{','{"nbformat":3,"cells":[]}',Buffer.alloc(16*1048576+1),Buffer.from([255,255])]){
      await upload(invalid);
      assert.ok(await L('#notice[role=alert]').isVisible());
      assert.ok((await L('#paper').textContent()).includes('保留数据'));
    }
    await upload('{"nbformat":4,"cells":[]}');
    assert.ok(await L('#export').isDisabled());
    await click('#sample');await wait();
    assert.ok(await L('#export').isEnabled());
    await p.evaluate(k=>localStorage.setItem(k,'xx'),pref);
    await p.reload();await wait();
    assert.equal(await lang(),'en');
    await p.addInitScript(()=>Object.defineProperty(window,'localStorage',{get(){throw Error('storage disabled')}}));
    await p.reload();await wait();
    await click('#zh');assert.equal(await lang(),'zh-CN');
    await click('#en');assert.equal(await lang(),'en');
    assert.deepEqual(requests,[]);assert.deepEqual(faults,[]);
    console.log(channel,browser.version(),'PASS. No network requests or page errors. axe:',!!process.env.AXE_PATH);
  } finally { await browser.close(); }
}
run().catch(e=>{console.error(e);process.exitCode=1});
