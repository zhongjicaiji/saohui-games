'use strict';
// The silhouette is constructed around planted feet, hips, shoulders and wrists.
// The pose targets below are interpolated before solving the elbows and knees.
function polygon(c,points,fill,stroke,width=1){
 c.beginPath();c.moveTo(points[0],points[1]);
 for(let i=2;i<points.length;i+=2)c.lineTo(points[i],points[i+1]);
 if(fill){c.closePath();c.fillStyle=fill;c.fill()}
 if(stroke){c.strokeStyle=stroke;c.lineWidth=width;c.stroke()}
}
function line(c,col,w,...p){polygon(c,p,null,col,w)}
function oval(c,x,y,w,h,color,rot=0){
 c.beginPath();c.ellipse(x,y,w,h,rot,0,TAU);c.fillStyle=color;c.fill()
}
function gradient(c,x,y,r,b,...stops){
 const g=c.createLinearGradient(x,y,r,b);
 stops.forEach((s,i)=>g.addColorStop(i/(stops.length-1),s));return g;
}
function curve(c,color,width,...p){
 c.beginPath();c.moveTo(p[0],p[1]);c.bezierCurveTo(...p.slice(2));c.lineWidth=width;c.strokeStyle=color;c.stroke();
}
const ink='#070910',glint='#ffe6b4',brass='#ac7949',bronze='#684126';
const colors=[
 ['#10131c','#2e3946','#617787','#b8d0cf','#78111a','#e42924','#ff6740'],
 ['#170e14','#472024','#80302c','#c7784d','#441017','#9d2522','#ef6744'],
 ['#39383d','#848580','#cec8b9','#fff7de','#0e3638','#207274','#83d5b6'],
 ['#170e0f','#472929','#90301c','#e57c2d','#761709','#cc3311','#ff9b3b']
];
function mixPose(a,b,t){return a.map((v,k)=>lerp(v,b[k],t))}
function rig(f,time){
 const k=f.kind,j=f.walk,u=f.stride,b=sin(time*2.6+k),lift=clamp(f.h/72);
 // hip x, height, torso angle, blade hand relative to shoulder, blade angle,
 // free hand relative to shoulder, step width, head angle
 let v=[
 [0,125, .23, 29,74,.43,67,49,64,.14],
 [0,121,.14, 43,59,-.62,63,31,66,-.04],
 [0,137,.035, 27,75,.29,42,37,48,.02],
 [0,118,.18,32,68,-2.08,70,16,67,.02]
 ][k].slice();
 v[1]+=b*2.4;v[2]+=b*.024;v[4]+=b*4;v[5]+=b*.038;
 v=mixPose(v,[0,114+abs(sin(j))*12,.42,-49+33*sin(j),53,2.88,58-30*sin(j),35,63,.12],u);
 if(lift)v=mixPose(v,[-5,124,.34,-48,52,2.85,63,4,56,.08],lift);
 const m=f.move,t=f.t;
 let slash=0,wind=0,cast=0,form=0,fall=0;
 if(m){
  form=m.pose;
  const a=(t-m.wind)/m.hit;
  wind=smooth(t/(m.wind*.71));slash=smooth((a+.69)/1.05);
  cast=wind*(1-smooth((a-1.15)*m.hit/(m.end*.87)));
  const prep=[
   [-18,104,-.14,-25,-65,-2.9,65,25,79,-.09],
   [-14,98,.41,-35,62,2.82,69,-24,76,.23],
   [-21,107,.1,-53,43,.05,77,19,79,-.1],
   [-8,124,-.13,12,-65,-2.47,40,-47,71,-.1],
   [-16,77,.46,-57,48,2.68,70,18,78,.23]
  ][form];
  const follow=[
   [32,93,.64,78,20,.56,-59,57,88,.32],
   [19,121,.09,65,-42,-1.05,-58,43,79,-.07],
   [32,84,.79,85,6,-.11,-78,5,96,.3],
   [32,76,.89,63,49,.31,41,47,97,.43],
   [32,70,.73,76,33,-.17,-74,13,96,.32]
  ][form];
  const move=mixPose(prep,follow,slash);
  move[3]+=sin(PI*slash)*(form===2?4:37);
  move[4]-=sin(PI*slash)*(form===3?49:15);
  v=mixPose(v,move,cast);
 }else if(f.act==='guard'){
  v=mixPose(v,[-11,107,.24,57,43,-1.31,33,57,70,.1],smooth(t/.078));
 }else if(f.act==='dodge'){
  v=mixPose(v,[-8,67,.99,-61,25,2.96,66,36,83,.37],.8+.2*sin(PI*t/f.dur));
 }else if(f.act==='ult'){
  const a=t<.24?0:sin((t-.24)*20);
  v=t<.24?[-15,88,.52,-44,43,2.92,49,5,85,.26]:[22,91,.69,75,19+a*26,a*.79,-63,41,90,.19];
 }else if(f.act==='broken'||f.act==='die'){
  fall=f.act==='die'?smooth((t-.34)/.78):0;
  v=mixPose(v,[0,64,.89,30,61,.19,55,60,48,.87],smooth(t/.21));
  v[2]+=fall*.66;v[1]-=fall*37;v[9]+=fall*.5;
 }else if(f.act==='hurt'||f.act==='recoil'){
  v=mixPose(v,[-16,104,-.49,-40,62,2.76,45,71,76,-.34],1-smooth(t/f.dur));
 }
 const [x,h,lean,wx,wy,ang,ax,ay,step,nod]=v;
 const sx=x+sin(lean)*79,sy=-h-cos(lean)*79;
 const feet=[-1,1].map(d=>{
  const z=j+(d<0?PI:0),up=max(0,sin(z))*u;
  return [lerp(d*step,cos(z)*61,u)-lift*12,-10-up*47-(d===1?lift*61:lift*11)];
 });
 return {x,y:-h,sx,sy,lean,nod,feet,hand:[sx+wx,sy+wy],off:[sx+ax,sy+ay],ang,cast,slash,form,fall}
}
function joint(a,b,len,bend){
 const x=b[0]-a[0],y=b[1]-a[1],r=max(.01,Math.hypot(x,y));
 const t=Math.sqrt(max(0,len*len-r*r/4))*bend/r;
 return [a[0]+x/2-y*t,a[1]+y/2+x*t];
}
function bone(c,a,b,paint){
 const dx=b[0]-a[0],dy=b[1]-a[1];
 c.save();c.translate(...a);c.rotate(Math.atan2(-dx,dy));paint(Math.hypot(dx,dy));c.restore();
}
function cloth(c,w,p){return gradient(c,-w,0,w,0,ink,p[0],p[1],p[0],p[2])}
function metal(c,w){return gradient(c,-w,0,w,0,'#14161d','#3c4551','#161921','#242a32','#839293')}
function gilt(c,w){return gradient(c,-w,0,w,0,'#492719','#c08a4b','#714224','#ffc878','#603319')}
function leg(c,p,hip,foot,near){
 const knee=joint(hip,foot,69,-.86);
 bone(c,knee,foot,l=>{
  polygon(c,[-13,-5,13,-5,15,12,9,l-3,10,l+5,-10,l+4,-9,l-5,-14,16],metal(c,16),ink,2);
  for(let y=9;y<l-3;y+=9){
   line(c,y===9?brass:'#59606a',1.4,-11,y,9,y+4);
   line(c,'#08090d',2,-10,y+4,10,y);
  }
  polygon(c,[4,13,11,9,7,l-8],p[2]);line(c,'#aaa18b',1,10,13,7,l-17)
 });
 bone(c,hip,knee,l=>{
  polygon(c,[-19,-8,14,-10,20,16,18,l-16,21,l-8,13,l+4,-11,l+7,-20,l,-18,l-9,-25,23],cloth(c,22,p),ink,1.4);
  polygon(c,[-20,9,-6,l-7,12,l-22,-10,l+3,-22,l-14,-19,l-17],p[0]);
  line(c,p[2],1.5,17,20,10,l-17,17,l-9,-3,l+3);
  line(c,'#06070b',3,-15,l-19,0,l-5,14,l-17)
 });
 c.save();c.translate(...foot);
 polygon(c,[-10,-10,7,-13,12,-3,27,3,29,8,23,10,-12,10,-12,6],ink);
 line(c,'#645548',2,-10,8,23,8,28,5);line(c,'#657583',1,8,-5,24,2,28,2);
 if(!near)line(c,bronze,2,-10,-4,8,-8);
 c.restore()
}
function arm(c,p,a,b,near,k){
 const jointPt=joint(a,b,44,near?1:.85);
 const bulky=k===1||k===3;
 bone(c,a,jointPt,l=>{
  const w=bulky?22:18;
  polygon(c,[-w,-9,12,-12,w,9,16,l-5,12,l+9,-16,l+10,-w,l,-w+3,l-7,-w-3,12],cloth(c,w,p),ink,1.6);
  polygon(c,[-w,9,1,l-6,14,l-12,-8,l+7,-w,l-2],p[0]);
  line(c,p[2],1.4,-17,l-4,4,l+3,14,l-7)
 });
 bone(c,jointPt,b,l=>{
  polygon(c,[-13,-8,14,-9,11,l-4,7,l+3,-9,l+2,-14,14],metal(c,15),ink,1.6);
  for(let i=0;i<4;i++){
   const y=i*l/5;
   line(c,i===0?brass:'#757370',1.3,-12+i,y+1,3,y+6,11-i,y);
   line(c,ink,1.4,-12+i,y+3,3,y+8,11-i,y+2)
  }
  polygon(c,[-10,l-10,9,l-12,10,l-5,-10,l-3],gilt(c,10));
  oval(c,0,l,10,10,ink)
 });
 if(!near&&k!==2){
  c.save();c.translate(...b);c.rotate(-.36);
  polygon(c,[-9,-3,5,-9,14,-4,12,7,5,12,-7,9],ink);
  for(let i=0;i<4;i++)line(c,'#a97351',1.6,i*4-2,8,i*4+1,5,i*4+1,1);c.restore()
 }
 if(near||bulky){
  c.save();c.translate(...a);c.rotate(.1);
  const w=bulky?28:22;
  for(let i=2;i>=0;i--){
   const y=i*9;
   polygon(c,[-w-3,y+8,-w+1,y-8,-14,y-16,7,y-19,18,y-13,w,y+4,6,y+12,-12,y+12],k===3?gilt(c,w):metal(c,w),ink,1.5);
   line(c,brass,1.4,-w-3,y+7,-10,y+11,7,y+10,w,y+3);
   for(let a=-2;a<=2;a++)oval(c,a*7,y+6-abs(a)*1.35,1.35,1.35,glint);
  }
  line(c,'#d5dddc',1.8,-w-1,1,-w+3,-9,-14,-16,7,-19,16,-14);
  polygon(c,[-10,-4,0,-15,11,-4,0,5],gilt(c,11),ink);
  polygon(c,[-5,-4,0,-10,4,-4,0,1],p[4]);
  c.restore()
 }
}
function ribbon(c,x,y,len,w,t,p,flow,wind){
 const edge=[],low=[],seam=[];
 for(let i=0;i<=20;i++){
  const q=i/20;
  const xx=x-len*q*(.82+flow*.15),yy=y+(sin(t-q*6)*15+cos(t*.69-q*9)*11+wind-flow*44)*q+sin(q*4+t)*6;
  const width=w*(1-q*.57)*(.9+.23*sin(q*10-t))*(i===20?.12:1);
  edge.push(xx,yy-width);low.unshift(xx,yy+width);seam.push(xx,yy+width*.32)
 }
 polygon(c,edge.concat(low),gradient(c,x,y,x-len,y,p[4],p[5],p[4],p[5]),p[4]);
 polygon(c,edge,null,p[6],1.45);polygon(c,seam,null,p[4],1.6)
}
function coat(c,r,p,k,t,flow){
 const {x,y,feet}=r;
 c.save();c.translate(x,y);
 const tail=clamp(flow+sin(t*2)*.05);
 const end=-85-tail*87+sin(t*4)*7,dy=min(-y-11,109)-tail*57;
 polygon(c,[-27,-11,8,-8,9,46,-42,dy+7,-58,dy-5,-96,dy+2,end+7,dy-8,end-12,dy-3,end+5,dy-20,end-22,dy-28,-65,29],gradient(c,0,0,end,dy,p[0],ink,p[1],ink),ink,1.5);
 for(let i=0;i<6;i++){
  const u=i/6,X=end*u-12,Y=dy-12+sin(i*2)*9;
  polygon(c,[-19,-4,-39,39,X-22,Y,X-6,Y-4],i%2?p[0]:p[1]);
  line(c,i===4?brass:p[2],.85,-22,1,-41,35,X-17,Y-3);
 }
 c.restore()
}
function robe(c,r,p,k,t){
 const {x,y,lean}=r;
 c.save();c.translate(x,y);
 const w=k===3?34:28;
 const sway=sin(t*4)*5;
 for(let j=-1;j<=1;j++){
  const a=j*27+sway+5,dy=min(-y-16,86)-abs(j)*12;
  polygon(c,[-22+j*10,-4,j*19+14,-6,a+18,dy-8,a-7,dy+6,a-31,dy+1],cloth(c,w,p),ink,1.3);
  line(c,k===2?p[3]:brass,1.2,j*19+12,1,a+15,dy-11,a-5,dy+1,a-25,dy-2);
  for(let i=0;i<4;i++)line(c,p[1],1.2,a-20+i*7,dy-14,a-13+i*7,dy-10)
 }
 c.rotate(lean);
 polygon(c,[-23,3,-w-4,-57,-31,-75,-10,-91,17,-88,w,-76,w+5,-51,23,-16,26,2],cloth(c,34,p),ink,2);
 polygon(c,[-12,-88,20,-41,16,-17,-24,-60],p[0]);
 polygon(c,[17,-86,26,-72,-15,-11,-25,-30],p[1]);
 line(c,p[3],1,20,-84,24,-74,-21,-19);
 line(c,brass,2,-17,-83,5,-55);
 for(let i=0;i<4;i++)line(c,p[2],1,24,-49+i*8,12,-40+i*8,-17,-36+i*6);
 polygon(c,[-28,-20,24,-18,27,1,-23,7,-30,3],gradient(c,-20,0,25,0,ink,p[4],p[5],ink),ink);
 line(c,brass,2,-28,-16,1,-9,27,-13);line(c,brass,1,-23,3,27,-2);
 oval(c,9,-8,10,11,ink);oval(c,9,-8,8,9,gilt(c,15));oval(c,9,-8,5,6,ink);
 polygon(c,[5,-8,9,-14,13,-8,9,-2],glint);
 if(k===3)for(let i=0;i<9;i++){
  const x=-25+i*7,y=-83+sin(i*.38)*39;
  oval(c,x,y,6.7,7.2,ink);oval(c,x,y-1,5.4,5.8,bronze);oval(c,x+1,y-3,2,2,glint)
 }
 c.restore()
}

