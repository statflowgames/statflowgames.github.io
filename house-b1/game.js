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
let loopT=0,loopGap=0,loopHeals=0,loopGold=0,loopResult=null,scene=null,pending=null;
const PATROL_MS=30000, MAX_TRIPS=240, MAX_POTS=5;
let sound=true,ac,master,musicAt=0,beat=0,noise;
// ?mute keeps test runs quiet without touching the player's saved sound setting.
const muted=/[?&]mute\b/.test(location.search);
try{sound=!muted&&localStorage.getItem(soundKey)!=='0'}catch{}
const SC=window.HOUSE_SCENES||{};
// Background per floor: [image, source y in the levels atlas, tint].
const looks=[null,['levels',0],['ruins'],['levels',666],['levels',0,'#ffb36a26'],['levels',0,'#cfe2ff33'],
  ['ruins',0,'#2f7dff2e'],['levels',0,'#ff4a1a30'],['levels',0,'#4a3a2e55'],['ruins',0,'#ffcf8a2a'],['levels',666,'#ff7a2a3a']];
// Own backgrounds for floors 4-10; the tinted looks above stay as a fallback while these load.
const BG={4:'floor04',5:'floor05',6:'floor06',7:'floor07',8:'floor08',9:'floor09',10:'floor10'};
// First-pass waves: [type, count, elite]. Floors 4 and 9 open with a story scene instead on the first visit.
const WAVES={
  1:[[['cap',3]],[['cap',4]],[['cap',3],['split',1]]],
  2:[[['cap',2],['bat',2]],[['swarm',5],['cap',1]],[['shooter',2],['cap',2],['bat',1]]],
  3:[[['king',1]]],
  4:[[['cap',3],['split',1]],[['bat',2],['shooter',2]],[['tank',1],['cap',3]]],
  5:[[['cap',4]],[['split',2],['cap',3]],[['tank',1],['shooter',2],['cap',2]]],
  6:[[['bat',3],['shooter',1]],[['swarm',6],['cap',1]],[['shooter',3],['bat',2]]],
  7:[[['cap',3],['shooter',1]],[['tank',1],['split',2]],[['cap',3],['bat',2],['cap',1,1]]],
  8:[[['cap',4]],[['split',2],['tank',1]],[['tank',1],['cap',3],['shooter',2]]],
  9:[[['swarm',5],['cap',2]],[['shooter',2],['tank',1],['split',2]]],
  10:[[['chef',1]]]
};
// Variants reuse the mushroom and bat drawings with a different colour, size and habit.
const KIND={
  cap:{base:'cap',gold:3},
  split:{base:'cap',hp:1.1,gold:3,sprite:['foes2',2,2],split:true},
  mini:{base:'cap',hp:.38,size:.62,speed:1.35,gold:1,sprite:['foes2',6,6]},
  tank:{base:'cap',hp:3.2,size:1.42,speed:.62,gold:9,sprite:['foes2',0,1],heavy:true},
  shooter:{base:'cap',hp:.9,size:.92,speed:.9,gold:5,sprite:['foes2',3,3],ranged:true},
  bat:{base:'bat',gold:4,ranged:true,fly:true},
  swarm:{base:'bat',hp:.4,size:.68,speed:1.4,gold:1,ranged:true,fly:true,sprite:['foes2',4,5],lazy:true},
  king:{base:'king',boss:true,gold:35,name:'버섯 왕'},
  chef:{base:'king',boss:true,gold:60,sprite:['cast2',0,1],name:'국자 대장'}
};
const REPAIRS=[
  {name:'지붕 구멍',cost:80,look:'천장에서 더는 물이 안 떨어져요.',perk:'회복약을 하나 더 들 수 있어요.'},
  {name:'삐걱 마룻바닥',cost:160,look:'들뜬 널빤지를 새것으로 갈아요.',perk:'순찰 한 번에 골드 +1'},
  {name:'현관 등불',cost:300,look:'현관에 등불이 켜져요.',perk:'층에 들어설 때 회오리 25% 충전'},
  {name:'장작 선반',cost:600,look:'화덕 옆에 장작이 쌓여요.',perk:'최대 하트 +1'},
  {name:'새 지붕',cost:1200,look:'천장 들보에 따뜻한 빛이 들어요.',perk:'무한 사냥 골드 +25%'}
];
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
// Knocks: two calls, one answers (story/DECISIONS.md).
function knock(delay=0,amp=.42,pitch=1){tone(230*pitch,.07,amp,'square',delay,105*pitch);tone(132*pitch,.13,amp*.9,'sine',delay,70*pitch)}
function clang(delay=0){tone(523,.42,.3,'triangle',delay,505);tone(1046,.34,.12,'sine',delay,1040)}
function ripple(){
  // One answer from each of the ninety-nine homes under the floor.
  knock(0,.45);
  for(let i=0;i<99;i++)knock(.7+Math.pow(Math.random(),.8)*3.4,rand(.05,.2),rand(.75,1.35));
}
function music(){
  if(!sound||!ac||overlay||ac.currentTime<musicAt)return;
  const n=beat++%16, f=([0,7,14,19,16,14,7,14,-3,4,12,16,7,16,14,7])[n],
    h=(floor===0?146.83:bossFloor()?110:floor>3?123.47:130.81)*Math.pow(2,(f-(floor&&[4,9,11,13].includes(n)?1:0))/12);
  tone(h,1.3,.05,'triangle');if(n%4===0)tone(h/2,1.9,.086);
  if(n%3===1)tone(h*2,.92,.031);
  musicAt=ac.currentTime+(bossFloor()?.26:floor?.44:.5);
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
  // onload rather than decode(): decode() can stall in a background tab.
  const img=new Image();await new Promise((ok,fail)=>{img.onload=ok;img.onerror=fail;img.src=embedded?embedded[name]:'art/'+name+'.webp'});art[name]=img;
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
  tiles('cast2',[[56,34,249,294],[418,34,250,294],[758,56,294,250],[1122,44,289,274],[53,396,256,294],[402,411,282,263],[761,410,287,265],[1120,434,294,217],[70,758,222,294],[396,784,294,242],[781,758,248,294],[1120,781,294,248]]);
  tiles('foes2',[[57,43,329,358],[487,69,358,305],[931,46,358,351],[1375,70,358,304],[43,559,358,214],[501,532,329,267],[1008,571,203,189],[1375,498,358,335]]);
}
function img(atlas,id,x,y,h,flip=false,alpha=1,center=.5,anchor=1){
  let s=frames[atlas][id],w=h*s.w/s.h;
  c.save();c.globalAlpha*=alpha;c.translate(x,y);if(flip)c.scale(-1,1);
  c.drawImage(s.img,s.x,s.y,s.w,s.h,-w*center,-h*anchor,w,h);c.restore();
}
const ico=(id,x,y,h,a=1)=>img('icons',id,x,y,h,false,a,.5,.5);
const cast=(id,x,y,h,left=false,a=1)=>img('cast',id,x,y,h,left,a);
const floors=['우리 집','지하 1층','지하 2층','지하 3층','지하 4층','지하 5층','지하 6층','지하 7층','지하 8층','지하 9층','지하 10층'],
  titles=['비 오는 이삿날','낡은 저장고','물빛 회랑','버섯 왕의 알현실','옆집 복도','빈 접시 선반','찬물 수로','숯불 부엌','덜컹 창고','휴게실','국자 대장의 주방'];
