// Original, inert examples. Source strings are never rendered as markup.
function sampleRoots(){
  const samples=[
    ['canopy-web',{
      'docs/layout.md':'# Canopy layout\n\nShow an overview first. Use the trail name and elevation in the compact list.',
      'src/App.tsx':'import { listTrails } from "./client"\n\nexport async function TrailList() {\n  const trails = await listTrails()\n  return <ul>{trails.map(trail => (\n    <li key={trail.id}>{trail.title} · {trail.km} km</li>\n  ))}</ul>\n}',
      'src/client.ts':'import type { Trail } from "./types"\n\nexport async function listTrails(): Promise<Trail[]> {\n  const response = await fetch("/api/trails")\n  if (!response.ok) throw new Error("Trail list unavailable")\n  return response.json()\n}',
      'src/theme.css':'.trail { display: grid; gap: 16px; color: #174637; }',
      'src/types.ts':'export interface Trail {\n  id: string\n  title: string\n  km: number\n  elevation: number\n  open: boolean\n}',
      'tests/list.test.ts':'assert.equal(trails[0].title, "Cedar Ridge")',
      'package.json':'{\n  "name": "canopy-web",\n  "private": true\n}',
      'README.md':'# Canopy trail guide\n\nA compact walking guide for the north ridge.\n\n```text\nGET /api/trails\n```',
      '.env.local':'',
    },['src/App.tsx','src/client.ts','src/types.ts','README.md']],
    ['trail-api',{
      'docs/endpoints.md':'# Trail service\n\nUse `GET /api/trails` for public walking routes. Results are ordered by distance and include the last inspection date.',
      'src/data.ts':'export const trails = [\n  { id: "t01", title: "Cedar Ridge", km: 4.2, elevation: 280, open: true },\n  { id: "t02", title: "Willow Bend", km: 7.5, elevation: 310, open: false }\n]',
      'src/routes.ts':'import { trails } from "./data"\n\nexport function routes(app: Router) {\n  app.get("/api/trails", (_req, res) => {\n    const open = trails.filter(item => item.open)\n    res.json(open.sort((a, b) => a.km - b.km))\n  })\n}',
      'src/server.ts':'import { routes } from "./routes"\n\nconst app = createServer()\nroutes(app)\napp.listen(4100)',
      'tests/api.test.ts':'assert.ok(result.every(trail => trail.open))',
      'tests/data.test.ts':'assert.equal(trails.length, 2)',
      'package.json':'{\n  "name": "trail-api",\n  "private": true\n}',
      'README.md':'# Trail API\n\nServe a filtered trail collection to the Canopy client. Distances are in kilometres.',
      'node_modules': '',
    },['docs/endpoints.md','src/data.ts','src/routes.ts']]
  ]
  return samples.map(([alias,data,picks])=>({alias,files:Object.entries(data).map(([path,text])=>{
    const reason=Bough.exclude(path)
    return reason?{path,reason}:{path,selected:picks.includes(path),...Bough.decode(new TextEncoder().encode(text))}
  })}))
}
