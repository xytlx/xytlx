'use strict'
// Fictional observing notes. Input is kept identical across UI locales.
function example(name) {
  const choice=(index,content,finish_reason=null)=>({index,delta:{content},finish_reason})
  const split=s=>s.match(/\S+\s*/g)
  if(name==='cut') {
    const text='At dusk, the western sky was still bright enough to read the markings on the telescope. We waited for the first stars to appear above the ridge.\n\n'+
      'By 21:15, the Milky Way stretched from the southern horizon to the roof of the observatory. A narrow band of cloud drifted past the Summer Triangle, then broke apart.\n\n'+
      'We turned the telescope toward Saturn. Through the eyepiece, the rings appeared as a fine silver line, with a small shadow just'
    const frames=split(text).map(s=>'data: '+JSON.stringify({choices:[choice(0,s)]}))
    return frames.join('\n\n')+'\n\ndata: {"choices":[{"index":0,"delta":{'
  }
  if(name==='blocks'){
    const events=[{type:'message_start',message:{content:[]}}]
    for(const [index,notes] of [[0,'Three exposures were taken from the eastern platform. The first shows a thin crescent Moon against the last light of sunset.\n\n'],
      [2,'In the final exposure, a low bank of fog obscures the tree line. Above it, the brightest stars remain sharp and the sky is clear.']]){
      events.push({type:'content_block_start',index,content_block:{type:'text',text:''}})
      for(const text of split(notes))events.push({type:'content_block_delta',index,delta:{type:'text_delta',text}})
      events.push({type:'content_block_stop',index})
    }
    events.push({type:'message_delta',delta:{stop_reason:'end_turn'}},{type:'message_stop'})
    return events.map(e=>JSON.stringify(e)).join('\n')
  }
  const options=[
    split('Look for Jupiter above the eastern horizon after sunset. With binoculars, you may see its four largest moons lined up on either side of the planet.'),
    split('Venus rises before dawn this week. Find a clear view of the eastern horizon and look for a steady point of light above the pale band of sunrise.\n\nA small telescope will reveal its phase. Finish observing before the Sun rises, and keep the telescope pointed away from the Sun.')
  ]
  return Array.from({length:Math.max(...options.map(a=>a.length))},(_,i)=>JSON.stringify({
    choices:options.flatMap((a,k)=>i<a.length?[choice(k,a[i],i===a.length-1?'stop':null)]:[])
  })).join('\n')
}
