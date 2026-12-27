'use strict';
const assert = require('node:assert/strict');

// Read the result during the actual click, before a queued native close event
// could repair stale state. No polling or artificial delays.
async function observeConfirmation(page) {
  await page.evaluate(()=>{
    const button=document.getElementById('confirm');
    button.addEventListener('click',()=>{
      window.confirmResult={
        open:document.querySelector('dialog').open,
        candidates:document.querySelectorAll('#choices input').length,
        head:document.querySelector('#lead .address')?.textContent || '',
        done:document.querySelectorAll('#progress .entry').length,
        draft:document.querySelector('#text').value
      };
    },{once:true});
    window.confirmResult=null;
  });
}
async function assertCleared(page) {
  const now=await page.evaluate(()=>window.confirmResult);
  assert.equal(now.candidates,0,'clear must finish inside the confirmation click');
  assert.deepEqual(now,{open:false,candidates:0,head:'',done:0,draft:''});
  assert.ok(await page.isDisabled('#undo'));
  assert.ok(await page.isDisabled('#export'));
  assert.ok(await page.isDisabled('#clear'));
}

async function checkDialogs(page) {
  const click=id=>page.click('#'+id);
  const original=await page.locator('html').getAttribute('lang');
  const file=(name,text)=>page.setInputFiles('#file',{
    name,mimeType:name.endsWith('.json')?'application/json':'text/plain',buffer:Buffer.from(text)
  });
  const snapshot=()=>page.evaluate(()=>({
    draft:document.querySelector('#text').value,
    base:document.querySelector('#base').value,
    options:[...document.querySelectorAll('#choices input')].map(i=>[i.checked,i.disabled]),
    queue:[...document.querySelectorAll('#shelf .address')].map(i=>i.textContent),
    progress:document.querySelector('#progress').textContent
  }));
  const json=JSON.stringify({format:'LXTabSamara/1',
    pending:[{url:'https://replace.test/new',title:'New'}],
    done:[{kind:'skipped',item:{url:'https://replace.test/old',title:'Old'}}]});
  for (const language of ['en','zh']) {
    await click(language);
    const draft=Array.from({length:7},(_,i)=>'/link-'+i).join('\n');
    await page.fill('#text',draft);
    await page.fill('#base','https://original.test/');
    await click('review');await click('add');await click('skip');
    const saved=await snapshot();
    assert.equal(saved.options.length,7);
    assert.equal(saved.queue.length,7);
    assert.equal(saved.queue[0],'https://original.test/link-1');
    assert.equal(saved.draft,draft);

    for (const action of ['clear','replace']) {
      for (const dismiss of ['cancel','Escape']) {
        if (action==='clear') await click('clear');
        else await file('queue.json',json);
        await page.locator('#modal[open]').waitFor();
        const labels=language==='en'?['Clear','Replace']:['清空','替换'];
        assert.equal(await page.innerText('#confirm'),labels[action==='clear'?0:1]);
        if (dismiss==='cancel') await click('cancel');
        else await page.keyboard.press('Escape');
        assert.equal(await page.locator('#modal[open]').count(),0);
        assert.deepEqual(await snapshot(),saved);
      }
    }

    // Open the second dialog in the same task, then deliver the first close
    // while the second is open. Its confirmation must remain attached.
    const rapid=await page.evaluate(async()=>{
      const by=id=>document.getElementById(id);
      const modal=by('modal');
      by('clear').click();
      const previousClosed=new Promise(resolve=>modal.addEventListener('close',resolve,{once:true}));
      by('cancel').click();
      by('clear').click();
      await previousClosed;
      const before=[modal.open,by('choices').childElementCount];
      const closed=new Promise(resolve=>modal.addEventListener('close',resolve,{once:true}));
      by('confirm').click();
      const immediate=by('choices').childElementCount;
      by('guide').click();
      await closed;
      const after=[modal.open,by('confirm').hidden,by('choices').childElementCount];
      by('cancel').click();
      return {before,immediate,after};
    });
    assert.deepEqual(rapid,{before:[true,7],immediate:0,after:[true,true,0]});
    assert.deepEqual(await snapshot(),{draft:'',base:'',options:[],queue:[],progress:''});

    await page.fill('#text','https://original.test/keep-until-confirm');
    await file('queue.json',json);
    await page.locator('#modal[open]').waitFor();
    await observeConfirmation(page);
    await click('confirm');
    assert.deepEqual(await page.evaluate(()=>window.confirmResult),
      {open:false,candidates:0,head:'https://replace.test/new',done:1,draft:''});
    await click('undo');
    assert.equal(await page.innerText('#lead .address'),'https://replace.test/old');
    const restored=await snapshot();
    await file('bad.json','{"format":"broken"}');
    await page.locator('#status.warning').waitFor();
    assert.deepEqual(await snapshot(),restored);

    const list='https://text.test/a\nhttps://text.test/b';
    await file('list.txt',list);
    await page.locator('#modal[open]').waitFor();
    await observeConfirmation(page);
    await click('confirm');
    assert.deepEqual(await page.evaluate(()=>window.confirmResult),
      {open:false,candidates:2,head:'',done:0,draft:list});
    await click('add');
    await click('clear');
    await observeConfirmation(page);
    await click('confirm');
    await assertCleared(page);
    console.log('PASS dialogs',language,'cancel, Esc, rapid reopen, JSON/TXT, same-click clear');
  }
  await click(original==='en'?'en':'zh');
}
module.exports={checkDialogs,observeConfirmation,assertCleared};
