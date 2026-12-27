(() => {
  'use strict';
  const pairs = {
    a:['Line start','行首'], e:['Line end','行尾'], b:['Previous word','前一个词'], f:['Next word','后一个词'],
    k:['Cut to end','剪到行末'], w:['Cut word','向前剪词'], y:['Restore','还原片段'], u:['Undo','撤销'],
    typing:['Text edit','改写文本'], last:['Undo available','可撤销'], empty:['No edits yet','暂无修改'],
    noClip:['Cut some text first.','请先剪下一段文本。'], noUndo:['No earlier edits.','没有可撤销的修改。'],
    edge:['At the text boundary.','已到文本边界。'], limit:['Too long for this field.','超过输入框长度限制。'],
    changed:['Page changed the text. History cleared.','网页更改了内容，历史已清除。'],
    blocked:['The page declined the edit.','网页拒绝了这次修改。'],
    ime:['Finish composing first.','请先完成输入法组词。'], ready:['Ready','就绪'],
    commands:['Command keys','命令键'], exit:['Exit','退出'], collapse:['Collapse','收起'], expand:['Expand','展开'],
    resume:['Esc to type','Esc 返回打字'], active:['Press a letter below','按下方字母操作'],
    line:['Line','行'], column:['Col','列'], fragment:['Cut saved in this field','片段仅在本框保留'],
    lang:['Language','语言'], done:['Undone','已撤销'], selected:['Cut selection','剪下选区'],
    local:['Only this field','仅当前框'], unavailable:['Language applies until closed.','本次切换仅在关闭前有效。']
  };
  globalThis.lxWords = (locale,more={})=>Object.fromEntries(Object.entries({...pairs,...more})
    .map(([k,v])=>[k,v[locale==='zh-CN'?1:0]]));
})();