const bossFloor=()=>floor===3||floor===10;
function emptyRun(){
  return {level:0,gold:0,power:0,pet:false,perk:'',pots:2,kills:0,won:false,time:0,
    auto:true,cleared:0,stage:'entry',patrol:{at:0,trips:0,gold:0,potions:0,carry:0},
    story:{},best:{},fix:0,deep:0};
}
function read(){
  const fresh=emptyRun();
  try{
    const r=JSON.parse(localStorage.getItem(saveKey));
    if(!r||!(r.level>=0&&r.level<=10))return fresh;
    // The first release only saved floor entrances. Infer unlocked floors without backdating rewards.
    const restored={...fresh,...r,patrol:{...fresh.patrol,...r.patrol},story:{...r.story},best:{...r.best}};
    restored.cleared=clamp(Math.max(restored.cleared,r.won?3:r.level-1),0,10);
    restored.deep=Math.max(restored.deep||0,restored.cleared,r.level);
    // Players from the first release already lived through the first night.
    if(r.won||restored.cleared||r.level)restored.story.prologue=true;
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
  t.trips+=count;t.gold+=count*(run.cleared+(run.fix>=2?1:0));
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
  const pots=Math.max(0,Math.min(t.potions,maxPots()-run.pots));
  const coins=t.gold+(t.potions-pots)*3;
  run.gold+=coins;run.pots+=pots;
  checkpoint.gold+=coins;checkpoint.pots=Math.min(maxPots(),checkpoint.pots+pots);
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
const maxHP=()=>5+(run.perk==='heart'?2:0)+(run.fix>=4?1:0), power=()=>22+6*run.power, price=()=>[8,15,24,50,100,200][run.power];
const maxPots=()=>MAX_POTS+(run.fix>=1?1:0);
// Story progress. Each floor from 4 has one first-visit scene; the flag its choice sets marks it done.
const ARRIVE={4:'b04_hall',9:'b09_ring'}, CLEAR={5:'b05_plates',6:'b06_ledger',7:'b07_egg',8:'b08_bell',10:'b10_captain'},
  DONE={4:'mimicHome',5:'tableBoard',6:'ledger',7:'egg',8:'bell',9:'heardBeat',10:'chair'};
function storyFloor(){
  const f=run.story;if(!f.knocked)return 0;
  for(let n=4;n<=10;n++)if(!f[DONE[n]])return n===5&&!f.spoonRead?0:n;
  return 0;
}
const storyPass=()=>floor>3&&storyFloor()===floor;
const waveList=()=>storyPass()&&ARRIVE[floor]?[]:WAVES[floor]||[];
function enter(n,restart=false,restore=false){
  if(restart)run={...checkpoint};
  if(!restore&&!restart)run.stage='entry';
  floor=n;run.level=n;run.deep=Math.max(run.deep||0,n);
  if(bossFloor()&&run.stage==='entry')run.pots=Math.max(1,run.pots);
  repeat=loopKills=manualFor=burstT=0;charge=bossFloor()?50:n&&run.fix>=3?25:0;
  commit();clearKeys();
  p={x:n?235:run.won?705:355,y:n?455:506,face:n||!run.won?1:-1,hp:maxHP(),hurt:0,ifr:0,attack:0,chain:0,delay:0,dash:0,cd:0,walk:0,moving:false};
  foes=[];bullets=[];fx=[];gate=loot=target=null;world=0;wave=0;phase=n?'wave':'home';overlay='';scene=null;pending=null;
  pal={x:p.x-95,y:p.y+9,cool:1.15};elapsed=0;shake=red=freeze=combo=queued=0;fade=.34;talkT=toastT=0;walkIndex=0;
  if(!n){gate={x:946,y:510,kind:run.won?'again':'go'};
    if(run.story.prologue)say(run.won?homeLine():'우리 집에 지하실이 있었나?',run.won?3.4:4.5);
  }else if(run.stage==='exit'){
    stairs(false);p.x=610;
  }else if(run.stage==='treasure'){
    phase='treasure';loot=treasure();p.x=555;
  }else if(storyPass()&&(ARRIVE[n]||run.stage==='story')){
    // A first visit that opens with a scene (4, 9) or resumes one after the fight.
    phase='storyWait';wait=.55;pending=ARRIVE[n]||CLEAR[n];if(!ARRIVE[n])p.x=610;
  }else{
    spawnWave();
    if(n===1)say(run.pet?'새싹아, 이번엔 더 빨리 가자!':'저기, 누가 갇혀 있어!',2.6);
    if(n===2)say('새싹아, 등 뒤를 부탁해!',2.2);
    if(n===3)say('월세 받으러 왔는데요!',2.3);
    if(n===10)say(run.story.chair?'오늘도 백 인분이에요?':'계세요? 아까 두 번 두드렸는데요!',2.6);
    else if(n>3)say(['','','','','실례합니다! 노크는 했어요!','접시 도둑은 거기까지!','물이 차가워. 새싹아, 발 조심!','불씨가 아직 살아 있네.','상자가 왜 이렇게 많아?','쉬는 곳에서 소란은 안 되죠!'][n],2.4);
  }
  target=loot||gate;musicAt=0;beat=0;
}
function homeLine(){
  const f=run.story;
  if(f.chapter2Done)return '오늘 저녁은 뭐 하지?';
  if(f.chair&&!f.knowsOn)return '의자는 어디에 둘까?';
  if(f.mimicHome&&!f.spoonRead)return '딸깍이가 현관에서 기다려.';
  return '우리, 식구가 늘었네!';
}
function say(t,s=2.4){talk=t;talkT=s}
function note(t,d=1.9){toast=t;toastT=d}
function spawn(type,x,y,delay=0,elite=false,scale=1){
  const k=KIND[type],boss=!!k.boss,size=(k.size||1)*(elite?1.15:1);
  const base=type==='king'?1010:type==='chef'?2000:k.base==='bat'?68:floor===1?55:82;
  const hp=Math.round(base*(k.hp||1)*(floor>3&&!boss?1+(floor-3)*.08:1)*scale*(elite?3:1));
  foes.push({type,k,x,y,hp,max:hp,face:-1,stun:0,state:'hunt',cool:delay+.5,wait:0,wind:0,anim:rand(0,5),
    step:0,enraged:false,r:(boss?76:k.base==='bat'?33:42)*size,size,elite,entry:.32,dead:false,
    shield:type==='chef',shieldT:3.9,bangs:0});
}
// Somewhere clear of the player. Endless waves walk in from the sides.
function place(edge=false){
  for(let t=0;;t++){
    const x=edge?(Math.random()<.5?rand(80,170):rand(1110,1195)):rand(150,1150),y=rand(320,585);
    if(Math.abs(x-p.x)>250||t>6)return [x,y];
  }
}
function spawnWave(){
  phase='wave';wave++;let i=0;
  for(const [type,n,elite] of waveList()[wave-1]||[])for(let j=0;j<n;j++,i++){
    if(KIND[type].boss){spawn(type,885,450,.85);continue}
    const [x,y]=place();spawn(type,x,y,.3+i*.26,!!elite&&j===0);
  }
  chime(196,293);
}
function treasure(){
  return {x:floor===1?1094:758,y:floor===1?381:465,kind:floor===3?'key':'chest'};
}
// Endless hunting: waves keep coming and grow. It never moves through a gate or spends the player's potions.
function startLoop(){
  repeat=1;loopKills=run.kills;loopGold=run.gold;loopHeals=2;
  run.auto=true;checkpoint.auto=true;save();beginLoop();
}
function beginLoop(){
  clearKeys();wave=0;target=loot=gate=null;bullets=[];foes=[];talkT=toastT=0;
  p.hp=maxHP();p.x=640;p.y=455;p.face=1;p.hurt=p.attack=p.dash=p.delay=0;p.ifr=.45;
  pal.x=p.x-96;pal.y=p.y+18;phase='wave';loopWave();
}
function loopWave(){
  wave++;repeat=wave;loopT=Math.max(9,15-wave*.15);loopGap=6;
  const pool=floor<=1?['cap','cap','split']:floor===2?['cap','bat','swarm','shooter']:['cap','split','tank','bat','swarm','shooter','cap'];
  const n=Math.min(9,2+Math.floor(wave*.3)),scale=1+.04*(wave-1);
  for(let i=0;i<n;i++){
    const t=pool[Math.floor(Math.random()*pool.length)],[x,y]=place(true);
    if(t==='swarm'){for(let s=0;s<3;s++)spawn('swarm',x,clamp(y+rand(-60,60),320,585),.2+i*.2+s*.12,false,scale);i+=2;continue}
    spawn(t,x,y,.2+i*.22,false,scale);
  }
  if(wave%3===0)loopHeals++;
  if(wave%5===0){
    const [x,y]=place(true);spawn(floor>2?'tank':'cap',x,y,1,true,scale);
    note(wave+'웨이브  ·  정예 등장!',2.2);
  }else if(wave>1)note(wave+'웨이브'+(wave%3===0?'   ·   새싹이 응원 +1':''),1.3);
  chime(196,293);
}
function stopLoop(dead=false){
  const w=repeat,best=run.best[floor]||0;
  if(w>best)run.best[floor]=w;
  loopResult={w,kills:run.kills-loopKills,gold:run.gold-loopGold,best:Math.max(best,w),record:w>best,dead};
  repeat=0;clearKeys();foes=[];bullets=[];p.hp=maxHP();p.attack=p.dash=p.hurt=0;
  stairs(false);modal('loopEnd');chime(523,659,784);
}
function finishBattle(){
  bullets=[];
  if(wave<waveList().length){phase='wait';wait=1.6;note('한 무리가 더 온다!',1.45);return}
  if(floor>1||run.pet)unlockPatrol();
  if(storyPass()&&CLEAR[floor]){run.stage='story';commit();phase='storyWait';wait=1;pending=CLEAR[floor];return}
  if(floor>3){stairs();return}
  if(floor===1&&run.pet){stairs();return}
  phase=run.stage='treasure';talkT=0;loot=treasure();commit();
  note(['','저 상자에서 소리가 나!','유적의 보물을 발견했다!','왕이 떨어뜨린 우리 집 열쇠!'][floor],2.5);
  chime(392,494,587,784);burst(loot.x,loot.y-50,22,'#ffdf76');
}
// Floors 3 and 10 lead home. Elsewhere the stairs go down if the next floor is open.
function nextKind(){
  if(floor===3||floor===10)return 'home';
  if(floor<3)return 'go';
  return floor+1<=run.deep||storyFloor()===floor+1?'go':'home';
}
function stairs(announce=true){
  loot=null;target=gate={x:900,y:501,kind:nextKind()};phase=run.stage='exit';
  commit();if(announce)chime(523,659,784);
}
function goTitle(){return floor===2?'버섯 왕에게 도전':floor===9?'국자 대장에게 도전':floors[floor+1]+'으로 내려가기'}
function actionLabel(){
  if(!target)return '공격';
  return {chest:'상자 열기',key:'열쇠 줍기',go:floor===2||floor===9?'도전':'내려가기',home:'집에 가기',again:'다시 탐험',
    receipt:'읽기',lift:'승강기',mimic:'딸깍이',egg:'저녁상',chair:'의자',repair:'집 수리'}[target.kind];
}
function interact(t=target){
  if(!t||overlay)return;
  if(dist(p,t)>140){moveGoal=t;return;}
  moveGoal=null;queued=0;
  const kind=t.kind,f=run.story;
  if(kind==='chest'||kind==='key'){talkT=toastT=0;modal(floor===1?'friend':floor===2?'choice':'key');chime(659,784,988);return;}
  if(kind==='home'){
    if(floor===3){run.won=true;enter(0);modal('won');chime(392,523,659,784,1047)}
    else{enter(0);chime(523,659,784)}
  }
  if(kind==='go')enter(floor+1);
  if(kind==='again'){
    run.kills=0;run.time=0;run.pots=Math.max(2,run.pots);enter(1);
  }
  if(kind==='receipt')play('home_receipt');
  if(kind==='lift'){const n=storyFloor();if(n)enter(n);else modal('lift')}
  if(kind==='mimic'){if(!f.spoonRead)play('home_mimic');else{say('딸깍.',1.6);note('숟가락 손잡이  ·  온',2.4);knock(0,.3,1.4)}}
  if(kind==='egg')play('home_egg');
  if(kind==='chair'){say('……월세 받으러 간 집에서 내 집값을 냈네?',3);note('영수증 귀퉁이  ·  버섯 왕실, 1닢',2.6)}
  if(kind==='repair'){modal('repair');tone(440,.12)}
}
// Things to touch at home. The one nearest the player is the current target.
function homeSpots(){
  const f=run.story,s=[{kind:run.won?'again':'go',x:946,y:510}];
  if(!run.won)return s;
  if(!f.readReceipt)s.push({kind:'receipt',x:958,y:372,hot:1});
  else if(f.chair&&!f.knowsOn)s.push({kind:'egg',x:958,y:372,hot:1});
  if(f.knocked)s.push({kind:'lift',x:1048,y:392,hot:storyFloor()>0});
  if(f.mimicHome)s.push({kind:'mimic',x:178,y:482,hot:!f.spoonRead});
  if(f.chapter2Done)s.push({kind:'chair',x:742,y:372});
  s.push({kind:'repair',x:612,y:580,hot:run.fix<REPAIRS.length&&run.gold>=REPAIRS[run.fix].cost});
  return s;
}
function nearestSpot(){
  let best=null,d=1e7;
  for(const s of homeSpots()){const q=dist(p,s)-(s.hot?60:0);if(q<d){best=s;d=q}}
  return best;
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
  // The ladle captain's pot lid soaks up most of a hit until it opens.
  const blocked=m.shield;
  if(m.type==='chef')val=Math.max(1,Math.round(val*(blocked?.4:1.4)));
  m.hp-=val;m.stun=.115;
  if(!fromPet&&burstT<=0){
    const old=charge;charge=Math.min(100,charge+(strong?22:15));
    if(old<100&&charge===100)chime(880,1318);
  }
  const high=(m.k.boss?185:m.k.fly?114:90)*m.size;
  burst(m.x-17,m.y-high*.58,strong?17:8,blocked?'#d8dde8':fromPet?'#a2ff69':'#ffcc50');
  popup(m.x+rand(-18,18)-39,m.y-high-66,val,blocked?'#b9c0cc':fromPet?'#a8ff9a':strong?'#ffb638':'#fff5d9',strong?40:28);
  if(!fromPet){
    shake=strong?6:3;freeze=strong?.052:.029;
    if(blocked){tone(880,.12,.2,'square',0,620);air(4200,.08,.2)}
    else{tone(strong?266:460,.19,.37,'triangle',0,145);tone(1120,.18,.2);air(2100);}
    if(!m.k.boss&&!m.k.heavy&&m.state==='hunt')m.x=clamp(m.x+p.face*12,84,1190);
  }
  if(m.hp<=0){
    m.dead=true;run.kills++;
    // Endless crowds pay less per head; the remainder rounds up by chance so 1-gold foes still pay sometimes.
    const raw=m.k.gold*(m.elite?5:1)*(repeat?.4*(run.fix>=5?1.25:1):1),cash=Math.floor(raw)+(Math.random()<raw%1?1:0);run.gold+=cash;
    if(cash)fx.push({kind:'coin',t:.85,life:.85,col:'#ffdc75',x:m.x,y:m.y-50,vx:0,vy:-96,label:'+'+cash});
    burst(m.x,m.y-45,23,m.elite?'#ffd24a':'#fff6aa');chime(698,1047);
    if(m.k.split)for(const s of [-1,1])spawn('mini',clamp(m.x+s*44,90,1190),clamp(m.y+s*18,320,585),.05,false,repeat?1+.05*(wave-1):1);
    if(m.k.boss){foes.forEach(o=>o.dead=true);shake=11;freeze=.12;}
  }
}
function hurt(from){
  if(p.ifr>0||p.hp<=0||overlay)return;
  p.hp--;p.hurt=.21;p.ifr=1.22;p.attack=0;shake=8;red=.3;talkT=0;
  p.x=clamp(p.x+(p.x>from.x?1:-1)*36,75,1205);tone(210,.33,.42,'triangle',0,51);air(700);
  burst(p.x,p.y-70,10,'#ffa28a');popup(p.x,p.y-170,'−1','#ff8073');
  if(p.hp===0){
    if(repeat){stopLoop(true);return}
    modal('dead');chime(311,233,174)
  }
}
function cheer(){
  loopHeals--;p.hp=Math.min(maxHP(),p.hp+3);p.ifr=Math.max(p.ifr,.9);
  ring(p.x,p.y,'#acff7a',94);burst(p.x,p.y-45,20,'#c8ff9a');chime(494,659,988);note('새싹이 응원!   하트 +3',1.4);
}
function heal(){
  if(overlay||!floor)return;
  if(repeat){
    if(p.hp>=maxHP())note('이미 하트가 가득 찼어요.');
    else if(loopHeals>0)cheer();
    else note('응원은 3웨이브마다 하나씩 모여요.');
    return;
  }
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
    if(Math.abs(dx)<(foe.k.boss?170:136+(foe.size-1)*40)&&Math.abs(dy)<66){
      if(p.attack<=0)p.face=dx<0?-1:1;
      queued=.14;
    }else{
      // Stand a pan's length to one side rather than walking through the target.
      const gap=foe.k.boss?133:97+(foe.size-1)*30;
      x=dx>0?Math.max(0,dx-gap):Math.min(0,dx+gap);y=dy*1.35;
    }
  }else if(combat&&run.auto&&!moveGoal){
    const m=closest(p);
    if(m&&dist(p,m)<136)queued=.11;
  }
  if(moveGoal){
    if(moveGoal.dead){moveGoal=null;return [0,0]}
    const d=dist(p,moveGoal);
    if(d<=(moveGoal.kind?119:7)){
      const next=moveGoal;moveGoal=null;if(next.kind)interact(next);else manualFor=.5;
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

function shoot(s,a,speed,friend=false,tgt=null,col=''){
  bullets.push({x:s.x,y:s.y,vx:Math.cos(a)*speed,vy:Math.sin(a)*speed*.74,friendly:friend,tgt,col,life:3.8,dead:false});
}
function warn(m,mode,duration,d){
  m.state='wind';m.wind=mode;m.wait=m.duration=duration;
  m.angle=Math.atan2((p.y-m.y)*1.35,p.x-m.x);
  const len=Math.min(d+(m.k.boss?140:68),m.k.boss?620:340);
  m.x2=clamp(m.x+Math.cos(m.angle)*len,80,1200);m.y2=clamp(m.y+Math.sin(m.angle)*len*.74,308,590);
  tone(m.k.boss?147:277,.21,.16,'triangle',0,350);
}
// Ladle captain: the lid stays shut, two clangs warn, then it opens for a moment.
function pot(m,dt){
  m.shieldT-=dt;
  if(m.shield){
    if(m.shieldT<=1&&m.bangs<1){m.bangs=1;bang(m)}
    if(m.shieldT<=.5&&m.bangs<2){m.bangs=2;bang(m)}
    if(m.shieldT<=0){
      m.shield=false;m.shieldT=m.enraged?2.6:3.1;note('뚜껑이 열렸다!  지금이야!',1.2);
      tone(988,.2,.22);air(3000,.12,.25);ring(m.x,m.y-120,'#fff0b0',150);
    }
  }else if(m.shieldT<=0){m.shield=true;m.shieldT=m.enraged?3.4:3.9;m.bangs=0;tone(300,.15,.2,'square',0,220)}
}
function bang(m){ring(m.x+m.face*60,m.y-90,'#ffe9b0',120);clang();shake=Math.max(shake,4)}
// Fewer foes wind up at once, so a crowd reads as a crowd rather than a wall of hits.
function busy(m){
  let n=0;for(const o of foes)if(o!==m&&!o.dead&&!o.k.boss&&(o.state==='wind'||o.state==='rush'))n++;
  return n>=3;
}
function enemy(m,dt){
  m.anim+=dt;m.stun-=dt;m.entry-=dt;if(m.entry>0||m.dead)return;
  const k=m.k,dx=p.x-m.x,dy=p.y-m.y,d=Math.max(1,dist(p,m)),boss=!!k.boss,ranged=!!k.ranged,fly=!!k.fly;
  if(m.type==='chef')pot(m,dt);
  if(boss&&!m.enraged&&m.hp<=m.max*.5){
    m.enraged=true;
    if(m.type==='chef'){spawn('mini',1130,480,1);spawn('mini',164,362,1.2);spawn('shooter',1100,330,1.5);note('국자 대장이 보조 요리사를 불렀다!',2)}
    else{spawn('cap',1130,480,1);spawn('cap',164,362,1.25);spawn('split',640,590,1.6);note('버섯 왕이 부하를 불렀다!',2)}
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
      for(let i=0;i<n;i++)shoot(m,m.angle+(i-(n-1)/2)*.28,boss?298:240,false,null,m.type==='chef'?'#ff9a3c':'');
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
    if(m.wait<=0){m.state='hunt';m.cool=boss?(m.type==='chef'?.62:.31):ranged?(k.lazy?3.2:1.7):k.heavy?1.4:.88}return;
  }
  m.face=dx<0?-1:1;
  const spd=(boss?(m.enraged?154:110):fly?120:floor===1?92:127)*(k.speed||1)*dt;
  if(m.cool<=0){
    if(boss){
      const w=m.step%3;
      if(!w&&d<247){m.step++;warn(m,'slam',m.enraged?.58:.85,d);return}
      if(w===1||d>=525){m.step++;warn(m,'spore',.76,d);return}
      m.step++;warn(m,'charge',m.enraged?.58:.84,d);return;
    }
    if(ranged||d<252){
      if(busy(m)){m.cool=rand(.25,.6)}
      else{warn(m,ranged?'spore':'charge',ranged?.69:k.heavy?.95:.74,d);return;}
    }
  }
  let dir=ranged?d>(fly?510:440)?1:d<(fly?200:230)?-.48:0:d>m.r+43?1:0;
  m.x+=dir*dx*spd/d;m.y+=dir*dy*spd/d;
  if(fly)m.y+=Math.sin(m.anim*2)*spd*.51;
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
  target=floor?loot||gate:nearestSpot();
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
  if(repeat&&phase==='wave'){
    // Endless: the next wave arrives when the field thins out or the timer runs down.
    loopT-=dt;loopGap-=dt;if((foes.length<=1&&loopGap<=0||loopT<=0)&&foes.length<16)loopWave();
  }else if(phase==='wave'&&!foes.length){finishBattle();target=loot||gate;press=null}
  if(phase==='wait'&&(wait-=dt)<=0)spawnWave();
  if(phase==='storyWait'&&(wait-=dt)<=0){phase='story';if(pending)play(pending);pending=null}
  // Auto battle drinks potions when low, except against a boss.
  if(run.auto&&(repeat||!bossFloor())&&phase==='wave'&&p.hp<=2&&!p.hurt){
    if(repeat){if(p.hp===1&&loopHeals>0)cheer()}
    else if(run.pots)heal();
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
  const own=art[BG[floor]],L=looks[floor]||[],base=own?'own':!floor?'home':L[0]==='ruins'?'ruins':L[1]?'hall':'cellar';
  if(own)c.drawImage(own,0,0,W,H);
  else if(base==='home'||base==='ruins')c.drawImage(art[base],0,0,W,H);
  else c.drawImage(art.levels,0,L[1],1182,664,0,0,W,H);
  // Until a floor's own picture has loaded it borrows an earlier room with a colour wash.
  if(!own&&L[2]){c.fillStyle=L[2];c.fillRect(0,0,W,H)}
  const k=.8+.12*Math.sin(clock*7)+.07*Math.sin(clock*16);
  c.save();c.globalAlpha=k;c.globalCompositeOperation='lighter';
  if(!floor){
    glow(1164,263,100,'#ff772f4d');glow(255,125,89,'#ffa23240');glow(932,494,91,'#00eaff29');
    c.save();c.beginPath();c.ellipse(636,152,149,105,0,Math.PI,2*Math.PI);c.lineTo(785,205);c.lineTo(487,205);c.clip();
    c.strokeStyle='#91d2ff4a';c.lineWidth=1.4;
    for(let i=0;i<35;i++){const x=492+(i*161.55)%300,y=(i*67+clock*(320+(i%4)*92))%210;
      c.beginPath();c.moveTo(x,y);c.lineTo(x-2,y+12);c.stroke()}
    c.restore();
    if(run.fix>=5)c.fillStyle=grad(0,150,'#ffb24a33','#ffb24a00'),c.fillRect(0,0,W,150);
  }else if(base==='own'){
    if(floor===7)glow(640,150,120,'#ff5a1f55');else if(floor===10)glow(640,140,130,'#ff8a3c55');else if(floor===6)glow(640,180,140,'#28f2ff26');
  }else if(base==='cellar')glow(641,90,90,floor===7?'#ff5a1f66':'#ffa32b4d');
  else if(base==='ruins')glow(855,191,130,floor===9?'#ffd28a33':'#28f2ff33');
  else {glow(327,194,89,floor===10?'#ff8a3c55':'#9674ff41');glow(956,194,89,floor===10?'#ff8a3c55':'#9674ff41')}
  const dust=floor===7||floor===10?'#ff9a4a':floor===6||base==='ruins'?'#77ffff':base==='hall'?'#ee9bff':'#ffcc67';
  for(let i=0;i<48;i++){
    const x=(i*377+14*Math.sin(clock+i))%W,y=(i*51.3-clock*(9+i%17)+72000)%H;
    c.globalAlpha=(.45+Math.sin(i*2.9+clock*1.5)*.37);
    oval(x,y,i%3===1?2:1,1.65,dust);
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
    const n=m.wind==='spore'&&m.k.boss?(m.enraged?7:5):1;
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
  const k=m.k,boss=!!k.boss,fly=!!k.fly,anger=m.state==='wind'||m.state==='rush',
    h=(boss?220:fly?72:111)*m.size, spr=m.elite&&m.type==='cap'?['foes2',7,7]:k.sprite||['cast',boss?4:fly?2:0,boss?5:fly?3:1];
  const y=m.y+(fly?-52*m.size+Math.sin(m.anim*5)*9:m.state==='hunt'?-Math.abs(Math.sin(m.anim*5))*8:0);
  const alt=fly?Math.sin(m.anim*16)>0:anger;
  shadow(m.x,m.y,(boss?84:fly?36:48)*m.size);
  c.save();if(m.entry>0)c.globalAlpha=1-m.entry/.32;
  if(m.elite)glow(m.x,y-h*.45,h*.95,'#ffd24a70');
  if(m.stun>.025)c.filter='brightness(1.9)';
  if(boss&&m.enraged)glow(m.x,m.y-100,177,'#f7383f70');
  const d=alt&&!boss&&!fly&&spr[1]===spr[2]?.88:alt&&!boss&&!fly&&spr[0]==='cast'?.86:1,
    id=m.type==='chef'?(m.shield?spr[1]:spr[2]):alt?spr[2]:spr[1];
  img(spr[0],id,m.x+(m.state==='wind'?Math.sin(clock*63)*2:0),y,h*d,m.face===1);c.restore();
  if(m.elite)text('★',m.x,y-h-14,26,'#ffd75a','center',5);
  if(m.state==='wind')text('!',m.x+(m.hp<m.max&&!boss?57:0),y-h-24,33,'#ffd057','center',6);
  if(!boss&&m.hp<m.max)hpbar(m.x,y-h-44,79*Math.min(1.35,m.size),m.hp/m.max,m.elite?'#ffc04a':'#ff6550');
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
  if(!floor){drawHome();return}
  if(floor===4&&storyPass())drawMimic(820,478);
  if(!target)return;const {x,y,kind}=target;
  if(loot){shadow(x,y,54);glow(x,y-39,116,'#ffc64688');
    cast(kind==='key'?10:8,x,y+(kind==='key'?Math.sin(time*4)*7:0),floor===1?89:102);}
  else {shadow(x,y,75);cast(11,x,y+49,143);}
  const yy=y-(loot?135:125)+Math.sin(time*3)*6;
  glow(x,yy,66,'#ffca3ebc');text('!',x,yy,57,'#ffd63a','center',7);
}
// The mimic who kept the spoon: sits still, then hops with its lid ajar.
function drawMimic(x,y,h=84){
  const hop=Math.pow(Math.max(0,Math.sin(time*3.2)),8)*14;
  shadow(x,y,44);img('cast2',hop>2?3:2,x,y-hop,h*(hop>2?1.08:1));
}
function drawHome(){
  const f=run.story,won=run.won;
  if(won){
    // Repairs show where the gold went.
    if(run.fix<1){
      for(const o of [0,190])oval(470,34+(clock*400+o)%390,3.5,6.5,'#a8dcffcc');
      img('cast2',10,470,462,56);
    }else rect(440,16,62,15,3,'#8a5a32','#3a2418',2);
    if(run.fix<2){rect(762,600,150,13,4,'#24130e');rect(766,592,142,7,3,'#7d4a2a','#3a2418',1)}
    else rect(762,596,150,12,4,'#c58a4f','#6b3f22',1.5);
    if(run.fix>=3){glow(250,412,130,'#ffb54a5c');ico(7,250,424,62)}
    if(run.fix>=4)img('cast2',11,402,368,52);
    // Table: the receipt, later the dinner plate.
    if(!f.readReceipt){
      c.save();c.translate(955,236);c.rotate(-.12);img('cast2',6,0,0,40,false,1,.5,.5);c.restore();
    }
    if(f.chair)img('cast2',7,955,238,f.egg==='hard'?34:38,false,1,.5,.5);
    if(f.knocked){
      img('cast2',5,1048,304,96);
    }
    if(f.chair&&f.knowsOn){
      const x=742,y=358;img('cast2',4,x,y,112);
      if(f.royalReceipt)img('cast2',6,x+16,y+2,16);
    }
    if(f.mimicHome)drawMimic(178,482);
    // Toolbox for repairs.
    img('cast2',9,612,588,48);
    // The ghost keeps to the kitchen until the chair is placed.
    const gx=f.chapter2Done?640:f.knocked?868:535,gy=(f.chapter2Done?318:f.knocked?336:442)+Math.sin(time*2)*9;
    cast(7,gx,gy,126);
    if(!f.readReceipt&&talkT<=0&&!overlay)bubble('아랫집엔 누가 살까?',gx-11,gy-172);
  }
  for(const s of homeSpots()){
    const hatch=s.kind==='go'||s.kind==='again';
    if(s===target||target&&s.kind===target.kind)oval(s.x,s.y,46,12,'#fff3c020','#ffe7a0aa',2);
    if(!(s.hot||hatch&&(!won||target?.kind===s.kind)))continue;
    const top=hatch?174:s.kind==='mimic'?150:s.kind==='repair'?96:s.kind==='lift'?222:200;
    const yy=s.y-top+Math.sin(time*3)*6;
    glow(s.x,yy,58,'#ffca3ebc');text('!',s.x,yy,50,'#ffd63a','center',7);
    if(hatch&&won)text('다시 탐험',s.x,yy+44,19,'#ffe2a8','center',4);
  }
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
    const y=b.y-(b.friendly?48:57),col=b.friendly?'#baff54':b.col||'#fc62ed';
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
    rect(919,41,15,15,2,'#ffbd94');text('사냥 종료',1013,48,22,'#ffedc8');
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
  const b=foes.find(m=>m.k.boss);
  if(b){
    text(b.k.name,640,98,20,'#fff1ce','center',5);hpbar(640,120,369,b.hp/b.max,'#ff5530');
    if(b.type==='chef')text(b.shield?(b.bangs?'땅'.repeat(b.bangs).split('').join(', ')+'……':'솥뚜껑 방패  ·  피해 40%'):'뚜껑이 열렸다!  피해 140%',640,146,18,b.shield?'#cfd6e2':'#ffe27a','center',4);
  }else if(floor){
    const lbl=repeat?'무한 사냥   ·   '+repeat+'웨이브   ·   최고 '+Math.max(repeat,run.best[floor]||0)+'   ·   '+(run.kills-loopKills)+'마리':
      phase==='wave'||phase==='wait'?titles[floor]+'   '+wave+' / '+waveList().length:titles[floor];
    text(lbl,640,97,20,'#ffedca','center',5)
  }
  if(toastT>0){
    const yy=b?(b.type==='chef'?186:169):144;c.font='bold 22px '+font;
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
  const symbol=target?{again:'down',go:'down',chest:'chest',home:'home',key:'key',receipt:'home',lift:'down',mimic:'chest',egg:6,chair:'home',repair:1}[target.kind]:1;
  roundBtn('act',1162,570,72,symbol,actionLabel(),'Space');
  if(floor){
    if(!repeat){
      roundBtn('heal',1015,477,39,4,'','Q',run.pots<=0);
      text(run.pots,1044,500,21,'#fffacd','center',4);
    }else{
      roundBtn('heal',1015,477,39,0,'','Q',loopHeals<=0);
      text(loopHeals,1044,500,21,'#d9ffc0','center',4);
    }
  }
  if(target){
    const title=spotTitle(target.kind);
    const canLoop=phase==='exit'&&floor>0;
    if(canLoop)btn(320,619,219,'↻  무한 사냥','loop');
    const x=canLoop?727:640,w=344;const hot=region(x-w/2,619,w,61,'act');
    rect(x-w/2,619,w,58,29,hot?'#60371bee':'#211523e8','#e9be78',2);
    if(!isTouch){rect(x-151,632,33,32,7,'#f4cb84');text('E',x-135,647,21,'#502b21')}
    else jewel(x-135,648,6,'#f7ab52');
    text(title,x+19,647,21,'#ffefc3');
  }else if(phase==='wave'&&(floor===1&&world<6||bossFloor()&&!repeat&&world<5)){
    text(floor===1?(run.auto?'자동 전투 중  ·  이동과 회피는 직접 조작 가능':'프라이팬을 길게 누르면 3연타!'):
      floor===10?'솥이 두 번 울리면 뚜껑이 열려요  ·  그때 회오리!':'붉은 범위를 피하고 회복약을 챙기세요',640,700,18,'#fff2d0','center',5);
  }
}
function spotTitle(kind){
  const n=storyFloor(),r=REPAIRS[run.fix];
  return {again:'장비 그대로 재탐험',go:floor?goTitle():'지하실로 내려가기',chest:'보물상자 열기',key:'황금 열쇠 줍기',home:'집으로 돌아가기',
    receipt:'식탁 위 영수증 읽기',lift:n?'승강기  ·  '+floors[n]+'으로':'승강기로 내려가기',mimic:run.story.spoonRead?'현관의 딸깍이':'딸깍이에게 말 걸기',
    egg:'저녁상 차리기',chair:'짧은 의자',repair:r?'집 수리  ·  '+r.name+'  '+r.cost+' G':'집 수리 완료'}[kind];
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
  buttons=[];if(overlay!=='scene'){c.fillStyle='#0d0a1ab5';c.fillRect(0,0,W,H)}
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
      text('지하 '+run.cleared+'층까지   ·   30초마다 '+(run.cleared+(run.fix>=2?1:0))+' 골드',640,374,23,'#dcf7ac');
      const pots=Math.max(0,Math.min(maxPots()-run.pots,t.potions)),coins=t.gold+3*(t.potions-pots);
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
      btn(359,528,268,'모은 기록  ('+notes().length+')','notes');btn(653,528,268,'닫기','close',true);break;
    case 'pause':
      panelBase('이 집이 싼 이유');
      text(titles[floor]+'   ·   '+formatTime(run.time),640,218,20,'#edc276');
      text(isTouch?'자동 전투 중에도 스틱과 회피로 움직일 수 있어요.':'자동 전투 T    이동 WASD    공격 Space    회오리 R',640,272,21);
      text(isTouch?'회오리를 모아 쓰면 적의 공격을 끊어요.':'회피 Shift    회복 Q    가방 B    무한 사냥 L',640,314,20);
      text('자동 전투는 위급할 때 회복약을 사용해요.',640,355,19,'#ebc894');
      text('보스와 싸울 때는 직접 회복하세요.',640,386,19,'#ebc894');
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
    case 'chapter': chapterCard();break;
    case 'scene': sceneUI();break;
    case 'repair': {
      panelBase('집 수리');const r=REPAIRS[run.fix];
      ico(5,833,212,30);text(run.gold,880,213,23,'#ffed93','left');
      for(let i=0;i<REPAIRS.length;i++){
        const done=i<run.fix,x=392+i*124;
        oval(x,262,22,22,done?'#5d8a46':i===run.fix?'#6b4127':'#2a1c22',done?'#d8ffb0':'#b08a67',2);
        text(done?'✓':String(i+1),x,263,20,done?'#efffdc':'#ffe8c2');
        text(REPAIRS[i].name,x,302,15,done?'#cde8b8':'#d8c2a2');
      }
      if(r){
        text(r.name+'  ·  '+r.cost+' 골드',640,358,27,'#ffdf8a');text(r.look,640,402,21,'#ffedce');text(r.perk,640,438,20,'#c6f7ae');
        btn(380,503,250,'고치기','fix',run.gold>=r.cost);btn(650,503,250,'닫기','close',true);
      }else{
        text('집을 전부 고쳤어요!',640,370,27,'#ffdf8a');text('남는 골드는 프라이팬과 무한 사냥에 써요.',640,420,21,'#ffedce');
        btn(461,503,358,'닫기','close',true);
      }
      break;
    }
    case 'notes': {
      panelBase('모은 기록');const list=notes();
      if(!list.length)text('아직 모은 기록이 없어요.',640,350,22,'#ffedce');
      list.forEach(([title,line],i)=>{const y=222+i*36;text(title,352,y,17,'#ffcf7a','left');text(line,476,y,17,'#fff1d6','left')});
      btn(461,548,358,'닫기','close',true);break;
    }
    case 'lift': {
      panelBase('식기용 승강기');text('어느 층으로 갈까요?',640,214,22);
      const top=Math.min(10,run.deep);
      for(let n=4;n<=10;n++){
        const i=n-4,x=360+(i%4)*143,y=262+Math.floor(i/4)*92,open=n<=top;
        if(open)btn(x,y,128,floors[n].replace('지하 ',''),'lift'+n,false,66);
        else{rect(x,y,128,66,13,'#1d1419','#4a3428',2);text('잠김',x+64,y+33,19,'#6f5a4e')}
        if(open&&run.best[n])text('최고 '+run.best[n],x+64,y+80,14,'#d9c9a8');
      }
      btn(461,520,358,'닫기','close',true);break;
    }
    case 'loopEnd': {
      const R=loopResult||{w:0,kills:0,gold:0,best:0};
      panelBase(R.dead?'무한 사냥 끝':'무한 사냥 종료');
      text(R.w+'웨이브',640,270,52,'#ffdf8a','center',4);
      if(R.record)text('새 기록!',640,326,24,'#c6f7ae','center',4);else text('이 층 최고  ·  '+R.best+'웨이브',640,326,21,'#e7c993');
      text(R.kills+'마리 처치     골드 +'+R.gold,640,384,25,'#fff1d6');
      text(R.dead?'하트가 바닥나서 계단으로 돌아왔어요.':'골드를 챙겨 계단으로 돌아왔어요.',640,432,19,'#e7c993');
      btn(461,503,358,'확인','close',true);break;
    }
    case 'dead':
      single('잠시 쉬어 가자',()=>img('hero',7,640,349,131),'프라이팬도 숨 돌릴 시간이 필요해요.','이 층에 도착했던 상태로 다시 도전해요.',floors[floor]+' 다시 도전');break;
  }
}
// ---- Story scenes: story/*.json, bundled into scenes.js ----
// The public build never names the hero, so 모루 shows as 집주인.
const SPEAK={'모루':'집주인'}, PAPER=new Set(['영수증','쪽지','장부','계약서','숟가락']);
const match=w=>Object.entries(w||{}).every(([k,v])=>run.story[k]===v);
function play(id){
  const d=SC[id];if(!d){console.warn('Missing scene',id);return}
  let lines=d.lines||[];
  for(const v of d.variants||[])if(match(v.when))lines=lines.concat(v.lines);
  scene={id,d,lines,i:0};modal('scene');confirmTimer=.35;talkT=0;showLine();
}
function showLine(){
  const l=scene.lines[scene.i];if(!l)return;
  if(l.speaker==='효과음'){
    if(scene.d.sfx==='ripple'&&scene.i===1)ripple();
    else{
      let n=0;for(const ch of l.text){if(ch==='똑')knock(n++*.3);else if(ch==='땅')clang(n++*.42)}
      if(l.text.includes('달칵'))tone(660,.12,.3,'square',n*.42+.3,330);
    }
  }else if(l.speaker==='딸깍이')knock(0,.25,1.5);
}
function sceneChoices(){
  if(!scene||scene.i<scene.lines.length-1)return null;
  return (scene.d.choices||[]).filter(ch=>match(ch.when));
}
function sceneTap(){
  if(!scene)return;
  if(scene.i<scene.lines.length-1){scene.i++;confirmTimer=.12;showLine();tone(620,.05,.06);return}
  const opts=sceneChoices();if(opts&&opts.length===1)choose(0);
}
function choose(i){
  const ch=sceneChoices()?.[i];if(!ch)return;
  const id=scene.id,next=ch.next;
  Object.assign(run.story,ch.set||{});scene=null;modal('');chime(523,659);commit();
  // Scenes in the same room run on. Two of them wait for the player to touch something at home.
  if(next&&SC[next].floor===SC[id].floor&&next!=='home_mimic'&&next!=='home_egg'){play(next);return}
  if(id==='prologue_reply')say('우리 집에 지하실이 있었나?',4.5);
  else if(id==='home_reply'||id==='home_after04')enter(SC[next].floor);
  else if(id==='b04_hello'){run.cleared=Math.max(run.cleared,4);enter(0);say('딸깍이, 여기가 우리 집이야.',3)}
  else if(id==='b09_reply'){run.cleared=Math.max(run.cleared,9);enter(10)}
  else if(id==='b10_captain'){enter(0);say('의자가 생각보다 무겁네……',2.6)}
  else if(id==='home_stamp'){modal('chapter');chime(392,523,659,784,1047)}
  else if(floor>3)stairs();
}
function wrap(s,w,size){
  c.font='bold '+size+'px '+font;const out=[];let line='';
  for(const word of s.split(' ')){
    const t=line?line+' '+word:word;
    if(c.measureText(t).width<=w){line=t;continue}
    if(line)out.push(line);line=word;
    while(c.measureText(line).width>w){let k=line.length;while(k>1&&c.measureText(line.slice(0,k)).width>w)k--;out.push(line.slice(0,k));line=line.slice(k)}
  }
  if(line)out.push(line);return out;
}
function portrait(sp,x,y){
  if(sp==='모루')img('hero',0,x,y,232);
  else if(sp==='새싹이')cast(6,x,y-8,124);
  else if(sp==='유령'||sp==='온')cast(7,x,y-24+Math.sin(time*2)*6,196);
  else if(sp==='딸깍이')drawMimic(x,y-8,112);
  else if(sp==='국자 대장')img('cast2',0,x,y,236);
}
function sceneUI(){
  const l=scene.lines[scene.i],sp=l.speaker,opts=sceneChoices();
  c.fillStyle=grad(300,420,'#0d0a1a00','#0d0a1ad8','#0d0a1af2');c.fillRect(0,300,W,420);
  if(scene.d.place&&scene.d.place!==titles[floor]&&scene.d.place!=='우리 집'){c.font='bold 18px '+font;const w=c.measureText(scene.d.place).width+44;
    rect(640-w/2,152,w,36,18,'#1a111dd0','#d8a56b',1.3);text(scene.d.place,640,170,18,'#ffdca0')}
  if(PAPER.has(sp)){
    // Notes and receipts read like paper, not speech.
    c.save();c.translate(640,566);c.rotate(-.012);
    rect(-330,-92,660,184,8,grad(-92,184,'#fff8e6','#f1e0bd'),'#7a5a3a',2.5);
    text(sp,0,-58,19,'#9a6a3e');rect(-90,-40,180,1.5,1,'#c9a77e');
    if(sp==='영수증'||sp==='계약서'){c.save();c.translate(-300,-92);c.rotate(-.18);img('cast2',6,0,0,72,false,1,.5,.5);c.restore()}
    wrap(l.text,600,27).forEach((s,i,a)=>text(s,0,8+(i-(a.length-1)/2)*36,27,'#4a2a18'));
    c.restore();
  }else if(sp==='효과음'){
    for(let i=0;i<3;i++){const f=(clock*.9+i/3)%1;oval(640,566,60+f*260,(60+f*260)*.32,'#0000','rgba(255,220,160,'+(.5*(1-f))+')',3)}
    text(l.text,640,566,40,'#fff1cf','center',6);
  }else{
    portrait(sp,268,700);
    panel(392,488,720,196,22);
    const name=SPEAK[sp]||sp;c.font='bold 21px '+font;const nw=c.measureText(name).width+40;
    rect(414,466,nw,40,14,grad(466,40,'#ffe08a','#e39a3c'),'#5a2d14',2);text(name,414+nw/2,486,21,'#3e1f0e');
    wrap(l.text,650,28).forEach((s,i)=>text(s,432,548+i*42,28,'#fff3d6','left'));
  }
  if(opts&&opts.length){
    const w=opts.length>1?280:340,gap=24,x0=640-(opts.length*w+(opts.length-1)*gap)/2;
    opts.forEach((ch,i)=>btn(x0+i*(w+gap),388,w,(opts.length>1&&!isTouch?(i+1)+'   ':'')+ch.label,'ch'+i,true,60));
  }else if(Math.sin(clock*6)>-.3)text('▼',1082,662,20,'#ffd98a');
}
function notes(){
  const f=run.story,n=[];
  if(f.prologue)n.push(['계약서','집 한 채 (지붕 포함) · 받은 돈 한 닢']);
  if(f.readReceipt)n.push(['영수증','100닢 중 먼저 낸 돈 99닢 · 오늘 받은 돈 1닢']);
  if(f.knocked)n.push(['쪽지','4층부터는 남의 집입니다. 꼭 두드려 주세요.']);
  if(f.spoonRead)n.push(['숟가락','손잡이에 새긴 한 글자 · 온']);
  if(f.tableBoard)n.push(['널빤지','접시는 백 장, 숟가락은 아흔아홉 개']);
  if(f.ledger)n.push(['장부','마지막 배달 · 지상 부엌 · 온, 당직']);
  if(f.egg)n.push(['달걀',f.egg==='soft'?'반숙으로 약속했다':'완숙으로 약속했다']);
  if(f.bell)n.push(['놋쇠 종','찌그러졌고, 추가 빠져 있다']);
  if(f.chapter2Done)n.push(['왕실 영수증','버섯 왕실, 1닢']);
  return n;
}
function chapterCard(){
  c.drawImage(art.ending2||art.welcome,0,0,W,H);
  c.fillStyle=grad(445,275,'#10081500','#170c19ca','#130914f7');c.fillRect(0,445,W,275);
  text('두 번째 저녁',68,522,24,'#ffcf7a','left',3);
  text('“……그릇부터 놔.  국 식어.”',66,577,36,'#fff7dd','left',4);
  text('지하 10층 정복   ·   다음 이야기는 준비 중이에요',68,636,22,'#ffda87','left',3);
  btn(901,589,307,'우리 집 둘러보기','ok',true,62);
}
function formatTime(t){return Math.floor(t/60)+'분 '+String(Math.floor(t%60)).padStart(2,'0')+'초'}
function render(){
  buttons=[];c.save();
  if(shake>0)c.translate(rand(-shake,shake),rand(-shake*.6,shake*.6));
  paintBG();for(const m of foes)danger(m);drawTarget();
  if(moveGoal&&!target&&!clickEnemy)oval(moveGoal.x,moveGoal.y,15,9,'#ffffda19','#fff9c5');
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
    if(overlay==='scene'){if(id==='next')sceneTap();else if(id.startsWith('ch'))choose(+id.slice(2));return}
    if(id==='fix'){
      const r=REPAIRS[run.fix];
      if(r&&run.gold>=r.cost){run.gold-=r.cost;run.fix++;if(run.fix===4)p.hp++;commit();chime(523,659,784,1047);burst(640,300,30,'#ffd460');note(r.name+' 수리 완료!',2)}
      else tone(140,.18);
      return;
    }
    if(id.startsWith('lift')){enter(+id.slice(4));return}
    if(id==='notes'){modal('notes');tone(440,.12);return}
    if(id==='restart')modal('restart');
    if(id==='close')modal('');
    if(id==='reset'){run=emptyRun();enter(0);play('prologue_contract')}
    if(id==='ok'){
      if(overlay==='friend'){run.pet=true;unlockPatrol();pal.x=p.x-71;pal.y=p.y;modal('');stairs();say('가자, 새싹아!')}
      else if(overlay==='key'){modal('');stairs()}
      else if(overlay==='dead')enter(floor,true);
      else if(overlay==='won'||overlay==='chapter')modal('');
    }
    if(id==='fast'||id==='heart'){run.perk=id;if(id==='heart')p.hp+=2;modal('');stairs()}
    return;
  }
  if(id==='auto'){toggleAuto();return}
  if(id==='special'){special();return}
  if(id==='loop'&&phase==='exit'&&floor>0){startLoop();return}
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
  if(overlay==='scene'){if(confirmTimer<=0)sceneTap();return}
  if(overlay)return;
  if(!floor){
    // At home every prop is a target: walk to it, or use it when close.
    const s=homeSpots().find(s=>Math.abs(q.x-s.x)<92&&q.y>s.y-(s.kind==='lift'?230:200)&&q.y<s.y+60);
    if(s){if(dist(p,s)<=140)interact(s);else{moveGoal=s;clickEnemy=null}return}
  }else if(target&&Math.abs(q.x-target.x)<142&&q.y>target.y-220&&q.y<target.y+64){handle('act');return}
  const m=foes.find(o=>Math.abs(q.x-o.x)<o.r+30&&q.y<o.y+23&&q.y>o.y-(o.k.boss?240:157*o.size));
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
    }else if(overlay==='scene'){
      if(confirmTimer>0)return;
      const opts=sceneChoices();
      if(k==='Digit1'||k==='Digit2'){if(opts&&opts[+k.slice(5)-1])choose(+k.slice(5)-1)}
      else if(['Enter','Space','KeyE','KeyJ'].includes(k))opts&&opts.length>1?0:sceneTap();
    }else if(overlay==='repair'){
      if(k==='Escape'||k==='KeyB')handle('close');
      if(k==='KeyE'||k==='Enter'||k==='Space')handle(REPAIRS[run.fix]?'fix':'close');
    }else if(['notes','lift','loopEnd'].includes(overlay)){
      if(['Escape','Enter','Space','KeyE','KeyB'].includes(k))handle(overlay==='notes'?'close':'close');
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
  size();await Promise.all(['hero','home','ruins','cast','icons','levels','welcome','cast2','foes2'].map(loadImage));setupFrames();
  // Floor backgrounds and the second ending are only needed later, so they load behind the game.
  for(const n of [...Object.values(BG),'ending2'])loadImage(n).catch(()=>{});
  run=read();enter(run.level,false,true);onReturn();document.querySelector('#notice').remove();
  if(!run.story.prologue&&!floor)play('prologue_contract');
  // ?debug exposes a small handle for automated checks.
  if(/[?&]debug\b/.test(location.search))window.__h={enter,play,handle,interact,homeSpots,sceneTap,choose,run:()=>run,
    state:()=>({floor,phase,overlay,wave,repeat,foes:foes.length,types:foes.map(m=>m.type),scene:scene&&scene.id,line:scene&&scene.i,
      target:target&&target.kind,gold:run.gold,story:run.story,fix:run.fix,deep:run.deep,hp:p.hp,best:run.best,loopHeals}),
    btns:()=>buttons,ct:()=>confirmTimer,tick:(n=60)=>{for(let i=0;i<n;i++)update(1/60);render();return n},kill:()=>foes.forEach(m=>damage(m,1e6)),hurtMe:()=>{p.ifr=0;hurt(p)}};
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
