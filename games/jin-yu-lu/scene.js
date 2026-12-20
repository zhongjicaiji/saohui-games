'use strict';
const W=1600,H=900,Y=739,cream='#f7e7c7',gold='#eab774';
const brush='Brush,KaiTi,STKaiti,serif',song='SimSun,Songti SC,serif';
const createLayer=(w,h)=>{const a=document.createElement('canvas');a.width=w;a.height=h;return a};
const bodies=[createLayer(800,620),createLayer(800,620)];
const drops=Array.from({length:270},()=>[Math.random(),Math.random(),Math.random(),Math.random()]);
const sparks=Array.from({length:97},()=>[Math.random(),Math.random(),Math.random(),Math.random()]);
const mod=(a,b)=>(a%b+b)%b;
function words(c,s,x,y,size,color,font=brush,align='center',shadow=5){
 c.save();c.shadowColor='#080708';c.shadowBlur=shadow;c.shadowOffsetY=shadow*.4;
 c.font=size+'px '+font;c.fillStyle=color;c.textAlign=align;c.textBaseline='middle';c.fillText(s,x,y);c.restore()
}
function shine(c,x,y,w,h,color,a=1){
 c.save();c.translate(x,y);c.scale(w,h);
 const light=c.createRadialGradient(0,0,0,0,0,1);
 light.addColorStop(0,color);light.addColorStop(1,'transparent');
 c.globalAlpha*=clamp(a);c.fillStyle=light;c.fillRect(-1,-1,2,2);c.restore()
}
function diamond(c,x,y,r,bg,col,width=1){
 polygon(c,[x-r,y,x,y-r,x+r,y,x,y+r],bg,col,width)
}
function vignette(c,strength){
 const g=c.createRadialGradient(800,460,270,800,430,914);
 g.addColorStop(0,'#0000');g.addColorStop(.69,'rgba(2,4,10,'+strength*.55+')');g.addColorStop(1,'rgba(2,3,7,'+strength+')');
 c.fillStyle=g;c.fillRect(0,0,W,H)
}
function weather(c,t,level,front){
 c.save();
 const isRain=level<=0;
 if(isRain){
  c.strokeStyle='#ddeff9';
  for(let i=front?190:0;i<(front?270:190);i++){
   const [u,v,s,w]=drops[i],d=s*19+11;
   const y=mod(v*965+t*(810+s*650),965)-32;
   const x=mod(1698*u-y*(.24+w*.04)-90*t,1698)-32;
   c.globalAlpha=(front?.08:.05)+s*.19;c.lineWidth=front?1.22:.84;
   c.beginPath();c.moveTo(x,y);c.lineTo(x-d*.28,y+d);c.stroke();
   if(!front&&i<57&&level===0){
    const a=mod(t*1.65+w*7,1);
    c.globalAlpha=.31*(1-a);
    c.beginPath();c.ellipse(u*W,673+v*228,4+20*a,1.2+4.1*a,0,0,TAU);c.stroke()
   }
  }
 }
 const count=level===1?38:level===2?97:61;
 for(let i=front?count-18:0;i<(front?count:count-18);i++){
  let [u,v,s,w]=sparks[i];
  const leaf=level===1;
  const x=mod(u*1740+t*(leaf?-98:30)*(1+s)+sin(v*20+t)*41,1740)-60;
  const y=mod(v*996+t*(leaf?78:-65)*(s+.64)+sin(t*2+w*76)*13,996)-44;
  c.save();c.translate(x,y);c.rotate(t*(leaf?2:.7)+u*5);
  c.globalAlpha=clamp(.6+.29*sin(t*4+w*87))*(front?1:.7);
  if(leaf){
   c.scale(s+.41,.52+.4*sin(t*4+v*9));
   polygon(c,[-13,0,-5,-2,-9,-6,-1,-5,-3,-10,4,-6,13,-5,7,0,9,8,0,4,-4,7,-4,2],w>.5?'#aa2a14':'#ca481b')
  }else{
   const a=front?s*2+.81:s+.75;
   shine(c,0,0,8*a,5*a,'#ff562b',.58);oval(c,0,0,a*.68,a*1.45,'#ffbd69')
  }
  c.restore()
 }
 c.restore()
}
function newFx(){
 return {dust:[],trails:[],labels:[],wave:[],ghosts:[],shake:0,flash:0,red:0,focus:0,zoom:1,cam:975,clock:0}
}
function burst(fx,x,y,n,color,dir=0,ground=false){
 for(let i=0;i<n;i++){
  const a=between(0,TAU),r=between(86,850);
  fx.dust.push({x,y,vx:cos(a)*r+dir*126,vy:ground?-abs(sin(a))*r*.39:sin(a)*r-101,
   max:between(.14,.59),life:0,w:between(1,3.6),color:i%4?color:'#fff6d0'})
 }
}
function visualEvent(g,fx,name,f,param){
 const {x,h,face}=f,y=Y-h-144*f.scale;
 const kick=(a,b)=>{fx.shake=max(a,fx.shake);fx.flash=max(b,fx.flash)};
 const note=(text,color,large=false)=>fx.labels.push({x,y:y-142,age:0,text,color,large});
 const wave=(color)=>fx.wave.push({x:x+face*67,y,age:0,color});
 const flare=(color,n,dir=0)=>burst(fx,x+face*54,y,n,color,dir);
 switch(name){
 case 'armorHit':case 'hit':case 'heavyHit':case 'execute':case 'ultHit':{
  const strong=['heavyHit','execute','ultHit'].includes(name);
  kick(strong?13:6,strong?.16:.05);
  flare(name==='armorHit'?'#ffd08b':'#ff633b',strong?41:19,param);
  fx.trails.push({x,y:y+between(-50,39),angle:between(-1.13,1.13),age:0,size:name==='ultHit'?1220:strong?490:283,col:strong?'#ffb25c':'#c5f6ff'});
  if(name==='execute'){fx.focus=.36;note('断 势',cream,true);kick(27,.45)}
  break
 }
 case 'finish':kick(26,.62);flare('#fa5926',90);fx.focus=.54;
  fx.trails.push({x,y,angle:-face*.19,age:0,size:2000,col:'#ff542a'});break;
 case 'break':kick(15,.3);note('破 势',gold,true);wave(gold);flare('#ffb127',64);break;
 case 'block':kick(6,.08);wave(cream);flare(gold,16);break;
 case 'parry':kick(18,.36);note('弹 反',gold,true);wave('#fff3b1');flare('#ffbe25',83);fx.focus=.22;break;
 case 'evade':note('无 影','#d4ffff');wave('#90efff');break;
 case 'damaged':kick(15,.1);fx.red=.47;flare('#fe421b',39,param);break;
 case 'step':case 'dodge':burst(fx,x,Y,16,g.index===2?gold:'#cde8e6',0,true);break;
 case 'ultimate':fx.focus=.33;wave('#ff7537');kick(8,.27);break;
 case 'fury':kick(8,.16);wave('#fe5e22');flare('#ff6729',48);break
 }
}
function advanceFx(g,f,dt){
 f.clock+=dt;
 f.flash=max(0,f.flash-dt*2.8);f.red=max(0,f.red-dt);f.shake*=Math.exp(-dt*13);f.focus=max(0,f.focus-dt);
 for(const p of f.dust){
  p.x+=p.vx*dt;p.y+=p.vy*dt;p.vy+=dt*990;p.vx*=Math.exp(-dt*2);
  if(p.y>=Y){p.y=Y;p.vy=-abs(p.vy)*.39}p.life+=dt
 }
 f.dust=f.dust.filter(p=>p.life<p.max);
 for(const [arr,d] of [['wave',.39],['labels',.79],['trails',.28],['ghosts',.155]]){
  f[arr]=f[arr].filter(p=>(p.age+=dt)<d)
 }
 for(const a of [g.p,g.e]){
  if((a.act==='dodge'||a.act==='ult'||a.move?.name==='blink'&&a.blink)&&(!a.trace||a.trace<f.clock)){
   a.trace=f.clock+.044;f.ghosts.push({f:{...a},age:0})
  }
 }
 const mid=(g.p.x+g.e.x)/2;
 const z=clamp(1.22-max(0,dist(g.p,g.e)-250)*.00042,.78,1.22)+(f.focus>0?.105:0);
 f.zoom=lerp(f.zoom,z,1-Math.exp(-dt*5.8));
 const edge=min(975,800/f.zoom-60);
 f.cam=lerp(f.cam,clamp(mid,edge,1950-edge),1-Math.exp(-dt*7.9))
}
function vfxPaint(c,fx){
 c.save();c.globalCompositeOperation='lighter';
 for(const s of fx.wave){
  const q=s.age/.39;c.globalAlpha=(1-q)**2;c.strokeStyle=s.color;c.lineWidth=9*(1-q);
  c.beginPath();c.arc(s.x,s.y,30+205*q,0,TAU);c.stroke()
 }
 for(const p of fx.dust){
  c.globalAlpha=clamp(1-p.life/p.max);line(c,p.color,p.w,p.x,p.y,p.x-p.vx*.026,p.y-p.vy*.026)
 }
 for(const l of fx.trails){
  const t=1-l.age/.28,w=l.size;
  c.save();c.globalAlpha=t*t;c.translate(l.x,l.y);c.rotate(l.angle);
  shine(c,0,0,w,52,l.col);
  polygon(c,[-w,0,-44,-5,w,0,44,5],'#fffce8');c.restore()
 }
 c.restore()
 for(const n of fx.labels){
  c.save();c.globalAlpha=clamp((.79-n.age)*3.3);
  const y=n.y-80*n.age,x=n.x;
  shine(c,x,y,140,53,'#1d0808',.9);words(c,n.text,x,y,n.large?53:35,n.color);c.restore()
 }
}


