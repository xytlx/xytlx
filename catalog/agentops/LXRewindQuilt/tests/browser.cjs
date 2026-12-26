'use strict';
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const path=require('node:path'), fs=require('node:fs'), os=require('node:os');
const {pathToFileURL}=require('node:url');
const [html,channel='msedge',shots]=process.argv.slice(2);
async function main(){
  const b=await chromium.launch({channel,headless:true});
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'lxq-browser-'));
  try {
    const ctx=await b.newContext({offline:true,locale:'zh-CN',viewport:{width:1440,height:980}});
    const page=await ctx.newPage();
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    page.on('request',r=>{if(/^https?:/.test(r.url())) errors.push(r.url())});
    page.setDefaultTimeout(6000);
    const $=s=>page.locator(s);
    const click=id=>$('#'+id).click();
    const lang=()=> $('html').getAttribute('lang');
    const snap=async name=>{if(shots)await page.screenshot({path:path.join(shots,name+'.png'),animations:'disabled'})};
    await page.goto(pathToFileURL(path.resolve(html)).href);
    assert.equal(await lang(),'en');
    await $('#rows input:checked').first().waitFor();
    const audit=async state=>{
      if(!process.env.LXQ_AXE)return;
      await page.addScriptTag({content:fs.readFileSync(process.env.LXQ_AXE,'utf8')});
      await page.waitForTimeout(220);
      const findings=await page.evaluate(async()=> (await axe.run()).violations.map(v=>[v.id,v.nodes.slice(0,4).map(n=>[n.target,n.failureSummary])]));
      console.log(state,JSON.stringify(findings));
      assert.deepEqual(findings,[]);
    };
    await snap('en');await audit('sample');
    const tree=await $('main').ariaSnapshot();
    assert.match(tree,/heading "Change ledger"/);
    assert.match(tree,/button "New checkpoint"/);
    assert.match(tree,/checkbox "Recover src\/theme\/colors.ts"/);
    await $('#rows input').first().focus();await page.keyboard.press('Space');
    const count=await $('#rows input:checked').count();
    await click('zh'); assert.equal(await lang(),'zh-CN');
    assert.equal(await $('#rows input:checked').count(),count);
    await snap('zh');await audit('zh');
    await page.reload();assert.equal(await lang(),'zh-CN');
    await click('en'); await page.reload();assert.equal(await lang(),'en');
    const save=async(id,name)=>{
      const [d]=await Promise.all([page.waitForEvent('download'),click(id)]);
      const dest=path.join(dir,name);await d.saveAs(dest); return dest;
    };
    const demo=path.join(dir,'atlas-studio');
    const write=(name,buf)=>{
      const dest=path.join(demo,name);
      fs.mkdirSync(path.dirname(dest),{recursive:true});fs.writeFileSync(dest,buf)
    };
    const source={
      'src/engine.ts':'export function advance(t: number) {\n  return t + 1\n}\n',
      'src/色板.ts':'export const tone = 0x8a351c;\n',
      'src/views/Timeline.tsx':'export const Timeline = () => "Week";\n',
      'docs/notes.md':'Uncommitted draft\n','assets/icon.bin':Buffer.from([0,255,1,2]),
      'tests/engine.ts':'advance(0)\n','README.md':'# Atlas studio\n'
    };
    for(const [k,v] of Object.entries(source))write(k,v);
    write('.env','FILTERED');write('dist/result','FILTERED');
    const cli=(...args)=>require('node:child_process').execFileSync(process.execPath,
      [process.env.LXQ_ADAPTER||path.resolve(__dirname,'../adapter/main.cjs'),...args],{cwd:dir,encoding:'utf8'});
    cli('capture','--workspace',demo,'--all','--out','from-cli.lxq');
    await $('#packInput').setInputFiles(path.join(dir,'from-cli.lxq'));
    await $('#afterPick').waitFor();
    const wrong=path.join(dir,'different');
    fs.mkdirSync(wrong);fs.writeFileSync(path.join(wrong,'x'),'x');
    await $('#afterInput').setInputFiles(wrong);
    await $('#error').waitFor({state:'visible'});
    await $('#afterInput').setInputFiles(demo);
    await $('#rows tr[data-status="unchanged"]').first().waitFor();
    assert.equal(await $('#rows tr[data-status="unchanged"]').count(),7);
    await click('new');
    const only=path.join(dir,'filtered-project');
    fs.mkdirSync(only);fs.writeFileSync(path.join(only,'credentials.json'),'FILTERED');
    await $('#beforeInput').setInputFiles(only);
    await page.waitForFunction(()=>document.getElementById('pickStats').textContent.includes('No eligible'));
    assert.ok(await $('#capture').isDisabled());
    await $('#beforeInput').setInputFiles(demo);
    await $('#selectBefore').check();
    await $('#pickList input[data-path="docs/notes.md"]').uncheck();
    await audit('picker');
    const pkg=await save('capture','from-page.lxq');
    const q=require('../adapter/core.js');
    const decoded=await q.decode(fs.readFileSync(pkg));
    assert.equal(decoded.files.get('docs/notes.md'),null);
    assert.equal(decoded.files.size,7);
    const cliReport=JSON.parse(cli('compare','--workspace',demo,'--pack',pkg));
    assert.equal(cliReport.entries.filter(r=>r.status==='excluded').length,1);
    assert.ok(!fs.readFileSync(pkg).includes('FILTERED'));
    await page.reload();
    await $('#packInput').setInputFiles({name:'bad.lxq',mimeType:'application/octet-stream',buffer:Buffer.from('bad')});
    await $('#error').waitFor({state:'visible'});
    await $('#packInput').setInputFiles(pkg);
    await $('#afterPick').waitFor();
    write('src/engine.ts',source['src/engine.ts'].replace('+ 1','+ 2'));
    write('assets/icon.bin',Buffer.from([0,255,1,3]));
    write('src/new.ts','export default 12;');
    fs.unlinkSync(path.join(demo,'src/色板.ts'));
    await $('#afterInput').setInputFiles(demo);
    await $('#rows tr[data-status="deleted"]').waitFor();
    assert.equal(await $('#rows tr[data-status="changed"]').count(),2);
    assert.equal(await $('#rows tr[data-status="added"]').count(),1);
    assert.equal(await $('#rows tr[data-status="excluded"]').count(),1);
    await $('#rows input[data-path="assets/icon.bin"]').check();
    await $('#rows input[data-path="src/色板.ts"]').check();
    await click('zh'); await click('en');
    await $('#rows button[data-path="src/engine.ts"]').click();
    await $('#detail').waitFor();await page.keyboard.press('Escape');
    const zip=await save('export','result.zip');
    const buf=fs.readFileSync(zip);let off=0;const files=new Map();
    while(buf.readUInt32LE(off)===0x04034b50){
      const size=buf.readUInt32LE(off+18), n=buf.readUInt16LE(off+26);
      const filename=buf.toString('utf8',off+30,off+30+n);
      off+=30+n+buf.readUInt16LE(off+28);
      files.set(filename,buf.subarray(off,off+size));off+=size;
    }
    assert.equal(buf.readUInt32LE(off),0x02014b50);
    assert.equal(files.size,3);assert.deepEqual(files.get('originals/assets/icon.bin'),source['assets/icon.bin']);
    assert.equal(files.get('originals/src/色板.ts').toString(),source['src/色板.ts']);
    assert.equal(JSON.parse(files.get('manifest.json')).entries.length,8);
    assert.equal(fs.readFileSync(path.join(demo,'assets/icon.bin'))[3],3);
    await snap('action');await audit('export');
    if(shots)fs.copyFileSync(zip,path.join(shots,'verified.zip'));
    const layouts=async()=>{
      for(const [w,z] of [[1440,1],[1280,1],[960,1],[1280,1.25],[1440,2],[960,2]]){
        await page.setViewportSize({width:w,height:980});
        await page.evaluate(zoom=>document.documentElement.style.zoom=zoom,z);
        const overflow=await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth);
        assert.ok(overflow<=1,'overflow '+[w,z,overflow]);
      }
      await page.evaluate(()=>document.documentElement.style.zoom=1);
      await page.setViewportSize({width:1440,height:980});
    };
    await layouts();await click('zh');await layouts();
    const report=await save('report','zh.json');
    assert.match(JSON.parse(fs.readFileSync(report)).note,/原件/);
    await click('en');
    await $('#packInput').setInputFiles(pkg);await $('#markEmpty').waitFor();
    await click('markEmpty');await page.keyboard.press('Escape');
    await click('markEmpty');await click('emptyGo');
    assert.equal(await $('#rows tr[data-status="deleted"]').count(),6);
    page.once('dialog',d=>d.accept());await click('sample');
    await $('#filter-changed').click();
    assert.equal(await $('#rows tr:not([data-status="changed"])').count(),0);
    await $('#search').fill('nothing-in-the-sample');
    await $('#noResults').waitFor();
    await $('#search').fill('');
    await click('help');await page.keyboard.press('Escape');
    const deep='src/'+'LongProjectName'.repeat(9)+'文件.ts';
    write(deep,'original');
    await click('new');await $('#beforeInput').setInputFiles(demo);
    await $('#selectBefore').check();
    const longPkg=await save('capture','long.lxq');
    assert.equal((await q.decode(fs.readFileSync(longPkg))).files.get(deep).length,8);
    write(deep,'revision');
    await $('#afterInput').setInputFiles(demo);
    await $('#rows input[data-path="'+deep+'"]').check();
    await click('zh');await layouts();await click('en');
    assert.equal(await $('#rows input:checked').count(),1);
    await page.evaluate(()=>localStorage.setItem('LXRewindQuilt.lang','fr'));
    await page.reload();assert.equal(await lang(),'en');
    await ctx.addInitScript(()=>Object.defineProperty(window,'localStorage',{get(){throw Error('denied')}}));
    await page.reload();await click('zh');assert.equal(await lang(),'zh-CN');
    await page.reload();assert.equal(await lang(),'en');
    console.log(channel,b.version(),'offline • selection, import, export, keyboard, languages and desktop layouts OK');
    assert.deepEqual(errors,[]);
  }finally{await b.close();fs.rmSync(dir,{recursive:true,force:true})}
}
main().catch(e=>{console.error(e);process.exitCode=1});
