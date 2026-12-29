"""Newline-delimited stdio. Project paths come only from the launching user."""
import json
import sys

from engine import analyze

VERSIONS = ("2025-11-25", "2025-06-18", "2025-03-26", "2024-11-05")
SCHEMA = {"type": "object", "additionalProperties": False,
          "properties": {"entries": {"type": "array", "items": {"type": "string"}},
                         "public": {"type": "array", "items": {"type": "string"}},
                         "complete": {"type": "boolean", "default": False}}}
TOOL = {"name": "analyze", "inputSchema": SCHEMA,
        "annotations": {"readOnlyHint": True, "destructiveHint": False,
                        "idempotentHint": True, "openWorldHint": False}}


def run(root, coverage, args):
    if not isinstance(args, dict) or set(args) - SCHEMA["properties"].keys():
        raise ValueError()
    for key in ("entries", "public"):
        if key in args:
            values = args[key]
            if not isinstance(values, list) or len(values) > 4000 or any(
                    not isinstance(v, str) or not 0 < len(v) <= 1024 for v in values):
                raise ValueError()
    if type(args.get("complete", False)) is not bool:
        raise ValueError()
    return analyze(root, coverage=coverage, **args)


def translate(zh):
    if zh:
        return ("分析已授权的本地 Python 目录。entries 和 public 接受模块或函数全名。"
                "仅在用户确认入口和公开接口齐全后设置 complete。", "请检查授权目录、报告和分析参数。")
    return ("Review the fixed local Python project. Use dotted modules or functions for entries "
            "and public. Set complete only with user confirmation of all roots.",
            "Check the authorized directory, report and options.")


def request(data, root, coverage, zh):
    msg_id = data.get("id") if isinstance(data, dict) else None
    head = {"jsonrpc": "2.0", "id": msg_id}
    if not isinstance(data, dict) or data.get("jsonrpc") != "2.0" or not isinstance(data.get("method"), str):
        return dict(head, error=dict(code=-32600, message="Invalid request"))
    if "id" not in data:
        return
    method = data["method"]
    args = data.get("params", {})
    if not isinstance(args, dict):
        return dict(head, error=dict(code=-32602, message="Invalid parameters"))
    description, error = translate(zh)
    if method == "initialize":
        version = args.get("protocolVersion")
        result = {"protocolVersion": version if version in VERSIONS else VERSIONS[0],
                  "capabilities": {"tools": {}}, "serverInfo": {"name": "LXReachElm", "version": "0.1.0"}}
    elif method == "ping":
        result = {}
    elif method == "tools/list":
        result = {"tools": [dict(TOOL, description=description)]}
    elif method == "tools/call":
        if args.get("name") != "analyze":
            return dict(head, error=dict(code=-32602, message="Unknown tool"))
        try:
            report = run(root, coverage, args.get("arguments", {}))
            result = {"structuredContent": report, "content": [{"type": "text", "text": dumps(report)}]}
        except (ValueError, TypeError, OSError, RecursionError, OverflowError):
            result = {"isError": True, "content": [{"type": "text", "text": error}]}
    else:
        return dict(head, error=dict(code=-32601, message="Method not found"))
    return dict(head, result=result)


def dumps(value):
    return json.dumps(value, ensure_ascii=False, separators=(",", ":"))


def serve(root, coverage, zh):
    while True:
        line = sys.stdin.buffer.readline(2**20 + 1)
        if not line or len(line) > 2**20:
            return
        try:
            result = request(json.loads(line), root, coverage, zh)
        except (ValueError, RecursionError):
            result = dict(jsonrpc="2.0", id=None, error=dict(code=-32700, message="Parse error"))
        if result is not None:
            print(dumps(result), flush=True)


if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf-8")
    if len(sys.argv) >= 3 and sys.argv[1] == "--mcp":
        cov = sys.argv[sys.argv.index("--coverage") + 1] if "--coverage" in sys.argv else None
        serve(sys.argv[2], cov, "--lang" in sys.argv and sys.argv[-1] == "zh-CN")
    elif sys.argv[1:] == ["--desktop"]:
        try:
            data = json.loads(sys.stdin.buffer.readline())
            print(dumps(run(data["root"], data.get("coverage"), data["args"])))
        except (ValueError, KeyError, TypeError, OSError, RecursionError, OverflowError) as exc:
            print(dumps({"error": "limit" if str(exc) == "limit" else "invalid"}))
