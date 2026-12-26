'use strict'
const v=require('vscode')
const path=require('node:path')
const fs=require('node:fs/promises')
const {randomUUID}=require('node:crypto')
const {validLang,clean,standalone,plan}=require('./core')
const {page}=require('./page')

function selected(editor){
  const ids=new Set()
  for(const range of editor.selections)
    for(let i=range.start;i<range.end;i++)ids.add(i)
  return [...ids].sort((a,b)=>a-b).map(i=>{
    const cell=editor.notebook.cellAt(i)
    const kind=cell.kind===v.NotebookCellKind.Markup?'markdown':cell.document.languageId==='raw'?'raw':'code'
    return {...clean({cell_type:kind,source:cell.document.getText()}),language:cell.document.languageId}
  })
}
function activate(context){
  let language=validLang(context.globalState.get('language'))
  const pads=new Map()
  const local=(en,zh)=>language==='en'?en:zh
  function open(copy, target){
    const editor=v.window.visibleNotebookEditors.find(e=>target?.uri && e.notebook.uri.toString()===target.uri.toString()) || v.window.activeNotebookEditor
    if(!editor)return v.window.showInformationMessage(local('Open a notebook and select a cell first.','请先打开笔记本并选中单元。'))
    const doc=editor.notebook
    const initial=copy?selected(editor):[]
    if(pads.has(doc)){
      const pad=pads.get(doc)
      pad.panel.reveal()
      if(copy)pad.post({type:'import',cells:initial})
      return
    }
    const name=path.basename(doc.uri.path)
    const panel=v.window.createWebviewPanel('lxDraft','LXDraftCitrine',v.ViewColumn.Beside,
      {enableScripts:true,retainContextWhenHidden:true,localResourceRoots:[]})
    const post=data=>panel.webview.postMessage(data)
    let pending=null
    pads.set(doc,{panel,post})
    panel.onDidDispose(()=>pads.delete(doc))
    context.subscriptions.push(panel)
    const bound=()=>v.window.visibleNotebookEditors.find(ed=>ed.notebook===doc)
    const state=()=>({count:doc.cellCount,at:bound()?.selection.end??doc.cellCount})
    const version=()=>doc.version
    async function handle(m){
      if(!m || typeof m.type!=='string')return
      if(m.type==='language'){
        language=validLang(m.value)
        for(const pad of pads.values())pad.post({type:'language',value:language})
        try{await context.globalState.update('language',language)}catch{post({type:'memory'})}
        return
      }
      if(m.type==='export'){
        const data=standalone(m.cells)
        const uri=await v.window.showSaveDialog({title:local('Export draft to a new file','导出草稿到新文件'),
          filters:{'Notebook':['ipynb']},saveLabel:local('Export draft','导出草稿')})
        if(!uri)return post({type:'cancel'})
        if(uri.scheme!=='file'||!uri.path.toLowerCase().endsWith('.ipynb')||uri.toString()===doc.uri.toString())return post({type:'newFile'})
        try{
          await fs.writeFile(uri.fsPath,JSON.stringify(data,null,1)+'\n',{flag:'wx'})
          return post({type:'exported'})
        }catch(e){return post({type:e.code==='EEXIST'?'newFile':'failed'})}
      }
      if(doc.isClosed || !bound())return post({type:'missing'})
      switch(m.type){
        case 'ready':
          return post({type:'init',name,language,initial,...state()})
        case 'import':
          pending=null
          return post({type:'import',cells:selected(bound()),...state()})
        case 'preview': {
          pending=null
          if(m.count!==doc.cellCount)return post({type:'changed',...state()})
          const choice=plan(m.cells,m.indices,m.at,doc.cellCount)
          const fallback=doc.getCells().find(c=>c.kind===v.NotebookCellKind.Code && c.document.languageId!=='raw')?.document.languageId||'plaintext'
          const languages=[...m.indices].sort((a,b)=>a-b).map(i=>m.cells[i].language||fallback)
          pending={version:version(),choice,languages,id:randomUUID()}
          return post({type:'preview',choice,id:pending.id})
        }
        case 'commit':{
          const batch=pending
          pending=null
          if(!batch || m.id!==batch.id || version()!==batch.version)return post({type:'changed',...state()})
          const {at,cells}=batch.choice
          const items=cells.map((cell,i)=>{
            const md=cell.cell_type==='markdown'
            const kind=md?v.NotebookCellKind.Markup:v.NotebookCellKind.Code
            const lang=md?'markdown':cell.cell_type==='raw'?'raw':batch.languages[i]
            return new v.NotebookCellData(kind,cell.source,lang)
          })
          const edit=new v.WorkspaceEdit()
          edit.set(doc.uri,[v.NotebookEdit.insertCells(at,items)])
          if(!await v.workspace.applyEdit(edit))return post({type:'failed'})
          const view=bound()
          if(view){
            const range=new v.NotebookRange(at,at+items.length)
            view.selections=[range]
            view.revealRange(range)
          }
          return post({type:'inserted',count:doc.cellCount,at:at+items.length})
        }
        case 'cancel':pending=null
      }
    }
    panel.webview.onDidReceiveMessage(m=>handle(m).catch(()=>post({type:'failed'})))
    panel.webview.html=page(true)
  }
  for(const key of ['open','copy'])context.subscriptions.push(
    v.commands.registerCommand('lxdraftcitrine.'+key,target=>open(key==='copy',target)))
}
module.exports={activate}
