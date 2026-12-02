const fs=require('fs'),path=require('path');
const root=__dirname;
let html=fs.readFileSync(path.join(root,'src/index.html'),'utf8');
html=html.replace('</head>',()=>`<!-- Three.js license\n${fs.readFileSync(path.join(root,'THREE-LICENSE.txt'),'utf8')}\n-->\n</head>`);
html=html.replace('</head>',()=>`<!-- Embedded texture sources / CC0\n${fs.readFileSync(path.join(root,'ASSET-LICENSES.md'),'utf8')}\n-->\n</head>`);
html=html.replace('/* INLINE_STYLE */',()=>fs.readFileSync(path.join(root,'src/style.css'),'utf8'));
for(const name of ['three.bundle','art','models','life','impact','city','encounters','audio','look','game']) html=html.replace(`/* INLINE_${name} */`,()=>fs.readFileSync(path.join(root,`src/${name}.js`),'utf8'));
const embedded={};
for(const [name,asset] of Object.entries({stone:'medieval_blocks_03',rubble:'medieval_blocks_02',paving:'cobblestone_floor_03',plaster:'damaged_plaster',roof:'roof_tiles'})){
 embedded[name]={};
 for(const [key,channel] of Object.entries({map:'Diffuse',normalMap:'nor_gl',roughnessMap:'Rough'})){
  const compressed=path.join(root,'assets','packed',`${asset}_${channel}.jpg`);
  const file=fs.existsSync(compressed)?compressed:path.join(root,'assets',`${asset}_${channel}.jpg`);
  embedded[name][key]='data:image/jpeg;base64,'+fs.readFileSync(file).toString('base64');
 }
}
html=html.replace('/* INLINE_PBR */{}',()=>JSON.stringify(embedded));
fs.writeFileSync(path.join(root,'暮钟城.html'),html);
console.log('Built 暮钟城.html: '+Buffer.byteLength(html).toLocaleString()+' bytes');
