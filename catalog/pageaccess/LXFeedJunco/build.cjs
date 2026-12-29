const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const read=name=>fs.readFileSync(path.join(__dirname,name),'utf8').replace(/\r\n/g,'\n');
const write=(name,str)=>fs.writeFileSync(path.join(__dirname,name),str);
const words='const labels = '+JSON.stringify(JSON.parse(read('messages.json')),null,2)+';\n';
write('extension/labels.js',words);
const source=read('layout.html');
const omit=(mode)=>source.replace(new RegExp('<!--'+mode+'-->[\\s\\S]*?<!--end-->','g'),'').replace(/<!--(web|live|end)-->/g,'');
const shared=['labels.js','core.js','app.js'];
write('extension/popup.html',omit('web').replace('<!--head-->','<link rel="stylesheet" href="style.css">')
  .replace('<!--scripts-->',['page.js',...shared].map(s=>'<script src="'+s+'"></script>').join('\n')));
const js=shared.map(s=>read('extension/'+s)).join('\n');
const hash=crypto.createHash('sha256').update(js).digest('base64');
const header='<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; img-src data:; script-src \'sha256-'+hash+'\'; style-src \'unsafe-inline\'; base-uri \'none\'; form-action \'none\'">\n<style>'+read('extension/style.css')+'</style>';
const logo='data:image/svg+xml;base64,'+Buffer.from(read('icon.svg')).toString('base64');
write('LXFeedJunco.html',omit('live').replace('<!--head-->',()=>header).replace('src="32.png"','src="'+logo+'"')
  .replace('<!--landscape-->',()=>read('landscape.svg')).replace('<!--scripts-->',()=>'<script>'+js+'</script>'));
