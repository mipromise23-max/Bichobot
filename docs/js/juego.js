'use strict';
/* Las Aventuras de Bicho — Ciudad Neón. Mundo libre con misiones, sin plataformas.
   Todo generado por código: ciudad, Bicho, texturas, lluvia y sonido. */
const $=id=>document.getElementById(id);
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const lerp=(a,b,t)=>a+(b-a)*t;
const TAU=Math.PI*2;
function angLerp(a,b,t){let d=(b-a)%TAU;if(d>Math.PI)d-=TAU;if(d<-Math.PI)d+=TAU;return a+d*t;}
function mulberry(seed){return function(){seed|=0;seed=seed+0x6D2B79F5|0;let t=Math.imul(seed^seed>>>15,1|seed);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};}
const fmt=t=>{const m=Math.floor(t/60),s=t-m*60;return m+':'+(s<10?'0':'')+s.toFixed(1);};

const LEVELS=[
 {name:'Neón Centro',seed:11,sky:0x070b2a,fog:0x0b1038,neon:0x00e5ff,neon2:0xff2dc8,warm:0xffb347,rain:900,traffic:10,carSpeed:11,bones:6},
 {name:'Puerto Carmesí',seed:23,sky:0x160818,fog:0x2a0d26,neon:0xff3355,neon2:0xff8a00,warm:0xffd23f,rain:1300,traffic:12,carSpeed:13,bones:7},
 {name:'Barrio Violeta',seed:37,sky:0x0d0624,fog:0x1c0b40,neon:0x9b4dff,neon2:0x00ffc8,warm:0xff6ec7,rain:700,traffic:13,carSpeed:14,bones:7},
 {name:'Aurora Cian',seed:41,sky:0x041826,fog:0x07304a,neon:0x00ffc8,neon2:0x2d7bff,warm:0xb8ff5e,rain:500,traffic:14,carSpeed:15,bones:8},
 {name:'Núcleo Solar',seed:53,sky:0x1a0d04,fog:0x331806,neon:0xffb300,neon2:0xff2d78,warm:0xfff3b0,rain:350,traffic:16,carSpeed:17,bones:8},
];
const WORLD=96; // medio tamaño del barrio (192×192 m)
const ROADS=[-72,-36,0,36,72];

let state='menu',currentLevel=0,qualityName='ultra';
let unlockedLevels=1,completedLevels={},bestTimes={},totalRewards=0;
try{const s=JSON.parse(localStorage.getItem('bicho-ciudad')||'{}');
 unlockedLevels=s.unlocked||1;completedLevels=s.completed||{};bestTimes=s.best||{};totalRewards=s.rewards||0;}catch(e){}
function saveProgress(){try{localStorage.setItem('bicho-ciudad',JSON.stringify(
 {unlocked:unlockedLevels,completed:completedLevels,best:bestTimes,rewards:totalRewards}));}catch(e){}}

// ---------- Renderer / escena ----------
const renderer=new THREE.WebGLRenderer({antialias:true,powerPreference:'high-performance'});
renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;
renderer.outputColorSpace=THREE.SRGBColorSpace;
renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.18;
$('game').appendChild(renderer.domElement);
const scene=new THREE.Scene();
const camera=new THREE.PerspectiveCamera(58,innerWidth/innerHeight,0.1,700);
camera.position.set(0,6,16);
const hemi=new THREE.HemisphereLight(0x8fb8ff,0x1a1030,0.85);scene.add(hemi);
const moon=new THREE.DirectionalLight(0xbfd4ff,1.5);
moon.position.set(-40,70,-30);moon.castShadow=true;
moon.shadow.mapSize.set(4096,4096);
moon.shadow.camera.left=-55;moon.shadow.camera.right=55;moon.shadow.camera.top=55;moon.shadow.camera.bottom=-55;
moon.shadow.camera.far=220;moon.shadow.bias=-0.0004;
scene.add(moon);scene.add(moon.target);
const neonLights=[];
for(let i=0;i<5;i++){const L=new THREE.PointLight(0x00e5ff,60,34,1.8);scene.add(L);neonLights.push(L);}

