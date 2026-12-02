/* Authored, metre-scale hero meshes. No primitive mesh is used as a complete
 * hand, stock or human torso: longitudinal profiles and articulated sections
 * control silhouette, grip, cloth seams and the armour's overlapping plates.
 */
(()=>{'use strict';
function kit(ctx){
 const {T,M}=ctx,V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
 const add=(g,m,parent,p=[0,0,0],r=null)=>{const o=new T.Mesh(g,typeof m==='string'?M[m]:m);o.position.set(...p);if(r)o.rotation.set(...r);o.castShadow=o.receiveShadow=true;parent.add(o);return o};
 function loft(stations,axis='y',segments=24,power=1){
  // station = [longitudinal coordinate, half-width, half-depth, centre offset]
  const p=[],uv=[],ids=[],normal=[],rings=stations.length,N=segments+1;
  for(let j=0;j<rings;j++)for(let i=0;i<=segments;i++){
   const [s,rx,ry,offset=0]=stations[j],a=i/segments*Math.PI*2;
   const f=v=>Math.sign(v)*Math.pow(Math.abs(v),power),x=f(Math.cos(a))*rx,q=f(Math.sin(a))*ry;
   p.push(x,axis==='y'?s:q+offset,axis==='y'?q+offset:s);uv.push(i/segments,j/(rings-1));
  }
  for(let j=0;j<rings-1;j++)for(let i=0;i<segments;i++){
   const a=j*N+i,b=a+N,c=a+1,d=b+1;
   if(axis==='y')ids.push(a,b,c,c,b,d);else ids.push(a,c,b,c,d,b);
  }
  for(const end of [0,rings-1]){
   const [s,,,off=0]=stations[end],c=p.length/3;p.push(0,axis==='y'?s:off,axis==='y'?off:s);uv.push(.5,.5);
   for(let i=0;i<segments;i++){const a=end*N+i,b=a+1;if((axis==='y')===(end===0))ids.push(c,a,b);else ids.push(c,b,a)}
  }
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(ids);g.computeVertexNormals();
  const n=g.attributes.normal;for(let j=0;j<rings;j++){const a=j*N,b=a+segments,v=V(n.getX(a)+n.getX(b),n.getY(a)+n.getY(b),n.getZ(a)+n.getZ(b)).normalize();n.setXYZ(a,v.x,v.y,v.z);n.setXYZ(b,v.x,v.y,v.z)}
  return g;
 }
 const bead=(parent,p,s,m)=>{const o=add(new T.SphereGeometry(1,16,10),m,parent,p);o.scale.set(...s);return o};
 const box=(parent,p,s,m,r=null)=>add(new T.BoxGeometry(...s),m,parent,p,r);
 const curve=(parent,points,r,m,n=20)=>add(new T.TubeGeometry(new T.CatmullRomCurve3(points.map(p=>V(...p))),n,r,6,false),m,parent);
 function rod(parent,a,b,r,m,r2=r,n=16){const av=V(...a),bv=V(...b),o=add(new T.CylinderGeometry(r2,r,av.distanceTo(bv),n),m,parent,av.clone().add(bv).multiplyScalar(.5).toArray());o.quaternion.setFromUnitVectors(V(0,1,0),bv.sub(av).normalize());return o}
 function extrudeSide(parent,points,depth,x,m){const sh=new T.Shape();sh.moveTo(...points[0]);for(const p of points.slice(1))sh.lineTo(...p);sh.closePath();const g=new T.ExtrudeGeometry(sh,{depth,bevelEnabled:true,bevelThickness:.002,bevelSize:.002,bevelSegments:2,curveSegments:12});const p=g.attributes.position;for(let i=0;i<p.count;i++){const z=p.getX(i),y=p.getY(i),xx=p.getZ(i);p.setXYZ(i,x+xx,y,z)}g.computeVertexNormals();return add(g,m,parent)}
 function screw(parent,x,y,z,r=.006){rod(parent,[x-.001,y,z],[x+.002,y,z],r,'steel',r,20);box(parent,[x+.0028,y,z],[.0012,r*.27,r*1.38],'shadow',[.3,0,0])}
 function bake(group,exclude=new Set()){
  const buckets=new Map();for(const o of [...group.children])if(o.isMesh&&!exclude.has(o)){
   const key=o.material.uuid;if(!buckets.has(key))buckets.set(key,[]);buckets.get(key).push(o);
  }
  for(const list of buckets.values()){
   if(list.length<2)continue;const arrays={position:[],normal:[],uv:[]};let count=0;
   for(const o of list){o.updateMatrix();const g=(o.geometry.index?o.geometry.toNonIndexed():o.geometry.clone()).applyMatrix4(o.matrix);count+=g.attributes.position.count;for(const name of Object.keys(arrays))arrays[name].push(g.attributes[name]?.array||new Float32Array(g.attributes.position.count*(name==='uv'?2:3)));g.dispose()}
   const merged=new T.BufferGeometry();for(const [name,chunks] of Object.entries(arrays)){const n=name==='uv'?2:3,data=new Float32Array(count*n);let off=0;for(const chunk of chunks){data.set(chunk,off);off+=chunk.length}merged.setAttribute(name,new T.BufferAttribute(data,n))}
   merged.computeBoundingSphere();const m=add(merged,list[0].material,group);m.name='Baked '+(list[0].material.name||'surface');
   for(const o of list){group.remove(o);o.geometry.dispose()}
  }
 }
 return {T,M,V,add,loft,bead,box,curve,rod,extrudeSide,screw,bake};
}
function materials(T,M){
 if(M.stock)return;
 const variant=(name,source,color,roughness,metalness=0)=>{const m=M[source].clone();m.name=name;m.color.setHex(color);m.roughness=roughness;m.metalness=metalness;m.userData={};M[name]=m;return m};
 const stock=variant('stock','wood',0x6a4026,.49);stock.normalScale.set(.13,.13);
 // Figured walnut is authored in longitudinal UVs rather than world-space
 // masonry scale. Fine pores disappear through mipmaps when the gun recedes.
 const walnut=new Uint8Array(512*512*4);for(let y=0;y<512;y++)for(let x=0;x<512;x++){
  const u=x/512,v=y/512,warp=Math.sin(v*8+u*3)*.033+Math.sin(v*23-u*5)*.007,grain=Math.sin((u+warp)*2*Math.PI*48),curl=Math.sin((u*.8+Math.sin(v*5)*.035)*2*Math.PI*12),f=.86+grain*.12+curl*.09,i=(y*512+x)*4;
  walnut.set([Math.min(255,126*f),Math.min(255,79*f),Math.min(255,45*f),255],i);
 }
 const walnutMap=new T.DataTexture(walnut,512,512);walnutMap.colorSpace=T.SRGBColorSpace;walnutMap.wrapS=walnutMap.wrapT=T.RepeatWrapping;walnutMap.minFilter=T.LinearMipmapLinearFilter;walnutMap.magFilter=T.LinearFilter;walnutMap.generateMipmaps=true;walnutMap.needsUpdate=true;
 M.stock=new T.MeshPhysicalMaterial({map:walnutMap,normalMap:M.wood.normalMap,normalScale:new T.Vector2(.09,.09),roughness:.45,roughnessMap:M.wood.roughnessMap,color:0xd5b898,clearcoat:.22,clearcoatRoughness:.44});M.stock.name='Oiled figured walnut';
 variant('beam','wood',0x645542,.95);variant('glove','leather',0x3c3028,.76);variant('seam','leather',0x88735a,.94);
 variant('sleeve','darkcloth',0x28383c,.98);variant('coat','cloth',0x35433e,1);variant('coatHem','cloth',0x26332f,1);
 M.coat.map=null;M.coatHem.map=null;
 variant('steel','iron',0xc4c8bf,.62,.86);variant('gunmetal','iron',0x788081,.47,.92);variant('gold','brass',0xc8a86a,.53,.72);
 variant('wornArmor','iron',0x778480,.69,.74);variant('boot','leather',0x282c29,.88);variant('mask','bone',0xbab8a5,.83);
 M.wornArmor.map=null;M.wornArmor.color.setHex(0x82908b);M.wornArmor.metalness=.48;M.wornArmor.roughness=.64;
 // Broad mottling and a fine weave share mipmapped maps; no screen-space noise.
 const pixels=new Uint8Array(256*256*4);for(let y=0;y<256;y++)for(let x=0;x<256;x++){
  const u=x/256,v=y/256,f=.86+.065*Math.sin(u*19+Math.sin(v*13))+.04*Math.sin(v*31-u*9)+.018*Math.sin(u*201)*Math.sin(v*207),value=Math.round(255*f),i=(y*256+x)*4;pixels.set([value,value,value,255],i);
 }
 const wear=new T.DataTexture(pixels,256,256);wear.colorSpace=T.SRGBColorSpace;wear.wrapS=wear.wrapT=T.RepeatWrapping;wear.magFilter=T.LinearFilter;wear.minFilter=T.LinearMipmapLinearFilter;wear.generateMipmaps=true;wear.needsUpdate=true;
 for(const name of ['coat','coatHem','glove','boot','wornArmor','mask'])M[name].map=wear;
 M.mask.color.setHex(0xaaa18b);M.mask.metalness=.22;M.mask.roughness=.84;
 M.ember=new T.MeshBasicMaterial({color:new T.Color(0xc48b4a).multiplyScalar(1.6)});
 variant('houndHide','coatHem',0x303c38,.98);variant('houndBone','bone',0x959481,.92);M.houndBone.map=wear;
 variant('helmet','wornArmor',0x68766e,.63,.65);variant('wardRed','cloth',0x833b32,.96);variant('helmetEdge','steel',0xb4b6a3,.55,.72);
 const metalPixels=new Uint8Array(256*256*4);for(let y=0;y<256;y++)for(let x=0;x<256;x++){const u=x/256,v=y/256,value=Math.round(255*(.90+.04*Math.sin(u*17+v*5)+.03*Math.sin(v*29-u*9)));metalPixels.set([value,value,value,255],(y*256+x)*4)}
 const metalMap=new T.DataTexture(metalPixels,256,256);metalMap.colorSpace=T.SRGBColorSpace;metalMap.wrapS=metalMap.wrapT=T.RepeatWrapping;metalMap.minFilter=T.LinearMipmapLinearFilter;metalMap.magFilter=T.LinearFilter;metalMap.generateMipmaps=true;metalMap.needsUpdate=true;
 for(const name of ['wornArmor','helmet','helmetEdge']){M[name].map=metalMap;M[name].roughnessMap=null}
 variant('shieldBlue','wood',0x2d565b,.85);variant('ashRobe','coatHem',0x51424f,1);variant('ashHem','coatHem',0x302d38,1);variant('ritualGold','gold',0xb5935a,.65,.52);
 variant('captainCape','wardRed',0x6d3037,.96);M.captainCape.side=T.DoubleSide;M.cinder=new T.MeshBasicMaterial({color:new T.Color(0xff8138).multiplyScalar(2.1)});
}
function createMusket(ctx){
 const {T,M,scene}=ctx;materials(T,M);const k=kit(ctx),{add,loft,bead,box,curve,rod,extrudeSide,screw,bake}=k;
 const gun=new T.Group();gun.name='Oathkeeper / hand-authored flintlock';scene.add(gun);
 // Walnut butt, slender wrist and a tapering fore-end; widths are actual half widths.
 add(loft([[-1.30,.016,.017,-.021],[-1.20,.025,.022,-.026],[-.82,.027,.026,-.03],[-.48,.029,.032,-.037],[-.32,.032,.039,-.043],[-.20,.029,.049,-.073],[-.09,.031,.062,-.13],[.005,.042,.099,-.164],[.17,.054,.137,-.17],[.24,.055,.137,-.167]],'z',32,.78),'stock',gun);
 // A narrow raised cheekpiece gives the stock its recognizable handmade contour.
 bead(gun,[-.045,-.133,.10],[.014,.069,.13],'stock');
 extrudeSide(gun,[[.25,-.302],[.264,-.295],[.264,-.037],[.249,-.031]],.111,-.055,'gold');
 const barrel=rod(gun,[0,.044,-1.382],[0,.044,-.34],.026,'gunmetal',.033,40);barrel.name='Tapered barrel';
 rod(gun,[0,.044,-.50],[0,.044,-.24],.035,'gunmetal',.036,8);
 add(new T.RingGeometry(.019,.0265,40),'steel',gun,[0,.044,-1.385],[0,Math.PI,0]);
 const boreMat=new T.MeshStandardMaterial({color:0x0d1314,roughness:1,side:T.DoubleSide});
 rod(gun,[0,.044,-1.384],[0,.044,-1.33],.019,boreMat,.019,32);
 add(new T.CircleGeometry(.0185,32),'shadow',gun,[0,.044,-1.329],[0,Math.PI,0]);
 // Band straps follow the full barrel/fore-end cross-section, with pin heads.
 for(const z of [-.46,-.87,-1.21]){
  add(new T.TorusGeometry(.0307,.0037,8,32),'steel',gun,[0,.044,z]);
  curve(gun,[[-.029,.041,z],[-.032,-.015,z],[-.023,-.052,z],[.023,-.052,z],[.032,-.015,z],[.029,.041,z]],.0035,'steel');
  screw(gun,-.035,-.018,z,.004);
 }
 // Barrel tang, accurate open rear notch and a fine brass front blade.
 box(gun,[0,.027,-.218],[.023,.01,.17],'gunmetal',[.2,0,0]);
 for(const x of [-.018,.018])box(gun,[x,.091,-.3],[.011,.025,.025],'gunmetal');
 box(gun,[0,.075,-.3],[.047,.009,.025],'steel');box(gun,[0,.088,-1.3],[.009,.031,.017],'gold');
 // Convex lockplate, twin screws, curved cock, clamped flint and hinged frizzen.
 const plate=[[-.505,-.012],[-.465,.015],[-.312,.012],[-.234,-.003],[-.218,-.037],[-.276,-.062],[-.403,-.057],[-.495,-.043]];
 extrudeSide(gun,plate,.008,.030,'steel');extrudeSide(gun,plate,.006,-.039,'gold');
 for(const x of [-.042,.041])for(const z of [-.456,-.275])screw(gun,x,-.022,z,.007);
 const hammer=new T.Group();hammer.position.set(.045,.014,-.29);gun.add(hammer);
 curve(hammer,[[0,-.027,.014],[.012,.012,.025],[.015,.063,.005],[.007,.086,-.03]],.009,'gunmetal');
 rod(hammer,[-.006,.087,-.036],[.027,.087,-.036],.013,'gold',.013,16);
 box(hammer,[.01,.08,-.061],[.039,.016,.052],'gunmetal',[.05,0,0]);box(hammer,[.01,.111,-.058],[.043,.013,.046],'steel');
 box(hammer,[.01,.099,-.074],[.03,.013,.039],'shadow',[.14,.12,.05]);screw(hammer,.034,.094,-.032,.009);
 const pan=add(new T.SphereGeometry(1,20,10),'gold',gun,[.047,.037,-.433]);pan.scale.set(.023,.009,.027);
 curve(gun,[[.055,.04,-.465],[.058,.079,-.477],[.058,.102,-.47]],.008,'gunmetal');
 const frizzen=new T.Group();frizzen.position.set(.056,.064,-.467);gun.add(frizzen);box(frizzen,[0,.030,0],[.026,.060,.009],'steel',[-.17,0,0]);
 const panFlash=new T.Group();panFlash.position.set(.053,.05,-.435);gun.add(panFlash);const primingMat=new T.MeshBasicMaterial({color:0xffdb9c,transparent:true,opacity:.8,blending:T.AdditiveBlending,depthWrite:false,side:T.DoubleSide});
 for(let i=0;i<3;i++)add(new T.PlaneGeometry(.074,.012),primingMat,panFlash,[0,.006,0],[0,i*1.1,i*.9]);panFlash.visible=false;
 // Trigger and an oval forged guard. Its rear strap nestles into the wrist.
 curve(gun,[[0,-.091,-.29],[0,-.16,-.3],[0,-.197,-.235],[0,-.18,-.133],[0,-.117,-.13]],.006,'gold',32);
 curve(gun,[[0,-.09,-.235],[0,-.133,-.226],[0,-.151,-.247]],.004,'gunmetal',12);
 // Inlaid crest and cut scrollwork, restrained enough to read at playing distance.
 for(const side of [-1,1]){
  const x=side*.056;
  for(let j=0;j<3;j++){const z=.064+j*.025;curve(gun,[[x,-.18,z],[x+side*.001,-.151,z-.012],[x,-.125,z],[x,-.141,z+.012]],.00085,'gold',16)}
  for(let j=0;j<2;j++){const x=side*.041;curve(gun,[[x,-.021,-.40+j*.07],[x,-.005,-.384+j*.07],[x,-.018,-.365+j*.07],[x,-.035,-.38+j*.07]],.0007,'gold',16)}
 }
 // Finger meshes have a proximal knuckle, two flexing segments and a fingertip.
 function finger(parent,points,r){for(let i=0;i<points.length-1;i++){rod(parent,points[i],points[i+1],r*(1-i*.14),'glove',r*(.91-i*.13),12);bead(parent,points[i+1],[r*(1-i*.12),r*(1-i*.12),r*(1-i*.12)],'glove')} }
 function sleeve(parent,points){
  const a=points[0],b=points[1],s=rod(parent,a,b,.061,'sleeve',.083,24);
  // Four soft seam ridges instead of faceted cylinders and a floating glove ball.
  for(let j=0;j<4;j++){const t=.14+j*.19,p=a.map((v,i)=>v+(b[i]-v)*t);const ring=add(new T.TorusGeometry(.062+t*.02,.0045,6,28),'sleeve',parent,p);ring.quaternion.copy(s.quaternion);ring.rotateX(Math.PI/2)}
  const cuff=rod(parent,a,a.map((v,i)=>v+(b[i]-v)*.13),.062,'glove',.063,24);return cuff;
 }
 const right=new T.Group();right.position.set(.013,-.126,-.158);gun.add(right);
 const palm=add(loft([[-.07,.028,.024],[-.048,.037,.031],[.0,.042,.03],[.026,.035,.025]],'y',24),'glove',right);palm.rotation.z=-.32;
 sleeve(right,[[.015,-.065,.025],[.16,-.29,.31]]);
 for(let i=0;i<3;i++){const y=-.005-i*.022;finger(right,[[.035,y,-.005],[.025,y,-.046],[-.009,y,-.058],[-.027,y,-.039]],.0105)}
 finger(right,[[.03,.024,-.01],[.018,.003,-.055],[.008,-.008,-.075]],.009); // trigger finger
 finger(right,[[-.024,-.036,.018],[-.045,-.008,.005],[-.038,.025,-.022],[-.017,.031,-.031]],.014);
 const leftHand=new T.Group();leftHand.position.set(-.025,-.07,-.7);gun.add(leftHand);
 const lp=add(loft([[-.045,.029,.055],[-.02,.039,.063],[.015,.035,.057],[.035,.025,.05]],'y',24),'glove',leftHand);lp.rotation.z=-.65;
 sleeve(leftHand,[[-.043,-.045,.075],[-.26,-.31,.40]]);
 for(let i=0;i<4;i++){const z=-.061+i*.032;finger(leftHand,[[-.028,.0,z],[.014,.014,z],[.051,.034,z],[.052,.054,z-.006]],.0112-i*.00045)}
 finger(leftHand,[[-.05,-.01,.055],[-.063,.028,.066],[-.036,.056,.056],[-.017,.057,.034]],.014);
 for(const hand of [leftHand,right]){
  for(let i=0;i<3;i++)curve(hand,[[-.026,-.018,i*.018],[.002,-.028,i*.018+.003],[.026,-.015,i*.018]],.0009,'seam',8);
 }
 const ramrod=rod(gun,[0,-.071,-1.34],[0,-.071,-.32],.0034,'steel',.0034,10);ramrod.rotation.set(Math.PI/2,0,0);ramrod.position.set(0,-.075,-.85);
 // Match the existing reload animation's centred, 1.05 m rod convention.
 ramrod.geometry.dispose();ramrod.geometry=new T.CylinderGeometry(.0034,.0034,1.05,10);
 const muzzle=new T.Group();muzzle.position.set(0,.044,-1.41);gun.add(muzzle);
 const flashMat=new T.MeshBasicMaterial({color:0xffd7a0,transparent:true,opacity:.88,blending:T.AdditiveBlending,depthWrite:false,side:T.DoubleSide});
 for(let i=0;i<3;i++){const f=add(new T.ConeGeometry(.075,.52,7),flashMat,muzzle,[0,0,-.19],[-Math.PI/2,0,i*Math.PI/3]);f.castShadow=false}muzzle.visible=false;
 const flashLight=new T.PointLight(0xffb15b,0,6,2);flashLight.position.set(.1,.1,-.8);scene.add(flashLight);
 bake(right);bake(leftHand);bake(hammer);bake(muzzle);bake(gun,new Set([ramrod]));
 gun.userData.mechanism={frizzen,panFlash};gun.userData.art={profileStations:10,anatomicalHands:2,individualFingers:10,offline:true};
 return {gun,hammer,ramrod,leftHand,muzzle,flashLight};
}
function createGuard(ctx){
 const {T,M,root,part,e}=ctx;materials(T,M);const {add,loft,bead,box,curve,rod,bake}=kit(ctx);
 // 1.94 m hood / 1.8 m head centre; articulated shoulder pivots sit at 1.48 m.
 part(loft([[.83,.16,.12],[.96,.15,.10],[1.15,.18,.118],[1.40,.202,.119],[1.51,.201,.11]],'y',24),'coat',new T.Vector3());
 const cuirass=part(loft([[1.015,.167,.126],[1.06,.185,.139],[1.22,.223,.172],[1.40,.23,.153],[1.46,.20,.13]],'y',28),'wornArmor',new T.Vector3());
 add(loft([[1.47,.108,.101],[1.53,.106,.096],[1.60,.092,.089],[1.65,.088,.082]],'y',24),'coatHem',root);
 add(loft([[1.49,.118,.11],[1.525,.116,.108]],'y',24),'wornArmor',root);
 for(const side of [-1,1]){
  curve(root,[[side*.15,1.055,.107],[side*.211,1.20,.089],[side*.22,1.40,.065],[side*.16,1.455,.092]],.005,'steel',24);
  for(const yy of [1.13,1.26,1.38])bead(root,[side*.193,yy,.103],[.004,.004,.003],'gold');
 }
 // Articulated lower plates and a turned breastplate rim.
 for(const y of [1.02,1.085,1.15]){const w=.18+(y-1.02)*.1;add(loft([[y-.027,w,.138],[y+.027,w+.005,.143]],'y',24),'wornArmor',root)}
 curve(root,[[0,1.06,.148],[0,1.27,.175],[0,1.425,.141]],.006,'steel');
 rod(root,[-.19,1.25,.13],[.14,1.01,.15],.018,'leather',.018,10);
 add(loft([[.95,.183,.141],[1.01,.182,.141]],'y',28),'glove',root);box(root,[.04,.98,.148],[.075,.05,.012],'gold');
 // Separate weighted coat panels and pressed cloth folds expose two real legs.
 for(const side of [-1,1]){
  const sh=new T.Shape();sh.moveTo(side*.015,.95);sh.lineTo(side*.18,.96);sh.lineTo(side*.27,.55);sh.quadraticCurveTo(side*.17,.51,side*.035,.55);sh.closePath();
  const panel=new T.ExtrudeGeometry(sh,{depth:.035,bevelEnabled:true,bevelSize:.008,bevelThickness:.006,bevelSegments:2});add(panel,'coatHem',root,[0,0,.075]);
  curve(root,[[side*.17,.92,.11],[side*.205,.72,.127],[side*.24,.55,.122]],.003,'seam');
 }
 // A back skirt has vertical weighted cloth folds rather than a conical robe.
 const skirt=loft([[.54,.25,.14],[.66,.235,.142],[.80,.211,.146],[.92,.182,.139]],'y',40);
 const sp=skirt.attributes.position;for(let i=0;i<sp.count;i++){const x=sp.getX(i),y=sp.getY(i),z=sp.getZ(i),angle=Math.atan2(z,x),fold=Math.cos(angle*13)*.008*(1.05-y);sp.setXYZ(i,x+Math.cos(angle)*fold,y,z+Math.sin(angle)*fold)}skirt.computeVertexNormals();
 // Only the rear and side half: the open front still exposes two moving legs.
 const si=skirt.index,keep=[];for(let i=0;i<si.count;i+=3){const ids=[si.getX(i),si.getX(i+1),si.getX(i+2)];if(ids.reduce((v,id)=>v+sp.getZ(id),0)/3<.025)keep.push(...ids)}skirt.setIndex(keep);add(skirt,'coatHem',root);
 // Sallet, closed bevor and two actual sight openings. The helmet's brow and
 // nose ridge are physical thickness, with eyes recessed behind the visor.
 const head=new T.Group();head.position.y=1.70;root.add(head);e.headRig=head;
 const H=(g,m,p=[0,0,0],r=null)=>add(g,m,head,[p[0],p[1]-1.70,p[2]],r);
 const dome=new T.SphereGeometry(1,32,18,0,Math.PI*2,0,Math.PI*.53);dome.scale(.146,.174,.164);H(dome,'helmet',[0,1.765,-.018]);
 H(loft([[1.585,.111,.128,-.032],[1.645,.140,.152,-.029],[1.75,.143,.153,-.02]],'y',32),'helmet');
 const face=new T.Shape();face.moveTo(-.128,1.823);face.lineTo(.128,1.823);face.lineTo(.136,1.736);face.lineTo(.087,1.626);face.lineTo(0,1.602);face.lineTo(-.087,1.626);face.lineTo(-.136,1.736);face.closePath();
 for(const side of [-1,1]){const hole=new T.Path(),a=side<0?-.105:.012,b=side<0?-.012:.105;hole.moveTo(a,1.772);hole.lineTo(a,1.791);hole.lineTo(b,1.791);hole.lineTo(b,1.772);hole.closePath();face.holes.push(hole)}
 const visor=new T.ExtrudeGeometry(face,{depth:.015,bevelEnabled:true,bevelSize:.0025,bevelThickness:.0025,bevelSegments:2}),vp=visor.attributes.position;
 for(let i=0;i<vp.count;i++){const x=vp.getX(i);vp.setZ(i,vp.getZ(i)+.149+.028*Math.max(0,1-Math.abs(x)/.14))}visor.computeVertexNormals();H(visor,'helmet');
 for(const side of [-1,1]){
  H(new T.BoxGeometry(.083,.010,.010),'shadow',[side*.057,1.782,.164]);H(new T.BoxGeometry(.018,.004,.008),'ember',[side*.054,1.782,.170]);
  const rivet=new T.SphereGeometry(.005,12,8);H(rivet,'helmetEdge',[side*.113,1.732,.170]);
  for(let i=0;i<3;i++)H(new T.BoxGeometry(.012,.003,.005),'shadow',[side*(.047+i*.018),1.68-i*.003,.177]);
 }
 const crest=[];for(let i=0;i<=20;i++){const a=i/20*Math.PI;crest.push(new T.Vector3(0,1.765+Math.sin(a)*.179,-.018+Math.cos(a)*.168))}H(new T.TubeGeometry(new T.CatmullRomCurve3(crest),20,.004,6,false),'helmetEdge');
 bake(head);if(ctx.track)head.traverse(o=>{if(o.isMesh)ctx.track(o,true,'head','armor')});
 // A narrow, folded oxblood tabard identifies the watch without hiding armour.
 const tabard=new T.PlaneGeometry(.14,.72,6,18),tp=tabard.attributes.position;
 for(let i=0;i<tp.count;i++){const y=tp.getY(i)+1.08,x=tp.getX(i);tp.setXYZ(i,x-.045,y,.175+Math.sin((y-.7)*4)*.010+Math.cos(x*55)*.006)}tabard.computeVertexNormals();add(tabard,'wardRed',root);
 add(new T.TorusGeometry(.032,.0018,6,28),'gold',root,[-.045,1.30,.191]);curve(root,[[-.071,1.327,.191],[-.073,1.348,.191],[-.057,1.339,.191],[-.045,1.356,.191],[-.033,1.339,.191],[-.017,1.348,.191],[-.019,1.327,.191]],.0017,'gold',20);
 const spine=new T.Group();spine.position.y=1.0;root.add(spine);root.updateMatrixWorld(true);for(const o of [...root.children])if(o!==spine)spine.attach(o);e.spine=spine;
 for(const side of [-1,1]){
  const arm=new T.Group();arm.position.set(side*.257,1.445,0);root.add(arm);
  add(loft([[-.28,.059,.058],[-.22,.07,.067],[-.10,.078,.07],[.035,.086,.082]],'y',20),'coat',arm);
  const cap=new T.SphereGeometry(1,24,14,0,Math.PI*2,0,Math.PI*.58);cap.scale(.113,.103,.116);add(cap,'helmet',arm,[0,.005,0]);
  for(const y of [-.09,-.14])add(loft([[y-.025,.080,.081],[y+.025,.096,.092]],'y',24),'wornArmor',arm);
  const forearm=new T.Group();forearm.position.set(0,-.28,0);arm.add(forearm);if(side<0)e.leftForearm=forearm;else e.rightForearm=forearm;
  bead(arm,[0,-.28,0],[.062,.063,.061],'coat');rod(forearm,[0,0,0],[.018,-.21,.028],.053,'glove',.062,20);
  add(loft([[-.31,.038,.025,.036],[-.25,.045,.033,.03],[-.20,.037,.029,.028]],'y',20),'glove',forearm);
  for(let i=0;i<4;i++)rod(forearm,[side*.025,-.25,.003+i*.017],[side*.031,-.305,.005+i*.017],.009,'glove',.007,10);
  curve(forearm,[[-.035,-.23,.036],[-.05,-.26,.06],[-.02,-.286,.075]],.012,'glove');
  for(const yy of [-.10,-.17])rod(forearm,[-.056,yy,.016],[.06,yy,.016],.009,'glove',.009,12);
  const leg=new T.Group();leg.position.set(side*.103,.87,0);root.add(leg);
  add(loft([[-.46,.065,.071],[-.30,.077,.076],[-.12,.083,.095],[.025,.088,.108]],'y',20),'coatHem',leg);
  const knee=new T.Group();knee.position.y=-.43;leg.add(knee);if(side<0)e.leftKnee=knee;else e.rightKnee=knee;
  add(loft([[-.34,.058,.067,.008],[-.27,.069,.068,.005],[-.08,.073,.072,0],[-.01,.078,.075,0]],'y',20),'boot',knee);
  add(loft([[-.10,.064,.047,-.345],[.025,.074,.063,-.35],[.17,.067,.057,-.365],[.22,.046,.035,-.38]],'z',20,.7),'boot',knee);
  box(knee,[0,-.416,.07],[.14,.026,.28],'boot');
  const ks=new T.Shape();ks.moveTo(-.068,.07);ks.lineTo(.068,.07);ks.lineTo(.074,-.015);ks.lineTo(0,-.092);ks.lineTo(-.074,-.015);ks.closePath();add(new T.ExtrudeGeometry(ks,{depth:.016,bevelEnabled:true,bevelSize:.008,bevelThickness:.006,bevelSegments:2}),'helmet',knee,[0,0,.067]);
  for(const y of [-.12,-.27]){add(loft([[y-.016,.073,.074],[y+.016,.073,.074]],'y',20),'glove',knee);box(knee,[side*.074,y,.008],[.012,.03,.035],'gold')}
  e.limbs.push(arm,leg);
 }
 e.leftArm=e.limbs[0];e.leftLeg=e.limbs[1];e.rightArm=e.limbs[2];e.rightLeg=e.limbs[3];
 root.updateMatrixWorld(true);spine.attach(e.leftArm);spine.attach(e.rightArm);
 const axe=new T.Group();axe.position.set(.025,-.25,.045);e.rightForearm.add(axe);e.axe=axe;
 rod(axe,[0,-.45,0],[0,.62,0],.017,'stock',.021,14);
 for(let i=0;i<7;i++)add(new T.TorusGeometry(.021,.004,6,16),'glove',axe,[0,-.09+i*.025,0],[Math.PI/2,0,0]);
 const sh=new T.Shape();sh.moveTo(-.025,.43);sh.quadraticCurveTo(.115,.45,.208,.35);sh.quadraticCurveTo(.25,.53,.2,.71);sh.quadraticCurveTo(.08,.61,-.025,.61);sh.closePath();
 const blade=new T.ExtrudeGeometry(sh,{depth:.026,bevelEnabled:true,bevelSize:.006,bevelThickness:.005,bevelSegments:2,curveSegments:16});add(blade,'wornArmor',axe,[0,0,-.013]);
 curve(axe,[[.206,.359,-.014],[.226,.52,-.014],[.2,.7,-.014]],.004,'steel');rod(axe,[0,.53,-.03],[0,.53,.033],.034,'gunmetal',.034,16);
 for(const limb of e.limbs)bake(limb);bake(e.leftForearm);bake(e.rightForearm);bake(e.leftKnee);bake(e.rightKnee);bake(axe);bake(spine,new Set(e.parts));
 if(ctx.track)for(let i=0;i<e.limbs.length;i++)e.limbs[i].traverse(o=>{if(o.isMesh&&o.parent!==axe)ctx.track(o,false,(i%2?'leg-':'arm-')+(i<2?'left':'right'))});
 e.root.userData.art={height:1.94,humanProportions:true,individualFingers:true,elbows:true,knees:true,visor:true};
}
function createHound(ctx){
 const {T,M,root,part,e}=ctx;materials(T,M);const {add,loft,bead,box,curve,rod,bake}=kit(ctx),V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
 part(loft([[-.65,.09,.12,.48],[-.44,.19,.22,.53],[-.12,.17,.18,.58],[.25,.235,.27,.59],[.49,.18,.22,.66]],'z',28),'houndHide',V());
 part(loft([[.37,.13,.16,.70],[.52,.16,.175,.72],[.66,.145,.12,.69],[.79,.092,.069,.64],[.91,.076,.05,.635]],'z',28,.86),'houndBone',V(),true);
 part(loft([[.86,.074,.046,.635],[.935,.065,.038,.635]],'z',20),'boot',V(),true);
 for(const side of [-1,1]){
  bead(root,[side*.112,.765,.715],[.033,.011,.025],'shadow');bead(root,[side*.120,.765,.737],[.009,.004,.009],'ember');
  const ear=new T.Shape();ear.moveTo(-.055,0);ear.lineTo(.012,.16);ear.quadraticCurveTo(.062,.09,.058,0);ear.closePath();const eg=new T.ExtrudeGeometry(ear,{depth:.04,bevelEnabled:true,bevelSize:.012,bevelThickness:.008,bevelSegments:2});add(eg,'houndHide',root,[side*.145,.83,.46],[0,side*.3,side*-.38]);
  curve(root,[[side*.15,.784,.59],[side*.115,.806,.68],[side*.075,.772,.75]],.016,'houndBone',12);
  // Shallow, anatomical rib ridges and a broken mane silhouette.
  for(let i=0;i<5;i++){const z=-.32+i*.105;curve(root,[[side*.12,.72,z],[side*.20,.59,z-.014],[side*.12,.41,z+.02]],.010,'houndBone',14)}
  for(let i=0;i<6;i++){const zz=.12+i*.055;add(new T.ConeGeometry(.055,.20-i*.013,5),'houndHide',root,[side*.085,.90-i*.015,zz],[.18,0,side*.55]);}
 }
 e.jaw=new T.Group();e.jaw.position.set(0,.58,.55);root.add(e.jaw);
 add(loft([[0,.10,.04,-.012],[.20,.088,.035,-.03],[.35,.065,.025,-.025]],'z',20),'houndBone',e.jaw);
 for(const side of [-1,1])for(let i=0;i<4;i++){
  add(new T.ConeGeometry(.013,.060,7),'bone',e.jaw,[side*(.081-i*.006),.025,.08+i*.067]);
  add(new T.ConeGeometry(.014,.065,7),'bone',root,[side*(.083-i*.006),.592,.64+i*.067],[Math.PI,0,0]);
 }
 // Front knees and swept rear hocks articulate with the existing gait pivots.
 for(const side of [-1,1])for(const end of [-1,1]){
  const leg=new T.Group();leg.position.set(side*.18,.52,end*.36);root.add(leg);
  const knee=end>0?[side*.025,-.23,.065]:[side*.025,-.20,.13],ankle=end>0?[0,-.43,.025]:[0,-.42,-.025];
  rod(leg,[0,0,0],knee,.055,'houndHide',.069,16);bead(leg,knee,[.055,.055,.055],'houndHide');rod(leg,knee,ankle,.031,'houndBone',.041,14);
  bead(leg,[0,-.465,.072],[.067,.044,.115],'houndHide');for(let i=-1;i<=1;i++)rod(leg,[i*.028,-.47,.12],[i*.03,-.485,.19],.008,'bone',.002,8);
  e.limbs.push(leg);bake(leg);if(ctx.track)leg.traverse(o=>{if(o.isMesh)ctx.track(o,false,'leg-'+(side<0?'left':'right'))});
 }
 curve(root,[[0,.56,-.57],[0,.51,-.86],[.04,.30,-1.0],[.08,.27,-1.03]],.032,'houndHide',24);
 bake(e.jaw);if(ctx.track)e.jaw.traverse(o=>{if(o.isMesh)ctx.track(o,true)});bake(root,new Set(e.parts));
 e.root.userData.art={sculptedHound:true,jaw:true,limbs:4};
}
function createShieldGuard(ctx){
 createGuard(ctx);const {T,e}=ctx,{add,bead,curve,bake}=kit(ctx),shield=new T.Group();shield.position.set(.22,-.06,.29);e.leftForearm.add(shield);e.shield=shield;
 const outline=new T.Shape();outline.moveTo(-.34,.42);outline.quadraticCurveTo(0,.56,.34,.42);outline.lineTo(.30,-.13);outline.quadraticCurveTo(.22,-.36,0,-.58);outline.quadraticCurveTo(-.22,-.36,-.30,-.13);outline.closePath();
 add(new T.ExtrudeGeometry(outline,{depth:.065,bevelEnabled:true,bevelSize:.016,bevelThickness:.012,bevelSegments:2}),'shieldBlue',shield);
 curve(shield,[[-.34,.42,.075],[0,.50,.075],[.34,.42,.075],[.30,-.13,.075],[0,-.58,.075],[-.30,-.13,.075],[-.34,.42,.075]],.018,'gold',40);
 bead(shield,[0,.06,.085],[.105,.105,.055],'helmetEdge');
 curve(shield,[[-.11,.25,.085],[-.11,.34,.085],[-.04,.29,.085],[0,.39,.085],[.04,.29,.085],[.11,.34,.085],[.11,.25,.085]],.009,'gold',24);
 for(const side of [-1,1])for(const y of [-.12,.30])bead(shield,[side*.265,y,.085],[.012,.012,.008],'gold');
 bake(shield);shield.traverse(m=>{if(m.isMesh){ctx.track(m,false,'shield','armor');m.userData.shield=true}});e.root.userData.art.shield=true;
}
function createCaptain(ctx){
 createGuard(ctx);const {T,e}=ctx,{add,curve,bake}=kit(ctx);e.root.scale.set(1.25,1.22,1.25);e.axe.scale.set(1.5,1.15,1.35);
 const crown=new T.Group();e.headRig.add(crown);add(new T.TorusGeometry(.15,.017,8,32),'gold',crown,[0,.18,0],[Math.PI/2,0,0]);
 for(let i=0;i<7;i++){const a=i/7*Math.PI*2;add(new T.ConeGeometry(.027,.16,5),'gold',crown,[Math.cos(a)*.143,.25,Math.sin(a)*.143])}bake(crown);crown.traverse(m=>{if(m.isMesh)ctx.track(m,true,'head','armor')});
 const cape=new T.PlaneGeometry(.66,1.10,10,20),p=cape.attributes.position;for(let i=0;i<p.count;i++){const y=p.getY(i)+.88,x=p.getX(i);p.setXYZ(i,x*(1.15-(y-.3)*.35),y,-.18-Math.sin(x*25)*.027-(1.5-y)*.06)}cape.computeVertexNormals();
 const cloak=add(cape,'captainCape',e.spine);cloak.position.y=-1;ctx.track(cloak,false,'body','flesh');
 curve(e.spine,[[-.21,.45,.12],[0,.37,.17],[.21,.45,.12]],.012,'gold',24);e.root.userData.art.captain=true;
}
function createAcolyte(ctx){
 const {T,M,root,e,part}=ctx;materials(T,M);const {add,loft,bead,curve,rod,bake}=kit(ctx);
 const body=part(loft([[.15,.30,.21],[.40,.27,.18],[.85,.19,.14],[1.15,.20,.145],[1.43,.245,.14],[1.52,.15,.12]],'y',32),'ashRobe',new T.Vector3());
 for(const side of [-1,1])curve(root,[[side*.21,1.39,.12],[side*.15,1.0,.15],[side*.22,.45,.19],[side*.26,.18,.2]],.009,'ritualGold',28);
 const head=new T.Group();head.position.y=1.7;root.add(head);e.headRig=head;
 add(loft([[-.20,.105,.10],[0,.155,.14],[.22,.09,.10],[.32,.025,.025]],'y',32),'ashHem',head,[0,0,-.025]);
 bead(head,[0,-.04,.107],[.103,.14,.04],'shadow');const mask=new T.Shape();mask.moveTo(-.093,.10);mask.lineTo(.093,.10);mask.lineTo(.08,-.09);mask.lineTo(0,-.205);mask.lineTo(-.08,-.09);mask.closePath();add(new T.ExtrudeGeometry(mask,{depth:.025,bevelEnabled:true,bevelSize:.008,bevelThickness:.008,bevelSegments:2}),'ritualGold',head,[0,0,.118]);
 for(const side of [-1,1])bead(head,[side*.046,.018,.159],[.022,.008,.008],'cinder');bake(head);head.traverse(m=>{if(m.isMesh)ctx.track(m,true,'head','flesh')});
 const spine=new T.Group();spine.position.y=1;root.add(spine);root.updateMatrixWorld(true);for(const o of [...root.children])if(o!==spine)spine.attach(o);e.spine=spine;
 for(const side of [-1,1]){
  const arm=new T.Group();arm.position.set(side*.25,1.42,0);root.add(arm);add(loft([[-.29,.085,.085],[-.05,.105,.095],[.035,.08,.075]],'y',20),'ashRobe',arm);
  const forearm=new T.Group();forearm.position.y=-.28;arm.add(forearm);rod(forearm,[0,0,0],[0,-.24,.025],.045,'glove',.068,16);bead(forearm,[0,-.25,.025],[.048,.07,.038],'glove');
  const leg=new T.Group();leg.position.set(side*.105,.85,0);root.add(leg);rod(leg,[0,0,0],[0,-.43,0],.06,'ashHem');const knee=new T.Group();knee.position.y=-.43;leg.add(knee);rod(knee,[0,0,0],[0,-.37,.025],.048,'boot');bead(knee,[0,-.37,.08],[.07,.055,.13],'boot');
  e.limbs.push(arm,leg);if(side<0){e.leftArm=arm;e.leftForearm=forearm;e.leftLeg=leg;e.leftKnee=knee}else{e.rightArm=arm;e.rightForearm=forearm;e.rightLeg=leg;e.rightKnee=knee}
 }
 root.updateMatrixWorld(true);spine.attach(e.leftArm);spine.attach(e.rightArm);
 const staff=new T.Group();staff.position.set(0,-.23,.025);e.rightForearm.add(staff);e.axe=staff;rod(staff,[0,-.65,0],[0,1.17,0],.026,'stock',.023,16);
 for(const side of [-1,1])curve(staff,[[side*.015,.98,0],[side*.16,1.12,0],[side*.13,1.34,0],[side*.05,1.44,0]],.024,'ritualGold',20);
 e.castOrb=bead(staff,[0,1.26,0],[.087,.12,.087],'cinder');e.castOrb.castShadow=false;
 for(const limb of e.limbs)bake(limb);for(const joint of [e.leftForearm,e.rightForearm,e.leftKnee,e.rightKnee])bake(joint);bake(staff,new Set([e.castOrb]));bake(spine,new Set(e.parts));
 for(const m of spine.children)if(m.isMesh&&!m.userData.enemy)ctx.track(m,false,'body','flesh');for(const [joint,region] of [[e.leftArm,'arm-left'],[e.rightArm,'arm-right'],[e.leftLeg,'leg-left'],[e.rightLeg,'leg-right']])joint.traverse(m=>{if(m.isMesh&&!m.userData.enemy)ctx.track(m,false,region,'flesh')});
 e.root.userData.art={acolyte:true,hood:true,staff:true,elbows:true,knees:true};
}
window.DuskModels={createMusket,createGuard,createHound,createShieldGuard,createCaptain,createAcolyte,materials};
})();
