/* Small, deterministic encounter director. Initial patrols are preplaced;
 * reinforcements use authored entrances and a warning interval. */
(()=>{'use strict';
function create({definitions,spawn,notify=()=>{}}){
 const entries=definitions.map(d=>({...d,started:false,cleared:false,wave:0,pending:null,actors:[]}));
 function deploy(entry,active){entry.actors=entry.waves[entry.wave].map(p=>{const e=spawn(p.x,p.z,p.type);e.encounterId=entry.id;e.active=active;return e})}
 for(const entry of entries)deploy(entry,false);
 function start(id){const e=entries.find(e=>e.id===id);if(!e||e.started||e.cleared)return false;e.started=true;for(const actor of e.actors)actor.active=true;notify(e.name+' · '+e.hint,4.5);return true}
 function update(dt,position){
  for(const e of entries){
   const a=e.trigger;if(!e.started&&position.x>=a.minX&&position.x<=a.maxX&&position.z>=a.minZ&&position.z<=a.maxZ)start(e.id);
   if(!e.started||e.cleared||e.actors.some(a=>a.alive))continue;
   if(e.wave+1<e.waves.length){
    if(e.pending===null){e.pending=2.8;notify(e.name+' · 援兵将从北侧回廊进入',2.7)}
    e.pending-=dt;if(e.pending<=0){e.wave++;e.pending=null;deploy(e,true);notify(e.name+' · 第二波，先处理烬火祭司',3)}
   }else{e.cleared=true;notify(e.name+'已肃清 · 烽火可以点燃',3.5)}
  }
 }
 const forBeacon=index=>entries.find(e=>e.beacon===index);
 return {entries,start,update,forBeacon,canLight(index){const e=forBeacon(index);return !e||e.cleared},current(){return entries.find(e=>e.started&&!e.cleared)||null},diagnostics(){return entries.map(e=>({id:e.id,started:e.started,cleared:e.cleared,wave:e.wave+1,waves:e.waves.length,alive:e.actors.filter(a=>a.alive).length,pending:e.pending}))}};
}
window.DuskEncounters={create};
})();
