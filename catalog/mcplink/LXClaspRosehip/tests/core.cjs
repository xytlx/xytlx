'use strict'
const {test} = require('node:test')
const assert = require('node:assert/strict')
const {validate, decide, sample, unpack, issue, allowed} = require('../adapter/core.cjs')

const params = () => ({
  message:'Choose a theme', requestedSchema:{type:'object',properties:{
    theme:{type:'string',enum:['Dark','Light']}, size:{type:'number',minimum:-1,maximum:24},
    color:{type:'string',maxLength:12}, bold:{type:'boolean'}
  }, required:['theme','bold']}
})
test('own form round trips, including zero, false and an omitted field', () => {
  const p=validate(params())
  assert.equal(p.mode,'form')
  const content={theme:'Light',bold:false,size:0}
  assert.deepEqual(decide(p,{action:'accept',content}),{action:'accept',content})
  assert.deepEqual(unpack({jsonrpc:'2.0',method:'elicitation/create',id:1,params:p}),p)
  assert.deepEqual(unpack(p),p)
  for(const lang of ['en','zh-CN']) assert.equal(validate(sample(lang)).mode,'form')
  assert.ok(allowed('青绿'))
})
test('negative decisions carry no answers, malformed acceptance fails closed',()=>{
  const p=params()
  for(const action of ['decline','cancel']){
    assert.deepEqual(decide(p,{action}),{action})
    assert.throws(()=>decide(p,{action,content:{theme:'Dark'}}))
  }
  for(const content of [null,[],{}, {theme:'Dark'}, {theme:'dark',bold:true},
    ...[{bold:'false'},{size:25},{size:Infinity},{other:1},{color:'blue blue blue'}].map(x=>({theme:'Dark',bold:true,...x}))])
    assert.throws(()=>decide(p,{action:'accept',content}))
  for(const a of [null,'accept',{action:'ok'},{action:'accept'},{action:'cancel',extra:true}]) assert.throws(()=>decide(p,a))
})
test('reject sensitive prompts, unsafe keys, values and executable or oversized input',()=>{
  for(const message of ['password','Email','地址','姓名','https://test.invalid','test.invalid','API key','ToKEn','private code','123456789','<img>','a'.repeat(200),'card number','CardNumber','card-number','cards number','payment','@','住址','链接','身份证','个人资料','accessToken','your full name','电话']){
    assert.throws(()=>validate({...params(),message}))
    assert.throws(()=>decide(params(),{action:'accept',content:{theme:'Light',bold:true,color:message}}))
  }
  for(const key of ['__proto__','constructor','prototype','name','email','password','URL','apiKey','a.b','x', 'toString']){
    const p=params();p.requestedSchema.properties={...p.requestedSchema.properties,[key]:{type:'string'}}
    assert.throws(()=>validate(p))
  }
})
test('flat subset, bounded values, no URL mode, no unknown schema keys',()=>{
  for(const x of [{type:'object'},{type:'string',format:'uri'},{type:'number',minimum:9,maximum:2},
    {type:'string',enum:['Blue','Blue']},{type:'string',enum:['Green','PIN']},
    {type:'boolean',default:true},{type:'string',minLength:-1},{type:'number',title:'real name'}]){
    const p=params();p.requestedSchema.properties.style=x;assert.throws(()=>validate(p))
  }
  for(const change of [{mode:'url'},{url:'abc'},{message:' '},{requestedSchema:{}},{mode:null}])
    assert.throws(()=>validate({...params(),...change}))
  for(const required of [['missing'],['theme','theme'],null]){
    const p=params();p.requestedSchema.required=required;assert.throws(()=>validate(p))
  }
  assert.match(issue('required','zh-CN'),/必填/)
})
