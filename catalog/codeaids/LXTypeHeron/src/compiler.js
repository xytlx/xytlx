'use strict';
const path = require('node:path');
const fs = require('node:fs');
const ts = require('../vendor/lib/typescript.js');

const libraries = path.resolve(__dirname, '../vendor/lib');
const sensitive = ts.sys.useCaseSensitiveFileNames;
const key = p => sensitive ? path.normalize(p) : path.normalize(p).toLowerCase();

function within(root, file) {
  const rel = path.relative(root, file);
  return !path.isAbsolute(rel) && rel !== '..' && !rel.startsWith('..' + path.sep);
}

// Limit project discovery and module resolution to local files under the folder
// and the shipped standard library. Never delegate traversal to user programs.
function filesystem(root, edits) {
  const paths = [root, libraries];
  const memory = new Map(edits.map(([p, text]) => [key(p), text]));
  const real = paths.map(p => fs.realpathSync(p));
  const resolve = file => path.resolve(root, file);
  const used = new Set();
  let failed = false;
  const cache = new Map();

  function inspect(name) {
    const p = resolve(name);
    const k = key(p);
    if (cache.has(k)) return cache.get(k);
    let stat;
    if (paths.some(base => within(base, p))) {
      try {
        const actual = fs.realpathSync(p);
        if (real.some(base => within(base, actual))) {
          stat = fs.statSync(p);
        } else failed = true;
      } catch (e) {
        if (!['ENOENT','ENOTDIR'].includes(e.code)) failed = true;
      }
    }
    cache.set(k, stat);
    return stat;
  }
  function entries(dir) {
    const files = [], directories = [];
    if (inspect(dir)?.isDirectory()) {
      try {
        for (const child of fs.readdirSync(dir, { withFileTypes: true })) {
          if (child.isDirectory()) directories.push(child.name);
          else if (child.isFile()) files.push(child.name);
          else if (child.isSymbolicLink()) {
            const stat = inspect(path.join(dir, child.name));
            if (stat?.isDirectory()) directories.push(child.name);
            if (stat?.isFile()) files.push(child.name);
          }
        }
      } catch { failed = true; }
    }
    return { files, directories };
  }
  function realpath(file) {
    return inspect(file) ? fs.realpathSync(resolve(file)) : resolve(file);
  }
  const host = {
    getCurrentDirectory: () => root,
    fileExists: file => !!inspect(file)?.isFile(),
    directoryExists: dir => !!inspect(dir)?.isDirectory(),
    realpath,
    getDirectories: dir => entries(dir).directories,
    readDirectory(dir, extensions, excludes, includes, depth) {
      return ts.matchFiles(dir, extensions, excludes, includes, sensitive, root, depth, entries, realpath);
    },
    readFile(file) {
      if (!inspect(file)?.isFile()) return undefined;
      const k = key(resolve(file));
      if (memory.has(k)) { used.add(k); return memory.get(k); }
      const contents = ts.sys.readFile(resolve(file));
      if (contents === undefined) failed = true;
      return contents;
    }
  };
  return { host, used, failed: () => failed };
}

function check({ root, config, edits = [] }) {
  if (!within(root, config)) throw Error('outside');
  const io = filesystem(root, edits);
  const relative = p => path.relative(root, p).split(path.sep).join('/');
  const issues = [], seen = new Set(), stack = new Set(), done = new Set(), files = new Set();
  let reason = '';

  function report(d, project) {
    const text = ts.flattenDiagnosticMessageText(d.messageText, '\n');
    const sourceFile = d.file;
    const start = d.start ?? 0;
    const pos = sourceFile?.getLineAndCharacterOfPosition(start);
    const row = pos?.line ?? 0;
    const col = pos?.character ?? 0;
    const file = sourceFile && within(root, sourceFile.fileName) ? relative(sourceFile.fileName) : '';
    const id = JSON.stringify([file || project, start, d.code, text]);
    if (seen.has(id)) return;
    seen.add(id);
    const lineStart = start - col;
    const source = file ? sourceFile.text.slice(lineStart, lineStart + 1024).split(/\r|\n/, 1)[0] : '';
    const token = sourceFile?.text.slice(start, start + Math.min(d.length || 0, 128));
    const first = Math.max(0, row - 2);
    const lines = [];
    if (file) {
      const starts = sourceFile.getLineStarts();
      for (let n = first; n < Math.min(starts.length, row + 3); n++) {
        lines.push(sourceFile.text.slice(starts[n], Math.min(starts[n] + 1024, starts[n+1] ?? Infinity)).trimEnd());
      }
    }
    issues.push({ context: { first, lines }, file, project, line: row, column: col, length: d.length || 0, code: d.code,
      message: text, source, anchor: [source.trim(), token], warning: d.category === ts.DiagnosticCategory.Warning });
  }

  function visit(name) {
    const project = relative(name);
    const id = key(name);
    if (stack.has(id)) { reason = 'cycle'; return; }
    if (done.has(id)) return;
    stack.add(id);
    const parseError = d => { reason = 'config'; report(d, project); };
    const parsed = ts.getParsedCommandLineOfConfigFile(ts.normalizePath(name), {}, {
      ...io.host, useCaseSensitiveFileNames: sensitive, onUnRecoverableConfigFileDiagnostic: parseError
    });
    if (parsed) {
      parsed.errors.forEach(parseError);
      parsed.options.configFile?.parseDiagnostics.forEach(parseError);
      for (const ref of parsed.projectReferences || []) visit(ts.resolveProjectReferencePath(ref));
      if (parsed.fileNames.length) {
        const options = { ...parsed.options, noEmit: true, traceResolution: false,
          generateTrace: undefined, generateCpuProfile: undefined, listFiles: false };
        const host = Object.assign(ts.createCompilerHost(options), io.host, {
          useSourceOfProjectReferenceRedirect: () => true,
          writeFile() { throw Error('Unexpected compiler output'); },
          trace() {},
          getSourceFile(file, language, onError) {
            const text = io.host.readFile(file);
            if (text === undefined) return undefined;
            return ts.createSourceFile(file, text, language);
          }
        });
        const program = ts.createProgram({
          rootNames: parsed.fileNames, options, projectReferences: parsed.projectReferences, host
        });
        for (const f of program.getSourceFiles()) {
          if (within(root, f.fileName) && !program.isSourceFileFromExternalLibrary(f)) files.add(key(f.fileName));
        }
        for (const d of ts.getPreEmitDiagnostics(program)) {
          if (!d.file || d.file === parsed.options.configFile || [6053, 6305, 6307].includes(d.code)) reason = 'config';
          report(d, project);
        }
      }
    }
    stack.delete(id);
    done.add(id);
  }
  visit(config);
  if (io.failed()) reason = 'unreadable';
  issues.sort((a, b) => a.file.localeCompare(b.file) || a.line - b.line || a.column - b.column || a.code - b.code);
  return { issues, files: files.size, projects: done.size, edits: io.used.size, complete: !reason, reason };
}

module.exports = { check };
