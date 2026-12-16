'use strict';
/* Las Aventuras de Bicho — Mundo abierto estilo Pokémon.
   Pueblo soleado, hierba, casas de colores, río, misiones. Todo por código. */
const $=id=>document.getElementById(id);
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const lerp=(a,b,t)=>a+(b-a)*t;
const TAU=Math.PI*2;
function angLerp(a,b,t){let d=(b-a)%TAU;if(d>Math.PI)d-=TAU;if(d<-Math.PI)d+=TAU;return a+d*t;}
function mulberry(seed){return function(){seed|=0;seed=seed+0x6D2B79F5|0;let t=Math.imul(seed^seed>>>15,1|seed);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};}
const fmt=t=>{const m=Math.floor(t/60),s=t-m*60;return m+':'+(s<10?'0':'')+s.toFixed(1);};

const LEVELS=[
 {name:'Pueblo Bicho',seed:11,sky:0x7ec8ff,fog:0xbfe6ff,grass:'#57b83e',grass2:'#3f9c2e',path:'#e8cf9a',accent:0xffcf3f,roofs:[0xe2483d,0x2f7fd0,0xf2a03d,0x3fae6a],tree:0x2e9e44,bones:6},
 {name:'Bosque Verde',seed:23,sky:0x8fd8f2,fog:0xc4ecd8,grass:'#3fa653',grass2:'#2c7f3c',path:'#dcc08a',accent:0x37c978,roofs:[0x8a5a33,0x3f8f5a,0xc96a2e,0x5a7fd0],tree:0x1f8a3d,bones:7},
 {name:'Playa Azul',seed:37,sky:0x6fd3ff,fog:0xd6f2ff,grass:'#79c95e',grass2:'#55ad45',path:'#f4e3ae',accent:0x19b8d8,roofs:[0xff7a59,0x19a8c8,0xffcf3f,0xff5e8a],tree:0x27b06a,bones:7},
 {name:'Montaña Nevada',seed:41,sky:0xa8dcff,fog:0xe2f2ff,grass:'#8fc97a',grass2:'#6cab58',path:'#e6d7b8',accent:0x7ab8ff,roofs:[0x7a4a8c,0x3d6fb8,0xb84a4a,0x4a8c7a],tree:0x2a7a5e,bones:8},
 {name:'Pradera Flor',seed:53,sky:0x8fd0ff,fog:0xffe9f4,grass:'#63c24a',grass2:'#47a335',path:'#f0d9a0',accent:0xff6eb4,roofs:[0xff6eb4,0xffa53f,0x6a5ae0,0x2fb8a6],tree:0x35a852,bones:8},
];
const WORLD=96;
const ROADS=[-72,-36,0,36,72]; // caminos de tierra

let state='menu',currentLevel=0,qualityName='ultra';
let unlockedLevels=1,completedLevels={},bestTimes={},totalRewards=0;
try{const s=JSON.parse(localStorage.getItem('bicho-pueblo')||'{}');
 unlockedLevels=s.unlocked||1;completedLevels=s.completed||{};bestTimes=s.best||{};totalRewards=s.rewards||0;}catch(e){}
function saveProgress(){try{localStorage.setItem('bicho-pueblo',JSON.stringify(
 {unlocked:unlockedLevels,completed:completedLevels,best:bestTimes,rewards:totalRewards}));}catch(e){}}

// ---------- Renderer / escena (día soleado) ----------
const renderer=new THREE.WebGLRenderer({antialias:true,powerPreference:'high-performance'});
renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;
renderer.outputColorSpace=THREE.SRGBColorSpace;
renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.12;
$('game').appendChild(renderer.domElement);
const scene=new THREE.Scene();
const camera=new THREE.PerspectiveCamera(58,innerWidth/innerHeight,0.1,900);
camera.position.set(0,6,16);
const hemi=new THREE.HemisphereLight(0xbfe6ff,0x7ab85e,1.05);scene.add(hemi);
const sun=new THREE.DirectionalLight(0xfff2d8,2.6);
sun.position.set(45,80,25);sun.castShadow=true;
sun.shadow.mapSize.set(4096,4096);
sun.shadow.camera.left=-58;sun.shadow.camera.right=58;sun.shadow.camera.top=58;sun.shadow.camera.bottom=-58;
sun.shadow.camera.far=260;sun.shadow.bias=-0.00035;
scene.add(sun);scene.add(sun.target);

// ---------- Texturas procedurales ----------
function canvasTex(w,h,draw,rx,ry){
 const c=document.createElement('canvas');c.width=w;c.height=h;
 draw(c.getContext('2d'),w,h);
 const t=new THREE.CanvasTexture(c);
 t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(rx||1,ry||1);
 t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=16;return t;
}
const rndTex=mulberry(99);
function furTexture(base,stripe,light,mid){
 return canvasTex(1024,1024,(g,w,h)=>{
  g.fillStyle=base;g.fillRect(0,0,w,h);
  // capa base con variación cálida (evita el color plano de juguete)
  for(let i=0;i<240;i++){g.fillStyle=mid||light;g.globalAlpha=0.05+rndTex()*0.10;
   g.beginPath();g.ellipse(rndTex()*w,rndTex()*h,40+rndTex()*150,18+rndTex()*70,rndTex()*3,0,TAU);g.fill();}
  // rayas atigradas irregulares, en dos pasadas (ancha suave + núcleo oscuro)
  for(let pass=0;pass<2;pass++)for(let i=0;i<170;i++){const x=rndTex()*w;
   g.strokeStyle=stripe;g.globalAlpha=(pass?0.30:0.14)+rndTex()*0.34;
   g.lineWidth=(pass?2:7)+rndTex()*(pass?7:18);g.lineCap='round';
   g.beginPath();g.moveTo(x,-24);
   g.bezierCurveTo(x+46-rndTex()*92,h*0.3,x+70-rndTex()*140,h*0.62,x+34-rndTex()*68,h+24);g.stroke();}
  g.globalAlpha=1;
  // pelo fino direccional: subpelo claro + pelos de guarda oscuros
  for(let i=0;i<52000;i++){const x=rndTex()*w,y=rndTex()*h,l=5+rndTex()*13,a=1.25+(rndTex()-0.5)*0.62;
   const r=rndTex();g.strokeStyle=r<0.42?light:(r<0.78?stripe:(mid||light));
   g.globalAlpha=0.08+rndTex()*0.24;g.lineWidth=rndTex()<0.12?1.6:1;
   g.beginPath();g.moveTo(x,y);g.lineTo(x+Math.cos(a)*l,y+Math.sin(a)*l);g.stroke();}
  g.globalAlpha=1;
 });
}
function irisTexture(){
 return canvasTex(256,256,(g,w,h)=>{
  const gr=g.createRadialGradient(128,128,8,128,128,128);
  gr.addColorStop(0,'#1a0d04');gr.addColorStop(0.34,'#5a3208');
  gr.addColorStop(0.62,'#a86414');gr.addColorStop(0.86,'#d99a35');gr.addColorStop(1,'#3a1e06');
  g.fillStyle=gr;g.fillRect(0,0,w,h);
  for(let i=0;i<900;i++){const a=rndTex()*TAU,r0=34+rndTex()*30,r1=82+rndTex()*42;
   g.strokeStyle=rndTex()<0.5?'rgba(255,205,110,.55)':'rgba(45,20,4,.6)';
   g.lineWidth=1+rndTex()*1.6;g.beginPath();
   g.moveTo(128+Math.cos(a)*r0,128+Math.sin(a)*r0);
   g.lineTo(128+Math.cos(a)*r1,128+Math.sin(a)*r1);g.stroke();}
 });
}
function tongueTexture(){
 return canvasTex(256,256,(g,w,h)=>{
  const gr=g.createLinearGradient(0,0,0,h);
  gr.addColorStop(0,'#ef8ba0');gr.addColorStop(0.55,'#e56b84');gr.addColorStop(1,'#c94f6c');
  g.fillStyle=gr;g.fillRect(0,0,w,h);
  for(let i=0;i<5000;i++){g.fillStyle=rndTex()<0.5?'rgba(255,200,212,.5)':'rgba(160,45,75,.35)';
   g.fillRect(rndTex()*w,rndTex()*h,2,2);}
  g.fillStyle='rgba(150,40,68,.55)';g.fillRect(w/2-3,0,6,h); // surco central
 });
}
const brindleTex=furTexture('#7c4c29','#2b170c','#b07c44','#96602f');
brindleTex.repeat.set(2,2);
const brindleBump=furTexture('#808080','#3a3a3a','#c8c8c8','#9a9a9a');
brindleBump.repeat.set(2,2);
const whiteFurTex=furTexture('#f6f1e8','#d8cbb8','#ffffff','#eee4d2');
whiteFurTex.repeat.set(2,2);
const whiteBump=furTexture('#8a8a8a','#666666','#d8d8d8','#a8a8a8');
whiteBump.repeat.set(2,2);
const irisTex=irisTexture();
const tongueTex=tongueTexture();
function grassTexture(L){
 return canvasTex(1024,1024,(g,w,h)=>{
  g.fillStyle=L.grass;g.fillRect(0,0,w,h);
  for(let i=0;i<260;i++){g.fillStyle=L.grass2;g.globalAlpha=0.18+rndTex()*0.3;
   g.beginPath();g.ellipse(rndTex()*w,rndTex()*h,30+rndTex()*120,16+rndTex()*60,rndTex()*3,0,TAU);g.fill();}
  g.globalAlpha=1;
  for(let i=0;i<42000;i++){const x=rndTex()*w,y=rndTex()*h;
   g.strokeStyle=rndTex()<0.55?L.grass2:'#8fe06a';g.globalAlpha=0.35+rndTex()*0.5;g.lineWidth=1.6;
   g.beginPath();g.moveTo(x,y);g.lineTo(x+(rndTex()-0.5)*5,y-4-rndTex()*8);g.stroke();}
  g.globalAlpha=1;
 },52,52);
}
function dirtTexture(L){
 return canvasTex(512,512,(g,w,h)=>{
  g.fillStyle=L.path;g.fillRect(0,0,w,h);
  for(let i=0;i<16000;i++){g.fillStyle=rndTex()<0.5?'rgba(160,120,70,.35)':'rgba(255,244,210,.5)';
   g.fillRect(rndTex()*w,rndTex()*h,3,3);}
  for(let i=0;i<220;i++){g.fillStyle='rgba(150,115,75,.55)';
   g.beginPath();g.ellipse(rndTex()*w,rndTex()*h,4+rndTex()*13,3+rndTex()*8,rndTex()*3,0,TAU);g.fill();}
 },3,44);
}
const woodTex=canvasTex(512,512,(g,w,h)=>{
 g.fillStyle='#a06a3a';g.fillRect(0,0,w,h);
 for(let y=0;y<h;y+=64){g.fillStyle='rgba(70,40,18,.55)';g.fillRect(0,y,w,4);
  for(let i=0;i<26;i++){g.strokeStyle='rgba(90,52,24,.4)';g.lineWidth=2;
   g.beginPath();const yy=y+8+rndTex()*50;g.moveTo(0,yy);
   g.bezierCurveTo(w*0.3,yy+rndTex()*6-3,w*0.7,yy+rndTex()*6-3,w,yy);g.stroke();}}
},2,2);
function roofTexture(hex){
 const col='#'+new THREE.Color(hex).getHexString();
 return canvasTex(512,512,(g,w,h)=>{
  g.fillStyle=col;g.fillRect(0,0,w,h);
  for(let y=0;y<h;y+=42)for(let x=0;x<w;x+=42){
   g.fillStyle='rgba(0,0,0,.22)';g.fillRect(x,y+34,42,8);
   g.fillStyle='rgba(255,255,255,.16)';g.fillRect(x,y,42,7);
   g.strokeStyle='rgba(0,0,0,.28)';g.lineWidth=3;g.strokeRect(x,y,42,42);}
 },3,3);
}
const waterTex=canvasTex(512,512,(g,w,h)=>{
 const gr=g.createLinearGradient(0,0,w,h);
 gr.addColorStop(0,'#2fb8e8');gr.addColorStop(0.55,'#19a0dc');gr.addColorStop(1,'#3fd0f2');
 g.fillStyle=gr;g.fillRect(0,0,w,h);
 for(let i=0;i<340;i++){g.strokeStyle='rgba(255,255,255,.55)';g.lineWidth=2+rndTex()*3;
  const x=rndTex()*w,y=rndTex()*h,l=18+rndTex()*54;
  g.beginPath();g.moveTo(x,y);g.quadraticCurveTo(x+l/2,y-5-rndTex()*7,x+l,y);g.stroke();}
},5,5);
const stoneTex=canvasTex(512,512,(g,w,h)=>{
 g.fillStyle='#cfc8ba';g.fillRect(0,0,w,h);
 for(let y=0;y<h;y+=86)for(let x=0;x<w;x+=128){
  g.strokeStyle='rgba(110,100,85,.65)';g.lineWidth=6;g.strokeRect(x+3,y+3,122,80);
  g.fillStyle='rgba(255,255,255,.18)';g.fillRect(x+8,y+8,112,18);}
 for(let i=0;i<8000;i++){g.fillStyle='rgba(120,110,95,.3)';g.fillRect(rndTex()*w,rndTex()*h,2,2);}
},8,8);
function signTexture(text,color){
 return canvasTex(512,160,(g,w,h)=>{
  g.fillStyle='#8a5a33';g.fillRect(0,0,w,h);
  g.fillStyle='#a06a3a';g.fillRect(0,0,w,h/2);
  g.strokeStyle='#5e3a1c';g.lineWidth=12;g.strokeRect(6,6,w-12,h-12);
  g.fillStyle='#fff8ea';g.font='900 56px Arial';g.textAlign='center';g.textBaseline='middle';
  g.shadowColor='rgba(0,0,0,.45)';g.shadowBlur=4;g.shadowOffsetY=3;
  g.fillText(text,w/2,h/2+2);
  g.fillStyle=color;g.fillRect(26,h-26,w-52,10);
 });
}
function haloTexture(){
 return canvasTex(256,256,(g,w,h)=>{
  const gr=g.createRadialGradient(128,128,4,128,128,128);
  gr.addColorStop(0,'rgba(255,255,255,1)');gr.addColorStop(0.25,'rgba(255,255,255,0.42)');
  gr.addColorStop(1,'rgba(255,255,255,0)');
  g.fillStyle=gr;g.fillRect(0,0,w,h);
 });
}
const haloTex=haloTexture();
function halo(color,scale,opacity){
 const m=new THREE.SpriteMaterial({map:haloTex,color,transparent:true,opacity:opacity==null?0.55:opacity,
  blending:THREE.AdditiveBlending,depthWrite:false});
 const s=new THREE.Sprite(m);s.scale.set(scale,scale,1);return s;
}
function envCube(){
 const faces=[];
 for(let i=0;i<6;i++){const c=document.createElement('canvas');c.width=c.height=128;
  const g=c.getContext('2d');const gr=g.createLinearGradient(0,0,0,128);
  gr.addColorStop(0,'#7ec8ff');gr.addColorStop(0.55,'#cfeeff');gr.addColorStop(1,'#6ab85e');
  g.fillStyle=gr;g.fillRect(0,0,128,128);
  g.fillStyle='#fff6d8';g.beginPath();g.arc(96,26,15,0,TAU);g.fill();
  faces.push(c);}
 const t=new THREE.CubeTexture(faces);t.needsUpdate=true;t.colorSpace=THREE.SRGBColorSpace;return t;
}

