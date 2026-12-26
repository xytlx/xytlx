'use strict';

const Ledger = (() => {
  const fields = {
    date: ['date','transactiondate','posteddate','交易日期','日期','记账日期','时间','交易时间'],
    amount: ['amount','valueamount','金额','交易金额','金额(元)','金额（元）','发生额'],
    flow: ['direction','flow','type','收支','方向','收支方向','收/支','交易类型'],
    label: ['description','memo','name','note','payee','merchant','备注','说明','摘要','交易对方','商户','商品'],
    account: ['account','wallet','账户','账号','账户名','支付方式'],
    currency: ['currency','currencycode','币别','币种','货币']
  };

  function parse(text) {
    if (text.includes('\0')) throw Error('syntax');
    text = text.replace(/^\uFEFF/, '');
    // Only count separators outside quotes in the header.
    const counts = new Map([[',',0],[';',0],['\t',0]]);
    let quoted = false;
    for (const c of text.trimStart()) {
      if (c === '"') quoted = !quoted;
      if (quoted) continue;
      if (/[\n\r]/.test(c)) break;
      if (counts.has(c)) counts.set(c,counts.get(c)+1);
    }
    const sep = [...counts].sort((a,b)=>b[1]-a[1])[0][0];
    const rows = [];
    let row = [], cell = '', closed = false, used = false;
    quoted = false;
    function endCell() {
      if (row.length >= 80 || cell.length > 8192) throw Error('limit');
      row.push(cell);
      cell = '';
      closed = false;
    }
    for (let i=0;i<=text.length;i++) {
      const c = text[i] ?? '\n';
      if (quoted) {
        if (c !== '"') cell += c;
        else if (text[i+1] === '"') { cell += '"'; i++; }
        else { quoted = false; closed = true; }
      } else if (c === '\n' || c === '\r') {
        if (used) {
          endCell();
          rows.push(row);
          if (rows.length > 10001) throw Error('limit');
          row = [];
          used = false;
        }
      } else {
        used = true;
        if (c === sep) endCell();
        else if (closed) throw Error('syntax');
        else if (c === '"' && !cell) quoted = true;
        else if (c === '"') throw Error('syntax');
        else cell += c;
      }
    }
    if (quoted) throw Error('syntax');
    return rows;
  }

  function source(id,name,role,text) {
    const [head,...data] = parse(text);
    if (!head || !data.length) throw Error('empty');
    const headers = head.map(c=>c.trim().toLowerCase().replace(/[\s_-]/g,''));
    const map = {};
    for (const [key,aliases] of Object.entries(fields)) {
      const indices = headers.flatMap((h,i)=>aliases.includes(h)?[i]:[]);
      map[key] = indices.length === 1 ? indices[0] : -1;
    }
    // A normalized copy includes an empty currency column for an unlabeled batch.
    if (map.currency>=0 && data.every(row=>!row[map.currency]?.trim())) map.currency=-1;
    return {id,name,role,head,data,map,decimal:'.',order:'auto',refundIn:false};
  }

  const scale = 100000000n;
  function amount(s, decimal='.') {
    let value = s.trim();
    const neg = value.startsWith('-') || value.startsWith('(');
    if (/^\(.+\)$/.test(value)) value = value.slice(1,-1);
    else value = value.replace(/^[+-]/,'');
    if (decimal === ',') value = value.replace(/[.,]/g,c=>c===','?'.':',');
    // A lone thousands separator can also be a decimal mark. Reject that case.
    if (/^\d{1,3}(,\d{3})+\.\d{1,8}$/.test(value)) value = value.replaceAll(',','');
    if (!/^\d{1,24}(\.\d{1,8})?$/.test(value)) return null;
    const [whole,fraction=''] = value.split('.');
    const n = BigInt(whole)*scale + BigInt(fraction.padEnd(8,'0'));
    return neg ? -n : n;
  }
  const abs = n=>n<0n?-n:n;
  function money(n) {
    const p=abs(n);
    const tail = String(p%scale).padStart(8,'0').replace(/0+$/,'').padEnd(2,'0');
    return (n<0n?'-':'') + (p/scale) + '.' + tail;
  }

  function date(raw, order='auto') {
    const s = raw.trim();
    let y,m,d;
    const iso = /^(\d{4})([-./])(\d{1,2})\2(\d{1,2})$/.exec(s);
    if (iso) [,y,,m,d] = iso;
    else {
      const match = /^(\d{1,2})([-./])(\d{1,2})\2(\d{4})$/.exec(s);
      if (!match) return 'badDate';
      const [,a,,b,year]=match;
      y=year;
      if (order==='auto' && +a>0 && +b>0 && +a<=12 && +b<=12 && +a!==+b) return 'ambiguous';
      [d,m] = order==='dmy' || (order==='auto' && +a>12) ? [a,b] : [b,a];
    }
    if (+y<1000 || +m<1 || +m>12 || +d<1 || +d>new Date(Date.UTC(+y,+m,0)).getUTCDate()) return 'badDate';
    return [y,m.padStart(2,'0'),d.padStart(2,'0')].join('-');
  }

  function normalize(src,raw,index) {
    const {map} = src;
    const read = key=>raw[map[key]] ?? '';
    const r = {src,raw,id:src.id+'-'+index,record:index+2,label:read('label'),account:read('account'),
      unit:read('currency').trim().toUpperCase(),rawDate:read('date'),rawAmount:read('amount'),
      flags:[],peers:[],peerCount:0,error:null};
    const fail = error=>Object.assign(r,{error});
    if (map.date<0 || map.amount<0) return fail('missing');
    const mapped=Object.values(map).filter(i=>i>=0);
    if (new Set(mapped).size!==mapped.length) return fail('reused');
    if (raw.length!==src.head.length) return fail('width');
    if (map.currency>=0 && !r.unit) return fail('currencyMissing');
    const day=date(r.rawDate,src.order);
    if (day==='ambiguous' || day==='badDate') return fail(day);
    r.day = day;
    let n=amount(r.rawAmount,src.decimal);
    if (n===null) return fail('badAmount');
    const flow=read('flow').trim().toLowerCase();
    const refund=/^(refund|refunded|退款|退货|退回)$/.test(flow);
    const transfer=/^(transfer|转账|划转)$/.test(flow);
    if (map.flow>=0) {
      if (/^(out|outflow|debit|expense|payment|withdrawal|支出|出|付款|转出|transfer out)$/.test(flow)) n=-abs(n);
      else if (/^(in|inflow|credit|income|deposit|收入|入|收款|转入|transfer in)$/.test(flow)) {
        if (n<0n) return fail('conflict');
      } else if (refund) {
        if (src.refundIn) n=abs(n);
      } else if (!transfer && !(flow==='zero' && n===0n)) return fail('badFlow');
    }
    r.n=n;
    if (refund || /refund|退款|退货|退回/i.test(r.label)) r.flags.push('refund');
    if (transfer || /transfer|转账|转入|转出|划转/i.test(flow+' '+r.label)) r.flags.push('transfer');
    return r;
  }

  // Signed groups give exact match counts. Store small samples per account
  // for opposite-sign evidence without building every pair of rows.
  function review(sources) {
    const rows=sources.flatMap(src=>src.data.map((raw,i)=>normalize(src,raw,i)));
    const units=new Set(rows.map(r=>r.unit).filter(Boolean));
    const groups=new Map();
    const key=(r,n)=>r.day+'/'+n;
    for (const r of rows) {
      if (r.error) continue;
      if (units.size>1) { r.error='mixed'; continue; }
      const k=key(r,r.n);
      if (!groups.has(k)) groups.set(k,{all:[],byAccount:new Map(),named:0});
      const group=groups.get(k);
      group.all.push(r);
      const a=r.account.trim();
      if (a) {
        if (!group.byAccount.has(a)) group.byAccount.set(a,[]);
        group.byAccount.get(a).push(r);
        group.named++;
      }
    }
    for (const r of rows) {
      if (r.error) continue;
      const same=groups.get(key(r,r.n)).all;
      const other=groups.get(key(r,-r.n));
      const account=r.account.trim();
      const cross=(r.n!==0n && account && other) ? other.named-(other.byAccount.get(account)?.length||0) : 0;
      if (same.length>1) {
        r.flags.push('match');
        r.peerCount+=same.length-1;
        r.peers=same.slice(0,cross?3:6).filter(p=>p!==r).slice(0,cross?2:5);
      }
      if (cross) {
        if (!r.flags.includes('transfer')) r.flags.push('transfer');
        r.peerCount+=cross;
        for (const [a,list] of other.byAccount) {
          if (a!==account) r.peers.push(...list.slice(0,5-r.peers.length));
          if (r.peers.length===5) break;
        }
      }
    }
    return rows;
  }
  function included(r,ids) { return r.src.role==='new' && !r.error && (!ids || ids.has(r.id)); }
  function totals(rows,ids) {
    const sum = {in:0n,out:0n,net:0n,count:0};
    for (const r of rows) if (included(r,ids)) {
      sum[r.n<0n?'out':'in']+=abs(r.n);
      sum.net+=r.n;
      sum.count++;
    }
    return sum;
  }
  function safeText(value) {
    let s=String(value);
    if (/^[\s\p{Cf}\p{Cc}]*[=+@\-＝＋＠－]|^[\t\r\n]/u.test(s)) s="'"+s;
    return '"'+s.replaceAll('"','""')+'"';
  }
  function csv(rows,ids) {
    const chosen=rows.filter(r=>ids?.has(r.id) && included(r,ids));
    if (!chosen.length) throw Error('noSelection');
    const lines=['date,amount,direction,description,account,currency,source,record'];
    for (const r of chosen) {
      lines.push([r.day,money(r.n),r.n<0n?'out':r.n>0n?'in':'zero',
        safeText(r.label),safeText(r.account),safeText(r.raw[r.src.map.currency]??''),
        safeText(r.src.name),r.record].join(','));
    }
    return '\uFEFF'+lines.join('\r\n')+'\r\n';
  }
  return {source,parse,date,amount,money,review,totals,csv};
})();
if (typeof module !== 'undefined') module.exports=Ledger;
