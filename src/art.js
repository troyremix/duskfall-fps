/* Duskfall art renderer. Embedded CC0 scanned PBR + authored material layers.
 * Source images: Poly Haven. Data URIs are inserted at build time; runtime is
 * offline. All surface frequencies are mipmapped and measured in world metres.
 */
(()=>{'use strict';
const packed=/* INLINE_PBR */{},scanned={};
async function prepare(T,renderer){
 const loader=new T.TextureLoader(),aniso=Math.min(12,renderer.capabilities.getMaxAnisotropy());
 await Promise.all(Object.entries(packed).map(async([name,channels])=>{
  scanned[name]={};await Promise.all(Object.entries(channels).map(async([key,url])=>{
   const tex=await loader.loadAsync(url);tex.colorSpace=key==='map'?T.SRGBColorSpace:T.NoColorSpace;
   tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.anisotropy=aniso;tex.magFilter=T.LinearFilter;tex.minFilter=T.LinearMipmapLinearFilter;tex.generateMipmaps=true;tex.name=name+' '+key;scanned[name][key]=tex;
  }));
 }));
}
const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x)),mix=(a,b,t)=>a+(b-a)*t;
const sstep=(a,b,x)=>{const t=clamp((x-a)/(b-a));return t*t*(3-2*t)};
const hash=(x,y,s=0)=>{let q=Math.imul(x|0,374761393)^Math.imul(y|0,668265263)^Math.imul(s|0,1442695041);q=Math.imul(q^(q>>>13),1274126177);return ((q^(q>>>16))>>>0)/4294967296};
function pn(x,y,n,s=0){const ix=Math.floor(x),iy=Math.floor(y),fx=x-ix,fy=y-iy,ux=fx*fx*(3-2*fx),uy=fy*fy*(3-2*fy),h=(a,b)=>hash((a+n)%n,(b+n)%n,s);return mix(mix(h(ix,iy),h(ix+1,iy),ux),mix(h(ix,iy+1),h(ix+1,iy+1),ux),uy)}