// ---------- Materiales ----------
const MAT={
 brindle:new THREE.MeshPhysicalMaterial({map:brindleTex,bumpMap:brindleBump,bumpScale:0.35,
  roughness:0.78,sheen:0.65,sheenRoughness:0.55,sheenColor:new THREE.Color(0xc98d4e)}),
 brindleDark:new THREE.MeshPhysicalMaterial({map:brindleTex,color:0x8a6844,bumpMap:brindleBump,bumpScale:0.3,
  roughness:0.82,sheen:0.5,sheenRoughness:0.6,sheenColor:new THREE.Color(0xa8733f)}),
 white:new THREE.MeshPhysicalMaterial({map:whiteFurTex,bumpMap:whiteBump,bumpScale:0.22,
  roughness:0.8,sheen:0.7,sheenRoughness:0.5,sheenColor:new THREE.Color(0xffffff)}),
 patch:new THREE.MeshPhysicalMaterial({map:brindleTex,color:0xa8784c,bumpMap:brindleBump,bumpScale:0.3,
  roughness:0.8,sheen:0.6,sheenRoughness:0.55,sheenColor:new THREE.Color(0xc98d4e)}),
 pink:new THREE.MeshPhysicalMaterial({color:0xd98a94,roughness:0.5,sheen:0.4,sheenColor:new THREE.Color(0xffc4cc)}),
 pad:new THREE.MeshPhysicalMaterial({color:0x9a5a62,roughness:0.42,clearcoat:0.35,clearcoatRoughness:0.5}),
 nose:new THREE.MeshPhysicalMaterial({color:0x111114,roughness:0.18,clearcoat:1,clearcoatRoughness:0.12}),
 nostril:new THREE.MeshStandardMaterial({color:0x000000,roughness:0.65}),
 eye:new THREE.MeshPhysicalMaterial({color:0x2a1608,roughness:0.05,clearcoat:1,clearcoatRoughness:0.05}),
 iris:new THREE.MeshPhysicalMaterial({map:irisTex,roughness:0.12,clearcoat:1,clearcoatRoughness:0.08}),
 sclera:new THREE.MeshPhysicalMaterial({color:0xf6efe4,roughness:0.18,clearcoat:0.8}),
 mouth:new THREE.MeshStandardMaterial({color:0x4a2c22,roughness:0.6}),
 tooth:new THREE.MeshPhysicalMaterial({color:0xfffaf0,roughness:0.22,clearcoat:0.6}),
 claw:new THREE.MeshPhysicalMaterial({color:0x2e2a26,roughness:0.32,clearcoat:0.5}),
 tongue:new THREE.MeshPhysicalMaterial({map:tongueTex,roughness:0.3,clearcoat:0.55,clearcoatRoughness:0.35}),
 collar:new THREE.MeshStandardMaterial({color:0xe2483d,roughness:0.5}),
 wood:new THREE.MeshStandardMaterial({map:woodTex,roughness:0.85}),
 trunk:new THREE.MeshStandardMaterial({color:0x7a4f2c,roughness:0.95}),
 bone:new THREE.MeshStandardMaterial({color:0xf6ead2,roughness:0.55,emissive:0x664d12,emissiveIntensity:0.35}),
 water:new THREE.MeshPhysicalMaterial({map:waterTex,roughness:0.08,metalness:0.05,transparent:true,opacity:0.92,envMapIntensity:1.6}),
 sand:new THREE.MeshStandardMaterial({color:0xf4e0aa,roughness:0.95}),
 stone:new THREE.MeshStandardMaterial({map:stoneTex,roughness:0.8}),
};
function mesh(geo,mat,x,y,z,parent){
 const m=new THREE.Mesh(geo,mat);m.position.set(x||0,y||0,z||0);
 m.castShadow=true;m.receiveShadow=true;
 if(parent)parent.add(m);return m;
}
function roundedBox(w,h,d,mat){
 const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),mat);
 m.castShadow=true;m.receiveShadow=true;return m;
}

// ---------- BICHO: AmStaff procedural ----------
// IMPORTANTE: ellip guarda la escala base; la animación la MULTIPLICA, nunca la sobrescribe.
const dog=new THREE.Group();scene.add(dog);
const dogParts={legs:[],ears:[],tail:[],blink:0};
function ellip(rx,ry,rz,mat,x,y,z,parent,seg){
 const m=mesh(new THREE.SphereGeometry(1,seg||36,seg?Math.max(18,seg*0.72|0):26),mat,x,y,z,parent);
 m.scale.set(rx,ry,rz);
 m.userData.baseScale={x:rx,y:ry,z:rz};
 return m;
}
function buildBicho(){
 const body=new THREE.Group();body.position.y=0.50;dog.add(body);dogParts.body=body;
 // --- Torso AmStaff: pecho profundo, cintura recogida, grupa musculosa ---
 ellip(0.205,0.238,0.30,MAT.brindle,0,0.005,0.17,body,48);            // caja torácica
 ellip(0.185,0.205,0.27,MAT.brindle,0,0.025,-0.10,body,44);           // abdomen (más estrecho)
 ellip(0.198,0.222,0.21,MAT.brindle,0,0.03,-0.34,body,44);            // grupa
 ellip(0.155,0.10,0.34,MAT.brindle,0,0.185,-0.08,body,36);            // línea del lomo
 ellip(0.165,0.195,0.17,MAT.white,0,-0.095,0.32,body,40);             // pecho blanco
 ellip(0.135,0.155,0.14,MAT.white,0,-0.165,0.18,body,36);             // pecho bajo blanco
 ellip(0.105,0.12,0.20,MAT.white,0,-0.175,-0.06,body,30);             // barriga clara
 [-1,1].forEach(s=>{
  const sh=ellip(0.105,0.175,0.165,MAT.brindle,s*0.158,-0.045,0.25,body,36); // hombro
  sh.rotation.x=0.18;
  ellip(0.085,0.13,0.13,MAT.brindleDark,s*0.165,0.085,0.20,body,30); // escápula
  const th=ellip(0.125,0.205,0.20,MAT.brindle,s*0.162,-0.035,-0.35,body,38); // muslo
  th.rotation.x=-0.22;
  ellip(0.09,0.14,0.14,MAT.brindleDark,s*0.17,0.09,-0.42,body,30);   // grupa lateral
 });
 // cuello grueso de AmStaff + papada blanca
 const neck=ellip(0.16,0.20,0.21,MAT.brindle,0,0.14,0.43,body,44);
 neck.rotation.x=0.52;
 [-1,1].forEach(s=>{const tr=ellip(0.085,0.14,0.15,MAT.brindle,s*0.115,0.16,0.40,body,30);
  tr.rotation.z=s*0.35;tr.rotation.x=0.4;});
 ellip(0.12,0.16,0.15,MAT.white,0,0.04,0.50,body,36);
 const collar=mesh(new THREE.TorusGeometry(0.17,0.03,16,48),MAT.collar,0,0.175,0.455,body);
 collar.rotation.x=Math.PI/2-0.45;
 const collarTrim=mesh(new THREE.TorusGeometry(0.172,0.009,10,48),
  new THREE.MeshStandardMaterial({color:0xffffff,roughness:0.5}),0,0.175,0.455,body);
 collarTrim.rotation.x=Math.PI/2-0.45;
 const tag=mesh(new THREE.CylinderGeometry(0.037,0.037,0.009,28),
  new THREE.MeshStandardMaterial({color:0xffd23f,metalness:1,roughness:0.2}),0,-0.01,0.59,body);
 tag.rotation.x=Math.PI/2-0.3;
 ellip(0.016,0.016,0.006,MAT.collar,0,-0.01,0.598,body,14).castShadow=false;
 // --- Cabeza ancha, blanca, con stop marcado ---
 const head=new THREE.Group();head.position.set(0,0.315,0.58);body.add(head);dogParts.head=head;
 ellip(0.172,0.16,0.17,MAT.white,0,0.005,-0.01,head,52);              // cráneo
 ellip(0.155,0.135,0.145,MAT.white,0,-0.045,0.04,head,44);            // cara
 ellip(0.13,0.075,0.11,MAT.white,0,0.115,0.045,head,36);              // frente
 [-1,1].forEach(s=>{
  ellip(0.082,0.105,0.105,MAT.white,s*0.112,-0.075,-0.015,head,34);  // mejilla
  const mass=ellip(0.062,0.085,0.09,MAT.white,s*0.125,-0.115,0.055,head,30); // masetero
  mass.rotation.z=s*0.2;
  ellip(0.045,0.03,0.06,MAT.white,s*0.085,0.085,0.10,head,24);       // arco superciliar
 });
 // SOLO parche marrón alrededor del ojo IZQUIERDO de Bicho (+x local al mirar +z),
 // con borde irregular de lóbulos para que no parezca una pegatina
 const patch=ellip(0.09,0.098,0.078,MAT.patch,0.09,0.038,0.095,head,40);
 patch.rotation.z=-0.25;patch.rotation.y=0.35;
 [[0.128,0.105,0.05,0.058],[0.145,0.02,0.045,0.05],[0.105,-0.035,0.085,0.052],
  [0.055,0.125,0.07,0.05],[0.15,0.085,0.015,0.045]].forEach(q=>{
  const lobe=ellip(q[3],q[3]*1.12,q[3]*0.8,MAT.patch,q[0],q[1],q[2],head,26);
  lobe.rotation.y=0.4;});
 // hocico blanco, ancho y corto, con puente nasal
 ellip(0.108,0.088,0.135,MAT.white,0,-0.052,0.165,head,44);
 ellip(0.088,0.062,0.105,MAT.white,0,-0.112,0.16,head,36);
 const bridge=ellip(0.052,0.045,0.12,MAT.white,0,0.008,0.175,head,30);
 bridge.rotation.x=0.28;
 const jaw=ellip(0.075,0.048,0.115,MAT.white,0,-0.158,0.135,head,32);dogParts.jaw=jaw;
 ellip(0.05,0.032,0.06,MAT.white,0,-0.185,0.17,head,24);              // barbilla
 // línea de la boca
 const mouth=ellip(0.082,0.009,0.05,MAT.mouth,0,-0.138,0.225,head,24);
 mouth.castShadow=false;
 [-1,1].forEach(s=>{const mc=ellip(0.03,0.007,0.035,MAT.mouth,s*0.082,-0.128,0.185,head,16);
  mc.rotation.y=s*0.6;mc.castShadow=false;});
 // motitas rosas del hocico
 const mr=mulberry(7);
 for(let i=0;i<34;i++){const a=mr()*TAU,r=0.018+mr()*0.08;
  const s=ellip(0.005+mr()*0.009,0.004+mr()*0.006,0.004,MAT.pink,
   Math.cos(a)*r,-0.028+Math.sin(a)*r*0.68,0.262+mr()*0.022,head,10);s.castShadow=false;}
 // nariz negra grande y húmeda, con lóbulos y fosas
 ellip(0.062,0.048,0.048,MAT.nose,0,-0.012,0.29,head,40);
 [-1,1].forEach(s=>{
  ellip(0.03,0.034,0.034,MAT.nose,s*0.034,-0.02,0.305,head,24);
  const no=ellip(0.014,0.017,0.01,MAT.nostril,s*0.028,-0.026,0.332,head,16);
  no.rotation.y=s*0.5;no.castShadow=false;
 });
 ellip(0.008,0.03,0.008,MAT.nose,0,-0.062,0.30,head,12).castShadow=false; // surco nasal
 ellip(0.022,0.009,0.006,new THREE.MeshBasicMaterial({color:0xeaf7ff}),-0.022,0.016,0.334,head,12).castShadow=false;
 ellip(0.009,0.005,0.004,new THREE.MeshBasicMaterial({color:0xffffff}),0.026,0.004,0.336,head,10).castShadow=false;
 // lengua con surco (textura) — escala base guardada por ellip
 const tongue=ellip(0.04,0.012,0.09,MAT.tongue,0,-0.178,0.205,head,28);
 tongue.rotation.x=0.38;dogParts.tongue=tongue;
 // colmillos e incisivos
 [-1,1].forEach(s=>{
  const f=mesh(new THREE.ConeGeometry(0.012,0.045,14),MAT.tooth,s*0.056,-0.158,0.24,head);
  f.rotation.x=Math.PI;
  const f2=mesh(new THREE.ConeGeometry(0.008,0.028,12),MAT.tooth,s*0.03,-0.15,0.255,head);
  f2.rotation.x=Math.PI;
 });
 for(let i=-1;i<=1;i++)ellip(0.011,0.016,0.008,MAT.tooth,i*0.02,-0.148,0.262,head,10).castShadow=false;
 // bigotes sutiles
 [-1,1].forEach(s=>{for(let i=0;i<5;i++){
  const w=mesh(new THREE.CylinderGeometry(0.0016,0.0007,0.15,5),
   new THREE.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:0.55}),
   s*0.115,-0.055-i*0.016,0.24,head);
  w.rotation.z=s*(Math.PI/2-0.22+i*0.1);w.rotation.y=s*-0.35;w.castShadow=false;}});
 // --- Ojos ámbar con iris texturizado, doble brillo y párpados ---
 dogParts.eyes=[];
 [-1,1].forEach(s=>{
  const g=new THREE.Group();g.position.set(s*0.09,0.038,0.148);head.add(g);
  g.rotation.y=s*0.22;
  ellip(0.033,0.035,0.028,MAT.sclera,0,0,-0.004,g,32);
  ellip(0.027,0.03,0.024,MAT.eye,0,0,0.004,g,32);
  ellip(0.019,0.021,0.011,MAT.iris,0,0,0.021,g,28);
  ellip(0.0095,0.0105,0.006,new THREE.MeshBasicMaterial({color:0x050505}),0,0,0.03,g,16).castShadow=false;
  ellip(0.007,0.007,0.004,new THREE.MeshBasicMaterial({color:0xffffff}),0.01,0.012,0.033,g,12).castShadow=false;
  ellip(0.0035,0.0035,0.003,new THREE.MeshBasicMaterial({color:0xdff2ff}),-0.009,-0.008,0.032,g,10).castShadow=false;
  const lid=ellip(0.036,0.014,0.03,s>0?MAT.patch:MAT.white,0,0.03,-0.002,g,24);
  lid.rotation.x=-0.35;
  const lidLow=ellip(0.032,0.009,0.026,s>0?MAT.patch:MAT.white,0,-0.03,0.002,g,20);
  lidLow.rotation.x=0.3;
  dogParts.eyes.push({g,lid,lidLow});
  const brow=ellip(0.045,0.017,0.032,s>0?MAT.patch:MAT.white,s*0.004,0.066,0.012,g,20);
  brow.rotation.z=s*-0.18;
 });
 // --- Orejas grandes levantadas, con borde e interior rosado ---
 [-1,1].forEach(s=>{
  const ear=new THREE.Group();ear.position.set(s*0.108,0.145,-0.025);head.add(ear);
  ellip(0.055,0.045,0.045,s>0?MAT.patch:MAT.white,0,0.005,0,ear,24); // base muscular
  const outer=mesh(new THREE.ConeGeometry(0.066,0.205,30),s>0?MAT.patch:MAT.white,0,0.095,0,ear);
  outer.scale.set(1,1,0.5);outer.userData.baseScale={x:1,y:1,z:0.5};outer.rotation.z=s*-0.13;
  const rim=mesh(new THREE.ConeGeometry(0.07,0.21,30),
   new THREE.MeshStandardMaterial({color:s>0?0x5e3a1e:0xd8cbb8,roughness:0.9}),0,0.092,-0.008,ear);
  rim.scale.set(1,1,0.42);rim.userData.baseScale={x:1,y:1,z:0.42};rim.rotation.z=s*-0.13;
  const inner=mesh(new THREE.ConeGeometry(0.045,0.155,24),MAT.pink,0,0.078,0.022,ear);
  inner.scale.set(1,1,0.32);inner.userData.baseScale={x:1,y:1,z:0.32};inner.rotation.z=s*-0.13;
  const inner2=mesh(new THREE.ConeGeometry(0.026,0.10,18),
   new THREE.MeshStandardMaterial({color:0xe8a8b2,roughness:0.6}),0,0.058,0.03,ear);
  inner2.scale.set(1,1,0.3);inner2.userData.baseScale={x:1,y:1,z:0.3};inner2.rotation.z=s*-0.13;
  ear.rotation.z=s*0.10;ear.rotation.x=-0.06;
  dogParts.ears.push({g:ear,side:s,vel:0,ang:0,velZ:0,angZ:0});
 });
 // --- Patas: muslo/antebrazo, muñeca, 4 dedos con uñas y almohadillas ---
 function leg(x,z,front,whitePaw){
  const hip=new THREE.Group();hip.position.set(x,-0.10,z);body.add(hip);
  const upper=ellip(front?0.066:0.09,front?0.155:0.18,front?0.082:0.12,MAT.brindle,0,-0.11,front?0:-0.012,hip,34);
  upper.rotation.x=front?0.06:-0.14;
  if(!front)ellip(0.06,0.11,0.085,MAT.brindleDark,0,-0.16,0.035,hip,26); // gemelo trasero
  const knee=new THREE.Group();knee.position.set(0,-0.225,front?0.008:0.035);hip.add(knee);
  const fore=ellip(0.044,0.12,0.052,whitePaw?MAT.white:MAT.brindle,0,-0.085,0,knee,30);
  fore.rotation.x=front?-0.05:0.1;
  ellip(0.04,0.045,0.046,whitePaw?MAT.white:MAT.brindle,0,-0.175,0.004,knee,24); // muñeca/corvejón
  const paw=new THREE.Group();paw.position.set(0,-0.185,0.006);knee.add(paw);
  ellip(0.054,0.035,0.078,whitePaw?MAT.white:MAT.brindle,0,-0.012,0.03,paw,30);
  for(let i=0;i<4;i++){const tx=(i-1.5)*0.027;
   const toe=ellip(0.0155,0.017,0.036,whitePaw?MAT.white:MAT.brindle,tx,-0.02,0.092,paw,16);
   toe.rotation.y=(i-1.5)*0.1;
   const claw=mesh(new THREE.ConeGeometry(0.0075,0.028,10),MAT.claw,tx,-0.028,0.124,paw);
   claw.rotation.x=Math.PI/2+0.55;
   ellip(0.011,0.008,0.014,MAT.pad,tx,-0.04,0.088,paw,12).castShadow=false; // almohadilla dedo
  }
  ellip(0.024,0.013,0.03,MAT.pad,0,-0.042,0.028,paw,16).castShadow=false;    // almohadilla principal
  if(front){ // espolón interior
   ellip(0.013,0.02,0.016,MAT.white,-Math.sign(x)*0.045,-0.1,0.01,knee,12);
   const dc=mesh(new THREE.ConeGeometry(0.006,0.02,8),MAT.claw,-Math.sign(x)*0.05,-0.125,0.014,knee);
   dc.rotation.x=Math.PI/2+0.4;
  }
  const L={hip,knee,paw,front,phase:0};dogParts.legs.push(L);return L;
 }
 leg(-0.138,0.28,true,true);   // delantera izquierda blanca
 leg( 0.138,0.28,true,true);   // delantera derecha blanca
 leg(-0.148,-0.37,false,false);
 leg( 0.148,-0.37,false,false);
 // --- Cola segmentada con punta blanca ---
 dogParts.tailBase=new THREE.Group();dogParts.tailBase.position.set(0,0.115,-0.52);body.add(dogParts.tailBase);
 ellip(0.05,0.05,0.07,MAT.brindle,0,0.01,-0.02,dogParts.tailBase,24);
 let parent=dogParts.tailBase;
 for(let i=0;i<7;i++){
  const seg=new THREE.Group();seg.position.set(0,i?0.012:0,i?-0.068:0);parent.add(seg);
  const r=0.037-i*0.0042;
  ellip(r,r*0.96,0.05,i>=5?MAT.white:MAT.brindle,0,0.006,-0.034,seg,22);
  dogParts.tail.push(seg);parent=seg;
 }
 dog.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=false;}});
 // luz de contorno cálida que sigue a Bicho (separa del fondo, estilo Pokémon)
 dogParts.rim=new THREE.DirectionalLight(0xffe2b0,1.15);
 dogParts.rim.position.set(-6,7,-8);scene.add(dogParts.rim);scene.add(dogParts.rim.target);
 dogParts.fill=new THREE.DirectionalLight(0xbfe2ff,0.5);
 dogParts.fill.position.set(6,4,8);scene.add(dogParts.fill);scene.add(dogParts.fill.target);
 // sombra de contacto suave bajo Bicho (geometría, sin escalar >1)
 const contact=new THREE.Mesh(new THREE.CircleGeometry(0.62,36),
  new THREE.MeshBasicMaterial({map:haloTex,color:0x1d3a14,transparent:true,opacity:0.34,depthWrite:false}));
 contact.rotation.x=-Math.PI/2;contact.position.y=0.015;scene.add(contact);
 dogParts.contact=contact;
 dogParts.animSpeed=0;dogParts.prevYaw=0;dogParts.blinkPhase=0;dogParts.squash=0;dogParts.wasGrounded=true;
}
buildBicho();

