'use strict';
const {chromium}=require('playwright');

const core=require('../adapter/core.cjs');
const fs=require('node:fs');
const {pathToFileURL}=require('node:url');
const path=require('node:path');
(async()=>{
 const channel=process.argv[2];
 const b=await chromium.launch({channel,headless:true,timeout:90000});
 const dir=fs.mkdtempSync(path.join(require('node:os').tmpdir(),'print geometry '));
 try {
   const p=await b.newPage({offline:true});
   for(const paper of ['A4','Letter'])for(const size of [9,10,11,12,13,14]){
     const j=core.paginate({files:[
       {name:'长'.repeat(245)+'.txt',text:'A'.repeat(5000)+'\n'+'座標测点'.repeat(100)+'\n'+'👩‍💻'.repeat(165)+'\n'+'e\u0301'.repeat(128),start:10000000},
       {name:'another.txt',text:'test\n'.repeat(12)}
     ],header:'知'.repeat(80),numbers:true,separate:false,size,paper});
     const dest=path.join(dir,'页边界 '+channel+'.html');
     fs.writeFileSync(dest,core.html(j));await p.goto(pathToFileURL(dest).href);
     const issues=await p.evaluate(()=>{
       const errors=[];
       for(const sheet of document.querySelectorAll('article')){
         for(const a of sheet.querySelectorAll('code,.gutter')){
           if(a.scrollWidth-a.clientWidth>1)errors.push([a.className,a.innerText.slice(0,8),a.scrollWidth-a.clientWidth]);
         }
         const rows=sheet.querySelectorAll('.printrow');
         if(rows[rows.length-1].getBoundingClientRect().bottom>sheet.querySelector('.paperfoot').getBoundingClientRect().top)errors.push('vertical overflow');
       }
       return errors;
     });
     const pdf=await p.pdf({preferCSSPageSize:true});
     const num=(pdf.toString('latin1').match(/\/Type\s*\/Page\b/g)||[]).length;
     console.log(channel,paper,size,j.pages.length,num,issues.length,JSON.stringify(issues.slice(0,2)));
     if(issues.length||num!==j.pages.length)process.exitCode=1;
   }
 }finally{await b.close();fs.rmSync(dir,{recursive:true,force:true});}
})();