// ---------- Texturas procedurales ----------
function canvasTex(w,h,draw,rx,ry){
 const c=document.createElement('canvas');c.width=w;c.height=h;
 draw(c.getContext('2d'),w,h);
 const t=new THREE.CanvasTexture(c);
 t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(rx||1,ry||1);
 t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=16;return t;
}
const rndTex=mulberry(99);
function furTexture(base,stripe,light){
 return canvasTex(1024,1024,(g,w,h)=>{
  g.fillStyle=base;g.fillRect(0,0,w,h);
  // rayas atigradas irregulares
  for(let i=0;i<150;i++){const x=rndTex()*w;g.strokeStyle=stripe;g.globalAlpha=0.25+rndTex()*0.5;
   g.lineWidth=3+rndTex()*16;g.beginPath();g.moveTo(x,-20);
   g.bezierCurveTo(x+40-rndTex()*80,h*0.33,x+60-rndTex()*120,h*0.66,x+30-rndTex()*60,h+20);g.stroke();}
  // pelo fino, miles de trazos cortos
  g.globalAlpha=1;
  for(let i=0;i<26000;i++){const x=rndTex()*w,y=rndTex()*h,l=5+rndTex()*11,a=1.2+(rndTex()-0.5)*0.7;
   g.strokeStyle=rndTex()<0.5?light:stripe;g.globalAlpha=0.10+rndTex()*0.22;g.lineWidth=1;
   g.beginPath();g.moveTo(x,y);g.lineTo(x+Math.cos(a)*l,y+Math.sin(a)*l);g.stroke();}
  g.globalAlpha=1;
 });
}
const brindleTex=furTexture('#7a4a28','#2b170c','#a8733f');
const brindleBump=furTexture('#808080','#3a3a3a','#c8c8c8');
const whiteFurTex=furTexture('#f4efe6','#cfc4b2','#ffffff');
const asphaltTex=canvasTex(1024,1024,(g,w,h)=>{
 g.fillStyle='#14161d';g.fillRect(0,0,w,h);
 for(let i=0;i<30000;i++){g.fillStyle=rndTex()<0.5?'#1d2029':'#0d0f14';g.globalAlpha=0.5;
  g.fillRect(rndTex()*w,rndTex()*h,2,2);}
 g.globalAlpha=0.16;for(let i=0;i<60;i++){g.fillStyle='#3d5a80';
  g.beginPath();g.ellipse(rndTex()*w,rndTex()*h,40+rndTex()*130,12+rndTex()*36,rndTex()*3,0,TAU);g.fill();}
 g.globalAlpha=1;
},46,46);
const sidewalkTex=canvasTex(512,512,(g,w,h)=>{
 g.fillStyle='#2a2d36';g.fillRect(0,0,w,h);
 for(let i=0;i<9000;i++){g.fillStyle=rndTex()<0.5?'#343845':'#22252e';g.fillRect(rndTex()*w,rndTex()*h,2,2);}
 g.strokeStyle='#15171e';g.lineWidth=5;
 for(let i=0;i<=4;i++){g.beginPath();g.moveTo(i*w/4,0);g.lineTo(i*w/4,h);g.stroke();
  g.beginPath();g.moveTo(0,i*h/4);g.lineTo(w,i*h/4);g.stroke();}
 g.globalAlpha=0.14;g.fillStyle='#4d6f9e';
 for(let i=0;i<24;i++){g.beginPath();g.ellipse(rndTex()*w,rndTex()*h,30+rndTex()*70,8+rndTex()*20,0,0,TAU);g.fill();}
 g.globalAlpha=1;
},10,10);
function facadeTextures(tint,litRatio){
 const lit=[];
 const map=canvasTex(512,1024,(g,w,h)=>{
  const grad=g.createLinearGradient(0,0,0,h);grad.addColorStop(0,tint);grad.addColorStop(1,'#0a0c16');
  g.fillStyle=grad;g.fillRect(0,0,w,h);
  for(let i=0;i<5000;i++){g.fillStyle='rgba(255,255,255,0.03)';g.fillRect(rndTex()*w,rndTex()*h,2,2);}
  const cols=6,rows=16,cw=w/cols,ch=h/rows;
  for(let x=0;x<cols;x++)for(let y=0;y<rows;y++){
   const on=rndTex()<litRatio;lit.push(on);
   g.fillStyle=on?(rndTex()<0.72?'#ffd98a':(rndTex()<0.5?'#9fe8ff':'#ffb3e2')):'#101623';
   g.globalAlpha=on?0.75+rndTex()*0.25:1;
   g.fillRect(x*cw+cw*0.18,y*ch+ch*0.16,cw*0.64,ch*0.62);
   g.globalAlpha=1;g.strokeStyle='rgba(0,0,0,0.65)';g.lineWidth=3;
   g.strokeRect(x*cw+cw*0.18,y*ch+ch*0.16,cw*0.64,ch*0.62);
  }
 });
 const emissive=canvasTex(512,1024,(g,w,h)=>{
  g.fillStyle='#000';g.fillRect(0,0,w,h);
  const cols=6,rows=16,cw=w/cols,ch=h/rows;let i=0;
  for(let x=0;x<cols;x++)for(let y=0;y<rows;y++,i++){
   if(!lit[i])continue;
   g.fillStyle='#ffca7a';g.globalAlpha=0.85;
   g.fillRect(x*cw+cw*0.18,y*ch+ch*0.16,cw*0.64,ch*0.62);
  }
 });
 return{map,emissive};
}
function signTexture(text,color,bg){
 return canvasTex(512,160,(g,w,h)=>{
  g.fillStyle=bg||'rgba(4,6,18,0.92)';g.fillRect(0,0,w,h);
  g.strokeStyle=color;g.lineWidth=6;g.shadowColor=color;g.shadowBlur=22;
  g.strokeRect(10,10,w-20,h-20);
  g.fillStyle='#ffffff';g.font='900 74px Arial';g.textAlign='center';g.textBaseline='middle';
  g.shadowBlur=30;g.fillText(text,w/2,h/2+3);
  g.fillStyle=color;g.shadowBlur=18;g.fillText(text,w/2,h/2+3);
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
function envCube(neon,neon2){
 const faces=[];
 for(let i=0;i<6;i++){const c=document.createElement('canvas');c.width=c.height=128;
  const g=c.getContext('2d');const gr=g.createLinearGradient(0,0,0,128);
  gr.addColorStop(0,'#0a1030');gr.addColorStop(0.55,'#141038');gr.addColorStop(1,'#05060f');
  g.fillStyle=gr;g.fillRect(0,0,128,128);
  const cols=['#'+new THREE.Color(neon).getHexString(),'#'+new THREE.Color(neon2).getHexString(),'#ffd98a'];
  for(let j=0;j<26;j++){g.fillStyle=cols[j%3];g.globalAlpha=0.5+rndTex()*0.5;
   g.fillRect(rndTex()*128,42+rndTex()*62,2+rndTex()*16,2+rndTex()*5);}
  faces.push(c);}
 const t=new THREE.CubeTexture(faces);t.needsUpdate=true;t.colorSpace=THREE.SRGBColorSpace;return t;
}

// ---------- Materiales ----------
const MAT={
 brindle:new THREE.MeshStandardMaterial({map:brindleTex,bumpMap:brindleBump,bumpScale:0.6,roughness:0.82,metalness:0.02}),
 white:new THREE.MeshStandardMaterial({map:whiteFurTex,bumpMap:brindleBump,bumpScale:0.35,roughness:0.85}),
 patch:new THREE.MeshStandardMaterial({map:brindleTex,color:0x9a6a42,bumpMap:brindleBump,bumpScale:0.4,roughness:0.85}),
 pink:new THREE.MeshStandardMaterial({color:0xd98a94,roughness:0.55}),
 nose:new THREE.MeshPhysicalMaterial({color:0x111114,roughness:0.22,clearcoat:1,clearcoatRoughness:0.18}),
 eye:new THREE.MeshPhysicalMaterial({color:0x2a1608,roughness:0.08,clearcoat:1}),
 claw:new THREE.MeshStandardMaterial({color:0x2e2a26,roughness:0.4}),
 tongue:new THREE.MeshStandardMaterial({color:0xe56b84,roughness:0.35}),
 collar:new THREE.MeshStandardMaterial({color:0x10131c,roughness:0.5,metalness:0.4}),
 asphalt:new THREE.MeshStandardMaterial({map:asphaltTex,roughness:0.32,metalness:0.55,envMapIntensity:1.25}),
 sidewalk:new THREE.MeshStandardMaterial({map:sidewalkTex,roughness:0.42,metalness:0.35,envMapIntensity:0.9}),
 darkMetal:new THREE.MeshStandardMaterial({color:0x1b1f2a,roughness:0.38,metalness:0.85}),
 chrome:new THREE.MeshStandardMaterial({color:0xb8c4d4,roughness:0.14,metalness:1}),
 tyre:new THREE.MeshStandardMaterial({color:0x0c0c0e,roughness:0.92}),
 glass:new THREE.MeshPhysicalMaterial({color:0x8fd8ff,roughness:0.06,metalness:0.1,transparent:true,opacity:0.55,envMapIntensity:2}),
 bone:new THREE.MeshStandardMaterial({color:0xf6ead2,roughness:0.55,emissive:0x664d12,emissiveIntensity:0.55}),
};
function mesh(geo,mat,x,y,z,parent){
 const m=new THREE.Mesh(geo,mat);m.position.set(x||0,y||0,z||0);
 m.castShadow=true;m.receiveShadow=true;
 if(parent)parent.add(m);return m;
}
function roundedBox(w,h,d,r,mat){
 // caja con esquinas suavizadas mediante esfera escalada recortada visualmente:
 // se usa BoxGeometry con normales suaves vía escala; suficiente a distancia de juego
 const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d,2,2,2),mat);
 m.castShadow=true;m.receiveShadow=true;return m;
}

// ---------- BICHO: AmStaff procedural detallado ----------
// Proporciones reales (metros): cruz ~0.48, largo cuerpo ~0.72, cabeza ancha.
const dog=new THREE.Group();scene.add(dog);
const dogParts={legs:[],ears:[],tail:[],blink:0};
function ellip(rx,ry,rz,mat,x,y,z,parent,seg){
 const m=mesh(new THREE.SphereGeometry(1,seg||36,seg?Math.max(18,seg*0.72|0):26),mat,x,y,z,parent);
 m.scale.set(rx,ry,rz);return m;
}
function buildBicho(){
 const body=new THREE.Group();body.position.y=0.50;dog.add(body);dogParts.body=body;
 // torso musculoso: pecho profundo, lomo, grupa
 const chest=ellip(0.205,0.235,0.30,MAT.brindle,0,0,0.16,body,44);
 ellip(0.19,0.205,0.30,MAT.brindle,0,0.015,-0.14,body,44);            // abdomen/lomo
 ellip(0.20,0.22,0.20,MAT.brindle,0,0.02,-0.34,body,40);              // grupa
 ellip(0.16,0.19,0.16,MAT.white,0,-0.10,0.30,body,36);                // pecho blanco
 ellip(0.13,0.15,0.13,MAT.white,0,-0.16,0.16,body,32);                // blanco bajo
 // hombros y muslos marcados
 [-1,1].forEach(s=>{
  ellip(0.105,0.17,0.16,MAT.brindle,s*0.155,-0.05,0.24,body,32);
  ellip(0.12,0.20,0.19,MAT.brindle,s*0.16,-0.04,-0.34,body,34);
 });
 // cuello grueso inclinado
 const neck=ellip(0.155,0.19,0.20,MAT.brindle,0,0.13,0.42,body,40);
 neck.rotation.x=0.5;
 ellip(0.115,0.15,0.14,MAT.white,0,0.05,0.48,body,32);                // garganta blanca
 // collar con placa
 const collar=mesh(new THREE.TorusGeometry(0.165,0.028,14,40),MAT.collar,0,0.16,0.44,body);
 collar.rotation.x=Math.PI/2-0.45;
 const tag=mesh(new THREE.CylinderGeometry(0.035,0.035,0.008,24),
  new THREE.MeshStandardMaterial({color:0xffd23f,metalness:1,roughness:0.22}),0,-0.015,0.575,body);
 tag.rotation.x=Math.PI/2-0.3;
 // --- cabeza ancha de AmStaff ---
 const head=new THREE.Group();head.position.set(0,0.30,0.56);body.add(head);dogParts.head=head;
 ellip(0.165,0.155,0.165,MAT.white,0,0,0,head,48);                     // cráneo blanco
 ellip(0.15,0.13,0.14,MAT.white,0,-0.045,0.045,head,40);              // mejillas
 [-1,1].forEach(s=>{ // músculos mandibulares
  ellip(0.075,0.095,0.10,MAT.white,s*0.105,-0.075,-0.01,head,30);
 });
 // SOLO parche marrón alrededor del ojo IZQUIERDO de Bicho (+x local al mirar +z)
 const patch=ellip(0.088,0.095,0.075,MAT.patch,0.088,0.035,0.095,head,36);
 patch.rotation.z=-0.25;patch.rotation.y=0.35;
 ellip(0.06,0.07,0.05,MAT.patch,0.115,0.10,0.045,head,28);            // sube hacia la oreja izq.
 // hocico ancho, stop marcado
 ellip(0.105,0.085,0.13,MAT.white,0,-0.055,0.16,head,40);
 ellip(0.085,0.06,0.10,MAT.white,0,-0.115,0.155,head,32);             // mandíbula
 const jaw=ellip(0.07,0.045,0.11,MAT.white,0,-0.155,0.13,head,28);dogParts.jaw=jaw;
 // motitas rosas en el hocico
 const mr=mulberry(7);
 for(let i=0;i<26;i++){const a=mr()*TAU,r=0.02+mr()*0.075;
  const s=ellip(0.006+mr()*0.009,0.004+mr()*0.006,0.004,MAT.pink,
   Math.cos(a)*r,-0.03+Math.sin(a)*r*0.7,0.255+mr()*0.02,head,10);s.castShadow=false;}
 // nariz negra grande y húmeda, con fosas
 const nose=ellip(0.058,0.045,0.045,MAT.nose,0,-0.015,0.285,head,36);
 [-1,1].forEach(s=>ellip(0.016,0.012,0.012,MAT.nose,s*0.026,-0.028,0.322,head,16));
 ellip(0.02,0.008,0.006,new THREE.MeshBasicMaterial({color:0xdff4ff}),-0.02,0.012,0.326,head,12).castShadow=false;
 // boca y lengua jadeante
 const tongue=ellip(0.038,0.012,0.085,MAT.tongue,0,-0.175,0.20,head,24);
 tongue.rotation.x=0.35;dogParts.tongue=tongue;
 [-1,1].forEach(s=>{ // colmillos discretos
  const f=mesh(new THREE.ConeGeometry(0.011,0.04,12),
   new THREE.MeshStandardMaterial({color:0xffffff,roughness:0.3}),s*0.055,-0.155,0.235,head);
  f.rotation.x=Math.PI;
 });
 // ojos ámbar con córnea brillante y párpados
 dogParts.eyes=[];
 [-1,1].forEach(s=>{
  const g=new THREE.Group();g.position.set(s*0.088,0.035,0.145);head.add(g);
  ellip(0.030,0.032,0.026,MAT.eye,0,0,0,g,28);
  ellip(0.017,0.019,0.010,new THREE.MeshStandardMaterial({color:0x8a4d16,roughness:0.15}),0,0,0.020,g,20);
  ellip(0.0085,0.0095,0.006,new THREE.MeshBasicMaterial({color:0x050505}),0,0,0.028,g,14).castShadow=false;
  ellip(0.006,0.006,0.004,new THREE.MeshBasicMaterial({color:0xffffff}),0.009,0.011,0.031,g,10).castShadow=false;
  const lid=ellip(0.034,0.014,0.028,s>0?MAT.patch:MAT.white,0,0.028,-0.002,g,20);
  lid.rotation.x=-0.35;dogParts.eyes.push({g,lid});
  // ceja / arco superciliar
  const brow=ellip(0.042,0.016,0.03,s>0?MAT.patch:MAT.white,s*0.004,0.062,0.012,g,18);
  brow.rotation.z=s*-0.18;
 });
 // orejas grandes levantadas, con interior rosado y punta
 [-1,1].forEach(s=>{
  const ear=new THREE.Group();ear.position.set(s*0.105,0.135,-0.02);head.add(ear);
  const outer=mesh(new THREE.ConeGeometry(0.062,0.19,26),s>0?MAT.patch:MAT.white,0,0.085,0,ear);
  outer.scale.set(1,1,0.52);outer.rotation.z=s*-0.14;
  const inner=mesh(new THREE.ConeGeometry(0.042,0.145,22),MAT.pink,0,0.07,0.020,ear);
  inner.scale.set(1,1,0.34);inner.rotation.z=s*-0.14;
  ear.rotation.z=s*0.10;ear.rotation.x=-0.06;
  dogParts.ears.push({g:ear,side:s,vel:0,ang:0});
 });
 // --- patas con hombro/cadera, antebrazo, metacarpo, dedos y uñas ---
 function leg(x,z,front,whitePaw){
  const hip=new THREE.Group();hip.position.set(x,-0.10,z);body.add(hip);
  const upper=ellip(front?0.062:0.085,front?0.15:0.17,front?0.075:0.11,
   MAT.brindle,0,-0.11,front?0:-0.01,hip,30);
  const knee=new THREE.Group();knee.position.set(0,-0.22,front?0.005:0.03);hip.add(knee);
  ellip(0.042,0.115,0.05,whitePaw?MAT.white:MAT.brindle,0,-0.085,0,knee,26);
  const paw=new THREE.Group();paw.position.set(0,-0.175,0.005);knee.add(paw);
  ellip(0.052,0.034,0.075,whitePaw?MAT.white:MAT.brindle,0,-0.012,0.028,paw,26);
  for(let i=-1;i<=1;i++){ // dedos
   ellip(0.016,0.016,0.034,whitePaw?MAT.white:MAT.brindle,i*0.030,-0.022,0.088,paw,14);
   const claw=mesh(new THREE.ConeGeometry(0.007,0.026,10),MAT.claw,i*0.030,-0.028,0.118,paw);
   claw.rotation.x=Math.PI/2+0.5;
  }
  ellip(0.020,0.014,0.02,MAT.pink,0,-0.040,0.02,paw,14); // almohadilla
  const L={hip,knee,paw,front,phase:0};dogParts.legs.push(L);return L;
 }
 leg(-0.135,0.27,true,true);   // delantera derecha (blanca)
 leg( 0.135,0.27,true,true);   // delantera izquierda (blanca)
 leg(-0.145,-0.36,false,false);
 leg( 0.145,-0.36,false,true);
 // --- cola con segmentos y punta blanca ---
 let parent=body,px=0,py=0.10,pz=-0.50;
 dogParts.tailBase=new THREE.Group();dogParts.tailBase.position.set(px,py,pz);body.add(dogParts.tailBase);
 parent=dogParts.tailBase;
 for(let i=0;i<5;i++){
  const seg=new THREE.Group();seg.position.set(0,i?0.015:0,i?-0.085:0);parent.add(seg);
  const r=0.034-i*0.0045;
  const m=ellip(r,r,0.055,i>=4?MAT.white:MAT.brindle,0,0.008,-0.04,seg,20);
  dogParts.tail.push(seg);parent=seg;
 }
 dog.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=false;}});
}
buildBicho();