// ---------- Pueblo Pokémon ----------
let cityGroup=null,colliders=[],bones=[],markers=[],npcs=[],clouds=[],butterflies=[],birds=[];
let homeBeacon=null,erebo=null,trailGroup=null,waterMeshes=[],tallGrassSpots=[],berryBushes=[];
function addCollider(x,z,w,d){colliders.push({minX:x-w/2,maxX:x+w/2,minZ:z-d/2,maxZ:z+d/2});}
const WALLS=[0xfff3d6,0xffe3ec,0xdff2ff,0xe6ffd9,0xfff0c2,0xf3e8ff];
function buildTree(x,z,rng,L,big){
 const s=big?1.35:1;
 mesh(new THREE.CylinderGeometry(0.16*s,0.26*s,1.9*s,12),MAT.trunk,x,0.95*s,z,cityGroup);
 const leafMats=[0,1,2].map(i=>new THREE.MeshStandardMaterial({
  color:new THREE.Color(L.tree).offsetHSL(i*0.012,0,i*0.035-0.03),roughness:0.9}));
 ellip(1.35*s,1.15*s,1.35*s,leafMats[0],x,2.9*s,z,cityGroup,26);
 ellip(0.95*s,0.85*s,0.95*s,leafMats[1],x+0.85*s,2.35*s,z+0.4*s,cityGroup,22);
 ellip(0.9*s,0.8*s,0.9*s,leafMats[2],x-0.8*s,2.45*s,z-0.35*s,cityGroup,22);
 ellip(0.8*s,0.7*s,0.8*s,leafMats[1],x+0.1*s,3.7*s,z-0.2*s,cityGroup,20);
 if(rng()<0.6)for(let i=0;i<7;i++){const a=rng()*TAU;
  ellip(0.11,0.11,0.11,new THREE.MeshStandardMaterial({color:rng()<0.5?0xe2483d:0xffa53f,roughness:0.4}),
   x+Math.cos(a)*1.25*s,(2.4+rng()*1.1)*s,z+Math.sin(a)*1.25*s,cityGroup,12);}
 addCollider(x,z,0.7,0.7);
}
function buildHouse(x,z,rng,L){
 const w=7+rng()*2.2,d=6.4+rng()*1.8,h=3.4+rng()*1.3;
 const wall=new THREE.MeshStandardMaterial({color:WALLS[(rng()*WALLS.length)|0],roughness:0.85});
 const bodyM=roundedBox(w,h,d,wall);bodyM.position.set(x,h/2,z);cityGroup.add(bodyM);
 // tejado a dos aguas (prisma)
 const roofCol=L.roofs[(rng()*L.roofs.length)|0];
 const roofMat=new THREE.MeshStandardMaterial({map:roofTexture(roofCol),roughness:0.75});
 const roof=new THREE.Mesh(new THREE.CylinderGeometry(0.01,1,1,3,1),roofMat);
 // prisma triangular escalado: cilindro de 3 lados girado
 roof.geometry.dispose();
 const shape=new THREE.Shape();
 shape.moveTo(-w/2-0.7,0);shape.lineTo(w/2+0.7,0);shape.lineTo(0,2.3+rng()*0.7);shape.closePath();
 const roofGeo=new THREE.ExtrudeGeometry(shape,{depth:d+1.1,bevelEnabled:false});
 const roofMesh=new THREE.Mesh(roofGeo,roofMat);
 roofMesh.position.set(x,h,z-(d+1.1)/2);roofMesh.castShadow=true;roofMesh.receiveShadow=true;
 cityGroup.add(roofMesh);
 // chimenea
 mesh(new THREE.BoxGeometry(0.65,1.3,0.65),
  new THREE.MeshStandardMaterial({color:0xb85a4a,roughness:0.85}),x+w*0.28,h+1.9,z,cityGroup);
 // puerta y ventanas con marcos blancos
 const doorM=new THREE.MeshStandardMaterial({map:woodTex,roughness:0.8});
 mesh(new THREE.BoxGeometry(1.15,2.15,0.12),doorM,x,1.08,z+d/2+0.05,cityGroup);
 ellip(0.055,0.055,0.04,new THREE.MeshStandardMaterial({color:0xffd23f,metalness:1,roughness:0.25}),
  x+0.38,1.08,z+d/2+0.14,cityGroup,12);
 const winMat=new THREE.MeshPhysicalMaterial({color:0x9fdcff,roughness:0.08,metalness:0.1,envMapIntensity:1.8});
 const frameMat=new THREE.MeshStandardMaterial({color:0xffffff,roughness:0.6});
 [-w*0.30,w*0.30].forEach(o=>{
  mesh(new THREE.BoxGeometry(1.35,1.25,0.10),frameMat,x+o,1.95,z+d/2+0.04,cityGroup);
  mesh(new THREE.BoxGeometry(1.15,1.05,0.12),winMat,x+o,1.95,z+d/2+0.05,cityGroup);
  mesh(new THREE.BoxGeometry(1.5,0.22,0.5),
   new THREE.MeshStandardMaterial({color:0xe2483d,roughness:0.7}),x+o,1.22,z+d/2+0.28,cityGroup);
  for(let i=0;i<4;i++)ellip(0.13,0.11,0.13,
   new THREE.MeshStandardMaterial({color:[0xff6eb4,0xffd23f,0xff5e5e,0xb48cff][i%4],roughness:0.6}),
   x+o-0.5+i*0.34,1.42,z+d/2+0.28,cityGroup,12);
 });
 // camino a la puerta + valla del jardín
 const walk=mesh(new THREE.PlaneGeometry(1.7,5.5),
  new THREE.MeshStandardMaterial({map:stoneTex,roughness:0.85}),x,0.03,z+d/2+2.9,cityGroup);
 walk.rotation.x=-Math.PI/2;walk.castShadow=false;
 const fenceMat=new THREE.MeshStandardMaterial({color:0xffffff,roughness:0.7});
 for(let i=-4;i<=4;i++){if(i===0)continue;
  mesh(new THREE.BoxGeometry(0.11,0.85,0.11),fenceMat,x+i*1.05,0.42,z+d/2+5.4,cityGroup);
  const tip=mesh(new THREE.ConeGeometry(0.10,0.22,4),fenceMat,x+i*1.05,0.95,z+d/2+5.4,cityGroup);
  tip.rotation.y=Math.PI/4;}
 mesh(new THREE.BoxGeometry(9.2,0.10,0.06),fenceMat,x,0.62,z+d/2+5.4,cityGroup);
 addCollider(x,z,w+0.4,d+0.4);
 // arbustos con flores junto a la casa
 [-w/2+0.6,w/2-0.6].forEach(o=>{
  ellip(0.62,0.5,0.62,new THREE.MeshStandardMaterial({color:L.tree,roughness:0.9}),
   x+o,0.45,z+d/2+0.7,cityGroup,20);});
}
function buildTallGrass(x,z,rng,L){
 tallGrassSpots.push({x,z});
 const mat=new THREE.MeshStandardMaterial({color:new THREE.Color(L.tree).offsetHSL(0,0.05,0.06),roughness:0.9});
 const mat2=new THREE.MeshStandardMaterial({color:0x7ed957,roughness:0.9});
 for(let i=0;i<26;i++){
  const gx=x+(rng()-0.5)*7,gz=z+(rng()-0.5)*7;
  const blade=mesh(new THREE.ConeGeometry(0.30+rng()*0.22,1.15+rng()*0.65,7),
   rng()<0.5?mat:mat2,gx,0.55,gz,cityGroup);
  blade.rotation.z=(rng()-0.5)*0.35;blade.castShadow=false;
 }
 // arbusto de bayas
 const bush=new THREE.Group();bush.position.set(x+2.6,0,z+2.2);cityGroup.add(bush);
 ellip(0.75,0.62,0.75,new THREE.MeshStandardMaterial({color:0x2e8a44,roughness:0.9}),0,0.55,0,bush,22);
 const berries=[];
 for(let i=0;i<9;i++){const a=rng()*TAU;
  const b=ellip(0.11,0.11,0.11,new THREE.MeshStandardMaterial({color:0x3d7bff,roughness:0.3,emissive:0x123a8c,emissiveIntensity:0.5}),
   Math.cos(a)*0.68,0.45+rng()*0.55,Math.sin(a)*0.68,bush,14);berries.push(b);}
 berryBushes.push({group:bush,x:x+2.6,z:z+2.2,berries,taken:false});
}
function buildFlowers(rng,L){
 const colors=[0xff6eb4,0xffd23f,0xff5e5e,0xffffff,0xb48cff,0xffa53f];
 const geo=new THREE.SphereGeometry(0.11,10,8);
 colors.forEach((c,ci)=>{
  const inst=new THREE.InstancedMesh(geo,new THREE.MeshStandardMaterial({color:c,roughness:0.6}),90);
  const m4=new THREE.Matrix4();
  for(let i=0;i<90;i++){
   let x=(rng()-0.5)*WORLD*1.86,z=(rng()-0.5)*WORLD*1.86;
   if(ROADS.some(r=>Math.abs(x-r)<4.4||Math.abs(z-r)<4.4)){x+=9;z+=9;}
   m4.makeTranslation(x,0.20+rng()*0.14,z);inst.setMatrixAt(i,m4);
  }
  inst.castShadow=false;inst.receiveShadow=true;cityGroup.add(inst);
 });
 // tallos
 const stemGeo=new THREE.CylinderGeometry(0.02,0.03,0.3,6);
 const stems=new THREE.InstancedMesh(stemGeo,new THREE.MeshStandardMaterial({color:0x2e8a44,roughness:0.9}),240);
 const m4=new THREE.Matrix4();
 for(let i=0;i<240;i++){
  let x=(rng()-0.5)*WORLD*1.86,z=(rng()-0.5)*WORLD*1.86;
  if(ROADS.some(r=>Math.abs(x-r)<4.4||Math.abs(z-r)<4.4)){x+=9;z+=9;}
  m4.makeTranslation(x,0.15,z);stems.setMatrixAt(i,m4);
 }
 stems.castShadow=false;cityGroup.add(stems);
}
function buildLake(x,z,r,rng,L){
 const sand=mesh(new THREE.CircleGeometry(r+2.6,44),MAT.sand,x,0.025,z,cityGroup);
 sand.rotation.x=-Math.PI/2;sand.castShadow=false;
 const water=mesh(new THREE.CircleGeometry(r,44),MAT.water,x,0.09,z,cityGroup);
 water.rotation.x=-Math.PI/2;water.castShadow=false;waterMeshes.push(water);
 // nenúfares y juncos
 for(let i=0;i<9;i++){const a=rng()*TAU,rr=r*(0.3+rng()*0.55);
  const pad=mesh(new THREE.CircleGeometry(0.55+rng()*0.5,18),
   new THREE.MeshStandardMaterial({color:0x2e9e5a,roughness:0.7}),
   x+Math.cos(a)*rr,0.13,z+Math.sin(a)*rr,cityGroup);
  pad.rotation.x=-Math.PI/2;pad.castShadow=false;
  if(rng()<0.5)ellip(0.16,0.13,0.16,new THREE.MeshStandardMaterial({color:0xffa8d8,roughness:0.5}),
   x+Math.cos(a)*rr,0.24,z+Math.sin(a)*rr,cityGroup,14);}
 for(let i=0;i<16;i++){const a=rng()*TAU;
  const reed=mesh(new THREE.ConeGeometry(0.09,1.5+rng()*0.7,7),
   new THREE.MeshStandardMaterial({color:0x3fae5a,roughness:0.9}),
   x+Math.cos(a)*(r+0.7),0.75,z+Math.sin(a)*(r+0.7),cityGroup);
  reed.rotation.z=(rng()-0.5)*0.3;}
 // patitos
 for(let i=0;i<3;i++){
  const duck=new THREE.Group();
  ellip(0.30,0.22,0.42,new THREE.MeshStandardMaterial({color:0xffffff,roughness:0.8}),0,0,0,duck,20);
  ellip(0.17,0.17,0.17,new THREE.MeshStandardMaterial({color:0xffffff,roughness:0.8}),0,0.24,0.34,duck,18);
  const beak=mesh(new THREE.ConeGeometry(0.09,0.22,12),
   new THREE.MeshStandardMaterial({color:0xffa53f,roughness:0.5}),0,0.20,0.54,duck);
  beak.rotation.x=Math.PI/2;
  duck.position.set(x+(rng()-0.5)*r,z?0.22:0.22,z+(rng()-0.5)*r);
  duck.userData={cx:x,cz:z,r:r*0.45,phase:rng()*TAU,speed:0.12+rng()*0.1};
  cityGroup.add(duck);birds.push(duck);
 }
 addCollider(x,z,r*1.55,r*1.55);
}
function buildNPC(x,z,rng,kind,name){
 const g=new THREE.Group();g.position.set(x,0,z);cityGroup.add(g);
 if(kind==='diva'){ // perrita amiga
  const mat=new THREE.MeshStandardMaterial({color:0xf2e6d8,roughness:0.85});
  const spot=new THREE.MeshStandardMaterial({color:0x8a5a33,roughness:0.85});
  ellip(0.17,0.19,0.27,mat,0,0.42,0,g,28);
  ellip(0.15,0.14,0.15,mat,0,0.66,0.30,g,28);
  ellip(0.07,0.08,0.06,spot,0.07,0.72,0.38,g,20);
  [-1,1].forEach(s=>{
   const ear=ellip(0.05,0.13,0.07,spot,s*0.14,0.62,0.26,g,16);ear.rotation.z=s*0.5;
   ellip(0.018,0.02,0.014,MAT.eye,s*0.065,0.70,0.43,g,12);
   [[-0.10,0.16],[0.10,0.16],[-0.10,-0.18],[0.10,-0.18]].forEach(([lx,lz])=>{
    mesh(new THREE.CylinderGeometry(0.045,0.04,0.34,12),mat,lx,0.17,lz,g);});
  });
  ellip(0.045,0.035,0.035,MAT.nose,0,0.62,0.46,g,16);
  const tail=ellip(0.035,0.035,0.14,mat,0,0.55,-0.34,g,14);tail.rotation.x=-0.7;
  g.userData.tail=tail;
 }else{ // vecinito estilo Pokémon
  const shirt=[0xe2483d,0x2f7fd0,0xffcf3f,0x3fae6a,0xff6eb4][(rng()*5)|0];
  const skin=new THREE.MeshStandardMaterial({color:0xffcf9e,roughness:0.65});
  mesh(new THREE.CylinderGeometry(0.21,0.26,0.62,18),
   new THREE.MeshStandardMaterial({color:shirt,roughness:0.75}),0,0.78,0,g);
  ellip(0.24,0.26,0.24,skin,0,1.38,0,g,30);
  // gorra
  const capMat=new THREE.MeshStandardMaterial({color:shirt,roughness:0.6});
  const cap=ellip(0.26,0.15,0.26,capMat,0,1.56,0,g,26);
  mesh(new THREE.CylinderGeometry(0.20,0.24,0.05,20),capMat,0,1.50,0.28,g);
  [-1,1].forEach(s=>{
   ellip(0.028,0.04,0.02,MAT.eye,s*0.085,1.40,0.22,g,12);
   const arm=mesh(new THREE.CylinderGeometry(0.065,0.055,0.52,12),skin,s*0.30,0.86,0,g);
   arm.rotation.z=s*0.35;g.userData['arm'+s]=arm;
   mesh(new THREE.CylinderGeometry(0.085,0.075,0.5,12),
    new THREE.MeshStandardMaterial({color:0x3d5a8c,roughness:0.8}),s*0.12,0.25,0,g);
   ellip(0.09,0.06,0.15,new THREE.MeshStandardMaterial({color:0xffffff,roughness:0.6}),s*0.12,0.05,0.05,g,14);
  });
  ellip(0.05,0.025,0.02,new THREE.MeshStandardMaterial({color:0xc96a5a,roughness:0.6}),0,1.26,0.23,g,12);
 }
 const sign=new THREE.Mesh(new THREE.PlaneGeometry(1.7,0.53),
  new THREE.MeshBasicMaterial({map:signTexture(name,'#ffd23f'),transparent:true,side:THREE.DoubleSide}));
 sign.position.set(0,kind==='diva'?1.15:1.95,0);g.add(sign);
 g.userData.sign=sign;
 npcs.push({group:g,x,z,homeX:x,homeZ:z,phase:rng()*TAU,name,kind,talkCd:0});
 addCollider(x,z,0.75,0.75);
}
function buildSkyAndNature(L,rng){
 // sol y nubes redondas en movimiento
 const sunSpr=halo(0xfff3b0,90,0.95);sunSpr.position.set(220,190,-300);cityGroup.add(sunSpr);
 const sunCore=halo(0xffffff,42,1);sunCore.position.copy(sunSpr.position);cityGroup.add(sunCore);
 const cloudMat=new THREE.MeshStandardMaterial({color:0xffffff,roughness:1,transparent:true,opacity:0.96});
 for(let i=0;i<16;i++){
  const cloud=new THREE.Group();
  const n=4+(rng()*4|0);
  for(let j=0;j<n;j++)ellip(4+rng()*6,2.2+rng()*2.2,3.4+rng()*3.6,cloudMat,
   j*4.6-n*2.2,(rng()-0.5)*2,(rng()-0.5)*5,cloud,20).castShadow=false;
  cloud.position.set((rng()-0.5)*460,58+rng()*46,(rng()-0.5)*460);
  cloud.userData.speed=1.1+rng()*1.5;
  cityGroup.add(cloud);clouds.push(cloud);
 }
 // montañas con nieve alrededor
 const rockMat=new THREE.MeshStandardMaterial({color:0x7a9cc4,roughness:0.95});
 const snowMat=new THREE.MeshStandardMaterial({color:0xffffff,roughness:0.85});
 const greenMat=new THREE.MeshStandardMaterial({color:0x4a9e5e,roughness:0.95});
 for(let i=0;i<22;i++){
  const a=i/22*TAU+rng()*0.16,r=255+rng()*90,h=52+rng()*66,w=44+rng()*44;
  const snow=i%3!==2;
  const m=mesh(new THREE.ConeGeometry(w,h,7),snow?rockMat:greenMat,
   Math.cos(a)*r,h/2-3,Math.sin(a)*r,cityGroup);
  m.castShadow=false;m.receiveShadow=false;
  if(snow){const cap=mesh(new THREE.ConeGeometry(w*0.36,h*0.34,7),snowMat,
   Math.cos(a)*r,h-h*0.17-3,Math.sin(a)*r,cityGroup);cap.castShadow=false;}
 }
 // mariposas
 for(let i=0;i<12;i++){
  const b=new THREE.Group();
  const col=[0xff6eb4,0xffa53f,0x6ec8ff,0xb48cff][i%4];
  const wm=new THREE.MeshBasicMaterial({color:col,side:THREE.DoubleSide});
  [-1,1].forEach(s=>{
   const wing=new THREE.Mesh(new THREE.CircleGeometry(0.16,12),wm);
   wing.position.x=s*0.15;wing.rotation.x=-Math.PI/2;b.add(wing);
   b.userData['w'+s]=wing;});
  b.position.set((rng()-0.5)*150,1.2+rng(),(rng()-0.5)*150);
  b.userData.phase=rng()*TAU;b.userData.cx=b.position.x;b.userData.cz=b.position.z;
  cityGroup.add(b);butterflies.push(b);
 }
 // agapornis volando en bandada (colores de los de Joker)
 const flockCols=[0x9fc8e8,0xb8d8f0,0xd9d5cc,0x7ec86a,0xe85a4a];
 for(let i=0;i<8;i++){
  const bird=buildLovebird(flockCols[i%flockCols.length]);
  bird.userData={phase:i*0.8,r:38+i*4,h:15+i*1.3,speed:0.10+ (i%3)*0.015};
  cityGroup.add(bird);birds.push(bird);
 }
}
function buildLovebird(color){
 const g=new THREE.Group();
 const feather=new THREE.MeshStandardMaterial({color,roughness:0.85});
 const grey=new THREE.MeshStandardMaterial({color:0x9aa0a8,roughness:0.85});
 ellip(0.085,0.095,0.13,feather,0,0,0,g,24);
 ellip(0.07,0.07,0.075,feather,0,0.085,0.085,g,22);
 const beak=mesh(new THREE.ConeGeometry(0.028,0.07,14),
  new THREE.MeshStandardMaterial({color:0xe8a0a8,roughness:0.4}),0,0.07,0.165,g);
 beak.rotation.x=Math.PI/2+0.5;
 [-1,1].forEach(s=>{
  ellip(0.013,0.013,0.01,new THREE.MeshBasicMaterial({color:0x111111}),s*0.045,0.105,0.135,g,10).castShadow=false;
  const wing=ellip(0.028,0.07,0.11,grey,s*0.085,0.01,-0.01,g,18);
  wing.rotation.z=s*0.25;g.userData['wing'+s]=wing;
 });
 const tail=ellip(0.045,0.02,0.11,grey,0,-0.02,-0.17,g,16);tail.rotation.x=0.35;
 g.userData.t=0;
 return g;
}
function buildCity(level){
 if(cityGroup)scene.remove(cityGroup);
 cityGroup=new THREE.Group();scene.add(cityGroup);
 colliders=[];bones=[];markers=[];npcs=[];clouds=[];butterflies=[];birds=[];
 waterMeshes=[];tallGrassSpots=[];berryBushes=[];
 const L=LEVELS[level],rng=mulberry(L.seed*1000+17);
 scene.background=new THREE.Color(L.sky);
 scene.fog=new THREE.Fog(L.fog,120,420);
 scene.environment=envCube();
 hemi.color.setHex(0xcfeeff);hemi.groundColor.setHex(0x7ab85e);
 // pradera
 const ground=mesh(new THREE.PlaneGeometry(WORLD*2+90,WORLD*2+90),
  new THREE.MeshStandardMaterial({map:grassTexture(L),roughness:0.95}),0,-0.02,0,cityGroup);
 ground.rotation.x=-Math.PI/2;ground.castShadow=false;
 // caminos de tierra
 const dirtMat=new THREE.MeshStandardMaterial({map:dirtTexture(L),roughness:0.95});
 ROADS.forEach(r=>{
  [[r,0,7.5,WORLD*2],[0,r,WORLD*2,7.5]].forEach(([x,z,w,d])=>{
   const p=mesh(new THREE.PlaneGeometry(w,d),dirtMat,x,0.012,z,cityGroup);
   p.rotation.x=-Math.PI/2;p.castShadow=false;
  });
  // piedras del borde del camino
  for(let t=-WORLD+3;t<WORLD;t+=5.5){
   if(ROADS.some(o=>Math.abs(t-o)<5.5))continue;
   [-4.15,4.15].forEach(o=>{
    ellip(0.30+rng()*0.2,0.20,0.30+rng()*0.2,MAT.stone,r+o,0.10,t+rng()*2,cityGroup,12);
    ellip(0.30+rng()*0.2,0.20,0.30+rng()*0.2,MAT.stone,t+rng()*2,0.10,r+o,cityGroup,12);
   });
  }
 });
 // plaza central con fuente
 const plaza=mesh(new THREE.CylinderGeometry(11,11,0.16,44),MAT.stone,0,0.06,0,cityGroup);
 plaza.castShadow=false;
 mesh(new THREE.CylinderGeometry(3.1,3.5,0.85,32),MAT.stone,0,0.42,0,cityGroup);
 const fwater=mesh(new THREE.CircleGeometry(2.8,32),MAT.water,0,0.88,0,cityGroup);
 fwater.rotation.x=-Math.PI/2;fwater.castShadow=false;waterMeshes.push(fwater);
 mesh(new THREE.CylinderGeometry(0.20,0.32,2.0,16),MAT.stone,0,1.35,0,cityGroup);
 ellip(0.55,0.42,0.55,MAT.stone,0,2.5,0,cityGroup,20);
 const spray=halo(0xbfeeff,4.2,0.45);spray.position.set(0,3.1,0);cityGroup.add(spray);
 addCollider(0,0,7.2,7.2);
 // casas / parques / hierba alta por manzanas
 for(let bx=-2;bx<2;bx++)for(let bz=-2;bz<2;bz++){
  const cx=bx*36+18,cz=bz*36+18;
  const lots=[[cx-7.5,cz-7.5],[cx+7.5,cz-7.5],[cx-7.5,cz+7.5],[cx+7.5,cz+7.5]];
  lots.forEach(([x,z])=>{
   const roll=rng();
   if(roll<0.58)buildHouse(x,z-1.5,rng,L);
   else if(roll<0.80){buildTree(x-3,z-3,rng,L,true);buildTree(x+3.4,z+2.6,rng,L,false);
    buildTree(x+2.8,z-3.6,rng,L,false);buildTallGrass(x-2.5,z+3,rng,L);}
   else{buildTallGrass(x,z,rng,L);buildTree(x+4.4,z-4,rng,L,false);}
  });
 }
 // lago en una esquina según zona + río corto con puente
 const lakeSpots=[[54,-54],[-54,54],[54,54],[-54,-54],[54,-18]];
 const [lx,lz]=lakeSpots[level%lakeSpots.length];
 buildLake(lx,lz,11.5,rng,L);
 // árboles sueltos y farolas de pueblo
 for(let i=0;i<34;i++){
  const x=(rng()-0.5)*WORLD*1.86,z=(rng()-0.5)*WORLD*1.86;
  if(ROADS.some(r=>Math.abs(x-r)<6||Math.abs(z-r)<6))continue;
  if(Math.hypot(x-lx,z-lz)<17)continue;
  buildTree(x,z,rng,L,rng()<0.3);
 }
 const lampMat=new THREE.MeshStandardMaterial({color:0x2e7a5e,roughness:0.5,metalness:0.5});
 ROADS.forEach(r=>{for(let t=-84;t<=84;t+=28){
  if(ROADS.some(o=>Math.abs(t-o)<7))continue;
  [[r+4.6,t],[t,r-4.6]].forEach(([x,z])=>{
   mesh(new THREE.CylinderGeometry(0.07,0.10,3.6,10),lampMat,x,1.8,z,cityGroup);
   ellip(0.24,0.28,0.24,new THREE.MeshStandardMaterial({color:0xfff6d8,roughness:0.3,emissive:0xffedb8,emissiveIntensity:0.35}),x,3.78,z,cityGroup,18);
   mesh(new THREE.ConeGeometry(0.42,0.34,14),lampMat,x,4.12,z,cityGroup);
   addCollider(x,z,0.4,0.4);
  });
 }});
 // bancos y buzones
 for(let i=0;i<14;i++){
  const x=ROADS[(rng()*ROADS.length)|0]+(rng()<0.5?-5.2:5.2),z=(rng()-0.5)*WORLD*1.8;
  if(ROADS.some(o=>Math.abs(z-o)<6))continue;
  const bench=new THREE.Group();bench.position.set(x,0,z);bench.rotation.y=rng()*TAU;cityGroup.add(bench);
  mesh(new THREE.BoxGeometry(2.1,0.10,0.58),MAT.wood,0,0.48,0,bench);
  mesh(new THREE.BoxGeometry(2.1,0.55,0.09),MAT.wood,0,0.82,-0.28,bench);
  [-0.9,0.9].forEach(o=>mesh(new THREE.BoxGeometry(0.10,0.48,0.52),
   new THREE.MeshStandardMaterial({color:0x2e7a5e,roughness:0.5,metalness:0.5}),o,0.24,0,bench));
  addCollider(x,z,2.2,0.9);
 }
 buildFlowers(rng,L);
 // vecinos y Diva
 buildNPC(6.5,10.5,rng,'kid','LUCAS');
 buildNPC(-10.5,5.5,rng,'kid','MIA');
 buildNPC(42.5,-6.5,rng,'kid','HUGO');
 buildNPC(-42.5,30.5,rng,'kid','LUNA');
 buildNPC(6.5,58,rng,'diva','DIVA');
 buildBones(L,rng);buildHome(L);buildSkyAndNature(L,rng);
}
function boneMesh(){
 const g=new THREE.Group();
 const shaft=mesh(new THREE.CylinderGeometry(0.055,0.055,0.52,16),MAT.bone,0,0,0,g);
 shaft.rotation.z=Math.PI/2;
 [-0.27,0.27].forEach(x=>[-0.075,0.075].forEach(y=>ellip(0.095,0.095,0.095,MAT.bone,x,y,0,g,20)));
 const h=halo(0xffd23f,1.7,0.5);g.add(h);
 return g;
}
const BONE_SPOTS=[[6.5,54],[-42.5,6.5],[42.5,-24],[-6.5,-54],[78.5,18],[-78.5,-18],[18,78.5],[-18,-78.5],[54,42.5],[-54,-42.5]];
function buildBones(L,rng){
 for(let i=0;i<L.bones;i++){
  const [x,z]=BONE_SPOTS[(i*3+L.seed)%BONE_SPOTS.length];
  const g=boneMesh();g.position.set(x,0.55,z);g.rotation.y=rng()*TAU;
  cityGroup.add(g);
  bones.push({group:g,x,z,taken:false,hidden:true});
 }
}
let homePos=new THREE.Vector3(6.5,0,72);
function buildHome(L){
 homePos.set(6.5,0,72);
 const g=new THREE.Group();g.position.copy(homePos);cityGroup.add(g);
 mesh(new THREE.BoxGeometry(3.0,2.0,2.7),MAT.wood,0,1.0,0,g);
 const roof=mesh(new THREE.ConeGeometry(2.5,1.25,4),
  new THREE.MeshStandardMaterial({map:roofTexture(0xe2483d),roughness:0.75}),0,2.62,0,g);
 roof.rotation.y=Math.PI/4;roof.scale.set(1,1,0.92);roof.userData.baseScale={x:1,y:1,z:0.92};
 const door=mesh(new THREE.CircleGeometry(0.72,28),new THREE.MeshBasicMaterial({color:0x2a1a0e}),0,0.92,1.36,g);
 door.castShadow=false;
 const sign=new THREE.Mesh(new THREE.PlaneGeometry(2.6,0.8),
  new THREE.MeshBasicMaterial({map:signTexture('CASA DE BICHO','#ffd23f')}));
 sign.position.set(0,2.25,1.42);g.add(sign);
 // cuenco y hueso decorativo
 mesh(new THREE.CylinderGeometry(0.42,0.30,0.22,22),
  new THREE.MeshStandardMaterial({color:0x2f7fd0,roughness:0.4}),1.9,0.11,1.6,g);
 const hb=boneMesh();hb.position.set(-1.9,0.3,1.6);hb.rotation.z=0.4;g.add(hb);
 addCollider(homePos.x,homePos.z,3.4,3.1);
 homeBeacon=makeBeacon(0xffb347,2.6);homeBeacon.position.set(homePos.x,0,homePos.z+4.6);
 cityGroup.add(homeBeacon);
}
function makeBeacon(color,r){
 const g=new THREE.Group();
 const cyl=new THREE.Mesh(new THREE.CylinderGeometry(r,r,24,36,1,true),
  new THREE.MeshBasicMaterial({color,transparent:true,opacity:0.14,blending:THREE.AdditiveBlending,depthWrite:false,side:THREE.DoubleSide}));
 cyl.position.y=12;g.add(cyl);
 const ring=new THREE.Mesh(new THREE.TorusGeometry(r,0.10,12,48),
  new THREE.MeshBasicMaterial({color}));
 ring.rotation.x=Math.PI/2;ring.position.y=0.12;g.add(ring);
 const h=halo(color,r*3.0,0.45);h.position.y=1.4;g.add(h);
 g.userData={cyl,ring,color};
 return g;
}
function buildErebo(){return buildLovebird(0xd9d5cc);} // Erebo: gris blanquecino, único así

