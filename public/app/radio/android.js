/*imba-radio*/
/*
 * IMBA Android: what the app adds to the radio page. Served from https://imba.live/app/radio/android.js
 * (and imba.run); the app downloads it at every start, the copy inside the app is only a fallback.
 * Changes here need no build: push, then restart the app (opens the radio page anew).
 *
 * The app gives the page one object, window.imbaRadioNative:
 *   post(json)            the track for the lock screen player: {title, artist, cover, playing}
 *   audio(id, cmd, arg)   the app's player: src / play / pause / seek (ms) / volume (0..1) / load;
 *                         id 0 with cmd "hello" writes arg to the app's log
 *   log(text)             a line in the app's log ("radio: " + text)
 * and calls back window.__imbaAudio.ev(id, type, seconds, duration, playing) with
 *   type: meta | time | playing | stalled | ended | error
 * The app runs this file at the very start of the page when it can, and again when the page has loaded:
 * every part must be safe to run twice.
 */

/* Diagnostics (temporary): what the page and the app's player tell each other, in the app's log. */
(function(){
if(window.__imbaDiag)return;window.__imbaDiag=1;
var L=window.__imbaLog=function(x){try{imbaRadioNative.log(String(x));}catch(e){}};
document.addEventListener('visibilitychange',function(){L('page is '+document.visibilityState);});
window.addEventListener('error',function(e){L('page error: '+(e&&e.message));});
try{var ms=navigator.mediaSession;if(ms&&ms.setActionHandler){var sah=ms.setActionHandler.bind(ms);
ms.setActionHandler=function(a,h){return sah(a,h?function(d){L('system media key: '+a);return h(d);}:h);};}}catch(e){}
})();

/* The page speaks WebKit's message handler (the Mac and iPhone apps); here it goes to the app. */
window.webkit = window.webkit || {};
window.webkit.messageHandlers = window.webkit.messageHandlers || {};
window.webkit.messageHandlers.imbaRadio = { postMessage: function (o) { if (o && window.__imbaLast !== o.playing) { window.__imbaLast = o.playing; window.__imbaLog && window.__imbaLog('page says playing=' + o.playing + ' (' + document.visibilityState + ')'); } imbaRadioNative.post(JSON.stringify(o)); } };

/*
 * The sound: the page's <audio> elements become stand-ins with the same interface; the app's players
 * make the sound, so Android shows an ordinary music player on the lock screen. Delete this block to give
 * the sound back to the page.
 */
(function(){
if(window.__imbaAudio)return;var N=window.imbaRadioNative;if(!N||!N.audio)return;
var P=HTMLMediaElement.prototype,seq=0,map={};
function od(n){return Object.getOwnPropertyDescriptor(P,n);}
var R={src:od('src'),t:od('currentTime'),paused:od('paused'),vol:od('volume'),d:od('duration'),muted:od('muted')},rPause=P.pause;
function st(e){var s=e.__ia;if(!s){s=e.__ia={id:++seq,src:'',t:0,d:NaN,paused:true,vol:1,rs:0,err:null,ended:false,at:0,local:false};map[s.id]=e;}return s;}
function LG(x){if(window.__imbaLog)window.__imbaLog(x);}
function call(s,c,a){if(!s.local){if(c!=='volume'&&c!=='seek')LG('page -> player '+s.id+': '+c);N.audio(s.id,c,a==null?'':String(a));}}
function fire(e,t){e.dispatchEvent(new Event(t));}
function def(n,g,x){var d={configurable:true,get:g};if(x)d.set=x;Object.defineProperty(P,n,d);}
function now(s){return s.paused||!s.at?s.t:s.t+(performance.now()-s.at)/1000;}
def('src',function(){return st(this).src;},function(v){var s=st(this);v=v?new URL(String(v),location.href).href:'';s.src=v;s.t=0;s.at=0;s.d=NaN;s.rs=0;s.err=null;s.ended=false;s.paused=true;s.local=v.indexOf('data:')===0;if(s.local){s.d=0.1;s.rs=4;}else{LG('page -> player '+s.id+': src …'+v.slice(-36));N.audio(s.id,'src',v);}});
def('currentSrc',function(){return st(this).src;});
def('currentTime',function(){return now(st(this));},function(v){var s=st(this);s.t=+v||0;s.at=0;call(s,'seek',Math.round(s.t*1000));});
def('duration',function(){return st(this).d;});
def('paused',function(){return st(this).paused;});
def('ended',function(){return st(this).ended;});
def('readyState',function(){return st(this).rs;});
def('error',function(){return st(this).err;});
def('volume',function(){return st(this).vol;},function(v){var s=st(this);s.vol=Math.max(0,Math.min(1,+v||0));call(s,'volume',s.vol);});
P.play=function(){var s=st(this);if(!s.src)return Promise.reject(new DOMException('No source','NotSupportedError'));var was=s.paused;s.paused=false;s.ended=false;call(s,'play');if(was)fire(this,'play');return Promise.resolve();};
P.pause=function(){var s=st(this);if(s.paused)return;s.t=now(s);s.paused=true;s.at=0;call(s,'pause');fire(this,'pause');};
P.load=function(){var s=st(this);s.t=0;s.at=0;s.paused=true;s.ended=false;s.err=null;if(!s.local){s.rs=0;s.d=NaN;}call(s,'load');};
var rm=Element.prototype.removeAttribute;
Element.prototype.removeAttribute=function(n){if(this instanceof HTMLMediaElement&&String(n).toLowerCase()==='src'){var s=st(this);s.src='';s.local=false;N.audio(s.id,'src','');}return rm.apply(this,arguments);};
window.__imbaAudio={ev:function(id,type,t,d,playing){var e=map[id];if(type!=='time')LG('player '+id+' -> page: '+type+' t='+t+' d='+d+' sounding='+playing+(e?'':' (no element)'));if(!e)return;var s=e.__ia;if(t>=0)s.t=t;s.at=(playing&&!s.paused)?performance.now():0;if(d>0)s.d=d;
if(type==='meta'){s.rs=4;fire(e,'loadedmetadata');fire(e,'durationchange');fire(e,'canplay');}
else if(type==='time'){fire(e,'timeupdate');}
else if(type==='ended'){s.paused=true;s.ended=true;s.at=0;fire(e,'timeupdate');fire(e,'pause');fire(e,'ended');}
else if(type==='error'){s.err={code:4,message:'not playable'};fire(e,'error');}
else if(type==='playing'){fire(e,'playing');}}};
var late=0;
Array.prototype.forEach.call(document.querySelectorAll('audio'),function(e){try{
var src=R.src.get.call(e);if(!src||src.indexOf('data:')===0)return;
var t=R.t.get.call(e),was=!R.paused.get.call(e),v=R.vol.get.call(e),d=R.d.get.call(e);
if(was)rPause.call(e);R.muted.set.call(e,true);
var s=st(e);s.src=src;s.vol=v;s.t=t;if(isFinite(d)&&d>0){s.d=d;s.rs=4;}
N.audio(s.id,'src',src);N.audio(s.id,'volume',String(v));N.audio(s.id,'seek',String(Math.round(t*1000)));
if(was){late++;s.paused=false;N.audio(s.id,'play','');}
}catch(x){}});
N.audio(0,'hello',late?'took over the playing page':'from the start');
})();
