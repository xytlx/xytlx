'use strict'
// Minimal single-extension VSIX package, stored entries with fixed timestamps.
const fs=require('node:fs'),path=require('node:path'),zlib=require('node:zlib')
const {name,displayName,publisher,description,version,engines}=require('./package.json')
const cat=Buffer.concat
function crc(bytes){
 let v=0xffffffff
 for(const b of bytes){
   v^=b
   for(let i=0;i<8;i++)v=v&1?(v>>>1)^0xedb88320:v>>>1
 }
 return (v^0xffffffff)>>>0
}
function png(){
 const num=n=>{const b=Buffer.alloc(4);b.writeUInt32BE(n);return b}
 const chunk=(tag,data)=>{const b=cat([Buffer.from(tag),data]);return cat([num(data.length),b,num(crc(b))])}
 const raw=Buffer.alloc(128*513)
 const lines=[[34,26,34,102],[34,68,55,68],[78,45,78,26],[67,89,79,101],[79,101,103,73]]
 for(let i=0;i<20;i++){
  const point=t=>[55+23*(2*t-t*t),68-23*t*t]
  lines.push([...point(i/20),...point((i+1)/20)])
 }
 for(let y=0;y<128;y++)for(let x=0;x<128;x++){
   let solid=0,ink=0
   for(let j=0;j<4;j++)for(let i=0;i<4;i++){
     const X=x+(i+.5)/4,Y=y+(j+.5)/4
     if(Math.hypot(Math.max(0,Math.abs(X-64)-36),Math.max(0,Math.abs(Y-64)-36))>28)continue
     solid++
     if([34,78].some(cx=>Math.hypot(X-cx,Y-28)<13)||lines.some(([a,b,c,d])=>{
       const u=c-a,v=d-b,t=Math.max(0,Math.min(1,((X-a)*u+(Y-b)*v)/(u*u+v*v)))
       return (X-a-t*u)**2+(Y-b-t*v)**2<=36
     }))ink++
   }
   const w=solid?ink/solid:0
   raw.set([128-111*w,181-145*w,255-187*w,Math.round(255*solid/16)],y*513+1+x*4)
 }
 return cat([Buffer.from('89504e470d0a1a0a','hex'),chunk('IHDR',cat([num(128),num(128),Buffer.from([8,6,0,0,0])])),
    chunk('IDAT',zlib.deflateSync(raw)),chunk('IEND',Buffer.alloc(0))])
}
function archive(entries){
 const u16=n=>{const b=Buffer.alloc(2);b.writeUInt16LE(n);return b}
 const u32=n=>{const b=Buffer.alloc(4);b.writeUInt32LE(n);return b}
 const local=[],index=[]
 let offset=0
 for(const [key,bytes] of Object.entries(entries)){
   const p=Buffer.from(key),b=Buffer.from(bytes)
   const common=cat([u16(20),u16(2048),u16(0),u16(0),u16(33),u32(crc(b)),u32(b.length),u32(b.length),u16(p.length),u16(0)])
   const header=cat([u32(0x04034b50),common,p])
   local.push(header,b)
   index.push(cat([u32(0x02014b50),u16(20),common,Buffer.alloc(10),u32(offset),p]))
   offset+=header.length+b.length
 }
 const list=cat(index)
 return cat([...local,list,u32(0x06054b50),u32(0),u16(index.length),u16(index.length),u32(list.length),u32(offset),u16(0)])
}
function build(){
 const entries={
  '[Content_Types].xml':'<?xml version="1.0" encoding="utf-8"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">'+
   Object.entries({json:'application/json',html:'text/html',js:'application/javascript',cjs:'application/javascript',png:'image/png',txt:'text/plain',vsixmanifest:'text/xml'}).map(([ext,type])=>'<Default Extension="'+ext+'" ContentType="'+type+'"/>').join('')+'</Types>',
  'extension.vsixmanifest':'<?xml version="1.0" encoding="utf-8"?>'+
   '<PackageManifest Version="2.0.0" xmlns="http://schemas.microsoft.com/developer/vsx-schema/2011" xmlns:d="http://schemas.microsoft.com/developer/vsx-schema-design/2011"><Metadata>'+
   '<Identity Language="en-US" Id="'+name+'" Version="'+version+'" Publisher="'+publisher+'"/>'+
   '<DisplayName>'+displayName+'</DisplayName><Description xml:space="preserve">'+description+'</Description>'+
   '<Categories>Other</Categories><GalleryFlags>Public</GalleryFlags><Properties>'+
   '<Property Id="Microsoft.VisualStudio.Code.Engine" Value="'+engines.vscode+'"/>'+
   '<Property Id="Microsoft.VisualStudio.Code.ExtensionKind" Value="ui"/>'+
   '</Properties><License>extension/LICENSE.txt</License><Icon>extension/icon.png</Icon></Metadata>'+
   '<Installation><InstallationTarget Id="Microsoft.VisualStudio.Code"/></Installation><Dependencies/><Assets>'+
   '<Asset Type="Microsoft.VisualStudio.Code.Manifest" Path="extension/package.json" Addressable="true"/>'+
   '<Asset Type="Microsoft.VisualStudio.Services.Content.License" Path="extension/LICENSE.txt" Addressable="true"/>'+
   '<Asset Type="Microsoft.VisualStudio.Services.Icons.Default" Path="extension/icon.png" Addressable="true"/>'+
   '</Assets></PackageManifest>',
  'extension/icon.png':png()
 }
 for(const f of ['package.json','editor.cjs','core.js','locales.json','LXHunkTrellis.html','LICENSE'])
   entries['extension/'+(f==='LICENSE'?'LICENSE.txt':f)]=fs.readFileSync(path.join(__dirname,f))
 return archive(entries)
}
if(require.main===module)fs.writeFileSync(process.argv[2]||'LXHunkTrellis.vsix',build())
module.exports={archive,build}
