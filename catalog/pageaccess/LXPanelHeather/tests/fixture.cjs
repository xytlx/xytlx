// A synthetic observatory console. No external resources or real observations.
const names=['Amber Loop','South Window','Polar Shelf','Glass Basin','Still Water','North Fork','Lantern Hill','Copper Field','Frost Line','Stone Bridge','Grey Summit','East Harbor'];
const list=(length,fn)=>Array.from({length},(_,i)=>fn(i)).join('');
const pad=i=>String(i).padStart(2,'0');
const chart='<svg viewBox="0 0 600 235" aria-label="Orbit diagram">'+
  list(135,i=>'<circle fill="#dce5ff" cx="'+(i*2917%599)+'" cy="'+(i*i*13%229)+'" r="'+(i%3*.45+.45)+'"/>')+
  '<g transform="translate(296,122) rotate(-16)">'+list(5,i=>'<ellipse rx="'+(58+49*i)+'" ry="'+(26+20*i)+'" fill="none" stroke="#7792b7" stroke-dasharray="'+(i===2?'4 5':'none')+'"/>')+
  '<circle r="24" fill="#ffbe74"/><circle cx="-107" r="8" fill="#bbd8ff"/><circle cx="177" cy="43" r="14" fill="#66d9ce"/><circle cx="-176" cy="-77" r="6" fill="#eba1a5"/><circle cx="87" cy="-55" r="6" fill="#ffdd94"/></g></svg>';
module.exports='<!doctype html><html lang="en"><meta charset="utf-8"><title>Observation desk</title><style>'+
  '*{box-sizing:border-box}body{color:#1b2e44;background:#f1f4f8;font:16px Segoe UI,sans-serif;margin:0;min-height:180vh}'+
  'header{display:flex;gap:16px;align-items:center;padding:0 5%;height:78px;background:#17263c;color:white}header strong{font-size:21px}header span{color:#bfcde1}header small{margin-left:auto;color:#a7e5d9}'+
  'main{margin:34px auto;width:90%}h1{font-size:32px;letter-spacing:-1px;margin:0 0 6px}main>p{margin:0 0 28px}section{display:grid;grid-template-columns:23% 1fr 25%;gap:20px}article{background:white;border:1px solid #ccd6e2;border-radius:10px;min-width:0;overflow:hidden}h2,h3{margin:0;font-size:18px}h2{padding:18px 23px;border-bottom:1px solid #e1e6ec}'+
  '.box{overflow:auto;height:480px;scrollbar-width:thin;scroll-behavior:smooth}.row{padding:16px 20px;border-bottom:1px solid #e7edf0}i{font:14px Consolas;color:#506e86;margin-right:16px}p{line-height:1.6;color:#50647c}'+
  '#center{padding:20px 26px}svg{width:100%;background:#112338;border-radius:6px;display:block;margin-bottom:20px}pre{background:#eef3f7;border:1px solid #c5d3e1;border-radius:5px;padding:14px;line-height:1.6;color:#2a4e6e;overflow:auto;font-size:15px}'+
  'button,input{padding:10px 14px;border:1px solid #b1c0d0;border-radius:6px;background:white;color:#293c56;font:inherit}footer{display:flex;gap:12px;margin-top:20px}#right small{display:block;color:#50647c;margin-top:4px}'+
  '</style><header><strong>Meridian</strong><span>/</span> Observation desk <small>Simulated observations</small></header><main><h1>Evening survey</h1><p>Station 04 &nbsp; / &nbsp; Northern array &nbsp; / &nbsp; 18:00 – 23:00 UTC</p><section>'+
  '<article><h2>Field index</h2><div class="box" id="left" tabindex="0">'+list(35,i=>'<div class="row"><i>'+pad(i+1)+'</i>'+names[i%12]+'</div>')+'</div></article>'+
  '<article><h2>Orbit preview</h2><div class="box" id="center">'+chart+'<h3>Position sample</h3><pre id="code">epoch    east      north     altitude   velocity  station    group       track      quality\n18:32    +42.08    −17.23     413.7 km   7.61      NORTH      A-04        gamma      nominal</pre>'+
  list(8,i=>'<p>Pass '+(i+1)+' follows the '+names[i]+' line. Compare the projected arc with the next reading before changing the observation window.</p>')+'</div></article>'+
  '<article><h2>Session log</h2><div class="box" id="right">'+list(30,i=>'<div class="row"><i>'+pad(18+Math.floor(i/6))+':'+pad(i%6*10)+'</i>'+['Array ready','Scan started','Signal acquired','Peak elevation','Scan complete'][i%5]+'<small>Channel '+pad(i%5+1)+' · '+names[i%12]+'</small></div>')+
  '</div></article></section><footer><button id="origin">Review session</button><input placeholder="Station note" aria-label="Station note"></footer></main>'+
  '<div style="position:absolute;top:0;left:-501px;width:500px;overflow:auto;height:10px"><p>offscreen</p></div>'+
  '<div style="position:fixed;top:0;opacity:0;overflow:auto;height:4px"><p>hidden</p></div>'+
  '<div contenteditable style="position:fixed;top:0;overflow:auto;width:1px;height:20px"><p>editable</p></div>'+
  '<div style="height:0;overflow:hidden;position:fixed;top:30px"><div style="overflow:auto;height:40px"><div style="height:300px"></div></div></div>'+
  '<iframe title="Other origin" src="https://frame.invalid/" style="position:fixed;bottom:0;right:0;height:22px;width:45px;border:none"></iframe></html>';
