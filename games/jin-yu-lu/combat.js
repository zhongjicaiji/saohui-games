'use strict';
// Coordinates are in arena units. Positive h is above the floor. All clocks use seconds.
const clamp = (x,l=0,r=1) => Math.min(r,Math.max(l,x));
const lerp = (x,y,t) => x+(y-x)*t;
const smooth = t => (t=clamp(t), t*t*(3-2*t));
const between = (l,r) => l+Math.random()*(r-l);
const { sin,cos,PI,abs,min,max } = Math, TAU = PI*2;
const STAGES = [
  {name:'渡鸦桥',chapter:'壹',title:'守桥人',boss:'铁面',art:'bridge',hp:560,armor:106,scale:1.14,speed:216,
   opening:'夜雨封桥。要过此关，先问我手中刀。', end:'铁面让开了桥头。追着那声竹哨，你没入了晨雾。',
   paths:[['cut'],['rush'],['cut','back'],['crush']], fury:[['rush','back'],['cut','crush'],['rush','cut']]},
  {name:'听风林',chapter:'贰',title:'白羽客',boss:'鹤隐',art:'grove',hp:825,armor:127,scale:1.06,speed:325,
   opening:'听得见风声，未必追得上我的影子。',end:'一片白羽落在掌心，边缘已有焦痕。山上的钟声停了。',
   paths:[['rush','swift'],['sweep'],['blink','back'],['leap']],fury:[['blink','swift','sweep'],['leap','swift'],['rush','blink','back']]},
  {name:'焚心寺',chapter:'叁',title:'无相僧',boss:'烬灭',art:'temple',hp:1160,armor:153,scale:1.28,speed:237,
   opening:'满城业火，皆由一念而生。',end:'佛前的最后一缕火熄了。你收刀下山，天光穿过云层，城里万家灯火还在。',
   paths:[['cut','back'],['crush'],['rush','swift'],['leap','cut']],fury:[['rush','back','crush'],['sweep','swift','back'],['leap','rush','cut'],['crush','crush']]}
];
const MODES = [
 {name:'行者',damage:0.65,timing:1.2,life:0.86,window:0.32},
 {name:'侠客',damage:1,timing:1,life:1,window:0.24},
 {name:'修罗',damage:1.32,timing:0.84,life:1.19,window:0.18}
];
// windup time, active time, recovery, reach, lunge, damage, pressure, animation
function motion(wind,hit,end,range,step,dmg,stress,pose,red=false){
 return {wind,hit,end,range,step,dmg,stress,pose,red,duration:wind+hit+end};
}
const LIGHT = [
 motion(.098,.095,.146,273,93,14,9,0), motion(.105,.095,.165,268,85,16,10,1),
 motion(.13,.12,.16,299,103,18,12,2), motion(.166,.16,.295,291,134,31,19,3)
];
const HEAVY=motion(.35,.15,.33,311,182,40,33,3);
const DIVE=motion(.095,.18,.21,300,145,26,22,3);
const BREAK=motion(.205,.21,.46,410,280,88,0,2);
const FOE_MOVES = {
 cut:motion(.69,.15,.58,307,118,15,0,0),
 back:motion(.42,.15,.62,315,120,15,0,1),
 swift:motion(.35,.115,.47,292,134,11,0,0),
 crush:motion(1,.2,.88,317,140,27,0,3,true),
 rush:motion(.715,.18,.72,333,464,20,0,2),
 sweep:motion(.77,.14,.64,344,266,21,0,4,true),
 blink:motion(.81,.15,.6,293,155,16,0,1),
 leap:motion(.95,.205,.77,312,205,23,0,3,true)
};
const mine = (kind,x,hp,scale) => ({
 kind,x,scale,h:0,vy:0,face:kind?-1:1,hp,maxhp:hp,lag:hp,v:0,walk:0,stride:0,
 act:'idle',t:0,dur:0,move:null,done:false,flash:0,blink:0,guard:0
});
function pose(f,act,dur=0,move=null){
 f.act=act;f.t=0;f.dur=dur;f.move=move;f.done=false;
}
const faceTo=(a,b)=>a.face=b.x<a.x?-1:1;
const dist=(a,b)=>abs(a.x-b.x);
const stageX=x=>clamp(x,112,1838);
function displace(f,x){f.x=stageX(f.x+x)}
function approach(f,o,d){
 const dx=(o.x-f.x)*f.face;
 displace(f,f.face*min(max(0,dx-217*f.scale),d));
}
function newGame(index,mode,emit=()=>{}){
 const st=STAGES[index],diff=MODES[mode];
 const p=mine(0,626,135,1),e=mine(index+1,1324,Math.round(st.hp*diff.life),st.scale);
 return {
  index,mode,st,diff,p,e,emit,keys:new Set(),queue:[],elapsed:0,freeze:0,ended:0,outcome:'',ready:false,
  qi:26,armor:0,lastStress:0,chains:0,chainTime:0,combo:0,comboTime:0,best:0,
  counters:0,hits:0,evades:0,attackNo:0,plan:[],wait:.45,enraged:false,broke:false,
  cool:0,parry:0,lock:0,perfect:0,burst:0,streak:0,lastHint:'',hint:0,dt:0
 };
}
function tell(g,msg,seconds=1.35){g.lastHint=msg;g.hint=seconds}
function gain(g,n){
 const before=g.qi;
 g.qi=clamp(g.qi+n,0,100);
 if(before<100 && g.qi===100){g.emit('charged',g.p);tell(g,'绝技已满 · 可施展惊鸿',1.8)}
}
function endFight(g,win){
 if(g.outcome)return;
 g.outcome=win?'win':'loss';
 const loser=win?g.e:g.p,winner=win?g.p:g.e;
 pose(loser,'die',1.3); loser.v=-loser.face*365;loser.vy=max(0,loser.vy);
 winner.v=0;g.freeze=.145;g.plan=[];g.hint=0;
 g.emit('finish',loser,win);
}
function crack(g){
 const e=g.e;
 g.broke=true;g.plan=[];g.armor=g.st.armor;
 pose(e,'broken',2.16);e.v=-e.face*91;g.freeze=.12;
 g.emit('break',e);tell(g,'破势 · 重斩追击',1.8);
}
function pressArmor(g,n){
 if(g.broke)return;
 g.lastStress=g.elapsed;
 g.armor=min(g.st.armor,g.armor+n);
 if(g.armor>=g.st.armor)crack(g);
}
function countHit(g){
 g.combo++;g.comboTime=2.35;g.best=max(g.best,g.combo);
}
function hurtFoe(g,m,ult=false){
 const {p,e}=g, fin=m===BREAK, heavy=m===HEAVY||fin||m===DIVE||m===LIGHT[3];
 const charging=e.act==='strike' && e.t<e.move.wind;
 const defended=charging && !ult && !fin;
 const dmg=Math.round(m.dmg*(defended?.56:g.broke&&!fin?1.22:1));
 e.hp=max(0,e.hp-dmg);e.flash=0.115;
 e.v=p.face*(defended?35:heavy?344:100);
 countHit(g);g.emit(ult?'ultHit':fin?'execute':defended?'armorHit':heavy?'heavyHit':'hit',e,p.face);
 g.freeze=ult?.028:fin?.15:heavy?.079:.045;
 if(!ult)gain(g,fin?24:heavy?12:7);
 if(!e.hp){endFight(g,true);return}
 if(fin){p.hp=min(p.maxhp,p.hp+12);g.broke=false;g.armor=0;g.hint=0;pose(e,'recoil',.68);g.wait=.1}
 else if(!ult)pressArmor(g,m.stress);
 if(!g.broke && e.act==='idle' && !ult){pose(e,'recoil',heavy?.21:.115)}
}
function hurtPlayer(g,m){
 const {p,e,diff}=g;
 if(p.act==='ult'||p.act==='execute'||p.blink>0){
  if(p.act==='dodge'&&p.t<.24){
   g.freeze=.075;g.perfect=.46;gain(g,17);g.evades++;g.emit('evade',p);
  }
  return;
 }
 if(p.act==='guard' && !m.red){
  if(g.parry>0){
   g.counters++;g.parry=0;g.plan=[];g.freeze=.108;g.perfect=.32;
   e.v=-e.face*382;p.v=e.face*91;pose(e,'recoil',.68);g.wait=.21;
   g.emit('parry',p);gain(g,28);pressArmor(g,48);g.lock=0;
   p.hp=min(p.maxhp,p.hp+5);countHit(g);
  }else{
   g.chip=true;p.hp=max(1,p.hp-Math.ceil(m.dmg*diff.damage*.27));p.guard=.16;
   p.v=e.face*398;g.freeze=.057;gain(g,4);g.emit('block',p);
  }
  return;
 }
 p.hp=max(0,p.hp-Math.round(m.dmg*diff.damage));
 p.v=e.face*(m.red?740:466);p.flash=.17;p.blink=.32;
 p.vy=p.h?45:0;
 g.combo=g.comboTime=g.chains=g.chainTime=0;g.hits++;
 g.freeze=.084;pose(p,'hurt',m.red?.34:.245);g.emit('damaged',p,e.face);
 if(!p.hp)endFight(g,false);
 else if(m.red)tell(g,'危招无法格挡 · 闪身避开',1.6);
}
function pushAction(g,key){
 if(g.outcome||g.keys.has(key))return;
 g.keys.add(key);
 if(['left','right'].includes(key))return;
 if(key==='ult' && g.qi<100){tell(g,'剑意未满 · 命中或弹反积攒',1.15);return}
 g.queue=g.queue.filter(q=>q.key!==key);
 g.queue.push({key,life:key==='guard'?.15:key==='heavy'?.37:.24});
}
function jump(g){g.p.vy=936;g.p.h=1;g.emit('step',g.p)}
function playerInput(g,dt){
 const {p,e,keys}=g;
 const dir=Number(keys.has('right'))-Number(keys.has('left'));
 const attacking=p.act==='strike',free=p.act==='idle'||p.act==='guard';
 const cancel=attacking&&p.t>=p.move.wind+.042, late=attacking&&p.t>=p.dur-.068;
 const actions=g.queue.filter(q=>(q.life-=dt)>0);g.queue=actions;
 let has=k=>actions.some(q=>q.key===k);
 function take(){g.queue=[];p.v=0;faceTo(p,e);g.parry=0}
 if(free||cancel){
  if(has('ult') && g.qi>=100){
   take();g.qi=0;g.burst=0;g.plan=[];g.broke=false;g.armor=0;g.hint=0;
   pose(p,'ult',1.38);pose(e,'recoil',1.59);p.vy=0;p.h=0;e.h=e.vy=e.v=0;
   g.emit('ultimate',p);return;
  }
  if(has('dodge') && g.cool<=0){
   take();p.dash=dir||-p.face;
   if(stageX(p.x+150*p.dash)===p.x||abs(stageX(p.x+150*p.dash)-p.x)<52)p.dash*=-1;
   pose(p,'dodge',.325);p.blink=.292;g.cool=.56;g.chains=0;g.emit('dodge',p);return;
  }
  if(has('guard')&&g.lock<=0){
   take();pose(p,'guard');g.parry=g.diff.window;g.lock=.34;g.emit('guard',p);return;
  }
  if(free&&has('jump')&&p.h===0){g.queue=actions.filter(q=>q.key!=='jump');jump(g)}
 }
 if(free||late){
  const heavy=has('heavy'),light=has('light')||(keys.has('light')&&!keys.has('guard')&&!(p.act==='guard'&&p.t<g.diff.window&&g.parry>0));
  if(heavy||light){
   take();
   const fin=heavy&&g.broke&&dist(p,e)<665;
   const air=p.h>18;
   const m=fin?BREAK:air?DIVE:heavy?HEAVY:LIGHT[g.chains%4];
   if(fin){g.broke=false;g.armor=0;g.hint=0;pose(e,'recoil',.83)}
   if(air)p.vy=-935;
   pose(p,fin?'execute':'strike',m.duration,m);
   g.chains=light&&!heavy&&!air?(g.chains+1)%4:0;g.chainTime=m.duration+.34;
   g.emit('swing',p,heavy);return;
  }
 }
 if(p.act==='guard'&&!keys.has('guard')&&p.t>max(.16,g.diff.window))pose(p,'idle');
 if(p.act==='idle'&&keys.has('guard'))pose(p,'guard');
 if(p.act==='idle'||p.act==='guard'){
  faceTo(p,e);
  p.v=lerp(p.v,dir*(p.act==='guard'?142:509),min(1,dt*22));
 }
}
function launchEnemy(g,name,chained){
 const {e,p}=g,o=FOE_MOVES[name],speed=g.diff.timing*(g.enraged?.91:1);
 faceTo(e,p);
 const m={...o,name,wind:o.wind*speed*(chained&&name==='cut'?.72:1),range:o.range*(.64+.33*e.scale)};
 m.duration=m.wind+m.hit+m.end;
 pose(e,'strike',m.duration,m);e.signal=false;e.from=e.x;e.v=0;
 if(name==='leap')e.vy=0;
 if(m.red)g.emit('warning',e);
}
function enemyBrain(g,dt){
 const {p,e,st}=g;
 if(e.act==='broken'){
  if(e.t>e.dur){g.armor=0;g.broke=false;pose(e,'idle');g.wait=.26}
  return;
 }
 if(e.act==='recoil'){
  if(e.t>e.dur)pose(e,'idle');
  return;
 }
 if(e.act!=='idle')return;
 faceTo(e,p);
 if(!g.enraged&&e.hp<=e.maxhp*.48){
  g.enraged=true;g.plan=[];g.attackNo=0;g.wait=.71;
  g.emit('fury',e);e.v=-e.face*736;
  tell(g,st.boss+' · 变招',1.25);return
 }
 const d=dist(p,e);
 const list=g.enraged?st.fury:st.paths,pattern=list[g.attackNo%list.length];
 const rush=pattern[0]==='rush'||pattern[0]==='leap'||pattern[0]==='blink';
 const ready=d<(rush?720:370);
 if(g.wait<=0&&ready){
  g.attackNo++;g.plan=pattern.slice();launchEnemy(g,g.plan.shift(),false);
 }else{
  const target=d>312?st.speed*(g.enraged?1.26:1):d<221&&g.wait>0?-st.speed*.62:0;
  e.v=lerp(e.v,target*e.face,min(1,dt*9));
 }
}
function perform(g,f,o,dt){
 const m=f.move,t=f.t,w=m.wind,enemy=!!f.kind;
 const a=(t-w)/m.hit;
 if(enemy){
  if(m.name==='blink' && t<w*.5){
   const to=stageX(o.x-252*o.face);
   f.x=lerp(f.from,to,smooth((t/w-.08)/.41));
   f.blink=.044;
  }
  if(m.name==='leap' && t<w+.07){
   const q=clamp((t-w*.18)/(w*.82+.07));
   f.h=sin(q*PI)*283;
   if(t<w*.85)approach(f,o,dt*597);
  }
  if(t<w-.22)faceTo(f,o);
  if(t>=w-(m.red?.34:.215)&&!f.signal){
   f.signal=true;g.emit('glint',f,m.red);
  }
 }
 const span=min(w,enemy?.21:.115)+m.hit*.57;
 const start=w-min(w,enemy?.21:.115);
 const dx=smooth((t-start)/span)-smooth((t-dt-start)/span);
 if(dx>0)approach(f,o,m.step*dx);
 if(a>=0 && !f.done && a<=1){
  const d=(o.x-f.x)*f.face;
  const close=d>=-67 && d<m.range;
  const level=abs(f.h-o.h)<(m.pose===4?108:m.pose===3?228:175);
  if(close&&level&&(!o.kind||o.blink<=0)){
   f.done=true;
   if(enemy)hurtPlayer(g,m);else hurtFoe(g,m);
  }
 }
 if(g.outcome||f.move!==m)return;
 if(enemy && g.plan.length && t>w+m.hit+.055){
  launchEnemy(g,g.plan.shift(),true);return
 }
 if(t>=m.duration){
  pose(f,'idle');
  if(enemy)g.wait=(g.enraged?.28:.47)*g.diff.timing;
 }
}
function doUltimate(g){
 const {p,e}=g;
 const times=[.24,.395,.55,.705,1.06];
 if(p.t>=times[g.burst]){
  const final=g.burst===4;
  g.burst++;
  p.x=stageX(e.x+(g.burst%2?1:-1)*(final?262:175));
  if(dist(e,p)<125)p.x=stageX(e.x+(e.x<965?189:-189));
  faceTo(p,e);faceTo(e,p);
  hurtFoe(g,{dmg:final?58:17,stress:0},true);
 }
 if(p.t>=p.dur){pose(p,'idle');g.wait=.35}
}
function physics(g,f,dt){
 const action=f.act,walk=action==='idle'||action==='guard';
 f.t+=dt;
 if(!walk)f.v*=Math.exp(-dt*8);
 f.stride=lerp(f.stride,walk?clamp(abs(f.v)/280):0,min(1,dt*14));
 f.walk+=f.face*f.v*dt*.034;
 displace(f,f.v*dt);
 if(f.h>0&&f.move?.name!=='leap'){
  f.vy-=dt*2170;f.h=max(0,f.h+f.vy*dt);
  if(f.h===0){f.vy=0;g.emit('step',f)}
 }
 for(const k of ['flash','blink','guard'])f[k]=max(0,f[k]-dt);
 f.lag=max(f.hp,f.lag-dt*f.maxhp*.47);
}
function separate(p,e){
 const gap=178,delta=e.x-p.x;
 if(abs(delta)>=gap||p.h>138||e.h>138||p.act==='dodge'||p.act==='ult'||(e.move?.name==='blink'&&e.t<e.move.wind*.54))return;
 const side=delta<0?-1:1;
 const center=clamp((e.x+p.x)/2,112+gap/2,1838-gap/2);
 p.x=center-side*gap/2;e.x=center+side*gap/2;
}
function tick(g,dt){
 const {p,e}=g;
 if(g.freeze>0){g.freeze-=dt;g.dt=dt*.28;return}
 if(g.outcome){
  g.ended+=dt;
  let step=dt*(g.ended<.4?.29:1);
  physics(g,p,step);physics(g,e,step);g.dt=step;
  const win=g.outcome==='win'?p:e;
  if(g.ended>.47&&win.act!=='idle')pose(win,'idle');
  g.ready=g.ended>=1.78;return
 }
 g.perfect=max(0,g.perfect-dt);dt*=g.perfect>0?.57:1;g.dt=dt;
 g.elapsed+=dt;g.wait-=dt;
 for(const k of ['cool','chainTime','comboTime','parry','lock','hint'])g[k]=max(0,g[k]-dt);
 if(!g.chainTime)g.chains=0;
 if(!g.comboTime)g.combo=0;
 if(!g.broke&&g.elapsed-g.lastStress>3)g.armor=max(0,g.armor-dt*7);
 physics(g,p,dt);physics(g,e,dt);
 if((p.act==='hurt'||p.act==='dodge')&&p.t>=p.dur)pose(p,'idle');
 playerInput(g,dt);
 if(p.act==='dodge'){
  const fun=t=>1-(1-clamp(t/.325))**2;
  displace(p,365*p.dash*(fun(p.t)-fun(p.t-dt)));
 }else if(p.act==='ult')doUltimate(g);
 else if(p.move)perform(g,p,e,dt);
 if(g.outcome)return;
 if(p.act!=='ult'){
  enemyBrain(g,dt);
  if(e.move)perform(g,e,p,dt);
 }
 separate(p,e);
}
