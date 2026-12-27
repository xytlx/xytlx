'use strict';
const Notices = {
  en: {
    input:'Supply text in changes and 1–16 complete project mappings. Remove any extra fields.',
    limit:'Limit the list to 2,000 lines and 65,536 characters. Keep each path within 512 characters.',
    path:'Use a project-relative path with plain separators and balanced quotes. Remove parent steps or special characters. Config names must end in .json.',
    case:'Check the spelling and capitalization of the file or directory. Use one consistent form.',
    conflict:'Use one root (.), unique directories and separate output names. Never overwrite a base config.',
    empty:'Add at least one existing .ts, .tsx, .mts or .cts file. Check any deletion markers.',
    caveat:'Imports may add files. References are not inherited. Composite projects may need a full check. noEmit can still leave build info.',
    line:'Line', project:'Mapping', directory:'Directory', base:'Base config', output:'Save as'
  },
  'zh-CN': {
    input:'请提供文本格式的 changes 和 1–16 条完整项目规则，移除多余字段。',
    limit:'最多 2,000 行、65,536 个字符，每个路径不超过 512 个字符。',
    path:'请使用相对项目根目录的路径，检查引号是否成对，移除上级目录和特殊字符。配置名须以 .json 结尾。',
    case:'请检查文件或目录拼写，统一大小写。',
    conflict:'请保留一条根目录规则（.），确保目录和输出位置各自唯一，不能覆盖任何基础配置。',
    empty:'请加入至少一个现存的 .ts、.tsx、.mts 或 .cts 文件，并检查删除标记。',
    caveat:'导入可能带入其他文件。项目引用不会继承，复合项目可能需要完整检查。noEmit 仍可能留下构建信息。',
    line:'行号', project:'规则', directory:'目录', base:'基础配置', output:'另存为'
  }
};
function explain(error, lang) {
  const t = Notices[lang], at = error.at || {};
  return [at.line && t.line+' '+at.line, at.project && t.project+' '+at.project,
    t[at.field], t[error.code] || t.input].filter(Boolean).join(' · ');
}
if (typeof module !== 'undefined') module.exports={Notices,explain};
