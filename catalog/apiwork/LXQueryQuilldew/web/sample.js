'use strict';
const demo = (() => {
  const q=(name,type,fields={})=>({in:'query',name,schema:{type},...fields});
  const array=(name,example,style='form',explode=true)=>q(name,'array',{schema:{type:'array',items:{type:'string'}},example,style,explode});
  const ref=name=>({$ref:'#/components/parameters/'+name});
  const limit=q('limit','integer',{schema:{type:'integer',default:25}});
  const site=q('region','string',{required:true,examples:{
    Pacific:{$ref:'#/components/examples/Pacific'},Alpine:{value:'High Sierra'},Delta:{value:'River Delta'}
  }});
  const calendar=q('season','string',{schema:{type:'string',examples:['spring','summer','autumn','winter']}});
  return {openapi:'3.1.0',info:{title:'Field Atlas',version:'1.0.0'},
    components:{parameters:{Region:site,Limit:limit},examples:{Pacific:{value:'Pacific Coast'}}},
    paths:{
      '/v1/observations':{parameters:[ref('Region')],get:{parameters:[
        array('species',['wren','swift']),ref('Limit'),
        q('verified','boolean',{schema:{type:'boolean',default:true}}),
        q('filter','object',{style:'deepObject',explode:true,example:{min:2,max:8}}),
        array('fields',['date','site'],'pipeDelimited',false)
      ]},post:{parameters:[q('dryRun','boolean',{example:true})]}},
      '/v1/species':{get:{parameters:[q('name','string',{example:'Blue & gold'}),calendar,ref('Limit')]}},
      '/v1/habitats':{get:{parameters:[array('tags',['coast','inlet'],'spaceDelimited',false),ref('Limit')]}},
      '/v1/surveys/{id}':{patch:{parameters:[q('revision','integer',{required:true,example:3})]}},
      '/v1/regions':{get:{parameters:[calendar,ref('Limit')]}},
      '/v1/status':{get:{}}
    }};
})();
