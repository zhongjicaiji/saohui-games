'use strict';
const $=s=>document.querySelector(s);
const stage=$('#stage'),surface=$('#art'),c=surface.getContext('2d',{alpha:false});
const ui=$('#screen'),hud=$('#hud'),tools=$('#tools'),pause=$('#pause'),full=$('#full'),sound=$('#sound');
const isTouch=()=>document.body.classList.contains('touch');
function size(){
 const scale=min(innerWidth/W,innerHeight/H);
 stage.style.transform='translate(-50%,-50%) scale('+scale+')';
 stage.style.setProperty('--pad-y',clamp((innerHeight/scale-H)/2-30,0,748)+'px')
}
size();window.addEventListener('resize',size);
function padMode(value){document.body.classList.toggle('touch',value)}
padMode(matchMedia('(pointer:coarse)').matches);
if(!document.documentElement.requestFullscreen)full.hidden=true;
const imgs={};
const storeKey='jinyulu.save1';
const save={unlocked:0,resume:0,mode:1,best:{},silent:false,played:false};
try{
 const data=JSON.parse(localStorage.getItem(storeKey));
 if(data&&MODES[data.mode]&&STAGES[data.resume]&&STAGES[data.unlocked]&&data.best)Object.assign(save,data)
}catch{}
function persist(){try{localStorage.setItem(storeKey,JSON.stringify(save))}catch{}}
let state='load',g,fx,selected=0,previous='home',pausedFrom='play',intro=0,elapsed=0,since=0;
let entries=[],inputs=new Map(),keyboard=new Map(),accumulator=0;
const keys={
 KeyA:'left',ArrowLeft:'left',KeyD:'right',ArrowRight:'right',KeyW:'jump',ArrowUp:'jump',
 KeyJ:'light',KeyK:'heavy',KeyL:'guard',KeyI:'ult',Space:'dodge',ShiftLeft:'dodge',ShiftRight:'dodge'
};
const timeFmt=n=>Math.floor(n/60)+':'+String(Math.floor(n%60)).padStart(2,'0')+'.'+Math.floor((n%1)*10);
const record=(n,m=save.mode)=>n+'-'+m;
function syncSound(){
 sound.classList.toggle('mute',!!save.silent);
 sound.setAttribute('aria-pressed',String(!save.silent));
 music.mute(save.silent)
}
sound.classList.toggle('mute',!!save.silent);
if(save.silent)syncSound();
function toggleSound(){save.silent=!save.silent;syncSound();persist();music.sfx('choose')}
function fullscreen(){
 if(document.fullscreenElement)document.exitFullscreen().catch(()=>{});
 else if(!full.hidden)document.documentElement.requestFullscreen().catch(()=>{})
}
sound.onclick=toggleSound;full.onclick=fullscreen;pause.onclick=()=>pauseGame();
function releaseAll(){
 inputs.clear();keyboard.clear();
 if(g){g.keys.clear();g.queue=[]}
 document.querySelectorAll('#pad .pressed').forEach(b=>b.classList.remove('pressed'))
}
function setScreen(next,html=''){
 state=next;since=0;releaseAll();ui.innerHTML=html;
 pause.hidden=!['play','intro'].includes(state);hud.hidden=state!=='play';
 tools.classList.toggle('fighting',!pause.hidden);
 entries=[];selected=0;
}
function select(n,beep=true){
 if(!entries.length)return;
 n=mod(n,entries.length);
 if(beep&&n!==selected)music.sfx('menu');
 selected=n;
 entries.forEach(([btn],i)=>btn.classList.toggle('selected',i===n))
}
function activate(i){
 const item=entries[i];if(!item)return;
 music.open();music.sfx('choose');item[1]()
}
function choices(actions,index=0){
 ui.querySelectorAll('button[data-act]:not(:disabled)').forEach(b=>{
  const i=entries.push([b,actions[b.dataset.act]])-1;
  b.onpointermove=ev=>{if(ev.pointerType==='mouse'&&selected!==i)select(i)};
  b.onclick=()=>activate(i);
 });
 select(index,false)
}
const button=(id,label)=>'<button data-act="'+id+'" class="choice"><i></i>'+label+'<i></i></button>';
const eyebrow=s=>'<div class="eyebrow">'+s+'</div>';
function modeStep(d){
 save.mode=mod(save.mode+d,3);$('#mode').textContent=MODES[save.mode].name;
 music.sfx('menu');persist()
}
function home(index=0){
 g=null;fx=null;
 $('#surround').style.backgroundImage='url("'+imgs.cover.src+'")';
 const startLabel=save.resume?'继续闯关':save.played?'再入江湖':'开始游戏';
 setScreen('home','<div class="home"><div class="english">ASHES IN THE RAIN</div><div class="options">'+
 button('start',startLabel)+button('chapter','章节选择')+button('guide','招式一览')+
 '</div><div class="difficulty">难度<button id="lower" aria-label="降低难度">‹</button><button id="mode">'+MODES[save.mode].name+
 '</button><button id="higher" aria-label="提高难度">›</button></div></div>'+
 '<div class="note"><kbd>↑</kbd><kbd>↓</kbd>选择<kbd>Enter</kbd>确认<kbd>←</kbd><kbd>→</kbd>难度</div>');
 choices({start:()=>start(save.resume),chapter:chapters,guide},index);
 $('#lower').onclick=()=>modeStep(-1);$('#higher').onclick=$('#mode').onclick=()=>modeStep(1)
}
function chapters(){
 const map={back:()=>home(1)};
 let cards=STAGES.map((st,i)=>{
  const locked=i>save.unlocked,best=save.best[record(i)];
  map[i]=()=>start(i);
  return '<button data-act="'+i+'" class="chapter" '+(locked?'disabled':'')+'><small>第'+st.chapter+'折</small><b>'+st.name+'</b><span>'+st.title+' · '+st.boss+'</span><em>'+
   (locked?'通过前一关解锁':best?'最快  '+timeFmt(best):'尚未通关')+'</em></button>'
 }).join('');
 setScreen('chapter','<section class="overlay">'+eyebrow(MODES[save.mode].name+'难度')+'<h1>章节选择</h1><div class="chapters">'+cards+'</div>'+button('back','返回')+'</section>');
 ui.querySelectorAll('.chapter').forEach((b,i)=>b.style.setProperty('--img','url("'+imgs[STAGES[i].art].src+'")'));
 choices(map,save.resume)
}
function guide(){
 previous=state;
 const list=[
  ['A D','‹ ›','移动','左右移动，自动面向对手。'],
  ['W','跃','轻功','跳起避开横扫，空中出刀使出下劈。'],
  ['J','斩','连斩','点按挥刀，长按连续打出四段斩。'],
  ['K','重','重斩','长距离突进，迅速削弱敌人架势。'],
  ['L','御','弹反','按住格挡。金光时点按弹反并回血。'],
  ['空格','闪','闪避','「危」招无法格挡。向前闪可穿身。'],
  ['K','重','破势','打满敌方架势，趁其跪地重斩回血。'],
  ['I','绝','惊鸿','攻击、弹反蓄满剑意，施展五连斩。']
 ];
 const rows=list.map(([key,word,label,info])=>'<article><strong><kbd>'+key.replace(' ','</kbd><kbd>')+'</kbd><span class="touchName">'+word+'</span></strong><b>'+label+'</b><span>'+info+'</span></article>').join('');
 setScreen('guide','<section class="overlay">'+eyebrow('夜行刀谱')+'<h1>招式一览</h1><div class="guide">'+rows+'</div>'+button('back','返回')+'</section>');
 choices({back:()=>previous==='pause'?pauseGame(true):home(2)})
}
function start(index){
 fx=newFx();
 g=newGame(index,save.mode,(event,f,param)=>{visualEvent(g,fx,event,f,param);music.sfx(event,param)});
 $('#surround').style.backgroundImage='url("'+imgs[g.st.art].src+'")';
 setScreen('intro');intro=0;accumulator=0;music.sfx('start');
}
function begin(){setScreen('play');accumulator=0}
function pauseGame(back=false){
 if(!back){
  if(!['intro','play'].includes(state)||g.outcome)return;
  pausedFrom=state
 }
 setScreen('pause','<section class="overlay">'+eyebrow(g.st.name+'　·　'+MODES[g.mode].name)+'<h1>暂歇</h1><div class="options">'+
 button('resume','继续对决')+button('guide','招式一览')+button('retry','重新挑战')+button('quit','返回主界面')+'</div></section>');
 choices({resume:()=>setScreen(pausedFrom),guide,retry:()=>start(g.index),quit:()=>home()},back?1:0);
}
function result(){
 const win=g.outcome==='win',last=g.index===2,st=g.st,rec=record(g.index);
 const headline=win?(last?'烬尽天明':'胜'):'败';
 const excellent=g.hits===0&&!g.chip?'无伤':g.hits<=2?'甲':g.hits<=5?'乙':'丙';
 let desc=win?st.end:g.index===0?'金光亮起时按下格挡，弹反能打乱对手的连招。':g.index===1?'鹤隐会从背后现身。等金光亮起再弹反。':'看见「危」字，等他即将落下时闪向身后。';
 if(win){
  save.best[rec]=min(save.best[rec]||Infinity,g.elapsed);
  save.unlocked=max(save.unlocked,min(g.index+1,2));
  if(last){save.played=true;save.resume=0}
  else save.resume=max(g.index+1,save.resume);
  persist()
 }
 const stats=[['用时',timeFmt(g.elapsed)],['最高连斩',g.best],['弹反',g.counters],['无影闪避',g.evades],win?['评价',excellent]:['受击',g.hits]];
 const view=stats.map(([s,n],i)=>'<div>'+s+'<b class="'+(i===4&&win?'rank':'')+'">'+n+'</b></div>').join('');
 let row=win&&!last?button('next','下一关'):'';
 row+=button('retry',win?'再战一场':'重新挑战')+button('home','返回主界面');
 setScreen('result','<section class="overlay result">'+eyebrow(st.name+'　·　'+MODES[g.mode].name)+'<h1>'+headline+'</h1><p>'+desc+'</p><div class="stats">'+view+'</div><div class="row">'+row+'</div></section>');
 choices({next:()=>start(g.index+1),retry:()=>start(g.index),home:()=>home()});
 music.sfx(win?'win':'loss')
}


