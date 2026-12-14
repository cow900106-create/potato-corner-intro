(function(){
var d=document,G=window.PCGames;
var ov=d.getElementById('ov'),ovT=d.getElementById('ovT'),ovS=d.getElementById('ovS'),go=d.getElementById('go');
var how=d.getElementById('how'),wrap=d.getElementById('wrap');
var elProfile=d.getElementById('profile'),elLv=d.getElementById('lvBadge'),elLostMax=d.getElementById('lostMax');
var shopOpen=d.getElementById('shopOpen'),recOpen=d.getElementById('recOpen');
var panel=d.getElementById('panel'),spBody=d.getElementById('spBody'),spTabs=d.getElementById('spTabs'),spWallet=d.getElementById('spWallet'),spClose=d.getElementById('spClose');
var hud=d.getElementById('hud'),fine=d.getElementById('fine');
var elMoney=d.getElementById('money'),elLost=d.getElementById('lost'),elHearts=d.getElementById('hearts');
var elCusts=d.getElementById('custs');
var elRaws=d.getElementById('raws'),elFryers=d.getElementById('fryers'),elFlavs=d.getElementById('flavs');
var elTrays=d.getElementById('trays'),elDrinks=d.getElementById('drinks');
var trashBtn=d.getElementById('trashBtn'),pauseBtn=d.getElementById('pauseBtn'),muteBtn=d.getElementById('muteBtn'),again=d.getElementById('again');
var KEY='pcGameShopBest';
var SEATS=4,CUST_MARGIN=8,TRAYS=6;

/* ---------- saved progress: wallet, level, upgrades, items, records ----------
   One JSON blob in localStorage. "v" is the format version; load() upgrades
   older blobs step by step and keeps fields it does not know, so a save from a
   newer build is never wiped by an older one. */
var SAVE_KEY='pcShopSave',SAVE_V=1;
var UPG=[
  {id:'fry',name:'快炸油鍋',desc:'炸熟時間縮短 15%',max:3,cost:[400,1000,2200],need:[1,2,4]},
  {id:'burn',name:'控溫器',desc:'炸好後多 1.6 秒才會焦',max:3,cost:[300,800,1800],need:[1,2,3]},
  {id:'seat',name:'舒適座椅',desc:'客人耐心多 10%',max:3,cost:[500,1300,2800],need:[1,3,5]},
  {id:'drink',name:'快速飲料機',desc:'飲料裝杯快 30%',max:2,cost:[350,1200],need:[1,3]},
  {id:'tip',name:'小費罐',desc:'小費多 25%',max:3,cost:[400,1100,2500],need:[2,3,5]},
  {id:'menu',name:'招牌菜單',desc:'每份餐點多賣 10%',max:3,cost:[800,2000,4000],need:[2,4,6]},
  {id:'fryer4',name:'第四口油鍋',desc:'多一個油鍋可以同時炸',max:1,cost:[3000],need:[4]},
  {id:'heart',name:'好人緣',desc:'可以多走掉 1 桌客人',max:2,cost:[1500,4000],need:[3,6]}
];
var ITEMS=[
  {id:'candy',name:'安撫糖果',desc:'營業中點一下，所有等待的客人耐心回滿',cost:300,max:9,hud:'糖果'},
  {id:'bell',name:'快炸鈴',desc:'營業中點一下，油鍋裡正在炸的全部馬上炸好',cost:200,max:9,hud:'快炸'}
];
function freshSave(){
  return {v:SAVE_V,wallet:0,xp:0,up:{},items:{},
    stats:{runs:0,served:0,earned:0,best:0,bestServed:0,lost:0,playSec:0},created:Date.now()};
}
function num(x){x=Math.floor(+x);return isFinite(x)&&x>0?x:0}
function migrate(o){
  /* v0 = no blob yet: only the old best score key existed */
  if(!o.v||o.v<1){o.v=1}
  /* future: if(o.v<2){...;o.v=2} */
  return o;
}
function loadSave(){
  var raw=null,o=null;
  try{raw=localStorage.getItem(SAVE_KEY)}catch(e){}
  if(raw){
    try{o=JSON.parse(raw)}catch(e){o=null}
    if(!o||typeof o!=='object'){try{localStorage.setItem(SAVE_KEY+'_bad',raw)}catch(e){}o=null}
  }
  var f=freshSave();
  if(!o)o=f;else o=migrate(o);
  /* sanitize known fields, keep unknown ones */
  o.wallet=num(o.wallet);o.xp=num(o.xp);
  var up={};UPG.forEach(function(u){var lv=num(o.up&&o.up[u.id]);if(lv)up[u.id]=Math.min(u.max,lv)});
  if(o.up&&typeof o.up==='object')for(var k in o.up)if(!(k in up)&&!UPG.some(function(u){return u.id===k}))up[k]=o.up[k];
  o.up=up;
  var it={};ITEMS.forEach(function(x){var n=num(o.items&&o.items[x.id]);if(n)it[x.id]=Math.min(x.max,n)});
  o.items=it;
  var st=o.stats&&typeof o.stats==='object'?o.stats:{};
  for(var s in f.stats)st[s]=num(st[s]);
  o.stats=st;
  o.stats.best=Math.max(o.stats.best,G.getBest(KEY));
  if(o.v<SAVE_V)o.v=SAVE_V;
  return o;
}
var save=loadSave();
var saveT=0;
function writeSave(){
  clearTimeout(saveT);saveT=0;
  try{localStorage.setItem(SAVE_KEY,JSON.stringify(save))}catch(e){}
}
function saveSoon(){if(!saveT)saveT=setTimeout(writeSave,800)}
function upLv(id){return save.up[id]||0}
function itemN(id){return save.items[id]||0}
/* level from total xp: Lv2 at 10, then each level needs 6 more than the last */
function lvNeed(lv){return 10+(lv-1)*6}
function lvInfo(xp){
  var lv=1,base=0;
  while(xp>=base+lvNeed(lv)){base+=lvNeed(lv);lv++}
  return {lv:lv,into:xp-base,need:lvNeed(lv)};
}
function maxLives(){return 3+upLv('heart')}
function U(){
  return {
    fryers:upLv('fryer4')?4:3,
    cookMul:Math.pow(0.85,upLv('fry')),
    burnAdd:1.6*upLv('burn'),
    patMul:1+0.1*upLv('seat'),
    drinkMul:Math.pow(0.7,upLv('drink')),
    tipMul:1+0.25*upLv('tip'),
    priceMul:1+0.1*upLv('menu')
  };
}
var up=U();
var best=save.stats.best;
var IMG='img/shop/';
var FOOD={
  fries:{name:'薯條',price:80,img:IMG+'fries.webp',bin:IMG+'bin-fries.webp'},
  loopy:{name:'捲捲薯',price:90,img:IMG+'loopy.webp',bin:IMG+'bin-loopy.webp'},
  pops:{name:'雞米花',price:100,img:IMG+'pops.webp',bin:IMG+'bin-pops.webp'},
  drink:{name:'飲料',price:45,img:IMG+'cup-cola.webp'}
};
var DRINK_IDS=['cola','sprite','tea'];
var DRINKS={
  cola:{id:'cola',name:'可樂',img:IMG+'cup-cola.webp',machine:IMG+'drink-cola.webp'},
  sprite:{id:'sprite',name:'雪碧',img:IMG+'cup-sprite.webp',machine:IMG+'drink-sprite.webp'},
  tea:{id:'tea',name:'紅茶',img:IMG+'cup-tea.webp',machine:IMG+'drink-tea.webp'}
};
var FLAV={
  onion:{name:'酸奶洋蔥',short:'洋蔥',img:IMG+'powder-onion.webp'},
  bbq:{name:'碳烤BBQ',short:'BBQ',img:IMG+'powder-bbq.webp'},
  cheese:{name:'香濃起司',short:'起司',img:IMG+'powder-cheese.webp'},
  chili:{name:'香辣BBQ',short:'香辣',img:IMG+'powder-chili.webp'}
};
var FOODS=['fries','loopy','pops'],FLAVS=['onion','bbq','cheese','chili'];
var SKINS=['a','b','c','d'];
var preImgs=[];
function preload(){
  var l=[IMG+'fryer-basket-empty.webp',IMG+'cup-empty.webp',IMG+'coin.webp',IMG+'trash.webp'];
  FOODS.forEach(function(k){l.push(FOOD[k].img,FOOD[k].bin);['cook','ready','burnt'].forEach(function(s){l.push(IMG+'fryer-'+k+'-'+s+'.webp')})});
  DRINK_IDS.forEach(function(k){l.push(DRINKS[k].img,DRINKS[k].machine)});
  FLAVS.forEach(function(k){l.push(FLAV[k].img)});
  SKINS.forEach(function(k){['idle','happy','angry'].forEach(function(m){l.push(IMG+'cust-'+k+'-'+m+'.webp')})});
  l.forEach(function(src){var i=new Image();i.src=src;preImgs.push(i)});
}
var run=false,paused=false,newBest=false,money=0,lost=0,pendingOver=0,fryers=[],trays=[],drinks=[],sel=null;
var heat=0,runServed=0,runXp=0,runLvUps=[],runSec=0;
var custs=[],spawnT=0,uid=1,last=0,raf=0,toastT=0,toastMsg='',dirty=true,coins=[];
function mark(){dirty=true}
function L(){
  /* difficulty follows base sales (heat), so a better menu price never makes the shop harder */
  var t=1-Math.exp(-Math.max(0,heat)/700);
  return {
    fryers:up.fryers,
    spawn:7.0-t*3.3,
    patience:Math.max(28,40-t*12)*up.patMul,
    cook:3.2*up.cookMul,
    burn:8.2+up.burnAdd,
    combo:0.18+t*0.5,
    drink:1.6*up.drinkMul
  };
}
function nextId(){return uid++}
function preventPage(e){if(ov&&!ov.hidden)return;e.preventDefault()}
wrap.addEventListener('touchmove',preventPage,{passive:false});

var MUTE_KEY='pcGameShopMuted';
var actx=null,master=null,meter=null,meterData=null,sizzles=[null,null,null],pourOff=0,unlocked=false;
var muted=false;
try{muted=localStorage.getItem(MUTE_KEY)==='1'}catch(e){}
function unlockAudio(){
  var bag=G.audio?G.audio.unlock():null;
  if(!bag){
    var AC=window.AudioContext||window.webkitAudioContext;
    if(!AC)return null;
    if(!actx){
      actx=new AC();
      master=actx.createGain();
      master.gain.value=muted?0:0.9;
      master.connect(actx.destination);
    }
  }else{
    actx=bag.ctx;master=bag.master;
  }
  if(!meter&&actx&&master){
    meter=actx.createAnalyser();
    meter.fftSize=2048;
    meterData=new Uint8Array(meter.fftSize);
    master.connect(meter);
  }
  if(actx&&actx.state==='suspended')actx.resume();
  unlocked=true;
  muted=G.audio?G.audio.muted:muted;
  return actx;
}
function syncMuteBtn(){
  if(!muteBtn)return;
  muteBtn.setAttribute('aria-pressed', muted?'true':'false');
  muteBtn.setAttribute('aria-label', muted?'已靜音，點擊開啟音效':'音效開啟，點擊靜音');
  muteBtn.title=muted?'已靜音':'音效開';
  muteBtn.textContent=muted?'靜音':'聲音';
}
function setMuted(on){
  if(G.audio)G.audio.setMuted(on);
  muted=G.audio?G.audio.muted:!!on;
  try{localStorage.setItem(MUTE_KEY, muted?'1':'0')}catch(e){}
  if(master&&actx&&!G.audio){
    var t=actx.currentTime;
    master.gain.cancelScheduledValues(t);
    master.gain.setValueAtTime(muted?0:0.9, t);
  }
  syncMuteBtn();
}
function toggleMute(e){
  if(e)e.stopPropagation();
  unlockAudio();
  setMuted(!muted);
}
function noiseBuf(sec){
  var n=Math.max(1,Math.floor(actx.sampleRate*sec));
  var b=actx.createBuffer(1,n,actx.sampleRate);
  var d=b.getChannelData(0);
  for(var i=0;i<n;i++)d[i]=Math.random()*2-1;
  return b;
}
function connectOut(node){node.connect(master)}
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
  o.connect(g);connectOut(g);o.start(t);o.stop(t+dur+0.05);
}
function noiseShot(dur,peak,hp,lp,q){
  if(!unlockAudio()||!master)return;
  var t=actx.currentTime;
  var src=actx.createBufferSource();
  src.buffer=noiseBuf(Math.max(0.08,dur));
  var f=actx.createBiquadFilter();
  f.type='bandpass';
  f.frequency.value=hp||1800;
  f.Q.value=q||0.8;
  if(lp){
    var l=actx.createBiquadFilter();
    l.type='lowpass';l.frequency.value=lp;
    src.connect(f);f.connect(l);
    var g=actx.createGain();
    env(g,t,peak,0.008,Math.max(0,dur-0.05),0.06);
    l.connect(g);connectOut(g);
  }else{
    var g=actx.createGain();
    env(g,t,peak,0.008,Math.max(0,dur-0.05),0.06);
    src.connect(f);f.connect(g);connectOut(g);
  }
  src.start(t);src.stop(t+dur+0.05);
}
function sfxDrop(){
  if(!unlockAudio())return;
  var t=actx.currentTime;
  oscTone('sine',180,70,0.16,0.28,0.005);
  noiseShot(0.22,0.22,900,2400,0.6);
  noiseShot(0.35,0.12,3200,8000,1.2);
}
function sfxPowder(){
  if(!unlockAudio())return;
  var t=actx.currentTime;
  for(var i=0;i<5;i++){
    (function(delay){
      var src=actx.createBufferSource();
      src.buffer=noiseBuf(0.12);
      var f=actx.createBiquadFilter();
      f.type='bandpass';f.frequency.value=3500+Math.random()*2500;f.Q.value=1.6;
      var g=actx.createGain();
      var tt=t+delay;
      env(g,tt,0.1,0.005,0.03,0.07);
      src.connect(f);f.connect(g);connectOut(g);
      src.start(tt);src.stop(tt+0.15);
    })(i*0.05);
  }
}
function sfxPour(){
  if(!unlockAudio())return;
  var t=actx.currentTime;
  pourOff=t+1.5;
  var src=actx.createBufferSource();
  src.buffer=noiseBuf(1.6);src.loop=false;
  var f=actx.createBiquadFilter();
  f.type='bandpass';f.Q.value=0.9;
  f.frequency.setValueAtTime(1400,t);
  f.frequency.exponentialRampToValueAtTime(700,t+1.35);
  var g=actx.createGain();
  g.gain.setValueAtTime(0,t);
  g.gain.linearRampToValueAtTime(0.16,t+0.08);
  g.gain.setValueAtTime(0.14,t+1.15);
  g.gain.exponentialRampToValueAtTime(0.0008,t+1.5);
  src.connect(f);f.connect(g);connectOut(g);
  src.start(t);src.stop(t+1.55);
}
function sfxDing(){
  if(!unlockAudio())return;
  oscTone('sine',1320,1320,0.18,0.2,0.005);
  oscTone('sine',1760,1760,0.22,0.16,0.008);
}
function sfxCoins(){
  if(!unlockAudio())return;
  var t=actx.currentTime;
  [0,0.07,0.14,0.22].forEach(function(dt,i){
    var o=actx.createOscillator();
    o.type='square';
    o.frequency.setValueAtTime(1800+i*220,t+dt);
    o.frequency.exponentialRampToValueAtTime(900+i*80,t+dt+0.09);
    var f=actx.createBiquadFilter();f.type='bandpass';f.frequency.value=2200;f.Q.value=4;
    var g=actx.createGain();
    env(g,t+dt,0.07,0.004,0.03,0.06);
    o.connect(f);f.connect(g);connectOut(g);
    o.start(t+dt);o.stop(t+dt+0.14);
  });
}
function sfxLeave(){
  if(!unlockAudio())return;
  oscTone('triangle',320,90,0.32,0.18,0.02);
  oscTone('sawtooth',180,70,0.4,0.08,0.03);
}
function sfxOver(){
  if(!unlockAudio())return;
  if(!actx)return;
  var t=actx.currentTime;
  [392,311,247].forEach(function(freq,i){
    var o=actx.createOscillator();
    o.type='triangle';o.frequency.value=freq;
    var g=actx.createGain();
    var tt=t+i*0.28;
    env(g,tt,0.16,0.02,0.22,0.18);
    o.connect(g);connectOut(g);o.start(tt);o.stop(tt+0.5);
  });
}
function sfxReady(){
  if(!unlockAudio()||!master)return;
  var t=actx.currentTime;
  function chime(freq,delay,dur,peak){
    var tt=t+delay;
    var o=actx.createOscillator();
    o.type='triangle';o.frequency.value=freq;
    var o2=actx.createOscillator();
    o2.type='sine';o2.frequency.value=freq*2;
    var g=actx.createGain();
    env(g,tt,peak,0.008,Math.max(0,dur-0.12),0.2);
    var g2=actx.createGain();
    env(g2,tt,peak*0.22,0.008,Math.max(0,dur-0.14),0.22);
    o.connect(g);connectOut(g);
    o2.connect(g2);connectOut(g2);
    o.start(tt);o.stop(tt+dur+0.1);
    o2.start(tt);o2.stop(tt+dur+0.1);
  }
  chime(1046.5,0,0.32,0.28);
  chime(784.0,0.18,0.42,0.26);
}
function sfxWarn(){
  if(!unlockAudio()||!master)return;
  var t=actx.currentTime;
  [0,0.11].forEach(function(dt){
    var o=actx.createOscillator();
    o.type='square';o.frequency.value=740;
    var f=actx.createBiquadFilter();
    f.type='lowpass';f.frequency.value=2000;
    var g=actx.createGain();
    env(g,t+dt,0.16,0.004,0.045,0.04);
    o.connect(f);f.connect(g);connectOut(g);
    o.start(t+dt);o.stop(t+dt+0.12);
  });
}
function startSizzle(i,state){
  if(!unlockAudio()||!master)return;
  var gain=state==='burnt'?0.045:(state==='ready'?0.035:0.05);
  var freq=state==='burnt'?1800:2800;
  if(sizzles[i]){
    var n=sizzles[i];
    var t=actx.currentTime;
    n.gain.gain.setTargetAtTime(gain,t,0.15);
    n.filt.frequency.setTargetAtTime(freq,t,0.15);
    return;
  }
  var src=actx.createBufferSource();
  src.buffer=noiseBuf(1.2);src.loop=true;
  var filt=actx.createBiquadFilter();
  filt.type='bandpass';filt.frequency.value=freq;filt.Q.value=0.7;
  var hp=actx.createBiquadFilter();
  hp.type='highpass';hp.frequency.value=800;
  var g=actx.createGain();
  g.gain.value=gain;
  var lfo=actx.createOscillator();
  lfo.type='sine';lfo.frequency.value=8+i*1.3;
  var lg=actx.createGain();lg.gain.value=gain*0.25;
  lfo.connect(lg);lg.connect(g.gain);
  src.connect(hp);hp.connect(filt);filt.connect(g);connectOut(g);
  src.start();lfo.start();
  sizzles[i]={src:src,filt:filt,gain:g,lfo:lfo,lg:lg};
}
function stopSizzle(i){
  var n=sizzles[i];
  if(!n)return;
  try{n.src.stop()}catch(e){}
  try{n.lfo.stop()}catch(e){}
  try{n.src.disconnect();n.filt.disconnect();n.gain.disconnect();n.lfo.disconnect();n.lg.disconnect()}catch(e){}
  sizzles[i]=null;
}
function stopAllSfx(){
  for(var i=0;i<sizzles.length;i++)stopSizzle(i);
}
function syncSizzle(){
  if(!fryers||!fryers.length){stopAllSfx();return}
  fryers.forEach(function(f,i){
    if(f.state==='cook'||f.state==='ready'||f.state==='burnt')startSizzle(i,f.state);
    else stopSizzle(i);
  });
}
function sfxPeak(){
  if(!meter||!meterData)return 0;
  meter.getByteTimeDomainData(meterData);
  var p=0;
  for(var i=0;i<meterData.length;i++){
    var v=Math.abs(meterData[i]-128)/128;
    if(v>p)p=v;
  }
  return p;
}
var SFX={drop:sfxDrop,sizzle:function(){startSizzle(0,'cook')},powder:sfxPowder,pour:sfxPour,ding:sfxDing,ready:sfxReady,warn:sfxWarn,coins:sfxCoins,leave:sfxLeave,over:sfxOver};
syncMuteBtn();


function icon(src,cls){return '<img src="'+src+'" alt="" draggable="false"'+(cls?' class="'+cls+'"':'')+'>'}
function drinkOf(it){return (it&&DRINKS[it.drink])?DRINKS[it.drink]:DRINKS.cola}
function itemImg(it){return it.type==='drink'?drinkOf(it).img:FOOD[it.type].img}
function itemHtml(it,cls){
  var flav=it.flavor?icon(FLAV[it.flavor].img,'flav'):'';
  var dust=it.flavor?'<i class="dust" aria-hidden="true"></i>':'';
  var extra=(cls||'')+(it.flavor?' flav-'+it.flavor:'');
  return '<div class="item '+extra+(it.burnt?' burnt':'')+'" data-id="'+it.id+'">'+icon(itemImg(it))+flav+dust+'</div>';
}
function skinSrc(skin,mood){return IMG+'cust-'+skin+'-'+mood+'.webp'}
function moodOf(c){
  if(c.leave==='ok')return 'happy';
  if(c.leave==='gone'||c.patience/c.maxP<=0.28)return 'angry';
  return 'idle';
}

function makeOrder(comboChance){
  function oneFood(){return {type:FOODS[Math.random()*FOODS.length|0],flavor:FLAVS[Math.random()*FLAVS.length|0],done:0}}
  function oneDrink(){return {type:'drink',drink:DRINK_IDS[Math.random()*DRINK_IDS.length|0],flavor:null,done:0}}
  var r=Math.random();
  if(r<comboChance)return [oneFood(),oneDrink()];
  return Math.random()<.22?[oneDrink()]:[oneFood()];
}

function resetRound(){
  spawnT=0.25;pendingOver=0;
  fryers=[];for(var i=0;i<up.fryers;i++)fryers.push({id:i,food:null,t:0,state:'empty'});
  sizzles.length=Math.max(sizzles.length,up.fryers);
  if(elFryers){elFryers.classList.toggle('four',up.fryers>3);elFryers.parentNode.classList.toggle('four',up.fryers>3)}
  syncItems();syncLv();
  trays=[null,null,null,null,null,null];
  drinks=DRINK_IDS.map(function(k){return {t:-1,cup:null,kind:k}});
  sel=null;custs=[];coins=[];
  elMoney.textContent='$'+money;
  syncLives();
  stopAllSfx();
  buildStations();
  render();
  syncSizzle();
}

function buildStations(){
  elRaws.innerHTML=FOODS.map(function(k){
    return '<button class="cell st raw" data-food="'+k+'" type="button" aria-label="'+FOOD[k].name+'">'+icon(FOOD[k].bin)+'</button>';
  }).join('');
  elFlavs.innerHTML=FLAVS.map(function(k){
    var lab=({onion:'洋蔥',bbq:'BBQ',cheese:'起司',chili:'香辣'}[k]||FLAV[k].name);
    return '<button class="cell st flav flav-'+k+'" data-flav="'+k+'" type="button" aria-label="'+lab+'">'+icon(FLAV[k].img)+'</button>';
  }).join('');
  [].forEach.call(elRaws.querySelectorAll('.raw'),function(btn){
    btn.addEventListener('click',function(){startFry(btn.getAttribute('data-food'))});
  });
  [].forEach.call(elFlavs.querySelectorAll('.flav'),function(btn){
    btn.addEventListener('click',function(){pickFlav(btn.getAttribute('data-flav'))});
  });
}

function startFry(food){
  if(!run)return;
  for(var i=0;i<fryers.length;i++){
    if(fryers[i].state==='empty'){
      fryers[i].food=food;fryers[i].t=0;fryers[i].state='cook';fryers[i].readySfx=false;fryers[i].warnSfx=false;
      sfxDrop();syncSizzle();
      render();return;
    }
  }
  toast('油鍋滿了');
}

function tapFryer(i){
  if(!run)return;
  var f=fryers[i];
  if(f.state==='ready'){
    var slot=-1;for(var p=0;p<trays.length;p++)if(!trays[p]){slot=p;break}
    if(slot<0){toast('餐區滿了');return}
    trays[slot]={id:nextId(),type:f.food,flavor:null,shaking:0};
    sel=trays[slot].id;
    f.food=null;f.t=0;f.state='empty';f.readySfx=false;f.warnSfx=false;
    syncSizzle();
    render();return;
  }
  if(f.state==='burnt'){
    f.food=null;f.t=0;f.state='empty';f.readySfx=false;f.warnSfx=false;
    syncSizzle();
    render();return;
  }
}

function pickFlav(k){
  if(!run)return;
  var slot=-1;
  if(sel!=null){
    for(var i=0;i<trays.length;i++){
      if(trays[i]&&trays[i].id===sel&&!trays[i].flavor&&!trays[i].shaking)slot=i;
    }
  }
  if(slot<0){
    for(var i=0;i<trays.length;i++){
      if(trays[i]&&!trays[i].flavor&&!trays[i].shaking){slot=i;break}
    }
  }
  if(slot<0){toast('先點一個待撒粉的紙盒');return}
  trays[slot].flavor=k;trays[slot].shaking=0.32;
  sfxPowder();
  render();
}

function takeDrink(i){
  if(!run)return;
  if(i==null)i=0;
  var m=drinks[i];
  if(!m)return;
  if(m.cup){
    if(autoServeItem(m.cup))return;
    sel=(sel===m.cup.id)?null:m.cup.id;
    render();return;
  }
  if(m.t>=0)return;
  m.t=0;sfxPour();render();
}

function trash(){
  if(!run)return;
  if(sel!=null){
    for(var i=0;i<trays.length;i++)if(trays[i]&&trays[i].id===sel&&!trays[i].shaking){trays[i]=null;sel=null;render();return}
    for(var i=0;i<drinks.length;i++)if(drinks[i].cup&&drinks[i].cup.id===sel){drinks[i].cup=null;sel=null;render();return}
  }
  toast('先點一份餐再丟');
}

function findItem(id){
  for(var i=0;i<trays.length;i++)if(trays[i]&&trays[i].id===id)return {it:trays[i],idx:i,kind:'tray'};
  for(var i=0;i<drinks.length;i++)if(drinks[i].cup&&drinks[i].cup.id===id)return {it:drinks[i].cup,idx:i,kind:'drink'};
  return null;
}
function removeFound(found){
  if(!found)return;
  if(found.kind==='tray')trays[found.idx]=null;
  else if(found.kind==='drink')drinks[found.idx].cup=null;
}

function spawnCoins(slot){
  coins.push({slot:slot,t:0.8});
  mark();
}

function serveTo(c, it, idx){
  if(c.arrive>0||c.leave)return false;
  var match=-1;
  for(var i=0;i<c.order.length;i++){
    var o=c.order[i];
    if(o.done)continue;
    if(o.type!==it.type)continue;
    if(o.type==='drink'){if((o.drink||'')!==(it.drink||''))continue;}
    else if(o.flavor!==it.flavor)continue;
    match=i;break;
  }
  if(match<0)return false;
  c.order[match].done=1;
  removeFound(findItem(it.id));
  sel=null;
  sfxDing();
  var leftover=c.order.filter(function(o){return !o.done});
  if(leftover.length===0){
    var base=0;
    c.order.forEach(function(o){base+=FOOD[o.type].price});
    var price=Math.round(base*up.priceMul);
    var tip=Math.round(price*0.28*up.tipMul*(c.patience/c.maxP));
    heat+=base;
    addMoney(price+tip);
    gainXp(c.order.length);
    runServed++;save.stats.served++;saveSoon();
    sfxCoins();
    toast('+$'+(price+tip)+(tip?(' 含小費 $'+tip):''));
    spawnCoins(c.slot);
    c.leave='ok';c.leaveT=0.7;
  }
  render();
  return true;
}

function autoServeItem(it){
  if(!it)return false;
  function remain(c){return c.order.filter(function(o){return !o.done}).length}
  var list=custs.slice().sort(function(a,b){
    var ra=remain(a),rb=remain(b);
    if(ra!==rb)return ra-rb;
    return a.patience-b.patience;
  });
  for(var i=0;i<list.length;i++){
    if(list[i].leave||list[i].arrive>0)continue;
    if(serveTo(list[i],it))return true;
  }
  return false;
}
function autoServe(id){
  var found=findItem(id);
  if(!found)return false;
  return autoServeItem(found.it);
}

function tapTray(id){
  if(!run)return;
  var found=findItem(id);
  if(found&&found.it&&found.it.shaking>0){found.it.serveQ=true;return}
  if(autoServe(id))return;
  sel=(sel===id)?null:id;
  render();
}

function tapCust(slot){
  if(!run||sel==null)return;
  var c=null;custs.forEach(function(x){if(x.slot===slot)c=x});
  var found=findItem(sel);
  if(!c||!found)return;
  if(!serveTo(c,found.it,found.idx))toast('不是這份');
}

function syncLives(){
  var mx=maxLives();
  if(elLost)elLost.textContent=String(lost);
  if(elLostMax)elLostMax.textContent=String(mx);
  if(elHearts){
    var html='';
    for(var i=0;i<mx;i++)html+='<i class="heart'+(i<lost?' off':'')+'" aria-hidden="true"></i>';
    elHearts.innerHTML=html;
  }
  if(elHearts&&elHearts.parentNode)elHearts.parentNode.setAttribute('aria-label','走掉 '+lost+'/'+mx);
}
function addMoney(n){
  money+=n;
  elMoney.textContent='$'+money;
  /* bank right away so leaving mid-shift never loses earnings */
  save.wallet+=n;save.stats.earned+=n;saveSoon();
}
function gainXp(n){
  var before=lvInfo(save.xp).lv;
  save.xp+=n;runXp+=n;
  var after=lvInfo(save.xp).lv;
  for(var lv=before+1;lv<=after;lv++){
    var bonus=100*lv;
    save.wallet+=bonus;runLvUps.push(lv);
    toast('店舖升到 Lv'+lv+'！獎勵 $'+bonus);sfxReady();
  }
  if(after!==before)writeSave();
  syncLv();
}
function syncLv(){
  var li=lvInfo(save.xp);
  if(elLv)elLv.innerHTML='Lv<b>'+li.lv+'</b><i style="width:'+Math.round(li.into/li.need*100)+'%"></i>';
}
function syncItems(){
  ITEMS.forEach(function(x){
    var b=d.getElementById(x.id+'Btn');if(!b)return;
    var n=itemN(x.id);
    b.hidden=!n;
    var c=b.querySelector('b');if(c)c.textContent=String(n);
  });
}
function useItem(id){
  if(!run||pendingOver>0)return;
  if(!itemN(id)){toast('可以在商店買');return}
  var used=false;
  if(id==='candy'){
    custs.forEach(function(c){if(!c.leave&&c.arrive<=0){c.patience=c.maxP;used=true}});
    if(used)toast('客人心情變好了');
  }else if(id==='bell'){
    var cfg=L();
    fryers.forEach(function(f){if(f.state==='cook'){f.t=cfg.cook;f.state='ready';f.readySfx=true;f.warnSfx=false;used=true}});
    if(used){toast('全部炸好了');sfxReady();syncSizzle()}
  }
  if(!used){toast(id==='candy'?'現在沒有客人在等':'油鍋裡沒有正在炸的');return}
  save.items[id]--;if(!save.items[id])delete save.items[id];
  writeSave();syncItems();mark();
}


function waitingPlateIndex(){
  if(sel!=null){
    for(var i=0;i<trays.length;i++){
      if(trays[i]&&trays[i].id===sel&&!trays[i].flavor&&!trays[i].shaking)return i;
    }
  }
  for(var i=0;i<trays.length;i++){
    if(trays[i]&&!trays[i].flavor&&!trays[i].shaking)return i;
  }
  return -1;
}

function toast(m){toastMsg=m;toastT=1.15}

function spawnCust(instant){
  if(custs.length>=SEATS)return;
  var used={};custs.forEach(function(c){used[c.slot]=1});
  var slot=0;for(;slot<SEATS;slot++)if(!used[slot])break;
  var usedSkin={};custs.forEach(function(c){usedSkin[c.skin]=1});
  var skin=SKINS.filter(function(s){return !usedSkin[s]})[0]||SKINS[Math.random()*SKINS.length|0];
  var cfg=L();
  custs.push({
    slot:slot,order:makeOrder(cfg.combo),patience:cfg.patience,maxP:cfg.patience,
    skin:skin,leave:null,leaveT:0,enter:0,fromDoor:!instant,arrive:instant?0:0.7
  });
  mark();
}

function seatLeft(slot){return CUST_MARGIN+(slot+0.5)*((100-2*CUST_MARGIN)/SEATS)}

function update(dt){
  var cfg=L();

  fryers.forEach(function(f){
    if(f.state==='cook'||f.state==='ready'){
      var prev=f.state;
      f.t+=dt;
      if(f.t>=cfg.burn)f.state='burnt';
      else if(f.t>=cfg.cook)f.state='ready';
      if(f.state!==prev){
        if(prev==='cook'&&f.state==='ready'&&!f.readySfx){f.readySfx=true;sfxReady();}
        syncSizzle();mark();
      }
      if(f.state==='ready'&&!f.warnSfx&&f.t>=cfg.burn-1.5){f.warnSfx=true;sfxWarn();}
    }
  });
  trays.forEach(function(p,i){
    if(!p||!(p.shaking>0))return;
    p.shaking-=dt;
    if(p.shaking<=0){
      p.shaking=0;sfxDing();mark();
      if(p.serveQ){p.serveQ=false;tapTray(p.id)}
    }
  });
  drinks.forEach(function(m,i){
    if(m.t<0)return;
    m.t+=dt;
    if(m.t>=cfg.drink){
      if(m.cup){m.t=cfg.drink-0.05;return}
      m.cup={id:nextId(),type:'drink',drink:m.kind||DRINK_IDS[i],flavor:null};m.t=-1;mark();
    }
  });
  custs.forEach(function(c){
    if(c.arrive>0){c.arrive-=dt;if(c.arrive<0)c.arrive=0;return}
    if(c.leave){c.leaveT-=dt;return}
    if(pendingOver>0)return;
    c.patience-=dt;
    if(c.patience<=0){
      c.leave='gone';c.leaveT=0.55;lost=Math.min(maxLives(),lost+1);syncLives();save.stats.lost++;saveSoon();
      sfxLeave();toast('客人走了');mark();
      if(lost>=maxLives())pendingOver=0.45;
    }
  });
  var n=custs.length;custs=custs.filter(function(c){return !(c.leave&&c.leaveT<=0)});if(custs.length!==n)mark();

  spawnT-=dt;
  if(spawnT<=0){spawnCust(false);spawnT=cfg.spawn;mark()}

  if(toastT>0)toastT-=dt;
  coins=coins.filter(function(x){x.t-=dt;return x.t>0});
  if(pendingOver>0){
    pendingOver-=dt;
    if(pendingOver<=0){gameOver();return}
  }
}

function render(){
  var cfg=L();
  var html='';
  for(var s=0;s<SEATS;s++){
    var c=null;custs.forEach(function(x){if(x.slot===s)c=x});
    if(!c)continue;
    var leaving=c.leave==='gone'?' leaving':(c.leave==='ok'?' happy-leave':'');
    var entering=c.fromDoor?' entering':'';
    html+='<button class="cust'+leaving+entering+'" data-slot="'+s+'" type="button" style="left:'+seatLeft(s)+'%">';
    if(c.arrive<=0 && !c.fromDoor){
      html+='<div class="bubble">';
      c.order.forEach(function(o){
        if(o.type==='drink'){
          var dk=drinkOf(o);
          html+='<span class="need drink-need drink-'+dk.id+(o.done?' done':'')+'" aria-label="'+dk.name+'">'+icon(dk.img)+'</span>';
        }else{
          var lab=(o.flavor&&FLAV[o.flavor]?FLAV[o.flavor].short+' ':'')+(FOOD[o.type]?FOOD[o.type].name:'');
          html+='<span class="need food-need'+(o.flavor?' flav-'+o.flavor:'')+(o.done?' done':'')+'" aria-label="'+lab+'">'+icon(FOOD[o.type].img)+(o.flavor?icon(FLAV[o.flavor].img,'flav'):'')+'</span>';
        }
      });
      html+='</div>';
      var pct=Math.max(0,c.patience/c.maxP);
      var col=pct>0.45?'#148c44':(pct>0.22?'#e0a800':'#c0392b');
      html+='<div class="pbar"><i style="width:'+(pct*100)+'%;background:'+col+'"></i></div>';
    }
    html+='<img class="body" src="'+skinSrc(c.skin,moodOf(c))+'" alt="" draggable="false">';
    coins.forEach(function(cn){
      if(cn.slot===s)html+='<img class="fly-coin" src="'+IMG+'coin.webp" alt="" draggable="false">';
    });
    html+='</button>';
  }
  elCusts.innerHTML=html;
  if(custs.some(function(c){return c.fromDoor})){
    requestAnimationFrame(function(){
      requestAnimationFrame(function(){
        custs.forEach(function(c){c.fromDoor=false});
        [].forEach.call(elCusts.querySelectorAll('.cust.entering'),function(el){el.classList.remove('entering')});
      });
    });
  }

  var waitI=waitingPlateIndex();
  var needFlav=waitI>=0;
  if(elFlavs)elFlavs.classList.toggle('need-flav',needFlav);
  if(elTrays)elTrays.classList.toggle('need-flav',needFlav);
  function slotHtml(it,i){
    var busy=it&&it.shaking>0?' busy':'';
    var flavCls=it&&it.flavor?' flav-'+it.flavor+' ready-serve':'';
    var filled=it?' filled':'';
    var waitCls=(i===waitI)?' wait-flav':'';
    var unseasoned=(it&&!it.flavor&&!it.shaking)?' unseasoned':'';
    var dish='<img class="dish empty-cup" src="'+IMG+'cup-empty.webp" alt="" draggable="false">';
    var sprinkles='';
    if(it&&it.shaking>0){
      sprinkles='<span class="sprinkles" aria-hidden="true">';
      for(var n=0;n<10;n++)sprinkles+='<i style="left:'+(8+n*8)+'%;animation-delay:'+(n*0.05)+'s"></i>';
      sprinkles+='</span>';
    }
    var hold=it?('<div class="hold">'+itemHtml(it,it.id===sel?'picked':'')+sprinkles+'</div>'):'';
    var arrow=(i===waitI)?'<i class="flav-arrow" aria-hidden="true"></i>':'';
    var aria=it?(it.flavor?'可出餐':'待撒粉'):'空紙盒';
    return '<button class="cell slot tray'+busy+flavCls+filled+waitCls+unseasoned+'" data-kind="tray" data-i="'+i+'" type="button" aria-label="'+aria+'">'+dish+hold+arrow+'</button>';
  }
  if(elTrays){
    elTrays.innerHTML=trays.map(function(it,i){return slotHtml(it,i)}).join('');
  }

  elFryers.innerHTML=fryers.map(function(f,i){
    var st=f.state;
    var lab=st==='empty'?'空':(st==='cook'?'油炸中':(st==='ready'?'好了':(st==='burnt'?'焦了':'')));
    var pct=0;
    if(st==='cook')pct=Math.min(100,(f.t/cfg.cook)*100);
    else if(st==='ready'||st==='burnt')pct=100;
    var art=(!f.food||st==='empty')?IMG+'fryer-basket-empty.webp':(IMG+'fryer-'+f.food+'-'+(st==='burnt'?'burnt':(st==='ready'?'ready':'cook'))+'.webp');
    var fx='<span class="bubbles" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i></span>'
      +'<span class="heat" aria-hidden="true"><i></i><i></i><i></i></span>'
      +'<span class="smoke" aria-hidden="true"><i></i><i></i><i></i><i></i></span>';
    return '<button class="cell fryer '+st+'" data-i="'+i+'" type="button"><span class="ring" style="--p:'+pct+'"></span><img class="art" src="'+art+'" alt="" draggable="false">'+fx+'<span class="plab">'+lab+'</span></button>';
  }).join('');

  elDrinks.innerHTML=drinks.map(function(m,i){
    var kind=m.kind||DRINK_IDS[i];
    var dk=DRINKS[kind];
    var fillPct=m.t<0?0:Math.min(1,m.t/cfg.drink);
    var st=m.cup?'ready':(m.t>=0?'busy':'idle');
    var cup=m.cup?'<img class="cup-out item'+(m.cup.id===sel?' picked':'')+'" data-id="'+m.cup.id+'" src="'+drinkOf(m.cup).img+'" alt="" draggable="false">':'<img class="cup-badge" src="'+dk.img+'" alt="" draggable="false">';
    return '<button class="cell drink-eq kind-'+kind+' is-'+st+(m.t>=0?' busy':'')+'" data-i="'+i+'" type="button" aria-label="'+dk.name+'"><img class="art" src="'+dk.machine+'" alt="" draggable="false"><i class="drink-fill" style="height:'+(fillPct*22)+'px"></i>'+cup+'</button>';
  }).join('');

  var tip=d.getElementById('toast');
  if(!tip){
    tip=d.createElement('div');tip.id='toast';tip.className='toast';
    d.getElementById('stage').appendChild(tip);
  }
  syncToast(tip);
}
function syncToast(tip){
  var cls='toast'+(toastT>0?' on':'');
  if(tip.textContent!==toastMsg)tip.textContent=toastMsg;
  if(tip.className!==cls)tip.className=cls;
}

/* one listener per container, so a tap still lands if the buttons were re-rendered mid-tap */
function hitIn(box,e,q){
  var t=e.target&&e.target.closest?e.target.closest(q):null;
  if((!t||!box.contains(t))&&e.target===box&&e.clientX!=null){
    var p=d.elementFromPoint(e.clientX,e.clientY);
    t=p&&p.closest?p.closest(q):null;
  }
  return t&&box.contains(t)?t:null;
}
function itemTap(e,box){
  var it=hitIn(box,e,'.item[data-id]');
  if(!it)return false;
  tapTray(+it.getAttribute('data-id'));
  return true;
}
elCusts.addEventListener('click',function(e){var b=hitIn(elCusts,e,'.cust[data-slot]');if(b)tapCust(+b.getAttribute('data-slot'))});
elTrays.addEventListener('click',function(e){
  if(skipClick){skipClick=false;return}
  if(itemTap(e,elTrays))return;
  var b=hitIn(elTrays,e,'.slot.tray[data-i]');
  if(b){var i=+b.getAttribute('data-i');if(trays[i])tapTray(trays[i].id)}
});
elFryers.addEventListener('click',function(e){var b=hitIn(elFryers,e,'.fryer[data-i]');if(b)tapFryer(+b.getAttribute('data-i'))});
elDrinks.addEventListener('click',function(e){
  if(skipClick){skipClick=false;return}
  if(itemTap(e,elDrinks))return;
  var b=hitIn(elDrinks,e,'.drink-eq[data-i]');
  if(b)takeDrink(+b.getAttribute('data-i'));
});
function itemDown(box){
  box.addEventListener('pointerdown',function(e){
    var it=e.target&&e.target.closest?e.target.closest('.item[data-id]'):null;
    if(it&&box.contains(it))onDragStart(e,+it.getAttribute('data-id'),it);
  });
}
itemDown(elTrays);itemDown(elDrinks);
/* a drag that ended without a click must not swallow the next tap */
d.addEventListener('pointerdown',function(){skipClick=false},true);

var drag=null,skipClick=false,ghost=null;
function onDragStart(e,id,el){
  if(!run)return;
  try{el.setPointerCapture(e.pointerId)}catch(_){}
  drag={id:id,x:e.clientX,y:e.clientY,moved:false};
}
function onDragMove(e){
  if(!drag)return;
  var dx=e.clientX-drag.x,dy=e.clientY-drag.y;
  if(!drag.moved&&dx*dx+dy*dy<144)return;
  drag.moved=true;
  if(!ghost){
    var src=d.querySelector('.item[data-id="'+drag.id+'"], .cup-out[data-id="'+drag.id+'"]');
    if(!src)return;
    ghost=src.cloneNode(true);
    ghost.classList.add('ghost');
    d.body.appendChild(ghost);
  }
  ghost.style.left=(e.clientX-24)+'px';
  ghost.style.top=(e.clientY-24)+'px';
}
function onDragEnd(e){
  if(!drag)return;
  var info=drag;drag=null;
  if(ghost){ghost.remove();ghost=null}
  if(!info.moved)return;
  skipClick=true;
  var top=d.elementFromPoint(e.clientX,e.clientY);
  var btn=top&&top.closest?top.closest('.cust'):null;
  if(btn){
    sel=info.id;
    tapCust(+btn.getAttribute('data-slot'));
  }
}
d.addEventListener('pointermove',onDragMove);
d.addEventListener('pointerup',onDragEnd);
d.addEventListener('pointercancel',onDragEnd);

function paint(){
  var cfg=L();
  fryers.forEach(function(f,i){
    var el=d.querySelector('.fryer[data-i="'+i+'"]');
    if(!el)return;
    var cook=0,pct=0;
    if(f.state==='cook'){cook=Math.min(1,f.t/cfg.cook);pct=cook*100;}
    else if(f.state==='ready'||f.state==='burnt'){cook=1;pct=100;}
    el.style.setProperty('--cook',cook.toFixed(3));
    var ring=el.querySelector('.ring');
    if(ring)ring.style.setProperty('--p',String(pct));
  });
  custs.forEach(function(c){
    var bar=d.querySelector('.cust[data-slot="'+c.slot+'"] .pbar i');
    var body=d.querySelector('.cust[data-slot="'+c.slot+'"] .body');
    var el=d.querySelector('.cust[data-slot="'+c.slot+'"]');
    if(el&&!c.fromDoor)el.classList.remove('entering');
    if(body){
      var src=skinSrc(c.skin,moodOf(c));
      if(body.getAttribute('src')!==src)body.setAttribute('src',src);
    }
    if(!bar||c.leave)return;
    var pct=Math.max(0,c.patience/c.maxP);
    bar.style.width=(pct*100)+'%';
    bar.style.background=pct>0.45?'#148c44':(pct>0.22?'#e0a800':'#c0392b');
  });
  var cfgP=L();
  drinks.forEach(function(m,i){
    var fill=d.querySelector('.drink-eq[data-i="'+i+'"] .drink-fill');
    if(fill)fill.style.height=((m.t<0?0:Math.min(1,m.t/cfgP.drink))*22)+'px';
  });
  var tip=d.getElementById('toast');
  if(tip)syncToast(tip);
}

function loop(ts){
  if(!run)return;
  var dt=Math.min((ts-last)/1000,.05);last=ts;
  runSec+=dt;
  update(dt);
  if(dirty){render();dirty=false}
  paint();
  if(run)raf=requestAnimationFrame(loop);
}

function showHud(on){
  if(pauseBtn)pauseBtn.hidden=!on;
  if(hud)hud.hidden=!on;
  if(on)d.body.classList.add('playing');
  else d.body.classList.remove('playing');
}
function saveBest(){
  if(money>best){best=money;newBest=true;G.setBest(KEY,best)}
  var st=save.stats;
  if(money>st.best)st.best=money;
  if(runServed>st.bestServed)st.bestServed=runServed;
  if(runSec>0){st.playSec+=Math.round(runSec);runSec=0}
  writeSave();
}
function showAgain(on){if(again)again.style.display=on?'':'none'}
function showMenuBtns(on){
  if(shopOpen)shopOpen.style.display=on?'':'none';
  if(recOpen)recOpen.style.display=on?'':'none';
}
function fmt(n){return '$'+Math.round(n).toLocaleString('zh-TW')}
function profileHtml(){
  var li=lvInfo(save.xp);
  return '<div class="pf-lv">店舖 <b>Lv'+li.lv+'</b><span class="pf-bar"><i style="width:'+Math.round(li.into/li.need*100)+'%"></i></span><small>'+li.into+'/'+li.need+'</small></div>'
    +'<div class="pf-row"><span>存款 <b>'+fmt(save.wallet)+'</b></span><span>最高 <b>'+fmt(save.stats.best)+'</b></span></div>';
}
function showProfile(on){
  if(!elProfile)return;
  elProfile.hidden=!on;
  if(on)elProfile.innerHTML=profileHtml();
}
function affordableCount(){
  var li=lvInfo(save.xp).lv,n=0;
  UPG.forEach(function(u){var lv=upLv(u.id);if(lv<u.max&&li>=u.need[lv]&&save.wallet>=u.cost[lv])n++});
  return n;
}
function syncShopBtn(){
  if(!shopOpen)return;
  var n=affordableCount();
  shopOpen.innerHTML='商店'+(n?'<span class="dot">'+n+'</span>':'');
}
function homeScreen(){
  ov.classList.add('shopstart');
  ovT.textContent='薯條小店長';
  ovS.textContent='不限時間，一直營業。客人耐心用完走掉算 1 次，滿 '+maxLives()+' 次就打烊。請橫放手機遊玩。';
  var first=!save.stats.runs;
  if(how)how.hidden=!first;
  showProfile(!first);
  if(fine)fine.hidden=false;
  go.textContent='開始營業';showAgain(false);showMenuBtns(true);syncShopBtn();
  ov.hidden=false;
}
function pauseGame(){
  if(!run||pendingOver>0)return;
  run=false;paused=true;cancelAnimationFrame(raf);stopAllSfx();
  if(G.audio)G.audio.stopBgm();
  saveBest();
  if(drag){drag=null;if(ghost){ghost.remove();ghost=null}}
  ov.classList.remove('runstart','shopstart');if(how)how.hidden=true;if(fine)fine.hidden=true;showProfile(false);
  showHud(false);
  ovT.textContent='暫停中';ovS.innerHTML='營業額 $'+money+'，走掉 '+lost+'/'+maxLives()+'<br>錢已經存進存款，點「繼續」接著營業';
  go.textContent='繼續';go.dataset.next='';showAgain(true);showMenuBtns(false);ov.hidden=false;
}
function resume(){
  if(!paused)return;
  paused=false;run=true;
  unlockAudio();
  if(G.audio)G.audio.startBgm('shop');
  ov.hidden=true;showAgain(false);
  showHud(true);
  mark();syncSizzle();
  last=performance.now();
  cancelAnimationFrame(raf);
  raf=requestAnimationFrame(loop);
}

function start(){
  unlockAudio();
  if(G.audio)G.audio.startBgm('shop');
  closePanel();
  up=U();
  money=0;lost=0;heat=0;runServed=0;runXp=0;runLvUps=[];runSec=0;pendingOver=0;run=true;paused=false;newBest=false;
  save.stats.runs++;writeSave();
  showAgain(false);showMenuBtns(false);ov.hidden=true;ov.classList.remove('runstart','shopstart');
  if(how)how.hidden=true;if(fine)fine.hidden=true;showProfile(false);
  showHud(true);
  resetRound();
  last=performance.now();
  cancelAnimationFrame(raf);
  raf=requestAnimationFrame(loop);
}

function pauseEnd(title,msg,againTxt){
  run=false;paused=false;showAgain(false);cancelAnimationFrame(raf);stopAllSfx();
  if(G.audio)G.audio.stopBgm();
  toastT=0;toastMsg='';
  var tip=d.getElementById('toast');
  if(tip){tip.textContent='';tip.className='toast'}
  ov.classList.remove('runstart','shopstart');
  if(how)how.hidden=true;if(fine)fine.hidden=true;showProfile(false);
  showHud(false);
  ovT.textContent=title;
  ovS.innerHTML=msg;go.textContent=againTxt;showMenuBtns(true);syncShopBtn();ov.hidden=false;
}

function gameOver(){
  stopAllSfx();sfxOver();
  saveBest();var nb=newBest;
  var li=lvInfo(save.xp);
  var lvLine=runLvUps.length?'<span class="lvup">店舖升到 Lv'+runLvUps[runLvUps.length-1]+'！</span>':'';
  pauseEnd('打烊了',
    '營業額 <span class="big">$'+money+'</span>'+(nb?' <span class="lvup">新紀錄！</span>':'')+'<br>'
    +'<span class="sum">服務 '+runServed+' 桌・經驗 +'+runXp+'・存款 '+fmt(save.wallet)+'</span> '+lvLine
    +'<span class="pf-bar wide"><i style="width:'+Math.round(li.into/li.need*100)+'%"></i></span>'
    +(affordableCount()?'<span class="hint">有升級可以買了，去商店看看</span>':'')+G.pickHtml(),
    '再玩一次');
}

/* ---------- shop / records panel ---------- */
var tab='up',resetArm=false;
function openPanel(t){
  tab=t||'up';resetArm=false;
  panel.hidden=false;renderPanel();
}
function closePanel(){
  if(!panel||panel.hidden)return;
  panel.hidden=true;
  if(!run&&!paused){
    if(ov.classList.contains('shopstart'))homeScreen();
    else{syncShopBtn();var h=ovS.querySelector('.hint');if(h&&!affordableCount())h.remove()}
  }
}
function renderPanel(){
  if(!panel||panel.hidden)return;
  var li=lvInfo(save.xp);
  spWallet.innerHTML='Lv'+li.lv+'・存款 <b>'+fmt(save.wallet)+'</b>';
  [].forEach.call(spTabs.querySelectorAll('button'),function(b){b.classList.toggle('on',b.getAttribute('data-tab')===tab)});
  var h='';
  if(tab==='up'){
    h='<div class="sp-grid">';
    UPG.forEach(function(u){
      var lv=upLv(u.id),maxed=lv>=u.max,need=maxed?0:u.need[lv],cost=maxed?0:u.cost[lv];
      var locked=!maxed&&li.lv<need,poor=!maxed&&!locked&&save.wallet<cost;
      var pips='';for(var i=0;i<u.max;i++)pips+='<i'+(i<lv?' class="on"':'')+'></i>';
      var btn=maxed?'<span class="sp-buy done">已滿級</span>'
        :locked?'<span class="sp-buy lock">Lv'+need+' 解鎖</span>'
        :'<button class="sp-buy'+(poor?' poor':'')+'" type="button" data-buy="'+u.id+'">'+fmt(cost)+'</button>';
      h+='<div class="sp-card'+(maxed?' maxed':'')+(locked?' locked':'')+'"><b>'+u.name+'</b><span class="pips">'+pips+'</span><p>'+u.desc+'</p>'+btn+'</div>';
    });
    h+='</div>';
  }else if(tab==='items'){
    h='<div class="sp-grid two">';
    ITEMS.forEach(function(x){
      var n=itemN(x.id),full=n>=x.max,poor=save.wallet<x.cost;
      h+='<div class="sp-card"><b>'+x.name+'</b><span class="own">持有 '+n+'/'+x.max+'</span><p>'+x.desc+'。有道具時，按鈕會出現在上方。</p>'
        +(full?'<span class="sp-buy done">帶不下了</span>':'<button class="sp-buy'+(poor?' poor':'')+'" type="button" data-item="'+x.id+'">'+fmt(x.cost)+'</button>')+'</div>';
    });
    h+='</div>';
  }else if(tab==='rec'){
    var st=save.stats,min=Math.floor(st.playSec/60);
    var rows=[['店舖等級','Lv'+li.lv+'（'+li.into+'/'+li.need+'）'],['最高營業額',fmt(st.best)],['一天最多服務',st.bestServed+' 桌'],
      ['營業天數',st.runs+' 天'],['總共服務',st.served+' 桌'],['總營業額',fmt(st.earned)],['走掉的客人',st.lost+' 桌'],['營業時間',min+' 分鐘']];
    h='<div class="sp-stats">'+rows.map(function(r){return '<div><span>'+r[0]+'</span><b>'+r[1]+'</b></div>'}).join('')+'</div>'
      +'<div class="sp-foot"><small>紀錄自動存在這支手機的瀏覽器，清除瀏覽器資料會不見。</small><button type="button" class="sp-reset'+(resetArm?' arm':'')+'" data-reset="1">'+(resetArm?'再點一次就清除全部':'清除全部進度')+'</button></div>';
  }else{
    h='<div class="how sp-how">'+(how?how.innerHTML:'')+'<div><span>＋</span> 每送完一桌會拿到經驗，升等會解鎖更多升級，還會拿到獎勵金</div></div>';
  }
  spBody.innerHTML=h;
  spBody.scrollTop=0;
}
function buyUpg(id){
  var u=null;UPG.forEach(function(x){if(x.id===id)u=x});if(!u)return;
  var lv=upLv(id);if(lv>=u.max)return;
  if(lvInfo(save.xp).lv<u.need[lv])return;
  var cost=u.cost[lv];
  if(save.wallet<cost){flashPanel('存款還不夠');return}
  save.wallet-=cost;save.up[id]=lv+1;writeSave();
  sfxCoins();flashPanel(u.name+' 升到 '+(lv+1)+' 級');
  renderPanel();
}
function buyItem(id){
  var x=null;ITEMS.forEach(function(y){if(y.id===id)x=y});if(!x)return;
  if(itemN(id)>=x.max)return;
  if(save.wallet<x.cost){flashPanel('存款還不夠');return}
  save.wallet-=x.cost;save.items[id]=itemN(id)+1;writeSave();
  sfxCoins();flashPanel('買了 '+x.name);
  renderPanel();syncItems();
}
function resetAll(){
  if(!resetArm){resetArm=true;renderPanel();return}
  save=freshSave();best=0;writeSave();G.setBest(KEY,0);
  up=U();resetArm=false;tab='up';renderPanel();flashPanel('已清除，從 Lv1 重新開始');
}
var flashT=0;
function flashPanel(m){
  var f=d.getElementById('spFlash');
  if(!f){f=d.createElement('div');f.id='spFlash';f.className='sp-flash';panel.appendChild(f)}
  f.textContent=m;f.classList.add('on');
  clearTimeout(flashT);flashT=setTimeout(function(){f.classList.remove('on')},1300);
}
/* touch-action:none on the page blocks native scroll, so drag the panel body by hand.
   In portrait the stage is rotated -90deg, so the panel's own y axis runs along the screen's x. */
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
    var t=e.target.closest?e.target.closest('[data-buy],[data-item],[data-reset]'):null;
    if(!t)return;
    unlockAudio();
    if(t.hasAttribute('data-buy'))buyUpg(t.getAttribute('data-buy'));
    else if(t.hasAttribute('data-item'))buyItem(t.getAttribute('data-item'));
    else resetAll();
  });
}
if(spTabs)spTabs.addEventListener('click',function(e){
  var b=e.target.closest?e.target.closest('[data-tab]'):null;
  if(b){tab=b.getAttribute('data-tab');resetArm=false;renderPanel()}
});
if(spClose)spClose.addEventListener('click',closePanel);
if(shopOpen)shopOpen.addEventListener('click',function(){unlockAudio();openPanel('up')});
if(recOpen)recOpen.addEventListener('click',function(){openPanel('rec')});
ITEMS.forEach(function(x){
  var b=d.getElementById(x.id+'Btn');
  if(b)b.addEventListener('click',function(e){e.stopPropagation();useItem(x.id)});
});

