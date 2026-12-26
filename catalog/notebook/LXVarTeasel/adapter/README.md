# LXVarTeasel adapter 0.1.0

Capture metadata in your own trusted CPython 3.10+ process and optionally compare it with Node.js 20+. No external packages, network access, editor integration or service setup. Keep all files together for the CLI. Python needs only `snapshot.py`.

## Capture

Place `snapshot.py` in the current working directory or on your existing import path. Select names explicitly. Avoid passing an entire notebook namespace if some names are sensitive.

```python
from snapshot import save, snapshot
from array import array

wave = array("f", [0]) * 2000
save({"wave": wave}, "before.json")
wave.append(0)
save({"wave": wave}, "after.json")
metadata = snapshot({"wave": wave})
```

`snapshot` returns an ordinary dictionary. `save` exclusively creates one new file at the specified path. Use a new filename on every run. The caller controls when to sample, which objects to pass and where to write. Use a stable dictionary while capturing. This is neither a sandbox for untrusted Python nor an atomic checkpoint across threads.

Only an exact `dict` is accepted. Each key must be an exact `str`, a public identifier without a leading underscore, at most 128 code points. Values use an identity allowlist.

- `NoneType`, `bool`, `int`, `float`, `complex` have no length or shape.
- `str`, `bytes`, `bytearray`, `list`, `tuple`, `dict`, `set`, `frozenset`, `range` expose only outer length alongside type and shallow size.
- `array.array` records a one-dimensional shape. An exact `memoryview` records its buffer shape and first dimension as length, or null length for a scalar view. Only pass an already trusted view. The collector never tries to construct a view from an unknown object.
- Subclasses, third-party arrays, data frames, custom mappings as values, released views, private names and unsupported measurements are skipped. Their names are omitted. No recursive walk, value repr, arbitrary property probing, object hashing or user-defined length call. Names, sizes and shapes may still reveal information.

## Compare

```sh
node main.cjs --help
node main.cjs before.json after.json
node main.cjs --lang zh-CN before.json after.json
```

English is the per-process default. `--lang en` and `--lang zh-CN` change messages for that invocation without changing settings. Standard output holds a JSON report. Standard error holds the human summary or a recovery hint. Exit codes are 0 for success, 1 for unreadable or invalid input, 2 for invalid arguments. The CLI creates no files. A shell redirect can overwrite its target.

Each `lxvar/1` UTF-8 JSON object contains `format`, `skipped` and `variables`. Each row has exactly `name`, `type`, `length`, `shape`, `bytes`. A null measurement is unavailable. Maximum 8 MiB per file, 10,000 total entries including skips, 64 dimensions and nonnegative safe integers up to 9,007,199,254,740,991. Use the supplied writer. Identifier support depends on Unicode versions. Newer characters may require a newer browser or Node.

The `lxvar-diff/1` report contains `counts`, skipped counts in A/B order and `changes` sorted by exact name. Each changed row includes both sides, differing fields, state and delta in bytes (B minus A, missing side counted as zero). Added and removed rows have an absent side set to null. A skipped or unselected name can look absent. Same metadata says nothing about value equality. Memory layout and allocated capacity vary between builds. `sys.getsizeof` gives shallow bytes, excluding referenced objects and a view's backing storage. Aliases can appear multiple times.

## 简体中文

把 `snapshot.py` 放在自己的 Python 工作目录，使用 CPython 3.10 或更高版本执行上面的采集示例。传入自己选定的普通字典，采集期间保持字典不变。每次使用新文件名。`snapshot` 返回字典，`save` 仅新建指定的快照文件。不要把不愿分享名称的变量传入。

只接受长度不超过 128 个字符、不以下划线开头的公开标识符。仅处理上面列出的精确类型。标量没有长度，普通容器只取外层长度，标准库数组记录一维形状，内存视图记录缓冲区形状。自定义对象、子类、第三方数组、数据框、已释放的视图和超出范围的测量值均跳过，只计数。不会递归或保存实际值。名称、尺寸和形状也可能泄露信息。请在可信进程中使用，本工具无法隔离恶意 Python 代码。

在本目录运行 `node main.cjs --lang zh-CN before.json after.json`，需要 Node.js 20 或更高版本。命令默认英文，语言参数仅影响本次运行。标准输出为 JSON，标准错误为摘要或出错说明。退出码 0 表示成功，1 表示输入错误，2 表示参数错误。命令行不主动写文件，使用重定向时请防止覆盖。

每份快照使用 lxvar/1 格式，最多 8 MiB、10,000 项及 64 维。差异文件按名称列出新增、移除和变化项，字节差按 B 减 A 计算，缺失侧计零。未选中或跳过的名称也可能看起来像移除。浅层大小不计引用对象和视图的底层缓冲区，同一对象的不同名称各自列出。元数据相同无法判断实际值是否相同。
