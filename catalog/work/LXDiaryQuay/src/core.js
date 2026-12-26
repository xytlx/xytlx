'use strict';

const Diary = (() => {
  const maxEntries = 10000;
  const maxBytes = 16 * 1024 * 1024;
  const utf8 = new TextEncoder();

  // A fold can even bisect a multibyte character. Work on a copy of the bytes.
  function unfold(bytes) {
    if (bytes.length > maxBytes) throw Error('limit');
    const out = new Uint8Array(bytes.length);
    let n = 0;
    for (let i=0; i<bytes.length; i++) {
      if (bytes[i] === 13 || bytes[i] === 10) {
        if (bytes[i] === 13 && bytes[i+1] === 10) i++;
        if (bytes[i+1] === 32 || bytes[i+1] === 9) i++;
        else out[n++] = 10;
      } else out[n++] = bytes[i];
    }
    try {
      return new TextDecoder('utf-8',{fatal:true}).decode(out.subarray(0,n));
    } catch {
      throw Error('encoding');
    }
  }

  function unescapeText(value) {
    return value.replace(/\\([nN,;\\])/g, (_,c) => /[nN]/.test(c) ? '\n' : c);
  }

  function property(line) {
    let quoted = false, start = 0;
    const parts = [];
    for (let i=0;i<line.length;i++) {
      if (line[i] === '"') quoted = !quoted;
      if (quoted || (line[i] !== ':' && line[i] !== ';')) continue;
      parts.push(line.slice(start,i));
      start = i+1;
      if (line[i] !== ':') continue;
      const key = parts.shift().toUpperCase();
      const zone = parts.find(p=>/^TZID=/i.test(p)) || '';
      return {key, zone:zone.slice(5).replace(/^"(.*)"$/,'$1'), value:line.slice(start)};
    }
    throw Error('format');
  }

  function startDate(raw, zone) {
    const m = /^(\d{4})(\d\d)(\d\d)(?:T([01]\d|2[0-3])([0-5]\d)([0-5]\d|60)(Z)?)?$/i.exec(raw);
    if (m) {
      const [,year,month,day,h,min,sec,utc] = m;
      const date = year+'-'+month+'-'+day;
      const value = new Date(date+'T00:00:00Z');
      if (+year && Number.isFinite(value.getTime()) && value.toISOString().startsWith(date)) {
        return {date, time:h ? [h,min,sec].join(':') : '', zone:utc?'UTC':zone};
      }
    }
    return {date:'',time:'',zone};
  }

  // Accept whole calendar objects only. A structural error invalidates that file.
  function parse(bytes, file, slot=1) {
    const text = unfold(bytes);
    if (text.includes('\0')) throw Error('encoding');
    const stack = [], rows = [];
    let calendars = 0, journal, descriptions;
    for (const line of text.split('\n')) {
      if (!line.trim()) continue;
      const {key,value,zone} = property(line);
      if (key === 'BEGIN') {
        const type = value.trim().toUpperCase();
        if (!type || (!stack.length) !== (type === 'VCALENDAR')) throw Error('format');
        stack.push(type);
        if (type === 'VCALENDAR') calendars++;
        if (stack.length === 2 && type === 'VJOURNAL') {
          journal = {file,slot,ordinal:rows.length+1,title:'',uid:'',raw:'',stamp:'',
            created:'',modified:'',recurrence:'',...startDate('','')};
          descriptions = [];
        }
      } else if (key === 'END') {
        if (value.trim().toUpperCase() !== stack.pop()) throw Error('format');
        if (stack.length === 1 && journal) {
          journal.body = descriptions.join('\n\n');
          rows.push(journal);
          if (rows.length > maxEntries) throw Error('limit');
          journal = null;
        }
      } else if (!stack.length) throw Error('format');
      else if (stack.length === 2 && journal) {
        switch (key) {
          case 'UID': journal.uid = unescapeText(value); break;
          case 'SUMMARY': journal.title = unescapeText(value); break;
          case 'DESCRIPTION': descriptions.push(unescapeText(value)); break;
          case 'DTSTAMP': journal.stamp = value; break;
          case 'CREATED': journal.created = value; break;
          case 'LAST-MODIFIED': journal.modified = value; break;
          case 'RECURRENCE-ID': journal.recurrence = value; break;
          case 'DTSTART': Object.assign(journal,{raw:value},startDate(value,zone)); break;
        }
      }
    }
    if (stack.length || !calendars) throw Error('format');
    return rows;
  }

  function ordered(rows, ascending=false) {
    return rows.slice().sort((a,b)=>{
      if (!a.date || !b.date) return Number(!!b.date)-Number(!!a.date);
      const x = a.date+a.time, y = b.date+b.time;
      return (x<y?-1:x>y?1:0)*(ascending?1:-1);
    });
  }

  function matches(row, query) {
    const q = query.trim().toLowerCase();
    return !q || [row.title,row.uid,row.body,row.file,row.raw,row.date,row.stamp]
      .some(v=>v.toLowerCase().includes(q));
  }

  function filename(row) {
    const clean = row.title.normalize('NFC')
      .replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u202a-\u202e\u2066-\u2069<>:"/\\|?*.]+/gu,' ')
      .replace(/\s+/g,' ').trim();
    const title = Array.from(clean.slice(0,100)).slice(0,36).join('').trim() || 'Journal';
    return [row.date || 'undated',row.slot,row.ordinal,title].join('-')+'.md';
  }

  function markdown(row) {
    const heading = (row.title.trim() || 'VJOURNAL').replace(/\s+/g,' ')
      .replace(/([\\`*_{}\[\]()<>#!|&~])/g,'\\$1');
    const fields = [
      ['Date',row.date || '—'],['DTSTART',row.raw],['TZID',row.zone],
      ['DTSTAMP',row.stamp],['CREATED',row.created],['LAST-MODIFIED',row.modified],
      ['RECURRENCE-ID',row.recurrence],['Source',row.file],
      ['File',row.slot],['VJOURNAL',row.ordinal],['UID',row.uid || '—'],['SUMMARY',row.title]
    ];
    const meta = fields.filter(pair=>pair[1]).map(([key,v])=>key+': '+v).join('\n');
    // Use a fence longer than any run a source field could use to close it.
    function literal(text) {
      let length=3;
      for (const run of text.matchAll(/~+/g)) length=Math.max(length,run[0].length+1);
      const fence='~'.repeat(length);
      return fence+'text\n'+text+'\n'+fence+'\n';
    }
    return '# '+heading+'\n\n'+literal(row.body)+'\n'+literal(meta);
  }

  const crcTable = Uint32Array.from({length:256}, (_,v)=>{
    for(let bit=0;bit<8;bit++) v = (v>>>1) ^ (v&1 ? 0xedb88320 : 0);
    return v;
  });

  function crc32(bytes) {
    let value = -1;
    for (const byte of bytes) value = (value>>>8)^crcTable[(value^byte)&255];
    return ~value;
  }

  function header(length) {
    const bytes = new Uint8Array(length);
    const data = new DataView(bytes.buffer);
    return {bytes, short:(k,v)=>data.setUint16(k,v,true), long:(k,v)=>data.setUint32(k,v,true)};
  }

  // Classic ZIP with stored UTF-8 files. The input caps keep all offsets in 32 bits.
  function zip(rows) {
    if (!rows.length || rows.length>maxEntries) throw Error('limit');
    const files=[], directory=[];
    let offset=0, size=0;
    for (const row of rows) {
      const name=utf8.encode(filename(row)), body=utf8.encode(markdown(row));
      const local=header(30), record=header(46);
      local.long(0,0x04034b50);
      local.short(4,20);
      local.short(6,0x0800);
      local.short(12,33); // 1980-01-01 for deterministic metadata
      local.long(14,crc32(body));
      local.long(18,body.length);
      local.long(22,body.length);
      local.short(26,name.length);
      record.long(0,0x02014b50);
      record.short(4,20);
      record.bytes.set(local.bytes.subarray(4),6);
      record.long(42,offset);
      files.push(local.bytes,name,body);
      directory.push(record.bytes,name);
      offset+=30+name.length+body.length;
      size+=46+name.length;
    }
    const end=header(22);
    end.long(0,0x06054b50);
    end.short(8,rows.length);
    end.short(10,rows.length);
    end.long(12,size);
    end.long(16,offset);
    const out=new Uint8Array(offset+size+22);
    let cursor=0;
    for (const chunk of [...files,...directory,end.bytes]) {
      out.set(chunk,cursor);
      cursor+=chunk.length;
    }
    return out;
  }

  return {parse,ordered,matches,filename,markdown,zip,maxBytes,maxEntries};
})();

if (typeof module !== 'undefined') module.exports=Diary;