// ---------- Misiones (mundo libre) ----------
const MISSION_DEFS=[
 {id:'entrega',icon:'📦',name:'Entrega urgente',reward:30,color:0xffa53f,
  desc:'Recoge el paquete y llévalo a la casa marcada'},
 {id:'rastro',icon:'🐾',name:'Sigue el rastro',reward:35,color:0x2fb8a6,
  desc:'Sigue las huellas hasta el final'},
 {id:'erebo',icon:'🦜',name:'Rescata a Erebo',reward:50,color:0xb8c8d8,
  desc:'Erebo se ha escapado: encuéntralo en su percha'},
 {id:'carrera',icon:'🏁',name:'Carrera del pueblo',reward:45,color:0xff5e8a,
  desc:'Pasa por todos los aros antes de que acabe el tiempo'},
 {id:'bayas',icon:'🫐',name:'Bayas de la hierba alta',reward:40,color:0x3d7bff,
  desc:'Recoge bayas en los arbustos de la hierba alta'},
 {id:'huesos',icon:'🦴',name:'Huesos escondidos',reward:40,color:0xffcf3f,
  desc:'Encuentra los huesos escondidos (E para olfatear)'},
];
const MARKER_SPOTS=[[6.5,36],[-29.5,6.5],[42.5,42.5],[-42.5,-29.5],[6.5,-42.5],[-78.5,42.5]];
let mission=null,missionDone={};
function buildMarkers(L){
 markers=[];
 MISSION_DEFS.forEach((def,i)=>{
  const [x,z]=MARKER_SPOTS[i];
  const g=makeBeacon(def.color,1.7);g.position.set(x,0,z);cityGroup.add(g);
  const icon=halo(def.color,3.4,0.7);icon.position.set(x,3.1,z);cityGroup.add(icon);
  mesh(new THREE.CylinderGeometry(0.07,0.09,2.7,10),MAT.wood,x+1.9,1.35,z,cityGroup);
  const sign=new THREE.Mesh(new THREE.PlaneGeometry(2.7,0.84),
   new THREE.MeshBasicMaterial({map:signTexture(def.name.toUpperCase(),'#'+new THREE.Color(def.color).getHexString()),side:THREE.DoubleSide}));
  sign.position.set(x+1.9,2.9,z);cityGroup.add(sign);
  markers.push({def,x,z,group:g,icon,sign});
 });
}
function missionObjectiveText(){
 if(!mission)return 'Explora el pueblo · acércate a un marcador y pulsa E';
 const d=mission.def;
 if(d.id==='entrega')return mission.stage===0?'📦 Recoge el paquete':'📦 Lleva el paquete a la casa marcada';
 if(d.id==='rastro')return '🐾 Huella '+(mission.step+1)+' / '+mission.points.length;
 if(d.id==='erebo')return mission.stage===0?'🦜 Encuentra a Erebo':'🦜 ¡Erebo rescatado! Vuelve a casa con él';
 if(d.id==='carrera')return '🏁 Aro '+(mission.step+1)+' / '+mission.points.length+' · '+Math.max(0,mission.timeLeft).toFixed(0)+' s';
 if(d.id==='bayas')return '🫐 Arbustos de bayas: '+mission.count+' / '+mission.need+' · busca en la hierba alta';
 if(d.id==='huesos')return '🦴 Huesos: '+mission.count+' / '+mission.need+' · E olfatea';
 return d.name;
}
let targetBeacon=null,packageMesh=null;
function setTarget(x,z,color){
 if(targetBeacon)cityGroup.remove(targetBeacon);
 targetBeacon=makeBeacon(color||0xffd23f,2.2);
 targetBeacon.position.set(x,0,z);cityGroup.add(targetBeacon);
 mission.target={x,z};
}
function startMission(def){
 const L=LEVELS[currentLevel];
 mission={def,stage:0,step:0,count:0,points:[],timeLeft:0,target:null,need:L.bones};
 clearMissionProps();
 if(def.id==='entrega'){
  const p=randomSpot(30);setTarget(p.x,p.z,def.color);
  packageMesh=new THREE.Group();
  const box=roundedBox(0.62,0.5,0.62,new THREE.MeshStandardMaterial({color:0xc98d4e,roughness:0.8}));
  box.position.y=0.45;packageMesh.add(box);
  const tape=mesh(new THREE.BoxGeometry(0.64,0.1,0.2),new THREE.MeshBasicMaterial({color:def.color}),0,0.72,0,packageMesh);
  tape.castShadow=false;
  const h=halo(def.color,2.6,0.55);h.position.y=0.6;packageMesh.add(h);
  packageMesh.position.set(p.x,0,p.z);cityGroup.add(packageMesh);
 }else if(def.id==='rastro'||def.id==='carrera'){
  let x=P.pos.x,z=P.pos.z;
  const n=def.id==='rastro'?8:7;
  for(let i=0;i<n;i++){let ok=false;
   for(let tr=0;tr<40&&!ok;tr++){const a=Math.random()*TAU,d=26+Math.random()*22;
    const nx=clamp(x+Math.cos(a)*d,-WORLD+8,WORLD-8),nz=clamp(z+Math.sin(a)*d,-WORLD+8,WORLD-8);
    if(!colliders.some(c=>nx>c.minX-1.6&&nx<c.maxX+1.6&&nz>c.minZ-1.6&&nz<c.maxZ+1.6)){x=nx;z=nz;ok=true;}}
   mission.points.push({x,z});}
  if(def.id==='carrera')mission.timeLeft=75;
  buildTrail(mission.points,def.color);
  setTarget(mission.points[0].x,mission.points[0].z,def.color);
 }else if(def.id==='erebo'){
  const p=randomSpot(55);mission.ereboPos=p;setTarget(p.x,p.z,def.color);
  mesh(new THREE.CylinderGeometry(0.07,0.1,2.0,12),MAT.wood,p.x,1.0,p.z,cityGroup);
  const perch=mesh(new THREE.CylinderGeometry(0.05,0.05,1.1,10),MAT.wood,p.x,2.02,p.z,cityGroup);
  perch.rotation.z=Math.PI/2;
  erebo=buildErebo();erebo.position.set(p.x,2.16,p.z);cityGroup.add(erebo);
  addCollider(p.x,p.z,0.4,0.4);
 }else if(def.id==='bayas'){
  mission.need=Math.min(5,berryBushes.filter(b=>!b.taken).length);
  mission.count=0;
  if(mission.need<=0){toast('🫐 Ya recogiste todas las bayas de esta zona');mission=null;updateHUD();return;}
 }else if(def.id==='huesos'){
  mission.count=bones.filter(b=>b.taken).length;
  if(mission.count>=mission.need){completeMission();return;}
 }
 toast(def.icon+' '+def.name+' · recompensa '+def.reward+' 🦴');
 updateHUD();
}
function clearMissionProps(){
 if(targetBeacon&&cityGroup)cityGroup.remove(targetBeacon);targetBeacon=null;
 if(packageMesh&&cityGroup)cityGroup.remove(packageMesh);packageMesh=null;
 if(trailGroup&&cityGroup)cityGroup.remove(trailGroup);trailGroup=null;
}
function buildTrail(points,color){
 trailGroup=new THREE.Group();cityGroup.add(trailGroup);
 points.forEach((p,i)=>{
  const g=new THREE.Group();g.position.set(p.x,0.05,p.z);
  const next=points[i+1]||p;g.rotation.y=Math.atan2(next.x-p.x,next.z-p.z);
  const mat=new THREE.MeshBasicMaterial({color,transparent:true,opacity:0.92});
  const pad=new THREE.Mesh(new THREE.CircleGeometry(0.30,20),mat);
  pad.rotation.x=-Math.PI/2;pad.scale.set(1,1.25,1);pad.userData.baseScale={x:1,y:1.25,z:1};g.add(pad);
  [-0.30,-0.10,0.10,0.30].forEach(o=>{
   const toe=new THREE.Mesh(new THREE.CircleGeometry(0.11,14),mat);
   toe.rotation.x=-Math.PI/2;toe.position.set(o,0,0.46-Math.abs(o)*0.35);g.add(toe);});
  const h=halo(color,2.4,0.4);h.position.y=0.5;g.add(h);
  trailGroup.add(g);
 });
}
function randomSpot(minDist){
 for(let tries=0;tries<60;tries++){
  const x=(Math.random()-0.5)*WORLD*1.8,z=(Math.random()-0.5)*WORLD*1.8;
  if(Math.hypot(x-P.pos.x,z-P.pos.z)<(minDist||20))continue;
  if(colliders.some(c=>x>c.minX-1.5&&x<c.maxX+1.5&&z>c.minZ-1.5&&z<c.maxZ+1.5))continue;
  return{x,z};
 }
 return{x:6.5,z:0};
}
function completeMission(){
 if(!mission)return;
 const def=mission.def;
 totalRewards+=def.reward;
 missionDone[currentLevel+':'+def.id]=true;
 const doneCount=MISSION_DEFS.filter(d=>missionDone[currentLevel+':'+d.id]).length;
 toast('🎉 ¡'+def.name+' completada! +'+def.reward+' 🦴 ('+doneCount+'/6 de la zona)');
 sfx('win');
 if(doneCount>=MISSION_DEFS.length&&!completedLevels[currentLevel]){
  completedLevels[currentLevel]=true;
  if(currentLevel+1<LEVELS.length)unlockedLevels=Math.max(unlockedLevels,currentLevel+2);
  setTimeout(()=>{if(state==='playing')finishLevel();},900);
 }
 mission=null;clearMissionProps();saveProgress();updateHUD();refreshMenu();
}
function failMission(msg){
 toast('💨 '+msg);sfx('fail');mission=null;clearMissionProps();updateHUD();
}
function updateMission(dt){
 if(!mission)return;
 const d=mission.def,px=P.pos.x,pz=P.pos.z;
 if(d.id==='carrera'){
  mission.timeLeft-=dt;
  if(mission.timeLeft<=0){failMission('Se acabó el tiempo de la carrera');return;}
 }
 if(d.id==='bayas'){
  for(const bush of berryBushes){
   if(bush.taken)continue;
   if(Math.hypot(px-bush.x,pz-bush.z)<1.9){
    bush.taken=true;bush.berries.forEach(b=>b.visible=false);
    mission.count++;sfx('pick');
    toast('🫐 ¡Bayas recogidas! '+mission.count+' / '+mission.need);
    if(mission.count>=mission.need){completeMission();return;}
    updateHUD();
   }
  }
  return;
 }
 if(!mission.target)return;
 const dist=Math.hypot(px-mission.target.x,pz-mission.target.z);
 if(dist>3.0)return;
 if(d.id==='entrega'){
  if(mission.stage===0){mission.stage=1;sfx('pick');
   if(packageMesh){cityGroup.remove(packageMesh);packageMesh=null;}
   const p=randomSpot(45);setTarget(p.x,p.z,d.color);toast('📦 ¡Paquete recogido! A la casa marcada');}
  else completeMission();
 }else if(d.id==='rastro'||d.id==='carrera'){
  mission.step++;sfx('pick');
  if(mission.step>=mission.points.length)completeMission();
  else setTarget(mission.points[mission.step].x,mission.points[mission.step].z,d.color);
 }else if(d.id==='erebo'){
  if(mission.stage===0){mission.stage=1;sfx('chirp');
   toast('🦜 ¡Erebo! Vuelve a casa y te sigue volando');
   setTarget(homePos.x,homePos.z+4.6,d.color);}
  else completeMission();
 }
 updateHUD();
}

