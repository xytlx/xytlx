'use strict';
globalThis.LXStyle = `
:host,.lx{
 --ink:#202d2a;--muted:#5b6863;--paper:#fffdf7;--line:#dddcd1;--green:#174d45;
 --berry:#992947;--mint:#11695d;--soft:#edf3ed;
 color:var(--ink);font:15px/1.45 "Segoe UI",Arial,"Microsoft YaHei",sans-serif;text-align:left;
}
*{box-sizing:border-box}
[hidden]{display:none!important}
button,input,select,textarea{color:inherit;font:inherit}
button{cursor:pointer;display:inline-flex;align-items:center;justify-content:center;gap:7px;font-size:14px;line-height:1.25;font-weight:600;padding:10px 13px;background:none;border:1px solid transparent;border-radius:7px;white-space:nowrap}
button:hover{background:#e4ede5;color:#103e37}
button:disabled{opacity:.57;cursor:default}
button:focus-visible,input:focus-visible,select:focus-visible,textarea:focus-visible,[tabindex]:focus-visible{outline:3px solid #aa3156;outline-offset:1px}
.line{border:1px solid #c9cec4;background:var(--paper)}
.square{padding:0;width:34px;height:34px;flex:none}
.ico{width:18px;height:18px;fill:none;stroke:currentColor;stroke-width:1.75;stroke-linecap:round;stroke-linejoin:round;flex:none}
.row,.languages,.tabs,.brand{display:flex;align-items:center;gap:8px}
.languages{padding:3px;gap:0;background:#ebece5;border-radius:8px}
.languages button{font-size:13px;padding:7px 12px;color:#485b54}
.languages [aria-pressed=true]{color:#123e38;background:#fffefb;box-shadow:0 1px 3px #29361e26}
.review{display:flex;flex-direction:column;min-width:0;background:var(--paper);border:1px solid #d8d8cc;border-radius:13px;overflow:hidden}
.reviewHead{padding:21px 21px 10px;gap:10px}
#title{font:600 25px/1.2 Georgia,"Songti SC",SimSun,serif;margin:0;letter-spacing:-.6px}
.total{color:var(--mint);font:600 15px/1.8 Consolas,monospace}
#settings{margin-left:auto;padding:7px 10px;font-size:13px}
#settings[aria-expanded=true]{background:var(--soft);border-color:var(--mint)}
.tabs{margin:0 18px;border-bottom:1px solid var(--line);justify-content:space-between}
.tabs button{border:none;border-radius:0;border-bottom:2px solid transparent;padding:11px 3px 10px;color:var(--muted);font-size:13px}
.tabs [aria-pressed=true]{color:var(--green);border-color:var(--green)}
.list{overflow:auto;min-height:105px;flex:1;padding:10px 11px;overscroll-behavior:contain;scrollbar-width:thin}
.entry{--accent:var(--mint);width:100%;display:flex;white-space:normal;text-align:left;gap:11px;padding:14px 10px;min-height:68px;font-size:16px;justify-content:flex-start;border-radius:8px}
.entry.phrase{--accent:var(--berry)}
.entry[aria-pressed=true]{background:#e7f2ec;border-color:#b6d5c9}
.entry.phrase[aria-pressed=true]{background:#fbecef;border-color:#e7c1ca}
.entryLabel{flex:1;min-width:0;overflow-wrap:anywhere}
.entryLabel b{font-weight:600}
.type{display:block;font-size:12px;font-weight:500;margin-top:4px;color:var(--accent)}
.glyph{color:var(--accent);width:21px;text-align:center;font:21px/1 Georgia}
.phrase .glyph{font:bold 32px/1 Georgia;transform:translateY(6px)}
.ruler{width:17%;height:5px;background:#dcded4;border-radius:1px;overflow:hidden}
.ruler i{display:block;background:var(--accent);height:100%}
.freq{color:var(--accent);font:600 16px/1.2 Consolas,monospace;min-width:18px;text-align:right}
.controls{padding:12px 20px;font-size:14px;background:#f5f6f0;max-height:210px;overflow:auto}
.controls label{flex:1}.controls input,.controls select{font-size:14px;background:white;border:1px solid #9fa89f;border-radius:5px;padding:7px}
.controls input{flex:1;min-width:0}
.controls .row+.row{margin-top:9px}
.controls .line{padding:7px 13px}
.hint{font-size:13px;color:var(--muted);margin-top:9px}
.restore{overflow-wrap:anywhere;white-space:normal;color:var(--berry);padding:5px;font-size:13px}
.dock{border-top:1px solid var(--line);padding:16px 18px}
#position{font:600 13px/1.3 Consolas,"Microsoft YaHei",monospace;color:var(--green);white-space:pre-wrap;text-align:center}
#ignore{margin-left:auto;font-size:13px;padding:8px 4px;color:var(--muted)}
.message:empty{display:none}
.nothing,.message{font-size:14px;padding:12px 18px;color:var(--muted);line-height:1.6}
.message{color:#7e2442}
.actions{justify-content:flex-end;flex-wrap:wrap}
#export{color:var(--green)}
:host .review{width:100%;max-height:calc(100vh - 44px);box-shadow:0 10px 50px #163b3530,0 2px 6px #163b351a;overflow:auto;overscroll-behavior:contain}
:host .brand{background:#153f3c;color:#fffdf6;padding:12px;gap:4px;flex-wrap:wrap}
:host .brand strong{font:600 17px Georgia;letter-spacing:-.4px;margin-right:auto}
:host .languages button{font-size:12px;padding:6px 8px}
:host .reviewHead{padding:18px 18px 7px}
:host #title{font-size:23px}
:host .entry{min-height:58px;padding:11px 10px}
:host .list{flex:auto;max-height:37vh}
:host .list:empty{display:none}
:host .actions{padding:0 15px 14px;justify-content:space-between}
:host .actions button{font-size:13px;padding:8px}
:host .controls{flex-shrink:0}
:host .tabs{flex-wrap:wrap}
:host .locator{flex-wrap:wrap}
:host .reviewHead{flex-wrap:wrap}
:host .dock{padding:12px 16px}
`;
globalThis.LXMarks = `
::highlight(lxpt-phrase){background-color:#f9dce2;color:#771b3b;text-decoration:underline solid #a63450}
::highlight(lxpt-opening){background-color:#ccebe1;color:#124d43;text-decoration:underline solid #1c7869}
::highlight(lxpt-transition){background-color:#d6f0e9;color:#10554d;text-decoration:underline dashed #176856}
::highlight(lxpt-focus){background-color:#8d2345;color:white;text-decoration:underline solid #fff4e9}
`;
