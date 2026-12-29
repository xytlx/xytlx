import {launch} from './driver.mjs'
import {readFileSync, writeFileSync} from 'node:fs'
const c=await launch(process.argv[2],process.argv[3])
try{
  const src=readFileSync('extension/icon.svg').toString('base64')
  const p=await c.attach((await c.send('Target.createTarget',{url:'about:blank'})).targetId)
  for(const size of [16,32,48,128]){
    const image=await p.js(`(async()=>{
      const img=new Image()
      img.src="data:image/svg+xml;base64,${src}"
      await img.decode()
      const canvas=document.createElement('canvas')
      canvas.width=canvas.height=${size}
      canvas.getContext('2d').drawImage(img,0,0,${size},${size})
      return canvas.toDataURL()
    })()`)
    writeFileSync('extension/icon'+size+'.png',Buffer.from(image.split(',')[1],'base64'))
  }
}finally{await c.close()}
