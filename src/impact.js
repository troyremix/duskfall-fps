/* Breakable set dressing and bounded, instanced impact fragments. Everything
 * is local to this world; reset restores geometry, collision and navigation.
 */
(()=>{'use strict';
function create({T,root,materials:M,hitMeshes,collider,range,onColliderChange=()=>{},canStand=()=>true,groundHeight=()=>0}){
 const props=[],pools={},dummy=new T.Object3D(),up=new T.Vector3(0,1,0);let serial=0,broken=0;
 const specs={wood:{cap:64,geometry:new T.BoxGeometry(1,1,1),material:M.wood},clay:{cap:40,geometry:new T.TetrahedronGeometry(1),material:new T.MeshStandardMaterial({color:0x986344,roughness:.96})},iron:{cap:12,geometry:new T.BoxGeometry(1,1,1),material:M.iron},spark:{cap:48,geometry:new T.BoxGeometry(1,1,1),material:new T.MeshBasicMaterial({color:new T.Color(0xffc679).multiplyScalar(2.5)})}};
 for(const [kind,s] of Object.entries(specs)){const mesh=new T.InstancedMesh(s.geometry,s.material,s.cap);mesh.count=0;mesh.frustumCulled=false;mesh.castShadow=kind!=='spark';mesh.receiveShadow=kind!=='spark';mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);mesh.name='Impact '+kind;root.add(mesh);pools[kind]={mesh,items:[],cap:s.cap}}
 const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
 function add(type,x,z,size=1,baseY=0){
  const group=new T.Group();group.position.set(x,baseY,z);root.add(group);const prop={id:++serial,type,group,intact:true,size,baseY,collider:null,meshes:[],centre:V(x,baseY+(type==='jar'?.18:.52)*size,z)};
  const mesh=(g,m,p=[0,0,0],r=null)=>{const o=new T.Mesh(g,typeof m==='string'?M[m]:m);o.position.set(...p);if(r)o.rotation.set(...r);o.castShadow=o.receiveShadow=true;o.userData.prop=prop;group.add(o);return o};
  const box=(p,s,m,r=null)=>mesh(new T.BoxGeometry(...s),m,p,r);
  if(type==='crate'){
   const s=size;for(let i=-2;i<=2;i++){box([i*s*.19,s*.45,s*.47],[s*.18,s*.88,s*.08],'wood');box([i*s*.19,s*.45,-s*.47],[s*.18,s*.88,s*.08],'wood');box([i*s*.19,s*.88,0],[s*.18,s*.065,s*.88],'wood')}
   for(const side of [-1,1])box([side*s*.47,s*.45,0],[s*.08,s*.88,s*.88],'wood');
   for(const yy of [.12,.76])for(const zz of [-.52,.52])box([0,s*yy,s*zz],[s*1.03,s*.055,s*.035],'iron');
   box([0,s*.45,s*.53],[s*.085,s*1.05,s*.055],'wood',[0,0,-.73]);
   prop.collider=collider(x,z,s,s,s*.93+baseY);
  }else if(type==='barrel'){
   const profile=[[0,.31],[.10,.36],[.37,.415],[.77,.42],[1.08,.34]].map(([y,r])=>new T.Vector2(r*size,y*size));mesh(new T.LatheGeometry(profile,24),'wood');
   for(const y of [.14,.86])mesh(new T.TorusGeometry((y<.2?.37:.41)*size,.024*size,7,32),'iron',[0,y*size,0],[Math.PI/2,0,0]);mesh(new T.CylinderGeometry(.33*size,.33*size,.035*size,24),'wood',[0,1.08*size,0]);
   prop.collider=collider(x,z,.84*size,.84*size,1.12*size+baseY);
  }else{
   const profile=[[.08,0],[.115,.07],[.10,.20],[.042,.26],[.037,.34]].map(([r,y])=>new T.Vector2(r*size,y*size));mesh(new T.LatheGeometry(profile,20),'roof');mesh(new T.TorusGeometry(.039*size,.009*size,6,24),'roof',[0,.34*size,0],[Math.PI/2,0,0]);
  }
  // The prop remains independently removable, while all of its planks share
  // one draw per material and one raycast mesh instead of one per board.
  const buckets=new Map();for(const o of [...group.children]){if(!buckets.has(o.material))buckets.set(o.material,[]);buckets.get(o.material).push(o)}
  for(const [material,list] of buckets){if(list.length<2)continue;let count=0;const arrays={position:[],normal:[],uv:[]};for(const o of list){o.updateMatrix();const g=(o.geometry.index?o.geometry.toNonIndexed():o.geometry.clone()).applyMatrix4(o.matrix);count+=g.attributes.position.count;for(const key of Object.keys(arrays))arrays[key].push(g.attributes[key].array);g.dispose()}
   const g=new T.BufferGeometry();for(const [key,chunks] of Object.entries(arrays)){const size=key==='uv'?2:3,data=new Float32Array(count*size);let offset=0;for(const a of chunks){data.set(a,offset);offset+=a.length}g.setAttribute(key,new T.BufferAttribute(data,size))}g.computeBoundingSphere();const merged=new T.Mesh(g,material);merged.castShadow=merged.receiveShadow=true;merged.userData.prop=prop;group.add(merged);for(const o of list){group.remove(o);o.geometry.dispose()}
  }
  prop.meshes=[...group.children];hitMeshes.push(...prop.meshes);
  if(prop.collider){prop.collider.breakable=true;prop.collider.enabled=true;prop.collider.surface='wood'}props.push(prop);return prop;
 }
 function spawn(kind,pos,velocity,scale,life=3){
  const pool=pools[kind];if(pool.items.length>=pool.cap)pool.items.shift();pool.items.push({p:pos.clone(),v:velocity.clone(),scale:V(...scale),r:V(range(0,6),range(0,6),range(0,6)),spin:V(range(-9,9),range(-9,9),range(-9,9)),age:0,life});
 }
 function burst(point,normal,surface='stone',force=1){
  const n=normal.clone().normalize(),kind=surface==='armor'?'spark':surface==='wood'?'wood':surface==='clay'?'clay':'clay',count=surface==='armor'?12:surface==='flesh'?5:8;
  for(let i=0;i<count;i++){
   const velocity=n.clone().multiplyScalar(range(.7,2.4)*force).add(V(range(-.9,.9),range(.3,1.8),range(-.9,.9))),spark=kind==='spark',s=spark?.008:range(.012,.035);
   spawn(kind,point.clone().addScaledVector(n,.012),velocity,spark?[s,range(.045,.12),s]:[s*range(.6,1.8),s,s*range(.5,1.1)],spark?range(.12,.28):range(.6,1.2));
  }
 }
 function hit(prop,point,direction){
  if(!prop||!prop.intact)return false;prop.intact=false;prop.group.visible=false;broken++;
  if(prop.collider){prop.collider.enabled=false;onColliderChange(prop.collider)}
  const ceramic=prop.type==='jar',kind=ceramic?'clay':'wood',n=ceramic?12:prop.type==='barrel'?18:14;
  for(let i=0;i<n;i++){
   const offset=V(range(-.3,.3),range(-.38,.38),range(-.3,.3)).multiplyScalar(prop.size*(ceramic?.25:1)),p=prop.centre.clone().add(offset),v=direction.clone().multiplyScalar(range(.5,1.8)).add(V(range(-1.9,1.9),range(1.2,3.0),range(-1.9,1.9))),s=prop.size;
   spawn(kind,p,v,ceramic?[range(.025,.07)*s,range(.025,.07)*s,range(.015,.05)*s]:[range(.025,.065)*s,range(.13,.40)*s,range(.025,.085)*s],range(2.5,4));
  }
  if(prop.type==='barrel')for(let i=0;i<4;i++)spawn('iron',prop.centre,V(range(-1,1),range(1,2.3),range(-1,1)),[.012,.24,.025],3);
  return true;
 }
 function update(dt){
  dt=Math.min(.05,Math.max(0,dt));for(const [kind,pool] of Object.entries(pools)){
   const items=pool.items;for(let i=items.length-1;i>=0;i--){const p=items[i];p.age+=dt;if(p.age>=p.life){items.splice(i,1);continue}
    const ox=p.p.x,oz=p.p.z;p.v.y-=dt*(kind==='spark'?5.5:9.8);p.p.addScaledVector(p.v,dt);p.r.addScaledVector(p.spin,dt);
    if(!canStand(p.p.x,p.p.z,Math.min(.035,p.scale.length()*.15),Math.max(0,p.p.y-.03))){p.p.x=ox;p.p.z=oz;p.v.x*=-.30;p.v.z*=-.30}
    const bottom=groundHeight(p.p.x,p.p.z)+(kind==='spark'?.006:Math.min(.06,p.scale.length()*.18));if(p.p.y<bottom){p.p.y=bottom;if(p.v.y<-.35)p.v.y*=-.28;else p.v.y=0;p.v.x*=Math.exp(-dt*8);p.v.z*=Math.exp(-dt*8);p.spin.multiplyScalar(Math.exp(-dt*8))}
   }
   pool.mesh.count=items.length;for(let i=0;i<items.length;i++){const p=items[i],fade=Math.min(1,(p.life-p.age)/.28);dummy.position.copy(p.p);dummy.rotation.set(p.r.x,p.r.y,p.r.z);if(kind==='spark'&&p.v.lengthSq()>.001)dummy.quaternion.setFromUnitVectors(up,p.v.clone().normalize());dummy.scale.copy(p.scale).multiplyScalar(fade);dummy.updateMatrix();pool.mesh.setMatrixAt(i,dummy.matrix)}pool.mesh.instanceMatrix.needsUpdate=true;
  }
 }
 function reset(){for(const p of props){p.intact=true;p.group.visible=true;if(p.collider){p.collider.enabled=true;onColliderChange(p.collider)}}for(const pool of Object.values(pools)){pool.items.length=0;pool.mesh.count=0}broken=0}
 return {add,hit,burst,update,reset,props,diagnostics(){return {props:props.length,broken,fragments:Object.values(pools).reduce((n,p)=>n+p.items.length,0),capacity:Object.values(pools).reduce((n,p)=>n+p.cap,0)}}};
}
window.DuskImpact={create};
})();
