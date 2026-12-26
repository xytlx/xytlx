'use strict'
const vscode=require('vscode')
const fs=require('node:fs/promises')
const path=require('node:path')
const {randomBytes}=require('node:crypto')
const {parse,exportPatch,limit}=require('./core.js')
const messages=require('./locales.json')
const local=uri=>uri?.scheme==='file' && !uri.authority && !uri.fsPath.startsWith('\\\\')
async function saveCopy(uri,data) {
  if(!local(uri)||!data||!/^.+\.patch$/i.test(path.basename(uri.fsPath))||path.basename(uri.fsPath).includes(':'))throw Error()
  const dir=await fs.realpath(path.dirname(uri.fsPath))
  for(const folder of vscode.workspace.workspaceFolders||[]){
    if(!local(folder.uri))throw Error()
    const rel=path.relative(await fs.realpath(folder.uri.fsPath),dir)
    if(!path.isAbsolute(rel)&&rel!=='..'&&!rel.startsWith('..'+path.sep))throw Error()
  }
  await fs.writeFile(path.join(dir,path.basename(uri.fsPath)),data,{encoding:'utf8',flag:'wx',mode:0o600})
}
function activate(context){
  const panels=new Set()
  let lang=context.globalState.get('language')==='zh-CN'?'zh-CN':'en'
  const tr=k=>messages[lang][k]
  const error=k=>vscode.window.showErrorMessage(tr(k))
  function suggestedFile(source){
    if(!local(source))return undefined
    const folder=vscode.workspace.getWorkspaceFolder(source)
    const dir=path.dirname(folder?.uri.fsPath||source.fsPath)
    return vscode.Uri.file(path.join(dir,'reviewed.patch'))
  }
  async function open(source){
    try{
      const files=await vscode.window.showOpenDialog({
        title:tr('open'),canSelectFiles:true,canSelectFolders:false,canSelectMany:false,filters:{[tr('fileType')]:['patch','diff','txt']},
        defaultUri:local(source)?source:undefined
      })
      if(!files?.length)return
      const file=files[0]
      if(!local(file))return error('readError')
      const stat=await fs.lstat(file.fsPath)
      if(!stat.isFile())return error('readError')
      if(stat.size>limit)return error('size')
      const text=new TextDecoder('utf-8',{fatal:true}).decode(await fs.readFile(file.fsPath))
      await review(text,file)
    }catch{return error('readError')}
  }
  async function review(text,source){
    if(Buffer.byteLength(text)>limit)return error('size')
    let model
    try{model=parse(text)}catch(e){return error(Object.hasOwn(messages.en,e.message)?e.message:'syntax')}
    const name=path.basename(source.path)
    const template=await fs.readFile(path.join(__dirname,'LXHunkTrellis.html'),'utf8')
    const nonce=randomBytes(18).toString('hex')
    const panel=vscode.window.createWebviewPanel('lxhunktrellis.review','LXHunkTrellis',vscode.ViewColumn.Active,{
      enableScripts:true,localResourceRoots:[],enableCommandUris:false,retainContextWhenHidden:true
    })
    panels.add(panel)
    const send=data=>panel.webview.postMessage(data)
    let writing=false
    const listener=panel.webview.onDidReceiveMessage(async m=>{
      if(!m||typeof m!=='object')return
      if(m.type==='ready')return send({type:'init',text,name,lang})
      if(m.type==='open')return open(source)
      if(m.type==='lang' && ['en','zh-CN'].includes(m.lang)){
        lang=m.lang
        for(const p of panels)if(p!==panel)p.webview.postMessage({type:'lang',lang})
        try{await context.globalState.update('language',lang)}catch{await send({type:'pref'})}
      }
      if(m.type==='save'&&!writing){
        writing=true
        let key='cancelled'
        try{
          if(!Array.isArray(m.ids)||m.ids.length>1000||!m.ids.every(Number.isSafeInteger))throw Error()
          const patch=exportPatch(model,m.ids)
          if(!patch)throw Error()
          const dest=await vscode.window.showSaveDialog({
            title:tr('filename'),saveLabel:tr('save'),filters:{[tr('fileType')]:['patch']},
            defaultUri:suggestedFile(source)
          })
          if(dest){await saveCopy(dest,patch);key='saved'}
        }catch{key='filename'}
        finally{writing=false;await send({type:'status',key})}
      }
    })
    panel.onDidDispose(()=>{panels.delete(panel);listener.dispose()})
    // User text travels through structured messages only. The webview cannot
    // fetch local resources or send a destination path to the extension.
    panel.webview.html=template.replaceAll("'unsafe-inline'","'nonce-"+nonce+"'")
      .replace('<script>','<script nonce="'+nonce+'">').replace('<style>','<style nonce="'+nonce+'">')
  }
  const command=(id,cb)=>context.subscriptions.push(vscode.commands.registerCommand('lxhunktrellis.'+id,cb))
  command('open',()=>open())
  command('active',async()=>{
    const doc=vscode.window.activeTextEditor?.document
    if(!doc||(!local(doc.uri)&&doc.uri.scheme!=='untitled'))return error('noeditor')
    try{await review(doc.getText(),doc.uri)}catch{return error('readError')}
  })
  context.subscriptions.push({dispose(){for(const p of panels)p.dispose()}})
}
module.exports={activate}
