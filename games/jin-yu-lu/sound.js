'use strict';
// Original pentatonic score, wind, drums, and impact sounds, generated locally.
const music=(()=>{
 let ac,master,air,noise,muted=false,last=0,n=0;
 function open(){
  if(!window.AudioContext||muted)return;
  if(ac){if(ac.state==='suspended')ac.resume().catch(()=>{});return}
  try{
   ac=new AudioContext();master=ac.createGain();master.gain.value=.53;
   const limit=ac.createDynamicsCompressor();master.connect(limit);limit.connect(ac.destination);
   noise=ac.createBuffer(1,ac.sampleRate*3,ac.sampleRate);
   const a=noise.getChannelData(0);
   for(let i=0;i<a.length;i++)a[i]=Math.random()*2-1;
   const src=ac.createBufferSource();src.buffer=noise;src.loop=true;
   const filt=ac.createBiquadFilter();filt.type='lowpass';filt.frequency.value=1400;
   air=ac.createGain();air.gain.value=.031;src.connect(filt);filt.connect(air);air.connect(master);src.start()
  }catch{ac=null}
 }
 function play(freq,to,dur,vol,type='sine',when=0,attack=.005){
  if(!ac||muted)return;
  const t=ac.currentTime+when,v=ac.createGain(),o=type==='noise'?ac.createBufferSource():ac.createOscillator();
  let p;
  if(type==='noise'){
   const filter=ac.createBiquadFilter();filter.type='bandpass';filter.Q.value=.9;
   o.buffer=noise;p=filter.frequency;o.connect(filter);filter.connect(v);
  }else{o.type=type;p=o.frequency;o.connect(v)}
  p.setValueAtTime(freq,t);p.exponentialRampToValueAtTime(to,t+dur*.83);
  v.gain.setValueAtTime(.0001,t);v.gain.exponentialRampToValueAtTime(vol,t+attack);
  v.gain.exponentialRampToValueAtTime(.0001,t+dur);
  v.connect(master);o.start(t);o.stop(t+dur+.05)
 }
 const wind=(a,b,t,v,d=0,w=.006)=>play(a,b,t,v,'noise',d,w);
 function bell(f,amp=.09,len=1){
  [1,1.52,2.31,3.11].forEach((r,i)=>play(f*r,f*r*.999,len/(1+i*.41),amp/(i+1)))
 }
 function drum(v=.26){play(144,38,.54,v);play(91,48,.42,v*.42,'triangle');wind(640,176,.12,v*.5)}
 function sfx(kind,heavy){
  if(!ac||muted)return;
  switch(kind){
   case 'menu':play(421,406,.14,.068,'triangle');break;
   case 'choose':bell(525,.071);wind(555,2700,.26,.1);break;
   case 'warning':play(228,66,.76,.14,'triangle');wind(165,1700,.8,.2,0,.16);break;
   case 'glint':if(!heavy)bell(1217,.078,.48);else wind(720,2812,.36,.3);break;
   case 'guard':case 'block':bell(809,.08,.32);wind(2849,990,.13,.2);break;
   case 'parry':case 'break':bell(793,.24,1.45);bell(1433,.1,.74);drum(.31);wind(5125,840,.52,.35);break;
   case 'hit':case 'heavyHit':case 'armorHit':case 'ultHit':case 'damaged':
    drum(kind==='hit'?.23:.37);wind(3812,191,.24,.43);bell(kind==='damaged'?222:between(485,778),.067,.36);break;
   case 'swing':case 'evade':case 'dodge':wind(heavy?629:1280,129,.29,.26,heavy?.2:0,.063);break;
   case 'step':wind(441,89,.24,.14);break;
   case 'charged':bell(603);play(905,905,.8,.065,'sine',.13);break;
   case 'fury':case 'start':drum(.56);bell(113,.18,1.7);wind(1002,96,.97,.27);break;
   case 'finish':case 'ultimate':case 'execute':
    drum(.49);wind(3661,155,.84,.42);bell(702,.16,1.6);play(133,26,1.5,.44);break;
   case 'win':case 'loss':
    (kind==='win'?[196,294,392,440,588]:[294,220,147,110]).forEach((f,j)=>play(f,f*.995,1.96,.134,'triangle',j*.17));break
  }
 }
 function score(battle,level){
  if(!ac||muted||ac.currentTime<last)return;
  const step=battle?.276:.46;
  last=ac.currentTime+step;
  const melody=[0,-1,7,-1,12,10,7,-1,5,-1,3,5,0,-1,-1,-1,7,-1,10,12,14,-1,19,-1,17,14,12,-1,10,-1,7,-1];
  const root=[146.83,164.81,130.81][level];
  const tone=melody[n%32];
  if(tone>=0){
   const f=root*2**(tone/12);
   play(f*1.012,f,1.45,.081,'triangle');play(f*2,f*1.99,.84,.032);
   play(f,f,1.3,.018,'sine',.34)
  }
  if(n%8===0)play(root*.5,root*.5,2.9,.128,'sine',0,.18);
  if(battle&&[0,3,6,8,12,14].includes(n%16))drum(n%4?.13:.21);
  if(battle&&n%4===2)wind(1063,739,.19,.048);
  n++
 }
 function mute(value){
  muted=value;
  if(!muted)open();
  if(master)master.gain.setTargetAtTime(muted?0:.53,ac.currentTime,.03)
 }
 return {open,sfx,score,mute}
})();
