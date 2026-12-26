'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const src = file => path.join(__dirname, '..', 'src', file);
const core = fs.existsSync(src('core.js')) ? require(src('core.js')) : {};
const english = { decisions: 'Decisions', tasks: 'Open items', conversation: 'Conversation', title: 'Handoff' };
const chinese = { decisions: '结论', tasks: '待办事项', conversation: '对话', title: '交接文稿' };
const sample = [
  '**User:** 可行吗？ 🌱', '> Assistant: quoted', '“用户：原话”', '  User: nested',
  '### Assistant', '1. Choose 西红柿', '   - 赤', '     - حفظ', '2. 水',
  '', '| Plot | 日 |', '| :--- | ---: |', '| A\\|B | 水 |', '| `A|B` | 3 |',
  '', '````js', 'User: literal', '```', '助手：字面', '````',
  '用户：请继续', '~~~txt', 'Assistant: literal', '~~~', 'AI: OK'
].join('\n');

test('split top-level roles only, normalize CRLF and BOM', () => {
  const rows = core.parse('\uFEFF' + sample.replaceAll('\n','\r\n'));
  assert.deepEqual(rows.map(t => t.role), ['User', 'Assistant', '用户', 'AI']);
  assert.match(rows[0].text, /quoted\n“用户：原话”\n  User: nested$/);
  assert.match(rows[1].text, /User: literal\n```\n助手：字面/);
  assert.ok(rows.every(t => t.keep));
});

test('do not split quoted text, role-like table rows, or a multiline quotation', () => {
  const raw = 'User: notes\nRole | 内容\n--- | ---\nAssistant: item | 二\n\n“Quote\nUser: literal\n”\nAssistant: end';
  assert.deepEqual(core.parse(raw).map(t => t.role), ['User','Assistant']);
  assert.equal(core.parse('"""\nAssistant: literal\n"""\n> User: quote').length, 1);
  assert.equal(core.parse('«\nAssistant: literal\n»').length, 1);
});

test('plain data and unclosed fences are never thrown away', () => {
  assert.deepEqual(core.parse('   \n\n'), []);
  assert.deepEqual(core.parse('  raw  '), [{role:'',text:'  raw  ',keep:true}]);
  assert.equal(core.parse('before\nUser: hello\n```\nAI: keep\n~~~\nUser: keep').length,2);
  assert.equal(core.parse('**用户**：a\n**助手：** b\nYou: c\nSystem: d').length,4);
});

test('manual line removal includes cursor line but leaves unselected next line intact', () => {
  assert.equal(core.removeLines('a\nb\nc', 2, 4), 'a\nc');
  assert.equal(core.removeLines('a\nb\nc', 5, 5), 'a\nb');
  assert.equal(core.removeLines('a\nb\nc', 0, 3), 'c');
});

test('selected texts survive two languages, mixed formats and re-import', () => {
  for (const labels of [english, chinese]) {
    const draft = {title:'Garden | فلفل', decisions:'Plant now', tasks:'- ask\n  - 誰？', hide:false, turns:core.parse(sample)};
    const md = core.markdown(draft, labels);
    for (const turn of draft.turns) assert.ok(md.includes(turn.text));
    const copy = core.readDraft(md, [english, chinese]);
    assert.deepEqual(copy.turns, draft.turns);
    assert.equal(copy.decisions, draft.decisions);
    assert.equal(copy.tasks, draft.tasks);
    assert.equal(core.markdown(copy, labels), md);
  }
});

test('omissions and hidden identities stay out of both formats', () => {
  const draft = {title:'Go', decisions:'', tasks:'', hide:true,
    turns:[{role:'private',text:'show me',keep:true},{role:'AI',text:'secret',keep:false}]};
  for (const out of [core.markdown(draft,english),core.documentHTML(draft,english)]) {
    assert.match(out,/show me/);
    assert.doesNotMatch(out,/secret|private|Decisions|Open items/);
  }
  assert.equal(core.readDraft(core.markdown(draft,english), [english]).turns[0].role,'');
});

test('rich representation uses real nested lists, escaped pipes and code', () => {
  const html = core.rich(core.parse(sample)[1].text);
  assert.match(html, /<ol[^>]*>.*<ul>.*<ul>.*حفظ.*<\/ul>.*<\/ul>.*<\/ol>/s);
  assert.match(html, /<table>.*<th[^>]*>Plot.*<td[^>]*>A\|B.*<code>A\|B<\/code>/s);
  assert.match(html, /<pre><code>User: literal\n```\n助手：字面<\/code><\/pre>/);
  assert.match(core.rich('> example'), /<blockquote>/);
  assert.match(core.rich('~~~\na < b\n~~~'),/a &lt; b/);
});

test('all input fields render as inert text and never embed remote content', () => {
  const evil = '<img src=x onerror=bad><script>bad</script>![bad](https://example.invalid)';
  const html = core.documentHTML({title:evil, decisions:evil,tasks:evil,hide:false,turns:[{role:evil,text:evil,keep:true}]},english);
  assert.doesNotMatch(html, /<(?:img|script|a |iframe|style|svg|object)\b/i);
  assert.match(html,/&lt;img/);
});

test('reject binary, oversize and empty batches without a partial result', () => {
  for (const value of ['\0text', '  ', 'x'.repeat(600000)]) {
    assert.throws(() => core.batch(['User: OK', value], [english]));
  }
  const result = core.batch(['用户：一', 'AI: 二'], [english]);
  assert.deepEqual(result.turns.map(t=>t.text),['一','二']);
});

test('handle standalone bold role headers and common bracketed exports', () => {
  const s = '**User**\nTest\n**Assistant**\nReply\n[用户]：继续\n[AI]: OK';
  assert.deepEqual(core.parse(s).map(t=>[t.role,t.text]),[['User','Test'],['Assistant','Reply'],['用户','继续'],['AI','OK']]);
  assert.equal(core.parse('User: É\n> Assistant: Quote\n    用户：缩进\nAssistant: D').length,2);
});

test('unclosed code in one input cannot suppress the next file on reimport', () => {
  const d = core.batch(['User: ```js\nUser: text','AI: OK'], [english]);
  const md = core.markdown(d, english);
  assert.equal(core.readDraft(md, [english]).turns.length,2);
});

test('multiline quoted block and tilde fence in a nested list survive reimport', () => {
  const text = 'User: “quote\nAssistant: literal\nend”\nAI: - First\n  - Second\n    ~~~~\nUser: code\n    ~~~~\n用户：end';
  const d = core.batch([text],[english]);
  assert.equal(d.turns.length,3);
  assert.deepEqual(core.readDraft(core.markdown(d,english),[english]).turns,d.turns);
});

test('rich table keeps empty edge cells', () => {
  const html = core.rich('A | B | C\n--- | --- | ---\n| | | last |\n| first | | |');
  assert.equal(html.match(/<td>/g).length,6);
});

test('input limits are enforced on UTF-8 bytes, file count and turn count', () => {
  assert.throws(()=>core.batch(['字'.repeat(180000)],[english]),/tooLarge/);
  assert.throws(()=>core.batch(Array(33).fill('text'),[english]),/tooLarge/);
  assert.throws(()=>core.batch(['User: one\n'.repeat(1001)],[english]),/tooLarge/);
});


test('standalone build carries its license, icon, language pair and current sources', () => {
  const read = name => fs.readFileSync(path.join(__dirname,'..',name),'utf8').replace(/\r\n/g,'\n').trim();
  const html = read('LXTurnParcel.html');
  for (const name of ['LICENSE','icon.svg','src/core.js','src/app.js','src/style.css']) {
    assert.ok(html.includes(read(name)),name+' absent or stale');
  }
  assert.doesNotMatch(html,/<(?:script|link|img|iframe)\b[^>]*\b(?:src|href)=["']https?:/i);
  const labels = JSON.parse(read('src/messages.json'));
  assert.deepEqual(Object.keys(labels),['en','zh-CN']);
  assert.deepEqual(Object.keys(labels.en).sort(),Object.keys(labels['zh-CN']).sort());
  for (const lang of Object.values(labels)) {
    for (const key of html.matchAll(/data-(?:label|hint|t)="(\w+)"/g)) assert.ok(lang[key[1]],key[1]);
    assert.equal(core.parse(lang.demoText).length,4);
  }
});
