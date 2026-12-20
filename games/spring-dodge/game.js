'use strict';
const $ = id => document.getElementById(id);
const board=$('board'), ctx=board.getContext('2d'), sheet=$('sheet');
const clamp=(n,a,b)=>Math.min(b,Math.max(a,n));
const pick=a=>a[Math.floor(Math.random()*a.length)];
const touch=matchMedia('(pointer:coarse)').matches;
const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
const typeface='"Noto Sans SC","Microsoft YaHei","PingFang SC",sans-serif';
const LIFE=3, TOTAL=45, TURN=3.75, CD=[11,13], LANES=[.135,.318,.50,.682,.865];
const homeLines=[0,5,18,3];
let best=0, mode='home', round=0, game, lastTime=0, frame=0;
let w,h,field,offset,unit,hero,hitY,spawnY,cardW,cardH;
let cursor=null,dragId=null,keys=new Set(), held=new Map();
try{best=Math.max(0,Number(localStorage.getItem('dodge.best'))||0)}catch{}
$('best-score').textContent=best;
$('instructions').textContent=touch?'在桌面上左右滑动，或按住下方箭头。':'移动鼠标，或按 ← →、A / D 左右移动。';
function icon(id, label) {
  $('sound').querySelector('use').setAttribute('href','#'+id);
  $('sound').title=label;$('sound').setAttribute('aria-label',label);
}
function updateSound(){sound.enabled?icon('speaker','关闭声音'):icon('silent','开启声音')}
updateSound();
for(let i=0;i<25;i++){
  const bit=document.createElement('i');
  bit.style.cssText='left:'+Math.random()*97+'%;animation-duration:'+(5+Math.random()*5)+'s;animation-delay:-'+Math.random()*10+'s';
  $('confetti').append(bit);
}
function stamp(c,n,x,y,size){
  if(!sheet.naturalWidth)return;
  const cw=sheet.naturalWidth/3,ch=sheet.naturalHeight/3;
  c.drawImage(sheet,n%3*cw+1,Math.floor(n/3)*ch+1,cw-2,ch-2,x-size/2,y-size/2,size,size);
}
function portrait(el,n){
  const s=el.width;el.height=s;
  stamp(el.getContext('2d'),n,s/2,s/2,s);
}
function preload(){
  document.querySelectorAll('canvas[data-id]').forEach(el=>portrait(el,+el.dataset.id));
  if (game) showLine();
}
if (sheet.complete) preload(); else sheet.onload=preload;
function resize(){
  w=$('app').clientWidth;h=$('app').clientHeight;
  const dpr=Math.min(2.5,devicePixelRatio||1);
  board.width=Math.round(w*dpr);board.height=Math.round(h*dpr);
  ctx.setTransform(dpr,0,0,dpr,0,0);ctx.imageSmoothingQuality='high';
  field=Math.min(w*clamp(1.12-.155*w/h,.77,.99),1.57*h);
  offset=(w-field)/2;
  unit=Math.min(h,w*1.32);hero=Math.min(.144*h,.172*field);
  spawnY=h*(w<h?.3:.286);hitY=h*.793;
  cardW=Math.min(.218*h,.244*field);cardH=Math.min(.082*h,.109*field);
  if(game && mode!=='home') paint();
}
window.addEventListener('resize',resize);resize();
function resetInput(){cursor=null;dragId=null;keys.clear();held.clear();$('left').classList.remove('held');$('right').classList.remove('held')}
function setMode(next){
  mode=next;
  const home=next==='home'||next==='guide', modal=['paused','guide','result'].includes(next);
  $('home').hidden=!home;$('battle').hidden=home;
  $('cover').hidden=!modal;
  ['guide','paused','result'].forEach(name=>$(name).hidden=name!==next);
  $('help').hidden=!home;$('stop').hidden=home;
  $('home').inert=modal;$('options').inert=modal;$('battle').inert=modal;
  if(document.activeElement instanceof HTMLButtonElement)document.activeElement.blur();
  if(next!=='running')resetInput();
}
function home(){
  cancelAnimationFrame(frame);
  sound.stop();game=null;
  $('best-score').textContent=best;
  setMode('home');
}
// One fresh set of relatives each turn. The two opening punchlines only repeat by chance on replay.
function makeDeck(){
  const deck=[];
  let previous=-1;
  for(let wave=0;wave<3;wave++){
    let pool=[0,1,2,3];
    while(pool.length){
      let person=pick(pool.filter(p=>p!==previous));
      if(round===0 && deck.length<2) person=deck.length;
      pool.splice(pool.indexOf(person),1);
      const choices=lines.map((r,i)=>i).filter(i=>lines[i][0]===person&&!deck.includes(i));
      deck.push(round===0 && deck.length<2?person:pick(choices));
      previous=person;
    }
  }
  return deck;
}
function start(){
  cancelAnimationFrame(frame);resetInput();sound.stop();
  game={t:0,x:.5,v:0,wave:0,deck:makeDeck(),turn:-1,shots:0,next:.23,bonus:.87,bonusCount:0,quipped:new Set(),
    score:0,chain:0,max:0,hp:LIFE,cd:[0,0],shield:0,immune:0,reply:0,replyId:0,
    used:[0,0],shake:0,flash:0,ring:0,ringX:.5,things:[],dust:[],labels:[],moved:false,hitBy:null};
  round++;setMode('running');resize();
  $('teach').textContent=touch?'左右滑动躲盘问，接红包！':'移动鼠标或按 ← → 躲盘问，接红包！';
  $('teach').style.opacity='1';
  $('clock').classList.remove('urgent');
  sound.start();sound.play('enter');turn(0);hud();paint();
  lastTime=performance.now();frame=requestAnimationFrame(loop);
}
function pause(){
  if(mode!=='running')return;
  cancelAnimationFrame(frame);sound.stop();setMode('paused');
}
function resume(){
  if(mode!=='paused')return;
  sound.start();sound.play('tap');setMode('running');
  lastTime=performance.now();frame=requestAnimationFrame(loop);
}
function showLine(){
  const isReply=game.reply>0;
  const [person,text]=isReply?replies[game.replyId]:lines[game.deck[Math.max(0,game.turn)]];
  $('talk').classList.toggle('reply',isReply);
  const cuts=Array.from(text, (ch,i)=>/[，！？]/.test(ch)?i+1:-1).filter(i=>i>0&&i<text.length);
  const diff=i=>Math.abs(i-text.length/2);
  const cut=cuts.sort((a,b)=>diff(a)-diff(b))[0];
  const speech=document.createElement('span');
  speech.textContent=cut?text.slice(0,cut)+'\n'+text.slice(cut):text;
  $('line').replaceChildren(speech);$('name').textContent=relatives[person];
  portrait($('rival'),isReply?2:person+3);
  if(!reduce)$('talk').animate([{transform:'scale(.85) rotate(-3deg)'},{transform:'scale(1.04)'},{transform:'scale(1)'}],{duration:260});
}
function turn(index){
  const g=game;
  g.turn=index;
  if(index>0 && index%4===0){
    g.wave=index/4;sound.play('wave');
    label(.5,.44,g.wave===1?'第二波 · 亲戚摇人！':'最终波 · 全桌围攻！','#ffdf3e',1.18,1.25);
  }
  if(g.reply<=0){showLine();sound.say(g.deck[index])}
}
function hud(){
  const g=game;
  $('score').textContent=g.score;
  $('seconds').textContent=Math.max(0,Math.ceil(TOTAL-g.t));
  $('clock').classList.toggle('urgent',g.t>=TOTAL-6);
  $('chain').textContent=g.chain>=3?g.chain+' 连躲！':'';
  for(const [i,el] of [...$('life').children].entries()) el.classList.toggle('lost',i>=g.hp);
  $('life').setAttribute('aria-label','剩余 '+g.hp+' 颗心');
  for(let i=0;i<2;i++){
    const btn=$(i?'retort':'work');
    btn.classList.toggle('busy',g.cd[i]>0);
    btn.setAttribute('aria-disabled',String(g.cd[i]>0));
    btn.querySelector('em').textContent=g.cd[i]>0?Math.ceil(g.cd[i])+' s':'';
  }
}
function stepHud(){
  if(game.tick!==Math.floor(game.t*10)){game.tick=Math.floor(game.t*10);hud()}
}
function skill(i){
  if(mode!=='running'||game.cd[i]>0)return;
  const g=game;
  sound.unlock();g.cd[i]=CD[i];
  g.replyId=(g.used[i]++%2===0)?i:(i===0?5:4);
  g.reply=i===0?3:2.25;
  showLine();sound.play(i===0?'work':'retort');sound.say(lines.length+g.replyId);
  if(i===0){
    g.shield=3;label(g.x,.67,'领导来电！','#70f5ff',.95,1.12);
  }else{
    g.ring=.52;g.ringX=g.x;g.shake=.24;
    let count=0;
    for(const s of g.things){
      if(s.kind==='q'&&!s.done){
        s.dead=true;count++;particles(s.x,s.y,9,'#f23f18');reward(false);
      }
    }
    g.things=g.things.filter(s=>!s.dead);
    g.next=Math.max(g.next,g.t+.66);
    label(.5,.57,count?'全桌沉默 × '+count:'先发制人！','#ffde36',1.15,1.25);
  }
  hud();
}
function label(x,y,text,color='#fff5c0',duration=.76,factor=1){
  game.labels=game.labels.filter(l=>Math.abs(l.y-y)>.115||Math.abs(l.x-x)>.34);
  game.labels.push({x,y,text,color,life:duration,total:duration,factor});
}
function particles(x,y,count,color){
  if(reduce)return;
  for(let i=0;i<count;i++) game.dust.push({x,y,dx:Math.random()*.36-.18,dy:-Math.random()*.44-.05,
    spin:Math.random()*Math.PI,life:.3+Math.random()*.36,color:pick([color,color,'#ffe632','#fffbea'])});
}
function spawn(){
  const g=game, wave=g.wave, id=g.deck[g.turn], count=g.shots++;
  const aimed=clamp(g.x,LANES[0],LANES[4]);
  let positions=[aimed];
  if(wave===0){
    if(count%3===1){
      const choices=LANES.filter(x=>Math.abs(x-aimed)>.23 && !g.things.some(s=>s.kind!=='q'&&Math.abs(x-s.x)<.19&&s.age<1.1));
      positions=[pick(choices.length?choices:[aimed>.50?LANES[0]:LANES[4]])];
    }else positions=[aimed,aimed>.5?LANES[0]:LANES[4]];
  }else{
    const pattern=count%(wave===2?4:5);
    if(pattern===1) positions=[LANES[0],.5,LANES[4]];
    else if(pattern===2) positions=[LANES[1],LANES[3]];
    else if(pattern!==0) positions=[aimed,aimed>.50?LANES[0]:LANES[4]];
  }
  const duration=[2.56,2.01,1.67][wave];
  positions.forEach((x,i)=>{
    const part=(count*2+i)%3;
    g.things.push({kind:'q',x,y:spawnY/h,age:0,duration,id,text:part===2?extras[id][0]:lines[id][2+part],tilt:(Math.random()-.5)*.11,strong:positions.length===3});
  });
  sound.play('pop');
  g.next=g.t+[1.21,.955,.80][wave];
}
function gift(){
  const g=game;
  const kind=([3,8,13].includes(g.bonusCount++)?'food':'bonus');
  const duration=2.32-g.wave*.22;
  // Aim for a gap at arrival, never directly on top of the same volley.
  let choices=LANES.filter(x=>!g.things.some(s=>s.kind==='q' && Math.abs(s.duration-s.age-duration)<.67 && Math.abs(s.x-x)<.176));
  g.things.push({kind,x:pick(choices.length?choices:LANES),y:spawnY/h,age:0,duration,tilt:0});
  g.bonus=g.t+2.57+Math.random()*.36;
}
function reward(sfx=true,close=false){
  const g=game;
  g.chain++;
  g.max=Math.max(g.chain,g.max);
  g.score+=10+Math.min(5,Math.floor(g.chain/5))*2+(close?15:0);
  if(sfx && g.chain%5===0){
    sound.play('streak');label(g.x,.677,g.chain+' 连躲！','#ffe53b',.62,1.05);
  }else if(sfx) {
    sound.play('dodge');
    if(close)label(g.x,.66,'擦边 +15','#fff6ac',.55);
  }
}
function collision(s){
  const g=game;
  s.dead=true;
  if(s.kind==='q'){
    if(g.immune>0 || g.shield>0){
      if(g.shield>0){reward();particles(s.x,s.y,8,'#6ffaff')}
      return;
    }
    g.hp--;g.hitBy=s;g.chain=0;g.immune=1.52;g.shake=.32;g.flash=.36;g.quipped.add(s.id);
    sound.play('damage');particles(s.x,s.y,19,'#f61812');
    label(g.x,.66,pick(['破防！','扎心了！','笑容消失！','汗流浃背！'])+' -1','#ff6249',.9,1.09);
    if(g.hp<=0) finish(false);
  }else{
    const isFood=s.kind==='food', heal=isFood&&g.hp<LIFE;
    if(heal)g.hp++;else g.score+=isFood?66:88;
    label(g.x,.67,heal?'饺子续命 +1':isFood?'真香 +66':'红包 +88',heal?'#a6ff62':'#ffdc39');
    sound.play(s.kind);particles(s.x,s.y,13,'#ffa51a');
  }
  hud();
}
function move(dt){
  const g=game;
  const dirs=Array.from(held.values());
  const d=Number(keys.has('ArrowRight')||keys.has('KeyD')||dirs.includes(1))-Number(keys.has('ArrowLeft')||keys.has('KeyA')||dirs.includes(-1));
  const prev=g.x;
  if(d)g.x+=d*dt*.82;
  else if(cursor!==null) g.x+=clamp(cursor-g.x,-1.72*dt,1.72*dt);
  const limit=hero*.435/field;
  g.x=clamp(g.x,limit,1-limit);
  g.v+=(clamp((g.x-prev)/dt,-1,1)-g.v)*Math.min(1,14*dt);
  if(Math.abs(g.x-.5)>.06)g.moved=true;
}
function update(dt){
  const g=game;
  g.t=Math.min(TOTAL,g.t+dt);
  if(g.t>=TOTAL){finish(true);return}
  move(dt);
  for(const key of ['immune','shield','shake','flash','ring'])g[key]=Math.max(0,g[key]-dt);
  g.cd=g.cd.map(n=>Math.max(0,n-dt));
  if(g.reply>0){g.reply=Math.max(0,g.reply-dt);if(!g.reply)showLine()}
  if(Math.floor(g.t/TURN)>g.turn)turn(Math.floor(g.t/TURN));
  if(g.t>=g.next&&g.t<=TOTAL-1.56)spawn();
  if(g.t>=g.bonus&&g.t<=TOTAL-1.9)gift();
  if(g.t<3.6)$('teach').style.opacity=(g.moved || g.t>1.95 || g.reply>0)?'0':'1';
  for(const s of g.things){
    s.age+=dt;
    s.y=(spawnY+(hitY-spawnY)*s.age/s.duration)/h;
    const dx=Math.abs(g.x-s.x)*field, dy=hitY-s.y*h;
    const bad=s.kind==='q';
    const reach=bad?cardW*.41+hero*.265:hero*.41+Math.min(.04*h,field*.069);
    const depth=hero*.22+(bad?cardH*.25:hero*.21);
    if(!s.done&&Math.abs(dy)<=depth&&dx<reach){
      collision(s);
      if(mode!=='running')return;
    }else if(!s.done && dy < -depth){
      s.done=true;
      if(bad){
        reward(true,dx-reach<.18*hero);
        if(!g.quipped.has(s.id)&&!g.reply&&!g.immune){
          g.quipped.add(s.id);
          label(g.x,.66,extras[s.id][1],'#fff486',1.05,.91);
        }
      }
    }
  }
  g.things=g.things.filter(s=>s.y<.95&&!s.dead);
  g.dust=g.dust.filter(d=>{d.x+=d.dx*dt;d.y+=d.dy*dt;d.dy+=1.45*dt;d.life-=dt;return d.life>0});
  g.labels=g.labels.filter(l=>{l.life-=dt;return l.life>0});
  stepHud();
}
function loop(time){
  if(mode!=='running')return;
  let dt=clamp((time-lastTime)/1000,0,.1);lastTime=time;
  // Substeps keep the same collision depth on high and low refresh displays.
  while(dt>0.00001 && mode==='running'){const step=Math.min(dt,1/100);update(step);dt-=step}
  if(mode!=='running')return;
  sound.music(game.wave);paint();
  frame=requestAnimationFrame(loop);
}
function outlined(c,text,x,y,size,color,edge='#2a0b03',stroke=.19){
  c.font='1000 '+size+'px '+typeface;
  c.textAlign='center';c.textBaseline='middle';c.lineJoin='round';
  c.strokeStyle=edge;c.lineWidth=stroke*size;c.strokeText(text,x,y);
  c.fillStyle=color;c.fillText(text,x,y);
}
function drawQuestion(s,x,y){
  const cw=cardW, ch=cardH, thick=Math.max(2,unit*.004);
  ctx.save();ctx.translate(x,y);ctx.rotate(s.tilt);
  if(s.age<.14){const zoom=.56+s.age*3.14;ctx.scale(zoom,zoom)}
  ctx.lineCap='round';ctx.lineJoin='round';
  ctx.strokeStyle='#a83b16a0';ctx.lineWidth=thick*.58;
  for(let i=-1;i<=1;i++){
    ctx.beginPath();ctx.moveTo(cw*.30*i,-ch*.62);ctx.lineTo(cw*.30*i,-ch*(i===0?1.03:.9));ctx.stroke();
  }
  const a=cw/2,b=ch/2,r=ch*.35;
  ctx.beginPath();ctx.moveTo(-a+r,-b);ctx.lineTo(a-r,-b);ctx.arcTo(a,-b,a,-b+r,r);
  ctx.lineTo(a,b-r);ctx.arcTo(a,b,a-r,b,r);ctx.lineTo(cw*.12,b);
  ctx.lineTo(cw*.04,b+ch*.21);ctx.lineTo(-cw*.05,b);
  ctx.lineTo(-a+r,b);ctx.arcTo(-a,b,-a,b-r,r);ctx.lineTo(-a,-b+r);
  ctx.arcTo(-a,-b,-a+r,-b,r);ctx.closePath();
  ctx.fillStyle=s.strong?'#b92417':'#fffaf0';ctx.strokeStyle='#391307';ctx.lineWidth=thick;
  ctx.shadowColor='#78200996';ctx.shadowOffsetY=thick*1.45;
  ctx.fill();ctx.shadowColor='transparent';ctx.stroke();
  ctx.textAlign='center';ctx.textBaseline='middle';
  ctx.fillStyle=s.strong?'#fff2c0':'#390e04';
  const size=Math.min(ch*.55,cw*.85/s.text.length);
  ctx.font='1000 '+size+'px '+typeface;
  ctx.fillText(s.text,s.text.endsWith('？')?size*.12:0,-.02*ch);
  ctx.restore();
}
function drawGift(s,x,y){
  const sz=Math.min(h*.114,field*.143);
  ctx.save();ctx.translate(x,y);ctx.rotate(.12*Math.sin(5*s.age));
  ctx.shadowColor='#ff9400';ctx.shadowBlur=sz*.21;
  stamp(ctx,s.kind==='food'?8:7,0,0,sz);ctx.shadowBlur=0;
  ctx.fillStyle='#fff';
  for(let k=0;k<3;k++){
    ctx.save();ctx.rotate(game.t*1.8+Math.PI*.67*k);
    ctx.translate(sz*.54,0);ctx.rotate(-game.t*4);
    ctx.beginPath();for(let j=0;j<8;j++){const rad=sz*(j%2?.03:.107);ctx.lineTo(Math.cos(j*Math.PI/4)*rad,Math.sin(j*Math.PI/4)*rad)}
    ctx.closePath();ctx.fill();ctx.restore();
  }
  ctx.restore();
}
function drawPlayer(){
  const g=game,x=offset+field*g.x;
  ctx.save();ctx.translate(x,hitY);
  ctx.beginPath();ctx.ellipse(0,hero*.46,hero*.49,hero*.099,0,0,Math.PI*2);
  ctx.fillStyle='#8c350858';ctx.fill();
  if(g.shield>0){
    ctx.beginPath();ctx.arc(0,0,hero*(.656+.017*Math.sin(g.t*9)),0,Math.PI*2);
    ctx.fillStyle='#3ce0ff70';ctx.fill();ctx.strokeStyle='#2899ac';ctx.lineWidth=hero*.062;ctx.stroke();
    ctx.strokeStyle='#eaffff';ctx.lineWidth=hero*.028;ctx.stroke();
    outlined(ctx,'无敌 '+g.shield.toFixed(1)+'s',0,-hero*.72,hero*.209,'#a7ffff');
  }
  if(g.immune>0&&g.shield<=0&&g.hp>0&&!reduce)ctx.globalAlpha=.69+.31*Math.cos(g.t*22);
  ctx.rotate(g.v*.19);
  const face=g.shield>0||g.reply>0||g.won?2:(g.immune>.7||g.hp===0)?1:0;
  stamp(ctx,face,0,reduce?0:hero*.018*Math.sin(g.t*9),hero);
  ctx.restore();
}
function paint(){
  const g=game;
  ctx.clearRect(0,0,w,h);ctx.save();
  if(g.shake>0&&!reduce)ctx.translate(unit*g.shake*(Math.random()-.5)*.048,unit*g.shake*(Math.random()-.5)*.05);
  if(g.flash>0){ctx.fillStyle='rgba(220,16,8,'+g.flash*.43+')';ctx.fillRect(0,0,w,h)}
  if(g.ring>0){
    const p=1-g.ring/.52;
    ctx.save();ctx.globalAlpha=1-p;
    ctx.strokeStyle='#fff7cb';ctx.lineWidth=unit*.038;ctx.beginPath();
    ctx.arc(offset+field*g.ringX,hitY,p*field*.87,0,Math.PI*2);ctx.stroke();
    ctx.strokeStyle='#ff7820';ctx.lineWidth=unit*.012;ctx.stroke();ctx.restore();
  }
  for(const s of g.things){
    const x=offset+s.x*field,y=h*s.y;
    if(s.done)ctx.globalAlpha=clamp((.919-s.y)*6,0,.48);
    if(s.kind==='q')drawQuestion(s,x,y);else drawGift(s,x,y);
    ctx.globalAlpha=1;
  }
  drawPlayer();
  for(const d of g.dust){
    ctx.save();ctx.translate(offset+d.x*field,d.y*h);ctx.rotate(d.spin+d.life*8);
    ctx.globalAlpha=Math.min(d.life*4,1);ctx.fillStyle=d.color;ctx.strokeStyle='#5e2406';
    ctx.fillRect(0,0,unit*.011,unit*.021);ctx.strokeRect(0,0,unit*.011,unit*.021);ctx.restore();
  }
  for(const l of g.labels){
    const t=1-l.life/l.total,size=.038*unit*l.factor;
    const pad=Math.min(w*.48,(l.text.length*.5+.3)*size);
    ctx.save();ctx.translate(clamp(offset+l.x*field,pad,w-pad),h*(l.y-.079*t));
    if(!reduce)ctx.rotate(-.075);
    ctx.globalAlpha=clamp(l.life*4,0,1);
    outlined(ctx,l.text,0,0,size*(1+Math.sin(Math.PI*Math.min(1,t*4))*.16),l.color);
    ctx.restore()
  }
  ctx.restore();
}
function finish(won){
  const g=game;g.won=won;
  sound.stop();sound.play(won?'win':'lose');
  if(won)g.score+=g.hp*100;
  const record=g.score>best;
  best=Math.max(best,g.score);
  try{localStorage.setItem('dodge.best',best)}catch{}
  const rank=won?(g.hp===LIFE?'人情世故满级选手':'亲戚克星'):g.t>36?'差一道硬菜就逃了':g.t>21?'饭桌老油条':g.t>10?'带薪陪笑员':'脆皮打工人';
  $('rank').textContent=(record?'新纪录  ·  ':'')+rank;
  $('verdict').textContent=won?'成功下桌！':'当场社死！';
  $('last-score').textContent=g.score;
  $('survived').textContent=won?'45':g.t.toFixed(1);
  $('maxchain').textContent=g.max;
  if(won){
    $('killer').textContent='保住 '+g.hp+' 颗心，额外 +'+g.hp*100+' 分！';
    $('last-words').textContent=pick(['直到洗完碗，全家还只知道你在外面“做点事”。','你一句实话没说，还顺走了桌上最后一只虾。','亲戚们成立了复盘群。你是唯一没被拉进去的人。']);
  }else{
    const s=g.hitBy, row=lines[s.id];
    $('killer').textContent=relatives[row[0]]+'「'+row[1]+'」';
    $('last-words').textContent='遗言：'+row[4];
  }
  portrait($('outcome'),won?2:1);hud();paint();setMode('result');
  sound.say(lines.length+(won?3:2));
}
// A shareable scorecard is drawn locally and downloaded only on request.
function save(){
  const canvas=document.createElement('canvas');
  canvas.width=900;canvas.height=1200;
  const c=canvas.getContext('2d');
  c.fillStyle='#ad160b';c.fillRect(0,0,900,1200);
  c.save();c.translate(450,470);
  for(let i=0;i<34;i++){
    c.rotate(Math.PI/17);c.fillStyle='#d72b13';c.beginPath();c.moveTo(0,0);c.lineTo(-42,930);c.lineTo(50,930);c.fill();
  }
  c.restore();
  c.beginPath();c.roundRect(46,393,808,744,45);c.fillStyle='#fff0c1';c.fill();
  c.lineWidth=12;c.strokeStyle='#3b1108';c.stroke();
  c.drawImage(document.querySelector('h1 img'),75,28,750,252);
  stamp(c,game.won?2:1,450,390,264);
  function line(text,y,size,color='#461708'){
    c.fillStyle=color;c.font='1000 '+size+'px '+typeface;
    c.textAlign='center';c.textBaseline='middle';c.fillText(text,450,y,720);
  }
  line($('verdict').textContent,576,85,'#bc180b');
  line($('rank').textContent,662,36);
  line('得分 '+game.score+'　｜　存活 '+$('survived').textContent+' 秒　｜　连躲 '+game.max,759,33);
  c.strokeStyle='#c48046';c.lineWidth=3;c.setLineDash([12,12]);c.beginPath();c.moveTo(96,828);c.lineTo(804,828);c.stroke();
  line($('killer').textContent,892,40,'#ab1206');
  const msg=$('last-words').textContent;
  const len=msg.length>19?Math.ceil(msg.length/2):msg.length;
  line(msg.slice(0,len),msg.length>len?977:1008,35);
  line(msg.slice(len),1044,35);
  const a=document.createElement('a');
  a.download='年夜饭战报-'+game.score+'分.png';
  try{a.href=canvas.toDataURL('image/png');a.click()}
  catch{ $('save').textContent='请截图保存'; }
}
function toggleHelp(){
  if(mode==='home'||mode==='guide'){
    sound.unlock();sound.stop();sound.play('tap');setMode(mode==='home'?'guide':'home');
  }
}
$('help').onclick=toggleHelp;$('close-help').onclick=toggleHelp;
$('start').onclick=$('replay').onclick=$('got-it').onclick=start;
$('exit').onclick=$('return').onclick=home;
$('save').onclick=save;
$('sound').onclick=()=>{sound.toggle();updateSound()};
$('stop').onclick=pause;$('resume').onclick=resume;
$('work').onclick=()=>skill(0);$('retort').onclick=()=>skill(1);
$('cover').addEventListener('click',e=>{if(e.target===$('cover')&&mode==='guide')toggleHelp()});
document.querySelectorAll('.quip').forEach(btn=>{
  btn.onclick=()=>{
    if(mode!=='home')return;
    const id=Number(btn.dataset.who),n=homeLines[id];
    sound.unlock();sound.play('pop');sound.say(n);
    btn.querySelector('span').textContent=lines[n][2];
    homeLines[id]=pick(lines.map((row,i)=>i).filter(i=>lines[i][0]===id&&i!==n));
    if(!reduce)btn.animate([{scale:.92},{scale:1.14},{scale:1}],{duration:310});
  };
});
function steer(e){
  if(mode!=='running'||(e.pointerType!=='mouse'&&dragId!==e.pointerId))return;
  if(e.type==='pointermove'&&e.clientY>h*.883 && dragId===null)return;
  cursor=clamp((e.clientX-offset)/field,0,1);
}
board.addEventListener('pointerdown',e=>{
  if(mode!=='running'||dragId!==null)return;
  board.setPointerCapture(e.pointerId);dragId=e.pointerId;steer(e);
});
board.addEventListener('pointermove',steer);
board.addEventListener('lostpointercapture',e=>{if(dragId===e.pointerId)dragId=null});
for(const [id,d] of [['left',-1],['right',1]]){
  const b=$(id);
  b.addEventListener('pointerdown',e=>{
    b.setPointerCapture(e.pointerId);held.set(e.pointerId,d);cursor=null;b.classList.add('held');
  });
  b.addEventListener('lostpointercapture',e=>{held.delete(e.pointerId);b.classList.remove('held')});
}
window.addEventListener('keydown',e=>{
  if(e.ctrlKey||e.metaKey||e.altKey)return;
  if(e.code==='Escape'||e.code==='KeyP'){
    if(e.repeat)return;
    if(mode==='running')pause();else if(mode==='paused')resume();else if(mode==='guide')toggleHelp();
    return;
  }
  if(document.activeElement instanceof HTMLButtonElement&&e.code==='Enter')return;
  if(e.code==='Space'||e.code==='Enter'){
    e.preventDefault();
    if(e.repeat)return;
    if(mode==='home'||mode==='guide'||mode==='result')start();
    else if(mode==='paused')resume();
    else if(e.code==='Space')skill(1);
    return;
  }
  if(mode!=='running')return;
  if(['ArrowLeft','ArrowRight','KeyA','KeyD'].includes(e.code)){
    e.preventDefault();cursor=null;keys.add(e.code);
  }else if(!e.repeat){
    if(e.code==='KeyQ')skill(0);if(e.code==='KeyE')skill(1);
  }
});
window.addEventListener('keyup',e=>keys.delete(e.code));
window.addEventListener('blur',()=>{if(mode==='running')pause();else sound.stop()});
document.addEventListener('visibilitychange',()=>{if(document.hidden){if(mode==='running')pause();else sound.stop()}});
