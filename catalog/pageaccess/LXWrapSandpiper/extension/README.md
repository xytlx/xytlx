# LXWrapSandpiper 0.1.1

Extract the ZIP to a permanent folder. Open chrome://extensions or edge://extensions in a desktop browser, switch on Developer mode, choose **Load unpacked**, then select the folder containing this manifest.json. No access to file URLs is needed.

On an ordinary HTTP or HTTPS page, click **LXWrapSandpiper** in the Extensions menu. The first row of actions applies to all listed blocks. Choose **By word** or **Break long strings**, or pick a separate mode under a block. Click its number to locate it. **Page** uses the site's tab width and line height. Rescan after the page loads more content.

Use **Original** for one block or **Restore all** to undo. The floating bar can pause, resume, restore or hide. Refresh the document to clear the session, including after disabling or removing the extension. Browser pages, frames, rich editors and some custom layouts are outside its scope.

## Permissions and privacy

- `activeTab` gives temporary access to the tab where you invoked the action.
- `scripting` runs the bundled layout function in that tab's main frame.

There are no persistent site permissions, background service, remote scripts, tracking or network requests. The popup uses block IDs, display settings and pixel measurements. It only saves your explicit language preference in extension-local browser storage. It does not access the system clipboard or send page text. Like any change to the visible document, temporary layout markers and controls can be observed by the site.

## 简体中文

解压后保留文件夹。进入 chrome://extensions 或 edge://extensions，打开开发者模式，选择“加载已解压的扩展程序”，选中包含 manifest.json 的目录。普通 HTTP 或 HTTPS 网页上从扩展菜单点击 LXWrapSandpiper，右上角切换简体中文。

首排按钮批量设置，各块下方可单独设置。点击编号定位。默认沿用网页的制表宽度和行距。新增内容请重新扫描。用“原样”或“全部复原”撤销，左上角可暂停、继续、复原或隐藏。禁用或移除后刷新已操作的页面。

仅用 activeTab 临时授权当前页，scripting 运行随包的主文档布局函数。无常驻网站权限或后台服务。不联网、不读取剪贴板、不上传页面文字。只在本机记住手动选择的语言。网站可观察到临时标记和控制条。受限页、内嵌框架、富文本编辑器与部分自定义布局不支持。
