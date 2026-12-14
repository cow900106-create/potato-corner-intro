/* Fullscreen for 薯條小店長 升級版.
   Android / iPad / computer: goes fullscreen on 開始營業, plus a 全螢幕 button.
   iPhone Safari cannot make a web page fullscreen, so the button explains
   adding the game to the home screen, which opens it without browser bars. */
(function(){
var d=document,de=d.documentElement,nav=navigator;
var canFs=!!(d.fullscreenEnabled||d.webkitFullscreenEnabled)&&!!(de.requestFullscreen||de.webkitRequestFullscreen);
function standalone(){
  try{if(matchMedia('(display-mode: fullscreen)').matches||matchMedia('(display-mode: standalone)').matches)return true}catch(e){}
  return nav.standalone===true;
}
var ios=/iPad|iPhone|iPod/.test(nav.userAgent)||(nav.platform==='MacIntel'&&nav.maxTouchPoints>1);
function isFs(){return !!(d.fullscreenElement||d.webkitFullscreenElement)}
function lockLand(){try{var o=screen.orientation;if(o&&o.lock)o.lock('landscape').catch(function(){})}catch(e){}}
function enter(){
  if(!canFs||isFs()||standalone())return;
  try{
    var p=de.requestFullscreen?de.requestFullscreen({navigationUI:'hide'}):de.webkitRequestFullscreen();
    if(p&&p.then)p.then(lockLand,function(){});else lockLand();
  }catch(e){}
}
function leave(){try{(d.exitFullscreen||d.webkitExitFullscreen).call(d)}catch(e){}}

/* auto fullscreen when a shift starts (needs the player's tap) */
d.addEventListener('click',function(e){
  var t=e.target&&e.target.closest&&e.target.closest('#go,#again');
  if(t)enter();
},true);

/* the button on the start / closing screen */
var ov=d.getElementById('ov');if(!ov)return;
var btn=d.createElement('button');
btn.type='button';btn.className='fsbtn';btn.id='fsBtn';
var tip=d.createElement('div');
tip.className='fstip';tip.hidden=true;
tip.innerHTML='<p><b>iPhone 要全螢幕玩</b></p><p>iPhone 的 Safari 不讓網頁自己變全螢幕。按下方的分享鍵，選「加入主畫面」，之後從桌面的「店長升級版」圖示打開，就會是全螢幕。</p><p class="fstip-s">從桌面打開時，進度會重新開始一次（跟 Safari 裡的分開存）。</p><button type="button" class="btn">知道了</button>';
function sync(){
  if(standalone()){btn.hidden=true;return}
  if(canFs){btn.hidden=false;btn.textContent=isFs()?'離開全螢幕':'全螢幕';return}
  btn.hidden=!ios;btn.textContent='全螢幕';
}
btn.addEventListener('click',function(e){
  e.stopPropagation();
  if(canFs){isFs()?leave():enter();return}
  tip.hidden=false;
});
tip.querySelector('button').addEventListener('click',function(e){e.stopPropagation();tip.hidden=true});
ov.appendChild(btn);ov.appendChild(tip);
d.addEventListener('fullscreenchange',sync);
d.addEventListener('webkitfullscreenchange',sync);
sync();
window.PCFs={canFs:canFs,isFs:isFs,enter:enter,leave:leave};
})();
