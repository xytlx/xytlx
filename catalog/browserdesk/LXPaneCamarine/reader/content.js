'use strict';
// The two sample readings and the landscape prints are fictional.
const stories=[
[
  ['Field journal','A morning at North Point',
   'At first light the water was the color of slate. We walked out along the old harbor wall, counting the iron rings until we reached the one with a loop of blue rope.',
   'The first crossing',
   'At six the ferry slipped away from the stone steps. For a moment its wake drew two fine lines across the bay. Then the lines met the incoming swell, and the surface broke into little squares of light.',
   'We put a sheet of tracing paper over the map and marked the end of the wall. The lighthouse seemed much closer from here than it had from the station. Its red roof showed just above a fold in the hills.',
   'A moving shoreline',
   'By the time we returned, the beach below the wall was almost gone. The flat rock where we had left our lunch bag was now a small island. A gull stood on its highest point, looking down at the water.',
   'Mara made a second pencil line on the tracing paper. Between the two lines she wrote the times of our visits. The distance was only a few steps at the wall and nearly the length of the pier at the creek.',
   'In the keeper’s room',
   'The keeper had drawn the bay on the back of an envelope. He left out the roads, the warehouses and even the light. Instead he marked a pale seam in the water and three places where the current turned.',
   'We folded the envelope into the journal. Walking home, we could see the blue rope from the road. The iron ring itself had disappeared.'],
  ['海岸手记','北岬的清晨',
   '天刚亮，海水还是青灰色的。我们沿着旧港的石堤往外走，一路数着嵌在石头里的铁环，直到看见系着蓝绳的那一枚。',
   '第一班渡船',
   '六点，渡船从石阶旁悄悄驶离。船尾的浪在海湾里划出两道细线。细线遇上涌来的波浪，水面碎成了一格一格的亮光。',
   '我们把描图纸铺在地图上，标出石堤尽头的位置。从这里望去，灯塔比从车站看近得多，红色塔顶刚好从山脊的凹处露出来。',
   '移动的岸线',
   '等我们回来，堤下的沙滩几乎消失了。先前放午餐袋的那块平石变成了一座小岛。一只海鸥站在最高处，低头看水。',
   '玛拉在描图纸上又画了一条铅笔线，在两条线之间写下两次到访的时间。石堤边两条线只隔几步，到了小溪入海的地方，却几乎隔着一整座码头的距离。',
   '守塔人的小屋',
   '守塔人在信封背面画下海湾。他略去公路、仓库，连灯塔也没画，只标出水面上一道浅色的接缝，以及水流拐弯的三个位置。',
   '我们把信封折起来夹进日记。回家的路上，仍能从公路看见那段蓝绳，铁环却已经没入水中。']
],
[
  ['Coastal atlas','The shape of the inlet',
   'North Point shelters a narrow harbor between two ridges. From the eastern shore, the long stone wall and the ferry landing appear to form a single straight line.',
   'Two ways to read the map',
   'Start with the blue line that runs from the light to the old station. It follows the edge of the water at the time of the morning survey. The broken orange line records a second walk later that day.',
   'The two paths converge at the harbor wall. Farther south, where a shallow shelf extends from the mouth of the creek, the same paths enclose a broad crescent of sand.',
   'Fixed points',
   'Look for a small circle on the outer face of the wall. It marks the last iron ring above the steps. The crew used that ring to align their sketches before transferring either shoreline to the chart.',
   'The ferry landing is a less reliable guide. The wooden platform floats, turning slightly about its inner hinge as the water rises. Its position on this page belongs to the earlier survey.',
   'A note in the margin',
   'A pencil sketch on the reverse of the original sheet shows three short arrows and a dotted line. The keeper drew them from memory after watching the ferry cross the inlet.',
   'The arrows were left off the printed chart. In this edition the sketch sits beside the two walks, a reminder that a map can hold several different moments in the same small space.'],
  ['海岸图集','海湾的轮廓',
   '北岬在两道山脊之间围出一处狭长的港湾。从东岸望去，长长的石堤和渡船码头仿佛连成了一条直线。',
   '地图的两种读法',
   '先看从灯塔延伸到老车站的蓝线。这条线沿着清晨测绘时的水边绘制。橙色虚线则记录了当天稍晚沿岸行走的另一条路线。',
   '两条路线在港口的石堤处靠拢。再往南，小溪入海口伸出一片平缓的浅滩，两条线在这里围出一弯宽阔的月牙形沙地。',
   '固定的参照物',
   '留意石堤外侧的一个小圆圈。它标记的是石阶上方最后一枚铁环。测绘队先借这枚铁环对齐两张草图，再把两道岸线转绘到海图上。',
   '渡船码头就没有那么可靠了。木平台浮在水面上，水位升高时会绕着内侧的铰链轻轻转动。本页绘出的是清晨测绘时的位置。',
   '页边的铅笔画',
   '原图背面有一幅铅笔速写，画着三支短箭头和一道虚线。守塔人看完渡船穿过海湾，凭记忆画下了这些记号。',
   '印制海图时没有收录这些箭头。这一版把速写放在两次步行记录旁边，让读者在同一小块地方看见几个不同的时刻。']
]];
function seascape(warm){
  const [sky,mist,far,mid,water,near,ink,light]=warm
    ? ['#ffbf8a','#ffedcc','#ed9768','#cd6042','#ffab65','#9d483b','#4d3540','#fff6dc']
    : ['#8fd4de','#def2e9','#76b7c3','#3b8797','#4ca7b1','#165976','#123b52','#fff7db'];
  const sun=warm?284:465;
  let waves='',trees='';
  for(let i=0;i<104;i++){
    const x=(i*157)%900,y=151+(i*29)%85;
    waves+='<path d="M'+x+' '+y+'h'+(7+(i*17)%57)+'" opacity="'+(0.2+(i%4)*0.12)+'" stroke="'+(i%3?mist:near)+'" stroke-width="'+(1+i%2)+'"/>';
  }
  for(let i=0;i<30;i++){
    const x=(i*53)%202, y=150+Math.round(x*.08),h=(i*41)%55+37;
    trees+='<path d="M'+x+' '+y+'l13 -'+h+' 13 '+h+'Z"/>';
  }
  return '<svg class="art" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 900 240" preserveAspectRatio="xMidYMid slice" aria-hidden="true">'+
    '<rect width="900" height="240" fill="'+sky+'"/><circle cx="'+sun+'" cy="95" r="54" fill="'+light+'"/>'+
    '<path fill="'+mist+'" opacity=".8" d="M0 61h210l-48-5H0M638 37h262V24l-162 4-24 5ZM501 77h220l-52-4-15-5h-74l-16 4ZM240 104h221l-62-5h-80l-13 2Z"/>'+
    '<g transform="'+(warm?'translate(900 0) scale(-1 1)':'translate(0 0)')+'">'+
    '<path fill="'+far+'" d="M0 110 120 62 216 95 259 89 320 108 381 100 451 122 536 108 610 65 645 75 700 50 798 83 900 41V170H0Z"/>'+
    '<path fill="'+mid+'" d="M0 64 87 70 197 126 243 124 285 117 391 138 426 151 620 148 674 117 720 111 828 77 900 78V170H0Z"/>'+
    '<path fill="'+water+'" d="M0 146H900V240H0Z"/>'+waves+
    '<path fill="'+near+'" d="M900 98 852 106 824 127 757 135 711 148 615 152 624 157 900 165ZM0 84 113 132 207 134 258 149 341 154 367 168 0 182Z"/>'+
    '<path fill="'+light+'" opacity=".8" d="M417 153h102l-41 4h-35ZM465 162h29l-17 4h-44ZM410 176h101l-58 3ZM446 182h64l-41 3h-37ZM356 206h143l-95 4ZM460 218h74l-56 3Z"/>'+
    (warm?'<g transform="translate(385 94)"><path d="M-42 82H51L40 91H-26Z" fill="'+ink+'"/><path d="M0 0v83" stroke="'+ink+'" stroke-width="3"/><path fill="'+light+'" d="M-4 6V75H-41ZM4 23V75H40Z"/></g>':
    '<g transform="translate(235 25)"><path fill="'+ink+'" d="M-22 32H22V37H-22ZM-16 13H16V32H-16Z"/><path fill="#df6032" d="M-21 13 0 0 21 13ZM-16 37H16L23 136H-23Z"/><path fill="'+light+'" d="M-11 18H11V29H-11ZM-17 38H17L19 66H-19ZM-20 89H20L24 136H-24Z"/><path fill="'+ink+'" d="M-4 102h8v12h-8ZM-3 48h6v8h-6ZM-73 116l20-17 24 17v24h-44Z"/><path fill="'+mist+'" d="M-68 117h37v16h-37Z"/></g>')+
    '<g fill="'+ink+'">'+trees+'<path d="M0 124 112 138 171 153 220 149 251 152 274 163 301 165 333 191 229 194 189 207 217 211 265 240H0ZM900 174 854 168 826 184 801 186 771 201 704 213 664 240H900Z"/></g>'+
    '<path fill="'+near+'" d="M0 160 76 156 132 175 56 170ZM174 168l69-10 41 17-43-5-22 11ZM815 196l35-17 50 4v19l-39-13ZM301 207l19-10 38 11Z"/>'+
    '<path d="M370 48q10-2 16 7 3-10 14-12m-51 26q7-2 12 5 4-9 11-8m36-36q6-2 12 5 3-8 10-9" fill="none" stroke="'+ink+'" stroke-width="3" stroke-linecap="round"/></g></svg>';
}
if(typeof module!=='undefined')module.exports={stories,seascape};
