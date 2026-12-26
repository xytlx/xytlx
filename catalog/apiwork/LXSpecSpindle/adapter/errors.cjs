'use strict'
function message(code,lang){
 const errors={
  JSON:['Invalid JSON. Check commas, quotes and brackets.','JSON 无效，请检查逗号、引号和括号。'],
  SPEC:['Check paths, operations and parameter arrays in the specification.','请检查规范中的路径、操作与参数数组。'],
  VERSION:['Use an OpenAPI 3.0.x or 3.1.x JSON document with paths.','请使用含 paths 的 OpenAPI 3.0.x 或 3.1.x JSON。'],
  BASE:['Check collection items, unique enabled parameters and raw JSON bodies.','请检查集合条目、参数名唯一性及启用状态和 raw JSON 请求体。'],
  PLAN:['Invalid plan. Check the routes and choices against this comparison.','合并方案无效，请核对本次比较的路径和策略。'],
  UNSAFE:['Remove unsafe or empty identifiers and template expressions.','请去除不安全或空白标识符及模板表达式。'],
  MEDIA:['Only application/json and application/*+json bodies are supported.','请求体只支持 application/json 和 application/*+json。'],
  PATH:['Use /paths with {name} variables and separate query parameters.','请使用 / 开头的路径和 {name} 变量，查询参数须单独定义。'],
  POINTER:['Check the local JSON pointer and its ~0 and ~1 escapes.','请检查本地 JSON 指针和 ~0、~1 转义。'],
  EXTERNAL:['External references are blocked. Inline the referenced data.','已拒绝外部引用，请把引用内容放入本地规范。'],
  CYCLE:['Circular reference. Break the loop before importing.','发现循环引用，请解除循环后再导入。'],
  LIMIT:['Reduce the size or complexity. Limit 8 MiB per file and 1,000 operations.','请减小文件或降低复杂度。每份文件上限 8 MiB，最多 1,000 个操作。'],
  CONFLICT:['Resolve conflicts or use --hold-conflicts to skip ambiguous imports.','请解决冲突或用 --hold-conflicts 跳过歧义导入。'],
  ARGS:['Invalid arguments. See --help.','参数无效，请查看 --help。'],
  WRITE:['Cannot create output. Choose a new writable file.','无法创建输出，请换用可写的新文件名。'],
  READ:['Cannot read file. Choose a local UTF-8 JSON file.','无法读取，请选择本地 UTF-8 JSON 文件。']
 }
 return (Object.hasOwn(errors,code)?errors[code]:errors.SPEC)[lang==='zh-CN'?1:0]
}
if(typeof module!=='undefined')module.exports=message
