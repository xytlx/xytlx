// Fixed reference-binding tasks. All three choices are offered in every trial.
// Expected answers are never passed to the model or dispatch code.
const cases=[]
const diff=(task,A,B,reverse=false)=>{
  const refs=reverse?{left:'B',right:'A'}:{left:'A',right:'B'}
  const sources={A,B,C:'{"extra":true}'}
  cases.push({task,sources,refs,name:'ordersorrel_compare',expected:{left:sources[refs.left],right:sources[refs.right]}})
}
const pack=(task,slot,window,reserve,costs,requiredTurns=[])=>{
  const messages=costs.map((tokens,i)=>({role:'user',content:'Section '+(i+1),tokens}))
  const expected={window,reserve,messages,requiredTurns}
  const sources={A:'Note {{name}}',B:'{}',C:'{"x":2}',[slot]:JSON.stringify(expected)}
  cases.push({task,sources,refs:{plan:slot},name:'budget_tansy_pack',expected})
}
const inspect=(task,slot,template)=>{
  const sources={A:'Report {{owner}}',B:'Title {{day}}',C:'{{text}}',[slot]:template}
  cases.push({task,sources,refs:{template:slot},name:'lxpromptacanthus_inspect',expected:{template}})
}
diff('Compare the old JSON configuration A with the new configuration B. What changed?', '{"mode":"fast","port":80}', '{"port":81,"mode":"fast"}')
pack('Which conversation turns in plan B fit the token budget?', 'B',120,20,[35,50,20])
inspect('Identify the prompt placeholders in template C.', 'C','Hello {{person}} from {{city}}')
diff('以配置 B 为旧版，A 为新版，比较 JSON 差异。','{"enabled":true}','{"enabled":false}',true)
pack('用 A 的上下文预算装入完整对话，列出保留和舍弃的轮次。','A',100,30,[36,28,18,15])
inspect('检查 B 中的提示词模板，找出变量名和位置。','B','审阅 {{城市}} 的 {{月份}} 报告')
diff('Is JSON B semantically different from the original A? Compare A to B.','{"a":1,"b":2}','{"b":2,"a":1.0}')
pack('Pack the chat in C into its context window, respecting the pinned turn.','C',250,50,[70,110,81,44],[1])
diff('Check the JSON change from B to A, including array order.','[2,1]','[1,2]',true)
inspect('Count repeated placeholders in prompt A.','A','{{item}} plus {{item}}')
pack('Which turns are omitted from the conversation in B after reserving reply tokens?','B',66,12,[29,21,18,8])
diff('比较 A 到 B 的 JSON 配置，列出新增字段。','{"port":8080}','{"port":8080,"target":"dev"}')
inspect('列出模板 C 的所有占位符和行号。','C','{{title}}\n{{body}}')
pack('根据对话计划 C 的 token 窗口，哪些轮次装不下？','C',100,10,[44,40,25,1,2,8])
diff('Compare nested JSON settings from A to B and report removed keys.','{"log":{"file":"out","level":1}}','{"log":{"level":1}}')
inspect('Locate each substitution field in the prompt template B.','B','{{user_id}} on {{date}}.')
diff('Compare JSON A against its replacement B. Check the long integer exactly.','{"n":9007199254740992}','{"n":9007199254740993}')
pack('Fit the conversation plan A into its token budget and report remaining capacity.','A',220,40,[120,75,85,30,10])
inspect('Find all placeholder names in the instruction template A.','A','{{task}} for {{group}} on {{day}}.')
diff('比较旧 JSON 配置 B 和新配置 A，确认字段类型是否改变。','{"retries":"3"}','{"retries":3}',true)
export { cases }
