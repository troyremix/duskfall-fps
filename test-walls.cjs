/* Cross-material facade overlap regression.
 * Unlike an exact duplicate-triangle check this clips projected triangles,
 * so partial overlaps with different materials or triangulation are detected.
 * Run: node test-walls.cjs [optional-city-source.js]
 */
'use strict';
const fs=require('fs'),path=require('path'),vm=require('vm');
const cityFile=process.argv[2]||path.join(__dirname,'src','city.js');
const assert=(condition,message)=>{if(!condition)throw Error(message)};
const document={createElement(tag){assert(tag==='canvas','Unexpected DOM dependency');return {width:1,height:1,getContext(){return new Proxy({}, {get:(o,k)=>k in o?o[k]:(()=>{})})}}}};
const context=vm.createContext({window:{},document,console,performance,AbortController});
for(const file of [path.join(__dirname,'src','three.bundle.js'),cityFile])new vm.Script(fs.readFileSync(file,'utf8'),{filename:path.basename(file)}).runInContext(context);
const T=context.window.THREE,V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z),scene=new T.Scene(),root=new T.Group();scene.add(root);
let seed=736219;const rnd=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296},range=(a,b)=>a+(b-a)*rnd();
const materials=new Proxy({}, {get(o,key){if(typeof key!=='string')return;if(!o[key])o[key]=new T.MeshStandardMaterial({name:key,color:0xb4a17d});return o[key]}});
const solids=[],sources=[];
function mesh(geo,mat,parent=root,pos=V(),rot=null,scale=null,batched=false){
 const m=new T.Mesh(geo,typeof mat==='string'?materials[mat]:mat);m.position.copy(pos);if(rot)m.rotation.set(...rot);if(scale)m.scale.set(...scale);m.updateMatrix();
 const g=geo.clone().applyMatrix4(m.matrix);sources.push({g,material:m.material,position:pos.toArray(),type:geo.type});if(batched)geo.dispose();else parent.add(m);return m;
}
function box(x,y,z,w,h,d,mat='stone',parent=root,batched=true,rot=null){return mesh(new T.BoxGeometry(w,h,d),mat,parent,V(x,y,z),rot,null,batched)}
function cyl(x,y,z,r,h,mat='stone',parent=root,batched=true,n=12,rt=r){return mesh(new T.CylinderGeometry(rt,r,h,n),mat,parent,V(x,y,z),null,null,batched)}
function collider(x,z,w,d,height=20){const c={minX:x-w/2,maxX:x+w/2,minZ:z-d/2,maxZ:z+d/2,height};solids.push(c);return c}
const level=context.window.DuskCity.create({THREE:T,scene,worldRoot:root,materials,V,range,rnd,mesh,box,cyl,collider,mergeBatches(){}});
const buckets=new Map();let triangles=0;
function cross(a,b,c){return (b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0])}
function polygonArea(poly){let area=0;for(let i=0;i<poly.length;i++){const a=poly[i],b=poly[(i+1)%poly.length];area+=a[0]*b[1]-b[0]*a[1]}return Math.abs(area)/2}
function intersectionArea(subject,clip){
 let out=subject.slice();if(cross(clip[0],clip[1],clip[2])<0)clip=clip.slice().reverse();
 for(let e=0;e<3&&out.length;e++){
  const a=clip[e],b=clip[(e+1)%3],input=out;out=[];
  for(let i=0;i<input.length;i++){
   const p=input[i],q=input[(i+1)%input.length],dp=cross(a,b,p),dq=cross(a,b,q),pin=dp>=-1e-9,qin=dq>=-1e-9;
   if(pin)out.push(p);if(pin!==qin){const f=dp/(dp-dq);out.push([p[0]+(q[0]-p[0])*f,p[1]+(q[1]-p[1])*f])}
  }
 }
 return out.length>=3?polygonArea(out):0;
}
for(let id=0;id<sources.length;id++){
 const source=sources[id],g=source.g,p=g.attributes.position;if(source.material.transparent)continue;
 for(let i=0;i<(g.index?g.index.count:p.count);i+=3){
  const points=[0,1,2].map(j=>{const ix=g.index?g.index.getX(i+j):i+j;return [p.getX(ix),p.getY(ix),p.getZ(ix)]});triangles++;
  const ab=V(...points[1]).sub(V(...points[0])),ac=V(...points[2]).sub(V(...points[0])),n=V().crossVectors(ab,ac);if(n.lengthSq()<1e-16)continue;n.normalize();
  const axis=Math.abs(n.x)>.999999?0:Math.abs(n.z)>.999999?2:-1;if(axis<0)continue;
  const plane=points.reduce((v,p)=>v+p[axis],0)/3;if(points.some(p=>Math.abs(p[axis]-plane)>.00002))continue;
  const sign=axis===0?Math.sign(n.x):Math.sign(n.z),key=axis+':'+sign+':'+Math.round(plane*1e4),project=axis===0?[2,1]:[0,1],poly=points.map(p=>project.map(k=>p[k]));
  const xs=poly.map(p=>p[0]),ys=poly.map(p=>p[1]),tri={id,poly,minX:Math.min(...xs),maxX:Math.max(...xs),minY:Math.min(...ys),maxY:Math.max(...ys),axis,plane};
  if(!buckets.has(key))buckets.set(key,[]);buckets.get(key).push(tri);
 }
}
const pairs=new Map();
for(const list of buckets.values()){
 list.sort((a,b)=>a.minX-b.minX);
 for(let i=0;i<list.length;i++)for(let j=i+1;j<list.length&&list[j].minX<list[i].maxX-.00001;j++){
  const a=list[i],b=list[j];if(a.id===b.id||sources[a.id].material===sources[b.id].material||b.maxY<=a.minY+.00001||b.minY>=a.maxY-.00001)continue;
  const area=intersectionArea(a.poly,b.poly);if(area<1e-5)continue;
  const key=Math.min(a.id,b.id)+':'+Math.max(a.id,b.id)+':'+a.axis,pair=pairs.get(key)||{a:a.id,b:b.id,axis:a.axis,plane:a.plane,area:0};pair.area+=area;pairs.set(key,pair);
 }
}
// Ignore only sub-100cm² incidental moulding joins. This catches the original
// 98.65m² east facade, partial crenellation faces and fascia/frame collisions.
const overlaps=[...pairs.values()].filter(p=>p.area>.01).map(p=>({axis:p.axis===0?'X':'Z',plane:+p.plane.toFixed(4),area:+p.area.toFixed(4),surfaces:[p.a,p.b].map(id=>({material:sources[id].material.name||'unnamed',position:sources[id].position,type:sources[id].type}))}));
const checks=[{name:'No large same-facing coplanar facade overlaps across different materials',pass:overlaps.length===0}];
const report={passed:checks.filter(c=>c.pass).length,total:checks.length,scannedMeshes:sources.length,scannedTriangles:triangles,overlaps,checks};
console.log(JSON.stringify(report,null,2));
if(overlaps.length)process.exitCode=1;
