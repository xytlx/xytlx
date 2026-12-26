'use strict'
;(() => {
const $ = id => document.getElementById(id)
const storageKey = 'LXProfileReef.language'
let zh = false
try { zh = localStorage.getItem(storageKey) === 'zh-CN' } catch {}
const t = (en,cn) => zh ? cn : en
const paths = {
  help:'M9 9a3 3 0 1 1 4.5 2.6Q12 12.5 12 14m0 3v.2M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0',
  lock:'M5 10h14v11H5zM8 10V7a4 4 0 1 1 8 0v3m-4 4v3',
  shield:'M12 2 3 6v5q0 7 9 11 9-4 9-11V6zM8 12l3 3 5-6',
  file:'M5 2h9l5 5v15H5zM14 2v6h5M9 13h6m-6 4h4',
  up:'M12 16V3m-5 5 5-5 5 5M4 15v6h16v-6',
  add:'M12 5v14M5 12h14',
  down:'M12 3v13m-5-5 5 5 5-5M4 16v5h16v-5',
  compare:'M2 7h19l-4-4M22 17H3l4 4',
  clear:'M4 6h16M7 6l1 15h8l1-15M9 6V3h6v3m-5 4v7m4-7v7',
  x:'M6 6l12 12M6 18 18 6',
  check:'M5 12l4.5 4.5L19 7',
  ready:'M8 12l3 3 5-6M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0',
  wait:'M12 7v6m0 3v.2M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0',
  box:'M12 2 3 7v10l9 5 9-5V7zM3 7l9 5 9-5m-9 5v10',
  tune:'M3 7h5m4 0h9M3 17h11m4 0h3M12 7a2 2 0 1 1-4 0 2 2 0 1 1 4 0m6 10a2 2 0 1 1-4 0 2 2 0 1 1 4 0',
  skip:'M7 12h10M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0',
  code:'M7 6 1 12l6 6M17 6l6 6-6 6M14 4l-4 16',
  undo:'M3 5v6h6M3 11q5-8 13-5 6 2 5 10-1 4-5 5',
  arrow:'M5 12h14m-5-5 5 5-5 5'
}
const icon = name => '<svg class="ico" aria-hidden="true" viewBox="0 0 24 24"><path d="'+paths[name]+'"/></svg>'
const sampleA = `model = "gpt-5.4"
model_reasoning_effort = "high"
model_reasoning_summary = "auto"
model_verbosity = "medium"
hide_agent_reasoning = false
approval_policy = "on-request"
api_key = "example"
log_dir = "sample-data"

[tui]
animations = true
alternate_screen = "auto"

[projects."demo-reef"]
trust_level = "trusted"

[model_providers.example]
base_url = "https://example.invalid"

[mcp_servers.sample]
command = "illustration"`
const sampleB = `model = "gpt-5.5"
model_reasoning_effort = "medium"
model_verbosity = "medium"
hide_agent_reasoning = false
sandbox_mode = "read-only"
[tui]
animations = false
notifications = true

[projects."demo-shell"]
trust_level = "untrusted"`
let a, b, demo, view, choices, undo, page, busy, completed
function reset(withSample,pair=false) {
  demo=withSample
  a=withSample ? Reef.inspect(sampleA) : null
  b=pair ? Reef.inspect(sampleB) : null
  restart()
}
function restart() {
  choices={}
  undo=[]
  completed=false
  page=0
  view='portable'
}
function labels() {
  return {
    model:t('Model','默认模型'),review_model:t('Review model','审查模型'),
    model_reasoning_effort:t('Reasoning effort','推理强度'),
    plan_mode_reasoning_effort:t('Plan mode effort','规划模式推理强度'),
    model_reasoning_summary:t('Reasoning summary','推理摘要'),
    model_verbosity:t('Response detail','回答详略'),
    personality:t('Personality (legacy)','个性（旧版）'),
    hide_agent_reasoning:t('Hide reasoning','隐藏推理过程'),
    'tui.animations':t('Animations','终端动画'),
    'tui.notifications':t('Notifications','终端通知'),
    'tui.alternate_screen':t('Alternate screen','备用屏幕')
  }
}
function reasons() {
  return {
    value:[t('Unrecognized value','值不在允许范围'),t('Unknown model, type or option','模型、类型或选项未收录')],
    trust:[t('Project trust','项目信任'),t('Local project paths and trust decisions','本机项目路径和信任记录')],
    permission:[t('Permissions','权限策略'),t('Approvals, hooks or sandbox rules','审批、钩子或沙箱规则')],
    credential:[t('Credentials','凭据'),t('Keys, tokens or sign-in settings','密钥、令牌或登录设置')],
    path:[t('Local path','本机目录'),t('Machine-specific file locations','与本机相关的文件位置')],
    endpoint:[t('Provider or endpoint','服务商或端点'),t('Provider settings and network addresses','服务商设置与网络地址')],
    mcp:[t('MCP configuration','MCP 配置'),t('Server commands, connections or environment','服务命令、连接或环境变量')],
    other:[t('Outside the allowlist','不在白名单'),t('Other tables, custom keys or free text','其他配置表、自定义键或自由文本')]
  }
}
function message(src) {
  const m = {
    encoding:t('Choose a UTF-8 file.','请改选 UTF-8 文件。'),
    size:t('Choose a file up to 1 MiB.','请改选不超过 1 MiB 的文件。'),
    syntax:t('Check quotes, brackets and TOML syntax.','请检查引号、括号及 TOML 语法。'),
    duplicate:t('Check repeated keys and conflicting tables.','请检查重复键和冲突的表定义。'),
    complex:t('Too many entries or nesting levels. Try a smaller file.','条目过多或嵌套过深，请改用较小的文件。'),
    unsupported:t('Unsupported date, time or number. Check the format guide.','含不支持的日期、时间或数值，请查看格式帮助。'),
    read:t('Cannot read this file. Choose an accessible copy.','无法读取文件，请重新选择可读副本。')
  }
  return (src.line ? t('Line ','第 ')+src.line+t(' · ',' 行 · ') : '')+m[src.error]
}
function button(id,body,cls='text',attrs='') {
  return `<button id="${id}" class="${cls}" ${attrs}>${body}</button>`
}
const disabled = yes=> yes ? 'disabled' : ''
const pressed = yes=> 'aria-pressed="'+!!yes+'"'
const lines = n=> zh ? n+' 行' : n+(n===1?' line':' lines')
function source(side,src) {
  const isB = side==='B'
  const title = demo ? t('Sample ','样例 ')+side : t('Source ','来源 ')+side
  const sub = src ? (src.ok ? lines(src.lines)+' · '+src.items.length+t(' portable',' 项可迁移') : t('Check file','文件有误')) : t('No file selected','尚未选择文件')
  const open = isB ? (src?t('Replace B','替换来源 B'):t('Add comparison','添加对比文件')) :
    (demo || !src?t('Open TOML','打开 TOML'):t('Replace A','替换来源 A'))
  return `<div class="source">
    ${src ? `<div class="file"><span class="paper">${icon('file')}</span>
      <div><strong>${title}</strong><small>${sub}</small></div>
      ${isB?button('removeB',icon('x'),'text','aria-label="'+t('Remove B','移除来源 B')+'" '+disabled(busy)):''}</div>`:''}
    ${demo&&isB?'':button('load'+side,icon(isB&&!src?'add':'up')+open,isB?'outline full':'primary full',disabled(busy || (isB && !a)))}
  </div>`
}
function sources() {
  $('controls').innerHTML=`<div class="between"><h2>${t('Source files','源文件')}</h2>
    ${button('clear',icon('clear')+t('Clear','清空'),'text small',disabled(!a||busy))}</div>
    ${source('A',a)}
    <div class="rule"></div>
    <div class="caption">${t('Compare','对比')}<span>${t('Optional','可选')}</span></div>
    ${source('B',b)}
    ${demo&&!b?button('pair',icon('compare')+t('Compare samples','对比两份样例'),'outline full',disabled(busy)):''}
    ${!a?button('sample',icon('undo')+t('Load one sample','载入单份样例'),'text link full',disabled(busy)):''}
    ${demo?`<p class="hint">${t('Open your first file to replace the samples and compare your own settings.','打开第一份文件会移除样例，随后可添加另一份文件进行对比。')}</p>`:''}`
  $('note').innerHTML=`<strong>${icon('lock')}${t('Private by design','仅在本机处理')}</strong>
    <p>${t('No uploads or edits to your files. Only your language choice is saved.','不上传，不改写源文件。仅记住你选择的界面语言。')}</p>`
}
function ranges() {
  const xs=[]
  for (const [side,src] of [['A',a],['B',b]]) {
    for (const item of src?.excluded||[]) {
      const prev=xs.at(-1)
      if (prev && prev.side===side && prev.reason===item.reason && item.line===prev.end+1) prev.end=item.end
      else xs.push({...item,side})
    }
  }
  return xs
}
function excludedRows(xs) {
  if (!xs.length) return empty('shield',t('Nothing excluded','没有排除项'),t('All settings match the allowlist.','所有设置均符合白名单。'))
  const table=reasons()
  const count= Math.ceil(xs.length/30)
  return `<p class="callout">${icon('lock')}${t('Only line numbers and reasons are shown. Adjacent matches are grouped.','仅显示行号和原因。连续且原因相同的行合并显示。')}</p>
    <div class="excluded-list">${xs.slice(page*30,page*30+30).map(x=>`<div class="omit"><code>${x.side} · L${x.line}${x.end>x.line?'–'+x.end:''}</code>
      <div><strong>${table[x.reason][0]}</strong><small>${table[x.reason][1]}</small></div>${icon('skip')}</div>`).join('')}</div>
    ${count>1?`<div class="between pager">${button('prev',t('Previous','上一页'),'outline',disabled(!page))} ${page+1} / ${count} ${button('next',t('Next','下一页'),'outline',disabled(page===count-1))}</div>`:''}`
}
function empty(mark,title,body) {
  return `<div class="empty">${icon(mark)}<h2>${title}</h2><p>${body}</p></div>`
}
function row(r) {
  const {key,kind,left,right,pick} = r
  const name=labels()[key]
  const id=key.replace('.','-')
  const chosen=pick!=='skip'
  let control
  if (kind==='diff') {
    const option=(choice,text)=>button('choose-'+id+'-'+choice,text,'option',
      `data-key="${key}" data-choice="${choice}" ${pressed(pick===choice)} aria-label="${name} · ${text}"`)
    control=`<div class="options">${option('a','A · '+left.value)}${option('b','B · '+right.value)}${option('skip',t('Skip','跳过'))}</div>`
  } else {
    const ref=!b ? 'L'+left.line : kind==='same'?t('Same','相同'):kind==='a'?t('A only','仅 A'):t('B only','仅 B')
    control=`<span class="ref">${ref}</span><code class="val">${(left||right).value}</code>
      <input type="checkbox" id="include-${id}" data-key="${key}" aria-label="${t('Include ','保留 ')+name}" ${chosen?'checked':''}>`
  }
  return `<div class="row ${kind} ${!pick?'pending':''} ${chosen?'':'muted'}">
    <div class="field"><strong>${name}</strong><code>${key}</code></div>${control}</div>`
}
function portable(result) {
  if (!result.rows.length) return empty('skip',t('No portable settings','没有可迁移的偏好'),t('Review exclusions or open a different file.','请查看排除原因，或打开其他文件。'))
  const groups = [
    ['box',t('Model settings','模型设置'),result.rows.filter(x=>Reef.keys.indexOf(x.key)<5)],
    ['tune',t('Interaction','交互'),result.rows.filter(x=>Reef.keys.indexOf(x.key)>=5)]
  ]
  return groups.map(([mark,title,rows])=>rows.length?`<section class="group">
    <h2>${icon(mark)}${title}<span>${rows.length}</span></h2>${rows.map(row).join('')}</section>`:'').join('')
}
function review(r,xs,error) {
  let body
  if (busy) body=empty('file',t('Checking file…','正在检查文件…'),t('Reading on this device.','正在本机读取。'))
  else if (error) body=empty('wait',t('Cannot check source ','无法检查来源 ')+error[0],message(error[1])+' '+t('Replace or remove this source to continue.','请重新选择或移除此来源后继续。'))
  else if (!a) body=empty('up',t('Open a TOML file','打开 TOML 文件'),t('Choose a local copy of your Codex settings, or load the sample.','请选择本机 Codex 配置副本，或载入样例。'))
  else body=`<div class="tabs">
    ${button('portable',t('Portable','可迁移')+' <span>'+r.rows.length+'</span>','tab',pressed(view==='portable'))}
    ${button('excluded',t('Excluded','已排除')+' <span>'+xs.length+'</span>','tab',pressed(view==='excluded'))}
    ${undo.length?button('undo',icon('undo')+t('Undo','撤销'),'text small'):''}</div>
    ${view==='excluded'?excludedRows(xs):portable(r)}`
  $('review').innerHTML=`<div class="heading"><h1>${b?t('Compare preferences','对比偏好'):t('Preference review','偏好审阅')}</h1>
    ${demo?'<span class="tag">'+t('Sample data','样例数据')+'</span>':''}</div>
    <p class="intro">${b?t('Choose A, B or Skip for each difference. Uncheck anything else to omit it.','不同值可选 A、B 或跳过。取消勾选可略去其他项。'):t('Choose which Codex settings to take with you.','选择要迁移的 Codex 偏好设置。')}</p>${body}`
}
function output(r,xs,error) {
  const valid=!!a && !error && !busy
  const ready=valid && !!r.text
  const line=(good,label)=>`<li class="${good?'good':valid||error?'warning':''}">${icon(good?'ready':valid||error?'wait':'skip')}${label}</li>`
  const note=busy?t('Checking…','正在检查…'):error?t('Export blocked','已阻止导出'):!a?t('Waiting for a file','等待选择文件'):
    r.pending?t('Choices needed · ','待选择 · ')+r.pending:!r.chosen?t('Select at least one preference','请至少选择一项偏好'):t('Ready to export','可以导出')
  const code=ready?r.text.trimEnd().split('\n').map(l=>{
    const pos=l.indexOf(' = ')
    return pos<0?'<'+'b>'+l+'</b>':l.slice(0,pos)+' = <em>'+l.slice(pos+3)+'</em>'
  }).join('\n'):''
  $('export').innerHTML=`<div class="panel">
    <div class="between"><h2>${t('Export checks','导出检查')}</h2>${icon('shield')}</div>
    <ul>${line(valid,error?t('File check failed','文件检查失败'):valid?(b?t('Both files parsed','两份文件解析成功'):t('File parsed','文件解析成功')):t('Check file syntax','检查文件语法'))}
      ${line(valid,valid?t('Allowlist applied','已按白名单筛选'):t('Apply allowlist','按白名单筛选'))}
      ${line(ready,ready?r.chosen+t(' selected for export',' 项已选中'):note)}</ul>
    <div class="preview">
      <div>${icon('code')}preferences.toml</div>
      <pre id="code" ${ready?'':'class="placeholder"'}>${code||note}</pre>
    </div>
    ${button('save',icon('down')+t('Export TOML','导出 TOML'),'primary full',disabled(!ready))}
    <p class="info">${completed?t('Download requested. Check your browser downloads.','已请求下载，请查看浏览器下载记录。'):t('Saves a new file. Your original stays unchanged.','保存为新文件，原配置保持不变。')}</p></div>`
}
function guide() {
  $('guide').innerHTML=`<div class="between"><h2 id="guide-title">${t('Moving preferences','迁移偏好说明')}</h2>
    ${button('close',icon('x'),'text','aria-label="'+t('Close','关闭')+'"')}</div>
    <p>${t('Open a UTF-8 copy of your Codex TOML (up to 1 MiB). File names and excluded values stay hidden. Opening a real file clears the samples.','打开一份 UTF-8 编码的 Codex TOML 副本（至多 1 MiB）。文件名与排除值均隐藏，打开真实文件会清除样例。')}</p>
    <p>${t('Check the boxes to keep values. Add B to compare. Unique and matching values start checked. Differences need a choice. Changing sources resets selections. L means the original line number.','勾选需要的值，可添加来源 B 对照。单份独有及相同的值默认勾选，不同值需明确选择。更换来源会重置选择。L 代表原始行号。')}</p>
    <p>${t('Review the preview, then export a new snippet. Back up the destination and reconcile matching keys and tables manually. Never replace the whole configuration with this snippet.','核对预览后导出新片段。请先备份目标配置，手动核对同名键和表。请勿用片段覆盖整份配置。')}</p>
    <details><summary>${t('Allowed fields and limits','允许字段和限制')}</summary><p>${t('Only known model IDs and fixed values are included. Availability depends on the destination. Personality is a legacy setting. Named profiles, credentials, trust, paths, permissions, providers, MCP and comments are omitted.','仅保留收录的模型标识和固定值，可用性取决于目标环境。个性为旧版设置。命名配置、凭据、信任、路径、权限、服务商、MCP 和注释均不迁移。')}</p>
      <code>${Reef.keys.join(' · ')}</code><p>${t('A strict TOML subset is supported. Dates, times, excessive nesting, unreadable files and conflicting definitions block both sources. Clear to start again.','仅支持严格的 TOML 子集。日期、时间、过深嵌套、不可读文件或重复定义会阻止两份来源导出。可清空后重新开始。')}</p></details>`
}
function render() {
  const focused=document.activeElement.id
  document.documentElement.lang=zh?'zh-CN':'en'
  document.title='LXProfileReef · '+t('Codex preferences','Codex 偏好迁移')
  $('workspace').setAttribute('aria-busy',String(!!busy))
  $('offline').innerHTML=icon('shield')+t('Offline','离线运行')
  $('help').innerHTML=icon('help')+t('Guide','帮助')
  $('en').setAttribute('aria-pressed',String(!zh))
  $('zh').setAttribute('aria-pressed',String(zh))
  const r=Reef.merge(a,b,choices)
  const xs=ranges()
  const error=a&&!a.ok?['A',a]:b&&!b.ok?['B',b]:null
  sources()
  review(r,xs,error)
  output(r,xs,error)
  guide()
  $('status').textContent=busy?t('Reading…','正在读取…'):error?message(error[1]):completed?t('Download requested','已请求下载'):
    r.pending?t('Choices needed ','待选择 ')+r.pending:r.chosen+t(' selected',' 项已选中')
  if (focused && $(focused) && !$(focused).disabled) $(focused).focus({preventScroll:true})
}
async function load(side) {
  const input=$('file'+side)
  const file=input.files[0]
  input.value=''
  if (!file || busy) return
  busy=true
  restart()
  if (demo) { a=b=null; demo=false }
  if (side==='A') a=null
  else b=null
  render()
  let result
  try {
    result=file.size>Reef.limit?{ok:false,error:'size'}:Reef.decode(await file.arrayBuffer())
  } catch { result={ok:false,error:'read'} }
  if (side==='A') a=result
  else b=result
  busy=false
  if (result.ok && !result.items.length && !Reef.merge(a,b).rows.length && ranges().length) view='excluded'
  render()
  $('load'+side).focus({preventScroll:true})
}
function choose(key,value) {
  undo.push({...choices})
  if (undo.length>50) undo.shift()
  if (value) choices[key]=value
  else delete choices[key]
  completed=false
  render()
}
function save() {
  const {text}=Reef.merge(a,b,choices)
  if (!text || busy) return
  const link=document.createElement('a')
  link.href=URL.createObjectURL(new Blob([text],{type:'application/toml'}))
  link.download='preferences.toml'
  link.click()
  setTimeout(()=>URL.revokeObjectURL(link.href),3000)
  completed=true
  render()
}
for (const side of ['A','B']) $('file'+side).onchange=()=>load(side)
$('review').addEventListener('change',e=>{
  const box=e.target
  if (box.type==='checkbox') choose(box.dataset.key,box.checked?null:'skip')
})
document.addEventListener('click',e=>{
  const el=e.target.closest('button')
  if (!el || el.disabled) return
  if (el.dataset.choice) return choose(el.dataset.key,el.dataset.choice)
  const id=el.id
  switch (id) {
    case 'en': case 'zh':
      zh=id==='zh'
      try {localStorage.setItem(storageKey,zh?'zh-CN':'en')} catch {}
      break
    case 'help': return $('guide').showModal()
    case 'close': return $('guide').close()
    case 'loadA': case 'loadB': return $('file'+id.at(-1)).click()
    case 'pair': reset(true,true); break
    case 'sample': reset(true); break
    case 'clear': reset(false); break
    case 'removeB': b=null; restart(); break
    case 'portable': case 'excluded': view=id; break
    case 'undo': choices=undo.pop()||{};completed=false;break
    case 'next': page++; break
    case 'prev': page--; break
    case 'save': return save()
    default: return
  }
  render()
  if (['pair','sample','removeB','clear','undo'].includes(id) && !$(id)) ($('portable')||$('loadA')).focus({preventScroll:true})
  if (id==='prev'||id==='next') $('excluded').focus()
})
reset(true)
render()
})()