// ---------- Ciudad ----------
let cityGroup=null,colliders=[],cars=[],bones=[],markers=[],props=[];
let rain=null,homeBeacon=null,erebo=null,trailGroup=null;
const SIGN_WORDS=['BAR BICHO','RAMEN 24H','HOTEL NEÓN','CLUB','TALLER','CAFÉ','CINE','MERCADO','FARMACIA','PIZZA','GYM','LIBROS'];
function addCollider(x,z,w,d){colliders.push({minX:x-w/2,maxX:x+w/2,minZ:z-d/2,maxZ:z+d/2});}
function buildCity(level){
 if(cityGroup){scene.remove(cityGroup);}
 cityGroup=new THREE.Group();scene.add(cityGroup);
 colliders=[];cars=[];bones=[];markers=[];props=[];
 const L=LEVELS[level],rng=mulberry(L.seed*1000+17);
 scene.background=new THREE.Color(L.sky);
 scene.fog=new THREE.FogExp2(L.fog,0.0062);
 scene.environment=envCube(L.neon,L.neon2);
 hemi.color.setHex(0x8fb8ff);hemi.groundColor.setHex(L.fog);
 neonLights.forEach((p,i)=>p.color.setHex(i%2?L.neon2:L.neon));
 // suelo general (aceras) + asfalto de calles: siempre sólido a y=0
 const ground=mesh(new THREE.PlaneGeometry(WORLD*2+60,WORLD*2+60),MAT.sidewalk,0,-0.02,0,cityGroup);
 ground.rotation.x=-Math.PI/2;ground.castShadow=false;
 ROADS.forEach(r=>{
  [[r,0,15,WORLD*2],[0,r,WORLD*2,15]].forEach(([x,z,w,d])=>{
   const road=mesh(new THREE.PlaneGeometry(w,d),MAT.asphalt,x,0.001,z,cityGroup);
   road.rotation.x=-Math.PI/2;road.castShadow=false;
  });
  // líneas centrales discontinuas y bordillos con luz
  for(let t=-WORLD+4;t<WORLD;t+=6){
   if(ROADS.some(o=>Math.abs(t-o)<10))continue;
   const dashMat=new THREE.MeshBasicMaterial({color:0xffe9a8});
   const d1=mesh(new THREE.PlaneGeometry(0.28,3),dashMat,r,0.02,t,cityGroup);
   d1.rotation.x=-Math.PI/2;d1.castShadow=false;
   const d2=mesh(new THREE.PlaneGeometry(3,0.28),dashMat,t,0.02,r,cityGroup);
   d2.rotation.x=-Math.PI/2;d2.castShadow=false;
  }
 });
 // pasos de cebra en cruces
 const zebraMat=new THREE.MeshBasicMaterial({color:0xdfe8f2});
 ROADS.forEach(x=>ROADS.forEach(z=>{
  for(let i=-2;i<=2;i++){
   const s=mesh(new THREE.PlaneGeometry(0.9,4.6),zebraMat,x+i*2.2,0.018,z+10.5,cityGroup);
   s.rotation.x=-Math.PI/2;s.castShadow=false;
   const s2=mesh(new THREE.PlaneGeometry(4.6,0.9),zebraMat,x+10.5,0.018,z+i*2.2,cityGroup);
   s2.rotation.x=-Math.PI/2;s2.castShadow=false;
  }
 }));
 // charcos reflectantes con estelas de neón
 const puddleMat=new THREE.MeshStandardMaterial({color:0x0a1428,roughness:0.04,metalness:0.95,envMapIntensity:2.6});
 for(let i=0;i<90;i++){
  const onRoad=rng()<0.72;
  const x=onRoad?ROADS[(rng()*ROADS.length)|0]+(rng()-0.5)*12:(rng()-0.5)*WORLD*1.8;
  const z=onRoad?(rng()-0.5)*WORLD*1.8:ROADS[(rng()*ROADS.length)|0]+(rng()-0.5)*12;
  const p=mesh(new THREE.CircleGeometry(0.8+rng()*2.4,26),puddleMat,x,0.012,z,cityGroup);
  p.rotation.x=-Math.PI/2;p.scale.y=0.45+rng()*0.4;p.rotation.z=rng()*TAU;p.castShadow=false;
  if(rng()<0.55){ // reflejo estirado de neón
   const col=rng()<0.5?L.neon:L.neon2;
   const streak=new THREE.Mesh(new THREE.PlaneGeometry(0.35+rng()*0.5,2.5+rng()*4),
    new THREE.MeshBasicMaterial({color:col,transparent:true,opacity:0.20,blending:THREE.AdditiveBlending,depthWrite:false}));
   streak.position.set(x,0.025,z);streak.rotation.x=-Math.PI/2;streak.rotation.z=rng()*TAU;
   cityGroup.add(streak);
  }
 }
 // edificios por manzanas
 const facades=[facadeTextures('#232a3d',0.55),facadeTextures('#2d2138',0.42),
  facadeTextures('#1c2b33',0.62),facadeTextures('#33241f',0.48)];
 const roofMat=new THREE.MeshStandardMaterial({color:0x11141d,roughness:0.7,metalness:0.3});
 const neonMats=[L.neon,L.neon2,L.warm].map(c=>new THREE.MeshBasicMaterial({color:c}));
 let signIdx=0;
 for(let bx=-2;bx<2;bx++)for(let bz=-2;bz<2;bz++){
  const cx=bx*36+18,cz=bz*36+18; // centro de manzana entre calles
  const lots=[[cx-5,cz-5],[cx+5,cz-5],[cx-5,cz+5],[cx+5,cz+5]];
  lots.forEach(([x,z])=>{
   if(rng()<0.10){buildPlaza(x,z,rng,L);return;} // hueco: placita
   const w=7.8+rng()*1.4,d=7.8+rng()*1.4,h=16+rng()*38;
   const f=facades[(rng()*facades.length)|0];
   const fm=new THREE.MeshStandardMaterial({map:f.map,emissiveMap:f.emissive,
    emissive:0xffca7a,emissiveIntensity:0.85,roughness:0.55,metalness:0.25,envMapIntensity:0.7});
   fm.map=f.map.clone();fm.map.needsUpdate=true;fm.map.repeat.set(Math.max(1,Math.round(w/9)),Math.max(1,Math.round(h/22)));
   fm.emissiveMap=f.emissive.clone();fm.emissiveMap.needsUpdate=true;
   fm.emissiveMap.repeat.copy(fm.map.repeat);
   const b=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),[fm,fm,roofMat,roofMat,fm,fm]);
   b.position.set(x,h/2,z);b.castShadow=true;b.receiveShadow=true;cityGroup.add(b);
   addCollider(x,z,w+0.4,d+0.4);
   // cornisa de neón y azotea
   const trim=mesh(new THREE.BoxGeometry(w+0.25,0.16,d+0.25),neonMats[(rng()*3)|0],x,h+0.05,z,cityGroup);
   trim.castShadow=false;
   if(rng()<0.7)mesh(new THREE.BoxGeometry(2.2,1.1,2.2),MAT.darkMetal,x+(rng()-0.5)*w*0.5,h+0.55,z+(rng()-0.5)*d*0.5,cityGroup);
   if(rng()<0.4){const ant=mesh(new THREE.CylinderGeometry(0.05,0.08,5,8),MAT.darkMetal,x,h+2.5,z,cityGroup);
    const blip=halo(0xff2244,2.2,0.8);blip.position.set(x,h+5.1,z);cityGroup.add(blip);}
   // cartel de neón a pie de calle
   if(rng()<0.62){
    const word=SIGN_WORDS[signIdx++%SIGN_WORDS.length];
    const col='#'+new THREE.Color(rng()<0.5?L.neon:L.neon2).getHexString();
    const sign=new THREE.Mesh(new THREE.PlaneGeometry(6.4,2),
     new THREE.MeshBasicMaterial({map:signTexture(word,col),transparent:false}));
    const side=(rng()*4)|0,off=0.32;
    if(side===0){sign.position.set(x,3.4,z+d/2+off);}
    else if(side===1){sign.position.set(x,3.4,z-d/2-off);sign.rotation.y=Math.PI;}
    else if(side===2){sign.position.set(x+w/2+off,3.4,z);sign.rotation.y=Math.PI/2;}
    else{sign.position.set(x-w/2-off,3.4,z);sign.rotation.y=-Math.PI/2;}
    cityGroup.add(sign);
    const glow=halo(new THREE.Color(col).getHex(),9,0.30);
    glow.position.copy(sign.position);cityGroup.add(glow);
    // marquesina / toldo
    const awn=mesh(new THREE.BoxGeometry(6.8,0.14,1.7),
     new THREE.MeshStandardMaterial({color:rng()<0.5?L.neon:L.neon2,roughness:0.4,metalness:0.3,emissive:rng()<0.5?L.neon:L.neon2,emissiveIntensity:0.25}),
     sign.position.x,2.25,sign.position.z,cityGroup);
    awn.rotation.y=sign.rotation.y;
    awn.translateZ(0.8);
   }
   // puerta iluminada
   const door=mesh(new THREE.PlaneGeometry(1.6,2.5),
    new THREE.MeshBasicMaterial({color:0xffd98a}),x,1.25,z+d/2+0.06,cityGroup);
   door.castShadow=false;
  });
 }
 // farolas, semáforos, contenedores, hidrantes, bancos, árboles
 const lampHead=new THREE.MeshBasicMaterial({color:0xffe2b0});
 ROADS.forEach(r=>{for(let t=-84;t<=84;t+=24){
  if(ROADS.some(o=>Math.abs(t-o)<9))continue;
  [[r+8.05,t],[r-8.05,t+12],[t,r+8.05],[t+12,r-8.05]].forEach(([x,z])=>{
   mesh(new THREE.CylinderGeometry(0.07,0.10,5.6,10),MAT.darkMetal,x,2.8,z,cityGroup);
   const bulb=mesh(new THREE.SphereGeometry(0.20,18,14),lampHead,x,5.65,z,cityGroup);bulb.castShadow=false;
   const h=halo(0xffc978,5.2,0.42);h.position.set(x,5.65,z);cityGroup.add(h);
   const pool=new THREE.Mesh(new THREE.CircleGeometry(3.4,24),
    new THREE.MeshBasicMaterial({color:0xffb85e,transparent:true,opacity:0.10,blending:THREE.AdditiveBlending,depthWrite:false}));
   pool.position.set(x,0.03,z);pool.rotation.x=-Math.PI/2;cityGroup.add(pool);
   addCollider(x,z,0.35,0.35);
  });
 }});
 ROADS.forEach(x=>ROADS.forEach(z=>{
  // semáforo en esquina
  const sx=x+8.1,sz=z+8.1;
  mesh(new THREE.CylinderGeometry(0.07,0.09,4.4,10),MAT.darkMetal,sx,2.2,sz,cityGroup);
  const box=mesh(new THREE.BoxGeometry(0.42,1.15,0.34),MAT.darkMetal,sx,4.35,sz,cityGroup);
  [0xff3344,0xffbb22,0x22ff88].forEach((c,i)=>{
   const dot=mesh(new THREE.CircleGeometry(0.13,18),new THREE.MeshBasicMaterial({color:c}),
    sx-0.22,4.72-i*0.37,sz,cityGroup);
   dot.rotation.y=-Math.PI/2;dot.castShadow=false;
  });
  addCollider(sx,sz,0.4,0.4);
 }));
 for(let i=0;i<46;i++){
  const x=(rng()-0.5)*WORLD*1.82,z=ROADS[(rng()*ROADS.length)|0]+(rng()<0.5?-8.15:8.15);
  const kind=rng();
  if(kind<0.34){ // contenedor
   const bin=roundedBox(1.5,1.15,0.95,0.1,new THREE.MeshStandardMaterial({color:[0x1f6f4a,0x2456a8,0x555c66][(rng()*3)|0],roughness:0.55,metalness:0.5}));
   bin.position.set(x,0.58,z);bin.rotation.y=rng()*0.6-0.3;cityGroup.add(bin);addCollider(x,z,1.7,1.15);
  }else if(kind<0.55){ // hidrante
   const hm=new THREE.MeshStandardMaterial({color:0xc2262e,roughness:0.4,metalness:0.4});
   mesh(new THREE.CylinderGeometry(0.17,0.21,0.62,16),hm,x,0.31,z,cityGroup);
   mesh(new THREE.SphereGeometry(0.17,16,12),hm,x,0.66,z,cityGroup);
   addCollider(x,z,0.45,0.45);
  }else if(kind<0.78){ // banco
   const bm=new THREE.MeshStandardMaterial({color:0x6b4423,roughness:0.8});
   const bench=new THREE.Group();bench.position.set(x,0,z);bench.rotation.y=rng()*TAU;cityGroup.add(bench);
   mesh(new THREE.BoxGeometry(2.1,0.09,0.55),bm,0,0.46,0,bench);
   mesh(new THREE.BoxGeometry(2.1,0.5,0.08),bm,0,0.78,-0.27,bench);
   [-0.9,0.9].forEach(o=>mesh(new THREE.BoxGeometry(0.09,0.46,0.5),MAT.darkMetal,o,0.23,0,bench));
   addCollider(x,z,2.2,0.8);
  }else{ // árbol urbano
   mesh(new THREE.CylinderGeometry(0.14,0.22,2.6,10),
    new THREE.MeshStandardMaterial({color:0x3d2a1a,roughness:0.95}),x,1.3,z,cityGroup);
   const leaf=new THREE.MeshStandardMaterial({color:0x14402a,roughness:0.9});
   ellip(1.25,1.05,1.25,leaf,x,3.6,z,cityGroup,22);
   ellip(0.9,0.8,0.9,leaf,x+0.7,3.0,z+0.4,cityGroup,18);
   addCollider(x,z,0.55,0.55);
  }
 }
 buildCars(L,rng);buildBones(L,rng);buildHome(L);buildRain(L);buildSky(L,rng);
}
function buildPlaza(x,z,rng,L){
 const slab=mesh(new THREE.CylinderGeometry(6.5,6.5,0.14,36),MAT.sidewalk,x,0.07,z,cityGroup);
 slab.castShadow=false;
 // fuente con agua reflectante
 mesh(new THREE.CylinderGeometry(2.6,2.9,0.7,30),
  new THREE.MeshStandardMaterial({color:0x39404f,roughness:0.4,metalness:0.5}),x,0.35,z,cityGroup);
 const water=mesh(new THREE.CircleGeometry(2.35,30),
  new THREE.MeshStandardMaterial({color:0x0a2c44,roughness:0.03,metalness:0.95,envMapIntensity:2.8}),x,0.72,z,cityGroup);
 water.rotation.x=-Math.PI/2;water.castShadow=false;
 mesh(new THREE.CylinderGeometry(0.16,0.24,1.7,14),MAT.chrome,x,1.2,z,cityGroup);
 const spray=halo(L.neon,4.6,0.4);spray.position.set(x,2.3,z);cityGroup.add(spray);
 addCollider(x,z,5.6,5.6);
 for(let i=0;i<4;i++){const a=i*Math.PI/2+0.4;
  mesh(new THREE.CylinderGeometry(0.07,0.09,4.6,10),MAT.darkMetal,x+Math.cos(a)*5.6,2.3,z+Math.sin(a)*5.6,cityGroup);
  const h=halo(0xffc978,4.6,0.4);h.position.set(x+Math.cos(a)*5.6,4.7,z+Math.sin(a)*5.6);cityGroup.add(h);}
}
function buildSky(L,rng){
 // luna y estrellas
 const moonSpr=halo(0xdfeaff,46,0.85);moonSpr.position.set(-170,150,-260);cityGroup.add(moonSpr);
 const starGeo=new THREE.BufferGeometry();const pos=[];
 for(let i=0;i<900;i++){const a=rng()*TAU,e=0.18+rng()*1.25,r=380;
  pos.push(Math.cos(a)*Math.cos(e)*r,Math.sin(e)*r,Math.sin(a)*Math.cos(e)*r);}
 starGeo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
 const stars=new THREE.Points(starGeo,new THREE.PointsMaterial({color:0xcfe4ff,size:1.6,sizeAttenuation:false,transparent:true,opacity:0.85,fog:false}));
 cityGroup.add(stars);
 // skyline lejano silueta con ventanas
 const skyFacades=[facadeTextures('#0d1120',0.5),facadeTextures('#101426',0.42),facadeTextures('#0c1620',0.58)];
 for(let i=0;i<70;i++){const a=i/70*TAU,r=215+rng()*70,h=34+rng()*85,w=16+rng()*22;
  const f=skyFacades[i%skyFacades.length];
  const m=new THREE.MeshStandardMaterial({map:f.map,emissiveMap:f.emissive,emissive:0xffca7a,emissiveIntensity:0.7,roughness:0.8});
  const b=new THREE.Mesh(new THREE.BoxGeometry(w,h,w),m);
  b.position.set(Math.cos(a)*r,h/2-2,Math.sin(a)*r);b.rotation.y=a;cityGroup.add(b);}
 // niebla baja falsa: láminas translúcidas
 for(let i=0;i<14;i++){
  const fog=new THREE.Mesh(new THREE.PlaneGeometry(70+rng()*70,7+rng()*7),
   new THREE.MeshBasicMaterial({map:haloTex,color:L.fog,transparent:true,opacity:0.16,depthWrite:false}));
  fog.position.set((rng()-0.5)*260,3+rng()*5,(rng()-0.5)*260);
  fog.rotation.y=rng()*TAU;cityGroup.add(fog);props.push({fog});
 }
}
function buildRain(L){
 const n=2600,pos=new Float32Array(n*3);
 for(let i=0;i<n;i++){pos[i*3]=(Math.random()-0.5)*90;pos[i*3+1]=Math.random()*34;pos[i*3+2]=(Math.random()-0.5)*90;}
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(pos,3));
 rain=new THREE.Points(g,new THREE.PointsMaterial({color:0xaaccee,size:0.14,transparent:true,opacity:0.55}));
 rain.userData.count=L.rain;cityGroup.add(rain);
}

