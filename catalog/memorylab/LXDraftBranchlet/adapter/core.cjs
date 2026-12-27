'use strict';
const DraftTree=(()=>{
  const object=x=>x!==null && typeof x==='object' && !Array.isArray(x);
  const valid=(condition,key='shape')=>{if(!condition) throw new Error(key)};
  const id=x=>{
    valid(typeof x==='string' && /^[a-zA-Z0-9_~:-][a-zA-Z0-9_~:.-]{0,127}$/.test(x),'id');
    return x;
  };
  const size=x=>new TextEncoder().encode(x).length;
  // JSON.parse would silently keep only the last occurrence of a mapping key.
  function parse(raw){
    valid(typeof raw==='string' && size(raw)<=4194304,'limit');
    let data;
    try{data=JSON.parse(raw)}catch{throw new Error('json')}
    const stack=[];
    for(const [token] of raw.matchAll(/"(?:[^"\\]|\\.)*"[\t\n\r ]*:?|[{}[\]]/g)){
      if(token==='{' || token==='['){
        valid(stack.length<64,'limit');
        stack.push(new Set());
      }else if(token==='}' || token===']') stack.pop();
      else if(token.endsWith(':')){
        const key=JSON.parse(token.slice(0,-1)), keys=stack.at(-1);
        valid(!keys.has(key),'duplicate');
        keys.add(key);
      }
    }
    return data;
  }
  function content(value){
    if(object(value)){
      valid(Array.isArray(value.parts) && (value.content_type===undefined || value.content_type==='text'));
      value=value.parts;
    }
    if(Array.isArray(value)) value=value.map(p=>{
      if(typeof p==='string') return p;
      valid(object(p) && ['text','input_text','output_text'].includes(p.type) && typeof p.text==='string');
      return p.text;
    }).join('\n');
    valid(typeof value==='string' && value.trim().length>0,'empty');
    valid(value.length<=32000,'limit');
    return value;
  }
  function node(key,parent,m){
    valid(object(m));
    const role=m.role===undefined?m.author?.role:m.role;
    valid(['user','assistant','system','developer','tool','function'].includes(role));
    valid(m.draft===undefined || typeof m.draft==='boolean');
    return {id:id(key),parent:parent===null?null:id(parent),role,content:content(m.content),draft:m.draft===true};
  }
  function index(nodes){
    const by=new Map(), parents=new Set(), seen=new Set();
    for(const n of nodes){
      valid(!by.has(n.id),'duplicate');
      by.set(n.id,n);
      parents.add(n.parent);
    }
    for(const n of nodes){
      const active=new Set();
      let key=n.id;
      while(key!==null && !seen.has(key)){
        valid(by.has(key),'orphan');
        valid(!active.has(key),'cycle');
        active.add(key);
        key=by.get(key).parent;
      }
      for(const k of active) seen.add(k);
    }
    return {by,leaves:nodes.filter(n=>!parents.has(n.id))};
  }
  function mapped(map){
    valid(object(map));
    const keys=Object.keys(map), children=new Map(), messageIds=new Set();
    valid(keys.length<=1001,'limit');
    const links=keys.map(k=>{
      const entry=map[k];
      valid(object(entry) && (entry.id===undefined || entry.id===k));
      const p=entry.parent;
      if(!children.has(p)) children.set(p,[]);
      children.get(p).push(k);
      return {id:id(k),parent:p===null?null:id(p)};
    });
    index(links);
    valid(children.get(null)?.length===1);
    const out=[],skip=new Set();
    for(const {id:k,parent} of links){
      const {message,children:list}=map[k];
      if(list!==undefined){
        const actual=children.get(k)||[];
        valid(Array.isArray(list) && list.length===actual.length &&
          new Set(list).size===list.length && list.every(c=>actual.includes(c)),'links');
      }
      if(message===null && parent===null){skip.add(k);continue}
      valid(object(message));
      if(message.id!==undefined){
        valid(!messageIds.has(id(message.id)),'duplicate');
        messageIds.add(message.id);
      }
      const c=message.content;
      const placeholder=(message.role??message.author?.role)==='system' &&
        message.metadata?.is_visually_hidden_from_conversation===true &&
        (c==='' || (object(c) && c.content_type==='text' && Array.isArray(c.parts) && c.parts.every(p=>p==='')));
      if(placeholder) skip.add(k);
      else out.push(node(k,parent,message));
    }
    // All edges were checked before bypassing empty structural entries.
    for(const n of out) while(skip.has(n.parent)) n.parent=map[n.parent].parent;
    return out;
  }
  function linear(messages){
    valid(Array.isArray(messages));
    valid(messages.length<=1000,'limit');
    const taken=new Set(messages.map(m=>m?.id));
    let parent=null, next=1;
    return messages.map(m=>{
      valid(object(m) && (m.parent===undefined || m.parent===parent) &&
        m.parent_id===undefined && m.parentId===undefined && m.children===undefined);
      while(taken.has('m'+next)) next++;
      const item=node(m.id===undefined?'m'+next++:m.id,parent,m);
      parent=item.id;
      return item;
    });
  }
  function normalize(source){
    const g=Array.isArray(source)?{messages:source}:source;
    valid(object(g) && ['nodes','mapping','messages'].filter(k=>Object.hasOwn(g,k)).length===1);
    valid(g.title===undefined || (typeof g.title==='string' && g.title.length<=240));
    let nodes;
    if('mapping' in g) nodes=mapped(g.mapping);
    else if('messages' in g) nodes=linear(g.messages);
    else {
      valid(Array.isArray(g.nodes));
      valid(g.nodes.length<=1000,'limit');
      nodes=g.nodes.map(m=>{
        valid(object(m) && m.children===undefined && m.parent_id===undefined && m.parentId===undefined);
        return node(m.id,m.parent,m);
      });
    }
    valid(nodes.length>0);
    valid(nodes.length<=1000,'limit');
    const {by,leaves}=index(nodes);
    const left=g.left===undefined?leaves[0].id:g.left;
    const right=g.right===undefined?(g.current_node ?? leaves.at(-1).id):g.right;
    const first=g.left===undefined && left===right && leaves.length>1?leaves.at(-1).id:left;
    valid(by.has(first) && by.has(right),'endpoint');
    const out={title:g.title||'',nodes,left:first,right};
    if(g.sample!==undefined){valid(typeof g.sample==='boolean');out.sample=g.sample}
    valid(size(JSON.stringify(out))<=1048576,'limit');
    return out;
  }
  function ancestors(g,end){
    const by=new Map(g.nodes.map(n=>[n.id,n])), list=[];
    valid(by.has(end),'endpoint');
    for(let k=end;k!==null;k=by.get(k).parent) list.push(by.get(k));
    return list.reverse();
  }
  function pathTo(graph,end){
    const g=normalize(graph);
    const out={title:g.title,messages:ancestors(g,end).map(({id,role,content,draft})=>({id,role,content,draft}))};
    if(g.sample) out.sample=true;
    return out;
  }
  function branch(graph,end,text,mode,role='user'){
    const g=normalize(graph), old=g.nodes.find(n=>n.id===end);
    valid(old,'endpoint');
    valid(typeof text==='string' && ['rewrite','continue'].includes(mode));
    valid(['user','assistant'].includes(role));
    const used=new Set(g.nodes.map(n=>n.id));
    let next=g.nodes.length+1;
    while(used.has('m'+next)) next++;
    const item=node('m'+next,mode==='rewrite'?old.parent:end,
      {role:mode==='rewrite'?old.role:role,content:text,draft:true});
    return normalize({...g,nodes:[...g.nodes,item],right:item.id});
  }
  // Keep punctuation and whitespace verbatim. Bound the alignment grid for long turns.
  function diff(x,y){
    const tokens=s=>s.match(/\p{Script=Han}|[\p{Script=Latin}\p{N}_]+|\s+|./gu)||[];
    const a=tokens(x), b=tokens(y), n=a.length, m=b.length;
    if(n*m>160000 || !n || !m) return [[{text:x,changed:x!==y}],[{text:y,changed:x!==y}]];
    const grid=Array.from({length:n+1},()=>new Uint16Array(m+1));
    for(let i=n-1;i>=0;i--) for(let j=m-1;j>=0;j--)
      grid[i][j]=a[i]===b[j]?1+grid[i+1][j+1]:Math.max(grid[i+1][j],grid[i][j+1]);
    const left=[], right=[];
    function add(list,text,changed){
      if(list.at(-1)?.changed===changed) list.at(-1).text+=text;
      else list.push({text,changed});
    }
    let i=0,j=0;
    while(i<n || j<m){
      if(i<n && j<m && a[i]===b[j]){
        add(left,a[i++],false);add(right,b[j++],false);
      }else if(j===m || (i<n && grid[i+1][j]>=grid[i][j+1])) add(left,a[i++],true);
      else add(right,b[j++],true);
    }
    return [left,right];
  }
  return {parse,normalize,pathTo,ancestors,branch,diff};
})();
if(typeof module!=='undefined') module.exports=DraftTree;