// ---------- Jugador ----------
const P={pos:new THREE.Vector3(0,0,62),vel:new THREE.Vector3(),yaw:Math.PI,speed:0,
 grounded:true,vy:0,runPhase:0};
const keys={};
let camYaw=0,camPitch=0.32,elapsed=0,bonesGot=0,sniffCd=0;
function moveDir(){
 let f=0,s=0;
 if(keys.KeyW||keys.ArrowUp)f+=1;
 if(keys.KeyS||keys.ArrowDown)f-=1;
 if(keys.KeyA||keys.ArrowLeft)s-=1;
 if(keys.KeyD||keys.ArrowRight)s+=1;
 return{f,s};
}
function collide(pos,r){
 pos.x=clamp(pos.x,-WORLD+1.2,WORLD-1.2);
 pos.z=clamp(pos.z,-WORLD+1.2,WORLD-1.2);
 for(let iter=0;iter<3;iter++){
  for(const c of colliders){
   const nx=clamp(pos.x,c.minX,c.maxX),nz=clamp(pos.z,c.minZ,c.maxZ);
   let dx=pos.x-nx,dz=pos.z-nz;const d2=dx*dx+dz*dz;
   if(d2>r*r)continue;
   if(d2>1e-6){const d=Math.sqrt(d2);pos.x=nx+dx/d*r;pos.z=nz+dz/d*r;}
   else{
    const left=pos.x-c.minX,right=c.maxX-pos.x,top=pos.z-c.minZ,bottom=c.maxZ-pos.z;
    const m=Math.min(left,right,top,bottom);
    if(m===left)pos.x=c.minX-r;else if(m===right)pos.x=c.maxX+r;
    else if(m===top)pos.z=c.minZ-r;else pos.z=c.maxZ+r;
   }
  }
 }
}
function stepPlayer(dt){
 const steps=Math.max(1,Math.ceil(dt/(1/120))),h=dt/steps;
 for(let i=0;i<steps;i++)stepOnce(h);
}
function stepOnce(dt){
 const{f,s}=moveDir();
 const sprint=keys.ShiftLeft||keys.ShiftRight;
 const maxSpeed=sprint?11.5:6.8;
 let tx=0,tz=0;
 if(f||s){
  const len=Math.hypot(f,s),nf=f/len,ns=s/len;
  const sin=Math.sin(camYaw),cos=Math.cos(camYaw);
  tx=(-sin*nf+cos*ns)*maxSpeed;
  tz=(-cos*nf-sin*ns)*maxSpeed;
 }
 const accel=P.grounded?26:8;
 P.vel.x+=clamp(tx-P.vel.x,-accel*dt,accel*dt);
 P.vel.z+=clamp(tz-P.vel.z,-accel*dt,accel*dt);
 P.pos.x+=P.vel.x*dt;P.pos.z+=P.vel.z*dt;
 collide(P.pos,0.46);
 if(!P.grounded||P.pos.y>0){
  P.vy-=19*dt;P.pos.y+=P.vy*dt;
  if(P.pos.y<=0){P.pos.y=0;P.vy=0;P.grounded=true;}
 }
 P.speed=Math.hypot(P.vel.x,P.vel.z);
 if(P.speed>0.4){
  const targetYaw=Math.atan2(P.vel.x,P.vel.z);
  P.yaw=angLerp(P.yaw,targetYaw,Math.min(1,dt*9));
 }
}
function jump(){if(P.grounded&&state==='playing'){P.vy=5.4;P.grounded=false;sfx('jump');}}

