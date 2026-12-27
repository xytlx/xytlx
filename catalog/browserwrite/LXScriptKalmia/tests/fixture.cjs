module.exports = `<!doctype html><html lang="en"><meta charset="utf-8"><title>Garden journal</title>
<style>
* {box-sizing:border-box}body{margin:0;background:#f7f5ee;color:#243d37;font:18px "Segoe UI",sans-serif}
main{max-width:970px;margin:auto;padding:45px 25px}header{display:flex;align-items:center;justify-content:space-between;border-bottom:2px solid #254b40;padding-bottom:15px;font-weight:600}
small{font:600 14px "Segoe UI",sans-serif;letter-spacing:.05em;color:#486557}
h1{font:50px Georgia;margin:32px 0 8px}section{border-top:1px solid #cdcfc2;padding:24px 0}
p{font:26px/1.75 Georgia,"Segoe UI";margin:12px 0 0;padding:6px 14px}p::selection{background:#dbeea7;color:#143e36}
textarea{display:block;color:inherit;font:22px/1.45 "Segoe UI";width:100%;background:#fffefa;border:1px solid #85968a;border-radius:8px;margin-top:14px;padding:18px}
aside{margin-top:170px}input{display:block}
</style><main>
<header><span>Garden journal</span><small>LOCAL SAMPLE &nbsp; / &nbsp; DISCUSSION</small></header>
<h1>Notes from the greenhouse</h1>
<div style="margin-bottom:36px">Three observations &nbsp; · &nbsp; Mixed-language reading practice</div>
<section><small>01 &nbsp; / &nbsp; Morning</small><p id="first" dir="LTR" style="color: #243d37;">The <em>mint</em> by the window has seven new leaves.</p></section>
<section><small>02 &nbsp; / &nbsp; Midday</small><p id="second">الفروع الجديدة قرب النافذة (Plot B) أطول بمقدار 3 سم.</p></section>
<section><small>03 &nbsp; / &nbsp; Evening</small><p id="third">אור אחרון בגינה (West) בשעה 18:30.</p></section>
<label for="note"><small>YOUR DRAFT</small></label>
<textarea id="note" rows="2">07:30 — قرب النافذة + mint</textarea>
<aside>
<input id="plain" value="alpha אבג"><div id="edit" contenteditable>Text for editing</div>
<input type="password" id="secret"><input id="payment" autocomplete="cc-number"><input id="cvv"><input id="ccnum"><input id="pin" autocomplete="one-time-code"><div contenteditable id="compose"><p>Note</p><pre><code>body</code></pre></div>
<input type="hidden" id="hidden"><div hidden><p id="concealed">hidden</p></div>
<div aria-hidden="true"><p id="aria">hidden text</p></div>
<pre><code id="code">let n = 4</code></pre><div data-sensitive><p id="private">personal</p></div>
<form><input type="password"><textarea id="login"></textarea></form>
<iframe srcdoc="<textarea>inner</textarea>"></iframe>
<p id="forced" style="direction:ltr!important">Fixed layout</p>
</aside></main></html>`;
