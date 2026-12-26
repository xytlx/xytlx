'use strict';

// Both entry points use this file. Times in the queue are milliseconds.
function check(ok,key) { if (!ok) throw new Error(key); }
function fields(obj,allowed) {
  check(obj && typeof obj==='object' && !Array.isArray(obj) &&
    Object.keys(obj).every(k=>allowed.includes(k)),'fields');
}
function integer(x,min,max,key) {
  check(Number.isInteger(x) && x>=min && x<=max,key);
  return x;
}
function label(x,n,key) {
  check(typeof x==='string' && x.trim() && x.length<=n && !/[\u0000-\u001f\u007f]/.test(x),key);
  return x;
}
function normalize(input) {
  fields(input,['tasks','limit','leaseSeconds','maxAttempts']);
  const {tasks,limit=3,leaseSeconds=60,maxAttempts=2}=input;
  integer(limit,1,8,'limit');
  integer(leaseSeconds,1,86400,'leaseSeconds');
  integer(maxAttempts,1,10,'maxAttempts');
  check(Array.isArray(tasks) && tasks.length>=1 && tasks.length<=64,'tasks');
  const ids=new Map();
  const clean=tasks.map(t=>{
    fields(t,['id','title','deps','seconds']);
    const {id,title=id,deps=[],seconds=5}=t;
    check(typeof id==='string' && /^[a-zA-Z0-9_-]{1,32}$/.test(id),'id');
    check(!ids.has(id),'duplicate');
    check(Array.isArray(deps) && deps.length<=64 && new Set(deps).size===deps.length,'deps');
    label(title,120,'title'); integer(seconds,1,3600,'seconds');
    ids.set(id,deps);
    return {id,title,deps:[...deps],seconds};
  });
  const order=[], visiting=new Set(), seen=new Set();
  function visit(id) {
    check(ids.has(id),'missing');
    check(!visiting.has(id),'cycle');
    if (seen.has(id)) return;
    visiting.add(id);
    ids.get(id).forEach(visit);
    visiting.delete(id);
    seen.add(id); order.push(id);
  }
  ids.forEach((_,id)=>visit(id));
  return {definition:{tasks:clean,limit,leaseSeconds,maxAttempts},order};
}

class Queue {
  constructor(input) {
    Object.assign(this,normalize(input));
    this.items=new Map(this.definition.tasks.map(t=>[t.id,{
      ...t,state:'pending',attempt:0,lastFailure:null,lease:null
    }]));
  }
  end(item,outcome) {
    item.lease=null;
    if (outcome==='done') item.state='done';
    else {
      item.lastFailure=outcome;
      item.state=item.attempt<this.definition.maxAttempts?'pending':'failed';
    }
  }
  reap(now) {
    const expired=[];
    for (const item of this.items.values()) {
      if (item.lease && now>=item.lease.expiresAt) {
        this.end(item,'timeout');
        expired.push(item.id);
      }
    }
    return expired;
  }
  claim(worker,now) {
    label(worker,64,'worker');
    this.reap(now);
    let count=0, next;
    // No async boundary between capacity check, selection and lease assignment.
    for (const item of this.items.values()) {
      if (item.lease) {
        count++;
        if (item.lease.worker===worker) return null;
      }
      if (!next && item.state==='pending' &&
          item.deps.every(id=>this.items.get(id).state==='done')) next=item;
    }
    if (!next || count>=this.definition.limit) return null;
    const lease={worker,receipt:globalThis.crypto.randomUUID(),claimedAt:now,
      expiresAt:now+this.definition.leaseSeconds*1000};
    next.lease=lease; next.attempt++; next.state='running';
    const {id,title,attempt,seconds,deps}=next;
    return {id,title,attempt,seconds,deps:[...deps],...lease};
  }
  resolve(id,receipt,ok,now) {
    this.reap(now);
    const item=this.items.get(id);
    check(item?.lease && item.lease.receipt===receipt,'stale');
    this.end(item,ok?'done':'failed');
  }
  status(now) {
    this.reap(now);
    const {limit,leaseSeconds,maxAttempts}=this.definition;
    const active=[...this.items.values()].filter(t=>t.lease).length;
    const rows=new Map();
    // Derive blocking in topological order, display in submission order.
    for (const id of this.order) {
      const {lease,...task}=this.items.get(id);
      const waitingOn=task.deps.filter(dep=>rows.get(dep).state!=='done');
      const failedRoots=task.state==='failed'?[id]:
        [...new Set(waitingOn.flatMap(dep=>rows.get(dep).failedRoots))];
      let reason=null;
      if (task.state==='pending') {
        task.state=failedRoots.length?'blocked':waitingOn.length?'waiting':'ready';
        reason=failedRoots.length?'upstream':waitingOn.length?'dependencies':
          active>=limit?'capacity':'available';
      }
      if (lease) {
        const {worker,claimedAt,expiresAt}=lease;
        Object.assign(task,{worker,claimedAt,expiresAt});
      }
      rows.set(id,{...task,deps:[...task.deps],waitingOn,failedRoots,reason});
    }
    const tasks=[...this.items.keys()].map(id=>rows.get(id));
    return {now,limit,maxAttempts,leaseSeconds,active,
      terminal:tasks.every(t=>['failed','done','blocked'].includes(t.state)),tasks};
  }
}

// Virtual workers drive the same queue using explicit, deterministic time.
class Simulator {
  constructor(definition) {
    this.queue=new Queue(definition);
    this.time=0;
    this.log=[];
    this.fill();
  }
  get running() { return this.log.filter(x=>!x.outcome); }
  status() { return this.queue.status(this.time*1000); }
  fill() {
    const occupied=new Set(this.running.map(x=>x.lane));
    for (let lane=1;lane<=this.queue.definition.limit;lane++) {
      if (occupied.has(lane)) continue;
      const t=this.queue.claim('W'+lane,this.time*1000);
      if (!t) break;
      this.log.push({id:t.id,lane,attempt:t.attempt,start:this.time,
        end:Math.min(t.expiresAt/1000,this.time+t.seconds),outcome:null});
    }
  }
  close(job,outcome) {
    const item=this.queue.items.get(job.id);
    this.queue.resolve(job.id,item.lease.receipt,outcome==='done',this.time*1000);
    job.outcome=outcome; job.end=this.time;
  }
  fail(id) {
    const job=this.running.find(x=>x.id===id);
    check(job,'stale');
    this.close(job,'failed'); this.fill();
  }
  step(seconds=Infinity) {
    const jobs=this.running;
    if (!jobs.length) return;
    this.time=Math.min(this.time+seconds,...jobs.map(j=>j.end));
    const expired=this.queue.reap(this.time*1000);
    for (const job of jobs) {
      if (expired.includes(job.id)) job.outcome='timeout';
      else if (job.end===this.time) this.close(job,'done');
    }
    this.fill();
  }
  tick() { this.step(1); }
  forecast() {
    const draft=Object.assign(Object.create(Simulator.prototype),structuredClone(this));
    Object.setPrototypeOf(draft.queue,Queue.prototype);
    while (draft.running.length) draft.step();
    return {end:draft.time,log:draft.log};
  }
}
if (typeof module!=='undefined') module.exports={Queue,Simulator,fields,label};