function cutLight(c,f,r){
 const m=f.move;
 if(!m||r.slash<=0||r.cast<.09)return;
 const a=(f.t-m.wind)/m.hit,q=clamp((a+.79)/1.08);
 const power=m.red||m===HEAVY||m===BREAK,hot=f.kind||power,rev=r.form===1?-1:1;
 const col=hot?(m.red?'#ff2416':'#ff943c'):'#77eaff';
 const fade=clamp(1.65-a);
 if(!fade)return;
 c.save();c.translate(r.sx,r.sy+12);c.scale(1,rev);
 c.globalAlpha=fade;
 const len=(m.range-30)/f.scale;
 if(r.form===2){
  const dx=q*len;
  shine(c,dx,8,263,24,col);
  polygon(c,[-60,10,dx,2,dx+115,-4,dx,12],'#fffcf1')
 }else{
  c.scale(1,r.form===4?.34:r.form===3?.95:.73);
  const th=-2.67+q*3.59;
  for(let b=0;b<4;b++){
   const points=[],len2=len+(b-1)*10;
   for(let i=-22;i<=22;i++){
    const u=abs(i)/22,ang=th-u*(2.64-abs(b-1)*.24);
    const radius=len2-(i<0?sin(PI*u)*(b===1?23:6):0)-28*u;
    points.push(cos(ang)*radius+12,sin(ang)*radius);
   }
   c.globalAlpha=fade*[.36,.92,.8,.34][b]*q;
   polygon(c,points,b===1?'#fff9cf':col);
  }
  c.globalCompositeOperation='lighter';
  shine(c,cos(th)*len,sin(th)*len,121,83,col,.86)
 }
 c.restore()
}
function fighter(c,f,fx){
 const t=fx.clock;
 const body=bodies[+!!f.kind],b=body.getContext('2d');
 b.setTransform(1,0,0,1,0,0);b.clearRect(0,0,800,620);b.translate(400,493);
 const r=paintFigure(b,f,t);
 if(f.flash>0){
  b.globalCompositeOperation='source-atop';b.fillStyle='rgba(255,236,202,'+clamp(f.flash*5)+')';
  b.fillRect(-400,-493,800,620);b.globalCompositeOperation='source-over'
 }
 c.save();c.translate(f.x,Y);c.scale(f.face*f.scale,f.scale);
 const dy=-f.h/f.scale;
 c.save();c.scale(1,-.64);c.globalAlpha=.25;
 c.drawImage(body,-400,dy-493);c.restore();
 c.translate(0,dy);c.drawImage(body,-400,-493);
 cutLight(c,f,r);
 if(f.act==='guard'){
  c.save();c.globalAlpha=f.guard>0?.98:.35;c.strokeStyle='#a3efff';c.lineWidth=3;
  c.beginPath();c.arc(36,-130,122,-1.06,.89);c.stroke();c.restore()
 }
 if(f.move&&f.kind&&f.t<f.move.wind){
  const m=f.move,remain=m.wind-f.t;
  if(m.red){
   c.save();c.translate(r.sx,-339);c.scale(f.face,1);
   const z=1+.1*sin(17*t);
   shine(c,0,0,79,70,'#fc180b');diamond(c,0,0,41*z,'#4e0d0dc9','#fb5e39',2);
   words(c,'危',0,-1,52,'#ffebc3');c.restore()
  }
  if(f.signal&&!m.red){
   const x=r.hand[0]+21*cos(r.ang),y=r.hand[1]+21*sin(r.ang),sz=85+25*sin(remain*16);
   const col=m.red?'#ff2915':'#ffbd14';
   c.save();c.translate(x,y);c.globalCompositeOperation='lighter';
   shine(c,0,0,sz,sz,col);shine(c,0,0,sz*2,13,col);
   polygon(c,[-sz,0,-7,-6,0,-sz*.75,7,-6,sz,0,7,6,0,sz*.75,-7,7],'#fffbd7');
   c.restore()
  }
 }
 c.restore()
}
function drawScene(c,bg,g,f,t){
 const z=f.zoom,cam=f.cam,stage=g.index;
 const quake=f.shake;
 const x=between(-quake,quake),y=between(-quake,quake)*.54;
 const back=1.15+.29*(z-1);
 c.drawImage(bg,800-800*back+(975-cam)*.16+x*.32,(Y-40)*(1-back)+y*.32,W*back,H*back);
 c.fillStyle=stage===2?'#1603022b':'#08142114';c.fillRect(0,0,W,H);
 if(g.p.act==='ult'){
  c.fillStyle='rgba(10,3,12,'+clamp(sin(PI*g.p.t/g.p.dur)*1.6,0,.84)+')';c.fillRect(0,0,W,H)
 }
 weather(c,t,stage,false);
 c.save();c.translate(800+x,Y+y);c.scale(z,z);c.translate(-cam,-Y);
 for(const a of [g.e,g.p]){
  shine(c,a.x,Y,209*a.scale,27,'#03060b',.98);
  if(a.h===0)oval(c,a.x,Y-1,100*a.scale,8,'#03030891')
 }
 for(const a of f.ghosts){
  c.save();c.translate(a.f.x,Y-a.f.h);c.scale(a.f.scale*a.f.face,a.f.scale);c.globalAlpha=.26*(1-a.age/.155);paintFigure(c,a.f,f.clock);c.restore()
 }
 const front=g.e.move&&g.e.t>=g.e.move.wind&&g.e.t<g.e.move.wind+.17;
 fighter(c,front?g.p:g.e,f);fighter(c,front?g.e:g.p,f);
 vfxPaint(c,f);c.restore();
 weather(c,t,stage,true);vignette(c,.74);
 if(f.red>0){
  const col=c.createRadialGradient(800,430,262,800,448,848);
  col.addColorStop(0,'#b7090200');col.addColorStop(1,'rgba(192,15,5,'+f.red*1.55+')');
  c.fillStyle=col;c.fillRect(0,0,W,H)
 }
 if(f.flash>0){c.fillStyle='rgba(255,223,183,'+f.flash+')';c.fillRect(0,0,W,H)}
 if(g.p.act==='ult'&&g.p.t<.94){
  const y=clamp(g.p.t*6);
  c.fillStyle='#050407';c.fillRect(0,0,W,103*y);c.fillRect(0,H-103*y,W,103*y);
  words(c,'惊',176,316,115,cream);words(c,'鸿',180,433,115,cream);words(c,'绝 技',179,528,27,gold)
 }
}


