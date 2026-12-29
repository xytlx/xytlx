'use strict';
const discussion=[
  ['Mira Chen','2026-06-18','First light over the eastern cove. The lighthouse beam was still turning when we reached the bluff.',1],
  ['Theo Brooks','2026-06-18','Is the footbridge on the north trail open again? I’m planning a loop back through the meadows.',0],
  ['Iris Hale','2026-06-17','A pair of small sails in the afternoon light. The view from the old jetty was worth the detour.',2],
  ['Noah Park','2026-06-16','The tide starts to turn just after six. Meet at the blue gate if you’re joining the early walk.',0],
  ['Mira Chen','2026-06-15','White meadowsweet in bloom along the cliff path. Look for the tiny flowers just past the lighthouse.',3],
  ['Theo Brooks','2026-06-14','The north trail is clear as far as the footbridge. A temporary sign points down to the beach.',0],
  ['Iris Hale','2026-06-12','Clouds cleared at first light. We could see both headlands from the lookout.',4],
  ['Noah Park','2026-06-11','I left the field guides at the boathouse. Please return them there after the walk.',0],
  ['Mira Chen','2026-06-10','A quiet morning at the eastern cove, with the fishing boats still tied up at the pier.',2],
  ['Lena Birch','2026-06-09','Has anyone seen the herons by the footbridge this week?',0],
  ['Theo Brooks','2026-06-08','Two herons at first light yesterday, a little farther upstream than last year.',0],
  ['Lena Birch','2026-06-07','The lighthouse from the water. Next time I’ll take the path through the pines.',1]
].map(([author,date,text,art],index)=>({author,date,text,art,index,image:!!art,raw:author+' | '+date+' | '+text+(art?' [image]':'')}));
