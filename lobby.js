'use strict';
const games = [
 {id:'jin-yu-lu', title:'烬雨录', type:'动作', tag:'武侠', desc:'水墨武侠 · 横版动作', text:'一蓑烟雨，一剑入江湖。', keys:'江湖 武侠 格挡 动作 闯关 剑 jinyulu', poster:'bridge', scene:'hero'},
 {id:'spring-dodge', title:'过年亲戚连环盘问', short:'亲戚连环盘问',type:'闪避', tag:'贺岁', desc:'极限闪避 · 年夜饭挑战', text:'躲过三轮盘问，守住面子。', keys:'过年 春节 红包 闪避 反应 饭桌 极限闪避战 guonian', poster:'spring', scene:'party'},
 {id:'rooftop-pranks', title:'便便大作战', type:'休闲', tag:'解压', desc:'恶搞解压 · 趣味换脸', text:'屋顶奇袭，逗逗猪老板。', keys:'休闲 恶搞 猪 换脸 解压 bianbian', poster:'pig', scene:'piggy'}
];
const $ = selector=>document.querySelector(selector);
const all = selector=>Array.from(document.querySelectorAll(selector));
const byId = id=>games.find(g=>g.id===id);
const icon = name=>'<svg aria-hidden="true"><use href="#'+name+'"/></svg>';
const labels = {home:'全部游戏', likes:'我的收藏', recent:'最近游玩'};
const query=$('#query'), grid=$('#grid'), empty=$('#empty'), player=$('#player');
let page='home', type='全部', featured=0, messageTimer;
function read(key){
 try {
  const data=JSON.parse(localStorage.getItem('moyou.'+key));
  return Array.isArray(data) ? [...new Set(data.filter(byId))] : [];
 }catch { return [] }
}
function save(key,items){
 try {localStorage.setItem('moyou.'+key,JSON.stringify(items));return true} catch {return false}
}
let likes=read('likes'), recent=read('recent');
function toast(msg){
 const out=$('#message');
 clearTimeout(messageTimer);out.textContent=msg;out.classList.add('show');
 messageTimer=setTimeout(()=>out.classList.remove('show'),1800);
}
function setFavorite(btn,game){
 const yes=likes.includes(game.id);
 btn.dataset.favorite=game.id;
 btn.setAttribute('aria-pressed',yes);
 btn.title=yes?'取消收藏':'收藏游戏';
 btn.setAttribute('aria-label',btn.title+'《'+game.title+'》');
}
function favorite(id){
 const added=!likes.includes(id);
 likes=added?[id,...likes]:likes.filter(x=>x!==id);
 const saved=save('likes',likes);
 toast((added?'已加入我的收藏':'已取消收藏')+(saved?'':'（仅本次有效）'));
 setFavorite($('#pin'),games[featured]);
 if(page==='likes')showGrid();
 else all('.card .favorite').forEach(b=>setFavorite(b,byId(b.dataset.favorite)));
}
function rotate(index,initial=false){
 featured=(index+games.length)%games.length;
 const game=games[featured], art=$('#scene'), heading=$('h1');
 if(!initial){
  art.src='assets/'+game.scene+'.webp';
  $('.feature').classList.toggle('alt',featured!==0);
  heading.className=featured===0?'':featured===1?'alt long':'alt';
  heading.innerHTML=(featured===0?'<img src="assets/title.webp" alt="烬雨录">':game.short||game.title)+'<span class="stamp">'+game.tag+'</span>';
  $('#featureText p').textContent=game.text;
  for(const el of [art,$('#featureText')]){el.classList.remove('reveal');void el.offsetWidth;el.classList.add('reveal')}
 }
 setFavorite($('#pin'),game);
 $('#start').setAttribute('aria-label','开始游戏《'+game.title+'》');
 all('#pages button').forEach((el,i)=>el.setAttribute('aria-pressed',i===featured));
}
games.forEach((game,i)=>{
 const p=document.createElement('button');p.type='button';p.title=game.title;
 p.setAttribute('aria-label','推荐《'+game.title+'》');
 p.onclick=()=>rotate(i);$('#pages').append(p);
});
$('#prev').onclick=()=>rotate(featured-1);
$('#next').onclick=()=>rotate(featured+1);
$('#pin').onclick=()=>favorite(games[featured].id);
$('#start').onclick=()=>launch(games[featured]);
let touch;
$('.feature').addEventListener('touchstart',ev=>{touch=ev.touches.length===1?ev.touches[0]:null},{passive:true});
$('.feature').addEventListener('touchend',ev=>{
 if(!touch)return;
 const end=ev.changedTouches[0], dx=end.clientX-touch.clientX;
 if(Math.abs(dx)>55 && Math.abs(dx)>1.6*Math.abs(end.clientY-touch.clientY))rotate(featured+(dx<0?1:-1));
 touch=null;
},{passive:true});
function showGrid(){
 const term=query.value.toLowerCase().trim().replace(/\s/g,'');
 const inSearch=!!term;
 const collection=page==='home'?games:(page==='likes'?likes:recent).map(byId);
 const visible=collection.filter(g=>inSearch?(g.title+g.desc+g.keys+g.id).toLowerCase().replace(/\s/g,'').includes(term):(type==='全部'||g.type===type));
 document.body.classList.toggle('sub',inSearch||page!=='home');
 $('#heading').textContent=inSearch?'搜索结果':labels[page];
 $('#clear').hidden=!query.value;
 $('.filters').hidden=inSearch||page!=='home';
 $('#erase').hidden=inSearch||page!=='recent'||!recent.length;
 all('nav button').forEach(btn=>{
  if(btn.dataset.view===page)btn.setAttribute('aria-current','page');
  else btn.removeAttribute('aria-current');
 });
 all('.filters button').forEach(btn=>btn.setAttribute('aria-pressed',btn.dataset.type===type));
 grid.replaceChildren();
 for(const g of visible){
  const tile=document.createElement('article');tile.className='card';
  tile.innerHTML='<button class="launch" aria-label="开始游戏《'+g.title+'》"><span class="poster"><img src="assets/'+g.poster+'.webp" alt="" width="1000" height="563"></span>'+
   '<span class="info"><span><strong>'+g.title+'</strong><small>'+g.desc+'</small></span><span class="go">'+icon('play')+'</span></span></button>'+
   '<button class="favorite">'+icon('heart')+'</button>';
  tile.querySelector('.launch').onclick=()=>launch(g);
  const fav=tile.querySelector('.favorite');setFavorite(fav,g);
  fav.onclick=()=>favorite(g.id);
  grid.append(tile);
 }
 empty.hidden=visible.length!==0;
 if(!empty.hidden){
  const [glyph,title,caption]=inSearch?['search','没找到这款游戏','换个关键词，试试游戏名或玩法。']:page==='likes'?['heart','还没有收藏','点一下游戏封面上的爱心，就能收藏。']:['clock','还没有游玩记录','玩过的游戏会按最近打开的顺序出现在这里。'];
  $('#empty use').setAttribute('href','#'+glyph);$('#empty h3').textContent=title;$('#empty p').textContent=caption;
 }
}
function toggleSearch(open){
 $('#finder').classList.toggle('shown',open);
 $('.mobileSearch').setAttribute('aria-expanded',open);
 if(open)query.focus();else query.blur();
}
function navigate(view){
 page=view;query.value='';type='全部';toggleSearch(false);
 showGrid();window.scrollTo(0,0);
}
all('nav button').forEach(btn=>btn.onclick=()=>navigate(btn.dataset.view));
$('.brand').onclick=ev=>{ev.preventDefault();rotate(0);navigate('home')};
all('.filters button').forEach(btn=>btn.onclick=()=>{type=btn.dataset.type;showGrid()});
$('#explore').onclick=()=>navigate('home');
$('#erase').onclick=()=>$('#ask').showModal();
$('#ask').onclose=()=>{
 if($('#ask').returnValue==='yes'){recent=[];save('recent',recent);showGrid();toast('已清空游玩记录')}
};
$('.mobileSearch').onclick=()=>{
 if($('#finder').classList.contains('shown'))navigate('home');
 else toggleSearch(true);
};
query.oninput=()=>{page='home';type='全部';showGrid()};
$('#finder').onsubmit=ev=>{ev.preventDefault();query.blur();showGrid()};
$('#clear').onclick=()=>{query.value='';showGrid();query.focus()};
document.addEventListener('keydown',ev=>{
 if(player.open||$('#ask').open||ev.altKey||ev.ctrlKey||ev.metaKey||ev.isComposing)return;
 if(ev.key==='Escape'&&(query.value||document.activeElement===query||$('#finder').classList.contains('shown'))){navigate('home');return}
 if(ev.target===query)return;
 if(ev.key==='/'){ev.preventDefault();toggleSearch(true)}
 if(!document.body.classList.contains('sub') && ['ArrowLeft','ArrowRight'].includes(ev.key))rotate(featured+(ev.key==='ArrowLeft'?-1:1));
});
window.addEventListener('storage',ev=>{
 if(ev.key?.startsWith('moyou.')||ev.key===null){likes=read('likes');recent=read('recent');setFavorite($('#pin'),games[featured]);showGrid()}
});
function launch(g,fromRoute=false){
 if(!fromRoute)history.pushState({game:g.id},'','#play/'+g.id);
 recent=[g.id,...recent.filter(id=>id!==g.id)];save('recent',recent);
 $('#current').textContent=g.title;$('#original').href='games/'+g.id+'/index.html';
 document.title=g.title+' · 墨游阁';
 const frame=document.createElement('iframe');
 frame.title=g.title;frame.allow='fullscreen; autoplay';frame.allowFullscreen=true;
 frame.src='games/'+g.id+'/index.html';
 frame.onload=()=>{if(player.open)frame.contentWindow?.focus()};
 $('.frameBox').replaceChildren(frame);
 if(!player.open)player.showModal();
 syncMusic();
}
function closeGame(){
 if(history.state?.game)history.back();
 else {history.replaceState(null,'',location.pathname+location.search);route()}
}
function route(){
 const game=location.hash.startsWith('#play/')?byId(location.hash.slice(6)):null;
 if(game){launch(game,true);return}
 if(player.open){
  $('.frameBox').replaceChildren();player.close();document.title='墨游阁 · 游戏大厅';
  if(page==='recent')showGrid();
  syncMusic();
 }
}
$('#exit').onclick=closeGame;
player.oncancel=e=>{e.preventDefault();closeGame()};
window.addEventListener('popstate',route);
function updateFullscreen(){
 const active=Boolean(document.fullscreenElement);
 all('.fullscreen').forEach(b=>{
  b.hidden=!document.fullscreenEnabled;
  b.title=active?'退出全屏':'全屏';b.setAttribute('aria-label',b.title);
  b.querySelector('use').setAttribute('href',active?'#shrink':'#expand');
 });
}
all('.fullscreen').forEach(b=>b.onclick=async()=>{
 try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen()}
 catch{if(!player.open)toast('当前浏览器未能进入全屏')}
 if(player.open)$('iframe')?.contentWindow.focus();
});
document.addEventListener('fullscreenchange',updateFullscreen);

