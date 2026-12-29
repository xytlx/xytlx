'use strict'
const vscode=require('vscode')
const fs=require('node:fs')
const path=require('node:path')
const {randomBytes}=require('node:crypto')
const messages=require('./src/messages.json')

function currentKeys(doc) {
  const cells=doc.getCells(), freq=new Map()
  for(const c of cells) {
    const id=c.metadata.id
    if(typeof id==='string' && id.length<=128)freq.set(id,(freq.get(id)||0)+1)
  }
  return cells.map(c=>freq.get(c.metadata.id)===1?'id:'+c.metadata.id:'uri:'+c.document.uri.fragment)
}

function snapshot(doc) {
  const keys=currentKeys(doc)
  let bytes=0
  const cells=doc.getCells().map((cell,i)=>{
    const source=cell.document.getText()
    bytes+=Buffer.byteLength(source)
    if(bytes>80000000)throw Error('big')
    const outputs=cell.outputs.slice(0,101).map(output=>{
      const data=Object.create(null)
      for(const item of output.items){
        const mime=item.mime
        if(mime==='image/png'||mime==='image/jpeg'){
          if(item.data.length>8000000||bytes+item.data.length>80000000)return {skipped:'large'}
          bytes+=item.data.length
          data[mime]=Buffer.from(item.data).toString('base64')
        }else if(mime==='application/vnd.code.notebook.error'){
          try{
            const e=JSON.parse(Buffer.from(item.data.subarray(0,64000)).toString())
            return {output_type:'error',ename:e.name,evalue:e.message}
          }catch{return {output_type:'error',ename:'Error'}}
        }else if(['text/plain','application/vnd.code.notebook.stdout','application/vnd.code.notebook.stderr'].includes(mime)){
          data['text/plain']=Buffer.from(item.data.subarray(0,12000)).toString()
          bytes+=data['text/plain'].length
        }else data['application/octet-stream']=''
      }
      return {output_type:'display_data',data}
    })
    return {id:keys[i],cell_type:cell.kind===vscode.NotebookCellKind.Markup?'markdown':'code',source,
      metadata:{vscode:{languageId:cell.document.languageId}},
      execution_count:cell.executionSummary?.executionOrder??(outputs.length?undefined:null),outputs}
  })
  return {nbformat:4,cells}
}
function activate(context){
  const {window,workspace,commands,NotebookRange,NotebookEditorRevealType,ViewColumn}=vscode
  const panels=new Map()
  let language=context.globalState.get('lang')==='zh-CN'?'zh-CN':'en'
  function open(){
    const editor=window.activeNotebookEditor
    const doc=editor?.notebook
    if(!doc || doc.notebookType!=='jupyter-notebook'){
      window.showInformationMessage(messages[language].noBook)
      return
    }
    if(panels.has(doc)){panels.get(doc).reveal(undefined,true);return}
    const file=path.basename(doc.uri.fsPath)
    const panel=window.createWebviewPanel('lxcellosprey','LXCellOsprey · '+file,
      {viewColumn:ViewColumn.Beside,preserveFocus:true},
      {enableScripts:true,retainContextWhenHidden:true,localResourceRoots:[]})
    panels.set(doc,panel)
    panel.iconPath=vscode.Uri.file(context.asAbsolutePath('icon.png'))
    const web=panel.webview
    let timer,rev=0,ready=false
    const send=m=>web.postMessage(m)
    const status=value=>send({type:'status',value})
    const sync=()=>{
      if(!ready || doc.isClosed)return
      try{send({type:'notebook',book:snapshot(doc),rev:++rev,file,lang:language})}
      catch{status('big')}
    }
    function schedule(){
      clearTimeout(timer)
      rev++
      timer=setTimeout(sync,160)
    }
    async function reveal(id){
      if(!ready||doc.isClosed)return
      let ed=window.visibleNotebookEditors.find(e=>e.notebook===doc)
      if(!ed)ed=await window.showNotebookDocument(doc,{viewColumn:editor.viewColumn||ViewColumn.One,preserveFocus:true})
      const i=currentKeys(doc).indexOf(id)
      if(i<0){status('gone');return}
      const range=new NotebookRange(i,i+1)
      ed.selection=range
      ed.revealRange(range,NotebookEditorRevealType.InCenterIfOutsideViewport)
    }
    const watchers=[
      workspace.onDidChangeNotebookDocument(e=>{if(e.notebook===doc)schedule()}),
      workspace.onDidChangeTextDocument(e=>{if(e.contentChanges.length && doc.getCells().some(c=>c.document===e.document))schedule()}),
      workspace.onDidCloseNotebookDocument(d=>{if(d===doc)panel.dispose()}),
      web.onDidReceiveMessage(async m=>{
        if(!m||typeof m!=='object')return
        if(m.type==='ready'){ready=true;sync()}
        if(m.type==='reveal' && typeof m.id==='string'){
          try{await reveal(m.id)}catch{status('gone')}
        }
        if(m.type==='language' && Object.hasOwn(messages,m.value)){
          language=m.value
          for(const p of panels.values())if(p!==panel)p.webview.postMessage({type:'language',value:language})
          try{await context.globalState.update('lang',language)}catch{status('storage')}
        }
        if(m.type==='save' && typeof m.md==='string' && m.md.startsWith('# LXCellOsprey')  ){
          if(m.md.length>12000000)return status('failed')
          if(m.rev!==rev)return status('sourceChanged')
          const dest=await window.showSaveDialog({title:messages[language].save,filters:{Markdown:['md']}})
          if(!dest)return status('cancel')
          if(m.rev!==rev)return status('sourceChanged')
          if(dest.scheme!=='file'||!dest.path.toLowerCase().endsWith('.md'))return status('failed')
          try{await workspace.fs.writeFile(dest,Buffer.from(m.md));status('saved')}
          catch{status('failed')}
        }
      })
    ]
    panel.onDidDispose(()=>{clearTimeout(timer);panels.delete(doc);watchers.forEach(w=>w.dispose())})
    web.html=fs.readFileSync(context.asAbsolutePath('reader.html'),'utf8')
      .replaceAll('__NONCE__',randomBytes(20).toString('hex'))
  }
  context.subscriptions.push(commands.registerCommand('lxcellosprey.open',open),{dispose(){for(const p of panels.values())p.dispose()}})
}
module.exports={activate}
