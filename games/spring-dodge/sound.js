// Offline Web Audio mixer. Musical events are scheduled on the audio clock.
const sound = (() => {
  let ctx, master, bg, hiss, enabled = true, ready, noteAt, beat, tempo, speaking = null, generation = 0;
  const bank = new Map();
  const melody = [0,2,4,7, 9,null,7,4, 7,9,12,9, 7,null,4,null,
    2,4,7,2, 4,2,0,-3, 0,4,2,-3, 0,null,null,null,
    12,12,9,7, 9,12,14,null, 9,7,4,2, 7,null,9,null,
    0,4,7,9, 7,4,2,0, -3,0,2,-3, 0,null,null,null];
  try { enabled = localStorage.getItem('dodge.sound') !== 'off'; } catch {}
  function unlock(){
    if (!enabled) return;
    try {
      if (!ctx) {
        ctx = new (window.AudioContext || window.webkitAudioContext)();
        const limiter = ctx.createDynamicsCompressor();
        master = ctx.createGain(); master.gain.value = .78;
        master.connect(limiter); limiter.connect(ctx.destination);
        bg = ctx.createGain(); bg.gain.value = .32; bg.connect(master);
        hiss = ctx.createBuffer(1,ctx.sampleRate*.5,ctx.sampleRate);
        const data = hiss.getChannelData(0);
        for(let i=0;i<data.length;i++) data[i] = Math.random()*2-1;
      }
      if (ctx.state === 'suspended') ctx.resume().catch(()=>{});
      master.gain.setTargetAtTime(.78,ctx.currentTime,.008);
    } catch { ctx = null; }
  }
  function clip(n){
    if (!bank.has(n)){
      const data = Uint8Array.from(atob(voiceBank[n]),ch => ch.charCodeAt(0));
      bank.set(n,ctx.decodeAudioData(data.buffer).catch(()=>null));
    }
    return bank.get(n);
  }
  function hush(){
    generation++;
    if (speaking){speaking.stop();speaking=null}
    if (bg) bg.gain.setTargetAtTime(.32,ctx.currentTime,.08);
  }
  async function say(n){
    if(!ctx || !enabled) return;
    hush();
    const id = generation, buffer = await clip(n);
    if (!buffer || id!==generation || !enabled) return;
    const v = ctx.createBufferSource();
    v.buffer=buffer;
    v.connect(master); v.start(); speaking=v;
    bg.gain.setTargetAtTime(.145,ctx.currentTime,.015);
    v.onended = () => {
      if (v===speaking){speaking=null;bg.gain.setTargetAtTime(.32,ctx.currentTime,.1)}
    };
  }
  function tone(f,end,duration,volume,type='sine',time=ctx.currentTime,output=master){
    const g=ctx.createGain(), a=ctx.createOscillator();
    a.type=type; a.frequency.setValueAtTime(f,time);
    a.frequency.exponentialRampToValueAtTime(end,time+duration);
    g.gain.setValueAtTime(.0001,time);
    g.gain.exponentialRampToValueAtTime(volume,time+.007);
    g.gain.exponentialRampToValueAtTime(.0001,time+duration);
    a.connect(g);g.connect(output);
    a.start(time);a.stop(time+duration+.01);
  }
  function noise(duration,level,frequency,t=ctx.currentTime,out=master) {
    const src=ctx.createBufferSource(),g=ctx.createGain(),filter=ctx.createBiquadFilter();
    src.buffer=hiss;filter.type='highpass';filter.frequency.value=frequency;
    src.connect(filter);filter.connect(g);g.connect(out);
    g.gain.setValueAtTime(level,t);g.gain.exponentialRampToValueAtTime(.0001,t+duration);
    src.start(t);src.stop(t+duration);
  }
  function gong(t,strength) {
    noise(.34,.24*strength,1600,t);
    [1,1.48,1.91,2.55,3.93,5.42].forEach((v,i)=>tone(380*v,287*v,.96-i*.08,.16*strength/(1+i*.26),'sine',t));
  }
  function play(kind) {
    if(!ctx||!enabled) return;
    const t=ctx.currentTime;
    switch(kind){
      case 'enter': gong(t,1);tone(180,43,.27,.6);break;
      case 'wave': gong(t,.84); break;
      case 'tap':tone(500,980,.095,.16,'triangle');tone(880,1200,.11,.12,'sine',t+.045);break;
      case 'pop':tone(310,780,.09,.09,'triangle');break;
      case 'bonus':case 'food':
        (kind==='bonus'?[990,1320,1980]:[520,660,780,1040]).forEach((f,i)=>tone(f,f*1.025,.25,.13,'sine',t+.056*i));break;
      case 'dodge': noise(.09,.043,2600);tone(520,340,.072,.05,'sine');break;
      case 'streak': [790,985,1180].forEach((f,i)=>tone(f,f,.16,.1,'triangle',t+i*.038));break;
      case 'damage':
        noise(.24,.37,340);tone(170,34,.3,.51);tone(408,68,.39,.19,'sawtooth');break;
      case 'work':
        for(const delay of [0,.16,.32,.64,.8]){tone(830,830,.16,.16,'sine',t+delay);tone(988,988,.14,.11,'sine',t+delay+.06)}break;
      case 'retort':
        tone(57,396,.19,.31,'square');noise(.4,.47,220,t+.067);gong(t+.085,.65);break;
      case 'lose':
        [440,392,330,220].forEach((v,i)=>tone(v,v*.8,i===3?.77:.29,.2,'triangle',t+i*.15));break;
      case 'win':
        [523,659,784,1046,784,1046,1318,1568].forEach((f,i)=>tone(f,f,.45,.16,'triangle',t+i*.1));gong(t+.7,.79);break;
    }
  }
  function music(wave){
    if (!enabled || !ctx || !ready) return;
    const now=ctx.currentTime;
    tempo=[.15,.132,.113][wave];
    if (noteAt<now-.1) noteAt=now;
    while(noteAt<now+.09){
      const t=noteAt, n=melody[beat%melody.length];
      if(n!==null){
        const f=391.995*2**(n/12);
        tone(f*1.01,f,.32,.32,'triangle',t,bg);
        tone(f*2,f*2,.115,.09,'sine',t,bg);
        tone(f*3,f*3,.075,.042,'square',t,bg);
      }
      if (beat%4===0){
        tone(170,51,.29,.72,'sine',t,bg);
        tone(beat%16===12?147:98,98,.37,.36,'triangle',t,bg);
      }
      if (beat%4===2){noise(.135,.23,3100,t,bg);tone(990,694,.118,.19,'sine',t,bg)}
      if (beat%2===1) noise(.066,.098,5700,t,bg);
      beat++;noteAt+=tempo;
    }
  }
  function start(){unlock();ready=true;beat=0;noteAt=ctx?.currentTime||0;}
  function stop(){hush();ready=false;}
  function toggle(){
    enabled=!enabled;
    try { localStorage.setItem('dodge.sound',enabled?'on':'off') } catch {}
    if(enabled){ unlock();play('tap') }
    else if (ctx){hush();master.gain.setTargetAtTime(0,ctx.currentTime,.008)}
  }
  return {unlock,start,stop,say,play,music,toggle,get enabled(){return enabled}};
})();
