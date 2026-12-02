/* DUSKFALL sound v3 — generated, band-limited samples and a small spatial mixer.
 * A flintlock shot is a mechanism, ignition, pressure wave and a street full of
 * reflections, rather than one noise burst. No audio files or network requests.
 */
(()=>{'use strict';
const TAU=Math.PI*2,clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x)),lerp=(a,b,t)=>a+(b-a)*t;
function rng(seed){return ()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}}
function envelope(t,attack,decay){return (1-Math.exp(-Math.max(t,0)/attack))*Math.exp(-Math.max(t,0)/decay)}
function measure(data){let peak=0,energy=0;for(const x of data){peak=Math.max(peak,Math.abs(x));energy+=x*x}return {peak,rms:Math.sqrt(energy/data.length)}}
function normalize(data,peak=.8){const m=measure(data);if(m.peak>0){const scale=peak/m.peak;for(let i=0;i<data.length;i++)data[i]*=scale}return data}
const durations={gun:1.05,open:.24,powder:.38,ram:.33,rod:.36,cock:.16,step:.24,impact:.26,armor:.24,stone:.34,woodbreak:.56,ceramic:.65,hurt:.42,bell:3.4,
 'guard-alert':.92,'guard-step':.27,'guard-windup':.48,'guard-swing':.29,
 'hound-alert':.64,'hound-step':.2,'hound-windup':.37,'hound-swing':.3,'enemy-hit':.25,'enemy-death':.82,
 'acolyte-alert':.9,'acolyte-windup':1.05,'acolyte-swing':.48,'captain-rage':1.2,'bolt-burst':.38};