// A quiet plucked pentatonic melody played only after a user gesture.
let audio, music=false, beat=0, timer=0, bus;
const notes=[0,7,12,14,16,null,14,12,9,null,7,null,0,4,7,null,9,12,16,19,21,null,19,16,14,12,9,null,7,null,null,null,4,7,9,12,14,null,16,14,12,9,7,null,2,4,7,9,12,null,9,7,4,null,7,2,0,null,null,null,null,null,null,null];
function pluck(freq,vol){
 const t=audio.currentTime;
 for(const [harmonic,gain] of [[1,1],[2.003,.32],[3.007,.16],[4.01,.065]]){
  const osc=audio.createOscillator(), env=audio.createGain();
  osc.frequency.setValueAtTime(freq*harmonic*1.009,t);
  osc.frequency.exponentialRampToValueAtTime(freq*harmonic,t+.1);
  env.gain.setValueAtTime(.00001,t);env.gain.exponentialRampToValueAtTime(vol*gain,t+.012);
  env.gain.exponentialRampToValueAtTime(.00001,t+3.5/Math.sqrt(harmonic));
  osc.connect(env).connect(bus);osc.start(t);osc.stop(t+3.6);
 }
}
function nextNote(){
 const n=notes[beat];
 if(n!==null)pluck(220*2**(n/12),.075);
 if(beat%8===0)pluck([110,82.41,110,73.42,82.41,73.42,110,110][beat/8],.055);
 beat=(beat+1)%notes.length;
}
function syncMusic(){
 clearInterval(timer);
 const on=music&&!player.open&&!document.hidden;
 $('#song').setAttribute('aria-pressed',music);
 $('#song').title=music?'关闭大厅音乐':'开启大厅音乐';
 $('#song').setAttribute('aria-label',$('#song').title);
 if(!audio)return;
 bus.gain.setTargetAtTime(on?1:0,audio.currentTime,.07);
 if(on){audio.resume().catch(()=>{});nextNote();timer=setInterval(nextNote,510)}
}
$('#song').onclick=()=>{
 try{
  if(!audio){
   audio=new (window.AudioContext||window.webkitAudioContext)();
   bus=audio.createGain();bus.connect(audio.destination);
   const echo=audio.createDelay(),feedback=audio.createGain();
   echo.delayTime.value=.32;feedback.gain.value=.24;
   bus.connect(echo).connect(feedback).connect(echo);feedback.connect(audio.destination);
  }
  music=!music;syncMusic();toast(music?'已开启大厅音乐':'已关闭大厅音乐');
 }catch{toast('当前浏览器无法播放音乐')}
};
document.addEventListener('visibilitychange',syncMusic);
rotate(0,true);showGrid();updateFullscreen();route();

