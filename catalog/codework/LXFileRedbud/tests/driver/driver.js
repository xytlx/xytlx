'use strict';
// Disposable extension host only. Never part of the product VSIX.
const v=require('vscode');
const fs=require('node:fs');
const path=require('node:path');
const assert=require('node:assert/strict');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const exec=(...args)=>v.commands.executeCommand(...args);
const run=name=>exec('lxFileRedbud.'+name);
const win=v.window;
const phase=process.env.REDBUD_PHASE;
const dir=process.env.REDBUD_FIXTURE;
const log=msg=>fs.appendFileSync(process.env.REDBUD_LOG+'-'+phase+'.txt',msg+'\n');
const paths=['Archive/notes.md','野外记录/notes.md','Observatory/stations.js','Pipeline/summary.js'];
const show=async(i,column)=>win.showTextDocument(await v.workspace.openTextDocument(
  v.Uri.file(path.join(dir,paths[i]))),{viewColumn:column,preview:false});
const encode=()=>win.visibleTextEditors.map(e=>({
  file:path.relative(dir,e.document.uri.fsPath).split(path.sep).join('/'),
  pane:e.viewColumn, ranges:e.selections.map(s=>[s.anchor.line,s.anchor.character,s.active.line,s.active.character])
})).sort((a,b)=>a.pane-b.pane);
const expected=[
  {file:paths[2],pane:1,ranges:[[3,26,3,22],[5,22,5,27]]},
  {file:paths[3],pane:2,ranges:[[4,17,4,22],[5,20,5,16]]}
];
async function check() {
  const extension=v.extensions.getExtension('xytlx.lx-file-redbud');
  assert.ok(extension);
  await extension.activate();
  log(JSON.stringify({host:v.version,version:extension.packageJSON.version,active:extension.isActive}));
  const roots=v.workspace.workspaceFolders.map(f=>f.name);
  assert.deepEqual(roots,['Observatory','Pipeline','Archive']);
  const focus=()=>exec('lxFileRedbud.files.focus');
  await focus();
  await sleep(700);
  log('focus '+phase);
  if (phase==='save') {
    for(const [i,col] of [[0,1],[1,1],[2,1],[3,2]]) {
      const editor=await show(i,col);
      await run('addActive');
      log('added '+path.basename(editor.document.uri.fsPath));
    }
    for (const editor of win.visibleTextEditors) {
      const want=expected.find(e=>e.pane===editor.viewColumn);
      editor.selections=want.ranges.map(args=>new v.Selection(...args));
    }
    await sleep(400);
    await run('save');
    log('saved '+JSON.stringify(encode()));
    assert.deepEqual(encode(),expected);
    await run('language');
    await sleep(800);
    await exec('workbench.action.closeAllEditors');
    await sleep(400);
    assert.equal(win.visibleTextEditors.length,0);
  } else if (phase==='restore') {
    assert.equal(win.visibleTextEditors.length,0);
    log('startup closed');
    await run('restore');
    await sleep(700);
    log('restored '+JSON.stringify(encode()));
    assert.deepEqual(encode(),expected);
    const tabs=v.window.tabGroups.all.flatMap(g=>g.tabs.map(t=>t.input?.uri?.fsPath));
    assert.equal(new Set(tabs).size,4);
    for (const p of paths) assert.ok(tabs.some(f=>f.toLowerCase()===path.join(dir,p).toLowerCase()));
    await focus();
    await require('./probe').exercise(extension,dir,log);
  }
  assert.deepEqual(v.workspace.workspaceFolders.map(f=>f.name),roots);
  log('PASS '+phase);
}
exports.activate=()=>{
  if (!['save','restore'].includes(phase) || !dir || !process.env.REDBUD_LOG ||
      v.workspace.workspaceFile?.fsPath.toLowerCase()!==path.join(dir,'Atlas.code-workspace').toLowerCase()) return;
  check().catch(e=>log('FAIL '+e.stack)).finally(async()=>{
    if (!process.env.REDBUD_HOLD) {
      await sleep(1000);
      await exec('workbench.action.quit');
    }
  });
};
