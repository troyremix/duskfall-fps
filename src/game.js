/* DUSKFALL — an offline first-person game with embedded scanned materials.
 * Engine: Three.js r180 (MIT). Game, geometry, sound and level code are original. CC0 surface sources are documented.
 * World units are metres; forward is -Z. Hand-authored geometry, embedded CC0 PBR textures, synthesized audio.
 */
(()=>{'use strict';
const T=window.THREE,$=id=>document.getElementById(id),V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),mix=(a,b,t)=>a+(b-a)*t,smooth=(a,b,k,dt)=>mix(a,b,1-Math.exp(-k*dt));
let seed=736219;function rnd(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}const range=(a,b)=>mix(a,b,rnd());
const params=new URLSearchParams(location.search), qa=params.has('qa');
const errors=[];window.addEventListener('error',e=>{errors.push(e.message);fatal(e.message)});
function fatal(e){$('fatal').textContent='暮钟城启动遇到问题\n'+e+'\n请使用支持 WebGL 2 的新版 Chrome 或 Edge。';$('fatal').classList.remove('hidden');$('loading').classList.add('hidden')}
let renderer,scene,camera,weaponScene,weaponCamera,sun,lighting,worldRoot,gun,hammer,ramrod,leftHand,muzzle,flashLight,worldShotLight,post,environment,level,nav,water,impacts,campaign;
const colliders=[],batches=new Map(),flags=[],flames=[],beacons=[],enemies=[],particles=[],pickups=[],targets=[],hitMeshes=[],decals=[];
const state={mode:'title',practice:false,time:0,kills:0,shots:0,hits:0,lit:0,noticeT:0,hitT:0,damage:0,flash:0,shake:0,area:'',hurtOrigin:null,hurtDirectionT:0};
const player={pos:V(0,0,18),yaw:0,pitch:0,hp:100,vy:0,ground:true,speed:0,step:0,velocity:V(),hurtCooldown:0};
const weapon={loaded:true,reload:0,reloadDuration:2.65,shotT:9,ads:0,kick:0,kickV:0,cameraPitch:0,cameraPitchV:0,cameraYaw:0,cameraYawV:0,fovKick:0,swayX:0,swayY:0,buffer:0,shotSide:1};
const input={keys:new Set(),aim:false,locked:false,dragMode:false,dragging:false,dx:0,dy:0};
const lookInput=window.DuskLook.create({viewport:()=>({width:innerWidth,height:innerHeight})});
let lockPending=false,lockGeneration=0,lastUnlockAt=-Infinity;
const options={sensitivity:1,volume:.6,quality:'high'};let audio=null,lastNow=0,titleT=0,totalFrames=0,fps=60;
const materials={};
const enemyKinds={guard:{name:'城卫',hp:125,speed:1.45},hound:{name:'骨猎犬',hp:65,speed:2.55},shield:{name:'王冠盾卫',hp:150,speed:1.10},acolyte:{name:'烬火祭司',hp:90,speed:1.35},captain:{name:'暮钟执刑官',hp:420,speed:1.12}};
const projectiles=[];let warningGeometry,warningMaterial,boltGeometry,boltMaterial;
let objectiveRoute=[],routeTimer=0,mapTimer=0,exitMarker,inspectionCamera;

function makeMaterials(){Object.assign(materials,window.DuskArt.createMaterials(T,renderer));}

function mesh(geo,mat,parent=worldRoot,pos=V(),rot=null,scale=null,batched=false){
 const m=new T.Mesh(geo,typeof mat==='string'?materials[mat]:mat);m.position.copy(pos);if(rot)m.rotation.set(...rot);if(scale)m.scale.set(...scale);m.castShadow=true;m.receiveShadow=true;
 if(batched){m.updateMatrix();const g=geo.clone().applyMatrix4(m.matrix);worldUV(g,m.material);if(!batches.has(m.material))batches.set(m.material,[]);batches.get(m.material).push(g);geo.dispose()}else parent.add(m);return m;
}
// Texture density follows metres, not the size of the source cube. This also
// avoids stretched stonework and tiny high-frequency tiles on distant faces.
function worldUV(g,mat){
 if(!mat.map||!mat.userData.worldScale)return;const p=g.attributes.position,n=g.attributes.normal,uv=g.attributes.uv,s=mat.userData.worldScale;
 if(!uv)return;for(let i=0;i<p.count;i++){const ax=Math.abs(n.getX(i)),ay=Math.abs(n.getY(i)),az=Math.abs(n.getZ(i));if(ay>ax&&ay>az)uv.setXY(i,p.getX(i)/s,p.getZ(i)/s);else if(ax>az)uv.setXY(i,p.getZ(i)/s,p.getY(i)/s);else uv.setXY(i,p.getX(i)/s,p.getY(i)/s)}
}
const boxGeo=new T.BoxGeometry(1,1,1),sphereGeo=new T.SphereGeometry(1,12,8);
function box(x,y,z,w,h,d,mat='stone',parent=worldRoot,batched=true,rot=null){return mesh(boxGeo.clone(),mat,parent,V(x,y,z),rot,[w,h,d],batched)}
function cyl(x,y,z,r,h,mat='stone',parent=worldRoot,batched=true,segments=12,rTop=r){return mesh(new T.CylinderGeometry(rTop,r,h,segments),mat,parent,V(x,y,z),null,null,batched)}
function ball(x,y,z,r,mat,parent=worldRoot,scale=null){return mesh(sphereGeo,mat,parent,V(x,y,z),null,scale||[r,r,r])}
function collider(x,z,w,d,height=20){const c={minX:x-w/2,maxX:x+w/2,minZ:z-d/2,maxZ:z+d/2,height};colliders.push(c);return c}
function mergeBatches(){
 for(const [mat,gs] of batches){let count=0;for(const g of gs)count+=g.index?g.index.count:g.attributes.position.count;const p=new Float32Array(count*3),n=new Float32Array(count*3),uv=new Float32Array(count*2),colors=mat.vertexColors?new Float32Array(count*3).fill(1):null;let offset=0;
  for(const indexed of gs){const g=indexed.index?indexed.toNonIndexed():indexed; p.set(g.attributes.position.array,offset*3);n.set(g.attributes.normal.array,offset*3);uv.set(g.attributes.uv.array,offset*2);if(colors&&g.attributes.color)colors.set(g.attributes.color.array,offset*3);offset+=g.attributes.position.count;if(g!==indexed)g.dispose();indexed.dispose()}
  const merged=new T.BufferGeometry();merged.setAttribute('position',new T.BufferAttribute(p,3));merged.setAttribute('normal',new T.BufferAttribute(n,3));merged.setAttribute('uv',new T.BufferAttribute(uv,2));if(colors)merged.setAttribute('color',new T.BufferAttribute(colors,3));merged.computeBoundingSphere();const m=new T.Mesh(merged,mat);m.castShadow=m.receiveShadow=true;worldRoot.add(m);
 }batches.clear();
}
function arch(x,y,z,width,height,depth,mat='stone',rotation=0){
 const r=width/2,th=.55,shape=new T.Shape();shape.moveTo(-r-th,0);shape.lineTo(-r-th,height-r);shape.absarc(0,height-r,r+th,Math.PI,0,true);shape.lineTo(r+th,0);shape.lineTo(r,0);shape.lineTo(r,height-r);shape.absarc(0,height-r,r,0,Math.PI,false);shape.lineTo(-r,0);shape.closePath();
 return mesh(new T.ExtrudeGeometry(shape,{depth,bevelEnabled:false,curveSegments:14}),mat,worldRoot,V(x,y,z-depth/2),[0,rotation,0],null,true);
}
function roof(x,y,z,w,d,h,mat='roof'){
 const g=new T.BufferGeometry(),p=[-w/2,0,-d/2,w/2,0,-d/2,0,h,-d/2,-w/2,0,d/2,0,h,d/2,w/2,0,d/2,-w/2,0,-d/2,0,h,-d/2,0,h,d/2,-w/2,0,-d/2,0,h,d/2,-w/2,0,d/2,w/2,0,-d/2,w/2,0,d/2,0,h,d/2,w/2,0,-d/2,0,h,d/2,0,h,-d/2];
 g.setAttribute('position',new T.Float32BufferAttribute(p,3));const u=[];for(let i=0;i<p.length;i+=3)u.push(p[i]/3,p[i+2]/3+p[i+1]/3);g.setAttribute('uv',new T.Float32BufferAttribute(u,2));g.computeVertexNormals();mesh(g,mat,worldRoot,V(x,y,z),null,null,true);
}

function addBeacon(x,z,name){
 const y=groundHeight(x,z),group=new T.Group();group.position.set(x,y,z);worldRoot.add(group);cyl(0,.25,0,.8,.5,'stone',group,false);cyl(0,.75,0,.32,.75,'iron',group,false);cyl(0,1.25,0,.57,.32,'iron',group,false,10,.72);for(let a=0;a<8;a++){const an=a*Math.PI/4;box(Math.cos(an)*.63,1.5,Math.sin(an)*.63,.08,.65,.08,'iron',group,false)}
 const light=new T.PointLight(0xffa444,0,11,2);light.position.set(x,y+2,z);scene.add(light);
 const marker=document.createElement('div');marker.className='marker';marker.innerHTML='<b>◇</b>'+name+'<small></small>';$('markers').append(marker);
 const b={pos:V(x,y,z),name,lit:false,progress:0,group,light,marker,fire:null};beacons.push(b);collider(x,z,1.3,1.3,y+1.7);return b;
}
function addFire(pos,scale=1){
 const group=new T.Group();group.position.copy(pos);worldRoot.add(group);const mat=new T.MeshBasicMaterial({color:0xffbe58,transparent:true,opacity:.85,depthWrite:false,blending:T.AdditiveBlending});
 for(let i=0;i<4;i++){const m=new T.Mesh(new T.ConeGeometry(.2*scale,.9*scale,5),mat);m.position.set(range(-.13,.13)*scale,.35*scale,range(-.13,.13)*scale);group.add(m)}flames.push({group,scale,base:pos.clone()});return group;
}
function buildCity(){
 worldRoot=new T.Group();scene.add(worldRoot);
 water=window.DuskLife.create(T,renderer,scene);
 impacts=window.DuskImpact.create({T,root:worldRoot,materials,hitMeshes,collider,range,canStand,groundHeight,onColliderChange(c){if(nav)nav.refresh(c);for(const e of enemies)e.pathTimer=0}});
 level=window.DuskCity.create({THREE:T,scene,worldRoot,materials,V,range,rnd,mesh,box,cyl,collider,mergeBatches,water,props:impacts});
 for(const b of level.beacons)addBeacon(b.x,b.z,b.name);
 for(const t of level.targets)addTarget(t.x,t.z);
 for(const p of level.pickups)addPickup(p.x,p.z);
 exitMarker=document.createElement('div');exitMarker.className='marker';exitMarker.innerHTML='<b>♜</b>海门<small></small>';$('markers').append(exitMarker);
 mergeBatches();nav=createNavigation();
}

function addTarget(x,z){
 const group=new T.Group();group.position.set(x,groundHeight(x,z),z);worldRoot.add(group);
 box(0,.9,-.15,.13,1.8,.13,'wood',group,false);for(const sx of [-1,1])box(sx*.28,.28,-.15,.08,.65,.1,'wood',group,false,[0,0,sx*.5]);
 const backing=mesh(new T.CylinderGeometry(.56,.56,.12,48),'wood',group,V(0,1.55,0),[Math.PI/2,0,0]);backing.castShadow=false;backing.receiveShadow=false;
 const c=document.createElement('canvas');c.width=c.height=256;const ctx=c.getContext('2d');ctx.fillStyle='#ddcba2';ctx.fillRect(0,0,256,256);
 for(let r=115;r>0;r-=23){ctx.fillStyle=(Math.round((115-r)/23)%2)?'#ddcba2':'#853b32';ctx.beginPath();ctx.arc(128,128,r,0,Math.PI*2);ctx.fill()}
 const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());tex.minFilter=T.LinearMipmapLinearFilter;tex.generateMipmaps=true;
 // A dedicated, separated front plane avoids cylinder-cap UV pinching and
 // coplanar post/board faces. It never receives its own shadow.
 const disk=new T.Mesh(new T.CircleGeometry(.535,48),new T.MeshStandardMaterial({map:tex,roughness:1,metalness:0,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1}));disk.position.set(0,1.55,.073);disk.userData.target=true;disk.userData.surfaceGap=.013;group.add(disk);
 mesh(new T.TorusGeometry(.55,.022,6,48),'iron',group,V(0,1.55,.025));targets.push({mesh:disk,group,hit:0});hitMeshes.push(disk);
}
function addPickup(x,z){const group=new T.Group(),baseY=groundHeight(x,z);group.position.set(x,baseY+.55,z);worldRoot.add(group);cyl(0,0,0,.16,.35,'brass',group,false,8);cyl(0,.24,0,.075,.14,'wood',group,false,8);box(0,0,.16,.23,.07,.02,'trim',group,false);box(0,0,.17,.07,.23,.02,'trim',group,false);pickups.push({group,used:false,baseY})}

// Armoured wardens and skeletal hounds share articulated poses and tracked
// hit regions, including the forearms, legs and the hound's moving jaw.
function spawnEnemy(x,z,type='guard'){
 const kind=enemyKinds[type],root=new T.Group();root.position.set(x,groundHeight(x,z),z);worldRoot.add(root);const e={root,pos:root.position,home:root.position.clone(),type,hp:kind.hp,maxHp:kind.hp,shieldHp:type==='shield'?150:0,enraged:false,alive:true,active:false,t:range(0,6),attack:0,stun:0,death:0,parts:[],limbs:[],head:null,action:'chase',actionT:0,attackDir:V(0,0,1),attackHit:false,hitReact:0,stepDistance:0,alerted:false,cueCounts:{},damageEvents:0};
 e.hitRegion='body';e.hitSide=1;e.hitDirection=V(0,0,1);e.deathVelocity=V();
 const track=(m,head=false,region=head?'head':'body',surface=null)=>{m.userData.enemy=e;m.userData.head=head;m.userData.region=region;m.userData.surface=surface||(m.material.metalness>.3?'armor':m.material===materials.bone||m.material===materials.houndBone?'bone':'flesh');if(!e.parts.includes(m)){e.parts.push(m);hitMeshes.push(m)}return m};
 const part=(g,mat,p,head=false)=>track(mesh(g,mat,root,p),head);
 const makers={guard:'createGuard',hound:'createHound',shield:'createShieldGuard',acolyte:'createAcolyte',captain:'createCaptain'};window.DuskModels[makers[type]]({T,M:materials,root,part,track,e});
 if(type==='captain'){
  if(!warningGeometry){const shape=new T.Shape();shape.moveTo(0,0);for(let i=0;i<=32;i++){const a=-1.25+i/32*2.5;shape.lineTo(Math.sin(a)*3.55,Math.cos(a)*3.55)}shape.closePath();warningGeometry=new T.ShapeGeometry(shape,32);warningGeometry.rotateX(Math.PI/2);warningMaterial=new T.MeshBasicMaterial({color:0xdc6d36,transparent:true,opacity:.25,depthWrite:false,side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2})}
  e.warning=new T.Mesh(warningGeometry,warningMaterial);e.warning.visible=false;e.warning.renderOrder=2;worldRoot.add(e.warning);
 }
 poseEnemy(e,0,.001);
 enemies.push(e);return e;
}
function populate(){for(const e of level.enemySpawns)spawnEnemy(e.x,e.z,e.type);campaign=window.DuskEncounters.create({definitions:level.encounters,spawn:spawnEnemy,notify:notice})}

