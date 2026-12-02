/* DUSKFALL II — a city of courtyards, shortcuts, framed views and sea light.
 * Geometry is authored in metres. Decorative facades have deliberate depth
 * separation; portal walls are one solid polygon, rather than overlapping slabs.
 */
(()=>{'use strict';
window.DuskCity={create(ctx){
 const {THREE:T,scene,worldRoot,materials:M,V,range,rnd,mesh,box,cyl,collider:rawCollider}=ctx;
 const P=Math.PI,root=worldRoot,animated=[];let lift=0,placementDepth=0;
 // Scenery, actors, navigation and bullets share these continuous street grades.
 const elevation=(x,z)=>z>=3?0:z>-11?(3-z)/7:z>=-34?2:z>-42?2+(-34-z)/4:4;
 function at(height,fn){const before=lift;lift=height;placementDepth++;try{return fn()}finally{placementDepth--;lift=before}}
 function grounded(fn,locate=args=>[args[0],args[1]]){return function(...args){if(placementDepth)return fn(...args);const [x,z]=locate(args);return at(elevation(x,z),()=>fn(...args))}}
 function collider(x,z,w,d,height=20){return rawCollider(x,z,w,d,height+lift)}
 const mat=name=>M[name]||M.plaster;
 const B=(x,y,z,w,h,d,m='stone',rot=null)=>box(x,y+lift,z,w,h,d,typeof m==='string'?mat(m):m,root,true,rot);
 const C=(x,y,z,r,h,m='stone',n=20,rt=r)=>cyl(x,y+lift,z,r,h,typeof m==='string'?mat(m):m,root,true,n,rt);
 const G=(g,m,x=0,y=0,z=0,rot=null,s=null,batch=true)=>mesh(g,typeof m==='string'?mat(m):m,root,V(x,y+lift,z),rot,s,batch);
 function waterSurface(g,x,y,z,radius,ripple=.012,reflect=true){const m=G(g,M.water,x,y,z,[-P/2,0,0],null,false);if(ctx.water)ctx.water.add(m,{x,y:y+lift,z,radius,ripple,reflect});return m}
 function clothMotion(m,height=3){
  const time={value:0};animated.push(time);m.onBeforeCompile=shader=>{shader.uniforms.uClothTime=time;shader.uniforms.uClothHeight={value:height};shader.vertexShader='uniform float uClothTime,uClothHeight;\n'+shader.vertexShader;shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
   float fabricPin=clamp(.5-position.y/uClothHeight,0.0,1.0);
   transformed.z+=(sin(position.x*3.0+position.y*2.0+uClothTime*1.4)*.045+sin(uClothTime*.7+position.y)*.025)*fabricPin;
  `)};m.customProgramCacheKey=()=> 'dusk-moving-cloth-v5';
 }
 const shadows=new T.MeshStandardMaterial({color:0x293b3c,roughness:1,metalness:0});
 const windowDark=new T.MeshStandardMaterial({color:0x233337,roughness:.72,metalness:.12});
 const lanternGlass=new T.MeshStandardMaterial({color:0xe8ca8f,emissive:0xae7432,emissiveIntensity:.32,transparent:true,opacity:.25,roughness:.4,depthWrite:false,side:T.DoubleSide});
 const leafMats=[0x354c37,0x435941,0x5a6847,0x79805a].map(color=>new T.MeshStandardMaterial({color,roughness:1}));
 const pale=M.ivory||M.trim,rose=M.plasterRose||M.plaster,ochre=M.ochre||M.plaster;
 const roofVariants=[M.roof,...[0xc18b6f,0x9c5e4b,0xb27a65].map(color=>{const m=M.roof.clone();m.color.setHex(color);m.userData={...M.roof.userData};m.onBeforeCompile=M.roof.onBeforeCompile;m.customProgramCacheKey=M.roof.customProgramCacheKey;return m})];
 const flowerMats=[0xc5b9dd,0xe0ba96,0xb4b5ce].map(color=>new T.MeshStandardMaterial({color,roughness:1}));
 const produceMats=[0xa65b37,0xbfa15c,0x7a8e50,0x8a4940].map(color=>new T.MeshStandardMaterial({color,roughness:.75}));
 const clothMats=[0x7d3335,0xa27653,0x75867d].map(color=>new T.MeshStandardMaterial({color,roughness:1,side:T.DoubleSide}));
 const roundedCache=new Map();
 function rounded(w,h,d,b=.05){
  const key=[w,h,d,b].join(',');if(roundedCache.has(key))return roundedCache.get(key).clone();
  b=Math.min(b,w/5,h/5,d/5);const s=new T.Shape(),x=w/2-b,y=h/2-b;s.moveTo(-x,-y);s.lineTo(x,-y);s.lineTo(x,y);s.lineTo(-x,y);s.closePath();
  const g=new T.ExtrudeGeometry(s,{depth:d-2*b,steps:1,bevelEnabled:true,bevelSegments:1,bevelSize:b,bevelThickness:b,curveSegments:1});g.translate(0,0,-d/2+b);roundedCache.set(key,g);return g.clone();
 }
 function RB(x,y,z,w,h,d,m='stone',b=.04,rot=null){return G(rounded(w,h,d,b),m,x,y,z,rot)}
 function line(a,b,r=.025,m='iron',segments=6){const start=V(...a),end=V(...b),g=new T.CylinderGeometry(r,r,start.distanceTo(end),segments);g.applyQuaternion(new T.Quaternion().setFromUnitVectors(V(0,1,0),end.clone().sub(start).normalize()));return G(g,m,...start.add(end).multiplyScalar(.5).toArray())}
 function sphere(x,y,z,r,m,s=null,detail=1){return G(new T.IcosahedronGeometry(r,detail),m,x,y,z,null,s)}
 function ridgeRoof(x,y,z,w,d,rise,variant=0){
  const sh=new T.Shape();sh.moveTo(-w/2,0);sh.lineTo(w/2,0);sh.lineTo(0,rise);sh.closePath();const g=new T.ExtrudeGeometry(sh,{depth:d,bevelEnabled:true,bevelSize:.035,bevelThickness:.035,bevelSegments:1});g.translate(0,0,-d/2);
  G(g,roofVariants[variant%roofVariants.length],x,y,z);RB(x,y-.10,z,w+.08,.17,d+.08,'wood');
  // A continuous curved ridge and stone finials break the perfect prism silhouette.
  const ridge=new T.CylinderGeometry(.10,.10,d+.16,12,1,false,P/2,P);G(ridge,'roof',x,y+rise+.025,z,[P/2,0,0]);
  for(const zz of [-d/2,d/2])sphere(x,y+rise+.12,z+zz,.12,pale,null,1);
 }
 function localWindow(x,y,z,w=1.0,h=1.65,style=0,side=0,recessed=false){
  // Front normal is +Z; side=+/-1 turns it to an east/west facade.
  const rot=side?side*P/2:0,c=Math.cos(rot),s=Math.sin(rot),p=(a,b,d)=>[x+c*a+s*d,y+b,z-s*a+c*d];
  const bx=(a,b,d,ww,hh,dd,m)=>B(...p(a,b,d),ww,hh,dd,m,[0,rot,0]);
  const inset=recessed?-.32:.055,frame=recessed?-.13:.135;
  bx(0,0,inset,w,h,recessed?.025:.11,windowDark);
  // Actual reveal surfaces run back into the cut wall, lit independently of glass.
  if(recessed){for(const sign of [-1,1])bx(sign*(w/2-.022),0,-.16,.032,h-.04,.30,pale);bx(0,h/2-.024,-.16,w-.04,.032,.30,pale)}
  bx(-w/2-.085,0,.075,.12,h+.23,.18,pale);bx(w/2+.085,0,.075,.12,h+.23,.18,pale);
  bx(0,h/2+.09,.075,w+.3,.14,.18,pale);bx(0,-h/2-.11,.14,w+.42,.17,.38,pale);
  if(style===0){bx(0,0,frame,.037,h-.04,.053,'beam');bx(0,-.08,frame,w-.04,.037,.053,'beam');}
  if(style===1){for(const sign of [-1,1]){const xx=sign*(w/2+.28);bx(xx,0,.12,.34,h,.075,'beam');for(let i=-1;i<=1;i++)bx(xx+i*.097,0,.163,.008,h-.06,.01,'shadow');for(const yy of [-h*.3,h*.3])bx(xx,yy,.173,.32,.035,.027,'iron')}}
  if(style===2){for(let i=-1;i<=1;i++)bx(i*w/3,0,frame,.025,h-.04,.04,'iron');bx(0,h*.17,frame,w-.04,.025,.04,'iron')}
 }
 function herbPot(x,z,s=.8){
  const prof=[[0,.20],[.09,.25],[.43,.31],[.51,.34],[.57,.34]].map(([y,r])=>new T.Vector2(r*s,y*s));G(new T.LatheGeometry(prof,20),M.roof,x,0,z);C(x,.52*s,z,.29*s,.022,'beam',20);
  for(let i=0;i<14;i++){const a=i*2.399,r=range(.02,.18)*s,h=range(.24,.55)*s,xx=x+Math.cos(a)*r,zz=z+Math.sin(a)*r;line([xx,.54*s,zz],[xx+Math.cos(a)*.1*s,.54*s+h,zz+Math.sin(a)*.1*s],.009*s,leafMats[1],6);for(let j=0;j<3;j++){const t=(j+1)/3;G(new T.IcosahedronGeometry(1,1),leafMats[(i+j)%3],xx+Math.cos(a)*.1*s*t,.54*s+h*t,zz+Math.sin(a)*.1*s*t,[0,a,.2],[.045*s,.08*s,.04*s])}}
 }
 function shopFront(x,z,w,side,label,colour=0){
  const rot=side*P/2,c=Math.cos(rot),s=Math.sin(rot),p=(a,b,d)=>[x+c*a+s*d,b,z-s*a+c*d],rb=(a,b,d,ww,hh,dd,m)=>RB(...p(a,b,d),ww,hh,dd,m,.012,[0,rot,0]);
  rb(0,1.4,-.30,w-.04,2.78,.045,shadows);for(const sx of [-1,1])rb(sx*(w/2+.09),1.48,.075,.14,2.96,.19,'beam');rb(0,2.92,.08,w+.32,.18,.2,'beam');
  for(const yy of [.48,1.42,2.11])rb(0,yy,-.1,w-.05,.075,.36,'beam');
  rb(0,1.02,.66,w+.17,.12,1.30,'beam');for(const sx of [-1,1])rb(sx*(w/2-.12),.5,.65,.14,.98,1.1,'beam');
  for(let i=0;i<14;i++){
   const xx=range(-w*.4,w*.4),d=i<7?-.12:range(.30,1.12),y=i<7?(i%2?1.49:2.18):1.10;
   if(i%3===0){const pt=p(xx,y-.025,d);if(ctx.props&&i>=7)ctx.props.add('jar',pt[0],pt[2],1,pt[1]+lift);else G(new T.LatheGeometry([[.085,0],[.11,.08],[.09,.23],[.035,.27],[.035,.36]].map(v=>new T.Vector2(...v)),12),produceMats[(i+colour)%4],...pt,[0,rot,0]);}
   else sphere(...p(xx,y+.07,d),.09,produceMats[(i+colour)%4],[1,.8,1],1);
  }
  // Curved canvas roof, a pinned hanging valance and slim iron brackets.
  const canopy=new T.PlaneGeometry(w+.6,1.75,14,10),a=canopy.attributes.position;
  for(let i=0;i<a.count;i++){const xx=a.getX(i),v=a.getY(i)+.875;a.setXYZ(i,xx,3.06-v*.19+.06*Math.cos(xx*4),v)}canopy.computeVertexNormals();canopy.rotateY(rot);canopy.translate(x,0,z);G(canopy,clothMats[colour%3]);
  const valanceMat=clothMats[colour%3].clone();clothMotion(valanceMat,.27);const valance=new T.PlaneGeometry(w+.6,.27,18,4),vp=valance.attributes.position;
  for(let i=0;i<vp.count;i++)if(vp.getY(i)<-.12)vp.setY(i,-.12+Math.sin(vp.getX(i)*15)*.024);G(valance,valanceMat,...p(0,2.60,1.75),[0,rot,0],null,false);
  for(const sx of [-1,1]){line(p(sx*(w/2+.17),2.65,.05),p(sx*(w/2+.17),2.75,1.72),.025,'iron',8);line(p(sx*(w/2+.17),2.2,.07),p(sx*(w/2+.17),2.75,1.5),.024,'iron',8)}
  sign(...p(0,3.34,.10),label,'THE CROWN QUARTER',rot);
  const cp=p(0,0,.66);collider(cp[0],cp[2],side%2?1.30:w+.17,side%2?w+.17:1.30,1.1);
  const pp=p(w/2+.48,0,.45);herbPot(pp[0],pp[2],.8);
 }
 function portal(x,z,width,height,span,top,depth=1.1,m='stone',rot=0,hero=false,solid=true){
  const r=width/2,spring=height-r,outline=new T.Shape();
  outline.moveTo(-span/2,0);outline.lineTo(-r,0);outline.lineTo(-r,spring);outline.absarc(0,spring,r,P,0,true);outline.lineTo(r,0);outline.lineTo(span/2,0);outline.lineTo(span/2,top);outline.lineTo(-span/2,top);outline.closePath();
  if(hero){const hole=new T.Path();hole.moveTo(-.45,8.89);hole.lineTo(-.45,10.01);hole.lineTo(.45,10.01);hole.lineTo(.45,8.89);hole.closePath();outline.holes.push(hole)}
  const g=new T.ExtrudeGeometry(outline,{depth,bevelEnabled:false,curveSegments:24});g.translate(0,0,-depth/2);G(g,m,x,0,z,[0,rot,0]);
  const to=(xx,yy,zz)=>[x+Math.cos(rot)*xx+Math.sin(rot)*zz,yy,z-Math.sin(rot)*xx+Math.cos(rot)*zz];
  if(hero)localWindow(...to(0,9.45,depth/2),.9,1.12,0,0,true);
  // Voussoirs are separated by mortar gaps, and stand proud of the wall by 12 cm.
  const n=Math.max(13,Math.ceil(width*2.4)),th=.43;
  for(let i=0;i<n;i++){const a=i/n*P+.008,b=(i+1)/n*P-.008,s=new T.Shape();s.moveTo(Math.cos(a)*r,Math.sin(a)*r+spring);s.absarc(0,spring,r,a,b,false);s.lineTo(Math.cos(b)*(r+th),Math.sin(b)*(r+th)+spring);s.absarc(0,spring,r+th,b,a,true);s.closePath();const sg=new T.ExtrudeGeometry(s,{depth:.2,bevelEnabled:true,bevelSegments:1,bevelSize:.012,bevelThickness:.012});G(sg,i%4===0?pale:'trim',...to(0,0,depth/2+.025),[0,rot,0])}
  for(const sign of [-1,1])for(let yy=.23;yy<spring;yy+=.47)RB(...to(sign*(r+.22),yy,depth/2+.13),.43,.44,.22,pale,.02,[0,rot,0]);
  RB(...to(0,top+.13,0),span+.4,.25,depth+.4,pale,.04,[0,rot,0]);
  // Collider piers are axis-aligned for the two cardinal portal orientations.
  const pier=(span-width)/2;if(solid){if(Math.abs(Math.sin(rot))<.1){collider(x-width/2-pier/2,z,pier,depth);collider(x+width/2+pier/2,z,pier,depth)}else{collider(x,z-width/2-pier/2,depth,pier);collider(x,z+width/2+pier/2,depth,pier)}}
 }
 function house(x,z,w,d,h,variant=0,face=0,solid=true){
  const body=[M.plaster,rose,ochre,M.stone][variant%4];if(solid)collider(x,z,w,d,h);
  if(lift>.02)B(x,-lift/2,z,w,lift,d,'rubble');
  const wallDepth=.36,facades=[{x,z:z+d/2,width:w,side:0},{x:x+w/2,z,width:d,side:1},{x,z:z-d/2,width:w,side:2},{x:x-w/2,z,width:d,side:-1}];
  for(const f of facades){
   const wall=new T.Shape(),W=f.width;wall.moveTo(-W/2,0);wall.lineTo(W/2,0);wall.lineTo(W/2,h);wall.lineTo(-W/2,h);wall.closePath();
   const openings=[];for(let yy=3.8;yy+1.5<h;yy+=2.8)for(let xx=-W/2+1.4;xx<W/2-.9;xx+=2.7){const worldZ=f.z-Math.sin(f.side*P/2)*xx,bridgeAbutment=((x===-35&&z===-3.75&&f.side===1)||(x===-6&&z===-3.5&&f.side===-1))&&Math.abs(worldZ+2.8)<2.3&&yy+lift>6.0&&yy+lift<11.5;if(!bridgeAbutment)openings.push({xx,yy,w:.84,h:1.54})}
   if(f.side===0)openings.push({xx:0,yy:1.2,w:1.12,h:2.4,door:true});
   if(x===-34&&z===-28&&f.side===1){openings.push({xx:-8,yy:1.4,w:2.35,h:2.8,shop:'THE SPICE ROAD',colour:1},{xx:6,yy:1.4,w:2.35,h:2.8,shop:'COPPER & SALT',colour:2})}
   if(x===8&&z===-18&&f.side===-1)openings.push({xx:0,yy:1.4,w:2.35,h:2.8,shop:'THE GREEN BOTTLE',colour:2});
   if(x===13&&z===-39&&f.side===-1)openings.push({xx:.5,yy:1.4,w:2.35,h:2.8,shop:'THE OATHBINDER',colour:0});
   // Ground doors reach the floor: leave a 1 cm threshold so the hole remains
   // topologically closed and cannot generate a self-touching shape triangulation.
   for(const a of openings){const hole=new T.Path(),bottom=Math.max(.01,a.yy-a.h/2);hole.moveTo(a.xx-a.w/2,bottom);hole.lineTo(a.xx-a.w/2,a.yy+a.h/2);hole.lineTo(a.xx+a.w/2,a.yy+a.h/2);hole.lineTo(a.xx+a.w/2,bottom);hole.closePath();wall.holes.push(hole)}
   const g=new T.ExtrudeGeometry(wall,{depth:wallDepth,bevelEnabled:false,curveSegments:1});g.translate(0,0,-wallDepth);const rot=f.side*P/2;G(g,body,f.x,0,f.z,[0,rot,0]);
   const loc=(a,b,c)=>[f.x+Math.cos(rot)*a+Math.sin(rot)*c,b,f.z-Math.sin(rot)*a+Math.cos(rot)*c];
   for(const a of openings){if(a.shop){const pt=loc(a.xx,0,0);shopFront(pt[0],pt[2],a.w,f.side,a.shop,a.colour)}else if(!a.door)localWindow(...loc(a.xx,a.yy,0),a.w,a.h,(variant+Math.floor(a.yy))%3,f.side,true);else{
    RB(...loc(0,1.21,-.21),1.08,2.36,.07,'beam',.012,[0,rot,0]);
    for(const sx of [-.66,.66])RB(...loc(sx,1.3,.075),.16,2.6,.22,'stone',.025,[0,rot,0]);RB(...loc(0,2.62,.075),1.50,.17,.22,'stone',.025,[0,rot,0]);
    for(const yy of [.7,1.8])B(...loc(0,yy,-.158),1.03,.05,.026,'iron',[0,rot,0]);
   }}
   // Water runoff, cornice shadows, floor bands and quoins give scale to walls.
   RB(...loc(0,.30,.045),W-.12,.60,.14,'rubble',.025,[0,rot,0]);
   for(let yy=1.0;yy<h-.8;yy+=.63)for(const sx of [-1,1])RB(...loc(sx*(W/2-.14),yy,.035),.27,.30,.105,'stone',.014,[0,rot,0]);
   if(variant%3!==0)for(let yy=5.0;yy<h-.8;yy+=3.05)RB(...loc(0,yy,.07),W-.12,.12,.19,variant===2?'beam':'stone',.015,[0,rot,0]);
   for(let xx=-W/2+.6;xx<W/2;xx+=.8){RB(...loc(xx,h-.28,.16),.13,.28,.3,variant===2?'beam':pale,.018,[0,rot,0]);}
  }
  RB(x,h-.02,z,w+.38,.22,d+.38,'stone',.03);RB(x,h+.15,z,w+.65,.14,d+.65,pale,.025);ridgeRoof(x,h+.35,z,w+.95,d+.9,2.1+(variant%3)*.4,variant);
  C(x+w*.28,h+1.6,z-.6,.28,2.5,'rubble',4);RB(x+w*.28,h+2.88,z-.6,.78,.18,.78,'stone');
  if(variant%3===1){const sign=x<0?1:-1,bx=x+sign*(w/2+.5);RB(bx,3.6,z,1.3,.18,2.8,'stone');for(const zz of [-1.3,1.3])RB(bx,4.0,z+zz,1.3,.10,.08,'iron',.01);RB(bx+sign*.6,4.0,z,.08,.10,2.6,'iron',.01);for(let zz=-1.2;zz<1.3;zz+=.3)B(bx+sign*.6,3.9,z+zz,.035,.7,.035,'iron');}
 }
 function tower(x,z,r,h,cap=true){
  C(x,h/2,z,r,h,'stone',32);C(x,.4,z,r+.25,.8,'stone',32);C(x,h-.4,z,r+.16,.36,'trim',32);
  if(cap){C(x,h+.10,z,r+.3,.6,pale,32);G(new T.ConeGeometry(r+.65,4.8,32),M.roof,x,h+2.8,z);C(x,h+5.5,z,.035,1.15,'brass',8);sphere(x,h+6.1,z,.10,'brass');}
  else{C(x,h+.1,z,r+.3,.6,pale,32);for(let i=0;i<16;i++){const a=i/16*2*P;RB(x+Math.cos(a)*r,h+.8,z+Math.sin(a)*r,.58,.9,.58,pale,.05)}}
  for(let yy=4;yy<h-1;yy+=4){localWindow(x,yy,z+r+.06,.48,1.2,2);localWindow(x+r+.06,yy,z,.48,1.2,2,1)}
 }
 function cypress(x,z,h=7){
  C(x,h*.26,z,.14,h*.52,'beam',14,.075);
  // One connected, tapered crown. Low-amplitude radial and vertical ripples
  // suggest foliage without exposing stacked primitives or thin, shimmering leaves.
  const radial=20,rings=14,p=[],uv=[],colors=[],indices=[],phase=x*.37+z*.19,bottom=.8,top=h*1.05;
  const low=new T.Color(0x21382f),high=new T.Color(0x64794e),color=new T.Color();
  for(let j=0;j<rings;j++){
   const t=(j+.5)/rings,yy=bottom+(top-bottom)*t,shape=Math.pow(Math.sin(Math.PI*t),.57)*(1-.45*t),r=.96*shape;
   const cx=Math.sin(t*3.7+phase)*.075*Math.sin(Math.PI*t),cz=Math.sin(t*4.3+phase*.7)*.055*Math.sin(Math.PI*t);
   for(let i=0;i<=radial;i++){
    const a=i/radial*2*Math.PI,ripple=1+.05*Math.sin(a*3+t*5+phase)+.028*Math.cos(a*5-t*7+phase*.3);
    p.push(cx+Math.cos(a)*r*ripple*.64,yy,cz+Math.sin(a)*r*ripple*.58);uv.push(i/radial,t);
    const light=.12+.56*t+.05*Math.sin(a*2+t*6+phase);color.copy(low).lerp(high,light);colors.push(color.r,color.g,color.b);
   }
  }
  for(let j=0;j<rings-1;j++)for(let i=0;i<radial;i++){const a=j*(radial+1)+i,b=a+radial+1;indices.push(a,b,a+1,a+1,b,b+1)}
  const bottomIndex=p.length/3;p.push(0,bottom,0);uv.push(.5,0);colors.push(low.r,low.g,low.b);
  const topIndex=p.length/3;p.push(0,top+.10,0);uv.push(.5,1);colors.push(high.r,high.g,high.b);
  for(let i=0;i<radial;i++){indices.push(bottomIndex,i,i+1);const a=(rings-1)*(radial+1)+i;indices.push(topIndex,a+1,a)}
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('normal',new T.Float32BufferAttribute(new Float32Array(p.length),3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setAttribute('color',new T.Float32BufferAttribute(colors,3));g.setIndex(indices);g.computeVertexNormals();
  const normals=g.attributes.normal;for(let j=0;j<rings;j++){const a=j*(radial+1),b=a+radial,n=V(normals.getX(a)+normals.getX(b),normals.getY(a)+normals.getY(b),normals.getZ(a)+normals.getZ(b)).normalize();normals.setXYZ(a,n.x,n.y,n.z);normals.setXYZ(b,n.x,n.y,n.z)}
  if(!cypress.material)cypress.material=new T.MeshStandardMaterial({color:0xffffff,vertexColors:true,roughness:1});
  G(g,cypress.material,x,0,z);
  // Opaque branch sprays make a broken, leafy outline at three spatial scales.
  // The crown stays continuous; no alpha cards or distant alpha-test sparkle.
  const sprig=new T.BufferGeometry(),sprigP=[],sprigUV=[],tri=(a,b,c)=>{for(const p of [a,b,c]){sprigP.push(...p);sprigUV.push(p[0]*2+.5,p[1]*2+.5)}};
  for(let k=0;k<13;k++){
   const a=k*2.399,by=-.21+k*.027,len=.11+.055*Math.sin((k+1)/14*P),ax=Math.cos(a),az=Math.sin(a),width=.022;
   const base=[0,by,0],tip=[ax*len,by+.19,az*len],l=[ax*len*.5-az*width,by+.085,az*len*.5+ax*width],r=[ax*len*.5+az*width,by+.085,az*len*.5-ax*width],up=[ax*len*.5,by+.107,az*len*.5],down=[ax*len*.5,by+.079,az*len*.5];
   tri(base,l,up);tri(l,tip,up);tri(tip,r,up);tri(r,base,up);tri(l,base,down);tri(tip,l,down);tri(r,tip,down);tri(base,r,down);
  }
  sprig.setAttribute('position',new T.Float32BufferAttribute(sprigP,3));sprig.setAttribute('uv',new T.Float32BufferAttribute(sprigUV,2));sprig.setAttribute('color',new T.Float32BufferAttribute(new Float32Array(sprigP.length).fill(1),3));sprig.computeVertexNormals();
  const sprays=new T.InstancedMesh(sprig,cypress.material,24*14),transform=new T.Object3D();sprays.position.set(x,lift,z);sprays.castShadow=sprays.receiveShadow=true;let instance=0;
  for(let j=0;j<24;j++){
   const t=(j+.65)/24,yy=bottom+(top-bottom)*t,r=.92*Math.pow(Math.sin(P*t),.6)*(1-.45*t);
   for(let i=0;i<14;i++){
    const a=i/14*2*P+j*1.73+phase,rr=r*(.83+range(-.1,.12)),col=color.copy(low).lerp(high,.24+t*.40+range(-.1,.1)),scale=.75+.40*(1-t);
    transform.position.set(Math.cos(a)*rr,yy+range(-.07,.07),Math.sin(a)*rr*.88);transform.rotation.set(Math.cos(a)*.16,a,Math.sin(a)*.16);transform.scale.setScalar(scale);transform.updateMatrix();sprays.setMatrixAt(instance,transform.matrix);sprays.setColorAt(instance,col);instance++;
   }
  }
  sprays.instanceMatrix.needsUpdate=true;sprays.instanceColor.needsUpdate=true;sprays.computeBoundingSphere();root.add(sprays);
  C(x,.17,z,.64,.34,'stone',16);collider(x,z,1.15,1.15,1);
 }
 function planter(x,z,w=1.1){RB(x,.26,z,w,.52,.65,'stone',.055);for(const dz of [-.33,.33])RB(x,.55,z+dz,w+.1,.13,.10,pale,.018);for(const dx of [-w/2,w/2])RB(x+dx,.55,z,.10,.13,.56,pale,.018);RB(x,.57,z,w-.16,.025,.45,'wood',.01);for(let i=0;i<8;i++){const xx=x+range(-w*.35,w*.35),zz=z+range(-.17,.17),h=range(.18,.45);line([xx,.6,zz],[xx,.6+h,zz],.014,leafMats[1],5);sphere(xx,.6+h,zz,.09,flowerMats[i%3],[1,.6,1],0)}}
 function bench(x,z,rot=0){const c=Math.cos(rot),s=Math.sin(rot),p=(a,b,d)=>[x+c*a+s*d,b,z-s*a+c*d];for(const xx of [-.8,.8]){RB(...p(xx,.34,0),.16,.65,.65,'stone',.025,[0,rot,0]);line(p(xx,.65,.22),p(xx,1.16,.3),.035,'iron')}
  for(const zz of [-.22,0,.22])RB(...p(0,.71,zz),2.0,.12,.17,'wood',.025,[0,rot,0]);RB(...p(0,1.08,.28),2,.18,.08,'wood',.02,[0,rot,0]);}
 function lamp(x,z,h=3.4){C(x,h/2,z,.045,h,'iron',8);C(x,.12,z,.17,.24,'iron',12);const g=new T.CylinderGeometry(.24,.18,.55,6);G(g,lanternGlass,x,h+.12,z,null,null,false);G(new T.SphereGeometry(.10,8,6),'glow',x,h+.12,z);G(new T.ConeGeometry(.35,.28,6),'iron',x,h+.52,z);for(let i=0;i<6;i++){const a=i/6*2*P;line([x+Math.cos(a)*.22,h-.15,z+Math.sin(a)*.22],[x+Math.cos(a)*.22,h+.4,z+Math.sin(a)*.22],.025,'iron')}
 }
 function sign(x,y,z,text,sub,rot=0){
  const c=document.createElement('canvas');c.width=512;c.height=192;const k=c.getContext('2d');k.fillStyle='#334347';k.fillRect(0,0,512,192);k.strokeStyle='#bda776';k.lineWidth=4;k.strokeRect(12,12,488,168);k.fillStyle='#e0c99a';k.textAlign='center';k.font='30px Georgia';k.fillText(text,256,84);k.font='17px Georgia';k.fillText(sub,256,128);const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4;
  const m=new T.MeshStandardMaterial({map:tex,roughness:1});const plane=G(new T.PlaneGeometry(2.5,.94),m,x,y,z,[0,rot,0],null,false);plane.castShadow=false;plane.receiveShadow=false;
 }
 function banner(x,y,z,w=1.1,h=3,rot=0){
  const c=document.createElement('canvas');c.width=128;c.height=256;const k=c.getContext('2d');k.fillStyle='#763337';k.fillRect(0,0,128,256);k.strokeStyle='#bda16a';k.lineWidth=5;k.strokeRect(11,0,106,240);k.strokeStyle='#d9bc7f';k.lineWidth=6;k.beginPath();k.arc(64,100,26,0,2*P);k.stroke();k.beginPath();k.moveTo(45,82);k.lineTo(45,69);k.lineTo(57,81);k.lineTo(64,65);k.lineTo(71,81);k.lineTo(83,69);k.lineTo(83,82);k.closePath();k.stroke();const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;const m=new T.MeshStandardMaterial({map:t,side:T.DoubleSide,roughness:1});
  clothMotion(m,h);const g=new T.PlaneGeometry(w,h,8,16),p=g.attributes.position;for(let i=0;i<p.count;i++)p.setZ(i,Math.sin(p.getY(i)*2+p.getX(i)*3)*.07*(.5-p.getY(i)/h));g.computeVertexNormals();const b=G(g,m,x,y,z,[0,rot,0],null,false);b.castShadow=false;line([x-w*.6*Math.cos(rot),y+h/2+.05,z+w*.6*Math.sin(rot)],[x+w*.6*Math.cos(rot),y+h/2+.05,z-w*.6*Math.sin(rot)],.025,'iron');
 }
 function awning(x,z,w=4,d=2.5,rot=0,color=0){
  const c=Math.cos(rot),s=Math.sin(rot),p=(a,b,dd)=>[x+c*a+s*dd,b,z-s*a+c*dd];
  for(const xx of [-w/2,w/2])line(p(xx,0,d/2),p(xx,2.7,d/2),.045,'wood');
  const g=new T.PlaneGeometry(w,d,12,8),a=g.attributes.position;for(let i=0;i<a.count;i++){const xx=a.getX(i),zz=a.getY(i);a.setXYZ(i,xx,2.8+.24*Math.cos(xx/w*P)-zz*.11,zz)}g.computeVertexNormals();g.rotateY(rot);g.translate(x,0,z);G(g,clothMats[color%3]);
  RB(...p(0,1.0,0),w*.9,.13,d*.72,'wood',.025,[0,rot,0]);for(let j=0;j<8;j++){const xx=range(-w*.38,w*.38),zz=range(-d*.25,d*.25);sphere(...p(xx,1.16,zz),range(.09,.15),produceMats[(j+color)%4],null,1)}
  for(const xx of [-w*.35,w*.35])RB(...p(xx,.5,0),.13,.95,d*.65,'wood',.02,[0,rot,0]);collider(x,z,w*.9,d*.75,1.1);
 }
 function barrel(x,z){if(ctx.props)return ctx.props.add('barrel',x,z,1,lift);const prof=[[0,.34],[.10,.39],[.42,.45],[.84,.44],[1.12,.35]].map(([y,r])=>new T.Vector2(r,y));G(new T.LatheGeometry(prof,16),'wood',x,0,z);for(const y of [.14,.85])G(new T.TorusGeometry(y<.2?.405:.45,.027,5,24),'iron',x,y,z,[P/2,0,0]);C(x,1.12,z,.34,.04,'wood',16);collider(x,z,.85,.85,1.2)}
 function crate(x,z,s=1){if(ctx.props)return ctx.props.add('crate',x,z,s,lift);RB(x,s*.45,z,s,s*.9,s,'wood',.035);for(const yy of [.12,.75])RB(x,s*yy,z,s+.04,s*.07,s+.04,'iron',.01);line([x-s*.43,.1,z+s*.51],[x+s*.43,s*.8,z+s*.51],.04,'wood');collider(x,z,s,s,1.0)}
 function fountain(x,z){
  // Open bowl: no coincident solid disk/water surfaces.
  C(x,.12,z,3.1,.24,pale,48);const ring=new T.Shape();ring.absarc(0,0,2.8,0,2*P,false);const hole=new T.Path();hole.absarc(0,0,2.35,0,2*P,true);ring.holes.push(hole);const basin=new T.ExtrudeGeometry(ring,{depth:.6,bevelEnabled:true,bevelSize:.07,bevelThickness:.07,bevelSegments:2,curveSegments:36});basin.rotateX(-P/2);G(basin,'stone',x,.28,z);
  waterSurface(new T.CircleGeometry(2.31,48),x,.52,z,2.31,.04);
  C(x,1.05,z,.24,1.4,'stone',20);C(x,1.63,z,.65,.16,pale,32);C(x,2.05,z,.14,.85,'stone',16);G(new T.SphereGeometry(.35,16,8,0,2*P,0,P*.65),'copper',x,2.55,z);
  const jet=new T.MeshStandardMaterial({color:0xadc5b7,transparent:true,opacity:.4,roughness:.2,depthWrite:false});for(let i=0;i<8;i++){const a=i/8*2*P,pts=[];for(let j=0;j<=12;j++){const t=j/12;pts.push(V(x+Math.cos(a)*t*1.55,.6+Math.sin(t*P)*1.4+t*.14,z+Math.sin(a)*t*1.55))}G(new T.TubeGeometry(new T.CatmullRomCurve3(pts),12,.013,4,false),jet)}
  collider(x,z,5.75,5.75,1.1);for(const [xx,zz] of [[-4,0],[4,0]])planter(x+xx,z+zz,1.2);
 }
 function gateWall(x,z){
  portal(x,z,8.4,8.3,20,12.2,2.1,'stone');
  for(const sx of [-1,1]){tower(x+sx*12.3,z-1,3.8,19,true);collider(x+sx*12.3,z-1,7.6,7.6);banner(x+sx*6,8.2,z+1.2,1.3,4)}
  RB(x,12.6,z,21,.5,2.7,pale,.05);for(let i=-4;i<=4;i++){RB(x+i*2.2,13.3,z,1.1,1.05,2.1,'stone',.05)}
  sign(x,10.8,z+1.17,'PORTA DEL MARE','THE SEA GATE');
  // Raised portcullis leaves a five-metre opening below its iron teeth.
  for(let xx=-3.75;xx<=3.8;xx+=.47){B(x+xx,6.7,z+.15,.055,3.2,.065,'iron');G(new T.ConeGeometry(.075,.27,4),'iron',x+xx,4.98,z+.15,[P,0,0]);}
  for(const yy of [5.25,6.35,7.45])RB(x,yy,z+.15,7.8,.09,.10,'iron',.01);
  // Heavy oak leaves swing into the forecourt, with individually forged straps.
  for(const side of [-1,1]){
   const angle=side*1.13,hinge=[x+side*4.13,z+1.12],to=(u,y,d=0)=>[hinge[0]-side*Math.cos(angle)*u+Math.sin(angle)*d,y,hinge[1]+Math.sin(Math.abs(angle))*u+Math.cos(angle)*d];
   for(let i=0;i<8;i++)RB(...to(.22+i*.45,2.15),.43,4.25,.15,'beam',.018,[0,angle,0]);
   for(const yy of [.65,1.9,3.3]){const a=to(.1,yy,.11),b=to(3.65,yy,.11);line(a,b,.037,'iron',8);for(let i=0;i<6;i++)sphere(...to(.25+i*.62,yy,.17),.036,'iron',null,1)}
   line(to(.18,.35,.12),to(3.6,3.78,.12),.045,'iron',8);
   const centre=to(1.9,0);collider(centre[0],centre[2],Math.cos(angle)*3.9+.18,Math.sin(Math.abs(angle))*3.9+.18,4.3);
  }
  function effigy(xx,zz){
   if(!effigy.material){effigy.material=new T.MeshStandardMaterial({color:0xb5b29e,roughness:.94,normalMap:M.stone.normalMap,normalScale:new T.Vector2(.15,.15)})}
   const stone=effigy.material;RB(xx,.30,zz,1.85,.6,1.85,'stone',.04);RB(xx,1.04,zz,1.22,.86,1.22,stone,.04);RB(xx,1.49,zz,1.4,.15,1.4,stone,.025);
   const profile=[[1.57,.42],[1.70,.39],[2.1,.30],[2.6,.35],[2.99,.42],[3.13,.20]].map(([y,r])=>new T.Vector2(r,y)),g=new T.LatheGeometry(profile,32),p=g.attributes.position;
   for(let i=0;i<p.count;i++){const a=Math.atan2(p.getZ(i),p.getX(i)),f=1+Math.cos(a*10)*.07*(3.2-p.getY(i));p.setXYZ(i,p.getX(i)*f,p.getY(i),p.getZ(i)*f*.78)}g.computeVertexNormals();G(g,stone,xx,0,zz);
   G(new T.SphereGeometry(1,24,16),stone,xx,3.34,zz,null,[.205,.255,.20]);
   for(const side of [-1,1])curve([[xx+side*.35,2.99,zz],[xx+side*.43,2.65,zz+.15],[xx+side*.13,2.48,zz+.35]],.105,stone,18);
   RB(xx,2.05,zz+.37,.10,1.1,.06,stone,.009);B(xx,2.63,zz+.37,.48,.075,.085,stone);G(new T.ConeGeometry(.09,.23,4),stone,xx,1.46,zz+.37,[P,0,0]);
   for(let i=0;i<3;i++)curve([[xx+(i-1)*.10,3.51,zz+.12],[xx+(i-1)*.14,3.38,zz+.20],[xx+(i-1)*.09,3.16,zz+.18]],.018,stone,12);
   collider(xx,zz,1.8,1.8,3.6);
  }
  effigy(x-7.5,z+4.6);effigy(x+7.5,z+4.6);
 }
 function sanctuary(){
  const x=40,z=-61,W=19,H=15,to=(u,y,d=0)=>[x-d,y,z+u];
  const wall=new T.Shape();wall.moveTo(-W/2,0);wall.lineTo(W/2,0);wall.lineTo(W/2,H);wall.lineTo(-W/2,H);wall.closePath();
  const lancet=(u,bottom,w,h,Path=T.Path)=>{const p=new Path();p.moveTo(u-w/2,bottom);p.lineTo(u-w/2,bottom+h-.9);p.quadraticCurveTo(u-w*.42,bottom+h-.26,u,bottom+h);p.quadraticCurveTo(u+w*.42,bottom+h-.26,u+w/2,bottom+h-.9);p.lineTo(u+w/2,bottom);p.closePath();return p};
  for(const u of [-5.5,5.5])wall.holes.push(lancet(u,4.5,1.5,5.6));
  const roseHole=new T.Path();roseHole.absarc(0,10.9,1.30,0,2*P,true);wall.holes.push(roseHole);
  const door=new T.Path();door.moveTo(-1.6,.01);door.lineTo(-1.6,2.8);door.absarc(0,2.8,1.6,P,0,true);door.lineTo(1.6,.01);door.closePath();wall.holes.push(door);
  const wg=new T.ExtrudeGeometry(wall,{depth:.7,bevelEnabled:false,curveSegments:32});wg.translate(0,0,-.7);G(wg,rose,x,0,z,[0,-P/2,0]);
  // The front owns the x=40 plane; return walls start behind its 70 cm thickness.
  B(49.35,7.5,-51.85,17.3,15,.7,rose);B(49.35,7.5,-70.15,17.3,15,.7,rose);B(57.65,7.5,-61,.7,15,17.6,rose);
  B(49,15.18,-61,18,.30,19,'stone');RB(49,15.40,-61,18.45,.20,19.45,pale,.04);
  // Leaded glass uses large coloured panes so the pattern survives mipmapping.
  function glass(round=false){
   const c=document.createElement('canvas');c.width=round?512:256;c.height=round?512:1024;const k=c.getContext('2d'),cw=c.width,ch=c.height;
   k.fillStyle='#253d48';k.fillRect(0,0,cw,ch);k.strokeStyle='#253432';k.lineWidth=round?7:6;
   const colours=['#a08a59','#69878a','#48687a','#829c91','#897b60'];
   if(round){for(let i=0;i<12;i++){const a=i/12*2*P,b=(i+1)/12*2*P;k.fillStyle=colours[i%5];k.beginPath();k.moveTo(256+Math.cos(a)*64,256+Math.sin(a)*64);k.lineTo(256+Math.cos(a)*234,256+Math.sin(a)*234);k.arc(256,256,234,a,b);k.lineTo(256+Math.cos(b)*64,256+Math.sin(b)*64);k.closePath();k.fill();k.stroke()}k.beginPath();k.arc(256,256,67,0,2*P);k.fillStyle='#c3ac71';k.fill();k.stroke()}
   else for(let row=0;row<10;row++)for(let col=0;col<3;col++){const xx=col*cw/3,yy=row*ch/10;k.fillStyle=colours[(row+col*2)%5];k.fillRect(xx+4,yy+4,cw/3-8,ch/10-8);k.beginPath();k.moveTo(xx+cw/6,yy+7);k.lineTo(xx+cw/3-8,yy+ch/20);k.lineTo(xx+cw/6,yy+ch/10-7);k.lineTo(xx+8,yy+ch/20);k.closePath();k.stroke()}
   const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=8;t.minFilter=T.LinearMipmapLinearFilter;
   return new T.MeshStandardMaterial({map:t,color:0xc6cbb8,roughness:.46,metalness:.12,emissive:0x6d7460,emissiveMap:t,emissiveIntensity:.13});
  }
  const pane=glass(),rosette=glass(true);
  for(const u of [-5.5,5.5]){
   const shape=lancet(0,0,1.5,5.6,T.Shape),g=new T.ShapeGeometry(shape,24),uv=g.attributes.uv,p=g.attributes.position;for(let i=0;i<p.count;i++)uv.setXY(i,(p.getX(i)+.75)/1.5,p.getY(i)/5.6);
   const window=G(g,pane,...to(u,4.5,-.34),[0,-P/2,0],null,false);window.castShadow=window.receiveShadow=false;
   const frame=lancet(0,-.15,1.92,5.94,T.Shape),hole=lancet(0,0,1.5,5.6);frame.holes.push(hole);const fg=new T.ExtrudeGeometry(frame,{depth:.22,bevelEnabled:true,bevelSize:.018,bevelThickness:.018,bevelSegments:1,curveSegments:24});G(fg,'stone',...to(u,4.5,.05),[0,-P/2,0]);
   for(const sx of [-.25,.25])line(to(u+sx,4.53,.015),to(u+sx,9.45,.015),.024,'iron',8);
  }
  const roseWindow=G(new T.CircleGeometry(1.28,48),rosette,...to(0,10.9,-.34),[0,-P/2,0],null,false);roseWindow.castShadow=roseWindow.receiveShadow=false;
  for(const r of [1.34,1.50])G(new T.TorusGeometry(r,.075,10,64),'stone',...to(0,10.9,.10),[0,-P/2,0]);
  const ds=new T.Shape();ds.moveTo(-1.57,0);ds.lineTo(-1.57,2.8);ds.absarc(0,2.8,1.57,P,0,true);ds.lineTo(1.57,0);ds.closePath();G(new T.ShapeGeometry(ds,28),'beam',...to(0,.025,-.42),[0,-P/2,0]);
  for(const u of [-.9,.9])for(const y of [.9,2.2,3.2])RB(...to(u,y,-.38),.055,.07,1.25,'iron',.008);
  for(const u of [-8.0,-2.7,2.7,8.0]){
   RB(...to(u,2.3,.43),.95,4.6,.78,'stone',.035);RB(...to(u,6.65,.28),.65,4.1,.62,'stone',.025);RB(...to(u,4.64,.46),1.12,.19,.96,pale,.025);RB(...to(u,8.78,.28),.85,.20,.84,pale,.02);collider(x-.45,z+u,1.0,.85,9);
  }
  for(const y of [.38,3.65,12.9])RB(39.84,y,z,.30,.20,18.7,'stone',.025);
  // A patinated dome, raised drum and slender lantern establish the skyline.
  const verdigris=new T.MeshStandardMaterial({color:0x507f70,roughness:.72,metalness:.43});
  C(49,16.0,-61,7.45,1.45,'stone',48);C(49,16.78,-61,7.68,.18,pale,48);
  G(new T.SphereGeometry(7.3,48,28,0,2*P,0,P/2),verdigris,49,16.95,-61,null,[1,.88,1]);
  for(let i=0;i<16;i++){
   const a=i/16*2*P,pts=[];for(let j=0;j<=24;j++){const t=j/24*P/2;pts.push([49+Math.cos(a)*Math.cos(t)*7.34,16.95+Math.sin(t)*6.46,-61+Math.sin(a)*Math.cos(t)*7.34])}curve(pts,.038,'copper',24);
  }
  C(49,23.65,-61,.52,.68,'stone',16);C(49,24.2,-61,.34,.65,'copper',12);G(new T.ConeGeometry(.66,.75,16),verdigris,49,24.85,-61);C(49,25.6,-61,.045,1.0,'brass',10);sphere(49,26.17,-61,.11,'brass');
 }
 function curve(points,r,m,steps=32){return G(new T.TubeGeometry(new T.CatmullRomCurve3(points.map(p=>V(...p))),steps,r,6,false),m)}
 function heroStreet(){
  // Four connected arcade bays authored as one open-bottom wall. There are no
  // overlapping portal slabs at the piers, even at long-distance depth precision.
  const sh=new T.Shape(),len=18,bay=4.5,arch=3.78,r=arch/2,spring=2.45;
  sh.moveTo(-len/2,0);
  for(let i=0;i<4;i++){const centre=-len/2+bay*(i+.5);sh.lineTo(centre-r,0);sh.lineTo(centre-r,spring);sh.absarc(centre,spring,r,P,0,true);sh.lineTo(centre+r,0)}
  sh.lineTo(len/2,0);sh.lineTo(len/2,5.15);sh.lineTo(-len/2,5.15);sh.closePath();
  const arc=new T.ExtrudeGeometry(sh,{depth:.50,bevelEnabled:false,curveSegments:18});arc.translate(0,0,-.25);G(arc,'stone',-26.35,0,18.5,[0,P/2,0]);
  for(let i=0;i<=4;i++){
   const zz=27.5-i*bay;RB(-26.35,.19,zz,.76,.38,.77,'rubble',.04);RB(-26.35,2.39,zz,.68,.18,.71,pale,.025);collider(-26.35,zz,.54,.62,5.2);
  }
  RB(-28.8,4.95,18.5,4.4,.22,18.1,'beam',.025);RB(-26.35,5.2,18.5,.81,.25,18.15,'stone',.03);
  ridgeRoof(-28.65,5.37,18.5,5.5,19.1,1.15,2);
  for(let zz=10;zz<=27;zz+=1.1){B(-28.6,4.73,zz,4.45,.18,.14,'beam');line([-26.65,4.65,zz],[-27.5,4.08,zz],.067,'beam',8)}
  // A stone footway and a shallow gutter guide the eye toward the first gate.
  RB(-28.85,.015,18.5,4.5,.09,18.15,'pavingDark',.02);RB(-25.96,.038,18.5,.22,.16,18.1,'stone',.025);
  for(const x of [-25.42,-9.3])RB(x,-.012,18.3,.24,.055,18.4,'pavingDark',.01);
  // Cantilevered joinery on the opposite shop; posts, brackets, awning and sign
  // occupy the edge of the courtyard while the central firing lane stays clear.
  for(const zz of [12,16.6,21.2,25.8]){
   RB(-5.32,3.0,zz,.28,4.6,.20,'beam',.025);RB(-6.0,4.85,zz,1.45,.21,.22,'beam',.02);line([-5.36,3.82,zz],[-6.5,4.8,zz],.064,'beam',8);
  }
  RB(-5.5,5.03,19,1.0,.25,15.5,'beam',.02);
  awning(-7.4,18.7,5.0,2.7,P/2,1);barrel(-6.6,15.0);crate(-7.0,13.5,.86);
  line([-5.45,3.6,22.1],[-7.25,3.6,22.1],.035,'iron',8);line([-7.0,3.6,22.1],[-7,3.1,22.1],.018,'iron',6);
  sign(-7,2.65,22.1,'THE COPPER HART','GUNSMITH · EST. 1487',-P/2);
  // Handcart: dished wheels with radial spokes, separate boards and worn rails.
  const cx=-9.05,cz=25.2;
  for(let i=-2;i<=2;i++)RB(cx+i*.30,.82,cz,.285,.10,2.0,'beam',.015);
  for(const side of [-1,1]){
   const xx=cx+side*.83;G(new T.TorusGeometry(.56,.045,8,36),'iron',xx,.60,cz,[0,P/2,0]);G(new T.TorusGeometry(.51,.052,8,32),'beam',xx,.60,cz,[0,P/2,0]);
   for(let i=0;i<12;i++){const a=i/12*2*P;line([xx,.60+Math.sin(a)*.11,cz+Math.cos(a)*.11],[xx,.60+Math.sin(a)*.5,cz+Math.cos(a)*.5],.025,'beam',8)}line([xx-side*.08,.6,cz],[xx+side*.09,.6,cz],.10,'iron',12);
   for(const yy of [1.0,1.23])RB(cx+side*.72,yy,cz,.08,.14,2.08,'beam',.013);
   line([cx+side*.48,.77,cz+.8],[cx+side*.48,.46,cz+2.65],.05,'beam',8);
  }
  for(const zz of [-.9,.9])for(const yy of [.98,1.22])RB(cx,yy,cz+zz,1.5,.15,.075,'beam',.015);
  collider(cx,cz,1.8,2.25,1.3);
  // Overhead washing makes the opening a framed, inhabited street rather than
  // an empty test arena. Large calm fabric shapes keep silhouettes readable.
  curve([[-30,7.8,22],[-23,6.5,21.6],[-15,6.4,21],[-5.2,7.4,20.5]],.018,'beam',48);
  for(const [xx,zz,yy,width,height] of [[-24.5,21.7,6.62,1.7,1.3],[-20.7,21.45,6.42,1.1,1.8],[-16.0,21.1,6.45,1.8,1.0],[-12.7,20.9,6.59,1.15,1.6]]){
   const g=new T.PlaneGeometry(width,height,10,12),p=g.attributes.position;
   for(let i=0;i<p.count;i++){const u=p.getX(i)/width,v=.5-p.getY(i)/height;p.setZ(i,Math.sin(u*11+v*4)*.07+v*v*.15);if(v>.98)p.setY(i,p.getY(i)+Math.sin(u*27)*.025)}g.computeVertexNormals();
   const m=new T.MeshStandardMaterial({color:xx<-18?0xc4b99d:0x7b8b83,normalMap:M.cloth.normalMap,normalScale:new T.Vector2(.10,.10),roughness:1,side:T.DoubleSide});clothMotion(m,height);G(g,m,xx,yy-height/2,zz,null,null,false);
   for(const sx of [-1,1])RB(xx+sx*width*.42,yy+.025,zz,.025,.13,.035,'wood',.005);
  }
  // Uneven wet patches and wall-foot debris sit above the ground with deliberate
  // separation; the PBR surface itself provides colour, roughness and normals.
  for(const [xx,zz,s] of [[-23,18,1.2],[-15,11,1.0],[-11,24,.8],[-20,5,1.4],[-23,-4,.8]]){
   const outline=new T.Shape();for(let i=0;i<18;i++){const a=i/18*2*P,r=s*(.77+Math.sin(i*2.3)*.16);const x=Math.cos(a)*r,z=Math.sin(a)*r*.46;if(i===0)outline.moveTo(x,z);else outline.lineTo(x,z)}outline.closePath();G(new T.ShapeGeometry(outline),'wet',xx,-.023,zz,[-P/2,0,0]);
  }
  for(let i=0;i<32;i++){const zz=10+i*.52,x=-25.75+Math.sin(i*2.2)*.3;RB(x,.003,zz,.12,.055,.16,'rubble',.018,[0,i*.7,0])}
  // Thick portal crown, paired lanterns and a shaded balcony form the focal point.
  ridgeRoof(-21,10.72,5,12.6,2.4,1.65,0);RB(-21,8.8,5.95,4.9,.22,1.25,'stone',.035);
  for(const sx of [-1,1]){
   line([-21+sx*2.3,8.85,6.5],[-21+sx*2.3,9.9,6.5],.035,'iron',8);
   for(let i=0;i<4;i++)line([-21+sx*(.2+i*.55),8.9,6.5],[-21+sx*(.2+i*.55),9.72,6.5],.022,'iron',8);
   banner(-21+sx*4.45,5.5,5.83,.82,3.3);lamp(-21+sx*4.35,6.5,3.7);
  }
  line([-23.35,9.73,6.5],[-18.65,9.73,6.5],.035,'iron',8);
  sign(-21,7.8,5.89,'PORTA CINEREA','THE ASHEN GATE');
 }
 function coveredBridge(x,z){
  // The bridge joins the two tall street houses and frames the uphill reveal.
  // Its collider starts above the street, leaving movement and jumping clear.
  RB(x,6.25,z,11.3,.38,2.6,'stone',.035);
  const slab=collider(x,z,11.3,2.6,9.6);slab.minY=lift+6.03;
  const base=lift;at(base+6.45,()=>{for(const zz of [-1.17,1.17])for(let i=-1;i<=1;i++)portal(x+i*3.6,z+zz,2.85,2.35,3.6,2.9,.25,'stone',zz<0?P:0,false,false)});
  ridgeRoof(x,9.5,z,11.9,3.05,1.15,1);
  for(const zz of [-1.36,1.36]){RB(x,6.66,z+zz,11.4,.18,.20,pale,.02);RB(x,9.38,z+zz,11.6,.19,.26,pale,.02)}
  banner(x,7.8,z+1.47,.85,1.65);
 }
 function bellTower(x,z){
  B(x,-lift/2,z,3.9,lift,3.9,'rubble');
  RB(x,8.25,z,3.9,16.5,3.9,'stone',.045);collider(x,z,4.0,4.0,26);
  for(const y of [.3,5.4,10.6,16.5])RB(x,y,z,4.25,.24,4.25,pale,.025);
  for(const y of [3.0,7.9,12.8]){localWindow(x,y,z+1.99,.61,1.75,2);localWindow(x+1.99,y,z,.61,1.75,2,1)}
  const base=lift;at(base+16.7,()=>{for(const side of [-1,1]){portal(x,z+side*1.8,2.15,3.4,3.9,4.2,.30,'stone',side<0?P:0,false,false);portal(x+side*1.8,z,2.15,3.4,3.3,4.2,.30,'stone',side*P/2,false,false)}});
  const profile=[[.65,0],[.60,.13],[.40,.24],[.30,.75],[.18,.98]].map(([r,y])=>new T.Vector2(r,y));G(new T.LatheGeometry(profile,24),'brass',x,18.2,z);C(x,19.4,z,.035,1.5,'iron',8);sphere(x,18.13,z,.11,'iron');
  RB(x,21.05,z,4.5,.30,4.5,pale,.035);G(new T.ConeGeometry(3.45,4.8,4),'roof',x,23.6,z,[0,P/4,0]);C(x,26.6,z,.035,1.3,'brass',8);sphere(x,27.3,z,.11,'brass');
 }
 // Only the outermost placement chooses a street elevation; details inherit it.
 [house,tower,portal,planter,bench,lamp,barrel,crate,fountain,awning,cypress,gateWall,coveredBridge,bellTower]=[house,tower,portal,planter,bench,lamp,barrel,crate,fountain,awning,cypress,gateWall,coveredBridge,bellTower].map(fn=>grounded(fn));
 [localWindow,ridgeRoof,banner,sign]=[localWindow,ridgeRoof,banner,sign].map(fn=>grounded(fn,a=>[a[0],a[2]]));
 sanctuary=grounded(sanctuary,()=>[40,-61]);heroStreet=grounded(heroStreet,()=>[-20,18]);
 const walkAreas=[
  {minX:-31,maxX:-5,minZ:5,maxZ:30},
  {minX:-26,maxX:-16,minZ:-20,maxZ:12},
  {minX:-28,maxX:10,minZ:-42,maxZ:-12},
  {minX:2,maxX:31,minZ:-35,maxZ:-23},
  {minX:17,maxX:40,minZ:-65,maxZ:-27},
  {minX:-6,maxX:28,minZ:-61,maxZ:-51},
  {minX:-6,maxX:4,minZ:-56,maxZ:-35},
  {minX:4,maxX:31,minZ:-91,maxZ:-57}
 ];
 // A single connected surface avoids seams between flat courts and slopes.
 const groundGeometry=new T.PlaneGeometry(134,154,67,154);groundGeometry.rotateX(-P/2);groundGeometry.translate(3,0,-38);
 const groundPositions=groundGeometry.attributes.position,groundUV=groundGeometry.attributes.uv,foot=M.paving.userData.worldScale||3.2;for(let i=0;i<groundPositions.count;i++){const x=groundPositions.getX(i),z=groundPositions.getZ(i);groundPositions.setY(i,elevation(x,z)-.045);groundUV.setXY(i,x/foot,z/foot)}groundGeometry.computeVertexNormals();
 const groundMesh=G(groundGeometry,'paving',0,0,0,null,null,false);groundMesh.name='Continuous terraced streets';
 B(3,-1.9,-115,134,11.7,2.5,'stone');
 waterSurface(new T.PlaneGeometry(1800,1800),0,-5,-330,900,.008,false);
 // Entry court: a fountain of light between solid shaded buildings.
 house(-36,20,10,19,11,1);house(1,15.4,12,12.8,12,0);house(2.0,27.0,13.8,10.0,16,2);house(-20,35.6,31,8.8,10,2);
 // Leave a full metre behind the entry block so its roof fascia cannot slice
 // into the taller market building's north-facing window frames.
 house(-35,-3.75,17,18.5,11,0);house(-6,-3.5,20,16.8,12,3);portal(-21,5.0,6.6,6.9,12.0,10.3,1.25,'stone',0,true);
 banner(-28,5.3,28,1.2,3.6);banner(-7,5.5,28,1.2,3.6);planter(-29,26,2.1);planter(-7,26,2.1);bench(-29,16,P/2);lamp(-28,9);lamp(-8,9);
 sign(-8.2,3.5,9.4,'THE LAST WATCH','ASH • SALT • OATH',P/2);barrel(-28,22);crate(-28,23.5,.9);
 heroStreet();crate(-15.2,8.0,.80);barrel(-24.4,14.2);
 // Dogleg neck: tall plaster walls, masonry portal and a glimpse of market beyond.
 portal(-21,-9,8.7,6.8,12.0,9.3,1.2,'stone');ridgeRoof(-21,9.6,-9,13,2.3,1.3,1);banner(-21,7.5,-8.2,1.1,2.4);
 localWindow(-26.2,4,-2,.8,1.6,1,1);localWindow(-15.8,4,-2,.8,1.6,1,-1);lamp(-25,-4);planter(-17.0,-5,1.1);
 coveredBridge(-21,-2.8);
 // Low stone rails follow the incline instead of disguising it as a flat slab.
 for(const x of [-25.75,-16.25])for(let i=0;i<14;i++){const z=2.5-i,h=elevation(x,z);RB(x,h+.16,z,.19,.28,.96,pale,.015)}
 // Market square: asymmetric skyline, fountain, open cafe-like edges and shops.
 house(-34,-28,12,28,13,3);house(-20,-47,17,10,12,1);house(-8,-47,7,10,10,2);house(8,-18,8,10,13,0);house(13,-39,6,10,10,1);
 fountain(-12,-27);awning(-20.5,-37,4,2.2,0,0);
 crate(-6.9,-24.6,.95);crate(-3,-31.5,1.0);barrel(-21,-21);
 barrel(-26,-31);crate(-26,-32.4,.8);bench(-18,-19,0);bench(-7,-35,P);planter(-5,-15,1.6);planter(6,-37,1.6);
 for(const [x,z] of [[-26,-14],[-25,-39],[7,-39],[7,-21]])lamp(x,z);
 banner(-27.6,6,-24,1.2,4,P/2);banner(9.4,6,-39,1.2,4,-P/2);
 bellTower(-1.2,-47.0);
 // East arcade: a short turn hides the next court, then reveals the sanctuary dome.
 portal(10.2,-29,9.6,6.3,13.0,8.3,1.2,'stone',P/2);
 house(18,-18,11.5,10,12,2);house(14,-42.8,6.0,13.5,11,3);house(32,-18,14,10,10,1);
 at(2,()=>{for(let i=0;i<3;i++){const x=14+i*5.2;C(x,2.5,-24.0,.26,5.0,'stone',14);C(x,.18,-24,.42,.36,pale,14);C(x,4.95,-24,.44,.3,pale,14);}
 RB(21,5.4,-24,19,.5,1.3,pale,.045);ridgeRoof(21,5.8,-23.3,20.5,3.0,1.1,2);sign(17.5,3.9,-23.08,'CYPRESS CLOISTER','A QUIETER ROAD')});
 // Cypress garden: reflecting water, curved stone edging, tree rhythm and dome.
 // The east residence ends exactly where the sanctuary begins (z=-51.5).
 // Previously it extended to z=-61.5: both west-facing facades were at x=40
 // over almost 100 m², so cream and rose plaster fought for the same depth.
 // Share a party-wall edge instead of overlapping two complete buildings.
 house(45,-39,10,25,10,0);house(39,-21,18,11,11,2);
 const poolRing=new T.Shape();poolRing.moveTo(-2.8,-5);poolRing.lineTo(2.8,-5);poolRing.lineTo(2.8,5);poolRing.lineTo(-2.8,5);poolRing.closePath();const ph=new T.Path();ph.moveTo(-2.4,-4.6);ph.lineTo(-2.4,4.6);ph.lineTo(2.4,4.6);ph.lineTo(2.4,-4.6);ph.closePath();poolRing.holes.push(ph);const pg=new T.ExtrudeGeometry(poolRing,{depth:.35,bevelEnabled:true,bevelSize:.07,bevelThickness:.07,bevelSegments:2});pg.rotateX(-P/2);
 at(4,()=>{G(pg,pale,27,.10,-48);B(27,-.65,-48,5.6,1.3,10.0,'rubble');waterSurface(new T.PlaneGeometry(4.7,9.1),27,.16,-48,5.15,.012);collider(27,-48,5.8,10.2,.7)});
 for(const [x,z] of [[20,-38],[37,-36],[20,-57],[37,-59]])cypress(x,z,7+range(-.3,.8));bench(36,-43,P/2);bench(19.5,-49,-P/2);planter(35.8,-55,1.5);
 sanctuary();tower(39,-69,2.9,26,false);
 // Pillar stumps are genuine projectile cover; the two sides of the pool stay open.
 for(const [x,z] of [[31.5,-38.5],[31.5,-55],[20.5,-46]])at(elevation(x,z),()=>{RB(x,.13,z,.96,.26,.96,pale,.03);C(x,1.18,z,.33,2.1,'stone',18);C(x,2.25,z,.39,.18,pale,18);collider(x,z,.8,.8,2.35)});
 // Cloister return: an actual connected alternative route around the central block.
 house(11,-47,13.7,8,11,1);at(4,()=>{for(const x of [1,8,15,22]){C(x,2.25,-60.4,.24,4.5,'stone',16);C(x,.19,-60.4,.4,.36,pale,16);C(x,4.4,-60.4,.4,.25,pale,16);}
 RB(11,4.85,-60.4,28,.55,1.1,pale);ridgeRoof(11,5.2,-60.4,29,2.2,1.0,2)});planter(8,-59.4,1.2);planter(22,-59.4,1.2);lamp(-3,-50);lamp(24,-58);
 // Sea gate court: a final reveal onto the harbour, with parapet and distant ships.
 house(-2,-76,12,28,13,0);house(37,-80,12,30,12,3);gateWall(17,-84.2);
 for(const x of [6.5,28.5]){cypress(x,-68,7.8);lamp(x,-76);planter(x,-81,1.4)}
 at(4,()=>{RB(17,1.0,-96,34,2,1.1,'stone');for(let x=1;x<=33;x+=2)RB(x,2.4,-96,.75,.8,1.1,pale)});bench(9,-91,P);bench(25,-91,P);
 // Layered distant keep: every tower is separate and caps are lifted off body tops.
 RB(-8,-.5,-139,76,9,48,'rubble',.08);RB(-8,5.4,-139,69,2.8,43,'stone',.08);RB(-8,8.5,-139,64,3.4,38,ochre,.08);
 at(10.2,()=>{RB(-8,8,-130,62,16,27,'stone',.08);RB(-3,22,-137,28,28,19,ochre,.08);ridgeRoof(-3,36.2,-137,30,21,7,0);
 for(const [x,z,r,h] of [[-31,-124,5,30],[23,-125,4.8,35],[-18,-144,4.3,44],[10,-145,4,42],[-3,-155,4.3,53]])tower(x,z,r,h,true);
 for(let x=-37;x<=27;x+=4.0)RB(x,17,-116.0,1.4,1.6,2.1,pale)});
 // Dense secondary roof silhouette, kept behind the playable streets.
 for(let i=0;i<10;i++){house(-50-i%2*7,-95+i*12,range(7,10),9,range(10,17),i,0,false);if(i<6)house(65+i%2*9,-96+i*14,range(7,10),10,range(10,17),i+1,0,false)}
 // A low aqueduct on the horizon is a sequence of real voids, not layered planes.
 for(let i=0;i<7;i++)portal(-73+i*8,-108,5.2,10.4,8,12.2,2.0,'stone');
 // Sails and harbour masts beyond the walls.
 for(const [x,z,s] of [[61,-137,1],[-57,-150,.85],[82,-178,.7]]){const h=16*s;line([x,-5,z],[x,h-5,z],.075,'wood');line([x-5*s,h*.6-5,z],[x+5*s,h*.6-5,z],.06,'wood');const sail=new T.Shape();sail.moveTo(0,0);sail.quadraticCurveTo(6*s,-3*s,4*s,-10*s);sail.lineTo(.15,-10*s);sail.closePath();G(new T.ShapeGeometry(sail),pale,x,h-5,z,[0,-.3,0]);}
 // Fine debris stays out of the central path and never coincides with paving.
 for(let i=0;i<40;i++){const side=i%2?-1:1;RB(-18+side*range(10,11),.035,range(8,28),range(.07,.16),.06,range(.1,.22),'stone',.015,[0,range(0,3),0]);}
 for(const g of roundedCache.values())g.dispose();
 return {
  update(time){for(const uniform of animated)uniform.value=time},
  walkAreas,elevation,groundMesh,spawn:{x:-18,z:22,yaw:.12},
  beacons:[{x:-24,z:-25,name:'Ⅰ · 王冠喷泉'},{x:35,z:-51,name:'Ⅱ · 柏树回廊'},{x:18,z:-76,name:'Ⅲ · 海门暮钟'}],
  targets:[{x:-24,z:12},{x:-12,z:9},{x:-21,z:1}],
  pickups:[{x:-23,z:-34},{x:36,z:-40},{x:7,z:-71}],
  enemySpawns:[{x:-21,z:-14,type:'guard'}],
  encounters:[
   {id:'market',beacon:0,name:'王冠广场',hint:'盾卫护住正面，瞄准头部或绕到侧后',trigger:{minX:-29,maxX:9,minZ:-39,maxZ:-19},waves:[[{x:-6,z:-29,type:'shield'},{x:-18,z:-36,type:'hound'},{x:-25,z:-30,type:'guard'}]]},
   {id:'garden',beacon:1,name:'水庭伏击',hint:'留意祭司蓄火，利用石柱与转角躲避',trigger:{minX:17,maxX:40,minZ:-60,maxZ:-33},waves:[[{x:35,z:-37,type:'acolyte'},{x:20,z:-36,type:'hound'}],[{x:34.5,z:-63,type:'acolyte'},{x:22,z:-62,type:'guard'}]]},
   {id:'gate',beacon:2,name:'海门决战',hint:'红色扇形是斧刃范围，退到范围外再装填',trigger:{minX:5,maxX:31,minZ:-90,maxZ:-65},waves:[[{x:17,z:-72,type:'captain'},{x:11,z:-75,type:'shield'},{x:22,z:-81,type:'hound'}]]}
  ],
  exit:{x:17,z:-89,radius:3.4},
  areas:[{name:'灰烬庭院',minX:-40,maxX:4,minZ:1,maxZ:35},{name:'王冠喷泉',minX:-40,maxX:12,minZ:-43,maxZ:1},{name:'柏树回廊',minX:12,maxX:50,minZ:-65,maxZ:-15},{name:'石拱小径',minX:-10,maxX:15,minZ:-62,maxZ:-42},{name:'海门暮钟',minX:-10,maxX:45,minZ:-100,maxZ:-62}],
  titleCamera:{pos:[22,5.2,-40],target:[41,10.3,-60]},
  tour:[{pos:[-23,2.3,22],target:[-18,6.43,-7]},{pos:[-22,4.5,-17],target:[-5,6,-34]},{pos:[35,4.3,-32],target:[26,8,-58]},{pos:[10,6.3,-67],target:[18,12,-87]},{name:'柏树回廊 · 东墙',pos:[29,6,-44],target:[40,9,-55]},{name:'铜绿圣所 · 水庭',pos:[22,5.2,-40],target:[41,10.3,-60]},{name:'王冠钟楼 · 高城轮廓',pos:[-22,5,-21],target:[-1.2,16,-47]},{name:'灰烬坡道 · 跨街拱廊',pos:[-21,3.2,3.5],target:[-21,8,-7]}],
  features:['广场清剿、水庭两波伏击与海门首领战','盾卫、烬火祭司与两阶段执刑官','可躲避及击散的火球','石柱掩体与破坏木箱','三级城区与连续可行走缓坡','跨街拱廊与王冠钟楼','高台城堡天际线','可击碎木箱木桶与陶罐','闭面铁盔与肩肘膝关节','部位受击与倒地反馈','铜绿圣所与铅框彩窗','水庭平面倒影与涟漪','实例化柏树枝叶','四间有进深的市集店铺','海门吊闸与雕像','肩肘联动守卫与骨猎犬','动态旗帜与悬挂布料','入口街角美术样板','东西两线环路'],
  bounds:{minX:-32,maxX:41,minZ:-92,maxZ:31}
 };
}};
})();