function surface(T,renderer,kind,size){
 const cfg={stone:{rgb:[188,168,130],foot:2.4,bump:.24},plaster:{rgb:[220,205,169],foot:2.8,bump:.13},roof:{rgb:[156,74,51],foot:1.8,bump:.42},wood:{rgb:[112,67,37],foot:1.5,bump:.15},iron:{rgb:[87,96,94],foot:1,bump:.11},brass:{rgb:[169,131,69],foot:1,bump:.08},paving:{rgb:[163,155,131],foot:2,bump:.29},cloth:{rgb:[124,50,44],foot:1,bump:.09}}[kind];
 const color=new Uint8Array(size*size*4),rough=new Uint8Array(size*size*4),height=new Float32Array(size*size),normal=new Uint8Array(size*size*4);
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){
  const u=x/size,v=y/size,i=y*size+x,n0=pn(u*4,v*4,4,31),n1=pn(u*16,v*16,16,13),n2=pn(u*32,v*32,32,73);
  let f=.92+n0*.11+n1*.045,h=.12*n1,r=.9,tint=[1,1,1];
  if(kind==='stone'||kind==='paving'){
   const rows=kind==='paving'?8:6,cols=kind==='paving'?4:3,yy=v*rows,row=Math.floor(yy),xx=u*cols+(row%2)*.5,cell=Math.floor(xx),fx=xx-cell,fy=yy-row;
   const edge=Math.min(fx,1-fx,fy*.7,(1-fy)*.7),mortar=1-sstep(.008,.032,edge),bevel=sstep(.014,.063,edge),variation=hash(cell%cols,row,11);
   f=(.88+variation*.18+n0*.08+n1*.025)*(1-mortar*.17);h=.16+bevel*.43+n1*.035;
   const pits=sstep(.7,.86,n2)*.025;h-=pits;f-=pits;
   // Rare broad veins are less busy than per-pixel random speckles.
   const vein=1-sstep(.008,.027,Math.abs(Math.sin((u*2+v+n0*.2)*Math.PI*2)));
   f*=1-vein*.025;r=.81+n0*.12+mortar*.06;
   if(kind==='paving'){tint=[.98,1,1.01];r=.72+n0*.19;f*=.97}
  }else if(kind==='plaster'){
   f=.93+n0*.09+n1*.025;h=n1*.12+n2*.022;r=.9+n0*.07;
   const stain=sstep(.63,.84,n0);tint=[1-stain*.035,1-stain*.018,1-stain*.04];
  }else if(kind==='roof'){
   const row=Math.floor(v*7),xx=u*6+(row%2)*.5,fx=xx-Math.floor(xx),fy=v*7-row,shade=Math.sin(fx*Math.PI);
   const lip=1-sstep(.025,.065,fy);f=(.78+.28*shade+hash(Math.floor(xx)%6,row,4)*.12)*(1-lip*.18);h=shade*.3+fy*.13-lip*.04;r=.76+n0*.17;
   tint=[1,.96+n0*.05,.93+n0*.09];
  }else if(kind==='wood'){
   const warp=Math.sin(v*6.283)*.035+pn(u*4,v*4,4,5)*.06;
   const grain=Math.sin((u+warp)*6.283*15)*.04+Math.sin((u+warp*.65)*6.283*31)*.012;
   f=.9+n0*.18+grain;h=n1*.08+grain*.35;r=.45+n0*.12;
  }else if(kind==='iron'){
   const brushed=Math.sin(u*6.283*32)*.008;f=.93+n0*.12+brushed;h=n1*.014+brushed;r=.38+n0*.15;
   const patina=sstep(.67,.85,n0);tint=[1-patina*.13,1-patina*.035,1-patina*.035];
  }else if(kind==='brass'){
   f=.94+n0*.08;h=n1*.016;r=.29+n0*.17;tint=[1,1,.95+n1*.08];
  }else if(kind==='cloth'){
   const weave=(Math.sin(u*6.283*32)*Math.sin(v*6.283*32))*.017;f=.94+n0*.09+weave;h=.1*n1+weave;r=.95;
  }
  height[i]=h;for(let k=0;k<3;k++){color[i*4+k]=clamp(cfg.rgb[k]*f*tint[k],0,255);rough[i*4+k]=r*255}color[i*4+3]=rough[i*4+3]=255;
 }
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){
  const i=y*size+x,dx=(height[y*size+(x+1)%size]-height[y*size+(x+size-1)%size])*2,dy=(height[((y+1)%size)*size+x]-height[((y+size-1)%size)*size+x])*2,len=Math.hypot(dx,dy,1);
  normal.set([(-dx/len*.5+.5)*255,(-dy/len*.5+.5)*255,(1/len*.5+.5)*255,255],i*4);
 }
 const texture=(data,srgb=false)=>{const t=new T.DataTexture(data,size,size,T.RGBAFormat,T.UnsignedByteType);t.colorSpace=srgb?T.SRGBColorSpace:T.NoColorSpace;t.wrapS=t.wrapT=T.RepeatWrapping;t.magFilter=T.LinearFilter;t.minFilter=T.LinearMipmapLinearFilter;t.generateMipmaps=true;t.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());t.needsUpdate=true;return t};
 return {map:texture(color,true),normalMap:texture(normal),roughnessMap:texture(rough),normalScale:new T.Vector2(cfg.bump,cfg.bump),foot:cfg.foot};
}

