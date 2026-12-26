'use strict';
// Usage: node tests/editor.cjs EXTRACTED_EXTENSION CODE_EXECUTABLE [NEW_EXPORT_JSON] [ADAPTER_MAIN]
const fs=require('node:fs'), os=require('node:os'), path=require('node:path');
const {spawnSync}=require('node:child_process');
const assert=require('node:assert/strict');
const extension=path.resolve(process.argv[2]||'editor');
const code=process.argv[3];
assert.ok(fs.existsSync(path.join(extension,'extension.cjs')),'Missing extension entry');
assert.ok(code && fs.existsSync(code),'Pass a VS Code executable');
const root=fs.mkdtempSync(path.join(os.tmpdir(),'lx-symbols-'));
const work=path.join(root,'sample'), profile=path.join(root,'profile'), plugins=path.join(root,'extensions');
console.log('Isolated host prepared');
const result=path.join(root,'result.json'), snapshot=path.join(root,'snapshot.json');
for(const dir of [work,path.join(work,'src'),path.join(profile,'User'),plugins]) fs.mkdirSync(dir,{recursive:true});
fs.writeFileSync(path.join(profile,'User/settings.json'),JSON.stringify({
  'telemetry.telemetryLevel':'off','update.mode':'none','extensions.autoCheckUpdates':false,
  'extensions.autoUpdate':false,'workbench.startupEditor':'none','typescript.disableAutomaticTypeAcquisition':true,
  'git.enabled':false,'json.schemaDownload.enable':false,'workbench.enableExperiments':false
}));
fs.writeFileSync(path.join(work,'src/orbits.ts'),[
  'export class OrbitPlanner {','  private altitude = 50;',
  '  recalculate() {','    const marker = "NEVER_EXPORT_BODY";','    return this.altitude + 1;','  }',
  '  reset() { this.altitude = 0; }','}','',
  'export class FluxTracker {','  reset() {}','  recalculate() {}','}',
  'export function computePhase() { return 1; }'
].join('\n'));
fs.writeFileSync(path.join(work,'src/events.ts'),[
  'export interface Telemetry {','  signal: number;','  epoch: number;','}',
  'export function reset() {}','export function readSignal() {}'
].join('\n'));
fs.writeFileSync(path.join(work,'empty.lxnone'),'Plain text with no provider');
fs.writeFileSync(path.join(work,'unsafe.lxtest'),'a');
fs.writeFileSync(path.join(root,'outside.ts'),'export const outside=0;');
const env={...process.env,LX_TEST_RESULT:result,LX_TEST_SNAPSHOT:snapshot};
for(const key of Object.keys(env))if(/^(VSCODE_|ELECTRON_|NODE_OPTIONS|NODE_PATH|GH_)/i.test(key)) delete env[key];
const child=spawnSync(code,['--user-data-dir',profile,'--extensions-dir',plugins,'--disable-extensions',
  '--disable-telemetry','--disable-workspace-trust','--skip-welcome','--skip-release-notes','--disable-updates',
  '--disable-gpu','--new-window','--extensionDevelopmentPath='+extension,
  '--extensionTestsPath='+path.join(__dirname,'host.cjs'),work],
  {windowsHide:true,timeout:90000,env,encoding:'utf8',cwd:root,maxBuffer:4*1024*1024});
if(!fs.existsSync(result)){
  console.error(child.error?.message,child.status,child.stderr?.slice(-1200),child.stdout?.slice(-900));
  throw new Error('Host did not write the isolated test result');
}
const report=JSON.parse(fs.readFileSync(result));
assert.ok(report.ok,report.error);
const text=fs.readFileSync(snapshot,'utf8');
assert.ok(!text.includes('NEVER_EXPORT_BODY') && !text.includes('file:') && !text.includes(root));
const index=require('../adapter/core.cjs').parse(JSON.parse(text));
assert.equal(index.files.length,2);
const rpc=(method,params,id)=>JSON.stringify({jsonrpc:'2.0',method,id,params});
const input=[rpc('initialize',{protocolVersion:'2025-11-25',capabilities:{},clientInfo:{name:'test',version:'1'}},1),
  rpc('notifications/initialized',{}),rpc('tools/call',{name:'find_symbol',arguments:{query:'reset',exact:true}},2)];
const p=spawnSync(process.execPath,[path.resolve(process.argv[5]||path.join(__dirname,'../adapter/main.cjs')),'--index',snapshot],
  {input:input.join('\n')+'\n',encoding:'utf8',windowsHide:true,timeout:10000});
assert.equal(p.status,0,p.stderr);
const answer=JSON.parse(JSON.parse(p.stdout.trim().split('\n')[1]).result.content[0].text);
assert.equal(answer.total,3);
assert.deepEqual(answer.items.map(r=>r.ref),index.rows.filter(r=>r.name==='reset').map(r=>r.ref));
if(process.argv[4])fs.copyFileSync(snapshot,path.resolve(process.argv[4]),fs.constants.COPYFILE_EXCL);
console.log('PASS',report,'MCP reset matches',answer.total,'symbols',index.rows.length);
fs.rmSync(root,{recursive:true,force:true,maxRetries:6,retryDelay:200});
