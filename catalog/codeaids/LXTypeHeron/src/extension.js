'use strict';
const vscode = require('vscode');
const path = require('node:path');
const fs = require('node:fs');
const { randomBytes, createHash } = require('node:crypto');
const { Latest } = require('./runner');
const { compare, snapshot, usable, isBaseline, preference, remember } = require('./baseline');
const messages = require('../media/messages.json');

const { workspace, window, Uri } = vscode;
const inside = (root, p) => {
  const rel = path.relative(root, p);
  return !path.isAbsolute(rel) && rel !== '..' && !rel.startsWith('..' + path.sep);
};
const local = uri => uri?.scheme === 'file' && !uri.authority && !uri.fsPath.startsWith('\\\\');

function page(webview, media) {
  const nonce = randomBytes(24).toString('base64');
  const url = file => webview.asWebviewUri(Uri.joinPath(media, file));
  return '<!doctype html><html lang="en"><head><meta charset="utf-8">' +
    '<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; img-src ' +
    webview.cspSource + '; style-src ' + webview.cspSource + "; script-src 'nonce-" + nonce +
    '\'"><meta name="viewport" content="width=device-width,initial-scale=1">' +
    '<link rel="stylesheet" href="' + url('style.css') + '"></head><body>' +
    '<main id="app" data-icon="' + url('icon.png') + '"></main>' +
    '<script nonce="' + nonce + '" src="' + url('view.js') + '"></script></body></html>';
}