// Separate viewmodel scene keeps a carefully aligned mechanical sight independent
// of the world field of view. Sight tops lie at y=.103 in model coordinates.
function buildMusket(){
 ({gun,hammer,ramrod,leftHand,muzzle,flashLight}=window.DuskModels.createMusket({T,M:materials,scene:weaponScene}));
}

// Sound is generated and mixed by the dedicated black-powder audio engine.
function initAudio(){if(!audio)audio=window.DuskAudio.create({getCamera:()=>camera,getVolume:()=>options.volume});audio.resume()}
function sound(method,...args){if(audio&&typeof audio[method]==='function')audio[method](...args)}
function bell(){sound('bell')}
function enemySound(e,kind,strength=1){const key=e.type+'-'+kind;e.cueCounts[key]=(e.cueCounts[key]||0)+1;sound('enemyCue',key,e.pos,strength)}

function onWalkArea(x,z){return level.walkAreas.some(a=>x>=a.minX&&x<=a.maxX&&z>=a.minZ&&z<=a.maxZ)}
function groundHeight(x,z){return level&&level.elevation?level.elevation(x,z):0}
function canStand(x,z,r=.33,feetY=groundHeight(x,z)){for(const [dx,dz] of [[-r,-r],[-r,r],[r,-r],[r,r]])if(!onWalkArea(x+dx,z+dz))return false;for(const c of colliders)if(c.enabled!==false&&feetY<c.height&&feetY+1.7>(c.minY||0)&&x>c.minX-r&&x<c.maxX+r&&z>c.minZ-r&&z<c.maxZ+r)return false;return true}
function moveBody(pos,dx,dz,r=.33,followGround=true){const steps=Math.max(1,Math.ceil(Math.hypot(dx,dz)/.18));for(let i=0;i<steps;i++){const old=groundHeight(pos.x,pos.z),follow=followGround&&pos.y<=old+.12;if(canStand(pos.x+dx/steps,pos.z,r,Math.max(pos.y,groundHeight(pos.x+dx/steps,pos.z))))pos.x+=dx/steps;if(canStand(pos.x,pos.z+dz/steps,r,Math.max(pos.y,groundHeight(pos.x,pos.z+dz/steps))))pos.z+=dz/steps;if(follow)pos.y=groundHeight(pos.x,pos.z)}}
function clearWalkLine(a,b,r=.36){const n=Math.ceil(Math.hypot(a.x-b.x,a.z-b.z)/.35);for(let i=0;i<=n;i++){const f=n?i/n:0;if(!canStand(mix(a.x,b.x,f),mix(a.z,b.z,f),r))return false}return true}
function createNavigation(){
 const step=.85,b=level.bounds,w=Math.ceil((b.maxX-b.minX)/step)+1,h=Math.ceil((b.maxZ-b.minZ)/step)+1,cells=new Uint8Array(w*h);
 const point=id=>{const x=b.minX+(id%w)*step,z=b.minZ+Math.floor(id/w)*step;return V(x,groundHeight(x,z),z)};
 for(let id=0;id<cells.length;id++){const p=point(id);cells[id]=canStand(p.x,p.z,.39)?1:0}
 const nearest=p=>{const x=clamp(Math.round((p.x-b.minX)/step),0,w-1),z=clamp(Math.round((p.z-b.minZ)/step),0,h-1);if(cells[z*w+x])return z*w+x;for(let r=1;r<12;r++)for(let dz=-r;dz<=r;dz++)for(let dx=-r;dx<=r;dx++){const xx=x+dx,zz=z+dz;if(xx>=0&&xx<w&&zz>=0&&zz<h&&cells[zz*w+xx])return zz*w+xx}return -1};
 function path(a,goal){if(clearWalkLine(a,goal))return [V(goal.x,groundHeight(goal.x,goal.z),goal.z)];const start=nearest(a),end=nearest(goal);if(start<0||end<0)return [];
  const dist=new Float32Array(w*h).fill(Infinity),prev=new Int32Array(w*h).fill(-1),closed=new Uint8Array(w*h),heap=[];
  const heuristic=id=>Math.hypot(id%w-end%w,Math.floor(id/w)-Math.floor(end/w));
  function push(id,f){let i=heap.length;heap.push({id,f});while(i>0){const parent=(i-1)>>1;if(heap[parent].f<=f)break;heap[i]=heap[parent];i=parent}heap[i]={id,f}}
  function pop(){const first=heap[0],last=heap.pop();if(heap.length){let i=0;while(i*2+1<heap.length){let child=i*2+1;if(child+1<heap.length&&heap[child+1].f<heap[child].f)child++;if(heap[child].f>=last.f)break;heap[i]=heap[child];i=child}heap[i]=last}return first.id}
  dist[start]=0;push(start,heuristic(start));let found=false;
  while(heap.length){const id=pop();if(closed[id])continue;closed[id]=1;if(id===end){found=true;break}const x=id%w,z=Math.floor(id/w);
   for(const [dx,dz] of [[1,0],[-1,0],[0,1],[0,-1],[1,1],[1,-1],[-1,1],[-1,-1]]){const xx=x+dx,zz=z+dz,n=zz*w+xx;if(xx<0||xx>=w||zz<0||zz>=h||!cells[n]||closed[n])continue;if(dx&&dz&&(!cells[z*w+xx]||!cells[zz*w+x]))continue;const nd=dist[id]+(dx&&dz?1.4142:1);if(nd<dist[n]){dist[n]=nd;prev[n]=id;push(n,nd+heuristic(n))}}
  }
  if(!found)return [];const raw=[];for(let id=end;id!==start&&id>=0;id=prev[id])raw.push(point(id));raw.reverse();if(canStand(goal.x,goal.z,.36))raw.push(V(goal.x,groundHeight(goal.x,goal.z),goal.z));if(!raw.length)return [];
  const result=[];let from=a,i=0;while(i<raw.length){let j=i;while(j+1<raw.length&&clearWalkLine(from,raw[j+1]))j++;result.push(raw[j]);from=raw[j];i=j+1}return result;
 }
 function refresh(rect){const x0=clamp(Math.floor((rect.minX-1-b.minX)/step),0,w-1),x1=clamp(Math.ceil((rect.maxX+1-b.minX)/step),0,w-1),z0=clamp(Math.floor((rect.minZ-1-b.minZ)/step),0,h-1),z1=clamp(Math.ceil((rect.maxZ+1-b.minZ)/step),0,h-1);for(let z=z0;z<=z1;z++)for(let x=x0;x<=x1;x++){const id=z*w+x,p=point(id);cells[id]=canStand(p.x,p.z,.39)?1:0}}
 return {path,nearest,cells,point,w,h,step,refresh};
}
function rayBox(origin,dir,c){let near=0,far=300;for(const [o,d,lo,hi] of [[origin.x,dir.x,c.minX,c.maxX],[origin.y,dir.y,c.minY||0,c.height],[origin.z,dir.z,c.minZ,c.maxZ]]){if(Math.abs(d)<1e-8){if(o<lo||o>hi)return Infinity}else{let a=(lo-o)/d,b=(hi-o)/d;if(a>b)[a,b]=[b,a];near=Math.max(near,a);far=Math.min(far,b);if(near>far)return Infinity}}return near}
function obstacleTrace(origin,dir){let distance=250,solid=null,normal=V(0,1,0);for(const c of colliders){if(c.enabled===false||c.breakable)continue;const d=rayBox(origin,dir,c);if(d<distance){distance=d;solid=c}}
 if(level.groundMesh){raycaster.set(origin,dir);const ground=raycaster.intersectObject(level.groundMesh,false)[0];if(ground&&ground.distance<distance){distance=ground.distance;solid=null;normal.copy(ground.face.normal).transformDirection(level.groundMesh.matrixWorld)}}
 if(solid){const p=origin.clone().addScaledVector(dir,distance),faces=[[Math.abs(p.x-solid.minX),[-1,0,0]],[Math.abs(p.x-solid.maxX),[1,0,0]],[Math.abs(p.y-(solid.minY||0)),[0,-1,0]],[Math.abs(p.y-solid.height),[0,1,0]],[Math.abs(p.z-solid.minZ),[0,0,-1]],[Math.abs(p.z-solid.maxZ),[0,0,1]]];faces.sort((a,b)=>a[0]-b[0]);normal.fromArray(faces[0][1])}return {distance,normal};}
function obstacleDistance(origin,dir){return obstacleTrace(origin,dir).distance}
const raycaster=new T.Raycaster();
function notice(text,seconds=3){$('notice').textContent=text;state.noticeT=seconds;$('notice').style.opacity=1}
function reload(){if(state.mode!=='playing'||weapon.loaded||weapon.reload>0)return;weapon.reload=.001;sound('reload','open')}
function muzzleWorldPosition(){
 gun.updateMatrixWorld(true);weaponCamera.updateMatrixWorld(true);camera.updateMatrixWorld(true);
 const p=muzzle.getWorldPosition(V()).project(weaponCamera),ray=V(p.x,p.y,.5).unproject(camera).sub(camera.position).normalize();
 return camera.position.clone().addScaledVector(ray,1.25);
}
function visibleInWorld(object){for(let o=object;o;o=o.parent)if(!o.visible)return false;return true}
function enemyHit(hit,point,direction,normal){
 const data=hit.object.userData,e=data.enemy;if(!state.practice&&e.encounterId)campaign.start(e.encounterId);e.active=true;state.hits++;state.hitT=.27;
 if(data.shield&&e.shieldHp>0){
  e.shieldHp=Math.max(0,e.shieldHp-75);$('hittext').textContent=e.shieldHp?'盾牌受损 · 头部与腿部可命中':'盾牌碎裂';sound('impact',{surface:e.shieldHp?'armor':'woodbreak',pos:point});impacts.burst(point,normal,e.shieldHp?'armor':'wood',1.2);
  if(!e.shieldHp){e.shield.visible=false;e.stun=1.05;e.action='stagger';e.actionT=0;e.attackHit=true;e.hitRegion='body';e.hitSide=-1}return;
 }
 const head=data.head,local=e.root.worldToLocal(point.clone());e.hitRegion=data.region||'body';e.hitSide=local.x<0?-1:1;e.hitDirection.copy(direction);e.hp-=head?(e.type==='captain'?140:180):75;e.stun=e.type==='captain'?(e.hitRegion.startsWith('leg')?.42:.24):e.hitRegion.startsWith('leg')?.72:.58;e.hitReact=1;e.action='stagger';e.actionT=0;e.attackHit=true;
 moveBody(e.pos,direction.x*.13,direction.z*.13,.3);$('hittext').textContent=head?'头部命中':e.hitRegion.startsWith('leg')?'击中腿部':e.hitRegion.startsWith('arm')?'击中手臂':'命中';$('hitmark').style.color=head?'#f2c06a':'#fff1cb';sound('impact',{head,surface:data.surface,pos:point});sound('enemyCue','enemy-hit',e.pos);impacts.burst(point,normal,data.surface);
 if(e.type==='captain'&&!e.enraged&&e.hp>0&&e.hp<=e.maxHp*.5){e.enraged=true;e.attack=0;notice('执刑官震怒 · 挥斧更快，注意地面的扇形预警',4);enemySound(e,'rage')}
 if(e.hp<=0)killEnemy(e);
}
function shoot(){
 if(state.mode!=='playing'||(!input.locked&&!input.dragMode)||weapon.shotT<.5)return false;
 if(weapon.reload>0){if(weapon.reloadDuration-weapon.reload<.18)weapon.buffer=.17;return false}
 if(!weapon.loaded){sound('reload','dry');reload();return false}
 // Freeze the aim ray before adding visual recoil; settled ADS has no random spread.
 const dir=V();camera.getWorldDirection(dir);if(weapon.ads<.85){const spread=.009*(1-weapon.ads)+player.speed*.001;dir.x+=range(-spread,spread);dir.y+=range(-spread,spread);dir.normalize()}
 const from=muzzleWorldPosition();weapon.loaded=false;weapon.shotT=0;weapon.shotSide=range(-1,1);weapon.kickV+=mix(9,7.5,weapon.ads);weapon.cameraPitchV+=mix(1.8,1.3,weapon.ads);weapon.cameraYawV+=weapon.shotSide*.14;weapon.fovKick=1.35;weapon.buffer=0;state.shake=.24;state.flash=.17;state.shots++;sound('shot',{ads:weapon.ads});
 const origin=camera.position.clone(),trace=obstacleTrace(origin,dir),wall=trace.distance;raycaster.set(origin,dir);worldRoot.updateMatrixWorld(true);const intersects=raycaster.intersectObjects(hitMeshes,false);let hit=null;
 for(const h of intersects){if(h.distance>wall+.04)break;const data=h.object.userData;if(!visibleInWorld(h.object)||data.enemy&&!data.enemy.alive||data.prop&&!data.prop.intact||data.projectile&&!data.projectile.active)continue;hit=h;break}
 const end=origin.clone().addScaledVector(dir,hit?hit.distance:Math.min(wall,85));
 if(hit){const data=hit.object.userData,normal=hit.face?hit.face.normal.clone().transformDirection(hit.object.matrixWorld):dir.clone().negate();
  if(data.enemy)enemyHit(hit,end,dir,normal);
  else if(data.projectile){removeProjectile(data.projectile,true);state.hits++;state.hitT=.25;$('hittext').textContent='火球击散'}
  else if(data.prop){if(impacts.hit(data.prop,end,dir)){state.hits++;state.hitT=.22;$('hittext').textContent=data.prop.type==='jar'?'陶罐碎裂':'木料破碎';sound('impact',{surface:data.prop.type==='jar'?'ceramic':'woodbreak',pos:end});emit(end,5,0xb8aa87,.5,1.2)}}
  else{state.hits++;state.hitT=.27;$('hittext').textContent='靶心命中';for(const t of targets)if(t.mesh===hit.object)t.hit=.5;sound('impact',{surface:'wood',pos:end});impacts.burst(end,normal,'wood')}
 }else if(wall<100){impacts.burst(end,trace.normal,'stone');emit(end,4,0xb9b399,.4,1.1);impactMark(end,trace.normal);sound('impact',{surface:'stone',pos:end})}
 emit(from,17,0xcec6ae,1.2,2.8,dir.clone().multiplyScalar(1.9));emit(from,8,0xffb354,3.5,.26,dir.clone().multiplyScalar(5));
 if(worldShotLight){worldShotLight.position.copy(from);worldShotLight.intensity=14}
 for(const e of enemies)if(e.alive&&!e.encounterId&&e.pos.distanceTo(player.pos)<26)e.active=true;
 return true;
}
function killEnemy(e){
 if(!e.alive)return;e.alive=false;e.death=.001;e.action='dead';e.attackHit=true;
 const shot=V(e.hitDirection.x,0,e.hitDirection.z).normalize(),perpendicular=V(-shot.z,0,shot.x),choices=[shot,perpendicular,perpendicular.clone().negate(),shot.clone().negate()];
 const fall=choices.find(d=>clearWalkLine(e.pos,e.pos.clone().addScaledVector(d,2.1),.28))||shot,d=fall.clone().applyQuaternion(new T.Quaternion().setFromEuler(new T.Euler(0,-e.root.rotation.y,0)));
 const tilt=new T.Quaternion().setFromUnitVectors(V(0,1,0),e.type==='hound'?V(e.hitSide,0,0):d.normalize());e.deathFrom=e.root.quaternion.clone();e.deathTo=new T.Quaternion().setFromEuler(new T.Euler(0,e.root.rotation.y,0)).multiply(tilt);e.deathJoints=[];
 const save=(joint,angles)=>{e.deathJoints.push({joint,from:joint.quaternion.clone(),to:new T.Quaternion().setFromEuler(new T.Euler(...angles))})};
 if(e.type!=='hound'){for(const [name,angles] of Object.entries({spine:[0,0,-e.hitSide*.035],headRig:[.03,0,0],leftLeg:[-.50,0,0],rightLeg:[-.28,0,0],leftKnee:[.98,0,0],rightKnee:[.58,0,0],leftArm:[.10,0,.70],rightArm:[.15,0,-.62],leftForearm:[-.25,0,0],rightForearm:[-.15,0,0],axe:[0,0,0]}))save(e[name],angles)}else{for(let i=0;i<e.limbs.length;i++)save(e.limbs[i],[i%2?-.75:.65,0,0]);save(e.jaw,[.12,0,0])}
 if(e.warning)e.warning.visible=false;e.deathVelocity.copy(fall).multiplyScalar(1.15);state.kills++;state.hitT=.4;$('hittext').textContent=enemyKinds[e.type].name+'倒下';sound('enemyCue','enemy-death',e.pos);
}