// All frequencies below are synthesised into cached PCM. Noise has filtered
// body and transient bands; per-sample white noise is never sent straight out.
function synth(kind,variant,sr){
 const seconds=durations[kind]||.25,data=new Float32Array(Math.ceil(sr*seconds)),random=rng(99173+variant*19337+kind.split('').reduce((a,c)=>a+c.charCodeAt(0)*431,0));
 let low=0,mid=0,slow=0,phase=0,flutter=0;
 const variation=.94+variant*.037;
 for(let i=0;i<data.length;i++){
  const t=i/sr,n=random()*2-1;low+=(n-low)*.035;mid+=(n-mid)*.26;slow+=(n-slow)*.006;
  let y=0;
  if(kind==='gun'){
   // Hammer / flint: an irregular metal click with a tiny 10 ms flash-pan hiss.
   y+=(Math.sin(TAU*2350*t)+.35*Math.sin(TAU*3810*t))*Math.exp(-t*260)*.035;
   y+=(n-mid)*Math.exp(-t*320)*.055;
   if(t>.008){const p=t-.008;y+=(n-mid)*envelope(p,.0003,.009)*.14;}
   if(t>.017){
    const b=t-.017,shock=Math.exp(-b*87),body=envelope(b,.0015,.105),tail=envelope(b,.027,.23);
    phase+=TAU*(43+105*Math.exp(-b*29))*variation/sr;
    const pressure=Math.sin(phase)*envelope(b,.0012,.078);
    // Distinct crack and heavy, slightly saturated muzzle pressure.
    y+=pressure*.53+(n-mid)*shock*.37+mid*body*.74+low*body*.9;
    flutter+=(random()*2-1-flutter)*.0017;
    y+=mid*tail*(.17+.19*Math.abs(flutter))*variation;
    y+=Math.sin(TAU*377*variation*b)*Math.exp(-b*35)*.025;
    // Coarse burning-powder texture decays behind the initial report.
    y+=(mid-low)*tail*(.065+.05*Math.sin(b*91)*Math.sin(b*137));
   }
  }else if(kind==='open'){
   // Pouch clasp and a soft leather fold at the beginning of loading.
   y=(mid-low)*envelope(t,.004,.055)*(.35+.25*Math.sin(t*111))+low*envelope(t,.006,.045)*.8;
   if(t>.026){const p=t-.026;y+=Math.sin(TAU*760*p)*Math.exp(-p*92)*.055+(n-mid)*Math.exp(-p*130)*.08;}
  }else if(kind==='powder'){
   const grains=(Math.sin(t*89)*Math.sin(t*131)>.25?1:.35);y=(mid-low)*envelope(t,.018,.15)*grains*.6;
   y+=Math.sin(TAU*920*t)*Math.exp(-t*105)*.025;
  }else if(kind==='ram'){
   const p=Math.max(0,t-.065);y=low*envelope(t,.003,.06)*1.6+mid*envelope(t,.012,.09)*.18;
   if(t>.065)y+=Math.sin(TAU*(130*p+16*(1-Math.exp(-p*22))/22))*envelope(p,.001,.045)*.26;
   y+=(mid-low)*envelope(t,.03,.12)*(.3+.7*Math.pow(Math.sin(t*107),2))*.11;
  }else if(kind==='rod'){
   const scrape=envelope(t,.012,.12);y=(mid-low)*scrape*(.22+.45*Math.pow(Math.sin(t*83),2));
   y+=(Math.sin(TAU*1300*t)*.035+Math.sin(TAU*2167*t)*.022)*Math.exp(-t*23);
   if(t>.16){const p=t-.16;y+=(n-mid)*Math.exp(-p*120)*.15+Math.sin(TAU*640*p)*Math.exp(-p*80)*.07}
  }else if(kind==='cock'){
   for(const [at,f,v] of [[0,1150,.15],[.036,2030,.1],[.071,710,.13]])if(t>=at){const p=t-at;y+=(n-mid)*Math.exp(-p*190)*v+(Math.sin(TAU*f*p)+.32*Math.sin(TAU*f*1.47*p))*Math.exp(-p*95)*v*.55}
  }else if(kind==='step'||kind==='guard-step'||kind==='hound-step'){
   const fast=kind==='hound-step',body=envelope(t,.0018,fast?.025:.045);phase+=TAU*(fast?135:82+variant*4)/sr;
   y=Math.sin(phase)*body*.43+low*body*1.5+(mid-low)*envelope(t,.003,.045)*.5;
   const scrape=envelope(t,.013,fast?.024:.07);y+=(mid-low)*scrape*.18;
   if(kind==='guard-step'&&t>.035){const p=t-.035;y+=(Math.sin(TAU*1471*p)*.05+Math.sin(TAU*2327*p)*.03)*Math.exp(-p*58)}
  }else if(kind==='guard-alert'||kind==='hound-alert'||kind==='hound-windup'||kind==='enemy-death'){
   const hound=kind.startsWith('hound'),death=kind==='enemy-death',freq=(hound?112:78)*variation+(death?-18:20)*Math.exp(-t*4);
   phase+=TAU*freq/sr;
   // Rough glottal source + breath formants gives a recognisable creature cue,
   // with no human voice sample and no sustained pure oscillator note.
   const glottal=Math.sin(phase)+.4*Math.sin(phase*2.01)+.18*Math.sin(phase*3.03);
   const rasp=(mid-low)*(.35+.65*Math.max(0,Math.sin(phase*.52)));
   const env=envelope(t,hound?.012:.03,death?.29:hound?.2:.34);
   y=(glottal*.075+rasp*.7+low*.35)*env;
   if(hound&&t<.13)y+=(n-mid)*envelope(t,.0015,.026)*.18;
   if(death&&t>.24)y+=low*envelope(t-.24,.006,.13)*.8;
  }else if(kind==='guard-windup'){
   // Tightening cloth/gauntlet creak before a committed axe swing.
   const e=envelope(t,.025,.19);y=(mid-low)*e*(.23+.14*Math.sin(t*101));
   for(const [at,f] of [[.02,630],[.11,990],[.20,1460]])if(t>=at){const p=t-at;y+=(Math.sin(TAU*f*p)+.3*Math.sin(TAU*f*1.63*p))*Math.exp(-p*36)*.025}
   y+=low*envelope(t,.045,.15)*.5;
  }else if(kind==='guard-swing'||kind==='hound-swing'){
   const hound=kind==='hound-swing',e=Math.pow(Math.sin(Math.PI*clamp(t/(hound?.21:.23))),2)*Math.exp(-t*3);
   y=(mid-low)*e*.65+low*e*.5;
   if(hound){phase+=TAU*(145-80*clamp(t/.3))/sr;y+=Math.sin(phase)*e*.07;}
   else y+=(Math.sin(TAU*860*t)*.025+Math.sin(TAU*1447*t)*.013)*envelope(t,.025,.08);
  }else if(kind==='impact'||kind==='enemy-hit'||kind==='hurt'){
   const hurt=kind==='hurt',e=envelope(t,.001,hurt?.095:.035);phase+=TAU*(hurt?68:118)*variation/sr;
   y=Math.sin(phase)*e*.48+low*e*1.6+(mid-low)*envelope(t,.0015,hurt?.045:.025)*.55;
   if(!hurt)y+=(n-mid)*envelope(t,.0004,.008)*.08;
   y+=(mid-low)*envelope(t,.014,hurt?.12:.05)*.13;
  }else if(kind==='armor'){
   y=(n-mid)*envelope(t,.0003,.005)*.28+low*envelope(t,.001,.022)*1.6;
   for(const [f,g,d] of [[987,.15,32],[1721,.08,43],[3117,.04,61]])y+=Math.sin(TAU*f*variation*t)*envelope(t,.0006,1/d)*g;
  }else if(kind==='stone'){
   y=low*envelope(t,.0005,.035)*1.7+(n-mid)*envelope(t,.0004,.012)*.35;
   for(const at of [.055,.092,.146,.212])if(t>at){const p=t-at;y+=(mid-low)*envelope(p,.0007,.012)*.25*Math.exp(-at*6)}
  }else if(kind==='woodbreak'){
   y=low*envelope(t,.001,.075)*1.8+Math.sin(TAU*139*variation*t)*envelope(t,.001,.042)*.24;
   for(const [at,g] of [[0,.40],[.017,.33],[.048,.26],[.093,.18],[.164,.12],[.25,.07]])if(t>at){const p=t-at;y+=(mid-low)*envelope(p,.0004,.018)*g+(n-mid)*envelope(p,.0003,.005)*g*.26}
  }else if(kind==='ceramic'){
   y=(n-mid)*envelope(t,.0004,.014)*.30+low*envelope(t,.001,.038)*.65;
   for(const [at,f,g] of [[.004,2711,.14],[.026,3827,.11],[.068,4919,.075],[.123,3277,.06],[.21,5717,.04],[.32,4129,.025]])if(t>at){const p=t-at;y+=(Math.sin(TAU*f*variation*p)+Math.sin(TAU*f*1.39*p)*.4)*envelope(p,.0004,.027)*g}
  }else if(kind==='acolyte-windup'){
   const rise=clamp(t/.9),env=envelope(t,.08,.75)*(.35+rise*.65);phase+=TAU*(170+rise*390)/sr;y=(mid-low)*env*.32+Math.sin(phase)*env*.065+Math.sin(phase*1.49)*env*.045;
  }else if(kind==='acolyte-swing'||kind==='bolt-burst'){
   const e=envelope(t,.003,.10);phase+=TAU*(210*Math.exp(-t*9)+55)/sr;y=mid*e*.65+low*e*1.2+Math.sin(phase)*e*.20;
  }else if(kind==='acolyte-alert'||kind==='captain-rage'){
   const deep=kind==='captain-rage',env=envelope(t,.035,deep?.42:.28);phase+=TAU*(deep?54:133)*variation/sr;y=(Math.sin(phase)+Math.sin(phase*2.03)*.3)*env*.12+(mid-low)*env*.65+low*env*.4;
  }else if(kind==='bell'){
   // Inharmonic bell modes, staggered decay and a quiet bronze strike.
   for(const [ratio,amp,decay] of [[1,.30,1.25],[2.01,.14,1],[2.76,.1,.8],[4.08,.055,.52],[5.43,.03,.32]])y+=Math.sin(TAU*174.6*ratio*t)*envelope(t,.002,decay)*amp;
   y+=(mid-low)*Math.exp(-t*90)*.06;
  }
  data[i]=Number.isFinite(y)?y:0;
 }
 return normalize(data,kind==='gun'?.83:kind==='bell'?.7:.66);
}

