const test = require('node:test');
const assert = require('node:assert/strict');
const makeGuard = require('../extension/guard.js');


// A page listener must see zero guarded strokes, with native defaults still intact.
function run(mode, sequence) {
  const field = new EventTarget();
  const received = [], stopped = [], canceled = [];
  let time = 1000;
  {
    const guard = makeGuard(() => mode, () => time);
    for (const type of ['keydown','keyup','keypress','compositionstart','compositionend','blur']) {
      field.addEventListener(type, event => {
        const result = guard(event);
        if (result) stopped.push(result);
      });
    }
  }
  for (const type of ['keydown','keypress','keyup']) field.addEventListener(type, e => received.push(e.type));
  for (const item of sequence) {
    if (typeof item === 'number') { time += item; continue; }
    const event = Object.assign(new Event(item.kind || 'keydown', {cancelable:true}), item);
    if (!field.dispatchEvent(event)) canceled.push(event.type);
  }
  assert.deepEqual(canceled, []);
  return {received, stopped};
}
const enter = {key:'Enter'}, start = {kind:'compositionstart'}, end = {kind:'compositionend'};
const stroke = [enter,{kind:'keypress',key:'Enter'},{kind:'keyup',key:'Enter'}];
test('plain Enter is hidden across all keyboard phases without canceling newline', () => {
  assert.deepEqual(run('all', stroke).received, []);
});
test('native site gets ordinary Enter in IME mode', () => {
  assert.deepEqual(run('ime',stroke).received,['keydown','keypress','keyup']);
});
test('composition state survives time, expires after 120 ms, and pairs a late keyup', () => {
  const events = [start,900, ...stroke,end,120,enter,90,stroke[2], ...stroke];
  assert.deepEqual(run('ime',events).received,['keydown','keypress','keyup']);
});
test('229 Process/Enter and isComposing are protected without a start', () => {
  for (const e of [{key:'Process',code:'Enter',keyCode:229},{key:'Enter',isComposing:true},{keyCode:229,code:'NumpadEnter'}]) {
    assert.deepEqual(run('ime',[e]).received,[]);
  }
});
test('229 on another key passes but signals a possible follow-up Enter', () => {
  assert.deepEqual(run('ime',[{key:'Process',keyCode:229},30,...stroke]).received,['keydown']);
});
test('modifiers, other keys and candidate navigation reach the site', () => {
  for (const key of ['shiftKey','metaKey','ctrlKey','altKey'])
    assert.deepEqual(run('all',[{...enter,[key]:true}]).received,['keydown']);
  assert.deepEqual(run('all',[start,{key:'ArrowDown'},{key:' '},{key:'Escape'}]).received,['keydown','keydown','keydown']);
});
test('blur clears an unfinished composition and paired key state', () => {
  assert.deepEqual(run('ime',[start,enter,{kind:'blur'},...stroke]).received,['keydown','keypress','keyup']);
});
test('auto-repeat stays guarded until release', () => {
  assert.deepEqual(run('ime',[end,enter,180,{...enter,repeat:true},stroke[2]]).received,[]);
});

test('a keyup alone after conversion cannot reach a release-to-submit handler', () => {
  assert.deepEqual(run('ime',[start,end,20,stroke[2]]).received,[]);
  assert.deepEqual(run('all',[stroke[2]]).received,[]);
});
test('releasing Shift first must not change a shortcut into guarded Enter', () => {
  assert.deepEqual(run('all',[{...enter,shiftKey:true},stroke[2]]).received,['keydown','keyup']);
});
