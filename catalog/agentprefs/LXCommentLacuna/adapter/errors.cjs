'use strict';
const issues={
  limit:['Check size, depth, key length and value count.','请检查长度、嵌套深度、键名长度和数值项总数。'],
  unicode:['Remove the unpaired surrogate.','请移除未配对的代理字符。'],
  string:['Check quotes and escape sequences.','请检查双引号及转义。'],
  duplicate:['Duplicate key. Rename or remove one entry.','键名重复，请改名或移除重复项。'],
  number:['Number out of range. Use a finite number.','数值超出范围，请使用有限数。'],
  comment:['Use // or close the block with */.','请使用 // 或以 */ 结束块注释。'],
  key:['Use a double-quoted key or close the object.','请用双引号包住键名或闭合对象。'],
  colon:['Add a colon after the key.','请在键名后添加冒号。'],
  comma:['Check the comma or closing bracket.','请检查逗号或闭合括号。'],
  extra:['Remove extra text after the value.','请移除值后多余的内容。'],
  value:['Enter a valid JSON value.','请输入有效的 JSON 值。'],
  scalar:['Use one JSON value, e.g. "fast", 42, true or null.','请填写单个 JSON 值，如 "fast"、42、true 或 null。'],
  path:['Select an existing value or check your path.','请选择已有的值或检查路径。']
};
function explain(e,zh) {
  const place=e.line ? (zh?'第 '+e.line+' 行，第 '+e.column+' 列':'Line '+e.line+', column '+e.column)+' · ' : '';
  return place+(issues[e.code] || issues.value)[zh?1:0];
}
if (typeof module !== 'undefined') module.exports=explain;
