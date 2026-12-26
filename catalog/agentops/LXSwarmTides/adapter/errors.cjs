'use strict';
const errors={
  fields:['Use only the documented fields and object types.','请按说明填写对象，移除未知字段。'],
  tasks:['Provide 1–64 tasks in an array.','请用数组提供 1–64 个任务。'],
  limit:['Set an integer limit from 1 to 8.','并发上限须为 1–8 的整数。'],
  leaseSeconds:['Set leaseSeconds to 1–86400 whole seconds.','租期 leaseSeconds 须为 1–86400 整秒。'],
  maxAttempts:['Set maxAttempts to an integer from 1 to 10.','尝试上限 maxAttempts 须为 1–10 的整数。'],
  seconds:['Use 1–3600 whole seconds per simulated task.','每项模拟耗时须为 1–3600 整秒。'],
  id:['Use 1–32 letters (A–Z, a–z), digits, _ or - for each ID.','ID 限 1–32 位英文字母、数字、下划线或连字符。'],
  title:['Use a nonblank one-line title up to 120 characters.','请提供非空单行标题，最多 120 个字符。'],
  deps:['Use an array of unique dependency IDs.','deps 须为无重复的依赖 ID 数组。'],
  duplicate:['Duplicate ID. Give each task a unique ID.','ID 重复，请为每个任务使用唯一 ID。'],
  missing:['Unknown dependency. Check every ID in deps.','找不到依赖，请核对 deps 中的 ID。'],
  cycle:['Dependency cycle. Remove a circular link and try again.','依赖成环，请移除循环引用后重试。'],
  worker:['Use a nonblank worker name up to 64 characters.','执行者名称须为非空单行文本，最多 64 个字符。'],
  empty:['Submit a task definition first.','请先提交任务定义。'],
  busy:['Finish the active graph before replacing it.','已有活动队列，请先处理完现有任务。'],
  stale:['Missing, expired or incorrect receipt. Check status and claim again.','租约已过期或回执无效，请查看状态后重新领取。'],
  json:['Invalid JSON. Check double quotes, brackets and commas.','JSON 无效，请检查双引号、括号和逗号。'],
  file:['Cannot read this file. Choose a JSON file up to 256 KiB.','无法读取文件，请选取不大于 256 KiB 的 JSON 文件。']
};
if (typeof module!=='undefined') module.exports=errors;
