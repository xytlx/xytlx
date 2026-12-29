# Local tools for models, editors and Python

[Download the collection](https://github.com/xytlx/xytlx/releases/download/v1.7.0/LX-Workbench-5.zip) · [SHA-256 checksums](https://github.com/xytlx/xytlx/releases/download/v1.7.0/SHA256SUMS.txt) · [All 270 projects](https://github.com/xytlx/xytlx/tree/main/catalog)

| Project and guide | Category | What it does | Download |
| --- | --- | --- | --- |
| [LXToolNerine](https://github.com/xytlx/xytlx/tree/main/catalog/mcpwork/LXToolNerine) | [MCP connections & tools](https://github.com/xytlx/xytlx/tree/main/catalog/mcpwork) | Connect a local model to MCP tools, inspect each request and approve or stop the run. | [Full ZIP](https://github.com/xytlx/xytlx/releases/download/v1.7.0/LXToolNerine.zip) |
| [LXStepMerlin](https://github.com/xytlx/xytlx/tree/main/catalog/codeaids/LXStepMerlin) | [Coding assistants](https://github.com/xytlx/xytlx/tree/main/catalog/codeaids) | Record an edit, preview it across selected lines and undo the entire batch in one step. | [Full ZIP](https://github.com/xytlx/xytlx/releases/download/v1.7.0/LXStepMerlin.zip) |
| [LXCellOsprey](https://github.com/xytlx/xytlx/tree/main/catalog/notebook/LXCellOsprey) | [Notebooks & Python](https://github.com/xytlx/xytlx/tree/main/catalog/notebook) | Find a notebook output, trace its inputs and see which cells may need to run again. | [Full ZIP](https://github.com/xytlx/xytlx/releases/download/v1.7.0/LXCellOsprey.zip) |
| [LXPinLupine](https://github.com/xytlx/xytlx/tree/main/catalog/codework/LXPinLupine) | [Developer workspace](https://github.com/xytlx/xytlx/tree/main/catalog/codework) | Try a dependency update in a copy and review the project and lockfile changes together. | [Full ZIP](https://github.com/xytlx/xytlx/releases/download/v1.7.0/LXPinLupine.zip) |
| [LXReachElm](https://github.com/xytlx/xytlx/tree/main/catalog/codeaids/LXReachElm) | [Coding assistants](https://github.com/xytlx/xytlx/tree/main/catalog/codeaids) | Trace Python references from entry points and review potentially unused code alongside coverage. | [Full ZIP](https://github.com/xytlx/xytlx/releases/download/v1.7.0/LXReachElm.zip) |

Extract the entire ZIP and open the folder for the tool you want. Each project includes English and Simplified Chinese instructions, a license and source code. Read the project guide for system requirements and limitations.

- **LXToolNerine** requires a local, tool-capable Ollama model. No model weights are included. Review the selected service and its arguments before approving a call.
- **LXStepMerlin and LXCellOsprey** include VSIX packages. In VS Code, use Extensions → Install from VSIX. Select the package from the extracted folder.
- **LXPinLupine** uses a local installation of uv. Review the paired changes in a copy first.
- **LXReachElm** reports candidates for human review. It does not delete code.

Windows binaries are unsigned. These projects are independent and are not endorsed by the makers of compatible products.

![LXToolNerine](preview.png)
