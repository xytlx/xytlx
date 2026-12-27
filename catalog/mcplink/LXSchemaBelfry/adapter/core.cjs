'use strict';

// A closed, virtual collection. URI arithmetic never opens a resource.
const SchemaIndex = (() => {
  const own = (object,key) => Object.hasOwn(object,key);
  const record = x => !!x && typeof x === 'object' && !Array.isArray(x);
  const controls = /[\u0000-\u001f\u007f]/;
  const validName = name => typeof name === 'string' && name.length<=240 && !controls.test(name) &&
    !/[\\:#?]/.test(name) && name.split('/').every(s=>s.trim() && s!=='.' && s!=='..');
  const escapeKey = key => key.replaceAll('~','~0').replaceAll('/','~1').replaceAll('%','%25').replaceAll('#','%23');
  const local = name => 'local:'+name;
  const messages = {
    input:['Supply 1–64 named JSON objects or booleans.','请提供 1–64 份有名称的 JSON 对象或布尔值。'],
    name:['Use unique relative names, up to 240 characters, without empty or dot segments, colon, #, ? or backslash.','请用唯一相对名称，最多 240 字符，不含空段、点段、冒号、#、? 或反斜杠。'],
    limit:['Reduce the size, depth, path length or number of references.','请减少内容、嵌套深度、路径长度或引用数量。'],
    target:['Choose an existing document, pointer or unique anchor.','请选择已有文档、指针或唯一锚点。'],
    document:['Add the document with its relative name or check the base URI.','请按相对名称添加文档，或检查基准 URI。'],
    pointer:['Check the exact property name, array index and ~0 / ~1 escapes.','请核对属性名、数组下标及 ~0 和 ~1 转义。'],
    anchor:['Check the anchor spelling and its resource scope.','请核对锚点拼写及所属的资源范围。'],
    invalid:['Check the reference type, encoding and pointer syntax.','检查引用类型、编码和指针语法。'],
    ambiguous:['Give each resource or anchor a unique identifier.','为每个资源或锚点分配唯一标识。'],
    duplicate:['Remove the identifier collision before following this link.','先消除同名标识，再跟踪引用。'],
    blocked:['Check the base URI. Only supplied resources can be used.','核对基准 URI。仅可使用已提供的资源。'],
    dynamic:['Check dynamic scope with a compatible validator.','请用支持该版本的验证器检查动态作用域。'],
    custom:['Check the custom meta-schema and required vocabularies.','核对自定义元规范及其所需词汇表。'],
    boundary:['Compare the source and target dialects.','对照来源与目标的版本声明。'],
    declaration:['Check the identifier or dialect declaration.','检查标识或版本声明。']
  };
  const message = (key,lang) => messages[key][lang==='zh-CN'?1:0];
  const known = /^https?:\/\/(?:json-schema\.org\/(?:draft-(?:04|06|07)\/schema|draft\/(?:2019-09|2020-12)\/schema)|spec\.openapis\.org\/oas\/3\.1\/dialect\/base)#?$/;
  function address(base,path){
    if(!path)return base;
    if(controls.test(path)||path.includes('\\')||path.startsWith('//')||/%(?:2f|5c)/i.test(path))return null;
    if(!base || !base.startsWith('local:') || /^[a-z][a-z0-9+.-]*:/i.test(path)){
      if(!/^https?:\/\//i.test(path) && (!base || base.startsWith('local:')))return null;
      try{
        const u=new URL(path,base?.startsWith('local:')?undefined:base);
        return /^https?:$/.test(u.protocol)&&!u.username&&!u.password?u.href:null;
      }catch{return null}
    }
    if(path.startsWith('/'))return null;
    const parts=base.slice(6).split('/');
    parts.pop();
    for(const segment of decodeURIComponent(path).split('/')){
      if(segment==='..'){if(!parts.length)return null;parts.pop()}
      else if(segment!=='.'){
        if(/[\\:#?]/.test(segment)||controls.test(segment))return null;
        parts.push(segment);
      }
    }
    if(/(?:^|\/)\.{1,2}$/.test(path))parts.push('');
    return local(parts.join('/'));
  }

  // Iterative Kosaraju keeps long reference chains off the JS call stack.
  function components(nodes){
    const order=[],seen=new Set();
    for(const entry of nodes){
      if(seen.has(entry))continue;
      const stack=[[entry,0]];
      seen.add(entry);
      while(stack.length){
        const top=stack.at(-1),node=top[0];
        if(top[1]===node.out.length){order.push(node);stack.pop();continue}
        const next=node.out[top[1]++];
        if(!seen.has(next)){seen.add(next);stack.push([next,0])}
      }
    }
    for(const node of order.reverse()){
      if(node.group)continue;
      node.group=node;
      const stack=[node];
      while(stack.length){
        for(const prev of stack.pop().incoming){
          if(!prev.group){prev.group=node;stack.push(prev)}
        }
      }
    }
  }

  function create(documents,lang='en'){
    function fail(code){throw new Error(message(code,lang))}
    if(!Array.isArray(documents)||!documents.length||documents.length>64)fail('input');
    let size;
    try{size=new TextEncoder().encode(JSON.stringify(documents)).length}catch{fail('limit')}
    if(size>1048576)fail('limit');
    const roots=new Map(),nodes=new Map(),ids=new Map(),anchors=new Map(),links=[],notes=[],declarations=[];
    const maps=new Set(['properties','patternProperties','dependentSchemas','dependencies','$defs','definitions','schemas','paths','responses','content','headers','parameters','callbacks','securitySchemes','links','requestBodies','webhooks','encoding']);
    const ignored=new Set(['default','examples','example','enum','const','description','title','required','discriminator','externalDocs','xml']);
    const connect=(a,b)=>{a.out.push(b);b.incoming.push(a)};
    function note(node,kind,value){
      if(notes.length>=1024)fail('limit');
      notes.push({at:node.at,kind,value:typeof value==='string'?value:''});
    }
    function register(table,key,node){
      if(table.has(key)&&table.get(key)!==node){
        note(node,'duplicate',key.replace(/^local:/,''));
        table.set(key,null);
      }else table.set(key,node);
    }
    function visit(value,at,parent,mode,level,base,resource,dialect,evaluate){
      if(level>96||nodes.size>=30000||at.length>2048)fail('limit');
      const n={at,value,base,resource,dialect,evaluate,out:[],incoming:[],children:[],edges:[]};
      nodes.set(at,n);
      if(parent){
        parent.children.push(n);
        if(evaluate)connect(parent,n);
      }else{
        n.resource=n;
        register(ids,base,n);
        roots.set(at.slice(0,-1),n);
      }
      if(!value||typeof value!=='object')return n;
      if(record(value)&&mode==='schema'){
        for(const key of ['openapi','jsonSchemaDialect','$schema']){
          if(!own(value,key))continue;
          const v=value[key];
          if(typeof v!=='string'||!v||v.length>512){note(n,'declaration',key);continue}
          if(declarations.length>=1024)fail('limit');
          declarations.push({at,keyword:key,value:v});
          if(key==='openapi')n.dialect='OpenAPI '+v;
          else{
            n.dialect=key==='jsonSchemaDialect'&&n.dialect?n.dialect+' · '+v:v;
            if(!known.test(v))note(n,'custom',v);
          }
        }
        if(own(value,'$id')){
          const id=value.$id;
          let uri;
          try{if(typeof id==='string'&&id.length<=1024&&!id.replace(/#$/,'').includes('#'))uri=address(base,id.replace(/#$/,''))}catch{}
          if(!uri||uri.length>2048){note(n,'declaration','$id');n.base=null}
          else{n.base=uri;n.resource=n;register(ids,uri,n)}
        }
        for(const k of ['$anchor','$dynamicAnchor']){
          if(!own(value,k))continue;
          const a=value[k];
          if(typeof a==='string'&&/^[A-Za-z_][-A-Za-z0-9._]*$/.test(a)&&a.length<=512)
            register(anchors,n.resource.at+'#'+a,n);
          else note(n,'declaration',k);
        }
        if(own(value,'$dynamicAnchor'))note(n,'dynamic','$dynamicAnchor');
        for(const keyword of ['$ref','$dynamicRef','$recursiveRef']){
          if(!own(value,keyword))continue;
          if(links.length>=1024)fail('limit');
          const raw=value[keyword];
          if(typeof raw==='string'&&raw.length>2048)fail('limit');
          const link={source:n,ref:typeof raw==='string'?raw:null,keyword};
          links.push(link);n.edges.push(link);
        }
      }
      for(const [key,child] of Object.entries(value)){
        const field=mode==='schema'&&!Array.isArray(value);
        const childMode=mode==='data'||(field&&(ignored.has(key)||key.startsWith('x-')))?'data':
          field&&maps.has(key)&&record(child)?'map':'schema';
        visit(child,at+'/'+escapeKey(key),n,childMode,level+1,n.base,n.resource,n.dialect,
          !(field&&['$defs','definitions','components'].includes(key)));
      }
      return n;
    }
    for(const doc of documents){
      if(!record(doc)||Object.keys(doc).some(k=>!['name','content'].includes(k))||
        (!record(doc.content)&&typeof doc.content!=='boolean'))fail('input');
      if(!validName(doc.name)||roots.has(doc.name))fail('name');
      visit(doc.content,doc.name+'#',null,'schema',0,local(doc.name),null,'',false);
    }

    function fragment(resource,hash){
      const frag=decodeURIComponent(hash);
      if(!frag)return resource;
      if(!frag.startsWith('/'))return anchors.get(resource.at+'#'+frag);
      let node=resource;
      for(const token of frag.slice(1).split('/')){
        if(/~(?![01])/.test(token))throw Error();
        const key=token.replaceAll('~1','/').replaceAll('~0','~');
        if(Array.isArray(node.value)&&!/^(0|[1-9]\d*)$/.test(key))return;
        node=nodes.get(node.at+'/'+escapeKey(key));
        if(!node)return;
      }
      return node;
    }
    function resolve(edge){
      const {source,ref,keyword}=edge;
      if(ref===null||controls.test(ref))return 'invalid';
      if(keyword!=='$ref')return 'dynamic';
      const [path,hash='',extra]=ref.split('#');
      if(extra!==undefined||/%(?![\da-f]{2})/i.test(ref))return 'invalid';
      const uri=address(source.base,path);
      if(!uri)return 'blocked';
      const resource=path?ids.get(uri):source.resource;
      if(resource===null)return 'ambiguous';
      if(!resource){
        if(!uri.startsWith('local:'))return 'blocked';
        edge.issue={missing:'document'};
        return 'missing';
      }
      const dest=fragment(resource,hash);
      if(dest===null)return 'ambiguous';
      if(!dest){
        const pointer=decodeURIComponent(hash).startsWith('/');
        edge.issue={missing:pointer?'pointer':'anchor',resource:resource.at};
        if(!pointer){
          const prefix=resource.at+'#';
          const names=[];
          for(const [key,value] of anchors){
            if(value&&key.startsWith(prefix))names.push(key.slice(prefix.length));
            if(names.length===8)break;
          }
          edge.issue.availableAnchors=names;
        }
        return 'missing';
      }
      edge.dest=dest;
      connect(source,dest);
      return 'ok';
    }
    for(const edge of links){
      try{edge.status=resolve(edge)}catch{edge.status='invalid'}
    }
    components(nodes.values());
    for(const e of links)if(e.dest&&e.dest.group===e.source.group)e.status='cycle';

    function get(target){
      if(typeof target!=='string'||target.length>2048)fail('target');
      const [name,hash='',extra]=target.split('#');
      const root=roots.get(name);
      if(!root||extra!==undefined)fail('target');
      let n;
      try{n=fragment(root,hash)}catch{}
      if(!n)fail('target');
      return n;
    }
    function report(target,language=lang){
      const start=target===undefined?null:get(target);
      const result={root:start?.at??null,documents:[...roots].map(([name,n])=>({name,dialect:n.dialect})),links:[],notes:[],declarations,tasks:[]};
      const task=(kind,at,index)=>result.tasks.push({kind,at,...(index===undefined?{}:{index}),action:message(result.links[index]?.missing||kind,language)});
      const queue=(start?[start]:[...roots.values()]).map(n=>[n,null]);
      const seen=new Set();
      for(let i=0;i<queue.length;i++){
        const [root,via]=queue[i],stack=[root];
        while(stack.length){
          const n=stack.pop();
          if(seen.has(n))continue;
          seen.add(n);
          for(const e of n.edges){
            const {ref,keyword,status,dest}=e;
            const boundary=!!(dest&&n.dialect&&dest.dialect&&n.dialect!==dest.dialect);
            const index=result.links.push({from:n.at,keyword,ref,status,...e.issue,to:dest?.at??null,via,
              sourceDialect:n.dialect,targetDialect:dest?.dialect??'',boundary})-1;
            if(dest)queue.push([dest,index]);
            else task(status,n.at,index);
            if(boundary)task('boundary',n.at,index);
          }
          // A targeted walk enters definition catalogs only through a link
          // or an explicit catalog target. Full inventory still includes them.
          for(let j=n.children.length-1;j>=0;j--){
            const child=n.children[j];
            if(!start||child.evaluate)stack.push(child);
          }
        }
      }
      for(const item of notes){
        if(!seen.has(nodes.get(item.at))&&item.kind!=='duplicate'&&item.kind!=='custom')continue;
        result.notes.push(item);
        task(item.kind,item.at);
      }
      return result;
    }
    return {report,value:at=>get(at).value,anchor:(resource,name)=>anchors.get(resource+'#'+name)?.at};
  }
  function analyze(args,lang='en'){
    if(!record(args)||Object.keys(args).some(k=>k!=='documents'&&k!=='target'))throw Error(message('input',lang));
    return create(args.documents,lang).report(args.target,lang);
  }
  return {analyze,create,message};
})();
if(typeof module!=='undefined')module.exports=SchemaIndex;
