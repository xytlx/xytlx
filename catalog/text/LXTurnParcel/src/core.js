'use strict';

const Parcel = (() => {
  const limit = 512 * 1024;
  const normalize = value => value.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n');
  function compact(text) {
    let a = 0, b = text.length;
    while (a < b && text[a] === '\n') a++;
    while (b > a && text[b-1] === '\n') b--;
    return text.slice(a,b);
  }
  const escape = text => text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
  const rolePattern = /^(#{1,6}[ \t]+)?(?:\*\*|__|\[)?(user|human|you|assistant|ai|system|bot|chatgpt|claude|gemini|copilot|用户|人类|我|你|助手|助理|系统|机器人|提问|回答|问题|回复)(?:\*\*|__|\])?(?:[ \t]*[:：](?:\*\*|__)?[ \t]?(.*))?$/iu;
  const quotePairs = { '"""':'"""', "'''":"'''", '“':'”', '「':'」', '«':'»', '‘':'’', '『':'』', '"':'"' };
  const fenceStart = line => line.match(/^[ \t]*(`{3,}|~{3,})/u)?.[1];
  function fenceEnd(line, marker) {
    const token = line.trim();
    return token.length >= marker.length && token[0] === marker[0] &&
      (token[0] === '`' ? /^`+$/.test(token) : /^~+$/.test(token));
  }

  // Pipes inside single-backtick code spans and escaped pipes belong to the cell.
  function cells(line) {
    const fields = [];
    let token = '', code = false;
    for (const c of line.trim()) {
      if (c === '`') code = !code;
      if (c === '|' && !code) {
        if (token.endsWith('\\')) token = token.slice(0,-1) + '|';
        else { fields.push(token.trim()); token = ''; }
      } else token += c;
    }
    fields.push(token.trim());
    if (!fields[0]) fields.shift();
    if (!fields.at(-1)) fields.pop();
    return fields;
  }

  function startsTable(lines, i) {
    if (!lines[i]?.includes('|') || !lines[i+1]?.includes('|')) return false;
    const divider = cells(lines[i+1]);
    return divider.length > 0 && divider.every(x => /^:?-+:?$/.test(x)) &&
      cells(lines[i]).length === divider.length;
  }

  function parse(value) {
    const lines = normalize(value).split('\n'), turns = [];
    let fence, quote, table = false, role = '', body = [];
    function finish() {
      const text = compact(body.join('\n'));
      if (text.trim()) turns.push({role, text, keep:true});
      body = [];
    }
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      if (fence || quote) {
        if (fence && fenceEnd(line, fence)) fence = null;
        else if (quote && line.includes(quote)) quote = null;
        body.push(line);
        continue;
      }
      if (table && !line.includes('|')) table = false;
      if (!table) table = startsTable(lines, i);
      let content = line;
      const header = !table && line.match(rolePattern);
      if (header && (header[1] || header[3] !== undefined || /^(?:\*\*|__|\[)/.test(line))) {
        finish();
        role = header[2];
        content = header[3] || '';
      }
      if (!table) {
        fence = fenceStart(content);
        if (!fence) {
          const opening = content.trimStart();
          for (const [left,right] of Object.entries(quotePairs)) {
            if (opening.startsWith(left)) {
              if (!opening.slice(left.length).includes(right)) quote = right;
              break;
            }
          }
        }
      }
      body.push(content);
    }
    finish();
    return turns;
  }

  function removeLines(text, start, end) {
    const from = start ? text.lastIndexOf('\n', start - 1) + 1 : 0;
    const to = text.indexOf('\n', Math.max(start, end - 1));
    if (to < 0) return text.slice(0, Math.max(0, from - 1));
    return text.slice(0, from) + text.slice(to + 1);
  }

  const selected = draft => draft.turns.filter(t => t.keep && t.text.trim());
  const heading = (turn,i,hide) => String(i+1).padStart(2,'0') + (!hide && turn.role ? ' · ' + turn.role : '');
  // Keep an unfinished fence in one source from swallowing later handoff sections.
  function sectionBody(text) {
    const body = compact(text);
    let open;
    for (const line of body.split('\n')) {
      if (!open) open = fenceStart(line);
      else if (fenceEnd(line,open)) open = null;
    }
    return open ? body + '\n' + open : body;
  }

  function markdown(draft, labels) {
    const blocks = ['# ' + (draft.title.trim() || labels.title)];
    for (const name of ['decisions','tasks']) {
      if (draft[name].trim()) blocks.push('## ' + labels[name], sectionBody(draft[name]));
    }
    blocks.push('## ' + labels.conversation);
    selected(draft).forEach((turn,i) => {
      blocks.push('### ' + heading(turn,i,draft.hide), sectionBody(turn.text));
    });
    return blocks.join('\n\n') + '\n';
  }

  // Recognize only a complete, canonical handoff. Other Markdown stays editable as input.
  function readDraft(value, locales) {
    const source = normalize(value);
    for (const labels of locales) {
      const chunks = source.replace(/\n$/, '').split('\n\n');
      if (!/^# .+$/.test(chunks[0])) continue;
      const draft = {title:chunks[0].slice(2), decisions:'', tasks:'', hide:false, turns:[]};
      let pos = 1;
      for (const name of ['decisions','tasks']) {
        if (chunks[pos] !== '## ' + labels[name]) continue;
        const start = ++pos;
        while (pos < chunks.length && chunks[pos] !== '## ' + labels.conversation &&
          !(name === 'decisions' && chunks[pos] === '## ' + labels.tasks)) pos++;
        draft[name] = chunks.slice(start,pos).join('\n\n');
      }
      if (chunks[pos++] !== '## ' + labels.conversation) continue;
      while (pos < chunks.length) {
        const h = chunks[pos++].match(/^### (\d+)(?: · (.+))?$/);
        if (!h || Number(h[1]) !== draft.turns.length + 1) break;
        const start = pos;
        let fence;
        while (pos < chunks.length) {
          if (!fence && /^### \d+(?: · .+)?$/.test(chunks[pos])) break;
          for (const line of chunks[pos++].split('\n')) {
            if (!fence) fence = fenceStart(line);
            else if (fenceEnd(line,fence)) fence = null;
          }
        }
        draft.turns.push({role:h[2] || '',text:chunks.slice(start,pos).join('\n\n'),keep:true});
      }
      if (draft.turns.length && markdown(draft,labels).trimEnd() === source.trimEnd()) return draft;
    }
    return {title:'',decisions:'',tasks:'',hide:false,turns:parse(source)};
  }

  function batch(values, locales) {
    if (!values.length || values.some(x => !x.trim())) throw Error('emptyInput');
    if (values.some(x => /[\0-\x08\x0b\x0c\x0e-\x1f]/.test(x))) throw Error('encoding');
    if (values.length > 32 || values.reduce((n,x) => n + new TextEncoder().encode(x).length,0) > limit)
      throw Error('tooLarge');
    const docs = values.map(v => readDraft(v, locales));
    if (docs.some(d => !d.turns.length)) throw Error('emptyInput');
    if (docs.reduce((n,d) => n + d.turns.length,0) > 1000) throw Error('tooLarge');
    if (docs.length === 1) return docs[0];
    return {title:'',decisions:'',tasks:'',hide:false,turns:docs.flatMap(d => {
      const prefix = [d.title, d.decisions, d.tasks].filter(Boolean).join('\n\n');
      return prefix ? [{role:'',text:prefix,keep:true},...d.turns] : d.turns;
    })};
  }

  // Only authored structural tags reach the preview. Links, images and raw HTML stay literal.
  function inline(text) {
    return escape(text).replace(/`([^`\n]+)`|\*\*([^*\n]+)\*\*/g,
      (_,code,strong) => code !== undefined ? '<code>'+code+'</code>' : '<strong>'+strong+'</strong>');
  }
  const item = line => line.match(/^([ \t]*)([-+*]|\d+[.)])[ \t]+(.*)$/);
  const indent = match => match[1].replaceAll('\t','    ').length;
  function list(lines, start, depth) {
    const first = item(lines[start]), base = indent(first);
    const type = m => /\d/.test(m[2]) ? 'ol' : 'ul';
    const tag = type(first);
    let html = '<' + tag + '>', i = start;
    while (i < lines.length) {
      const m = item(lines[i]);
      if (!m || indent(m) !== base || type(m) !== tag) break;
      html += '<li>' + inline(m[3]);
      i++;
      while (i < lines.length && depth < 20) {
        const child = item(lines[i]);
        if (!child || indent(child) <= base) break;
        const nested = list(lines,i,depth+1);
        html += nested.html;
        i = nested.next;
      }
      html += '</li>';
    }
    return {html:html+'</'+tag+'>', next:i};
  }

  function rich(text) {
    const lines = normalize(text).split('\n'), output = [];
    let i = 0, paragraph = [];
    function flush() {
      if (paragraph.length) output.push('<p>' + paragraph.map(inline).join('<br>') + '</p>');
      paragraph = [];
    }
    while (i < lines.length) {
      const line = lines[i], marker = fenceStart(line);
      if (!line.trim()) { flush(); i++; }
      else if (marker) {
        flush();
        const start = ++i;
        while (i < lines.length && !fenceEnd(lines[i],marker)) i++;
        output.push('<pre><code>'+escape(lines.slice(start,i).join('\n'))+'</code></pre>');
        i++;
      } else if (startsTable(lines,i)) {
        flush();
        const row = (s,tag) => '<tr>' + cells(s).map(c => '<'+tag+'>'+inline(c)+'</'+tag+'>').join('') + '</tr>';
        output.push('<table><thead>'+row(line,'th')+'</thead><tbody>');
        i += 2;
        while (i < lines.length && lines[i].includes('|') && !fenceStart(lines[i])) output.push(row(lines[i++],'td'));
        output.push('</tbody></table>');
      } else if (item(line)) {
        flush();
        const group = list(lines,i,0);
        output.push(group.html);
        i = group.next;
      } else if (/^>/.test(line)) {
        flush();
        const quote = [];
        while (i < lines.length && lines[i].startsWith('>')) quote.push(inline(lines[i++].replace(/^> ?/,'')));
        output.push('<blockquote>'+quote.join('<br>')+'</blockquote>');
      } else { paragraph.push(line); i++; }
    }
    flush();
    return output.join('');
  }

  function documentHTML(draft, labels) {
    let html = '<h1>' + escape(draft.title.trim() || labels.title) + '</h1>';
    for (const name of ['decisions','tasks']) {
      if (draft[name].trim()) html += '<h2>'+escape(labels[name])+'</h2>'+rich(draft[name]);
    }
    html += '<h2>' + escape(labels.conversation) + '</h2>';
    selected(draft).forEach((turn,i) => {
      html += '<h3>'+escape(heading(turn,i,draft.hide))+'</h3>'+rich(turn.text);
    });
    return html;
  }
  return {limit, parse, removeLines, selected, markdown, readDraft, batch, rich, documentHTML};
})();
if (typeof module !== 'undefined') module.exports = Parcel;
