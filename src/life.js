/* Animated water and economical, camera-correct planar reflections.
 * Reflection passes use a mirrored camera and a world-space clipping plane.
 * One 512px target is shared by the nearest visible courtyard water surface.
 */
(()=>{'use strict';
function create(T,renderer,scene){
 const waters=[],cam=new T.PerspectiveCamera(),clip=new T.Plane(new T.Vector3(0,1,0),0),matrix=new T.Matrix4(),frustum=new T.Frustum(),sphere=new T.Sphere();
 const target=new T.WebGLRenderTarget(512,512,{type:T.HalfFloatType,minFilter:T.LinearMipmapLinearFilter,magFilter:T.LinearFilter,depthBuffer:true,generateMipmaps:true});target.samples=Math.min(2,renderer.capabilities.maxSamples||0);
 const bias=new T.Matrix4().set(.5,0,0,.5,0,.5,0,.5,0,0,.5,.5,0,0,0,1);
 let elapsed=1,active=null,passes=0,enabled=true,lastTime=0;const previousPosition=new T.Vector3(1e5,0,0),previousRotation=new T.Quaternion();
 function add(mesh,{x,y,z,radius,ripple=.012,reflect=true}={}){
  const material=new T.MeshStandardMaterial({color:0x315e61,roughness:.24,metalness:.16});material.name='Reflecting water';
  const uniforms={uWaterTime:{value:0},uWaterCentre:{value:new T.Vector2(x,z)},uWaterRipple:{value:ripple},uWaterReflection:{value:0},tWaterReflection:{value:target.texture},uWaterMatrix:{value:new T.Matrix4()}};
  material.onBeforeCompile=shader=>{
   Object.assign(shader.uniforms,uniforms);
   shader.vertexShader='varying vec3 vWaterWorld;\n'+shader.vertexShader;
   shader.vertexShader=shader.vertexShader.replace('#include <project_vertex>','vWaterWorld=(modelMatrix*vec4(transformed,1.0)).xyz;\n#include <project_vertex>');
   shader.fragmentShader=`varying vec3 vWaterWorld;
    uniform float uWaterTime,uWaterRipple,uWaterReflection;uniform vec2 uWaterCentre;
    uniform sampler2D tWaterReflection;uniform mat4 uWaterMatrix;\n`+shader.fragmentShader;
   shader.fragmentShader=shader.fragmentShader.replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
    vec2 wp=vWaterWorld.xz,rad=wp-uWaterCentre;
    float waterDist=length(rad),wave=waterDist*10.0-uWaterTime*2.3;
    vec2 grad=vec2(cos(wp.x*4.1+wp.y*1.7+uWaterTime*.9),sin(wp.y*3.4-wp.x*1.1-uWaterTime*.7))*.018;
    grad+=rad/max(waterDist,.1)*cos(wave)*uWaterRipple/(1.0+waterDist*.8);
    float waterFootprint=max(length(dFdx(wp)),length(dFdy(wp)));grad*=1.0-smoothstep(.08,.5,waterFootprint);
    normal=normalize(mat3(viewMatrix)*normalize(vec3(grad.x,1.0,grad.y)));
   `);
   shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
    vec4 waterProj=uWaterMatrix*vec4(vWaterWorld,1.0);vec2 waterUV=waterProj.xy/max(waterProj.w,.0001);
    waterUV+=normal.xy*.012;
    float waterInside=step(.002,waterUV.x)*step(.002,waterUV.y)*step(waterUV.x,.998)*step(waterUV.y,.998)*step(.001,waterProj.w);
    vec3 reflected=texture2D(tWaterReflection,clamp(waterUV,vec2(.002),vec2(.998))).rgb;
    float fresnel=.10+.70*pow(1.0-clamp(dot(normal,normalize(vViewPosition)),0.0,1.0),3.0);
    outgoingLight=mix(outgoingLight,reflected,fresnel*uWaterReflection*waterInside);
    #include <opaque_fragment>
   `);
  };
  material.customProgramCacheKey=()=> 'dusk-planar-water-v5';
  mesh.material=material;mesh.castShadow=false;mesh.receiveShadow=true;
  const record={mesh,uniforms,x,y,z,radius,reflect};waters.push(record);return record;
 }
 function update(dt,time,camera,quality='high'){
  lastTime=time;elapsed+=dt;enabled=quality==='high';
  for(const w of waters){w.uniforms.uWaterTime.value=time;w.uniforms.uWaterReflection.value=0}
  if(!enabled||!waters.length)return;
  camera.updateMatrixWorld(true);matrix.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);frustum.setFromProjectionMatrix(matrix);
  let nearest=null,distance=Infinity;
  for(const w of waters){
   if(!w.reflect||!w.mesh.visible||camera.position.y<=w.y+.05)continue;
   const d=Math.hypot(camera.position.x-w.x,camera.position.z-w.z)-w.radius;
   sphere.set(new T.Vector3(w.x,w.y,w.z),w.radius);if(d<24&&d<distance&&frustum.intersectsSphere(sphere)){distance=d;nearest=w}
  }
  if(!nearest){active=null;return}
  if(active===nearest&&elapsed<.055&&previousPosition.distanceToSquared(camera.position)<.06&&previousRotation.angleTo(camera.quaternion)<.08){nearest.uniforms.uWaterReflection.value=1;return}
  elapsed=0;active=nearest;
  previousPosition.copy(camera.position);previousRotation.copy(camera.quaternion);
  cam.copy(camera,false);cam.position.copy(camera.position);cam.position.y=2*nearest.y-camera.position.y;
  const forward=new T.Vector3();camera.getWorldDirection(forward);forward.y=-forward.y;
  cam.up.set(0,1,0).applyQuaternion(camera.quaternion);cam.up.y=-cam.up.y;
  cam.lookAt(cam.position.clone().add(forward));cam.updateMatrixWorld(true);
  nearest.uniforms.uWaterMatrix.value.copy(bias).multiply(cam.projectionMatrix).multiply(cam.matrixWorldInverse);
  clip.constant=-nearest.y-.015;
  const previous={target:renderer.getRenderTarget(),clipping:renderer.clippingPlanes,auto:renderer.autoClear,shadow:renderer.shadowMap.autoUpdate,xr:renderer.xr.enabled};
  const visible=waters.map(w=>w.mesh.visible);
  try{
   for(const w of waters)w.mesh.visible=false;
   renderer.clippingPlanes=[clip];renderer.autoClear=true;renderer.shadowMap.autoUpdate=false;renderer.xr.enabled=false;
   renderer.setRenderTarget(target);renderer.clear();renderer.render(scene,cam);passes++;
   nearest.uniforms.uWaterReflection.value=1;
  }finally{
   waters.forEach((w,i)=>w.mesh.visible=visible[i]);renderer.clippingPlanes=previous.clipping;renderer.autoClear=previous.auto;renderer.shadowMap.autoUpdate=previous.shadow;renderer.xr.enabled=previous.xr;renderer.setRenderTarget(previous.target);
  }
 }
 return {add,update,diagnostics:()=>({surfaces:waters.length,passes,enabled,target:target.width,time:lastTime,active:active?{x:active.x,z:active.z}:null}),dispose(){target.dispose();for(const w of waters)w.mesh.material.dispose()}};
}
window.DuskLife={create};
})();