// ---------- Mundo vivo ----------
function updateWorld(dt){
 // agua animada
 waterTex.offset.x=(waterTex.offset.x+dt*0.018)%1;
 waterTex.offset.y=(waterTex.offset.y+dt*0.011)%1;
 // nubes en movimiento
 for(const cloud of clouds){
  cloud.position.x+=cloud.userData.speed*dt;
  if(cloud.position.x>270)cloud.position.x=-270;
 }
 // mariposas
 for(const b of butterflies){
  const t=elapsed+b.userData.phase;
  b.position.x=b.userData.cx+Math.sin(t*0.35)*7;
  b.position.z=b.userData.cz+Math.cos(t*0.27)*7;
  b.position.y=1.1+Math.sin(t*2.1)*0.4;
  b.rotation.y=Math.atan2(Math.cos(t*0.35),-Math.sin(t*0.27));
  const flap=Math.sin(elapsed*22+b.userData.phase)*0.9;
  if(b.userData['w-1'])b.userData['w-1'].rotation.y=flap;
  if(b.userData['w1'])b.userData['w1'].rotation.y=-flap;
 }
 // patos en el lago y agapornis en bandada
 for(const bird of birds){
  const u=bird.userData;
  if(u.cx!==undefined){ // pato nadando en círculo
   u.phase+=dt*u.speed;
   bird.position.x=u.cx+Math.cos(u.phase)*u.r;
   bird.position.z=u.cz+Math.sin(u.phase)*u.r;
   bird.position.y=0.22+Math.sin(elapsed*2.4+u.phase*7)*0.03;
   bird.rotation.y=-u.phase;
  }else if(u.r!==undefined){ // agapornis volando
   u.phase+=dt*u.speed;
   bird.position.x=Math.cos(u.phase)*u.r;
   bird.position.z=Math.sin(u.phase)*u.r;
   bird.position.y=u.h+Math.sin(elapsed*1.6+u.phase*9)*1.1;
   bird.rotation.y=-u.phase+Math.PI/2;
   const flap=Math.sin(elapsed*24+u.phase*20)*0.85;
   if(bird.userData['wing-1'])bird.userData['wing-1'].rotation.z=-0.25-flap;
   if(bird.userData['wing1'])bird.userData['wing1'].rotation.z=0.25+flap;
  }
 }
 // vecinos paseando y saludando
 for(const npc of npcs){
  const t=elapsed*0.22+npc.phase;
  npc.group.position.x=npc.homeX+Math.sin(t)*3.2;
  npc.group.position.z=npc.homeZ+Math.cos(t*0.8)*2.4;
  npc.group.position.y=Math.abs(Math.sin(elapsed*5+npc.phase))*0.045;
  npc.group.rotation.y=Math.atan2(Math.cos(t),-Math.sin(t*0.8)*0.8);
  if(npc.group.userData.sign)
   npc.group.userData.sign.rotation.y=Math.atan2(camera.position.x-npc.group.position.x,
    camera.position.z-npc.group.position.z)-npc.group.rotation.y;
  if(npc.kind==='diva'&&npc.group.userData.tail)
   npc.group.userData.tail.rotation.y=Math.sin(elapsed*9+npc.phase)*0.6;
  if(npc.talkCd>0)npc.talkCd-=dt;
  if(state==='playing'&&npc.talkCd<=0&&
   Math.hypot(P.pos.x-npc.group.position.x,P.pos.z-npc.group.position.z)<3.4){
   npc.talkCd=14;sfx('chirp');
   toast(npc.kind==='diva'?'🐶 Diva: ¡Guau, Bicho! ¿Jugamos?':
    '🧒 '+npc.name+': ¡Hola, Bicho! Qué buen día hace ☀️');
  }
 }
 // huesos escondidos
 for(const b of bones){
  if(b.taken)continue;
  b.group.rotation.y+=dt*1.6;
  b.group.position.y=0.55+Math.sin(elapsed*2.4+b.x)*0.10;
  if(Math.hypot(P.pos.x-b.x,P.pos.z-b.z)<1.5&&P.pos.y<1.2){
   b.taken=true;b.group.visible=false;bonesGot++;sfx('pick');
   if(mission&&mission.def.id==='huesos'){
    mission.count=bones.filter(x=>x.taken).length;
    if(mission.count>=mission.need)completeMission();
   }
   toast('🦴 Hueso encontrado ('+bonesGot+' / '+bones.length+')');
   updateHUD();
  }
 }
 for(const m of markers){
  const done=missionDone[currentLevel+':'+m.def.id];
  m.group.visible=!mission||mission.def!==m.def;
  m.icon.position.y=3.1+Math.sin(elapsed*2.2+m.x)*0.22;
  m.icon.material.opacity=done?0.35:0.7;
  m.sign.rotation.y=Math.atan2(camera.position.x-m.sign.position.x,camera.position.z-m.sign.position.z);
  if(m.group.userData.ring)m.group.userData.ring.scale.setScalar(1+Math.sin(elapsed*3)*0.07);
 }
 if(targetBeacon&&targetBeacon.userData.ring)
  targetBeacon.userData.ring.scale.setScalar(1+Math.sin(elapsed*4)*0.10);
 if(homeBeacon&&homeBeacon.userData.ring)
  homeBeacon.userData.ring.scale.setScalar(1+Math.sin(elapsed*2.6)*0.06);
 if(erebo){
  erebo.userData.t+=dt;
  const t=erebo.userData.t;
  if(mission&&mission.def.id==='erebo'&&mission.stage===1){
   const tx=P.pos.x+Math.sin(t*1.7)*1.6,tz=P.pos.z+Math.cos(t*1.7)*1.6,ty=2.3+Math.sin(t*3.1)*0.35;
   erebo.position.x=lerp(erebo.position.x,tx,Math.min(1,dt*2.6));
   erebo.position.y=lerp(erebo.position.y,ty,Math.min(1,dt*2.6));
   erebo.position.z=lerp(erebo.position.z,tz,Math.min(1,dt*2.6));
   erebo.rotation.y=Math.atan2(P.pos.x-erebo.position.x,P.pos.z-erebo.position.z);
   const flap=Math.sin(t*26)*0.85;
   if(erebo.userData['wing-1'])erebo.userData['wing-1'].rotation.z=-0.25-flap;
   if(erebo.userData['wing1'])erebo.userData['wing1'].rotation.z=0.25+flap;
  }else{
   erebo.rotation.y=Math.sin(t*0.7)*0.8;
   erebo.position.y=2.16+Math.abs(Math.sin(t*2.2))*0.03;
  }
 }
 sun.position.set(P.pos.x+45,80,P.pos.z+25);
 sun.target.position.copy(P.pos);
 updateMission(dt);
}
// ---------- Animación de Bicho ----------
// Ninguna escala se sobrescribe: siempre escala base × factor.
let animT=0;
function animateDog(dt){
 animT+=dt;
 // velocidad suavizada: las transiciones de marcha no dan tirones
 const blendK=Math.min(1,dt*5.5);
 dogParts.animSpeed=lerp(dogParts.animSpeed||0,P.speed,blendK);
 const speed=dogParts.animSpeed;
 const run=clamp(speed/11.5,0,1);
 const trot=clamp((speed-2.2)/4.5,0,1);          // peso del trote
 const gallopW=clamp((speed-8.2)/2.6,0,1);       // peso del galope
 P.runPhase+=dt*(2.0+speed*1.5);
 const ph=P.runPhase;
 dog.position.copy(P.pos);
 dog.rotation.y=P.yaw;
 // inclinación al girar (lean) según velocidad de giro
 let yawVel=0;
 if(dt>0){let d=(P.yaw-(dogParts.prevYaw||0))%TAU;
  if(d>Math.PI)d-=TAU;if(d<-Math.PI)d+=TAU;yawVel=d/dt;}
 dogParts.prevYaw=P.yaw;
 dogParts.lean=lerp(dogParts.lean||0,clamp(-yawVel*0.055,-0.22,0.22)*clamp(speed/6,0,1),Math.min(1,dt*6));
 const body=dogParts.body;
 // aterrizaje: pequeño squash elástico (solo el grupo, nunca escalas de malla)
 if(P.grounded&&!dogParts.wasGrounded)dogParts.squash=1;
 dogParts.wasGrounded=P.grounded;
 dogParts.squash=Math.max(0,(dogParts.squash||0)-dt*5);
 const squash=1-Math.sin(Math.min(1,dogParts.squash)*Math.PI)*0.07;
 const bounce=Math.sin(ph*2)*(0.010+run*0.04)+gallopW*Math.sin(ph)*0.055;
 body.position.y=0.50+bounce+(P.grounded?0:0.035);
 body.rotation.x=gallopW*Math.sin(ph+0.4)*0.14
  +(1-gallopW)*(speed>0.5?Math.sin(ph*2+0.3)*0.028:Math.sin(animT*1.8)*0.01)
  +(P.grounded?0:-0.1);
 body.rotation.z=(speed>0.5?Math.sin(ph)*0.032*(1-gallopW*0.6):0)+dogParts.lean;
 body.rotation.y=speed>0.5?Math.sin(ph)*0.03:0;
 // respiración: pecho que se expande, más rápido tras correr
 const breathRate=2.0+run*5.5;
 const breath=1+Math.sin(animT*breathRate)*0.014*(1-run*0.55);
 body.scale.set(breath,squash*(2-breath)*0.5+0.5,1);
 // --- Patas: mezcla paseo (4 tiempos) → trote (diagonales) → galope ---
 const walkPh=[0,Math.PI,Math.PI*1.5,Math.PI*0.5];
 const trotPh=[0,Math.PI,Math.PI,0];
 const gallopPh=[0,0.4,Math.PI,Math.PI+0.4];
 dogParts.legs.forEach((leg,i)=>{
  let phase=walkPh[i]*(1-trot)+trotPh[i]*trot;
  phase=phase*(1-gallopW)+gallopPh[i]*gallopW;
  const p=ph+phase;
  const amp=speed>0.35?(0.34+run*0.58):0;
  // balanceo asimétrico: avance rápido, apoyo más largo
  const swing=Math.sin(p)*amp+Math.sin(p*2)*amp*0.12;
  const airHip=leg.front?-0.6:0.5;
  leg.hip.rotation.x=lerp(leg.hip.rotation.x,P.grounded?swing:airHip,Math.min(1,dt*20));
  // flexión: delantera pliega al avanzar; trasera empuja con el corvejón
  const lift=Math.max(0,Math.sin(p-1.05));
  const bend=speed>0.35?lift*(0.5+run*0.75):0.05;
  const airKnee=leg.front?0.75:-0.55;
  leg.knee.rotation.x=lerp(leg.knee.rotation.x,
   P.grounded?(leg.front?bend:-bend*0.85):airKnee,Math.min(1,dt*20));
  // zarpa: se mantiene plana en apoyo y se relaja en el aire
  const pawTarget=-(leg.hip.rotation.x+leg.knee.rotation.x)*0.6
   +(speed>0.35?Math.max(0,Math.sin(p-2.2))*0.35:0);
  leg.paw.rotation.x=lerp(leg.paw.rotation.x,pawTarget,Math.min(1,dt*16));
 });
 // --- Cabeza: contrarresta el lomo; en reposo mira y olfatea ---
 const head=dogParts.head;
 const sniff=speed<0.4?Math.max(0,Math.sin(animT*0.45+1.7))**6:0;
 head.rotation.x=(speed>0.5?Math.sin(ph*2+0.9)*0.055-gallopW*0.08
   :-0.04+Math.sin(animT*0.9)*0.045+sniff*(0.42+Math.sin(animT*11)*0.05))
  +(P.grounded?0:-0.16);
 head.rotation.y=speed>0.5?Math.sin(ph)*0.035:Math.sin(animT*0.5)*0.3*(1-sniff);
 head.rotation.z=dogParts.lean*-0.45;
 head.position.y=0.315+Math.sin(ph*2+0.5)*(0.005+run*0.018)-sniff*0.05;
 head.position.z=0.58+gallopW*Math.sin(ph+0.4)*0.03;
 // lengua: jadeo según esfuerzo; escala base (0.012 en Y) multiplicada, nunca sustituida
 const tongue=dogParts.tongue;
 const pant=clamp((speed-3.2)/5,0,1);
 tongue.visible=pant>0.05||Math.sin(animT*0.4)>0.55;
 const tb=tongue.userData.baseScale;
 const pantPulse=1+Math.sin(animT*(7+pant*6))*0.35*(0.35+pant*0.65);
 tongue.scale.set(tb.x*(0.8+pant*0.35),tb.y*Math.min(1.35,pantPulse),
  tb.z*(tongue.visible?(0.75+pant*0.45):0.5));
 tongue.rotation.x=0.38+pant*0.22+Math.sin(animT*(7+pant*6))*0.05;
 dogParts.jaw.position.y=-0.158-(tongue.visible?0.012+pant*0.014:0)
  +Math.sin(animT*(7+pant*6))*0.004*pant;
 // orejas con muelle en dos ejes (rebotan con la zancada, se pegan al galopar)
 dogParts.ears.forEach(ear=>{
  const targetX=(P.grounded?Math.sin(ph*2+ear.side*0.7)*0.11*run:-0.55)-run*0.2-gallopW*0.18;
  const targetZ=ear.side*(0.10+run*0.07+Math.sin(ph+ear.side)*0.03*run);
  ear.vel+=(targetX-ear.ang)*dt*95;ear.vel*=Math.pow(0.0009,dt);ear.ang+=ear.vel*dt;
  ear.velZ+=(targetZ-ear.angZ)*dt*80;ear.velZ*=Math.pow(0.0012,dt);ear.angZ+=ear.velZ*dt;
  ear.g.rotation.x=-0.06+ear.ang;
  ear.g.rotation.z=ear.angZ;
 });
 // cola: meneo alegre con onda que recorre los segmentos
 const happy=mission?1.45:1;
 const wagRate=(4.2+run*4.6)*happy;
 dogParts.tailBase.rotation.y=Math.sin(animT*wagRate)*(0.34+run*0.24);
 dogParts.tailBase.rotation.x=-0.5-run*0.3+gallopW*Math.sin(ph)*0.12;
 dogParts.tail.forEach((seg,i)=>{
  seg.rotation.y=Math.sin(animT*wagRate-i*0.62)*(0.26+i*0.035);
  seg.rotation.x=0.085+Math.sin(ph*1.0-i*0.45)*0.06*run
   +Math.sin(animT*wagRate*0.5-i*0.5)*0.03;
 });
 // parpadeo suave: párpado base Y=0.014 × factor (máx 2.6), nunca valor absoluto
 dogParts.blink-=dt;
 if(dogParts.blink<-2.4-Math.random()*2.2)dogParts.blink=0.22;
 let lidFactor=1;
 if(dogParts.blink>0){
  const t=1-dogParts.blink/0.22;                 // 0→1 durante el parpadeo
  lidFactor=1+Math.sin(Math.min(1,t)*Math.PI)*1.6; // pico 2.6
 }
 dogParts.eyes.forEach(e=>{
  const lb=e.lid.userData.baseScale;
  e.lid.scale.set(lb.x,lb.y*lidFactor,lb.z);
  e.lid.position.y=0.03-(lidFactor-1)*0.011;
  if(e.lidLow){const ub=e.lidLow.userData.baseScale;
   e.lidLow.scale.set(ub.x,ub.y*(1+(lidFactor-1)*0.5),ub.z);}
 });
 // luces de contorno/relleno y sombra de contacto siguen a Bicho
 if(dogParts.rim){
  dogParts.rim.position.set(P.pos.x-6,7,P.pos.z-8);
  dogParts.rim.target.position.set(P.pos.x,0.6,P.pos.z);
  dogParts.fill.position.set(P.pos.x+6,4,P.pos.z+8);
  dogParts.fill.target.position.set(P.pos.x,0.6,P.pos.z);
 }
 if(dogParts.contact){
  dogParts.contact.position.x=P.pos.x;dogParts.contact.position.z=P.pos.z;
  const h=clamp(P.pos.y,0,3);
  dogParts.contact.material.opacity=0.34-h*0.07;
 }
}
function updateCamera(dt){
 const dist=7.2,height=2.6;
 const tx=P.pos.x+Math.sin(camYaw)*Math.cos(camPitch)*dist;
 const tz=P.pos.z+Math.cos(camYaw)*Math.cos(camPitch)*dist;
 const ty=P.pos.y+height+Math.sin(camPitch)*dist;
 const k=state==='menu'?Math.min(1,dt*1.2):Math.min(1,dt*7);
 camera.position.x=lerp(camera.position.x,tx,k);
 camera.position.y=lerp(camera.position.y,Math.max(1.1,ty),k);
 camera.position.z=lerp(camera.position.z,tz,k);
 camera.lookAt(P.pos.x,P.pos.y+0.95,P.pos.z);
 if(state==='menu')camYaw+=dt*0.14;
}
// ---------- HUD / minimapa ----------
let toastTimer=0;
function toast(msg){const t=$('toast');if(t){t.textContent=msg;t.style.opacity=1;}toastTimer=3.2;}
function updateHUD(){
 const L=LEVELS[currentLevel];
 if($('district'))$('district').textContent=L.name.toUpperCase()+' · 🦴 '+totalRewards;
 if($('bones'))$('bones').textContent='🦴 '+bonesGot+' / '+bones.length;
 if($('objective'))$('objective').textContent=missionObjectiveText();
 const done=MISSION_DEFS.filter(d=>missionDone[currentLevel+':'+d.id]).length;
 if($('combo'))$('combo').textContent='Misiones de la zona: '+done+' / 6';
 if($('best'))$('best').textContent=bestTimes[currentLevel]?'Récord zona: '+fmt(bestTimes[currentLevel]):'';
}
function drawMinimap(){
 const c=$('minimap');if(!c||!c.getContext)return;
 let g;try{g=c.getContext('2d');}catch(e){return;}
 if(!g||!g.fillRect)return;
 const S=150,sc=S/(WORLD*2);
 g.fillStyle='#57b83e';g.fillRect(0,0,S,S);
 g.strokeStyle='#e8cf9a';g.lineWidth=6;
 ROADS.forEach(r=>{g.beginPath();g.moveTo((r+WORLD)*sc,0);g.lineTo((r+WORLD)*sc,S);g.stroke();
  g.beginPath();g.moveTo(0,(r+WORLD)*sc);g.lineTo(S,(r+WORLD)*sc);g.stroke();});
 const dot=(x,z,color,r)=>{g.fillStyle=color;g.beginPath();
  g.arc((x+WORLD)*sc,(z+WORLD)*sc,r,0,TAU);g.fill();};
 bones.forEach(b=>{if(!b.taken)dot(b.x,b.z,'#ffd23f',2.4);});
 berryBushes.forEach(b=>{if(!b.taken)dot(b.x,b.z,'#3d7bff',2.6);});
 markers.forEach(m=>{if(!missionDone[currentLevel+':'+m.def.id])
  dot(m.x,m.z,'#'+new THREE.Color(m.def.color).getHexString(),4);});
 if(mission&&mission.target)dot(mission.target.x,mission.target.z,'#ffffff',5);
 dot(homePos.x,homePos.z,'#e2483d',4);
 const bx=(P.pos.x+WORLD)*sc,bz=(P.pos.z+WORLD)*sc;
 g.fillStyle='#ffffff';g.beginPath();g.arc(bx,bz,4.2,0,TAU);g.fill();
 g.strokeStyle='#ff7a1a';g.lineWidth=2.4;g.beginPath();g.moveTo(bx,bz);
 g.lineTo(bx+Math.sin(P.yaw)*11,bz+Math.cos(P.yaw)*11);g.stroke();
}
// ---------- Sonido procedural ----------
let audioCtx=null;
function ensureAudio(){
 if(audioCtx||typeof AudioContext==='undefined')return;
 try{audioCtx=new AudioContext();
  const len=audioCtx.sampleRate*2,buf=audioCtx.createBuffer(1,len,audioCtx.sampleRate);
  const data=buf.getChannelData(0);for(let i=0;i<len;i++)data[i]=(Math.random()*2-1)*0.2;
  const src=audioCtx.createBufferSource();src.buffer=buf;src.loop=true;
  const filt=audioCtx.createBiquadFilter();filt.type='lowpass';filt.frequency.value=420;
  const gain=audioCtx.createGain();gain.gain.value=0.012; // brisa suave
  src.connect(filt).connect(gain).connect(audioCtx.destination);src.start();
 }catch(e){}
}
function tone(freq,dur,type,vol,slide){
 if(!audioCtx)return;
 const o=audioCtx.createOscillator(),g=audioCtx.createGain();
 o.type=type||'sine';o.frequency.value=freq;
 if(slide)o.frequency.exponentialRampToValueAtTime(slide,audioCtx.currentTime+dur);
 g.gain.setValueAtTime(vol||0.12,audioCtx.currentTime);
 g.gain.exponentialRampToValueAtTime(0.001,audioCtx.currentTime+dur);
 o.connect(g).connect(audioCtx.destination);o.start();o.stop(audioCtx.currentTime+dur);
}
function sfx(kind){
 ensureAudio();if(!audioCtx)return;
 if(kind==='pick'){tone(880,0.14,'sine',0.12,1320);}
 else if(kind==='win'){[523,659,784,1046].forEach((f,i)=>setTimeout(()=>tone(f,0.32,'triangle',0.14),i*110));}
 else if(kind==='fail'){tone(300,0.4,'sawtooth',0.06,170);}
 else if(kind==='jump'){tone(320,0.16,'sine',0.07,560);}
 else if(kind==='chirp'){[1560,1980,1560,2340].forEach((f,i)=>setTimeout(()=>tone(f,0.10,'sine',0.08),i*95));}
 else if(kind==='bark'){tone(210,0.13,'square',0.10,120);setTimeout(()=>tone(240,0.13,'square',0.10,130),170);}
}
// ---------- Flujo de partida ----------
function loadLevel(level){
 currentLevel=clamp(level,0,LEVELS.length-1);
 mission=null;elapsed=0;bonesGot=0;sniffCd=0;erebo=null;
 buildCity(currentLevel);buildMarkers(LEVELS[currentLevel]);
 P.pos.set(0,0,62);P.vel.set(0,0,0);P.yaw=Math.PI;P.vy=0;P.grounded=true;
 camYaw=0;camPitch=0.32;
 dog.position.copy(P.pos);dog.rotation.y=P.yaw;
 updateHUD();refreshMenu();
}
function startGame(){
 ensureAudio();
 state='playing';
 $('menu').classList.add('hidden');$('finish').classList.add('hidden');
 $('pause').classList.add('hidden');$('hud').classList.remove('hidden');
 elapsed=0;updateHUD();
 toast('🐶 Mundo libre: acércate a un marcador y pulsa E');
 if(renderer.domElement.requestPointerLock&&document.pointerLockElement!==renderer.domElement){
  try{renderer.domElement.requestPointerLock();}catch(e){}
 }
}
function finishLevel(){
 state='finished';
 const t=elapsed;
 if(!bestTimes[currentLevel]||t<bestTimes[currentLevel])bestTimes[currentLevel]=t;
 saveProgress();
 const rank=t<420?'S':t<600?'A':t<900?'B':'C';
 $('rank').textContent=rank;
 $('finish-kicker').textContent='¡'+LEVELS[currentLevel].name.toUpperCase()+' COMPLETADO!';
 $('finish-stats').innerHTML='6 misiones de la zona completadas<br>Tiempo: <b>'+fmt(t)+
  '</b> · Huesos: <b>'+bonesGot+' / '+bones.length+'</b><br>Recompensas totales: <b>'+totalRewards+' 🦴</b>';
 $('next').style.display=currentLevel+1<LEVELS.length?'':'none';
 $('finish').classList.remove('hidden');$('hud').classList.add('hidden');
 if(document.exitPointerLock)document.exitPointerLock();
 refreshMenu();
}
function toMenu(){
 state='menu';mission=null;clearMissionProps();
 $('pause').classList.add('hidden');$('finish').classList.add('hidden');
 $('hud').classList.add('hidden');$('menu').classList.remove('hidden');
 if(document.exitPointerLock)document.exitPointerLock();
 loadLevel(currentLevel);
}
function refreshMenu(){
 document.querySelectorAll('.lbtn').forEach(b=>{
  const i=parseInt(b.dataset.level,10);
  b.classList.toggle('active',i===currentLevel);
  b.classList.toggle('locked',i>=unlockedLevels);
  b.classList.toggle('done',!!completedLevels[i]);
  b.textContent=(i+1)+' · '+LEVELS[i].name+(completedLevels[i]?' ✓':i>=unlockedLevels?' 🔒':'');
 });
 document.querySelectorAll('.qbtn').forEach(b=>b.classList.toggle('active',b.dataset.quality===qualityName));
 const mb=$('menu-best');
 if(mb)mb.textContent='Recompensas: '+totalRewards+' 🦴 · Zonas completadas: '+
  Object.keys(completedLevels).length+' / '+LEVELS.length;
}
function applyQuality(name){
 qualityName=name;
 const dpr=typeof devicePixelRatio!=='undefined'?devicePixelRatio:1;
 const ratio=name==='ultra'?Math.min(dpr*1.35,2.6):name==='alta'?Math.min(dpr,1.8):1;
 renderer.setPixelRatio(ratio);
 renderer.setSize(innerWidth,innerHeight);
 const shadow=name==='ultra'?4096:name==='alta'?2048:1024;
 if(sun.shadow.mapSize.x!==shadow){
  sun.shadow.mapSize.set(shadow,shadow);
  if(sun.shadow.map){sun.shadow.map.dispose();sun.shadow.map=null;}
 }
 refreshMenu();
}
function nearestMarker(){
 let best=null,bd=1e9;
 for(const m of markers){const d=Math.hypot(P.pos.x-m.x,P.pos.z-m.z);
  if(d<bd){bd=d;best=m;}}
 return{marker:best,dist:bd};
}
function interact(){
 if(state!=='playing')return;
 if(!mission){
  const{marker,dist}=nearestMarker();
  if(marker&&dist<4.2){startMission(marker.def);return;}
 }
 if(sniffCd>0)return;sniffCd=1.2;sfx('chirp');
 let best=null,bd=1e9;
 for(const b of bones){if(b.taken)continue;
  const d=Math.hypot(P.pos.x-b.x,P.pos.z-b.z);if(d<bd){bd=d;best=b;}}
 if(best){
  const ang=Math.atan2(best.x-P.pos.x,best.z-P.pos.z);
  const dirs=['norte','noreste','este','sureste','sur','suroeste','oeste','noroeste'];
  const idx=Math.round(((ang+Math.PI)/TAU)*8)%8;
  toast('👃 Huele a hueso hacia el '+dirs[idx]+' · a '+Math.round(bd)+' m');
  if(mission&&mission.def.id==='huesos')setTarget(best.x,best.z,mission.def.color);
 }else toast('👃 Ya no quedan huesos escondidos aquí');
}
addEventListener('keydown',e=>{
 keys[e.code]=true;
 if(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Space'].includes(e.code)&&e.preventDefault)e.preventDefault();
 if(e.code==='Space')jump();
 if(e.code==='KeyE')interact();
 if(e.code==='KeyB'&&state==='playing'){sfx('bark');toast('🐶 ¡Guau!');}
 if(e.code==='KeyR'&&state==='playing'){
  P.pos.set(homePos.x,0,homePos.z+6);P.vel.set(0,0,0);toast('🏠 De vuelta en casa');}
 if(e.code==='Escape'){
  if(state==='playing'){state='paused';$('pause').classList.remove('hidden');
   if(document.exitPointerLock)document.exitPointerLock();}
  else if(state==='paused'){state='playing';$('pause').classList.add('hidden');}
 }
});
addEventListener('keyup',e=>{keys[e.code]=false;});
addEventListener('mousemove',e=>{
 if(state!=='playing'||document.pointerLockElement!==renderer.domElement)return;
 camYaw-=e.movementX*0.0026;
 camPitch=clamp(camPitch+e.movementY*0.0022,-0.08,0.95);
});
addEventListener('resize',()=>{camera.aspect=innerWidth/innerHeight;
 camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight);});
