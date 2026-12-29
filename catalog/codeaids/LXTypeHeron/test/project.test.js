'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const { spawnSync } = require('node:child_process');
const { run, Latest } = require('../src/runner');

function fixture(t, files) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'heron-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  function put(name, text) {
    const file = path.join(root, name);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, typeof text === 'string' ? text : JSON.stringify(text));
  }
  for (const [key, value] of Object.entries(files)) put(key, value);
  const input = { root, config: path.join(root, 'tsconfig.json'), edits: [] };
  return { root, input, put, scan: (edits = {}) => run({ ...input, edits:
    Object.entries(edits).map(([name, value]) => [path.join(root, name), value]) }).promise };
}

const options = { strict: true, skipLibCheck: true, target: 'ES2022', types: [] };

test('shared signature breaks 320 unopened callers exactly as tsc --noEmit; no writes', async t => {
  const original = 'export function submit(id: string) {return id}';
  const changed = original.replace('string', 'number');
  const { root, put, scan } = fixture(t, {
    'tsconfig.json': { extends: './defaults', include: ['src'], exclude: ['src/temp'],
      compilerOptions: { plugins: [{ name: 'canary' }] } },
    'defaults.json': { compilerOptions: options },
    'src/shared.ts': original,
    'src/temp/ignored.ts': 'const failure: number = "no"',
    'node_modules/canary/index.js': "require('fs').writeFileSync('touched', '')",
    'node_modules/typescript/index.js': "throw Error('workspace TypeScript ran')"
  });
  for (let i = 0; i < 320; i++) put('src/set' + i + '/caller.ts',
    "import {submit} from '../shared'\nsubmit('parcel')");
  const before = fs.readdirSync(root, { recursive: true });
  const clean = await scan();
  assert.equal(clean.issues.length, 0);
  assert.equal(clean.files, 321);
  const dirty = await scan({ 'src/shared.ts': changed });
  assert.equal(dirty.complete, true);
  assert.equal(dirty.issues.length, 320);
  assert.equal(fs.readFileSync(path.join(root, 'src/shared.ts'), 'utf8'), original);
  assert.deepEqual(fs.readdirSync(root, { recursive: true }), before);
  put('src/shared.ts', changed);
  const cli = spawnSync(process.execPath, [path.resolve(__dirname, '../vendor/lib/tsc.js'),
    '--noEmit', '--pretty', 'false', '-p', 'tsconfig.json'], { cwd: root, encoding: 'utf8' });
  assert.ok(cli.status > 0);
  const expected = cli.stdout.trim().replaceAll('\\','/').split(/\r?\n/).sort();
  const actual = dirty.issues.map(d => d.file+'('+(d.line+1)+','+(d.column+1)+'): error TS'+d.code+': '+d.message).sort();
  assert.deepEqual(actual, expected);
  assert.deepEqual(fs.readdirSync(root, { recursive: true }), before);
  t.diagnostic('321 input files, ' + actual.length + ' matching tsc diagnostics');
});

test('solution references use unbuilt sources, dirty config and downstream edits', async t => {
  const composite = { ...options, composite: true, outDir: 'dist' };
  const { root, scan } = fixture(t, {
    'tsconfig.json': { files: [], references: [{ path: './ui' }, { path: './lib' }] },
    'lib/tsconfig.json': { compilerOptions: composite, files: ['api.ts'] },
    'lib/api.ts': 'export const value = 2',
    'ui/tsconfig.json': { compilerOptions: composite, files: ['view.ts'], references: [{ path: '../lib' }] },
    'ui/view.ts': "import {value} from '../lib/api'; export const count: number = value"
  });
  const before = fs.readdirSync(root, { recursive: true });
  const clean = await scan();
  assert.deepEqual(clean.issues, []);
  assert.equal(clean.projects, 3);
  const after = await scan({ 'lib/api.ts': 'export const value = "two"' });
  assert.deepEqual(after.issues.map(d => [d.code, d.file]), [[2322, 'ui/view.ts']]);
  assert.equal(after.complete, true);
  assert.match(after.issues[0].context.lines[0], /import/);
  const broken = await scan({ 'ui/tsconfig.json': '{' });
  assert.ok(broken.issues.length);
  assert.equal(broken.complete, false);
  assert.deepEqual(fs.readdirSync(root, { recursive: true }), before);
});

test('bad references, cycles and malformed configs never certify a clean project', async t => {
  const { scan } = fixture(t, { 'tsconfig.json': { files: [], references: [{ path: './missing' }] } });
  for (const edits of [{}, { 'tsconfig.json': '{' },
    { 'tsconfig.json': '{"files":[],"references":[{"path":"."}]}' }]) {
    const result = await scan(edits);
    assert.equal(result.complete, false);
    assert.ok(result.issues.length || result.reason);
  }
});

test('worker cancellation and generation gate suppress late success and failure', async t => {
  const { input } = fixture(t, { 'tsconfig.json': {} });
  const job = run(input);
  job.cancel();
  await assert.rejects(job.promise, { code: 'cancelled' });
  const events = [], jobs = [];
  const gate = new Latest(() => {
    const job = { cancel() { this.stopped = true; } };
    job.promise = new Promise((ok, bad) => Object.assign(job, { ok, bad }));
    jobs.push(job);
    return job;
  });
  const start = () => gate.start(input, result => events.push(result), err => events.push(err));
  const a = start(), b = start(), c = start();
  jobs[2].ok(3); jobs[0].ok(1); jobs[1].bad(Error('stale'));
  await Promise.all([a,b,c]);
  assert.deepEqual(events, [3]);
  assert.ok(jobs[0].stopped);
  const d = start(); gate.stop(); jobs[3].ok(4); await d;
  assert.deepEqual(events, [3]);
});
