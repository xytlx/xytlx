// Original local discussion, delivered through an offline Playwright route.
module.exports = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><title>Trail journal · Sample discussion</title>
<style>
body{margin:0;background:#f6f5f0;color:#263936;font:17px/1.55 "Segoe UI",sans-serif}
header{padding:20px 6%;font:600 20px Georgia,serif;letter-spacing:.2px;background:#203d37;color:#fff}
header span{font:14px "Segoe UI",sans-serif;color:#c9e4da;margin-left:25px}
main{background:#fffefa;max-width:800px;margin:34px auto 80px 6%;padding:30px 50px;border:1px solid #dce1d9;border-radius:12px}
h1{font:700 36px Georgia,serif;margin:8px 0 18px}
small{color:#51695f;font:bold 12px "Segoe UI",sans-serif;letter-spacing:2px}
article{margin-top:20px;border-left:2px solid #b9cdcb;padding:0 0 0 25px}
main>article{padding:20px 0 0;border-top:1px solid #dde5df;border-left:0}
b{font-size:16px;color:#165e55}time{color:#667974;font-size:14px;margin-left:15px}
p{margin:6px 0 8px}
pre{padding:17px;background:#edf3ef;white-space:pre-wrap}
ul{list-style:none;border-left:2px solid #b9cdcb}
section{margin-top:40px}
</style></head>
<body><header>Trail journal <span>Sample page &nbsp; / &nbsp; Field notes</span></header>
<main><small>ROUTE PLANNING</small><h1>Keeping a route available offline</h1>
<article id="lead"><b>Mara Chen</b><time>09:14</time>
<p>We lose reception just before the ridge. Could the map keep a local copy of the selected route? Here’s the first pass at the tile list.</p>
<pre id="long" style="color: teal"><code>function plan(route) {
  const tiles = new Set()
  for (const point of route) {
    const base = tileAt(point)
    tiles.add(base)
    for (const next of neighbors(base)) {
      tiles.add(next)
    }
  }
  return [...tiles]
}</code></pre>
<article id="reply"><b>Ellis Park</b><time>09:32</time>
<p>That should cover the path. What happens when the bridge is closed and the trail takes a detour?</p>
<article id="branch"><b>Nora Liu</b><time>09:46</time><p>Use the longer track on the north slope.</p>
<article id="deep"><b>Mara Chen</b><p>Agreed, I’ll mark it as the alternate.</p></article></article>
<article id="peer"><b>Noah Reed</b><p>Do we have the path from the last walk?</p></article>
</article>
<article id="cost"><b>Ana Kim</b><time>10:02</time><p>We should include a size estimate before saving any tiles.</p>
<article><b>Ellis Park</b><p>Count only the tiles that aren’t already in the cache.</p></article></article>
</article>
<article><b>Evan Hart</b><time>11:23</time><p>Can we try the same test in airplane mode? I’ll bring a spare device on Saturday.</p></article>
<section>
<ul><li>One<ul id="nest"><li>Two<ul id="inner"><li>Three</li></ul></li></ul></li></ul>
<div role="comment">First<div role="comment" id="role">Reply</div></div>
<pre id="short">1\n2</pre>
<details open><summary>Native</summary><pre id="native">line\nline</pre></details>
<details><summary>Keep closed</summary><pre id="shut">line\nline</pre></details>
<pre hidden id="hidden">line\nline</pre>
<article>Outer<article id="form"><form><textarea>draft</textarea></form></article></article>
<div contenteditable="true"><pre id="edit">line\nline</pre></div>
<article>Root<article id="focus"><a href="#lead">Focus holder</a></article></article>
<pre id="important" style="display:block!important">1\n2\n3\n4\n5\n6\n7\n8\n9\n10</pre>
<div id="dynamic"></div><button id="check">Local listener</button>
</section></main></body></html>`
