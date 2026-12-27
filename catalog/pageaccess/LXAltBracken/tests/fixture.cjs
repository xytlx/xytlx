const art=require('../web/landscapes.js');
module.exports=()=> '<!doctype html><html lang="en"><meta charset="utf-8"><title>Field Notes</title><style>'+
  'body{background:#f7f4ed;color:#243d34;margin:0;font:17px Georgia}main{margin:38px 5%;width:min(57%,790px)}h1{font-weight:400;font-size:52px;letter-spacing:-2px;margin:8px 0 24px}small{font:600 13px Segoe UI;letter-spacing:2px;color:#596c60}article{margin:20px 0;display:grid;grid-template-columns:46% 1fr;gap:22px;align-items:center;border-bottom:1px solid #c1c7bb;padding-bottom:20px}img{width:100%;border-radius:8px}h2{font-size:26px;font-weight:400;margin:0 0 12px}p{font:17px/1.6 Segoe UI;margin:0;color:#4a594d}#home:focus{outline:none}section{margin-top:150px}</style>'+
  '<main><small>ILLUSTRATED SAMPLE &nbsp; / &nbsp; OUTDOORS</small><h1 id="home" tabindex="-1">Field Notes</h1>'+
  '<article>'+image(0,'alt="Pines frame a still reservoir under the rising sun." aria-describedby="detail"')+
  '<div><h2>Before the wind</h2><p id="detail">At dawn, the water was almost as pale as the sky.</p></div></article>'+
  '<article id="second" style="padding-top: 2px">'+image(1,'')+'<h2>Across the bay</h2></article>'+
  '<article>'+image(2,'alt="A small red-roofed cabin sits on the far shore."')+
  '<div><h2>The last cabin</h2><p>We followed the shore until the trail turned back into the trees.</p></div></article>'+
  '<article>'+image(3,'alt=""')+image(4,'aria-label="Twilight in the valley"')+'</article>'+
  '<section id="extra">'+image(5,'')+'</section></main></html>';
function image(i,attrs){return '<img '+attrs+' src="data:image/svg+xml,'+encodeURIComponent(art(i))+'">'}
