'use strict';

// Only safe, typed observations leave the importer. IDs live in the pairing map.
const Trace = (() => {
  const limit = 16 * 1024 * 1024;
  const object = x => x !== null && typeof x === 'object' && !Array.isArray(x);
  const validId = x => typeof x === 'string' && x.trim() && x.length <= 512;
  const json = x => { try { return typeof x === 'string' ? JSON.parse(x) : x; } catch { return null; } };
  const pathOk = s => typeof s === 'string' && s.length <= 4096 && s.trim() &&
    !/[\u0000-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/.test(s) &&
    !/^(?:[a-z][a-z0-9+.-]*:\/\/|data:|javascript:|blob:)/i.test(s.trimStart());
  function stamp(s) {
    if (typeof s !== 'string' || !/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d+)?(?:Z|[+-]\d\d:\d\d)$/.test(s)) return null;
    return Number.isFinite(Date.parse(s)) ? new Date(s).toISOString() : null;
  }

  // A literal patch envelope only. Shell scripts and hunk text are never searched.
  function patch(input) {
    if (typeof input !== 'string') return [];
    const lines = input.trim().split(/\r?\n/);
    if (lines.pop() !== '*** End Patch' || lines[0] !== '*** Begin Patch') return [];
    const files = new Set();
    let allowMove = false;
    for (let i=1; i<lines.length; i++) {
      const m = /^\*\*\* (Add File|Update File|Delete File|Move to): (.+)$/.exec(lines[i]);
      if (m) {
        if (!pathOk(m[2]) || (m[1] === 'Move to' && !allowMove)) return [];
        files.add(m[2]);
        allowMove = m[1] === 'Update File';
      } else {
        if (!files.size || (lines[i].startsWith('***') && lines[i] !== '*** End of File')) return [];
        allowMove = false;
      }
    }
    return [...files];
  }
  const tools = new Map([['Read','read'],['Edit','edit'],['MultiEdit','edit'],['Write','write'],['NotebookEdit','edit']]);
  function operation(b) {
    let op, path;
    if (b.type === 'tool_use') {
      op = tools.get(b.name);
      path = b.name === 'NotebookEdit' ? b.input?.notebook_path : b.input?.file_path;
    } else if (b.name === 'apply_patch') {
      const args = json(b.arguments);
      const paths = patch(b.type === 'custom_tool_call' ? b.input : args?.input ?? args?.patch);
      if (paths.length) return {op:'patch',paths};
    } else if (b.type === 'function_call') {
      const args = json(b.arguments);
      if (b.name === 'view_image') { op = 'view'; path = args?.path; }
      if (b.name === 'read_file') { op = 'read'; path = args?.absolute_path ?? args?.path; }
    }
    if (op && pathOk(path)) return {op,paths:[path]};
    return {op:'unknown', paths:[], reason: op || b.name === 'apply_patch' ? 'noPath' : 'unsupported'};
  }

  function denied(text) {
    if (typeof text !== 'string') return false;
    const head = text.slice(0,320).trim().replace(/^<tool_use_error>\s*/i,'').replace(/^error:\s*/i,'');
    return /^(?:EACCES\b|EPERM\b|permission denied|access denied|denied\b|blocked by |user (?:denied|rejected|declined)|the user (?:doesn't want to proceed|rejected|denied)|permission to .{1,160} has been denied|exec_command failed: .*?denied)/i.test(head)
      || /^PreToolUse[^\n]{0,200}(?:blocking error|blocked|denied)/i.test(head)
      || /^(?:(?:读取|写入|访问)?权限被拒绝|拒绝访问|用户拒绝|操作被拒绝)/.test(head);
  }
  function outcome(b) {
    const claude = b.type === 'tool_result';
    const data = claude ? b.content : b.output;
    const text = (typeof data === 'string' ? data : Array.isArray(data) ? data[0]?.text : '') || '';
    const denial = denied(text);
    if (claude) {
      if (b.is_error === true) return denial ? 'denied' : 'failed';
      return b.is_error === false || (b.is_error == null && data != null) ? 'success' : 'returned';
    }
    if (b.status === 'denied' || b.status === 'rejected') return 'denied';
    if (b.status === 'failed' || b.is_error === true) return denial ? 'denied' : 'failed';
    const envelope = json(data);
    const code = envelope?.metadata?.exit_code;
    if (Number.isInteger(code)) return code === 0 ? 'success' : denied(envelope.output) ? 'denied' : 'failed';
    if (denial) return 'denied';
    if (b.status === 'success' || b.success === true) return 'success';
    if (b.success === false) return 'failed';
    return 'returned';
  }

  function parse(raw) {
    if (typeof raw !== 'string' || raw.includes('\0')) throw Error('binary');
    if (raw.length > limit || new TextEncoder().encode(raw).length > limit) throw Error('large');
    const calls = [], issues = [], paths = new Map(), groups = new Map();
    let lines = 0, count = 0, codexSession = '';
    function issue(kind,line) { issues.push({kind,line}); }
    function record(source,family,session,b,id,isRequest,line,time) {
      if (++count > 50000) throw Error('large');
      const entry = isRequest ? {source,line,time,...operation(b),result:null,resultTime:null,state:'missing'} :
        {line,time,state:outcome(b)};
      if (isRequest) {
        calls.push(entry);
        for (const file of entry.paths) paths.set(file,(paths.get(file) || 0)+1);
      }
      if (!validId(id) || (session !== '' && !validId(session))) {
        if (isRequest) entry.state = 'ambiguous';
        return issue('badId',line);
      }
      const key = JSON.stringify([source,family,session,id]);
      if (!groups.has(key)) groups.set(key,{requests:[],results:[]});
      groups.get(key)[isRequest?'requests':'results'].push(entry);
    }

    for (const match of raw.matchAll(/[^\n]*(?:\n|$)/g)) {
      if (!match[0]) break;
      if (++lines > 200000) throw Error('large');
      const row = match[0].trim();
      if (!row) continue;
      const item = json(row);
      if (!object(item)) { issue('badLine',lines); continue; }
      const time = stamp(item.timestamp);
      const {type, message, payload} = item;
      if (type === 'assistant' || type === 'user') {
        if ((message?.role != null && message.role !== type) || !Array.isArray(message?.content)) continue;
        for (const b of message.content) {
          const request = type === 'assistant';
          if (b?.type !== (request?'tool_use':'tool_result')) continue;
          record('Claude Code','tool',item.sessionId ?? '',b,request?b.id:b.tool_use_id,request,lines,time);
        }
      } else if (type === 'session_meta') {
        codexSession = payload?.id ?? '';
      } else if (type === 'response_item' && object(payload)) {
        const m = /^(function_call|custom_tool_call)(_output)?$/.exec(typeof payload.type === 'string' ? payload.type : '');
        if (m) record('Codex',m[1],item.session_id ?? codexSession,payload,payload.call_id,!m[2],lines,time);
      }
    }

    // Resolve after the entire input so later collisions invalidate earlier matches.
    for (const {requests,results} of groups.values()) {
      if (!requests.length) {
        for (const r of results) issue('orphan',r.line);
      } else if (requests.length > 1 || results.length > 1) {
        for (const c of requests) c.state = 'ambiguous';
        for (const r of [...requests,...results]) issue('duplicate',r.line);
      } else if (results.length) {
        const [r] = results;
        Object.assign(requests[0],{result:r.line,resultTime:r.time,state:r.state});
      }
    }
    issues.sort((a,b)=>a.line-b.line);
    return {calls,issues,paths,lines};
  }

  // Closed schema. Neither input keys nor free text become report fields.
  function redact(calls) {
    const names = new Map();
    return calls.map(c=>({
      source:c.source, operation:c.op, outcome:c.state,
      files:c.paths.map(p=>{
        if (!names.has(p)) names.set(p,'F'+String(names.size+1).padStart(3,'0'));
        return names.get(p);
      })
    }));
  }
  return {parse,redact,limit};
})();
if (typeof module !== 'undefined') module.exports = Trace;
