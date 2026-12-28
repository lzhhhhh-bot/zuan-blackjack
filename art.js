'use strict';
const paths={
 group:'M15 20v-2a5 5 0 0 0-5-5H7a5 5 0 0 0-5 5v2M8.5 3a3.5 3.5 0 1 0 .01 7 3.5 3.5 0 0 0-.01-7M16 3.5a3.5 3.5 0 0 1 0 6.5M18 13a5 5 0 0 1 4 5v2',
 history:'M3 11a9 9 0 1 1 2.3 7M3 5v6h6M12 7v6l3 2',
 help:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M9 9a3 3 0 1 1 4 3c-1 .4-1 1-1 2m0 3h.01',
 sound:'M3 9h4l5-4v14l-5-4H3zM16 8q4 4 0 8m3-11q6 7 0 14',
 mute:'M3 9h4l5-4v14l-5-4H3zM16 9l6 6m0-6-6 6',
 bank:'M3 18h18M5 15 3 6l5 4 4-7 4 7 5-4-2 9z',
 mic:'M9 6a3 3 0 0 1 6 0v6a3 3 0 0 1-6 0zM5 11a7 7 0 0 0 14 0m-7 7v4',
 exit:'M10 4H4v16h6m-1-8h13l-5-5m5 5-5 5',
 plus:'M5 12h14m-7-7v14',close:'M6 6l12 12M18 6 6 18',
 hit:'M4 3h13v18H4zM9 12h8m-4-4v8M21 6v12',
 stand:'M6 13V6a1.75 1.75 0 0 1 3.5 0v5-7a1.75 1.75 0 0 1 3.5 0v7-6a1.75 1.75 0 0 1 3.5 0v7-4a1.75 1.75 0 0 1 3.5 0v7c0 8-10 9-14 4l-4-6q-1-3 2-2l4 4',
 split:'M2 9h8v12H2zm12 0h8v12h-8zM12 2v2M6 6l6-2 6 2',
 chat:'M4 4h16v14H9l-5 3zM8 11h.01M12 11h.01M16 11h.01',
 arrow:'M4 12h16l-6-6m6 6-6 6',
 copy:'M8 8h12v13H8zM4 16H3V3h12v1',
 reset:'M5 6v5h5m-5 0a8 8 0 1 1 2 7',
 book:'M12 5Q7 2 2 4v15q5-2 10 1 5-3 10-1V4q-5-2-10 1v15'
};
function icon(key){
 return '<svg class="icon" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="'+paths[key]+'"/></svg>'
}
const suits=['♠','♥','♣','♦'],ranks=['A','2','3','4','5','6','7','8','9','10','J','Q','K'];
const pipMap=[[],[[0,0]],[[0,-3],[0,3]],[[0,-3],[0,0],[0,3]]];
for(let n=4;n<=10;n++){
 const band=n>=9?[-3,-1,1,3]:n>=6?[-3,0,3]:[-3,3];
 const ps=band.flatMap(y=>[[-1,y],[1,y]]);
 if(n===5||n===9)ps.push([0,0]);
 if(n===7||n===8)ps.push([0,-1.5]);
 if(n===8)ps.push([0,1.5]);
 if(n===10)ps.push([0,-2],[0,2]);
 pipMap.push(ps)
}
function court(rank,suit){
 const queen=rank==='Q',king=rank==='K',red=suit%2;
 const bust='<g stroke="#192838" stroke-linejoin="round" stroke-width="1.35">'+
 '<path fill="#293f5b" d="M0 0h66v54H0z"/><path fill="#dfae47" d="M0 29L29 0h10L0 42zM43 0h5L0 48v-4z"/>'+
 '<path fill="#b42433" d="M0 46L29 28l37 7v19H0z"/><path fill="#f7d378" d="M0 40l15-9 43 23H40zM0 45l18 9H0z"/>'+
 '<path fill="#f0bb57" d="M51 38V7l4-5 4 5v31z"/><path fill="#feebc7" d="M55 9v27"/>'+
 '<path fill="'+(queen?'#da922f':'#243348')+'" d="M16 31L10 24l5-15 20-4 10 22-7 15-14-8-1 4z"/>'+
 '<path fill="#fff1cf" d="M23 13h16l2 7 4 4-4 1-1 7-8 1-5-5-3-3-3 1-2-6 4 1z"/>'+
 '<path fill="#17233a" d="M32 18l7-1-1 2-4 1zm5 10 4-1-2 2z"/>'+
 (king?'<path fill="#dfae47" d="M24 24l8 5 4-4 9 3-9 1 5 3-4 12-10-7z"/>':'')+
 (queen?'<path fill="#d8313a" d="M48 35l5-5 3 4 4-3 3 4-3 6-9-1z"/>':'')+
 '<path fill="#fff1cf" d="M46 45l4-5 9 1-3 8-6 1z"/>'+
 (king||queen?'<path fill="#f6bf4e" d="M15 15L9 2l10 5 4-6 7 5 6-6 6 5 5-3-6 13z"/><path fill="#c32230" d="M16 10l24-1-1 4H17z"/>':'<path fill="#d5303a" d="M11 15Q16-7 37 5l8 7-2 3z"/><path fill="#ffda69" d="M11 12l32-3 3 5-36 2z"/>')+
 '<path fill="#fff9e7" d="M0 0h13v20H0z"/><text x="6.4" y="15" font-size="15" text-anchor="middle" stroke="none" fill="'+(red?'#c42637':'#152238')+'">'+suits[suit]+'</text></g>';
 return '<svg class="court" viewBox="0 0 66 108">'+bust+'<g transform="translate(66 108) rotate(180)">'+bust+'</g></svg>'
}
function card(c,i,k,animate){
 const s=Math.floor(c/13),n=c%13+1,rank=ranks[n-1],sym=suits[s];
 const tag='<i>'+rank+'<b>'+sym+'</b></i>';
 const body=n>10?court(rank,s):pipMap[n].map(([x,y])=>'<span style="left:'+(50+x*15)+'%;top:'+(50+y*10.6)+'%;'+(y>0?'rotate:180deg;':'')+(n===1?'font-size:55cqw':'')+'">'+sym+'</span>').join('');
 return '<div role="img" aria-label="'+(c==null?'暗牌':sym+rank)+'" class="card '+(c==null?'back':s%2?'red':'')+(animate?' deal':'')+'" style="--rot:'+((i-(k-1)/2)*(k>4?1.8:4))+'deg;--delay:'+(animate?(i*90):0)+'ms">'+(c==null?'':tag+body+tag)+'</div>'
}
function chip(color='red',value=''){
 return '<i class="chip '+color+'"><b>'+value+'</b></i>'
}
function stack(color,n){
 return '<div class="stack">'+Array.from({length:n},(_,i)=>'<span style="bottom:'+i*7+'%">'+chip(color,'♠')+'</span>').join('')+'</div>'
}
