'use strict'
const assert=require('node:assert/strict')
const fs=require('node:fs')
const path=require('node:path')
const v=require('vscode')
const root=process.env.CITRINE_RUN
const file=(...parts)=>path.join(root,...parts)
const mark=s=>fs.writeFileSync(file(s),'1')
const wait=async s=>{
  for(let i=0;i<2000;i++){
    if(fs.existsSync(file(s)))return
    if(fs.existsSync(file('done')))throw Error('client stopped')
    await new Promise(r=>setTimeout(r,100))
  }
  throw Error('timeout '+s)
}
exports.run=async()=>{
  assert.equal(v.workspace.workspaceFolders[0].uri.fsPath.toLowerCase(),file('sample').toLowerCase())
  mark('started')
  await wait('attached')
  const source=file('sample','spectrum.ipynb')
  const sample=JSON.stringify({nbformat:4,nbformat_minor:5,metadata:{language_info:{name:'python'}},cells:[
    {cell_type:'markdown',id:'alpha',metadata:{},source:['# Spectrum study']},
    {cell_type:'code',id:'base',metadata:{},source:['peaks = [12, 19, 24]\n','limit = sum(peaks) / len(peaks)'],outputs:[{output_type:'stream',name:'stdout',text:['old result']}],execution_count:7},
    {cell_type:'code',id:'tail',metadata:{},source:['above = [p for p in peaks if p > limit]'],outputs:[],execution_count:null}
  ]})
  fs.writeFileSync(source,sample,{flag:'wx'})
  const doc=await v.workspace.openNotebookDocument(v.Uri.file(source))
  const view=await v.window.showNotebookDocument(doc,{preview:false})
  assert.equal(doc.cellAt(1).outputs.length,1)
  view.selections=[new v.NotebookRange(1,2)]
  await v.commands.executeCommand('workbench.action.closeSidebar')
  await v.commands.executeCommand('lxdraftcitrine.open')
  await v.commands.executeCommand('notifications.hideToasts')
  mark('ready')
  await wait('change')
  const before=doc.version
  const e=new v.WorkspaceEdit()
  e.insert(doc.cellAt(2).document.uri,new v.Position(0,0),'# adjusted\n')
  assert.ok(await v.workspace.applyEdit(e))
  assert.notEqual(doc.version,before)
  mark('changed')
  await wait('check')
  assert.equal(doc.cellCount,5)
  assert.equal(doc.cellAt(2).kind,v.NotebookCellKind.Markup)
  assert.equal(doc.cellAt(2).document.getText(),'Review the threshold')
  assert.equal(doc.cellAt(3).document.getText(),doc.cellAt(1).document.getText())
  assert.equal(doc.cellAt(3).outputs.length,0)
  assert.equal(doc.cellAt(3).executionSummary?.executionOrder,undefined)
  assert.equal(doc.cellAt(1).outputs.length,1)
  await v.window.showNotebookDocument(doc,{viewColumn:view.viewColumn,preview:false})
  await v.commands.executeCommand('undo')
  assert.equal(doc.cellCount,3)
  assert.match(doc.cellAt(2).document.getText(),/adjusted/)
  assert.equal(fs.readFileSync(source,'utf8'),sample)
  assert.ok(doc.isDirty)
  await v.commands.executeCommand('workbench.action.revertAndCloseActiveEditor')
  const second=file('sample','second.ipynb')
  fs.writeFileSync(second,sample.replace('# Spectrum study','# Second notebook'),{flag:'wx'})
  const other=await v.workspace.openNotebookDocument(v.Uri.file(second))
  const otherView=await v.window.showNotebookDocument(other,{viewColumn:v.ViewColumn.One,preview:false})
  otherView.selections=[new v.NotebookRange(0,1)]
  await v.commands.executeCommand('lxdraftcitrine.copy')
  mark('verified')
  await wait('done')
}