go.addEventListener('click',function(){
  unlockAudio();
  if(paused)resume();else start();
});
if(again)again.addEventListener('click',function(){unlockAudio();start()});
function firstUnlock(){unlockAudio();d.removeEventListener('pointerdown',firstUnlock,true)}
d.addEventListener('pointerdown',firstUnlock,true);
if(G.audio){G.audio.configure({key:MUTE_KEY,button:muteBtn});muted=G.audio.muted;syncMuteBtn()}
else if(muteBtn)muteBtn.addEventListener('click',toggleMute);

if(trashBtn)trashBtn.addEventListener('click',trash);
if(pauseBtn)pauseBtn.addEventListener('click',pauseGame);
d.addEventListener('visibilitychange',function(){
  if(d.hidden&&run)pauseGame();
});
G.saveOnLeave(function(){if(run||paused)saveBest();else writeSave()});

window.PCShop={
  start:start,
  startFry:startFry,
  tapFryer:tapFryer,
  pickFlav:pickFlav,
  takeDrink:takeDrink,
  advance:function(sec){
    if(!run)return;
    update(sec);
    if(dirty){render();dirty=false}
    paint();
  },
  seed:function(){
    if(!fryers.length)return;
    startFry('fries');
    startFry('loopy');
    startFry('pops');
    if(fryers[0])fryers[0].t=2.2;
    if(fryers[1])fryers[1].t=1.8;
    if(fryers[2])fryers[2].t=1.4;
    trays[0]={id:nextId(),type:'fries',flavor:null,shaking:0};
    sel=trays[0].id;
    trays[1]={id:nextId(),type:'loopy',flavor:'cheese',shaking:0};
    drinks[0].cup={id:nextId(),type:'drink',drink:'cola',flavor:null};
    drinks[1].cup={id:nextId(),type:'drink',drink:'sprite',flavor:null};
    drinks[2].t=0.7;
    while(custs.length<4)spawnCust(true);
    if(custs[0])custs[0].order=[{type:'fries',flavor:'onion',done:0},{type:'drink',drink:'cola',flavor:null,done:0}];
    if(custs[1])custs[1].order=[{type:'drink',drink:'tea',flavor:null,done:0}];
    if(custs[2])custs[2].order=[{type:'loopy',flavor:'cheese',done:0},{type:'drink',drink:'sprite',flavor:null,done:0}];
    if(custs[3])custs[3].order=[{type:'pops',flavor:'bbq',done:0}];
    lost=0;syncLives();
    custs.forEach(function(c){c.enter=0;c.fromDoor=false;c.arrive=0});
    mark();render();paint();
  },
  seedServe:function(){
    if(!run)start();
    trays=[null,null,null,null,null,null];
    trays[0]={id:nextId(),type:'fries',flavor:'onion',shaking:0};
    trays[1]={id:nextId(),type:'loopy',flavor:'cheese',shaking:0};
    trays[2]={id:nextId(),type:'pops',flavor:'chili',shaking:0};
    if(fryers[0]){fryers[0].food='fries';fryers[0].t=2.4;fryers[0].state='cook';}
    if(fryers[1]){fryers[1].food='loopy';fryers[1].t=1.8;fryers[1].state='cook';}
    if(fryers[2]){fryers[2].food='pops';fryers[2].t=1.2;fryers[2].state='cook';}
    while(custs.length<4)spawnCust(true);
    custs.forEach(function(c){c.enter=0;c.fromDoor=false;c.arrive=0});
    lost=0;syncLives();
    mark();render();paint();
  },
  plateReady:function(){
    if(!custs.length)spawnCust(true);
    var c=custs[0];
    var o=c.order.filter(function(x){return !x.done})[0]||c.order[0];
    var slot=-1;for(var i=0;i<trays.length;i++)if(!trays[i]){slot=i;break}
    if(slot<0)slot=0;
    if(o.type==='drink'){
      trays[slot]={id:nextId(),type:'drink',drink:o.drink,flavor:null,shaking:0};
    }else{
      trays[slot]={id:nextId(),type:o.type,flavor:o.flavor,shaking:0};
    }
    mark();render();paint();
  },
  pay:function(){
    for(var i=0;i<trays.length;i++)if(trays[i]&&trays[i].flavor&&autoServeItem(trays[i]))return;
    for(var i=0;i<drinks.length;i++)if(drinks[i].cup&&autoServeItem(drinks[i].cup))return;
  },
  hurryWalks:function(){
    custs.forEach(function(c){c.patience=0.05});
  },
  seatCustomers:function(orders){
    if(!run)start();
    while(custs.length<SEATS)spawnCust(true);
    custs.forEach(function(c,i){
      c.fromDoor=false;c.arrive=0;c.enter=0;c.leave=null;c.patience=c.maxP;
      if(orders&&orders[i]){
        c.order=orders[i].map(function(o){return {type:o.type,flavor:o.flavor||null,drink:o.drink||null,done:o.done||0}});
      }
    });
    mark();render();paint();
  },
  end:function(){lost=3;syncLives();gameOver();},
  save:function(){return JSON.parse(JSON.stringify(save))},
  give:function(n){save.wallet+=n;writeSave();renderPanel();syncShopBtn()},
  info:function(){return {run:run,heat:heat,money:money,lost:lost,trays:trays.filter(Boolean).length,ready:trays.filter(function(x){return x&&x.flavor}).length,custs:custs.length,fryers:fryers.map(function(f){return {state:f.state,t:f.t,readySfx:!!f.readySfx,warnSfx:!!f.warnSfx}}),level:L()}},
  sfx:{
    unlock:unlockAudio,
    play:function(name){if(SFX[name])SFX[name]()},
    names:['drop','sizzle','powder','pour','ding','ready','warn','coins','leave','over'],
    muted:function(){return muted},
    setMuted:setMuted,
    ctxState:function(){return actx?actx.state:'none'},
    sizzleActive:function(){return sizzles.map(function(n){return !!n})},
    peak:sfxPeak,
    key:MUTE_KEY
  },
  audio:function(){return G.audio?G.audio.info():null}
};

lost=0;money=0;resetRound();
preload();
writeSave();
homeScreen();
})();