const particleGeo=new T.IcosahedronGeometry(1,0),particleMats=new Map();
let smokeTexture;
function getSmokeTexture(){if(smokeTexture)return smokeTexture;const c=document.createElement('canvas');c.width=c.height=128;const ctx=c.getContext('2d');
 for(let i=0;i<6;i++){const x=64+Math.cos(i*2.4)*15,y=64+Math.sin(i*2.4)*15,g=ctx.createRadialGradient(x,y,0,x,y,range(28,47));g.addColorStop(0,'rgba(255,255,255,.23)');g.addColorStop(.5,'rgba(255,255,255,.12)');g.addColorStop(1,'rgba(255,255,255,0)');ctx.fillStyle=g;ctx.fillRect(0,0,128,128)}smokeTexture=new T.CanvasTexture(c);return smokeTexture;
}
function emit(pos,count,color,speed=1,life=1,velocity=V()){
 for(let i=0;i<count;i++){if(particles.length>=180){const old=particles.shift();worldRoot.remove(old.mesh);old.mesh.material.dispose()}const smoke=life>1,mat=smoke?new T.SpriteMaterial({map:getSmokeTexture(),color,opacity:.7,transparent:true,depthWrite:false,rotation:range(0,Math.PI*2)}):new T.MeshBasicMaterial({color,transparent:true,opacity:.8,depthWrite:false}),m=smoke?new T.Sprite(mat):new T.Mesh(particleGeo,mat);m.position.copy(pos);const size=smoke?range(.15,.25):range(.012,.04);m.scale.setScalar(size);worldRoot.add(m);particles.push({mesh:m,v:V(range(-1,1),range(.1,1),range(-1,1)).multiplyScalar(speed).add(velocity),life:life*range(.85,1.15),max:life,size,smoke})}
}
let craterTexture;
function impactMark(pos,normal){
 if(!craterTexture){const c=document.createElement('canvas');c.width=c.height=128;const k=c.getContext('2d'),g=k.createRadialGradient(64,64,3,64,64,60);g.addColorStop(0,'rgba(28,30,25,.95)');g.addColorStop(.24,'rgba(39,36,28,.85)');g.addColorStop(.48,'rgba(72,61,43,.30)');g.addColorStop(1,'rgba(72,61,43,0)');k.fillStyle=g;k.fillRect(0,0,128,128);k.strokeStyle='rgba(36,33,27,.55)';k.lineWidth=2;for(let i=0;i<7;i++){const a=i/7*Math.PI*2;k.beginPath();k.moveTo(64+Math.cos(a)*12,64+Math.sin(a)*12);k.lineTo(64+Math.cos(a+.13)*31,64+Math.sin(a+.13)*31);k.lineTo(64+Math.cos(a+.03)*48,64+Math.sin(a+.03)*48);k.stroke()}craterTexture=new T.CanvasTexture(c)}
 const m=new T.Mesh(new T.PlaneGeometry(.13,.13),new T.MeshBasicMaterial({map:craterTexture,transparent:true,opacity:.85,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1}));m.position.copy(pos).addScaledVector(normal,.006);m.quaternion.setFromUnitVectors(V(0,0,1),normal);m.rotateZ(range(0,Math.PI*2));worldRoot.add(m);decals.push(m);if(decals.length>40){const old=decals.shift();worldRoot.remove(old);old.geometry.dispose();old.material.dispose()}
}
function hurt(amount,source=null){if(player.hurtCooldown>0||state.mode!=='playing')return false;player.hp=Math.max(0,player.hp-amount);player.hurtCooldown=.65;state.damage=1;state.shake=.35;state.hurtOrigin=source?source.clone():null;state.hurtDirectionT=source?.85:0;sound('hurt');if(player.hp<=0)finish(false);return true}

function launchProjectile(e,target){
 if(projectiles.length>=12)return null;
 if(!boltGeometry){boltGeometry=new T.IcosahedronGeometry(.12,2);boltMaterial=new T.MeshBasicMaterial({color:new T.Color(0xff873e).multiplyScalar(2.4)})}
 e.root.updateMatrixWorld(true);const from=e.castOrb?e.castOrb.getWorldPosition(V()):e.pos.clone().add(V(0,1.5,0)),direction=target.clone().sub(from).normalize(),group=new T.Group(),core=new T.Mesh(boltGeometry,boltMaterial);group.add(core);group.position.copy(from);worldRoot.add(group);
 const b={group,core,pos:group.position,velocity:direction.multiplyScalar(7.3),owner:e,life:4.2,active:true};core.userData.projectile=b;hitMeshes.push(core);projectiles.push(b);return b;
}
function removeProjectile(b,burst=false){
 if(!b||!b.active)return;b.active=false;if(burst){emit(b.pos,7,0xffae5c,1.6,.35);sound('enemyCue','bolt-burst',b.pos)}worldRoot.remove(b.group);const h=hitMeshes.indexOf(b.core);if(h>=0)hitMeshes.splice(h,1);const i=projectiles.indexOf(b);if(i>=0)projectiles.splice(i,1);
}
function updateProjectiles(dt){
 for(const b of [...projectiles]){
  const dir=b.velocity.clone().normalize(),travel=b.velocity.length()*dt;let wall=obstacleDistance(b.pos,dir);for(const c of colliders)if(c.enabled!==false&&c.breakable)wall=Math.min(wall,rayBox(b.pos,dir,c));
  const end=b.pos.clone().addScaledVector(dir,Math.min(travel,wall)),segment=end.clone().sub(b.pos),length=segment.lengthSq();let contact=false;
  for(const y of [.42,1.0,1.48]){const centre=player.pos.clone().add(V(0,y,0)),t=length?clamp(centre.clone().sub(b.pos).dot(segment)/length,0,1):0;if(b.pos.clone().addScaledVector(segment,t).distanceToSquared(centre)<.43*.43){contact=true;break}}
  b.pos.copy(end);b.group.rotation.y+=dt*5;b.group.rotation.z+=dt*3;b.life-=dt;
  if(contact){if(hurt(13,b.owner.pos))b.owner.damageEvents++;removeProjectile(b,true)}else if(wall<=travel||b.life<=0)removeProjectile(b,true);
 }
}
function clearProjectiles(){for(const b of [...projectiles])removeProjectile(b)}

