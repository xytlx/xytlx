'use strict'
function demo(engine){
 const query=(name,example)=>({name,in:'query',example})
 const operation=(operationId,...parameters)=>({operationId,parameters})
 const id={name:'id',in:'path',required:true,example:'M-07'}
 const scan=(band,passes)=>({...operation('scheduleScan',id,query('priority','normal')),
  requestBody:{content:{'application/json':{example:{band,passes,notify:false}}}}})
 const original={openapi:'3.1.0',info:{title:'Orbital Survey',version:'1.2'},paths:{
  '/missions':{get:operation('listMissions',query('limit',12))},
  '/missions/{id}':{get:operation('getMission',id)},
  '/missions/{id}/scans':{post:scan('green',1)},
  '/stations':{get:operation('listStations')},
  '/stations/{id}':{patch:operation('updateStation',id,query('active',false))},
  '/signals':{get:operation('listSignals')},
  '/signals/archive':{delete:operation('clearArchive')}
 }}
 const base=engine.review(original).collection
 base.info.name='Orbital Survey'
 base.item[2].request.body.raw=JSON.stringify({band:'infrared',passes:6,notify:true},null,2)
 const spec=structuredClone(original)
 spec.info.version='1.3'
 spec.paths['/missions'].get.parameters[0].example=25
 spec.paths['/missions/{id}/scans'].post=scan('blue',3)
 spec.paths['/missions/{id}/scans'].post.parameters[1].example='high'
 spec.paths['/missions/{id}/scans'].get=operation('listScans',id)
 spec.paths['/stations/{id}'].patch.parameters[1].example=true
 spec.paths['/signals/{id}']={get:operation('getSignal',id)}
 delete spec.paths['/signals/archive']
 return {spec,base}
}
if(typeof module!=='undefined')module.exports=demo