function buildCar(color,rng){
 const car=new THREE.Group();
 const paint=new THREE.MeshPhysicalMaterial({color,roughness:0.16,metalness:0.65,clearcoat:1,clearcoatRoughness:0.12,envMapIntensity:1.7});
 const bodyLow=roundedBox(1.86,0.52,4.5,0.16,paint);bodyLow.position.y=0.52;car.add(bodyLow);
 const nose=roundedBox(1.78,0.34,1.0,0.14,paint);nose.position.set(0,0.62,2.05);nose.rotation.x=0.10;car.add(nose);
 const cabin=roundedBox(1.66,0.52,2.25,0.18,MAT.glass);cabin.position.set(0,1.02,-0.18);car.add(cabin);
 const roof=roundedBox(1.58,0.09,2.0,0.05,paint);roof.position.set(0,1.31,-0.18);car.add(roof);
 // faros y pilotos con halos y cono de luz
 [-0.62,0.62].forEach(x=>{
  const hl=mesh(new THREE.BoxGeometry(0.42,0.15,0.08),new THREE.MeshBasicMaterial({color:0xfff3c4}),x,0.66,2.52,car);
  hl.castShadow=false;
  const h=halo(0xffedb8,2.3,0.75);h.position.set(x,0.66,2.62);car.add(h);
  const tl=mesh(new THREE.BoxGeometry(0.46,0.13,0.08),new THREE.MeshBasicMaterial({color:0xff2233}),x,0.72,-2.27,car);
  tl.castShadow=false;
  const th=halo(0xff3344,1.7,0.6);th.position.set(x,0.72,-2.36);car.add(th);
 });
 const cone=new THREE.Mesh(new THREE.ConeGeometry(2.5,11,24,1,true),
  new THREE.MeshBasicMaterial({color:0xffe9b0,transparent:true,opacity:0.07,blending:THREE.AdditiveBlending,depthWrite:false,side:THREE.DoubleSide}));
 cone.position.set(0,0.55,7.6);cone.rotation.x=-Math.PI/2+0.06;car.add(cone);
 // estela reflectante en suelo mojado
 const streak=new THREE.Mesh(new THREE.PlaneGeometry(1.9,6.5),
  new THREE.MeshBasicMaterial({map:haloTex,color:0xffd98a,transparent:true,opacity:0.20,blending:THREE.AdditiveBlending,depthWrite:false}));
 streak.position.set(0,0.035,4.6);streak.rotation.x=-Math.PI/2;car.add(streak);
 const wheels=[];
 [[-0.86,1.48],[0.86,1.48],[-0.86,-1.48],[0.86,-1.48]].forEach(([x,z])=>{
  const w=new THREE.Group();w.position.set(x,0.36,z);car.add(w);
  const tyre=mesh(new THREE.CylinderGeometry(0.36,0.36,0.27,28),MAT.tyre,0,0,0,w);
  tyre.rotation.z=Math.PI/2;
  const rim=mesh(new THREE.CylinderGeometry(0.20,0.20,0.29,18),MAT.chrome,0,0,0,w);
  rim.rotation.z=Math.PI/2;
  wheels.push(w);
 });
 // matrícula y escape
 mesh(new THREE.BoxGeometry(0.55,0.15,0.03),new THREE.MeshBasicMaterial({color:0xf2f5ff}),0,0.48,-2.28,car).castShadow=false;
 return{group:car,wheels};
}
function buildCars(L,rng){
 const colors=[0xc2262e,0x2456d8,0xf2b705,0x18b8a6,0xe8ecf2,0x23262e,0xff6a1a,0x7b2ff7];
 for(let i=0;i<L.traffic;i++){
  const vertical=rng()<0.5,road=ROADS[(rng()*ROADS.length)|0];
  const lane=(rng()<0.5?-3.4:3.4),dir=lane<0?1:-1;
  const {group,wheels}=buildCar(colors[(rng()*colors.length)|0],rng);
  const t=(rng()-0.5)*WORLD*1.9;
  if(vertical){group.position.set(road+lane,0,t);group.rotation.y=dir>0?0:Math.PI;}
  else{group.position.set(t,0,road-lane);group.rotation.y=dir>0?Math.PI/2:-Math.PI/2;}
  cityGroup.add(group);
  cars.push({group,wheels,vertical,road,lane,dir,speed:L.carSpeed*(0.75+rng()*0.55),nearCd:0});
 }
 // coches aparcados (colisión fija)
 for(let i=0;i<16;i++){
  const vertical=rng()<0.5,road=ROADS[(rng()*ROADS.length)|0];
  const lane=rng()<0.5?-6.1:6.1,t=(rng()-0.5)*WORLD*1.75;
  if(ROADS.some(o=>Math.abs(t-o)<11))continue;
  const {group}=buildCar(colors[(rng()*colors.length)|0],rng);
  if(vertical){group.position.set(road+lane,0,t);group.rotation.y=rng()<0.5?0:Math.PI;addCollider(road+lane,t,2.2,4.9);}
  else{group.position.set(t,0,road+lane);group.rotation.y=rng()<0.5?Math.PI/2:-Math.PI/2;addCollider(t,road+lane,4.9,2.2);}
  cityGroup.add(group);
 }
}
function boneMesh(){
 const g=new THREE.Group();
 const shaft=mesh(new THREE.CylinderGeometry(0.055,0.055,0.52,16),MAT.bone,0,0,0,g);
 shaft.rotation.z=Math.PI/2;
 [-0.27,0.27].forEach(x=>[-0.075,0.075].forEach(y=>ellip(0.095,0.095,0.095,MAT.bone,x,y,0,g,20)));
 const h=halo(0xffd23f,1.7,0.55);g.add(h);
 return g;
}
const BONE_SPOTS=[[8.1,54],[-44.1,8.1],[44.1,-27],[-8.1,-54],[80.1,18],[-80.1,-18],[18,80.1],[-18,-80.1],[54,44.1],[-54,-44.1]];
function buildBones(L,rng){
 for(let i=0;i<L.bones;i++){
  const [x,z]=BONE_SPOTS[(i*3+L.seed)%BONE_SPOTS.length];
  const g=boneMesh();g.position.set(x,0.55,z);g.rotation.y=rng()*TAU;
  cityGroup.add(g);
  bones.push({group:g,x,z,taken:false,hidden:true});
 }
}
let homePos=new THREE.Vector3(8.1,0,72);
function buildHome(L){
 homePos.set(8.1,0,72);
 const g=new THREE.Group();g.position.copy(homePos);cityGroup.add(g);
 // caseta de Bicho con tejado y neón
 const wood=new THREE.MeshStandardMaterial({color:0x7a4a28,roughness:0.8});
 mesh(new THREE.BoxGeometry(2.6,1.7,2.4),wood,0,0.85,0,g);
 const roof=mesh(new THREE.ConeGeometry(2.15,1.05,4),
  new THREE.MeshStandardMaterial({color:0x8c2f39,roughness:0.6}),0,2.2,0,g);
 roof.rotation.y=Math.PI/4;roof.scale.set(1,1,0.92);
 const door=mesh(new THREE.CircleGeometry(0.62,26),new THREE.MeshBasicMaterial({color:0x140d08}),0,0.78,1.21,g);
 door.castShadow=false;
 const sign=new THREE.Mesh(new THREE.PlaneGeometry(2.2,0.68),
  new THREE.MeshBasicMaterial({map:signTexture('CASA DE BICHO','#ffb347')}));
 sign.position.set(0,1.95,1.28);g.add(sign);
 const h=halo(L.warm,7,0.4);h.position.set(0,1.6,1.6);g.add(h);
 addCollider(homePos.x,homePos.z,3.0,2.8);
 homeBeacon=makeBeacon(L.warm,2.6);homeBeacon.position.set(homePos.x,0,homePos.z+4.2);
 cityGroup.add(homeBeacon);
}
function makeBeacon(color,r){
 const g=new THREE.Group();
 const cyl=new THREE.Mesh(new THREE.CylinderGeometry(r,r,26,36,1,true),
  new THREE.MeshBasicMaterial({color,transparent:true,opacity:0.13,blending:THREE.AdditiveBlending,depthWrite:false,side:THREE.DoubleSide}));
 cyl.position.y=13;g.add(cyl);
 const ring=new THREE.Mesh(new THREE.TorusGeometry(r,0.09,12,48),
  new THREE.MeshBasicMaterial({color}));
 ring.rotation.x=Math.PI/2;ring.position.y=0.12;g.add(ring);
 const h=halo(color,r*3.2,0.5);h.position.y=1.4;g.add(h);
 g.userData={cyl,ring,color};
 return g;
}
// Erebo: agapornis gris blanquecino (único así, como el de Joker)
function buildErebo(){
 const g=new THREE.Group();
 const feather=new THREE.MeshStandardMaterial({color:0xd9d5cc,roughness:0.85});
 const grey=new THREE.MeshStandardMaterial({color:0x9aa0a8,roughness:0.85});
 ellip(0.085,0.095,0.13,feather,0,0,0,g,28);
 ellip(0.07,0.07,0.075,feather,0,0.085,0.085,g,26);
 const beak=mesh(new THREE.ConeGeometry(0.028,0.07,16),
  new THREE.MeshStandardMaterial({color:0xe8a0a8,roughness:0.4}),0,0.07,0.165,g);
 beak.rotation.x=Math.PI/2+0.5;
 [-1,1].forEach(s=>{
  ellip(0.013,0.013,0.01,new THREE.MeshBasicMaterial({color:0x111111}),s*0.045,0.105,0.135,g,12).castShadow=false;
  const wing=ellip(0.028,0.07,0.11,grey,s*0.085,0.01,-0.01,g,22);
  wing.rotation.z=s*0.25;g.userData['wing'+s]=wing;
 });
 const tail=ellip(0.045,0.02,0.11,grey,0,-0.02,-0.17,g,18);tail.rotation.x=0.35;
 g.userData.t=0;
 return g;
}