function updatePlayer(dt){
 player.hurtCooldown=Math.max(0,player.hurtCooldown-dt);
 const ax=(input.keys.has('KeyD')?1:0)-(input.keys.has('KeyA')?1:0),az=(input.keys.has('KeyW')?1:0)-(input.keys.has('KeyS')?1:0),len=Math.hypot(ax,az)||1;
 const sprint=input.keys.has('ShiftLeft')&&!input.aim&&az>0,base=sprint?6:input.aim?2:3.8,speed=weapon.reload>0?base*.85:base;
 const vx=(Math.cos(player.yaw)*ax-Math.sin(player.yaw)*az)/len*speed,vz=(-Math.sin(player.yaw)*ax-Math.cos(player.yaw)*az)/len*speed;
 player.velocity.x=smooth(player.velocity.x,vx,11,dt);player.velocity.z=smooth(player.velocity.z,vz,11,dt);const before=player.pos.clone();moveBody(player.pos,player.velocity.x*dt,player.velocity.z*dt,.33,player.ground);player.speed=player.pos.distanceTo(before)/Math.max(dt,.001);
 // Slope adhesion applies only while grounded. Integrate the airborne arc
 // before changing velocity so the jump height stays consistent across FPS.
 if(input.keys.has('Space')&&player.ground){player.vy=4.6;player.ground=false;input.keys.delete('Space')}player.pos.y+=player.vy*dt-6.5*dt*dt;player.vy-=13*dt;const floor=groundHeight(player.pos.x,player.pos.z);if(player.pos.y<=floor){player.pos.y=floor;player.vy=0;player.ground=true}
 if(player.speed>.6&&player.ground){player.step+=dt*player.speed;if(player.step>1.65){player.step=0;sound('step',player.speed)}}
 const area=level.areas.find(a=>player.pos.x>=a.minX&&player.pos.x<=a.maxX&&player.pos.z>=a.minZ&&player.pos.z<=a.maxZ)?.name||'暮钟巷道';if(area!==state.area){state.area=area;$('areaName').textContent=area}
 for(const p of pickups)if(!p.used&&p.group.position.distanceTo(player.pos)<1.7&&player.hp<100){p.used=true;p.group.visible=false;player.hp=Math.min(100,player.hp+35);sound('reload','cock');notice('拾取药瓶 · 生命恢复',2)}
}
const attackSpecs={guard:{windup:.5,strike:.2,recovery:.7,hitAt:.075,startRange:2.2,reach:2.05,damage:18,lunge:1.7},hound:{windup:.36,strike:.24,recovery:.65,hitAt:.17,startRange:2.5,reach:1.65,damage:13,lunge:5.5},shield:{windup:.68,strike:.25,recovery:.95,hitAt:.09,startRange:2.3,reach:2.15,damage:20,lunge:1.25},acolyte:{windup:1.05,strike:.18,recovery:1.6},captain:{windup:1.05,strike:.36,recovery:1.3,hitAt:.14,startRange:3.25,reach:3.1,damage:24,lunge:.35,dot:.31},captainRage:{windup:.78,strike:.32,recovery:1.0,hitAt:.12,startRange:3.4,reach:3.25,damage:26,lunge:.85,dot:.31}};
const attackFor=e=>attackSpecs[e.type==='captain'&&e.enraged?'captainRage':e.type];
function beginEnemyAttack(e){
 e.action='windup';e.actionT=0;e.attackHit=false;e.attackDir.set(player.pos.x-e.pos.x,0,player.pos.z-e.pos.z).normalize();e.attackYaw=Math.atan2(e.attackDir.x,e.attackDir.z);enemySound(e,'windup');
}
function faceEnemy(e,yaw,dt,k=9){e.root.rotation.y+=Math.atan2(Math.sin(yaw-e.root.rotation.y),Math.cos(yaw-e.root.rotation.y))*(1-Math.exp(-k*dt))}
function poseEnemy(e,moved,dt){
 const dog=e.type==='hound',spec=attackFor(e),phase=e.t*(dog?10:6.5),walk=clamp(moved/Math.max(.001,dt)/enemyKinds[e.type].speed,0,1);
 e.root.rotation.x=0;e.root.rotation.z=smooth(e.root.rotation.z,0,12,dt);e.root.position.y=Math.abs(Math.sin(phase))*walk*(dog?.04:.025);
 if(dog){for(let i=0;i<e.limbs.length;i++)e.limbs[i].rotation.x=Math.sin(phase+[0,Math.PI,Math.PI,0][i])*.65*walk}
 else{e.spine.rotation.set(0,0,0);e.headRig.rotation.set(0,0,0);e.leftLeg.rotation.x=Math.sin(phase)*.4*walk;e.rightLeg.rotation.x=-Math.sin(phase)*.4*walk;e.leftKnee.rotation.x=.04+Math.max(0,Math.sin(phase))*.72*walk;e.rightKnee.rotation.x=.04+Math.max(0,-Math.sin(phase))*.72*walk;e.leftArm.rotation.x=-Math.sin(phase)*.22*walk;e.rightArm.rotation.x=Math.sin(phase)*.16*walk;e.leftArm.rotation.z=.06;e.rightArm.rotation.z=-.06;e.axe.rotation.x=0;e.leftForearm.rotation.x=-.33;e.rightForearm.rotation.x=-.28}
 if(e.action==='windup'){
  const t=clamp(e.actionT/spec.windup,0,1),q=t*t*(3-2*t);e.root.rotation.x=dog?-.12:-.09*q;e.root.position.y=dog?-.15*q:0;
  if(!dog){e.rightArm.rotation.x=2.35*q;e.rightArm.rotation.z=.38*q;e.rightForearm.rotation.x=mix(-.28,1.12,q);e.leftForearm.rotation.x=-.33-.4*q;e.axe.rotation.x=-3.15*q;e.leftArm.rotation.x=-.4*q;e.leftArm.rotation.z=.2*q}
 }else if(e.action==='strike'){
  const t=clamp(e.actionT/spec.strike,0,1),q=1-Math.pow(1-t,3);e.root.rotation.x=dog?Math.sin(t*Math.PI)*.16:.19*Math.sin(t*Math.PI);e.root.position.y=dog?Math.sin(t*Math.PI)*.34:0;
  if(!dog){e.rightArm.rotation.x=mix(2.35,-1.1,q);e.rightArm.rotation.z=mix(.38,-.3,q);e.rightForearm.rotation.x=mix(1.12,-.20,q);e.axe.rotation.x=mix(-3.15,1.4,q);e.leftArm.rotation.x=-.4;e.leftForearm.rotation.x=-.7}
 }else if(e.action==='recover'){
  const t=clamp(e.actionT/spec.recovery,0,1);if(!dog){e.rightArm.rotation.x=-1.1*(1-t);e.rightForearm.rotation.x=mix(-.20,-.28,t);e.axe.rotation.x=1.4*(1-t);e.root.rotation.x=.08*(1-t)}
 }else if(e.action==='stagger'){
  const r=clamp(e.stun/.58,0,1);e.root.rotation.x=-.08*r;
  if(!dog){e.spine.rotation.x=-.17*r;e.spine.rotation.z=-e.hitSide*.14*r;e.headRig.rotation.x=-.10*r;e.headRig.rotation.z=-e.hitSide*.09*r;e.rightArm.rotation.x=-.45*r;e.leftArm.rotation.x=-.35*r;
   if(e.hitRegion.startsWith('arm')){const arm=e.hitRegion.endsWith('left')?e.leftArm:e.rightArm;arm.rotation.z+=e.hitSide*.35*r}
   if(e.hitRegion.startsWith('leg')){const knee=e.hitRegion.endsWith('left')?e.leftKnee:e.rightKnee,other=knee===e.leftKnee?e.rightKnee:e.leftKnee;knee.rotation.x=1.05*r;other.rotation.x=.40*r;e.root.position.y=-.035*r;e.spine.rotation.x=.16*r}
  }else{e.root.rotation.z=-e.hitSide*.16*r;e.jaw.rotation.x=.15}
 }
 if(e.jaw)e.jaw.rotation.x=e.action==='windup'?.48: e.action==='strike'?.8:0;
 if(e.type==='shield'&&e.shieldHp>0){e.leftArm.rotation.x=e.action==='stagger'?.65:-.20;e.leftForearm.rotation.x=e.action==='stagger'?-.15:.20;e.leftArm.rotation.z=.05}
 if(e.type==='acolyte'){const charge=e.action==='windup'?clamp(e.actionT/spec.windup,0,1):0;e.rightArm.rotation.x=-.10-charge*.2;e.rightForearm.rotation.x=-.12;e.axe.rotation.set(.05,0,-.06);e.leftArm.rotation.x=-1.25*charge;e.leftForearm.rotation.x=-.65*charge;e.castOrb.scale.set(.087*(1+charge*.9),.12*(1+charge*.9),.087*(1+charge*.9))}
 e.root.position.y+=groundHeight(e.pos.x,e.pos.z);
 if(e.warning){e.warning.visible=e.alive&&(e.action==='windup'||e.action==='strike'&&e.actionT<.08);e.warning.position.set(e.pos.x,groundHeight(e.pos.x,e.pos.z)+.035,e.pos.z);e.warning.rotation.y=e.attackYaw||0;e.warning.scale.setScalar(e.enraged?1.1:1)}
}
const corpseBox=new T.Box3();
function updateCorpse(e,dt){
 e.death+=dt;if(e.death>16&&e.pos.distanceTo(player.pos)>12){e.root.visible=false;return}
 const t=clamp(e.death/.78,0,1),q=t*t*(3-2*t);e.root.quaternion.slerpQuaternions(e.deathFrom,e.deathTo,q);e.pos.y=0;
 moveBody(e.pos,e.deathVelocity.x*dt,e.deathVelocity.z*dt,.28);e.pos.y=0;e.deathVelocity.multiplyScalar(Math.exp(-dt*5));
 for(const pose of e.deathJoints)pose.joint.quaternion.slerpQuaternions(pose.from,pose.to,q);
 e.root.updateMatrixWorld(true);let rest=-Infinity;for(const m of e.parts){if(!m.geometry.boundingBox)m.geometry.computeBoundingBox();corpseBox.copy(m.geometry.boundingBox).applyMatrix4(m.matrixWorld);const cx=(corpseBox.min.x+corpseBox.max.x)/2,cz=(corpseBox.min.z+corpseBox.max.z)/2;rest=Math.max(rest,groundHeight(cx,cz)+.012-corpseBox.min.y)}
 e.pos.y=Number.isFinite(rest)?Math.max(groundHeight(e.pos.x,e.pos.z)-.04,rest):groundHeight(e.pos.x,e.pos.z);e.root.updateMatrixWorld(true);
}
function updateEnemy(e,dt){
 e.t+=dt;if(!e.alive){if(e.death>0)updateCorpse(e,dt);return}
 const spec=attackFor(e),dog=e.type==='hound',dist=Math.hypot(player.pos.x-e.pos.x,player.pos.z-e.pos.z),before=e.pos.clone();
 if(dist<17&&!state.practice&&!e.encounterId)e.active=true;e.stun=Math.max(0,e.stun-dt);e.attack=Math.max(0,e.attack-dt);e.hitReact=Math.max(0,e.hitReact-dt*4);
 if(e.active&&!e.alerted&&!state.practice){e.alerted=true;enemySound(e,'alert')}
 if(e.stun>0){e.action='stagger';e.actionT=0;e.attackHit=true;poseEnemy(e,0,dt);return}
 if(e.action==='stagger'){e.action='recover';e.actionT=spec.recovery*.35;e.attack=.2}
 if(!e.active||state.practice||state.mode!=='playing'){poseEnemy(e,0,dt);return}
 if(e.type==='acolyte'){updateCaster(e,dt,dist,before);return}
 if(e.action==='chase'){
  e.pathTimer=(e.pathTimer||0)-dt;if(e.pathTimer<=0){e.path=nav.path(e.pos,player.pos);e.pathTimer=.8+range(0,.35)}
  while(e.path&&e.path.length>1&&Math.hypot(e.path[0].x-e.pos.x,e.path[0].z-e.pos.z)<.7)e.path.shift();
  const goal=e.path&&e.path.length?e.path[0]:e.pos,dx=goal.x-e.pos.x,dz=goal.z-e.pos.z,goalDist=Math.hypot(dx,dz)||1;
  const canAttack=dist<spec.startRange&&Math.abs(player.pos.y-e.pos.y)<1.3&&clearWalkLine(e.pos,player.pos,.1);
  faceEnemy(e,canAttack?Math.atan2(player.pos.x-e.pos.x,player.pos.z-e.pos.z):Math.atan2(dx,dz),dt);
  if(canAttack&&e.attack<=0)beginEnemyAttack(e);
  else if(dist>1.45){const speed=enemyKinds[e.type].speed*(e.enraged?1.45:1);let sx=dx/goalDist*speed*dt,sz=dz/goalDist*speed*dt;
   for(const o of enemies)if(o!==e&&o.alive){const dd=Math.hypot(e.pos.x-o.pos.x,e.pos.z-o.pos.z);if(dd<.8&&dd>.001){sx+=(e.pos.x-o.pos.x)/dd*dt;sz+=(e.pos.z-o.pos.z)/dd*dt}}
   moveBody(e.pos,sx,sz,e.type==='captain'?.42:.3);
  }
 }
 let phaseDt=dt;if(e.action==='windup'){
  e.actionT+=dt;
  // Tracking stops before the swing. A sidestep or a retreat can make it miss.
  if(e.actionT<spec.windup*.25){e.attackDir.set(player.pos.x-e.pos.x,0,player.pos.z-e.pos.z).normalize();e.attackYaw=Math.atan2(e.attackDir.x,e.attackDir.z)}
  faceEnemy(e,e.attackYaw,dt,14);
  if(e.actionT>=spec.windup){phaseDt=e.actionT-spec.windup;e.actionT=0;e.action='strike';enemySound(e,'swing')}
 }
 if(e.action==='strike'){
  const old=e.actionT;e.actionT+=phaseDt;e.root.rotation.y=e.attackYaw;e.pos.y=groundHeight(e.pos.x,e.pos.z);moveBody(e.pos,e.attackDir.x*spec.lunge*phaseDt,e.attackDir.z*spec.lunge*phaseDt,.3);
  if(!e.attackHit&&old<spec.hitAt&&e.actionT>=spec.hitAt){
   e.attackHit=true;const dx=player.pos.x-e.pos.x,dz=player.pos.z-e.pos.z,d=Math.hypot(dx,dz),dot=d>.001?(dx*e.attackDir.x+dz*e.attackDir.z)/d:1;
   if(d<spec.reach&&dot>(spec.dot??.45)&&Math.abs(player.pos.y-e.pos.y)<1.3&&clearWalkLine(e.pos,player.pos,.12)){if(hurt(spec.damage,e.pos)){e.damageEvents++;sound('impact',{surface:'flesh'})}}
  }
  if(e.actionT>=spec.strike){e.action='recover';e.actionT=0}
 }else if(e.action==='recover'){
  e.actionT+=dt;if(e.actionT>=spec.recovery){e.action='chase';e.actionT=0;e.attack=.22}
 }
 const moved=Math.hypot(e.pos.x-before.x,e.pos.z-before.z);e.stepDistance+=moved;
 if(e.stepDistance>(dog?.95:1.05)){e.stepDistance=0;enemySound(e,'step',dog?.7:1)}
 poseEnemy(e,moved,dt);
}
function updateCaster(e,dt,dist,before){
 const spec=attackFor(e),target=player.pos.clone().add(V(0,1.0,0)),origin=e.pos.clone().add(V(0,1.6,0)),direction=target.clone().sub(origin),visible=obstacleDistance(origin,direction.clone().normalize())>=direction.length()-.15;
 if(e.action==='chase'){
  faceEnemy(e,Math.atan2(player.pos.x-e.pos.x,player.pos.z-e.pos.z),dt);
  if(visible&&dist>3.2&&dist<17&&e.attack<=0){e.action='windup';e.actionT=0;e.castTarget=target.clone();enemySound(e,'windup')}
  else if(dist<5&&visible){const away=e.pos.clone().sub(player.pos);away.y=0;away.normalize();moveBody(e.pos,away.x*dt*1.25,away.z*dt*1.25,.3)}
  else if(dist>11||!visible){e.pathTimer=(e.pathTimer||0)-dt;if(e.pathTimer<=0){e.path=nav.path(e.pos,player.pos);e.pathTimer=.65}while(e.path&&e.path.length>1&&Math.hypot(e.path[0].x-e.pos.x,e.path[0].z-e.pos.z)<.7)e.path.shift();if(e.path&&e.path.length){const step=e.path[0].clone().sub(e.pos);step.y=0;step.normalize();moveBody(e.pos,step.x*dt*1.35,step.z*dt*1.35,.3)}}
 }
 if(e.action==='windup'){e.actionT+=dt;if(e.actionT<.65)e.castTarget.copy(target);faceEnemy(e,Math.atan2(e.castTarget.x-e.pos.x,e.castTarget.z-e.pos.z),dt);if(e.actionT>=spec.windup){poseEnemy(e,0,dt);launchProjectile(e,e.castTarget);enemySound(e,'swing');e.action='recover';e.actionT=0}}
 else if(e.action==='recover'){e.actionT+=dt;if(e.actionT>=spec.recovery){e.action='chase';e.actionT=0;e.attack=.25}}
 poseEnemy(e,Math.hypot(e.pos.x-before.x,e.pos.z-before.z),dt);
}
function updateEnemies(dt){for(const e of enemies)updateEnemy(e,dt)}
function updateObjectives(dt){
 if(state.practice){$('task').textContent='试一试机械准星与装填';$('remaining').textContent='Esc → 重新开始，进入正式关卡';$('prompt').style.display='none';return}
 let near=null;
 for(const [i,b] of beacons.entries()){if(b.lit)continue;const dist=b.pos.distanceTo(player.pos);if(dist<2.8){near=b;if(input.keys.has('KeyE')&&campaign.canLight(i)){b.progress+=dt/1.2;if(b.progress>=1){b.lit=true;state.lit++;routeTimer=0;b.fire=addFire(b.pos.clone().add(V(0,1.5,0)),1.5);b.light.intensity=4;b.marker.style.display='none';$('seals').children[i].classList.add('lit');bell();player.hp=Math.min(100,player.hp+25);notice(state.lit===3?'三烽已燃 · 海门已经安全，前往撤离':'烽火已燃 · '+state.lit+' / 3 · 恢复 25 生命',4)}}else b.progress=Math.max(0,b.progress-dt*.8)}}
 const encounter=campaign.current(),next=beacons.findIndex(b=>!b.lit);
 $('task').textContent=state.lit===3?'穿过海门，离开暮钟城':encounter?encounter.name+' · 肃清威胁':'点燃城中的三座烽火';$('remaining').textContent=state.lit===3?'循着地图前往海门':'烽火 '+state.lit+' / 3 · '+(next>=0&&campaign.canLight(next)?'按住 E 点燃':'先肃清该区的敌人');
 if(near&&!near.lit){$('prompt').style.display='block';$('prompt').textContent=!campaign.canLight(beacons.indexOf(near))?'烽火受敌人控制 · 先肃清本区':'[ E ] '+(near.progress>0?'点燃中 '+Math.floor(near.progress*100)+'%':'按住点燃烽火')}else{$('prompt').style.display='none'}
 const exitDist=Math.hypot(player.pos.x-level.exit.x,player.pos.z-level.exit.z);
 if(exitDist<level.exit.radius&&state.lit===3)finish(true);else if(exitDist<5&&state.lit<3){$('prompt').style.display='block';$('prompt').textContent='仍有烽火未亮 · '+state.lit+' / 3'}
}
function springRecoil(position,velocity,k,damping,dt){
 const steps=Math.max(1,Math.ceil(dt*120)),h=dt/steps;for(let i=0;i<steps;i++){weapon[velocity]+=(-weapon[position]*k-weapon[velocity]*damping)*h;weapon[position]+=weapon[velocity]*h}
}
function updateWeapon(dt){
 weapon.ads=smooth(weapon.ads,input.aim&&weapon.reload<=0?1:0,17,dt);weapon.shotT+=dt;weapon.buffer=Math.max(0,weapon.buffer-dt);
 if(!weapon.loaded&&weapon.reload<=0&&weapon.shotT>.86)reload();
 if(weapon.reload>0){
  const before=weapon.reload;weapon.reload+=dt;
  for(const [at,stage] of [[.22,'powder'],[1.02,'rod'],[1.30,'ram'],[1.60,'ram'],[2.02,'rod'],[2.39,'cock']])if(before<at&&weapon.reload>=at)sound('reload',stage);
  if(weapon.reload>=weapon.reloadDuration){weapon.reload=0;weapon.loaded=true;if(weapon.buffer>0)shoot()}
 }
 springRecoil('kick','kickV',125,18,dt);springRecoil('cameraPitch','cameraPitchV',210,25,dt);springRecoil('cameraYaw','cameraYawV',180,24,dt);weapon.fovKick*=Math.exp(-dt*17);
 const a=weapon.ads,r=weapon.reload/weapon.reloadDuration,lower=r>0?Math.sin(Math.PI*clamp(r*1.24,0,1)):0;
 const gait=player.step/1.65*Math.PI*2,bob=Math.sin(gait)*Math.min(player.speed,5)*.0017*(1-a),breath=(Math.sin(state.time*1.7)*.0012+Math.sin(state.time*.83)*.0006)*(1-a);
 weapon.swayX=smooth(weapon.swayX,clamp(input.dx*.00014,-.022,.022),12,dt);weapon.swayY=smooth(weapon.swayY,clamp(input.dy*.00013,-.018,.018),12,dt);
 gun.position.set(mix(.27,0,a)+weapon.swayX*(1-a)-lower*.08,mix(-.26,-.103,a)+bob+breath-lower*.12,mix(-.35,-.42,a)+weapon.kick*.29+lower*.12);
 gun.rotation.set(weapon.kick*mix(.85,.57,a)+lower*.66-weapon.swayY*(1-a),lower*.16,lower*.53-weapon.swayX*(1-a)+weapon.kick*weapon.shotSide*.17);
 // Powder pouch → rod extraction → two clear ram strokes → rod return → cock.
 let hand=V(-.025,-.07,-.7);
 if(r>0&&r<.27)hand.lerp(V(.13,-.005,-.28),Math.sin(r/.27*Math.PI));
 else if(r>=.27&&r<.44)hand.lerp(V(-.04,.06,-1.22),Math.sin((r-.27)/.17*Math.PI*.5));
 else if(r>=.44&&r<.75){const stroke=Math.sin((r-.44)/.31*Math.PI*4);hand.set(-.03,.08,-1.11-stroke*.12)}
 else if(r>=.75&&r<.9)hand.lerp(V(-.04,.07,-1.15),1-(r-.75)/.15);
 leftHand.position.copy(hand);ramrod.position.set(0,-.075,-.85);ramrod.rotation.x=Math.PI/2;
 if(r>.34&&r<.81){const load=clamp((r-.34)/.1,0,1),stroke=r>.44&&r<.75?Math.sin((r-.44)/.31*Math.PI*4):0;ramrod.position.set(0,mix(-.075,.044,load),-1.47-stroke*.19)}
 hammer.rotation.x=weapon.shotT<.11?-1.1:weapon.loaded?0:r>.88?mix(-.65,0,(r-.88)/.12):-.65;
 const mechanism=gun.userData.mechanism;if(mechanism){const opening=weapon.loaded?0:r>.84?1-clamp((r-.84)/.16,0,1):clamp(weapon.shotT/.065,0,1);mechanism.frizzen.rotation.x=-1.35*opening;mechanism.panFlash.visible=weapon.shotT>.003&&weapon.shotT<.045}
 muzzle.visible=weapon.shotT>.009&&weapon.shotT<.078;muzzle.scale.setScalar(1+Math.sin(state.time*130)*.16);flashLight.intensity=weapon.shotT<.085?8*(1-weapon.shotT/.085):0;
 if(worldShotLight)worldShotLight.intensity=weapon.shotT<.09?14*(1-weapon.shotT/.09):0;
 $('ammo').textContent=weapon.loaded?'01':'00';$('weaponState').textContent=r>0?(r<.3?'倾入火药':r<.74?'压实弹丸':r<.9?'收回通条':'扳起击锤'):weapon.loaded?'已上膛':'空膛';$('reloadbar').firstElementChild.style.width=(r*100)+'%';$('reticle').style.opacity=(1-a)*.65;$('reticle').style.transform='scale('+(1+Math.max(0,weapon.kick)*3)+')';
}
function updateCamera(dt){
 const bob=state.mode==='playing'?Math.sin(player.step/1.65*Math.PI*2)*Math.min(player.speed,4)*.004*(1-weapon.ads*.9):0;
 camera.position.copy(player.pos).add(V(0,1.68+bob,0));camera.rotation.order='YXZ';camera.rotation.set(player.pitch+weapon.cameraPitch,player.yaw+weapon.cameraYaw,Math.sin(state.time*57)*state.shake*.003);
 camera.fov=smooth(camera.fov,mix(75,53,weapon.ads),15,dt)+weapon.fovKick*dt*15;camera.updateProjectionMatrix();camera.updateMatrixWorld(true);
 weaponCamera.rotation.set(0,0,0);weaponCamera.position.set(0,0,0);input.dx*=Math.exp(-dt*15);input.dy*=Math.exp(-dt*15);
}
function updateAtmosphere(dt){
 if(environment&&environment.update)environment.update(dt,state.time);
 if(level&&level.update)level.update(state.time);
 if(impacts)impacts.update(state.mode==='paused'||params.has('break')?0:dt);
 const encounter=campaign&&campaign.current();show('encounterPanel',!!encounter&&!state.practice);if(encounter){$('encounterName').textContent=encounter.name;$('encounterCount').textContent=encounter.pending!==null?'北侧回廊援兵接近 · 准备装填':'第 '+(encounter.wave+1)+' / '+encounter.waves.length+' 波 · 剩余 '+encounter.actors.filter(e=>e.alive).length+' 名敌人'}
 const boss=enemies.find(e=>e.type==='captain'&&e.alive&&e.active&&!state.practice);show('bossPanel',!!boss);if(boss){$('bossHealth').style.width=Math.max(0,boss.hp/boss.maxHp*100)+'%';$('bossPhase').textContent=boss.enraged?'第二阶段 · 震怒':'第一阶段 · 重斧';$('bossPanel').classList.toggle('enraged',boss.enraged)}
 state.hurtDirectionT=Math.max(0,state.hurtDirectionT-dt);const bearing=$('hurtBearing');bearing.style.opacity=state.hurtOrigin?Math.min(1,state.hurtDirectionT*3)*.8:0;if(state.hurtOrigin){const dx=state.hurtOrigin.x-player.pos.x,dz=state.hurtOrigin.z-player.pos.z;bearing.style.transform='translate(-50%,-50%) rotate('+((Math.atan2(dx,-dz)+player.yaw)*180/Math.PI)+'deg)'}
 for(const m of flags)if(m.userData.shader)m.userData.shader.uniforms.uTime.value=state.time;
 for(const f of flames){f.group.children.forEach((m,i)=>{m.scale.set(1+Math.sin(state.time*8+i)*.2,1+Math.sin(state.time*11+i*2)*.25,1);m.rotation.y=state.time+i});}
 for(const b of beacons)if(b.lit)b.light.intensity=3.3+Math.sin(state.time*9)*.5;
 for(let i=particles.length-1;i>=0;i--){const p=particles[i];p.life-=dt;if(p.life<=0){worldRoot.remove(p.mesh);p.mesh.material.dispose();particles.splice(i,1);continue}p.mesh.position.addScaledVector(p.v,dt);p.v.multiplyScalar(Math.exp(-dt*(p.smoke?1:3)));p.v.y+=dt*(p.smoke?.22:-2);p.mesh.material.opacity=Math.min(.55,p.life/p.max*.5);p.mesh.scale.setScalar(p.size*(p.smoke?1+(p.max-p.life)*5:1));p.mesh.rotation.y+=dt}
 for(const t of targets){t.hit=Math.max(0,t.hit-dt);t.group.rotation.x=Math.sin(t.hit*22)*t.hit*.15}
 for(const p of pickups)if(!p.used){p.group.rotation.y+=dt*.5;p.group.position.y=p.baseY+.55+Math.sin(state.time*2)*.06}
 state.hitT=Math.max(0,state.hitT-dt);$('hitmark').style.opacity=state.hitT>0?1:0;$('hittext').style.opacity=state.hitT>0?1:0;
 state.damage=Math.max(0,state.damage-dt*1.8);state.flash=Math.max(0,state.flash-dt*5);state.shake=Math.max(0,state.shake-dt*2);$('damage').style.opacity=state.damage*.65+(player.hp<25?.12:0);$('flash').style.opacity=state.flash*.2;
 state.noticeT=Math.max(0,state.noticeT-dt);$('notice').style.opacity=state.noticeT>0?1:0;
 $('health').textContent=Math.ceil(player.hp);$('healthfill').style.width=player.hp+'%';$('bearing').textContent=String(Math.round(((player.yaw*-180/Math.PI)%360+360)%360)).padStart(3,'0');
 const screen=V(),next=beacons.find(b=>!b.lit),destination=next?next.pos:V(level.exit.x,groundHeight(level.exit.x,level.exit.z),level.exit.z);routeTimer-=dt;
 if(routeTimer<=0){objectiveRoute=nav.path(player.pos,destination);routeTimer=.8}
 for(const b of beacons)b.marker.style.display='none';exitMarker.style.display='none';
 const marker=next?next.marker:exitMarker,guide=objectiveRoute.length>1?objectiveRoute[0]:destination;
 screen.copy(guide).add(V(0,2.7,0)).project(camera);const visible=screen.z<1&&Math.abs(screen.x)<1.1&&Math.abs(screen.y)<1.1;
 marker.style.display=visible?'block':'none';if(visible){marker.style.left=((screen.x*.5+.5)*innerWidth)+'px';marker.style.top=((-screen.y*.5+.5)*innerHeight)+'px';marker.querySelector('small').textContent=(objectiveRoute.length>1?'沿巷道 · ':'')+Math.round(destination.distanceTo(player.pos))+' m'}
 mapTimer-=dt;if(mapTimer<=0){drawMap();mapTimer=.12}
}
function drawMap(){const canvas=$('minimap'),ctx=canvas.getContext('2d'),w=canvas.width,h=canvas.height,b=level.bounds,scale=Math.min((w-22)/(b.maxX-b.minX),(h-24)/(b.maxZ-b.minZ));
 const px=x=>(x-(b.maxX+b.minX)/2)*scale+w/2,pz=z=>(z-(b.maxZ+b.minZ)/2)*scale+h/2;
 ctx.clearRect(0,0,w,h);ctx.fillStyle='#121e24c9';ctx.fillRect(0,0,w,h);ctx.strokeStyle='#d4b47755';ctx.strokeRect(.5,.5,w-1,h-1);
 ctx.fillStyle='#d1b78227';for(const a of level.walkAreas)ctx.fillRect(px(a.minX),pz(a.minZ),(a.maxX-a.minX)*scale,(a.maxZ-a.minZ)*scale);
 if(objectiveRoute.length){ctx.beginPath();ctx.moveTo(px(player.pos.x),pz(player.pos.z));for(const p of objectiveRoute)ctx.lineTo(px(p.x),pz(p.z));ctx.strokeStyle='#e8c78799';ctx.lineWidth=1;ctx.setLineDash([2,3]);ctx.stroke();ctx.setLineDash([])}
 for(const beacon of beacons){ctx.fillStyle=beacon.lit?'#e8c787':'#bd9e6477';ctx.save();ctx.translate(px(beacon.pos.x),pz(beacon.pos.z));ctx.rotate(Math.PI/4);ctx.fillRect(-2.8,-2.8,5.6,5.6);ctx.restore()}
 ctx.fillStyle=state.lit===3?'#fbdb9a':'#dfd8bf66';ctx.fillRect(px(level.exit.x)-2.5,pz(level.exit.z)-2.5,5,5);
 ctx.save();ctx.translate(px(player.pos.x),pz(player.pos.z));ctx.rotate(-player.yaw);ctx.fillStyle='#f1ead2';ctx.beginPath();ctx.moveTo(0,-5);ctx.lineTo(3.5,4);ctx.lineTo(0,2.4);ctx.lineTo(-3.5,4);ctx.closePath();ctx.fill();ctx.restore();ctx.fillStyle='#d5be88';ctx.font='8px Georgia';ctx.fillText('N',w-13,13);
}
function resize(){const low=options.quality==='low',dpr=Math.min(devicePixelRatio,low?1:1.5);renderer.setPixelRatio(dpr);renderer.setSize(innerWidth,innerHeight);camera.aspect=weaponCamera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();weaponCamera.updateProjectionMatrix();lighting.resize(low);if(post)post.resize(innerWidth,innerHeight,dpr);lookInput.resync();input.dx=input.dy=0}
function show(id,visible){$(id).classList.toggle('hidden',!visible)}
function clearLookInput(){lockGeneration++;lockPending=false;lookInput.reset();input.locked=false;input.dragging=false;input.dx=input.dy=0}
function dragFallback(){if(state.mode!=='playing'||document.pointerLockElement===$('view'))return;clearLookInput();input.dragMode=true;show('lockHint',true);$('lockHint').textContent='兼容模式：按住右键拖拽瞄准 · 左键开火 · Esc 暂停'}
async function lock(){
 if(state.mode!=='playing'||document.pointerLockElement===$('view')||lockPending)return;
 const generation=++lockGeneration;lockPending=true;lookInput.reset();input.dx=input.dy=0;
 try{await window.DuskLook.requestLock($('view'))}
 catch{if(generation===lockGeneration)dragFallback()}
 finally{if(generation===lockGeneration)lockPending=false}
}
function applyLookMovement(delta){
 if(!delta)return;const sensitivity=.0021*options.sensitivity*mix(1,.57,weapon.ads);
 player.yaw-=delta.dx*sensitivity;player.pitch=clamp(player.pitch-delta.dy*sensitivity,-1.35,1.35);input.dx=delta.dx;input.dy=delta.dy;
}
function handleLookMove(event){
 if(state.mode!=='playing')return;
 // Read the actual lock owner, so a queued move cannot use the previous mode.
 const locked=document.pointerLockElement===$('view');
 if(locked){input.locked=true;input.dragMode=false;lookInput.setMode('locked')}
 else if(!(input.dragMode&&input.dragging))return;
 applyLookMovement(lookInput.feed(event));
 if(!locked&&lookInput.mode==='idle'){input.dragging=false;input.aim=false}
}
function resetGame(practice=false){
 clearLookInput();input.dragMode=false;
 clearProjectiles();
 state.practice=practice;state.mode='playing';state.time=0;state.kills=state.shots=state.hits=state.lit=0;state.area='';state.damage=0;state.hurtOrigin=null;state.hurtDirectionT=0;impacts.reset();
 player.pos.set(level.spawn.x,groundHeight(level.spawn.x,level.spawn.z),level.spawn.z);player.yaw=level.spawn.yaw||0;player.pitch=0;player.hp=100;player.vy=0;player.velocity.set(0,0,0);player.speed=0;input.keys.clear();input.aim=false;weapon.loaded=true;weapon.reload=0;weapon.ads=0;weapon.shotT=9;weapon.kick=weapon.kickV=weapon.cameraPitch=weapon.cameraPitchV=weapon.cameraYaw=weapon.cameraYawV=weapon.fovKick=weapon.buffer=0;routeTimer=0;objectiveRoute=[];
 for(let i=enemies.length-1;i>=0;i--){const e=enemies[i];worldRoot.remove(e.root);if(e.warning)worldRoot.remove(e.warning);for(const part of e.parts){const idx=hitMeshes.indexOf(part);if(idx>=0)hitMeshes.splice(idx,1)}e.root.traverse(m=>{if(m.isMesh&&m.geometry!==sphereGeo)m.geometry.dispose()})}enemies.length=0;populate();
 for(const b of beacons){b.lit=false;b.progress=0;b.light.intensity=0;if(b.fire){worldRoot.remove(b.fire);const i=flames.findIndex(f=>f.group===b.fire);if(i>=0)flames.splice(i,1);b.fire=null}b.marker.style.display='block'}for(const seal of $('seals').children)seal.classList.remove('lit');
 for(const p of pickups){p.used=false;p.group.visible=true}for(const p of particles){worldRoot.remove(p.mesh);p.mesh.material.dispose()}particles.length=0;
 for(const d of decals){worldRoot.remove(d);d.geometry.dispose();d.material.dispose()}decals.length=0;
 show('menu',false);show('ending',false);show('pause',false);show('hud',true);show('settings',false);gun.visible=true;
 $('view').focus({preventScroll:true});notice(practice?'靶场 · 按住右键，让准星落在红心':'守夜人，点燃三座烽火。',4);initAudio();sound('setPaused',false);lock();updateCamera(.1);
}
function pause(){if(state.mode!=='playing')return;state.mode='paused';input.aim=false;input.keys.clear();clearLookInput();weapon.buffer=0;sound('setPaused',true);show('pause',true);show('lockHint',false);if(document.pointerLockElement)document.exitPointerLock()}
function resume(){if(state.mode!=='paused')return;state.mode='playing';show('pause',false);sound('setPaused',false);lock()}
function finish(win){state.mode=win?'complete':'dead';input.keys.clear();input.aim=false;clearLookInput();if(document.pointerLockElement)document.exitPointerLock();show('ending',true);show('hud',false);$('endKicker').textContent=win?'THE DAWN WILL COME':'THE WATCH HAS ENDED';$('endTitle').textContent=win?'长夜中，仍有火光':'誓言留在了暮色里';$('endCopy').textContent=win?'三座烽火已亮起。海门之外，晨曦终将到来。':'石墙会记得你的脚步。装好火药，再试一次。';$('summary').innerHTML='<span><b>'+Math.floor(state.time/60)+':'+String(Math.floor(state.time%60)).padStart(2,'0')+'</b>守夜时长</span><span><b>'+state.kills+'</b>击倒敌人</span><span><b>'+(state.shots?Math.round(state.hits/state.shots*100):0)+'%</b>命中率</span>';if(win)bell()}
function setupInput(){
 $('start').onclick=()=>resetGame(false);$('practice').onclick=()=>resetGame(true);$('resume').onclick=resume;$('restart').onclick=()=>resetGame(false);$('again').onclick=()=>resetGame(false);
 $('backTitle').onclick=()=>{state.mode='title';show('ending',false);show('menu',true);show('hud',false);gun.visible=false};
 $('settingsOpen').onclick=()=>show('settings',true);$('pauseSettings').onclick=()=>show('settings',true);$('settingsClose').onclick=()=>show('settings',false);
 $('sens').oninput=e=>options.sensitivity=+e.target.value;$('volume').oninput=e=>{options.volume=+e.target.value;sound('setVolume',options.volume)};$('quality').onchange=e=>{options.quality=e.target.value;resize()};
 document.addEventListener('contextmenu',e=>e.preventDefault());document.addEventListener('pointerlockchange',()=>{
  const wasLocked=input.locked,locked=document.pointerLockElement===$('view');input.locked=locked;input.dragging=false;input.dx=input.dy=0;
  if(locked){input.dragMode=false;lookInput.setMode('locked');lookInput.resync();show('lockHint',false);if(state.mode!=='playing')document.exitPointerLock()}
  else{lookInput.reset();if(wasLocked)lastUnlockAt=performance.now();show('lockHint',state.mode==='playing');if(state.mode==='playing'&&wasLocked)pause()}
 });
 document.addEventListener('pointerlockerror',()=>{if(!lockPending&&state.mode==='playing'&&document.pointerLockElement!==$('view'))dragFallback()});
 // Listen to one family only; PointerEvent exposes high-rate coalesced samples.
 document.addEventListener('PointerEvent' in window?'pointermove':'mousemove',handleLookMove);
 $('view').addEventListener('mousedown',e=>{if(state.mode!=='playing')return;if(!input.locked&&!input.dragMode){lock();return}if(e.button===2){input.aim=true;if(!input.locked){input.dragging=true;lookInput.beginDrag(e)}}if(e.button===0){updateCamera(.001);shoot()}});document.addEventListener('mouseup',e=>{if(e.button===2){input.aim=false;input.dragging=false;if(lookInput.mode==='drag')lookInput.reset()}});
 document.addEventListener('keydown',e=>{if(['Space','ArrowUp','ArrowDown','Tab'].includes(e.code)&&state.mode==='playing')e.preventDefault();if(e.code==='Escape'){if(!$('settings').classList.contains('hidden'))show('settings',false);else if(state.mode==='playing')pause();else if(state.mode==='paused'&&performance.now()-lastUnlockAt>150)resume();return}if(state.mode!=='playing')return;input.keys.add(e.code);if(e.code==='KeyR')reload();if(e.code==='KeyQ'&&!e.repeat)input.aim=!input.aim});document.addEventListener('keyup',e=>input.keys.delete(e.code));
 window.addEventListener('blur',()=>{input.keys.clear();input.aim=false;clearLookInput();if(state.mode==='playing')pause()});document.addEventListener('visibilitychange',()=>{if(document.hidden){clearLookInput();if(state.mode==='playing')pause()}});window.addEventListener('resize',resize);
}

