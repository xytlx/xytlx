const {chromium}=require("playwright");
const fs=require("node:fs"), path=require("node:path"), os=require("node:os");
module.exports=async (channel,extension=false)=>{
  if(!["msedge","chrome"].includes(channel)) throw Error("Use msedge or chrome");
  const profile=fs.mkdtempSync(path.join(process.env.LX_TEST_ROOT||os.tmpdir(),"nutmeg-"));
  const context=await chromium.launchPersistentContext(profile,{
    channel,headless:process.env.LX_HEADED!=="1",viewport:{width:1440,height:900},
    locale:"zh-CN",ignoreDefaultArgs:["--disable-extensions"],
    args:["--no-first-run","--disable-background-networking","--disable-sync",
      ...(extension?["--enable-unsafe-extension-debugging"]:[])]
  });
  context.setDefaultTimeout(20000);
  return context;
};
