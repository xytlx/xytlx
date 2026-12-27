'use strict';

function explain(error, lang) {
  const zh=lang==='zh-CN';
  const reasons={
    syntax:['Expected strict JSON. Check quotes, commas and brackets.','请输入严格 JSON，检查双引号、逗号和括号。'],
    duplicate:['Duplicate key. Rename it or remove one occurrence.','键名重复。请改名或移除重复项。'],
    precision:['Unsafe or rounded number. Quote it to preserve the digits.','数字超出安全范围或会被舍入。可用双引号保留原始数字。'],
    depth:['Too deeply nested. Use at most 40 levels.','嵌套过深，请限制在 40 层以内。'],
    limit:['Use at most 262,144 UTF-16 units and 10,000 values.','请限制在 262,144 个 UTF-16 码元和 10,000 个值以内。'],
    path:['No matching path. Try $ or select a field.','路径无效或未命中，请用 $ 或选择字段。'],
    name:['Use an uppercase initial and up to 64 ASCII letters, digits or underscores. Avoid SelectedValue and ReadonlyArray.','用大写英文字母开头，限 64 位英文字母、数字或下划线。避开 SelectedValue 和 ReadonlyArray。'],
    params:['Check the argument names and types.','请检查参数名和类型。']
  };
  let prefix='';
  if (['syntax','duplicate','precision','depth'].includes(error.code))
    prefix=zh?'第 '+error.line+' 行，第 '+error.column+' 列 · ':'Line '+error.line+', column '+error.column+' · ';
  return prefix+(reasons[error.code]||reasons.params)[zh?1:0];
}
if (typeof module!=='undefined') module.exports=explain;
