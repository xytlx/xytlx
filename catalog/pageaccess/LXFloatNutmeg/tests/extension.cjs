const assert = require("node:assert/strict");
const fs=require("node:fs"),path=require("node:path");
const start=require("./context.cjs");
const [dir,channel]=process.argv.slice(2);
const pageURL="https://cinema.test/";
const assets=["Violet Hour","High Passage","Last Light"];
function scene(){
  return `<!doctype html><html lang="en"><meta charset="utf-8"><title>Field studies</title>
  <style>*{box-sizing:border-box}body{background:#f5f3ee;color:#20212b;margin:0;font:16px 'Segoe UI',sans-serif}
  header{border-bottom:1px solid #d6d3cd;padding:24px 5%;font-weight:700;letter-spacing:3px}
  header span{float:right;letter-spacing:1px;font-weight:400}main{max-width:950px;margin:42px 5%}
  h1{font:52px Georgia,serif;margin:0 0 8px}p{margin:0 0 34px;color:#58535f}
  article{display:grid;grid-template-columns:1fr 1fr;gap:32px}figure{margin:0}
  figure:last-child{grid-column:1/3;display:flex;gap:26px;align-items:center}
  figure:last-child video{width:calc(50% - 16px)}video{width:100%;aspect-ratio:16/9;border-radius:10px;display:block;background:#181623}
  figcaption{font:26px Georgia,serif;margin:13px 0}small{font:14px 'Segoe UI',sans-serif;display:block;margin-top:5px;color:#67606f}
  </style><header>FIELD STUDIES<span>Sample page · Motion collection</span></header>
  <main><h1>Light in motion</h1><p>Three animated landscapes &nbsp; / &nbsp; Original silent studies</p>
  <article>${assets.map((s,i)=>`<figure><video id="v${i}" aria-label="${s}" controls preload="auto" src="/${i}.webm"></video><figcaption>${s}<small>Film 0${i+1} &nbsp; / &nbsp; ${["Twilight","Alpine","Coast"][i]}</small></figcaption></figure>`).join("")}</article></main></html>`;
}
async function run(){
  const c=await start(channel,true);
  try {
    const p=c.pages()[0], d=await c.newCDPSession(p);
    const b=await c.browser().newBrowserCDPSession();
    const {id}=await b.send("Extensions.loadUnpacked",{path:path.resolve(dir)});
    const getWorker=()=>c.serviceWorkers().find(w=>w.url().startsWith("chrome-extension://"+id+"/"))
      || c.waitForEvent("serviceworker",w=>w.url().startsWith("chrome-extension://"+id+"/"));
    // CDP may acknowledge installation while the worker is still starting.
    // Check the real action listener without invoking it or granting tab access.
    const startup=await getWorker();
    assert.ok(await startup.evaluate(()=>chrome.action.onClicked.hasListeners()));
    console.log(channel,c.browser().version(),"MV3 installed, action listener ready");
    await c.route("**/*",async route=>{
      const u=new URL(route.request().url());
      if(u.hostname==="cinema.test"&&/^\/[012]\.webm$/.test(u.pathname)){
        const body=fs.readFileSync(path.resolve(__dirname,"../studio",u.pathname[1]+".webm"));
        return route.fulfill({body,contentType:"video/webm"});
      }
      if(u.hostname==="cinema.test"&&u.pathname==="/policy")return route.fulfill({contentType:"text/html",headers:{"Permissions-Policy":"picture-in-picture=()"},body:scene()});
      if(u.hostname==="cinema.test")return route.fulfill({contentType:"text/html",body:u.pathname==="/"?scene():"<p>No videos</p>"});
      if(u.hostname==="frame.test")return route.fulfill({contentType:"text/html",body:"<video></video>"});
      return route.abort();
    });
    const other=await c.newPage();
    await other.goto(pageURL+"clean");
    await p.bringToFront();
    await p.goto(pageURL);
    const {targetInfos}=await b.send("Target.getTargets",{filter:[{type:"tab"}]});
    const {targetId}=targetInfos.find(t=>t.url===pageURL);
    const clickAction=()=>b.send("Extensions.triggerAction",{id,targetId});
    const panel=p.locator("[data-lx-float]");
    assert.equal(await panel.count(),0);
    await clickAction();
    await panel.waitFor({state:"attached"});
    const rows=panel.locator(".row");
    await rows.nth(2).waitFor();
    assert.equal(await rows.count(),3);
    assert.equal(await panel.locator("#en").getAttribute("aria-pressed"),"true");
    if(process.env.LX_AXE){
      await p.addScriptTag({path:process.env.LX_AXE});
      const bad=await p.evaluate(async()=> (await axe.run(document.querySelector("[data-lx-float]"))).violations.map(e=>[e.id,e.nodes.map(n=>n.target)]));
      assert.deepEqual(bad,[]);
    }
    await p.waitForFunction(()=>[...document.querySelectorAll("video")].every(v=>v.readyState>=2));
    await p.evaluate(()=>{
      window.events=[];
      for(const v of document.querySelectorAll("video")){
        for(const type of ["enterpictureinpicture","leavepictureinpicture"])
          v.addEventListener(type,e=>events.push([v.id,type,e.isTrusted]));
      }
      document.querySelector("#v1").muted=true;
    });
    await rows.nth(1).getByText(/Muted/).first().waitFor();
    assert.equal(await other.locator("[data-lx-float]").count(),0);
    await panel.locator(".pin").nth(0).click();
    await p.waitForFunction(()=>document.pictureInPictureElement?.id==="v0");
    await rows.nth(1).locator(".toggle").click();
    await p.waitForFunction(()=>document.pictureInPictureElement?.id==="v1");
    await rows.nth(1).getByText("Return to page").first().waitFor();
    assert.ok(await p.evaluate(()=>[...document.querySelectorAll("video")].every(v=>v.paused)));
    if(process.env.LX_SHOTS) {
      await p.mouse.move(15,25);
      await p.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done()))));
      await p.screenshot({path:path.join(process.env.LX_SHOTS,"action.png")});
    }
    await rows.nth(1).locator(".toggle").click();
    await p.waitForFunction(()=>!document.pictureInPictureElement);
    assert.deepEqual(await p.evaluate(()=>events),[["v0","enterpictureinpicture",true],["v0","leavepictureinpicture",true],["v1","enterpictureinpicture",true],["v1","leavepictureinpicture",true]]);
    console.log("PASS trusted enter, switch, return and isolation");
    await rows.first().locator(".toggle").click();
    await p.waitForFunction(()=>!!document.pictureInPictureElement);
    await p.evaluate(()=>document.exitPictureInPicture());
    await rows.first().getByText("Float video").first().waitFor();
    await panel.getByText("Back on the page").waitFor();
    await panel.locator("button[aria-label='Minimize picker']").click();
    await panel.locator("button[aria-label='Show videos']").click();
    await rows.first().locator(".locate").click();
    assert.equal(await panel.locator(".pin.mark").count(),1);
    await p.evaluate(()=>document.querySelector("#v2").volume=.35);
    await rows.nth(2).getByText(/Volume 35%/).waitFor();
    await p.evaluate(()=>{
      const v=document.querySelector("#v0");v.disablePictureInPicture=true;
      document.querySelector("#v1").replaceWith(document.createElement("video"));
      const frame=document.createElement("iframe");frame.src="https://frame.test";document.body.append(frame);
      const frame2=document.createElement("iframe");frame2.srcdoc="<video></video>";document.body.append(frame2);
    });
    await rows.nth(3).waitFor();
    await panel.getByText(/different origin|cross-origin/i).first().waitFor();
    assert.ok(await rows.first().locator(".toggle").isDisabled());
    assert.equal(await panel.locator(".toggle:disabled").count(),3);
    assert.equal(await rows.filter({hasText:"High Passage"}).count(),0);
    await p.evaluate(()=>{
      document.querySelector("#v0").disablePictureInPicture=false;
      document.querySelectorAll("iframe")[1].contentDocument.querySelector("video").src="https://cinema.test/0.webm";
    });
    const nested=rows.filter({hasText:/Frame/}).locator(".toggle");
    await nested.focus();
    await nested.click();
    await p.waitForFunction(()=>document.querySelectorAll("iframe")[1].contentDocument.pictureInPictureElement);
    await nested.press("Enter");
    await p.waitForFunction(()=>!document.querySelectorAll("iframe")[1].contentDocument.pictureInPictureElement);
    console.log("PASS same-origin frame enter and keyboard exit");
    await panel.locator("#zh").click();
    await panel.getByText(/当前页/).first().waitFor();
    await panel.locator("#close").click();
    await panel.waitFor({state:"detached"});
    await clickAction();
    await panel.getByText(/当前页/).first().waitFor();
    await panel.locator("#en").click();
    for (const [width,zoom] of [[960,1],[1280,1.25],[1440,2]]){
      await d.send("Emulation.setDeviceMetricsOverride",{width:Math.floor(width/zoom),height:Math.floor(900/zoom),deviceScaleFactor:zoom,mobile:false});
      for(const lang of ["zh","en"]){
        await panel.locator("#"+lang).click();
        assert.ok(await panel.locator("section").evaluate(el=>el.scrollWidth<=el.clientWidth+1));
      }
    }
    await d.send("Emulation.clearDeviceMetricsOverride");
    await clickAction();
    await panel.waitFor({state:"detached"});
    await p.goto(pageURL+"empty");
    await clickAction();
    await panel.getByText(/No videos/).first().waitFor();
    await p.goto(pageURL+"policy");
    await clickAction();
    await panel.getByText(/Blocked by the browser/).first().waitFor();
    assert.equal(await panel.locator(".toggle:disabled").count(),3);
    await p.goto("chrome://extensions/");
    await clickAction();
    const worker=await getWorker();
    await worker.evaluate(async()=>{
      const [tab]=await chrome.tabs.query({active:true,currentWindow:true});
      for(let i=0;i<60;i++){
        if(await chrome.action.getBadgeText({tabId:tab.id})==="!"&&
          /regular|website/i.test(await chrome.action.getTitle({tabId:tab.id})))return;
        await new Promise(r=>setTimeout(r,50));
      }
      throw Error("No restricted-page feedback");
    });
    await p.goto(pageURL);
    await p.evaluate(()=>{
      const start=document.createElement("button");
      start.id="start";
      start.textContent="Play silent clip";
      start.onclick=()=>document.querySelector("#v0").play();
      document.body.prepend(start);
    });
    await p.locator("#start").click();
    await p.waitForFunction(()=>document.querySelector("#v0").currentTime>0);
    await clickAction();
    await rows.first().waitFor();
    await rows.first().locator(".toggle").press("Enter");
    await p.waitForFunction(()=>document.pictureInPictureElement?.id==="v0");
    assert.ok(await p.locator("#v0").evaluate(v=>!v.paused));
    await rows.first().locator(".toggle").click();
    await p.waitForFunction(()=>!document.pictureInPictureElement);
    assert.ok(await p.locator("#v0").evaluate(v=>!v.paused));
    console.log("PASS policy blocked, real user playback retained");
    await worker.evaluate(()=>chrome.storage.local.set({lang:"es"}));
    await clickAction();
    await panel.waitFor({state:"detached"});
    await clickAction();
    await panel.locator("#en[aria-pressed=true]").waitFor();
    await worker.evaluate(async()=>{
      const [tab]=await chrome.tabs.query({active:true,currentWindow:true});
      const result=await chrome.scripting.executeScript({target:{tabId:tab.id},func:()=>{
        Object.defineProperty(chrome.storage.local,"set",{value:async()=>{throw Error("unavailable")}});
        return true;
      }});
      if(!result[0].result)throw Error("Could not perform storage fault injection");
    });
    await panel.locator("#zh").click();
    await panel.getByText(/仅在本次/).waitFor();
    await panel.locator("#en").click();
    await panel.getByText(/session only/).waitFor();
    await panel.locator("#en").press("Escape");
    await panel.waitFor({state:"detached"});
    assert.equal(await p.evaluate(()=>document.querySelector("#v0").getAttribute("src")),"/0.webm");
    console.log("PASS replacement, frames, language memory and storage failure, empty and restricted-page recovery");
  } finally {await c.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1});
