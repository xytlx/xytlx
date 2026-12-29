'use strict';
const Starling = (() => {
  const LIMIT = 32000;
  const messages = {
    size: ['Use at most 32,000 UTF-16 units per side.', '每侧请控制在 32,000 个 UTF-16 单元以内。'],
    input: ['Provide before and after strings. Use js or json and en or zh-CN.', '请提供 before 和 after 字符串，语法选 js 或 json，语言选 en 或 zh-CN。'],
    quote: ['Unclosed string', '字符串未闭合'],
    comment: ['Unclosed block comment', '块注释未闭合'],
    bracket: ['Unmatched bracket', '括号不匹配'],
    json: ['Invalid JSON', 'JSON 格式无效'],
    syntax: ['Unsupported syntax (slash, template or unknown token)', '含暂不支持的斜杠、模板或其他词元'],
    budget: ['Structural comparison limit reached', '超出结构比较上限'],
    text: ['Showing one text range. Check the input or compare smaller sections.', '已降级为一段文本差异，请检查输入或缩小比较范围。']
  };
  const lexeme = /\s+|\/\/[^\n\r\u2028\u2029]*|\/\*|[$_\p{ID_Start}][$\u200c\u200d\p{ID_Continue}]*|0[xX][0-9a-fA-F]+|0[bB][01]+|0[oO][0-7]+|(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?|>>>=|>>>|===|!==|\.\.\.|<<=|>>=|\*\*=|&&=|\|\|=|\?\?=|=>|\+\+|--|\*\*|&&|\|\||\?\?|\?\.|<<|>>|[+\-*%=!<>&|^]=|[()[\]{}.:,;?~!^&|+*=<>%'"-]/uy;
  const brackets = {'(':')','[':']','{':'}'};
  const keywords = new Set('const let var if else true false null return function for of in break continue while class new this export import from default throw try catch async await typeof switch case yield'.split(' '));

  function scan(source, syntax, intern) {
    const tokens = [], groups = [], root = {start:0,end:source.length,kids:[],kind:'root'};
    const stack = [root];
    let i = 0;
    const fail = code => { throw {code,at:i}; };
    if (syntax === 'json' && source !== '') {
      try { JSON.parse(source); } catch { fail('json'); }
    }
    function finish(node) {
      node.id = intern(node.kind + ':' + node.kids.map(t=>t.id).join(','));
    }
    while(i<source.length) {
      if(tokens.length>=5000 || stack.length>65) fail('budget');
      lexeme.lastIndex=i;
      const m = lexeme.exec(source);
      if(!m) fail('syntax');
      let s=m[0], kind='op', end=lexeme.lastIndex;
      if(/^\s/u.test(s)) { i=end; continue; }
      if(s==='"' || s==="'") {
        kind='string';
        for(;;) {
          if(end>=source.length || /[\r\n]/.test(source[end])) fail('quote');
          const ch=source[end++];
          if(ch===s) break;
          if(ch==='\\') {
            if(source[end]==='\r' && source[end+1]==='\n') end++;
            end++;
          }
        }
      } else if(s==='/*') {
        const close=source.indexOf('*/',end);
        if(close<0) fail('comment');
        end=close+2;kind='comment';
      } else if(s.startsWith('//')) kind='comment';
      else if(keywords.has(s)) kind='keyword';
      else if(/^[\d]|\.\d/.test(s)) kind='number';
      else if(/^[$_\p{ID_Start}]/u.test(s)) kind='name';
      s=source.slice(i,end);
      const t={start:i,end,kind,raw:s,id:intern('token:'+s)};
      tokens.push(t);
      const top=stack.at(-1);
      if(Object.hasOwn(brackets,s)){
        const node={start:i,kind:s,kids:[]};
        top.kids.push(node); stack.push(node);groups.push(node);
      } else if([')',']','}'].includes(s)) {
        if(brackets[top.kind]!==s) fail('bracket');
        stack.pop();top.end=end;finish(top);
      } else top.kids.push(t);
      i=end;
    }
    if(stack.length>1) { i=stack.at(-1).start;fail('bracket'); }
    return {root,tokens,groups};
  }

  // Group statements and comma-delimited siblings without interpreting expressions.
  function units(node,intern) {
    if(node.kind==='unit' || node.kind==='(') return node.kids;
    const items = [], kids=node.kids;
    let start=0;
    function emit(end) {
      const part=kids.slice(start,end);start=end;
      if(!part.length) return;
      if(part.length===1) items.push(part[0]);
      else items.push({start:part[0].start,end:part.at(-1).end,kind:'unit',kids:part,
        id:intern('unit:'+part.map(x=>x.id).join(','))});
    }
    for(let i=0;i<kids.length;i++) {
      const child=kids[i], next=kids[i+1];
      if(child.kind==='comment' && i===start) emit(i+1);
      else if(child.raw===',') { emit(i);emit(i+1); }
      else if(child.raw===';' || (child.kind==='{' && next?.raw!==';' &&
        next?.raw!==',' && (i===start || kids[i-1]?.kind==='(' || kids[i-1]?.raw==='=>'))) emit(i+1);
    }
    emit(kids.length);
    return items;
  }

  // Exact unique siblings outside a longest increasing chain changed relative order.
  function moves(left,right) {
    function unique(list) {
      const u=new Map();
      list.forEach((v,i)=>u.set(v.id,u.has(v.id)?-1:i));
      return u;
    }
    const a=unique(left), b=unique(right), chain=[], links=[], pairs=[];
    left.forEach((v,i)=>{
      const j=b.get(v.id);
      if(a.get(v.id)!==i || !(j>=0) || !v.kids) return;
      let l=0,h=chain.length;
      while(l<h){ const m=(l+h)>>1; if(pairs[chain[m]][1]<j) l=m+1; else h=m; }
      links.push(chain[l-1]);chain[l]=pairs.length;pairs.push([i,j]);
    });
    const stable=new Set();
    for(let idx=chain.at(-1);idx!==undefined;idx=links[idx]) stable.add(idx);
    // Edited declarations and JSON members can still anchor the order of
    // unchanged blocks. Only unique names may act as anchors.
    function names(list){
      const result=new Map();
      list.forEach((node,i)=>{
        if(node.kind!=='unit')return;
        const [first,second]=node.kids;
        let key;
        if(first.kind==='string' && second.raw===':') key=first.id;
        else if(['function','let','var','const','class'].includes(first.raw) && second.kind==='name')
          key=first.raw+':'+second.id;
        else return;
        result.set(key,result.has(key)?-1:i);
      });
      return result;
    }
    if(!pairs.length)return [];
    const edits=[],named=names(right);
    for(const [key,i] of names(left)) {
      const j=named.get(key);
      if(i>=0 && j>=0 && left[i].id!==right[j].id) edits.push([i,j]);
    }
    return pairs.filter(([a,b],i)=>!stable.has(i) || edits.some(([x,y])=>(a-x)*(b-y)<0));
  }

  // Weighted edit alignment of remaining siblings. Budget is shared by the tree.
  function align(a,b,budget) {
    const w=b.length+1, h=a.length+1;
    if((budget.cells-=w*h)<0) throw {code:'budget'};
    const dp=new Uint32Array(w*h);
    const cost=(x,y)=>x.id===y.id?0:x.kind===y.kind?3:!!x.kids===!!y.kids?5:7;
    for(let i=0;i<h;i++) dp[i*w]=i*4;
    for(let j=0;j<w;j++) dp[j]=j*4;
    for(let i=1;i<h;i++) for(let j=1;j<w;j++){
      const k=i*w+j;
      dp[k]=Math.min(dp[k-w]+4,dp[k-1]+4,dp[k-w-1]+cost(a[i-1],b[j-1]));
    }
    const result=[];
    let i=h-1,j=w-1;
    while(i || j) {
      const k=i*w+j;
      if(i && j && dp[k]===dp[k-w-1]+cost(a[i-1],b[j-1])) result.push([a[--i],b[--j]]);
      else if(i && dp[k]===dp[k-w]+4) result.push([a[--i],null]);
      else result.push([null,b[--j]]);
    }
    return result.reverse();
  }
  function position(source){
    const lines=[0];
    for(const m of source.matchAll(/\r\n|[\r\n\u2028\u2029]/g)) lines.push(m.index+m[0].length);
    return ({start,end})=>{
      let lo=0,hi=lines.length;
      while(lo+1<hi){const mid=(lo+hi)>>1;if(lines[mid]<=start) lo=mid;else hi=mid;}
      return {start,end,line:lo+1,column:start-lines[lo]+1,text:source.slice(start,end)};
    };
  }
  function compare(args, view=null) {
    const {before,after,syntax='js',locale='en'}=args||{};
    const zh=locale==='zh-CN', tr=key=>messages[key][zh?1:0];
    if(typeof before!=='string'||typeof after!=='string'||!['js','json'].includes(syntax)||
       !['en','zh-CN'].includes(locale)||Object.keys(args).some(k=>!['before','after','syntax','locale'].includes(k)))
      throw new TypeError(tr('input'));
    if(before.length>LIMIT || after.length>LIMIT) throw new RangeError(tr('size'));
    const A=position(before),B=position(after),changes=[],warnings=[],keys=new Map(),budget={cells:1500000};
    const intern=s=>{if(!keys.has(s))keys.set(s,keys.size);return keys.get(s);};
    const span=(start,end=start)=>({start,end});
    function add(kind,x,y) {
      const left=A(x),right=B(y);
      if(left.text===right.text && kind!=='move') return;
      if(changes.length>=800) throw {code:'budget'};
      changes.push({kind,before:left,after:right});
    }
    function visit(x,y) {
      if(!x.kids || !y.kids || x.kind!==y.kind) {
        add(x.kids||y.kids?'structure':x.kind==='comment'||y.kind==='comment'?'comment':'edit',x,y);
        return;
      }
      if(x.id===y.id && x.kind!=='root' && before.slice(x.start,x.end)===after.slice(y.start,y.end)) return;
      const ax=units(x,intern),by=units(y,intern), mx=new Set(),my=new Set();
      for(const [i,j] of moves(ax,by)){
        mx.add(i);my.add(j);add('move',ax[i],by[j]);visit(ax[i],by[j]);
      }
      // Commas stay in their slots when a list is reordered. Keeping one
      // as an anchor after removing a moved item would split its neighbor.
      const fixed=mx.size && ax.length===by.length &&
        ax.every((v,i)=>(v.raw===',')===(by[i].raw===','));
      const left=ax.filter((v,i)=>!mx.has(i) && !(fixed && v.raw===','));
      const right=by.filter((v,j)=>!my.has(j) && !(fixed && v.raw===','));
      const inset=Object.hasOwn(brackets,x.kind)?1:0;
      const lo=x.start+inset,ro=y.start+inset,le=x.end-inset,re=y.end-inset;
      function gaps(seq,start,end) {
        const g=new Map();
        for(const t of seq){g.set(t,span(start,t.start));start=t.end;}
        g.set(null,span(start,end));
        return g;
      }
      const ga=gaps(ax,lo,le),gb=gaps(by,ro,re);
      let px=lo,py=ro;
      if(mx.size && ax.length===by.length) {
        // Formatting belongs to slots in a permutation, including moved entries.
        ax.forEach((t,i)=>add('space',ga.get(t),gb.get(by[i])));
      }
      for(const [a,b] of align(left,right,budget)) {
        if(a && b) {
          if(!mx.size || ax.length!==by.length) add('space',ga.get(a),gb.get(b));
          visit(a,b);
        } else {
          const t=a||b;
          add(t.kind==='comment'?'comment':a?'delete':'insert',a||span(px),b||span(py));
        }
        if(a) px=a.end;
        if(b) py=b.end;
      }
      add('space',ga.get(null),gb.get(null));
    }
    let mode='structure', side='before',trees=[];
    try {
      trees.push(scan(before,syntax,intern));side='after';
      trees.push(scan(after,syntax,intern));side='';
      if(before!==after) visit(trees[0].root,trees[1].root);
      if(before!==after && !changes.length) throw {code:'syntax'};
    } catch(err) {
      if(!Object.hasOwn(messages,err.code)) throw err;
      changes.length=0;mode='text';
      const who=side==='before'?(zh?'原文':'Original'):(zh?'新版':'Revision');
      const pt=side && err.code!=='json'?(side==='before'?A:B)(span(err.at)):null;
      warnings.push((side?who+(pt?' '+pt.line+':'+pt.column:'')+' · ':'')+tr(err.code)+'. '+tr('text'));
      let a=0,b=before.length,c=after.length;
      while(a<b && a<c && before[a]===after[a]) a++;
      while(b>a && c>a && before[b-1]===after[c-1]) {b--;c--;}
      const split=(s,i)=>i>0 && /[\uD800-\uDBFF]/.test(s[i-1]) && /[\uDC00-\uDFFF]/.test(s[i]);
      if(split(before,a)||split(after,a)) a--;
      if(split(before,b)||split(after,c)){b++;c++;}
      add('text',span(a,b),span(a,c));
    }
    const stats=trees.map(t=>({tokens:t.tokens.length,groups:t.groups.length}));
    if(view) view.tokens=mode==='structure'?trees.map(t=>t.tokens):[[],[]];
    changes.sort((a,b)=>a.before.start-b.before.start || a.after.start-b.after.start);
    const count=changes.length;
    return {syntax,mode,locale,summary:zh?'共 '+count+' 处差异':count+(count===1?' difference':' differences'),
      ranges:zh?'UTF-16，起点从 0 计，终点不含，行列从 1 计':'UTF-16, zero-based, end exclusive, one-based lines and columns',
      warnings,stats:mode==='structure'?stats:null,changes};
  }
  return {compare,LIMIT};
})();
if(typeof module!=='undefined') module.exports=Starling;
