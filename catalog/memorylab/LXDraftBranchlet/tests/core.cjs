'use strict';
const {test}=require('node:test');
const a=require('node:assert/strict');
const {normalize,branch,pathTo,parse,diff}=require('../adapter/core.cjs');
const msg=(id,content=id,role='user')=>({id,role,content});
const base={title:'手记',messages:[msg('a',' One\n'),msg('b','2','assistant'),msg('c','3'),msg('d','4','assistant')]};
const ids=(g,end)=>pathTo(g,end).messages.map(m=>m.id);
test('middle rewrites preserve the old subtree, never inherit its reply',()=>{
  const g=normalize(base), copy=structuredClone(g);
  const h=branch(g,'c','3b','rewrite');
  a.deepEqual(g,copy);
  a.deepEqual(ids(h,'d'),['a','b','c','d']);
  a.deepEqual(ids(h,h.right),['a','b',h.right]);
  a.equal(h.nodes.at(-1).draft,true);
  a.equal(h.nodes.at(-1).content,'3b');
  const j=branch(h,h.right,'reply?','continue','assistant');
  const k=branch(j,j.right,'next','continue');
  a.deepEqual(ids(k,k.right),['a','b',h.right,j.right,k.right]);
  a.equal(k.nodes.at(-2).draft,true);
  a.equal(k.nodes.at(-2).role,'assistant');
  a.equal(k.nodes.at(-1).role,'user');
  a.equal(pathTo(k,k.right).messages[0].content,' One\n');
  a.deepEqual(normalize(parse(JSON.stringify(k))),k);
  a.deepEqual(ids(normalize(pathTo(k,k.right)),k.right),ids(k,k.right));
  const first=branch(g,'a','new','rewrite');
  a.deepEqual(ids(first,first.right),[first.right]);
});
const map={mapping:{
  root:{message:null,parent:null,children:['x']},
  y:{parent:'x',message:{author:{role:'assistant'},content:{parts:['fine','好的']}}},
  x:{parent:'root',children:['y','z'],message:msg('x','What?')},
  z:{parent:'x',message:msg('z','ok','assistant')}
},current_node:'y'};
test('text mapping imports out of order, removes virtual root, retains both leaves',()=>{
  const g=normalize(map);
  a.deepEqual(ids(g,'z'),['x','z']);
  a.equal(pathTo(g,'y').messages[1].content,'fine\n好的');
  a.equal(g.nodes.length,3);
  a.deepEqual(new Set([g.left,g.right]),new Set(['y','z']));
});
test('raw text arrays and collision-free automatic ids',()=>{
  const g=normalize([{role:'user',content:[{type:'text',text:'芽'}]},msg('m1')]);
  a.equal(g.nodes[0].content,'芽');
  a.equal(new Set(ids(g,'m1')).size,2);
});
test('reject inconsistent mapping, duplicate keys, cycles (even disconnected), orphans and bad fields',()=>{
  for(const change of [{id:'bad'},{children:['y']},{parent:'z'},{parent:'q'},{message:null},{children:['y','y','z']}])
    a.throws(()=>normalize({mapping:{...map.mapping,x:{...map.mapping.x,...change}}}));
  for(const x of [{},null,[],{messages:[]},[msg('a'),msg('a')],[msg('a','  ')],[msg('a',true)],[msg('../a')],
      [msg('x','z','unknown')],[{...msg('x'),draft:'false'}],[msg('a','x'.repeat(32001))],
      {nodes:[msg('x')]},{nodes:[{...msg('a'),parent:'q'}]},
      {nodes:[{...msg('x'),parent:null},{...msg('a'),parent:'b'},{...msg('b'),parent:'a'}]},
      {...base,right:'p'},{...base,mapping:{}},{...base,messages:[{...msg('x'),parent:'y'}]}])
    a.throws(()=>normalize(x));
  a.throws(()=>parse('{"mapping":{"x":1,"\\u0078":2}}'));
  a.throws(()=>parse('{"x":'));
  a.throws(()=>normalize(Array.from({length:1001},(_,i)=>msg('e'+i))));
  a.throws(()=>normalize(Array.from({length:50},(_,i)=>msg('e'+i,'q'.repeat(30000)))));
});
test('reject bad endpoints, modes and blank drafts',()=>{
  const g=normalize(base);
  for(const args of [['q','x','rewrite'],['a',' ','continue'],['a','x','delete'],['a','x','continue','bad']])
    a.throws(()=>branch(g,...args));
  a.throws(()=>pathTo(g,'missing'));
});
test('diff preserves characters while isolating changes in two languages',()=>{
  for(const [x,y,change] of [['Tea at noon','Tea at dusk','dusk'],['三日游','七日游','七']]){
    const [l,r]=diff(x,y);
    a.equal(l.map(s=>s.text).join(''),x);
    a.equal(r.map(s=>s.text).join(''),y);
    a.equal(r.filter(s=>s.changed).map(s=>s.text).join(''),change);
  }
  a.equal(diff('a '.repeat(14000),'b '.repeat(14000))[1].map(s=>s.text).join(''),'b '.repeat(14000));
});
test('a hidden blank system placeholder preserves branching and does not mask bad links',()=>{
  const hidden={author:{role:'system'},metadata:{is_visually_hidden_from_conversation:true},content:{content_type:'text',parts:['']}};
  const mapping={root:{parent:null,message:null,children:['sys']},sys:{parent:'root',message:hidden,children:['q']},
    q:{parent:'sys',message:msg('q','Hello'),children:['r','alt']},
    r:{parent:'q',message:msg('r','Hi','assistant')},alt:{parent:'q',message:msg('alt','Hey','assistant')}};
  const g=normalize({mapping});
  a.deepEqual(ids(g,'r'),['q','r']);
  a.deepEqual(ids(g,'alt'),['q','alt']);
  a.throws(()=>normalize({mapping:{...mapping,sys:{...mapping.sys,parent:'r'}}}));
  a.throws(()=>normalize({mapping:{...mapping,sys:{...mapping.sys,message:{...hidden,metadata:{}}}}}));
});
test('reject non-text parts and contradictory graph links instead of flattening them',()=>{
  a.throws(()=>normalize([msg('q',{content_type:'image',parts:['ref']})]));
  a.throws(()=>normalize({nodes:[{...msg('x'),parent:null,children:['fake']}]}));
  a.throws(()=>normalize({messages:[{...msg('x'),parent_id:'absent'}]}));
});
