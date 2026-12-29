'use strict'
const test=require('node:test'),a=require('node:assert/strict')
const {spawnSync}=require('node:child_process')
const path=require('node:path')
const file=process.env.PLOVER_ADAPTER||path.join(__dirname,'../adapter/main.cjs')
const rpc=(id,method,params={})=>({jsonrpc:'2.0',id,method,params})
const plan={from:'2028-02-29',until:'2028-02-29',tasks:[{id:'a',title:'分拣',days:[2],owner:'Li',backup:'Ana',start:'11:00',end:'12:00'}]}
const call=(id,args,name='lxplover_plan')=>rpc(id,'tools/call',{name,arguments:args})
function run(...items){
 const p=spawnSync(process.execPath,[file],{encoding:'utf8',input:[
 rpc(1,'initialize',{protocolVersion:'2025-11-25',capabilities:{},clientInfo:{name:'unit',version:'1'}}),
 rpc(undefined,'notifications/initialized'),...items].map(x=>typeof x==='string'?x:JSON.stringify(x)).join('\n')+'\n'})
 a.equal(p.status,0,p.stderr)
 a.equal(p.stderr,'')
 return p.stdout.trim().split('\n').map(x=>JSON.parse(x))
}
test('real initialize, discovery, plan, CSV import and ICS',()=>{
 const [init,list,r,s]=run(rpc(2,'tools/list'),call(3,{plan,language:'zh-CN',changes:'type,task,date,person,until,to\nleave,,2028-02-29,Li,2028-02-29,'}),call(4,{plan,format:'ics'},'lxplover_export'))
 a.equal(init.result.protocolVersion,'2025-11-25')
 a.deepEqual(list.result.tools.map(t=>t.name),['lxplover_plan','lxplover_export'])
 a.equal(r.result.structuredContent.rows[0].assigned,'Ana')
 a.match(r.result.content[0].text,/替补/)
 a.match(s.result.content[0].text,/SUMMARY:.*分拣/)
})
test('bounds, JSON-RPC and tool errors recover',()=>{
 const [,parse,bad,method,unknown,invalid,over,ok]=run('{',[],rpc(2,'oops'),call(3,{},'foreign'),call(4,{plan:{...plan,from:'x'},language:'zh-CN'}),'X'.repeat(1100000),call(5,{plan,format:'csv'},'lxplover_export'))
 a.equal(parse.error.code,-32700)
 a.equal(bad.error.code,-32600)
 a.equal(method.error.code,-32601)
 a.equal(unknown.error.code,-32602)
 a.ok(invalid.result.isError)
 a.match(invalid.result.content[0].text,/日期/)
 a.ok(over.error)
 a.match(ok.result.content[0].text,/Date/)
})
