"""Create synthetic inputs, or print their hashes using --check."""
from pathlib import Path
import sys
import json
from hashlib import sha256

base = Path(sys.argv[1]).resolve()
folders = ['Observatory', 'Pipeline', 'Archive', '野外记录']
if len(sys.argv) == 2:
    base.mkdir(parents=True, exist_ok=True)
    if list(base.iterdir()):
        raise SystemExit("Use an empty fixture directory")
    for folder in folders:
        (base / folder).mkdir()
    (base / 'Atlas.code-workspace').write_text(json.dumps({
        'folders': [{'path': f} for f in folders[:3]]
    }), encoding='utf-8')
    data = {
        'Observatory/stations.js': """// Atlas   /   observation stations

export const stations = [
  { id: "H01", site: "Harbor", level: 14 },
  { id: "C02", site: "Cove",   level: 18 },
  { id: "R07", site: "Ridge",  level: 36 },
  { id: "S08", site: "Shoal",  level: 21 },
];

export function above(level) {
  return stations.filter(
    station => station.level > level
  );
}

export function mean(items) {
  const total = items.reduce(
    (sum, item) => sum + item.level, 0
  );
  return total / items.length;
}
""",
        'Pipeline/summary.js': """// Atlas   /   daily summary

import { above, mean } from "../Observatory/stations";

const selected = above(16);
const average = mean(selected);

const summary = selected.map(station => ({
  station: station.id,
  location: station.site,
  delta: station.level - average,
}));

export function report() {
  return {
    count: selected.length,
    average,
    summary,
  };
}
""",
        'Archive/notes.md': '# Index\n\nPrevious survey grid.\n',
        '野外记录/notes.md': """# 现场记录

## 观测点

- H01   港湾北岸
- C02   潮间带
- R07   山脊东侧
- S08   浅滩

## 复核

对照观测站编号和原始读数。
保留采样顺序，复核均值。

## 交接

- [x] 核对编号
- [x] 补充位置
- [ ] 导出清单
"""
    }
    for name, content in data.items():
        (base / name).write_text(content, encoding='utf-8', newline='\n')
print(json.dumps({p.relative_to(base).as_posix(): sha256(p.read_bytes()).hexdigest()
                  for p in sorted(base.rglob('*')) if p.is_file()}, indent=2))
