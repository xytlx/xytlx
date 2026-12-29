'use strict';
const vscode = require('vscode');
const {basename} = require('node:path');
const {randomBytes} = require('node:crypto');
const {History, MAX, preference, validRestore} = require('./history');
const {diff} = require('./diff');
const messages = require('./messages.json');
const {window:ui, workspace, Uri, ViewColumn, TextDocumentChangeReason:Reason} = vscode;

function activate(context) {
  const locale = preference(context.globalState);
  const words = () => messages[locale.lang];
  let session;
  const open = async () => {
    const editor = ui.activeTextEditor;
    if (session) {
      if (editor && session.doc !== editor.document)
        ui.showWarningMessage(words().only.replace('{file}', () => session.name));
      session.panel.reveal(undefined, true);
      return;
    }
    const doc = editor?.document;
    if (!doc || !['file','untitled'].includes(doc.uri.scheme))
      return ui.showErrorMessage(words().invalid);
    if (doc.getText().length > MAX) return ui.showErrorMessage(words().sizeOpen);
    const media = Uri.joinPath(context.extensionUri,'media');
    const panel = ui.createWebviewPanel('lxundosiskin.history', words().title,
      {viewColumn:ViewColumn.Beside,preserveFocus:true},
      {enableScripts:true, retainContextWhenHidden:true, localResourceRoots:[]});
    panel.iconPath = Uri.joinPath(media,'icon.svg');
    const name = basename(doc.fileName);
    const history = new History(doc.getText(), doc.eol);
    const box = panel.webview;
    const bound = session = {panel,doc,name};
    const alive = () => session === bound;
    const visible = () => ui.visibleTextEditors.find(e => e.document === doc);
    let selected = 1, base = 0, follow = true, timer, pending;
    let problem = '', success = 0, storageError = false;
    const listeners = [];
    const stop = key => {
      if (!alive()) return;
      panel.dispose();
      if (key) ui.showWarningMessage(words()[key]);
    };

    function send() {
      clearTimeout(timer);
      if (!alive()) return;
      const left = history.get(base || history.head);
      const right = history.get(selected);
      const issue = !visible() ? 'missing' : base ? 'baseHint' :
        left.eol !== right.eol ? 'eol' : '';
      const nodes = history.nodes.map(({id,parent,time,preview,eol})=>({id,parent,time,preview,eol}));
      const t = words();
      panel.title = t.title;
      box.postMessage({nodes, current:history.head, name, selected, base,
        version:doc.version, dropped:history.dropped, lang:locale.lang,t,
        diff:diff(left.text,right.text), issue, problem, success, storageError,
        busy:!!pending, restore:!pending && !issue && left.text !== right.text});
    }
    function schedule() {
      clearTimeout(timer);
      timer = setTimeout(send,65);
    }

    async function restore(m) {
      const ticket = {doc, version:m.version, current:history.get(history.head),
        target:history.get(selected)};
      const targetEditor = visible();
      if (pending) return;
      if (m.selected !== selected || base || m.base !== 0 || m.current !== history.head ||
          !validRestore(ticket,targetEditor)) {
        problem = 'stale';
        send();
        return;
      }
      pending = ticket;
      success = 0;
      problem = '';
      const range = new vscode.Range(doc.positionAt(0),doc.positionAt(ticket.current.text.length));
      try {
        // No async gaps between the identity/version gate and editor.edit.
        const applied = targetEditor.edit(edit => edit.replace(range,ticket.target.text),
          {undoStopBefore: true, undoStopAfter: true});
        send();
        const ok = await applied;
        if (!alive()) return;
        if (!ok) problem = 'locked';
        else if (doc.getText() !== ticket.target.text || doc.eol !== ticket.target.eol)
          problem = 'stale';
        else success = ticket.target.id;
      } catch {
        problem = 'locked';
      } finally {
        pending = null;
        send();
      }
    }

    function change(e) {
      if (e.document !== doc || !alive()) return;
      const text = doc.getText();
      if (text.length > MAX) return stop('size');
      const previous = history.head;
      const reason = e.reason === Reason.Undo ? 'undo' : e.reason === Reason.Redo ? 'redo' : 'edit';
      const id = history.input(text, doc.eol, reason, pending?.target.id, e.contentChanges);
      if (id !== previous) {
        success = 0;
        problem = '';
        if (pending || follow || !history.get(selected)) selected = previous;
      }
      // A growing typing group may cross the budget without changing id.
      ({selected, base} = history.selection(selected, base));
      schedule();
    }

    async function receive(m) {
      if (!alive() || !m || typeof m !== 'object') return;
      history.typing = null;
      if (m.type === 'ready') return send();
      if (pending) return;
      if (m.type === 'stop') return stop();
      if (m.type === 'restore') return restore(m);
      if (m.type === 'locale' && ['zh-CN','en'].includes(m.lang)) {
        const saving = locale.set(m.lang);
        send();
        storageError = !(await saving);
      } else if (m.type === 'dismiss') {
        problem = ''; success = 0;
      } else if (m.type === 'pick' && history.get(m.id)) {
        selected = m.id; follow = false; problem = ''; success = 0;
      } else if (m.type === 'base' && (m.id === 0 || history.get(m.id))) {
        base = m.id; problem = ''; success = 0;
      }
      send();
    }

    listeners.push(workspace.onDidChangeTextDocument(change),
      workspace.onDidCloseTextDocument(d => { if (d === doc) stop('closed'); }),
      ui.onDidChangeVisibleTextEditors(schedule),
      ui.tabGroups.onDidChangeTabs(event => {
        const matches = tab => [tab.input?.uri,tab.input?.original,tab.input?.modified]
          .some(uri => uri?.toString() === doc.uri.toString());
        if (event.closed.some(matches) && !ui.tabGroups.all.some(g => g.tabs.some(matches))) stop('closed');
      }),
      box.onDidReceiveMessage(receive),
      panel.onDidDispose(() => {
        if (alive()) session = undefined;
        clearTimeout(timer);
        for (const x of listeners) x.dispose();
      }));
    // Keep scripts and styles local. No file access is granted to the webview.
    const read = file => require('node:fs').readFileSync(Uri.joinPath(media,file).fsPath,'utf8');
    const nonce = randomBytes(24).toString('base64');
    box.html = [
      '<!doctype html><html lang="'+locale.lang+'"><head><meta charset="utf-8">',
      `<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'nonce-${nonce}'; script-src 'nonce-${nonce}';">`,
      '<style nonce="'+nonce+'">'+read('panel.css')+'</style></head>',
      '<body><main id="app">'+words().loading+'</main>',
      '<script nonce="'+nonce+'">'+read('panel.js')+'</script></body></html>'
    ].join('');
  };
  context.subscriptions.push(vscode.commands.registerCommand('lxundosiskin.open',open),
    {dispose(){ session?.panel.dispose(); }});
}

module.exports = {activate};
