'use strict'
const Citrine = (() => {
  const validLang = value => value === 'zh-CN' ? value : 'en'
  const record = x => x && typeof x === 'object' && !Array.isArray(x)
  const check = ok => { if (!ok) throw Error('invalid') }
  const contents = cell => Array.isArray(cell.source) ? cell.source.join('') : cell.source
  const supported = ['code','markdown','raw']
  function checkText(cell) {
    check(record(cell) && supported.includes(cell.cell_type))
    check(typeof cell.source === 'string' || (Array.isArray(cell.source) && cell.source.every(s=>typeof s==='string')))
  }
  function readBook(text) {
    const book = JSON.parse(text.replace(/^\uFEFF/,''), (_,v) => {
      if(typeof v === 'number') check(Number.isFinite(v) && (!Number.isInteger(v) || Number.isSafeInteger(v)))
      return v
    })
    check(record(book) && book.nbformat===4 && Number.isInteger(book.nbformat_minor) && book.nbformat_minor>=0)
    check(record(book.metadata) && Array.isArray(book.cells))
    const ids = new Set()
    for (const cell of book.cells) {
      checkText(cell)
      check(record(cell.metadata))
      if (book.nbformat_minor>=5 || cell.id!==undefined) {
        check(typeof cell.id==='string' && /^[\w-]{1,64}$/.test(cell.id) && !ids.has(cell.id))
        ids.add(cell.id)
      }
      if(cell.cell_type==='code'){
        check(Array.isArray(cell.outputs) && (cell.execution_count===null || Number.isSafeInteger(cell.execution_count)))
      }
    }
    return book
  }
  function clean(cell) {
    checkText(cell)
    const data = {cell_type:cell.cell_type, source:contents(cell), metadata:{}}
    if (cell.cell_type==='code') Object.assign(data,{outputs:[],execution_count:null})
    return data
  }
  function plan(draft, indices, at, length) {
    check(Number.isInteger(at) && at>=0 && at<=length)
    check(Array.isArray(indices) && indices.length>0 && new Set(indices).size===indices.length)
    check(indices.every(i=>Number.isInteger(i) && i>=0 && i<draft.length))
    const cells = [...indices].sort((a,b)=>a-b).map(i=>clean(draft[i]))
    return {at,cells}
  }
  function insert(book, preview) {
    const cells = book.cells.slice()
    check(Number.isInteger(preview.at) && preview.at>=0 && preview.at<=cells.length)
    const ids = new Set(cells.map(c=>c.id))
    let n=1
    const fresh=preview.cells.map(cell=>{
      const copy=clean(cell)
      if(book.nbformat_minor>=5) {
        do { copy.id='draft-'+n++ } while(ids.has(copy.id))
        ids.add(copy.id)
      }
      return copy
    })
    cells.splice(preview.at,0,...fresh)
    return {...book,cells}
  }
  const standalone = cells => insert({cells:[],metadata:{},nbformat:4,nbformat_minor:5},{at:0,cells})
  return {readBook, clean, insert, standalone, contents, plan, validLang}
})()
if(typeof module!=='undefined') module.exports=Citrine
