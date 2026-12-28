'use strict';
// The host owns the shoe. Cards are numbered by suit, then A through K.
const BJ=(()=>{
 const LIMIT=10,TURN=15000;
 const QUIPS=['庄家手下留情','再来一张！','这把稳了','你敢补吗？','我只想要个小点','别爆，别爆','见好就收','今天我坐庄','够特','2kb','jieshubu','玩得最好，运气最差'];
 function rand(n){
   const a=new Uint32Array(1),limit=4294967296-4294967296%n;
   do crypto.getRandomValues(a);while(a[0]>=limit);
   return a[0]%n
 }
 function shoe(){
   const d=Array.from({length:312},(_,i)=>i%52);
   for(let i=d.length-1;i>0;i--){const j=rand(i+1);[d[i],d[j]]=[d[j],d[i]]}
   return d
 }
 const val=c=>Math.min(c%13+1,10);
 function score(cards){
   let n=0,ace=false;
   for(const c of cards)if(c!=null){n+=val(c);if(c%13===0)ace=true}
   const soft=ace&&n<=11;
   return {n:n+(soft?10:0),soft}
 }
 const natural=cards=>cards.length===2&&score(cards).n===21;
 const fresh=()=>({players:[],queue:[],bank:null,dealer:[],hand:0,phase:'lobby',running:false,
   revision:0,turn:-1,history:[],logs:[],viewers:[],fun:true,hostId:'host',cap:0,solo:false});
 const player=(g,id)=>g.players.find(p=>p.id===id);
 function seat(g,id,name,bot=false){
   if(g.players.length>=LIMIT||player(g,id))return false;
   g.players.push({name,id,stack:1000,bought:1000,wins:0,online:true,playing:false,bot,hands:[],bet:0,last:50,delta:0,active:0});
   return true
 }
 function log(g,s){g.logs.unshift(s);g.logs.length=Math.min(24,g.logs.length)}
 function volunteer(g,p,on){
   if(typeof on!=='boolean'||p.departed||p.bot||g.queue.includes(p.id)===on)return false;
   if(on){
     // A volunteer joining between hands gets a turn before the last dealer repeats.
     const last=g.running?null:g.bank;
     if(last&&g.queue.at(-1)===last)g.queue.splice(g.queue.length-1,0,p.id);
     else g.queue.push(p.id)
   }else g.queue=g.queue.filter(id=>id!==p.id);
   return true
 }
 const eligible=p=>p.online&&!p.departed&&p.stack>=2;
 function nextBank(g){
   const count=g.solo?4:g.players.filter(eligible).length;
   if(count<2)return null;
   return g.queue.find(id=>{const p=player(g,id);return p&&eligible(p)&&p.stack>=3*(count-1)})||null
 }
 function rebuy(g,p){
   if(g.running||p.stack>=2||p.bought>1000&&!g.solo)return false;
   p.stack+=1000;p.bought+=1000;return true
 }
 function start(g,amount){
   if(g.running)return false;
   const bank=nextBank(g);
   if(g.solo){
     g.players=g.players.filter(p=>!p.bot);
     if(bank)['小麦','橘子','大黄'].forEach((name,i)=>seat(g,'bot'+i,name,true))
   }
   const count=g.players.filter(p=>eligible(p)&&p.id!==bank).length;
   if(!count)return false;
   g.bank=bank;g.autoDealer=false;g.hand++;g.turn=-1;g.running=true;g.revision++;g.phase='bet';g.dealer=[];
   // Divide the worst possible natural payout equally before bets are locked.
   g.cap=bank?2*Math.floor(player(g,bank).stack/(3*count)):null;
   for(const p of g.players){
     p.hands=[];p.active=0;p.delta=0;p.bet=0;p.playing=eligible(p)&&p.id!==bank;
   }
   if(g.solo)for(const p of g.players)if(p.playing)bet(g,p,p.bot?Math.min(g.cap,10*(rand(6)+1)):defaultBet(g,p,amount));
   return true
 }
 const maxBet=(g,p)=>Math.floor(Math.min(p.stack,g.cap??p.stack)/2)*2;
 function defaultBet(g,p,a){
   return Math.min(maxBet(g,p),Number.isSafeInteger(a)&&a>=2&&a%2===0?a:p.last)
 }
 function bet(g,p,a){
   if(g.phase!=='bet'||!p.playing||p.bet||!Number.isSafeInteger(a)||a<2||a%2||a>maxBet(g,p))return false;
   p.stack-=a;p.last=p.bet=a;
   if(g.players.every(q=>!q.playing||q.bet))deal(g);
   return true
 }
 function deal(g){
   g.shoe=shoe();g.phase='play';g.revision++;
   for(const p of g.players)if(p.playing)p.hands=[{cards:[],bet:p.bet}];
   for(let i=0;i<2;i++){
     for(const p of g.players)if(p.playing)p.hands[0].cards.push(g.shoe.pop());
     g.dealer.push(g.shoe.pop())
   }
   for(const p of g.players)if(p.playing&&natural(p.hands[0].cards))p.hands[0].done=true;
   advance(g)
 }
 function advance(g){
   for(const [i,p] of g.players.entries()){
     if(!p.playing||p.departed||natural(g.dealer))continue;
     const j=p.hands.findIndex(h=>!h.done);
     if(j>=0){g.turn=i;p.active=j;return}
   }
   g.phase='reveal';g.turn=-1
 }
 function liability(g){
   let total=0;
   for(const p of g.players)for(const h of p.hands){
     if(score(h.cards).n<=21)total+=h.bet*(!h.split&&natural(h.cards)?1.5:1)
   }
   return total
 }
 function options(g,p){
   if(!p||g.players[g.turn]!==p||!['play','dealer'].includes(g.phase))return {};
   if(g.phase==='dealer')return g.autoDealer?{}:{hit:true,stand:true};
   const h=p.hands[p.active];
   const enough=!g.bank||liability(g)+h.bet<=player(g,g.bank).stack;
   const two=h.cards.length===2&&p.stack>=h.bet&&enough;
   return {hit:true,stand:true,double:two,split:two&&!h.split&&val(h.cards[0])===val(h.cards[1])}
 }
 function act(g,id,a,rev){
   const p=player(g,id);
   if(rev!==g.revision||!['hit','stand','double','split'].includes(a)||!options(g,p)[a])return false;
   g.revision++;
   if(g.phase==='dealer'){
     if(a==='hit')g.dealer.push(g.shoe.pop());
     if(a==='stand'||score(g.dealer).n>=21){g.phase='settling';g.turn=-1}
     return true
   }
   const h=p.hands[p.active];
   if(a==='split'){
     p.stack-=h.bet;p.bet+=h.bet;
     p.hands=h.cards.map(c=>{
       const cards=[c,g.shoe.pop()];
       return {cards,bet:h.bet,split:true,done:val(c)===1||score(cards).n>=21}
     })
   }else{
     if(a==='double'){p.stack-=h.bet;p.bet+=h.bet;h.bet*=2;h.double=true}
     if(a!=='stand')h.cards.push(g.shoe.pop());
     h.done=a!=='hit'||score(h.cards).n>=21
   }
   advance(g);return true
 }
 function delta(h,dealer){
   const a=score(h.cards).n,b=score(dealer).n,bj=!h.split&&natural(h.cards);
   if(a>21)return -h.bet;
   if(natural(dealer))return bj?0:-h.bet;
   if(bj)return h.bet*1.5;
   return b>21||a>b?h.bet:a===b?0:-h.bet
 }
 function settle(g){
   let net=0;
   const bank=player(g,g.bank);
   for(const p of g.players)for(const h of p.hands){
     h.delta=delta(h,g.dealer);p.delta+=h.delta;p.stack+=h.bet+h.delta;net+=h.delta
   }
   if(bank){bank.stack-=net;bank.delta=-net}
   const rows=g.players.filter(p=>p.playing||p===bank).map(p=>{
     if(p.delta>0)p.wins++;
     return {name:p.name,id:p.id,delta:p.delta,hands:p.hands}
   });
   g.history.unshift({hand:g.hand,bank:g.bank,dealer:g.dealer,rows});g.history.length=Math.min(g.history.length,30);
   g.players=g.players.filter(p=>!p.departed);
   if(g.queue.includes(g.bank))g.queue.push(...g.queue.splice(g.queue.indexOf(g.bank),1));
   g.running=false;g.phase='result';g.turn=-1;delete g.shoe;g.revision++
 }
 function delay(g){
   if(!g.running)return 0;
   if(g.phase==='bet')return 20000;
   if(g.phase==='reveal')return 850;
   if(g.phase==='settling')return 850;
   const p=g.players[g.turn];
   if(!p||p.bot||p.departed||g.autoDealer)return 850;
   return g.solo?0:TURN
 }
 function timeout(g){
   if(!g.running)return false;
   if(g.phase==='bet'){
     for(const p of g.players)if(p.playing&&!p.bet)bet(g,p,defaultBet(g,p));
   }else if(g.phase==='reveal'){
     const needed=g.players.some(p=>p.hands.some(h=>score(h.cards).n<=21&&(h.split||!natural(h.cards))));
     g.phase=needed&&score(g.dealer).n<21?'dealer':'settling';
     if(g.phase==='dealer')g.turn=g.players.findIndex(p=>p.id===g.bank);
     g.revision++
   }else if(g.phase==='settling')settle(g);
   else if(g.phase==='dealer'){
     g.autoDealer=true;
     if(score(g.dealer).n<17)g.dealer.push(g.shoe.pop());
     if(score(g.dealer).n>=17){g.phase='settling';g.turn=-1}
     g.revision++
   }else{
     const p=g.players[g.turn],h=p.hands[p.active];
     return act(g,p.id,p.bot&&score(h.cards).n<16?'hit':'stand',g.revision)
   }
   return true
 }
 function vacate(g,id,why){
   const p=player(g,id);if(!p||p.departed)return false;
   p.departed=true;p.online=false;p.mic=false;p.voice='';
   log(g,p.name+' · '+why);g.queue=g.queue.filter(k=>k!==id);
   if(!g.running)g.players=g.players.filter(q=>q!==p);
   else if(g.phase==='bet'&&p.playing&&!p.bet){
     p.playing=false;
     if(g.players.every(q=>!q.playing)){g.running=false;g.phase='lobby';g.hand--;g.revision++}
     else if(g.players.every(q=>!q.playing||q.bet))deal(g)
   }else if(g.phase==='play'&&g.players[g.turn]===p){g.revision++;advance(g)}
   return true
 }
 function view(g){
   const {shoe,...state}=g;
   const out=JSON.parse(JSON.stringify(state));
   if(['play','reveal'].includes(g.phase))out.dealer[1]=null;
   return out
 }
 return {fresh,seat,score,natural,options,delta,volunteer,nextBank,rebuy,maxBet,defaultBet,start,bet,act,timeout,delay,vacate,view,rand,log,LIMIT,QUIPS,FUN_CD:1800}
})();
