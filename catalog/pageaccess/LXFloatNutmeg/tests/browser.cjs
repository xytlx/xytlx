const assert=require("node:assert/strict");
const path=require("node:path");
const {pathToFileURL}=require("node:url");
const start=require("./context.cjs");
const [file,channel]=process.argv.slice(2);
const url=pathToFileURL(path.resolve(file)).href;
async function run(){
 const c=await start(channel);
 try{
  const p=c.pages()[0],errors=[];
  p.on("pageerror",e=>errors.push(e.message));
  await c.route(/^https?:/,r=>{errors.push("network");return r.abort()});
  const lang=()=>p.locator("html").getAttribute("lang");
  const v=p.locator("#screen video:not([hidden])");
  const ready=()=>p.waitForFunction(()=>document.querySelector("#screen video:not([hidden])")?.readyState>=2);
  const shot=async name=>{if(process.env.LX_SHOTS)await p.screenshot({path:path.join(process.env.LX_SHOTS,name+".png")})};
  await p.goto(url);await ready();
  await p.waitForFunction(()=>[...document.querySelectorAll("video")].every(v=>v.readyState>=2));
  const snapshot=await p.locator("main").ariaSnapshot();
  assert.match(snapshot,/heading "Violet Hour"/);
  assert.match(snapshot,/button "Picture-in-picture"/);
  const frames=await p.locator(".source canvas").evaluateAll(items=>items.map(el=>el.toDataURL()));
  assert.equal(new Set(frames).size,3);
  assert.equal(await lang(),"en");
  assert.equal(await p.locator(".source").count(),3);
  assert.ok(await v.evaluate(v=>v.paused));
  assert.equal(await p.evaluate(()=>localStorage.length),0);
  await shot("en");
  await p.locator("#play").focus();await p.keyboard.press("Enter");
  await p.waitForFunction(()=>document.querySelector("video").currentTime>0.15);
  await p.click("#play");
  const time=await v.evaluate(v=>v.currentTime);
  await p.click("#zh");assert.equal(await lang(),"zh-CN");
  assert.equal(await v.evaluate(v=>v.currentTime),time);
  await p.reload();await ready();assert.equal(await lang(),"zh-CN");
  await p.waitForFunction(()=>[...document.querySelectorAll("video")].every(v=>v.readyState>=2));
  await p.locator(".source").nth(1).click();await ready();
  await p.mouse.move(5,5);
  await shot("zh");
  await p.click("#help");await p.locator("dialog[open]").waitFor();
  await p.click("#close");await p.locator("dialog[open]").waitFor({state:"detached"});
  await p.click("#en");
  const current=await v.getAttribute("id");
  assert.equal(await lang(),"en");
  async function fullscreen(){
    await p.click("#full");
    await p.waitForFunction(()=>document.fullscreenElement||document.querySelector("#status").textContent.includes("Full screen is unavailable"));
    if(await p.evaluate(()=>!!document.fullscreenElement)){
      await p.click("#full");await p.waitForFunction(()=>!document.fullscreenElement);
      console.log("Full screen entered and returned");
    }else console.log("Browser refused full screen. Recovery message verified.");
  }
  await fullscreen();
  await p.evaluate(()=>{window.events=[];for(const type of ["enterpictureinpicture","leavepictureinpicture"])
    document.addEventListener(type,e=>events.push([e.type,e.isTrusted]),true)});
  await p.click("#pip");await p.waitForFunction(()=>document.pictureInPictureElement);
  assert.equal(await p.evaluate(()=>document.pictureInPictureElement.id),current);
  assert.ok(await p.locator("#pip").evaluate(b=>b===document.activeElement),"PiP action retains keyboard focus");
  await p.click("#pip");await p.waitForFunction(()=>!document.pictureInPictureElement);
  assert.deepEqual(await p.evaluate(()=>events),[["enterpictureinpicture",true],["leavepictureinpicture",true]]);
  await p.keyboard.press("ArrowRight");
  await p.waitForFunction(()=>document.querySelector("#screen video:not([hidden])").currentTime>=4.99);
  await p.keyboard.press("p");await p.waitForFunction(()=>!!document.pictureInPictureElement);
  await p.locator(".source").nth(2).click();
  await p.waitForFunction(()=>!document.pictureInPictureElement&&document.querySelector("h1").textContent==="Last Light");
  await p.locator(".source").nth(1).click();
  assert.ok(await v.evaluate(v=>v.paused&&v.currentTime>=4.99));
  await p.click("#guide");await p.keyboard.press("Escape");
  await p.locator("dialog[open]").waitFor({state:"detached"});
  await fullscreen();
  await p.setInputFiles("#files",{name:"bad.webm",mimeType:"video/webm",buffer:Buffer.from("bad")});
  await p.getByText(/can't play|cannot play/i).first().waitFor();
  const name="自选 <b>film & "+"a".repeat(100)+".webm";
  await p.setInputFiles("#files",{name,mimeType:"video/webm",buffer:require("node:fs").readFileSync(path.resolve(__dirname,"../studio/2.webm"))});
  await ready();await p.locator("h1").getByText(name,{exact:true}).first().waitFor();
  await p.click("#mute");assert.ok(await v.evaluate(v=>v.muted));
  await p.click("#mute");assert.ok(await v.evaluate(v=>!v.muted));
  await p.click("#pip");await p.waitForFunction(()=>!!document.pictureInPictureElement);
  await p.click("#pip");await p.waitForFunction(()=>!document.pictureInPictureElement);
  await p.click("#zh");assert.equal(await p.locator("h1").innerText(),name);
  await p.click("#en");await p.locator(".source").first().click();await ready();
  const d=await c.newCDPSession(p);
  if(process.env.LX_AXE)await p.addScriptTag({path:process.env.LX_AXE});
  for(const [width,zoom] of [[1440,1],[1280,1],[960,1],[1280,1.25],[1440,2],[960,2]]){
    await d.send("Emulation.setDeviceMetricsOverride",{width:Math.floor(width/zoom),height:Math.floor(900/zoom),deviceScaleFactor:zoom,mobile:false});
    for(const code of ["zh","en"]){
      await p.click("#"+code);
      assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),width+"/"+zoom);
      if(process.env.LX_AXE&&width===1280&&zoom===1){
        const bad=await p.evaluate(async()=> (await axe.run()).violations.map(e=>[e.id,e.nodes.map(n=>n.target)]));
        assert.deepEqual(bad,[]);
      }
    }
  }
  await p.evaluate(()=>localStorage.setItem("LXFloatNutmeg.lang","fr"));
  await p.reload();assert.equal(await lang(),"en");
  await p.addInitScript(()=>Object.defineProperty(window,"localStorage",{get(){throw Error("blocked")}}));
  await p.reload();await ready();assert.equal(await lang(),"en");
  await p.click("#zh");assert.equal(await lang(),"zh-CN");
  await p.click("#en");assert.equal(await lang(),"en");
  await p.evaluate(()=>document.querySelector("video").disablePictureInPicture=true);
  await p.click("#zh");
  assert.ok(await p.locator("#pip").isDisabled());
  await p.evaluate(()=>document.querySelector("video").disablePictureInPicture=false);
  await p.click("#en");assert.ok(await p.locator("#pip").isEnabled());
  assert.deepEqual(errors,[]);
  console.log(channel,c.browser().version(),"PASS file, playback, real PiP events, language, storage, keyboard, recovery, desktop viewport matrix",process.env.LX_AXE?"axe":"");
 }finally{await c.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1});
