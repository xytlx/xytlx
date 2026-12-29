'use strict';
// The downloaded index includes no serialized input HTML or dynamic script.
function serialize(groups, page, t, lang, format) {
  const label = x => x.text || t('noText');
  const trail = x => x.path.map(h=>h.text||t('unnamed')).join(' › ') || t('inPage');
  const where = x => '#'+x.no+' · '+trail(x)+' — '+label(x);
  const source = [page.kind,page.filename,page.source].filter(Boolean).join(' · ');
  if (format==='txt') {
    return [page.title,source,'',...groups.flatMap(g=>[
      label(g[0]),g[0].url,...g.map(x=>'  '+where(x)),''
    ])].join('\n');
  }
  const escape = s => s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
  const list = [];
  let last = null;
  for (const g of groups) {
    const x = g[0], id=x.path.at(-1)?.id||0;
    if (id!==last) {
      if (last!==null) list.push('</section>');
      list.push('<section><h2>'+escape(trail(x))+'</h2>');
      last=id;
    }
    list.push('<article><a target="_blank" rel="noopener noreferrer nofollow" href="'+escape(x.url)+'">'+
      escape(label(x))+'</a><div>'+escape(x.url)+'</div>'+
      g.map(y=>'<small>'+escape(where(y))+'</small>').join('')+'</article>');
  }
  if (list.length) list.push('</section>');
  return '<!doctype html><html lang="'+lang+'"><meta charset="utf-8">'+
    '<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; style-src \'unsafe-inline\'; script-src \'unsafe-inline\'; base-uri \'none\'; form-action \'none\'">'+
    '<meta name="referrer" content="no-referrer"><meta http-equiv="x-dns-prefetch-control" content="off">'+
    '<title>'+escape(page.title)+'</title><style>body{margin:4vh auto;max-width:850px;padding:0 24px;font:16px/1.6 system-ui;color:#15233c;background:white;overflow-wrap:anywhere}'+
    'h1{line-height:1.2}h2{border-left:3px solid #01877e;padding-left:14px;font-size:1.1em}a{color:#134bc7;font-weight:600}article{border-top:1px solid #d5e2f4;padding:14px}small{display:block;color:#415872}input{font:inherit;padding:10px;width:100%;box-sizing:border-box}output{display:block}</style>'+
    '<h1>'+escape(page.title)+'</h1><p>'+escape(source)+'</p><input type="search" aria-label="'+t('search')+'" placeholder="'+t('search')+'"><output></output>'+
    list.join('')+'<script>const box=document.querySelector("input");function filter(){let n=0;for(const section of document.querySelectorAll("section")){let c=0;for(const a of section.querySelectorAll("article")){a.hidden=!a.textContent.toLowerCase().includes(box.value.trim().toLowerCase());if(!a.hidden)c++}section.hidden=!c;n+=c}document.querySelector("output").textContent="'+t('count',{n:'__'})+'".replace("__",n)}box.oninput=filter;filter()<\/script></html>';
}
