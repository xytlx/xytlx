'use strict';
const vscode=require('vscode');
const fs=require('node:fs/promises');
const path=require('node:path');
const core=require('./core.cjs');
const fail=key=>{throw new Error(key);};
const inside=(root,file)=>{
  const p=path.relative(root,file);
  return !!p && !path.isAbsolute(p) && p!=='..' && !p.startsWith('..'+path.sep);
};
const point=p=>({line:p.line,character:p.character});
const extent=r=>({start:point(r.start),end:point(r.end)});

// Never copy a provider object wholesale. VS Code SymbolKind starts at zero.
function project(symbol,depth=0) {
  if(depth>32) fail('invalid');
  // Some providers use source expressions, headings or literal values as labels.
  const identifier=/^[\p{ID_Start}_$][\p{ID_Continue}$]*$/u;
  if(typeof symbol.name!=='string' || !symbol.name.split('.').every(part=>identifier.test(part))) fail('invalid');
  const range=symbol.range||symbol.location?.range;
  const out={name:symbol.name,kind:symbol.kind+1,range:extent(range),
    selectionRange:extent(symbol.selectionRange||range)};
  if(symbol.children?.length) out.children=symbol.children.map(c=>project(c,depth+1));
  return out;
}

async function collect(uris) {
  if(!vscode.workspace.isTrusted || !uris.length || uris.length>100) fail('workspace');
  const selected=[];
  let root;
  for(const uri of uris) {
    const folder=vscode.workspace.getWorkspaceFolder(uri);
    if(uri.scheme!=='file' || uri.authority || !folder || (root && folder.uri.fsPath!==root)) fail('workspace');
    root=folder.uri.fsPath;
    if(!inside(root,uri.fsPath) || !inside(await fs.realpath(root),await fs.realpath(uri.fsPath))) fail('workspace');
    const st=await fs.stat(uri.fsPath);
    if(!st.isFile() || st.size>core.maxBytes) fail('workspace');
    selected.push({uri,relative:core.path(path.relative(root,uri.fsPath).split(path.sep).join('/'))});
  }
  const files=[];
  for(const {uri,relative} of selected) {
    const doc=await vscode.workspace.openTextDocument(uri);
    if(doc.isDirty) fail('changed');
    const version=doc.version;
    let symbols;
    try { symbols=await vscode.commands.executeCommand('vscode.executeDocumentSymbolProvider',uri); }
    catch { fail('empty'); }
    if(doc.isDirty || version!==doc.version) fail('changed');
    if(!symbols?.length) fail('empty');
    files.push({path:relative,symbols:symbols.map(s=>project(s))});
  }
  const snapshot={generatedAt:new Date().toISOString(),files};
  core.parse(snapshot);
  if(Buffer.byteLength(JSON.stringify(snapshot))>core.maxBytes) fail('invalid');
  return snapshot;
}
async function review(snapshot,preview,pickDestination) {
  const index=core.parse(snapshot);
  if(!await preview(index.rows)) return false;
  const target=await pickDestination();
  if(!target) return false;
  if(target.scheme!=='file' || target.authority || !/\.json$/i.test(target.fsPath)) fail('save');
  try {
    await fs.writeFile(target.fsPath,JSON.stringify(snapshot),{flag:'wx',mode:0o600});
  } catch(e) { fail(e.code==='EEXIST'?'exists':'save'); }
  return true;
}

exports.activate=context=>{
  let lang='en';
  try { if(context.globalState.get('lang')==='zh-CN') lang='zh-CN'; } catch {}
  function language(next) {
    if(next===undefined) return lang;
    lang=next==='zh-CN'?'zh-CN':'en';
    return Promise.resolve().then(()=>context.globalState.update('lang',lang)).catch(()=>{});
  }
  const t=(en,zh)=>lang==='en'?en:zh;
  const ui=vscode.window;
  async function switchLanguage() {
    const choice=await ui.showQuickPick(['English','简体中文'],{title:'LXSymbolCairn · English / 简体中文'});
    if(choice) {
      await language(choice==='English'?'en':'zh-CN');
      await ui.showInformationMessage(t('LXSymbolCairn now uses English.','LXSymbolCairn 已切换至简体中文。'));
    }
  }
  async function preview(rows) {
    let active=0;
    while(true) {
      const toggle={label:'English / 简体中文',description:t('Switch to Simplified Chinese','切换到英文')};
      const save={label:t('Save snapshot as…','快照另存为…'),description:t('New local JSON file','新建本地 JSON 文件')};
      const entries=rows.map(r=>({label:r.qualified,description:r.ref,
        detail:'LSP '+r.kind+' · '+r.range.start.line+','+r.range.start.character+' → '+r.range.end.line+','+r.range.end.character}));
      const items=[save,toggle,...entries];
      const picked=await ui.showQuickPick(items,{title:t('Preview · ','预览 · ')+rows.length+
        t(' symbols · Names and paths may be sensitive',' 个符号 · 名称和路径可能敏感'),
        placeHolder:t('Review names, one-based references and zero-based ranges. Esc cancels.',
          '核对名称、一基引用和零基范围。按 Esc 取消。'),matchOnDescription:true,activeItem:items[active]});
      if(!picked) return false;
      if(picked===save) return true;
      if(picked===toggle) await language(lang==='en'?'zh-CN':'en');
      else active=items.indexOf(picked);
    }
  }
  async function run() {
    try {
      if(!vscode.workspace.workspaceFolders?.length) fail('workspace');
      const uris=await ui.showOpenDialog({canSelectFiles:true,canSelectFolders:false,canSelectMany:true,
        defaultUri:vscode.workspace.workspaceFolders[0].uri,
        title:t('Choose saved source files from one local workspace folder','从同一本地工作区文件夹选择已保存的源文件'),
        openLabel:t('Preview symbols','预览符号')});
      if(!uris?.length) return;
      const snapshot=await ui.withProgress({location:vscode.ProgressLocation.Notification,
        title:t('Reading document symbols…','正在获取文档符号…')},()=>collect(uris));
      const saved=await review(snapshot,preview,()=>ui.showSaveDialog({
        title:t('Choose a new local JSON filename','选择新的本地 JSON 文件名'),
        saveLabel:t('Save snapshot','保存快照'),filters:{JSON:['json']}}));
      if(saved) await ui.showInformationMessage(t('Snapshot saved. Export again after editing the source.',
        '已保存快照。编辑源文件后请重新导出。'));
    } catch(error) {
      const messages={
        workspace:t('Select 1–100 local source files up to 8 MiB each from one trusted workspace folder.',
          '请从同一可信本地工作区文件夹选择 1 至 100 个源文件，单个文件不超过 8 MiB。'),
        changed:t('Save your changes and export again.','请保存源文件的修改后重新导出。'),
        empty:t('A file has no provider or no symbols. Wait for language support or select other files.',
          '某个文件没有符号提供程序或没有符号。请等待语言支持就绪或改选其他文件。'),
        exists:t('The file already exists. Export with a new name.','文件已存在。请换新文件名导出。'),
        save:t('Cannot save. Choose a new writable local .json file.','无法保存。请选择可写入的新本地 .json 文件。')
      };
      await ui.showErrorMessage(messages[error.message]||t('Could not export these symbols. Try fewer files with simple identifiers.',
        '无法导出这些符号。请减少文件数量，或选择标识符简单的文件。'));
    }
  }
  context.subscriptions.push(vscode.commands.registerCommand('lxsymbolcairn.export',run),
    vscode.commands.registerCommand('lxsymbolcairn.language',switchLanguage));
  if(context.extensionMode===vscode.ExtensionMode.Test) return {collect,review,language};
};
