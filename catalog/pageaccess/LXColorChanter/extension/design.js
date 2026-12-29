globalThis.LXStyle = `
*{box-sizing:border-box}
[hidden]{display:none!important}
button,select{font:inherit;color:inherit;cursor:pointer;border:0;background:none;display:inline-flex;align-items:center;justify-content:center;gap:8px;padding:0 12px;min-height:38px;font-size:14px;font-weight:600;border-radius:8px;white-space:nowrap}
button:hover{background:#eceaf3}
button:active{transform:translateY(1px)}
button:disabled{opacity:.52;cursor:default}
button:focus-visible,select:focus-visible,.stage:focus-visible,textarea:focus-visible{outline:3px solid #8447ca;outline-offset:2px}
svg{width:19px;height:19px;flex:none;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linejoin:round;stroke-linecap:round}
h2{display:flex;align-items:center;gap:10px;margin:0 auto 0 0;font-size:18px;font-weight:650;letter-spacing:-.02em}
.langs{display:inline-flex;align-items:center;gap:2px;padding:3px;border:1px solid #dedce7;border-radius:10px;background:#f4f3f8}
.langs button{font-size:13px;min-height:32px;padding:0 13px}
.langs button[aria-pressed=true]{background:white;color:#6a28b5;box-shadow:0 1px 4px #2c1e4926}
.reader{--ink:#f5f3ff;--muted:#b5b3d0;--pane:#211e39;--line:#403c5b;--tools:#292543;--active:#d6b7f8;--key:#c9a1f6;--num:#b7cdf8;--string:#98e3c2;--comment:#aaa7c6;--call:#acbeff;
 display:flex;flex-direction:column;min-width:0;min-height:0;overflow:hidden;position:relative;color:var(--ink);background:var(--pane);border-radius:17px;font:15px/1.45 "Segoe UI","Microsoft YaHei",sans-serif;box-shadow:0 10px 27px #20153214;color-scheme:dark;isolation:isolate;letter-spacing:normal}
.reader.high{--pane:#070611;--tools:#121025;--line:#88859e;--ink:white;--muted:#edeafa;--comment:#e0e4ec;--key:#ddc3f9;--num:#9deef6;--string:#98ffdc;--call:#b9d9ff}
.reader.page,.reader.full{position:fixed;z-index:2147483647;inset:24px 24px 24px auto;width:min(820px,59vw);height:auto;box-shadow:0 12px 60px #10082744;border:1px solid #514769;overflow-y:auto;overscroll-behavior:contain}
.reader.page.left{right:auto;left:24px}
.reader.full,.reader.page.full{inset:18px;width:auto;box-shadow:0 0 0 30px #19152fc9}
.reader button:hover,.reader select:hover{background:#ffffff19}
.reader :focus-visible{outline:2px solid var(--active);outline-offset:-3px}
.reader button{color:var(--ink);min-height:38px}
.reader button[aria-label]:not(.blockTab){width:38px;padding:0}
.reader .langs{border-color:var(--line);background:var(--pane)}
.reader .langs button{padding:0 9px;min-height:30px}
.reader .langs button[aria-pressed=true]{background:#504459;color:#e4d1fb}
.rhead,.rfoot,.controls,.tabs{flex-shrink:0;display:flex;align-items:center}
.rhead{gap:10px;padding:0 21px 0 25px;min-height:68px;background:var(--tools);flex-wrap:wrap}
.rhead svg{color:#e9e6fe}
.rhead h2 svg{color:var(--active);width:23px;height:23px}
#copy{background:#ffffff0b;border:1px solid #ffffff38;padding:0 13px;font-weight:500}
#copy:hover{background:#ffffff20}
.tabs{padding:0 22px;gap:6px;overflow-x:auto;scrollbar-width:thin;background:var(--tools);border-bottom:1px solid var(--line)}
.reader .blockTab{position:relative;min-height:47px;color:var(--muted);border-radius:6px 6px 0 0;padding:0 16px;gap:9px;font-size:15px}
.ordinal{font:13px Consolas,monospace;opacity:.94}
.reader .blockTab[aria-pressed=true]{color:var(--active);background:#c69bf609}
.blockTab[aria-pressed=true]::after{content:"";height:3px;position:absolute;inset:auto 0 0;background:var(--active)}
.controls{gap:7px;flex-wrap:wrap;padding:13px 21px;border-bottom:1px solid var(--line)}
.controls select,.scale{border:1px solid #514c69;background:var(--tools);border-radius:8px;height:38px;font-weight:500}
.controls select{padding:0 6px 0 10px;font-size:13px;min-width:140px;margin-right:auto}
.controls option{background:var(--tools);color:var(--ink)}
.scale{display:flex;align-items:center;justify-content:space-between;gap:2px;font-variant-numeric:tabular-nums;font-size:13px;white-space:nowrap}
.reader .scale button[aria-label]{width:31px;min-height:34px}
.scale svg{width:15px}
.reader .controls button:not([aria-label]){font-size:13px;font-weight:500;color:var(--muted);padding:0 9px;gap:6px;border:1px solid transparent}
.reader .controls button[aria-pressed=true]{background:#d6b8f814;color:#e0c8fa;border-color:#d6b8f836}
.controls button[aria-pressed=false]{border-color:var(--line)}
.controls button svg{width:17px}
.stage{min-height:110px;overflow:auto;flex:1;padding:23px 0 30px;scrollbar-color:#625b80 var(--pane);scrollbar-width:thin;overscroll-behavior:contain}
.listing{margin:0;white-space:normal;font:17px/1.73 Consolas,"SFMono-Regular",Menlo,monospace;tab-size:4;color:var(--ink);counter-reset:line;letter-spacing:0;font-variant-ligatures:none;direction:ltr;text-align:left}
.row{min-height:1lh;display:block;white-space:pre;padding:0 23px;counter-increment:line;width:max-content;min-width:100%;position:relative;unicode-bidi:isolate}
.wrapped .row{white-space:pre-wrap;white-space:break-spaces;overflow-wrap:anywhere;width:100%}
.numbered .row{padding-left:calc(var(--digits) + 62px)}
.numbered .row::before{content:counter(line);position:absolute;left:0;top:0;height:100%;width:calc(var(--digits) + 22px);padding-right:16px;text-align:right;color:var(--muted);border-right:1px solid var(--line);font-variant-numeric:tabular-nums;user-select:none;opacity:.92}
.row:hover{background:#f2f5fa09}
.listing ::selection,.listing::selection{background:#624b7d;color:white}
.keyword{color:var(--key);font-weight:600}.string{color:var(--string)}.comment{color:var(--comment);font-style:italic}.number{color:var(--num)}.call{color:var(--call)}
.rfoot{padding:14px 25px;min-height:54px;justify-content:space-between;flex-wrap:wrap;gap:8px;border-top:1px solid var(--line);font-size:13px;color:var(--muted)}
.legend{display:flex;gap:8px 19px;flex-wrap:wrap}
.legend span{font-weight:500;font-style:normal;display:flex;align-items:center;gap:7px}
.legend span::before{content:"";width:8px;height:8px;background:currentColor;border-radius:50%}
.empty{max-width:390px;margin:8% auto;text-align:center;color:var(--muted);padding:18px;line-height:1.65}
.notice:not(:empty){position:absolute;bottom:55px;right:24px;left:auto;max-width:85%;border-radius:9px;background:#f1f5fa;color:#501f89;padding:12px 18px;box-shadow:0 6px 18px #130d2240}
@media (max-width:1240px){.controls{gap:5px;padding:11px 13px}.reader .controls button:not([aria-label]){padding:0 7px}.rhead{padding:9px 15px}.rfoot{padding:12px 16px}.legend{gap:8px 12px}}
@media (max-width:1060px){.reader.page{width:min(710px,calc(100vw - 40px));right:20px}.reader.page.left{left:20px}.reader.page.full{width:auto}}
@media (max-height:620px){.reader.page,.reader.full{inset-block:8px}.reader .rhead{min-height:46px}.reader .stage{min-height:150px}.rhead{gap:4px}}
@media (forced-colors:active){button[aria-pressed=true]{outline:2px solid Highlight;outline-offset:-4px}}
`;
