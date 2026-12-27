'use strict';
const {plan,json} = require('../adapter/core.cjs');
const {spawnSync} = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const test = require('node:test');

// Supply a trusted, installed TypeScript CLI or its typescript.js library.
// The fixture lives in a new, caller-selected test directory.
test('compiler inherits strict mode, excludes unrelated roots and follows imports', () => {
  const compiler = path.resolve(process.env.TSC_JS);
  const dir = fs.mkdtempSync(path.join(path.resolve(process.env.FIXTURES), 'compiler-'));
  function run(...args) {
    const launch = path.basename(compiler) === 'typescript.js'
      ? ['-e','const ts=require(process.argv[1]);ts.executeCommandLine(ts.sys,()=>{},process.argv.slice(2))',compiler]
      : [compiler];
    const result = spawnSync(process.execPath,[...launch,'--pretty','false',...args],{cwd:dir,encoding:'utf8'});
    if (result.error) throw result.error;
    assert.equal(result.stderr,'');
    console.log(result.status,...args,result.stdout.trim().slice(0,500));
    return result;
  }
  function put(name,text) {
    const full = path.join(dir,name);
    fs.mkdirSync(path.dirname(full),{recursive:true});
    fs.writeFileSync(full,text);
  }
  put('packages/site/tsconfig.json', json({compilerOptions:{strict:true,target:'ES2022',types:[],skipLibCheck:true},
    include:['src/**/*.ts'], files:['src/other.ts']}));
  put('packages/site/src/main file.ts','import {cost} from "./price"; export const price = cost;');
  put('packages/site/src/price.ts','export const cost: number = "bad";');
  put('packages/site/src/other.ts','const other: string = 5;');
  put('src/root.ts','export const flag = true;');
  put('tsconfig.json',json({compilerOptions:{strict:true,types:[],skipLibCheck:true},include:['**/*.ts']}));
  const {groups} = plan({changes:'M "packages\\site\\src\\main file.ts"\nsrc/root.ts',projects:[
    {directory:'.',base:'tsconfig.json',output:'root.check.json'},
    {directory:'packages/site',base:'packages/site/tsconfig.json',output:'checks/site/check.json'}]});
  for (const g of groups) put(g.output,json(g.config));
  assert.match(run('-p','tsconfig.json','src/root.ts').stdout,/TS5042/);
  assert.equal(run('-p',groups[0].output).status,0);
  const check = (...extra)=>run('-p',groups[1].output,...extra);
  const resolved = JSON.parse(check('--showConfig').stdout);
  assert.equal(resolved.compilerOptions.strict,true);
  assert.deepEqual(resolved.files,['../../packages/site/src/main file.ts']);
  const first=check();
  assert.match(first.stdout,/price\.ts.*TS2322/);
  assert.doesNotMatch(first.stdout,/other\.ts/);
  put('packages/site/src/price.ts','export const cost: number = 42;');
  assert.equal(check().status,0);
  assert.equal(fs.existsSync(path.join(dir,'packages/site/src/main file.js')),false);
  put('packages/site/tsconfig.json',json({compilerOptions:{composite:true,rootDir:'.',types:[],skipLibCheck:true}}));
  assert.match(check().stdout,/TS6307/);
});
