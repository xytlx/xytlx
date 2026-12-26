'use strict';
// Optional local preflight. Only inspects names and filesystem metadata.
const fs=require('node:fs'), path=require('node:path'), {safe,validate}=require('./src/core.js');
function check(root){
  if(!root) throw Error('folder');
  root=path.resolve(root);
  const files=[];
  function inspect(target){
    const stat=fs.lstatSync(target);
    if(stat.isSymbolicLink() || (!stat.isDirectory() && (!stat.isFile() || stat.nlink!==1))) throw Error('link');
    return stat;
  }
  for(let dir=root;;dir=path.dirname(dir)){
    if(!inspect(dir).isDirectory()) throw Error('folder');
    if(dir===path.dirname(dir)) break;
  }
  function visit(dir){
    for(const name of fs.readdirSync(dir)){
      const full=path.join(dir,name);
      const rel=safe(path.relative(root,full).split(path.sep).join('/'));
      const stat=inspect(full);
      if(stat.isDirectory()) visit(full);
      else files.push({path:rel,size:stat.size});
      if(files.length>2000) throw Error('limit');
    }
  }
  safe(path.basename(root));
  visit(root);
  validate(files);
  return files.length;
}
module.exports=check;
if(require.main===module){
  const zh=process.argv[3]==='zh-CN';
  try{
    const count=check(process.argv[2]);
    console.log(zh?'预检通过，文件数 '+count:'Preflight passed, files '+count);
  } catch {
    console.error(zh?'预检失败。请核对目录、链接、私密项、权限及大小。':'Preflight failed. Check the folder, links, private paths, permissions and size.');
    process.exitCode=1;
  }
}