function drawHud(c,g,t,touch=false,fx=null){
 c.save();
 c.fillStyle=gradient(c,0,0,0,190,'#06060bee','#05060a8a','#07090600');c.fillRect(0,0,W,190);
 c.fillStyle=gradient(c,0,772,0,918,'#08090b00','#030609e8');c.fillRect(0,772,W,128);
 for(let i=0;i<2;i++){
  const actor=i?g.e:g.p;
  c.save();c.translate(i?W-107:107,84);c.scale(i?-1:1,1);
  diamond(c,0,0,52,'#09090cc4','#ba9369',1.4);
  diamond(c,0,0,46,gradient(c,0,-38,0,40,i?'#651e18':'#1d4650','#0b0b0f'),'#c3ae81',1);
  for(const s of [-1,1]){
   line(c,gold,2,0,s*52,10,s*46,35,s*46,47,s*34,s<0?51:116,s*34);
   diamond(c,0,s*52,4,cream);if(s>0)diamond(c,116,s*34,2.5,gold)
  }
  const len=471;
  polygon(c,[49,-12,len+74,-12,len+49,12,49,12,36,0],'#060608','#cab088',1.3);
  for(const bg of [true,false]){
   let x=50+len*(bg?actor.lag:actor.hp)/actor.maxhp;
   const fill=bg?cream:gradient(c,0,-10,0,9,...(i?['#ff9e69','#d9462c','#94221e']:['#e1f4dd','#66c6bb','#26777f']));
   if(x>50)polygon(c,[51,-8,x+15,-8,x,8,51,8,43,0],fill)
  }
  const full=i?g.broke:g.qi===100;
  const fill=i?g.armor/g.st.armor:g.qi*.01;
  polygon(c,[51,19,424,19,415,27,43,27],'#090909c4','#ac8f64',1);
  if(fill>0){
   const x=49+370*fill;
   polygon(c,[52,21,x,21,x-5,25,47,25],full?'#ffffcc':i?'#ffac49':'#94dede')
  }
  for(let n=0;n<3;n++)diamond(c,437+18*n,23,6,n<fill*3-.1?gold:'#221d18',gold);
  if(full)shine(c,244,23,280,18,'#ffbf61',.4+.15*sin(t*9));
  c.restore()
 }
 words(c,'烬',107,83,47,cream);words(c,g.st.boss[0],1493,84,47,cream);
 words(c,'夜 行 客',165,45,30,cream,brush,'left');
 words(c,g.st.title+'  ·  '+g.st.boss,1435,45,31,cream,brush,'right');
 words(c,'剑 意   '+Math.floor(g.qi)+'%',162,132,18,cream,song,'left');
 words(c,g.broke?'破 势':'架 势',1436,132,18,g.broke?gold:cream,song,'right');
 if(g.qi===100)words(c,touch?'惊鸿已就':'I   惊 鸿',425,140,29,gold);
 words(c,'第 '+g.st.chapter+' 折',800,39,19,gold,song);
 line(c,brass,1,694,42,739,42);line(c,brass,1,861,42,906,42);
 diamond(c,690,42,4,gold);diamond(c,910,42,4,gold);
 words(c,g.st.name,800,87,42,cream);
 if(g.combo>1){
  const q=clamp(g.comboTime*2);
  c.globalAlpha=q;shine(c,178,267,155,113,'#090708',.69);
  words(c,g.combo,144,242,73,g.combo>6?gold:cream,'Georgia');
  words(c,'连 斩',158,301,28,cream);c.globalAlpha=1
 }
 if(g.hint>0||g.elapsed<6.5&&g.index===0){
  const text=g.hint>0?g.lastHint:(touch?'金光时按「御」弹反，危招按「闪」避开':'金光时按 L 弹反，危招按空格闪避');
  const y=touch?189:814;
  c.fillStyle=gradient(c,496,0,1104,0,'#06050600','#060506dd','#060506dd','#06050600');
  c.fillRect(496,y-27,608,50);words(c,text,800,y,27,cream)
 }
 if(g.cool>0){
  const x=clamp((g.p.x-(fx?.cam??975))*(fx?.zoom??1)+800,102,1498);
  line(c,'#130f0a',5,x-38,764,x+38,764);line(c,cream,2.5,x-38,764,x-38+76*(1-g.cool/.56),764)
 }
 c.restore()
}

