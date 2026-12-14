/* Fullscreen for 薯條小店長 升級版.
   Android / iPad / computer: goes fullscreen on 開始營業, plus a 全螢幕 button.
   Where a page cannot go fullscreen (iPhone Safari, in-app browsers), the
   button and a line on the start screen explain what to do instead. */
(function(){
var d=document,de=d.documentElement,nav=navigator,ua=nav.userAgent||'';
var canFs=!!(d.fullscreenEnabled||d.webkitFullscreenEnabled)&&!!(de.requestFullscreen||de.webkitRequestFullscreen);
function standalone(){
  try{if(matchMedia('(display-mode: fullscreen)').matches||matchMedia('(display-mode: standalone)').matches)return true}catch(e){}
  return nav.standalone===true;
}
var ios=/iPad|iPhone|iPod/.test(ua)||(nav.platform==='MacIntel'&&nav.maxTouchPoints>1);
var inApp=/Line\/|FBAN|FBAV|FB_IAB|Instagram|Messenger|MicroMessenger|Claude|; wv\)/i.test(ua)||(ios&&!/Safari\//.test(ua));
function isFs(){return !!(d.fullscreenElement||d.webkitFullscreenElement)}
function lockLand(){try{var o=screen.orientation;if(o&&o.lock)o.lock('landscape').catch(function(){})}catch(e){}}
var tip,failed=false;
function enter(showTipOnFail){
  if(isFs()||standalone())return;
  if(!canFs){if(showTipOnFail)openTip();return}
  try{
    var p=de.requestFullscreen?de.requestFullscreen({navigationUI:'hide'}):de.webkitRequestFullscreen();
    if(p&&p.then)p.then(lockLand,function(){failed=true;sync();if(showTipOnFail)openTip()});else lockLand();
  }catch(e){failed=true;sync();if(showTipOnFail)openTip()}
}
function leave(){try{(d.exitFullscreen||d.webkitExitFullscreen).call(d)}catch(e){}}

/* auto fullscreen when a shift starts (needs the player's tap) */
d.addEventListener('click',function(e){
  var t=e.target&&e.target.closest&&e.target.closest('#go,#again');
  if(t)enter(false);
},true);

var ov=d.getElementById('ov');if(!ov)return;
var btn=d.createElement('button');
btn.type='button';btn.className='fsbtn';btn.id='fsBtn';
var note=d.createElement('p');
note.className='fsnote';note.hidden=true;
note.textContent='現在看得到網址列？點左上角「全螢幕」看怎麼關掉';
tip=d.createElement('div');
tip.className='fstip';tip.hidden=true;
function tipHtml(){
  if(inApp&&!ios)return '<p><b>要全螢幕玩</b></p><p>你是在 App 裡的小瀏覽器打開的，它不能全螢幕。請按右上角的「⋮」或「⋯」，選「用瀏覽器開啟」或「用 Chrome 開啟」，再按開始營業就會全螢幕。</p>';
  if(ios)return '<p><b>iPhone 要全螢幕玩</b></p><p>iPhone 不讓網頁自己藏起網址列。</p>'
    +'<p>1. 如果是在別的 App 裡打開，先按右下或右上的按鈕，選「用 Safari 打開」。</p>'
    +'<p>2. 在 Safari 按下方的分享鍵，選「加入主畫面」。</p>'
    +'<p>3. 之後從桌面的「店長升級版」圖示打開，就是全螢幕、看不到網址。</p>'
    +'<p class="fstip-s">從桌面打開時，進度會跟 Safari 裡的分開存。</p>';
  return '<p><b>要全螢幕玩</b></p><p>這個瀏覽器不讓網頁全螢幕。請改用 Chrome 打開，或在瀏覽器選單選「加到主畫面」，再從桌面圖示打開。</p>';
}
function openTip(){tip.innerHTML=tipHtml()+'<button type="button" class="btn">知道了</button>';tip.hidden=false}
tip.addEventListener('click',function(e){e.stopPropagation();if(e.target.closest('button'))tip.hidden=true});
function sync(){
  if(standalone()){btn.hidden=true;note.hidden=true;return}
  btn.hidden=false;
  btn.textContent=isFs()?'離開全螢幕':'全螢幕';
  note.hidden=isFs()||(canFs&&!failed&&!inApp);
}
btn.addEventListener('click',function(e){
  e.stopPropagation();
  if(isFs()){leave();return}
  if(canFs&&!inApp){enter(true);return}
  openTip();
});
ov.appendChild(btn);
var fine=d.getElementById('fine');
if(fine&&fine.parentNode===ov)ov.insertBefore(note,fine);else ov.appendChild(note);
ov.appendChild(tip);
d.addEventListener('fullscreenchange',sync);
d.addEventListener('webkitfullscreenchange',sync);
sync();
window.PCFs={canFs:canFs,ios:ios,inApp:inApp,isFs:isFs,enter:enter,leave:leave};
})();