function createMaterials(T,renderer){
 const out={};
 for(const kind of ['stone','plaster','roof','wood','iron','brass','paving','cloth']){
  const maps=surface(T,renderer,kind,['stone','roof','paving'].includes(kind)?512:kind==='plaster'||kind==='wood'?256:128),foot=maps.foot;delete maps.foot;
  const m=new T.MeshStandardMaterial({...maps,roughness:1,metalness:kind==='iron'?.8:kind==='brass'?.76:0});m.name=kind;m.userData.worldScale=foot;
  if(['stone','plaster','paving','roof'].includes(kind)){
   m.onBeforeCompile=shader=>{
    shader.vertexShader='varying vec3 vArtWorld;\n'+shader.vertexShader;
    shader.vertexShader=shader.vertexShader.replace('#include <project_vertex>','vArtWorld=(modelMatrix*vec4(transformed,1.0)).xyz;\n#include <project_vertex>');
    shader.fragmentShader='varying vec3 vArtWorld;\n'+shader.fragmentShader;
    shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
     float artLow=1.0-smoothstep(0.08,1.5,vArtWorld.y);
     float artPatch=sin(vArtWorld.x*0.19+sin(vArtWorld.z*0.24))*sin(vArtWorld.z*0.3+vArtWorld.y*0.17)*0.5+0.5;
     ${kind==='plaster'?'float worn=.30+artLow*.38+smoothstep(.55,.84,artPatch)*.20; diffuseColor.rgb=mix(diffuse*vec3(.60,.58,.52),diffuseColor.rgb,worn);':''}
     diffuseColor.rgb*=mix(vec3(0.96,0.98,0.97),vec3(1.025,1.015,0.985),artPatch);
     diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(0.80,0.83,0.76),artLow*0.65);
    `);
   };m.customProgramCacheKey=()=> 'dusk-weathered-v4-'+kind;
  }
  out[kind]=m;
 }
 // Preserve shader weathering and material identity when swapping PBR maps, so
 // all facade variants and the batched world-space UVs share the same density.
 for(const [name,foot,normalStrength] of [['stone',2.8,.65],['plaster',4.2,.20],['paving',3.2,.78],['roof',2.0,.72]]){
  const maps=scanned[name];if(!maps)continue;const m=out[name];
  for(const key of ['map','normalMap','roughnessMap']){m[key].dispose();m[key]=maps[key]}
  m.userData.worldScale=foot;m.normalScale.setScalar(normalStrength);m.color.set(name==='stone'?0xf4e8cd:name==='plaster'?0xe8d6b3:name==='roof'?0xc3997d:0xbcc2bb);m.roughness=name==='paving'?.83:1;m.needsUpdate=true;
 }
 const flat=(name,color,roughness=.85,metalness=0)=>{const m=new T.MeshStandardMaterial({color,roughness,metalness});m.name=name;out[name]=m;return m};
 flat('trim',0xe2cda2,.82);flat('shadow',0x242c2c);flat('red',0x793c36);flat('leather',0x4b3628,.7);flat('skin',0xbd9c74);flat('bone',0xc3b997);flat('armor',0x617071,.45,.7);flat('darkcloth',0x354540);flat('copper',0x9b7755,.45,.75);
 out.glow=new T.MeshBasicMaterial({color:new T.Color(0xffc575).multiplyScalar(3.4)});out.eyes=new T.MeshBasicMaterial({color:new T.Color(0xf1d087).multiplyScalar(1.6)});
 out.water=new T.MeshStandardMaterial({color:0x446f71,metalness:.35,roughness:.24,transparent:false});out.water.name='water';
 const variant=(name,source,color)=>{const m=out[source].clone();m.name=name;m.color.set(color);m.userData={...out[source].userData};m.onBeforeCompile=out[source].onBeforeCompile;m.customProgramCacheKey=out[source].customProgramCacheKey;out[name]=m;return m};
 variant('ivory','plaster',0xf4ead7);variant('ochre','plaster',0xd0b48a);variant('plasterRose','plaster',0xb69a85);variant('pavingDark','paving',0x89988f);variant('moss','stone',0x98a087);
 const rubble=scanned.rubble?new T.MeshStandardMaterial({...scanned.rubble,roughness:1,normalScale:new T.Vector2(.72,.72),color:0xc7bfaa}):out.stone.clone();rubble.name='rubble';rubble.userData.worldScale=2.8;out.rubble=rubble;
 out.wet=out.paving.clone();out.wet.name='wet';out.wet.color.setHex(0x7b8d89);out.wet.roughness=.25;out.wet.metalness=.12;out.wet.userData={...out.paving.userData};
 return out;
}

const sunDirection=[-.50,.78,.38];
function createLighting(T,scene){
 const direction=new T.Vector3(...sunDirection).normalize(),up=new T.Vector3(0,1,0),right=new T.Vector3().crossVectors(up,direction).normalize(),vertical=new T.Vector3().crossVectors(direction,right).normalize();
 const skyFill=new T.HemisphereLight(0xc5dce8,0x9a8468,1.10);scene.add(skyFill);
 const sun=new T.DirectionalLight(0xffebcc,2.85);sun.castShadow=true;sun.shadow.camera.left=sun.shadow.camera.bottom=-42;sun.shadow.camera.right=sun.shadow.camera.top=42;sun.shadow.camera.near=8;sun.shadow.camera.far=210;sun.shadow.camera.updateProjectionMatrix();sun.shadow.bias=-.00008;sun.shadow.normalBias=.032;scene.add(sun,sun.target);
 const reflectedSky=new T.DirectionalLight(0xb8d2e5,.48);reflectedSky.position.set(35,24,16);scene.add(reflectedSky);
 const stoneBounce=new T.DirectionalLight(0xe0c6a0,.16);stoneBounce.position.set(-12,5,-30);scene.add(stoneBounce);
 const centre=new T.Vector3(),forward=new T.Vector3();let texel=84/4096;
 function resize(low){sun.shadow.mapSize.set(low?1536:4096,low?1536:4096);texel=84/sun.shadow.mapSize.x;if(sun.shadow.map){sun.shadow.map.dispose();sun.shadow.map=null}sun.shadow.needsUpdate=true}
 function update(camera){
  camera.getWorldDirection(forward);forward.y=0;if(forward.lengthSq()>.001)forward.normalize();centre.copy(camera.position).addScaledVector(forward,12);centre.y=8;
  // Snap in light space, so following the player does not crawl across masonry.
  const x=centre.dot(right),y=centre.dot(vertical);centre.addScaledVector(right,Math.round(x/texel)*texel-x).addScaledVector(vertical,Math.round(y/texel)*texel-y);
  sun.target.position.copy(centre);sun.position.copy(centre).addScaledVector(direction,112);sun.target.updateMatrixWorld();sun.updateMatrixWorld();
 }
 return {sun,update,resize,diagnostics(){return {coverage:84,map:sun.shadow.mapSize.x,texel,centre:centre.toArray()}}};
}
function createEnvironment(T,scene,renderer){
 scene.fog=new T.FogExp2(0xaabcc0,.0040);
 const skyMaterial=new T.ShaderMaterial({side:T.BackSide,depthWrite:false,uniforms:{uSun:{value:new T.Vector3(...sunDirection).normalize()}},vertexShader:'varying vec3 vSky; void main(){vSky=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',fragmentShader:`
 varying vec3 vSky;uniform vec3 uSun;
 float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
 float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.0-2.0*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
 void main(){
  vec3 d=normalize(vSky);float h=max(d.y,0.0);
  vec3 c=mix(vec3(.65,.68,.63),vec3(.075,.16,.25),smoothstep(0.0,.7,h));
  float sd=max(0.0,dot(d,uSun));c+=vec3(1.0,.57,.21)*pow(sd,25.0)*.45;
  c+=vec3(1.0,.84,.56)*smoothstep(.99965,.99986,sd)*12.0;
  vec2 p=d.xz/max(d.y,.12)*1.2+vec2(17.,3.);float n=noise(p)*.56+noise(p*2.1)*.28+noise(p*4.3)*.13;
  float cloud=smoothstep(.48,.76,n)*smoothstep(.025,.18,h)*.5;
  c=mix(c,vec3(.81,.78,.66)+pow(sd,9.)*vec3(.18,.08,.015),cloud);
  c=mix(c,vec3(.67,.61,.48),1.-smoothstep(-.16,-.03,d.y));gl_FragColor=vec4(c,1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
 }`});
 const sky=new T.Mesh(new T.SphereGeometry(300,32,16),skyMaterial);sky.position.set(0,0,-45);sky.frustumCulled=false;sky.renderOrder=-100;scene.add(sky);
 let envTarget=null;
 try{
  const generator=new T.PMREMGenerator(renderer),envScene=new T.Scene(),envSky=new T.Mesh(new T.SphereGeometry(100,24,12),skyMaterial.clone());envScene.add(envSky);envTarget=generator.fromScene(envScene,.025,.1,200);scene.environment=envTarget.texture;scene.environmentIntensity=.72;envSky.geometry.dispose();envSky.material.dispose();generator.dispose();
 }catch(e){console.warn('[art] Environment reflection unavailable',e.message)}
 // A few bright airborne motes catch the sun without covering the image in noise.
 const dustGeo=new T.BufferGeometry(),positions=new Float32Array(90*3);let sr=19871;
 for(let i=0;i<positions.length;i++){sr=(Math.imul(sr,1664525)+1013904223)>>>0;positions[i]=(sr/4294967296-.5)*(i%3===0?95:i%3===1?12:145)+(i%3===1?6:i%3===2?-42:0)}
 dustGeo.setAttribute('position',new T.BufferAttribute(positions,3));const dustMat=new T.ShaderMaterial({transparent:true,depthWrite:false,blending:T.AdditiveBlending,uniforms:{uTime:{value:0}},vertexShader:'uniform float uTime;varying float vFade;void main(){vec3 p=position;p.x+=sin(uTime*.17+p.z)*.2;p.y+=sin(uTime*.22+p.x)*.28;vec4 mv=modelViewMatrix*vec4(p,1.);vFade=clamp(1.-length(mv.xyz)/35.,0.,1.);gl_PointSize=clamp(22./max(-mv.z,1.),1.,3.);gl_Position=projectionMatrix*mv;}',fragmentShader:'varying float vFade;void main(){float r=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(1.,.78,.4,(1.-smoothstep(.25,1.,r))*vFade*.18);}' });
 const dust=new T.Points(dustGeo,dustMat);dust.frustumCulled=false;scene.add(dust);
 return {update(dt,time){dustMat.uniforms.uTime.value=time||0},dispose(){scene.remove(sky,dust);sky.geometry.dispose();skyMaterial.dispose();dustGeo.dispose();dustMat.dispose();if(envTarget)envTarget.dispose()}};
}

function createPost(T,renderer,scene,camera){
 const depth=new T.DepthTexture(1,1,T.UnsignedIntType);depth.format=T.DepthFormat;depth.minFilter=depth.magFilter=T.NearestFilter;
 const hdr=new T.WebGLRenderTarget(1,1,{type:T.HalfFloatType,format:T.RGBAFormat,depthBuffer:true,stencilBuffer:false,minFilter:T.LinearFilter,magFilter:T.LinearFilter});hdr.depthTexture=depth;hdr.samples=Math.min(4,renderer.capabilities.maxSamples||0);
 const makeRT=()=>new T.WebGLRenderTarget(1,1,{type:T.HalfFloatType,format:T.RGBAFormat,depthBuffer:false,minFilter:T.LinearFilter,magFilter:T.LinearFilter});
 const ao=makeRT(),aoTemp=makeRT(),aoFinal=makeRT(),bloom=makeRT(),bloomTemp=makeRT();
 const quadScene=new T.Scene(),quadCamera=new T.OrthographicCamera(-1,1,1,-1,0,1),quad=new T.Mesh(new T.PlaneGeometry(2,2));quad.frustumCulled=false;quadScene.add(quad);
 const vtx='varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}';
 const shader=(fragmentShader,uniforms={})=>new T.ShaderMaterial({vertexShader:vtx,fragmentShader,uniforms,depthTest:false,depthWrite:false,toneMapped:false});
 const aoMat=shader(`
 varying vec2 vUv;uniform sampler2D tDepth;uniform mat4 uInvProj;uniform vec2 uProjScale,uInvSize;uniform float uNear,uFar;
 vec3 positionAt(vec2 uv){uv=clamp(uv,uInvSize*.5,vec2(1.)-uInvSize*.5);float d=textureLod(tDepth,uv,0.).r;vec4 p=uInvProj*vec4(uv*2.-1.,d*2.-1.,1.);return p.xyz/p.w;}
 void main(){
  float d=textureLod(tDepth,vUv,0.).r;if(d>.99999){gl_FragColor=vec4(1.,1000.,0.,1.);return;}
  vec3 p=positionAt(vUv);
  // Select the depth-continuous side of each finite difference. Unlike implicit
  // screen derivatives this remains defined after the sky early-out and avoids
  // pulling an object's silhouette normal toward the far background.
  vec3 x0=p-positionAt(vUv-vec2(uInvSize.x,0.)),x1=positionAt(vUv+vec2(uInvSize.x,0.))-p;
  vec3 y0=p-positionAt(vUv-vec2(0.,uInvSize.y)),y1=positionAt(vUv+vec2(0.,uInvSize.y))-p;
  vec3 dx=abs(x0.z)<abs(x1.z)?x0:x1,dy=abs(y0.z)<abs(y1.z)?y0:y1;
  vec3 cn=cross(dx,dy),n=cn*inversesqrt(max(dot(cn,cn),1e-12));if(n.z<0.)n=-n;
  float radius=.8,occ=0.;vec2 uvRadius=uProjScale*radius/max(-p.z,.2)*.5;
  for(int i=0;i<8;i++){
   float angle=(float(i)+.5)*.785398163;vec2 ray=vec2(cos(angle),sin(angle));
   for(int j=0;j<2;j++){
    vec2 uv=clamp(vUv+ray*uvRadius*(j==0?.38:.86),uInvSize,vec2(1.)-uInvSize);vec3 q=positionAt(uv),v=q-p;
    float dist=length(v);float horizon=max(dot(n,v)-.035,0.)/max(dist,.001);float falloff=1.-smoothstep(radius*.15,radius*1.3,dist);occ+=horizon*falloff;
   }
  }
  float value=clamp(1.-occ*(1.7/16.),.67,1.);gl_FragColor=vec4(value,-p.z,0.,1.);
 }`,{tDepth:{value:depth},uInvProj:{value:camera.projectionMatrixInverse},uProjScale:{value:new T.Vector2()},uInvSize:{value:new T.Vector2()},uNear:{value:camera.near},uFar:{value:camera.far}});
 const aoBlurMat=shader(`
 varying vec2 vUv;uniform sampler2D tAO;uniform vec2 uStep;
 void main(){vec2 center=textureLod(tAO,vUv,0.).rg;float sum=0.,weights=0.;for(int i=-3;i<=3;i++){vec2 s=textureLod(tAO,vUv+uStep*float(i),0.).rg;float w=exp(-float(i*i)*.24)*exp(-abs(s.g-center.g)/max(.12,center.g*.025));sum+=s.r*w;weights+=w;}gl_FragColor=vec4(sum/max(weights,.001),center.g,0.,1.);}
 `,{tAO:{value:ao.texture},uStep:{value:new T.Vector2()}});
 const brightMat=shader(`
 varying vec2 vUv;uniform sampler2D tColor;uniform vec2 uTexel;
 vec3 bright(vec2 uv){vec3 c=texture2D(tColor,uv).rgb;float l=dot(c,vec3(.2126,.7152,.0722));return c*(max(l-1.4,0.)/max(l,.001));}
 void main(){vec3 c=bright(vUv)*.5;c+=bright(vUv+uTexel*vec2(1.,1.))*.125;c+=bright(vUv+uTexel*vec2(-1.,1.))*.125;c+=bright(vUv+uTexel*vec2(1.,-1.))*.125;c+=bright(vUv-uTexel)*.125;gl_FragColor=vec4(c,1.);}
 `,{tColor:{value:hdr.texture},uTexel:{value:new T.Vector2()}});
 const bloomBlurMat=shader(`
 varying vec2 vUv;uniform sampler2D tColor;uniform vec2 uStep;
 void main(){vec3 c=texture2D(tColor,vUv).rgb*.227027;c+=(texture2D(tColor,vUv+uStep*1.384615).rgb+texture2D(tColor,vUv-uStep*1.384615).rgb)*.316216;c+=(texture2D(tColor,vUv+uStep*3.230769).rgb+texture2D(tColor,vUv-uStep*3.230769).rgb)*.070270;gl_FragColor=vec4(c,1.);}
 `,{tColor:{value:bloom.texture},uStep:{value:new T.Vector2()}});
 const compositeMat=shader(`
 varying vec2 vUv;uniform sampler2D tColor,tAO,tBloom;uniform float uAspect;
 void main(){
  vec3 c=texture2D(tColor,vUv).rgb;float ao=texture2D(tAO,vUv).r;
  float lit=smoothstep(.8,3.,dot(c,vec3(.2126,.7152,.0722)));c*=mix(ao,1.,lit*.6);c+=texture2D(tBloom,vUv).rgb*.12;
  float l=dot(c,vec3(.2126,.7152,.0722));c=mix(vec3(l),c,1.035);c*=mix(vec3(.97,1.005,1.025),vec3(1.025,1.01,.975),smoothstep(.15,1.8,l));
  vec2 p=vUv-.5;float vignette=1.-smoothstep(.24,.78,length(p*vec2(1.,.86)))*.075;c*=vignette;
  gl_FragColor=vec4(max(c,vec3(0.)),1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
 }`,{tColor:{value:hdr.texture},tAO:{value:aoFinal.texture},tBloom:{value:bloom.texture},uAspect:{value:1}});compositeMat.toneMapped=true;
 let width=1,height=1;
 function pass(mat,target){quad.material=mat;renderer.setRenderTarget(target);renderer.clear();renderer.render(quadScene,quadCamera)}
 function resize(w,h,pixelRatio=1){width=Math.max(2,Math.round(w*pixelRatio));height=Math.max(2,Math.round(h*pixelRatio));hdr.setSize(width,height);for(const target of [ao,aoTemp,aoFinal])target.setSize(Math.max(2,width>>1),Math.max(2,height>>1));for(const target of [bloom,bloomTemp])target.setSize(Math.max(2,width>>2),Math.max(2,height>>2));aoMat.uniforms.uInvSize.value.set(1/width,1/height);brightMat.uniforms.uTexel.value.set(1/width,1/height);compositeMat.uniforms.uAspect.value=w/h}
 function render(){
  aoMat.uniforms.uInvProj.value.copy(camera.projectionMatrixInverse);aoMat.uniforms.uProjScale.value.set(camera.projectionMatrix.elements[0],camera.projectionMatrix.elements[5]);
  renderer.setRenderTarget(hdr);renderer.clear();renderer.render(scene,camera);pass(aoMat,ao);
  aoBlurMat.uniforms.tAO.value=ao.texture;aoBlurMat.uniforms.uStep.value.set(1/ao.width,0);pass(aoBlurMat,aoTemp);aoBlurMat.uniforms.tAO.value=aoTemp.texture;aoBlurMat.uniforms.uStep.value.set(0,1/ao.height);pass(aoBlurMat,aoFinal);
  pass(brightMat,bloom);bloomBlurMat.uniforms.tColor.value=bloom.texture;bloomBlurMat.uniforms.uStep.value.set(1/bloom.width,0);pass(bloomBlurMat,bloomTemp);bloomBlurMat.uniforms.tColor.value=bloomTemp.texture;bloomBlurMat.uniforms.uStep.value.set(0,1/bloom.height);pass(bloomBlurMat,bloom);
  pass(compositeMat,null);
 }
 resize(renderer.domElement.clientWidth||innerWidth,renderer.domElement.clientHeight||innerHeight,renderer.getPixelRatio());
 return {render,resize,dispose(){for(const rt of [hdr,ao,aoTemp,aoFinal,bloom,bloomTemp])rt.dispose();depth.dispose();quad.geometry.dispose();for(const m of [aoMat,aoBlurMat,brightMat,bloomBlurMat,compositeMat])m.dispose()}};
}

window.DuskArt={prepare,createMaterials,createLighting,createEnvironment,createPost};
})();