async function boot(){
 try{
  renderer=new T.WebGLRenderer({canvas:$('view'),antialias:true,powerPreference:'high-performance'});renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.03;renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;renderer.autoClear=false;
  scene=new T.Scene();camera=new T.PerspectiveCamera(74,innerWidth/innerHeight,.18,420);weaponScene=new T.Scene();weaponCamera=new T.PerspectiveCamera(56,innerWidth/innerHeight,.025,5);
  lighting=window.DuskArt.createLighting(T,scene);sun=lighting.sun;
  weaponScene.add(new T.HemisphereLight(0xccdae1,0x625849,1.1));const wl=new T.DirectionalLight(0xffe0b4,2.4);wl.position.set(-2,4,-2);weaponScene.add(wl);
  worldShotLight=new T.PointLight(0xffb46e,0,9,2);scene.add(worldShotLight);
  $('loadtext').textContent='正在展开离线石材与城墙纹理';await window.DuskArt.prepare(T,renderer);makeMaterials();window.DuskModels.materials(T,materials);environment=window.DuskArt.createEnvironment(T,scene,renderer);weaponScene.environment=scene.environment;weaponScene.environmentIntensity=.6;buildCity();populate();buildMusket();gun.visible=false;setupInput();post=window.DuskArt.createPost(T,renderer,scene,camera);resize();
  await renderer.compileAsync(scene,camera);await renderer.compileAsync(weaponScene,weaponCamera);$('loading').classList.add('hidden');lastNow=performance.now();
  if(params.has('view')){const i=clamp(+params.get('view')||0,0,level.tour.length-1),shot=level.tour[i];state.mode='tour';camera.position.fromArray(shot.pos);camera.lookAt(...shot.target);show('menu',false);const label=document.createElement('div');label.id='scene-label';label.style.cssText='position:fixed;bottom:24px;left:30px;z-index:10;letter-spacing:4px;color:#ffe4ab;font:13px serif';label.textContent=shot.name||level.areas.find(a=>shot.pos[0]>=a.minX&&shot.pos[0]<=a.maxX&&shot.pos[2]>=a.minZ&&shot.pos[2]<=a.maxZ)?.name||'暮钟城 · 重铸版';document.body.append(label)}
  if(params.has('view')&&params.has('motion'))inspectionCamera=level.tour[clamp(+params.get('view')||0,0,level.tour.length-1)];
  if(params.has('pose')){
   state.mode='tour';show('menu',false);show('hud',false);for(const e of enemies)e.root.visible=false;
   const pose=params.get('pose'),type=Object.keys(enemyKinds).find(t=>pose.startsWith(t))||'guard',dog=type==='hound',close=pose.endsWith('close'),dead=pose.endsWith('death'),stagger=pose.endsWith('stagger'),strike=pose.endsWith('strike'),actor=spawnEnemy(level.spawn.x,level.spawn.z-3.4,type);
   actor.action=close?'chase':strike?'strike':'windup';actor.actionT=close?0:attackSpecs[actor.type][actor.action]*(strike?.5:.88);
   if(stagger){actor.action='stagger';actor.stun=.48;actor.hitRegion='arm-right';actor.hitSide=1}poseEnemy(actor,0,.02);
   if(dead){actor.hitDirection.set(0,0,-1);killEnemy(actor);actor.death=.9;updateCorpse(actor,0)}
   camera.position.set(level.spawn.x+(dead?.9:close?.75:.6),dead?1.25:dog?1.15:close?1.55:1.65,actor.pos.z+(dead?2.8:close?2.2:3.6));camera.lookAt(actor.pos.x,dead?.25:dog?.5:close?1.42:1.15,actor.pos.z);camera.fov=dead?52:close?42:58;camera.updateProjectionMatrix();
  }
  if(params.has('break')){
   state.mode='tour';show('menu',false);show('hud',false);for(const e of enemies)e.root.visible=false;const p=impacts.props.find(p=>p.type==='crate'&&Math.abs(p.group.position.x+15.2)<.1);impacts.hit(p,p.centre,V(-.2,.1,-1).normalize());for(let i=0;i<6;i++)impacts.update(.035);camera.position.set(-14.6,1.1,10.4);camera.lookAt(-15.2,.52,8);camera.fov=52;camera.updateProjectionMatrix();
  }
  if(params.has('bestiary')){
   state.mode='tour';show('menu',false);show('hud',false);for(const e of enemies)e.root.visible=false;
   for(const [type,x] of [['shield',-21.1],['acolyte',-18],['captain',-14.9]]){const e=spawnEnemy(x,16,type);e.root.rotation.y=0;poseEnemy(e,0,.02)}
   camera.position.set(-18,1.75,23.5);camera.lookAt(-18,1.24,16);camera.fov=62;camera.updateProjectionMatrix();
   const label=document.createElement('div');label.style.cssText='position:fixed;bottom:26px;left:0;right:0;text-align:center;color:#f0d4a1;font:12px serif;letter-spacing:5px';label.textContent='王冠盾卫　·　烬火祭司　·　暮钟执刑官';document.body.append(label);
  }

  renderer.setAnimationLoop(frame);if(qa)setTimeout(runQA,600);
 }catch(e){fatal(e.stack||e)}
}
function frame(now){
 const raw=Math.max(.001,(now-lastNow)/1000);lastNow=now;const dt=Math.min(raw,.04);fps=smooth(fps,1/raw,2,dt);totalFrames++;
 if(state.mode==='playing'){state.time+=dt;updatePlayer(dt);if(!state.practice)campaign.update(dt,player.pos);updateEnemies(dt);updateProjectiles(dt);updateObjectives(dt);updateWeapon(dt);updateCamera(dt)}
 else if(state.mode==='title'){titleT+=dt;const c=level.titleCamera;camera.position.fromArray(c.pos);camera.position.x+=Math.sin(titleT*.1)*.45;camera.lookAt(...c.target);weapon.ads=0;state.time+=dt}
 else if(state.mode==='tour'){state.time+=dt;if(inspectionCamera){camera.position.fromArray(inspectionCamera.pos);camera.position.x+=Math.sin(state.time*.65)*.45;camera.position.z+=Math.cos(state.time*.5)*.28;camera.lookAt(...inspectionCamera.target)}}
 else if(state.mode==='complete'||state.mode==='dead'){state.time+=dt;weapon.ads=smooth(weapon.ads,0,5,dt)}
 updateAtmosphere(dt);lighting.update(camera);water.update(dt,state.time,camera,options.quality);post.render();if(state.mode!=='title'&&state.mode!=='tour'){renderer.clearDepth();renderer.render(weaponScene,weaponCamera)}
}

