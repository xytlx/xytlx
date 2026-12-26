// A synthetic mixed trace. The demo uses exactly the same importer as local files.
function sampleLog() {
  const files=['src/auth/session.ts','src/auth/token.ts','config/auth.json','.env.local',
    'src/api/session.ts','tests/auth.test.ts','docs/auth.md','assets/login.png','README.md'];
  const run=[
    ['Read',0],['Read',1],['Edit',0],['Read',3,'denied'],['apply_patch',2],
    ['Bash'],['Read',4],['Edit',0,'failed'],['Edit',0],['Read',5],
    ['view_image',7,'returned'],['Write',5],['Read',2],['exec_command'],['Read',8],
    ['Read',0],['Edit',0,'denied'],['Write',6],['Read',6],['Read',4],
    ['apply_patch',4],['Write',5],['Read',1,'missing'],['Edit',0]
  ];
  const rows=[];
  const time=i=>new Date(Date.UTC(2026,8,14,9,41,2+i*8)).toISOString();
  for (const [i,[name,index,state='success']] of run.entries()) {
    const id='demo-'+i,file_path=files[index],timestamp=time(i);
    const resultTime=new Date(Date.parse(timestamp)+1500).toISOString();
    if (name === 'apply_patch' || name === 'view_image' || name === 'exec_command') {
      const patch=name==='apply_patch';
      const type=patch?'custom_tool_call':'function_call';
      const args=patch?{input:'*** Begin Patch\n*** Update File: '+file_path+'\n@@\n-old\n+new\n*** End Patch'}:
        {arguments:JSON.stringify(name==='view_image'?{path:file_path}:{})};
      rows.push({timestamp,type:'response_item',payload:{type,name,call_id:id,...args}},
        {timestamp:resultTime,type:'response_item',payload:{type:type+'_output',call_id:id,
          output:state==='returned'?'':JSON.stringify({metadata:{exit_code:0}})}});
    } else {
      rows.push({timestamp,type:'assistant',message:{role:'assistant',content:[{type:'tool_use',name,id,input:{file_path}}]}});
      if(state!=='missing') rows.push({timestamp:resultTime,type:'user',message:{role:'user',content:[
        {type:'tool_result',tool_use_id:id,is_error:state!=='success',content:state==='denied'?'Permission denied':state}
      ]}});
    }
  }
  return rows.map(x=>JSON.stringify(x)).join('\n');
}
