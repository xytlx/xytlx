'use strict';
// The browser and the Node tests share this module. Nothing in a notebook
// is interpreted as markup, CSS, an address, an attribute or a command.
const Fjord = (() => {
  const MiB = 1048576, maxFile = 16*MiB, maxReport = 24*MiB;
  const size = str => new TextEncoder().encode(str).length;
  const fail = reason => { throw new Error(reason); };
  const record = x => x !== null && typeof x === 'object' && !Array.isArray(x);
  function lines(x) {
    if (typeof x === 'string') return x;
    if (Array.isArray(x) && x.every(v => typeof v === 'string')) return x.join('');
    fail('format');
  }
  const escape = s => s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
  const stripANSI = s => s.replace(/\x1b\[[0-9;:]*m/g,'');
  function dimensions(type, bytes) {
    const view = new DataView(bytes.buffer);
    if (type === 'image/png') {
      if (bytes.length < 45 || view.getUint32(0)!==0x89504e47 || view.getUint32(4)!==0x0d0a1a0a ||
          view.getUint32(8)!==13 || view.getUint32(12)!==0x49484452) return;
      let data = false;
      for (let i=8; i+12<=bytes.length;) {
        const length = view.getUint32(i), tag = view.getUint32(i+4);
        if (tag === 0x6163544c) return; // acTL (animated PNG)
        if (tag === 0x49444154) data = true;
        i += 12+length;
        if (tag === 0x49454e44 && length===0 && data && i===bytes.length)
          return [view.getUint32(16),view.getUint32(20)];
      }
      return;
    }
    if (bytes.length<12 || view.getUint16(0)!==0xffd8 || view.getUint16(bytes.length-2)!==0xffd9) return;
    // Locate baseline or progressive JPEG frame header before scan data.
    for (let i=2; i+8<bytes.length;) {
      if (bytes[i++]!==255) return;
      while (bytes[i]===255) i++;
      const tag = bytes[i++], length = view.getUint16(i);
      if (length<2 || i+length>bytes.length || tag===218) return;
      if ([192,193,194].includes(tag) && length>=8)
        return [view.getUint16(i+5),view.getUint16(i+3)];
      i += length;
    }
  }
  async function image(type, value, budget, rasterize) {
    try {
      const raw = lines(value).replace(/[ \t\n\r]/g,'');
      if (!raw || raw.length>4*MiB || raw.length%4 || /[^a-zA-Z0-9+/=]/.test(raw)) return;
      const binary = atob(raw);
      const bytes = Uint8Array.from(binary,c=>c.charCodeAt(0));
      const [w,h] = dimensions(type,bytes) || [];
      if (!w || !h || w>4096 || h>4096 || w*h>8000000 || w*h>budget.pixels || !budget.slots) return;
      budget.pixels -= w*h;
      budget.slots--;
      const url = await rasterize(type,bytes,w,h);
      if (!/^data:image\/(png|jpeg);base64,[A-Za-z0-9+/]+=*$/.test(url) || url.length>budget.bytes) return;
      budget.bytes -= url.length;
      return {url};
    } catch { return; } // allow a text/plain fallback
  }
  async function read(raw, rasterize) {
    if (size(raw)>maxFile) fail('size');
    let doc;
    try { doc = JSON.parse(raw); } catch { fail('json'); }
    if (doc?.nbformat!==4 || !Array.isArray(doc.cells)) fail('format');
    if (doc.cells.length>1000) fail('limit');
    const cells=[], budget={pixels:20000000,slots:100,bytes:20*MiB};
    let total=0;
    for (const item of doc.cells) {
      const kind=item?.cell_type;
      if (!['code','markdown','raw'].includes(kind)) fail('format');
      const source=lines(item.source);
      const code=kind==='code';
      const outputs=code && item.outputs!==undefined ? item.outputs : [];
      if (!Array.isArray(outputs)) fail('format');
      total+=outputs.length;
      if (total>3000) fail('limit');
      const run = code && Number.isSafeInteger(item.execution_count) && item.execution_count>=0 ? item.execution_count : null;
      const parts=[];
      let error=false, skipped=0;
      for (const o of outputs) {
        if (!record(o)) fail('format');
        let part;
        switch (o.output_type) {
          case 'stream':
            part={text:stripANSI(lines(o.text))};
            if (o.name==='stderr') error=true;
            break;
          case 'error': {
            error=true;
            const trace=o.traceback;
            if (trace!==undefined && (!Array.isArray(trace) || trace.some(v=>typeof v!=='string'))) fail('format');
            const message = [lines(o.ename??''),lines(o.evalue??'')].filter(Boolean).join(': ');
            part={text:stripANSI(trace?.length?trace.join('\n'):message)};
            break;
          }
          case 'execute_result':
          case 'display_data': {
            const data=o.data;
            if (!record(data)) fail('format');
            let dropped=Object.keys(data).some(k=>!['image/png','image/jpeg','text/plain'].includes(k));
            for (const type of ['image/png','image/jpeg']) {
              if (!(type in data)) continue;
              part=await image(type,data[type],budget,rasterize);
              if (part) break;
              dropped=true;
            }
            if (!part && 'text/plain' in data) part={text:stripANSI(lines(data['text/plain']))};
            if (dropped || !part) skipped++;
            break;
          }
          default: skipped++;
        }
        if (part && (part.url || part.text.trim())) parts.push(part);
      }
      const blank=!source.trim() && !parts.length && !skipped && !error;
      const can={code:code && !!source.trim(),run:run!==null && !blank,output:code?!!parts.length:!!source.trim()};
      cells.push({kind,source,run,parts,skipped,error,blank,can,index:cells.length,
        show:{code:false,run:false,output:can.output && !error}});
    }
    return cells;
  }
  function filter(cells, key) {
    return cells.filter(c=>key==='errors'?c.error:key==='blank'?c.blank:true);
  }
  function prose(s) {
    // Only ATX headings become markup. Keep the remainder as literal text.
    if (s.length>100000) return '<p>'+escape(s)+'</p>';
    const lines=s.split(/\r?\n/);
    if (lines.length>1000) return '<p>'+escape(s)+'</p>';
    const blocks=[], paragraph=[];
    function flush() {
      if (paragraph.length) blocks.push('<p>'+escape(paragraph.join('\n'))+'</p>');
      paragraph.length=0;
    }
    for (const line of lines) {
      const match=/^(#{1,6})[ \t]+(.+)$/.exec(line);
      if (match) {
        flush();
        const tag='h'+match[1].length;
        blocks.push('<'+tag+'>'+escape(match[2])+'</'+tag+'>');
      } else if (!line.trim()) flush();
      else paragraph.push(line);
    }
    flush();
    return blocks.join('');
  }
  function fragment(c, zh) {
    let body='';
    if (c.show.run && c.run!==null) body+='<div class="run">'+(zh?'运行号':'Run')+' ['+c.run+']</div>';
    if (c.show.code) body+='<pre class="code"><code>'+escape(c.source)+'</code></pre>';
    if (c.show.output) {
      if (c.kind==='markdown') body+=prose(c.source);
      if (c.kind==='raw') body+='<pre>'+escape(c.source)+'</pre>';
      if (c.kind==='code') for (const part of c.parts) {
        if (part.url) body+='<img alt="'+(zh?'笔记本输出图':'Notebook figure')+'" src="'+part.url+'">';
        else body+='<pre class="'+(c.error?'err':'result')+'">'+escape(part.text)+'</pre>';
      }
    }
    return body?'<div class="block">'+body+'</div>':'';
  }
  function report(cells,lang,css) {
    const zh=lang==='zh-CN';
    const fragments=cells.map(c=>fragment(c,zh));
    const count=fragments.filter(Boolean).length;
    const html='<!doctype html>\n<html lang="'+(zh?'zh-CN':'en')+'"><head><meta charset="utf-8">'+
      '<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; img-src data:; style-src \'unsafe-inline\'; base-uri \'none\'; form-action \'none\'">'+
      '<title>'+(zh?'笔记本报告':'Notebook report')+'</title><style>'+css+'</style></head>'+
      '<body><main class="paper">'+fragments.join('')+'</main></body></html>\n';
    const bytes=size(html);
    if (bytes>maxReport) fail('limit');
    return {html,fragments,count,bytes};
  }
  return {read,report,filter,maxFile};
})();
if (typeof module!=='undefined') module.exports=Fjord;