function bind(id,fn){const el=$(id);if(el&&el.addEventListener)el.addEventListener('click',fn);}
bind('play',startGame);
bind('resume',()=>{state='playing';$('pause').classList.add('hidden');});
bind('restart',()=>{loadLevel(currentLevel);startGame();});
bind('pause-menu',toMenu);
bind('next',()=>{loadLevel(currentLevel+1);startGame();});
bind('again',()=>{loadLevel(currentLevel);startGame();});
bind('to-menu',toMenu);
document.querySelectorAll('.lbtn').forEach(b=>b.addEventListener('click',()=>{
 const i=parseInt(b.dataset.level,10);
 if(i<unlockedLevels)loadLevel(i);else toast('🔒 Completa la zona anterior');
}));
document.querySelectorAll('.qbtn').forEach(b=>b.addEventListener('click',()=>applyQuality(b.dataset.quality)));
if(renderer.domElement.addEventListener)renderer.domElement.addEventListener('click',()=>{
 if(state==='playing'&&document.pointerLockElement!==renderer.domElement&&renderer.domElement.requestPointerLock){
  try{renderer.domElement.requestPointerLock();}catch(e){}}
});
let last=performance.now(),hudTick=0,birdTick=0;
function frame(now){
 requestAnimationFrame(frame);
 let dt=Math.min(0.05,(now-last)/1000);last=now;
 if(state==='playing'){
  elapsed+=dt;
  if(sniffCd>0)sniffCd-=dt;
  stepPlayer(dt);updateWorld(dt);
  birdTick+=dt;
  if(birdTick>7){birdTick=0;if(Math.random()<0.7)sfx('chirp');}
  if($('timer'))$('timer').textContent=fmt(elapsed);
  if($('speed'))$('speed').textContent=P.speed>8.6?'💨 GALOPANDO':P.speed>0.5?'🐾 Trotando':'🐶 Explorando';
  hudTick+=dt;
  if(hudTick>0.25){hudTick=0;drawMinimap();
   if(mission&&mission.def.id==='carrera')updateHUD();
   const{marker,dist}=nearestMarker();
   if(!mission&&marker&&dist<4.2)
    $('objective').textContent='Pulsa E · '+marker.def.icon+' '+marker.def.name+' (+'+marker.def.reward+' 🦴)';
   else if(!mission)$('objective').textContent=missionObjectiveText();
  }
 }else if(state==='menu'){
  elapsed+=dt;updateWorld(dt);
 }
 if(toastTimer>0){toastTimer-=dt;if(toastTimer<=0&&$('toast'))$('toast').style.opacity=0;}
 animateDog(state==='paused'?0:dt);
 updateCamera(dt);
 renderer.render(scene,camera);
}
loadLevel(0);
applyQuality('ultra');
refreshMenu();
requestAnimationFrame(frame);
