'use strict';
const words={
  offline:['Offline','离线运行'],find:['Find action','查找操作'],help:['Guide','使用指南'],
  input:['Event log','事件日志'],format:['Input format','输入格式'],open:['Open file','打开文件'],
  samples:['Samples','示例'],clear:['Clear','清空'],threshold:['Stall threshold','停顿阈值'],
  note:['Flag gaps at or above this value between successive outputs.','连续两次有效输出的间隔达到此值时，标记为停顿。'],
  run:['Measure speed','测量速度'],title:['Generation profile','生成表现'],export:['Export','导出结果'],
  firstToken:['First token','首 token 延迟'],firstCharacter:['First character','首字符延迟'],
  mean:['Mean speed','平均速度'],total:['Total output','输出总量'],stalls:['Stalls','停顿'],
  chart:['Output over time','输出随时间变化'],speed:['Speed','速度'],cumulative:['Cumulative','累计量'],
  intervals:['Intervals','生成区间'],range:['Time range (ms)','时间范围 (ms)'],elapsed:['Gap (ms)','间隔 (ms)'],
  delta:['Added','增量'],sum:['Total','累计'],state:['Status','状态'],all:['All','全部'],
  close:['Close','关闭'],source:['Sample · Tokens','示例 · token'],example:['Sample · Text','示例 · 文本'],
  edited:['Pasted or edited','粘贴或编辑的输入'],empty:['No input','尚无输入'],lines:[' lines',' 行'],
  placeholder:['Paste CSV, JSON or JSON Lines here','在此粘贴 CSV、JSON 或 JSON Lines'],
  loading:['Reading file…','正在读取文件…'],busy:['Measuring…','正在测量…'],
  ready:['Measured locally','已在本机测量'],dirty:['Measure again to update the results.','请重新测量以更新结果。'],
  replacement:['Replace the current log?','替换当前日志？'],replace:['Replace log','替换日志'],cancel:['Cancel','取消'],
  warning:['Unsaved edits will be lost.','未保存的修改将会丢失。'],
  readError:['Cannot read this file. Choose a UTF-8 text log.','无法读取文件，请选择 UTF-8 文本日志。'],
  large:['The file exceeds 1 MiB. Choose a shorter trace.','文件超过 1 MiB，请选择较短的日志。'],
  tokens:['tokens','token'],chars:['characters','字符'],tps:['tokens/s','token/s'],cps:['chars/s','字符/秒'],
  stall:['Stall','停顿'],normal:['Flow','正常'],duration:['Duration','总时长'],tail:['End wait','收尾等待'],
  peak:['Peak','峰值'],time:['Time since request (s)','请求后时间 (秒)'],gap:['Gap','间隔'],
  zero:['No stalls at this threshold.','当前阈值下没有停顿。'],
  one:['Only one arrival. A speed needs two distinct output times.','仅一次有效输出，至少需要两个不同的输出时刻才能测速。'],
  start:['Open or paste a log, then measure speed.','打开或粘贴日志，然后测量速度。'],
  inspect:['Inspect interval','查看区间'],match:['Search actions','搜索操作'],noMatch:['No matches. Try another word.','没有匹配项，请换个词。'],
  json:['Replay report (.json)','可复测报告 (.json)'],csv:['Interval table (.csv)','区间数据表 (.csv)'],
  saveNote:['JSON stores normalized counts, times, the threshold and results. Open it here to repeat the measurement. CSV contains interval rows only. Neither includes raw text.','JSON 保存规范化计数、时间、阈值和结果，重新打开即可复测。CSV 仅含区间行。两者均不含原始文本。'],
  intro:['Open a file or paste one response, set the gap threshold and choose Measure speed. Select an interval number to locate it on the plot.','打开文件或粘贴一次响应，设定间隔阈值后点击“测量速度”。选择区间编号即可在图上定位。'],
  rules:['Use 3–4096 events (UTF-8, up to 1 MiB). Use one clock, integer milliseconds, and cumulative output counts. Start at zero. End may repeat or omit the final count.','使用同一时钟的整数毫秒和从零开始的累计输出数量，3–4096 个事件，UTF-8，最多 1 MiB。end 可重复末次计数或省略计数。'],
  textRule:['For text fragments use a JSON array or one object per line. Use text on every delta without tokens to count Unicode code points. Never mix counted and uncounted deltas.','文本片段用 JSON 数组或每行一个对象。所有 delta 只有 text 而无 tokens 时按 Unicode 码点计数。不要混用有计数和无计数的增量。'],
  math:['First output is the first increase. Equal times are grouped. Each step shows added units divided by the gap between arrivals. Mean speed excludes the first batch and end wait. Flat counts do not reset a gap.','首次增长决定首输出延迟。同一时刻的事件合并。阶梯高度为增量除以相邻有效到达的间隔。均速排除首批和收尾等待。累计数不变时不重置间隔。'],
  caution:['Gaps can include buffering. The chart measures delivery, not internal model timing. Only your language preference is saved locally.','间隔可能包含缓冲时间。曲线反映到达速度，无法分辨模型内部耗时。仅在本机保存语言偏好。'],
  data:['Paste event log','粘贴事件日志'],limited:['Language applies to this session only.','语言选择仅在本次使用中生效。']
};
const glyphs={
  warning:'M12 3L2 21h20z M12 9v5 M12 17h.01',
  lock:'M6 10h12v11H6z M8 10V7a4 4 0 0 1 8 0v3 M12 14v3',
  search:'M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0 M15 15l6 6',
  help:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0 M9 9a3 3 0 1 1 5 2c-1 1-2 1-2 3 M12 17h.01',
  file:'M5 3h9l5 5v13H5z M14 3v6h5 M9 13h6 M9 17h5',
  folder:'M3 18V5h7l2 3h8 M3 19l3-8h16l-3 8z',
  sample:'M4 4h6v6H4z M14 4h6v6h-6z M4 14h6v6H4z M14 14h6v6h-6z',
  play:'M6 3l14 9-14 9z',download:'M12 3v12 M7 10l5 5 5-5 M4 15v5h16v-5',
  clock:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0 M12 7v5l4 2',
  pulse:'M2 13h5l3-9 4 16 3-10 2 3h3',stack:'M2 7l10-5 10 5-10 5z M2 12l10 5 10-5 M2 17l10 5 10-5',
  pause:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0 M10 9v6 M14 9v6',
  close:'M5 5l14 14 M5 19L19 5',check:'M4 12l5 5L20 6'
};
const $=id=>document.getElementById(id);
const svgNS='http://www.w3.org/2000/svg';
function icon(name){
  const svg=document.createElementNS(svgNS,'svg'),path=document.createElementNS(svgNS,'path');
  for(const [k,v] of Object.entries({width:17,height:17,viewBox:'0 0 24 24',stroke:'currentColor',fill:'none',
    'aria-hidden':'true','stroke-width':1.8,'stroke-linejoin':'round','stroke-linecap':'round'}))svg.setAttribute(k,v);
  path.setAttribute('d',glyphs[name]);svg.append(path);return svg;
}
const key='LXTokenFritillary.language';
let language='en',blocked=false;
try {if(localStorage.getItem(key)==='zh-CN')language='zh-CN';} catch{blocked=true;}
const t=k=>words[k][language==='en'?0:1];
const value=(num,dec=2)=>num===null?'—':(num>0&&(num<.01||num>=1e7))?num.toExponential(2):Number(num.toFixed(dec)).toString();
