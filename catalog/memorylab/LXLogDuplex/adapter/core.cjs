'use strict';
const Duplex = (() => {
  const MAX = 1048576;
  const size = s => new TextEncoder().encode(s).length;
  const object = x => x !== null && typeof x === 'object' && !Array.isArray(x);
  const idOK = x => typeof x === 'string' && x.length > 0 && x.length <= 256 &&
    x.trim() === x && !/[\x00-\x1f\x7f]/.test(x);
  function reject(code) { throw new Error(code); }

  // JSON.parse supplies the syntax check. Also reject repeated object keys before
  // a last-key-wins interpretation can change the ID or the contents of a record.
  function parse(text) {
    if (typeof text !== 'string' || text.length > MAX || size(text) > MAX) reject('too_large');
    let value;
    try { value = JSON.parse(text); } catch { reject('bad_json'); }
    const stack = [];
    const tokens = /"(?:[^"\\]|\\.)*"\s*:?|[{}[\]]|-?\d+(?:\.\d+)?(?:[Ee][+-]?\d+)?/g;
    for (const [token] of text.matchAll(tokens)) {
      if (token === '{' || token === '[') {
        if (stack.push(new Set()) > 40) reject('too_deep');
      } else if (token === '}' || token === ']') stack.pop();
      else if (token.endsWith(':')) {
        const key = JSON.parse(token.slice(0,-1));
        const keys = stack.at(-1);
        if (keys.has(key)) reject('duplicate_key');
        keys.add(key);
      } else if (token[0] !== '"') {
        const n = Number(token);
        if (!Number.isFinite(n) || (Number.isInteger(n) && !Number.isSafeInteger(n))) reject('unsafe_number');
      }
    }
    return value;
  }
  function argumentsOK(args) {
    if (object(args)) return true;
    try { return typeof args === 'string' && object(parse(args)); }
    catch { return false; }
  }
  const contentOK = c => typeof c === 'string' || (Array.isArray(c) && c.length > 0 &&
    c.every(p => object(p) && p.type === 'text' && typeof p.text === 'string'));
  const canonical = v => JSON.stringify(v, (_,o) => object(o)
    ? Object.fromEntries(Object.keys(o).sort().map(k => [k,o[k]])) : o);
  const disagree = xs => new Set(xs.map(x=>canonical(x.value))).size > 1;

  function rebuild(input) {
    if (!object(input) || !Array.isArray(input.messages) ||
        ('events' in input && !Array.isArray(input.events)) ||
        Object.keys(input).some(k => !['messages','events'].includes(k))) reject('bad_shape');
    const { messages, events = [] } = input;
    let count = messages.length + events.length;
    if (count > 5000) reject('too_many');
    if (size(JSON.stringify(input)) > MAX) reject('too_large');
    const output = [], pairs = [], unresolved = [];
    const anchors = new Map(), byId = new Map(), results = [], groups = new Map();
    const unsafeIds = new Set();
    let turn = 0;
    function issue(reason, id, turn, ...refs) {
      unresolved.push({id:idOK(id) ? id : null, turn, reason, refs});
    }
    function group(id, turn) {
      const key = JSON.stringify([turn,id]);
      if (!groups.has(key)) groups.set(key,{id,turn,calls:[],replies:[]});
      return groups.get(key);
    }
    function addCall(value, ref, anchor) {
      const id = value?.id;
      if (!idOK(id)) return issue('invalid_call',null,anchor.turn,ref);
      const valid = (value.type === undefined || value.type === 'function') &&
        object(value.function) && idOK(value.function.name) && argumentsOK(value.function.arguments);
      const g = group(id,anchor.turn);
      if (!byId.has(id)) byId.set(id,new Set());
      byId.get(id).add(anchor.turn);
      g.calls.push({ref,value,valid,external:ref.startsWith('events')});
      anchor.order.push(g);
    }
    function addResult(value, ref, scope) {
      const id = value.tool_call_id;
      if (!idOK(id)) return issue('invalid_result',null,scope,ref);
      if ('turn' in value && (!Number.isSafeInteger(value.turn) || value.turn < 0 ||
          (scope !== null && value.turn !== scope))) return issue('invalid_turn',id,scope,ref);
      const t = value.turn ?? scope;
      const valid = contentOK(value.content) && (!('name' in value) || idOK(value.name)) &&
        (!('role' in value) || value.role === 'tool') &&
        (!('type' in value) || value.type === 'tool_result');
      const copy = {...value,role:'tool'};
      delete copy.type;
      delete copy.turn;
      results.push({id,turn:t,ref,value:copy,valid});
    }

    messages.forEach((m,i) => {
      const ref = 'messages['+i+']';
      if (!object(m) || !['system','developer','assistant','user','tool'].includes(m.role))
        return issue('invalid_message',null,turn,ref);
      if (m.role === 'user') turn++;
      if (m.role === 'tool') return addResult(m,ref,turn);
      if (m.role !== 'assistant') {
        if ((!Array.isArray(m.content) && typeof m.content !== 'string') || 'tool_calls' in m)
          return issue('invalid_message',null,turn,ref);
        return;
      }
      if (('tool_calls' in m && !Array.isArray(m.tool_calls)) ||
          (m.content != null && typeof m.content !== 'string' && !Array.isArray(m.content)))
        return issue('invalid_message',null,turn,ref);
      const anchor = {turn,copy:{...m},order:[]};
      anchors.set(i,anchor);
      if (m.tool_calls) {
        count += m.tool_calls.length;
        if (count > 5000) reject('too_many');
        anchor.copy.tool_calls = [...m.tool_calls];
        m.tool_calls.forEach((v,j)=>addCall(v,ref+'.tool_calls['+j+']',anchor));
      }
    });
    events.forEach((e,i) => {
      const ref = 'events['+i+']';
      if (!object(e)) return issue('invalid_event',null,null,ref);
      if (e.type === 'tool_call') {
        const a = anchors.get(e.message_index);
        if (!a || ('turn' in e && e.turn !== a.turn) || 'role' in e) {
          if (idOK(e.id)) unsafeIds.add(e.id);
          return issue('invalid_anchor',e.id,null,ref);
        }
        addCall({id:e.id,type:'function',function:e.function},ref,a);
      } else if (e.role === 'tool' || e.type === 'tool_result') addResult(e,ref,null);
      else issue('invalid_event',null,null,ref);
    });
    for (const r of results) {
      const scopes = byId.get(r.id);
      if (r.ref.startsWith('events') && 'message_index' in r.value) {
        const a = anchors.get(r.value.message_index);
        if (!a || !a.order.some(g => g.id === r.id) || (r.turn !== null && a.turn !== r.turn)) {
          issue('invalid_anchor',r.id,r.turn,r.ref);
          continue;
        }
        r.turn = a.turn;
        delete r.value.message_index;
      }
      if (r.turn === null && (scopes?.size > 1 || unsafeIds.has(r.id))) {
        issue('ambiguous_turn',r.id,null,r.ref);
        continue;
      }
      const t = r.turn ?? scopes?.values().next().value ?? null;
      group(r.id,t).replies.push(r);
    }
    for (const g of groups.values()) {
      const {calls,replies,id,turn:t} = g;
      let reason;
      if (calls.some(x=>!x.valid)) reason='invalid_call';
      else if (replies.some(x=>!x.valid)) reason='invalid_result';
      else if (calls.length>1) reason=disagree(calls)?'conflicting_calls':'duplicate_call';
      else if (replies.length>1) reason=disagree(replies)?'conflicting_results':'duplicate_result';
      else if (!calls.length) reason=byId.has(id)?'cross_turn':'orphan_result';
      else if (!replies.length) reason='missing_result';
      else if (replies[0].value.name && replies[0].value.name !== calls[0].value.function.name)
        reason='name_conflict';
      if (reason) issue(reason,id,t,...[...calls,...replies].map(x=>x.ref));
      else g.pair = {id,turn:t,call:calls[0].ref,result:replies[0].ref};
    }

    // Keep ordinary messages in place. Only proven results enter the new transcript.
    messages.forEach((m,i) => {
      if (!object(m) || m.role === 'tool') return;
      const a = anchors.get(i);
      if (a) {
        for (const g of a.order) {
          if (g.calls.length === 1 && g.calls[0].valid && g.calls[0].external)
            (a.copy.tool_calls ??= []).push(g.calls[0].value);
        }
        output.push(a.copy);
        for (const g of a.order) if (g.pair) {
          pairs.push(g.pair);
          output.push(g.replies[0].value);
        }
      } else if (['user','developer','system'].includes(m.role) &&
          (Array.isArray(m.content) || typeof m.content === 'string') && !('tool_calls' in m)) output.push(m);
    });
    return {source:input,messages:output,pairs,unresolved,
      summary:{turns:turn,matched:pairs.length,unresolved:unresolved.length}};
  }
  return {parse,rebuild,MAX};
})();
if (typeof module !== 'undefined') module.exports = Duplex;
