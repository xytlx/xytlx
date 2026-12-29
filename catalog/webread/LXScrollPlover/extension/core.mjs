export function checkSize(w,h){
  if(!Number.isInteger(w)||!Number.isInteger(h)||w<1||h<1||w>8192||w*h>96000000||h>120000)
    throw Error('large')
}

// All boundaries are absolute. Rounding each individual step would accumulate drift.
export function strip(end,y,h,total,scale){
  const origin=Math.round(y*scale)
  const bottom=Math.min(Math.round(total*scale),origin+Math.round(h*scale))
  if(origin>end||bottom<=end) throw Error('moved')
  return {start:end,skip:end-origin,height:bottom-end}
}

export function valid(r,w,h){
  return [r.x,r.y,r.width,r.height].every(Number.isInteger)&&r.x>=0&&r.y>=0&&
    r.width>0&&r.height>0&&r.x+r.width<=w&&r.y+r.height<=h
}

export function parts(rect){
  const result=[]
  const rows=Math.min(8192,Math.floor(16777216/rect.width))
  if(rows<1||!Number.isFinite(rows)) throw Error('large')
  for(let i=0;i<rect.height;i+=rows)
    result.push({...rect,y:rect.y+i,height:Math.min(rows,rect.height-i)})
  return result
}
