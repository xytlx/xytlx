'use strict'
// Shared by the standalone CLI and the offline page.
const Bough = (() => {
  const caps = Object.freeze({roots:8, entries:5000, file:1048576, total:16777216, limit:33554432, depth:32})
  const encoder = new TextEncoder()
  const size = s => encoder.encode(s).length
  const compare = (a,b) => a < b ? -1 : a > b ? 1 : 0
  const signature = /(?:-----BEGIN [A-Z0-9 ]*PRIVATE KEY-----|(?:sk-|gh[pousr]_|github_pat_|glpat-|xox[baprs]-|AKIA|ASIA|AIza|npm_|rk_live_|sk_live_)[\w-]{16,}|eyJ[\w-]{6,}\.[\w-]{6,}\.[\w-]{6,})/i
  const assignment = /(?:password|passwd|(?:db|database|smtp|redis)[_-]?pass|passphrase|pwd|secret|secret[_-]?key|token|api[_-]?key|private[_-]?key|authorization|auth[_-]?key|access[_-]?key(?:[_-]?id)?|database_url|connectionstring)["']?\s*[:=]\s*["'`]?[^\s"'`,;}\]]+/i
  const privateValue = /(?:\b(?:Bearer|Basic)\s+[a-z0-9._+\/=-]{8,}|[a-z][\w+.-]{0,18}:\/\/[^\s\/@]+:[^\s\/@]+@|\b[a-z]:[\\/]|\\\\[^\\\s]+\\[^\\\s]+|(?:^|[\s"'=:(])\/(?:Users|home|root|private|var|tmp|etc|opt|mnt|Volumes|workspace|srv|usr|media|data|projects)\/[^\s]+)/i
  const sensitive = s => signature.test(s) || assignment.test(s) || privateValue.test(s)
  function validAlias(s) {
    return typeof s==='string' && /^[\p{L}\p{N}][\p{L}\p{N}._-]{0,31}$/u.test(s) && !sensitive(s)
  }
  const hidden = /^(?:node_modules|vendor|bower_components|jspm_packages|__pycache__|venv|env|site-packages|dist|build|target|coverage|out|packages-cache|deps)$/i
  const restricted = /(?:^|[._ -])(?:env|secrets?|credentials?|passwords?|passwd|tokens?|ssh_config|private|id_ed448|id_rsa|id_dsa|id_ecdsa|id_ed25519|(?:service[-_ ]?account|api[-_ ]?key|auth|keystore|kubeconfig|netrc|npmrc|pypirc|keychain|keyring|shadow|cookies?))(?:$|[._ -])|\.(?:pem|key|tfstate|p12|pfx|jks|asc|gpg|der|kdbx|ovpn|crt|cer|ppk|keystore)$/i
  const binary = /\.(?:png|jpe?g|gif|bmp|ico|webp|tiff?|avif|heic|mp[34]|mov|avi|wav|ogg|flac|webm|mkv|woff2?|otf|ttf|eot|pdf|zip|gz|bz2|br|tgz|xz|7z|rar|tar|jar|war|class|dll|exe|so|dylib|o|a|obj|wasm|pyc|bin|dmg|iso|sqlite3?|db|docx?|xlsx?|pptx?|parquet|lockb|psd|dat|pdb|lnk|url)$/i
  function safePath(path) {
    return typeof path==='string' && path.length<=1024 && !/[\\:\x00-\x1f\x7f-\x9f\u2028\u2029\u202a-\u202e\u2066-\u2069\ufffd]/u.test(path)
      && !sensitive(path) && path.split('/').every(p=>p && p!=='.' && p!=='..' && !/[. ]$/.test(p))
  }
  function exclude(path) {
    if(!safePath(path)) return 'unsafe'
    const pieces = path.split('/')
    if(pieces.length>caps.depth) return 'depth'
    for (const part of pieces) {
      if(restricted.test(part)) return 'sensitive'
      if(part.startsWith('.')) return 'hidden'
      if(hidden.test(part)) return 'dependency'
    }
    return binary.test(path) ? 'binary' : null
  }
  // Never request file contents for an excluded path. Collapse a blocked
  // directory before applying the entry limit, matching a pruned CLI walk.
  function browserEntries(sources) {
    if(sources.length>100000) throw Error('tooMany')
    const rows=new Map()
    let top
    for(const source of sources){
      const full=source.webkitRelativePath, cut=full.indexOf('/')
      const folder=full.slice(0,cut)
      if(cut<1||(top!==undefined&&top!==folder)||exclude(folder)) throw Error('blockedRoot')
      top=folder
      const rel=full.slice(cut+1)
      let reason=exclude(rel), path=rel
      if(reason){
        let end=rel.indexOf('/')
        while(end>0&&end<=1024){
          const part=rel.slice(0,end)
          const parent=exclude(part)
          if(parent){path=part;reason=parent;break}
          end=rel.indexOf('/',end+1)
        }
      }
      if(!rows.has(path)) rows.set(path,reason?{path,reason}:{path,source})
      if(rows.size>caps.entries) throw Error('tooMany')
    }
    return [...rows.values()].sort((a,b)=>compare(a.path,b.path))
  }
  function decode(data) {
    if(data.byteLength>caps.file) return {reason:'large'}
    let text
    try { text = new TextDecoder('utf-8',{fatal:true,ignoreBOM:true}).decode(data) }
    catch { return {reason:'binary'} }
    if(/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f-\x9f]/.test(text)) return {reason:'binary'}
    if(sensitive(text)) return {reason:'secret'}
    return {text,bytes:data.byteLength}
  }
  function delimiter(text,min) {
    let longest=min-1
    for(const m of text.matchAll(/`+/g)) longest=Math.max(longest,m[0].length)
    return '`'.repeat(longest+1)
  }
  // Inline code protects path punctuation. A separate LF before the closing
  // fence is always framing, even when the source already has a final LF.
  function frame(name,text) {
    const span=delimiter(name,1), fence=delimiter(text,3)
    return ['## '+span+' '+name+' '+span+'\n\n'+fence+'text\n','\n'+fence+'\n\n']
  }
  function pack(roots,limit) {
    if(!Number.isSafeInteger(limit)||limit<1||limit>caps.limit) throw RangeError('limit')
    const seen=new Set(), files=[], blocks=[]
    let bytes=0
    for(const {alias,files:entries} of roots) {
      if(!validAlias(alias)||seen.has(alias.toLowerCase())) throw Error('alias')
      seen.add(alias.toLowerCase())
      for(const f of [...entries].sort((a,b)=>compare(a.path,b.path))){
        const safe=safePath(f.path)
        const row={alias,path:safe?f.path:null,status:!safe?'unsafe':f.reason||exclude(f.path)}
        files.push(row)
        if(row.status) continue
        const [head,tail]=frame(alias+'/'+f.path,f.text)
        row.bytes=size(f.text)
        row.cost=size(head)+row.bytes+size(tail)
        if(!f.selected) row.status='unselected'
        else if(bytes+row.cost>limit) row.status='budget'
        else {
          row.status='included'
          row.offset=bytes+size(head)
          blocks.push(head,f.text,tail)
          bytes+=row.cost
        }
      }
    }
    return {markdown:blocks.join(''),index:{version:1,limit,bytes,files}}
  }
  return {caps,browserEntries,validAlias,safePath,exclude,compare,decode,pack}
})()
if (typeof module!=='undefined') module.exports=Bough
