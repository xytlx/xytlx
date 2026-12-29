'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const os = require('node:os');
const { start } = require('../host');
const core = require('../core');

async function setup(t, options={}) {
  const dir=await fs.mkdtemp(path.join(os.tmpdir(),'worksets-'));
  t.after(()=>fs.rm(dir,{recursive:true,force:true}));
  const file=path.join(dir,'中文.md');
  await fs.writeFile(file,'hello\nworld');
  const calls={}, opened=[], prompts=[], warnings=[], choices=[], saves=[], inputs=[];
  const uri=fsPath=>({fsPath,scheme:'file'});
  const store=options.store||{};
  const memory={
    get(k){return store[k];},
    async update(k,v){if(options.fail) throw Error('failed'); store[k]=structuredClone(v);}
  };
  const noop=()=>({dispose(){}});
  const tree={dispose(){},selection:[]};
  const win={
    visibleTextEditors:[],createTreeView(id,o){tree.provider=o.treeDataProvider;return tree;},
    onDidChangeTextEditorSelection:noop, onDidChangeTextEditorViewColumn:noop,
    onDidChangeTextEditorVisibleRanges:noop,onDidChangeVisibleTextEditors:noop,
    showOpenDialog:async ()=>prompts.shift(),showSaveDialog:async()=>saves.shift(),
    showInputBox:async()=>inputs.shift(),
    showQuickPick:async items=>{const choice=choices.shift();return typeof choice==='function'?choice(items):items[choice];},
    showWarningMessage:async (msg,...args)=>{warnings.push(msg);return options.confirm?args.at(-1):undefined;},
    showErrorMessage:async msg=>{warnings.push(msg);}, showInformationMessage:noop,
    withProgress:async (_,fn)=>fn({report(){}},{isCancellationRequested:false}),
    async showTextDocument(doc,opt) {
      const ed={document:doc, viewColumn:opt.viewColumn,revealRange(){}};
      opened.push(ed);return ed;
    }
  };
  class Range {constructor(...args){this.args=args;}}
  const v={
    Uri:{file:uri},TreeItem:class {constructor(label){this.label=label;}},
    EventEmitter:class {event(){}fire(){}dispose(){}}, ThemeIcon:class {},
    TreeItemCollapsibleState:{Expanded:2},QuickPickItemKind:{Separator:-1},
    ProgressLocation:{Notification:1},Selection:Range,Range,Position:Range,
    TextEditorRevealType:{AtTop:1,InCenterIfOutsideViewport:2},
    commands:{registerCommand(id,fn){calls[id]=fn;return noop();},executeCommand:async()=>{}},
    window:win,workspace:{isTrusted:options.trusted!==false,workspaceFolders:[],
      async openTextDocument(u){return {uri:u,validatePosition:p=>p,lineCount:2};}}
  };
  const session=await start(v,{subscriptions:[],workspaceState:memory,globalState:memory});
  t.after(()=>session.dispose());
  const run=(cmd,...args)=>calls['lxFileRedbud.'+cmd](...args);
  return {dir,file,uri,store,win,tree,opened,prompts,warnings,choices,inputs,saves,run,
    labels:()=>tree.provider.getChildren().map(x=>tree.provider.getTreeItem(x).label)};
}

test('first run, storage error, language switch, add and remove only a reference',async t=>{
  const h=await setup(t,{fail:true,confirm:true,store:{language:'de'}});
  assert.ok(h.labels().includes('Add files…'));
  h.prompts.push([h.uri(h.file)]);
  await h.run('add');
  await h.run('language');
  assert.ok(h.labels().includes('添加文件…'));
  assert.ok(h.warnings.length);
  await h.run('restore');
  assert.equal(h.opened[0].document.uri.fsPath,h.file);
  await h.run('language');
  assert.ok(h.labels().includes('Add files…'));
  const row=h.tree.provider.getChildren().find(x=>x.label==='中文.md');
  h.choices.push(items=>items.find(i=>i.label.includes('Remove')));
  await h.run('item',row);
  assert.ok(!h.labels().includes('中文.md'));
  assert.equal(await fs.readFile(h.file,'utf8'),'hello\nworld');
});
test('import cancellation, explicit approval, and forged command target',async t=>{
  const options={};
  const h=await setup(t,options);
  const file=path.join(h.dir,'incoming.json');
  await fs.writeFile(file,core.encode({name:'One',rows:core.add([],[h.file],'')},[]));
  for(const allow of [false,true]) {
    options.confirm=allow;
    h.prompts.push([h.uri(file)],[h.uri(h.dir)]);
    h.choices.push(items=>items[0]);
    await h.run('import');
    assert.equal(h.labels().includes('中文.md'),allow);
    assert.equal(h.opened.length,0);
  }
  await h.run('open',{file:h.file});
  assert.equal(h.opened.length,0);
  await h.run('restore');
  assert.equal(h.opened.length,1);
});
test('restricted mode, bad manifest and missing reference never open documents',async t=>{
  const h=await setup(t,{trusted:false});
  h.prompts.push([h.uri(h.file)]);
  await h.run('add');
  await h.run('restore');
  assert.equal(h.opened.length,0);
  assert.ok(!h.labels().includes('中文.md'));
  const j=await setup(t);
  j.prompts.push([j.uri(j.file)]);
  await j.run('import');
  assert.ok(j.warnings.length);
  j.prompts.push([j.uri(j.file)]);
  await j.run('add');
  await fs.unlink(j.file);
  await j.run('restore');
  assert.equal(j.opened.length,0);
  assert.ok(j.warnings.length>=2);
});

