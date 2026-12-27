// Synthetic snapshots. The release and issue names are data in either language.
function example(){
  const rows=[]
  const parts=[
    ['atlas/console','Console 2.4','2027-01-21',3,[
      'Keep filters when switching workspaces','Align the keyboard shortcut overlay','Handle expired invite links',
      'Export the active view','Update date selector','Scale the activity panel','Add high contrast tokens','Pin saved searches','Sync toolbar labels','Retain column widths']],
    ['atlas/gateway','API v3','2027-01-18',2,[
      'Retry stalled upload sessions','Validate pagination cursors','Add cache headers','Support a dry run','Limit response size','Audit error strings','Check response dates','Rebuild client fixtures']],
    ['atlas/desktop','Winter build','2027-01-21',2,[
      'Restore window position on restart','Recheck offline startup','Update file associations','Persist shortcuts','Bundle default themes','Check title bar spacing']],
    ['atlas/handbook','Docs 2.4','2027-01-21',1,[
      'Publish the migration checklist','Review quickstart','Index new settings','Check examples','Add release notes','Fix sidebar links','Record API changes','Retire old references']]
  ]
  parts.forEach(([repo,milestone,due,n,titles],j)=>{
    titles.forEach((title,i)=>{
      const item={repo,title,number:482-j*93-i*7,milestone,milestone_due:due,state:i<n?'open':'closed',updated_at:'2026-12-'+(26-i)}
      if(i===n||(!i&&j===1))rows.push({...item,state:i===n?'open':'closed',updated_at:'2026-12-11'})
      rows.push(item)
    })
    if(j<3)rows.push({repo,number:505,title:['Review status colors','Track request latency','Explore a compact layout'][j],state:'open'})
    if(j<2)rows.push({repo,number:510,title:['Refresh icon sizes','Update response types'][j],state:'open',milestone,type:'pr'})
  })
  const w=Tamarack.parse(rows)
  w.target.name='Aurora 2.4'
  w.target.due='2027-01-21'
  return w
}
