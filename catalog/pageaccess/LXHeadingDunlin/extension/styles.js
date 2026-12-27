globalThis.DunlinStyle=`
:host,body{
 --ink:#15374f;--deep:#102f46;--muted:#52616a;--paper:#fffdf6;--wheat:#f3efe4;--line:#d7d4c7;--rust:#944721;
 --serif:Georgia,"Times New Roman","Songti SC",SimSun,serif;
 --sans:"Segoe UI",system-ui,"Microsoft YaHei",sans-serif;
 font:15px/1.45 var(--sans);color:var(--ink);color-scheme:light;text-align:left
}
*{box-sizing:border-box}
[hidden]{display:none!important}
::selection{color:var(--deep);background:#ffdf99}
button,input,textarea{font:inherit;color:inherit;min-width:0}
button{display:inline-flex;align-items:center;justify-content:center;gap:8px;padding:0 13px;min-height:38px;background:transparent;border:1px solid transparent;border-radius:6px;cursor:pointer;font-size:14px;font-weight:600;line-height:1.25}
button:hover:not(:disabled){background:#e0ded3}
button:disabled{opacity:.5;cursor:default}
button.primary,button[aria-pressed=true]{color:#fffdf5;background:var(--ink)}
button.primary:hover:not(:disabled),button[aria-pressed=true]:hover:not(:disabled){background:#25526c}
button:focus-visible,input:focus-visible,textarea:focus-visible,[tabindex]:focus-visible{outline:3px solid #be5826;outline-offset:1px}
button svg,svg{flex:none;vertical-align:middle}
.square{width:34px;min-height:34px;padding:0;flex:none}
.panel,.normal,.sheet{display:flex;flex-direction:column;min-height:0;flex:1;background:var(--wheat)}
.panel{overflow:auto;overscroll-behavior:contain}
.normal,.sheet{min-height:min(370px,100%);position:relative}
.cap{display:flex;align-items:center;gap:2px;padding:22px 19px 16px}
.caption{font:600 27px/1.25 var(--serif);letter-spacing:-.5px}
.count{font-size:13px;color:var(--muted);margin:2px auto 0 9px;font-variant-numeric:tabular-nums}
.tip,.message,.feedback{font-size:14px;color:var(--muted);line-height:1.5}
.normal>.tip,.message{margin:0 20px 14px}
.message{flex:1}
.feedback:not(:empty){padding:8px 18px;color:var(--rust);font-weight:600}
.search{display:flex;align-items:center;gap:9px;margin:0 20px 16px;background:var(--paper);border:1px solid #8d938e;border-radius:6px;padding:0 4px 0 12px;min-height:41px;color:var(--muted)}
.search:focus-within{outline:2px solid var(--rust);outline-offset:1px}
.search input{outline:none;flex:1;background:none;border:0;padding:0;height:36px;font-size:15px;color:var(--deep)}
.search input::placeholder{color:var(--muted)}
.rows{flex:1;overflow:auto;overscroll-behavior:contain;padding:0 13px 12px 0;scrollbar-width:thin;scrollbar-color:#b3b1a6 transparent}
.row{display:flex;align-items:center;padding:0 12px 0 13px;gap:1px;margin:2px 0;border-radius:0 5px 5px 0;min-height:39px}
.row:hover{background:#eae5d8}
.row:has([aria-current]){background:var(--ink);color:var(--paper)}
.row .jump{flex:1;text-align:start;justify-content:flex-start;display:block;overflow-wrap:anywhere;padding:7px 4px;font-size:14px;font-weight:450;line-height:1.4;border-radius:2px}
.level0 .jump,.level1 .jump{font-weight:650;font-size:15px}
.level0 .jump{font-size:16px}
.level1{padding-left:26px}
.level2{padding-left:43px}
.level3{padding-left:58px}
.level4{padding-left:72px}
.level5{padding-left:86px}
.row .jump:hover:not(:disabled){background:transparent;text-decoration:underline;text-underline-offset:3px}
.row :focus-visible{outline-offset:-2px}
.row:has([aria-current]) :focus-visible{outline-color:#ffda8c}
.fold,.tick{width:27px;min-height:30px;display:grid;place-items:center;flex:none}
.fold svg,.tick svg{width:15px}
.tick,.number{color:var(--muted)}
.number{font-size:12px;font-variant-numeric:tabular-nums;margin-left:5px}
.row:has([aria-current]) :is(.number,.tick){color:#ffcc82}
.row:has([aria-current]) .fold:hover:not(:disabled){background:#33536a}
.foot{padding:14px 20px 20px;border-top:1px solid var(--line);display:grid;gap:12px}
.moves{display:flex;gap:8px}
.moves button{flex:1;border-color:#a7a99e;padding:0 6px}
#next{flex-direction:row-reverse}
#export{min-height:43px}
.sheet{padding:0 20px 20px;gap:14px;min-height:370px}
.sheet .cap{padding:18px 0 0;gap:10px}
.sheet .caption{font-size:23px}
.sheet textarea{resize:none;flex:1;min-height:90px;line-height:1.6;font:14px/1.6 Consolas,monospace;border:1px solid #93958c;background:var(--paper);border-radius:5px;padding:12px;white-space:pre-wrap;overflow-wrap:anywhere}
.option{display:flex;align-items:center;gap:8px;font-size:14px}
.option input{width:18px;height:18px;accent-color:var(--ink)}
.sheet .feedback:empty{display:none}
.sheet .feedback:not(:empty){padding:0}
.lang{display:inline-flex;align-items:center;gap:3px}
.lang button{font-size:13px;min-height:32px;padding:0 9px}
.bar{background:var(--ink);color:var(--paper);display:flex;align-items:center;padding:10px 13px;gap:6px}
.bar strong{font:600 15px var(--sans);margin-right:auto}
.bar button:hover:not(:disabled){background:#38566c}
.bar button:focus-visible{outline-color:#ffd88f}
.languages{display:flex;align-items:center;justify-content:space-between;padding:7px 14px 0;background:var(--wheat)}
.languages .square{margin-left:auto}
@media(max-height:590px){
 .foot{padding:7px 14px;gap:6px}
 .cap{padding:8px 14px}
 .search{margin:0 14px 8px}
 .caption{font-size:21px}
 .sheet{gap:7px;padding:0 14px 8px}
 .sheet .cap{padding:6px 0 0}
}
`;