function create({getCamera=()=>null,getVolume=()=>.6,context=null}={}){
 let ctx=context,master,compressor,send,convolver,ambient=null,paused=false,ready=false,lastVolume=-1,warmed=false,warmupMs=0;
 const banks=new Map(),stats=new Map(),active=new Set(),eventCounts={},throttle=new Map();let dropped=0,suppressedDistance=0,variants=0;
 const offline=()=>ctx&&typeof ctx.startRendering==='function';
 function event(kind){eventCounts[kind]=(eventCounts[kind]||0)+1;}
 function ensure(){
  if(ready)return true;
  try{
   if(!ctx){const AC=window.AudioContext||window.webkitAudioContext;if(!AC)return false;ctx=new AC({latencyHint:'interactive'})}
   master=ctx.createGain();master.gain.value=clamp(+getVolume()||0);lastVolume=master.gain.value;
   // Reserve headroom for the dry report + reflected report + nearby foe.
   const dry=ctx.createGain();dry.gain.value=.86;const highpass=ctx.createBiquadFilter();highpass.type='highpass';highpass.frequency.value=28;highpass.Q.value=.5;
   compressor=ctx.createDynamicsCompressor();compressor.threshold.value=-13;compressor.knee.value=15;compressor.ratio.value=3.5;compressor.attack.value=.002;compressor.release.value=.17;
   master.connect(highpass);highpass.connect(compressor);compressor.connect(dry);dry.connect(ctx.destination);
   send=ctx.createGain();send.gain.value=.13;const wetFilter=ctx.createBiquadFilter();wetFilter.type='lowpass';wetFilter.frequency.value=2600;wetFilter.Q.value=.45;
   convolver=ctx.createConvolver();convolver.normalize=false;
   const ir=ctx.createBuffer(2,Math.ceil(ctx.sampleRate*1.35),ctx.sampleRate),random=rng(417719);
   for(let ch=0;ch<2;ch++){
    const data=ir.getChannelData(ch);let low=0,energy=0;
    for(let i=0;i<data.length;i++){const t=i/ctx.sampleRate;low+=(random()*2-1-low)*.14;const attack=1-Math.exp(-t*40);data[i]=low*attack*Math.exp(-t*4.4)*(t>.015?1:0);energy+=data[i]*data[i]}
    const norm=.55/Math.sqrt(energy||1);for(let i=0;i<data.length;i++)data[i]*=norm;
    // Asymmetric early wall returns widen the street without a metallic delay.
    for(const [time,gain] of [[.039+ch*.004,.20],[.077-ch*.003,.12],[.137+ch*.009,.08]])data[Math.floor(time*ctx.sampleRate)]+=gain;
   }
   convolver.buffer=ir;send.connect(wetFilter);wetFilter.connect(convolver);convolver.connect(master);ready=true;return true;
  }catch(e){console.warn('[audio] Sound unavailable:',e.message);return false}
 }
 function buffer(kind,v=0){const key=kind+'#'+v;if(banks.has(key))return banks.get(key);const data=synth(kind,v,ctx.sampleRate),b=ctx.createBuffer(1,data.length,ctx.sampleRate);b.getChannelData(0).set(data);banks.set(key,b);stats.set(key,{...measure(data),seconds:b.duration});return b}
 function volume(){const value=clamp(Number(getVolume())||0)*(paused?.25:1);if(value!==lastVolume){master.gain.setTargetAtTime(value,ctx.currentTime,.025);lastVolume=value}}
 function location(pos){
  if(!pos)return {pan:0,gain:1,cutoff:16000,distance:0};
  const camera=getCamera(),c=camera&&camera.position||{x:0,y:1.68,z:0},dx=pos.x-c.x,dy=(pos.y||1)-c.y,dz=pos.z-c.z,distance=Math.hypot(dx,dy,dz),m=camera&&camera.matrixWorld&&camera.matrixWorld.elements;
  const rightX=m?m[0]:1,rightZ=m?m[2]:0;
  return {pan:clamp((dx*rightX+dz*rightZ)/Math.max(1,Math.hypot(dx,dz)),-1,1)*.86,gain:1/(1+Math.pow(distance/8,1.5)),cutoff:lerp(12000,1900,clamp(distance/42)),distance};
 }
 function play(kind,{gain=.2,at=0,pitch=1,pos=null,wet=.13,cutoff=16000,variant=null,pan=0}={}){
  if(!ensure())return false;volume();const loc=location(pos);if(loc.distance>48){suppressedDistance++;return false}if(active.size>=56){dropped++;return false}
  const v=variant==null?(variants++%4):variant,src=ctx.createBufferSource(),f=ctx.createBiquadFilter(),g=ctx.createGain(),p=ctx.createStereoPanner?ctx.createStereoPanner():ctx.createGain(),wetGain=ctx.createGain();src.buffer=buffer(kind,v);src.playbackRate.value=pitch;
  f.type='lowpass';f.frequency.value=Math.min(cutoff,loc.cutoff);f.Q.value=.5;g.gain.value=gain*loc.gain;if(p.pan)p.pan.value=clamp(pos?loc.pan:pan,-1,1);wetGain.gain.value=wet;
  src.connect(f);f.connect(g);g.connect(p);p.connect(master);p.connect(wetGain);wetGain.connect(send);active.add(src);
  src.onended=()=>{active.delete(src);for(const n of [src,f,g,p,wetGain])try{n.disconnect()}catch{}};
  src.start(ctx.currentTime+Math.max(0,at));return true;
 }
 function startAmbient(){
  if(ambient||offline()||!ready)return;
  const random=rng(818171),buf=ctx.createBuffer(1,ctx.sampleRate*3,ctx.sampleRate),data=buf.getChannelData(0);let low=0;
  for(let i=0;i<data.length;i++){low+=(random()*2-1-low)*.014;data[i]=low*.5*(.8+.2*Math.sin(TAU*i/data.length))}
  // Fade the loop seam. This bed remains well below footstep and alert levels.
  const n=512;for(let i=0;i<n;i++){const t=i/n,a=data[i],b=data[data.length-n+i],blend=lerp(b,a,t);data[i]=blend;data[data.length-n+i]=blend}
  const src=ctx.createBufferSource(),g=ctx.createGain();src.buffer=buf;src.loop=true;g.gain.value=.055;src.connect(g);g.connect(master);src.start();ambient={src,g};
 }
 // Generation belongs to the start/resume gesture, before gameplay captures
 // input. No gun/echo allocation or synthesis is left for the first trigger.
 function warmup(){if(warmed)return true;if(!ensure())return false;const start=Date.now();for(let v=0;v<4;v++)buffer('gun',v);for(const stage of ['open','powder','ram','rod','cock','impact','armor','stone','woodbreak','ceramic','acolyte-alert','acolyte-windup','acolyte-swing','captain-rage','bolt-burst'])buffer(stage,0);warmupMs=Date.now()-start;warmed=true;return true}
 function resume(){if(!ensure())return Promise.resolve(false);const promise=!offline()&&ctx.state==='suspended'?ctx.resume():Promise.resolve();warmup();if(!offline())startAmbient();return promise.then(()=>true).catch(()=>false)}
 function setVolume(v){if(!ready)return;const value=clamp(v)*(paused?.25:1);master.gain.setTargetAtTime(value,ctx.currentTime,.025);lastVolume=value}
 function shot({ads=0,interior=false}={}){
  event('shot');if(!ensure())return;const v=variants++%4,pitch=.982+Math.random()*.035;
  play('gun',{gain:ads?.88:.86,pitch,variant:v,wet:interior?.24:.13});
  // Separate short, darker alley-wall reflections; the pressure envelope remains
  // dry and immediate. Echoes have their own pan and pitch to avoid comb tones.
  for(const [at,gain,pan,cutoff] of [[.092,.15,-.32,2400],[.176,.10,.43,1700],[.302,.057,-.12,1200]])play('gun',{at:at+Math.random()*.011,gain:gain*(interior?1.25:1),pitch:pitch*.97,variant:(v+1)%4,wet:.23,pan,cutoff});
 }
 function reload(stage){const names={open:'open',powder:'powder',ram:'ram',rod:'rod',cock:'cock',dry:'cock'};const name=names[stage]||'open';event('reload-'+stage);play(name,{gain:stage==='dry'?.10:name==='open'?.12:name==='ram'?.19:name==='rod'?.16:.18,wet:.06,pitch:.97+Math.random()*.06,variant:0,pan:stage==='rod'?-.12:.08})}
 function step(speed=3.8){event('step');play('step',{gain:.085+clamp(speed/6)*.075,pitch:.94+Math.random()*.12,wet:.10,pan:variants%2?.1:-.1})}
 function impact({head=false,kill=false,surface='flesh',pos=null}={}){event('impact');event('impact-'+surface);const kind=['armor','stone','woodbreak','ceramic'].includes(surface)?surface:'impact';play(kind,{gain:surface==='woodbreak'?.25:surface==='ceramic'?.21:surface==='stone'?.19:.17,pitch:(head?1.08:.97)+Math.random()*.05,cutoff:surface==='flesh'?2600:10500,wet:.12,pos,variant:0});if(kill)play('enemy-death',{gain:.085,at:.035,pitch:.87,wet:.16})}
 function hurt(){event('hurt');play('hurt',{gain:.24,cutoff:1400,wet:.05});}
 function bell(){event('bell');play('bell',{gain:.24,wet:.45,pitch:1});}
 function enemyCue(kind,pos,strength=1){
  event(kind);if(!ensure())return false;const key=kind+':'+Math.round(pos.x*2)+','+Math.round(pos.z*2),time=ctx.currentTime;
  const spacing=kind.includes('step')?.10:.12;if((throttle.get(key)??-10)+spacing>time)return false;throttle.set(key,time);if(throttle.size>160)for(const [k,t] of throttle)if(time-t>3)throttle.delete(k);
  const gains={'guard-alert':.31,'guard-step':.13,'guard-windup':.38,'guard-swing':.40,'hound-alert':.31,'hound-step':.105,'hound-windup':.36,'hound-swing':.35,'enemy-hit':.25,'enemy-death':.28,'acolyte-alert':.25,'acolyte-windup':.25,'acolyte-swing':.30,'captain-rage':.38,'bolt-burst':.17};
  const source=(kind.startsWith('shield-')||kind.startsWith('captain-')&&kind!=='captain-rage')?kind.replace(/^[^-]+/,'guard'):kind==='acolyte-step'?'guard-step':kind;
  return play(source,{gain:(gains[kind]||gains[source]||.2)*clamp(strength,0,1.6),pos,pitch:(kind.startsWith('captain')?.72:.94)+Math.random()*.10,wet:kind.includes('step')?.12:.2,cutoff:kind.includes('alert')?6000:10000,variant:source.startsWith('acolyte')||source==='captain-rage'||source==='bolt-burst'?0:null});
 }
 function diagnostics(){return {ready,warmed,warmupMs,offline:!!offline(),sampleRate:ctx&&ctx.sampleRate||0,activeVoices:active.size,dropped,suppressedDistance,eventCounts:{...eventCounts},buffers:[...stats].map(([name,s])=>({name,...s})),cacheBytes:[...banks.values()].reduce((n,b)=>n+b.length*b.numberOfChannels*4,0)}}
 function dispose(){for(const src of active)try{src.stop()}catch{}active.clear();if(ambient)try{ambient.src.stop()}catch{}if(ready){send.disconnect();convolver.disconnect();master.disconnect();compressor.disconnect()}banks.clear();stats.clear();warmed=false;ready=false}
 if(ctx)ensure();
 return {resume,warmup,setVolume,shot,reload,step,impact,hurt,bell,enemyCue,diagnostics,dispose,setPaused(value){paused=!!value;if(ready)volume()}};
}
window.DuskAudio={create};
})();
