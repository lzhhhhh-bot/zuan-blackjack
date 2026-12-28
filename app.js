'use strict';
const $=s=>document.querySelector(s);
const esc=s=>String(s??'').replace(/[&<>"']/g,x=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[x]));
const btn=(a,label,cls='',arg='',off=false)=>'<button data-go="'+a+'" data-v="'+esc(arg)+'" class="'+cls+'" '+(off?'disabled':'')+'>'+label+'</button>';
const ib=(a,key,name)=>'<button class="square" data-go="'+a+'" title="'+name+'" aria-label="'+name+'">'+icon(key)+'</button>';
const put=(s,v)=>{const el=$(s);if(el.last!==v){el.innerHTML=v;el.last=v}};
const signed=n=>n>0?'+'+n:n===0?'±0':String(n);
const net=n=>'<b class="'+(n>0?'win':n<0?'loss':'draw')+'">'+signed(n)+'</b>';
let g,id,me,mode,room='',end=0,popup='',stake=50,sound=true,ctx,mic=false,asking=false,timer,previous=new Map(),prevHand=0,prevPhase='',prevTurn='',lastName='';
const find=k=>g.players.find(p=>p.id===k);
const name=k=>esc(find(k)?.name||'电脑');
const solo=()=>mode==='practice';
const host=()=>mode!=='guest';
const live=()=>['play','reveal','dealer','settling'].includes(g.phase);
const actor=()=>g.players[g.turn];
const queued=()=>g.queue.includes(id);
const bankName=()=>g.bank?name(g.bank):'电脑';
const round=()=>String(g.hand).padStart(2,'0');
const wagerLimit=()=>me?BJ.maxBet({...g,cap:g.phase==='bet'?g.cap:null},me):0;
function toast(s){
 const el=$('#toast');el.textContent=s;el.className='on';clearTimeout(timer);timer=setTimeout(()=>el.className='',2600)
}
function tone(notes,kind='sine'){
 if(!ctx||!sound||document.hidden)return;
 notes.forEach((n,i)=>{
   const t=ctx.currentTime+i*.088,o=ctx.createOscillator(),a=ctx.createGain();
   o.type=kind;o.frequency.value=n;a.gain.setValueAtTime(.048,t);a.gain.exponentialRampToValueAtTime(.0001,t+.23);
   o.connect(a);a.connect(ctx.destination);o.start(t);o.stop(t+.24)
 })
}
function slide(){
 if(!ctx||!sound||document.hidden)return;
 const n=ctx.sampleRate*.125,b=ctx.createBuffer(1,n,ctx.sampleRate),data=b.getChannelData(0);
 for(let i=0;i<n;i++)data[i]=(Math.random()-.5)*Math.sin(i/n*Math.PI)*.14;
 const src=ctx.createBufferSource(),f=ctx.createBiquadFilter();f.type='bandpass';f.frequency.value=2600;src.buffer=b;src.connect(f);f.connect(ctx.destination);src.start()
}
function nav(){
 put('#nav',ib('history','history','牌局记录')+ib('help','help','玩法说明')+ib('sound',sound?'sound':'mute',sound?'静音':'打开声音')+
 (solo()?btn('friends',icon('group')+'好友联机','gold'):(me?btn('mic',icon('mic')+(asking?'授权中':mic?'闭麦':'开麦'),mic?'green':''):'')+btn('room',icon('group')+'房间','gold')+ib('exit','exit','退出房间')))
}
function boardCards(cards,key,small=false){
 let old=previous.get(key)||[];
 previous.set(key,cards.slice());
 const values=cards.filter(c=>c!=null),score=BJ.score(values);
 const natural=values.length===2&&score.n===21&&!key.includes('split');
 const num=score.n>21?'爆 '+score.n:natural?'BJ':score.n;
 const badges='<span class="points '+(score.n>21?'bust':score.n===21?'perfect':'')+'">'+(score.soft&&score.n<21?'<small>软</small>':'')+num+'</span>';
 return '<div class="cards '+(cards.length>3?'many ':'')+(small?'small':'')+'" style="--gap:'+(cards.length<3?-.22:Math.min(-.29,(small?1.24:1.65)/(cards.length-1)-1))+'">'+cards.map((c,i)=>card(c,i,cards.length,i>=old.length||old[i]!==c)).join('')+(cards.length?badges:'')+'</div>'
}
function resultText(h){
 const n=BJ.score(h.cards).n;
 if(n>21)return '爆牌';
 if(!h.split&&BJ.natural(h.cards))return '天然 21 点';
 if(h.delta!=null)return h.delta>0?'获胜':h.delta<0?'落败':'和局';
 return h.done?'停牌':h.double?'加倍':''
}
function renderTable(){
 const b=g.phase==='lobby'?BJ.nextBank(g):g.bank,hasCards=g.dealer.length>0;
 const myBank=b===id,who=actor();
 const turn=live()&&who&&!g.autoDealer;
 const meActive=turn&&who===me;
 const group=!solo()||g.players.length>1;
 $('.table').classList.toggle('group',group);
 const result=g.phase==='result',myDelta=result&&g.history[0]?.rows.find(q=>q.id===id);
 const label='<i class="led"></i>'+(solo()?'单人练习':'房间 '+esc(room));
 put('#meta','<div class="mode">'+label+'<span>'+(g.hand?'第 '+round()+' 手':'等候入座')+'</span></div>'+
 (me?btn('queue',icon('bank')+(queued()?'已报名坐庄':'申请坐庄'),queued()?'enrolled':''):btn('sit','入座','gold')));
 put('#dealer','<div class="seatTag '+(g.phase==='dealer'?'active':'')+'">'+icon('bank')+(myBank?'我坐庄':b?name(b)+' · 庄家':'庄家')+(b&&find(b)?' <em>'+find(b).stack+'</em>':'')+'</div>'+
 (hasCards?boardCards(g.dealer,'bank'):'<div class="slots"><i></i><i></i></div>'));
 let focus=me;
 if(!me||myBank||!me.playing)focus=who?.playing?who:g.players.find(q=>q.playing);
 let middle='';
 if(hasCards&&focus?.hands.length){
   middle='<div class="hands '+(focus.hands.length>1?'split':'')+'">'+focus.hands.map((h,j)=>{
    const status=resultText(h);
    return '<div class="hand '+(who===focus&&focus.active===j?'acting':'')+'">'+boardCards(h.cards,focus.id+(h.split?'split':'')+j,focus.hands.length>1)+
     '<div class="wager">'+(focus!==me?'<span>'+esc(focus.name)+'</span>':'')+chip('red')+h.bet+(status?' · '+status:'')+(h.delta!=null&&focus!==me?' '+net(h.delta):'')+'</div></div>'
   }).join('')+'</div>';
 }else{
   middle='<div class="prompt"><strong>'+(g.phase==='bet'?(myBank?'你坐庄 · 等待下注':me?.bet?'已投入 '+me.bet+' 分':'本手下注'):solo()?'单人练习':'好友牌桌')+'</strong><p>'+(g.phase==='bet'?(g.bank?'庄家 '+bankName()+' · 每人上限 '+g.cap+' 分':'庄家由电脑担任'): '房间号 '+room+' · '+g.players.length+' / 10 人')+'</p></div>'
 }
 put('#mine',middle);
 const others=g.players.filter(p=>p.id!==id&&p.id!==b);
 put('#seats',others.map((p,i)=>'<button class="seat '+(p===who?'active':'')+'" data-go="inspect" data-v="'+p.id+'" style="--row:'+Math.floor(i/2)+';'+(i%2?'right':'left')+':3%"><strong>'+(p.mic?'◖ ':'')+esc(p.name)+'</strong><small>'+(!p.online?'离线':result&&p.playing?net(p.delta):p.hands.length?p.hands.map(h=>BJ.score(h.cards).n+'点').join('/'):(p.bet?'已投 '+p.bet:p.stack+' 分'))+'</small></button>').join(''));
 let msg=myDelta?(myDelta.delta>0?'本手获胜 ':myDelta.delta<0?'本手失利 ':'和局 ')+net(myDelta.delta):result?'本手结束':g.phase==='reveal'?'庄家开牌':g.phase==='settling'?'结算中':meActive?(myBank?'你坐庄 · 请行动':'轮到你了'):turn?'等待 '+esc(who.name):g.phase==='dealer'?'庄家补牌':g.phase==='bet'?'等待下注':g.phase==='lobby'?'等待开局':'';
 put('#float',msg?'<div class="status '+(result?'result':'')+'">'+msg+(end&&BJ.delay(g)>1000?'<span class="timer"></span>':'')+'</div>':'')
}
function controls(){
 const myTurn=!g.autoDealer&&actor()===me&&me&&['play','dealer'].includes(g.phase);
 let actions='';
 const total=g.players.reduce((sum,p)=>sum+p.bet,0);
 if(!me)actions=btn('sit','入座参赛','gold');
 else if(myTurn){
   const o=BJ.options(g,me);
   actions=btn('act',icon('plus')+'要牌','green','hit')+btn('act',icon('stand')+'停牌','coral','stand')+
     (g.phase==='dealer'?'':btn('act','<b>×2</b> 加倍','amber','double',!o.double)+btn('act',icon('split')+'分牌','blue','split',!o.split))
 }else if(g.phase==='bet'&&me.playing&&!me.bet){
   actions=btn('stake','调整投入','',null)+btn('bet',chip('red')+'确认 '+stake+' 分','gold')
 }else if(!g.running){
   if(me.stack<2&&(solo()||me.bought===1000))actions+=btn('buy','补 1000 分','gold');
   if(solo()&&me.stack>=2){
     if(!BJ.nextBank(g))actions+=btn('stake',chip('red')+'投入 '+stake,'');
     actions+=btn('start',(BJ.nextBank(g)?'坐庄发牌':'再来一手')+icon('arrow'),'gold')
   }else if(!solo()){
     if(host())actions+=btn('start',g.hand?'下一手':'开始发牌','gold','',!g.players.some(p=>p.online&&p.stack>=2&&p.id!==BJ.nextBank(g)));
     else actions+='<span>等待房主发牌</span>';
     if(g.hand)actions+=btn('history','查看结算')
   }
 }else actions='<span class="waiting">'+(me.id===g.bank?'你坐庄 · 已收注 '+total+' 分':!me.playing?'下一手入场':g.phase==='bet'?'已锁定 '+me.bet+' 分':g.phase==='dealer'?'等待庄家行动':'等待牌桌行动')+'</span>';
 const wallet='<div class="wallet">'+chip('golden','♠')+'<div><small>'+(me?'我的积分':'观战中')+'</small><strong>'+(me?me.stack.toLocaleString():'—')+'</strong></div></div>';
 put('#controls',wallet+'<div class="actions">'+actions+'</div><div class="right">'+(solo()?btn('stats',icon('history')+'本桌战绩','quiet'):btn('chat',icon('chat')+'<span>喊话</span>','quiet','',!me))+ '</div>')
}
function tick(){
 const t=$('.timer');if(t)t.textContent=Math.max(0,Math.ceil((end-Date.now())/1000))+'s'
}
function render(){nav();renderTable();controls();tick()}
function show(state,self,kind,code,until){
 const changed=state.hand!==prevHand||mode!==kind||room!==code;
 const oldCount=g?.dealer.length+(g?.players.flatMap(p=>p.hands).reduce((s,h)=>s+h.cards.length,0)||0);
 g=state;id=self;me=find(id);mode=kind;room=code;end=until;
 if(changed){previous.clear();prevPhase='';prevTurn='';prevHand=g.hand}
 if(!solo())Voice.sync(g,id);
 if(popup==='inspect'&&g.phase==='result')closeModal();
 const now=g.dealer.length+g.players.flatMap(p=>p.hands).reduce((s,h)=>s+h.cards.length,0);
 if(changed||g.phase!==prevPhase){
   if(popup==='busy'||popup==='stake'||popup==='room'||popup==='queue'&&g.phase==='bet')closeModal();
   if(me&&(g.phase==='bet'||!g.running))stake=Math.min(Math.max(2,wagerLimit()),me.last||50);
   if(g.phase==='result')tone(me?.delta>0?[523,659,784,1046]:me?.delta<0?[330,247]:[440,440]);
 }
 const key=g.phase+g.turn+':'+actor()?.active;
 if(key!==prevTurn&&actor()===me&&me&&live()){tone([650,840]);if(!['exit','','friends'].includes(popup))closeModal()}
 if(now>oldCount||g.phase==='dealer'&&prevPhase==='reveal')slide();
 prevPhase=g.phase;prevTurn=key;
 render();
 if(popup==='room')roomPanel();
 if(popup==='queue')queuePanel()
}
const dlg=$('#dialog');
function modal(key,title,body,sticky=false){
 popup=key;dlg.innerHTML='<div class="dialogHead"><h2>'+title+'</h2>'+(!sticky?ib('close','close','关闭'):'')+'</div>'+body;
 if(!dlg.open)dlg.showModal()
}
function closeModal(){popup='';dlg.close()}
dlg.addEventListener('cancel',e=>{e.preventDefault();if(popup!=='busy')closeModal()});
function friends(code=''){
 modal('friends','好友联机','<p>2–10 人同桌 · 语音默认关闭</p><label>昵称<input id="nick" maxlength="10" placeholder="输入昵称" value="'+esc(lastName)+'"></label><label>房间号<input id="code" maxlength="6" placeholder="创建房间时留空" value="'+esc(code)+'"></label><div class="buttons">'+btn('join','加入房间','green')+btn('watch','只看牌')+'</div>'+btn('create','创建房间','gold full')+'<p>进入好友桌会结束当前单人练习。</p>')
}
function queuePanel(){
 const next=BJ.nextBank(g);
 const need=3*Math.max(1,solo()?3:g.players.filter(p=>p.online&&p.stack>=2).length-1);
 modal('queue','自愿坐庄','<p>报名从下一手起生效，多人报名按顺序轮庄。取消后仍会完成当前手。</p><div class="box">预计下一庄 <b>'+(next?name(next):'电脑')+'</b></div><p>庄家可以自由要牌或停牌。好友桌限时 15 秒，超时按 17 点规则托管。输赢从庄家积分结算。</p><p>'+(solo()?'单人坐庄将对战 3 位电脑闲家。':'')+'每名闲家至少预留 3 分赔付，积分不足时跳过。本桌当前需 '+need+' 分。</p><div class="row">上庄队列 <b>'+ (g.queue.map(name).join(' → ')||'暂无')+'</b></div>'+btn('volunteer',queued()?'退出轮庄队列':'报名坐庄','gold full','',!queued()&&me.stack<need))
}
function roomPanel(){
 const rows=g.players.filter(p=>!p.departed).slice().sort((a,b)=>b.stack-a.stack);
 modal('room','好友牌桌 · '+room,'<div class="buttons">'+btn('copy',icon('copy')+'复制邀请链接','gold')+btn('queue',icon('bank')+'轮庄', '','',!me)+'</div><p>'+esc(Room.network()||(host()?'当前由你主持':'正在连接'))+' · '+rows.length+'/10 人</p>'+rows.map(p=>'<div class="row"><span>'+esc(p.name)+(p===me?' · 我':'')+(p.id===g.hostId?' · 房主':'')+(p.id===g.bank?' · 庄':'')+(!p.online?' · 离线':'')+'</span><b>'+p.stack+' 分</b>'+(host()&&me!==p?btn('kick','移出','tiny',p.id):'')+'</div>').join('')+'<p>观战 '+g.viewers.length+'/8　'+g.viewers.map(esc).join('、')+'</p>'+btn('exit','退出房间','full redtext'))
}
function stakePanel(){
 const top=wagerLimit();
 modal('stake','选择投入','<p>可用 '+me.stack+' 分，本手最多 '+top+' 分。投入为偶数，天然 21 点按 3:2 赔付。</p><div class="chips">'+[10,20,50,100,200].map((v,i)=>btn('set',chip(['bluechip','greenchip','red','purple','black'][i],v),'token',v,v>top)).join('')+'</div><div class="buttons">'+btn('adjust','−10','','-10')+'<input type="number" inputmode="numeric" min="2" max="'+top+'" step="2" id="amount" value="'+stake+'">'+btn('adjust','+10','','10')+'</div>'+btn('confirm','确定','gold full'))
}
const shortCards=cards=>cards.map(c=>'<b class="mini '+(Math.floor(c/13)%2?'red':'')+'">'+ranks[c%13]+suits[Math.floor(c/13)]+'</b>').join('');
function history(stats=false){
 const rows=g.history.flatMap(h=>h.rows.filter(q=>q.id===id));
 const n=rows.reduce((s,q)=>s+q.delta,0);
 modal('history',stats?'本桌战绩':'牌局记录',(me?'<div class="summary"><div>参与<b>'+rows.length+'</b></div><div>获胜<b>'+rows.filter(q=>q.delta>0).length+'</b></div><div>净得分'+net(n)+'</div></div>':'')+'<p>最近 30 手 · 仅使用虚拟积分</p>'+g.history.map(x=>'<article><strong>第 '+x.hand+' 手 · '+esc(x.rows.find(q=>q.id===x.bank)?.name||'电脑')+'坐庄</strong><p>'+shortCards(x.dealer)+'　'+BJ.score(x.dealer).n+' 点</p>'+x.rows.map(q=>'<div class="row"><span>'+esc(q.name)+(q.id===x.bank?' · 庄':'')+'</span><span>'+q.hands.map(h=>shortCards(h.cards)).join('<br>')+'</span>'+net(q.delta)+'</div>').join('')+'</article>').join('')+(!g.history.length?'<p>本手结算后将显示记录。</p>':''))
}
function help(){
 modal('help','21 点玩法','<h3>比庄家大，且不超过 21 点</h3><p>A 算 1 或 11，J、Q、K 算 10。A 计 11 时称软点。每手重洗 6 副牌，庄家一明一暗。闲家依次行动，再翻庄家底牌。</p><h3>要牌 · 停牌 · 加倍 · 分牌</h3><p>要牌多拿一张，停牌结束行动。前两张时可加倍投入，只补一张。同点值可分成两手并追加一份投入，每人限分一次。分 A 各补一张即停。可用积分或庄家赔付额度不足时，加倍和分牌不可用。</p><h3>胜负与积分</h3><p>首两张 A 配 10 点牌为天然 21 点，净赢投入的 1.5 倍，胜过普通 21 点。分牌后只算普通点数。普通胜局赢等额积分，同点退还，爆牌先输。庄家天然直接开牌。全部闲家爆牌或天然时无需再补。</p><h3>玩家轮庄</h3><p>点「申请坐庄」自愿报名。庄家自由补牌，可在不足 17 点时停牌。电脑或超时托管为 16 及以下补、软硬 17 及以上停。每名闲家下注上限按庄家可用分平均预留 3:2 赔付。无人报名时电脑坐庄。</p><h3>好友桌</h3><p>初始 1000 分，不足 2 分每人可补一次 1000 分。20 秒内下注，超时沿用上次投入并按上限调整。每次行动 15 秒，闲家超时停牌。中途入座下一手参与。支持掉线 30 秒保座与房主交接。仅供熟人娱乐，积分不能兑换。</p><p>单人练习首手自动投入 50 分，不限时。坐庄时对战电脑。</p>')
}
function act(a,v){
 switch(a){
 case 'close':return closeModal();
 case 'sound':sound=!sound;Voice.setSound(sound);nav();return toast(sound?'声音已开启':'游戏和语音已静音');
 case 'mic':return Voice.toggle();
 case 'help':return help();
 case 'friends':return friends();
 case 'room':return roomPanel();
 case 'copy':{
   const link=location.href.split('#')[0]+'#room='+room;
   return navigator.clipboard?.writeText(link).then(()=>toast('已复制邀请链接')).catch(()=>prompt('邀请链接',link))??prompt('邀请链接',link)
 }
 case 'create':case 'join':case 'watch':{
   const nick=Room.clean($('#nick').value),code=$('#code').value.trim().toUpperCase();
   if(!nick)return $('#nick').focus();
   if(a!=='create'&&!/^[A-Z2-9]{6}$/.test(code))return $('#code').focus();
   lastName=nick;try{localStorage.setItem('zabj-name',nick)}catch{}
   return a==='watch'?Room.watch(nick,code):Room.connect(nick,a==='create'?'':code)
 }
 case 'cancel':case 'leave':
   if(a==='leave')Room.leave();closeModal();location.hash='';return Room.practice();
 case 'exit':return modal('exit','退出房间？','<p>'+(host()&&Room.successor()?'将由 '+esc(Room.successor())+' 接任房主。':'')+'离桌后本手已投的积分按最终牌面结算。</p>'+btn('leave','确认退出','full coral'));
 case 'kick':return modal('kick','移出 '+name(v)+'？',btn('remove','确认移出','full coral',v));
 case 'remove':closeModal();return Room.send({type:a,id:v});
 case 'queue':return queuePanel();
 case 'volunteer':closeModal();Room.send({type:'bank',on:!queued()});return;
 case 'stake':return stakePanel();
 case 'set':$('#amount').value=v;return;
 case 'adjust':$('#amount').value=Math.max(2,Math.min(wagerLimit(),Number($('#amount').value)+Number(v)));return;
 case 'confirm':{
   const input=$('#amount');if(!input.value||!input.reportValidity())return;
   stake=Number(input.value);closeModal();controls();return
 }
 case 'buy':case 'start':case 'bet':case 'sit':return Room.send({type:a,hand:g.hand,amount:stake});
 case 'act':return Room.send({type:a,action:v,rev:g.revision});
 case 'history':case 'stats':return history(a==='stats');
 case 'chat':return modal('chat','快捷喊话','<div class="quips">'+BJ.QUIPS.map((s,i)=>btn('say',s,'',i)).join('')+'</div>');
 case 'say':closeModal();return Room.send({type:'fun',kind:'quip',index:+v,hand:g.hand});
 case 'inspect':{
   const p=find(v);if(!p)return;
   return modal('inspect',esc(p.name)+' · '+p.stack+' 分',p.hands.map(h=>'<div class="row"><span>'+shortCards(h.cards)+'</span><b>'+BJ.score(h.cards).n+' 点 · 投 '+h.bet+'</b> '+resultText(h)+'</div>').join('')||'<p>还没有手牌</p>')
 }
 }
}
document.addEventListener('click',e=>{
 const b=e.target.closest('[data-go]');if(!b||b.disabled)return;
 try{ctx??=new AudioContext();if(ctx.state==='suspended')ctx.resume()}catch{}
 tone([730],'triangle');act(b.dataset.go,b.dataset.v)
});
try{lastName=localStorage.getItem('zabj-name')||''}catch{}
$('.stacks').innerHTML=stack('black',6)+stack('red',3)+stack('golden',2);
$('#rack').innerHTML=['red','bluechip','greenchip','golden','black'].map(color=>'<div>'+Array.from({length:13},()=>chip(color)).join('')+'</div>').join('');
Voice.init((has,on,req)=>{mic=on;asking=req;if(g)nav()},toast,true);
Room.init({show,note:toast,voiceCapable:Voice.capable,signal:m=>Voice.signal(m),voiceStop:()=>Voice.stop(),
 busy(s){modal('busy','好友联机','<p>'+esc(s)+'</p>'+btn('cancel','取消','full'),true)},
 ready(msg){closeModal();if(msg)toast(msg)},
 fail(s,code){closeModal();Room.practice();friends(code);dlg.querySelector('p').textContent=s},
 network(){if(popup==='room')roomPanel()},
 fun(e){const p=find(e.from);if(p&&BJ.QUIPS[e.index])toast(p.name+'　'+BJ.QUIPS[e.index])}
});
Room.practice();setInterval(tick,250);
if(/^#room=[A-Z2-9]{6}$/i.test(location.hash))friends(location.hash.slice(6));
