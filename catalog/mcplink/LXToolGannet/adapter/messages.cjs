'use strict';
const messages={
  ARGS:['Check the tool name and arguments. See --help.','请核对工具名及参数，详见 --help。'],
  FORMAT:['Provide pages or a tools/list response with a tools array.','请提供 pages 或含 tools 数组的 tools/list 响应。'],
  SOURCE:['Add a source label of 1–80 characters per page.','请为每页填写 1–80 个字符的来源名。'],
  PAGE:['Repeated page cursor. Keep one page per cursor and source.','同一来源的页游标重复，请为每个游标保留一页。'],
  MISSING:['Missing page. Include the first page and every nextCursor target.','缺少页面。请加入首页以及每个 nextCursor 指向的页面。'],
  CYCLE:['Cursor loop. Correct the nextCursor links.','游标成环，请修正 nextCursor 链接。'],
  ORPHAN:['Unlinked page. Check its cursor against the previous nextCursor.','存在未连接的页面，请核对其 cursor 与前一页的 nextCursor。'],
  CURSOR:['Use nonempty cursor strings up to 2,048 characters. Omit absent cursors.','游标须为非空字符串，最长 2,048 个字符。没有游标时请省略该字段。'],
  DUPLICATE:['Tool name repeated within a source. Remove the duplicate or relabel the source.','同源工具重名，请删除重复项或更正来源。'],
  TOOL:['Check name (1–128 characters), description and inputSchema.type (object).','请检查名称（1–128 个字符）、描述和 inputSchema.type（object）。'],
  SIZE:['Split the input. Limits: 4 MiB, 128 sources, 1,024 pages, 10,000 tools, 64 KiB per definition.','请拆分输入。限 4 MiB、128 个来源、1,024 页、10,000 个工具，每份定义至多 64 KiB。'],
  UNKNOWN:['No exact match. Use the source and name from search_tools.','没有精确匹配，请使用 search_tools 返回的来源和名称。'],
  JSON:['Check UTF-8 JSON syntax, finite values and safe integers.','请检查 UTF-8 JSON 语法、有限数值和安全整数范围。'],
  DEPTH:['Reduce JSON nesting to 48 levels.','请将 JSON 嵌套减少到 48 层以内。'],
  FILE:['Choose a readable local .json file without links.','请选择可读取且不经过链接的本地 .json 文件。'],
  EMPTY:['Load a catalog first with index_catalog or --source.','请先用 index_catalog 或 --source 加载目录。'],
  INIT:['Complete initialization first.','请先完成初始化。'],
  METHOD:['Unknown method.','未知方法。'],
  INVALID:['Invalid JSON-RPC request.','JSON-RPC 请求无效。'],
  INTERNAL:['Cannot complete this request. Check the input.','无法完成请求，请检查输入。']
};
if(typeof module!=='undefined')module.exports=messages;
