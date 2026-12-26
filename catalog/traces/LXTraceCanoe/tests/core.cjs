'use strict';
const {test} = require('node:test');
const assert = require('node:assert/strict');
const {parse,redact} = require('../src/core.js');
const lines = (...items) => items.map(x=>typeof x==='string'?x:JSON.stringify(x)).join('\r\n');
const msg=(role,...content)=>({type:role,message:{role,content}});
const req=(id,path,name='Read')=>msg('assistant',{type:'tool_use',id,name,input:{file_path:path}});
const res=(id,content='OK',is_error=false)=>msg('user',{type:'tool_result',tool_use_id:id,content,is_error});
const cx=(type,call_id,rest={})=>({type:'response_item',payload:{type,call_id,...rest}});
const view=id=>cx('function_call',id,{name:'view_image',arguments:'{"path":"assets/plot.png"}'});
const out=(id,output)=>cx('function_call_output',id,{output});
const states=doc=>doc.calls.map(c=>[c.line,c.result,c.state]);

test('pairs backwards and concurrent results by ID, preserving physical lines and exact paths',()=>{
 const doc=parse(lines(res('b'),req('a','lib/db.js'),'',req('b','test/db.js'),res('a','Permission denied',true)));
 assert.deepEqual(states(doc),[[2,5,'denied'],[4,1,'success']]);
 assert.deepEqual([...doc.paths],[['lib/db.js',1],['test/db.js',1]]);
});
test('failed change, retry and missing result stay independent for one path',()=>{
 const d=parse(lines(req('1','a','Edit'),res('1','not found',true),req('2','a','Write'),res('2'),req('3','a')));
 assert.deepEqual(states(d),[[1,2,'failed'],[3,4,'success'],[5,null,'missing']]);
 assert.equal(d.paths.get('a'),3);
});
test('merges multiple tool blocks, filters user instructions, embedded blocks and reasoning',()=>{
 const a=req('a','a.js').message.content[0],b=req('b','b.js').message.content[0];
 const d=parse(lines(msg('user',a,{type:'text',text:JSON.stringify(a)}),{...msg('user',b),type:'assistant'},
 {type:'progress',message:msg('assistant',a).message},msg('assistant',a,b,{type:'thinking',thinking:'CANARY'}),
 res('b',[a]),{type:'response_item',payload:{type:'reasoning',content:[a]}}));
 assert.deepEqual(states(d),[[4,null,'missing'],[4,5,'success']]);
 assert.doesNotMatch(JSON.stringify(d),/CANARY/);
});
test('duplicate IDs, missing ID, orphan and malformed input cannot invent a success',()=>{
 const d=parse(lines('bad line',req('a','a'),res('a'),req('a','b'),res('z'),req('','c'),req('d','d'),res('d'),res('d')));
 assert.deepEqual(d.calls.map(c=>c.state),['ambiguous','ambiguous','ambiguous','ambiguous']);
 assert.deepEqual(d.issues.map(x=>x.line),[1,2,3,4,5,6,7,8,9]);
});
test('session and provider boundaries isolate reused keys',()=>{
 const d=parse(lines({...req('a','b'),sessionId:'one'},{...res('a'),sessionId:'two'},view('a'),out('a','image returned')));
 assert.deepEqual(states(d),[[1,null,'missing'],[3,4,'returned']]);
 assert.equal(d.issues[0].line,2);
});
test('Codex custom patch headers support multiple files and moves, ignoring diff text',()=>{
 const input='*** Begin Patch\n*** Update File: src/x\n*** Move to: src/y\n@@\n+*** Delete File: fake\n*** Add File: info.txt\n+canary\n*** End Patch';
 const d=parse(lines(cx('custom_tool_call','p',{name:'apply_patch',input}),
  cx('custom_tool_call_output','p',{output:'{"metadata":{"exit_code":0},"output":"canary"}'}),view('img'),out('img','permission denied')));
 assert.deepEqual([...d.paths.keys()],['src/x','src/y','info.txt','assets/plot.png']);
 assert.deepEqual(states(d),[[1,2,'success'],[3,4,'denied']]);
 assert.doesNotMatch(JSON.stringify(d),/canary|fake/);
});
test('unknown commands and bad arguments stay in the ledger with zero paths',()=>{
 const d=parse(lines(req('q','hidden','Bash'),cx('function_call','v',{name:'exec_command',arguments:'{"cmd":"cat hidden"}'}),
 cx('function_call','bad',{name:'view_image',arguments:'{'}),req('z','https://hidden:123@other/a'),req('e','a\nhidden')));
 assert.equal(d.calls.length,5);assert.equal(d.paths.size,0);
 assert.ok(d.calls.every(c=>c.op==='unknown'));
 assert.doesNotMatch(JSON.stringify(d),/hidden/);
});
test('no raw IDs, log text, times, tool names, paths or source lines in shared output',()=>{
 const d=parse(lines({...req('CANARY','dir/CANARY'),timestamp:'2026-01-01T01:01:01Z'},res('CANARY','CANARY'),
 req('2','dir/CANARY'),req('3','CANARY','CANARY'),req('4','other/CANARY')));
 const report=redact(d.calls);
 assert.deepEqual(report.map(x=>x.files),[['F001'],['F001'],[],['F002']]);
 assert.deepEqual(Object.keys(report[0]).sort(),['files','operation','outcome','source']);
 assert.doesNotMatch(JSON.stringify(report),/CANARY|2026|dir|other/);
});
test('BOM, timestamps, Windows filenames, missing role and case are handled literally',()=>{
 const x=req('1','A\\Read.md');delete x.message.role;
 const d=parse('\ufeff'+lines({...x,timestamp:'2026-01-01T05:00:00+02:00'},req('2','a\\Read.md')));
 assert.equal(d.paths.size,2);assert.equal(d.calls[0].time,'2026-01-01T03:00:00.000Z');
});
test('rejects binary and oversized inputs without partial reporting',()=>{
 for(const raw of ['a\0b','a'.repeat(16*1024*1024+1)]) assert.throws(()=>parse(raw),/binary|large/);
});
test('separate structured denials, hook refusals and ordinary failure text',()=>{
 const d=parse(lines(req('1','a'),res('1','<tool_use_error>PreToolUse:Read hook ... blocking error: denied</tool_use_error>',true),
 req('2','b'),res('2','Permission denied (fixture prose)',false),
 req('3','c'),res('3','Error: EACCES: permission denied',true),
 req('4','d'),res('4','读取权限被拒绝',true),
 view('e'),out('e',JSON.stringify({output:'Permission denied',metadata:{exit_code:1}}))));
 assert.deepEqual(d.calls.map(c=>c.state),['denied','success','denied','denied','denied']);
});
test('do not turn command output, URLs or unframed patches into file evidence',()=>{
 const d=parse(lines(req('1',' data:text/plain,CANARY'),req('2','  https://place/CANARY'),
 cx('custom_tool_call','p',{name:'apply_patch',input:'echo *** Update File: CANARY'}),
 cx('function_call','v',{name:'apply_patch',arguments:{patch:'*** Begin Patch\n*** Delete File: obsolete.txt\n*** End Patch'}}),
 out('v','{"metadata":{"exit_code":1}}')));
 assert.deepEqual([...d.paths.keys()],['obsolete.txt']);
 assert.doesNotMatch(JSON.stringify(d),/CANARY/);assert.equal(d.calls[3].state,'failed');
});
test('guard limits by bytes and line count even for blank or non-ASCII input',()=>{
 assert.throws(()=>parse('\n'.repeat(200001)),/large/);
 assert.throws(()=>parse('中'.repeat(5600000)),/large/);
});
test('session_meta isolates Codex calls, and malformed IDs are never matched',()=>{
 const session=id=>({type:'session_meta',payload:{id}});
 const d=parse(lines(session('one'),view('x'),session('two'),out('x','ok'),view('x'),view({}),out({},'ok')));
 assert.deepEqual(states(d),[[2,null,'missing'],[5,4,'returned'],[6,null,'ambiguous']]);
 assert.deepEqual(d.issues.map(e=>e.line),[6,7]);
});
