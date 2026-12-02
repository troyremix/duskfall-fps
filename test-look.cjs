'use strict';
const fs=require('fs'),vm=require('vm'),assert=require('assert');
const context=vm.createContext({window:{},console,innerWidth:1920,innerHeight:920});
new vm.Script(fs.readFileSync(__dirname+'/src/look.js','utf8'),{filename:'look.js'}).runInContext(context);
const {create,requestLock}=context.window.DuskLook,checks=[];
const check=(name,fn)=>{try{fn();checks.push({name,pass:true})}catch(e){checks.push({name,pass:false,error:e.message})}};
const mouse=(dx=0,dy=0,extra={})=>({movementX:dx,movementY:dy,clientX:960,clientY:460,screenX:1000,screenY:520,timeStamp:0,pointerId:1,pointerType:'mouse',buttons:0,...extra});
const fresh=()=>{const look=create({viewport:()=>({width:1920,height:920})});look.setMode('locked');look.feed(mouse());return look};
const near=(a,b)=>assert(Math.abs(a-b)<1e-9,`${a} != ${b}`);

check('Lock acquisition discards coordinate-system transition, not a camera turn',()=>{const l=create();l.setMode('locked');assert.equal(l.feed(mouse(960,-460)),null);const d=l.feed(mouse(3,-2));near(d.dx,3);near(d.dy,-2)});
check('Normal precise relative motion retains sensitivity in both axes',()=>{const l=fresh();for(const [x,y] of [[1,-2],[-3,4],[.25,.5],[15,-7]]){const d=l.feed(mouse(x,y));near(d.dx,x);near(d.dy,y)}});
check('Viewport recenter spike is rejected and the following motion recovers',()=>{const l=fresh();for(let i=0;i<10;i++)l.feed(mouse(2,1));assert.equal(l.feed(mouse(960,-460)),null);const d=l.feed(mouse(-3,2));near(d.dx,-3);near(d.dy,2)});
check('Changing locked absolute coordinates is rebased without jumping',()=>{const l=fresh();assert.equal(l.feed(mouse(-160,110,{clientX:800,clientY:570,screenX:840,screenY:630})),null);const d=l.feed(mouse(2,3,{clientX:800,clientY:570,screenX:840,screenY:630}));near(d.dx,2);near(d.dy,3)});
check('Thousands of samples with repeated injected warps do not drift to a fixed angle',()=>{const l=fresh();let sum=0,expected=0;for(let i=0;i<4000;i++){if(i%19===0){assert.equal(l.feed(mouse(-960,460)),null);continue}const dx=Math.sin(i*.1)*6,d=l.feed(mouse(dx,0));assert(d);sum+=d.dx;expected+=dx}near(sum,expected);assert(l.diagnostics().outliers>100)});
check('High-DPI coalesced fast swipe is retained in full, not doubled or clipped',()=>{const l=fresh(),batch=Array.from({length:80},()=>mouse(24,-1));const d=l.feed(mouse(1920,-80,{getCoalescedEvents:()=>batch}));near(d.dx,1920);near(d.dy,-80)});
check('Large but ordinary fast turn is not changed',()=>{const l=fresh(),d=l.feed(mouse(220,-80));near(d.dx,220);near(d.dy,-80)});
check('Invalid coalesced movement falls back to parent exactly once',()=>{const l=fresh(),d=l.feed(mouse(12,6,{getCoalescedEvents:()=>[mouse(12,6),mouse(12,6)]}));near(d.dx,12);near(d.dy,6)});
check('Non-finite packets cannot poison camera angles',()=>{const l=fresh();for(const v of [NaN,Infinity,-Infinity])assert.equal(l.feed(mouse(v,1)),null);near(l.feed(mouse(2,0)).dx,2)});
check('Drag mode uses client deltas and never stale locked movement',()=>{const l=create();l.beginDrag(mouse(0,0,{clientX:40,clientY:30,buttons:2}));const d=l.feed(mouse(9999,9999,{clientX:44,clientY:33,buttons:2}));near(d.dx,4);near(d.dy,3)});
check('Released right button terminates drag, including a release outside canvas',()=>{const l=create();l.beginDrag(mouse(0,0,{buttons:2}));assert.equal(l.feed(mouse(20,10,{buttons:0})),null);assert.equal(l.mode,'idle')});
check('Switching drag to lock never carries absolute coordinates into look',()=>{const l=create();l.beginDrag(mouse(0,0,{clientX:20,clientY:20,buttons:2}));l.setMode('locked');assert.equal(l.feed(mouse(940,440)),null);near(l.feed(mouse(1,1)).dx,1)});
check('Pause/reset ignores all movement until recapture and rebases first packet',()=>{const l=fresh();l.reset();assert.equal(l.feed(mouse(600,400)),null);l.setMode('locked');assert.equal(l.feed(mouse(-600,-400)),null);near(l.feed(mouse(2,1)).dy,1)});
check('Resize/focus resync preserves orientation and rebases next move',()=>{const l=fresh();l.resync();assert.equal(l.feed(mouse(-1200,600)),null);near(l.feed(mouse(5,0)).dx,5)});
check('Pointer device change is not mistaken for a movement',()=>{const l=fresh();assert.equal(l.feed(mouse(500,500,{pointerId:4})),null);near(l.feed(mouse(3,2,{pointerId:4})).dx,3)});
check('Pen and touch motion do not move a mouse-controlled camera',()=>{const l=fresh();assert.equal(l.feed(mouse(10,10,{pointerType:'touch'})),null);near(l.feed(mouse(2,3)).dx,2)});

(async()=>{
 try{const calls=[];const mode=await requestLock({requestPointerLock(options){calls.push(options);return Promise.resolve()}});assert.equal(mode,'raw');assert.equal(calls.length,1);assert.equal(calls[0].unadjustedMovement,true);checks.push({name:'Raw pointer-lock input is requested first',pass:true})}catch(e){checks.push({name:'Raw pointer-lock input is requested first',pass:false,error:e.message})}
 try{const calls=[];const mode=await requestLock({requestPointerLock(options){calls.push(options);if(options){const error=new Error('raw unavailable');error.name='NotSupportedError';return Promise.reject(error)}return Promise.resolve()}});assert.equal(mode,'adjusted');assert.equal(calls.length,2);assert.equal(calls[1],undefined);checks.push({name:'Unsupported raw input retries normal lock once',pass:true})}catch(e){checks.push({name:'Unsupported raw input retries normal lock once',pass:false,error:e.message})}
 try{let calls=0;await assert.rejects(requestLock({requestPointerLock(){calls++;const e=new Error('denied');e.name='NotAllowedError';return Promise.reject(e)}}));assert.equal(calls,1);checks.push({name:'Permission rejection never loops capture requests',pass:true})}catch(e){checks.push({name:'Permission rejection never loops capture requests',pass:false,error:e.message})}
 try{assert.equal(await requestLock({requestPointerLock(){}}),'legacy');checks.push({name:'Legacy non-Promise pointer lock remains supported',pass:true})}catch(e){checks.push({name:'Legacy non-Promise pointer lock remains supported',pass:false,error:e.message})}
 const result={passed:checks.filter(c=>c.pass).length,total:checks.length,checks};console.log(JSON.stringify(result,null,2));fs.writeFileSync(__dirname+'/look-test-result.json',JSON.stringify(result,null,2));if(result.passed!==result.total)process.exitCode=1;
})().catch(e=>{console.error(e);process.exitCode=1});
