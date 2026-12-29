'use strict';
// Reuse the installed code and real VS Code document API. Script only the
// picker answers, error sinks, state and tree so no system dialog is automated.
const assert=require('node:assert/strict');
const fs=require('node:fs/promises');
const path=require('node:path');
const v=require('vscode');
exports.exercise=async (extension,dir,log)=>{
  const { start }=require(path.join(extension.extensionPath,'host.js'));
  const c=require(path.join(extension.extensionPath,'core.js'));
  const base=v.Uri.file(await fs.mkdtemp(path.join(path.dirname(dir),'repair-'))).fsPath;
  const old=path.join(base,'original.txt'), renamed=path.join(base,'更新.txt');
  const input=path.join(base,'workset.json'), bad=path.join(base,'bad.json');
  await fs.writeFile(old,'synthetic only');
  const json=c.encode({name:'Imported',rows:c.add([],[old],'Files')},[base]);
  await fs.writeFile(input,json);
  await fs.writeFile(bad,json.replace('original.txt','../blocked.txt'));
  const answers=[], notices=[], opened=[], calls=new Map(), data={};
  let provider,approve=false;
  const store={get:k=>data[k],update:async(k,val)=>{data[k]=val;}};
  const commands={
    executeCommand:async()=>{},
    registerCommand(key,fn){calls.set(key,fn);return {dispose(){}};}
  };
  const win={
    onDidChangeTextEditorSelection:v.window.onDidChangeTextEditorSelection,
    onDidChangeTextEditorViewColumn:v.window.onDidChangeTextEditorViewColumn,
    showTextDocument:v.window.showTextDocument,
    withProgress:v.window.withProgress,
    createTreeView(_,opts){provider=opts.treeDataProvider;return {dispose(){}};},
    async showOpenDialog(){const f=answers.shift();assert.ok(f);return [v.Uri.file(f)];},
    async showWarningMessage(msg,...args){notices.push(msg);if(approve) return args.at(-1);},
    async showErrorMessage(msg){notices.push(msg);},
    async showInformationMessage(msg){notices.push(msg);},
    async showQuickPick(items){return items[0];}
  };
  const ws={isTrusted:v.workspace.isTrusted,workspaceFolders:v.workspace.workspaceFolders,
    async openTextDocument(uri){opened.push(uri.fsPath);return v.workspace.openTextDocument(uri);}
  };
  const ctx={subscriptions:[],workspaceState:store,globalState:store};
  const handle=await start({commands,window:win,workspace:ws,
    Uri:v.Uri, TreeItem:v.TreeItem, ThemeIcon:v.ThemeIcon, EventEmitter:v.EventEmitter,
    ProgressLocation:v.ProgressLocation, TreeItemCollapsibleState:v.TreeItemCollapsibleState
  },ctx);
  const run=k=>calls.get('lxFileRedbud.'+k)();
  try {
    answers.push(bad);
    await run('import');
    assert.ok(notices.some(n=>n.includes('Invalid data')));
    assert.equal(data.worksets,undefined);
    answers.push(input,base);
    await run('import');
    assert.equal(data.worksets,undefined);
    assert.equal(opened.length,0);
    log('PASS traversal rejected and valid import declined before any document open');
    approve=true;
    answers.push(input,base);
    await run('import');
    assert.equal(data.worksets.sets[1].rows[0].file,old);
    assert.equal(opened.length,0);
    approve=false;
    await fs.rename(old,renamed);
    await run('restore');
    assert.equal(opened.length,0);
    assert.ok(provider.getChildren().some(n=>n.id==='repair'));
    answers.push(renamed);
    await run('repair');
    await run('restore');
    assert.deepEqual(opened,[renamed]);
    assert.equal(v.window.activeTextEditor.document.getText(),'synthetic only');
    assert.equal(await fs.readFile(renamed,'utf8'),'synthetic only');
    log('PASS no implicit open, rename, missing, redirect, explicit real document open');
  } finally {
    await handle.dispose();
    for(const sub of ctx.subscriptions) sub.dispose();
  }
};
