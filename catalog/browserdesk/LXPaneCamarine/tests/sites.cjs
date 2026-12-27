'use strict';
const {seascape,stories}=require('../reader/content.js');
module.exports=function site(n){
  const [name,heading,...paragraphs]=stories[n][0];
  return '<!doctype html><html lang="en"><meta charset="utf-8"><title>'+name+'</title>'+
    '<style>body{background:#fffcf7;margin:0;color:#20374b}header{font:600 18px Segoe UI,sans-serif;padding:22px 7%;background:'+
    (n?'#823f2b':'#10566a')+';color:white}span{float:right;font-weight:400}svg{width:100%;display:block}main{max-width:660px;margin:4vw auto;padding:0 7%;font:20px/1.7 Georgia,serif}h1{line-height:1.1;letter-spacing:-1px}h2{font:600 22px Segoe UI,sans-serif}</style>'+
    '<header>'+name+'<span>Sample website</span></header>'+seascape(n)+
    '<main><h1>'+heading+'</h1>'+paragraphs.map((p,i)=>i%3===1?'<h2>'+p+'</h2>':'<p>'+p+'</p>').join('')+'</main></html>';
};
