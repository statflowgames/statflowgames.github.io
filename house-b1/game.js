'use strict';
(() => {
const W=1280,H=720, canvas=document.querySelector('canvas'), c=canvas.getContext('2d',{alpha:false}),
  pi=Math.PI,tau=pi*2, clamp=(x,a,b)=>Math.min(b,Math.max(a,x)), rand=(a,b)=>a+(b-a)*Math.random(),
  hyp=Math.hypot, dist=(a,b)=>hyp((a.x-b.x),(a.y-b.y)*1.35), rngSign=()=>Math.random()<.5?1:-1;
const art={}, frames={}, font='"Malgun Gothic","Apple SD Gothic Neo","Noto Sans KR",sans-serif';
let rotated=false,scale=1, clock=0, time=0, last=0, freeze=0, shake=0, red=0, fade=0, overlay='', toast='', toastT=0, talk='', talkT=0;
let p,run,checkpoint,floor,world,foes,bullets,fx,pal,gate,loot,target,clickEnemy,moveGoal,phase,wave,wait,elapsed,combo=0;
let keys=new Set(),stick=null,press=null,buttons=[],hover={x:-1,y:-1},queued=0,confirmTimer=0,walkIndex=0;
const saveKey='cheap-house.b1.checkpoint.1', soundKey='cheap-house.sound.1';
let repeat=0,loopKills=0,manualFor=0,charge=0,burstT=0,burstX=0,burstY=0;
const PATROL_MS=30000, MAX_TRIPS=240, MAX_POTS=5;
let sound=true,ac,master,musicAt=0,beat=0,noise;
try{sound=localStorage.getItem(soundKey)!=='0'}catch{}
function audio(){
  if(!sound||!window.AudioContext)return;
  if(!ac){
    ac=new AudioContext(); master=ac.createGain();master.gain.value=.42;master.connect(ac.destination);
    noise=ac.createBuffer(1,ac.sampleRate*.35,ac.sampleRate);
    const data=noise.getChannelData(0);for(let i=0;i<data.length;i++)data[i]=rand(-1,1);
  }
  if(ac.state==='suspended')ac.resume().catch(()=>{});
}
function tone(freq,len,amp=.18,kind='sine',delay=0,to=freq){
  if(!ac||!sound)return;
  const start=ac.currentTime+delay,o=ac.createOscillator(),v=ac.createGain();
  o.type=kind;o.frequency.setValueAtTime(freq,start);o.frequency.exponentialRampToValueAtTime(to,start+len);
  v.gain.setValueAtTime(.0001,start);v.gain.exponentialRampToValueAtTime(amp,start+.009);v.gain.exponentialRampToValueAtTime(.0001,start+len);
  o.connect(v);v.connect(master);o.start(start);o.stop(start+len+.02);
}
function air(hz,d=.13,g=.18){
  if(!sound||!ac)return;const b=ac.createBufferSource(),f=ac.createBiquadFilter(),v=ac.createGain(),a=ac.currentTime;
  b.buffer=noise;f.type='bandpass';f.frequency.value=hz;v.gain.setValueAtTime(g,a);v.gain.exponentialRampToValueAtTime(.001,a+d);
  b.connect(f);f.connect(v);v.connect(master);b.start(a);b.stop(a+d);
}
const chime=(...ns)=>ns.forEach((f,i)=>tone(f,.43,.21,'sine',.075*i));
function music(){
  if(!sound||!ac||overlay||ac.currentTime<musicAt)return;
  const n=beat++%16, f=([0,7,14,19,16,14,7,14,-3,4,12,16,7,16,14,7])[n],
    h=(floor===0?146.83:floor===3?110:130.81)*Math.pow(2,(f-(floor&&[4,9,11,13].includes(n)?1:0))/12);
  tone(h,1.3,.05,'triangle');if(n%4===0)tone(h/2,1.9,.086);
  if(n%3===1)tone(h*2,.92,.031);
  musicAt=ac.currentTime+(floor===3?.26:floor?.44:.5);
}
function size(){
  rotated=matchMedia('(orientation:portrait) and (max-width:900px)').matches;
  const box=document.body, w=box.clientWidth,h=box.clientHeight, st=getComputedStyle(box);
  const ww=w-parseFloat(st.paddingLeft)-parseFloat(st.paddingRight),hh=h-parseFloat(st.paddingTop)-parseFloat(st.paddingBottom);
  const z=Math.min((rotated?hh:ww)/W,(rotated?ww:hh)/H);
  canvas.style.width=W*z+'px'; canvas.style.height=H*z+'px';
  canvas.style.position='absolute';
  canvas.style.left=(parseFloat(st.paddingLeft)+(ww-W*z)/2)+'px';
  canvas.style.top=(parseFloat(st.paddingTop)+(hh-H*z)/2)+'px';
  const s=clamp(Math.max(1,z*devicePixelRatio),1,isTouch?1.2:1.6);
  canvas.width=Math.round(W*s);canvas.height=Math.round(H*s);scale=canvas.width/W;
  c.setTransform(scale,0,0,scale,0,0);c.imageSmoothingQuality='high';
}
const loadImage=async name=>{
  const img=new Image();img.src=embedded?embedded[name]:'art/'+name+'.webp';await img.decode();art[name]=img;
  document.getElementById('loading').value++;
};
// Atlas bounds include the white-space margins from the animation drawings.
function tiles(name,rects){
  frames[name]=rects.map(([x,y,w,h])=>({img:art[name],x,y,w,h}));
}
function setupFrames(){
  tiles('hero',[[100,2,296,439],[499,3,352,415],[958,10,322,429],[1380,8,343,432],
    [84,444,313,440],[482,465,395,415],[928,496,371,381],[1361,459,371,424]]);
  tiles('cast',[[75,39,289,303],[389,68,300,272],[726,76,344,231],[1083,80,321,237],
    [38,366,336,356],[380,361,341,362],[768,435,253,254],[1073,382,317,330],
    [44,788,321,246],[409,750,297,294],[760,754,264,289],[1071,721,350,324]]);
  tiles('icons',[[44,70,366,333],[463,40,389,377],[901,39,410,365],[1360,43,374,362],
    [52,465,326,406],[475,493,364,365],[899,509,411,336],[1415,459,271,405]]);
}
function img(atlas,id,x,y,h,flip=false,alpha=1,center=.5,anchor=1){
  let s=frames[atlas][id],w=h*s.w/s.h;
  c.save();c.globalAlpha*=alpha;c.translate(x,y);if(flip)c.scale(-1,1);
  c.drawImage(s.img,s.x,s.y,s.w,s.h,-w*center,-h*anchor,w,h);c.restore();
}
const ico=(id,x,y,h,a=1)=>img('icons',id,x,y,h,false,a,.5,.5);
const cast=(id,x,y,h,left=false,a=1)=>img('cast',id,x,y,h,left,a);
const floors=['우리 집','지하 1층','지하 2층','지하 3층'], titles=['비 오는 이삿날','낡은 저장고','물빛 회랑','버섯 왕의 알현실'];
function emptyRun(){
  return {level:0,gold:0,power:0,pet:false,perk:'',pots:2,kills:0,won:false,time:0,
    auto:true,cleared:0,stage:'entry',patrol:{at:0,trips:0,gold:0,potions:0,carry:0}};
}
function read(){
  const fresh=emptyRun();
  try{
    const r=JSON.parse(localStorage.getItem(saveKey));
    if(!r||![0,1,2,3].includes(r.level))return fresh;
    // The first release only saved floor entrances. Infer unlocked floors without backdating rewards.
    const restored={...fresh,...r,patrol:{...fresh.patrol,...r.patrol}};
    restored.cleared=clamp(Math.max(restored.cleared,r.won?3:r.level-1),0,3);
    if(restored.cleared&&!restored.patrol.at)restored.patrol.at=Date.now();
    return restored;
  }catch{return fresh}
}
function save(){try{localStorage.setItem(saveKey,JSON.stringify(checkpoint));}catch{}}
function commit(){checkpoint={...run};save()}
// The live run and the floor checkpoint share this ledger. Only full trips earn income.
// The balance, elapsed time and collection cursor go to storage in one record.
function settlePatrol(now=Date.now()){
  if(!run.cleared)return;
  const t=run.patrol;
  if(!t.at){t.at=now;save();return}
  const elapsed=Math.floor((now-t.at)/PATROL_MS);
  if(elapsed<=0)return;
  t.at+=elapsed*PATROL_MS;
  const count=Math.min(elapsed,MAX_TRIPS-t.trips);
  t.trips+=count;t.gold+=count*run.cleared;
  t.carry+=count;t.potions+=Math.floor(t.carry/20);t.carry%=20;
  save();
}
function unlockPatrol(){
  settlePatrol();
  run.cleared=Math.max(run.cleared,floor);
  if(!run.patrol.at)run.patrol.at=Date.now();
}
function collect(){
  settlePatrol();
  const t=run.patrol;
  if(!t.trips){modal('');return}
  const pots=Math.min(t.potions,MAX_POTS-run.pots);
  const coins=t.gold+(t.potions-pots)*3;
  run.gold+=coins;run.pots+=pots;
  checkpoint.gold+=coins;checkpoint.pots=Math.min(MAX_POTS,checkpoint.pots+pots);
  t.gold=0;t.potions=0;t.trips=0;
  save();modal('');burst(p.x,p.y-55,24,'#ffd460');chime(587,784,988,1175);
  note('순찰 보상   +'+coins+' 골드'+(pots?'    회복약 +'+pots:''),2.4);
}
function onReturn(){
  if(!p||!run.cleared)return;
  settlePatrol();
  if(run.patrol.trips&&(!overlay||overlay==='pause'))modal('patrol');
}
function clearKeys(){keys.clear();press=stick=null;queued=0;moveGoal=clickEnemy=null;}
function modal(id){clearKeys();overlay=id;confirmTimer=.17;}
const maxHP=()=>5+(run.perk==='heart'?2:0), power=()=>22+6*run.power, price=()=>[8,15,24,50,100,200][run.power];
function enter(n,restart=false,restore=false){
  if(restart)run={...checkpoint};
  if(!restore&&!restart)run.stage='entry';
  floor=n;run.level=n;
  if(n===3&&run.stage==='entry')run.pots=Math.max(1,run.pots);
  repeat=loopKills=manualFor=burstT=0;charge=n===3?50:0;
  commit();clearKeys();
  p={x:n?235:run.won?705:355,y:n?455:506,face:n||!run.won?1:-1,hp:maxHP(),hurt:0,ifr:0,attack:0,chain:0,delay:0,dash:0,cd:0,walk:0,moving:false};
  foes=[];bullets=[];fx=[];gate=loot=target=null;world=0;wave=0;phase=n?'wave':'home';overlay='';
  pal={x:p.x-95,y:p.y+9,cool:1.15};elapsed=0;shake=red=freeze=combo=queued=0;fade=.34;talkT=toastT=0;walkIndex=0;
  if(!n){gate={x:946,y:510,kind:run.won?'again':'go'};
    if(!run.won)say('우리 집에 지하실이 있었나?',4.5);
    else say('우리, 식구가 늘었네!',3.4);
  }else if(run.stage==='exit'){
    stairs(false);p.x=610;
  }else if(run.stage==='treasure'){
    phase='treasure';loot=treasure();p.x=555;
  }else{
    spawnWave();
    if(n===1)say(run.pet?'새싹아, 이번엔 더 빨리 가자!':'저기, 누가 갇혀 있어!',2.6);
    if(n===2)say('새싹아, 등 뒤를 부탁해!',2.2);
    if(n===3)say('월세 받으러 왔는데요!',2.3);
  }
  target=loot||gate;musicAt=0;beat=0;
}
function say(t,s=2.4){talk=t;talkT=s}
function note(t,d=1.9){toast=t;toastT=d}
function spawn(type,x,y,delay=0){
  const king=type==='king', bat=type==='bat';
  const hp=king?1010:bat?68:floor===1?55:82;
  foes.push({type,x,y,hp,max:hp,face:-1,stun:0,state:'hunt',cool:delay+.5,wait:0,wind:0,anim:rand(0,5),
    step:0,enraged:false,r:king?76:bat?33:42,entry:.32,dead:false});
}
function spawnWave(){
  phase='wave';wave++;
  if(floor===1){
    if(wave===1){spawn('cap',760,467,.4);spawn('cap',1000,354,1.45);}
    else {spawn('cap',260,359,.35);spawn('cap',988,531,.7);spawn('cap',753,400,1.5)}
  }else if(floor===2){
    if(wave===1){spawn('cap',621,506);spawn('bat',987,370,1.05);spawn('bat',852,567,.45)}
    else {spawn('bat',230,381,.3);spawn('cap',680,360);spawn('bat',1035,550,1.3);spawn('cap',928,450,1)}
  }else spawn('king',885,450,.85);
  chime(196,293);
}
function treasure(){
  return {x:floor===1?1094:758,y:floor===1?381:465,kind:floor===3?'key':'chest'};
}
// Replays never move through a gate or spend the player's potions.
function startLoop(){
  repeat=1;loopKills=run.kills;
  run.auto=true;checkpoint.auto=true;save();beginLoop();
}
function beginLoop(){
  clearKeys();wave=0;target=loot=gate=null;bullets=[];foes=[];talkT=toastT=0;
  p.hp=maxHP();p.x=248;p.y=448;p.face=1;p.hurt=p.attack=p.dash=p.delay=0;p.ifr=.45;
  pal.x=p.x-96;pal.y=p.y+18;spawnWave();
}
function stopLoop(){
  const count=run.kills-loopKills;
  repeat=0;clearKeys();foes=[];bullets=[];p.hp=maxHP();p.attack=p.dash=p.hurt=0;
  stairs();note('반복 사냥 종료   ·   '+count+'마리 처치');
}
function finishBattle(){
  bullets=[];
  if(floor<3&&wave===1){phase='wait';wait=1.7;note('한 무리가 더 온다!',1.45);return}
  if(repeat){
    repeat++;phase='loopRest';wait=2;commit();note('사냥 완료!   잠시 후 다시 출발해요.',1.6);return
  }
  if(floor>1||run.pet)unlockPatrol();
  if(floor===1&&run.pet){stairs();return}
  phase=run.stage='treasure';talkT=0;loot=treasure();commit();
  note(['','저 상자에서 소리가 나!','유적의 보물을 발견했다!','왕이 떨어뜨린 우리 집 열쇠!'][floor],2.5);
  chime(392,494,587,784);burst(loot.x,loot.y-50,22,'#ffdf76');
}
function stairs(announce=true){
  loot=null;target=gate={x:900,y:501,kind:floor===3?'home':'go'};phase=run.stage='exit';
  commit();if(announce)chime(523,659,784);
}
function actionLabel(){
  if(!target)return '공격';
  return {chest:'상자 열기',key:'열쇠 줍기',go:floor===2?'왕에게 도전':'내려가기',home:'집에 가기',again:'다시 탐험'}[target.kind];
}
function interact(){
  if(!target||overlay)return;
  if(dist(p,target)>140){moveGoal=target;return;}
  moveGoal=null;queued=0;
  const kind=target.kind;
  if(kind==='chest'||kind==='key'){talkT=toastT=0;modal(floor===1?'friend':floor===2?'choice':'key');chime(659,784,988);return;}
  if(kind==='home'){run.won=true;enter(0);modal('won');chime(392,523,659,784,1047);}
  if(kind==='go')enter(floor+1);
  if(kind==='again'){
    run.kills=0;run.time=0;run.pots=Math.max(2,run.pots);enter(1);
  }
}
function closest(src){
  let best=null,d=1e7;
  for(const m of foes){if(m.dead)continue;const q=dist(src,m);if(q<d){best=m;d=q}}
  return best;
}
function burst(x,y,n,col){
  for(let i=0;i<n;i++){
    let a=rand(0,tau),s=rand(55,230),life=rand(.17,.51);
    fx.push({x,y,vx:Math.cos(a)*s,vy:Math.sin(a)*s-55,kind:'spark',size:rand(2,6),t:life,life,col});
  }
}
function popup(x,y,label,col='#fff5c2',size=29){
  fx.push({x,y,kind:'num',t:.79,life:.79,vy:-67,vx:rand(-15,15),col,label,size});
}
function ring(x,y,color,r){
  fx.push({kind:'ring',t:.31,life:.31,col:color,x,y,vx:0,vy:0,size:r});
}
function damage(m,val,strong=false,fromPet=false){
  if(m.dead)return;
  m.hp-=val;m.stun=.115;
  if(!fromPet&&burstT<=0){
    const old=charge;charge=Math.min(100,charge+(strong?22:15));
    if(old<100&&charge===100)chime(880,1318);
  }
  const high=m.type==='king'?185:m.type==='bat'?114:90;
  burst(m.x-17,m.y-high*.58,strong?17:8,fromPet?'#a2ff69':'#ffcc50');
  popup(m.x+rand(-18,18)-39,m.y-high-66,val,fromPet?'#a8ff9a':strong?'#ffb638':'#fff5d9',strong?40:28);
  if(!fromPet){
    shake=strong?6:3;freeze=strong?.052:.029;
    tone(strong?266:460,.19,.37,'triangle',0,145);tone(1120,.18,.2);air(2100);
    if(m.type!=='king'&&m.state==='hunt')m.x=clamp(m.x+p.face*12,84,1190);
  }
  if(m.hp<=0){
    m.dead=true;run.kills++;
    const cash=m.type==='king'?35:m.type==='bat'?4:3;run.gold+=cash;
    fx.push({kind:'coin',t:.85,life:.85,col:'#ffdc75',x:m.x,y:m.y-50,vx:0,vy:-96,label:'+'+cash});
    burst(m.x,m.y-45,23,'#fff6aa');chime(698,1047);
    if(m.type==='king'){foes.forEach(o=>o.dead=true);shake=11;freeze=.12;}
  }
}
function hurt(from){
  if(p.ifr>0||p.hp<=0||overlay)return;
  p.hp--;p.hurt=.21;p.ifr=1.22;p.attack=0;shake=8;red=.3;talkT=0;
  p.x=clamp(p.x+(p.x>from.x?1:-1)*36,75,1205);tone(210,.33,.42,'triangle',0,51);air(700);
  burst(p.x,p.y-70,10,'#ffa28a');popup(p.x,p.y-170,'−1','#ff8073');
  if(p.hp===0){
    if(repeat){stopLoop();return}
    modal('dead');chime(311,233,174)
  }
}
function heal(){
  if(overlay||!floor)return;
  if(repeat){note('반복 사냥은 매 회차 체력이 회복돼요.');return}
  if(p.hp>=maxHP()){note('이미 하트가 가득 찼어요.');return;}
  if(!run.pots){note('남은 회복약이 없어요.');return;}
  run.pots--;p.hp=Math.min(maxHP(),p.hp+3);p.ifr=Math.max(p.ifr,.7);burst(p.x,p.y-45,20,'#ffd1cb');chime(494,659,988);
}
function toggleAuto(){
  if(repeat){stopLoop();return}
  run.auto=!run.auto;checkpoint.auto=run.auto;save();
  clickEnemy=moveGoal=null;manualFor=queued=0;
  note(run.auto?'자동 전투   ·   가까운 적을 찾아 공격해요.':'수동 전투   ·   프라이팬을 길게 눌러요.');
  chime(...(run.auto?[494,740]:[740,494]));
}
function special(){
  if(!floor||overlay||phase!=='wave'||p.hp<=0)return;
  if(charge<100){note('공격이 적중하면 필살기가 충전돼요.',1.3);return}
  talkT=0;charge=0;burstT=.58;burstX=p.x;burstY=p.y;
  p.ifr=Math.max(p.ifr,1.1);p.hurt=p.dash=0;p.attack=.23;p.hit=true;p.delay=.32;
  burst(p.x,p.y-74,35,'#fff5a6');bullets=bullets.filter(b=>b.friendly);
  ring(p.x,p.y,'#fff3b3',410);
  for(const m of foes){
    const near=dist(p,m)<370;
    damage(m,Math.round(power()*(near?4:2.1)),true);
    if(!m.dead&&near){m.state='recover';m.wait=.63}
    burst(m.x,m.y-59,17,'#ffe042');
  }
  shake=9;chime(392,587,784,1175);tone(220,.48,.45,'triangle',0,50);
}
function input(auto=true){
  let x=+(keys.has('KeyD')||keys.has('ArrowRight'))-(keys.has('KeyA')||keys.has('ArrowLeft')),
      y=+(keys.has('KeyS')||keys.has('ArrowDown'))-(keys.has('KeyW')||keys.has('ArrowUp'));
  if(stick){x+=stick.x;y+=stick.y}
  if(x||y){moveGoal=clickEnemy=null;manualFor=.4}
  if(!auto){const d=Math.max(1,hyp(x,y));return [x/d,y/d]}
  if(clickEnemy?.dead)clickEnemy=null;
  if(moveGoal?.dead)moveGoal=null;
  // Steering, choosing a destination and dodging all take precedence over auto pursuit.
  const combat=phase==='wave'&&p.dash<=0;
  const foe=clickEnemy||(combat&&run.auto&&manualFor<=0&&!moveGoal?closest(p):null);
  if(foe){
    const dx=foe.x-p.x,dy=foe.y-p.y;
    if(Math.abs(dx)<(foe.type==='king'?170:136)&&Math.abs(dy)<66){
      if(p.attack<=0)p.face=dx<0?-1:1;
      queued=.14;
    }else{
      // Stand a pan's length to one side rather than walking through the target.
      const gap=foe.type==='king'?133:97;
      x=dx>0?Math.max(0,dx-gap):Math.min(0,dx+gap);y=dy*1.35;
    }
  }else if(combat&&run.auto&&!moveGoal){
    const m=closest(p);
    if(m&&dist(p,m)<136)queued=.11;
  }
  if(moveGoal){
    if(moveGoal.dead){moveGoal=null;return [0,0]}
    const d=dist(p,moveGoal);
    if(d<=(moveGoal===target?119:7)){
      const next=moveGoal;moveGoal=null;if(next===target)interact();else manualFor=.5;
    }else{x=moveGoal.x-p.x;y=(moveGoal.y-p.y)*1.35}
  }
  const mag=Math.max(1,hyp(x,y));return [x/mag,y/mag];
}
function dash(){
  if(p.cd>0||p.hurt>0||overlay)return;
  const [x,y]=input(false);if(overlay)return;
  const m=closest(p);
  const dodge=m&&run.auto&&phase==='wave';
  p.dx=x||y?x:dodge?(m.x>p.x?-1:1):p.face;p.dy=y;
  if(!x&&!y&&dodge&&(m.wind==='charge'||p.x+p.dx*165<70||p.x+p.dx*165>1200)){
    p.dx=0;p.dy=p.y>455?-1:1;
  }
  manualFor=.62;
  p.dash=.18;p.cd=.88;p.ifr=Math.max(p.ifr,.46);
  p.attack=0;p.delay=.09;moveGoal=clickEnemy=null;air(1800,.23,.37);
}
function swing(){
  const m=clickEnemy&&!clickEnemy.dead?clickEnemy:closest(p);if(m&&dist(m,p)<212)p.face=m.x>=p.x?1:-1;
  combo=p.chain>0?(combo+1)%3:0;p.chain=.88;
  p.attack=.36;p.delay=run.perk==='fast'?.37:.455;p.hit=false;queued=0;air(900,.18,.3);
}
function impact(){
  p.hit=true;const strong=combo===2;
  const range=strong?204:166;
  for(const m of foes){
    const dx=(m.x-p.x)*p.face,dy=Math.abs(m.y-p.y);
    if(dx>=-m.r-22&&dx<range+m.r*.7&&dy<83+m.r*.44){
      damage(m,Math.round(power()*(strong?1.85:1)),strong);
    }
  }
  for(const b of bullets){if(!b.friendly&&dist(b,p)<175){b.dead=true;burst(b.x,b.y-40,6,'#ead4ff');tone(1180,.17)}}
}

function shoot(s,a,speed,friend=false,tgt=null){
  bullets.push({x:s.x,y:s.y,vx:Math.cos(a)*speed,vy:Math.sin(a)*speed*.74,friendly:friend,tgt,life:3.8,dead:false});
}
function warn(m,mode,duration,d){
  m.state='wind';m.wind=mode;m.wait=m.duration=duration;
  m.angle=Math.atan2((p.y-m.y)*1.35,p.x-m.x);
  const len=Math.min(d+(m.type==='king'?140:68),m.type==='king'?620:340);
  m.x2=clamp(m.x+Math.cos(m.angle)*len,80,1200);m.y2=clamp(m.y+Math.sin(m.angle)*len*.74,308,590);
  tone(m.type==='king'?147:277,.21,.16,'triangle',0,350);
}
function enemy(m,dt){
  m.anim+=dt;m.stun-=dt;m.entry-=dt;if(m.entry>0||m.dead)return;
  const dx=p.x-m.x,dy=p.y-m.y,d=Math.max(1,dist(p,m)),boss=m.type==='king',bat=m.type==='bat';
  if(boss&&!m.enraged&&m.hp<=m.max*.5){
    m.enraged=true;spawn('cap',1130,480,1);spawn('cap',164,362,1.25);note('버섯 왕이 부하를 불렀다!',2);
    ring(m.x,m.y,'#ffa046',230);tone(129,.62,.34,'sawtooth',0,52);
  }
  m.wait-=dt;m.cool-=dt;
  if(m.state==='wind'){
    if(m.wait>0)return;
    if(m.wind==='charge'){m.state='rush';m.wait=.5;air(490,.26,.45);return}
    if(m.wind==='slam'){
      ring(m.x,m.y,'#ffa867',218);ring(m.x,m.y,'#fff8da',132);shake=9;
      if(d<222)hurt(m);tone(131,.48,.56,'triangle',0,33);air(310,.31,.72);
    }else{
      const n=boss?(m.enraged?7:5):1;
      for(let i=0;i<n;i++)shoot(m,m.angle+(i-(n-1)/2)*.28,boss?298:240);
      tone(790,.25,.16,'sine',0,145);
    }
    m.state='recover';m.wait=boss?.81:.6;return;
  }
  if(m.state==='rush'){
    const rem=hyp(m.x2-m.x,m.y2-m.y),ratio=Math.min(1,dt*(boss?1370:890)/Math.max(.001,rem));
    m.x+=(m.x2-m.x)*ratio;m.y+=(m.y2-m.y)*ratio;
    if(dist(m,p)<m.r+29)hurt(m);
    if(rem<4||m.wait<=0){m.state='recover';m.wait=boss?1.05:.9;ring(m.x,m.y,'#ffc292',m.r)}
    return;
  }
  if(m.state==='recover'){
    if(m.wait<=0){m.state='hunt';m.cool=boss?.31:bat?1.7:.88}return;
  }
  m.face=dx<0?-1:1;
  const spd=(boss?(m.enraged?154:110):bat?120:floor===1?92:127)*dt;
  if(m.cool<=0){
    if(boss){
      const w=m.step%3;
      if(!w&&d<247){m.step++;warn(m,'slam',m.enraged?.58:.85,d);return}
      if(w===1||d>=525){m.step++;warn(m,'spore',.76,d);return}
      m.step++;warn(m,'charge',m.enraged?.58:.84,d);return;
    }
    if(bat||d<252){warn(m,bat?'spore':'charge',bat?.69:.74,d);return;}
  }
  let dir=bat?d>510?1:d<200?-.48:0:d>m.r+43?1:0;
  m.x+=dir*dx*spd/d;m.y+=dir*dy*spd/d;
  if(bat)m.y+=Math.sin(m.anim*2)*spd*.51;
  for (const other of foes){
    if(other===m||other.dead)continue;const dd=dist(m,other);
    if(dd<other.r+m.r+30&&dd>.1){m.x+=(m.x-other.x)/dd*dt*63;m.y+=(m.y-other.y)/dd*dt*63}
  }
  m.x=clamp(m.x,80,1200);m.y=clamp(m.y,boss?365:309,591);
}
function update(dt){
  clock+=dt;music();confirmTimer-=dt;fade-=dt;red=Math.max(0,red-dt);shake=Math.max(0,shake-dt*39);
  if(run.cleared&&Date.now()-run.patrol.at>=PATROL_MS)settlePatrol();
  if(overlay)return;
  burstT=Math.max(0,burstT-dt);manualFor=Math.max(0,manualFor-dt);
  if(freeze>0){freeze-=dt;return}
  world+=dt;time+=dt;toastT-=dt;talkT-=dt;
  if(floor){run.time+=dt;elapsed+=dt}
  target=loot||gate;
  const oldP=p,[mx,my]=input();if(p!==oldP||overlay)return;
  for(const key of ['hurt','ifr','chain','delay','cd','dash'])p[key]=Math.max(0,p[key]-dt);
  if(p.attack>0){p.attack-=dt;if(p.attack<=.244&&!p.hit)impact()}
  if(p.dash>0){
    p.x+=p.dx*dt*1020;p.y+=p.dy*dt*780;
    if(Math.random()<.54)burst(p.x,p.y-10,1,'#a9eaff');
  }else if(!p.hurt){
    p.moving=!!(mx||my);if(p.moving){
      const v=dt*(p.attack>0?120:304);
      if(mx&&! (p.attack>0))p.face=Math.sign(mx);
      p.x+=mx*v;p.y+=my*v*.76;p.walk+=dt*11;
      if(Math.floor(p.walk/2)!==walkIndex){walkIndex=Math.floor(p.walk/2);air(280,.09,.11)}
    }
    if(!target&&(queued>0||press!==null||keys.has('Space')||keys.has('KeyJ'))&&p.delay<=0)swing();
  }
  queued-=dt;p.x=clamp(p.x,70,1200);p.y=clamp(p.y,floor?307:356,603);
  if(run.pet){
    const tx=clamp(p.x-p.face*104,58,1222);
    pal.x+=(tx-pal.x)*Math.min(1,dt*4.7);pal.y+=(p.y+17-pal.y)*Math.min(1,dt*5.2);pal.cool-=dt;
    const m=closest(pal);
    if(m&&pal.cool<=0){
      pal.cool=1.56;shoot(pal,0,440,true,m);tone(641,.15,.11,'sine',0,920);
    }
  }
  for(const m of foes){enemy(m,dt);if(overlay)return}
  for(const b of bullets){
    b.life-=dt;
    if(b.dead)continue;
    if(b.friendly){
      if(b.tgt.dead){b.dead=true;continue}
      const q=dist(b,b.tgt);
      if(q<b.tgt.r+17){damage(b.tgt,16,false,true);b.dead=true;continue}
      b.vx=(b.tgt.x-b.x)/q*495;b.vy=(b.tgt.y-b.y)/q*495;
    }else if(dist(b,p)<37){hurt(b);b.dead=true;if(overlay)return}
    b.x+=b.vx*dt;b.y+=b.vy*dt;
  }
  bullets=bullets.filter(b=>!b.dead&&b.life>0&&b.x>15&&b.x<1265&&b.y>225&&b.y<675);
  foes=foes.filter(m=>!m.dead);
  if(phase==='wave'&&!foes.length){finishBattle();target=loot||gate;press=null}
  if(phase==='loopRest'&&(wait-=dt)<=0)beginLoop();
  if(phase==='wait'&&(wait-=dt)<=0)spawnWave();
  if(run.auto&&floor<3&&phase==='wave'&&p.hp<=2&&!p.hurt){
    if(repeat&&p.hp===1){p.hp+=2;ring(p.x,p.y,'#acff7a',94)}
    else if(!repeat&&run.pots)heal();
  }
  for(const f of fx){f.t-=dt;f.x+=f.vx*dt;f.y+=f.vy*dt;if(f.kind==='spark')f.vy+=350*dt;}
  fx=fx.filter(f=>f.t>0);
}
// Rendering on a common 1280 x 720 logical canvas.
function rect(x,y,w,h,r,col,stroke,sw=1){
  c.beginPath();c.roundRect(x,y,w,h,r);c.fillStyle=col;c.fill();
  if(stroke){c.lineWidth=sw;c.strokeStyle=stroke;c.stroke()}
}
function oval(x,y,w,h,col,line,sw=2){
  c.beginPath();c.ellipse(x,y,w,h,0,0,tau);c.fillStyle=col;c.fill();
  if(line){c.lineWidth=sw;c.strokeStyle=line;c.stroke()}
}
function grad(y,h,...cols){const g=c.createLinearGradient(0,y,0,y+h);cols.forEach((q,i)=>g.addColorStop(i/(cols.length-1),q));return g}
function text(s,x,y,size=22,col='#fff2cf',align='center',stroke=0){
  c.font='bold '+size+'px '+font;c.textAlign=align;c.textBaseline='middle';c.lineJoin='round';
  if(stroke){c.strokeStyle='#291423';c.lineWidth=stroke;c.strokeText(s,x,y)}
  c.fillStyle=col;c.fillText(s,x,y);
}
function glow(x,y,r,col){
  const g=c.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,col);g.addColorStop(1,'rgba(255,184,95,0)');
  c.fillStyle=g;c.fillRect(x-r,y-r,r*2,r*2);
}
function shadow(x,y,w){oval(x,y,w,w*.24,'#10092370');oval(x,y,w*.7,w*.14,'#130c2042')}
function paintBG(){
  if(floor===0||floor===2)c.drawImage(floor?art.ruins:art.home,0,0,W,H);
  else c.drawImage(art.levels,0,floor===3?666:0,1182,664,0,0,W,H);
  const k=.8+.12*Math.sin(clock*7)+.07*Math.sin(clock*16);
  c.save();c.globalAlpha=k;c.globalCompositeOperation='lighter';
  if(!floor){
    glow(1164,263,100,'#ff772f4d');glow(255,125,89,'#ffa23240');glow(932,494,91,'#00eaff29');
    c.save();c.beginPath();c.ellipse(636,152,149,105,0,Math.PI,2*Math.PI);c.lineTo(785,205);c.lineTo(487,205);c.clip();
    c.strokeStyle='#91d2ff4a';c.lineWidth=1.4;
    for(let i=0;i<35;i++){const x=492+(i*161.55)%300,y=(i*67+clock*(320+(i%4)*92))%210;
      c.beginPath();c.moveTo(x,y);c.lineTo(x-2,y+12);c.stroke()}
    c.restore();
  }else if(floor===1)glow(641,90,90,'#ffa32b4d');
  else if(floor===2)glow(855,191,130,'#28f2ff33');
  else {glow(327,194,89,'#9674ff41');glow(956,194,89,'#9674ff41')}
  for(let i=0;i<48;i++){
    const x=(i*377+14*Math.sin(clock+i))%W,y=(i*51.3-clock*(9+i%17)+72000)%H;
    c.globalAlpha=(.45+Math.sin(i*2.9+clock*1.5)*.37);
    oval(x,y,i%3===1?2:1,1.65,floor===2?'#77ffff':floor===3?'#ee9bff':'#ffcc67');
  }c.restore();
  c.fillStyle=grad(0,140,'#0d0a1a70','#0d0a1a00');c.fillRect(0,0,W,140);
  c.fillStyle=grad(590,130,'#0d0a1a00','#0d0a1a88');c.fillRect(0,590,W,130);
}
function danger(m){
  if(m.state!=='wind')return;
  const f=clamp(1-m.wait/m.duration,0,1);
  c.save();c.translate(m.x,m.y);c.scale(1,.74);
  if(m.wind==='slam'){
    oval(0,0,218,218,'#be142b4f','#ff925e',3);oval(0,0,218*f,218*f,'#fd423f4f','#ffc584',2);
  }else{
    const n=m.wind==='spore'&&m.type==='king'?(m.enraged?7:5):1;
    c.rotate(m.angle-.28*(n-1)/2);const len=m.wind==='charge'?dist(m,{x:m.x2,y:m.y2}):680;
    let w=m.wind==='charge'?m.r+17:13;
    for(let i=0;i<n;i++){
      rect(-w, -w,len+w*2,w*2,w,'#d5274159','#ff916b',2);
      rect(-w,-w,(len+w*2)*f,w*2,w,'#ff495969');c.rotate(.28)
    }
  }c.restore();
}
function hpbar(x,y,w,v,color){
  rect(x-w/2-2,y-2,w+4,14,7,'#261820','#f4d6ae',1.3);
  if(v>0)rect(x-w/2,y,w*v,10,5,grad(y,10,'#ffd48b',color,'#bb2742'));
}
function drawEnemy(m){
  const king=m.type==='king',bat=m.type==='bat',anger=m.state==='wind'||m.state==='rush',
    h=king?220:bat?72:111, pose=king?4:bat?2:0;
  const y=m.y+(bat?-52+Math.sin(m.anim*5)*9:m.state==='hunt'?-Math.abs(Math.sin(m.anim*5))*8:0);
  const alt=bat?Math.sin(m.anim*16)>0:anger;
  shadow(m.x,m.y,king?84:bat?36:48);
  c.save();if(m.entry>0)c.globalAlpha=1-m.entry/.32;
  if(m.stun>.025)c.filter='brightness(1.9)';
  if(king&&m.enraged)glow(m.x,m.y-100,177,'#f7383f70');
  const d=alt&&!king&&!bat?.86:1;
  cast(pose+(alt?1:0),m.x+(m.state==='wind'?Math.sin(clock*63)*2:0),y,h*d,m.face===1);c.restore();
  if(m.state==='wind')text('!',m.x+(m.hp<m.max&&!king?57:0),y-h-24,33,'#ffd057','center',6);
  if(!king&&m.hp<m.max)hpbar(m.x,y-h-44,79,m.hp/m.max,'#ff6550');
}
function drawPlayer(){
  const a=p.attack>0;let frame=0,y=p.y+1;
  if(p.hurt>0)frame=7;
  else if(p.dash>0)frame=3;
  else if(a)frame=p.attack>.244?4:p.attack>.105?5:6;
  else if(p.moving){frame=[1,2,3,2][Math.floor(p.walk)%4];y-=Math.abs(Math.cos(p.walk*pi/2))*8}
  else y-=Math.sin(time*3)*1.5;
  shadow(p.x,p.y,53);
  const h=[180,164,169,171,184,166,146,158][frame],pivot=[.47,.47,.5,.5,.59,.43,.40,.43][frame],fl=p.face===-1;
  if(p.dash>0)for(let j=1;j<4;j++)img('hero',frame,p.x-p.dx*25*j,y-p.dy*19*j,h,fl,.28/j,pivot);
  c.save();if(p.ifr>0&&Math.sin(time*34)<0)c.globalAlpha=.62;
  img('hero',frame,p.x,y,h,fl,1,pivot);c.restore();
  if(a&&p.hit&&p.attack>.044){
    const f=1-(p.attack-.044)/.2;c.save();c.translate(p.x,p.y-67);c.scale(p.face,1);
    c.globalAlpha=Math.sin(pi*f)*.96;const r=combo===2?160:138;
    for(let i=0;i<3;i++){
      c.beginPath();c.arc(10,0,r-i*11,-1.12+f*.45,.46+f*.38);c.arc(-9,0,r-i*11+14,.46+f*.38,-1.12+f*.45,true);
      c.fillStyle=['#fffed1','#ffb22a','#fff4b4'][i];c.fill();
    }c.restore()
  }
  if(talkT>0&&!overlay)bubble(talk,clamp(p.x,188,W-188),p.y-221);
}
function bubble(s,x,y){
  c.font='bold 20px '+font;
  let w=c.measureText(s).width+42;
  rect(x-w/2,y-23,w,46,19,'#fff2d8','#3b1f19',3);
  c.beginPath();c.moveTo(x-9,y+21);c.lineTo(x-4,y+34);c.lineTo(x+12,y+21);c.fillStyle='#fff2d8';c.fill();
  text(s,x,y,20,'#442519');
}
function drawFriend(){
  const y=pal.y-16*Math.abs(Math.sin(time*4.7));shadow(pal.x,pal.y,32);cast(6,pal.x,y,73);
}
function drawTarget(){
  if(!target)return;const {x,y,kind}=target;
  if(loot){shadow(x,y,54);glow(x,y-39,116,'#ffc64688');
    cast(kind==='key'?10:8,x,y+(kind==='key'?Math.sin(time*4)*7:0),floor===1?89:102);}
  else if(floor){shadow(x,y,75);cast(11,x,y+49,143);}
  const yy=y-(loot?135:floor?125:174)+Math.sin(time*3)*6;
  glow(x,yy,66,'#ffca3ebc');text('!',x,yy,57,'#ffd63a','center',7);
  if(!floor&&run.won){text('다시 탐험',x,yy+46,19,'#ffe2a8','center',4)}
}
function effects(){
  if(burstT>0){
    const f=1-burstT/.58;
    c.save();c.translate(burstX,burstY-64);
    c.globalAlpha=Math.min(1,burstT*4);
    glow(0,0,360,'#ffb12b70');
    for(let i=0;i<5;i++){
      const a=f*5+i*tau/5,r=68+f*249;
      c.save();c.scale(1,.62);
      c.beginPath();c.arc(0,0,r,a-.88,a);c.strokeStyle='#ffb52e';c.lineWidth=14*(1-f);c.stroke();
      c.beginPath();c.arc(0,0,r,a-.62,a);c.strokeStyle='#fff7a9';c.lineWidth=8*(1-f);c.stroke();c.restore();
      ico(6,Math.cos(a)*r,Math.sin(a)*r*.62,48-f*18);
    }
    text('황금 회오리!',0,-139-f*40,30,'#ffe887','center',5);c.restore();
  }
  for(const b of bullets){
    const y=b.y-(b.friendly?48:57),col=b.friendly?'#baff54':'#fc62ed';
    shadow(b.x,b.y,14);glow(b.x,y,42,col+'ab');
    for(let i=3;i>=0;i--)oval(b.x-i*b.vx*.024,y-i*b.vy*.024,12-i*2,12-i*2,col+(i?'65':'ff'));
    oval(b.x,y,7,7,'#fffbe4');
  }
  for(const f of fx){
    c.save();c.globalAlpha=Math.min(1,f.t*5);
    if(f.kind==='spark'){
      c.translate(f.x,f.y);c.rotate(f.t*4);rect(-f.size,-1.8,f.size*2.4,3.6,1.8,f.col);
    }else if(f.kind==='num')text(f.label,f.x,f.y,f.size,f.col,'center',5);
    else if(f.kind==='coin'){ico(5,f.x-22,f.y,26);text(f.label,f.x+9,f.y,21,f.col,'center',4)}
    else {const w=f.size*(1-f.t/f.life);oval(f.x,f.y,w,w*.73,'transparent',f.col,5*f.t/f.life)}
    c.restore();
  }
}

// Shared canvas HUD: the same hit regions work with mouse, pen and touch.
function region(x,y,w,h,id){buttons.push({x,y,w,h,id});return hover.x>=x&&hover.x<x+w&&hover.y>=y&&hover.y<y+h}
function panel(x,y,w,h,r=18,light=false){
  rect(x-4,y-2,w+8,h+9,r+4,'#1c0d10df');
  rect(x-2,y-2,w+4,h+4,r+2,grad(y,h,'#fff294','#d68636','#844323','#ffc05e'));
  rect(x,y,w,h,r,light?grad(y,h,'#fff0cd','#ffe4b4') : grad(y,h,'#5c3424','#39201c','#261824'));
  rect(x+4,y+4,w-8,h-8,r-3,'#0000',light?'#a3683f':'#b27b46',1.2);
}
function jewel(x,y,r,fill){
  c.save();c.translate(x,y);c.rotate(pi/4);rect(-r,-r,2*r,2*r,1,fill,'#ffeaa7',1.5);c.restore()
}
function btn(x,y,w,label,id,main=false,h=57){
  const hot=region(x,y,w,h,id);
  rect(x,y+4,w,h,13,'#180e13','#693d24',2);
  rect(x,y,w,h,13,main?grad(y,h,hot?'#fff9bb':'#ffea8a','#ffbe4e','#ed923b'):grad(y,h,hot?'#96613b':'#774631','#46241d'),
       main?'#ffe395':'#b68351',2.4);
  text(label,x+w/2,y+h/2,22,main?'#482110':'#ffe8be');
}
function roundBtn(id,x,y,r,icon,caption='',hotKey='',disabled=false){
  const hot=region(x-r-6,y-r-6,r*2+12,r*2+12,id);
  c.save();c.translate(x,y);
  if(disabled)c.globalAlpha=.58;
  if(id==='act'&&(press!==null||p.attack>.15))c.scale(.94,.94);
  oval(0,3,r+4,r+4,'#241419dc');
  oval(0,0,r,r,grad(-r,r*2,hot?'#fffec9':'#ffde91','#bc6a2e','#70412c','#ffd079'),'#ffe19d',1.6);
  oval(0,0,r-6,r-6,grad(-r,r*2,'#1c1925','#442731','#613e2c'),'#5e2f1b',3);
  oval(0,0,r-9,r-9,'#0000','#ffda985a',1.2);
  if(typeof icon==='number')ico(icon,0,0,r*1.29);
  else if(icon==='pause'){for(const u of [-8,8])rect(u-4,-11,8,22,2,'#ffe6b8')}
  else if(icon==='down'){
    for(let j=0;j<4;j++)rect(-26+j*12,12-j*11,16,10+j*11,2,'#ffdfa0');
    c.beginPath();c.moveTo(-24,-24);c.lineTo(-24,-6);c.lineTo(-13,-16);c.lineWidth=4;c.strokeStyle='#fff4d4';c.stroke()
  }else if(icon==='chest')img('cast',8,0,4,r*1.02,false,1,.5,.5);
  else if(icon==='home'){c.beginPath();c.moveTo(-27,-2);c.lineTo(0,-27);c.lineTo(27,-2);c.lineTo(20,-2);c.lineTo(20,21);c.lineTo(-20,21);c.lineTo(-20,-2);c.fillStyle='#ffdf9e';c.fill();rect(-6,4,12,17,1,'#662c20')}
  else if(icon==='key')img('cast',10,0,0,r*1.25,false,1,.5,.5);
  if(id==='dash'&&p.cd>0){
    c.beginPath();c.moveTo(0,0);c.arc(0,0,r-5,-pi/2,-pi/2+p.cd/.88*tau);c.closePath();c.fillStyle='#121122b0';c.fill();
  }
  if(hotKey&&!isTouch){
    const len=Math.max(25,hotKey.length*10+13);
    rect(-len/2,r-18,len,23,7,'#1b1420','#c9a369',1);text(hotKey,0,r-7,15,'#ffe5bb')
  }
  if(caption)text(caption,0,r+25,19,'#fff0cd','center',4);
  c.restore();
}
let isTouch=matchMedia('(pointer:coarse)').matches;
function huntHud(){
  // Keep the auto switch and the stamina-free skill outside the thumb sticks.
  const gold=run.gold;
  const width=Math.max(98,String(gold).length*15+57);
  rect(23,72,width,36,18,'#180e1bde','#d8a456af');ico(5,43,90,26);text(gold,23+width/2+9,89,21,'#ffde88');
  const x=23+width+13;
  if(run.cleared){
    const balance=run.patrol.gold;
    region(x-3,66,206,59,'patrol');
    rect(x,70,200,46,23,balance?'#56331bf0':'#201824df',balance?'#ffcc66':'#b59971',2);
    cast(6,x+26,108,34);
    text(balance?'순찰  +'+balance+' G':'순찰 중  ·  '+run.cleared+'층',x+118,92,19,balance?'#ffdf85':'#c6f7ae');
    const f=run.patrol.trips>=MAX_TRIPS?1:clamp((Date.now()-run.patrol.at)/PATROL_MS,0,1);
    rect(x+55,107,123,3,1,'#7b6159');if(f)rect(x+55,107,123*f,3,1,'#bdf678');
  }
  const on=run.auto;
  region(892,15,208,70,'auto');
  rect(897,22,197,54,25,on?'#13382ff5':'#291b24f5',on?'#e9ca82':'#c2a176',2);
  if(repeat){
    rect(919,41,15,15,2,'#ffbd94');text('반복 종료',1013,48,22,'#ffedc8');
  }else{
    rect(913,36,45,25,13,on?'#659d5c':'#66555a');
    oval(on?945:926,48,10,10,on?'#ffffd8':'#efe0c8');
    text(on?'자동 전투':'수동 전투',1024,48,22,on?'#cbffae':'#ffe2c0');
  }
  if(!floor||target||phase!=='wave')return;
  const ready=charge>=100;
  region(475,597,330,96,'special');
  if(ready)glow(640,640,173,'#ffab264d');
  rect(480,608,320,70,31,ready?grad(608,70,'#9d4817','#5d2b13'):'#211725eb',ready?'#ffe488':'#ac835b',2.8);
  const r=ready?44+Math.sin(clock*5)*2:39;
  oval(519,641,r,r,'#36202a',ready?'#ffe089':'#b08a67',3);
  ico(6,519,640,42,ready?1:.69);
  text('황금 회오리',571,630,20,'#ffedbc','left');
  text(ready?(isTouch?'발동!':'R 발동'):charge+'%',756,630,18,ready?'#ffdf71':'#d9c9b4');
  rect(570,652,199,10,5,'#140e18');
  if(charge)rect(570,652,199*charge/100,10,5,grad(652,10,'#fff69e','#ffad28'));
}
function hud(){
  for(let i=0;i<maxHP();i++){
    if(i>=p.hp){c.save();c.filter='brightness(.24) saturate(.4)';ico(0,43+i*39,41,34);c.restore()}
    else ico(0,43+i*39,41,34);
  }
  huntHud();
  panel(522,17,236,52,13);jewel(543,43,4,'#ffcd57');jewel(737,43,4,'#ffcd57');
  text(floors[floor],640,42,26,'#fff1c8','center',3);
  roundBtn('bag',1148,50,34,3);roundBtn('pause',1228,50,30,'pause');
  if(run.gold>=price()){oval(1174,24,10,10,'#f24832','#fff6b0');text('!',1174,23,15,'white')}
  const b=foes.find(m=>m.type==='king');
  if(b){
    text('버섯 왕',640,98,20,'#fff1ce','center',5);hpbar(640,120,369,b.hp/b.max,'#ff5530');
  }else if(floor){
    const lbl=repeat?'반복 사냥   ·   '+repeat+'회차   ·   '+(run.kills-loopKills)+'마리':
      phase==='wave'||phase==='wait'?titles[floor]+'   '+wave+' / 2':titles[floor];
    text(lbl,640,97,20,'#ffedca','center',5)
  }
  if(toastT>0){
    const yy=b?169:144;c.font='bold 22px '+font;
    let w=c.measureText(toast).width+60;rect(640-w/2,yy-22,w,44,22,'#1a111dea','#d8a56b',1.5);
    text(toast,640,yy,22,'#ffe5a5')
  }
  const ox=stick?stick.ox:126,oy=stick?stick.oy:583;
  oval(ox,oy,85,85,'#241e27a0','#ffefd184',3);oval(ox,oy,77,77,'#11101b3d','#fffffd31');
  for(let j=0;j<4;j++){
    c.save();c.translate(ox,oy);c.rotate(j*pi/2);
    c.beginPath();c.moveTo(-10,-57);c.lineTo(0,-70);c.lineTo(10,-57);c.fillStyle='#fff0d591';c.fill();c.restore();
  }
  oval(ox+(stick?stick.x*51:0),oy+(stick?stick.y*51:0),35,35,grad(oy-35,70,'#ffeecd8f','#c5a8878c'),'#fff2d6ad');
  if(!isTouch&&!stick)text('WASD',ox,oy,15,'#fffce4','center',2);
  if(!isTouch)text('이동',126,693,18,'#ffeecc','center',4);
  roundBtn('dash',1005,612,49,2,'회피','Shift',p.cd>0);
  const symbol=target?{again:'down',go:'down',chest:'chest',home:'home',key:'key'}[target.kind]:1;
  roundBtn('act',1162,570,72,symbol,actionLabel(),'Space');
  if(floor){
    if(!repeat){
      roundBtn('heal',1015,477,39,4,'','Q',run.pots<=0);
      text(run.pots,1044,500,21,'#fffacd','center',4);
    }
  }
  if(target){
    const title={again:'장비 그대로 재탐험',go:floor===2?'버섯 왕에게 도전':floors[floor+1]+'으로 내려가기',chest:'보물상자 열기',key:'황금 열쇠 줍기',home:'집으로 돌아가기'}[target.kind];
    const canLoop=phase==='exit'&&floor<3;
    if(canLoop)btn(320,619,219,'↻  반복 사냥','loop');
    const x=canLoop?727:640,w=344;const hot=region(x-w/2,619,w,61,'act');
    rect(x-w/2,619,w,58,29,hot?'#60371bee':'#211523e8','#e9be78',2);
    if(!isTouch){rect(x-151,632,33,32,7,'#f4cb84');text('E',x-135,647,21,'#502b21')}
    else jewel(x-135,648,6,'#f7ab52');
    text(title,x+19,647,21,'#ffefc3');
  }else if(floor===1&&world<6||floor===3&&world<5){
    text(floor===1?(run.auto?'자동 전투 중  ·  이동과 회피는 직접 조작 가능':'프라이팬을 길게 누르면 3연타!'):'붉은 범위를 피하고 회복약을 챙기세요',640,700,18,'#fff2d0','center',5);
  }
}
function finishCard(){
  c.drawImage(art.welcome,0,0,W,H);
  c.fillStyle=grad(465,255,'#10081500','#170c19ca','#130914f7');
  c.fillRect(0,465,W,255);
  text('“다녀왔어?  저녁 먹자!”',66,579,36,'#fff7dd','left',4);
  text('지하 3층 정복   ·   '+run.kills+'마리 처치   ·   '+formatTime(run.time),68,638,23,'#ffda87','left',3);
  btn(901,589,307,'우리 집 둘러보기','ok',true,62);
}
function modalUI(){
  buttons=[];c.fillStyle='#0d0a1ab5';c.fillRect(0,0,W,H);
  const panelBase=(title)=>{
    panel(310,111,660,503,25);
    jewel(354,161,6,'#eca652');jewel(926,161,6,'#eca652');
    text(title,640,162,35,'#ffedbb','center',3);
  };
  const single=(title,sprite,line1,line2,label)=>{
    panelBase(title);sprite();text(line1,640,394,25,'#ffdf8a');text(line2,640,445,21,'#ffedce');
    if(label)btn(461,503,358,label,'ok',true);
  };
  switch(overlay){
    case 'patrol': {
      const t=run.patrol,have=t.trips>0,secs=clamp(Math.ceil((t.at+PATROL_MS-Date.now())/1000),0,30);
      panelBase('새싹이의 지하 순찰');
      cast(9,593,337,110);cast(6,693,342,108);
      text('지하 '+run.cleared+'층까지   ·   30초마다 '+run.cleared+' 골드',640,374,23,'#dcf7ac');
      const pots=Math.min(MAX_POTS-run.pots,t.potions),coins=t.gold+3*(t.potions-pots);
      text(have?'골드 +'+coins+'     회복약 +'+pots:'다음 순찰 보상까지 '+secs+'초',640,423,25,'#ffdc7d');
      text('게임을 꺼도 최대 2시간  ·  10분마다 회복약 1개',640,468,19,'#ffe7ba');
      btn(455,507,370,have?'보상 받기':'계속하기','collect',true);
      break;
    }
    case 'bag':
      panelBase('탐험 가방');
      ico(1,383,258,85);text('무쇠 프라이팬  +'+run.power,451,238,25,'#ffe4a5','left');
      text('공격력 '+power()+'     ·     하트 '+p.hp+' / '+maxHP(),451,281,21,'#fff1d6','left');
      ico(5,833,251,32);text(run.gold,883,252,24,'#ffed93');
      rect(347,320,586,2,1,'#bb894d77');
      if(run.pet)cast(6,385,409,62);else ico(7,383,375,57);
      text(run.pet?'새싹이  ·  포자를 쏘며 함께 싸워요':'동료를 찾아 지하실을 탐험하세요.',438,363,22,'#fff3d8','left');
      text(run.perk==='fast'?'날개 장화  ·  빠른 연타':run.perk==='heart'?'요정의 심장  ·  최대 하트 +2':run.won?'황금 열쇠를 찾았어요.':'층을 내려가면 체력이 가득 차요.',438,400,19,'#e7c993','left');
      if(price()!=null)btn(359,445,562,'프라이팬 강화    ·    '+price()+' 골드   /   공격력 +6','up',run.gold>=price());
      else text('프라이팬을 끝까지 강화했어요.',640,476,21,'#ffdf7e');
      btn(477,528,326,'닫기','close',true);break;
    case 'pause':
      panelBase('이 집이 싼 이유');
      text(titles[floor]+'   ·   '+formatTime(run.time),640,218,20,'#edc276');
      text(isTouch?'자동 전투 중에도 스틱과 회피로 움직일 수 있어요.':'자동 전투 T    이동 WASD    공격 Space    회오리 R',640,272,21);
      text(isTouch?'회오리를 모아 쓰면 적의 공격을 끊어요.':'회피 Shift    회복 Q    가방 B    반복 사냥 L',640,314,20);
      text('1·2층 자동 전투는 위급할 때 회복약을 사용해요.',640,355,19,'#ebc894');
      text('버섯 왕과 싸울 때는 직접 회복하세요.',640,386,19,'#ebc894');
      btn(354,421,173,sound?'소리 켜짐':'소리 꺼짐','sound');btn(545,421,180,'전체 화면','full');
      btn(742,421,185,'처음부터','restart');
      btn(458,508,364,'계속하기','close',true);break;
    case 'restart':
      single('새로운 이삿날',()=>ico(7,640,277,122),'지금까지의 탐험 기록이 사라져요.','처음부터 다시 시작할까요?','');
      buttons=[];btn(436,503,218,'취소','close',true);btn(672,503,173,'다시 시작','reset');break;
    case 'friend':
      single('새로운 동료',()=>{cast(9,610,350,112);cast(6,692,342,100)},'“나도 데려가! 내 이름은 새싹이야.”','새싹이가 전투를 돕고 30초마다 골드를 모아요.','함께 내려가자');break;
    case 'choice':
      panelBase('물빛 회랑의 보물');text('하나를 골라 장착하세요.',640,220,22);
      ico(2,490,325,106);ico(0,790,325,93);
      text('날개 장화',490,415,24,'#ffe09e');text('요정의 심장',790,415,24,'#ffe09e');
      text('연타 속도 +23%',490,454,20);text('최대 하트 +2',790,454,20);
      btn(369,504,244,'장화 선택','fast',true);btn(667,504,244,'심장 선택','heart',true);break;
    case 'key':
      single('낯익은 황금 열쇠',()=>cast(10,640,351,136),'열쇠에 작은 글씨가 새겨져 있다.','“집주인 전용  ·  지하 3층까지 무상 제공”','주머니에 넣기');break;
    case 'won': finishCard();break;
    case 'dead':
      single('잠시 쉬어 가자',()=>img('hero',7,640,349,131),'프라이팬도 숨 돌릴 시간이 필요해요.','이 층에 도착했던 상태로 다시 도전해요.',floors[floor]+' 다시 도전');break;
  }
}
function formatTime(t){return Math.floor(t/60)+'분 '+String(Math.floor(t%60)).padStart(2,'0')+'초'}
function render(){
  buttons=[];c.save();
  if(shake>0)c.translate(rand(-shake,shake),rand(-shake*.6,shake*.6));
  paintBG();for(const m of foes)danger(m);drawTarget();
  if(moveGoal&&!target&&!clickEnemy)oval(moveGoal.x,moveGoal.y,15,9,'#ffffda19','#fff9c5');
  if(floor===0&&run.won){cast(7,535,442+Math.sin(time*2)*9,126);if(talkT<=0)bubble('아랫집엔 누가 살까?',524,270)}
  if(floor===1&&phase==='exit')cast(9,1094,381,89);
  if(floor===1&&!run.pet&&phase!=='exit'&&!loot){
    cast(8,1094,381,89);if(world<5)bubble('도와줘!',1094,247);
  }
  const order=foes.map(m=>({y:m.y,render:()=>drawEnemy(m)}));
  order.push({y:p.y,render:drawPlayer});if(run.pet)order.push({y:pal.y,render:drawFriend});
  order.sort((a,b)=>a.y-b.y).forEach(o=>o.render());effects();c.restore();
  if(red>0){c.fillStyle='rgba(255,22,18,'+(red*.48)+')';c.fillRect(0,0,W,H)}
  hud();if(overlay)modalUI();
  if(fade>0){c.fillStyle='rgba(15,10,20,'+(fade/.34)+')';c.fillRect(0,0,W,H)}
  canvas.style.cursor=buttons.some(b=>hover.x>b.x&&hover.x<b.x+b.w&&hover.y>b.y&&hover.y<b.y+b.h)?'pointer':'default';
}

function handle(id){
  if(overlay){
    if(confirmTimer>0&&id!=='close')return;
    if(id==='collect'&&overlay==='patrol'){collect();return}
    if(id==='sound'){
      sound=!sound;try{localStorage.setItem(soundKey,sound?'1':'0')}catch{}
      if(master)master.gain.value=sound?.42:0;audio();chime(660,880);return;
    }
    if(id==='full'){
      const doc=document.documentElement;
      if(document.fullscreenElement)document.exitFullscreen();
      else if(doc.requestFullscreen)doc.requestFullscreen().catch(()=>{modal('');note('브라우저에서 전체 화면을 허용해 주세요.')});
      else {modal('');note('브라우저 메뉴에서 홈 화면에 추가해 보세요.',3)}
      return
    }
    if(id==='up'){
      if(run.gold>=price()){run.gold-=price();run.power++;commit();chime(523,659,784);}
      else tone(140,.18);
      return;
    }
    if(id==='restart')modal('restart');
    if(id==='close')modal('');
    if(id==='reset'){run=emptyRun();enter(0)}
    if(id==='ok'){
      if(overlay==='friend'){run.pet=true;unlockPatrol();pal.x=p.x-71;pal.y=p.y;modal('');stairs();say('가자, 새싹아!')}
      else if(overlay==='key'){modal('');stairs()}
      else if(overlay==='dead')enter(floor,true);
      else if(overlay==='won')modal('');
    }
    if(id==='fast'||id==='heart'){run.perk=id;if(id==='heart')p.hp+=2;modal('');stairs()}
    return;
  }
  if(id==='auto'){toggleAuto();return}
  if(id==='special'){special();return}
  if(id==='loop'&&phase==='exit'&&floor<3){startLoop();return}
  if(id==='patrol'&&run.cleared){settlePatrol();modal('patrol');chime(494,587);return}
  if(id==='bag'||id==='pause'){modal(id);tone(440,.12)}
  if(id==='dash')dash();
  if(id==='heal')heal();
  if(id==='act'){if(target)interact();else queued=.23}
}
function position(e){
  const r=canvas.getBoundingClientRect(),x=(e.clientX-r.left)/r.width,y=(e.clientY-r.top)/r.height;
  return rotated?{x:y*W,y:(1-x)*H}:{x:x*W,y:y*H};
}
function moveStick(pt){
  let dx=(pt.x-stick.ox)/56,dy=(pt.y-stick.oy)/56,len=hyp(dx,dy);
  stick.x=len<.12?0:dx/Math.max(1,len);stick.y=len<.12?0:dy/Math.max(1,len);
}
canvas.addEventListener('pointerdown',e=>{
  e.preventDefault();audio();if(e.button!==0)return;canvas.setPointerCapture(e.pointerId);
  isTouch=e.pointerType==='touch';const q=hover=position(e);
  const b=buttons.find(b=>q.x>=b.x&&q.x<b.x+b.w&&q.y>=b.y&&q.y<b.y+b.h);
  if(b){
    if(!overlay&&b.id==='act'&&!target)press=e.pointerId;
    handle(b.id);return;
  }
  if(overlay)return;
  if(target&&Math.abs(q.x-target.x)<142&&q.y>target.y-220&&q.y<target.y+64){handle('act');return}
  const m=foes.find(o=>Math.abs(q.x-o.x)<o.r+30&&q.y<o.y+23&&q.y>o.y-(o.type==='king'?240:157));
  if(hyp(q.x-126,q.y-583)<100||(isTouch&&!m&&q.x<500&&q.y>440)){
    const fixed=hyp(q.x-126,q.y-583)<114;
    stick={id:e.pointerId,ox:fixed?126:q.x,oy:fixed?583:q.y,x:0,y:0};
    moveGoal=clickEnemy=null;moveStick(q);return;
  }
  clickEnemy=m||null;moveGoal=m?null:{x:clamp(q.x,70,1200),y:clamp(q.y,floor?307:356,603)};
  queued=0;
});
canvas.addEventListener('pointermove',e=>{hover=position(e);if(stick&&stick.id===e.pointerId)moveStick(hover)});
for(const event of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(event,e=>{
  if(press===e.pointerId)press=null;if(stick?.id===e.pointerId)stick=null;
});
canvas.addEventListener('contextmenu',e=>e.preventDefault());
const controls=['KeyT','KeyR','KeyL','KeyG','Space','KeyJ','KeyE','KeyK','KeyQ','KeyB','KeyP','ShiftLeft','ShiftRight','Escape','Enter','KeyW','KeyS','KeyA','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Digit1','Digit2'];
addEventListener('keydown',e=>{
  const k=e.code;if(e.ctrlKey||e.altKey||e.metaKey||!controls.includes(k))return;
  e.preventDefault();if(e.repeat)return;isTouch=false;audio();
  if(overlay){
    if(overlay==='patrol'){
      if(k==='Escape')handle('close');
      if(['Enter','Space','KeyG','KeyE'].includes(k))handle('collect');
    }else if(['pause','bag','restart'].includes(overlay)){
      if(['Escape','KeyP','KeyB','Enter'].includes(k))handle('close');
      if(k==='KeyE'&&overlay==='bag')handle('up');
    }else if(overlay==='choice'){
      if(k==='Digit1'||k==='ArrowLeft')handle('fast');
      if(k==='Digit2'||k==='ArrowRight')handle('heart');
    }else if(k==='Enter'||k==='Space'||k==='KeyE'||k==='KeyJ')handle('ok');
    return
  }
  keys.add(k);
  if(k==='KeyT')handle('auto');
  if(k==='KeyR')handle('special');
  if(k==='KeyL')handle(repeat?'auto':'loop');
  if(k==='KeyG')handle('patrol');
  if(['Space','KeyE','KeyJ','Enter'].includes(k))handle('act');
  if(['KeyK','ShiftLeft','ShiftRight'].includes(k))handle('dash');
  if(k==='KeyQ')handle('heal');
  if(k==='KeyB')handle('bag');
  if(k==='Escape'||k==='KeyP')handle('pause');
});
addEventListener('keyup',e=>keys.delete(e.code));
addEventListener('resize',size);
window.visualViewport?.addEventListener('resize',size);
addEventListener('orientationchange',()=>{clearKeys();setTimeout(size,200)});
addEventListener('blur',()=>{clearKeys();if(p&&floor&&phase==='wave'&&!overlay)modal('pause')});
document.addEventListener('visibilitychange',()=>{
  if(document.hidden){
    clearKeys();ac?.suspend();
    if(p&&floor&&phase==='wave'&&!overlay)modal('pause');
  }else{
    if(sound)ac?.resume().catch(()=>{});
    onReturn();
  }
});
function frame(stamp){
  let left=Math.min(.08,Math.max(.001,(stamp-last)*.001));last=stamp;
  while(left>0){const dt=Math.min(left,1/60);update(dt);left-=dt}
  render();requestAnimationFrame(frame);
}
async function start(){
  size();await Promise.all(['hero','home','ruins','cast','icons','levels','welcome'].map(loadImage));setupFrames();
  run=read();enter(run.level,false,true);onReturn();document.querySelector('#notice').remove();
  requestAnimationFrame(frame);
}
start().catch(e=>{
  console.error(e);
  const notice=document.getElementById('notice');
  notice.textContent='게임을 불러오지 못했어요.';
  const retry=document.createElement('button');
  retry.textContent='다시 시도';retry.onclick=()=>location.reload();notice.append(retry);
});
})();
