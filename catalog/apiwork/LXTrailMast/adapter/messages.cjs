'use strict'
const notices = {
  secret:['Possible plaintext credential. Remove secrets or use <<VARIABLE>> placeholders.','发现疑似明文凭据。请移除秘密或使用 <<VARIABLE>> 占位符。'],
  missing:['Missing part. Include index.json and every request.','缺少分件。请选入 index.json 和全部请求。'],
  extra:['Unexpected file. Use only the index and its request files.','存在额外文件。请只选择索引及其引用的请求。'],
  index:['Invalid or altered index. Restore the original index.json.','索引无效或已更改。请恢复原始 index.json。'],
  path:['Unsafe or duplicate path. Use the original names in a local folder.','路径不安全或重复。请在本机目录中使用原文件名。'],
  link:['File links are blocked. Use regular files and folders only.','不允许链接。请使用普通文件和目录。'],
  json:['Invalid UTF-8 JSON or duplicate keys. Check the source.','UTF-8 JSON 无效或存在重复键。请检查源文件。'],
  shape:['Expected a collection with name and requests. Each request needs a name and endpoint.','集合必须有 name 和 requests。每条请求都需包含名称 name 和地址 endpoint。'],
  limit:['Limit reached. Use up to 10 MiB of JSON, 5,000 requests and 96 nesting levels.','超过限制。请使用不超过 10 MiB、5,000 条请求、96 层嵌套的 JSON。'],
  exists:['Output exists. Choose a new name.','输出已存在。请改用新名称。'],
  args:['Invalid arguments. See --help.','参数错误。请查看 --help。'],
  io:['Cannot access data. Check permissions and use an existing parent folder.','读写失败。请检查权限并使用已存在的父目录。'],
  zip:['Use an untouched ZIP from this tool, or select extracted JSON files.','请使用本工具直接导出的 ZIP，或选择解压后的 JSON 分件。'],
  privacy:['Use synthetic data only. Review headers, URLs, bodies and scripts. Keep private exports and environment files in your ignore rules. No automatic redaction or Git changes.','仅使用合成数据。检查请求头、地址、正文和脚本。请在忽略规则中排除私有导出及环境文件。本工具不会自动脱敏或修改 Git。']
}
if(typeof module!=='undefined') module.exports=notices
