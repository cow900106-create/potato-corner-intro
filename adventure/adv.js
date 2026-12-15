(function(){
'use strict';
/* 土豆大冒險 升級版: the original side scroller plus a saved hero (level, gold),
   an equipment shop, items, daily missions, combos, elites, treasure chests and
   stage themes. Own save keys; never reads or writes the original game's data. */
var d=document, canvas=d.getElementById('stage'), ctx=canvas.getContext('2d',{alpha:false});
var ov=d.getElementById('ov'), ovT=d.getElementById('ovT'), ovS=d.getElementById('ovS');
var how=d.getElementById('how'), fine=d.getElementById('fine');
var go=d.getElementById('go'), pads=d.getElementById('pads'), muteBtn=d.getElementById('muteBtn');
var skillCdEl=d.getElementById('skillCd');
var btnL=d.getElementById('btnL'), btnR=d.getElementById('btnR');
var btnJump=d.getElementById('btnJump'), btnAtk=d.getElementById('btnAtk'), btnSkill=d.getElementById('btnSkill');
var btnWeap=d.getElementById('btnWeap'), weapIcon=d.getElementById('weapIcon'), weapLock=d.getElementById('weapLock');
var pauseBtn=d.getElementById('pauseBtn'), drinkBtn=d.getElementById('drinkBtn'), endRunBtn=d.getElementById('endRun');
var elProfile=d.getElementById('profile'), stagePick=d.getElementById('stagePick');
var stPrev=d.getElementById('stPrev'), stNext=d.getElementById('stNext'), stNum=d.getElementById('stNum');
var shopOpen=d.getElementById('shopOpen'), taskOpen=d.getElementById('taskOpen'), recOpen=d.getElementById('recOpen');
var panel=d.getElementById('panel'), spBody=d.getElementById('spBody'), spTabs=d.getElementById('spTabs');
var spWallet=d.getElementById('spWallet'), spClose=d.getElementById('spClose');

function img(src){var i=new Image();i.src=src;return i}
function ready(im){return im&&im.complete&&im.naturalWidth>0}
var IM={
  idle:img('img/quest/hero-idle.webp'),
  walk1:img('img/quest/hero-walk1.webp'),
  walk2:img('img/quest/hero-walk2.webp'),
  attack:img('img/quest/hero-attack.webp'),
  jump:img('img/quest/hero-jump.webp'),
  slime:img('img/quest/slime.webp'),
  burnt:img('img/quest/burnt.webp'),
  chili:img('img/quest/chili.webp'),
  boss:img('img/quest/boss.webp'),
  sky:img('img/quest/sky.webp'),
  ground:img('img/quest/ground.webp'),
  platform:img('img/quest/platform.webp'),
  coin:img('img/quest/coin.webp'),
  gem:img('img/quest/gem.webp'),
  potion:img('img/quest/potion.webp'),
  tree:img('img/quest/tree.webp'),
  boom:img('img/quest/boom.webp'),
  sword:img('img/quest/sword.webp')
};

var MUTE_KEY='pcAdvMute';
var W=844, H=390, DPR=1, GROUND=302, WORLD_W=2200;
var GRAV=1950, JUMP_V=-640, MOVE=280, ACCEL=2200, FRICTION=2000, COYOTE=0.12;
var SKILL_CD=5.5, SKILL_COST=22;
var WEAPON_LV=5, BOOM_MAX=2, BOOM_RANGE=W*0.52, BOOM_SPD=680, BOOM_BACK=760, MAX_LV=99;
var COMBOS=[
  {dur:0.26,hitAt:0.055,lunge:210,dmg:1.00,knock:260,launch:90,arc:86,heavy:0,stop:0.038},
  {dur:0.28,hitAt:0.055,lunge:240,dmg:1.18,knock:310,launch:120,arc:102,heavy:0,stop:0.046},
  {dur:0.44,hitAt:0.07,lunge:340,dmg:1.95,knock:480,launch:360,arc:138,heavy:1,stop:0.055}
];
var POW_COLS=['#f5a623','#7de3a8','#e04a1f','#fff6bf','#fce404','#ff7a3a','#c9f28a'];

var state='menu'; /* menu, play, over */
var frozen=false, lastTs=0, raf=0;
var camX=0, phase='mobs', stage=1, banner=null, bannerT=0;
var player=null, enemies=[], drops=[], nums=[], parts=[], bolts=[], plats=[];
var trees=[], slashes=[], trails=[], beams=[], booms=[], waves=[];
var holdL=0, holdR=0, keys={};
var score=0, kills=0, coins=0, paused=false;
var weapon='sword', weaponUnlocked=false, unlockFx=0, eid=1;
var hitStop=0, shakeT=0, shakeMag=0, shock=null;
var runId=0, clearTimer=0, runBest=0, idleDrawn=0, flashCache={}, flashN=0;
var combo=0, comboT=0, comboPop=0, toast=null, toastT=0, goldAcc=0;
var run={gold:0,exp:0,lvFrom:1,stages:0,startStage:1,sec:0,chests:0};

var KINDS={
  slime:{hp:28, atk:8, spd:55, w:78, h:70, exp:14, coin:2, img:'slime', name:'油滴史萊姆'},
  burnt:{hp:48, atk:12, spd:70, w:78, h:82, exp:22, coin:3, img:'burnt', name:'焦黑薯塊'},
  chili:{hp:36, atk:10, spd:90, w:62, h:92, exp:20, coin:3, img:'chili', name:'辣椒精靈'},
  boss:{hp:260, atk:18, spd:80, w:150, h:168, exp:90, coin:16, img:'boss', name:'焦黑大薯王'}
};
var THEMES=[
  {name:'晴天草原',sky:null,all:null},
  {name:'黃昏草原',sky:'rgba(255,120,40,.26)',all:'rgba(255,110,40,.08)'},
  {name:'星夜草原',sky:'rgba(16,24,80,.55)',all:'rgba(16,24,80,.2)',stars:1}
];
function theme(st){return THEMES[(st-1)%THEMES.length]}

/* ---------- saved progress: hero, gold, equipment, items, missions, records ----------
   One JSON blob in localStorage. "v" is the format version; loadSave() upgrades
   older blobs step by step and keeps fields it does not know, so a save from a
   newer build is never wiped by an older one. */
var SAVE_KEY='pcAdvSave', SAVE_V=1;
var UPG=[
  {id:'blade',name:'薯條寶劍鍛造',desc:'攻擊力 +10%',max:5,cost:[60,150,320,600,1000],need:[1,2,4,6,9]},
  {id:'armor',name:'酥脆鎧甲',desc:'最大血量 +12%',max:5,cost:[50,130,280,520,900],need:[1,2,4,6,9]},
  {id:'magnet',name:'金幣磁鐵',desc:'撿東西的範圍變大',max:2,cost:[90,260],need:[1,3]},
  {id:'greed',name:'招財金幣袋',desc:'撿到的金幣 +20%',max:3,cost:[180,450,900],need:[2,5,8]},
  {id:'crit',name:'幸運海鹽',desc:'暴擊機率 +5%',max:3,cost:[120,320,700],need:[2,5,8]},
  {id:'djump',name:'彈跳薯條鞋',desc:'在空中再按一次跳，可以二段跳',max:1,cost:[240],need:[3]},
  {id:'powder',name:'風味粉加量',desc:'大招傷害 +20%',max:3,cost:[150,400,850],need:[3,6,9]},
  {id:'cool',name:'速效香料',desc:'大招冷卻 -15%，MP 回得更快',max:3,cost:[140,380,800],need:[3,6,10]},
  {id:'regen',name:'元氣醬汁',desc:'冒險中每秒慢慢回血',max:2,cost:[380,900],need:[4,7]},
  {id:'boom',name:'迴力鏢強化',desc:'可以多丟 1 支，飛得更遠',max:2,cost:[300,750],need:[5,8]}
];
var ITEMS=[
  {id:'drink',name:'回血飲料',desc:'冒險中點上方的「飲料」，回復一半血量',cost:40,max:5},
  {id:'charm',name:'復活護身符',desc:'血量歸零時自動用掉，回一半血繼續打',cost:220,max:2}
];
var MISSIONS=[
  {id:'kill',name:'打倒小怪',goal:[30,45,60],unit:'隻'},
  {id:'boss',name:'打倒 BOSS',goal:[2,3,4],unit:'隻'},
  {id:'coin',name:'撿金幣',goal:[60,90,130],unit:'個'},
  {id:'skill',name:'放風味粉大招',goal:[5,8,10],unit:'次'},
  {id:'crit',name:'打出暴擊',goal:[25,40,60],unit:'次'},
  {id:'combo',name:'連擊數達到',goal:[15,25,35],unit:'下',max:1},
  {id:'stages',name:'一次冒險連過',goal:[2,3,4],unit:'關',max:1},
  {id:'elite',name:'打倒金色精英怪',goal:[3,5,8],unit:'隻'}
];
var MIS_REWARD=[80,150,260], MIS_BONUS=[100,200,320];
function freshSave(){
  return {v:SAVE_V,gold:0,lv:1,exp:0,maxStage:1,pick:1,up:{},items:{},daily:null,
    stats:{runs:0,kills:0,bosses:0,elites:0,gold:0,best:0,bestStage:1,bestCombo:0,playSec:0,crits:0,skills:0,chests:0},created:Date.now()};
}
function num(x){x=Math.floor(+x);return isFinite(x)&&x>0?x:0}
function migrate(o){
  if(!o.v||o.v<1){o.v=1}
  /* future: if(o.v<2){...;o.v=2} */
  return o;
}
function loadSave(){
  var raw=null,o=null;
  try{raw=localStorage.getItem(SAVE_KEY)}catch(e){}
  if(raw){
    try{o=JSON.parse(raw)}catch(e){o=null}
    if(!o||typeof o!=='object'||Array.isArray(o)){try{localStorage.setItem(SAVE_KEY+'_bad',raw)}catch(e){}o=null}
  }
  var f=freshSave();
  if(!o)return f;
  o=migrate(o);
  o.gold=num(o.gold);o.exp=num(o.exp);
  o.lv=Math.min(MAX_LV,Math.max(1,num(o.lv)));
  o.maxStage=Math.max(1,num(o.maxStage));
  o.pick=Math.min(o.maxStage,Math.max(1,num(o.pick)));
  var up={},k;
  UPG.forEach(function(u){var lv=num(o.up&&o.up[u.id]);if(lv)up[u.id]=Math.min(u.max,lv)});
  if(o.up&&typeof o.up==='object')for(k in o.up)if(!(k in up)&&!UPG.some(function(u){return u.id===k}))up[k]=o.up[k];
  o.up=up;
  var it={};
  ITEMS.forEach(function(x){var n=num(o.items&&o.items[x.id]);if(n)it[x.id]=Math.min(x.max,n)});
  if(o.items&&typeof o.items==='object')for(k in o.items)if(!(k in it)&&!ITEMS.some(function(x){return x.id===k}))it[k]=o.items[k];
  o.items=it;
  var st=o.stats&&typeof o.stats==='object'?o.stats:{};
  for(var s in f.stats)st[s]=num(st[s]);
  st.bestStage=Math.max(1,st.bestStage,o.maxStage);
  o.stats=st;
  if(!o.daily||typeof o.daily!=='object'||!Array.isArray(o.daily.list))o.daily=null;
  if(o.v<SAVE_V)o.v=SAVE_V;
  return o;
}
var save=loadSave(), saveT=0;
function writeSave(){
  clearTimeout(saveT);saveT=0;
  try{localStorage.setItem(SAVE_KEY,JSON.stringify(save))}catch(e){}
}
function saveSoon(){if(!saveT)saveT=setTimeout(writeSave,700)}
function upLv(id){return save.up[id]||0}
function itemN(id){return save.items[id]||0}
var UP=null;
function calcUp(){
  UP={
    atk:1+0.10*upLv('blade'), hp:1+0.12*upLv('armor'),
    magnet:110*(1+0.5*upLv('magnet')), greed:1+0.2*upLv('greed'),
    crit:0.05*upLv('crit'), djump:upLv('djump')>0,
    skill:1+0.2*upLv('powder'), cd:Math.pow(0.85,upLv('cool')), mp:8*(1+0.25*upLv('cool')),
    regen:0.006*upLv('regen'), boomN:2+upLv('boom'), boomR:1+0.15*upLv('boom')
  };
}
calcUp();
function lvAtk(lv){return Math.round((14+3*(lv-1))*UP.atk)}
function lvHp(lv){return Math.round((100+18*(lv-1))*UP.hp)}
function coinVal(){return 1+Math.floor((stage-1)/2)}

/* daily missions: 3 a day, picked from the date so they stay the same all day */
function dayKey(){var t=new Date();return t.getFullYear()+'-'+(t.getMonth()+1)+'-'+t.getDate()}
function misDef(id){for(var i=0;i<MISSIONS.length;i++)if(MISSIONS[i].id===id)return MISSIONS[i];return null}
function ensureDaily(){
  var day=dayKey();
  if(save.daily&&save.daily.day===day)return save.daily;
  var tier=save.lv<5?0:save.lv<10?1:2;
  var h=0;for(var i=0;i<day.length;i++)h=(h*31+day.charCodeAt(i))>>>0;
  var pool=MISSIONS.map(function(m){return m.id}).filter(function(id){return !(id==='elite'&&save.maxStage<2)});
  var list=[];
  while(list.length<3&&pool.length){
    h=(h*1103515245+12345)>>>0;
    var id=pool.splice(h%pool.length,1)[0];
    list.push({id:id,goal:misDef(id).goal[tier],prog:0,claimed:0});
  }
  save.daily={day:day,tier:tier,list:list,bonus:0};
  writeSave();
  return save.daily;
}
function mis(id,n,isMax){
  var dl=ensureDaily();
  dl.list.forEach(function(m){
    if(m.id!==id||m.prog>=m.goal)return;
    m.prog=isMax?Math.max(m.prog,n):m.prog+n;
    if(m.prog>=m.goal){m.prog=m.goal;if(state==='play')showToast('任務完成：'+misDef(id).name);sfxLevel()}
  });
  saveSoon();
}
function misReady(){
  var dl=ensureDaily(),n=0;
  dl.list.forEach(function(m){if(m.prog>=m.goal&&!m.claimed)n++});
  if(!dl.bonus&&dl.list.every(function(m){return m.claimed}))n++;
  return n;
}
function showToast(t){toast=t;toastT=2.2}

/* ---------- audio ---------- */
var actx=null, master=null, unlocked=false, muted=false;
try{muted=localStorage.getItem(MUTE_KEY)==='1'}catch(e){}
function unlockAudio(){
  var AC=window.AudioContext||window.webkitAudioContext;
  if(!AC)return null;
  if(!actx){
    actx=new AC();
    master=actx.createGain();
    master.gain.value=muted?0:0.9;
    master.connect(actx.destination);
  }
  if(actx.state==='suspended')actx.resume();
  unlocked=true;
  return actx;
}
function setMuteUI(){
  if(!muteBtn)return;
  muteBtn.setAttribute('aria-pressed',muted?'true':'false');
  muteBtn.setAttribute('aria-label',muted?'已靜音，點擊開啟音效':'音效開啟，點擊靜音');
  muteBtn.title=muted?'已靜音':'音效開';
  muteBtn.textContent=muted?'靜音':'聲音';
}
function setMuted(on){
  muted=!!on;
  try{localStorage.setItem(MUTE_KEY,muted?'1':'0')}catch(e){}
  setMuteUI();
  if(master&&actx){
    var t=actx.currentTime;
    master.gain.cancelScheduledValues(t);
    master.gain.setValueAtTime(muted?0:0.9,t);
  }
  if(muted)stopBgm(0.06);
  else if(state==='play')startBgm(false);
}
function noiseBuf(sec){
  var n=Math.max(1,Math.floor(actx.sampleRate*sec));
  var b=actx.createBuffer(1,n,actx.sampleRate);
  var ch=b.getChannelData(0);
  for(var i=0;i<n;i++)ch[i]=Math.random()*2-1;
  return b;
}
function env(g,t,peak,atk,hold,rel){
  g.gain.setValueAtTime(0,t);
  g.gain.linearRampToValueAtTime(peak,t+atk);
  g.gain.setValueAtTime(peak,t+atk+hold);
  g.gain.exponentialRampToValueAtTime(0.0008,t+atk+hold+rel);
}
function oscTone(type,freq,freq2,dur,peak,atk){
  if(!unlockAudio()||!master)return;
  var t=actx.currentTime;
  var o=actx.createOscillator();
  o.type=type;o.frequency.setValueAtTime(freq,t);
  if(freq2!=null)o.frequency.exponentialRampToValueAtTime(Math.max(20,freq2),t+dur);
  var g=actx.createGain();
  env(g,t,peak,atk||0.01,Math.max(0,dur-0.08-(atk||0.01)),0.08);
  o.connect(g);g.connect(master);o.start(t);o.stop(t+dur+0.05);
}
function noiseShot(dur,peak,hp,q){
  if(!unlockAudio()||!master)return;
  var t=actx.currentTime;
  var src=actx.createBufferSource();
  src.buffer=noiseBuf(Math.max(0.08,dur));
  var f=actx.createBiquadFilter();
  f.type='bandpass';f.frequency.value=hp||1800;f.Q.value=q||0.8;
  var g=actx.createGain();
  env(g,t,peak,0.008,Math.max(0,dur-0.05),0.06);
  src.connect(f);f.connect(g);g.connect(master);
  src.start(t);src.stop(t+dur+0.05);
}
function sfxSlash(step){
  var heavy=step>=2;
  noiseShot(heavy?0.22:0.16,heavy?0.3:0.22,heavy?900:1400,0.65);
  if(!unlockAudio()||!master)return;
  var t=actx.currentTime;
  var o=actx.createOscillator();
  o.type='sawtooth';
  o.frequency.setValueAtTime(heavy?280:520,t);
  o.frequency.exponentialRampToValueAtTime(heavy?90:160,t+(heavy?0.2:0.12));
  var f=actx.createBiquadFilter();f.type='lowpass';f.frequency.value=heavy?1400:2400;
  var g=actx.createGain();
  env(g,t,heavy?0.2:0.12,0.004,0.04,heavy?0.16:0.1);
  o.connect(f);f.connect(g);g.connect(master);o.start(t);o.stop(t+0.28);
  if(heavy)oscTone('sine',70,40,0.18,0.22,0.004);
}
function sfxHit(heavy){
  oscTone('sine',heavy?70:90,40,heavy?0.2:0.12,heavy?0.28:0.18,0.002);
  oscTone('triangle',heavy?160:220,70,0.14,0.14,0.002);
  noiseShot(heavy?0.16:0.1,heavy?0.24:0.16,heavy?500:800,0.7);
  oscTone('square',heavy?520:700,180,0.08,0.08,0.002);
}
function sfxCrit(){
  oscTone('sine',70,50,0.16,0.2,0.002);
  oscTone('square',980,520,0.16,0.16,0.003);
  oscTone('sine',1560,1100,0.2,0.14,0.004);
  noiseShot(0.14,0.18,2600,1.1);
}
function sfxDown(){oscTone('triangle',280,70,0.28,0.18,0.01);noiseShot(0.2,0.12,400,0.6)}
function sfxCoin(){oscTone('square',1320,1800,0.1,0.1,0.003);oscTone('sine',1760,2200,0.12,0.08,0.005)}
function sfxSkillCharge(){
  if(!unlockAudio()||!master)return;
  var t=actx.currentTime;
  var o=actx.createOscillator();o.type='sawtooth';
  o.frequency.setValueAtTime(180,t);o.frequency.exponentialRampToValueAtTime(760,t+0.22);
  var g=actx.createGain();env(g,t,0.16,0.02,0.1,0.12);
  o.connect(g);g.connect(master);o.start(t);o.stop(t+0.28);
  oscTone('sine',880,1400,0.22,0.08,0.04);
  noiseShot(0.22,0.1,2000,0.7);
}
function sfxSkillBurst(){
  if(!unlockAudio()||!master)return;
  var t=actx.currentTime;
  oscTone('sine',58,36,0.42,0.32,0.004);
  oscTone('triangle',140,60,0.3,0.18,0.006);
  noiseShot(0.4,0.28,400,0.5);
  noiseShot(0.28,0.16,1800,0.7);
  oscTone('sawtooth',320,90,0.28,0.12,0.01);
  [0,0.06,0.12].forEach(function(dt,i){oscTone('sine',880+i*220,1320+i*180,0.16,0.1,0.004+dt)});
}
function sfxSkillTick(){
  oscTone('square',880,440,0.1,0.12,0.002);
  oscTone('sine',1320,900,0.14,0.1,0.003);
  noiseShot(0.1,0.12,2200,1);
}
function sfxLevel(){
  [523,659,784,1046].forEach(function(f,i){oscTone('sine',f,f*1.02,0.22,0.14,0.01+i*0.08)});
  oscTone('triangle',1318,1318,0.35,0.1,0.22);
}
function sfxHurt(){oscTone('sawtooth',180,70,0.22,0.2,0.004);noiseShot(0.18,0.16,300,0.5)}
function sfxOver(){
  if(!unlockAudio()||!master)return;
  var t=actx.currentTime;
  [392,349,294,220].forEach(function(f,i){
    var o=actx.createOscillator();o.type='triangle';
    o.frequency.setValueAtTime(f,t+i*0.16);
    var g=actx.createGain();
    env(g,t+i*0.16,0.16,0.01,0.1,0.16);
    o.connect(g);g.connect(master);o.start(t+i*0.16);o.stop(t+i*0.16+0.32);
  });
}
function sfxPickup(){oscTone('sine',880,1320,0.1,0.1,0.003)}
function sfxUnlock(){
  [523,659,784,1046,1318].forEach(function(f,i){oscTone('sine',f,f*1.04,0.28,0.15,0.01+i*0.07)});
  oscTone('triangle',1568,1568,0.4,0.12,0.28);
  noiseShot(0.32,0.16,2200,0.8);
}
function sfxBoomThrow(){
  noiseShot(0.24,0.24,1900,0.5);
  oscTone('sawtooth',560,160,0.22,0.16,0.004);
  oscTone('triangle',980,260,0.18,0.1,0.006);
}
function sfxBoomWhoosh(){
  noiseShot(0.16,0.14,1500,0.55);
  oscTone('sine',440,150,0.14,0.1,0.003);
}
function sfxBoomCatch(){
  oscTone('triangle',880,440,0.1,0.12,0.003);
  oscTone('sine',1320,900,0.08,0.08,0.002);
}
function sfxDeny(){oscTone('square',240,140,0.1,0.1,0.003)}

/* ---------- bgm: upbeat side-scrolling loop ---------- */
var bgmGain=null, bgmBuf=null, bgmSrc=null, bgmPlaying=false, bgmOff=0, bgmStartAt=0;
var BGM_VOL=0.16;
function midiHz(n){return 440*Math.pow(2,(n-69)/12)}
function bgmWave(typ,ph){
  var x=ph-Math.floor(ph);
  if(typ==='tri')return x<0.5?x*4-1:3-x*4;
  if(typ==='sqr')return x<0.28?0.85:-0.85;
  if(typ==='pulse')return x<0.18?0.7:-0.7;
  if(typ==='saw')return x*2-1;
  return Math.sin(ph*Math.PI*2);
}
function makeBgmBuffer(){
  var sr=actx.sampleRate, bpm=138, beat=60/bpm, bars=8, beats=bars*4;
  var dur=beats*beat, n=Math.floor(sr*dur);
  var buf=actx.createBuffer(2,n,sr);
  var L=buf.getChannelData(0), R=buf.getChannelData(1);
  function add(start,len,freq,typ,amp,pan,decay){
    var i0=Math.max(0,Math.floor(start*sr));
    var ln=Math.floor(len*sr);
    if(ln<8||i0>=n)return;
    var atk=Math.min(Math.floor(0.007*sr),ln*0.2);
    var rel=Math.min(Math.floor(0.05*sr),ln*0.45);
    decay=decay||3.2;
    var panL=pan<=0?1:1-pan, panR=pan>=0?1:1+pan;
    for(var i=0;i<ln&&i0+i<n;i++){
      var t=i/sr;
      var e=Math.exp(-t*decay);
      if(i<atk)e*=i/atk;
      else if(i>ln-rel)e*=(ln-i)/rel;
      var s=bgmWave(typ,freq*t)*amp*e;
      L[i0+i]+=s*panL;
      R[i0+i]+=s*panR;
    }
  }
  function addNoise(start,len,amp,pan,hp){
    var i0=Math.max(0,Math.floor(start*sr));
    var ln=Math.floor(len*sr);
    if(ln<4||i0>=n)return;
    var atk=Math.min(24,ln/6), rel=Math.max(1,ln-atk);
    var a=0, prev=0;
    for(var i=0;i<ln&&i0+i<n;i++){
      var white=Math.random()*2-1;
      a=a*0.7+white*0.3;
      var s=a;
      if(hp){s=white-prev;prev=white}
      var e=1;
      if(i<atk)e=i/atk;
      else e=(ln-i)/rel;
      e*=e;
      s*=amp*e;
      var panL=pan<=0?1:1-pan, panR=pan>=0?1:1+pan;
      L[i0+i]+=s*panL;
      R[i0+i]+=s*panR;
    }
  }
  var lead=[
    74,71,67,71, 74,76,79,76,
    78,76,74,71, 69,71,74,69,
    76,74,71,67, 64,67,71,76,
    72,74,76,79, 76,74,72,69,
    79,76,74,71, 74,76,79,81,
    79,76,72,76, 74,72,71,69,
    71,74,78,81, 78,76,74,71,
    74,76,79,74, 71,67,64,67
  ];
  var bass=[
    43,43,50,43, 43,47,50,55,
    38,38,45,38, 38,42,45,50,
    40,40,47,40, 40,43,47,52,
    36,36,43,36, 36,40,43,48,
    43,43,50,43, 43,47,50,55,
    36,36,43,36, 36,40,43,48,
    38,38,45,38, 38,45,42,38,
    43,47,50,55, 47,43,38,43
  ];
  var chords=[
    [59,62,67],[59,62,67],[57,62,66],[57,62,66],
    [59,64,67],[59,64,67],[55,60,64],[55,60,64],
    [59,62,67],[55,60,64],[57,62,66],[57,62,66],
    [59,62,67],[55,62,66],[59,62,67],[55,59,62]
  ];
  var q=beat/2, e=beat/2;
  var i,t0;
  for(i=0;i<lead.length;i++){
    t0=i*q;
    if(lead[i]){
      add(t0,q*0.92,midiHz(lead[i]),'pulse',0.085,0.18,4.4);
      add(t0,q*0.92,midiHz(lead[i]),'sin',0.07,0.12,3.6);
      if(i%8===0)add(t0,q*1.15,midiHz(lead[i]+12),'sin',0.03,0.25,6);
    }
  }
  for(i=0;i<bass.length;i++){
    t0=i*q;
    add(t0,q*0.96,midiHz(bass[i]),'tri',0.2,0,2.4);
    add(t0,q*0.96,midiHz(bass[i]),'sin',0.14,0,2.0);
  }
  for(i=0;i<chords.length;i++){
    t0=i*beat+beat*0.5;
    chords[i].forEach(function(n,k){
      add(t0,beat*0.42,midiHz(n),'tri',0.045,-0.15+k*0.1,5.5);
    });
  }
  for(i=0;i<beats;i++){
    t0=i*beat;
    add(t0,0.09,58,'sin',0.11,0,9);
    add(t0,0.07,78,'tri',0.05,0,12);
    if(i%2===1){
      addNoise(t0,0.08,0.07,0.05,true);
      add(t0,0.07,180,'tri',0.03,0,14);
    }
    addNoise(t0,0.04,0.03,-0.2,false);
    addNoise(t0+e,0.035,0.045,0.25,false);
  }
  var peak=0.0001;
  for(i=0;i<n;i++){
    var a=Math.abs(L[i]), b=Math.abs(R[i]);
    if(a>peak)peak=a;
    if(b>peak)peak=b;
  }
  var g=0.72/peak;
  for(i=0;i<n;i++){
    L[i]=Math.tanh(L[i]*g);
    R[i]=Math.tanh(R[i]*g);
  }
  return buf;
}
function ensureBgm(){
  if(!unlockAudio()||!master)return false;
  if(!bgmGain){
    bgmGain=actx.createGain();
    bgmGain.gain.value=0.0001;
    bgmGain.connect(master);
  }
  if(!bgmBuf){
    try{bgmBuf=makeBgmBuffer()}catch(err){bgmBuf=null;return false}
  }
  return !!bgmBuf;
}
function stopBgm(fade){
  if(!actx){bgmPlaying=false;return}
  var t=actx.currentTime;
  fade=fade==null?0.1:fade;
  if(bgmSrc&&bgmBuf&&bgmStartAt){
    bgmOff=(bgmOff+(t-bgmStartAt))%bgmBuf.duration;
    if(bgmOff<0)bgmOff=0;
  }
  if(bgmGain){
    var cur=bgmGain.gain.value;
    bgmGain.gain.cancelScheduledValues(t);
    bgmGain.gain.setValueAtTime(Math.max(0.0001,cur),t);
    bgmGain.gain.linearRampToValueAtTime(0.0001,t+Math.max(0.02,fade));
  }
  if(bgmSrc){
    var src=bgmSrc;
    bgmSrc=null;
    try{src.stop(t+Math.max(0.03,fade)+0.02)}catch(e){try{src.stop()}catch(e2){}}
  }
  bgmPlaying=false;
}
function startBgm(fromStart){
  if(!ensureBgm())return;
  if(fromStart)bgmOff=0;
  if(muted||(typeof d!=='undefined'&&d.hidden)){
    if(bgmPlaying)stopBgm(0.06);
    return;
  }
  if(bgmPlaying&&bgmSrc&&!fromStart)return;
  if(bgmSrc){
    try{bgmSrc.stop()}catch(e){}
    bgmSrc=null;
    bgmPlaying=false;
  }
  if(actx.state==='suspended')actx.resume();
  var src=actx.createBufferSource();
  src.buffer=bgmBuf;
  src.loop=true;
  src.connect(bgmGain);
  var t=actx.currentTime;
  var off=bgmOff%bgmBuf.duration;
  bgmGain.gain.cancelScheduledValues(t);
  bgmGain.gain.setValueAtTime(0.0001,t);
  bgmGain.gain.linearRampToValueAtTime(BGM_VOL,t+0.14);
  try{src.start(t,off)}catch(e){try{src.start(0,off)}catch(e2){return}}
  bgmSrc=src;
  bgmStartAt=t;
  bgmPlaying=true;
  src.onended=function(){if(bgmSrc===src){bgmSrc=null;bgmPlaying=false}};
}


/* ---------- helpers ---------- */
function clamp(v,a,b){return v<a?a:v>b?b:v}
function lerp(a,b,t){return a+(b-a)*t}
function rand(a,b){return a+Math.random()*(b-a)}
function irand(a,b){return a+Math.floor(Math.random()*(b-a+1))}
function aabb(ax,ay,aw,ah,bx,by,bw,bh){return ax<bx+bw&&ax+aw>bx&&ay<by+bh&&ay+ah>by}
function bestScore(){return save.stats.best}
function saveBest(n){
  if(n>save.stats.best){save.stats.best=n;writeSave();return true}
  return false;
}
/* everything that should stick even if the page is closed mid-run */
function flushRun(){
  if(run.sec>0){save.stats.playSec+=Math.round(run.sec);run.sec=0}
  if(score>save.stats.best)save.stats.best=score;
  writeSave();
}
function expNeed(lv){return 36+lv*28}
function addShake(t,mag){
  shakeT=Math.max(shakeT,t);
  shakeMag=Math.max(shakeMag,mag);
}
function addHitStop(t){hitStop=Math.max(hitStop,t)}

function size(){
  var wrap=d.getElementById('wrap');
  var rw=Math.max(1,wrap.clientWidth||window.innerWidth);
  var rh=Math.max(1,wrap.clientHeight||window.innerHeight);
  /* keep H, widen/narrow the world view to the screen's shape so nothing is stretched */
  W=clamp(Math.round(H*rw/rh),700,1000);
  BOOM_RANGE=W*0.52;
  if(state==='play')camX=clamp(camX,0,Math.max(0,WORLD_W-W));
  DPR=Math.min(2,window.devicePixelRatio||1);
  canvas.width=Math.round(W*DPR);
  canvas.height=Math.round(H*DPR);
  canvas.style.width=rw+'px';
  canvas.style.height=rh+'px';
  ctx.setTransform(DPR,0,0,DPR,0,0);
  ctx.imageSmoothingEnabled=true;
  ctx.imageSmoothingQuality='high';
}

/* ---------- world ---------- */
var PLAT_LO=224, PLAT_HI=154;
var LAYOUTS=[
  [[360,0,180],[560,1,200],[960,0,220],[1280,0,160],[1470,1,180],[1680,0,160],[1960,0,180]],
  [[420,0,150],[620,1,260],[960,0,170],[1300,0,240],[1640,0,150],[1840,1,220]],
  [[340,0,170],[640,0,170],[860,1,200],[1120,0,170],[1440,0,200],[1700,1,200],[1960,0,170]],
  [[380,0,230],[700,1,230],[1000,0,200],[1380,0,230],[1700,1,230],[1980,0,170]]
];
function makePlats(st){
  var L=LAYOUTS[((st||1)-1)%LAYOUTS.length];
  plats=L.map(function(a){return {x:a[0],y:a[1]?PLAT_HI:PLAT_LO,w:a[2],hi:a[1]}});
  trees=[
    {x:180,s:1.0},{x:560,s:0.85},{x:1020,s:1.1},{x:1480,s:0.9},{x:1880,s:1.05}
  ];
  if(drops)drops=drops.filter(function(o){return !o.float});
  plats.forEach(function(p){
    if(!p.hi)return;
    var n=p.w>=220?4:3, gap=34, x0=p.x+p.w/2-(n-1)*gap/2;
    for(var i=0;i<n;i++)drops.push({typ:'coin',x:x0+i*gap,y:p.y-36,vy:0,vx:0,t:Math.random()*3,mag:0,float:1});
  });
  var his=plats.filter(function(p){return p.hi});
  if(his.length){var g=his[irand(0,his.length-1)];drops.push({typ:'gem',x:g.x+g.w/2,y:g.y-76,vy:0,vx:0,t:0,mag:0,float:1})}
}
function makePlayer(){
  return {
    x:180,y:GROUND,vx:0,vy:0,face:1,onG:true,coyote:0,
    w:50,h:90,drawW:92,drawH:116,
    hp:lvHp(save.lv),maxHp:lvHp(save.lv),mp:50,maxMp:50,
    atk:lvAtk(save.lv),lv:save.lv,exp:save.exp,need:expNeed(save.lv),
    atkT:0,atkDur:0,hitDone:0,combo:0,comboWin:0,trailAcc:0,
    skillT:0,skill:null,hurtT:0,inv:0,
    anim:0,dead:0,jumpBuf:0,levelFx:0,usedDJ:0
  };
}
function eliteChance(){return stage<2?0:Math.min(0.3,0.12+(stage-2)*0.03)}
function spawnEnemy(kind,x,y,elite){
  var k=KINDS[kind];
  var mul=1+(stage-1)*0.22;
  var e={
    kind:kind,x:x,y:y==null?GROUND:y,vx:0,vy:0,face:-1,onG:true,
    w:k.w*0.46,h:k.h*0.88,drawW:k.w,drawH:k.h,
    hp:Math.round(k.hp*mul),maxHp:Math.round(k.hp*mul),
    atk:Math.round(k.atk*(1+(stage-1)*0.12)),spd:k.spd,
    exp:Math.round(k.exp*(1+(stage-1)*0.1)),coin:k.coin,
    flash:0,hurtT:0,sq:0,cd:rand(1.0,2.2),phase:0,dead:0,bob:Math.random()*6,
    id:++eid,windT:0,windMax:0,atkKind:0,leapArmed:0,chargeLeft:0,chargeSpd:0,
    throwN:0,throwT:0,nextBoss:Math.random()<0.5?'throw':'slam'
  };
  if(kind==='boss'){
    e.w=70;e.h=148;e.drawW=k.w;e.drawH=k.h;e.cd=1.8;
    e.moves=['slam','throw'];
    if(stage>=3)e.moves.push('summon');
    if(stage>=5)e.moves.push('dash');
    e.mi=irand(0,1);
    if(stage%5===0){
      e.giant=1;e.hp=e.maxHp=Math.round(e.maxHp*1.6);e.coin=Math.round(e.coin*1.6);e.exp=Math.round(e.exp*1.5);
      e.w*=1.15;e.h*=1.15;e.drawW*=1.18;e.drawH*=1.18;
    }
  }else if(elite){
    e.elite=1;e.hp=e.maxHp=Math.round(e.maxHp*2.2);e.atk=Math.round(e.atk*1.3);
    e.exp=Math.round(e.exp*2.5);e.coin=e.coin*3;
    e.w*=1.2;e.h*=1.2;e.drawW*=1.2;e.drawH*=1.2;
  }
  enemies.push(e);
  return e;
}
function waveMobs(st){
  var list=[];
  if(st===1)list=['slime','slime','slime','burnt'];
  else if(st===2)list=['slime','slime','burnt','chili','burnt'];
  else if(st===3)list=['slime','burnt','chili','burnt','chili','slime'];
  else{
    var n=5+Math.min(4,st);
    var pool=['slime','slime','burnt','chili'];
    for(var i=0;i<n;i++)list.push(pool[i%pool.length]);
  }
  var used=[];
  var nPlat=Math.max(1,Math.round(list.length*0.4));
  var spots=plats.filter(function(p){return Math.abs(p.x+p.w/2-player.x)>200}).sort(function(a,b){return b.hi-a.hi||Math.random()-0.5});
  var onPlat=[];
  for(var j=0;j<list.length&&onPlat.length<nPlat;j++){if(list[j]!=='burnt')onPlat.push(j)}
  list.forEach(function(k,j){
    var slot=onPlat.indexOf(j);
    if(slot>=0&&spots[slot]){
      var sp=spots[slot];
      var ex=sp.x+sp.w*rand(0.35,0.65);
      used.push(ex);
      var pe=spawnEnemy(k,ex,sp.y,Math.random()<eliteChance());
      pe.plat=sp;
      return;
    }
    var x, tries=0;
    do{x=rand(360,WORLD_W-120);tries++}while(tries<8&&(Math.abs(x-player.x)<180||used.some(function(u){return Math.abs(u-x)<90})));
    used.push(x);
    spawnEnemy(k,x,null,Math.random()<eliteChance());
  });
}
function addNum(x,y,n,crit,pop){
  nums.push({x:x,y:y,n:n,crit:!!crit,t:0,life:crit||pop?1.05:0.9,vx:rand(-22,22),vy:crit||pop?-160:-110,pop:!!(crit||pop)});
}
function addDrop(typ,x,y){
  drops.push({typ:typ,x:x,y:y,vy:rand(-220,-80),vx:typ==='chest'?0:rand(-70,70),t:0,mag:0});
}
function burst(x,y,col,n,spd,star){
  for(var i=0;i<n;i++){
    var a=rand(0,Math.PI*2),s=rand(40,spd||180);
    parts.push({x:x,y:y,vx:Math.cos(a)*s,vy:Math.sin(a)*s-40,t:0,life:rand(0.28,0.7),col:col,s:rand(2.5,6),typ:star?'star':'dot'});
  }
}
function spawnSlash(heavy,r){
  slashes.push({
    x:player.x+player.face*42,y:player.y-54,face:player.face,
    t:0,life:heavy?0.4:0.28,r:r,heavy:!!heavy
  });
}
function showBanner(text,sec){banner=text;bannerT=sec||1.5}

function resetFX(){
  slashes=[];trails=[];beams=[];shock=null;hitStop=0;shakeT=0;shakeMag=0;
  booms=[];waves=[];
}

function start(){
  unlockAudio();
  closePanel();
  calcUp();
  ensureDaily();
  runId++;clearTimeout(clearTimer);clearTimer=0;
  runBest=bestScore();idleDrawn=0;
  holdL=0;holdR=0;clearDirPad();
  state='play';frozen=false;paused=false;
  score=0;kills=0;coins=0;phase='mobs';
  stage=Math.min(save.maxStage,Math.max(1,save.pick||1));
  combo=0;comboT=0;comboPop=0;toast=null;toastT=0;goldAcc=0;
  run={gold:0,exp:0,lvFrom:save.lv,stages:0,startStage:stage,sec:0,chests:0};
  enemies=[];drops=[];nums=[];parts=[];bolts=[];
  player=makePlayer();
  weapon='sword';weaponUnlocked=player.lv>=WEAPON_LV;unlockFx=0;
  resetFX();
  updateWeapUI();
  makePlats(stage);
  camX=0;
  waveMobs(stage);
  showBanner('第 '+stage+' 關・'+theme(stage).name,1.6);
  save.stats.runs++;writeSave();
  ov.hidden=true;
  if(pads)pads.hidden=false;
  showPlayUI(true);
  d.body.classList.add('playing');
  lastTs=0;
  if(!raf)raf=requestAnimationFrame(loop);
  startBgm(true);
}

function gameOver(quit){
  if(state!=='play')return;
  state='over';paused=false;
  stopBgm(0.16);
  if(!quit)sfxOver();
  if(pads)pads.hidden=true;
  showPlayUI(false);
  flushRun();
  var nb=score>runBest&&score>0;
  var lvUp=save.lv>run.lvFrom;
  ovT.textContent=quit?'冒險先到這裡':'冒險結束';
  ovS.innerHTML='到達 <span class="big">第 '+stage+' 關</span>　分數 <span class="big">'+score+'</span>'+(nb?' <span class="lvup">新紀錄！</span>':'')+'<br>'
    +'<span class="sum">打倒 '+kills+' 隻・金幣 +'+run.gold+'・經驗 +'+run.exp+'・存款 '+save.gold+'</span>'
    +(lvUp?' <span class="lvup">升到 LV.'+save.lv+'！</span>':'')
    +(affordableCount()?'<span class="hint">有裝備可以買了，去商店看看</span>':misReady()?'<span class="hint">有任務獎勵可以領</span>':'');
  go.textContent='再冒險一次';
  menuUI('over');
  ov.hidden=false;
}

function gainExp(n){
  if(!player||n<=0)return;
  player.exp+=n;run.exp+=n;
  while(player.exp>=player.need&&player.lv<MAX_LV)levelUp();
  if(player.lv>=MAX_LV)player.exp=Math.min(player.exp,player.need);
  save.lv=player.lv;save.exp=player.exp;saveSoon();
}
function levelUp(){
  player.lv++;
  player.exp-=player.need;
  if(player.exp<0)player.exp=0;
  player.need=expNeed(player.lv);
  player.maxHp=lvHp(player.lv);
  player.atk=lvAtk(player.lv);
  player.hp=player.maxHp;
  player.mp=player.maxMp;
  player.levelFx=1.4;
  save.lv=player.lv;save.exp=player.exp;writeSave();
  sfxLevel();
  burst(player.x,player.y-80,'#fce404',22,240,true);
  burst(player.x,player.y-80,'#fff6bf',12,160,false);
  if(!checkWeaponUnlock()&&affordableCount())showToast('LV.'+player.lv+'：商店有新裝備可以買');
}

/* ---------- weapons ---------- */
function stageFreq(){return 1+(stage-1)*0.08}
function stageShot(){return 1+(stage-1)*0.07}
function checkWeaponUnlock(){
  if(weaponUnlocked||!player||player.lv<WEAPON_LV)return false;
  weaponUnlocked=true;
  showBanner('LV.5 解鎖！薯條迴力鏢',2.8);
  unlockFx=2.6;
  sfxUnlock();
  if(player){
    burst(player.x,player.y-70,'#fce404',28,260,true);
    burst(player.x,player.y-70,'#fff6bf',16,180,false);
  }
  updateWeapUI(true);
  return true;
}
function updateWeapUI(just){
  if(!btnWeap)return;
  if(weaponUnlocked){
    btnWeap.classList.remove('locked');
    btnWeap.classList.add('unlocked');
    btnWeap.setAttribute('aria-label',weapon==='boom'?'目前：薯條迴力鏢，點擊換成薯條寶劍':'目前：薯條寶劍，點擊換成薯條迴力鏢');
    if(weapLock)weapLock.hidden=true;
    if(weapIcon)weapIcon.src=weapon==='boom'?'img/quest/boom.webp':'img/quest/sword.webp';
    btnWeap.classList.toggle('sword',weapon==='sword');
    btnWeap.classList.remove('on');
    if(just){
      btnWeap.classList.add('just');
      setTimeout(function(){if(btnWeap)btnWeap.classList.remove('just')},1800);
    }
  }else{
    btnWeap.classList.add('locked');
    btnWeap.classList.remove('unlocked','just');
    btnWeap.setAttribute('aria-label','LV.5解鎖迴力鏢');
    if(weapLock){weapLock.hidden=false;weapLock.textContent='LV.5解鎖'}
    if(weapIcon)weapIcon.src='img/quest/boom.webp';
  }
}
function trySwitchWeap(){
  if(state!=='play'||!player||player.dead)return;
  if(!weaponUnlocked){
    sfxDeny();
    if(!banner||bannerT<0.45)showBanner('達到 LV.5 解鎖迴力鏢',0.9);
    if(btnWeap){
      btnWeap.classList.remove('nope');void btnWeap.offsetWidth;btnWeap.classList.add('nope');
      setTimeout(function(){if(btnWeap)btnWeap.classList.remove('nope')},260);
    }
    return;
  }
  weapon=weapon==='sword'?'boom':'sword';
  sfxBoomCatch();
  updateWeapUI();
}
function tryBoom(){
  if(state!=='play'||!player||player.dead)return;
  if(player.skill&&player.skill.t<0.3)return;
  if(player.atkT>0)return;
  if(booms.length>=UP.boomN)return;
  var face=player.face;
  booms.push({
    x:player.x+face*30,y:player.y-54,vx:face*BOOM_SPD,vy:0,face:face,
    phase:'out',traveled:0,maxD:BOOM_RANGE*UP.boomR,spin:0,spinV:face*16,hit:{},trailAcc:0
  });
  player.atkT=0.18;player.atkDur=0.18;player.hitDone=1;player.combo=0;player.comboWin=0;
  player.vx=player.face*90;
  sfxBoomThrow();
}
function boomHit(b,e){
  var key=e.id+'_'+b.phase;
  if(b.hit[key])return;
  b.hit[key]=1;
  var crit=Math.random()<0.18+UP.crit;
  var dmg=Math.round(player.atk*1.08*rand(0.92,1.16)*(crit?2.05:1));
  hitEnemy(e,dmg,crit,{knock:220,launch:110,stop:0.032,spark:1});
}
function updateBooms(dt){
  for(var i=booms.length-1;i>=0;i--){
    var b=booms[i];
    b.spin+=b.spinV*dt;
    b.trailAcc=(b.trailAcc||0)+dt;
    if(b.trailAcc>0.018){
      b.trailAcc=0;
      parts.push({typ:'boom',x:b.x,y:b.y,ang:b.spin,t:0,life:0.22,col:'#fce404',s:22,face:b.face});
    }
    if(b.phase==='out'){
      b.x+=b.vx*dt;
      b.traveled+=Math.abs(b.vx)*dt;
      if(b.traveled>=b.maxD){b.phase='back';b.hit={};sfxBoomWhoosh()}
    }else{
      var tx=player.x+player.face*10, ty=player.y-52;
      var dx=tx-b.x, dy=ty-b.y, dist=Math.hypot(dx,dy)||1;
      if(dist<28){
        sfxBoomCatch();
        burst(b.x,b.y,'#fce404',8,120,true);
        booms.splice(i,1);
        continue;
      }
      b.vx=dx/dist*BOOM_BACK;b.vy=dy/dist*BOOM_BACK;
      b.x+=b.vx*dt;b.y+=b.vy*dt;
    }
    enemies.forEach(function(e){
      if(e.dead)return;
      if(aabb(b.x-22,b.y-18,44,36,e.x-e.w/2,e.y-e.h,e.w,e.h))boomHit(b,e);
    });
  }
}

/* ---------- combat ---------- */
function tryAtk(){
  if(state!=='play'||!player||player.dead)return;
  if(player.skill&&player.skill.t<0.3)return;
  if(weaponUnlocked&&weapon==='boom'){tryBoom();return}
  if(player.atkT>0 && (!player.hitDone||player.atkT>0.15))return;
  var step=0;
  /* a tap late in a swing (after its hit) chains on, so mashing reaches the heavy 3rd swing */
  if(player.atkT>0&&player.hitDone&&player.combo<2)step=player.combo+1;
  else if(player.comboWin>0&&player.combo<2)step=player.combo+1;
  var c=COMBOS[step];
  player.combo=step;
  player.atkT=c.dur;
  player.atkDur=c.dur;
  player.hitDone=0;
  player.comboWin=0;
  player.vx=player.face*c.lunge;
  if(c.heavy&&player.onG)player.vy=-90;
  sfxSlash(step);
}
function skillBtnPop(){
  if(!btnSkill)return;
  btnSkill.classList.remove('pop');
  void btnSkill.offsetWidth;
  btnSkill.classList.add('pop');
  setTimeout(function(){btnSkill.classList.remove('pop')},260);
}
function trySkill(){
  if(state!=='play'||!player||player.dead)return;
  if(player.skill||player.skillT>0||player.mp<SKILL_COST)return;
  player.mp-=SKILL_COST;
  player.skillT=SKILL_CD*UP.cd;
  save.stats.skills++;mis('skill',1);
  player.skill={t:0,hits:0};
  player.vy=-380;player.onG=false;player.vx*=0.25;
  player.atkT=0;
  sfxSkillCharge();
  skillBtnPop();
  addShake(0.16,3.5);
  burst(player.x,player.y-60,'#fce404',16,160,true);
}
function skillWaveHit(idx){
  var r=560;
  enemies.forEach(function(e){
    if(e.dead)return;
    var dx=e.x-player.x, dy=(e.y-e.h*0.5)-(player.y-50);
    if(dx*dx+dy*dy>r*r)return;
    var dmg=Math.round(player.atk*(1.35+idx*0.22)*UP.skill*rand(0.96,1.12));
    hitEnemy(e,dmg,true,{knock:340+idx*70,launch:180+idx*40,stop:0.03,spark:1,numOff:idx,fromSkill:1});
  });
  addShake(0.18,8-idx);
  sfxSkillTick();
}
function meleeHit(){
  var p=player, f=p.face, c=COMBOS[p.combo]||COMBOS[0];
  var reach=c.heavy?130:100;
  var ax=f>0?p.x+8:p.x-8-reach, aw=reach;
  var ay=p.y-(c.heavy?96:80), ah=c.heavy?96:76;
  var any=0;
  enemies.forEach(function(e){
    if(e.dead)return;
    if(aabb(ax,ay,aw,ah,e.x-e.w/2,e.y-e.h,e.w,e.h)){
      var crit=c.heavy||Math.random()<0.2+UP.crit;
      var dmg=Math.round(p.atk*c.dmg*rand(0.9,1.14)*(crit&&!c.heavy?2.15:c.heavy&&crit?1.15:1));
      if(c.heavy)dmg=Math.round(dmg*(crit?1.15:1));
      hitEnemy(e,dmg,crit,{knock:c.knock,launch:c.launch,stop:c.stop,spark:1,heavy:c.heavy});
      any=1;
    }
  });
  spawnSlash(c.heavy,c.arc);
  var cx=p.x+f*70, cy=p.y-52;
  burst(cx,cy,'#fce404',c.heavy?16:9,c.heavy?280:180,true);
  burst(cx,cy,'#fff6bf',c.heavy?10:6,140,false);
  if(any)addHitStop(c.stop);
  addShake(c.heavy?0.18:0.08,c.heavy?9:4.5);
}
function hitEnemy(e,dmg,crit,opt){
  opt=opt||{};
  e.hp-=dmg;
  e.flash=opt.heavy?0.2:0.14;
  e.hurtT=opt.heavy?0.38:0.22;
  e.sq=0.22;
  var dir=e.x>=player.x?1:-1;
  e.vx=dir*(opt.knock||(crit?280:180));
  e.vy=-(opt.launch||80);
  e.onG=false;
  var ny=e.y-e.h-8-(opt.numOff||0)*22;
  addNum(e.x+rand(-8,8),ny,dmg,crit,opt.heavy);
  burst(e.x,e.y-e.h*0.55,crit?'#fce404':'#fff',crit||opt.spark?12:6,opt.heavy?240:160,!!crit);
  if(crit)sfxCrit();else sfxHit(!!opt.heavy);
  score+=dmg;
  if(crit&&!opt.fromSkill){save.stats.crits++;mis('crit',1)}
  combo=comboT>0?combo+1:1;comboT=2.2;comboPop=0.25;
  if(combo>save.stats.bestCombo)save.stats.bestCombo=combo;
  if(combo>=5)mis('combo',combo,true);
  if(combo%10===0){
    var nb=Math.min(5,combo/10);
    for(var c=0;c<nb;c++)addDrop('coin',e.x+rand(-20,20),e.y-30);
    showToast(combo+' 連擊！金幣獎勵');
  }
  if(opt.stop)addHitStop(opt.stop);
  if(e.hp<=0)killEnemy(e);
}
function killEnemy(e){
  if(e.dead)return;
  e.dead=1;e.hp=0;kills++;
  sfxDown();
  save.stats.kills++;
  if(e.kind==='boss'){save.stats.bosses++;mis('boss',1)}
  else{mis('kill',1);if(e.elite){save.stats.elites++;mis('elite',1)}}
  score+=e.exp*2+(e.kind==='boss'?400:0)+(e.elite?150:0);
  burst(e.x,e.y-e.h*0.5,e.elite?'#fce404':'#fff6bf',e.elite?26:16,220,true);
  var n=e.coin+irand(0,2);
  for(var i=0;i<n;i++)addDrop('coin',e.x+rand(-16,16),e.y-20);
  if(Math.random()<(e.elite?0.9:0.45))addDrop('gem',e.x,e.y-24);
  if(Math.random()<(e.kind==='boss'?0.8:e.elite?0.5:0.22))addDrop('potion',e.x+rand(-10,10),e.y-24);
  gainExp(e.exp);
  if(e.kind==='boss'){
    addDrop('chest',clamp(e.x,120,WORLD_W-120),e.y-40);
    enemies.forEach(function(o){if(!o.dead&&o!==e){o.dead=1;o.hp=0;burst(o.x,o.y-o.h*0.5,'#fff6bf',10,160,true)}});
    run.stages++;mis('stages',run.stages,true);
    stage++;
    if(stage>save.maxStage){save.maxStage=stage;save.pick=stage}
    if(stage>save.stats.bestStage)save.stats.bestStage=stage;
    writeSave();
    phase='clear';
    showBanner('第 '+stage+' 關・'+theme(stage).name,1.8);
    var rid=runId;
    clearTimeout(clearTimer);
    clearTimer=setTimeout(function(){
      clearTimer=0;
      if(state!=='play'||rid!==runId)return;
      phase='mobs';
      makePlats(stage);
      waveMobs(stage);
    },1400);
  }
}
function hurtPlayer(dmg,srcX){
  if(player.inv>0||player.dead||state!=='play')return;
  if(player.skill&&player.skill.t<0.7)return;
  player.hp-=dmg;
  player.hurtT=0.35;
  player.inv=0.85;
  player.vx+=(player.x>=srcX?1:-1)*220;
  player.vy=-180;
  sfxHurt();
  burst(player.x,player.y-50,'#ff6b6b',8,140);
  combo=0;comboT=0;
  if(player.hp<=0&&itemN('charm')>0){
    save.items.charm--;writeSave();
    player.hp=Math.round(player.maxHp*0.5);player.inv=2.2;player.vy=-420;
    showBanner('護身符救了你！',1.6);
    sfxLevel();
    burst(player.x,player.y-60,'#fce404',30,260,true);
    burst(player.x,player.y-60,'#7de3a8',16,180,false);
    return;
  }
  if(player.hp<=0){
    player.hp=0;player.dead=1;
    var rid=runId;
    setTimeout(function(){if(state==='play'&&rid===runId)gameOver()},500);
  }
}

/* ---------- update ---------- */
function footOnPlat(x,y,vy,w){
  if(vy<0)return null;
  for(var i=0;i<plats.length;i++){
    var p=plats[i];
    if(x+w/2>p.x&&x-w/2<p.x+p.w){
      if(y>=p.y-8&&y<=p.y+16)return p;
    }
  }
  return null;
}
function updateSkill(dt){
  var s=player.skill;
  if(!s)return;
  s.t+=dt;
  if(s.t>=0.22&&s.hits===0){
    sfxSkillBurst();
    addShake(0.42,13);
    addHitStop(0.05);
    shock={x:player.x,y:player.y-50,t:0,life:0.55};
    beams=[];
    for(var i=0;i<7;i++){
      beams.push({x:player.x+rand(-380,380),t:rand(0,0.12),life:0.7+rand(0,0.2),w:rand(16,28)});
    }
    for(var j=0;j<70;j++){
      var ang=rand(0,Math.PI*2);
      parts.push({
        typ:'swirl',ang:ang,rad:rand(20,70),spin:rand(6,12)*(Math.random()<0.5?-1:1),
        x:player.x,y:player.y-50,vx:0,vy:0,t:0,life:0.95,
        col:POW_COLS[j%POW_COLS.length],s:rand(4,9)
      });
    }
  }
  var ticks=[0.22,0.38,0.54,0.70];
  if(s.hits<ticks.length&&s.t>=ticks[s.hits]){
    skillWaveHit(s.hits);
    s.hits++;
  }
  if(s.t>1.2)player.skill=null;
}
function updatePlayer(dt){
  var p=player;
  if(p.dead){p.vy+=GRAV*dt;p.y+=p.vy*dt;if(p.y>GROUND){p.y=GROUND;p.vy=0}return}
  updateSkill(dt);
  var charging=p.skill&&p.skill.t<0.28;
  var dir=(holdR||keys.Right||keys.KeyD?1:0)-(holdL||keys.Left||keys.KeyA?1:0);
  if(p.atkT>0.1||charging)dir=dir*0.2;
  if(p.skill&&p.skill.t<0.85)dir=0;
  if(dir){p.vx+=dir*ACCEL*dt;p.face=dir>0?1:-1}
  else{
    var fric=p.atkT>0?FRICTION*0.45:FRICTION;
    if(p.vx>0){p.vx=Math.max(0,p.vx-fric*dt)}
    else if(p.vx<0){p.vx=Math.min(0,p.vx+fric*dt)}
  }
  var maxV=p.atkT>0?420:MOVE;
  p.vx=clamp(p.vx,-maxV,maxV);
  if(p.jumpBuf>0)p.jumpBuf-=dt;
  var wantJump=p.jumpBuf>0;
  if(p.onG)p.coyote=COYOTE;
  else p.coyote-=dt;
  if(p.onG)p.usedDJ=0;
  if(wantJump&&p.coyote>0&&!(p.skill&&p.skill.t<0.5)){
    p.vy=JUMP_V;p.onG=false;p.coyote=0;p.jumpBuf=0;
  }else if(wantJump&&UP.djump&&!p.onG&&p.coyote<=0&&!p.usedDJ&&!(p.skill&&p.skill.t<0.5)){
    p.vy=JUMP_V*0.92;p.usedDJ=1;p.jumpBuf=0;
    burst(p.x,p.y-6,'#fff6bf',10,140,true);
    oscTone('sine',660,990,0.12,0.1,0.004);
  }
  p.vy+=GRAV*dt;
  p.x+=p.vx*dt;
  p.y+=p.vy*dt;
  p.x=clamp(p.x,40,WORLD_W-40);
  p.onG=false;
  var plat=footOnPlat(p.x,p.y,p.vy,p.w);
  if(plat&&p.vy>=0){p.y=plat.y;p.vy=0;p.onG=true}
  if(p.y>=GROUND){p.y=GROUND;p.vy=0;p.onG=true}
  if(p.atkT>0){
    var prev=p.atkT,c=COMBOS[p.combo]||COMBOS[0];
    p.atkT-=dt;
    var elapsed=c.dur-p.atkT, prevEl=c.dur-prev;
    if(!p.hitDone&&elapsed>=c.hitAt&&prevEl<c.hitAt){meleeHit();p.hitDone=1}
    p.trailAcc=(p.trailAcc||0)+dt;
    if(p.trailAcc>0.026){
      p.trailAcc=0;
      trails.push({x:p.x-p.face*8,y:p.y,face:p.face,t:0,life:0.2,w:p.drawW,h:p.drawH});
    }
    if(p.atkT<=0){
      p.atkT=0;
      p.comboWin=p.combo>=2?0.1:0.44;
    }
  }else if(p.comboWin>0){
    p.comboWin-=dt;
    if(p.comboWin<=0){p.comboWin=0;p.combo=0}
  }
  if(p.skillT>0)p.skillT=Math.max(0,p.skillT-dt);
  if(p.hurtT>0)p.hurtT=Math.max(0,p.hurtT-dt);
  if(p.inv>0)p.inv=Math.max(0,p.inv-dt);
  if(p.levelFx>0)p.levelFx=Math.max(0,p.levelFx-dt);
  p.mp=Math.min(p.maxMp,p.mp+UP.mp*dt);
  if(UP.regen&&p.hp<p.maxHp)p.hp=Math.min(p.maxHp,p.hp+p.maxHp*UP.regen*dt);
  p.anim+=dt*(Math.abs(p.vx)>20?8:4);
}
function onScreen(e){var x=e.x-camX;return x>30&&x<W-30}
function startWind(e,kind,dur){
  e.phase='wind';e.atkKind=kind;e.windT=dur;e.windMax=dur;e.vx=0;
}
function fireEnemyAtk(e){
  var shot=stageShot(), freq=stageFreq();
  if(e.atkKind==='leap'){
    e.phase='leap';e.leapArmed=0;e.onG=false;
    var dist=clamp(Math.abs(player.x-e.x),80,300);
    e.vx=e.face*(300+dist*0.35)*(0.92+0.08*shot);
    e.vy=-500;
  }else if(e.atkKind==='charge'){
    e.phase='charge';
    e.chargeSpd=440*shot;
    e.chargeLeft=250+40*shot;
    e.vx=e.face*e.chargeSpd;
    burst(e.x,e.y-20,'#6b3b1f',10,140);
  }else if(e.atkKind==='spit'){
    e.phase=0;e.cd=rand(2.0,3.1)/freq;
    var by=e.y-e.h*0.62, bvx=210*shot, bt=Math.max(0.35,Math.abs(player.x-e.x)/bvx);
    var bvy=clamp(((player.y-46)-by)/bt,-60,260);
    bolts.push({typ:'chili',x:e.x+e.face*22,y:by,vx:e.face*bvx,vy:bvy,life:2.4,atk:e.atk,spin:0});
  }else if(e.atkKind==='slam'){
    e.phase=0;e.cd=rand(1.8,2.6)/freq;
    addShake(0.32,12);
    burst(e.x,e.y-8,'#6b3b1f',18,200);
    burst(e.x,e.y-8,'#f5a623',8,140,true);
    var spd=200*shot;
    waves.push({x:e.x,y:GROUND,vx:spd,w:50,h:26,atk:e.atk+4,life:1.85,t:0});
    waves.push({x:e.x,y:GROUND,vx:-spd,w:50,h:26,atk:e.atk+4,life:1.85,t:0});
    if(Math.abs(player.x-e.x)<90&&player.y>=GROUND-22)hurtPlayer(e.atk+6,e.x);
  }else if(e.atkKind==='throw'){
    e.phase='throwing';e.throwN=3;e.throwT=0;
  }else if(e.atkKind==='dash'){
    e.atkKind='charge';
    e.phase='charge';
    e.chargeSpd=480*shot;
    e.chargeLeft=420;
    e.vx=e.face*e.chargeSpd;
    addShake(0.2,6);
    burst(e.x,e.y-20,'#6b3b1f',16,180);
  }else if(e.atkKind==='summon'){
    e.phase=0;e.cd=rand(2.0,2.8)/freq;
    for(var i=0;i<2;i++){
      var sx2=clamp(e.x+(i?1:-1)*rand(70,120),60,WORLD_W-60);
      var m=spawnEnemy('slime',sx2,e.y-60);
      m.vy=-300;m.onG=false;m.cd=rand(1.2,2);
      burst(sx2,e.y-60,'#7de3a8',10,160,true);
    }
    showToast('大薯王叫來了幫手！');
  }else{
    e.phase=0;e.cd=rand(1.4,2.2)/freq;
  }
}
function spawnSpud(e){
  var shot=stageShot();
  var sx0=e.x+e.face*28, sy0=e.y-e.h*0.72;
  var dx=player.x-sx0, dy=(player.y-48)-sy0, dist=Math.hypot(dx,dy)||1;
  var spd=270*shot;
  bolts.push({typ:'spud',x:sx0,y:sy0,vx:dx/dist*spd,vy:dy/dist*spd-160,life:2.8,atk:e.atk,spin:rand(0,4)});
}
function updateEnemyAI(e,dt,dx){
  var aggro=Math.abs(dx)<560, freq=stageFreq();
  if(e.phase==='wind'){
    e.vx=0;
    e.windT-=dt;
    if(e.kind==='burnt'&&Math.random()<0.55){
      parts.push({typ:'smoke',x:e.x+rand(-12,12),y:e.y-e.h*0.7,vx:rand(-16,16),vy:rand(-70,-30),t:0,life:0.45,col:'rgba(80,70,60,.7)',s:rand(5,10)});
    }
    if(e.windT<=0)fireEnemyAtk(e);
    return;
  }
  if(e.phase==='leap'){
    if(!e.onG)e.leapArmed=1;
    if(e.leapArmed&&e.onG){e.phase=0;e.vx=0;e.cd=rand(2.0,3.2)/freq;e.leapArmed=0}
    return;
  }
  if(e.phase==='charge'){
    e.vx=e.face*e.chargeSpd;
    e.chargeLeft-=e.chargeSpd*dt;
    if(e.chargeLeft<=0){e.phase=0;e.vx=0;e.cd=rand(2.2,3.4)/freq}
    return;
  }
  if(e.phase==='throwing'){
    e.vx=0;e.throwT-=dt;
    if(e.throwN>0&&e.throwT<=0){spawnSpud(e);e.throwN--;e.throwT=0.18}
    if(e.throwN<=0&&e.throwT<=0){e.phase=0;e.cd=rand(1.6,2.4)/freq}
    return;
  }
  e.cd-=dt;
  if(e.kind==='boss'){
    if(e.cd<=0&&aggro&&onScreen(e)){
      var mv=e.moves[e.mi++%e.moves.length];
      if(mv==='summon'&&enemies.filter(function(o){return !o.dead&&o.kind!=='boss'}).length>=3)mv='slam';
      startWind(e,mv,mv==='slam'?0.75:mv==='throw'?0.62:mv==='dash'?0.7:0.8);
    }else if(aggro)e.vx=e.face*e.spd*0.55;
    else e.vx=0;
    return;
  }
  if(e.kind==='slime'){
    if(aggro)e.vx=e.face*e.spd*0.5;
    else{
      if(e.cd<=0&&e.phase===0){e.face*=-1;e.cd=rand(1.2,2.4)}
      e.vx=e.face*e.spd*0.35;
    }
    if(e.cd<=0&&aggro&&e.onG&&onScreen(e))startWind(e,'leap',0.55);
    return;
  }
  if(e.kind==='burnt'){
    if(aggro)e.vx=e.face*e.spd*0.42;
    else{
      if(e.cd<=0&&e.phase===0){e.face*=-1;e.cd=rand(1.2,2.4)}
      e.vx=e.face*e.spd*0.32;
    }
    if(e.cd<=0&&aggro&&e.onG&&onScreen(e))startWind(e,'charge',0.60);
    return;
  }
  if(e.kind==='chili'){
    if(aggro)e.vx=e.face*e.spd*0.55;
    else e.vx=e.face*e.spd*0.3;
    if(e.cd<=0&&aggro&&Math.abs(dx)<520&&onScreen(e))startWind(e,'spit',0.65);
  }
}
function updateEnemy(e,dt){
  if(e.dead){e.y+=40*dt;e.flash=0;return}
  if(e.flash>0)e.flash-=dt;
  if(e.hurtT>0)e.hurtT-=dt;
  if(e.sq>0)e.sq-=dt;
  e.bob+=dt;
  var dx=player.x-e.x;
  var stunned=e.hurtT>0;
  var turning=e.phase!=='charge'&&e.phase!=='leap'&&e.phase!=='wind';
  if(!stunned&&turning&&Math.abs(dx)>16)e.face=dx>0?1:-1;
  if(!stunned)updateEnemyAI(e,dt,dx);
  e.vy+=GRAV*dt;
  e.x+=e.vx*dt;
  e.y+=e.vy*dt;
  e.x=clamp(e.x,50,WORLD_W-50);
  if(e.plat){
    if(e.phase!=='leap'&&Math.abs(e.y-e.plat.y)<2&&e.vy>=0){
      var lo=e.plat.x+e.w/2+4, hi=e.plat.x+e.plat.w-e.w/2-4;
      if(e.x<lo||e.x>hi){
        e.x=clamp(e.x,lo,hi);
        if(e.phase==='charge'){e.phase=0;e.vx=0;e.cd=rand(1.6,2.6)}
        else if(Math.abs(dx)>40){e.vx=0}
      }
    }else if(e.y>=GROUND-1)e.plat=null;
  }
  e.onG=false;
  var plat=footOnPlat(e.x,e.y,e.vy,e.w);
  if(plat&&e.vy>=0){e.y=plat.y;e.vy=0;e.onG=true;if(stunned)e.vx*=Math.pow(0.7,dt*60)}
  if(e.y>=GROUND){e.y=GROUND;e.vy=0;e.onG=true;if(stunned)e.vx*=Math.pow(0.7,dt*60)}
  if(!stunned&&!player.dead&&player.inv<=0&&aabb(player.x-player.w/2,player.y-player.h,player.w,player.h,e.x-e.w/2,e.y-e.h,e.w,e.h)){
    hurtPlayer(e.atk,e.x);
  }
}
function updateBolts(dt){
  for(var i=bolts.length-1;i>=0;i--){
    var b=bolts[i];
    var grav=b.typ==='chili'?GRAV*0.02:b.typ==='spud'?GRAV*0.55:GRAV*0.35;
    b.vy+=grav*dt;
    b.x+=b.vx*dt;b.y+=b.vy*dt;b.life-=dt;
    b.spin=(b.spin||0)+dt*10;
    if(b.typ==='chili'&&Math.random()<0.5){
      parts.push({typ:'dot',x:b.x+rand(-4,4),y:b.y+rand(-4,4),vx:rand(-20,20),vy:rand(-30,10),t:0,life:0.28,col:Math.random()<0.5?'#f5a623':'#e04a1f',s:rand(2,5)});
    }
    if(b.y>GROUND+24||b.life<=0||b.x<-40||b.x>WORLD_W+40){
      if(b.y>GROUND+10)burst(b.x,GROUND-8,'#e04a1f',8,120,true);
      bolts.splice(i,1);continue;
    }
    var hw=b.typ==='spud'?16:b.typ==='chili'?14:8, hh=b.typ==='spud'?16:14;
    if(!player.dead&&player.inv<=0&&aabb(player.x-player.w/2,player.y-player.h,player.w,player.h,b.x-hw,b.y-hh,hw*2,hh*2)){
      hurtPlayer(b.atk,b.x);
      burst(b.x,b.y,'#ff6b3a',14,180,true);
      burst(b.x,b.y,'#fce404',8,140,false);
      bolts.splice(i,1);
    }
  }
}
function updateWaves(dt){
  for(var i=waves.length-1;i>=0;i--){
    var w=waves[i];
    w.t+=dt;w.x+=w.vx*dt;w.life-=dt;
    if(w.t*8%1<0.2)parts.push({typ:'dot',x:w.x+rand(-16,16),y:w.y-8,vx:rand(-30,30),vy:rand(-80,-20),t:0,life:0.35,col:'#8a5a28',s:rand(3,6)});
    if(w.life<=0||w.x<-40||w.x>WORLD_W+40){waves.splice(i,1);continue}
    var air=!player.onG&&player.y<=GROUND-28;
    if(!air&&!player.dead&&player.inv<=0&&aabb(player.x-player.w/2,player.y-player.h,player.w,player.h,w.x-w.w/2,w.y-w.h,w.w,w.h)){
      hurtPlayer(w.atk,w.x);
    }
  }
}
function addGold(v){
  goldAcc+=v;
  var whole=Math.floor(goldAcc+1e-6);
  if(whole<=0)return 0;
  goldAcc-=whole;
  save.gold+=whole;save.stats.gold+=whole;run.gold+=whole;saveSoon();
  return whole;
}
function openChest(o){
  var g=Math.round((20+stage*10)*UP.greed);
  goldAcc+=g;addGold(0);
  run.chests++;save.stats.chests++;
  var extra='';
  if(Math.random()<0.35&&itemN('drink')<5){save.items.drink=itemN('drink')+1;extra='，還有回血飲料';syncDrink()}
  writeSave();
  score+=g*5;
  showToast('寶箱：金幣 +'+g+extra);
  sfxUnlock();
  burst(o.x,o.y-20,'#fce404',30,280,true);
  burst(o.x,o.y-20,'#fff6bf',18,200,false);
  addNum(o.x,o.y-60,'+'+g,true);
}
function updateDrops(dt){
  for(var i=drops.length-1;i>=0;i--){
    var o=drops[i];
    o.t+=dt;
    if(o.typ==='chest'){
      o.vy+=GRAV*dt;o.y+=o.vy*dt;
      if(o.y>=GROUND){o.y=GROUND;o.vy=0}
      if(o.t>0.6&&Math.abs(player.x-o.x)<56&&player.y>o.y-90&&!player.dead){openChest(o);drops.splice(i,1)}
      continue;
    }
    if(o.float&&!o.mag){
      /* floats above a platform until touched */
    }else if(!o.mag){
      o.vy+=GRAV*dt;o.x+=o.vx*dt;o.y+=o.vy*dt;o.vx*=Math.pow(0.98,dt*60);
      var lp=o.vy>=0&&footOnPlat(o.x,o.y,o.vy,8);
      if(lp){o.y=lp.y;o.vy=0;o.vx*=Math.pow(0.6,dt*60)}
      if(o.y>=GROUND){o.y=GROUND;o.vy*=-0.25;o.vx*=Math.pow(0.6,dt*60);if(Math.abs(o.vy)<40)o.vy=0}
    }
    var dx=player.x-o.x, dy=(player.y-40)-o.y, dist=Math.hypot(dx,dy);
    if(dist<(o.float?52:UP.magnet)||o.mag){
      o.mag=1;
      var s=420*dt;
      if(dist>1){o.x+=dx/dist*s;o.y+=dy/dist*s}
    }
    if(dist<28||(o.mag&&dist<36)){
      if(o.typ==='coin'){coins++;score+=10;sfxCoin();addGold(coinVal()*UP.greed);mis('coin',1)}
      else if(o.typ==='gem'){gainExp(10+(stage-1)*2);score+=25;sfxPickup()}
      else{player.hp=Math.min(player.maxHp,player.hp+32);sfxPickup()}
      drops.splice(i,1);
    }
  }
}
function updateFX(dt){
  for(var i=nums.length-1;i>=0;i--){
    var n=nums[i];n.t+=dt;n.x+=n.vx*dt;n.y+=n.vy*dt;n.vy+=140*dt;
    if(n.t>=n.life)nums.splice(i,1);
  }
  for(var j=parts.length-1;j>=0;j--){
    var p=parts[j];
    p.t+=dt;
    if(p.typ==='swirl'){
      p.ang+=p.spin*dt;
      p.rad+=180*dt;
      var cx=player?player.x:p.x, cy=player?player.y-50:p.y;
      p.x=cx+Math.cos(p.ang)*p.rad;
      p.y=cy+Math.sin(p.ang)*p.rad*0.55;
    }else{
      p.x+=p.vx*dt;p.y+=p.vy*dt;p.vy+=120*dt;p.vx*=Math.pow(0.98,dt*60);
    }
    if(p.t>=p.life)parts.splice(j,1);
  }
  for(var s=slashes.length-1;s>=0;s--){
    slashes[s].t+=dt;
    if(slashes[s].t>=slashes[s].life)slashes.splice(s,1);
  }
  for(var tr=trails.length-1;tr>=0;tr--){
    trails[tr].t+=dt;
    if(trails[tr].t>=trails[tr].life)trails.splice(tr,1);
  }
  if(shock){shock.t+=dt;if(shock.t>=shock.life)shock=null}
  for(var b=beams.length-1;b>=0;b--){
    beams[b].t+=dt;
    if(beams[b].t>=beams[b].life)beams.splice(b,1);
  }
  if(shakeT>0){shakeT-=dt;shakeMag*=Math.pow(0.88,dt*60);if(shakeT<=0){shakeT=0;shakeMag=0}}
  if(bannerT>0){bannerT-=dt;if(bannerT<=0)banner=null}
  if(unlockFx>0)unlockFx=Math.max(0,unlockFx-dt);
  if(comboT>0){comboT-=dt;if(comboT<=0){comboT=0;combo=0}}
  if(comboPop>0)comboPop=Math.max(0,comboPop-dt);
  if(toastT>0){toastT-=dt;if(toastT<=0)toast=null}
  if(phase==='mobs'&&enemies.every(function(e){return e.dead||e.kind==='boss'})&&enemies.filter(function(e){return !e.dead}).length===0){
    phase='bossWait';
    showBanner(stage%5===0?'巨型 BOSS 出現！':'BOSS 出現！',1.3);
    var brid=runId;
    setTimeout(function(){
      if(state!=='play'||phase!=='bossWait'||brid!==runId)return;
      phase='boss';
      var bx=clamp(player.x>WORLD_W/2?player.x-360:player.x+360,140,WORLD_W-140);
      spawnEnemy('boss',bx);
      player.inv=Math.max(player.inv,1);
    },900);
  }
  enemies=enemies.filter(function(e){return !e.dead||e.y<H+80});
}

function loop(ts){
  /* menu / game over sit under an opaque overlay: draw once, then stop the loop */
  if(state!=='play'&&!frozen){
    if(idleDrawn){raf=0;return}
    idleDrawn=1;
  }else idleDrawn=0;
  raf=requestAnimationFrame(loop);
  if(!lastTs)lastTs=ts;
  var dt=Math.min(0.033,(ts-lastTs)/1000);
  lastTs=ts;
  if(state==='play'&&!frozen&&!paused){
    if(hitStop>0){
      hitStop-=dt;
      if(shakeT>0){shakeT-=dt;shakeMag*=Math.pow(0.9,dt*60)}
    }else{
      run.sec+=dt;
      updatePlayer(dt);
      enemies.forEach(function(e){updateEnemy(e,dt)});
      updateBolts(dt);
      updateWaves(dt);
      updateBooms(dt);
      updateDrops(dt);
      updateFX(dt);
      var target=player.x-(player.face>0?280:W-280);
      camX=lerp(camX,target,1-Math.pow(0.001,dt));
      camX=clamp(camX,0,Math.max(0,WORLD_W-W));
    }
  }
  draw();
  syncPads();
}

/* ---------- draw ---------- */
function sx(x){return x-camX}
function drawImg(im,x,y,w,h,flip,flash,sqx,sqy){
  if(!ready(im))return;
  ctx.save();
  ctx.translate(x,y);
  if(flip)ctx.scale(-1,1);
  if(sqx||sqy)ctx.scale(sqx||1,sqy||1);
  ctx.drawImage(im,-w/2,-h,w,h);
  if(flash){
    ctx.globalAlpha=0.5;
    ctx.drawImage(whiteOf(im,w,h),-w/2,-h,w,h);
    ctx.globalAlpha=1;
  }
  ctx.restore();
}
/* white silhouette per image + size, built once (was a canvas resize every flashing frame) */
function whiteOf(im,w,h){
  var cw=Math.max(2,Math.round(w)), ch=Math.max(2,Math.round(h));
  var key=im.src+'|'+cw+'|'+ch, c=flashCache[key];
  if(c)return c;
  if(flashN>80){flashCache={};flashN=0}
  c=d.createElement('canvas');c.width=cw;c.height=ch;
  var x=c.getContext('2d');
  x.drawImage(im,0,0,cw,ch);
  x.globalCompositeOperation='source-in';
  x.fillStyle='#fff';
  x.fillRect(0,0,cw,ch);
  flashCache[key]=c;flashN++;
  return c;
}
function heroFrame(){
  var p=player;
  if(p.skill&&p.skill.t<0.85)return p.skill.t<0.22?IM.jump:IM.attack;
  if(p.atkT>0)return IM.attack;
  if(!p.onG)return IM.jump;
  if(Math.abs(p.vx)>30)return (Math.floor(p.anim)%2===0)?IM.walk1:IM.walk2;
  return IM.idle;
}
function drawSky(){
  if(ready(IM.sky)){
    var par=camX*0.18;
    var sw=IM.sky.naturalWidth, sh=IM.sky.naturalHeight;
    var dh=H, dw=dh*sw/sh;
    var ox=-((par)%dw);
    if(ox>0)ox-=dw;
    for(var x=ox-dw;x<W+dw;x+=dw)ctx.drawImage(IM.sky,x,0,dw,dh);
  }else{
    ctx.fillStyle='#62c8f8';ctx.fillRect(0,0,W,H);
  }
}
var STARS=[];for(var si=0;si<46;si++)STARS.push({x:Math.random()*1400,y:Math.random()*170,r:Math.random()*1.6+0.6,p:Math.random()*6});
function drawTheme(skyOnly){
  if(state==='menu'||!player)return;
  var th=theme(stage);
  if(skyOnly){
    if(th.sky){ctx.fillStyle=th.sky;ctx.fillRect(-20,-20,W+40,GROUND+20)}
    if(th.stars){
      var tt=performance.now()/1000;
      ctx.fillStyle='#fff6bf';
      STARS.forEach(function(st){
        var x=((st.x-camX*0.08)%1400+1400)%1400;
        if(x>W+4)return;
        ctx.globalAlpha=0.45+0.45*Math.sin(tt*2+st.p);
        ctx.beginPath();ctx.arc(x,st.y,st.r,0,Math.PI*2);ctx.fill();
      });
      ctx.globalAlpha=1;
    }
  }else if(th.all){ctx.fillStyle=th.all;ctx.fillRect(-20,-20,W+40,H+40)}
}
function drawChest(x,y,t){
  var bob=t<0.6?0:Math.sin(t*5)*2, glow=0.5+0.5*Math.sin(t*6);
  ctx.save();
  ctx.translate(x,y+bob);
  var g=ctx.createRadialGradient(0,-20,4,0,-20,46);
  g.addColorStop(0,'rgba(252,228,4,'+(0.35+0.3*glow)+')');g.addColorStop(1,'rgba(252,228,4,0)');
  ctx.fillStyle=g;ctx.beginPath();ctx.arc(0,-20,46,0,Math.PI*2);ctx.fill();
  ctx.fillStyle='#7a3f12';ctx.fillRect(-26,-30,52,30);
  ctx.fillStyle='#a8561c';
  ctx.beginPath();ctx.moveTo(-28,-30);ctx.quadraticCurveTo(0,-52,28,-30);ctx.closePath();ctx.fill();
  ctx.fillStyle='#fce404';
  ctx.fillRect(-28,-32,56,6);ctx.fillRect(-4,-44,8,40);
  ctx.fillStyle='#c98a00';ctx.fillRect(-5,-24,10,9);
  ctx.strokeStyle='#4a2508';ctx.lineWidth=2;ctx.strokeRect(-26,-30,52,30);
  ctx.restore();
}
function drawGround(){
  if(!ready(IM.ground)){
    ctx.fillStyle='#5aaa32';ctx.fillRect(0,GROUND,W,H-GROUND);return;
  }
  var gh=128, gw=gh*IM.ground.naturalWidth/IM.ground.naturalHeight;
  var top=GROUND-36;
  var start= -((camX)%gw);
  if(start>0)start-=gw;
  for(var x=start-gw;x<W+gw;x+=gw)ctx.drawImage(IM.ground,x,top,gw,gh);
  if(top+gh<H){
    ctx.fillStyle='#c8a36a';
    ctx.fillRect(0,top+gh-2,W,H-(top+gh-2));
  }
}
function drawTrees(){
  if(!ready(IM.tree))return;
  trees.forEach(function(t){
    var x=sx(t.x), h=150*t.s, w=h*0.82;
    if(x<-w||x>W+w)return;
    drawImg(IM.tree,x,GROUND+6,w,h,false,false);
  });
}
function drawPlats(){
  plats.forEach(function(p){
    var x=sx(p.x+p.w/2);
    if(x<-p.w||x>W+p.w)return;
    if(ready(IM.platform))ctx.drawImage(IM.platform,sx(p.x),p.y-18,p.w,56);
    else{
      ctx.fillStyle='#b8864a';ctx.fillRect(sx(p.x),p.y,p.w,18);
    }
  });
}
function drawDrops(){
  drops.forEach(function(o){
    if(o.typ==='chest'){drawChest(sx(o.x),o.y,o.t);return}
    var im=o.typ==='coin'?IM.coin:o.typ==='gem'?IM.gem:IM.potion;
    var bob=Math.sin(o.t*6)*3;
    var s=o.typ==='potion'?30:26;
    drawImg(im,sx(o.x),o.y-8+bob,s,s,false,false);
  });
}
function squashOf(e){
  if(!e.sq||e.sq<=0)return {x:1,y:1};
  var k=1-e.sq/0.22;
  if(k<0.45){var u=k/0.45;return {x:1.28-0.08*u,y:0.68+0.1*u}}
  var v=(k-0.45)/0.55;
  return {x:0.86+0.14*v,y:1.22-0.22*v};
}
function drawWarn(e,x){
  if(e.phase!=='wind'||e.dead)return;
  var k=e.windMax?1-e.windT/e.windMax:1;
  var pulse=0.55+Math.sin((e.windMax-e.windT)*18)*0.45;
  ctx.save();
  ctx.globalAlpha=0.28+0.4*pulse;
  ctx.fillStyle='rgba(255,36,36,'+(0.22+0.35*pulse)+')';
  ctx.beginPath();ctx.ellipse(x,e.y-e.drawH*0.5,e.drawW*0.58,e.drawH*0.58,0,0,Math.PI*2);ctx.fill();
  ctx.globalAlpha=1;
  ctx.font='900 24px -apple-system,BlinkMacSystemFont,"PingFang TC",sans-serif';
  ctx.textAlign='center';ctx.textBaseline='middle';
  ctx.lineWidth=6;ctx.strokeStyle='#4a0000';ctx.fillStyle='#ff3b3b';
  var by=e.y-e.drawH-20-Math.sin(k*12)*2;
  ctx.strokeText('！',x,by);ctx.fillText('！',x,by);
  ctx.restore();
}
function drawEnemies(){
  enemies.forEach(function(e){
    if(e.dead&&e.y>H+20)return;
    var x=sx(e.x);
    if(x<-120||x>W+120)return;
    var bob=e.kind==='slime'&&e.phase!=='wind'?Math.sin(e.bob*5)*2:0;
    if(e.phase==='wind'&&e.kind==='burnt')x+=Math.sin((e.windMax-e.windT)*42)*3.5;
    var im=IM[KINDS[e.kind].img]||IM.slime;
    var sq=squashOf(e);
    if(e.phase==='wind'&&e.kind==='slime'){
      var u=e.windMax?1-e.windT/e.windMax:1;
      sq={x:1.08+0.36*u,y:0.92-0.38*u};
    }
    var yOff=0;
    if(e.phase==='wind'&&e.kind==='boss'&&e.atkKind==='slam')yOff=-(e.windMax?1-e.windT/e.windMax:0)*18;
    var flash=e.flash>0||(e.phase==='wind'&&Math.sin((e.windMax-e.windT)*22)>0);
    if(e.elite&&!e.dead){
      var ag=0.5+0.5*Math.sin(e.bob*5);
      var gr=ctx.createRadialGradient(x,e.y-e.drawH*0.45,6,x,e.y-e.drawH*0.45,e.drawW*0.75);
      gr.addColorStop(0,'rgba(252,228,4,'+(0.35+0.25*ag)+')');gr.addColorStop(1,'rgba(252,228,4,0)');
      ctx.fillStyle=gr;ctx.beginPath();ctx.arc(x,e.y-e.drawH*0.45,e.drawW*0.75,0,Math.PI*2);ctx.fill();
    }
    ctx.globalAlpha=e.dead?0.5:1;
    drawImg(im,x,e.y+bob+yOff,e.drawW,e.drawH,e.face<0,flash,sq.x,sq.y);
    ctx.globalAlpha=1;
    if(e.phase==='wind'&&e.kind==='boss'&&e.atkKind==='throw'&&ready(IM.burnt)){
      var u=e.windMax?1-e.windT/e.windMax:1;
      drawImg(IM.burnt,x+e.face*18,e.y-e.drawH*0.7-u*10,36,36,false,false);
    }
    drawWarn(e,x);
    if(!e.dead&&e.kind!=='boss'&&(e.hp<e.maxHp||e.elite)){
      var bw=Math.max(36,e.drawW*0.55), bh=5;
      var bx=x-bw/2, by=e.y-e.drawH*sq.y-10+yOff;
      ctx.fillStyle='rgba(0,0,0,.45)';ctx.fillRect(bx-1,by-1,bw+2,bh+2);
      ctx.fillStyle=e.elite?'#f5a623':'#e24b4b';ctx.fillRect(bx,by,bw*(e.hp/e.maxHp),bh);
      if(e.elite){
        ctx.font='900 11px -apple-system,BlinkMacSystemFont,"PingFang TC",sans-serif';
        ctx.textAlign='center';ctx.textBaseline='bottom';
        ctx.lineWidth=3;ctx.strokeStyle='#5a3a00';ctx.fillStyle='#fce404';
        ctx.strokeText('精英',x,by-2);ctx.fillText('精英',x,by-2);
      }
    }
  });
}
function drawBolts(){
  bolts.forEach(function(b){
    var x=sx(b.x);
    ctx.save();
    ctx.translate(x,b.y);
    if(b.typ==='spud'){
      ctx.rotate(b.spin||0);
      if(ready(IM.burnt))ctx.drawImage(IM.burnt,-18,-18,36,36);
      else{ctx.fillStyle='#5a2c12';ctx.fillRect(-12,-12,24,24)}
    }else{
      var rad=b.typ==='chili'?26:10;
      var g=ctx.createRadialGradient(0,0,1,0,0,rad);
      g.addColorStop(0,'#fff6bf');g.addColorStop(0.28,'#fce404');g.addColorStop(0.55,'#e04a1f');g.addColorStop(1,'rgba(224,74,31,0)');
      ctx.fillStyle=g;ctx.beginPath();ctx.arc(0,0,rad,0,Math.PI*2);ctx.fill();
      if(b.typ==='chili'&&ready(IM.chili)){
        ctx.rotate(b.spin||0);
        ctx.drawImage(IM.chili,-15,-20,30,40);
      }
    }
    ctx.restore();
  });
}
function drawWaves(){
  waves.forEach(function(w){
    var x=sx(w.x), a=Math.max(0,Math.min(1,w.life/0.25,1-w.t*0.15));
    ctx.save();
    ctx.globalAlpha=0.9*a;
    ctx.translate(x,w.y);
    ctx.fillStyle='rgba(90,40,12,.85)';
    ctx.beginPath();ctx.ellipse(0,-6,w.w*0.7,14,0,0,Math.PI*2);ctx.fill();
    ctx.fillStyle='rgba(245,166,35,.9)';
    ctx.beginPath();ctx.ellipse(0,-10,w.w*0.55,9,0,0,Math.PI*2);ctx.fill();
    ctx.strokeStyle='rgba(252,228,4,.95)';ctx.lineWidth=3;
    ctx.beginPath();ctx.ellipse(0,-12,w.w*0.72,11,0,0,Math.PI*2);ctx.stroke();
    ctx.strokeStyle='rgba(255,255,255,.7)';ctx.lineWidth=2;
    ctx.beginPath();ctx.moveTo(-w.w*0.35,-18);ctx.quadraticCurveTo(0,-28,w.w*0.35,-18);ctx.stroke();
    ctx.restore();
  });
}
function drawBooms(){
  booms.forEach(function(b){
    var x=sx(b.x);
    ctx.save();
    ctx.translate(x,b.y);
    var glow=ctx.createRadialGradient(0,0,2,0,0,28);
    glow.addColorStop(0,'rgba(252,228,4,.55)');glow.addColorStop(1,'rgba(252,228,4,0)');
    ctx.fillStyle=glow;ctx.beginPath();ctx.arc(0,0,28,0,Math.PI*2);ctx.fill();
    for(var i=2;i>=0;i--){
      ctx.save();
      ctx.rotate(b.spin-i*0.5);
      ctx.globalAlpha=i===0?1:0.32-i*0.08;
      var ww=80+i*8, hh=60+i*6;
      if(ready(IM.boom))ctx.drawImage(IM.boom,-ww/2,-hh/2,ww,hh);
      else{ctx.fillStyle='#fce404';ctx.fillRect(-20,-8,40,16)}
      ctx.restore();
    }
    ctx.restore();
  });
}
function drawTrails(){
  trails.forEach(function(tr){
    var a=1-tr.t/tr.life;
    ctx.save();
    ctx.globalAlpha=Math.max(0,a*0.32);
    drawImg(IM.attack,sx(tr.x),tr.y+2,tr.w,tr.h,tr.face<0,false);
    ctx.restore();
  });
}
function drawSlashes(){
  slashes.forEach(function(s){
    var k=s.t/s.life;
    var a=k<0.2?k/0.2:Math.max(0,1-(k-0.2)/0.8);
    var r=s.r*(0.7+k*0.45);
    var x=sx(s.x), y=s.y;
    ctx.save();
    ctx.translate(x,y);
    ctx.scale(s.face,1);
    ctx.rotate(-0.15+k*0.2);
    ctx.lineCap='round';
    ctx.globalAlpha=a*0.28;
    ctx.fillStyle='#fce404';
    ctx.beginPath();ctx.arc(0,0,r+18,-1.3,0.6);ctx.arc(0,0,Math.max(8,r-34),0.6,-1.3,true);ctx.closePath();ctx.fill();
    ctx.globalAlpha=a*0.45;
    ctx.strokeStyle='#fff6bf';
    ctx.lineWidth=(s.heavy?40:26);
    ctx.beginPath();ctx.arc(0,0,r,-1.25,0.55);ctx.stroke();
    ctx.globalAlpha=a*0.98;
    var grad=ctx.createLinearGradient(-r,0,r,20);
    grad.addColorStop(0,'rgba(255,246,191,0)');
    grad.addColorStop(0.35,'#fff6bf');
    grad.addColorStop(0.6,'#fce404');
    grad.addColorStop(1,'rgba(245,166,35,0)');
    ctx.strokeStyle=grad;
    ctx.lineWidth=s.heavy?20:13;
    ctx.beginPath();ctx.arc(0,0,r,-1.2,0.5);ctx.stroke();
    ctx.globalAlpha=a;
    ctx.strokeStyle='#fff';
    ctx.lineWidth=s.heavy?7:4;
    ctx.beginPath();ctx.arc(0,0,r+1,-1.05,0.35);ctx.stroke();
    ctx.restore();
  });
}
function drawSkillFX(){
  var s=player&&player.skill;
  if(!s&&!shock&&!beams.length)return;
  if(s){
    var dim=s.t<0.22?0.45:Math.max(0.16,0.34-(s.t-0.22)*0.2);
    if(dim>0){
      ctx.fillStyle='rgba(6,12,36,'+dim+')';
      ctx.fillRect(-30,-30,W+60,H+60);
    }
    var x=sx(player.x), y=player.y-58;
    if(s.t<0.28){
      var u=s.t/0.22;
      ctx.save();
      ctx.globalAlpha=0.85*(1-Math.max(0,s.t-0.18)/0.1);
      ctx.strokeStyle='#fce404';
      ctx.lineWidth=4;
      ctx.beginPath();ctx.arc(x,y,18+u*46,0,Math.PI*2);ctx.stroke();
      ctx.strokeStyle='rgba(255,246,191,.8)';
      ctx.lineWidth=2;
      ctx.beginPath();ctx.arc(x,y,10+u*28,0,Math.PI*2);ctx.stroke();
      ctx.restore();
    }
  }
  if(shock){
    var k=shock.t/shock.life, rr=(40+k*520);
    ctx.save();
    ctx.globalAlpha=Math.max(0,1-k)*0.35;
    ctx.strokeStyle='rgba(252,228,4,.9)';
    ctx.lineWidth=36*(1-k)+10;
    ctx.beginPath();ctx.arc(sx(shock.x),shock.y,rr,0,Math.PI*2);ctx.stroke();
    ctx.globalAlpha=Math.max(0,1-k)*0.9;
    ctx.strokeStyle='#fce404';
    ctx.lineWidth=18*(1-k)+5;
    ctx.beginPath();ctx.arc(sx(shock.x),shock.y,rr,0,Math.PI*2);ctx.stroke();
    ctx.strokeStyle='#fff6bf';
    ctx.lineWidth=6*(1-k)+2;
    ctx.beginPath();ctx.arc(sx(shock.x),shock.y,rr*0.86,0,Math.PI*2);ctx.stroke();
    ctx.restore();
  }
  beams.forEach(function(b){
    var k=b.t/b.life, fade=k<0.15?k/0.15:Math.max(0,1-(k-0.15)/0.85);
    var x=sx(b.x);
    ctx.save();
    var g=ctx.createLinearGradient(x,20,x,H-40);
    g.addColorStop(0,'rgba(255,246,191,0)');
    g.addColorStop(0.2,'rgba(252,228,4,'+(0.8*fade)+')');
    g.addColorStop(1,'rgba(245,166,35,0)');
    ctx.fillStyle=g;
    ctx.fillRect(x-b.w/2,16,b.w*1.15,H-50);
    ctx.globalAlpha=fade*0.95;
    ctx.fillStyle='#fff6bf';
    ctx.fillRect(x-b.w*0.18,16,b.w*0.36,H-50);
    ctx.restore();
  });
}
function drawPlayer(){
  var p=player;
  if(p.inv>0&&Math.floor(p.inv*14)%2===0&&!p.dead)return;
  var im=heroFrame();
  var x=sx(p.x);
  var lean=p.atkT>0?1.08:1;
  var leanY=p.atkT>0?0.94:1;
  drawImg(im,x,p.y+2,p.drawW*lean,p.drawH*leanY,p.face<0,p.hurtT>0);
  if(p.levelFx>0){
    var k=1-p.levelFx/1.4;
    var sc=0.8+Math.sin(Math.min(1,k*3)*Math.PI)*0.35;
    ctx.save();
    ctx.globalAlpha=Math.max(0,1-k);
    ctx.translate(x,p.y-p.drawH-8);
    ctx.scale(sc,sc);
    ctx.font='900 22px -apple-system,BlinkMacSystemFont,"PingFang TC","Noto Sans TC",sans-serif';
    ctx.textAlign='center';ctx.textBaseline='middle';
    ctx.lineWidth=5;ctx.strokeStyle='#0b612e';ctx.fillStyle='#fce404';
    ctx.strokeText('LEVEL UP!',0,0);ctx.fillText('LEVEL UP!',0,0);
    ctx.restore();
    ctx.save();
    ctx.globalAlpha=0.5*(1-k);
    ctx.strokeStyle='#fce404';ctx.lineWidth=3;
    ctx.beginPath();ctx.arc(x,p.y-50,30+k*70,0,Math.PI*2);ctx.stroke();
    ctx.restore();
  }
}
function drawNums(){
  nums.forEach(function(n){
    var a=1-n.t/n.life;
    var pop=n.t<0.12?1.15+n.t*6:1;
    var sc=(n.crit||n.pop)?(1.7+Math.sin(Math.min(1,n.t*16))*0.2)*pop:1.15*pop;
    ctx.save();
    ctx.globalAlpha=Math.max(0,a);
    ctx.translate(sx(n.x),n.y);
    ctx.scale(sc,sc);
    ctx.font='900 '+(n.crit||n.pop?28:20)+'px -apple-system,BlinkMacSystemFont,"PingFang TC",sans-serif';
    ctx.textAlign='center';ctx.textBaseline='middle';
    ctx.lineWidth=n.crit||n.pop?7:5;
    ctx.strokeStyle=n.crit||n.pop?'#7a4a00':'#3a2a10';
    ctx.fillStyle=n.crit||n.pop?'#fce404':'#fff8e8';
    var lab=String(n.n);
    ctx.strokeText(lab,1,2);ctx.strokeText(lab,0,0);ctx.fillText(lab,0,0);
    ctx.restore();
  });
}
function drawParts(){
  parts.forEach(function(p){
    var a=1-p.t/p.life;
    var x=sx(p.x), y=p.y, sz=p.s*(0.6+a*0.5);
    ctx.globalAlpha=Math.max(0,a);
    ctx.fillStyle=p.col;
    if(p.typ==='boom'&&ready(IM.boom)){
      ctx.save();ctx.translate(x,y);ctx.rotate(p.ang||0);ctx.globalAlpha=Math.max(0,a*0.45);
      ctx.drawImage(IM.boom,-p.s,-p.s*0.75,p.s*2,p.s*1.5);ctx.restore();
    }else if(p.typ==='smoke'){
      ctx.globalAlpha=Math.max(0,a*0.55);
      ctx.fillStyle=p.col||'rgba(90,80,70,.6)';
      ctx.beginPath();ctx.arc(x,y,sz*1.4,0,Math.PI*2);ctx.fill();
    }else if(p.typ==='star'){
      ctx.save();ctx.translate(x,y);ctx.rotate(p.t*8);
      ctx.beginPath();
      for(var i=0;i<4;i++){
        var ang=i*Math.PI/2;
        ctx.lineTo(Math.cos(ang)*sz,Math.sin(ang)*sz);
        ctx.lineTo(Math.cos(ang+0.6)*sz*0.35,Math.sin(ang+0.6)*sz*0.35);
      }
      ctx.closePath();ctx.fill();ctx.restore();
    }else{
      ctx.beginPath();ctx.arc(x,y,sz,0,Math.PI*2);ctx.fill();
    }
  });
  ctx.globalAlpha=1;
}
function bar(x,y,w,h,ratio,col,back){
  ctx.fillStyle=back||'rgba(0,0,0,.45)';
  ctx.fillRect(x,y,w,h);
  ctx.fillStyle=col;
  ctx.fillRect(x,y,Math.max(0,w*clamp(ratio,0,1)),h);
  ctx.strokeStyle='rgba(255,255,255,.35)';ctx.lineWidth=1;ctx.strokeRect(x,y,w,h);
}
function drawHUD(){
  var p=player;
  ctx.save();
  ctx.font='800 12px -apple-system,BlinkMacSystemFont,"PingFang TC",sans-serif';
  ctx.textBaseline='middle';
  var x=72, y=16;
  ctx.fillStyle='rgba(8,40,18,.55)';
  ctx.fillRect(x-8,y-10,268,58);
  ctx.fillStyle='#fce404';ctx.font='900 15px -apple-system,BlinkMacSystemFont,"PingFang TC",sans-serif';
  ctx.textAlign='left';
  ctx.fillText('LV.'+p.lv,x,y);
  ctx.fillStyle='#fff';ctx.font='800 11px -apple-system,BlinkMacSystemFont,"PingFang TC",sans-serif';
  ctx.fillText('HP',x+58,y);
  bar(x+78,y-6,150,12,p.hp/p.maxHp,'#3cc15a');
  ctx.fillStyle='#fff';ctx.font='700 10px sans-serif';
  ctx.textAlign='center';ctx.fillText(Math.ceil(p.hp)+'/'+p.maxHp,x+153,y);
  ctx.textAlign='left';
  ctx.fillStyle='#fff';ctx.font='800 11px -apple-system,BlinkMacSystemFont,"PingFang TC",sans-serif';
  ctx.fillText('MP',x+58,y+16);
  bar(x+78,y+10,150,10,p.mp/p.maxMp,'#4aa3f5');
  ctx.fillStyle='#fff';ctx.font='800 11px -apple-system,BlinkMacSystemFont,"PingFang TC",sans-serif';
  ctx.fillText('EXP',x,y+34);
  bar(x+32,y+28,196,8,p.exp/p.need,'#fce404');
  ctx.textAlign='right';
  ctx.fillStyle='#fff';ctx.font='800 12px -apple-system,BlinkMacSystemFont,"PingFang TC",sans-serif';
  var rx=W-78;
  ctx.fillText('第 '+stage+' 關',rx,16);
  ctx.fillStyle='#fce404';
  ctx.fillText('金幣 '+save.gold,rx,34);
  ctx.fillStyle='#fff';
  ctx.fillText('分數 '+score,rx,50);
  if(itemN('charm')>0){ctx.fillStyle='#7de3a8';ctx.fillText('護身符 ×'+itemN('charm'),rx,66)}
  ctx.restore();
  if(combo>=3){
    var cs=1+comboPop*1.6;
    ctx.save();
    ctx.translate(W-34,H*0.42);ctx.scale(cs,cs);
    ctx.textAlign='right';ctx.textBaseline='middle';
    ctx.font='900 30px -apple-system,BlinkMacSystemFont,"PingFang TC",sans-serif';
    ctx.lineWidth=6;ctx.strokeStyle='#7a2a00';ctx.fillStyle=combo>=20?'#ff7a3a':'#fce404';
    ctx.strokeText(String(combo),0,0);ctx.fillText(String(combo),0,0);
    ctx.font='900 13px -apple-system,BlinkMacSystemFont,"PingFang TC",sans-serif';
    ctx.lineWidth=4;ctx.strokeStyle='#3a1a00';ctx.fillStyle='#fff';
    ctx.strokeText('連擊',0,22);ctx.fillText('連擊',0,22);
    ctx.globalAlpha=0.85;ctx.fillStyle='rgba(0,0,0,.4)';ctx.fillRect(-60,32,60,4);
    ctx.fillStyle='#fce404';ctx.fillRect(-60*(comboT/2.2),32,60*(comboT/2.2),4);
    ctx.restore();
  }
  if(toast){
    ctx.save();
    ctx.globalAlpha=toastT>0.3?1:Math.max(0,toastT/0.3);
    ctx.font='800 14px -apple-system,BlinkMacSystemFont,"PingFang TC",sans-serif';
    ctx.textAlign='center';ctx.textBaseline='middle';
    var tw=ctx.measureText(toast).width+26, ty=banner?H*0.32+38:118;
    ctx.fillStyle='rgba(8,40,18,.78)';
    if(ctx.roundRect){ctx.beginPath();ctx.roundRect(W/2-tw/2,ty-14,tw,28,14);ctx.fill()}
    else ctx.fillRect(W/2-tw/2,ty-14,tw,28);
    ctx.fillStyle='#fce404';ctx.fillText(toast,W/2,ty+1);
    ctx.restore();
  }

  var boss=enemies.filter(function(e){return e.kind==='boss'&&!e.dead})[0];
  if(boss){
    var bw=300, bx=W/2-20, by=86;
    ctx.fillStyle='rgba(0,0,0,.5)';ctx.fillRect(bx-4,by-16,bw+8,28);
    ctx.fillStyle='#fce404';ctx.font='900 12px -apple-system,BlinkMacSystemFont,"PingFang TC",sans-serif';
    ctx.textAlign='center';ctx.textBaseline='middle';
    ctx.fillText((boss.giant?'巨型':'')+'焦黑大薯王',bx+bw/2,by-8);
    bar(bx,by+2,bw,8,boss.hp/boss.maxHp,'#e24b4b','rgba(40,0,0,.6)');
  }
  if(banner){
    ctx.save();
    ctx.globalAlpha=bannerT>0.3?1:Math.max(0,bannerT/0.3);
    ctx.textAlign='center';ctx.textBaseline='middle';
    if(/解鎖/.test(banner)){
      var by=H*0.28, bw=560, bh=70;
      ctx.fillStyle='rgba(12,36,14,.82)';
      ctx.strokeStyle='#fce404';ctx.lineWidth=3;
      if(ctx.roundRect){ctx.beginPath();ctx.roundRect(W/2-bw/2,by-bh/2,bw,bh,16);ctx.fill();ctx.stroke()}
      else{ctx.fillRect(W/2-bw/2,by-bh/2,bw,bh);ctx.strokeRect(W/2-bw/2,by-bh/2,bw,bh)}
      if(ready(IM.boom))ctx.drawImage(IM.boom,W/2-bw/2+16,by-26,52,40);
      ctx.font='900 26px -apple-system,BlinkMacSystemFont,"PingFang TC",sans-serif';
      ctx.lineWidth=6;ctx.strokeStyle='#0b612e';ctx.fillStyle='#fce404';
      ctx.strokeText(banner,W/2+16,by);ctx.fillText(banner,W/2+16,by);
    }else{
      ctx.font='900 28px -apple-system,BlinkMacSystemFont,"PingFang TC",sans-serif';
      ctx.lineWidth=7;ctx.strokeStyle='#0b612e';ctx.fillStyle='#fce404';
      ctx.strokeText(banner,W/2,H*0.32);ctx.fillText(banner,W/2,H*0.32);
    }
    ctx.restore();
  }
}
function draw(){
  ctx.setTransform(DPR,0,0,DPR,0,0);
  ctx.imageSmoothingEnabled=true;
  ctx.imageSmoothingQuality='high';
  var ox=0,oy=0;
  if(shakeT>0&&shakeMag>0){
    if(frozen){ox=5;oy=-3}
    else{ox=(Math.random()*2-1)*shakeMag;oy=(Math.random()*2-1)*shakeMag*0.55}
  }
  ctx.translate(ox,oy);
  ctx.clearRect(-20,-20,W+40,H+40);
  drawSky();
  drawTheme(true);
  drawTrees();
  drawPlats();
  drawGround();
  drawTheme(false);
  drawSkillFX();
  drawDrops();
  drawTrails();
  drawEnemies();
  drawWaves();
  drawBolts();
  if(player)drawPlayer();
  drawBooms();
  drawSlashes();
  drawParts();
  drawNums();
  if(player&&(state==='play'||state==='over'))drawHUD();
}
function syncPads(){
  if(!skillCdEl||!player)return;
  if(player.skillT>0){
    btnSkill.classList.add('cd');
    btnSkill.classList.remove('ready');
    skillCdEl.style.height=(player.skillT/(SKILL_CD*UP.cd)*100)+'%';
  }else{
    btnSkill.classList.remove('cd');
    skillCdEl.style.height='0';
    if(state==='play'&&!player.dead&&player.mp>=SKILL_COST)btnSkill.classList.add('ready');
    else btnSkill.classList.remove('ready');
  }
}

/* ---------- input ---------- */
/* ◀▶ as one pad: each finger steers toward the nearer button, so a thumb can rock
   from ◀ to ▶ without lifting; lifting a finger drops only that finger */
var dirPad=btnL&&btnL.parentNode, dirPtr={};
function nearDir(e){
  var a=btnL.getBoundingClientRect(), b=btnR.getBoundingClientRect();
  var ax=a.left+a.width/2-e.clientX, ay=a.top+a.height/2-e.clientY;
  var bx=b.left+b.width/2-e.clientX, by=b.top+b.height/2-e.clientY;
  return ax*ax+ay*ay<=bx*bx+by*by?-1:1;
}
function syncDirPad(){
  var l=0,r=0,k;
  for(k in dirPtr){if(dirPtr[k]<0)l=1;else r=1}
  holdL=l;holdR=r;
  btnL.classList.toggle('on',!!l);
  btnR.classList.toggle('on',!!r);
}
function clearDirPad(){dirPtr={};if(btnL&&btnR)syncDirPad()}
if(dirPad&&btnR){
  dirPad.addEventListener('pointerdown',function(e){
    e.preventDefault();e.stopPropagation();
    unlockAudio();
    dirPtr[e.pointerId]=nearDir(e);
    try{dirPad.setPointerCapture(e.pointerId)}catch(err){}
    syncDirPad();
  });
  dirPad.addEventListener('pointermove',function(e){
    if(!(e.pointerId in dirPtr))return;
    var v=nearDir(e);
    if(v!==dirPtr[e.pointerId]){dirPtr[e.pointerId]=v;syncDirPad()}
  });
  var dirUp=function(e){
    if(!(e.pointerId in dirPtr))return;
    delete dirPtr[e.pointerId];syncDirPad();
  };
  dirPad.addEventListener('pointerup',dirUp);
  dirPad.addEventListener('pointercancel',dirUp);
  dirPad.addEventListener('lostpointercapture',dirUp);
}
function tapBtn(btn,fn){
  if(!btn)return;
  btn.addEventListener('pointerdown',function(e){
    e.preventDefault();e.stopPropagation();
    unlockAudio();fn();btn.classList.add('on');
    try{btn.setPointerCapture(e.pointerId)}catch(err){}
  });
  function up(){btn.classList.remove('on')}
  btn.addEventListener('pointerup',up);
  btn.addEventListener('pointercancel',up);
}
tapBtn(btnJump,function(){if(player)player.jumpBuf=0.14});
tapBtn(btnAtk,tryAtk);
tapBtn(btnSkill,trySkill);
tapBtn(btnWeap,trySwitchWeap);

d.addEventListener('keydown',function(e){
  if(e.repeat&&(e.code==='Space'||e.code==='KeyW'||e.code==='ArrowUp'||e.code==='KeyJ'||e.code==='KeyZ'||e.code==='KeyK'||e.code==='KeyX'||e.code==='KeyQ'||e.code==='Tab'))return;
  if(state==='play'&&paused){
    if(e.code==='Enter'||e.code==='Space'){e.preventDefault();resumeGame()}
    return;
  }
  keys[e.code.replace('Arrow','')]=1;
  keys[e.code]=1;
  if(e.code==='ArrowLeft'||e.code==='ArrowRight'||e.code==='ArrowUp'||e.code==='Space'||(e.code==='Tab'&&state==='play'))e.preventDefault();
  unlockAudio();
  if(panel&&!panel.hidden){if(e.code==='Escape')closePanel();return}
  if((state==='menu'||state==='over')&&(e.code==='Enter'||e.code==='Space')){start();return}
  if(state==='play'&&(e.code==='Escape'||e.code==='KeyP')){showPause();return}
  if(e.code==='KeyE'||e.code==='KeyH')useDrink();
  if(e.code==='Space'||e.code==='KeyW'||e.code==='ArrowUp'){if(player)player.jumpBuf=0.14}
  if(e.code==='KeyJ'||e.code==='KeyZ')tryAtk();
  if(e.code==='KeyK'||e.code==='KeyX')trySkill();
  if(e.code==='KeyQ'||e.code==='Tab')trySwitchWeap();
});
d.addEventListener('keyup',function(e){
  keys[e.code.replace('Arrow','')]=0;
  keys[e.code]=0;
});

go.addEventListener('click',function(e){
  e.stopPropagation();unlockAudio();
  if(state==='play'&&paused){resumeGame();return}
  start();
});
muteBtn.addEventListener('click',function(e){e.stopPropagation();unlockAudio();setMuted(!muted)});
/* leaving the app pauses; coming back waits on 繼續 instead of dropping you into a fight */
function showPause(){
  if(state!=='play'||frozen||paused)return;
  paused=true;clearDirPad();keys={};
  stopBgm(0.08);
  if(pads)pads.hidden=true;
  showPlayUI(false);
  flushRun();
  ovT.textContent='暫停中';
  ovS.innerHTML='第 '+stage+' 關・分數 '+score+'<br><span class="sum">撿到的金幣和經驗已經存好了，準備好再按「繼續」</span>';
  go.textContent='繼續';
  menuUI('pause');
  ov.hidden=false;
}
function resumeGame(){
  if(state!=='play'||!paused)return;
  paused=false;lastTs=0;
  ov.hidden=true;
  if(pads)pads.hidden=false;
  showPlayUI(true);
  if(!muted)startBgm(false);
  if(!raf)raf=requestAnimationFrame(loop);
}

/* ---------- menus: home, pause, results, shop panel ---------- */
function showPlayUI(on){
  if(pauseBtn)pauseBtn.hidden=!on;
  if(drinkBtn)drinkBtn.hidden=!on;
  if(on)syncDrink();
}
function syncDrink(){
  if(!drinkBtn)return;
  var n=itemN('drink');
  drinkBtn.innerHTML='飲料 <b>'+n+'</b>';
  drinkBtn.classList.toggle('empty',n<=0);
}
function useDrink(){
  if(state!=='play'||paused||!player||player.dead)return;
  if(itemN('drink')<=0){showToast('沒有飲料了，冒險結束後到商店買');sfxDeny();return}
  if(player.hp>=player.maxHp){showToast('血是滿的，先留著');sfxDeny();return}
  save.items.drink--;writeSave();
  player.hp=Math.min(player.maxHp,player.hp+Math.round(player.maxHp*0.5));
  sfxPickup();
  burst(player.x,player.y-60,'#7de3a8',18,180,true);
  addNum(player.x,player.y-player.h-20,'+'+Math.round(player.maxHp*0.5),false,true);
  syncDrink();
}
function fmtGold(n){return Math.round(n).toLocaleString('zh-TW')}
function affordableCount(){
  var n=0;
  UPG.forEach(function(u){var lv=upLv(u.id);if(lv<u.max&&save.lv>=u.need[lv]&&save.gold>=u.cost[lv])n++});
  return n;
}
function profileHtml(){
  var need=expNeed(save.lv), pct=save.lv>=MAX_LV?100:Math.round(Math.min(1,save.exp/need)*100);
  return '<div class="pf-lv">土豆勇者 <b>LV.'+save.lv+'</b><span class="pf-bar"><i style="width:'+pct+'%"></i></span><small>'+(save.lv>=MAX_LV?'滿級':save.exp+'/'+need)+'</small></div>'
    +'<div class="pf-row"><span>金幣 <b>'+fmtGold(save.gold)+'</b></span><span>攻擊 <b>'+lvAtk(save.lv)+'</b>　血量 <b>'+lvHp(save.lv)+'</b></span><span>最遠 <b>第 '+save.stats.bestStage+' 關</b></span></div>';
}
function syncPick(){
  if(!stagePick)return;
  save.pick=Math.min(save.maxStage,Math.max(1,save.pick||1));
  stagePick.hidden=save.maxStage<2;
  stNum.textContent='第 '+save.pick+' 關';
  stPrev.disabled=save.pick<=1;
  stNext.disabled=save.pick>=save.maxStage;
}
function dot(btn,label,n){if(btn)btn.innerHTML=label+(n?'<span class="dot">'+n+'</span>':'')}
function menuUI(mode){
  var menu=mode!=='pause';
  if(endRunBtn)endRunBtn.hidden=menu;
  [shopOpen,taskOpen,recOpen].forEach(function(b){if(b)b.hidden=!menu});
  if(how)how.hidden=!(mode==='home'&&!save.stats.runs);
  if(elProfile){elProfile.hidden=mode!=='home'||!save.stats.runs;if(!elProfile.hidden)elProfile.innerHTML=profileHtml()}
  if(menu)syncPick();else if(stagePick)stagePick.hidden=true;
  if(fine)fine.hidden=mode==='pause';
  dot(shopOpen,'商店',affordableCount());
  dot(taskOpen,'任務',misReady());
}
function homeScreen(){
  state='menu';
  ovT.textContent='土豆大冒險 升級版';
  ovS.textContent=save.stats.runs?'打怪賺金幣，買裝備變強，挑戰更後面的關卡。請橫放手機遊玩。'
    :'橫向打怪冒險。金幣和等級都會存起來，越玩越強。請橫放手機遊玩。';
  go.textContent='開始冒險';
  menuUI('home');
  ov.hidden=false;
}

var tab='up', resetArm=false;
function openPanel(t){
  if(!panel)return;
  tab=t||'up';resetArm=false;
  ensureDaily();
  panel.hidden=false;renderPanel();
}
function closePanel(){
  if(!panel||panel.hidden)return;
  panel.hidden=true;
  if(state==='menu')homeScreen();
  else if(state==='over'){
    menuUI('over');
    var h=ovS.querySelector('.hint');
    if(h&&!affordableCount()&&!misReady())h.remove();
  }
}
function renderPanel(){
  if(!panel||panel.hidden)return;
  spWallet.innerHTML='LV.'+save.lv+'・金幣 <b>'+fmtGold(save.gold)+'</b>';
  [].forEach.call(spTabs.querySelectorAll('button'),function(b){
    var t=b.getAttribute('data-tab');
    b.classList.toggle('on',t===tab);
    if(t==='task'){var n=misReady();b.textContent='任務'+(n?'('+n+')':'')}
  });
  var h='';
  if(tab==='up'){
    h='<div class="sp-grid">';
    UPG.forEach(function(u){
      var lv=upLv(u.id),maxed=lv>=u.max,need=maxed?0:u.need[lv],cost=maxed?0:u.cost[lv];
      var locked=!maxed&&save.lv<need,poor=!maxed&&!locked&&save.gold<cost;
      var pips='';for(var i=0;i<u.max;i++)pips+='<i'+(i<lv?' class="on"':'')+'></i>';
      var btn=maxed?'<span class="sp-buy done">已滿級</span>'
        :locked?'<span class="sp-buy lock">LV.'+need+' 解鎖</span>'
        :'<button class="sp-buy'+(poor?' poor':'')+'" type="button" data-buy="'+u.id+'">'+fmtGold(cost)+' 金幣</button>';
      h+='<div class="sp-card'+(maxed?' maxed':'')+(locked?' locked':'')+'"><b>'+u.name+'</b><span class="pips">'+pips+'</span><p>'+u.desc+'</p>'+btn+'</div>';
    });
    h+='</div>';
  }else if(tab==='items'){
    h='<div class="sp-grid two">';
    ITEMS.forEach(function(x){
      var n=itemN(x.id),full=n>=x.max,poor=save.gold<x.cost;
      h+='<div class="sp-card"><b>'+x.name+'</b><span class="own">持有 '+n+'/'+x.max+'</span><p>'+x.desc+'。</p>'
        +(full?'<span class="sp-buy done">帶不下了</span>':'<button class="sp-buy'+(poor?' poor':'')+'" type="button" data-item="'+x.id+'">'+fmtGold(x.cost)+' 金幣</button>')+'</div>';
    });
    h+='</div>';
  }else if(tab==='task'){
    var dl=ensureDaily(), rw=MIS_REWARD[dl.tier]||80, bonus=MIS_BONUS[dl.tier]||100;
    h='<div class="sp-task">';
    dl.list.forEach(function(m,i){
      var df=misDef(m.id), done=m.prog>=m.goal;
      var btn=m.claimed?'<span class="sp-buy done">已領取</span>'
        :done?'<button class="sp-buy" type="button" data-claim="'+i+'">領 '+rw+' 金幣</button>'
        :'<span class="sp-buy lock">'+rw+' 金幣</span>';
      h+='<div class="tk"><div class="tx"><b>'+df.name+' '+m.goal+' '+df.unit+'</b><small>'+(df.max?'最高 ':'進度 ')+m.prog+'/'+m.goal+'</small><span class="pf-bar"><i style="width:'+Math.round(m.prog/m.goal*100)+'%"></i></span></div>'+btn+'</div>';
    });
    var all=dl.list.every(function(m){return m.claimed});
    h+='<div class="tk"><div class="tx"><b>三個任務都領完</b><small>額外獎勵</small></div>'
      +(dl.bonus?'<span class="sp-buy done">已領取</span>':all?'<button class="sp-buy" type="button" data-claim="bonus">領 '+bonus+' 金幣</button>':'<span class="sp-buy lock">'+bonus+' 金幣</span>')+'</div>';
    h+='<p class="tnote">每天換新任務。角色等級越高，任務和獎勵越大。</p></div>';
  }else if(tab==='rec'){
    var st=save.stats,min=Math.floor(st.playSec/60);
    var rows=[['勇者等級','LV.'+save.lv],['最遠到達','第 '+st.bestStage+' 關'],['最高分數',fmtGold(st.best)],['最高連擊',st.bestCombo+' 下'],
      ['冒險次數',st.runs+' 次'],['打倒怪物',st.kills+' 隻'],['打倒 BOSS',st.bosses+' 隻'],['打倒精英',st.elites+' 隻'],
      ['賺到金幣',fmtGold(st.gold)],['打開寶箱',st.chests+' 個'],['暴擊次數',st.crits+' 次'],['冒險時間',min+' 分鐘']];
    h='<div class="sp-stats">'+rows.map(function(r){return '<div><span>'+r[0]+'</span><b>'+r[1]+'</b></div>'}).join('')+'</div>'
      +'<div class="sp-foot"><small>紀錄自動存在這支手機的瀏覽器，清除瀏覽器資料會不見。</small><button type="button" class="sp-reset'+(resetArm?' arm':'')+'" data-reset="1">'+(resetArm?'再點一次就清除全部':'清除全部進度')+'</button></div>';
  }else{
    h='<div class="how sp-how">'+(how?how.innerHTML:'')
      +'<div><span>＋</span> 連續打中怪物會累積連擊，每 10 下噴出獎勵金幣；被打到連擊就斷了</div>'
      +'<div><span>▲</span> 平台上也有怪物，高台上有金幣和經驗寶石；站在平台上可以躲過 BOSS 的震地波</div>'
      +'<div><span>＋</span> 第 3 關起 BOSS 會叫幫手，第 5 關起會衝撞，每 5 關是巨型 BOSS</div>'
      +'<div><span>＋</span> 冒險中點上方的「飲料」回血；有復活護身符時，倒下會自動復活一次</div></div>';
  }
  spBody.innerHTML=h;
  spBody.scrollTop=0;
}
function buyUpg(id){
  var u=null;UPG.forEach(function(x){if(x.id===id)u=x});if(!u)return;
  var lv=upLv(id);if(lv>=u.max)return;
  if(save.lv<u.need[lv])return;
  var cost=u.cost[lv];
  if(save.gold<cost){flashPanel('金幣還不夠');sfxDeny();return}
  save.gold-=cost;save.up[id]=lv+1;writeSave();calcUp();
  sfxCoin();flashPanel(u.name+' 升到 '+(lv+1)+' 級');
  renderPanel();
}
function buyItem(id){
  var x=null;ITEMS.forEach(function(y){if(y.id===id)x=y});if(!x)return;
  if(itemN(id)>=x.max)return;
  if(save.gold<x.cost){flashPanel('金幣還不夠');sfxDeny();return}
  save.gold-=x.cost;save.items[id]=itemN(id)+1;writeSave();
  sfxCoin();flashPanel('買了 '+x.name);
  renderPanel();
}
function claim(k){
  var dl=ensureDaily(), g=0;
  if(k==='bonus'){
    if(dl.bonus||!dl.list.every(function(m){return m.claimed}))return;
    dl.bonus=1;g=MIS_BONUS[dl.tier]||100;
  }else{
    var m=dl.list[+k];
    if(!m||m.claimed||m.prog<m.goal)return;
    m.claimed=1;g=MIS_REWARD[dl.tier]||80;
  }
  save.gold+=g;save.stats.gold+=g;writeSave();
  sfxUnlock();flashPanel('領到 '+g+' 金幣');
  renderPanel();
}
function resetAll(){
  if(!resetArm){resetArm=true;renderPanel();return}
  save=freshSave();writeSave();calcUp();ensureDaily();
  resetArm=false;tab='up';renderPanel();flashPanel('已清除，從 LV.1 重新開始');
}
var flashT=0;
function flashPanel(m){
  var f=d.getElementById('spFlash');
  if(!f){f=d.createElement('div');f.id='spFlash';f.className='sp-flash';panel.appendChild(f)}
  f.textContent=m;f.classList.add('on');
  clearTimeout(flashT);flashT=setTimeout(function(){f.classList.remove('on')},1300);
}
/* touch-action:none on the page blocks native scroll, so drag the panel body by hand.
   In portrait the stage is turned -90deg, so the panel's own y axis runs along the screen's x. */
var pdrag=null,pmoved=false;
function axisDelta(e){
  var rot=window.matchMedia&&window.matchMedia('(orientation: portrait)').matches;
  return rot?(e.clientX-pdrag.x):(e.clientY-pdrag.y);
}
if(spBody){
  spBody.addEventListener('pointerdown',function(e){pdrag={x:e.clientX,y:e.clientY,top:spBody.scrollTop};pmoved=false});
  spBody.addEventListener('pointermove',function(e){
    if(!pdrag)return;var dd=axisDelta(e);
    if(Math.abs(dd)>8)pmoved=true;
    if(pmoved)spBody.scrollTop=pdrag.top-dd;
  });
  var pend=function(){pdrag=null};
  spBody.addEventListener('pointerup',pend);spBody.addEventListener('pointercancel',pend);spBody.addEventListener('pointerleave',pend);
  spBody.addEventListener('click',function(e){
    if(pmoved){pmoved=false;return}
    var t=e.target.closest?e.target.closest('[data-buy],[data-item],[data-claim],[data-reset]'):null;
    if(!t)return;
    unlockAudio();
    if(t.hasAttribute('data-buy'))buyUpg(t.getAttribute('data-buy'));
    else if(t.hasAttribute('data-item'))buyItem(t.getAttribute('data-item'));
    else if(t.hasAttribute('data-claim'))claim(t.getAttribute('data-claim'));
    else resetAll();
  });
}
if(spTabs)spTabs.addEventListener('click',function(e){
  var b=e.target.closest?e.target.closest('[data-tab]'):null;
  if(b){tab=b.getAttribute('data-tab');resetArm=false;renderPanel()}
});
if(spClose)spClose.addEventListener('click',function(e){e.stopPropagation();closePanel()});
if(shopOpen)shopOpen.addEventListener('click',function(e){e.stopPropagation();unlockAudio();openPanel('up')});
if(taskOpen)taskOpen.addEventListener('click',function(e){e.stopPropagation();unlockAudio();openPanel('task')});
if(recOpen)recOpen.addEventListener('click',function(e){e.stopPropagation();openPanel('rec')});
if(stPrev)stPrev.addEventListener('click',function(e){e.stopPropagation();save.pick--;syncPick();writeSave()});
if(stNext)stNext.addEventListener('click',function(e){e.stopPropagation();save.pick++;syncPick();writeSave()});
if(endRunBtn)endRunBtn.addEventListener('click',function(e){e.stopPropagation();if(state==='play'&&paused)gameOver(true)});
if(pauseBtn)pauseBtn.addEventListener('click',function(e){e.stopPropagation();showPause()});
if(drinkBtn){
  drinkBtn.addEventListener('pointerdown',function(e){e.preventDefault();e.stopPropagation();unlockAudio();useDrink();drinkBtn.classList.add('on')});
  var dup=function(){drinkBtn.classList.remove('on')};
  drinkBtn.addEventListener('pointerup',dup);drinkBtn.addEventListener('pointercancel',dup);
}
d.addEventListener('visibilitychange',function(){
  if(d.hidden){
    if(state==='play'&&!paused)showPause();
    else stopBgm(0.08);
  }else{
    lastTs=0;
    if(actx&&actx.state==='suspended')actx.resume();
  }
});
if(window.PCGames&&PCGames.saveOnLeave)PCGames.saveOnLeave(function(){if(state==='play')flushRun();else writeSave()});
window.addEventListener('resize',size);
if(window.visualViewport)window.visualViewport.addEventListener('resize',size);

function waitImgs(cb){
  var list=Object.keys(IM).map(function(k){return IM[k]});
  var n=list.length,c=0;
  function tick(){if(++c>=n)cb()}
  list.forEach(function(im){if(im.complete)tick();else{im.onload=tick;im.onerror=tick}});
}

window.PCAdv={
  info:function(){return {state:state,paused:paused,stage:stage,phase:phase,lv:player&&player.lv,hp:player&&player.hp,maxHp:player&&player.maxHp,atk:player&&player.atk,
    score:score,kills:kills,combo:combo,gold:save.gold,runGold:run.gold,weapon:weapon,unlocked:weaponUnlocked,booms:booms.length,W:W,H:H,
    en:enemies.filter(function(e){return !e.dead}).map(function(e){return e.kind+(e.elite?'*':'')+' '+e.hp}),drops:drops.map(function(o){return o.typ})}},
  save:function(){return JSON.parse(JSON.stringify(save))},
  /* test hooks */
  _hurt:function(n){if(player)hurtPlayer(n,player.x-10)},
  _killAll:function(){enemies.forEach(function(e){if(!e.dead)killEnemy(e)})},
  _player:function(){return player},
  _plats:function(){return plats},
  _enemies:function(){return enemies},
  _drops:function(){return drops}
};

if(window.PCGames&&PCGames.guardZoom)PCGames.guardZoom();
setMuteUI();
size();
ensureDaily();
homeScreen();
waitImgs(function(){size();draw()});
requestAnimationFrame(size);
})();
