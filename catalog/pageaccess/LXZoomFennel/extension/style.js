LXZF.css = `
:host {all:initial!important}
*{box-sizing:border-box}
[hidden]{display:none!important}
.lx,dialog,.popup{font:15px/1.45 "Segoe UI", "Microsoft YaHei UI", sans-serif;color:#f6f3ea;color-scheme:dark;--accent:#ffc478;--muted:#bcbfbc;--border:#414648;--panel:#202325;--deep:#151718;--ink:#212323;letter-spacing:normal;text-align:left;direction:ltr}
.lx {display:flex;flex-direction:column;width:100%;height:100%;overflow:hidden;background:#191c1e;isolation:isolate}
::selection{background:#ffd29a;color:#111}
button{display:inline-flex;align-items:center;justify-content:center;gap:8px;min-height:36px;padding:7px 13px;background:transparent;border:1px solid transparent;border-radius:7px;color:inherit;font:600 14px/1.25 "Segoe UI","Microsoft YaHei UI",sans-serif;cursor:pointer;white-space:nowrap}
button:hover{background:#383e40}button:active{background:#484e50}
:focus-visible{outline:3px solid #ffcc86;outline-offset:2px}
button:disabled{opacity:.48;cursor:default}
svg{height:18px;width:18px;flex:none;display:block}
.primary,button.primary:hover{background:var(--accent);color:#241c12}
button.primary:hover{background:#ffda9f}
.bar,.tools,.status,.group,.languages,.brand,.filemeta,.labels,.meta,.left,.right{display:flex;align-items:center}
.bar{min-height:76px;justify-content:space-between;gap:16px;padding:16px 28px;background:#191b1d;border-bottom:1px solid #35393c}
.left,.right{gap:10px}
.brand{gap:11px;font-size:20px;letter-spacing:-.5px;font-weight:650;margin-right:16px}
.brand svg,.brand img{width:34px;height:34px}
.languages{background:#101213;border:1px solid #373b3e;border-radius:8px;padding:3px;gap:1px}
.languages button{font-size:13px;min-height:29px;padding:5px 10px;color:#c0c3c3;border-radius:5px}
.languages button[aria-pressed=true]{background:#363b3e;color:#fff7eb}
.secondary{border-color:#494f51;background:#24282a}
.meta{padding:0 30px;height:56px;flex:none;justify-content:space-between;font-size:14px;gap:12px}
.filemeta{gap:10px;min-width:0}
#filename{font-weight:600;overflow:hidden;white-space:nowrap;text-overflow:ellipsis}
#kind{background:#e8e2d4;color:#34332d;padding:3px 8px;font:600 11px/1.3 "Segoe UI","Microsoft YaHei UI",sans-serif;border-radius:3px;letter-spacing:1px;text-transform:uppercase;white-space:nowrap}
#dimensions,.number,.percent{font:14px/1.25 Consolas,monospace;font-variant-numeric:tabular-nums;white-space:nowrap}
#dimensions{color:#c5c8c6}
.table{position:relative;min-height:0;flex:auto;margin:0 26px;border:1px solid #404446;background:radial-gradient(ellipse at center,#3c4245,#25292c 92%);border-radius:7px;overflow:hidden}
#stage{position:absolute;inset:30px 34px 26px 38px;overflow:hidden;cursor:zoom-in;touch-action:none;user-select:none}
#stage:focus-visible{outline-offset:2px;outline-width:2px}
#stage.movable{cursor:grab}#stage.dragging{cursor:grabbing}
#picture{position:absolute;top:0;left:0;transform-origin:0 0;box-shadow:0 10px 23px #1116;background:repeating-conic-gradient(#363b3c 0 25%,#424749 0 50%) 0/22px 22px}
#rulerX,#rulerY{position:absolute;pointer-events:none;opacity:.96}
#rulerX{left:38px;top:0;height:23px;width:calc(100% - 72px)}
#rulerY{left:0;top:30px;width:27px;height:calc(100% - 56px)}
#mini{position:absolute;bottom:14px;right:16px;border:1px solid #f5e7c5ab;background:#131516;padding:4px;border-radius:5px;box-shadow:0 7px 18px #0005;cursor:crosshair}
#mini canvas{display:block}
.tools{justify-content:center;gap:13px;min-height:76px;padding:14px 16px;flex-wrap:wrap}
.tools .group{background:#222627;border:1px solid #44494b;border-radius:9px;padding:3px;gap:2px}
.tools button[aria-pressed=true]{color:var(--accent);background:#40372c}
#minus,#plus{padding:8px 10px}
#zoomValue{color:#ffcc89;font:bold 16px/1.2 Consolas,monospace;width:77px;text-align:center}
.divider{height:24px;width:1px;background:#494d4e}
.status{justify-content:space-between;gap:10px;border-top:1px solid #333638;padding:5px 26px;background:#161819;color:var(--muted);font-size:13px;min-height:45px}
.labels{gap:22px}.labels span{display:inline-flex;align-items:center;gap:7px}
.labels svg,.status svg{width:16px;height:16px}
.status button{font-size:13px;color:#e6e6df}
#notice,.drop{position:absolute;left:50%;top:22px;transform:translateX(-50%);background:#fff0d7;color:#33250f;padding:12px 18px;border-radius:8px;max-width:90%;width:max-content;box-shadow:0 7px 22px #10101477;z-index:3}
.drop{inset:18px;transform:none;width:auto;max-width:none;background:#1d272bec;color:white;display:grid;place-items:center;border:2px dashed var(--accent);font-size:20px;pointer-events:none}
dialog{padding:24px;background:#202426;border:1px solid #484e50;border-radius:14px;width:min(480px,92vw);max-height:90vh;box-shadow:0 22px 80px #0008}
dialog::backdrop{background:rgba(6,9,10,.69)}
h1,h2,p{margin:0}h1,h2{font-size:21px;line-height:1.3}
.dialogtop,.step,.keyline{display:flex;align-items:center;gap:15px}
.dialogtop,.keyline{justify-content:space-between}
.dialogtop{margin-bottom:16px}.dialogtop button{padding:7px}
.step,.keyline{border-top:1px solid var(--border);padding:13px 0}
.step svg{width:28px;height:28px;color:var(--accent)}
.step p{flex:1;overflow-wrap:anywhere}dialog>p,.popup p{color:#d3d4cf;margin:13px 0}
kbd{font:bold 14px Consolas,monospace;color:var(--accent)}
.sampleBtn{width:100%;justify-content:flex-start;gap:18px;padding:12px;font-size:16px}
.sampleBtn canvas{width:130px;height:auto;border-radius:4px}
.popup{background:#1a1d1e;margin:0;width:356px;padding:18px}
.popup .brand{font-size:17px;margin-right:0;gap:7px}.popup .brand svg{width:25px;height:25px}.popup .left{display:flex;justify-content:space-between;gap:2px}
.popup .languages button{padding:4px 7px}
.popup #start{width:100%;min-height:42px}
.popup #status{font-size:13px;color:#ccc;margin-bottom:0}
dialog.shell{position:fixed;inset:0;width:100vw;height:100vh;max-width:none;max-height:none;margin:0;padding:0;border:0;border-radius:0;background:transparent;overflow:hidden}
dialog.shell::backdrop{background:#0000}
.picker{height:100%;width:100%;background:#0a11161c}
.pickbar{position:absolute;display:flex;align-items:center;gap:16px;left:50%;transform:translateX(-50%);max-width:95vw;width:max-content;bottom:16px;padding:13px 16px;border-radius:10px;background:#171b1c;box-shadow:0 8px 40px #0006;z-index:1}
.candidate{position:absolute;display:block;padding:0;min-height:0;outline:3px solid #ffc478;outline-offset:-2px;box-shadow:0 0 0 2px #14252566;border-radius:3px;cursor:zoom-in;text-align:left}
.candidate:hover,.candidate:focus-visible{background:#ffc47526;outline:4px solid white}
.candidate span{position:absolute;top:3px;left:3px;background:var(--accent);color:#27201a;font:700 14px/1.4 Consolas,monospace;padding:3px 8px;border-radius:4px}
@media(max-width:1050px){.brand{margin-right:4px}.bar{padding:12px 16px;gap:10px}.meta{padding:0 18px}.table{margin:0 14px}.status{padding:4px 15px}.status>.hint{display:none}}
@media(max-width:900px){.bar{flex-wrap:wrap;min-height:0}.brand{font-size:17px}.brand svg{width:29px;height:29px}.left,.right{gap:6px}.table{margin:0 8px}.tools{gap:6px}.pickbar{flex-wrap:wrap;gap:8px}.status{font-size:12px}}
@media(max-width:785px){.bar{display:grid;grid-template-columns:1fr auto;gap:8px;padding:9px 12px}.left,.right{display:contents}.brand{grid-column:1;grid-row:1}.languages{grid-column:2;grid-row:1;justify-self:end}.actions{grid-column:1;grid-row:2;display:flex;gap:6px}#setup,#back{grid-column:2;grid-row:2}button{padding:6px 9px}.tools{min-height:58px;padding:7px 4px}.tools .divider{display:none}.meta{height:43px}.labels{gap:8px}}
@media(max-width:650px){.tools button{font-size:13px;padding:6px}.tools #actual svg,.tools #fit svg,.tools #reset svg{display:none}.status .labels span:nth-child(2){display:none}#zoomValue{width:57px;font-size:14px}.tools{gap:2px}#minus,#plus{padding:6px}#dimensions{font-size:12px}.meta{padding:0 10px}.bar{padding:8px}.bar button{font-size:12px;padding:6px}.bar .brand{gap:6px}.languages button{padding:4px 7px}#mini{display:none}}
@media(max-height:550px){.bar{min-height:0;padding-block:6px}.meta{height:36px}.tools{min-height:50px;padding-block:4px}.status{min-height:33px;padding-block:0}.table{margin-inline:8px}#stage{inset:24px 20px 12px 30px}#rulerX{left:30px;width:calc(100% - 50px)}#rulerY{top:24px;height:calc(100% - 36px)}}
.actions{display:flex;gap:8px}
`;
