(() => {
  'use strict';
  const {edit} = globalThis.lxChord;
  globalThis.lxChord.attach = function attach(field, allowed, report, signal) {
    const history = [];
    let clip = '', expected = field.value, composing = false, pending, group;
    function read() {
      return {text:field.value, start:field.selectionStart, end:field.selectionEnd,
        backward:field.selectionDirection==='backward', clip};
    }
    function reset() {
      history.length = 0;
      expected = pending = group = null;
      clip = '';
    }
    signal.addEventListener('abort',reset,{once:true});
    function align() {
      if (expected !== field.value) {
        reset();
        expected = field.value;
      }
    }
    function notify(message) {
      report({message, clip, last:history.at(-1)?.key, hasClip:Boolean(clip), composing});
    }
    function remember(snapshot,key) {
      history.push({snapshot,key});
      if(history.length>32) history.shift();
    }
    const on = (type,fn) => field.addEventListener(type,fn,{signal});
    on('compositionstart',()=>{
      if(!allowed()) return;
      composing = true;
      group = null;
      notify('ime');
    });
    on('compositionend',()=>{
      composing = false;
      group = null;
      if(allowed()) notify('ready');
    });
    on('beforeinput',event=>{
      if(!event.isTrusted || !allowed()) return;
      align();
      pending = read();
    });
    on('input',event=>{
      if(!allowed()) return;
      if(!event.isTrusted) {
        if(field.value!==expected){align();notify('changed')}
        return;
      }
      const prev = pending;
      pending = null;
      if(prev && prev.text===expected && field.value!==prev.text) {
        const type = event.inputType;
        const merge = group && group.type===type &&
          (composing || (prev.start===prev.end && prev.start===group.pos &&
          performance.now()-group.time<1400 && ['insertText','deleteContentBackward','deleteContentForward'].includes(type)));
        if(!merge) remember(prev,'typing');
        group = {type, pos:field.selectionEnd,time:performance.now()};
      } else if(!prev && field.value!==expected) reset();
      expected = field.value;
      notify(composing ? 'ime' : 'typing');
    });
    function act(key) {
      if(signal.aborted || !allowed() || composing) return;
      align();
      group = null;
      const prev = read();
      const undo = key==='u';
      const next = undo ? history.at(-1)?.snapshot : edit(prev,key);
      if(!next || next===prev) return notify(key==='y'?'noClip':undo?'noUndo':'edge');
      if(next.text!==prev.text) {
        if(field.maxLength>=0 && next.text.length>field.maxLength && next.text.length>prev.text.length)
          return notify('limit');
        const type = undo?'historyUndo':key==='y'?'insertReplacementText':'deleteByCut';
        const ev = cancelable=>new InputEvent(cancelable?'beforeinput':'input',
          {bubbles:true,composed:true,cancelable,inputType:type,data:null});
        if(!field.dispatchEvent(ev(true))) return notify('blocked');
        if(signal.aborted || !allowed()) return;
        if(field.value!==prev.text) {align();return notify('changed')}
        if(undo) history.pop();
        else remember(prev,key);
        clip = next.clip;
        expected = next.text;
        field.value = expected;
        field.setSelectionRange(next.start,next.end,next.backward?'backward':'forward');
        field.dispatchEvent(ev(false));
        if(signal.aborted || !allowed()) return;
        if(field.value!==next.text) {align();return notify('changed')}
      } else {
        field.setSelectionRange(next.start,next.end);
      }
      notify(key);
    }
    return {act,reset, busy:()=>composing, refresh:()=>notify('ready')};
  };
  // Only an explicitly focused control may interpret plain letters.
  globalThis.lxChord.commands = (event, act, leave)=>{
    if(!event.isTrusted || event.isComposing || event.keyCode===229 || event.ctrlKey ||
       event.metaKey || event.altKey || event.shiftKey || event.defaultPrevented) return;
    const key = event.key.toLowerCase();
    if(key!=='escape' && !/^[abefkwyu]$/.test(key)) return;
    event.preventDefault();
    event.stopPropagation();
    if(key==='escape') leave();
    else if(!event.repeat || 'abef'.includes(key)) act(key);
  };
})();