function head(c,r,p,k,t,flow){
 c.save();c.translate(r.sx,r.sy);c.rotate(r.nod);
 const X=5,Y=-31;
 if(k!==3){
  const hair=k===2?'#161c24':ink;
  for(let i=0;i<13;i++){
   const a=-33-flow*65-i*3.9;
   const y=-6+sin(i*2+t*5)*13-flow*51,dy=-30+sin(3*i+t*4)*13;
   c.beginPath();c.moveTo(1,-48);c.bezierCurveTo(-33,-53,-25-i*3,dy,a,y);
   c.bezierCurveTo(-20-i*3,dy-5,-35,-67,2,-50);c.fillStyle=i%4===0?'#292a32':hair;c.fill()
  }
 }
 c.translate(X,Y);
 polygon(c,[-17,0,-6,30,9,30,11,6],ink);
 polygon(c,[-14,-19,11,-18,17,-8,16,-2,21,6,17,7,14,19,7,21,-8,13,-15,4],gradient(c,-12,0,21,2,ink,'#442d2b',k===0?'#bd8963':'#ded1b0'),ink,1.3);
 if(k===0){
  polygon(c,[-16,-9,18,-7,15,3,9,0,-5,8,-15,23],ink);
  line(c,'#e7bc8d',1,12,1,16,.3);
  for(let i=0;i<7;i++)curve(c,i===3?'#7b7977':ink,1.45,-11+i*3,-16,-22+i*4,6,10-i*4,13,-12+i*3,28+sin(t*4+i)*6);
  c.rotate(.085);
  polygon(c,[-66,1,-9,-31,8,-30,68,1,47,4,-40,3],gradient(c,0,-28,0,4,'#887560','#272125','#12141c',ink),ink,2);
  for(let i=-13;i<=13;i++){
   line(c,i%3?'#51433a':'#937658',.75,i*.56,-28,i*4.7,0);
   if(i%2===0)line(c,'#181417',1.35,i*4.7,0,i*4.7-2,4+sin(i*233)*3);
  }
  for(let i=0;i<4;i++)line(c,'#110f10',1,-13-i*12,-26+6*i,0,-24+6*i,14+i*12,-26+6*i);
  line(c,'#d9c6ab',1.55,-66,.5,-41,-13,-9,-31,8,-30,66,0);
  line(c,'#a5967b',1.4,-65,0,26,1,67,0)
 }else{
  if(k===1){
   polygon(c,[-29,25,-23,-6,-17,-22,-2,-29,15,-19,24,-3,-12,1,-7,30],metal(c,25),ink,2);
   for(let i=0;i<4;i++)line(c,brass,1.5,-22,-9+i*9,-6,-10+i*9);
   polygon(c,[-22,-8,-47,-34,-30,-26,1,-10,21,-38,15,-10,5,0],gilt(c,32),ink);
   line(c,glint,1.4,-45,-33,-23,-15,2,-6,20,-37)
  }else if(k===2){
   oval(c,-9,-24,15,16,ink);line(c,brass,3,-30,-20,11,-28);oval(c,-30,-20,5,5,'#8adbc8');
   polygon(c,[-21,17,-23,-8,-13,-23,4,-22,15,-18,0,-9],ink);
   line(c,'#8c827b',1.1,-23,10,-15,-14,1,-21)
  }else{
   for(let i=0;i<9;i++){
    c.save();c.rotate(i*.49-1.9);
    polygon(c,[-6,-17,3,-50-6*cos(i*2),7,-19],gilt(c,11),ink);
    c.restore()
   }
   oval(c,0,-4,22,26,bronze);oval(c,3,-4,20,25,gilt(c,22));
  }
  polygon(c,[-12,-9,-1,-16,18,-10,16,-2,22,6,17,7,15,19,5,24,-8,11],k===2?gradient(c,-12,0,20,3,'#645d58','#f4ebd4','#fffce0'):gilt(c,22),ink,1.5);
  polygon(c,[-8,-7,16,-1,10,4,1,2],ink);
  line(c,k===2?'#923225':'#ff4114',2,6,-1,14,.6);
  line(c,ink,1.6,6,13,15,12);
  line(c,bronze,1.4,1,6,3,16,11,20);
  if(k!==2)polygon(c,[-7,8,2,10,6,22],glint,ink);
 }
 c.restore();
 c.save();c.translate(r.sx,r.sy);
 polygon(c,[-24,-21,17,-13,31,-16,25,0,12,11,-13,4,-35,-4],gradient(c,5,-22,0,8,p[4],p[5],p[4],ink),p[4]);
 line(c,p[6],1.6,-28,-18,9,-10,30,-15);
 line(c,p[5],1.6,-27,-6,3,2,23,-2);c.restore()
}
function blade(c,p,q,ang,k,hot,off=false){
 const len=[184,191,174,204][k]-(off?53:0),w=[5,11,4.5,15][k];
 c.save();c.translate(...q);c.rotate(ang);
 const shade=gradient(c,12,0,len,0,'#4c5d70','#e5eeed','#75889c','#e5f6ff','#586570');
 polygon(c,[12,-w,54,-w-1,len-22,-w-6,len+6,-w-13,len-3,0,len-26,w,17,w+2],k===3?'#392128':shade,ink,2);
 polygon(c,[17,0,len-24,-3,len+5,-w-13,len-4,0,len-31,w,17,w+2],k===3?'#dc4415':k===1?'#828e9d':'#758296');
 line(c,hot?'#ffce77':'#fff',2.5,18,w+1,len-27,w,len-3,0,len+6,-w-13);
 line(c,'#cddaff',1,18,-w+1,len-23,-w-5);
 if(k===1||k===3)for(let i=0;i<9;i++){
  const x=i*16+36;
  polygon(c,[x-4,-6,x,-10,x+4,-6,x,-2],k===1?ink:'#f59524');
 }
 polygon(c,[-33,-4,17,-5,17,5,-33,5],ink);
 for(let i=-30;i<=11;i+=5)line(c,brass,2,i,-4,i+4,4);
 polygon(c,[12,-6,8,-19,15,-17,23,-4,20,5,14,18,8,16,13,6],gilt(c,18),ink);
 oval(c,-32,0,4,7,brass);
 oval(c,-1,1,10,10,'#17151b');
 for(let j=0;j<4;j++)line(c,'#a17b65',1.8,-7+j*4,-5,-6+j*4,-1,-6+j*4,3)
 c.restore()
}
function paintFigure(c,f,t,r=rig(f,t)){
 const k=f.kind,p=colors[k],flow=clamp(f.stride*.72+r.cast*.87+(f.act==='dodge'?1:0)+abs(f.v)*.0007);
 c.save();c.lineJoin='round';c.lineCap='round';
 const hip=[r.x,r.y],a=[r.sx-9,r.sy+5],b=[r.sx+13,r.sy+4];
 ribbon(c,r.sx,r.sy-11,k===3?132:177,k===2?8:12,t*5,p,flow,46);
 ribbon(c,r.sx,r.sy-8,k===1?113:140,5,t*5+1.3,p,flow,68);
 leg(c,p,hip,r.feet[1],false);
 if(k===2)blade(c,p,r.off,-1.27,2,false,true);
 arm(c,p,b,r.off,false,k);
 coat(c,r,p,k,t,flow);
 leg(c,p,hip,r.feet[0],true);
 robe(c,r,p,k,t);
 if(!k){
  c.save();c.translate(r.x-8,r.y-9);c.rotate(-.39);
  polygon(c,[-176,-4,7,-8,6,6,-174,5],ink);
  line(c,'#61514a',2,-175,-4,-5,-5);line(c,brass,5,-170,-4,-170,5);c.restore()
 }
 head(c,r,p,k,t,flow);
 arm(c,p,a,r.hand,true,k);
 blade(c,p,r.hand,r.ang,k,f.signal&&f.move?.red);
 c.restore();
 return r;
}