// Optional local regression mode. It uses the same collision, raycast, damage,
// reload and objective code as the game, then exposes results as visible text.
async function renderAudioQA(){
 const Offline=window.OfflineAudioContext||window.webkitOfflineAudioContext,offline=new Offline(2,44100*10,44100);let time=0;
 const context=new Proxy(offline,{get(target,key){if(key==='currentTime')return time;const value=target[key];return typeof value==='function'?value.bind(target):value}});
 const engine=window.DuskAudio.create({context,getVolume:()=>.7,getCamera:()=>({position:{x:0,y:1.68,z:0}})});
 engine.shot({ads:1});time=1.9;engine.reload('open');time=2.15;engine.reload('powder');time=2.65;engine.reload('rod');time=3;engine.reload('ram');time=3.3;engine.reload('ram');time=3.7;engine.reload('rod');time=4;engine.reload('cock');time=4.6;engine.shot({ads:0});
 time=1.5;engine.impact({surface:'armor'});time=4.25;engine.impact({surface:'ceramic'});time=5.8;engine.impact({surface:'woodbreak'});time=7.85;engine.impact({surface:'stone'});
 time=6.3;engine.enemyCue('guard-alert',{x:4,y:0,z:-5});time=7;engine.enemyCue('guard-windup',{x:2,y:0,z:-2});time=7.5;engine.enemyCue('guard-swing',{x:1,y:0,z:-1});time=8;engine.enemyCue('hound-alert',{x:-4,y:0,z:-4});time=8.7;engine.enemyCue('hound-windup',{x:-2,y:0,z:-2});time=9.1;engine.enemyCue('hound-swing',{x:-1,y:0,z:-1});
 time=6.0;engine.enemyCue('acolyte-windup',{x:2,y:1,z:-3});time=6.65;engine.enemyCue('acolyte-swing',{x:2,y:1,z:-3});time=9.35;engine.enemyCue('captain-rage',{x:-2,y:1,z:-3});
 const rendered=await offline.startRendering();let finite=true,peak=0;for(let ch=0;ch<2;ch++)for(const v of rendered.getChannelData(ch)){finite=finite&&Number.isFinite(v);peak=Math.max(peak,Math.abs(v))}
 const rms=(start,end)=>{let sum=0,n=0;for(let ch=0;ch<2;ch++){const data=rendered.getChannelData(ch);for(let i=Math.floor(start*44100);i<Math.floor(end*44100);i++){sum+=data[i]*data[i];n++}}return Math.sqrt(sum/n)};
 const report={finite,peak,shotRms:rms(.017,.45),tailRms:rms(1.02,1.35),ceramicRms:rms(4.25,4.5),magicRms:rms(6.0,6.25),events:engine.diagnostics().eventCounts};
 if(location.protocol.startsWith('http')){
  const samples=rendered.length,bytes=new ArrayBuffer(44+samples*4),v=new DataView(bytes),write=(offset,text)=>{for(let i=0;i<text.length;i++)v.setUint8(offset+i,text.charCodeAt(i))};write(0,'RIFF');v.setUint32(4,36+samples*4,true);write(8,'WAVEfmt ');v.setUint32(16,16,true);v.setUint16(20,1,true);v.setUint16(22,2,true);v.setUint32(24,44100,true);v.setUint32(28,44100*4,true);v.setUint16(32,4,true);v.setUint16(34,16,true);write(36,'data');v.setUint32(40,samples*4,true);
  for(let i=0;i<samples;i++)for(let ch=0;ch<2;ch++)v.setInt16(44+(i*2+ch)*2,clamp(rendered.getChannelData(ch)[i],-1,1)*32767,true);
  await fetch('/audio-demo',{method:'POST',headers:{'Content-Type':'audio/wav'},body:bytes}).catch(()=>{});
 }
 engine.dispose();return report;
}
async function runQA(){
 const checks=[];const check=(name,fn)=>{try{const detail=fn();if(!detail)throw Error('assertion failed');checks.push({name,pass:true})}catch(e){checks.push({name,pass:false,error:String(e)})}};
 state.mode='playing';state.practice=false;input.locked=true;player.pos.set(level.spawn.x,0,level.spawn.z);updateCamera(.1);
 const near=(a,b)=>Math.abs(a-b)<1e-8,packet=(dx=0,dy=0,extra={})=>({movementX:dx,movementY:dy,clientX:960,clientY:460,screenX:1000,screenY:520,pointerId:1,pointerType:'mouse',buttons:0,...extra});
 function primeLook(){lookInput.reset();lookInput.setMode('locked');lookInput.feed(packet());weapon.ads=0;weapon.cameraPitch=weapon.cameraYaw=0;state.shake=0;player.pitch=.2;player.yaw=level.spawn.yaw||0}
 check('Capture transition cannot reset the spawn camera',()=>{primeLook();lookInput.resync();const yaw=player.yaw,pitch=player.pitch;applyLookMovement(lookInput.feed(packet(-960,460)));updateCamera(.02);return near(player.yaw,yaw)&&near(player.pitch,pitch)&&near(camera.rotation.x,pitch)});
 check('Viewport-sized mouse spikes cannot snap to the pitch limit',()=>{primeLook();for(let i=0;i<10;i++)applyLookMovement(lookInput.feed(packet(2,1)));const yaw=player.yaw,pitch=player.pitch;applyLookMovement(lookInput.feed(packet(960,-460)));updateCamera(.02);return near(player.yaw,yaw)&&near(player.pitch,pitch)&&Math.abs(player.pitch)<1.3});
 check('Normal mouse motion resumes immediately after a rejected spike',()=>{primeLook();const yaw=player.yaw,pitch=player.pitch;applyLookMovement(lookInput.feed(packet(-960,460)));applyLookMovement(lookInput.feed(packet(8,-3)));updateCamera(.02);return near(player.yaw,yaw-8*.0021)&&near(camera.rotation.x,pitch+3*.0021)});
 check('Fast coalesced turn reaches the intended heading exactly once',()=>{primeLook();const yaw=player.yaw,batch=Array.from({length:60},()=>packet(24,0));applyLookMovement(lookInput.feed(packet(1440,0,{getCoalescedEvents:()=>batch})));updateCamera(.02);const actual=camera.getWorldDirection(V()),expected=V(-Math.sin(yaw-1440*.0021)*Math.cos(player.pitch),Math.sin(player.pitch),-Math.cos(yaw-1440*.0021)*Math.cos(player.pitch));return near(player.yaw,yaw-1440*.0021)&&actual.distanceTo(expected)<1e-6});
 check('Pause and recapture preserve view angles without stale deltas',()=>{primeLook();applyLookMovement(lookInput.feed(packet(70,-35)));const yaw=player.yaw,pitch=player.pitch;clearLookInput();lookInput.setMode('locked');applyLookMovement(lookInput.feed(packet(900,600)));updateCamera(.02);input.locked=true;return near(player.yaw,yaw)&&near(player.pitch,pitch)&&input.dx===0&&input.dy===0});
 lookInput.reset();player.yaw=level.spawn.yaw||0;player.pitch=0;input.locked=true;updateCamera(.02);
 check('WebGL 2 renderer',()=>renderer.getContext().getParameter(renderer.getContext().VERSION).includes('WebGL 2'));
 check('Depth precision range improved',()=>camera.near>=.15&&camera.far/camera.near<3000);
 check('Spawn is walkable',()=>canStand(level.spawn.x,level.spawn.z));
 check('Map has turns and multiple plazas',()=>level.walkAreas.length>=6&&level.areas.length>=4&&!clearWalkLine(player.pos,V(level.exit.x,0,level.exit.z)));
 check('All beacons reachable by navigation',()=>beacons.every(b=>nav.path(player.pos,b.pos).length>0));
 check('Gate is reachable by navigation',()=>nav.path(player.pos,V(level.exit.x,0,level.exit.z)).length>0);
 check('Buildings and map boundary block movement',()=>!canStand(level.bounds.minX-1,level.bounds.minZ-1));
 check('Collision stops large displacement',()=>{const p=player.pos.clone();moveBody(p,200,0);return p.x<level.bounds.maxX});
 check('Walking both grades follows the raised streets',()=>{const old=player.pos.clone();player.pos.set(level.spawn.x,0,level.spawn.z);const reached=walkTo(V(35,4,-55)),height=player.pos.y;player.pos.copy(old);return reached&&height>3.9});
 check('High-FPS jump reaches its full arc and lands on the raised market',()=>{const old={pos:player.pos.clone(),velocity:player.velocity.clone(),vy:player.vy,ground:player.ground,speed:player.speed,step:player.step,keys:[...input.keys]};try{player.pos.set(-10,2,-22);player.velocity.set(0,0,0);player.vy=0;player.ground=true;input.keys.clear();input.keys.add('Space');let peak=0,airtime=0;for(let i=0;i<120;i++){updatePlayer(1/120);peak=Math.max(peak,player.pos.y-2);if(!player.ground)airtime+=1/120}return peak>.80&&peak<.83&&airtime>.68&&airtime<.73&&player.ground&&Math.abs(player.pos.y-2)<1e-6}finally{player.pos.copy(old.pos);player.velocity.copy(old.velocity);for(const k of ['vy','ground','speed','step'])player[k]=old[k];input.keys.clear();for(const k of old.keys)input.keys.add(k)}});
 check('Uphill bullet trace hits the visible sloped paving',()=>{const hit=obstacleTrace(V(-21,4,-4),V(0,-1,0));return Math.abs((4-hit.distance)-(groundHeight(-21,-4)-.045))<.002&&hit.normal.y>.98&&hit.normal.z>.1});
 check('Covered bridge clears the street and blocks overhead shots',()=>canStand(-21,-2.8)&&obstacleDistance(V(-21,2,-2.8),V(0,1,0))>4&&obstacleDistance(V(-21,2,-2.8),V(0,1,0))<6);
 check('Wall occludes ray',()=>{const c=colliders.find(c=>c.height>4);if(!c)return false;const z=(c.minZ+c.maxZ)/2;return obstacleDistance(V(c.minX-2,1.6,z),V(1,0,0))<=2.01});
 check('All PBR surface maps mipmapped',()=>['stone','roof','paving','iron','brass'].every(k=>['map','roughnessMap','normalMap'].every(key=>{const t=materials[k][key];return t.generateMipmaps&&t.minFilter===T.LinearMipmapLinearFilter})));
 check('Target front separated from support',()=>targets.every(t=>t.mesh.userData.surfaceGap>=.01&&t.mesh.geometry.type==='CircleGeometry'&&!t.mesh.receiveShadow));
 check('Static geometry finite',()=>{let good=true;worldRoot.traverse(o=>{if(o.isMesh){for(const v of o.geometry.attributes.position.array)if(!Number.isFinite(v))good=false}});return good});
 for(const e of enemies)e.active=false;
 check('Target hit registers',()=>{const target=targets[0].mesh;worldRoot.updateMatrixWorld(true);const p=V();target.getWorldPosition(p);camera.position.set(p.x,p.y,p.z+3);camera.lookAt(p);weapon.loaded=true;weapon.reload=0;weapon.shotT=3;weapon.ads=1;const before=state.hits;shoot();return state.hits===before+1});
 check('Empty gun starts reload',()=>{weapon.loaded=false;weapon.shotT=3;weapon.reload=0;shoot();return weapon.reload>0});
 check('Reload restores one round',()=>{weapon.reload=weapon.reloadDuration-.005;updateWeapon(.02);return weapon.loaded&&weapon.reload===0});
 check('ADS sight is centred',()=>{input.aim=true;weapon.reload=0;weapon.kick=weapon.kickV=weapon.swayX=0;player.speed=0;for(let i=0;i<100;i++)updateWeapon(.02);gun.updateMatrixWorld(true);const post=V(0,.1035,-1.3).applyMatrix4(gun.matrixWorld);return Math.abs(post.x)<.001&&Math.abs(post.y)<.001});
 check('Recoil settles',()=>{input.aim=false;weapon.kick=.15;weapon.kickV=3;for(let i=0;i<150;i++)updateWeapon(.02);return Math.abs(weapon.kick)<.001});
 check('Breaking a crate clears collision and local navigation',()=>{const p=impacts.props.find(p=>p.type==='crate'&&Math.abs(p.group.position.x+15.2)<.1);if(!p)return false;camera.position.set(p.centre.x,p.centre.y,p.centre.z+3);camera.lookAt(p.centre);weapon.loaded=true;weapon.reload=0;weapon.shotT=3;weapon.ads=1;shoot();return !p.intact&&!p.group.visible&&p.collider.enabled===false&&canStand(p.centre.x,p.centre.z,.15)});
 check('Fragments stay bounded, expire and reset restores props',()=>{for(const p of impacts.props)impacts.hit(p,p.centre,V(0,0,-1));const d=impacts.diagnostics(),bounded=d.fragments<=d.capacity;for(let i=0;i<110;i++)impacts.update(.05);const clear=impacts.diagnostics().fragments===0;impacts.reset();const restored=impacts.props.every(p=>p.intact&&p.group.visible&&(!p.collider||p.collider.enabled));return bounded&&clear&&restored});
 check('Headshot defeats guard',()=>{const e=spawnEnemy(level.spawn.x,level.spawn.z,'guard');camera.position.set(e.pos.x,1.8,e.pos.z+3);camera.lookAt(e.pos.x,1.8,e.pos.z);weapon.loaded=true;weapon.shotT=3;weapon.ads=1;shoot();return !e.alive});
 check('Two body shots defeat guard',()=>{const e=spawnEnemy(level.spawn.x,level.spawn.z,'guard');camera.position.set(e.pos.x,1.2,e.pos.z+3);camera.lookAt(e.pos.x,1.2,e.pos.z);weapon.loaded=true;weapon.reload=0;weapon.shotT=3;weapon.ads=1;shoot();if(!e.alive||e.hp!==50)return false;weapon.loaded=true;weapon.shotT=3;shoot();return !e.alive});
 check('A forearm shot registers damage and stagger',()=>{const e=spawnEnemy(level.spawn.x,level.spawn.z,'guard');camera.position.set(e.pos.x+.29,1.07,e.pos.z+3);camera.lookAt(e.pos.x+.29,1.07,e.pos.z);weapon.loaded=true;weapon.reload=0;weapon.shotT=3;weapon.ads=1;shoot();const hit=e.hp===50&&e.stun>.5;e.alive=false;e.root.visible=false;return hit});
 check('Leg hit bends the correct knee and cancels an attack',()=>{const e=spawnEnemy(level.spawn.x,level.spawn.z,'guard');camera.position.set(e.pos.x+.103,.25,e.pos.z+3);camera.lookAt(e.pos.x+.103,.25,e.pos.z);weapon.loaded=true;weapon.reload=0;weapon.shotT=3;weapon.ads=1;shoot();updateEnemy(e,.1);const ok=e.hp===50&&e.hitRegion==='leg-right'&&e.rightKnee.rotation.x>.8&&e.action==='stagger'&&e.attackHit;e.alive=false;e.root.visible=false;return ok});
 check('Corpse settles on the ground with articulated limbs',()=>{const e=spawnEnemy(level.spawn.x,level.spawn.z,'guard');e.hitDirection.set(0,0,-1);killEnemy(e);for(let i=0;i<80;i++)updateEnemy(e,.02);e.root.updateMatrixWorld(true);let low=Infinity,high=-Infinity;for(const m of e.parts){corpseBox.copy(m.geometry.boundingBox).applyMatrix4(m.matrixWorld);low=Math.min(low,corpseBox.min.y);high=Math.max(high,corpseBox.max.y)}return low>=-.02&&high<1.05&&e.leftKnee.rotation.x>.5&&!e.alive});
 function testEnemy(type='guard'){state.mode='playing';state.practice=false;player.hp=100;player.hurtCooldown=0;const e=spawnEnemy(level.spawn.x,level.spawn.z,type);e.active=true;player.pos.copy(e.pos).add(V(0,0,1.65));return e}
 function advanceEnemy(e,seconds){for(let t=0;t<seconds;t+=.01){player.hurtCooldown=Math.max(0,player.hurtCooldown-.01);updateEnemy(e,.01)}}
 check('Enemy first approaches without instant contact damage',()=>{const e=testEnemy();updateEnemy(e,.02);return player.hp===100&&e.action==='windup'});
 check('Guard raises axe through shoulder and elbow',()=>{const e=testEnemy();advanceEnemy(e,.34);return player.hp===100&&e.rightArm.rotation.x>1&&e.rightForearm.rotation.x>.5&&e.axe.parent===e.rightForearm&&e.rightForearm.parent===e.rightArm});
 check('Guard strike damages once and has recovery',()=>{const e=testEnemy();advanceEnemy(e,.85);return player.hp===82&&e.damageEvents===1&&e.action==='recover'&&e.cueCounts['guard-windup']===1&&e.cueCounts['guard-swing']===1});
 check('Sidestep avoids the committed axe swing',()=>{const e=testEnemy();advanceEnemy(e,.38);player.pos.x+=3;advanceEnemy(e,.55);return player.hp===100&&e.damageEvents===0});
 check('Gun stagger cancels an attack',()=>{const e=testEnemy();advanceEnemy(e,.32);e.stun=.58;e.action='stagger';e.attackHit=true;advanceEnemy(e,.7);return player.hp===100&&e.damageEvents===0});
 check('Hound crouches before a lunging bite',()=>{const e=testEnemy('hound');advanceEnemy(e,.2);const crouched=e.pos.y<-.05&&player.hp===100;advanceEnemy(e,.55);return crouched&&e.damageEvents===1&&e.cueCounts['hound-swing']===1});
 check('Guard can attack on a raised city level',()=>{const old=player.pos.clone();player.hp=100;player.hurtCooldown=0;const e=spawnEnemy(-10,-22,'guard');e.active=true;player.pos.copy(e.pos).add(V(0,0,1.65));advanceEnemy(e,.85);const attacked=e.damageEvents===1&&player.hp===82&&e.pos.y>=2;e.alive=false;e.death=0;e.root.visible=false;player.pos.copy(old);player.hp=100;player.hurtCooldown=0;return attacked});
 function shotAt(e,point){camera.position.copy(point).add(V(0,0,2.8));camera.lookAt(point);weapon.loaded=true;weapon.reload=0;weapon.shotT=3;weapon.ads=1;worldRoot.updateMatrixWorld(true);return shoot()}
 function headPoint(e){return e.pos.clone().add(V(0,(e.type==='hound'?.75:1.78)*e.root.scale.y,0))}
 const dismiss=e=>{e.alive=false;e.death=0;e.root.visible=false;if(e.warning)e.warning.visible=false};
 // Retire earlier melee test actors before firing into the same test lane.
 for(const e of enemies)if(!e.encounterId)dismiss(e);
 check('Shield absorbs two real shots, breaks and exposes the body',()=>{const e=spawnEnemy(level.spawn.x,level.spawn.z,'shield');e.root.updateMatrixWorld(true);const point=e.shield.getWorldPosition(V());shotAt(e,point);const blocked=e.hp===150&&e.shieldHp===75;shotAt(e,point);const broken=e.shieldHp===0&&!e.shield.visible;shotAt(e,e.pos.clone().add(V(0,1.22,0)));const exposed=e.hp===75;dismiss(e);return blocked&&broken&&exposed});
 check('An intact shield still allows a headshot',()=>{const e=spawnEnemy(level.spawn.x,level.spawn.z,'shield');shotAt(e,headPoint(e));return !e.alive&&e.shieldHp===150});
 check('Leg shot interrupts a shield guard without hitting its shield',()=>{const e=spawnEnemy(level.spawn.x,level.spawn.z,'shield');shotAt(e,e.pos.clone().add(V(.103,.25,0)));updateEnemy(e,.05);const ok=e.hp===75&&e.shieldHp===150&&e.hitRegion==='leg-right'&&e.action==='stagger';dismiss(e);return ok});
 check('Acolyte telegraphs before launching a visible projectile',()=>{clearProjectiles();const e=spawnEnemy(-18,16,'acolyte');e.active=true;player.pos.set(-18,0,22);player.hp=100;player.hurtCooldown=0;updateEnemy(e,.60);const charged=e.action==='windup'&&!projectiles.length&&e.castOrb.scale.y>.14;updateEnemy(e,.46);const fired=projectiles.length===1&&e.cueCounts['acolyte-swing']===1;clearProjectiles();dismiss(e);return charged&&fired});
 check('Acolyte casting is cancelled by an actual body shot',()=>{clearProjectiles();const e=spawnEnemy(-18,16,'acolyte');e.active=true;player.pos.set(-18,0,22);updateEnemy(e,.70);shotAt(e,e.pos.clone().add(V(0,1.15,0)));updateEnemy(e,.5);const cancelled=e.hp===15&&e.action==='stagger'&&!projectiles.length;dismiss(e);return cancelled});
 check('Fireball can be dodged and only damages once on contact',()=>{clearProjectiles();const e=spawnEnemy(-18,16,'acolyte');player.pos.set(-18,0,22);player.hp=100;player.hurtCooldown=0;const target=player.pos.clone().add(V(0,1,0));launchProjectile(e,target);player.pos.x+=2.0;for(let i=0;i<60;i++)updateProjectiles(.02);const dodged=player.hp===100;clearProjectiles();player.pos.set(-18,0,22);launchProjectile(e,player.pos.clone().add(V(0,1,0)));for(let i=0;i<60;i++)updateProjectiles(.02);const struck=player.hp===87&&e.damageEvents===1;clearProjectiles();dismiss(e);player.hp=100;player.hurtCooldown=0;return dodged&&struck});
 check('A musket shot can disperse a travelling fireball',()=>{clearProjectiles();const e=spawnEnemy(-18,16,'acolyte');player.pos.set(-18,0,22);player.hp=100;player.hurtCooldown=0;const b=launchProjectile(e,player.pos.clone().add(V(0,1,0)));updateProjectiles(.08);shotAt(e,b.pos.clone());const dispersed=!b.active&&!projectiles.length&&e.hp===90;clearProjectiles();dismiss(e);return dispersed});
 check('Fireball cannot tunnel through a building into the player',()=>{clearProjectiles();const c=colliders.find(c=>!c.breakable&&c.height>8&&c.maxX-c.minX>3),z=(c.minZ+c.maxZ)/2,e=spawnEnemy(c.minX-2,z,'acolyte');e.root.rotation.y=Math.PI/2;player.pos.set(c.minX+2,groundHeight(c.minX+2,z),z);player.hp=100;player.hurtCooldown=0;const b=launchProjectile(e,player.pos.clone().add(V(0,1,0)));updateProjectiles(1);const blocked=!b.active&&player.hp===100;clearProjectiles();dismiss(e);return blocked});
 check('Boss warns before one committed swing and a sidestep avoids it',()=>{const e=testEnemy('captain');advanceEnemy(e,.4);const warned=e.warning.visible&&player.hp===100;player.pos.x+=4;advanceEnemy(e,1.1);const dodged=player.hp===100&&e.damageEvents===0;dismiss(e);return warned&&dodged});
 check('Boss survives a headshot, enrages at half health and can be defeated',()=>{const e=spawnEnemy(level.spawn.x,level.spawn.z,'captain');shotAt(e,headPoint(e));const healthy=e.hp===280&&!e.enraged;shotAt(e,headPoint(e));const raging=e.hp===140&&e.enraged&&attackFor(e).windup<attackSpecs.captain.windup;shotAt(e,headPoint(e));return healthy&&raging&&!e.alive});
 check('Uncleared encounters keep their beacon locked',()=>!campaign.canLight(0)&&!campaign.canLight(1)&&!campaign.canLight(2));
 check('Weapon recoil changes no permanent aim angle',()=>{state.mode='playing';player.pitch=.1;weapon.loaded=true;weapon.reload=0;weapon.shotT=3;weapon.ads=1;const before=player.pitch;shoot();for(let i=0;i<150;i++)updateWeapon(.02);return player.pitch===before&&Math.abs(weapon.cameraPitch)<.0001&&Math.abs(weapon.cameraYaw)<.0001});
 check('ADS smoke source follows viewmodel muzzle',()=>{weapon.ads=1;weapon.kick=weapon.kickV=weapon.swayX=0;weapon.reload=0;weapon.loaded=true;for(let i=0;i<100;i++)updateWeapon(.02);updateCamera(.02);const projected=muzzleWorldPosition().project(camera),visual=muzzle.getWorldPosition(V()).project(weaponCamera);return Math.abs(projected.x-visual.x)<1e-5&&Math.abs(projected.y-visual.y)<1e-5});
 check('Late reload click is buffered once',()=>{state.mode='playing';weapon.loaded=false;weapon.reload=weapon.reloadDuration-.1;weapon.shotT=3;const n=state.shots;shoot();updateWeapon(.12);return state.shots===n+1&&!weapon.loaded&&weapon.buffer===0});

 check('Enemy can path around a city block',()=>{const start=V(level.spawn.x,0,level.spawn.z),goal=V(level.exit.x,0,level.exit.z);const path=nav.path(start,goal);return path.length>=3&&path.every(p=>canStand(p.x,p.z,.3))});
 // Follow the same route cells and collision movement as a real playthrough.
 function walkTo(goal){const path=nav.path(player.pos,goal);if(!path.length)return false;for(const point of path){let safety=0;while(Math.hypot(point.x-player.pos.x,point.z-player.pos.z)>.12&&safety++<1600){const dx=point.x-player.pos.x,dz=point.z-player.pos.z,d=Math.hypot(dx,dz),step=Math.min(d,.12);moveBody(player.pos,dx/d*step,dz/d*step)}}return Math.hypot(player.pos.x-goal.x,player.pos.z-goal.z)<2.8}
 function clearEncounter(entry){campaign.start(entry.id);for(let safety=0;!entry.cleared&&safety<5;safety++){for(const e of entry.actors){for(let shots=0;e.alive&&shots<6;shots++)shotAt(e,headPoint(e));if(e.alive)throw Error('Encounter shot blocked: '+entry.id+'/'+e.type+' hp='+e.hp+' at '+e.pos.toArray().join(','))}campaign.update(0,player.pos);if(entry.pending!==null){const old=entry.wave;campaign.update(1,player.pos);if(entry.wave!==old)return false;campaign.update(2,player.pos)}}return entry.cleared}
 check('All encounter waves can be defeated and all three beacons lit',()=>{player.pos.set(level.spawn.x,0,level.spawn.z);state.lit=0;for(const [i,b] of beacons.entries()){if(!walkTo(b.pos))return false;campaign.update(0,player.pos);if(!clearEncounter(campaign.forBeacon(i)))return false;input.keys.add('KeyE');updateObjectives(1.3);input.keys.delete('KeyE');if(!b.lit)return false}return state.lit===3&&campaign.entries.every(e=>e.cleared)&&campaign.forBeacon(1).wave===1});
 check('Gate route completes the level',()=>{if(!walkTo(V(level.exit.x,0,level.exit.z)))return false;updateObjectives(.02);return state.mode==='complete'});
 check('Damage direction follows the attacker without changing aim',()=>{state.mode='playing';player.hp=100;player.hurtCooldown=0;const oldYaw=player.yaw;player.yaw=0;const source=player.pos.clone().add(V(0,0,-2));hurt(1,source);updateAtmosphere(0);const front=$('hurtBearing').style.transform.includes('rotate(0deg)');player.yaw=Math.PI/2;updateAtmosphere(0);const side=$('hurtBearing').style.transform.includes('rotate(90deg)');player.yaw=oldYaw;player.hp=100;player.hurtCooldown=0;state.hurtOrigin=null;return front&&side});
 check('Death ends the run',()=>{state.mode='playing';player.hp=10;player.hurtCooldown=0;hurt(20);return state.mode==='dead'});
 check('Restart clears projectiles and restores encounter waves and shields',()=>{resetGame(true);const expected=enemies.reduce((n,e)=>n+e.parts.length,0),tracked=hitMeshes.filter(m=>m.userData.enemy).length,good=!projectiles.length&&beacons.every(b=>!b.lit)&&campaign.entries.every(e=>!e.started&&!e.cleared&&e.wave===0&&e.pending===null)&&enemies.filter(e=>e.type==='shield').every(e=>e.shieldHp===150&&e.shield.visible)&&tracked===expected;state.mode='paused';input.locked=true;return good});
 check('Post chain renders without exception',()=>{updateCamera(.02);post.render();return true});
 check('Planar water renders and restores shared renderer state',()=>{const backup=camera.clone(),prior=renderer.getRenderTarget(),planes=renderer.clippingPlanes,auto=renderer.autoClear,shadows=renderer.shadowMap.autoUpdate,shot=level.tour[5];camera.position.fromArray(shot.pos);camera.lookAt(...shot.target);camera.updateMatrixWorld(true);const before=water.diagnostics().passes;water.update(.1,state.time,camera,'high');const d=water.diagnostics(),ok=d.surfaces===3&&d.passes>before&&d.active&&renderer.getRenderTarget()===prior&&renderer.clippingPlanes===planes&&renderer.autoClear===auto&&renderer.shadowMap.autoUpdate===shadows;camera.copy(backup,false);camera.updateMatrixWorld(true);return ok});
 check('Low graphics quality skips reflection passes',()=>{const before=water.diagnostics().passes;water.update(.1,state.time,camera,'low');const d=water.diagnostics();return !d.enabled&&d.passes===before});
 check('No runtime errors',()=>errors.length===0);
 let audioReport;try{audioReport=await renderAudioQA();check('Layered gun audio is finite and has headroom',()=>audioReport.finite&&audioReport.peak<.99&&audioReport.shotRms>.01);check('Material break and armour audio is rendered',()=>audioReport.ceramicRms>.00005&&audioReport.events['impact-armor']===1&&audioReport.events['impact-ceramic']===1&&audioReport.events['impact-woodbreak']===1);check('Gun report has reflections and enemy cues',()=>audioReport.tailRms>.00004&&audioReport.events['guard-windup']===1&&audioReport.events['guard-swing']===1&&audioReport.events['hound-swing']===1);check('Casting and boss rage cues render audible energy',()=>audioReport.magicRms>.0001&&audioReport.events['acolyte-windup']===1&&audioReport.events['captain-rage']===1)}catch(e){audioReport={error:String(e)};check('Audio offline rendering',()=>false)}
 const result={version:'8.1',input:lookInput.diagnostics(),water:water.diagnostics(),lighting:lighting.diagnostics(),campaign:campaign.diagnostics(),enemyTypes:Object.keys(enemyKinds),impacts:impacts.diagnostics(),audio:audioReport,passed:checks.filter(c=>c.pass).length,total:checks.length,checks,renderer:{fps:Math.round(fps),calls:renderer.info.render.calls,geometries:renderer.info.memory.geometries,textures:renderer.info.memory.textures},level:{areas:level.areas.map(a=>a.name),walkAreas:level.walkAreas.length,navCells:nav.cells.reduce((a,b)=>a+b,0),features:level.features},errors};
 const pre=document.createElement('pre');pre.id='qa-results';pre.style.cssText='position:fixed;inset:15px;z-index:1000;background:#10261fee;color:#dbf4dc;padding:24px;overflow:auto;font:13px monospace';pre.textContent=JSON.stringify(result,null,2);document.body.append(pre);
 if(location.protocol.startsWith('http'))fetch('/qa-result',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(result)}).catch(()=>{});
}
boot();
})();
