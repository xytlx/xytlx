'use strict'
// Fictional exports use the same input path as selected files.
async function examples() {
  const stories=[
    ['Harbor labels at low zoom','tide-atlas','map/labels','Codex',18,14,[
      'Can we keep the harbor names legible when the coastline gets crowded? Start with the north inlet.',
      'Three labels overlap at zoom 9. I’d keep the main harbor fixed, then move the two smaller inlets along the shoreline.',
      'Keep the ferry terminal visible too. It is the only transfer point on this stretch.',
      null,
      'The ferry terminal now has the same priority as the harbor. Smaller labels step aside when their bounds overlap.',
      'Which map sizes did you check?',
      'I compared the inlet at 960, 1280 and 1440 pixels. At the narrowest size, Sandbar Cove moves below the pier.',
      'Leave that rule in the coastal style only.',
      'The change is scoped to coastal labels. The inland map still uses the original placement rule.'
    ]],
    ['Simplify the contour legend','tide-atlas','main','Claude',18,10,[
      'Can we cut the contour legend to three levels?', 'Use shallow, mid-depth and deep water. Keep exact depths on the lines themselves.',
      'Will the harbor still show depth in meters?', 'Yes. The depth labels are separate from the legend.',null,
      'Let’s check the printed chart next.', 'The lightest line remains visible on the grayscale proof.'
    ]],
    ['Rebuild the sunrise index','daybreak','feat/sunrise','Codex',17,16,[
      'Why does the first hour repeat on Sunday?', 'The index was built from local hours. Two samples share the same display label.',
      'Use UTC as the key and keep the local label.', 'The index now preserves both samples with unique timestamps.'
    ]],
    ['Trace a missing field note','field-notes','fix/import','Claude',17,11,[
      'Check why the salt marsh note went missing.', 'It has no heading. The importer skipped it before reading the first paragraph.',
      'Use the first sentence as its title.',null,'The note appears under the first sentence. The body is unchanged.'
    ]],
    ['Calibrate the print margins','tide-atlas','print/proof','Codex',17,8,[
      'Check the outer margin on the archived atlas.', 'The binding offset also shifted the outer margin by six millimeters.',
      'Keep the old harbor plate aligned.', 'The plate now uses its own print guide.'
    ],'/editions/tide-atlas'],
    ['Compare two tide stations','daybreak','main','Claude',16,15,[
      'Compare the morning readings for both stations.', 'They peak twelve minutes apart.', 'Show both in UTC.', 'The peaks occur at 06:24 and 06:36 UTC.'
    ]],
    ['Restore keyboard navigation','field-notes','ui/focus','Codex',16,9,[
      'Where does focus go after closing a note?', 'The list currently starts again at the first row.', 'Return to the same note.', 'Focus now returns to the opening button.'
    ]],
    ['Draft the route checklist','','','Claude',15,11,[
      'List the details we need for each route.', 'Start point, distance, surface, elevation and a short access note.', 'Include a survey date.', 'Added it above the access note.'
    ]]
  ]
  return Promise.all(stories.map(async ([title,project,branch,source,d,h,turns,path],i)=>{
    const cwd=path??(project?'/studio/'+project:'')
    const id='archive-'+(401-i)
    const codex=source==='Codex'
    const rows=codex?[{type:'session_meta',payload:{id,cwd,git:{branch}}}]:[]
    let role='user'
    turns.forEach((text,j)=>{
      const timestamp=new Date(Date.UTC(2026,5,d,h,6+j*3)).toISOString()
      if(codex) rows.push(text===null?{type:'compacted',timestamp}:
        {type:'response_item',timestamp,payload:{type:'message',role,content:[{type:role==='user'?'input_text':'output_text',text}]}})
      else rows.push({cwd,gitBranch:branch,sessionId:id,timestamp,...(text===null?
        {type:'system',subtype:'compact_boundary'}:{type:role,message:{content:text}})})
      if(text!==null) role=role==='user'?'assistant':'user'
    })
    const f=await Archive.read(new File([rows.map(x=>JSON.stringify(x)).join('\n')],[project||'route',i+1].join('-')+'.jsonl'))
    f.rows[0].exampleTitle=title
    return f
  }))
}
