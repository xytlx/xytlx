module.exports=()=>({
 title:'Port & rail', contexts:[
  {name:'Dock',owner:'Bay',terms:[{name:'Case',definition:'A crate',aliases:['Load']}]},
  {name:'Train',terms:[{name:'Cargo',definition:'One booking',aliases:['LOAD']}]}],
 contracts:[{name:'Dispatch',type:'ACL',from:'Dock',to:'Train',mappings:[{from:'Case',to:'Cargo',rule:'Group by booking'}]}]
})
