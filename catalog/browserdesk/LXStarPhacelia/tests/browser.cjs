'use strict';
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const os=require('node:os');
const {pathToFileURL}=require('node:url');
const file=pathToFileURL(path.resolve(process.argv[2] || 'LXStarPhacelia.html')).href;
const channel=process.argv[3]||'chrome';
const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'star-test-'));
const alpha='https://github.com/TestOrchard/A';
const beta=alpha+'b';
const gamma=alpha+'c';
async function main(){
 const browser=await chromium.launch({channel,headless:true});
 try{
  console.log(os.platform(),os.release(),channel,browser.version());
  const context=await browser.newContext({offline:true,locale:'zh-CN',viewport:{width:1440,height:900}});
  const net=[],errors=[];
  context.on('request',r=>{if(/^https?:/i.test(r.url()))net.push(r.url())});
  const p=await context.newPage();
  p.on('pageerror',e=>errors.push(e.message));
  p.setDefaultTimeout(30000);
  const $=s=>p.locator(s),click=s=>$(s).click(),fill=(s,v)=>$(s).fill(v);
  const lang=()=> $('html').getAttribute('lang');
  const count=async n=>assert.equal(await $('#rows .repo').count(),n);
  async function shot(name){
    await p.mouse.move(1,1);
    await p.evaluate(()=>document.fonts.ready);
    if(process.env.LX_SHOTS) await p.screenshot({path:path.join(process.env.LX_SHOTS,name+'.png'),animations:'disabled'});
  }
  async function checkLayout(){
    assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth &&
      ![...document.querySelectorAll('button,a,input,select,textarea')].some(el=>el.getClientRects().length &&
       !el.innerText?.trim() && !el.getAttribute('aria-label') && !el.labels?.length && !el.title && !el.placeholder && el.tagName!=='SELECT')));
  }
  await p.goto(file);assert.equal(await lang(),'en');await count(9);
  assert.equal(await p.evaluate(()=>localStorage.length),0);
  await checkLayout();await shot('en');
  await click('#facets button[data-tag="Research"]');await click('#facets button[data-tag="Python"]');
  const narrow=await $('#rows .repo').count();assert.ok(narrow>0);
  await click('#any');assert.ok(await $('#rows .repo').count()>narrow);
  await $('#rows input').first().click();await $('#rows input').nth(1).click();
  await shot('action');await click('#zh');assert.equal(await lang(),'zh-CN');
  assert.equal(await $('#rows input:checked').count(),2);
  await checkLayout();await click('#clear');await shot('zh');
  await p.reload();assert.equal(await lang(),'zh-CN');
  await click('#en');await click('#mine');await count(0);
  await $('#add').focus();await p.keyboard.press('Alt+/');await fill('#command','search');
  await p.keyboard.press('Enter');assert.equal(await p.evaluate(()=>document.activeElement.id),'query');
  await p.keyboard.press('Alt+/');await p.keyboard.press('Escape');
  assert.equal(await p.evaluate(()=>document.activeElement.id),'query');
  await click('#add');await fill('#input','wrong');await click('#preview');
  assert.ok(await $('#problem').innerText());assert.equal(await $('#input').inputValue(),'wrong');
  const lines=[alpha,beta,gamma,'BAD',alpha.toLowerCase()].join('\n');
  await fill('#input',lines);await click('#preview');
  assert.equal(await $('#candidates input').count(),3);
  assert.match(await $('#summary').innerText(),/4/);
  await click('#commit');await count(3);
  await click('#selectPage');await click('#batch');await fill('#tags','项目, Lab work');
  await click('#editor [data-lang="zh-CN"]');assert.equal(await $('#tags').inputValue(),'项目, Lab work');
  await click('#apply');await click('#en');
  await $('#rows .edit').first().click();await fill('#tags','Tool');await click('#apply');
  await click('#facets [data-tag="Tool"]');await count(1);
  await fill('#query','TestOrchard');await click('#zh');assert.equal(await $('#query').inputValue(),'TestOrchard');
  assert.equal(await $('#rows a').first().getAttribute('href'),alpha);
  await click('#en');await click('#clear');
  const download=async (type)=>{
    await click('#export');await $('#format').selectOption(type);
    const [d]=await Promise.all([p.waitForEvent('download'),click('#download')]);
    const target=path.join(tmp,d.suggestedFilename());await d.saveAs(target);return target;
  };
  const backup=await download('json');
  const data=JSON.parse(fs.readFileSync(backup));
  assert.equal(data.items.length,3);assert.deepEqual(data.items[0].tags,['项目','Lab work','Tool']);
  assert.equal(fs.readFileSync(await download('txt'),'utf8').trim(),[alpha,beta,gamma].join('\n'));
  async function remove(){
    await click('#selectPage');await click('#batch');await $('#operation').selectOption('delete');
    await click('#apply');await count(0);
  }
  await remove();await click('#undo');await count(3);await remove();
  await click('#add');await $('#file').setInputFiles(backup);await click('#commit');
  await p.reload();await count(3);assert.ok((await $('#rows').innerText()).includes('Tool'));
  await click('#add');await fill('#input','{"version":4}');await click('#preview');
  assert.ok(await $('#problem').innerText());await p.keyboard.press('Escape');
  await click('#demo');await $('#rows .edit').first().click();await fill('#tags','Sample only');await click('#apply');
  await click('#add');await fill('#input',alpha);await click('#preview');await click('#commit');
  await count(3);assert.ok(!await $('#undo').isVisible(),'Do not offer sample undo after a duplicate import');
  await p.evaluate(()=>localStorage.setItem('phacelia.language','de'));await p.reload();assert.equal(await lang(),'en');
  for (const width of [1100,900,720]){
    await p.setViewportSize({width,height:700});await checkLayout();await click('#zh');await checkLayout();await click('#en');
  }
  await p.addInitScript(()=>Object.defineProperty(window,'localStorage',{get(){throw Error('denied')}}));
  await p.reload();await click('#zh');assert.equal(await lang(),'zh-CN');assert.ok(await $('#warning').isVisible());
  await click('#add');await fill('#input',alpha);await click('#preview');await click('#commit');await count(1);
  await download('json');
  assert.deepEqual(errors,[]);assert.deepEqual(net,[]);
  console.log('PASS offline, layouts, language, shortcuts, selection, review, tags, filters, undo, JSON/TXT, reload and disabled storage');
 } finally {await browser.close();}
}
main().catch(e=>{console.error(e);process.exitCode=1});