// ---------- Misiones (mundo libre: se aceptan en marcadores) ----------
const MISSION_DEFS=[
 {id:'entrega',icon:'📦',name:'Entrega urgente',reward:30,color:0xffb347,
  desc:'Recoge el paquete y llévalo al portal marcado'},
 {id:'rastro',icon:'🐾',name:'Sigue el rastro',reward:35,color:0x00ffc8,
  desc:'Sigue las huellas luminosas hasta el final'},
 {id:'erebo',icon:'🦜',name:'Rescata a Erebo',reward:50,color:0xd9d5cc,
  desc:'Erebo se ha escapado: encuéntralo en su percha'},
 {id:'carrera',icon:'🏁',name:'Carrera del barrio',reward:45,color:0xff2dc8,
  desc:'Pasa por todos los aros antes de que acabe el tiempo'},
 {id:'trafico',icon:'🚗',name:'Esquiva el tráfico',reward:40,color:0xff5533,
  desc:'Cruza entre coches: 5 esquivas rozando sin que te toquen'},
 {id:'huesos',icon:'🦴',name:'Huesos escondidos',reward:40,color:0xffd23f,
  desc:'Encuentra los huesos escondidos del barrio (E para olfatear)'},
];
const MARKER_SPOTS=[[8.1,36],[-27.9,8.1],[44.1,44.1],[-44.1,-27.9],[8.1,-44.1],[-80.1,44.1]];
let mission=null; // misión activa
let missionDone={};
function buildMarkers(L){
 markers=[];
 MISSION_DEFS.forEach((def,i)=>{
  const [x,z]=MARKER_SPOTS[i];
  const g=makeBeacon(def.color,1.7);g.position.set(x,0,z);cityGroup.add(g);
  const icon=halo(def.color,3.4,0.75);icon.position.set(x,3.1,z);cityGroup.add(icon);
  // poste con cartel
  mesh(new THREE.CylinderGeometry(0.06,0.08,2.7,10),MAT.darkMetal,x+1.9,1.35,z,cityGroup);
  const sign=new THREE.Mesh(new THREE.PlaneGeometry(2.5,0.78),
   new THREE.MeshBasicMaterial({map:signTexture(def.name.toUpperCase(),'#'+new THREE.Color(def.color).getHexString()),side:THREE.DoubleSide}));
  sign.position.set(x+1.9,2.85,z);cityGroup.add(sign);
  markers.push({def,x,z,group:g,icon,sign});
 });
}
function missionObjectiveText(){
 if(!mission)return 'Explora libremente · acércate a un marcador y pulsa E';
 const d=mission.def;
 if(d.id==='entrega')return mission.stage===0?'📦 Recoge el paquete':'📦 Lleva el paquete al portal';
 if(d.id==='rastro')return '🐾 Huella '+(mission.step+1)+' / '+mission.points.length;
 if(d.id==='erebo')return mission.stage===0?'🦜 Encuentra a Erebo (sigue el silbido)':'🦜 ¡Erebo rescatado! Vuelve a casa con él';
 if(d.id==='carrera')return '🏁 Aro '+(mission.step+1)+' / '+mission.points.length+' · '+Math.max(0,mission.timeLeft).toFixed(0)+' s';
 if(d.id==='trafico')return '🚗 Esquivas rozando: '+mission.count+' / 5';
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
  const p=randomSidewalk(30);setTarget(p.x,p.z,def.color);
  packageMesh=new THREE.Group();
  const box=roundedBox(0.62,0.5,0.62,0.05,new THREE.MeshStandardMaterial({color:0xb07a3f,roughness:0.8}));
  box.position.y=0.45;packageMesh.add(box);
  const tape=mesh(new THREE.BoxGeometry(0.64,0.1,0.2),new THREE.MeshBasicMaterial({color:def.color}),0,0.72,0,packageMesh);
  tape.castShadow=false;
  const h=halo(def.color,2.6,0.6);h.position.y=0.6;packageMesh.add(h);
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
  const p=randomSidewalk(55);mission.ereboPos=p;setTarget(p.x,p.z,def.color);
  // percha con Erebo
  mesh(new THREE.CylinderGeometry(0.07,0.1,2.0,12),MAT.darkMetal,p.x,1.0,p.z,cityGroup);
  mesh(new THREE.CylinderGeometry(0.05,0.05,1.1,10),
   new THREE.MeshStandardMaterial({color:0x6b4423,roughness:0.85}),p.x,2.02,p.z,cityGroup).rotation.z=Math.PI/2;
  erebo=buildErebo();erebo.position.set(p.x,2.16,p.z);cityGroup.add(erebo);
  addCollider(p.x,p.z,0.4,0.4);
 }else if(def.id==='trafico'){
  mission.count=0;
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
  // huella luminosa: almohadilla + dedos
  const g=new THREE.Group();g.position.set(p.x,0.04,p.z);
  const next=points[i+1]||p;g.rotation.y=Math.atan2(next.x-p.x,next.z-p.z);
  const mat=new THREE.MeshBasicMaterial({color,transparent:true,opacity:0.9});
  const pad=new THREE.Mesh(new THREE.CircleGeometry(0.30,20),mat);
  pad.rotation.x=-Math.PI/2;pad.scale.y=1.25;g.add(pad);
  [-0.30,-0.10,0.10,0.30].forEach(o=>{
   const toe=new THREE.Mesh(new THREE.CircleGeometry(0.11,14),mat);
   toe.rotation.x=-Math.PI/2;toe.position.set(o,0,0.46-Math.abs(o)*0.35);g.add(toe);});
  const h=halo(color,2.4,0.4);h.position.y=0.5;g.add(h);
  trailGroup.add(g);
 });
}
function randomSidewalk(minDist){
 for(let tries=0;tries<60;tries++){
  const x=(Math.random()-0.5)*WORLD*1.8,z=(Math.random()-0.5)*WORLD*1.8;
  if(Math.hypot(x-P.pos.x,z-P.pos.z)<(minDist||20))continue;
  if(colliders.some(c=>x>c.minX-1.5&&x<c.maxX+1.5&&z>c.minZ-1.5&&z<c.maxZ+1.5))continue;
  return{x,z};
 }
 return{x:8.1,z:0};
}
function completeMission(){
 if(!mission)return;
 const def=mission.def;
 totalRewards+=def.reward;
 missionDone[currentLevel+':'+def.id]=true;
 const doneCount=MISSION_DEFS.filter(d=>missionDone[currentLevel+':'+d.id]).length;
 toast('🎉 ¡'+def.name+' completada! +'+def.reward+' 🦴 ('+doneCount+'/6 del barrio)');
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
 if(!mission.target)return;
 const dist=Math.hypot(px-mission.target.x,pz-mission.target.z);
 if(dist>3.0)return;
 if(d.id==='entrega'){
  if(mission.stage===0){mission.stage=1;sfx('pick');
   if(packageMesh){cityGroup.remove(packageMesh);packageMesh=null;}
   const p=randomSidewalk(45);setTarget(p.x,p.z,d.color);toast('📦 ¡Paquete recogido! Al portal marcado');}
  else completeMission();
 }else if(d.id==='rastro'||d.id==='carrera'){
  mission.step++;sfx('pick');
  if(mission.step>=mission.points.length)completeMission();
  else setTarget(mission.points[mission.step].x,mission.points[mission.step].z,d.color);
 }else if(d.id==='erebo'){
  if(mission.stage===0){mission.stage=1;sfx('chirp');
   toast('🦜 ¡Erebo! Vuelve a casa y te sigue volando');
   setTarget(homePos.x,homePos.z+4.2,d.color);}
  else completeMission();
 }
 updateHUD();
}

