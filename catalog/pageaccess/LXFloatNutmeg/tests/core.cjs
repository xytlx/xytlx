const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const core = () => require("../extension/core.js");
function sample() {
  const ownerDocument = { pictureInPictureEnabled:true, pictureInPictureElement:null,
    exitPictureInPicture(){ this.pictureInPictureElement=null; } };
  return { ownerDocument, isConnected:true, readyState:2, videoWidth:720, muted:false, volume:0.6,
    requestPictureInPicture(){ ownerDocument.pictureInPictureElement=this; } };
}
test("English fallback, explicit Chinese, inaccessible storage", () => {
  const {locale, preference} = core();
  for (const code of [undefined, "de", "zh", "zh-cn", {}, 4]) assert.equal(locale(code),"en");
  assert.equal(locale("zh-CN"),"zh-CN");
  assert.equal(preference(()=>{throw Error()}),"en");
  assert.equal(preference(()=>"zh-CN"),"zh-CN");
});
test("duration, live and sound", () => {
  const {clock,volume} = core();
  assert.deepEqual([NaN,-1,0,69.9,3601,Infinity].map(clock),["--:--","--:--","00:00","01:09","1:00:01","--:--"]);
  const v=sample();
  assert.equal(volume(v),60);
  v.muted=true;
  assert.equal(volume(v),0);
});
test("disabled, missing, blocked, failed and detached are never entered", async () => {
  for(const [fields,expect] of [[{readyState:0},"metadata"],[{videoWidth:0},"noVideo"],
    [{disablePictureInPicture:true},"blocked"],[{error:{}},"broken"],[{isConnected:false},"gone"],
    [{requestPictureInPicture:null},"unsupported"]]){
    const v=Object.assign(sample(),fields);
    assert.equal(await core().toggle(v),expect);
    assert.equal(v.ownerDocument.pictureInPictureElement,null);
  }
  const v=sample();v.ownerDocument.pictureInPictureEnabled=false;
  assert.equal(await core().toggle(v),"policy");
});
test("synchronous gesture, enter, switch, exit and external leave",async()=>{
  const a=sample(), b={...a};
  const enter=core().toggle(a);
  assert.equal(a.ownerDocument.pictureInPictureElement,a);
  assert.equal(await enter,"entered");
  assert.equal(await core().toggle(b),"entered");
  assert.equal(core().active(a),false);
  assert.equal(await core().toggle(b),"returned");
  assert.equal(b.ownerDocument.pictureInPictureElement,null);
  assert.equal(b.volume,0.6);
});
test("expired gestures and silent failures never claim success",async()=>{
  const v=sample();
  for(const [name,expect] of [["NotAllowedError","gesture"],["SecurityError","policy"],["NotSupportedError","unsupported"],["Error","retry"]]){
    v.requestPictureInPicture=()=>{throw {name}};
    assert.equal(await core().toggle(v),expect);
  }
  v.requestPictureInPicture=()=>{};
  assert.equal(await core().toggle(v),"retry");
});
test("only explicit, tab-scoped MV3 injection and local language access",()=>{
  const manifest = require("../extension/manifest.json");
  assert.equal(manifest.manifest_version,3);
  assert.deepEqual(manifest.permissions.sort(),["activeTab","scripting","storage"]);
  for (const key of ["host_permissions","commands","content_scripts","externally_connectable"]) assert.equal(manifest[key],undefined);
  for(const [size,file] of Object.entries(manifest.icons)){
    const data=fs.readFileSync(path.resolve(__dirname,"../extension",file));
    assert.equal(data.readUInt32BE(16),Number(size)); assert.equal(data.readUInt32BE(20),Number(size));
  }
});
test("both languages cover identical actions and failures",()=>{
  const {en,zh} = require("../extension/words.js");
  assert.deepEqual(Object.keys(en).sort(),Object.keys(zh).sort());
  for (const [k,value] of Object.entries(en)) assert.ok(value && zh[k],k);
});