function input(id,k){
 if(state==='intro')begin();
 if(state!=='play'||!k)return;
 keyboard.set(id,k);pushAction(g,k)
}
function up(id){
 const k=keyboard.get(id);keyboard.delete(id);
 if(g&&k&&![...keyboard.values()].includes(k))g.keys.delete(k)
}
window.addEventListener('keydown',ev=>{
 const key=ev.code;
 if(ev.ctrlKey||ev.altKey||ev.metaKey||state==='load')return;
 if(!keys[key]&&!['Enter','Escape','ArrowDown','KeyP','KeyM','KeyF','KeyS','KeyR','KeyT'].includes(key))return;
 ev.preventDefault();
 if(ev.repeat)return;
 if(key==='KeyT'){padMode(!isTouch());return}
 padMode(false);
 music.open();
 if(key==='KeyM'){toggleSound();return}
 if(key==='KeyF'){fullscreen();return}
 if(key==='Escape'||key==='KeyP'){
  if(state==='pause')setScreen(pausedFrom);
  else if(state==='guide')activate(0);
  else if(state==='chapter')home(1);
  else if(state==='result')home();
  else pauseGame();
  return
 }
 if(state==='intro'||state==='play'){
  if(state==='intro'&&(key==='Enter'||key==='Space')){begin();return}
  if(keys[key])input(key,keys[key]);
  return
 }
 if(state==='result'&&since<.2)return;
 if(key==='Enter'||key==='Space'){activate(selected);return}
 if(key==='KeyR'&&(state==='result'||state==='pause')){start(g.index);return}
 const upKey=key==='ArrowUp'||key==='KeyW',down=key==='ArrowDown'||key==='KeyS';
 if(upKey||down)select(selected+(upKey?-1:1));
 if(keys[key]==='right'||keys[key]==='left'){
  const d=keys[key]==='right'?1:-1;
  if(state==='home')modeStep(d);else select(selected+d)
 }
});
window.addEventListener('keyup',e=>up(e.code));
window.addEventListener('pointerdown',ev=>{
 music.open();
 if(ev.target.closest('#pad'))return;
 const wasTouch=isTouch();
 padMode(ev.pointerType!=='mouse');
 if(!wasTouch&&isTouch()&&state==='play')return;
 if(ev.target!==surface)return;
 if(state==='intro'){begin();return}
 if(state==='play'){
  ev.preventDefault();surface.setPointerCapture(ev.pointerId);
  input(ev.pointerId,ev.button===2?'guard':'light')
 }
});
document.querySelectorAll('#pad button').forEach(b=>{
 b.onpointerdown=ev=>{
  ev.preventDefault();b.setPointerCapture(ev.pointerId);b.classList.add('pressed');
  inputs.set(ev.pointerId,b);input(ev.pointerId,b.dataset.key)
 }
});
function release(ev){
 const b=inputs.get(ev.pointerId);
 inputs.delete(ev.pointerId);up(ev.pointerId);
 if(b&&![...inputs.values()].includes(b))b.classList.remove('pressed')
}
for(const name of ['pointerup','pointercancel','lostpointercapture'])window.addEventListener(name,release);
window.addEventListener('contextmenu',ev=>ev.preventDefault());
function inactive(){releaseAll();if(state==='play'||state==='intro')pauseGame()}
window.addEventListener('blur',inactive);
document.addEventListener('visibilitychange',()=>{if(document.hidden)inactive()});
function opening(t){
 const a=clamp(t*3.8)*clamp((2.75-t)*2.4);
 c.save();c.globalAlpha=a;
 c.fillStyle='#070809';c.fillRect(0,0,W,75);c.fillRect(0,H-75,W,75);
 c.fillStyle=gradient(c,0,121,0,442,'#04040700','#05060ad6','#05060ac9','#04040500');c.fillRect(0,121,W,321);
 words(c,'第 '+g.st.chapter+' 折',800,196,29,gold,song);
 words(c,g.st.name,800,274,98,cream);
 words(c,g.st.boss+'　「'+g.st.opening+'」',800,368,30,cream);
 words(c,isTouch()?'轻触画面跳过':'按 Enter 跳过',800,862,21,'#d1bc99',song);c.restore()
}
let lastFrame=0;
function frame(now){
 const dt=clamp((now-lastFrame)/1000,0,.0667);lastFrame=now;
 elapsed+=dt;since+=dt;
 if(!document.hidden)music.score(state==='play'&&!g?.outcome,g?.index??0);
 if(!g){
  c.drawImage(imgs.cover,0,0,W,H);
  weather(c,elapsed,-1,false);weather(c,elapsed,-1,true);
 }else{
  if(state==='intro'){
   fx.clock+=dt;intro+=dt;if(intro>=2.75)begin()
  }
  if(state==='play'){
   accumulator+=dt;
   const step=1/120;
   while(accumulator>=step){
    tick(g,step);advanceFx(g,fx,g.dt);accumulator-=step
   }
   if(g.ready)result();
   if(isTouch())$('#pad [data-key=ult]').classList.toggle('ready',g.qi>=100)
  }
  drawScene(c,imgs[g.st.art],g,fx,elapsed);
  if(state==='intro')opening(intro);
  if(state==='play'&&!g.outcome)drawHud(c,g,elapsed,isTouch(),fx);
  if(state==='play'&&g.outcome){
   hud.hidden=true;pause.hidden=true;
   const a=clamp(g.ended*3.8);
   c.fillStyle='#030407';c.fillRect(0,0,W,a*79);c.fillRect(0,H-a*79,W,a*79)
  }
 }
 requestAnimationFrame(frame)
}
const files={cover:'assets/cover.webp',bridge:'assets/bridge.webp',grove:'assets/grove.webp',temple:'assets/temple.webp'};
async function boot(){
 words(c,'烬 雨 录',800,399,84,cream);
 words(c,'风 雨 将 至',800,501,21,gold,song);
 await Promise.all(Object.keys(files).map(k=>new Promise((resolve,reject)=>{
  const pic=imgs[k]=new Image();pic.onload=resolve;pic.onerror=reject;pic.src=files[k]
 })));
 home();requestAnimationFrame(frame)
}
boot().catch(()=>{ui.textContent='场景加载失败，请重新打开完整游戏文件。'})

