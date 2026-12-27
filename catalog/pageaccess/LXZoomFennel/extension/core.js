(() => {
  'use strict';
  const clamp = (n,a,b) => Math.max(a,Math.min(n,b));
  const limit = (p,space) => space >= 0 ? space/2 : clamp(p,space,0);
  function lens(w,h,W,H) {
    if (![w,h,W,H].every(n => Number.isFinite(n) && n>0)) throw RangeError('dimensions');
    const v = {
      w,h,W,H,s:1,x:0,y:0,fitted:true,
      get width(){return w*this.s},
      get height(){return h*this.s},
      get fitScale(){return Math.min(this.W/w,this.H/h,16)},
      get min(){return Math.min(this.fitScale,.1)},
      pan(dx,dy){
        if (!Number.isFinite(dx+dy)) return;
        this.x=limit(this.x+dx,this.W-this.width);
        this.y=limit(this.y+dy,this.H-this.height);
      },
      center(){
        this.x=(this.W-this.width)/2;
        this.y=(this.H-this.height)/2;
      },
      fit(){this.s=this.fitScale; this.fitted=true; this.center()},
      actual(){this.s=1; this.fitted=false; this.center()},
      zoom(next,px=this.W/2,py=this.H/2){
        if(!Number.isFinite(next+px+py)) return;
        const s=clamp(next,this.min,16), k=s/this.s;
        this.s=s; this.fitted=false;
        this.pan((px-this.x)*(1-k),(py-this.y)*(1-k));
      },
      resize(width,height){
        if(![width,height].every(n=>Number.isFinite(n)&&n>0)) return;
        const dx=(width-this.W)/2, dy=(height-this.H)/2;
        this.W=width; this.H=height;
        if(this.fitted) this.fit();
        else {this.pan(dx,dy); if(this.s<this.min)this.zoom(this.min)}
      }
    };
    v.fit();
    return v;
  }
  const messages = {
    title:['Image inspector','图片查看器'],open:['Open image','打开图片'],sample:['Samples','示例图片'],
    landscape:['Alpine lake','高山湖泊'], chart:['Tidal profile','潮位曲线'], example:['Sample','示例'],
    local:['Local file','本地文件'], paste:['Pasted image','粘贴的图片'],
    install:['Extension setup','安装扩展'],close:['Close','关闭'],done:['Done','完成'],
    less:['Zoom out','缩小'],more:['Zoom in','放大'], fit:['Fit','适合窗口'],actual:['Actual size','原始尺寸'],
    reset:['Reset view','复位'],zoom:['Zoom','缩放'],pan:['Drag to pan','拖动平移'],
    scroll:['Scroll to zoom','滚轮缩放'],keys:['Shortcuts','快捷键'], original:['Intrinsic size','固有尺寸'],
    hint:['Zoom reveals existing detail only.','放大仅显示已有细节。'],
    overview:['Recenter the view','定位查看区域'],back:['Back to page','返回网页'],
    pick:['Select an image','选择图片'],choose:['Click a framed image or use Tab and Enter.','点击框内图片，或用 Tab 切换后按回车。'],
    noImage:['No visible images. Scroll to a loaded image and try again.','当前没有可用图片。请滚动到已加载的图片后重试。'],
    changed:['This image changed or disappeared. Return to the page and pick again.','图片已变化或移除。请返回网页重新选择。'],
    unavailable:['This page is restricted. Try a regular web page with an image.','此页面受限。请在含图片的普通网页上重试。'],
    fail:['Cannot display this image. Choose a different one.','无法显示这张图片。请选择其他图片。'],
    invalid:['Choose a valid PNG, JPEG, WebP, GIF or AVIF image up to 32 MB.','请选择 32 MB 以内的有效 PNG、JPEG、WebP、GIF 或 AVIF 图片。'],
    loading:['Opening image…','正在打开图片…'], big:['Image too large. Try up to 32 megapixels and 16,384 px per side.','图片过大。请使用不超过 3200 万像素且每边不超过 16,384 像素的图片。'],
    here:['Language changed for this session only.','仅本次使用所选语言。'],
    drop:['Drop an image to open','松开以打开图片'],fileHint:['Or drop a file or paste an image','也可拖入文件或粘贴图片'],
    popupHint:['Inspect an image already in view. Close the viewer to continue reading.','查看当前可见的图片。关闭后即可继续阅读。'],
    size:['Image','图片'],toggle:['Toggle actual size and fit','切换原始尺寸与适合窗口'],
    exit:['Return to the page','返回网页'],move:['Pan the image','平移图片'],drag:['Drag','拖动'],
    wheel:['Mouse wheel','鼠标滚轮'], dbl:['Double-click','双击'],help:['Viewer controls','查看操作'],
    guide1:['Unzip LXZoomFennel-Extension.zip into a folder you can keep.','将 LXZoomFennel-Extension.zip 解压到固定文件夹。'],
    guide2:['Open chrome://extensions or edge://extensions and enable Developer mode.','打开 chrome://extensions 或 edge://extensions，开启开发者模式。'],
    guide3:['Choose Load unpacked and select the folder containing manifest.json.','选择“加载已解压的扩展程序”，选中含 manifest.json 的文件夹。'],
    guide4:['On a web page, click LXZoomFennel in the toolbar, select an image and press Esc to return.','在普通网页点击工具栏中的 LXZoomFennel，选择图片，按 Esc 返回。'],
    offline:['This file works on local images. The extension works on web pages.','此文件用于本地图片。扩展用于查看网页图片。'],
    keyLang:['Language','语言'], pageImage:['Page image','网页图片'], cancel:['Cancel','取消'],
    chooseSample:['Choose a sample','选择示例'],privacy:['Only the language you choose is saved.','仅保存你选择的语言。']
  };
  const language = value => value==='zh-CN' ? value : 'en';
  const api={lens,messages,language};
  if (typeof module==='object' && module.exports) module.exports=api;
  else globalThis.LXZF=api;
})();
