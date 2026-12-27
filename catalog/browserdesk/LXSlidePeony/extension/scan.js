'use strict';
// Serialized by scripting.executeScript. No closures, external scripts or page handlers.
function collectCards(wanted) {
  if (!/^https?:$/.test(location.protocol)) return {restricted:true};
  const result={rows:[], skipped:0, limited:false};
  const semantic='[itemtype$="/VideoObject"],.video-card,.video-item,.video-list-item,[data-video-id],ytd-rich-grid-media,ytd-video-renderer,ytd-playlist-video-renderer';
  const blocks=semantic+',article,li,tr,[role=listitem],.card,.item,figure';
  const excluded='input,textarea,select,form,button,script,style,template,noscript,[contenteditable],[hidden],[aria-hidden="true"],[inert]';
  const visible=e=>!!e && !e.closest(excluded) && e.getClientRects().length>0 &&
    (e.checkVisibility?e.checkVisibility({checkOpacity:true,checkVisibilityCSS:true}):getComputedStyle(e).visibility==='visible');
  function shown(el) {
    if (!visible(el)) return '';
    const walker=document.createTreeWalker(el,NodeFilter.SHOW_TEXT);
    let words=[], count=0, n;
    while ((n=walker.nextNode()) && count++<120) {
      if (visible(n.parentElement)) words.push(n.data.trim().slice(0,300));
    }
    return words.join(' ').replace(/\s+/g,' ').trim();
  }
  const candidates=new Set();
  let scanned=0;
  for (const a of document.querySelectorAll('a[href]')) {
    if (++scanned>6000) {result.limited=true;break;}
    const box=a.closest(semantic) || a.closest(blocks) || a.parentElement;
    if (!box || box===document.body || !visible(a) || !visible(box)) continue;
    if (candidates.has(box)) continue;
    candidates.add(box);
    if (candidates.size>1500 || (!wanted && result.rows.length>=500)) {result.limited=true;break;}
    const named='h1,h2,h3,h4,[itemprop=name],.title,.video-title,#video-title';
    const first=sel=>Array.from(box.querySelectorAll(sel)).find(visible);
    const titleNode=first(named);
    const link=titleNode?.closest('a[href]') || titleNode?.querySelector('a[href]') ||
      Array.from(box.querySelectorAll('a[href]')).find(x=>visible(x) && /\/(?:watch|video|videos|shorts|clip)[/?]/i.test(x.pathname)) || a;
    if (!visible(link)) continue;
    const raw=link.getAttribute('href')?.trim();
    if (!raw || raw.startsWith('#')) continue;
    const title=shown(titleNode) || shown(link);
    if (!title) continue;
    const meta=shown(box).replace(title,' ').trim();
    const read=(sel,re)=>shown(first(sel)) || (meta.match(re)?.[0]?.trim()||'');
    const duration=read('.duration,.video-duration,[itemprop=duration],.length',/(?<![\d:])(?:\d{1,4}:)?\d{1,5}:\d\d(?![:\d])|(?<![\d.])(?=\d+\s*(?:小时|h\b|分钟?|m\b|秒|s\b))(?:\d{1,4}\s*(?:小时|h)\s*)?(?:\d{1,5}\s*(?:分钟?|m)\s*)?(?:\d{1,6}\s*(?:秒|s))?(?![a-z]| *views?\b)/iu);
    const views=read('.views,.view-count,.video-views,[itemprop=interactionCount]',/(?:播放量\s*[:：]?\s*[\d,.]+\s*[千万亿]?|[\d,.]+\s*[kmb千万亿]?\s*(?:views?\b|次(?:播放|观看)|播放|观看))/iu);
    const date=read('time,.date,.published,[itemprop=datePublished],[itemprop=uploadDate]',/\d{4}[-/年]\d{1,2}[-/月]\d{1,2}日?|[a-z]{3,9} \d\d?,? \d{4}|\d\d? [a-z]{3,9} \d{4}|\d+ (?:day|week|month|year|hour)s? ago|\d+\s*(?:天|周|个月|年|小时)前/i);
    if (!box.matches(semantic) && !first('video') && !duration && !/\/(?:watch|videos?|shorts|clip)[/?]|\.(?:mp4|webm)$/i.test(link.pathname+link.search) && !(views && date)) continue;
    let u;
    try { u=new URL(link.href); } catch {result.skipped++;continue;}
    if (!/^https?:$/.test(u.protocol) || u.username || u.password || u.href.length>2048 ||
        title.length>240 || [duration,date,views].some(v=>v.length>80)) {result.skipped++;continue;}
    if (wanted) {
      if (u.href===wanted) {
        box.scrollIntoView({block:'center',behavior:'instant'});
        return true;
      }
    } else result.rows.push({title,url:u.href,date,views,duration});
  }
  return wanted?false:result;
}