const path=require('node:path')
const fs=require('node:fs')
const film=fs.readFileSync(path.join(__dirname,'../studio/harbor.webm'))
const srt='1\n00:00:00,000 --> 00:00:04,000\nA faint light at the harbor.\n\n2\n00:00:04,000 --> 00:00:09,000\nThe last boat has gone.\n\n3\n00:00:09,000 --> 00:00:14,000\nOne light stays on\nat the mouth of the bay.\n\n4\n00:00:14,000 --> 00:00:18,000\nThe water turns to copper.\n\n5\n00:00:18,000 --> 00:00:24,000\nTerns head for the cliffs.\n\n6\n00:00:24,000 --> 00:00:32,000\nTomorrow, we sail again.'
const file=(name,bytes)=>({name,mimeType:name.endsWith('.webm')?'video/webm':'text/plain',buffer:Buffer.from(bytes)})
async function shot(page,name) {
  if(process.env.LX_SHOTS)await page.screenshot({path:path.join(process.env.LX_SHOTS,name+'.png')})
}
module.exports={film,srt,file,shot}