test('distinguish equal parent names, retarget one missing file without losing other warnings',async t=>{
  const h=await setup(t);
  const paths=[];
  for (const sub of ['alpha','beta']) {
    const folder=path.join(h.dir,sub,'src');
    await fs.mkdir(folder,{recursive:true});
    const f=path.join(folder,'index.js');
    paths.push(f);await fs.writeFile(f,sub);
  }
  h.prompts.push(paths.map(h.uri));
  await h.run('add');
  const items=()=>h.tree.provider.getChildren().filter(x=>x.label==='index.js');
  const descriptions=items().map(x=>x.description);
  for (const f of paths) await fs.unlink(f);
  await h.run('retry');
  assert.ok(h.labels().includes('Review unavailable files…'));
  h.choices.push(items=>items.find(i=>i.label.includes('Locate')));
  h.prompts.push([h.uri(h.file)]);
  await h.run('item',items()[0]);
  assert.deepEqual({
    distinct:new Set(descriptions).size, remaining:h.labels().includes('Review unavailable files…')
  },{distinct:2,remaining:true});
  await h.run('undo');
  assert.equal(items().length,2);
});
test('unavailable feedback includes the exact reason and file',async t=>{
  const h=await setup(t);
  h.prompts.push([h.uri(path.join(h.dir,'lost.txt'))]);
  await h.run('add');
  assert.match(h.warnings[0],/lost\.txt/);
  assert.match(h.warnings[0],/not found/i);
});


test('an imported manifest never creates an invisible or icon-spoofed path in review',async t=>{
  const h=await setup(t,{confirm:true});
  const input=path.join(h.dir,'untrusted.json');
  const data=JSON.parse(core.encode({name:'From outside',rows:core.add([],[h.file],'')},[]));
  data.rows[0].path='$(check)notes.md';
  await fs.writeFile(input,JSON.stringify(data));
  h.prompts.push([h.uri(input)],[h.uri(h.dir)]);
  let preview=[];
  h.choices.push(items=>{preview=items;return items[0];});
  await h.run('import');
  assert.ok(!preview.length || preview[1].label.includes('\\$(check)'));
  assert.equal(h.opened.length,0);
});
test('undo never switches back to a broken file without its missing marker',async t=>{
  const h=await setup(t);
  const old=path.join(h.dir,'old.txt');
  await fs.writeFile(old,'a');
  h.prompts.push([h.uri(old)]);
  await h.run('add');
  await fs.rename(old,path.join(h.dir,'new.txt'));
  await h.run('retry');
  h.choices.push(items=>items.find(i=>i.label.includes('Locate')));
  h.prompts.push([h.uri(path.join(h.dir,'new.txt'))]);
  await h.run('item',h.tree.provider.getChildren().find(i=>i.file===old));
  await h.run('undo');
  assert.ok(h.labels().includes('Review unavailable files…'));
});
test('real files, group ordering, remap confirmation, export and failed overwrite',async t=>{
  const options={confirm:false};
  const h=await setup(t,options);
  const a=path.join(h.dir,'old'), b=path.join(h.dir,'new');
  await fs.mkdir(a); await fs.mkdir(b);
  const files=['1.txt','2.txt'].map(n=>path.join(a,n));
  for(const f of files) await fs.writeFile(f,'original');
  h.prompts.push(files.map(h.uri));
  await h.run('add');
  h.choices.push(items=>items.find(i=>i.key==='moveTo'),0);
  h.inputs.push('研究');
  await h.run('item',h.tree.provider.getChildren().find(i=>i.file===files[0]));
  assert.ok(h.labels().includes('研究'));
  for(const f of files) await fs.rename(f,path.join(b,path.basename(f)));
  for (const allow of [false,true]) {
    options.confirm=allow;
    h.choices.push(items=>items.find(i=>i.label===a),0);
    h.prompts.push([h.uri(b)]);
    await h.run('remap');
    assert.equal(h.store.worksets.sets[0].rows[0].file,path.join(allow?b:a,'2.txt'));
  }
  const out=path.join(h.dir,'new.json');
  h.saves.push(h.uri(out),h.uri(out));
  await h.run('export');
  const original=await fs.readFile(out,'utf8');
  assert.equal(core.parse(original).rows[1].group,'研究');
  await h.run('export');
  assert.equal(await fs.readFile(out,'utf8'),original);
  assert.ok(h.warnings.some(msg=>msg.includes('File exists')));
});
test('invalid persisted worksets are not silently overwritten',async t=>{
  const store={worksets:{sets:[{name:'oops',rows:[{file:'../bad'}]}],index:0}};
  const before=structuredClone(store);
  const h=await setup(t,{store});
  await h.run('restore');
  h.prompts.push([h.uri(h.file)]);
  await h.run('add');
  assert.equal(h.opened.length,0);
  assert.deepEqual(h.store,before);
  assert.ok(h.warnings.some(m=>m.includes('not be overwritten')));
});
