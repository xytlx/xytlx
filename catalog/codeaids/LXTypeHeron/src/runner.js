'use strict';
const { Worker, isMainThread, parentPort, workerData } = require('node:worker_threads');

if (!isMainThread && workerData?.heron) {
  const { check } = require('./compiler');
  parentPort.postMessage(check(workerData.input));
}

function run(input) {
  const worker = new Worker(__filename, {
    workerData: { heron: true, input }, env: {}, execArgv: [],
    resourceLimits: { maxOldGenerationSizeMb: 1536 }
  });
  let cancel;
  const promise = new Promise((resolve, reject) => {
    let settled = false;
    function finish(error, result) {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      void worker.terminate();
      if (error) reject(error);
      else resolve(result);
    }
    const abort = code => finish(Object.assign(new Error(code), { code }));
    const timer = setTimeout(() => abort('timeout'), 120000);
    cancel = () => abort('cancelled');
    worker.once('message', result => finish(null, result));
    worker.once('error', err => finish(err));
    worker.once('exit', () => abort('stopped'));
  });
  return { promise, cancel };
}

class Latest {
  constructor(create = run) { this.create = create; }
  stop() {
    const pending = this.pending;
    this.pending = null;
    pending?.cancel();
  }
  async start(input, success, failure) {
    this.stop();
    let current;
    try { current = this.pending = this.create(input); }
    catch (err) { failure(err); return; }
    try {
      const result = await current.promise;
      if (current === this.pending) success(result);
    } catch (err) {
      if (current === this.pending) failure(err);
    } finally {
      if (current === this.pending) this.pending = null;
    }
  }
}

module.exports = { run, Latest };
