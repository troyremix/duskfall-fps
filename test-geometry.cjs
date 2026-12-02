/* Headless, renderer-independent city regression checks.
 * Run: node test-geometry.cjs
 * Uses the shipped Three.js engine and real city generation code. No browser,
 * network, canvas textures or third-party test packages are required.
 */
'use strict';
const fs=require('fs'),path=require('path'),vm=require('vm');
const cityFile=path.join(__dirname,'src','city.js');
if(!fs.existsSync(cityFile)){
 console.error('City module is not ready. Rerun after src/city.js has been written.');
 process.exit(2);
}
const checks=[],failures=[];
function check(name,test){
 try{const details=test();checks.push({name,pass:true,...(details&&typeof details==='object'?{details}:{})});}
 catch(e){checks.push({name,pass:false,error:e.message});failures.push(name);}
}
function requireThat(condition,message){if(!condition)throw Error(message);}
function load(context,file){new vm.Script(fs.readFileSync(file,'utf8'),{filename:path.basename(file)}).runInContext(context);}
try{
 // Signs and banner textures need a canvas-shaped object but their pixels do
 // not affect any geometry assertion. Drawing methods are deliberately inert.
 const document={createElement(tag){
  requireThat(tag==='canvas','Unexpected DOM dependency: '+tag);
  return {width:1,height:1,getContext(){return new Proxy({}, {get(object,key){return key in object?object[key]:(()=>{});}});}};
 }};
 const context=vm.createContext({window:{},console,performance,AbortController,document});
 load(context,path.join(__dirname,'src','three.bundle.js'));
 load(context,cityFile);
 const T=context.window.THREE,V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
 let seed=736219;
 const rnd=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
 const range=(a,b)=>a+(b-a)*rnd();
 const scene=new T.Scene(),worldRoot=new T.Group();scene.add(worldRoot);
 const materialCache=new Map(),materials=new Proxy({}, {get(_object,name){
  if(typeof name!=='string')return undefined;
  if(!materialCache.has(name))materialCache.set(name,new T.MeshStandardMaterial({name,color:0xb4a17d,roughness:.8}));
  return materialCache.get(name);
 }});
 const colliders=[],batches=new Map();
 function mesh(geo,mat,parent=worldRoot,pos=V(),rot=null,scale=null,batched=false){
  const m=new T.Mesh(geo,typeof mat==='string'?materials[mat]:mat);
  m.position.copy(pos);if(rot)m.rotation.set(...rot);if(scale)m.scale.set(...scale);
  m.castShadow=m.receiveShadow=true;
  if(batched){m.updateMatrix();const g=geo.clone().applyMatrix4(m.matrix);if(!batches.has(m.material))batches.set(m.material,[]);batches.get(m.material).push(g);geo.dispose();}
  else parent.add(m);
  return m;
 }
 function box(x,y,z,w,h,d,mat='stone',parent=worldRoot,batched=true,rot=null){return mesh(new T.BoxGeometry(w,h,d),mat,parent,V(x,y,z),rot,null,batched);}
 function cyl(x,y,z,r,h,mat='stone',parent=worldRoot,batched=true,segments=12,rTop=r){return mesh(new T.CylinderGeometry(rTop,r,h,segments),mat,parent,V(x,y,z),null,null,batched);}
 function collider(x,z,w,d,height=20){const c={minX:x-w/2,maxX:x+w/2,minZ:z-d/2,maxZ:z+d/2,height};colliders.push(c);return c;}
 function mergeBatches(){
  for(const [mat,gs] of batches){
   let count=0;for(const g of gs)count+=g.index?g.index.count:g.attributes.position.count;
   const p=new Float32Array(count*3),n=new Float32Array(count*3),uv=new Float32Array(count*2);let offset=0;
   for(const indexed of gs){const g=indexed.index?indexed.toNonIndexed():indexed;
    p.set(g.attributes.position.array,offset*3);n.set(g.attributes.normal.array,offset*3);
    if(g.attributes.uv)uv.set(g.attributes.uv.array,offset*2);
    offset+=g.attributes.position.count;if(g!==indexed)g.dispose();indexed.dispose();
   }
   const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(p,3));g.setAttribute('normal',new T.BufferAttribute(n,3));g.setAttribute('uv',new T.BufferAttribute(uv,2));
   const m=new T.Mesh(g,mat);m.castShadow=m.receiveShadow=true;worldRoot.add(m);
  }
  batches.clear();
 }
 const level=context.window.DuskCity.create({THREE:T,scene,worldRoot,materials,V,range,rnd,mesh,box,cyl,collider,mergeBatches});
 mergeBatches();scene.updateMatrixWorld(true);
 const report={meshes:0,triangles:0,instances:0,invalidInstances:0,invalidPositions:0,invalidNormals:0,degenerateTriangles:0,duplicateTriangles:0,coOrientedDuplicates:0,opposedDuplicates:0,examples:[]};
 const seenByMaterial=new Map(),a=V(),b=V(),c=V(),ab=V(),ac=V(),normal=V();
 const pointKey=(p,i)=>[p.getX(i),p.getY(i),p.getZ(i)].map(v=>Math.round(v*1e6)).join(',');
 scene.traverse(m=>{
  if(!m.isMesh||!m.geometry)return;report.meshes++;
  if(m.isInstancedMesh){report.instances+=m.count;for(const v of m.instanceMatrix.array)if(!Number.isFinite(v))report.invalidInstances++;if(m.instanceColor)for(const v of m.instanceColor.array)if(!Number.isFinite(v))report.invalidInstances++;}
  const g=m.geometry.clone().applyMatrix4(m.matrixWorld),p=g.attributes.position,n=g.attributes.normal;
  if(!p){report.invalidPositions++;return;}
  for(const v of p.array)if(!Number.isFinite(v))report.invalidPositions++;
  if(!n)report.invalidNormals++;else for(let i=0;i<n.count;i++){
   const values=[n.getX(i),n.getY(i),n.getZ(i)];
   if(values.some(v=>!Number.isFinite(v))||values.reduce((sum,v)=>sum+v*v,0)<1e-12)report.invalidNormals++;
  }
  const count=g.index?g.index.count:p.count;
  for(let offset=0;offset<count;offset+=3){
   const ix=[0,1,2].map(j=>g.index?g.index.getX(offset+j):offset+j);
   a.fromBufferAttribute(p,ix[0]);b.fromBufferAttribute(p,ix[1]);c.fromBufferAttribute(p,ix[2]);
   normal.crossVectors(ab.subVectors(b,a),ac.subVectors(c,a));report.triangles++;
   if(normal.lengthSq()<1e-18){report.degenerateTriangles++;if(report.examples.length<8)report.examples.push({issue:'zero area',material:m.material.name,triangle:offset/3});continue;}
   // Restrict exact-duplicate checks to opaque, single-material static geometry.
   // Transparent layers can intentionally overlap and are handled by their blend mode.
   if(Array.isArray(m.material)||m.material.transparent||m.isSkinnedMesh||m.isInstancedMesh)continue;
   const materialKey=m.material.uuid;
   if(!seenByMaterial.has(materialKey))seenByMaterial.set(materialKey,new Map());
   const seen=seenByMaterial.get(materialKey),key=ix.map(i=>pointKey(p,i)).sort().join('|'),prev=seen.get(key);
   if(prev){report.duplicateTriangles++;if(normal.dot(prev.normal)>0)report.coOrientedDuplicates++;else report.opposedDuplicates++;
    if(report.examples.length<8)report.examples.push({issue:'duplicate triangle',material:m.material.name,triangle:offset/3,opposed:normal.dot(prev.normal)<0,points:ix.map(i=>[p.getX(i),p.getY(i),p.getZ(i)])});
   }else seen.set(key,{normal:normal.clone()});
  }
  g.dispose();
 });
 check('Generated geometry and instance transforms are finite',()=>{requireThat(report.invalidPositions===0&&report.invalidNormals===0&&report.invalidInstances===0,JSON.stringify({invalidPositions:report.invalidPositions,invalidNormals:report.invalidNormals,invalidInstances:report.invalidInstances}));return {meshes:report.meshes,triangles:report.triangles,instances:report.instances};});
 check('Every triangle has positive area',()=>requireThat(report.degenerateTriangles===0,`${report.degenerateTriangles} zero-area triangles; ${JSON.stringify(report.examples)}`));
 check('No exact duplicate coplanar triangles within a material',()=>requireThat(report.duplicateTriangles===0,`${report.duplicateTriangles} duplicates (${report.coOrientedDuplicates} co-oriented, ${report.opposedDuplicates} opposed); ${JSON.stringify(report.examples)}`));
 check('Walk areas are finite, nonempty rectangles',()=>{
  requireThat(Array.isArray(level.walkAreas)&&level.walkAreas.length>=4,'Expected several walkable areas');
  for(const r of level.walkAreas)requireThat([r.minX,r.maxX,r.minZ,r.maxZ].every(Number.isFinite)&&r.minX<r.maxX&&r.minZ<r.maxZ,'Invalid walk area '+JSON.stringify(r));
 });
 const inside=(x,z)=>level.walkAreas.some(r=>x>=r.minX&&x<=r.maxX&&z>=r.minZ&&z<=r.maxZ);
 const open=(x,z,r=.3)=>inside(x,z)&&!colliders.some(c=>c.height>(level.elevation?level.elevation(x,z):0)&&(c.minY||0)<(level.elevation?level.elevation(x,z):0)+1.7&&x>c.minX-r&&x<c.maxX+r&&z>c.minZ-r&&z<c.maxZ+r);
 check('Spawn is inside playable space and clear of solids',()=>requireThat(level.spawn&&Number.isFinite(level.spawn.yaw)&&open(level.spawn.x,level.spawn.z),JSON.stringify(level.spawn)));
 check('Three distinct beacon locations are inside playable space',()=>{
  requireThat(Array.isArray(level.beacons)&&level.beacons.length===3,'Expected three beacons');
  const unique=new Set();for(const b of level.beacons){requireThat(open(b.x,b.z,.1),'Blocked beacon '+JSON.stringify(b));unique.add(`${b.x},${b.z}`);}requireThat(unique.size===3,'Duplicate beacon positions');
 });
 check('Exit has a valid trigger inside playable space',()=>requireThat(level.exit&&Number.isFinite(level.exit.radius)&&level.exit.radius>0&&open(level.exit.x,level.exit.z,.1),JSON.stringify(level.exit)));
 check('Enemy and pickup positions are inside playable space',()=>{
  const reinforcements=(level.encounters||[]).flatMap(e=>e.waves.flat());for(const p of [...(level.enemySpawns||[]),...(level.pickups||[]),...reinforcements])requireThat(open(p.x,p.z,p.type==='captain'?.42:.3),'Blocked actor '+JSON.stringify(p));
 });
 check('Title camera and tour coordinates are finite',()=>{
  const cameras=[level.titleCamera,...(level.tour||[])];
  for(const cam of cameras)requireThat(cam&&cam.pos.length===3&&cam.target.length===3&&[...cam.pos,...cam.target].every(Number.isFinite),'Invalid camera '+JSON.stringify(cam));
 });
 check('All beacons and exit are reachable from spawn',()=>{
  const bounds=level.bounds||{minX:Math.min(...level.walkAreas.map(r=>r.minX)),maxX:Math.max(...level.walkAreas.map(r=>r.maxX)),minZ:Math.min(...level.walkAreas.map(r=>r.minZ)),maxZ:Math.max(...level.walkAreas.map(r=>r.maxZ))};
  const cells=new Map(),key=(x,z)=>`${x},${z}`;
  for(let x=Math.floor(bounds.minX);x<=Math.ceil(bounds.maxX);x++)for(let z=Math.floor(bounds.minZ);z<=Math.ceil(bounds.maxZ);z++)if(open(x,z))cells.set(key(x,z),{x,z});
  let start=null,best=Infinity;for(const p of cells.values()){const d=Math.hypot(p.x-level.spawn.x,p.z-level.spawn.z);if(d<best){best=d;start=p;}}
  requireThat(start&&best<1.5,'No navigation cell near spawn');
  const queue=[start],reached=new Set([key(start.x,start.z)]);
  for(let i=0;i<queue.length;i++){const p=queue[i];for(const [dx,dz] of [[1,0],[-1,0],[0,1],[0,-1]]){const k=key(p.x+dx,p.z+dz);if(!reached.has(k)&&cells.has(k)){reached.add(k);queue.push(cells.get(k));}}}
  for(const b of level.beacons)requireThat(queue.some(p=>Math.hypot(p.x-b.x,p.z-b.z)<2.4),'Unreachable beacon '+b.name);
  requireThat(queue.some(p=>Math.hypot(p.x-level.exit.x,p.z-level.exit.z)<level.exit.radius),'Unreachable exit');
  return {walkableCells:cells.size,reachableCells:reached.size};
 });
 console.log(JSON.stringify({passed:checks.filter(c=>c.pass).length,total:checks.length,geometry:report,checks},null,2));
 if(failures.length)process.exitCode=1;
}catch(e){
 console.error('Geometry test could not run: '+e.message+'\n'+String(e.stack).split('\n').slice(1,4).join('\n'));
 process.exitCode=1;
}
