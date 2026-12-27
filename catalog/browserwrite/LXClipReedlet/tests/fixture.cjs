const article = `<!doctype html><html><head><title>Harbor log</title></head>
<body><nav>OUTSIDE</nav><main><article><h1>Reading a tidal clock</h1>
<p>Twice a day, the harbor draws a new line across the stone. A <strong>brass marker</strong> records how far the last tide reached.</p>
<h2>Along the quay</h2><p>Walk east from the old ferry slip. Watch the water settle between the pilings before you take a reading.</p>
<blockquote>A still minute is worth an hour of waves.</blockquote>
<h3>Field routine</h3><ol><li>Note the time<ul><li>Check the wind</li></ul></li><li>Read the <a href="../gauge?session=fake">gauge</a></li></ol>
<table><tr><th>Hour</th><th>Depth</th></tr><tr><td>06:00</td><td>2.4 m</td></tr></table>
<pre><code class="language-js">const delta = 8 - 3;</code></pre>
<figure><figcaption>East pier at dawn</figcaption></figure>
<div class="related">Bonus paragraph</div><aside>SIDEBAR</aside><form><label>SECRET</label><input value="PRIVATE"></form><div aria-hidden="true">GHOST</div>
<p hidden>INVISIBLE</p><p style="display:none">SECRET</p>
<p data-private>RESTRICTED</p><p>password=CredentialTest</p>
<a href="javascript:alert(8)">Bad link</a></article></main><footer>FOOT</footer></body></html>`;
const forbidden=/OUTSIDE|SIDEBAR|SECRET|GHOST|PRIVATE|INVISIBLE|RESTRICTED|CredentialTest|javascript:|FOOT|session=|OTHERTAB/;
module.exports={article,forbidden};
