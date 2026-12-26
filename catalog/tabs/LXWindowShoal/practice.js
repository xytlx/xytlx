'use strict';
// All records are local fixtures. No extension APIs and no navigation.
const Source = (() => {
  const samples = [
    ['Coastal Atlas','atlas',2,1,2,'pin'],
    ['Sound studio','sound',2,0,5,'play pin'],
    ['Trail sketches','trails',1,1,12,''],
    ['Studio calendar','calendar',3,0,18,'pin'],
    ['Night radio','radio',3,1,24,'mute'],
    ['Tide tables','tides',2,2,33,''],
    ['Observatory','orbit',1,0,48,'pin'],
    ['Reading room','read',3,2,67,''],
    ['Color samples','palette',1,2,81,''],
    ['路线图 · North Pier','routes',2,3,95,''],
    ['Weather forecast','weather',3,3,173,''],
    ['Field notes','notes',1,3,0,'']
  ];
  let current = 1;
  const records = samples.map(([title,host,windowId,index,minutes,state],i)=>({
    id:i+1,title,windowId,index,url:'https://'+host+'.example/',incognito:false,
    lastAccessed:Date.now()-minutes*60000,active:!minutes,
    pinned:state.includes('pin'),audible:state.includes('play'),mutedInfo:{muted:state.includes('mute')}
  }));
  return {
    practice:true,
    async load(){return {items:Shoal.snapshot(records,current),warning:''};},
    async jump(item) {
      current=item.win;
      for (const r of records) {
        if(r.windowId===current) r.active=r.id===item.id;
        if(r.id===item.id) r.lastAccessed=Date.now();
      }
      return 'switched';
    },
    cancel(){}
  };
})();
