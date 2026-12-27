'use strict';

// Pure lexical model. No OS APIs, shell expansion or filesystem access.
const PathModel = (() => {
  const defaults = '.COM;.EXE;.BAT;.CMD';
  const fields = ['command','platform','terminal','assistant','files','trial','redact','pathext'];
  const control = /[\u0000-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/u;
  const simple = (s, n) => typeof s === 'string' && s.length <= n && !control.test(s);
  const variable = /%[^%]+%|\$(?:[a-zA-Z_0-9{(])|^~(?:[\\/]|$)/;
  const temp = /(?:^|[\\/])(?:tmp|temp|fnm_multishells|var[\\/]folders|run[\\/]user)(?:[\\/]|$)/i;

  function splitPath(value, windows, fail) {
    if (!simple(value,32768)) fail('Use a single PATH line up to 32,768 characters.','PATH 请用一行，最多 32,768 个字符。');
    if (!windows) return value.split(':');
    const list = [];
    let quoted = false, start = 0;
    for (let i = 0; i <= value.length; i++) {
      if (value[i] === '"') quoted = !quoted;
      if ((value[i] === ';' && !quoted) || i === value.length) {
        const part = value.slice(start,i).trim();
        if (part.includes('"') && !/^"[^"]*"$/.test(part))
          fail('Wrap a whole Windows entry in paired quotes.','请用一对英文双引号包住整条 Windows 目录。');
        list.push(part);
        start = i+1;
      }
    }
    return list;
  }
  function unquote(str, win) {
    return win && str.startsWith('"') ? str.slice(1,-1) : str;
  }
  function canonical(path, win) {
    if (variable.test(path)) return null;
    let p = path;
    if (win) {
      p = p.replaceAll('\\','/').toLowerCase();
      if (!/^(?:[a-z]:\/|\/\/[^/]+\/[^/]+)/.test(p) || /[<>:"|?*]/.test(p.replace(/^[a-z]:/,''))) return null;
    } else if (!p.startsWith('/')) return null;
    const parts = p.split('/').filter(x=>x && x!=='.');
    if (parts.includes('..')) return null;
    return (win && p.startsWith('//') ? '//' : win ? '' : '/') + parts.join('/');
  }
  function compare(input, lang = 'en') {
    const t = (en, zh) => lang === 'zh-CN' ? zh : en;
    function fail(en, zh) { throw new Error(t(en,zh)); }
    if (!input || typeof input !== 'object' || Array.isArray(input) ||
        Object.keys(input).some(k=>!fields.includes(k)) ||
        !['windows','posix'].includes(input.platform) ||
        (input.redact !== undefined && typeof input.redact !== 'boolean'))
      fail('Check the case fields and choose windows or posix.','请检查输入字段，平台选 windows 或 posix。');
    const {platform, command, files = [], redact = false, trial} = input;
    const win = platform === 'windows';
    if (!simple(command,100) || !command.trim() || command !== command.trim() ||
        /[\\/:*?"<>|]/.test(command) || /^\.+$/.test(command) || variable.test(command))
      fail('Enter a launcher name only (1–100 characters, no path or variables).','只填启动器文件名（1–100 个字符），不要填路径或变量。');
    if (input.pathext !== undefined && (!win || !simple(input.pathext,256)))
      fail('PATHEXT is Windows-only, up to 256 characters.','PATHEXT 仅用于 Windows，最多 256 个字符。');
    const ext = win ? [...new Set((input.pathext || defaults).toLowerCase().split(';').map(x=>x.trim()))] : [];
    if (ext.length > 16 || ext.some(x=>!/^\.[a-z0-9_-]{1,16}$/.test(x)))
      fail('Use up to 16 extensions, for example .EXE;.CMD','最多 16 个扩展名，例如 .EXE;.CMD');
    if (!Array.isArray(files) || files.length > 256)
      fail('Provide a list of up to 256 full file paths.','可执行文件清单最多 256 条完整路径。');
    const lookup = new Map();
    let total = 0;
    for (const [i,f] of files.entries()) {
      if (!simple(f,1024) || (total += f.length) > 65536)
        fail('Limit each file to 1,024 characters and the list to 65,536.','文件路径每条最多 1,024 个字符，清单共计最多 65,536 个。');
      const key = canonical(f,win);
      const sep = win ? /[\\/]/ : /\//;
      if (!key || ['', '.','..'].includes(f.split(sep).at(-1)) || (win && key.startsWith('//') && key.split('/').length < 5))
        fail('File '+(i+1)+' needs an absolute path without variables or ..','第 '+(i+1)+' 条请填绝对文件路径，去掉变量和 ..');
      if (!lookup.has(key)) lookup.set(key, redact ? 'F'+(i+1) : f);
    }
    const names = win ? (command.includes('.') ? [command.toLowerCase()] : ext.map(e=>command.toLowerCase()+e)) : [command];
    const aliases = new Map();
    const excludedByDirectory = new Map();
    if (win && !command.includes('.')) {
      for (const [full,value] of lookup) {
        const slash = full.lastIndexOf('/');
        const base = full.slice(slash+1);
        if (!base.includes('.') || base.slice(0,base.lastIndexOf('.')) !== command.toLowerCase() || names.includes(base)) continue;
        const dir = full.slice(0,slash);
        if (!excludedByDirectory.has(dir)) excludedByDirectory.set(dir,[]);
        excludedByDirectory.get(dir).push(value);
      }
    }
    function lane(path) {
      const parts = splitPath(path, win, fail);
      if (parts.length>128 || parts.some(x=>x.length>1024))
        fail('Limit each PATH to 128 directories of up to 1,024 characters.','每组 PATH 最多 128 个目录，每条最多 1,024 个字符。');
      const order = new Map();
      let hit = null, index = null, uncertain = !files.length;
      const rows = parts.map((raw,i)=>{
        const dir = unquote(raw,win);
        const key = canonical(dir,win);
        const duplicate = key ? order.get(key) || null : null;
        if (key && !duplicate) order.set(key,i+1);
        const matches = key && !duplicate
          ? names.map(n=>lookup.get(key.replace(/\/$/,'')+'/'+n)).filter(Boolean) : [];
        const shadowed = !!(hit && matches.length);
        if (!hit && !key) uncertain = true;
        if (!hit && matches.length) { hit = matches[0]; index = i+1; }
        const token = key || '?'+dir;
        if (!aliases.has(token)) aliases.set(token, 'D'+(aliases.size+1));
        return {rank:i+1, directory:redact ? aliases.get(token) : raw, unknown:!key,
          temporary:temp.test(dir), duplicate, matches, shadowed,
          excluded:duplicate ? [] : (excludedByDirectory.get(key) || [])};
      });
      return {rows,hit,index,uncertain,order};
    }
    function pair(assistantPath) {
      const terminal = lane(input.terminal), assistant = lane(assistantPath);
      for (const [side,other] of [[terminal,assistant],[assistant,terminal]]) {
        for (const [key,rank] of side.order) side.rows[rank-1].peer = other.order.get(key) || null;
        for (const r of side.rows) if (r.peer === undefined)
          r.peer = r.duplicate ? side.rows[r.duplicate-1].peer : null;
      }
      delete terminal.order;
      delete assistant.order;
      const left = terminal.hit, right = assistant.hit;
      const outcome = !files.length ? 'insufficient' : !left && !right ? 'neither'
        : !left ? 'assistantOnly' : !right ? 'terminalOnly' : left === right ? 'same' : 'different';
      const a = terminal.rows[terminal.index-1], b = assistant.rows[assistant.index-1];
      let explanation;
      if (!files.length) explanation = t('Supply known executable paths to identify a first match.','请提供已知可执行文件路径，才能判断首个命中。');
      else if (!left && !right) explanation = t('Neither PATH matches a listed file. Check the name, platform and file list.','两侧均未命中清单中的文件。请核对名称、平台和文件清单。');
      else if (left === right) explanation = t('Both searches reach the same listed launcher first.','两边首个命中的是清单中的同一启动器。');
      else if (a && !a.peer) explanation = t('The terminal match is in a directory missing from the assistant’s resolved entries.','终端命中目录未出现在助手可解析的目录中。');
      else if (b && !b.peer) explanation = t('The assistant match is in a directory absent from the terminal’s resolved entries.','助手命中目录未出现在终端可解析的目录中。');
      else explanation = t('The search order is reversed. Each side reaches a different launcher first.','目录顺序颠倒，两侧优先命中了不同的启动器。');
      const notes = [];
      const rows = [...terminal.rows,...assistant.rows];
      if (terminal.uncertain || assistant.uncertain)
        notes.push(t('Evidence is incomplete. Earlier unresolved entries or missing file data may change the result.','证据不足。靠前的未解析条目或缺失的文件信息可能改变结论。'));
      if (rows.some(r=>r.excluded.length))
        notes.push(t('PATHEXT excludes a listed filename suffix. Check the supplied extension order.',
          'PATHEXT 未包含清单中某个文件的扩展名，请核对扩展名列表及顺序。'));
      if (rows.some(r=>r.temporary))
        notes.push(t('A temporary or session directory may change between launches. Verify a stable location.','临时或会话目录可能随启动变化，请核实稳定位置。'));
      if (rows.some(r=>r.duplicate))
        notes.push(t('Repeated directories do not add new candidates.','重复目录不会增加新候选。'));
      if (rows.some(r=>r.shadowed || r.matches.length>1))
        notes.push(t('A first match hides later candidates. Check which version you intended.','首个命中遮挡了其他候选，请确认需要的版本。'));
      if (left && left !== right)
        notes.push(a.temporary ? t('Confirm a persistent launcher before testing a new order.','调整前请先确认可长期使用的启动器。') :
          t('If the terminal target is intended, try its directory first in the assistant preview.','若需与终端一致，可在预演中把终端命中目录移到助手首位。'));
      return {outcome,terminal,assistant,explanation,notes};
    }
    const result = {platform,command:redact ? '…' : command,redacted:redact,
      extensions:redact ? [] : ext, candidateCount:lookup.size,
      scope:t('Listed files only. No disk, shell or environment checks.','仅对照所给清单，未检查磁盘、命令行或环境变量。'),
      before:pair(input.assistant)};
    if (trial !== undefined) result.after = pair(trial);
    return result;
  }
  return {compare,defaults};
})();
if (typeof module !== 'undefined') module.exports = PathModel;
