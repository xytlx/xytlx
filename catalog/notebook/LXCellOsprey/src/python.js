'use strict'
const {parser} = require('../vendor/python.cjs')

// Reads are collected before binding targets. Keep scope-dependent evidence
// visible as an approximation instead of treating a function as a recorded call.
function inspect(source) {
  const defs = new Set(), reads = new Set(), flags = new Set()
  const text = n => source.slice(n.from,n.to)
  function children(n) {
    const result=[]
    for(let k=n.firstChild;k;k=k.nextSibling) result.push(k)
    return result
  }
  function read(n, local) {
    const name=text(n)
    if (!local.has(name) && !defs.has(name)) reads.add(name)
  }
  function bind(n, local) {
    if(n.name==='VariableName') local.add(text(n))
    else if(n.name==='MemberExpression') {
      flags.add('mutation')
      visit(n,local)
      let root=n.firstChild
      while(root?.name==='MemberExpression') root=root.firstChild
      if(root?.name==='VariableName') local.add(text(root))
    } else if(n.name==='TypeDef') visit(n,local)
    else for(const k of children(n)) bind(k,local)
  }
  function visit(n, local) {
    if (n.type.isError) flags.add('syntax')
    const name=n.name
    if(name==='VariableName') {
      if(n.parent.name==='ArgList' && n.nextSibling?.name==='AssignOp') return
      return read(n,local)
    }
    const parts=children(n)
    if(name==='ImportStatement') {
      let binding
      for(const k of parts.slice(parts.findIndex(k=>k.name==='import')+1)) {
        if(k.name===',') {
          if(binding)local.add(binding)
          binding=undefined
        } else if(k.name==='VariableName' && (!binding || k.prevSibling?.name==='as')) binding=text(k)
        else if(k.name==='*') flags.add('dynamic')
      }
      if(binding)local.add(binding)
      return
    }
    if(name==='AssignStatement' || name==='UpdateStatement') {
      let last=parts.findLastIndex(k=>['AssignOp','UpdateOp'].includes(k.name))
      if(last<0) flags.add('scope')
      for(const k of parts.slice(name==='UpdateStatement'?0:last+1)) visit(k,local)
      for(const k of parts.slice(0,Math.max(0,last))) bind(k,local)
      return
    }
    if(name==='FunctionDefinition'||name==='ClassDefinition') {
      flags.add('scope')
      const sub=new Set(local)
      for(const k of parts) {
        if(k.name==='VariableName') {local.add(text(k)); sub.add(text(k))}
        else if(k.name==='ParamList') {
          for(const p of children(k)) {
            if(p.name==='VariableName' && ['(',',','*','**'].includes(p.prevSibling?.name)) sub.add(text(p))
            else visit(p,local)
          }
        } else visit(k,sub)
      }
      return
    }
    if(name.includes('Comprehension') || name==='ForStatement') {
      flags.add('scope')
      const loop=name==='ForStatement'?local:new Set(local)
      const f=parts.findIndex(k=>k.name==='for'), i=parts.findIndex(k=>k.name==='in')
      if(f>=0 && i>f && parts[i+1]) {
        visit(parts[i+1],local)
        parts.slice(f+1,i).forEach(k=>bind(k,loop))
        for(const k of [...parts.slice(0,f),...parts.slice(i+2)]) visit(k,loop)
        return
      }
    }
    if(['IfStatement','WhileStatement','TryStatement','WithStatement','LambdaExpression','MatchStatement'].includes(name)) flags.add('scope')
    if(['DeleteStatement','NamedExpression','GlobalStatement','NonlocalStatement'].includes(name)) flags.add('dynamic')
    if(name==='CallExpression') {
      const fn=text(n.firstChild).split('.').pop()
      if(/^(exec|eval|globals|locals|vars|getattr|setattr|__import__|run_cell|get_ipython|reload)$/.test(fn)) flags.add('dynamic')
      if(/^(open|read_.+|load\w*|fromfile|imread|read|connect|requests|getenv)$/.test(fn)) flags.add('external')
      if(/^(append|extend|update|pop|remove|insert|clear|sort|add|discard|setdefault|reverse)$/.test(fn)||/\binplace\s*=\s*True/.test(text(n))) {
        flags.add('mutation')
        parts.forEach(k=>visit(k,local))
        if(n.firstChild.name==='MemberExpression' && n.firstChild.firstChild.name==='VariableName') local.add(text(n.firstChild.firstChild))
        return
      }
    }
    parts.forEach(k=>visit(k,local))
  }
  if(/^\s*[%!]/m.test(source)) flags.add('dynamic')
  if(source.length>100000) flags.add('large')
  else {
    try {visit(parser.parse(source).topNode,defs)}
    catch {flags.add('syntax')}
  }
  return {defs:[...defs],reads:[...reads],flags:[...flags]}
}
module.exports={inspect}
