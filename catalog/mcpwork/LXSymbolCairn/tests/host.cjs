'use strict';
const vscode=require('vscode'), assert=require('node:assert/strict'), fs=require('node:fs');
exports.run=async()=>{
  const report={ok:false,version:vscode.version};
  try {
    const ext=vscode.extensions.getExtension('xytlx.lxsymbolcairn');
    assert.ok(ext);
    const api=await ext.activate();
    assert.ok((await vscode.commands.getCommands()).includes('lxsymbolcairn.export'));
    const folder=vscode.workspace.workspaceFolders[0].uri;
    const uri=s=>vscode.Uri.joinPath(folder,s);
    const files=['src/orbits.ts','src/events.ts'].map(uri);
    assert.equal(api.language(),'en');
    await api.language('zh-CN');
    assert.equal(api.language(),'zh-CN');
    await api.language('en');
    await assert.rejects(api.collect([uri('../outside.ts')]),/workspace/);
    await assert.rejects(api.collect([uri('empty.lxnone')]),/empty/);
    const custom=vscode.languages.registerDocumentSymbolProvider({pattern:'**/*.lxtest',scheme:'file'},{
      provideDocumentSymbols(){
        const span=new vscode.Range(0,0,0,1);
        return [new vscode.DocumentSymbol('print("hidden text")','private',vscode.SymbolKind.Function,span,span)];
      }
    });
    try{await assert.rejects(api.collect([uri('unsafe.lxtest')]),/invalid/);}
    finally{custom.dispose();}
    await vscode.extensions.getExtension('vscode.typescript-language-features').activate();
    let snap;
    for(let i=0;i<15;i++){
      try { snap=await api.collect(files); break; }
      catch(error){if(error.message!=='empty' || i===14) throw error;}
      await new Promise(done=>setTimeout(done,500));
    }
    const raw=JSON.stringify(snap);
    assert.ok(!/detail|NEVER_EXPORT_BODY|uri"|file:|\\\\/.test(raw));
    const cls=snap.files[0].symbols.find(s=>s.name==='OrbitPlanner');
    assert.equal(cls.kind,5);
    assert.equal(cls.range.start.line,0);
    assert.equal(cls.range.start.character,0);
    const child=cls.children.find(s=>s.name==='recalculate');
    assert.equal(child.kind,6);
    assert.equal(child.selectionRange.start.line,2);
    assert.equal(child.selectionRange.start.character,2);
    const out=vscode.Uri.file(process.env.LX_TEST_SNAPSHOT);
    let seen=0;
    const preview=async rows=>{
      assert.ok(rows.some(r=>r.qualified==='OrbitPlanner.recalculate'));
      assert.ok(!fs.existsSync(out.fsPath));
      seen++;
      return seen>1;
    };
    assert.equal(await api.review(snap,preview,async()=>out),false);
    assert.equal(await api.review(snap,preview,async()=>out),true);
    assert.deepEqual(JSON.parse(fs.readFileSync(out.fsPath)),snap);
    await assert.rejects(api.review(snap,async()=>true,async()=>out),/exists/);
    report.ok=true;
    report.checks='TypeScript provider, positions, duplicate names, no provider, scope, preview, cancel, exclusive save';
  }catch(e){report.error=e.stack;}
  fs.writeFileSync(process.env.LX_TEST_RESULT,JSON.stringify(report));
  if(!report.ok) throw new Error(report.error);
};