function activate(context) {
  let session;
  let language = preference(context.globalState);
  let temporary = false;
  const media = Uri.joinPath(context.extensionUri, 'media');
  function create() {
    const panel = window.createWebviewPanel('lxtypeheron', 'LXTypeHeron', vscode.ViewColumn.Active,
      { enableScripts: true, retainContextWhenHidden: true, localResourceRoots: [media] });
    panel.iconPath = Uri.joinPath(media, 'icon.png');
    const latest = new Latest();
    let state = {}, ready = false, disposed = false, saving = false;
    let generation = 0;
    const subscriptions = [];
    const folders = () => (workspace.workspaceFolders || []).filter(f => local(f.uri));
    const words = () => messages[language];
    const label = () => state.config && path.relative(state.root, state.config).split(path.sep).join('/');
    const baselineKey = () => 'base.' + createHash('sha256').update(state.config).digest('hex');

    function send() {
      if (!ready || disposed) return;
      const { result, base, busy, stale, error, notice, badBase } = state;
      const groups = result ? compare(result.issues, usable(state) && base) : {};
      const stats = result && { files: result.files, projects: result.projects,
        edits: result.edits, elapsed: result.elapsed, reason: result.reason };
      void panel.webview.postMessage({ language, text: words(), temporary, config: label(),
        root: state.root && path.basename(state.root), hasFolder: folders().length > 0,
        busy, stale, saving, error, notice, badBase, stats, generation, groups,
        canSave: usable(state), baseline: base?.at });
    }

    function scan() {
      if (!state.config || saving || disposed) return;
      const { root, config } = state;
      const edits = workspace.textDocuments.filter(d => d.isDirty && local(d.uri) && inside(root, d.uri.fsPath))
        .map(d => [d.uri.fsPath, d.getText()]);
      Object.assign(state, { busy: true, error: '', notice: '', stale: !!state.result });
      send();
      const start = Date.now();
      latest.start({ root, config, edits }, result => {
        result.issues.forEach((d, index) => { d.index = index; });
        result.elapsed = Date.now() - start;
        generation++;
        Object.assign(state, { result, busy: false, stale: false });
        send();
      }, err => {
        state.busy = false;
        state.error = err.code === 'timeout' ? 'timeout' : 'failure';
        send();
      });
    }

    function select(uri) {
      if (disposed || saving) return;
      const folder = local(uri) && workspace.getWorkspaceFolder(uri);
      if (!folder || !local(folder.uri) || !/\.json$/i.test(uri.fsPath)) {
        state.error = 'outside'; send(); return;
      }
      latest.stop();
      generation++;
      state = { root: folder.uri.fsPath, config: uri.fsPath };
      try {
        const base = context.workspaceState.get(baselineKey());
        if (isBaseline(base)) state.base = base;
        else if (base !== undefined) state.badBase = true;
      } catch { state.badBase = true; }
      scan();
    }

    async function choose() {
      const selected = await window.showOpenDialog({
        defaultUri: state.root ? Uri.file(state.root) : folders()[0]?.uri,
        canSelectMany: false, canSelectFolders: false, filters: { JSON: ['json'] }, openLabel: words().choose
      });
      if (selected) select(selected[0]);
    }

    async function save(clear) {
      if (saving || !state.config || state.busy || (!clear && !usable(state))) return;
      const key = baselineKey();
      const initial = state;
      const result = state.result;
      if (state.base || state.badBase) {
        const text = words();
        const ok = await window.showWarningMessage(clear ? text.confirmClear : text.confirmReplace,
          { modal: true }, text.confirm);
        if (!ok || disposed || saving || initial !== state || result !== state.result || state.busy ||
          (!clear && !usable(state))) return;
      }
      const base = clear ? undefined : snapshot(result.issues);
      saving = true;
      send();
      try {
        await context.workspaceState.update(key, base);
        Object.assign(state, { base, badBase: false, error: '', notice: clear ? 'cleared' : 'saved' });
        generation++;
      } catch { state.error = 'saveFail'; }
      finally { saving = false; send(); }
    }

    function invalidate() {
      if (!state.busy && !state.result) return;
      latest.stop();
      Object.assign(state, { busy: false, stale: true, error: 'stale', notice: '' });
      send();
    }

    const watcher = workspace.createFileSystemWatcher('**/*.{ts,tsx,mts,cts,js,jsx,mjs,cjs,json}');
    const onDisk = uri => {
      if (state.root && local(uri) && inside(state.root, uri.fsPath) &&
          (!state.stale || state.busy)) invalidate();
    };
    subscriptions.push(watcher, watcher.onDidCreate(onDisk), watcher.onDidChange(onDisk),
      watcher.onDidDelete(onDisk));

    async function open(index, version) {
      if (version !== generation || state.busy || state.stale || !Number.isInteger(index)) return;
      const d = state.result?.issues[index];
      if (!d?.file) return;
      const file = path.resolve(state.root, d.file);
      try {
        if (!inside(state.root, file) || !inside(fs.realpathSync(state.root), fs.realpathSync(file))) throw Error();
        const doc = await workspace.openTextDocument(Uri.file(file));
        if (disposed || version !== generation || state.busy || state.stale) return;
        if (d.line >= doc.lineCount || doc.lineAt(d.line).text.slice(0, 1024) !== d.source) {
          invalidate(); return;
        }
        const start = new vscode.Position(d.line, d.column);
        const selection = new vscode.Range(start, doc.positionAt(doc.offsetAt(start) + d.length));
        const column = panel.viewColumn;
        const target = column && column < 9 ? column + 1 : column === 9 ? 8 : vscode.ViewColumn.Beside;
        await window.showTextDocument(doc, { viewColumn: target,
          selection, preview: true, preserveFocus: false });
      } catch { state.error = 'missing'; send(); }
    }

    async function receive(m) {
      switch (m?.type) {
        case 'ready': ready = true; send(); break;
        case 'choose': return choose();
        case 'check': scan(); break;
        case 'cancel':
          if (state.busy) { latest.stop(); state.busy = false; state.error = 'cancelled'; send(); }
          break;
        case 'language':
          language = m.value === 'zh-CN' ? 'zh-CN' : 'en';
          send();
          temporary = !(await remember(context.globalState, language));
          send();
          break;
        case 'save': return save(false);
        case 'clear': return save(true);
        case 'open': return open(m.index, m.generation);
      }
    }

    subscriptions.push(panel.webview.onDidReceiveMessage(m => {
      receive(m).catch(() => { state.error = 'failure'; send(); });
    }), workspace.onDidChangeTextDocument(e => {
      if (state.root && e.contentChanges.length && local(e.document.uri) &&
          inside(state.root, e.document.uri.fsPath) && (!state.stale || state.busy)) invalidate();
    }), workspace.onDidChangeWorkspaceFolders(() => {
      if (state.config && !workspace.getWorkspaceFolder(Uri.file(state.config))) {
        latest.stop(); state = {}; generation++;
      }
      send();
    }));
    panel.onDidDispose(() => {
      disposed = true;
      latest.stop();
      subscriptions.forEach(sub => sub.dispose());
      session = undefined;
    });
    panel.webview.html = page(panel.webview, media);
    context.subscriptions.push(panel);
    return { panel, select, scan };
  }

  context.subscriptions.push(vscode.commands.registerCommand('lxtypeheron.open', uri => {
    if (session) {
      session.panel.reveal(session.panel.viewColumn);
      if (uri) session.select(uri);
      return;
    }
    session = create();
    const roots = (workspace.workspaceFolders || []).filter(f => local(f.uri));
    if (!uri && roots.length === 1) {
      const candidate = Uri.joinPath(roots[0].uri, 'tsconfig.json');
      if (fs.existsSync(candidate.fsPath)) uri = candidate;
    }
    if (uri) session.select(uri);
  }));
}

module.exports = { activate };
