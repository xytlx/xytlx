'use strict';
// A fictional one-day station comparison. The preview goes through the same
// notebook reader, raster checks and selection rules as a user-chosen file.
function sample(zh) {
  const c=document.createElement('canvas');
  c.width=1440;c.height=650;
  const ctx=c.getContext('2d');
  ctx.scale(2,2);
  ctx.fillStyle='#fff';ctx.fillRect(0,0,720,325);
  const indigo='#454bb7',teal='#138477',ink='#38435e';
  const names=zh?['外湾','内湾']:['Outer bay','Inner bay'];
  function label(value,x,y,align='left',bold=false) {
    ctx.fillStyle=ink;ctx.textAlign=align;
    ctx.font=(bold?'600 ':'')+'14px "Segoe UI", "Microsoft YaHei", sans-serif';
    ctx.fillText(value,x,y);
  }
  function line(x1,y1,x2,y2,col,w) {
    ctx.strokeStyle=col;ctx.lineWidth=w;
    ctx.beginPath();ctx.moveTo(x1,y1);ctx.lineTo(x2,y2);ctx.stroke();
  }
  label(zh?'水位（米）':'Water level (m)',0,21,'left',true);
  [indigo,teal].forEach((color,k)=>{
    const x=zh?546+90*k:468+127*k;
    ctx.setLineDash(k?[5,3]:[]);
    line(x,16,x+24,16,color,3);ctx.setLineDash([]);
    label(names[k],x+32,21);
  });
  const x=t=>42+648*t/24, y=v=>272-v*69;
  for(let i=0;i<=6;i++){
    line(42,y(i/2),690,y(i/2),'#dce1ef',1);
    label((i/2).toFixed(1),30,y(i/2)+4,'right');
    label(String(i*4).padStart(2,'0')+':00',x(i*4),300,'center');
  }
  function tide(t,k) {
    const phase=(t-4.2-k*1.25)*Math.PI/6.15;
    return 1.5+(k?.74:1.11)*Math.cos(phase)+.16*Math.sin((t-2)*Math.PI/12)+.07*Math.sin(2*phase);
  }
  const series=[0,1].map(k=>Array.from({length:241},(_,i)=>tide(i/10,k)));
  [indigo,teal].forEach((col,k)=>{
    const curve=new Path2D();
    series[k].forEach((v,i)=>curve.lineTo(x(i/10),y(v)));
    ctx.strokeStyle=col;ctx.lineWidth=3.1;ctx.lineJoin='round';ctx.lineCap='round';
    ctx.setLineDash(k?[7,6]:[]);ctx.stroke(curve);ctx.setLineDash([]);
    curve.lineTo(x(24),y(0));curve.lineTo(x(0),y(0));curve.closePath();
    const shade=ctx.createLinearGradient(0,48,0,277);
    shade.addColorStop(0,col+'28');shade.addColorStop(1,col+'03');
    ctx.fillStyle=shade;ctx.fill(curve);
    for(let t=0;t<=24;t+=2) {
      ctx.beginPath();ctx.arc(x(t),y(series[k][t*10]),3.5,0,Math.PI*2);
      ctx.fillStyle='#fff';ctx.fill();ctx.lineWidth=2;ctx.stroke();
    }
  });
  const markdown=source=>({cell_type:'markdown',source});
  const code=(execution_count,source,...outputs)=>({cell_type:'code',execution_count,source,outputs});
  const summary=series.map((values,i)=>{
    const lo=Math.min(...values),hi=Math.max(...values);
    return (zh?names[i]+'       ':names[i].padEnd(16))+[lo,hi,hi-lo].map(v=>v.toFixed(2).padStart(9)).join('');
  });
  return JSON.stringify({nbformat:4,nbformat_minor:4,metadata:{},cells:[
    markdown(zh?'海岸观测   /   2026 年 6 月\n# 奥尔德湾的潮汐变化\n两处模拟观测站记录了 24 小时内的水位变化。内湾的潮差较小，到达高潮的时间也较晚。':
      'Coastal observations   /   June 2026\n# Tides in Alder Sound\nA 24-hour comparison of two simulated tide gauges. The inner bay has a smaller tidal range and reaches high water later than the outer bay.'),
    code(1,'fig, ax = plot_tides(outer_bay, inner_bay)\nax.set_ylabel("Water level (m)")\nfig.show()',
      {output_type:'display_data',data:{'image/png':c.toDataURL().split(',')[1]}}),
    markdown(zh?'## 观测站汇总\n下表给出了每处观测站的最低水位、最高水位与潮差，单位为米。':
      '## Station summary\nMinimum and maximum water levels and the tidal range at each station, in metres.'),
    code(2,'print(station_summary(levels))',{output_type:'stream',name:'stdout',text:[
      zh?'观测站         最低     最高     潮差':'Station           Minimum  Maximum    Range',...summary].join('\n')}),
    markdown(zh?'## 采样说明\n每 6 分钟生成一个模拟读数，图中的圆点间隔为两小时。':
      '## Sampling notes\nThe simulation uses six-minute intervals. Open circles mark every two hours.'),
    code(3,'print(len(levels))',{output_type:'execute_result',data:{'text/plain':'241'}}),
    code(4,'compare_wind(levels)',{output_type:'error',ename:'ValueError',evalue:zh?'缺少模拟风速序列':'No simulated wind series available'}),
    code(null,''),
    markdown(zh?'本例仅用于演示，所有读数均为合成数据。':'Illustrative data only. All readings in this report are synthetic.')
  ]});
}
