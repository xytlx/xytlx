'use strict';
const vscode = require('vscode');
const { randomBytes } = require('node:crypto');
const { Recorder, wholeLines, language, choose, preview, MAX_WIDTH } = require('./engine');
const messages = require('./messages.json');

const PAGE = 80;
const LIMIT = 8 * 1024 * 1024;
const { window, workspace, commands, Uri, Range } = vscode;
const id = name => 'lxStepMerlin.' + name;

function activate(context) {
  const bar = window.createStatusBarItem(vscode.StatusBarAlignment.Left, 40);
  context.subscriptions.push(bar);
  let lang = language(context.globalState);
  const syncLanguage = () => commands.executeCommand('setContext',id('zh'),lang === 'zh-CN');
  syncLanguage();
  let saved = true;
  let panel, target, recording, batch;
  let steps = [], state = 'idle', issue = '', number = 0;
  let sample = -1, rev = 0, step = 0, filter = 'all', page = 0;
  let completed = 0;
  const label = (key, n) => messages[lang][key].replace('{n}', n);
  const summary = () => ({
    state, issue, steps:steps.length, changed:batch?.changed ?? completed,
    skipped:batch?.skipped ?? 0
  });

  function status() {
    for (const [name, flag] of Object.entries({
      recording:!!recording, ready:!!steps.length && !recording, preview:!!batch
    })) commands.executeCommand('setContext', id(name), flag);
    const action = recording ? 'stop' : steps.length && !batch ? 'preview' : 'open';
    bar.command = id(action);
    bar.text = recording ? '$(debug-stop) ' + label('stop') : '$(list-ordered) LXStepMerlin';
    if (action === 'preview') bar.text += ' · ' + label('preview');
    bar.tooltip = 'LXStepMerlin · ' + label(action);
    bar.show();
    render();
  }

  function render() {
    if (!panel) return;
    const rows = batch?.groups[filter] || [];
    const pages = Math.max(1, Math.ceil(rows.length / PAGE));
    page = Math.min(page, pages - 1);
    const data = rows.slice(page * PAGE, (page + 1) * PAGE).map(row => {
      if (step === steps.length) return row;
      return {line:row.line, before:row.before, ...preview(steps, row.before, step)};
    });
    panel.webview.postMessage({
      ...summary(), rev, lang, saved, t:messages[lang], number, sample:sample+1,
      edits:recording?.rec.changes.length, first:batch?.first + 1, last:batch?.last + 1,
      rules:steps, page, pages, step, filter, data,
      counts:batch && Object.fromEntries(Object.entries(batch.groups).map(([k,v])=>[k,v.length]))
    });
  }

  function invalidate(key, at = 0) {
    batch = undefined;
    completed = 0;
    issue = key;
    number = at;
    state = steps.length ? 'ready' : 'idle';
    rev++;
    status();
  }

  function error(key, at = 1) {
    issue = key;
    number = at;
    if (!panel?.active) window.showWarningMessage('LXStepMerlin · ' + label(key, at));
    status();
    return summary();
  }

  function abort(key, at) {
    recording = undefined;
    invalidate(key, at);
    return error(key, at);
  }

  function remember(editor) {
    target = {doc:editor.document, column:editor.viewColumn};
  }

  function open() {
    if (window.activeTextEditor && !steps.length && !recording) remember(window.activeTextEditor);
    if (!panel) {
      const files = Uri.joinPath(context.extensionUri, 'media');
      const view = window.createWebviewPanel('lxStepMerlin.review', 'LXStepMerlin',
        vscode.ViewColumn.Active, {enableScripts:true, localResourceRoots:[files], retainContextWhenHidden:true});
      panel = view;
      view.iconPath = Uri.joinPath(files,'icon.png');
      const w = view.webview;
      const url = name => w.asWebviewUri(Uri.joinPath(files,name));
      const nonce = randomBytes(18).toString('base64');
      w.onDidReceiveMessage(m => {
        if (view !== panel) return;
        handle(m).catch(() => error('rejected'));
      });
      view.onDidDispose(() => {
        if (panel !== view) return;
        panel = undefined;
        if (batch && state !== 'busy') invalidate('');
      });
      w.html = '<!doctype html><html lang="' + lang + '"><head><meta charset="UTF-8">' +
        '<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; img-src ' +
        w.cspSource + '; style-src ' + w.cspSource + '; script-src \'nonce-' + nonce + '\'">' +
        '<link rel="stylesheet" href="' + url('view.css') + '"></head><body>' +
        '<header><img alt="" src="' + url('icon.png') + '"><h1>LXStepMerlin</h1>' +
        '<div id="language"></div></header><main></main><footer></footer>' +
        '<script nonce="' + nonce + '" src="' + url('view.js') + '"></script></body></html>';
    } else panel.reveal();
    render();
    return summary();
  }

  async function focus() {
    if (!target || target.doc.isClosed) throw Error('closed');
    return window.showTextDocument(target.doc, {viewColumn:target.column, preview:false});
  }

  function readSelection(editor) {
    if (!editor || editor.selections.length !== 1 || editor.selection.isEmpty) throw Error('whole');
    return wholeLines(editor.selection, i => editor.document.lineAt(i).text.length);
  }

  function record(editor) {
    if (recording) return error('ended');
    if (!editor || !['file','untitled'].includes(editor.document.uri.scheme)) return error('invalid');
    try {
      const [a,b] = readSelection(editor);
      if (a !== b) return error('selectSample');
      const line = editor.document.lineAt(a).text;
      if (!line.trim()) return error('selectSample');
      const rec = new Recorder(line);
      sample = a;
      remember(editor);
      steps = [];
      batch = undefined;
      completed = step = 0;
      recording = {rec, selection:editor.selection};
      state = 'recording';
      issue = '';
      rev++;
      editor.selection = new vscode.Selection(a,line.length,a,line.length);
      status();
      return summary();
    } catch(e) { return error(e.message === 'width' ? 'width' : 'selectSample'); }
  }

  function stop() {
    if (!recording) return issue ? summary() : error('noSteps');
    try {
      steps = recording.rec.finish();
      step = steps.length;
      recording = undefined;
      invalidate('');
      return summary();
    } catch(e) { return abort(messages.en[e.message] ? e.message : 'unsafe', e.at || 1); }
  }

  async function simulate(editor) {
    if (recording) return error('ended');
    if (!steps.length) return error('noSteps');
    if (!editor || editor.document !== target.doc) return error('doc');
    let first, last;
    try { [first,last] = readSelection(editor); }
    catch { return error('whole'); }
    if (first <= sample && sample <= last) return error('sample');
    const doc = editor.document, version = doc.version;
    const range = new Range(first, 0, last, doc.lineAt(last).text.length);
    if (last-first+1 > 50000 || doc.offsetAt(range.end)-doc.offsetAt(range.start) > LIMIT)
      return error('limit');
    invalidate('');
    remember(editor);
    const ticket = rev;
    state = 'working';
    open();
    const groups = {all:[],changed:[],skips:[],same:[]};
    let size = 0;
    for (let i = first; i <= last; i++) {
      if ((i-first)%500 === 0) {
        await new Promise(resolve=>setImmediate(resolve));
        if (ticket !== rev) return summary();
        if (doc.version !== version || doc.isClosed) {
          invalidate('stale');
          return summary();
        }
      }
      const before = doc.lineAt(i).text;
      if (before.length > MAX_WIDTH) {
        invalidate('width');
        return summary();
      }
      const row = {line:i+1, before, ...preview(steps, before)};
      size += row.after.length;
      if (size > LIMIT) {
        invalidate('limit');
        return summary();
      }
      groups.all.push(row);
      groups[row.reason ? 'skips' : before === row.after ? 'same' : 'changed'].push(row);
    }
    batch = {doc, version, range, groups, first, last,
      changed:groups.changed.length, skipped:groups.skips.length};
    page = 0;
    step = steps.length;
    filter = 'all';
    state = 'preview';
    status();
    return summary();
  }

  async function apply() {
    const b = batch;
    if (!b || !b.changed || step !== steps.length || state !== 'preview') return;
    state = 'busy';
    status();
    try {
      const editor = await focus();
      if (batch !== b || editor.document !== b.doc || b.doc.isClosed || b.doc.version !== b.version) {
        invalidate('stale');
        return;
      }
      const eol = b.doc.eol === vscode.EndOfLine.CRLF ? '\r\n' : '\n';
      const text = b.groups.all.map(row => row.after).join(eol);
      // No await between the version fence and the host's versioned edit.
      const ok = await editor.edit(builder => builder.replace(b.range, text),
        {undoStopBefore:true,undoStopAfter:true});
      if (!ok) { invalidate('rejected'); return; }
      completed = b.changed;
      batch = undefined;
      state = 'applied';
      rev++;
      status();
      const message = 'LXStepMerlin · ' + label('complete', completed);
      window.setStatusBarMessage('$(check) ' + message, 4500);
    } catch { invalidate('rejected'); }
    finally {
      if (issue) window.showWarningMessage('LXStepMerlin · ' + label(issue));
    }
  }

  async function dispatch(action, fromPanel = false) {
    if (action === 'open') return open();
    if (state === 'busy') return summary();
    if (action === 'stop') return stop();
    if (action === 'clear' || action === 'cancel') {
      if (action === 'clear' || recording) {
        recording = undefined;
        steps = [];
        sample = -1;
      }
      invalidate('');
      if (action === 'cancel' && panel?.active && target) await focus();
      return summary();
    }
    if (state === 'working') return summary();
    const editor = fromPanel && target ? await focus() : window.activeTextEditor;
    if (action === 'record') return record(editor);
    if (action === 'preview') return simulate(editor);
  }

  async function handle(m) {
    if (!m || typeof m.action !== 'string') return;
    if (m.action === 'ready') return render();
    if (m.action === 'language' && Object.hasOwn(messages,m.value)) {
      lang = m.value;
      syncLanguage();
      status();
      const stored = await choose(context.globalState,lang);
      if (stored.lang === lang) saved = stored.saved;
      return render();
    }
    if (m.rev !== rev || state === 'busy') return;
    if (m.action === 'apply') return apply();
    if (m.action === 'back' && target) return focus();
    if (['record','stop','preview','clear','cancel'].includes(m.action)) return dispatch(m.action,true);
    if (!batch) return;
    if (m.action === 'step' && Number.isInteger(m.value) && m.value >= 1 && m.value <= steps.length)
      step = m.value;
    if (m.action === 'page' && Number.isInteger(m.value)) page = Math.max(0,m.value);
    if (m.action === 'filter' && Object.hasOwn(batch.groups,m.value)) {
      filter = m.value;
      page = 0;
    }
    render();
  }

  function onChange(e) {
    if (!e.contentChanges.length || e.document !== target?.doc) return;
    if (batch && state !== 'busy') invalidate('stale');
    if (!recording) return;
    const {rec, selection} = recording;
    const n = rec.changes.length + 1;
    const {range, text} = e.contentChanges[0];
    if (range.start.line !== sample || range.end.line !== sample ||
        selection.start.line !== sample || e.contentChanges.length !== 1 ||
        window.activeTextEditor?.document !== e.document || /[\n\r]/.test(text)) return abort('outside',n);
    if (e.reason) return abort('unsafe',n);
    try {
      rec.edit(range.start.character,range.end.character,text);
      if (rec.line !== e.document.lineAt(sample).text) return abort('unsafe',n);
      render();
    } catch(err) { abort(err.message === 'width' ? 'width' : 'unsafe',n); }
  }

  for (const name of ['open','record','stop','preview','cancel','clear']) {
    for (const suffix of name === 'open' ? [''] : ['', 'Zh']) {
      context.subscriptions.push(commands.registerCommand(id(name + suffix), () =>
        dispatch(name).catch(() => error('invalid'))));
    }
  }
  context.subscriptions.push(
    workspace.onDidChangeTextDocument(onChange),
    window.onDidChangeTextEditorSelection(e => {
      if (!recording || e.textEditor.document !== target?.doc || e.textEditor !== window.activeTextEditor) return;
      if (e.selections.length !== 1) return abort('unsafe',recording.rec.changes.length+1);
      recording.selection = e.selections[0];
    }),
    workspace.onDidCloseTextDocument(doc => {
      if (target?.doc !== doc) return;
      recording = target = undefined;
      steps = [];
      invalidate('closed');
    }),
    {dispose:()=>panel?.dispose()}
  );
}
exports.activate = activate;