// ---------- Jugador ----------
const P={pos:new THREE.Vector3(0,0,62),vel:new THREE.Vector3(),yaw:Math.PI,speed:0,
 grounded:true,vy:0,stumble:0,invuln:0,runPhase:0};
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
 // límites del barrio
 pos.x=clamp(pos.x,-WORLD+1.2,WORLD-1.2);
 pos.z=clamp(pos.z,-WORLD+1.2,WORLD-1.2);
 for(let iter=0;iter<3;iter++){
  for(const c of colliders){
   const nx=clamp(pos.x,c.minX,c.maxX),nz=clamp(pos.z,c.minZ,c.maxZ);
   let dx=pos.x-nx,dz=pos.z-nz;const d2=dx*dx+dz*dz;
   if(d2>r*r)continue;
   if(d2>1e-6){const d=Math.sqrt(d2);pos.x=nx+dx/d*r;pos.z=nz+dz/d*r;}
   else{ // dentro: expulsar por el lado más cercano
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
 const maxSpeed=P.stumble>0?2.2:(sprint?11.5:6.8);
 let tx=0,tz=0;
 if(f||s){
  const len=Math.hypot(f,s),nf=f/len,ns=s/len;
  const sin=Math.sin(camYaw),cos=Math.cos(camYaw);
  // adelante de cámara = dirección en la que mira
  tx=(-sin*nf+cos*ns)*maxSpeed;
  tz=(-cos*nf-sin*ns)*maxSpeed;
 }
 const accel=P.grounded?26:8;
 P.vel.x+=clamp(tx-P.vel.x,-accel*dt,accel*dt);
 P.vel.z+=clamp(tz-P.vel.z,-accel*dt,accel*dt);
 P.pos.x+=P.vel.x*dt;P.pos.z+=P.vel.z*dt;
 collide(P.pos,0.46);
 // salto normal de perro (sin parkour) y suelo siempre sólido a y=0
 if(!P.grounded||P.pos.y>0){
  P.vy-=19*dt;P.pos.y+=P.vy*dt;
  if(P.pos.y<=0){P.pos.y=0;P.vy=0;P.grounded=true;}
 }
 P.speed=Math.hypot(P.vel.x,P.vel.z);
 if(P.speed>0.4){
  const targetYaw=Math.atan2(P.vel.x,P.vel.z);
  P.yaw=angLerp(P.yaw,targetYaw,Math.min(1,dt*9));
 }
 if(P.stumble>0)P.stumble-=dt;
 if(P.invuln>0)P.invuln-=dt;
}
function jump(){if(P.grounded&&state==='playing'){P.vy=5.4;P.grounded=false;sfx('jump');}}

// ---------- Mundo vivo ----------
function updateWorld(dt){
 // tráfico
 for(const car of cars){
  const g=car.group;
  if(car.vertical){g.position.z+=car.dir*car.speed*dt;
   if(g.position.z>WORLD+14)g.position.z=-WORLD-14;
   if(g.position.z<-WORLD-14)g.position.z=WORLD+14;}
  else{g.position.x+=car.dir*car.speed*dt;
   if(g.position.x>WORLD+14)g.position.x=-WORLD-14;
   if(g.position.x<-WORLD-14)g.position.x=WORLD+14;}
  car.wheels.forEach(w=>w.rotation.x+=car.speed*dt/0.36);
  if(car.nearCd>0)car.nearCd-=dt;
  // choque / esquiva rozando
  const dx=P.pos.x-g.position.x,dz=P.pos.z-g.position.z;
  const along=car.vertical?Math.abs(dz):Math.abs(dx);
  const side=car.vertical?Math.abs(dx):Math.abs(dz);
  if(along<2.6&&side<1.45&&P.pos.y<0.8){
   if(P.invuln<=0){P.stumble=1.1;P.invuln=1.6;
    P.vel.x+=dx*4;P.vel.z+=dz*4;toast('🚗 ¡Cuidado, Bicho!');sfx('thud');}
  }else if(mission&&mission.def.id==='trafico'&&along<3.4&&side>=1.45&&side<2.6&&P.speed>3&&car.nearCd<=0){
   car.nearCd=4;mission.count++;sfx('pick');
   toast('🚗 ¡Esquiva rozando! '+mission.count+' / 5');
   if(mission.count>=5)completeMission();else updateHUD();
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
    if(mission.count>=mission.need){completeMission();}
   }
   toast('🦴 Hueso encontrado ('+bonesGot+' / '+bones.length+')');
   updateHUD();
  }
 }
 // marcadores: pulso y giro de carteles hacia cámara
 for(const m of markers){
  const done=missionDone[currentLevel+':'+m.def.id];
  m.group.visible=!mission||mission.def!==m.def;
  m.icon.position.y=3.1+Math.sin(elapsed*2.2+m.x)*0.22;
  m.icon.material.opacity=done?0.35:0.75;
  m.sign.rotation.y=Math.atan2(camera.position.x-m.sign.position.x,camera.position.z-m.sign.position.z);
  if(m.group.userData.ring)m.group.userData.ring.scale.setScalar(1+Math.sin(elapsed*3)*0.07);
 }
 if(targetBeacon&&targetBeacon.userData.ring)
  targetBeacon.userData.ring.scale.setScalar(1+Math.sin(elapsed*4)*0.10);
 if(homeBeacon&&homeBeacon.userData.ring)
  homeBeacon.userData.ring.scale.setScalar(1+Math.sin(elapsed*2.6)*0.06);
 // Erebo: en percha o siguiendo a Bicho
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
 // lluvia alrededor de Bicho
 if(rain){
  rain.position.set(P.pos.x,0,P.pos.z);
  const pos=rain.geometry.attributes.position;
  const n=Math.min(pos.count,rain.userData.count*(qualityName==='media'?0.35:qualityName==='alta'?0.65:1));
  rain.geometry.setDrawRange(0,n);
  for(let i=0;i<n;i++){let y=pos.getY(i)-dt*17;if(y<0)y=34;pos.setY(i,y);}
  pos.needsUpdate=true;
 }
 // luces de neón cercanas siguen a Bicho (pool)
 const spots=markers.map(m=>[m.x,m.z,m.def.color]);
 neonLights.forEach((L,i)=>{
  const s=spots[(i+((elapsed/6)|0))%spots.length]||[0,0,0x00e5ff];
  L.position.set(lerp(L.position.x,s[0],dt*0.7),4.2,lerp(L.position.z,s[1],dt*0.7));
  L.color.setHex(s[2]);
 });
 moon.position.set(P.pos.x-40,70,P.pos.z-30);
 moon.target.position.copy(P.pos);
 updateMission(dt);
}
// ---------- Animación de Bicho ----------
let animT=0;
function animateDog(dt){
 animT+=dt;
 const speed=P.speed;
 const run=clamp(speed/11.5,0,1);
 P.runPhase+=dt*(2.2+speed*1.55);
 const ph=P.runPhase;
 dog.position.copy(P.pos);
 dog.rotation.y=P.yaw;
 const body=dogParts.body;
 const gallop=speed>8.6;
 // balanceo y flexión de lomo
 body.position.y=0.50+Math.sin(ph*2)*(0.012+run*0.045)+(P.grounded?0:0.03);
 body.rotation.x=gallop?Math.sin(ph)*0.13:(speed>0.5?Math.sin(ph*2)*0.025:Math.sin(animT*1.8)*0.012);
 body.rotation.z=speed>0.5?Math.sin(ph)*0.035:0;
 // respiración en reposo
 const breath=1+Math.sin(animT*2.1)*0.012*(1-run);
 body.scale.set(breath,1,1);
 // patas: trote diagonal / galope
 const phases=gallop?[0,0.35,Math.PI,Math.PI+0.35]:[0,Math.PI,Math.PI,0];
 dogParts.legs.forEach((leg,i)=>{
  const p=ph+phases[i];
  const swing=speed>0.4?Math.sin(p)*(0.42+run*0.5):0;
  leg.hip.rotation.x=lerp(leg.hip.rotation.x,P.grounded?swing:(leg.front?-0.55:0.45),Math.min(1,dt*18));
  const bend=speed>0.4?Math.max(0,Math.sin(p-0.9))*(0.55+run*0.65):0.04;
  leg.knee.rotation.x=lerp(leg.knee.rotation.x,P.grounded?(leg.front?bend:-bend*0.8):(leg.front?0.7:-0.5),Math.min(1,dt*18));
  leg.paw.rotation.x=-(leg.hip.rotation.x+leg.knee.rotation.x)*0.55;
 });
 // cabeza: mira al frente, bob al correr, olfatea en reposo
 const head=dogParts.head;
 head.rotation.x=(speed>0.5?Math.sin(ph*2+0.6)*0.06:-0.05+Math.sin(animT*0.9)*0.05)+(P.grounded?0:-0.18);
 head.rotation.y=speed>0.5?Math.sin(ph)*0.04:Math.sin(animT*0.55)*0.28;
 head.position.y=0.30+Math.sin(ph*2)*(0.006+run*0.02);
 // lengua fuera al correr / jadear
 dogParts.tongue.visible=speed>3.4||Math.sin(animT*0.4)>0.55;
 dogParts.tongue.scale.y=1+Math.sin(animT*9)*0.12;
 dogParts.jaw.position.y=-0.155-(dogParts.tongue.visible?0.018:0);
 // orejas con muelle
 dogParts.ears.forEach(ear=>{
  const target=(P.grounded?Math.sin(ph*2+ear.side)*0.10*run:-0.5)-run*0.22;
  ear.vel+=(target-ear.ang)*dt*60;ear.vel*=Math.pow(0.0018,dt);ear.ang+=ear.vel*dt;
  ear.g.rotation.x=-0.06+ear.ang;
  ear.g.rotation.z=ear.side*(0.10+run*0.08);
 });
 // cola: meneo feliz, más rápido con misión/hueso cerca
 const happy=mission?1.5:1;
 dogParts.tailBase.rotation.y=Math.sin(animT*(4.5+run*5)*happy)*(0.35+run*0.25);
 dogParts.tailBase.rotation.x=-0.55-run*0.25;
 dogParts.tail.forEach((seg,i)=>{
  seg.rotation.y=Math.sin(animT*(4.5+run*5)*happy-i*0.65)*0.30;
  seg.rotation.x=0.10+Math.sin(ph-i*0.5)*0.05*run;
 });
 // parpadeo
 dogParts.blink-=dt;
 if(dogParts.blink<-2.6-Math.random()*2)dogParts.blink=0.16;
 const lidScale=dogParts.blink>0?2.6:1;
 dogParts.eyes.forEach(e=>e.lid.scale.y=lidScale);
}
// ---------- Cámara tercera persona ----------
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
 if(state==='menu'){camYaw+=dt*0.14;}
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
 if($('combo'))$('combo').textContent='Misiones del barrio: '+done+' / 6';
 if($('best'))$('best').textContent=bestTimes[currentLevel]?'Récord barrio: '+fmt(bestTimes[currentLevel]):'';
}
function drawMinimap(){
 const c=$('minimap');if(!c||!c.getContext)return;
 let g;try{g=c.getContext('2d');}catch(e){return;}
 if(!g||!g.fillRect)return;
 const S=150,sc=S/(WORLD*2);
 g.fillStyle='rgba(6,10,28,0.92)';g.fillRect(0,0,S,S);
 g.strokeStyle='rgba(120,160,220,0.5)';g.lineWidth=5;
 ROADS.forEach(r=>{g.beginPath();g.moveTo((r+WORLD)*sc,0);g.lineTo((r+WORLD)*sc,S);g.stroke();
  g.beginPath();g.moveTo(0,(r+WORLD)*sc);g.lineTo(S,(r+WORLD)*sc);g.stroke();});
 const dot=(x,z,color,r)=>{g.fillStyle=color;g.beginPath();
  g.arc((x+WORLD)*sc,(z+WORLD)*sc,r,0,TAU);g.fill();};
 bones.forEach(b=>{if(!b.taken)dot(b.x,b.z,'#ffd23f',2.4);});
 markers.forEach(m=>{if(!missionDone[currentLevel+':'+m.def.id])
  dot(m.x,m.z,'#'+new THREE.Color(m.def.color).getHexString(),4);});
 if(mission&&mission.target)dot(mission.target.x,mission.target.z,'#ffffff',5);
 dot(homePos.x,homePos.z,'#ffb347',4);
 // Bicho con dirección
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
  // lluvia suave: ruido filtrado
  const len=audioCtx.sampleRate*2,buf=audioCtx.createBuffer(1,len,audioCtx.sampleRate);
  const data=buf.getChannelData(0);for(let i=0;i<len;i++)data[i]=(Math.random()*2-1)*0.35;
  const src=audioCtx.createBufferSource();src.buffer=buf;src.loop=true;
  const filt=audioCtx.createBiquadFilter();filt.type='lowpass';filt.frequency.value=900;
  const gain=audioCtx.createGain();gain.gain.value=0.035;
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
 else if(kind==='thud'){tone(90,0.25,'sine',0.20,45);}
 else if(kind==='chirp'){[1560,1980,1560,2340].forEach((f,i)=>setTimeout(()=>tone(f,0.10,'sine',0.10),i*95));}
 else if(kind==='bark'){tone(210,0.13,'square',0.10,120);setTimeout(()=>tone(240,0.13,'square',0.10,130),170);}
}
// ---------- Flujo de partida ----------
function loadLevel(level){
 currentLevel=clamp(level,0,LEVELS.length-1);
 mission=null;elapsed=0;bonesGot=0;sniffCd=0;
 buildCity(currentLevel);buildMarkers(LEVELS[currentLevel]);
 P.pos.set(0,0,62);P.vel.set(0,0,0);P.yaw=Math.PI;P.vy=0;P.grounded=true;P.stumble=0;P.invuln=0;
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
 toast('🐶 Mundo libre: acércate a un marcador luminoso y pulsa E');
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
 $('finish-stats').innerHTML='6 misiones del barrio completadas<br>Tiempo: <b>'+fmt(t)+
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
 if(mb)mb.textContent='Recompensas: '+totalRewards+' 🦴 · Barrios completados: '+
  Object.keys(completedLevels).length+' / '+LEVELS.length;
}
function applyQuality(name){
 qualityName=name;
 const dpr=typeof devicePixelRatio!=='undefined'?devicePixelRatio:1;
 const ratio=name==='ultra'?Math.min(dpr*1.35,2.6):name==='alta'?Math.min(dpr,1.8):1;
 renderer.setPixelRatio(ratio);
 renderer.setSize(innerWidth,innerHeight);
 const shadow=name==='ultra'?4096:name==='alta'?2048:1024;
 if(moon.shadow.mapSize.x!==shadow){
  moon.shadow.mapSize.set(shadow,shadow);
  if(moon.shadow.map){moon.shadow.map.dispose();moon.shadow.map=null;}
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
 // olfatear: pista hacia hueso escondido más cercano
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
// ---------- Entrada ----------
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
 if(i<unlockedLevels)loadLevel(i);else toast('🔒 Completa el barrio anterior');
}));
document.querySelectorAll('.qbtn').forEach(b=>b.addEventListener('click',()=>applyQuality(b.dataset.quality)));
if(renderer.domElement.addEventListener)renderer.domElement.addEventListener('click',()=>{
 if(state==='playing'&&document.pointerLockElement!==renderer.domElement&&renderer.domElement.requestPointerLock){
  try{renderer.domElement.requestPointerLock();}catch(e){}}
});
// ---------- Bucle ----------
let last=performance.now(),hudTick=0;
function frame(now){
 requestAnimationFrame(frame);
 let dt=Math.min(0.05,(now-last)/1000);last=now;
 if(state==='playing'){
  elapsed+=dt;
  if(sniffCd>0)sniffCd-=dt;
  stepPlayer(dt);updateWorld(dt);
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
  updateWorld(dt);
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
