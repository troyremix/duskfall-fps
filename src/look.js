/* Stable FPS mouse input. Pointer lock changes the coordinate system: its
 * first/repositioned event must not be interpreted as a real turn. Keep one
 * event source, use coalesced samples exactly once and reject discontinuities
 * before they can hit the camera's pitch limit. No camera angle is reset here.
 */
(()=>{'use strict';
const finite=Number.isFinite;
function create({viewport=()=>({width:innerWidth,height:innerHeight})}={}){
 let mode='idle',primed=false,last=null,pointerId=null;const history=[];
 const counts={accepted:0,rebased:0,invalid:0,warps:0,outliers:0};
 const snapshot=e=>({x:e.clientX,y:e.clientY,sx:e.screenX,sy:e.screenY,t:finite(e.timeStamp)?e.timeStamp:null});
 function resync(){primed=false;last=null;pointerId=null;history.length=0}
 function setMode(next){if(next!==mode){mode=next;resync()}}
 function reset(){mode='idle';resync()}
 function beginDrag(e){mode='drag';resync();last=snapshot(e);primed=finite(last.x)&&finite(last.y)}
 function sample(e){
  if(mode==='idle'||e.pointerType&&e.pointerType!=='mouse')return null;
  if(mode==='drag'&&finite(e.buttons)&&(e.buttons&2)===0){reset();return null}
  if(e.pointerId!=null){if(pointerId!=null&&pointerId!==e.pointerId){resync()}pointerId=e.pointerId}
  const next=snapshot(e),previous=last;last=next;
  if(!primed){primed=true;counts.rebased++;return null}
  let dx=mode==='locked'?e.movementX:next.x-previous.x,dy=mode==='locked'?e.movementY:next.y-previous.y;
  if(!finite(dx)||!finite(dy)){counts.invalid++;return null}
  const distance=Math.hypot(dx,dy);
  if(mode==='locked'){
   // Locked client/screen coordinates should stay fixed. A sudden relocation
   // with a matching movement packet is a cursor warp, not hand motion.
   const jumps=[[next.x,previous.x],[next.y,previous.y],[next.sx,previous.sx],[next.sy,previous.sy]];
   const relocated=jumps.some(([a,b])=>finite(a)&&finite(b)&&Math.abs(a-b)>8);
   if(relocated&&distance>24){counts.warps++;return null}
   const view=viewport(),edge=Math.max(240,Math.min(view.width||800,view.height||600)*.4);
   const sorted=history.slice().sort((a,b)=>a-b),typical=sorted.length?sorted[sorted.length>>1]:0;
   // A lone viewport-sized packet after ordinary motion can spin a camera by
   // >100 degrees. Genuine high-rate swipes retain every coalesced sample.
   if(distance>edge&&distance>typical*8+48){counts.outliers++;return null}
  }
  if(distance>0){history.push(distance);if(history.length>12)history.shift()}
  counts.accepted++;return {dx,dy};
 }
 function feed(event){
  let events=[event];
  if(mode==='locked'&&typeof event.getCoalescedEvents==='function'){
   let batch;try{batch=event.getCoalescedEvents()}catch{}
   if(batch&&batch.length>1){
    let x=0,y=0,valid=true;for(const e of batch){if(!finite(e.movementX)||!finite(e.movementY)){valid=false;break}x+=e.movementX;y+=e.movementY}
    // Some implementations expose zero or duplicated movement in child events.
    // Trust the batch only when it accounts for the parent delta once.
    const tolerance=.5+Math.hypot(event.movementX||0,event.movementY||0)*.02;
    if(valid&&Math.hypot(x-event.movementX,y-event.movementY)<=tolerance)events=batch;
   }
  }
  let dx=0,dy=0,accepted=false;
  for(const e of events){const value=sample(e);if(value){dx+=value.dx;dy+=value.dy;accepted=true}}
  return accepted?{dx,dy}:null;
 }
 return {feed,setMode,reset,resync,beginDrag,get mode(){return mode},diagnostics:()=>({...counts,mode})};
}
async function requestLock(element){
 try{const result=element.requestPointerLock({unadjustedMovement:true});await result;return result&&typeof result.then==='function'?'raw':'legacy'}
 catch(error){if(error&&error.name==='NotSupportedError'){await element.requestPointerLock();return 'adjusted'}throw error}
}
window.DuskLook={create,requestLock};
})();
