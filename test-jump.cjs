/* Exercise the shipped movement functions without starting the renderer.
 * Measure the whole jump arc, not just the first frame above the floor. */
'use strict';
const fs=require('fs'),vm=require('vm'),assert=require('assert'),path=require('path');
const root=__dirname,game=fs.readFileSync(path.join(root,'src/game.js'),'utf8'),city=fs.readFileSync(path.join(root,'src/city.js'),'utf8');
const slice=(start,end)=>{const a=game.indexOf(start),b=game.indexOf(end,a);assert(a>=0&&b>a,'Missing movement source: '+start);return game.slice(a,b)};
const elevation=city.match(/const elevation=([^;]+);/)[1],context=vm.createContext({window:{},console,AbortController,performance});
try{new vm.Script(fs.readFileSync(path.join(root,'src/three.bundle.js'),'utf8'),{filename:'three.bundle.js'}).runInContext(context)}catch(e){console.error(e.message);process.exit(2)}
new vm.Script(`
const T=window.THREE,V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z),mix=(a,b,t)=>a+(b-a)*t,smooth=(a,b,k,dt)=>mix(a,b,1-Math.exp(-k*dt));
const level={elevation:${elevation},walkAreas:[{minX:-100,maxX:100,minZ:-100,maxZ:100}],areas:[]},colliders=[],pickups=[];
const player={pos:V(),velocity:V(),yaw:0,vy:0,ground:true,hurtCooldown:0,hp:100,speed:0,step:0},input={keys:new Set(),aim:false},weapon={reload:0},state={area:''};
const sound=()=>{},notice=()=>{},$=()=>({textContent:''});
${slice('function onWalkArea(', 'function clearWalkLine(')}
${slice('function updatePlayer(', 'const attackSpecs=')}
function measureJump(spec){
 player.pos.set(spec.x,groundHeight(spec.x,spec.z),spec.z);player.velocity.set(0,0,0);player.vy=0;player.ground=true;player.step=0;input.keys.clear();for(const key of spec.keys)input.keys.add(key);input.keys.add('Space');
 const dt=1/spec.fps;let peak=0,airtime=0,leftGround=false,landed=false;
 for(let i=0;i<Math.ceil(1.4/dt);i++){updatePlayer(dt);peak=Math.max(peak,player.pos.y-groundHeight(player.pos.x,player.pos.z));if(!player.ground){leftGround=true;airtime+=dt}else if(leftGround){landed=true;break}}
 return {peak,airtime,landed,feet:player.pos.y,floor:groundHeight(player.pos.x,player.pos.z)};
}
`,{filename:'shipped-jump-functions.js'}).runInContext(context);
const cases=[
 {name:'Flat standing jump',x:-18,z:22,keys:[],min:.70},
 {name:'Flat moving jump',x:-18,z:22,keys:['KeyW'],min:.70},
 {name:'Raised market jump',x:-10,z:-22,keys:[],min:.70},
 {name:'Uphill moving jump',x:-21,z:0,keys:['KeyW'],min:.50},
 {name:'Downhill moving jump',x:-21,z:-7,keys:['KeyS'],min:.70}
],checks=[];
for(const fps of [30,60,120])for(const spec of cases){
 context.spec={...spec,fps};const arc=new vm.Script('measureJump(spec)').runInContext(context);
 const pass=arc.peak>=spec.min&&arc.peak<1.15&&arc.airtime>.5&&arc.airtime<.95&&arc.landed&&Math.abs(arc.feet-arc.floor)<1e-8;
 checks.push({name:spec.name+' at '+fps+' FPS',pass,peak:+arc.peak.toFixed(4),airtime:+arc.airtime.toFixed(4),landed:arc.landed});
}
const report={passed:checks.filter(c=>c.pass).length,total:checks.length,checks};
fs.writeFileSync(path.join(root,'jump-test-result.json'),JSON.stringify(report,null,2));console.log(JSON.stringify(report,null,2));if(report.passed!==report.total)process.exitCode=1;
