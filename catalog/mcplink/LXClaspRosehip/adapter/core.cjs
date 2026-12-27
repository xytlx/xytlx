'use strict'

// Shared by the offline editor, command line and stdio server.
const Core = (() => {
  const words = {
    en: 'choose pick select set adjust use show hide include add enable display prefer make style the a an for of in on your this how many what which would you like do should be is and or to with without options preferences settings preference option look view list reading print book report summary notes note article cards page pages heading headings header footer columns column rows row layout theme mode color colors colour accent palette size width height zoom scale margin margins line spacing space gap density padding order sort direction font text title caption labels label weight type format preview output lines items item count limit results details detail level depth length units unit pattern highlight background border grid shadow icons icon image images cover covers thumbnail thumbnails illustration illustrations pageSize numbers number bold italic rounded wrap contrast alignment align orientation numbering compact comfortable cozy roomy normal narrow wide default standard small medium large light dark auto warm cool system modern classic plain simple clean minimal detailed short long brief full high low soft neutral serif sans mono regular left right center top bottom horizontal vertical portrait landscape first last ascending descending nameplate alphabetic newest oldest custom yes no true false off none all blue red rose plum violet purple green teal orange yellow cyan navy mint olive pink coral brown white black gray grey amber ochre lilac lavender ivory cream sand paper ink stone sky ocean forest sage slate indigo berry peach gold silver charcoal cherry moss grape dusk dawn spring autumn summer winter bright muted pastel vivid solid striped dotted thin thick smooth sharp square round dense spacious quiet clear basic narrowest serifed groups group section sections charts chart table tables checklist index guide document readingList recipe recipes slides slide poster gallery photos photo collection notebook paragraphs paragraph lines radius corners divider dividers date time day night styleTheme rowCount accentColor showIcons showNumbers includeCover pageCount fontSize lineHeight showLabels displayMode maxItems showDetails textSize includeImages backgroundColor',
    'zh-CN':'请 选择 设置 选用 使用 调整 是否 显示 隐藏 添加 启用 包含 为 的 与 或 在 要 你 希望 如何 几个 多少 栏 颜色 主题 样式 配色 强调色 主色 字体 字号 文字 文本 标题 字重 字形 衬线 无衬线 等宽 常规 粗体 加粗 斜体 阅读 书单 清单 书目 列表 图表 表格 版式 布局 视图 模式 报告 摘要 预览 封面 插图 缩略图 图片 图标 标签 编号 页码 页脚 页眉 页面 页数 页 行数 行 列数 列 数量 条目 项目 每页 每行 最大 最小 格式 偏好 选项 输出 设置 笔记 卡片 尺寸 大小 间距 行距 边距 密度 宽度 高度 对比度 方向 排序 对齐 圆角 自动 深色 浅色 明亮 暗色 简约 默认 经典 现代 柔和 紧凑 宽松 舒适 标准 短 长 简短 详细 完整 细节 横向 纵向 左 中 右 居中 小 大 特大 高 低 开 关 是 否 无 全部 蓝 红 绿 黄 橙 紫 灰 黑 白 青 粉 蓝色 红色 绿色 黄色 橙色 紫色 灰色 黑色 白色 青色 粉色 青绿 青绿色 玫瑰红 玫红 珊瑚红 海蓝 天蓝 深蓝 墨绿 薄荷绿 橄榄绿 琥珀 米色 米白 象牙白 暖色 冷色 晨光 暮色 森林 海洋 纸张 墨色 简洁 文档 背景 海报 幻灯片 相册 图集 示例 章节 段落 分组 分隔线 边框 网格'
  }
  const lexicon = new Set(Object.values(words).join(' ').toLowerCase().split(' '))
  const keyPattern = '^[A-Za-z][A-Za-z_]{0,31}$'
  const bounded = (s,n) => typeof s === 'string' && !!s.trim() && s.length <= n
  function allowed(s){
    if(!bounded(s,96) || !/^[a-zA-Z\u4e00-\u9fff ,?!，。？！_-]+$/.test(s)) return false
    const tokens = s.replace(/([a-z])([A-Z])/g,'$1 $2').toLowerCase().match(/[a-z]+|[\u4e00-\u9fff]+/g)
    return !!tokens && !/cards?numbers?/.test(tokens.join("")) && tokens.every(word=>{
      if(lexicon.has(word)) return true
      if(/^[a-z]/.test(word)) return false
      const ends = new Set([0])
      for(const i of ends) for(let j=i+1;j<=Math.min(word.length,i+6);j++)
        if(lexicon.has(word.slice(i,j))) ends.add(j)
      return ends.has(word.length)
    })
  }
  const errors = {
    schema:['Use a flat form with 1–8 supported fields. Check the JSON structure.','请使用含 1–8 个受支持字段的扁平表单，检查 JSON 结构。'],
    words:['Use only words in the preference glossary. Avoid personal or secret data.','仅可使用偏好词表中的词，请勿填写个人信息或机密。'],
    key:['Use a unique glossary key such as theme or fontSize (1–32 letters or underscores).','请用词表内的唯一键名，如 theme 或 fontSize（1–32 位字母或下划线）。'],
    choices:['Enter 2–8 distinct glossary choices separated by commas, up to 24 characters each.','请用逗号分开 2–8 个不同的词表选项，每项最多 24 个字符。'],
    bounds:['Check the minimum and maximum. Use numbers from −1000 to 1000.','请核对最小值和最大值，范围为 −1000 至 1000。'],
    required:['Complete all required fields before accepting.','同意前请填写所有必填项。'],
    answer:['Check the answer type, length and allowed choices.','请核对答复类型、长度和允许的选项。'],
    reply:['Provide a valid decision. Only accept can include answers.','请提供有效决定，仅同意时可以附带答复。'],
    json:['Use a form request or its params in valid JSON (64 KiB maximum).','请使用有效的表单请求 JSON 或其 params，最大 64 KiB。'],
    capability:['No form support. Use check_form and preview the request in the offline editor.','客户端不支持表单。请用 check_form 检查，并在离线编辑器预演。'],
    remote:['The client returned an error. Check form support and retry.','客户端返回错误，请检查表单能力并重试。'],
    busy:['Eight requests are pending. Finish one before retrying.','已有 8 个请求等待答复，请先完成其中一项。'],
    timeout:['No reply in time. Request again if needed.','等待答复超时，必要时请重新发起。']
  }
  function issue(code,lang){
    return (errors[code]||errors.schema)[lang==='zh-CN'?1:0]
  }
  function check(ok,code='schema',field){
    if(!ok) throw Object.assign(new Error(code),{code,field})
  }
  const object = v => v!==null && typeof v==='object' && !Array.isArray(v) && [null,Object.prototype].includes(Object.getPrototypeOf(v))
  const exact = (v,keys) => object(v) && Object.keys(v).every(k=>keys.includes(k))
  const num = n => Number.isFinite(n) && Math.abs(n)<=1000
  const validKey = k => new RegExp(keyPattern).test(k) && allowed(k) && !Object.hasOwn(Object.prototype,k)
  function validate(p){
    check(exact(p,['mode','message','requestedSchema']) && (!Object.hasOwn(p,'mode')||p.mode==='form'))
    check(allowed(p.message),'words','message')
    const s=p.requestedSchema
    check(exact(s,['type','properties','required']) && s.type==='object' && object(s.properties))
    const entries=Object.entries(s.properties)
    check(entries.length>0 && entries.length<=8)
    const required=s.required===undefined?[]:s.required
    check(Array.isArray(required) && required.length<=8 && new Set(required).size===required.length &&
      required.every(k=>typeof k==='string' && Object.hasOwn(s.properties,k)))
    for(const [key,f] of entries){
      check(validKey(key),'key',key)
      check(object(f) && ['string','number','boolean'].includes(f.type),'schema',key)
      if('title' in f) check(bounded(f.title,40)&&allowed(f.title),'words',key)
      const extra=f.type==='number'?['minimum','maximum']:f.type==='boolean'?[]:
        'enum' in f?['enum']:['minLength','maxLength']
      check(exact(f,['type','title',...extra]),'schema',key)
      if(f.type==='number'){
        const lo='minimum' in f?f.minimum:-1000, hi='maximum' in f?f.maximum:1000
        check(num(lo)&&num(hi)&&lo<=hi,'bounds',key)
      }else if('enum' in f){
        const a=f.enum
        check(Array.isArray(a)&&a.length>=2&&a.length<=8&&new Set(a).size===a.length&&
          a.every(x=>bounded(x,24)&&allowed(x)&&x===x.trim()&&!/[,，]/.test(x)),'choices',key)
      }else if(f.type==='string'){
        const lo='minLength' in f?f.minLength:1, hi='maxLength' in f?f.maxLength:48
        check(Number.isInteger(lo)&&Number.isInteger(hi)&&lo>=1&&lo<=hi&&hi<=48,'answer',key)
      }
    }
    return {mode:'form',message:p.message,requestedSchema:s}
  }
  function unpack(v){
    if(object(v)&&'method' in v){
      check(v.jsonrpc==='2.0' && v.method==='elicitation/create' &&
        (Number.isSafeInteger(v.id)||bounded(v.id,128)) && exact(v,['jsonrpc','id','method','params']),'json')
      v=v.params
    }
    return validate(v)
  }
  function decide(p,r){
    const s=validate(p).requestedSchema
    check(exact(r,['action','content','_meta'])&&['accept','decline','cancel'].includes(r.action),'reply')
    if(r.action!=='accept'){
      check(!('content' in r),'reply')
      return {action:r.action}
    }
    const c=r.content
    check(exact(c,Object.keys(s.properties)),'reply')
    for(const k of s.required||[]) check(Object.hasOwn(c,k),'required',k)
    for(const [k,v] of Object.entries(c)){
      const f=s.properties[k]
      if(f.type==='number') check(num(v)&&v>=(f.minimum??-1000)&&v<=(f.maximum??1000),'bounds',k)
      else if(f.type==='boolean') check(typeof v==='boolean','answer',k)
      else if(f.enum) check(f.enum.includes(v),'answer',k)
      else {
        check(allowed(v),'words',k)
        check(v.length>=(f.minLength??1)&&v.length<=(f.maxLength??48),'answer',k)
      }
    }
    return {action:'accept',content:c}
  }
  function sample(lang='en'){
    const zh=lang==='zh-CN'
    return {mode:'form',message:zh?'选择书单样式':'Style your reading list',requestedSchema:{
      type:'object',properties:{
        layout:{type:'string',title:zh?'页面布局':'Page layout',enum:zh?['列表','卡片','网格']:['List','Cards','Grid']},
        accent:{type:'string',title:zh?'强调色':'Accent color',maxLength:24},
        columns:{type:'number',title:zh?'列数':'Columns',minimum:1,maximum:6},
        cover:{type:'boolean',title:zh?'显示封面':'Show covers'}
      },required:['layout','columns']
    }}
  }
  return {allowed,validate,unpack,decide,issue,sample,words,validKey,keyPattern,object,exact}
})()
if(typeof module!=='undefined') module.exports=Core
