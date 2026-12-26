'use strict'
// Executed inside an isolated Extension Development Host, never by the product.
const vscode=require('vscode')
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict')
const delay=ms=>new Promise(r=>setTimeout(r,ms))
exports.run=async function(){
 const dir=process.env.TRELLIS_TEST_DIR
 assert.equal(path.relative(path.join(dir,'workspace'),vscode.workspace.workspaceFolders[0].uri.fsPath),'')
 const input=path.join(dir,'workspace','route-time.patch')
 const bytes=fs.readFileSync(input)
 const doc=await vscode.workspace.openTextDocument(vscode.Uri.file(input))
 const initial=doc.getText()
 await vscode.window.showTextDocument(doc)
 await vscode.commands.executeCommand('lxhunktrellis.active')
 const ext=vscode.extensions.getExtension('xytlx.lxhunktrellis')
 assert.ok(ext?.isActive)
 assert.equal(ext.packageJSON.version,'0.1.0')
 fs.writeFileSync(path.join(dir,'ready'),vscode.version)
 for(let i=0;i<600;i++){
   if(fs.existsSync(path.join(dir,'done'))){
     assert.equal(doc.isDirty,false)
     assert.deepEqual(fs.readFileSync(input),bytes)
     assert.equal(doc.getText(),initial)
     fs.writeFileSync(path.join(dir,'passed'),'ok')
     return
   }
   await delay(150)
 }
 throw Error('Editor test timeout')
}
