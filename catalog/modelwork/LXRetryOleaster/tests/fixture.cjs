'use strict';
function policy() {
  return {timeoutMs:100, retries:2, backoffMs:10, mode:'exponential',
    rateLimitMs:30, budgetMs:1000, rules:{
      rate_limit:'retry', server:'retry', timeout:'retry', network:'retry',
      auth:'stop', invalid:'switch'
    }};
}
function sample(){
  const A=policy(), B=policy();
  B.retries=0;
  return {models:[
    {name:'一号',events:[{outcome:'rate_limit',ms:8,retryAfterMs:50},
      {outcome:'ok',ms:101},{outcome:'network',ms:4}]},
    {name:'备用',events:[{outcome:'ok',ms:12}]}
  ], A, B};
}
module.exports={sample};
