// The same policy runs in the isolated extension world and the offline practice box.
// Stop later site listeners. Never cancel the browser's editing or IME default.
(function (root) {
  function makeGuard(mode, now = () => performance.now()) {
    let composing = false, until = -1, held = null;
    function handle(event) {
      const {type} = event;
      if (type === 'blur') {
        composing = false;
        until = -1;
        held = null;
        return;
      }
      if (type === 'compositionstart') { composing = true; return; }
      if (type === 'compositionend') { composing = false; until = now() + 120; return; }
      const ime = event.isComposing || event.keyCode === 229;
      if (ime && type === 'keydown') until = now() + 120;
      if (!(event.key === 'Enter' || event.code === 'Enter' ||
            event.code === 'NumpadEnter' || event.keyCode === 13)) return;

      // Some IMEs deliver keyup without a matching keydown. Null means unknown,
      // while an empty string remembers an explicitly passed-through shortcut.
      let reason = held;
      if (held === null || (type === 'keydown' && !event.repeat)) {
        const modified = event.shiftKey || event.ctrlKey || event.altKey || event.metaKey;
        reason = modified ? '' : composing || ime ? 'candidate' : now() <= until ? 'near' :
          mode() === 'all' ? 'plain' : '';
        held = reason;
      }
      if (type === 'keyup') held = null;
      if (!reason) return;
      event.stopImmediatePropagation();
      if (type === 'keydown') return reason;
    }
    handle.composing = () => composing;
    return handle;
  }
  if (typeof module === 'object' && module.exports) module.exports = makeGuard;
  else root.makeKeyDamsonGuard = makeGuard;
})(globalThis);
