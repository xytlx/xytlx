using System;
using System.Collections.Generic;

namespace Tupelo
{
    public partial class Desk
    {
        static readonly Dictionary<string,string[]> Copy = new Dictionary<string,string[]> {
            {"title", new[]{"Git history comparison","Git 分支历史对照"}},
            {"WelcomeTitle", new[]{"Compare two Git histories","对照两条 Git 历史"}},
            {"Intro", new[]{"Choose a local repository to trace merges and find patches with different commit IDs.","选择本地仓库，查看分叉与合并，找出提交号不同的等效补丁。"}},
            {"Choose", new[]{"Open repository","打开仓库"}},
            {"Repo", new[]{"Open folder","打开文件夹"}},
            {"Drop", new[]{"Or drop a repository folder here","也可以将仓库文件夹拖到这里"}},
            {"ReadOnly", new[]{"Local  /  Read-only","本地  /  只读"}},
            {"Export", new[]{"Export checklist","导出清单"}},
            {"Reload", new[]{"Refresh local references (F5)","刷新本地引用 (F5)"}},
            {"Help", new[]{"Help (F1)","帮助 (F1)"}},
            {"Dismiss", new[]{"Dismiss message","关闭提示"}},
            {"LocateGit", new[]{"Choose git.exe","选择 git.exe"}},
            {"Patch", new[]{"Matched commits","补丁匹配提交"}},
            {"Base", new[]{"Common base","共同祖先"}},
            {"common", new[]{"Common ancestor","共同祖先"}},
            {"Peer", new[]{"View counterpart","查看对应提交"}},
            {"unresolved", new[]{"Matching patch found. Counterpart ID unresolved.","检测到等效补丁，对应编号未确定。"}},
            {"noHits", new[]{"No hits","无结果"}},
            {"matched", new[]{"Patch match","等效补丁"}},
            {"merge", new[]{"Merge","合并"}},
            {"cut", new[]{"Shallow","浅库边界"}},
            {"untitled", new[]{"(No subject)","（无标题）"}},
            {"Swap", new[]{"Swap sides","交换两侧"}},
            {"L", new[]{"Left only","仅左侧"}},
            {"R", new[]{"Right only","仅右侧"}},
            {"B", new[]{"Common ancestor","共同祖先"}},
            {"LeftRef", new[]{"Left reference","左侧引用"}},
            {"RightRef", new[]{"Right reference","右侧引用"}},
            {"Hint", new[]{"Find by ID, subject, author or date","按编号、标题、作者或日期查找"}},
            {"Search", new[]{"Find commits (Ctrl+F)","查找提交 (Ctrl+F)"}},
            {"Prev", new[]{"Previous result (Shift+Enter)","上一个结果 (Shift+Enter)"}},
            {"Next", new[]{"Next result (Enter)","下一个结果 (Enter)"}},
            {"CloseDetails", new[]{"Close details (Esc)","关闭详情 (Esc)"}},
            {"Timeline", new[]{"History. Arrow keys select a commit.","历史图，按方向键选择提交。"}},
            {"Hash", new[]{"Full commit ID","完整提交号"}},
            {"ParentsTitle", new[]{"Parents","父提交"}},
            {"Files", new[]{"Changed files","变动文件"}},
            {"fromParent", new[]{"Compared with the first parent","相对第一个父提交"}},
            {"first", new[]{"Initial commit","首次提交"}},
            {"outside", new[]{"Outside the displayed history","不在当前对照范围内"}},
            {"none", new[]{"No file changes","没有文件变动"}},
            {"A", new[]{"Added","新增"}},{"M", new[]{"Modified","修改"}},{"D", new[]{"Deleted","删除"}},{"T", new[]{"Type","类型变化"}},
            {"notice", new[]{"Matching patches may behave differently. Review the changes before merging.","补丁等效不代表语义一致。合并前请核对具体改动。"}},
            {"warning", new[]{"Shallow repository. History and patch matches may be incomplete.","浅仓库，历史与补丁匹配可能不完整。"}},
            {"missing", new[]{"No visible common base","本地未见共同祖先"}},
            {"unrelated", new[]{"Unrelated histories","无关历史"}},
            {"same", new[]{"Both references point to the same commit.","两个引用指向同一提交。"}},
            {"loading", new[]{"Reading local Git history…","正在读取本地 Git 历史…"}},
            {"reading", new[]{"Reading changes…","正在读取变动文件…"}},
            {"require", new[]{"Requires Git for Windows 2.45 or later.","需要 Git for Windows 2.45 或更高版本。"}},
            {"git", new[]{"Git was not found or is too old. Select a trusted Git for Windows installation.","未找到 Git 或版本过旧。请选择可信的 Git for Windows 安装。"}},
            {"repo", new[]{"No Git repository here. Open the folder containing .git or a bare repository.","未找到 Git 仓库。请打开包含 .git 的文件夹或裸仓库。"}},
            {"local", new[]{"Use a folder on a fixed local disk without links or junctions.","请在本地固定磁盘上选择不含链接或目录联接的文件夹。"}},
            {"format", new[]{"Unsupported repository layout. Use a standalone clone with file-based refs.","不支持此仓库布局。请使用以文件存储引用的独立克隆。"}},
            {"empty", new[]{"No local commits found. Open a repository with a local branch or tag.","没有本地提交。请打开已有本地分支或标签的仓库。"}},
            {"boundary", new[]{"The parent is outside this shallow repository. File changes are unknown.","父提交不在浅仓库内，无法确定文件变化。"}},
            {"read", new[]{"Can't read these objects. Refresh, select a commit reference or open a complete local clone.","无法读取对象。请刷新、选择指向提交的引用或打开完整的本地克隆。"}},
            {"limit", new[]{"Git output exceeded the size limit. Choose closer references.","Git 输出超过大小限制。请选择间隔较近的引用。"}},
            {"timeout", new[]{"Git took too long. Try closer references or a smaller repository.","读取 Git 超时。请选择间隔较近的引用或较小的仓库。"}},
            {"inside", new[]{"Save as a new .txt file outside this repository.","请将清单另存为仓库以外的新 .txt 文件。"}},
            {"save", new[]{"Could not save. Choose a writable local folder and a new filename.","无法保存。请选择可写的本地文件夹并使用新文件名。"}},
            {"saved", new[]{"Checklist saved","清单已保存"}},
            {"privacy", new[]{"The checklist includes reference names, commit IDs, subjects and dates. Save outside the repository?","清单含引用名、提交号、标题和日期。要保存到仓库以外吗？"}},
            {"storage", new[]{"Language changed for this session. Local settings are not writable.","本次已切换语言。本地偏好不可写，重开后可能失效。"}},
            {"help", new[]{
                "Open a local folder and choose a branch or tag on each side. F5 reloads the refs.\n\nEach side lists commits reachable only from its tip, including patch matches. Rows follow each side’s topology. Horizontal alignment does not imply a match. Lines lead to parents below. Squares are merges. The graph stops at shared history.\n\nPatch matches use Git’s cherry marks for non-merges. Whitespace can be ignored. Equal patches can have different effects.\n\nCtrl+F finds commits. Enter and Shift+Enter step through hits. Arrow keys navigate history. Esc closes details. Select an ID to copy it. Export includes both sides and the common bases, regardless of search.",
                "打开本地仓库，在两侧选择分支或标签。按 F5 刷新引用。\n\n每侧列出仅从该侧可达的提交，包括等效补丁。各列按自身拓扑排列，同行不代表匹配。连线向下指向父提交，方形为合并，图在共享历史处停止。\n\n补丁标记来自 Git 的 cherry 检查，不含合并提交。检查可能忽略空白差异，补丁等效不代表语义一致。\n\n按 Ctrl+F 查找，Enter 和 Shift+Enter 切换结果。方向键选择提交，Esc 关闭详情。可选中编号复制。导出包括两侧提交及共同祖先，不受搜索影响。"}}
        };

        public string T(string key)
        {
            string[] value;
            return (Copy.TryGetValue(key,out value) ? value : Copy["read"])[Zh ? 1 : 0];
        }
    }
}