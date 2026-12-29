'use strict';
const path = require('node:path');
const c = require('./core');
const messages = require('./messages.json');
const id = 'lxFileRedbud.';
const blank = () => ({index:0,sets:[{name:'',rows:[]}]});

async function start(v, context) {
  const w=v.window, ws=v.workspace;
  const own = d => context.subscriptions.push(d);
  let volatile=false, corrupt=false, localLanguage=false;
  const failedRead=()=>{volatile=true;};
  const preference=()=>c.language(c.load(context.globalState,'language','en',failedRead));
  let lang=preference();
  let state, previous, tree, timer, busy=false, restoring=false, pending=Promise.resolve();
  try { state=c.state(c.load(context.workspaceState,'worksets',blank(),()=>{corrupt=true;})); }
  catch { state=blank(); corrupt=true; }
  const current=()=>state.sets[state.index];
  const rows=()=>current().rows;
  const t=(key,...args)=>messages[lang][key].replace(/\{(\d+)\}/g,(_,n)=>String(args[n]));
  const title=s=>s.name || t('defaultName');
  const warn=(key,...args)=>w.showWarningMessage(t(key,...args));
  const confirm=async (msg,label)=>await w.showWarningMessage(msg,{modal:true},label)===label;
  const notify=(key,...args)=>w.showInformationMessage(t(key,...args));
  const changed=new v.EventEmitter();
  own(changed);
  let stale=new Map(), roots=[], valid=new Set();
  const activeFile=uri=>{
    if (!uri || uri.scheme!=='file'||uri.authority) throw Error('unsafe');
    return c.local(uri.fsPath);
  };
  function reason(e) {
    const names=['duplicate','invalid','unsafe','size','capacity','link','jsonOnly','limitViews'];
    return names.includes(e.message)?e.message:e.code==='ENOENT'?'notFound':e.code==='EEXIST'?'exists':
      e instanceof SyntaxError || e.code==='ERR_ENCODING_INVALID_ENCODED_DATA'?'invalid':'io';
  }
  function report(e) {
    w.showErrorMessage([t(reason(e)),e.path].filter(Boolean).join('\n'));
  }
  function save() {
    clearTimeout(timer); timer=undefined;
    if (corrupt) { warn('corrupt'); return pending; }
    const snapshot=structuredClone(state);
    pending=pending.then(async()=>{
      const ok=await c.persist(context.workspaceState,'worksets',snapshot);
      if (!ok && !volatile) warn('storage');
      volatile=!ok;
    });
    return pending;
  }
  async function change(next) {
    c.state(next);
    previous={state,stale:new Map(stale)};
    state=next;
    stale=new Map(rows().filter(r=>stale.has(r.file)).map(r=>[r.file,stale.get(r.file)]));
    refresh();
    await save();
  }
  function replace(items) {
    return change({...state,sets:state.sets.map((s,i)=>i===state.index?{...s,rows:items}:s)});
  }
  function command(key,label,args=[]) { return {command:id+key,title:label,arguments:args}; }
  function node(label,icon,key,identity,description) {
    const item=new v.TreeItem(label);
    item.id=identity;
    if (icon) item.iconPath=new v.ThemeIcon(icon);
    if (description) item.description=description;
    if (key) item.command=command(key,label);
    valid.add(item);
    return item;
  }
  function folderLabels(list) {
    const byName=new Map();
    const result=new Map();
    for (const r of list) {
      const name=c.key(path.basename(r.file));
      if (!byName.has(name)) byName.set(name,[]);
      byName.get(name).push(r.file);
    }
    for (const paths of byName.values()) {
      const dirs=paths.map(f=>path.dirname(f).split(path.sep));
      for (const [i,parts] of dirs.entries()) {
        let n=1;
        while (n<parts.length && dirs.some((other,j)=>j!==i &&
          c.key(parts.slice(-n).join('/'))===c.key(other.slice(-n).join('/')))) n++;
        result.set(paths[i],parts.slice(-n).join('/') || path.dirname(paths[i]));
      }
    }
    return result;
  }
  const total=n=>n===1?t('one'):t('files',n);
  function fileItem(row,folder) {
    const {file,views}=row;
    const unavailable=stale.has(file);
    const hint=views.map(x=>'L'+(1+x.selections[0][2])).join(' / ');
    const item=node(path.basename(file),unavailable?'warning':views.length?'file-code':'file',
      null,'file:'+file, [unavailable?t('missing'):hint,folder].filter(Boolean).join(' · '));
    item.contextValue='rbFile';
    item.file=file;
    item.command=command('open',t('open'),[item]);
    item.tooltip=[file,...(unavailable?[t(stale.get(file))]:[]),...views.map(x=>t('position',x.selections[0][2]+1,x.selections[0][3]+1,x.column))].join('\n');
    item.accessibilityInformation={label:item.tooltip+(unavailable?' '+t('missing'):'')};
    return item;
  }
  function refresh() {
    valid=new Set();
    const list=rows(), labels=folderLabels(list);
    roots=[node(title(current()),'library','set','switch',total(list.length)),
      node(t('add'),'add','add','add')];
    if (list.length) roots.push(node(t('restore'),'layout','restore','restore'));
    const names=c.groups(list);
    for (const name of names) {
      const members=list.filter(r=>r.group===name).map(row=>fileItem(row,labels.get(row.file)));
      if (!name && names.length===1) { roots.push(...members); continue; }
      const g=node(name||t('ungrouped'),'folder',null,'group:'+name,String(members.length));
      g.group=name;
      g.collapsibleState=v.TreeItemCollapsibleState.Expanded;
      g.contextValue='rbGroup';
      g.members=members;
      roots.push(g);
    }
    if (stale.size) roots.push(node(t('repair'),'tools','repair','repair',String(stale.size)));
    roots.push(node(t('manage'),'settings-gear','menu','menu'),
      node(t('language'),'globe','language','language'));
    changed.fire(undefined);
  }
  const provider={getTreeItem:item=>item,getChildren:item=>item?item.members||[]:roots,onDidChangeTreeData:changed.event};
  tree=w.createTreeView('lxFileRedbud.files',{treeDataProvider:provider,showCollapseAll:false});
  own(tree);
  async function renderLanguage() {
    refresh();
    await v.commands.executeCommand('setContext','lxFileRedbud.zh',lang==='zh-CN');
  }
  async function language() {
    lang=lang==='en'?'zh-CN':'en';
    localLanguage=true;
    await renderLanguage();
    localLanguage=!(await c.persist(context.globalState,'language',lang));
    if (localLanguage) warn('storage');
  }

  // Cursor snapshots belong to the active set. Only deliberate editor changes
  // and explicit snapshots replace them, never startup or our own restore.
  function capture(file,editors=w.visibleTextEditors) {
    const match=editors.filter(e=>e.document.uri.scheme==='file' && e.viewColumn &&
      c.key(e.document.uri.fsPath)===c.key(file));
    if (!match.length) return [];
    if (match.some(e=>e.selections.length>500)) throw Error('limitViews');
    return c.views(match.map(e=>({
      column:e.viewColumn,top:e.visibleRanges[0]?.start.line||0,
      selections:e.selections.map(({anchor:a,active:b})=>[a.line,a.character,b.line,b.character])
    })));
  }
  function snapshot(file) {
    let n=0;
    const items=rows().map(row=>{
      if (file && c.key(file)!==c.key(row.file)) return row;
      const views=capture(row.file);
      if (!views.length) return row;
      n++;
      return {...row,views};
    });
    if (n) {
      state={...state,sets:state.sets.map((s,i)=>state.index===i?{...s,rows:items}:s)};
      clearTimeout(timer);
      timer=setTimeout(()=>{refresh();save();},350);
    }
    return n;
  }
  function auto(editor) {
    if (!restoring && !busy && ws.isTrusted && editor.document.uri.scheme==='file') {
      try { snapshot(editor.document.uri.fsPath); } catch(e) { report(e); }
    }
  }
  own(w.onDidChangeTextEditorSelection(e=>{if(e.kind) auto(e.textEditor);}));
  own(w.onDidChangeTextEditorViewColumn(e=>auto(e.textEditor)));

  async function openRows(items) {
    if (!items.length) return warn('empty');
    let done=0;
    const bad=new Set();
    restoring=true;
    try {
      await w.withProgress({location:v.ProgressLocation.Notification,cancellable:true,
        title:t('progress',items.length)}, async(progress,token)=>{
        const jobs=items.flatMap(row=>(row.views.length?row.views:[null]).map(view=>({row,view})))
          .sort((a,b)=>(a.view?.column||1)-(b.view?.column||1));
        for (const {row,view} of jobs) {
          if (token.isCancellationRequested) { warn('partial',done,jobs.length); break; }
          const {file}=row;
          if (bad.has(file)) continue;
          progress.report({message:path.basename(file),increment:100/jobs.length});
          try {
            const doc=await ws.openTextDocument(v.Uri.file(await c.inspect(file)));
            const ed=await w.showTextDocument(doc,{preview:false,viewColumn:view?.column});
            if (view) {
              const pos=(l,ch)=>doc.validatePosition(new v.Position(l,ch));
              ed.selections=view.selections.map(([l,x,m,y])=>new v.Selection(pos(l,x),pos(m,y)));
              const top=pos(view.top,0);
              ed.revealRange(new v.Range(top,top),v.TextEditorRevealType.AtTop);
              ed.revealRange(ed.selections[0],v.TextEditorRevealType.InCenterIfOutsideViewport);
            }
            stale.delete(file);
          } catch (e) { bad.add(file); stale.set(file,reason(e)); }
          done++;
        }
      });
    } finally { restoring=false; refresh(); }
    if (bad.size) {
      const action=t('repair');
      if (await w.showWarningMessage(t('failed',bad.size),action)===action) await repair();
    }
  }

  async function pick(keys,heading=title(current())) {
    const items=keys.filter(Boolean).map(k=>typeof k==='string'?{label:t(k),key:k}:k);
    // Quick Pick interprets $(...) as theme icons. Escape presentation only.
    const literal=s=>s?.replace(/\$\(/g,'\\$(');
    const shown=items.map(i=>({...i,label:literal(i.label),description:literal(i.description),detail:literal(i.detail)}));
    const selected=await w.showQuickPick(shown,{title:heading,matchOnDescription:true,matchOnDetail:true});
    return items[shown.indexOf(selected)];
  }
  async function nameFor(key,names,value='') {
    const result=await w.showInputBox({title:t(key),value,validateInput:s=>
      s.trim() && c.text(s.trim()) && !names.includes(s.trim()) ? undefined : t('badName')});
    return result?.trim();
  }
  async function choose(folder=false,many=false,heading=t('add')) {
    const uris=await w.showOpenDialog({title:heading,canSelectFiles:!folder,canSelectFolders:folder,
      canSelectMany:many,openLabel:folder?t('target'):heading});
    return uris?.map(activeFile);
  }
  async function add(mode) {
    const files=mode==='add'?await choose(false,true):(
      mode==='addActive'?[w.activeTextEditor]:w.visibleTextEditors)
      .filter(e=>e?.document.uri.scheme==='file').map(e=>activeFile(e.document.uri));
    if (!files) return;
    if (!files.length) return warn('none');
    if (files.length>500) throw Error('capacity');
    for (const file of files) await c.inspect(file);
    const before=rows();
    const result=c.add(before,files,'');
    const count=result.length-before.length;
    if (count) await replace(result.map(r=>before.includes(r)?r:{...r,views:capture(r.file)}));
    if (count<files.length) notify('added',count,files.length-count);
  }

  function entries(items) {
    return items.map(r=>({label:path.basename(r.file),description:stale.has(r.file)?t(stale.get(r.file)):r.group,detail:r.file,row:r}));
  }
  async function locate(row) {
    const file=(await choose(false,false,t('locate')))?.[0];
    if (file) {
      await c.inspect(file);
      await replace(c.redirect(rows(),row.file,file));
    }
  }
  async function repair() {
    const choice=await pick(entries(rows().filter(r=>stale.has(r.file))),t('locate'));
    if (choice) await locate(choice.row);
  }
  async function checkPaths() {
    stale.clear();
    for (const row of rows()) {
      try { await c.inspect(row.file); } catch (e) { stale.set(row.file,reason(e)); }
    }
    refresh();
    if (stale.size) warn('failed',stale.size);
    else notify('ready',rows().length);
  }
  async function review(items,old=[]) {
    if (!items.length) {notify('noChange');return false;}
    const paths=items.map((r,i)=>({label:path.basename(r.file),detail:r.file,description:old[i]?.file}));
    const answer=await pick(['proceed',...paths],t('review',items.length));
    return answer?.key==='proceed' && confirm(t('consent',items.length),t('approve',items.length));
  }
  async function remap() {
    const folders=new Set();
    for (const r of rows()) {
      let dir=path.dirname(r.file);
      while (true) {
        folders.add(dir);
        if (dir===path.dirname(dir)) break;
        dir=path.dirname(dir);
      }
    }
    const from=(await pick([...folders].map(label=>({label})),t('old')))?.label;
    if (!from) return;
    const to=(await choose(true,false,t('target')))?.[0];
    if (!to) return;
    await c.inspect(to,true);
    const next=c.remap(rows(),from,to);
    const changed=next.filter((r,i)=>r.file!==rows()[i].file);
    const old=rows().filter((r,i)=>r.file!==next[i].file);
    if (await review(changed,old)) { await replace(next); await checkPaths(); }
  }

  async function importSet() {
    const file=(await choose(false,false,t('import')))?.[0];
    if (!file) return;
    const manifest=c.parse(await c.read(file));
    const folders=[];
    for (const hint of manifest.roots) {
      const heading=t('mapping',folders.length+1,manifest.roots.length,hint);
      const folder=(await choose(true,false,heading))?.[0];
      if (!folder) return;
      folders.push(folder);
    }
    const set=c.bind(manifest,folders);
    if (!await review(set.rows)) return;
    if (await append(set)) notify('imported',title(current()));
  }
  async function exportSet() {
    const dirs=(ws.workspaceFolders||[]).filter(f=>f.uri.scheme==='file').map(f=>f.uri.fsPath);
    const json=c.encode(current(),dirs);
    if (!await confirm(t('exportConfirm'),t('saveAs'))) return;
    const uri=await w.showSaveDialog({title:t('saveAs'),filters:{JSON:['json']},saveLabel:t('saveAs')});
    if (!uri) return;
    const file=activeFile(uri);
    await c.writeNew(file,json);
    notify('exported',file);
  }
  async function append(set) {
    if (state.sets.length>=40) throw Error('capacity');
    const names=state.sets.map(title);
    if (!set || names.includes(title(set)) || !set.name) {
      const name=await nameFor('name',names,set?title(set):'');
      if (!name) return false;
      set={...set,name,rows:set?.rows||[]};
    }
    await change({index:state.sets.length,sets:[...state.sets,set]});
    return true;
  }
  async function chooseSet() {
    const choice=await pick(['newSet',...state.sets.map((s,index)=>({label:title(s),
      description:total(s.rows.length),index}))],t('choose'));
    if (choice?.key==='newSet') await append();
    else if (choice) await change({...state,index:choice.index});
  }
  async function manageSet(key) {
    if (key==='rename') {
      const name=await nameFor('name',state.sets.map(title),title(current()));
      if (name) await change({...state,sets:state.sets.map((s,i)=>i===state.index?{...s,name}:s)});
    } else if (await confirm(t('deleteConfirm',title(current())),t('delete'))) {
      const sets=state.sets.filter((s,i)=>i!==state.index);
      await change(sets.length?{index:0,sets}:blank());
    }
  }
  const sortGroup=name=>rows().filter(r=>r.group===name)
    .sort((a,b)=>path.basename(a.file).localeCompare(path.basename(b.file),lang,{numeric:true}));
  async function groupActions(name) {
    const names=c.groups(rows()),i=names.indexOf(name);
    const answer=await pick(['openGroup','groupEdit','groupSort',i>0&&'up',i<names.length-1&&'down'],
      name||t('ungrouped'));
    if (!answer) return;
    switch(answer.key) {
      case 'openGroup': return openRows(rows().filter(r=>r.group===name));
      case 'groupEdit': {
        const next=await nameFor('groupName',names,name);
        if (next) await replace(rows().map(r=>r.group===name?{...r,group:next}:r));
        return;
      }
      case 'groupSort': return replace(names.flatMap(g=>g===name?sortGroup(g):rows().filter(r=>r.group===g)));
      default: return replace(c.moveGroup(rows(),name,answer.key==='up'?-1:1));
    }
  }
  async function itemActions(item) {
    if (!valid.has(item)) return;
    if (item.contextValue==='rbGroup') return groupActions(item.group);
    const file=item.file;
    const row=rows().find(r=>r.file===file);
    if (!row) return;
    const siblings=rows().filter(r=>r.group===row.group), i=siblings.indexOf(row);
    const action=await pick(['open','moveTo',i>0&&'up',i<siblings.length-1&&'down','locate','remove'],file);
    switch(action?.key) {
      case 'open': return openRows([row]);
      case 'moveTo': {
        const dest=await pick(['newGroup',...[...new Set(['',...c.groups(rows())])]
          .filter(g=>g!==row.group).map(g=>({label:g||t('ungrouped'),name:g}))],t('moveTo'));
        if (!dest) return;
        const name=dest.key==='newGroup'?await nameFor('groupName',c.groups(rows())):dest.name;
        if (name!==undefined) await replace(c.group(rows(),file,name));
        return;
      }
      case 'up': return replace(c.move(rows(),file,-1));
      case 'down': return replace(c.move(rows(),file,1));
      case 'locate': return locate(row);
      case 'remove':
        if (await confirm(t('removeConfirm',path.basename(file)),t('remove')))
          await replace(rows().filter(r=>r!==row));
    }
  }
  async function run(key,item) {
    const has=rows().length>0;
    if (key==='language') return language();
    if (!ws.isTrusted) return warn('trust');
    switch(key) {
      case 'menu': {
        const choice=await pick(['add','addActive','addOpen',has&&'find',has&&'restore',has&&'save',
          'set','newSet','rename',has&&'sort',has&&'retry',has&&'remap','import',has&&'export',
          previous&&'undo','deleteSet','language','help']);
        if (choice) return run(choice.key);
        break;
      }
      case 'add': case 'addActive': case 'addOpen': return add(key);
      case 'restore': return openRows(rows());
      case 'open': {
        const row=valid.has(item)&&rows().find(r=>r.file===item.file);
        if (row) return openRows([row]);
        break;
      }
      case 'save': {
        const n=snapshot();
        if (!n) return warn('noViews');
        refresh(); await save();
        if (!volatile && !corrupt) notify('saved',n);
        break;
      }
      case 'item': return itemActions(item||tree.selection[0]);
      case 'find': {
        const selected=await pick(entries(rows()),t('find'));
        if (selected) return openRows([selected.row]);
        break;
      }
      case 'set': return chooseSet();
      case 'newSet': return append();
      case 'rename': case 'deleteSet': return manageSet(key);
      case 'sort': return replace(c.groups(rows()).flatMap(sortGroup));
      case 'remap': return remap();
      case 'import': return importSet();
      case 'export': return has?exportSet():warn('empty');
      case 'repair': return repair();
      case 'retry': return checkPaths();
      case 'undo': {
        if (previous) {state=previous.state;stale=previous.stale;previous=undefined;refresh();await save();}
        break;
      }
      case 'help': return notify('guide');
    }
  }
  for (const key of ['add','addActive','addOpen','restore','save','item','open','find','set','menu',
    'language','repair','retry','remap','import','export','undo','newSet','rename','deleteSet','sort']) {
    own(v.commands.registerCommand(id+key,async item=>{
      if (busy) {warn('busy');return;}
      busy=true;
      try { await run(key,item); } catch(e) { report(e); } finally {busy=false;}
    }));
  }
  await renderLanguage();
  if (corrupt) warn('corrupt');
  else if (volatile) warn('storage');
  const sync=setInterval(()=>{
    if (!busy && !localLanguage && !volatile && preference()!==lang) {
      lang=preference(); void renderLanguage();
    }
  },2000);
  return {dispose() {
    clearInterval(sync);
    if (timer) {clearTimeout(timer);timer=undefined;return save();}
    return pending;
  }};
}

module.exports={start};
