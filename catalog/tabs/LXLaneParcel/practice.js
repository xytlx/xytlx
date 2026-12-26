'use strict';
const live=false;
const transport=(()=>{
  const page=(id,title,host,extra={})=>({id,title,url:'https://'+host+'.example/',pinned:false,
    groupId:-1,incognito:false,...extra});
  const rack=(id,name,...tabs)=>({id,name,tabs,type:'normal',incognito:false});
  let ws, exercise, calls;
  function reset(){
    ws=[
      rack(1,'Field research',
        page(1,'Project calendar','planner',{pinned:true}),
        page(2,'Coastal survey notes','notebook'),
        page(3,'Weather observations','weather'),
        page(4,'Tide tables · North Bay','tides'),
        page(5,'Expedition photos','gallery'),
        page(6,'Reading list','library',{groupId:8})),
      rack(2,'Trip planning',
        page(7,'Harbor map','atlas'),
        page(8,'Travel budget','sheets'),
        page(9,'Station timetable','rail')),
      rack(3,'Archive',
        page(10,'Survey index','archive'),page(11,'Previous routes','routes'))
    ];
    exercise='normal';calls=0;
  }
  reset();
  return {
    reset,
    prepare(mode,target) {
      calls=0;exercise=mode;
      if(mode==='change')ws.find(w=>w.id===target).tabs.push(page(99,'New field log','log'));
    },
    async read(){return structuredClone(ws)},
    async move(id,windowId,index) {
      await new Promise(resolve=>setTimeout(resolve,130));
      if (++calls===2 && exercise==='fail') throw Error('sample interruption');
      const source=ws.find(w=>w.tabs.some(t=>t.id===id));
      const [item]=source.tabs.splice(source.tabs.findIndex(t=>t.id===id),1);
      ws.find(w=>w.id===windowId).tabs.splice(index,0,item);
    }
  };
})();
