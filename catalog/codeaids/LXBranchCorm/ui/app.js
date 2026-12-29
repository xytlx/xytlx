'use strict'
const $=id=>document.getElementById(id)
const words={
 title:['Worktree planner','工作树规划'],
 jump:['Skip to task details','跳至任务详情'],
 sample:['Load sample','载入示例'],demo:['Sample data','示例数据'],personal:['Your inventory','自备清单'],
 start:['New plan','新建计划'],save:['Export plan','导出计划'],guide:['Quick guide','操作指南'],
 tasks:['Tasks','任务'],add:['Add task','添加任务'],inventory:['Repository','仓库清单'],edit:['Edit inventory','编辑清单'],
 used:['Existing worktrees','已有工作树'],map:['Worktree map','工作树布局'],from:['Base','基线'],to:['Branch','目标分支'],destination:['Destination','目标目录'],
 details:['Task details','任务详情'],create:['New branch','新建分支'],reuse:['Reuse branch','复用分支'],remove:['Remove','移除'],
 task:['Task name','任务名称'],base:['Base branch','基线分支'],branch:['New branch name','新分支名'],
 existing:['Existing branch','已有分支'],root:['Target root','目标根目录'],folder:['Folder name','目录名'],
 review:['Command review','命令复核'],arguments:['Arguments','参数表'],copy:['Copy','复制'],
 note:['Preview only. Check the disk and repository before running any command.','仅供预览。执行命令前请自行核对磁盘和仓库状态。'],
 cancel:['Cancel','取消'],close:['Close','关闭'],apply:['Use inventory','应用清单'],
 paste:['Run these read-only commands in your repository. Paste the full outputs below. Nothing is scanned or run here.','在仓库内自行运行以下只读命令，完整粘贴结果。本页不会扫描磁盘或执行命令。'],
 list:['Local branches · one short name per line','本地分支 · 每行一个短名'],
 worktrees:['Existing worktrees · keep blank lines between records','已有工作树 · 记录间保留空行'],
 occupied:['Other occupied paths · optional, one absolute path per line','其他已占用路径 · 可选，每行一个绝对路径'],
 step1:['The starting plan is a sample. Choose New plan, paste both Git outputs and add any occupied paths. Only supplied paths can be checked.','初始计划为示例。点击“新建计划”，粘贴两份 Git 输出，补充已占用的路径。只能检查已提供的路径。'],
 step2:['Name each task. Pick a local base and a new branch, or reuse a free local branch. Enter an absolute root such as F:/Build or /Volumes/SSD and one folder name.','为任务命名。选择本地基线和新分支，或复用空闲的本地分支。输入 F:/Build 或 /Volumes/SSD 这样的绝对根目录和单层目录名。'],
 step3:['Select any task to inspect its command. Resolve conflicts in the editor. Paths and names use conservative, case-insensitive checks. Shell syntax, network paths and traversal are blocked.','选择任务查看命令，在编辑区修复冲突。路径和名称按不区分大小写的保守规则比对，拦截命令语法、网络路径和越界路径。'],
 step4:['Export a JSON plan with your inventory, issues and both shell formats. Blocked rows have no command. Keep this file private. Reloading clears edits. Only the language choice is remembered.','导出 JSON，包含清单、冲突和两种命令格式。冲突项不生成命令。请妥善保管导出文件，刷新页面会丢失编辑内容。仅语言偏好会保存在本机。'],
 ready:['ready','项可复核'],blocked:['blocked','项冲突'],branches:['local branches','个本地分支'],trees:['worktrees','个工作树'],
 discard:['Replace the current edits? Export first if you need to keep them.','确定替换当前修改？如需保留，请先导出。'],
 deleteTask:['Remove this task from the plan? No files will be changed.','从计划移除此任务？磁盘文件不会变化。'],
 blank:['Untitled task','未命名任务'],choose:['Select branch','请选择分支'],unset:['Not set','未设置'],
 detached:['Detached HEAD','分离 HEAD'],bare:['Bare repository','裸仓库'],
 checking:['Checking inventory…','正在检查清单…'],copied:['Copied to clipboard.','已复制到剪贴板。'],
 manual:['Use Ctrl+C or ⌘C to copy the selection.','请按 Ctrl+C 或 ⌘C 复制选中内容。'],
 exported:['JSON download requested. Check your downloads.','已请求下载 JSON，请查看下载记录。'],
 snapshot:['User-supplied snapshot only. Check paths before use.','仅按所提供的清单预检，使用前请复核路径。'],
 command:['Command','命令'],option:['Option','选项'],target:['Destination','目标目录'],sourceRef:['Start point','起点'],
 pasteError:['Paste a single line that fits this field.','请粘贴单行内容，长度不能超出该字段上限。'],
 cap:['A plan can contain up to 100 tasks.','每份计划最多 100 项任务。']
}
const key='LXBranchCorm.language'
let lang='en'
try{if(localStorage.getItem(key)==='zh-CN')lang='zh-CN'}catch{}
const t=k=>words[k][lang==='zh-CN'?1:0]
const paths={
 help:'M12 22a10 10 0 1 1 0-20 10 10 0 0 1 0 20M9 9a3 3 0 1 1 5 2.2c-1 .8-2 1-2 2.8M12 17v.1',
 repo:'M5 20V5q0-2 2-2h12v15H7a2 2 0 0 0 0 4h12M9 7h6M9 11h3',
 plus:'M5 12h14M12 5v14',reset:'M4 10a8 8 0 1 1 1 7M4 4v6h6',
 save:'M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5',
 edit:'m4 16 12-12 4 4-12 12H4zM14 6l4 4',
 trash:'M3 6h18M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7m4-7v7',
 terminal:'m4 5 7 7-7 7M12 19h8',
 copy:'M8 8h12v13H8zM4 16V3h11',lock:'M5 10h14v11H5zM8 10V7a4 4 0 0 1 8 0v3',
 ok:'M12 22a10 10 0 1 1 0-20 10 10 0 0 1 0 20m-4-10 3 3 5-6',
 bad:'M12 3 2 21h20zM12 10v4m0 3v.1',
 branch:'M6 8v8m0 0c0-5 12-1 12-8M6 8a3 3 0 1 1 0-6 3 3 0 0 1 0 6m12 0a3 3 0 1 1 0-6 3 3 0 0 1 0 6M6 22a3 3 0 1 1 0-6 3 3 0 0 1 0 6',
 folder:'M2 6q0-2 2-2h5l3 3h8q2 0 2 2v9q0 2-2 2H4q-2 0-2-2zM3 10h18'
}
function el(tag,cls,text){
 const n=document.createElement(tag)
 if(cls)n.className=cls
 if(text!==undefined)n.textContent=text
 return n
}
function icon(name){
 const svg=document.createElementNS('http://www.w3.org/2000/svg','svg')
 const path=document.createElementNS(svg.namespaceURI,'path')
 for(const [k,v] of Object.entries({viewBox:'0 0 24 24','aria-hidden':'true',fill:name==='folder'?'#365697':'none',stroke:'currentColor','stroke-linejoin':'round','stroke-linecap':'round','stroke-width':1.8}))svg.setAttribute(k,v)
 path.setAttribute('d',paths[name])
 svg.append(path)
 return svg
}
function rail(curve){
 const wrapper=el('span','rail'),svg=icon('branch')
 svg.setAttribute('viewBox','0 0 100 32')
 svg.setAttribute('preserveAspectRatio','none')
 const route=svg.firstChild
 route.setAttribute('d',curve?'M1 25H22C43 25 40 7 62 7H97M1 25H70':'M2 16H96')
 if(!curve)route.setAttribute('stroke-dasharray','4 5')
 route.setAttribute('vector-effect','non-scaling-stroke')
 wrapper.append(svg)
 return wrapper
}
function sample(){
 return {branches:['main','develop','release/2.4','fix/session','docs/api'],
  worktrees:'worktree C:/Projects/Atlas\nHEAD '+'a'.repeat(40)+'\nbranch refs/heads/main\n\nworktree D:/Atlas/session\nHEAD '+'b'.repeat(40)+'\nbranch refs/heads/fix/session\n',
  occupied:[],tasks:[
   {name:'Search filters',mode:'new',base:'develop',branch:'feat/filters',root:'D:/Worktrees',folder:'atlas-filters'},
   {name:'Contrast audit',mode:'new',base:'main',branch:'fix/contrast',root:'F:/Reviews',folder:'contrast'},
   {name:'API reference',mode:'reuse',branch:'docs/api',root:'D:/Worktrees',folder:'api-docs'}
  ]}
}
let input=sample(),demo=true,dirty=false,index=0,shell='ps',plan,starting=false,timer
const press=(node,v)=>node.setAttribute('aria-pressed',String(v))
const num=i=>String(i+1).padStart(2,'0')
function notice(text){
 clearTimeout(timer)
 $('notice').textContent=text
 $('notice').hidden=false
 timer=setTimeout(()=>$('notice').hidden=true,3500)
}
function language(next){
 lang=next==='zh-CN'?next:'en'
 document.documentElement.lang=lang
 document.title='LXBranchCorm · '+t('title')
 press($('en'),lang==='en')
 press($('zh'),lang==='zh-CN')
 document.querySelectorAll('[data-t]').forEach(n=>n.textContent=t(n.dataset.t))
 document.querySelectorAll('[data-icon]').forEach(n=>n.replaceChildren(icon(n.dataset.icon),n.textContent))
 $('notice').hidden=true
 render(true)
}
function options(id,selected){
 const s=$(id)
 s.replaceChildren(new Option(t('choose'),''))
 if(selected&&!input.branches.includes(selected))s.add(new Option(selected,selected))
 for(const b of input.branches)s.add(new Option(b,b))
 s.value=selected||''
}
function editor(){
 const r=input.tasks[index],fresh=r.mode==='new'
 $('index').textContent=num(index)
 for(const k of ['name','root','folder','branch'])$(k).value=r[k]
 options('base',r.base)
 options('existing',fresh?'':r.branch)
 $('baseLabel').hidden=$('newLabel').hidden=!fresh
 $('reuseLabel').hidden=fresh
 press($('new'),fresh)
 press($('reuse'),!fresh)
 $('remove').disabled=input.tasks.length===1
}
function review(){
 const r=plan.rows[index]
 for(const k of ['ps','posix','argv'])press($(k),k===shell)
 const problem=$('problems'),cmd=$('cmd')
 problem.hidden=!!r.argv
 problem.replaceChildren(...r.issues.map(x=>el('div','',x.message+(x.detail?'  '+x.detail:''))))
 cmd.replaceChildren()
 $('copy').disabled=!r.argv
 if(!r.argv)return
 if(shell==='argv'){
   const table=el('table')
   const keys=r.mode==='new'?['command','option','branch','target','sourceRef']:['command','target','existing']
   const values=[r.argv.slice(0,3).join(' '),...r.argv.slice(3)]
   keys.forEach((key,i)=>{
     const row=table.insertRow(),head=el('th','',t(key))
     head.scope='row'
     row.append(head,el('td','',values[i]))
   })
   cmd.append(table)
 }else{
   const text=shell==='ps'?r.powershell:r.posix
   cmd.append(el('strong','','git worktree add'),text.slice(16))
 }
}
function render(full=false){
 plan=BranchCorm.plan(input,lang)
 if(full)editor()
 $('repo').textContent=plan.trees[0].path.split('/').filter(Boolean).pop()||'/'
 $('source').textContent=t(demo?'demo':'personal')
 $('source').className=demo?'':'personal'
 $('stats').textContent=input.branches.length+' '+t('branches')+'  ·  '+plan.trees.length+' '+t('trees')
 $('count').textContent=plan.rows.length
 $('trees').replaceChildren(...plan.trees.map(tree=>{
   const row=el('div','tree'),content=el('div','',tree.branch||t(tree.state))
   content.append(el('small','',tree.path))
   row.append(icon('branch'),content)
   return row
 }))
 const good=el('span','ok',plan.ready+' '+t('ready')),bad=el('span',plan.blocked?'bad':'muted',plan.blocked+' '+t('blocked'))
 good.prepend(icon('ok'));bad.prepend(icon('bad'))
 $('summary').replaceChildren(good,bad)
 for(const k of ['tasks','map'])$(k).replaceChildren()
 plan.rows.forEach((r,i)=>{
   const button=el('button'),name=el('span','taskName',r.name||t('blank'))
   name.append(el('small','',r.branch||t('unset')))
   const status=()=>{const n=el('span','symbol '+(r.argv?'ok':'bad'));n.append(icon(r.argv?'ok':'bad'));return n}
   button.append(el('span','seq',num(i)),name,status())
   const route=el('button','lanes route'),a=el('span'),b=el('span','segmentName'),c=el('span','folder')
   a.append(r.mode==='new'?r.base||t('unset'):t('reuse'),rail(r.mode==='new'))
   b.append(icon('branch'),r.branch||t('unset'),rail(false))
   c.append(icon('folder'),r.path||t('unset'),status())
   route.append(a,b,c)
   for(const [host,n] of [['tasks',button],['map',route]]){
     press(n,i===index)
     const parts=host==='tasks'?[num(i),r.name||t('blank'),r.branch||t('unset')]:[a.textContent,r.branch||t('unset'),r.path||t('unset')]
     n.setAttribute('aria-label',[...parts,t(r.argv?'ready':'blocked')].join(' · '))
     n.onclick=()=>{
       index=i
       render(true)
       $(host).children[i].focus({preventScroll:true})
       for(const id of ['map','tasks']){
         const parent=$(id),child=parent.children[i]
         const rect=child.getBoundingClientRect(),bounds=parent.getBoundingClientRect()
         if(rect.top<bounds.top||rect.bottom>bounds.bottom)parent.scrollTop+=rect.top-bounds.top-5
       }
     }
     $(host).append(n)
   }
 })
 review()
}
for(const id of ['en','zh'])$(id).onclick=()=>{
 language(id==='en'?'en':'zh-CN')
 try{localStorage.setItem(key,lang)}catch{}
}
window.addEventListener('storage',e=>{if(e.key===key)language(e.newValue)})
for(const k of ['name','branch','base','existing','folder','root'])$(k).oninput=()=>{
 input.tasks[index][k==='existing'?'branch':k]=$(k).value
 dirty=true
 render()
}
// Single-line controls silently strip newlines and truncate pastes by default.
for(const field of document.querySelectorAll('.fields input')){
 field.addEventListener('paste',event=>{
   const text=event.clipboardData.getData('text/plain')
   const length=field.value.length-(field.selectionEnd-field.selectionStart)+text.length
   if(/[\p{Cc}\p{Cf}\p{Cs}\p{Zl}\p{Zp}]/u.test(text)||length>field.maxLength){
     event.preventDefault()
     notice(t('pasteError'))
   }
 })
}
const drafts=new WeakMap()
for(const mode of ['new','reuse'])$(mode).onclick=()=>{
 const r=input.tasks[index]
 if(r.mode===mode)return
 const cache=drafts.get(r)||{}
 cache[r.mode]={branch:r.branch,base:r.base}
 drafts.set(r,cache)
 r.mode=mode
 r.branch=cache[mode]?.branch||''
 if(mode==='new')r.base=cache.new?.base||input.branches[0]
 else delete r.base
 dirty=true
 render(true)
}
for(const k of ['ps','posix','argv'])$(k).onclick=()=>{shell=k;review()}
function empty(branch,root=''){
 return {name:'',branch:'',mode:'new',base:branch,folder:'',root}
}
$('add').onclick=()=>{
 if(input.tasks.length>=100)return notice(t('cap'))
 const task=input.tasks[index]
 input.tasks.push(empty(task.base||input.branches[0],task.root))
 index=input.tasks.length-1
 dirty=true
 render(true)
 for(const id of ['map','tasks'])$(id).scrollTop=$(id).scrollHeight
 $('name').focus()
}
$('remove').onclick=()=>{
 if(input.tasks.length<2||!confirm(t('deleteTask')))return
 input.tasks.splice(index,1)
 index=Math.min(index,input.tasks.length-1)
 dirty=true
 render(true)
 $('name').focus()
}
$('sample').onclick=()=>{
 if(dirty&&!confirm(t('discard')))return
 input=sample();index=0;demo=true;dirty=false;shell='ps'
 render(true)
}
$('help').onclick=()=>$('guide').showModal()
$('close').onclick=()=>$('guide').close()
$('cancel').onclick=()=>$('input').close()
for(const id of ['start','inventory'])$(id).onclick=()=>{
 starting=id==='start'
 if(starting&&dirty&&!confirm(t('discard')))return
 $('inputTitle').textContent=t(starting?'start':'edit')
 $('problem').hidden=true
 for(const k of ['branches','worktrees','occupied'])$(k).value=starting?'':k==='worktrees'?input[k]:input[k].join('\n')
 $('input').showModal()
 $('branches').focus()
}
const lines=id=>$(id).value.split('\n').filter(s=>s!=='')
$('apply').onclick=async()=>{
 const button=$('apply')
 button.disabled=true
 button.textContent=t('checking')
 await new Promise(requestAnimationFrame)
 try{
   const branches=lines('branches')
   const next={branches,occupied:lines('occupied'),worktrees:$('worktrees').value,tasks:starting?[empty(branches[0])]:input.tasks}
   BranchCorm.plan(next,lang)
   if(!$('input').open)return
   if(starting){index=0;demo=false}
   else if(demo&&JSON.stringify([input.worktrees,input.branches,input.occupied])!==JSON.stringify([next.worktrees,next.branches,next.occupied]))demo=false
   dirty=true;input=next
   $('input').close()
   render(true)
   if(starting)$('name').focus()
 }catch(error){
   $('problem').textContent=error.message
   $('problem').hidden=false
 }finally{button.disabled=false;button.textContent=t('apply')}
}
$('copy').onclick=async()=>{
 const r=plan.rows[index]
 if(!r.argv)return
 const value=shell==='ps'?r.powershell:shell==='posix'?r.posix:JSON.stringify(r.argv)
 try{await navigator.clipboard.writeText(value);notice(t('copied'))}
 catch{
   const range=document.createRange()
   range.selectNodeContents($('cmd'))
   const selection=getSelection()
   selection.removeAllRanges();selection.addRange(range)
   notice(t('manual'))
 }
}
$('save').onclick=()=>{
 const file={language:lang,sample:demo,note:t('snapshot'),input,plan}
 const url=URL.createObjectURL(new Blob([JSON.stringify(file,null,2)+'\n'],{type:'application/json'}))
 const a=el('a')
 a.download='LXBranchCorm-plan.json';a.href=url;a.click()
 setTimeout(()=>URL.revokeObjectURL(url),30000)
 notice(t('exported'))
}
language(lang)
