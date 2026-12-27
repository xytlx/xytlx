'use strict';
const sampleList = [
  ['Coastal walks in late spring','trails',3080],
  ['A field guide to cloud formations','atlas',1160],
  ['Making paper from plant fibers','workshop',734],
  ['Quiet rooms · Lighting studies','studio',345],
  ['Observations from the north ridge','atlas',92],
  ['Spring planting calendar','garden',62,'pinned'],
  ['Blue hour · Live session','sound',47,'audible'],
  ['Ideas for the next issue','notes',38,'grouped'],
  ['Wildflower index','herbarium',30,'discarded'],
  ['Mountain shelter checklist','trails',16],
  ['Print layout · First draft','studio',7,'muted'],
  ['Today’s reading','library',0,'active']
].map(([title,site,idleMinutes,flag])=>({title,url:'https://'+site+'.test/',idleMinutes,...(flag?{[flag]:true}:{})}));
