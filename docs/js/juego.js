'use strict';
/* Las Aventuras de Bicho. Plataformas 3D con Three.js. Todo generado por código. */
const $=id=>document.getElementById(id);
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const lerp=(a,b,t)=>a+(b-a)*t;
const rand=(a,b)=>a+Math.random()*(b-a);

// ---------- Renderer / escena ----------
const renderer=new THREE.WebGLRenderer({antialias:true,powerPreference:'high-performance'});
renderer.setSize(innerWidth,innerHeight);
renderer.shadowMap.enabled=true;
renderer.shadowMap.type=THREE.PCFSoftShadowMap;
renderer.outputColorSpace=THREE.SRGBColorSpace;
renderer.toneMapping=THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure=1.18;
$('game').appendChild(renderer.domElement);

// Calidad gráfica: Ultra HD por defecto (selector en el menú inicial).
const QUALITY={
  media:{pixel:1.5,shadow:1024,particles:0.55,aniso:4},
  alta:{pixel:2,shadow:2048,particles:1,aniso:8},
  ultra:{pixel:2.6,shadow:4096,particles:1.7,aniso:16},
};
let qualityName=localStorage.getItem('bichobot-quality')||'ultra';
if(!QUALITY[qualityName])qualityName='ultra';
let particleScale=QUALITY[qualityName].particles;
function applyQuality(name){
  qualityName=QUALITY[name]?name:'ultra';
  const q=QUALITY[qualityName];
  particleScale=q.particles;
  // Ultra HD: supersampling suave sobre la densidad del Mac, con tope para no ir a tirones.
  renderer.setPixelRatio(Math.min((window.devicePixelRatio||1)*(qualityName==='ultra'?1.3:1),q.pixel));
  renderer.setSize(innerWidth,innerHeight);
  if(typeof sun!=='undefined'){
    sun.shadow.mapSize.set(q.shadow,q.shadow);
    if(sun.shadow.map){sun.shadow.map.dispose();sun.shadow.map=null;}
  }
  if(typeof allTextures!=='undefined')allTextures.forEach(t=>{
    t.anisotropy=Math.min(q.aniso,renderer.capabilities.getMaxAnisotropy());t.needsUpdate=true;});
  localStorage.setItem('bichobot-quality',qualityName);
  document.querySelectorAll('.qbtn').forEach(b=>b.classList.toggle('active',b.dataset.quality===qualityName));
}
document.querySelectorAll('.qbtn').forEach(b=>b.addEventListener('click',()=>applyQuality(b.dataset.quality)));

const scene=new THREE.Scene();
scene.background=new THREE.Color(0x1a2a6b);
scene.fog=new THREE.Fog(0x7a6fd0,95,380);
const camera=new THREE.PerspectiveCamera(62,innerWidth/innerHeight,0.1,900);

const sun=new THREE.DirectionalLight(0xffe7c4,2.6);
sun.position.set(60,90,40); sun.castShadow=true;
sun.shadow.mapSize.set(2048,2048);
sun.shadow.camera.left=-62;sun.shadow.camera.right=62;
sun.shadow.camera.top=62;sun.shadow.camera.bottom=-62;
sun.shadow.radius=4;
sun.shadow.camera.far=280; sun.shadow.bias=-0.0004;
scene.add(sun); scene.add(sun.target);
const hemi=new THREE.HemisphereLight(0x9fd8ff,0x5a3d99,1.05); scene.add(hemi);
const fill=new THREE.DirectionalLight(0xff7ae0,0.55); fill.position.set(-50,30,-60); scene.add(fill);

// Cielo futurista: degradado índigo→cian→magenta, sol de neón y banda de estrellas
const sky=new THREE.Mesh(new THREE.SphereGeometry(760,32,20),new THREE.ShaderMaterial({
  side:THREE.BackSide,depthWrite:false,fog:false,
  uniforms:{top:{value:new THREE.Color(0x120a4a)},mid:{value:new THREE.Color(0x1e6fd9)},
    hor:{value:new THREE.Color(0x36d6f2)},bot:{value:new THREE.Color(0xff8a5c)}},
  vertexShader:'varying vec3 vP; void main(){vP=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',
  fragmentShader:`uniform vec3 top;uniform vec3 mid;uniform vec3 hor;uniform vec3 bot;varying vec3 vP;
    float hash(vec3 p){return fract(sin(dot(p,vec3(12.9898,78.233,45.164)))*43758.5453);}
    void main(){
      vec3 d=normalize(vP); float h=d.y;
      vec3 c=h>0.28?mix(mid,top,smoothstep(0.28,0.85,h))
                  :h>0.02?mix(hor,mid,smoothstep(0.02,0.28,h))
                          :mix(bot,hor,smoothstep(-0.3,0.02,h));
      vec3 sunDir=normalize(vec3(0.45,0.34,0.35));
      float s=max(dot(d,sunDir),0.0);
      c+=vec3(1.0,0.55,0.25)*pow(s,90.0)*1.6+vec3(1.0,0.35,0.7)*pow(s,7.0)*0.35;
      float band=exp(-pow(abs(dot(d,normalize(vec3(0.3,0.85,-0.44))))*3.2,2.0));
      float star=step(0.9985,hash(floor(d*420.0)))*smoothstep(0.05,0.5,h);
      c+=vec3(0.75,0.9,1.0)*(band*0.16+star*1.4);
      gl_FragColor=vec4(c,1.0);
    }`
}));
scene.add(sky);
// Planeta anillado + fragmentos flotantes holográficos (decoración lejana)
const planet=new THREE.Group();
(function buildPlanet(){
  const body=new THREE.Mesh(new THREE.SphereGeometry(46,40,28),
    new THREE.MeshStandardMaterial({color:0x7a4fd0,roughness:0.65,metalness:0.1,
      emissive:0x2a1160,emissiveIntensity:0.55}));
  planet.add(body);
  [58,70,84].forEach((r,i)=>{
    const ring=new THREE.Mesh(new THREE.RingGeometry(r,r+3.2,72),
      new THREE.MeshBasicMaterial({color:[0x3ff2dd,0xff3df2,0xffa53f][i],
        transparent:true,opacity:0.4-i*0.09,side:THREE.DoubleSide,fog:false}));
    ring.rotation.x=Math.PI/2.35; ring.rotation.y=0.35; planet.add(ring);
  });
  planet.position.set(-330,150,-620); scene.add(planet);
})();

// ---------- Texturas procedurales de alta resolución (sin assets externos) ----------
const allTextures=[];
function canvasTexture(size,draw,repeat){
  const c=document.createElement('canvas'); c.width=c.height=size;
  draw(c.getContext('2d'),size);
  const t=new THREE.CanvasTexture(c);
  t.wrapS=t.wrapT=THREE.RepeatWrapping;
  if(repeat)t.repeat.set(repeat,repeat);
  t.colorSpace=THREE.SRGBColorSpace;
  t.anisotropy=Math.min(QUALITY[qualityName].aniso,renderer.capabilities.getMaxAnisotropy());
  allTextures.push(t); return t;
}
function hairStrokes(ctx,S,colors,n,len,alpha){
  ctx.lineCap='round';
  for(let i=0;i<n;i++){
    ctx.strokeStyle=colors[(Math.random()*colors.length)|0];
    ctx.globalAlpha=alpha*rand(0.4,1); ctx.lineWidth=rand(1,2.6);
    const x=rand(-20,S),y=rand(-20,S),a=rand(-0.5,0.5)+Math.PI/2,l=len*rand(0.5,1.4);
    ctx.beginPath();ctx.moveTo(x,y);
    ctx.quadraticCurveTo(x+Math.cos(a)*l*0.5+rand(-4,4),y+Math.sin(a)*l*0.5,
                         x+Math.cos(a)*l,y+Math.sin(a)*l);ctx.stroke();
  }
  ctx.globalAlpha=1;
}
// Pelaje atigrado de Bicho: marrón medio con rayas oscuras onduladas + pelo fino
const brindleTex=canvasTexture(1024,(ctx,S)=>{
  const g=ctx.createLinearGradient(0,0,S,S);
  g.addColorStop(0,'#96683c');g.addColorStop(0.5,'#7d522c');g.addColorStop(1,'#8f6034');
  ctx.fillStyle=g;ctx.fillRect(0,0,S,S);
  for(let i=0;i<95;i++){ // rayas atigradas
    ctx.strokeStyle=['#2e1c10','#3d2614','#54341a','#1f130b'][(Math.random()*4)|0];
    ctx.globalAlpha=rand(0.5,0.92); ctx.lineWidth=rand(7,26); ctx.lineCap='round';
    let x=rand(-60,S),y=-40; ctx.beginPath();ctx.moveTo(x,y);
    while(y<S+40){y+=rand(70,150);x+=rand(-46,46);ctx.lineTo(x,y);}
    ctx.stroke();
  }
  ctx.globalAlpha=1;
  hairStrokes(ctx,S,['#a97a48','#5f3d20','#c1915c','#33200f'],5200,26,0.5);
},2);
// Pelaje blanco con sombreado crema y pelo fino
const whiteFurTex=canvasTexture(1024,(ctx,S)=>{
  const g=ctx.createLinearGradient(0,0,0,S);
  g.addColorStop(0,'#ffffff');g.addColorStop(0.6,'#f3eee4');g.addColorStop(1,'#e7ddcc');
  ctx.fillStyle=g;ctx.fillRect(0,0,S,S);
  hairStrokes(ctx,S,['#ffffff','#e9e0cd','#d9cdb2','#fbf7ec'],4600,24,0.55);
},2);
// Hocico blanco con motitas rosas
const muzzleTex=canvasTexture(512,(ctx,S)=>{
  ctx.fillStyle='#fdf6ee';ctx.fillRect(0,0,S,S);
  for(let i=0;i<340;i++){
    ctx.fillStyle=['#f2a7b8','#e88ca2','#f7c3cf','#d97b92'][(Math.random()*4)|0];
    ctx.globalAlpha=rand(0.35,0.9);
    ctx.beginPath();ctx.ellipse(rand(0,S),rand(0,S),rand(2,9),rand(1.5,6),rand(0,3),0,7);ctx.fill();
  }
  ctx.globalAlpha=1;
  hairStrokes(ctx,S,['#ffffff','#efe3d2'],1500,16,0.5);
},1);
// Panel metálico futurista con circuitos de neón para plataformas y torres
function panelTexture(base,line,glow){
  return canvasTexture(1024,(ctx,S)=>{
    ctx.fillStyle=base;ctx.fillRect(0,0,S,S);
    for(let i=0;i<2600;i++){ctx.fillStyle=Math.random()<0.5?'rgba(255,255,255,0.05)':'rgba(0,0,0,0.07)';
      ctx.fillRect(rand(0,S),rand(0,S),rand(1,3),rand(1,3));}
    ctx.strokeStyle=line;ctx.lineWidth=5;
    for(let i=0;i<=4;i++){ctx.beginPath();ctx.moveTo(i*S/4,0);ctx.lineTo(i*S/4,S);ctx.stroke();
      ctx.beginPath();ctx.moveTo(0,i*S/4);ctx.lineTo(S,i*S/4);ctx.stroke();}
    ctx.strokeStyle=glow;ctx.lineWidth=3;ctx.shadowColor=glow;ctx.shadowBlur=14;
    for(let i=0;i<26;i++){ // pistas de circuito
      let x=((Math.random()*8)|0)*S/8,y=((Math.random()*8)|0)*S/8;
      ctx.beginPath();ctx.moveTo(x,y);
      for(let k=0;k<4;k++){if(Math.random()<0.5)x+=rand(-2,2)*S/8;else y+=rand(-2,2)*S/8;ctx.lineTo(x,y);}
      ctx.stroke();
      ctx.fillStyle=glow;ctx.beginPath();ctx.arc(x,y,6,0,7);ctx.fill();
    }
    ctx.shadowBlur=0;ctx.fillStyle='rgba(20,26,40,0.85)';
    for(let i=0;i<4;i++)for(let j=0;j<4;j++){
      ctx.beginPath();ctx.arc(28+i*S/4,28+j*S/4,9,0,7);ctx.fill();
      ctx.beginPath();ctx.arc(S-28-i*S/4,S-28-j*S/4,9,0,7);ctx.fill();}
  },1);
}
const panelWhiteTex=panelTexture('#e8eef6','rgba(90,120,160,0.55)','rgba(0,229,255,0.85)');
const panelDarkTex=panelTexture('#232a3d','rgba(120,160,220,0.4)','rgba(255,61,242,0.8)');
const glowSpriteTex=canvasTexture(256,(ctx,S)=>{
  const g=ctx.createRadialGradient(S/2,S/2,0,S/2,S/2,S/2);
  g.addColorStop(0,'rgba(255,255,255,1)');g.addColorStop(0.25,'rgba(255,255,255,0.55)');
  g.addColorStop(1,'rgba(255,255,255,0)');
  ctx.fillStyle=g;ctx.fillRect(0,0,S,S);
},1);

// ---------- Materiales ----------
const M={
  white:new THREE.MeshStandardMaterial({map:panelWhiteTex,bumpMap:panelWhiteTex,bumpScale:0.05,
    color:0xffffff,roughness:0.32,metalness:0.55}),
  orange:new THREE.MeshStandardMaterial({color:0xff7a1a,roughness:0.38,metalness:0.35,
    emissive:0x903c00,emissiveIntensity:0.35}),
  dark:new THREE.MeshStandardMaterial({map:panelDarkTex,bumpMap:panelDarkTex,bumpScale:0.04,
    color:0xbfc8e8,roughness:0.42,metalness:0.7}),
  steel:new THREE.MeshStandardMaterial({color:0xb8cadd,roughness:0.22,metalness:0.92}),
  red:new THREE.MeshStandardMaterial({color:0xe8342e,roughness:0.38,metalness:0.3,
    emissive:0x660000,emissiveIntensity:0.4}),
  black:new THREE.MeshStandardMaterial({color:0x14181f,roughness:0.3,metalness:0.5}),
  yarn:new THREE.MeshStandardMaterial({color:0xc23b4e,roughness:0.95,metalness:0}),
  glow:new THREE.MeshBasicMaterial({color:0x3ff2dd}),
  glowOrange:new THREE.MeshBasicMaterial({color:0xffa53f}),
  glowPink:new THREE.MeshBasicMaterial({color:0xff3df2}),
  cloud:new THREE.MeshStandardMaterial({color:0xf2e9ff,roughness:1,metalness:0,transparent:true,opacity:0.9,
    emissive:0x6644aa,emissiveIntensity:0.18}),
  glass:new THREE.MeshStandardMaterial({color:0x9fe8ff,roughness:0.08,metalness:0.2,transparent:true,opacity:0.55,
    emissive:0x116688,emissiveIntensity:0.5}),
};
applyQuality(qualityName);
function box(w,h,d,mat,x,y,z,parent){
  const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),mat);
  m.position.set(x,y,z); m.castShadow=true; m.receiveShadow=true;
  (parent||scene).add(m); return m;
}
function cyl(rt,rb,h,mat,x,y,z,parent,seg){
  const m=new THREE.Mesh(new THREE.CylinderGeometry(rt,rb,h,seg||20),mat);
  m.position.set(x,y,z); m.castShadow=true; m.receiveShadow=true;
  (parent||scene).add(m); return m;
}
function sph(r,mat,x,y,z,parent){
  const m=new THREE.Mesh(new THREE.SphereGeometry(r,20,16),mat);
  m.position.set(x,y,z); m.castShadow=true;
  (parent||scene).add(m); return m;
}

// ---------- Océano de nubes ----------
const cloudMeshes=[];
(function clouds(){
  const geo=new THREE.SphereGeometry(1,10,8);
  const inst=new THREE.InstancedMesh(geo,M.cloud,420);
  const d=new THREE.Object3D();
  for(let i=0;i<420;i++){
    const side=Math.random()<0.5?-1:1;
    d.position.set(side*rand(14,190),rand(-46,-20),rand(60,-560));
    d.scale.set(rand(10,30),rand(3,6.5),rand(8,22));
    d.rotation.y=rand(0,Math.PI);
    d.updateMatrix(); inst.setMatrixAt(i,d.matrix);
  }
  scene.add(inst); cloudMeshes.push(inst);
  // capa lejana bajo el recorrido
  const inst2=new THREE.InstancedMesh(geo,M.cloud,160);
  for(let i=0;i<160;i++){
    d.position.set(rand(-260,260),rand(-70,-48),rand(80,-620));
    d.scale.set(rand(26,60),rand(6,11),rand(20,44));
    d.rotation.y=rand(0,Math.PI); d.updateMatrix(); inst2.setMatrixAt(i,d.matrix);
  }
  scene.add(inst2); cloudMeshes.push(inst2);
})();

// ---------- Plataformas (colisión AABB) ----------
const platforms=[];   // {mesh,hw,hh,hd,type,base,amp,speed,phase,axis,vel,fallT,state}
function platform(x,y,z,w,d,opts){
  opts=opts||{};
  const h=opts.h||1.1;
  const g=new THREE.Group(); g.position.set(x,y,z); scene.add(g);
  const topMat=opts.mat||M.white;
  box(w,h,d,topMat,0,-h/2,0,g);
  // borde naranja + franja luminosa turquesa: lectura de nivel
  box(w+0.24,0.32,d+0.24,M.orange,0,-h-0.05,0,g);
  const edgeMat=opts.type==='fall'?M.glowPink:(opts.type==='belt'?M.glowOrange:M.glow);
  box(w*0.98,0.1,0.3,edgeMat,0,0.03,d/2-0.32,g).castShadow=false;
  box(w*0.98,0.1,0.3,edgeMat,0,0.03,-d/2+0.32,g).castShadow=false;
  box(0.3,0.1,d*0.98,edgeMat,w/2-0.32,0.03,0,g).castShadow=false;
  box(0.3,0.1,d*0.98,edgeMat,-w/2+0.32,0.03,0,g).castShadow=false;
  [[-1,-1],[1,-1],[-1,1],[1,1]].forEach(c=>{
    const post=cyl(0.09,0.09,0.85,M.steel,c[0]*(w/2-0.32),0.42,c[1]*(d/2-0.32),g,8);
    post.castShadow=false;
    const tip=sph(0.14,edgeMat,c[0]*(w/2-0.32),0.92,c[1]*(d/2-0.32),g); tip.castShadow=false;
  });
  const holo=new THREE.Mesh(new THREE.TorusGeometry(Math.max(w,d)*0.34,0.07,8,44),
    new THREE.MeshBasicMaterial({color:0x3ff2dd,transparent:true,opacity:0.5}));
  holo.rotation.x=Math.PI/2; holo.position.y=-h-2.1; g.add(holo);
  // patas / estructura inferior
  if(opts.legs!==false){
    const lx=w/2-0.8,lz=d/2-0.8;
    [[-lx,-lz],[lx,-lz],[-lx,lz],[lx,lz]].forEach(p=>cyl(0.22,0.3,5,M.steel,p[0],-h-2.6,p[1],g,10));
    cyl(0.16,0.16,Math.max(w,d)*0.9,M.dark,0,-h-4.6,0,g,8).rotation.z=Math.PI/2;
  }
  const p={mesh:g,hw:w/2,hh:h,hd:d/2,type:opts.type||'static',
    base:new THREE.Vector3(x,y,z),amp:opts.amp||0,speed:opts.speed||1,
    phase:opts.phase||0,axis:opts.axis||'x',vel:new THREE.Vector3(),
    fallT:0,state:0,tilt:opts.tilt||0,belt:opts.belt||0};
  platforms.push(p); return p;
}
function bouncePad(x,y,z){
  const g=new THREE.Group(); g.position.set(x,y,z); scene.add(g);
  cyl(1.5,1.8,0.5,M.dark,0,-0.25,0,g);
  const top=cyl(1.35,1.35,0.35,M.red,0,0.1,0,g);
  const ring=new THREE.Mesh(new THREE.TorusGeometry(1.5,0.09,10,32),M.glowOrange);
  ring.rotation.x=Math.PI/2; ring.position.y=0.3; g.add(ring);
  const p={mesh:g,hw:1.5,hh:0.4,hd:1.5,type:'bounce',base:new THREE.Vector3(x,y,z),
    amp:0,speed:1,phase:0,axis:'x',vel:new THREE.Vector3(),fallT:0,state:0,tilt:0,belt:0,top:top};
  platforms.push(p); return p;
}

// ---------- Decoración industrial ----------
const turbines=[],fans=[],alarms=[],spinners=[];
function turbine(x,y,z,r,axisZ){
  const g=new THREE.Group(); g.position.set(x,y,z); scene.add(g);
  const ring=new THREE.Mesh(new THREE.TorusGeometry(r,r*0.09,12,44),M.white);
  ring.castShadow=true; g.add(ring);
  const ring2=new THREE.Mesh(new THREE.TorusGeometry(r*0.82,r*0.035,8,40),M.orange); g.add(ring2);
  const rotor=new THREE.Group(); g.add(rotor);
  sph(r*0.16,M.dark,0,0,0,rotor);
  for(let i=0;i<7;i++){
    const blade=box(r*0.2,r*0.78,0.18,M.steel,0,r*0.5,0,rotor);
    blade.rotation.y=0.5;
    const holder=new THREE.Group(); holder.rotation.z=i/7*Math.PI*2;
    rotor.remove(blade); holder.add(blade); rotor.add(holder);
  }
  cyl(0.5,0.7,r*1.5,M.steel,0,-r*1.35,0,g,12);
  if(!axisZ)g.rotation.y=Math.PI/2;
  turbines.push(rotor); return g;
}
function tower(x,z,h,r){
  const g=new THREE.Group(); g.position.set(x,0,z); scene.add(g);
  cyl(r,r*1.25,h,M.white,0,h/2-14,0,g,18);
  cyl(r*1.06,r*1.06,1.4,M.orange,0,h-14.6,0,g,18);
  cyl(r*0.55,r*0.55,3.4,M.dark,0,h-11.6,0,g,14);
  const lamp=sph(0.55,M.glowOrange,0,h-9.4,0,g); lamp.castShadow=false;
  alarms.push(lamp);
  for(let i=0;i<4;i++){
    const win=box(0.18,1.6,1.1,M.glow,Math.cos(i*1.7)*r*0.99,h*0.45-14,Math.sin(i*1.7)*r*0.99,g);
    win.lookAt(x+Math.cos(i*1.7)*10,h*0.45-14,z+Math.sin(i*1.7)*10); win.castShadow=false;
  }
  return g;
}
function pipes(x,y,z,len,vertical){
  const g=new THREE.Group(); g.position.set(x,y,z); scene.add(g);
  const p=cyl(0.55,0.55,len,M.steel,0,0,0,g,14);
  const p2=cyl(0.34,0.34,len,M.orange,1.05,0,0,g,12);
  if(!vertical){p.rotation.x=Math.PI/2;p2.rotation.x=Math.PI/2;}
  for(let i=-1;i<=1;i++){
    const t=new THREE.Mesh(new THREE.TorusGeometry(0.62,0.12,8,20),M.dark);
    t.position.set(0,vertical?i*len/3:0,vertical?0:i*len/3);
    if(!vertical)t.rotation.x=0; else t.rotation.x=Math.PI/2;
    g.add(t);
  }
  return g;
}
function fanLift(x,y,z){
  const g=new THREE.Group(); g.position.set(x,y,z); scene.add(g);
  cyl(2.1,2.4,0.7,M.dark,0,-0.35,0,g,24);
  const rotor=new THREE.Group(); rotor.position.y=0.05; g.add(rotor);
  for(let i=0;i<5;i++){
    const h=new THREE.Group(); h.rotation.y=i/5*Math.PI*2;
    const b=box(1.7,0.08,0.55,M.orange,0.95,0,0,h); b.rotation.z=0.35; rotor.add(h);
  }
  fans.push(rotor);
  // columna de aire visible
  const air=new THREE.Mesh(new THREE.CylinderGeometry(1.9,1.5,13,20,1,true),
    new THREE.MeshBasicMaterial({color:0xbffcff,transparent:true,opacity:0.16,side:THREE.DoubleSide,depthWrite:false}));
  air.position.y=6.5; g.add(air);
  const p={mesh:g,hw:2.1,hh:0.4,hd:2.1,type:'fan',base:new THREE.Vector3(x,y,z),
    amp:0,speed:1,phase:0,axis:'x',vel:new THREE.Vector3(),fallT:0,state:0,tilt:0,belt:0};
  platforms.push(p); return p;
}

// ---------- Anclajes magnéticos, orbes, checkpoints ----------
const anchors=[],orbs=[],checkpoints=[];
function anchor(x,y,z){
  const g=new THREE.Group(); g.position.set(x,y,z); scene.add(g);
  const core=sph(0.55,M.glow,0,0,0,g); core.castShadow=false;
  const r1=new THREE.Mesh(new THREE.TorusGeometry(1.05,0.09,10,36),M.glow); g.add(r1);
  const r2=new THREE.Mesh(new THREE.TorusGeometry(1.35,0.05,8,36),
    new THREE.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:0.7}));
  r2.rotation.x=Math.PI/2.4; g.add(r2);
  const light=new THREE.PointLight(0x3ff2dd,26,17,1.8); g.add(light);
  const halo=new THREE.Sprite(new THREE.SpriteMaterial({map:glowSpriteTex,color:0x3ff2dd,
    transparent:true,opacity:0.75,depthWrite:false}));
  halo.scale.set(4.6,4.6,1); g.add(halo);
  anchors.push({mesh:g,pos:new THREE.Vector3(x,y,z),r1:r1,r2:r2,core:core,cool:0});
}
function orb(x,y,z){
  const m=sph(0.42,M.glowOrange,x,y,z); m.castShadow=false;
  const halo=new THREE.Mesh(new THREE.TorusGeometry(0.62,0.045,8,24),M.glow);
  halo.position.set(x,y,z); scene.add(halo);
  const glowSpr=new THREE.Sprite(new THREE.SpriteMaterial({map:glowSpriteTex,color:0xffa53f,
    transparent:true,opacity:0.65,depthWrite:false}));
  glowSpr.scale.set(2.4,2.4,1); glowSpr.position.set(x,y,z); scene.add(glowSpr);
  orbs.push({mesh:m,halo:halo,glow:glowSpr,pos:new THREE.Vector3(x,y,z),taken:false,baseY:y});
}
function orbLine(x,y,z0,z1,n){for(let i=0;i<n;i++)orb(x,y,z0+(z1-z0)*(n===1?0:i/(n-1)));}
function checkpoint(x,y,z,label){
  const g=new THREE.Group(); g.position.set(x,y,z); scene.add(g);
  cyl(0.16,0.22,4.4,M.dark,0,2.2,0,g,10);
  const flag=box(1.7,0.95,0.08,M.orange,0.95,3.8,0,g);
  const orbTop=sph(0.3,M.glow,0,4.6,0,g); orbTop.castShadow=false;
  checkpoints.push({pos:new THREE.Vector3(x,y,z),label:label,flag:flag,hit:false});
}

// ---------- NIVELES: Las Aventuras de Bicho (5 mundos futuristas) ----------
let ship=null,shipBaseY=21.5;
let currentLevel=0;
let START=new THREE.Vector3(0,0.2,12);
const finishPos=new THREE.Vector3(0,19,-406);
function buildShipAt(x,y,z){
  ship=new THREE.Group(); ship.position.set(x,y,z); shipBaseY=y; scene.add(ship);
  const body=cyl(1.9,2.5,7,M.white,0,0,0,ship,20); body.rotation.x=Math.PI/2;
  const nose=sph(1.9,M.orange,0,0,-3.4,ship); nose.scale.z=1.25;
  const canopy=sph(1.25,M.glass,0,1.15,-1.2,ship); canopy.scale.set(1,0.72,1.5);
  box(7.6,0.28,2.2,M.orange,0,-0.5,2.2,ship);
  box(0.28,2.4,1.6,M.red,0,1.5,3.2,ship);
  [-2.6,2.6].forEach(ex=>{
    const eng=cyl(0.85,1.05,3.4,M.dark,ex,-0.7,2.4,ship,16); eng.rotation.x=Math.PI/2;
    const glow=cyl(0.62,0.62,0.25,M.glow,ex,-0.7,4.15,ship,16);
    glow.rotation.x=Math.PI/2; glow.castShadow=false;
    const spr=new THREE.Sprite(new THREE.SpriteMaterial({map:glowSpriteTex,color:0x3ff2dd,
      transparent:true,opacity:0.8,depthWrite:false}));
    spr.scale.set(3.2,3.2,1); spr.position.set(ex,-0.7,4.4); ship.add(spr);
  });
  const beam=new THREE.Mesh(new THREE.CylinderGeometry(1.7,2.6,7,20,1,true),
    new THREE.MeshBasicMaterial({color:0x3ff2dd,transparent:true,opacity:0.14,
      side:THREE.DoubleSide,depthWrite:false}));
  beam.position.set(0,-4.6,0); ship.add(beam);
}
function genericDecor(length,accentMat){
  for(let i=0,z=-25;z>-length;z-=52,i++){
    tower((i%2?1:-1)*rand(26,36),z,rand(48,72),rand(4.5,6.5));
    if(i%2===0)turbine((i%4?1:-1)*rand(23,29),rand(14,23),z-24,rand(7.5,10.5),false);
    if(i%3===0)pipes((i%2?1:-1)*rand(10,14),rand(5,10),z-12,44,false);
    const r=new THREE.Mesh(new THREE.TorusGeometry(rand(4,7),0.15,8,44),
      i%2?accentMat:M.glow);
    r.position.set((i%2?1:-1)*rand(15,29),rand(10,27),z-18);
    r.rotation.set(rand(0,3),rand(0,3),0); scene.add(r); spinners.push(r);
  }
  tower(-24,26,46,4.5); tower(26,20,54,5);
}
// Nivel 1: el recorrido original completo (Skybreak)
function buildLevelSkybreak(){
  platform(0,0,10,15,18);
  box(0.5,7,0.5,M.dark,-6.4,3.5,16); box(0.5,7,0.5,M.dark,6.4,3.5,16);
  box(13.4,0.7,0.7,M.orange,0,7,16);
  box(7,1.5,0.25,M.dark,0,5.9,16);
  box(6.4,0.28,0.1,M.glow,0,6.15,15.85).castShadow=false;
  box(4.6,0.28,0.1,M.glowOrange,0,5.6,15.85).castShadow=false;
  orbLine(0,1.6,-2,-2,1); orb(-3,1.6,4); orb(3,1.6,4);
  platform(0,0.4,-8,8,9);
  platform(0,1.0,-22,7,8,{type:'move',axis:'x',amp:5,speed:0.9});
  orbLine(0,2.8,-18,-26,3);
  platform(0,1.6,-38,7,14,{type:'belt',belt:-9});
  for(let i=0;i<6;i++)box(6.2,0.1,0.5,M.dark,0,1.68,-44+i*2.2).castShadow=false;
  orbLine(0,3.2,-34,-44,3);
  fanLift(0,1.8,-54);
  platform(0,10.5,-66,9,10);
  orb(0,12,-66); orb(-2.6,12,-63); orb(2.6,12,-63);
  platform(6,11,-80,6,7);
  anchor(0,14.5,-76); anchor(3,15.5,-88);
  platform(0,11.5,-96,9,10);
  orbLine(0,13.2,-92,-100,3);
  checkpoint(0,11.5,-96,'SECCIÓN 2 · EL NÚCLEO INDUSTRIAL');
  turbine(0,17,-112,9,true);
  platform(0,12,-112,6,16);
  orbLine(0,14,-106,-118,3);
  platform(-4,12.5,-130,6,8,{type:'tilt',tilt:0.16,speed:1.1});
  platform(4,13,-143,6,8,{type:'move',axis:'y',amp:2.6,speed:1.15});
  orb(4,16.5,-143);
  bouncePad(0,13.5,-156);
  turbine(0,22,-172,11,true);
  anchor(0,19,-164); anchor(0,22,-172); anchor(0,20,-182); anchor(0,17,-192);
  orb(0,23.5,-172); orb(0,21,-182);
  platform(0,14,-200,8,12,{type:'belt',belt:-13});
  orbLine(0,15.8,-196,-206,3);
  platform(0,14.5,-216,3.2,16);
  orbLine(0,16.2,-212,-222,3);
  platform(7,15,-230,6,7);
  orb(7,17.5,-230); orb(7,17.5,-226);
  anchor(3,19,-238);
  platform(0,15,-246,10,11);
  checkpoint(0,15,-246,'SECCIÓN 3 · EL COLAPSO');
  orbLine(0,16.8,-242,-250,3);
  platform(0,15.5,-262,6.5,8,{type:'fall'});
  platform(-5,16,-276,6,8,{type:'fall'});
  platform(4,16.5,-290,6,8,{type:'fall'});
  orb(-5,18,-276); orb(4,18.5,-290);
  platform(0,17,-304,6.5,8,{type:'fall'});
  anchor(0,21,-316); anchor(-4,22,-330); anchor(3,21,-344);
  orb(0,22.5,-323); orb(-1,23,-337);
  platform(0,17.5,-356,7,8,{type:'fall'});
  bouncePad(0,18,-368);
  anchor(0,25,-378); anchor(0,24,-392);
  platform(0,19,-406,16,20);
  orbLine(0,21,-400,-404,2);
  buildShipAt(0,21.5,-412);
  finishPos.set(0,19,-406);
  tower(-26,-30,52,5); tower(30,-70,64,6); tower(-34,-120,58,5.5);
  tower(36,-170,72,7); tower(-30,-220,60,5); tower(32,-275,66,6);
  tower(-36,-330,56,5.5); tower(30,-385,62,6); tower(-24,26,46,4.5); tower(26,20,54,5);
  turbine(-24,16,-95,8,false); turbine(26,20,-150,10,false);
  turbine(-28,18,-245,9,false); turbine(27,22,-320,10,false); turbine(-25,15,-375,8,false);
  pipes(-11,6,-40,44,false); pipes(12,8,-135,50,false);
  pipes(-12,9,-235,46,false); pipes(13,10,-340,48,false);
  pipes(-9,4,-90,26,true); pipes(10,5,-205,28,true); pipes(-10,6,-300,26,true);
  for(let i=0;i<9;i++){
    const r=new THREE.Mesh(new THREE.TorusGeometry(rand(4,7),0.14,8,40),
      i%2?M.glow:M.glowOrange);
    r.position.set((i%2?1:-1)*rand(16,30),rand(10,26),-40-i*44);
    r.rotation.set(rand(0,3),rand(0,3),0); scene.add(r); spinners.push(r);
  }
}
// Niveles 2-5 definidos por datos: [x,y,z,ancho,fondo,opciones]
function buildDataLevel(def){
  platform(0,0,10,15,18);
  box(0.5,7,0.5,M.dark,-6.4,3.5,16); box(0.5,7,0.5,M.dark,6.4,3.5,16);
  box(13.4,0.7,0.7,def.accent,0,7,16);
  box(7,1.5,0.25,M.dark,0,5.9,16);
  box(6.4,0.28,0.1,M.glow,0,6.15,15.85).castShadow=false;
  box(4.6,0.28,0.1,def.accent,0,5.6,15.85).castShadow=false;
  orb(-3,1.6,4); orb(3,1.6,4); orb(0,1.6,-2);
  def.platforms.forEach(p=>platform(p[0],p[1],p[2],p[3],p[4],p[5]||{}));
  (def.bounce||[]).forEach(p=>bouncePad(p[0],p[1],p[2]));
  (def.fans||[]).forEach(p=>fanLift(p[0],p[1],p[2]));
  (def.anchors||[]).forEach(p=>anchor(p[0],p[1],p[2]));
  (def.orbLines||[]).forEach(o=>orbLine(o[0],o[1],o[2],o[3],o[4]));
  (def.orbs||[]).forEach(o=>orb(o[0],o[1],o[2]));
  (def.checkpoints||[]).forEach(c=>checkpoint(c[0],c[1],c[2],c[3]));
  const f=def.finish;
  platform(f[0],f[1],f[2],f[3]||16,f[4]||18);
  orbLine(f[0],f[1]+2,f[2]+4,f[2],2);
  buildShipAt(f[0],f[1]+2.5,f[2]-6);
  finishPos.set(f[0],f[1],f[2]);
  genericDecor(Math.abs(f[2])+30,def.accent);
}
const LEVELS=[
 {name:'NIVEL 1 · SKYBREAK',short:'Skybreak',par:105,start:[0,0.2,12],
  theme:{top:0x120a4a,mid:0x1e6fd9,hor:0x36d6f2,bot:0xff8a5c,fog:0x7a6fd0,
    sun:0xffe7c4,fill:0xff7ae0,hemiSky:0x9fd8ff,hemiGround:0x5a3d99,
    cloud:0xf2e9ff,cloudGlow:0x6644aa,planet:0x7a4fd0,planetGlow:0x2a1160},
  build:buildLevelSkybreak},
 {name:'NIVEL 2 · NEÓN CARMESÍ',short:'Neón Carmesí',par:80,start:[0,0.2,12],accent:M.glowPink,
  theme:{top:0x2a0530,mid:0x8a1450,hor:0xff3d7a,bot:0xffb03a,fog:0x9a3d6b,
    sun:0xffc9a3,fill:0xff3df2,hemiSky:0xffb3d9,hemiGround:0x4a1030,
    cloud:0xffe3f0,cloudGlow:0xaa2266,planet:0xd04f8a,planetGlow:0x60113a},
  platforms:[[0,.5,-6,8,8],[-5,1,-18,7,7,{type:'move',axis:'x',amp:3.5,speed:1.05}],
    [4,1.5,-30,7,8],[0,2,-44,7,14,{type:'belt',belt:-10}],[0,11,-68,9,10],
    [7,11.5,-80,6,7],[0,12,-96,9,10],[-6,12.5,-110,6,8,{type:'tilt',tilt:0.17,speed:1.15}],
    [5,13,-122,6,8,{type:'move',axis:'y',amp:2.6,speed:1.2}],
    [0,14,-170,8,12,{type:'belt',belt:-13}],[0,14.5,-184,3.4,16],[6,15,-196,6,7],
    [0,15.5,-208,7,8,{type:'fall'}],[-5,16,-220,6,8,{type:'fall'}],[4,16.5,-232,6,8,{type:'fall'}]],
  fans:[[0,2.2,-56]],bounce:[[0,13.5,-134]],
  anchors:[[3,15,-88],[0,20,-146],[0,19,-160],[0,21,-244]],
  orbLines:[[0,2.2,-14,-24,3],[0,3.6,-38,-48,3],[0,13,-92,-100,3],[0,15.8,-166,-176,3],[0,16.2,-180,-190,3]],
  orbs:[[7,13.5,-80],[0,21.5,-152],[-5,18,-220],[4,18.5,-232]],
  checkpoints:[[0,12,-96,'NEÓN CARMESÍ · MITAD DEL NIVEL']],
  finish:[0,17,-258,16,18]},
 {name:'NIVEL 3 · ABISMO VIOLETA',short:'Abismo Violeta',par:85,start:[0,0.2,12],accent:M.glowPink,
  theme:{top:0x05021f,mid:0x2a1470,hor:0x7a3dff,bot:0xff3df2,fog:0x3d2a8a,
    sun:0xc9b8ff,fill:0x3ff2dd,hemiSky:0x8a7aff,hemiGround:0x1a0a3d,
    cloud:0xd9ccff,cloudGlow:0x4422aa,planet:0x5a3dd0,planetGlow:0x1d0a66},
  platforms:[[0,.5,-7,7,8],[6,1,-19,6,7],[-6,1.5,-31,6,7,{type:'move',axis:'x',amp:4,speed:1.1}],
    [0,2,-45,6,12,{type:'belt',belt:-11}],[0,9,-70,8,9],
    [-7,9.5,-82,5.5,7,{type:'tilt',tilt:0.18,speed:1.2}],
    [6,10,-94,5.5,7,{type:'move',axis:'y',amp:3,speed:1.25}],[0,10.5,-112,9,10],
    [0,11,-128,3.2,18],[-6,11.5,-144,6,7],[6,12,-156,6,7,{type:'fall'}],
    [0,12.5,-168,6,8,{type:'fall'}],[0,21,-192,8,9],[0,22,-244,7,8,{type:'fall'}]],
  fans:[[0,13,-180]],bounce:[[0,2.5,-58],[0,22.5,-256]],
  anchors:[[0,15,-104],[0,25,-204],[-4,26,-218],[3,25,-232]],
  orbLines:[[0,3.6,-40,-50,3],[0,12.2,-108,-116,3],[0,12.7,-122,-134,3]],
  orbs:[[6,3,-19],[0,11,-70],[6,14,-156],[0,24,-244]],
  checkpoints:[[0,10.5,-112,'ABISMO VIOLETA · MITAD DEL NIVEL']],
  finish:[0,24,-272,16,18]},
 {name:'NIVEL 4 · AURORA CIAN',short:'Aurora Cian',par:80,start:[0,0.2,12],accent:M.glow,
  theme:{top:0x03263d,mid:0x0a7a8a,hor:0x3ff2c8,bot:0xb8ffd9,fog:0x3d9a9a,
    sun:0xe8fff2,fill:0x3dff8a,hemiSky:0xb8ffe8,hemiGround:0x0a4a3d,
    cloud:0xe8fff6,cloudGlow:0x22aa88,planet:0x2ab89a,planetGlow:0x0a4a3d},
  platforms:[[0,1,-6,8,8,{type:'move',axis:'y',amp:2,speed:1}],[-7,2,-18,6,7],
    [7,3,-30,6,7],[0,4,-48,8,10],[0,4.5,-62,7,14,{type:'belt',belt:-12}],
    [0,14,-88,9,10],[8,14.5,-100,6,7],[-8,15,-112,6,7,{type:'tilt',tilt:0.16,speed:1.1}],
    [0,18,-176,8,10],[0,18.5,-192,3.4,16],[7,19,-204,6,7,{type:'fall'}],
    [-6,19.5,-216,6,7,{type:'fall'}],[0,20,-228,7,8,{type:'move',axis:'x',amp:5,speed:1.1}]],
  fans:[[0,5,-76]],bounce:[[0,15.5,-124]],
  anchors:[[0,8,-40],[0,23,-136],[5,24,-150],[-5,23,-164],[0,25,-240]],
  orbLines:[[0,6.2,-56,-68,3],[0,15.7,-84,-92,3],[0,20.2,-186,-198,3]],
  orbs:[[-7,4,-18],[7,5,-30],[8,16.5,-100],[7,21,-204],[-6,21.5,-216]],
  checkpoints:[[0,14,-88,'AURORA CIAN · MITAD DEL NIVEL']],
  finish:[0,20.5,-254,16,18]},
 {name:'NIVEL 5 · NÚCLEO SOLAR',short:'Núcleo Solar',par:85,start:[0,0.2,12],accent:M.glowOrange,
  theme:{top:0x330a05,mid:0xa83d08,hor:0xff8a1a,bot:0xffd23f,fog:0xb86a2a,
    sun:0xfff0c9,fill:0xff3d2e,hemiSky:0xffd9a3,hemiGround:0x5a2408,
    cloud:0xfff0dd,cloudGlow:0xaa5511,planet:0xd07a2a,planetGlow:0x662a05},
  platforms:[[0,.5,-7,7,8,{type:'move',axis:'x',amp:4,speed:1.15}],[7,1,-19,6,7],
    [-7,1.5,-31,6,7,{type:'tilt',tilt:0.18,speed:1.25}],
    [0,2,-45,7,14,{type:'belt',belt:-14}],[0,8,-78,8,9],
    [-7,8.5,-90,5.5,7,{type:'move',axis:'y',amp:3,speed:1.3}],
    [7,9,-102,5.5,7,{type:'fall'}],[0,9.5,-114,3.2,16],[0,18,-140,8,9],
    [0,18.5,-192,8,12,{type:'belt',belt:-15}],[0,19,-208,6,8,{type:'fall'}],
    [-6,19.5,-220,6,8,{type:'fall'}],[6,20,-232,6,8,{type:'fall'}]],
  fans:[[0,10,-128]],bounce:[[0,2.5,-58],[0,20.5,-244]],
  anchors:[[0,12,-68],[0,23,-152],[6,24,-166],[-6,23,-180],[0,28,-256]],
  orbLines:[[0,3.6,-40,-50,3],[0,11.2,-108,-120,3],[0,20.2,-188,-198,3]],
  orbs:[[7,3,-19],[-7,3.5,-31],[7,11,-102],[-6,21.5,-220],[6,22,-232]],
  checkpoints:[[0,8,-78,'NÚCLEO SOLAR · MITAD DEL NIVEL']],
  finish:[0,22,-270,18,20]},
];
function unlockedLevels(){
  return clamp(parseInt(localStorage.getItem('bicho-unlocked')||'1',10)||1,1,LEVELS.length);
}
function completedLevels(){
  try{return JSON.parse(localStorage.getItem('bicho-completed')||'[]');}catch(e){return [];}
}
function levelBest(i){
  return parseFloat(localStorage.getItem('bicho-best-'+i)||'0')||0;
}
function refreshLevelButtons(){
  const unlocked=unlockedLevels(),done=completedLevels();
  document.querySelectorAll('.lbtn').forEach(b=>{
    const i=parseInt(b.dataset.level,10);
    b.classList.toggle('active',i===currentLevel);
    b.classList.toggle('locked',i>=unlocked);
    b.classList.toggle('done',done.includes(i));
    b.textContent=(i+1)+' · '+LEVELS[i].short+(done.includes(i)?' ✓':i>=unlocked?' 🔒':'');
  });
  const mb=$('menu-best');
  if(mb)mb.textContent=done.length>=LEVELS.length?'🏆 ¡Has completado los 5 niveles, Bicho!':
    'Progreso: '+done.length+' / '+LEVELS.length+' niveles completados';
}
function applyTheme(def){
  const t=def.theme,u=sky.material.uniforms;
  u.top.value.set(t.top);u.mid.value.set(t.mid);u.hor.value.set(t.hor);u.bot.value.set(t.bot);
  scene.background.set(t.mid); scene.fog.color.set(t.fog);
  sun.color.set(t.sun); fill.color.set(t.fill);
  hemi.color.set(t.hemiSky); hemi.groundColor.set(t.hemiGround);
  M.cloud.color.set(t.cloud); M.cloud.emissive.set(t.cloudGlow);
  const pm=planet.children[0].material;
  pm.color.set(t.planet); pm.emissive.set(t.planetGlow);
  planet.position.set(currentLevel%2?330:-330,140+currentLevel*12,-620);
}
function loadLevel(i){
  currentLevel=clamp(i,0,LEVELS.length-1);
  const def=LEVELS[currentLevel];
  // Retirar el nivel anterior conservando cielo, luces, nubes, Bicho y partículas.
  const keep=new Set([sky,planet,sun,sun.target,hemi,fill,bot,points,dust,trail,...cloudMeshes]);
  scene.children.slice().forEach(o=>{
    if(keep.has(o))return;
    scene.remove(o);
    o.traverse(n=>{if(n.geometry)n.geometry.dispose();
      if(n.isSprite&&n.material)n.material.dispose();});
  });
  [platforms,anchors,orbs,checkpoints,turbines,fans,alarms,spinners]
    .forEach(a=>a.length=0);
  ship=null;
  applyTheme(def);
  if(def.build)def.build();else buildDataLevel(def);
  START.set(def.start[0],def.start[1],def.start[2]);
  respawn=START.clone(); sectionIdx=0; intensity=0;
  refreshLevelButtons();
}
document.querySelectorAll('.lbtn').forEach(b=>b.addEventListener('click',()=>{
  const i=parseInt(b.dataset.level,10);
  if(i>=unlockedLevels()){toast('🔒 Completa el nivel anterior para desbloquearlo');return;}
  loadLevel(i); fullReset();
}));

// ---------- BICHO: American Staffordshire Terrier procedural súper detallado ----------
// Cabeza y pecho blancos, SOLO un parche marrón en el ojo izquierdo (+X = su izquierda),
// orejas grandes levantadas, cuerpo marrón atigrado, patitas delanteras blancas,
// hocico blanco con motitas rosas, nariz negra grande y húmeda, cola con punta blanca.
const bot=new THREE.Group(); scene.add(bot);
const botBody=new THREE.Group(); bot.add(botBody);
let legFL,legFR,legHL,legHR,dogHead,earL,earR,tail,tongue,jaw,chestMesh;
const dogEyes=[];
const furBrindle=new THREE.MeshStandardMaterial({map:brindleTex,bumpMap:brindleTex,bumpScale:0.035,
  roughness:0.86,metalness:0});
const furWhite=new THREE.MeshStandardMaterial({map:whiteFurTex,bumpMap:whiteFurTex,bumpScale:0.03,
  roughness:0.88,metalness:0});
const furMuzzle=new THREE.MeshStandardMaterial({map:muzzleTex,bumpMap:muzzleTex,bumpScale:0.02,
  roughness:0.8,metalness:0});
const furBrown=new THREE.MeshStandardMaterial({color:0x7a4e2a,roughness:0.88,metalness:0});
const noseMat=new THREE.MeshPhysicalMaterial({color:0x0b0b10,roughness:0.16,metalness:0,
  clearcoat:1,clearcoatRoughness:0.12});
const eyeMat=new THREE.MeshPhysicalMaterial({color:0x2a1608,roughness:0.05,metalness:0,
  clearcoat:1,clearcoatRoughness:0.05});
const irisMat=new THREE.MeshPhysicalMaterial({color:0x8a4d16,roughness:0.08,clearcoat:1});
const pinkMat=new THREE.MeshStandardMaterial({color:0xe87a92,roughness:0.45,metalness:0});
const innerEarMat=new THREE.MeshStandardMaterial({color:0xd99a86,roughness:0.85,metalness:0});
function ell(r,mat,x,y,z,sx,sy,sz,parent,seg){
  const m=new THREE.Mesh(new THREE.SphereGeometry(r,seg||36,seg?Math.round(seg*0.75):26),mat);
  m.position.set(x,y,z); m.scale.set(sx,sy,sz);
  m.castShadow=true; m.receiveShadow=true; (parent||botBody).add(m); return m;
}
(function buildBicho(){
  // ---- Tronco musculoso de AmStaff (pecho profundo, cintura marcada, grupa fuerte) ----
  chestMesh=ell(0.62,furBrindle,0,1.04,0.28,0.98,1.02,1.18);            // caja torácica
  ell(0.55,furBrindle,0,1.06,-0.42,0.92,0.94,1.05);                      // abdomen/grupa
  ell(0.5,furBrindle,0,1.1,-0.78,0.95,0.92,0.8);                         // cadera
  ell(0.52,furWhite,0,0.94,0.66,0.82,0.98,0.72);                         // pecho blanco
  ell(0.4,furWhite,0,0.78,0.28,0.78,0.72,1.25);                          // barriga blanca
  // mechones de pelo del pecho
  for(let i=0;i<7;i++){
    const tuft=new THREE.Mesh(new THREE.ConeGeometry(0.09,0.34,8),furWhite);
    tuft.position.set(rand(-0.3,0.3),0.62+rand(0,0.15),0.62+rand(-0.18,0.18));
    tuft.rotation.x=Math.PI+rand(-0.3,0.3); tuft.castShadow=true; botBody.add(tuft);
  }
  // cuello grueso y musculoso
  const neck=ell(0.46,furBrindle,0,1.34,0.82,0.95,0.95,0.9);
  ell(0.4,furWhite,0,1.22,1.0,0.8,0.9,0.66);
  // collar futurista de neón con placa luminosa
  const collar=new THREE.Mesh(new THREE.TorusGeometry(0.47,0.075,14,40),
    new THREE.MeshStandardMaterial({color:0x101828,roughness:0.35,metalness:0.6,
      emissive:0x00b8c8,emissiveIntensity:0.85}));
  collar.position.set(0,1.36,0.88); collar.rotation.x=1.12; collar.castShadow=true; botBody.add(collar);
  const tag=sph(0.11,M.glow,0,0.98,1.18,botBody); tag.castShadow=false;
  const tagGlow=new THREE.Sprite(new THREE.SpriteMaterial({map:glowSpriteTex,color:0x3ff2dd,
    transparent:true,opacity:0.7,depthWrite:false}));
  tagGlow.scale.set(0.85,0.85,1); tagGlow.position.copy(tag.position); botBody.add(tagGlow);

  // ---- Cabeza ancha de AmStaff ----
  dogHead=new THREE.Group(); dogHead.position.set(0,1.56,1.12); botBody.add(dogHead);
  ell(0.52,furWhite,0,0,0,1.02,0.92,0.96,dogHead,44);                    // cráneo blanco
  ell(0.4,furWhite,0,0.2,-0.1,0.92,0.72,0.9,dogHead);                    // frente
  ell(0.3,furWhite,-0.34,-0.2,0.14,0.78,0.95,1.0,dogHead);               // mejilla/mandíbula der.
  ell(0.3,furWhite,0.34,-0.2,0.14,0.78,0.95,1.0,dogHead);                // mejilla/mandíbula izq.
  // SOLO un parche marrón alrededor del ojo izquierdo (su izquierda = +X)
  const patch=ell(0.31,furBrindle,0.3,0.1,0.3,0.78,1.0,0.62,dogHead,36);
  patch.rotation.set(-0.15,0.5,0.18);
  const patch2=ell(0.22,furBrown,0.42,0.28,0.12,0.6,0.9,0.8,dogHead,28);
  patch2.rotation.z=0.4;
  // hocico blanco con motitas rosas, ancho y corto
  ell(0.34,furMuzzle,0,-0.13,0.44,0.98,0.78,1.18,dogHead,40);
  ell(0.26,furMuzzle,0,-0.02,0.52,0.9,0.62,0.9,dogHead);                 // puente nasal
  jaw=ell(0.27,furWhite,0,-0.36,0.36,0.88,0.55,1.05,dogHead);            // mandíbula inferior
  // boca: línea oscura + lengua rosa que jadea
  const mouth=box(0.42,0.045,0.3,new THREE.MeshStandardMaterial({color:0x3a2028,roughness:0.7}),
    0,-0.3,0.58,dogHead); mouth.castShadow=false;
  tongue=ell(0.16,pinkMat,0,-0.38,0.66,0.85,0.32,1.5,dogHead,24);
  tongue.rotation.x=0.5;
  // nariz negra grande y húmeda con fosas y brillo
  const nose=ell(0.19,noseMat,0,0.02,0.78,1.18,0.82,0.72,dogHead,36);
  [-0.085,0.085].forEach(x=>{
    ell(0.045,new THREE.MeshStandardMaterial({color:0x000000,roughness:0.4}),
      x,-0.015,0.9,1,0.8,0.5,dogHead,14).castShadow=false;
  });
  const noseShine=sph(0.045,new THREE.MeshBasicMaterial({color:0xffffff}),-0.07,0.1,0.9,dogHead);
  noseShine.castShadow=false;
  // ojos brillantes: iris ámbar, pupila y reflejo especular
  function eye(side){
    const g=new THREE.Group(); g.position.set(0.27*side,0.13,0.44); dogHead.add(g);
    const ball=ell(0.095,eyeMat,0,0,0,1,1.08,0.72,g,28);
    ell(0.062,irisMat,0,0,0.045,1,1,0.5,g,24).castShadow=false;
    ell(0.034,new THREE.MeshBasicMaterial({color:0x050505}),0,0,0.075,1,1.15,0.4,g,18).castShadow=false;
    const hl=sph(0.022,new THREE.MeshBasicMaterial({color:0xffffff}),-0.03,0.04,0.095,g);
    hl.castShadow=false;
    const hl2=sph(0.011,new THREE.MeshBasicMaterial({color:0xbffcff}),0.035,-0.035,0.09,g);
    hl2.castShadow=false;
    // párpado / ceja
    const brow=ell(0.13,side>0?furBrown:furWhite,0,0.13,-0.01,1.25,0.42,0.7,g,20);
    brow.rotation.z=side*0.18;
    dogEyes.push(g); return g;
  }
  eye(1); eye(-1);
  // orejas grandes levantadas con interior rosado
  function ear(side){
    const g=new THREE.Group(); g.position.set(0.31*side,0.42,-0.04);
    g.rotation.z=side*-0.16; dogHead.add(g);
    const outer=new THREE.Mesh(new THREE.ConeGeometry(0.23,0.62,24),furBrindle);
    outer.position.y=0.32; outer.scale.set(1,1,0.52); outer.castShadow=true; g.add(outer);
    const inner=new THREE.Mesh(new THREE.ConeGeometry(0.15,0.46,20),innerEarMat);
    inner.position.set(0,0.27,0.075); inner.scale.set(1,1,0.4); g.add(inner);
    ell(0.16,furWhite,0,-0.02,0,1.1,0.7,0.8,g,20);                       // base de la oreja
    return g;
  }
  earL=ear(1); earR=ear(-1);
  // bigotes
  const whiskerMat=new THREE.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:0.55});
  [-1,1].forEach(side=>{for(let i=0;i<4;i++){
    const w=cyl(0.006,0.003,0.5,whiskerMat,side*0.42,-0.1-i*0.05,0.62,dogHead,4);
    w.rotation.z=side*(Math.PI/2.25); w.rotation.y=side*-0.35; w.castShadow=false;
  }});

  // ---- Patas articuladas con dedos y uñas ----
  function paw(parent,x,y,z,mat){
    const g=new THREE.Group(); g.position.set(x,y,z); parent.add(g);
    ell(0.16,mat,0,0,0.05,1.05,0.62,1.45,g,24);
    [-0.1,0,0.1].forEach(tx=>{
      ell(0.062,mat,tx,-0.015,0.24,0.9,0.75,1.15,g,16);                  // dedo
      const nail=new THREE.Mesh(new THREE.ConeGeometry(0.028,0.1,8),
        new THREE.MeshStandardMaterial({color:0x2b2320,roughness:0.35}));
      nail.position.set(tx,-0.045,0.36); nail.rotation.x=Math.PI/2.15; g.add(nail);
    });
    return g;
  }
  function frontLeg(side){
    const hip=new THREE.Group(); hip.position.set(0.34*side,0.98,0.58); botBody.add(hip);
    ell(0.24,furBrindle,0,-0.16,0,0.95,1.35,1.05,hip,28);                // hombro musculoso
    const knee=new THREE.Group(); knee.position.set(0,-0.44,0); hip.add(knee);
    const shin=cyl(0.105,0.085,0.46,furWhite,0,-0.2,0,knee,20);          // patita delantera blanca
    ell(0.12,furWhite,0,-0.02,0,1,1.2,1,knee,18);
    paw(knee,0,-0.46,0.02,furWhite);
    return {hip:hip,knee:knee};
  }
  function hindLeg(side){
    const hip=new THREE.Group(); hip.position.set(0.38*side,1.02,-0.68); botBody.add(hip);
    const thigh=ell(0.3,furBrindle,0.03*side,-0.24,0.02,0.9,1.45,1.25,hip,32); // muslo potente
    thigh.rotation.x=0.25;
    const knee=new THREE.Group(); knee.position.set(0,-0.5,0.1); hip.add(knee);
    cyl(0.1,0.08,0.44,furBrindle,0,-0.18,-0.04,knee,20);
    ell(0.13,furWhite,0,-0.36,-0.02,0.95,0.8,1.1,knee,18);               // calcetín blanco
    paw(knee,0,-0.46,0.04,furWhite);
    return {hip:hip,knee:knee};
  }
  legFL=frontLeg(1); legFR=frontLeg(-1);
  legHL=hindLeg(1); legHR=hindLeg(-1);

  // ---- Cola atigrada con punta blanca, curvada hacia arriba ----
  tail=new THREE.Group(); tail.position.set(0,1.24,-1.08); botBody.add(tail);
  let parent=tail,segY=0;
  [[0.11,0.42,furBrindle,-0.5],[0.09,0.4,furBrindle,-0.35],[0.07,0.38,furWhite,-0.15]]
  .forEach(seg=>{
    const g=new THREE.Group(); g.position.y=segY; g.rotation.x=seg[3]; parent.add(g);
    const m=cyl(seg[0]*0.75,seg[0],seg[1],seg[2],0,seg[1]/2,0,g,16);
    parent=g; segY=seg[1];
  });
  tail.rotation.x=-0.9;
})();

// ---------- Partículas ----------
const PMAX=2600;
const pGeo=new THREE.BufferGeometry();
const pPos=new Float32Array(PMAX*3),pCol=new Float32Array(PMAX*3);
pGeo.setAttribute('position',new THREE.BufferAttribute(pPos,3));
pGeo.setAttribute('color',new THREE.BufferAttribute(pCol,3));
const points=new THREE.Points(pGeo,new THREE.PointsMaterial({size:0.3,vertexColors:true,transparent:true,opacity:0.95,depthWrite:false}));
points.frustumCulled=false; scene.add(points);
const parts=[]; let pCursor=0;
const _c=new THREE.Color();
function burst(pos,color,n,speed,up,life){
  _c.set(color);
  n=Math.max(1,Math.round(n*particleScale));
  for(let i=0;i<n;i++){
    const a=rand(0,Math.PI*2),e=rand(-0.4,1);
    parts[pCursor]={x:pos.x,y:pos.y,z:pos.z,
      vx:Math.cos(a)*speed*rand(0.3,1),vy:e*speed+(up||0),vz:Math.sin(a)*speed*rand(0.3,1),
      life:rand(0.5,1)*(life||0.7),t:0,r:_c.r,g:_c.g,b:_c.b};
    pCursor=(pCursor+1)%PMAX;
  }
}
function updateParticles(dt){
  for(let i=0;i<PMAX;i++){
    const p=parts[i];
    if(!p||p.t>=p.life){pPos[i*3+1]=-999;continue;}
    p.t+=dt; p.vy-=9*dt;
    p.x+=p.vx*dt;p.y+=p.vy*dt;p.z+=p.vz*dt;
    pPos[i*3]=p.x;pPos[i*3+1]=p.y;pPos[i*3+2]=p.z;
    const f=1-p.t/p.life;
    pCol[i*3]=p.r*f;pCol[i*3+1]=p.g*f;pCol[i*3+2]=p.b*f;
  }
  pGeo.attributes.position.needsUpdate=true;
  pGeo.attributes.color.needsUpdate=true;
}
// Polvo de neón ambiental que flota alrededor de Bicho
const DUST=1500,dustPos=new Float32Array(DUST*3),dustCol=new Float32Array(DUST*3);
for(let i=0;i<DUST;i++){
  dustPos[i*3]=rand(-55,55);dustPos[i*3+1]=rand(-16,30);dustPos[i*3+2]=rand(-70,25);
  _c.set([0x3ff2dd,0xff3df2,0xffa53f,0xffffff][i%4]).multiplyScalar(rand(0.35,1));
  dustCol[i*3]=_c.r;dustCol[i*3+1]=_c.g;dustCol[i*3+2]=_c.b;
}
const dustGeo=new THREE.BufferGeometry();
dustGeo.setAttribute('position',new THREE.BufferAttribute(dustPos,3));
dustGeo.setAttribute('color',new THREE.BufferAttribute(dustCol,3));
const dust=new THREE.Points(dustGeo,new THREE.PointsMaterial({size:0.17,vertexColors:true,
  transparent:true,opacity:0.85,depthWrite:false,blending:THREE.AdditiveBlending}));
dust.frustumCulled=false; scene.add(dust);
// estela energética (línea que sigue a Bicho)
const TRAIL=42,trailPts=[];
const trailGeo=new THREE.BufferGeometry();
trailGeo.setAttribute('position',new THREE.BufferAttribute(new Float32Array(TRAIL*3),3));
const trail=new THREE.Line(trailGeo,new THREE.LineBasicMaterial({color:0x3ff2dd,transparent:true,opacity:0.85}));
trail.frustumCulled=false; scene.add(trail);

// ---------- Audio (WebAudio, todo sintetizado) ----------
let AC=null,musicTimer=null,noteI=0,intensity=0;
function audio(){
  if(AC)return;
  AC=new (window.AudioContext||window.webkitAudioContext)();
  const scale=[220,261.6,329.6,392,440,523.3,659.3,784];
  musicTimer=setInterval(()=>{
    if(!AC||state!=='playing')return;
    const t=AC.currentTime;
    const o=AC.createOscillator(),g=AC.createGain();
    o.type=intensity>0.6?'sawtooth':'triangle';
    o.frequency.value=scale[[0,2,4,7,4,2,5,4][noteI%8]]*(intensity>0.6?2:1);
    g.gain.setValueAtTime(0.045+intensity*0.03,t);
    g.gain.exponentialRampToValueAtTime(0.0001,t+0.34);
    o.connect(g).connect(AC.destination); o.start(t); o.stop(t+0.36);
    if(noteI%4===0){ // bajo
      const b=AC.createOscillator(),bg=AC.createGain();
      b.type='sine'; b.frequency.value=110;
      bg.gain.setValueAtTime(0.09,t); bg.gain.exponentialRampToValueAtTime(0.0001,t+0.5);
      b.connect(bg).connect(AC.destination); b.start(t); b.stop(t+0.52);
    }
    noteI++;
  },intensity>0.6?190:240);
}
function beep(freq,dur,type,vol,slide){
  if(!AC)return;
  const t=AC.currentTime,o=AC.createOscillator(),g=AC.createGain();
  o.type=type||'sine'; o.frequency.setValueAtTime(freq,t);
  if(slide)o.frequency.exponentialRampToValueAtTime(Math.max(30,freq+slide),t+dur);
  g.gain.setValueAtTime(vol||0.12,t);
  g.gain.exponentialRampToValueAtTime(0.0001,t+dur);
  o.connect(g).connect(AC.destination); o.start(t); o.stop(t+dur+0.02);
}
const SFX={
  jump:()=>beep(420,0.18,'sine',0.1,380),
  djump:()=>{beep(620,0.2,'sine',0.1,520);},
  dash:()=>beep(900,0.22,'sawtooth',0.05,-620),
  magnet:()=>{beep(300,0.3,'sine',0.12,900);beep(1200,0.18,'triangle',0.08,600);},
  orb:()=>{beep(880,0.14,'triangle',0.11);setTimeout(()=>beep(1320,0.18,'triangle',0.1),60);},
  bounce:()=>beep(240,0.28,'sine',0.14,700),
  land:()=>beep(140,0.12,'sine',0.08,-60),
  checkpoint:()=>{[523,659,784].forEach((f,i)=>setTimeout(()=>beep(f,0.22,'triangle',0.11),i*90));},
  alarm:()=>beep(740,0.3,'square',0.035,-220),
  boom:()=>beep(70,0.7,'sawtooth',0.16,-40),
  win:()=>{[523,659,784,1047,1319].forEach((f,i)=>setTimeout(()=>beep(f,0.4,'triangle',0.12),i*140));},
};

// ---------- Jugador / estado ----------
let state='menu';           // menu | playing | paused | finish
const P={pos:START.clone(),vel:new THREE.Vector3(),yaw:Math.PI,grounded:false,
  groundPlat:null,coyote:0,jumpBuf:0,jumps:0,dashReady:true,dashT:0,slide:false,
  magnet:null,magnetT:0,landSquash:0,runPhase:0,dead:0};
let camYaw=0,camPitch=0.32,camDist=11,shake=0,fovKick=0;
let timer=0,orbCount=0,combo=0,comboT=0,maxCombo=0,respawn=START.clone(),sectionIdx=0;
let best=0; // récord del nivel actual (ver levelBest)
const keys={};
function fmt(t){const m=Math.floor(t/60),s=t-m*60;return m+':'+(s<10?'0':'')+s.toFixed(1);}
function toast(msg){
  const el=$('toast'); el.textContent=msg; el.style.opacity=1;
  clearTimeout(toast._t); toast._t=setTimeout(()=>el.style.opacity=0,2200);
}
function addCombo(n,label){
  combo+=n; comboT=3.2; maxCombo=Math.max(maxCombo,combo);
  if(combo>=3)$('combo').textContent='COMBO ×'+combo+(label?' · '+label:'');
}
function resetPlayer(to){
  P.pos.copy(to); P.vel.set(0,0,0); P.magnet=null; P.jumps=0; P.dashReady=true;
  camYaw=0; camPitch=0.32;
  platforms.forEach(p=>{if(p.type==='fall'){p.state=0;p.fallT=0;p.mesh.visible=true;
    p.mesh.position.copy(p.base);}});
}
function fullReset(){
  timer=0;orbCount=0;combo=0;maxCombo=0;sectionIdx=0;intensity=0;
  respawn=START.clone();
  orbs.forEach(o=>{o.taken=false;o.mesh.visible=true;o.halo.visible=true;if(o.glow)o.glow.visible=true;});
  checkpoints.forEach(c=>c.hit=false);
  best=levelBest(currentLevel);
  $('section').textContent=LEVELS[currentLevel].name;
  resetPlayer(START);
}

// ---------- Entrada ----------
addEventListener('keydown',e=>{
  if(['Space','ControlLeft','ControlRight','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.code))e.preventDefault();
  if(e.repeat)return;
  keys[e.code]=true;
  if(e.code==='Space')P.jumpBuf=0.14;
  if(e.code==='KeyE')tryMagnet();
  if(e.code==='ShiftLeft'||e.code==='ShiftRight')tryDash();
  if(e.code==='KeyR'&&state==='playing')resetPlayer(respawn.clone().add(new THREE.Vector3(0,0.3,0)));
  if(e.code==='Escape'){
    if(state==='playing'){state='paused';$('pause').classList.remove('hidden');
      document.exitPointerLock&&document.exitPointerLock();}
    else if(state==='paused')resume();
  }
});
addEventListener('keyup',e=>keys[e.code]=false);
let dragging=false,lastMX=0,lastMY=0;
renderer.domElement.addEventListener('mousedown',e=>{dragging=true;lastMX=e.clientX;lastMY=e.clientY;});
addEventListener('mouseup',()=>dragging=false);
addEventListener('mousemove',e=>{
  if(state!=='playing')return;
  let dx=0,dy=0;
  if(document.pointerLockElement===renderer.domElement){dx=e.movementX;dy=e.movementY;}
  else if(dragging){dx=e.clientX-lastMX;dy=e.clientY-lastMY;lastMX=e.clientX;lastMY=e.clientY;}
  else return;
  camYaw-=dx*0.0032; camPitch=clamp(camPitch+dy*0.0028,-0.25,1.15);
});
addEventListener('resize',()=>{
  camera.aspect=innerWidth/innerHeight; camera.updateProjectionMatrix();
  renderer.setSize(innerWidth,innerHeight);
});

function tryDash(){
  if(state!=='playing'||!P.dashReady||P.magnet)return;
  const dir=moveDir();
  const d=dir.lengthSq()>0.01?dir:new THREE.Vector3(Math.sin(P.yaw),0,Math.cos(P.yaw));
  P.vel.x=d.x*26; P.vel.z=d.z*26; P.vel.y=Math.max(P.vel.y,2.2);
  P.dashReady=false; P.dashT=0.24; fovKick=Math.max(fovKick,9); shake=Math.max(shake,0.12);
  SFX.dash(); addCombo(1,'DASH');
  burst(P.pos.clone().add(new THREE.Vector3(0,1.2,0)),0xffa53f,16,4,1,0.5);
}
function tryMagnet(){
  if(state!=='playing'||P.magnet)return;
  const fwd=new THREE.Vector3(-Math.sin(camYaw),0,-Math.cos(camYaw));
  let bestA=null,bestScore=1e9;
  anchors.forEach(a=>{
    if(a.cool>0)return;
    const to=a.pos.clone().sub(P.pos); const dist=to.length();
    if(dist>34||dist<2)return;
    const dot=to.clone().normalize().dot(fwd);
    if(dot<0.25&&dist>12)return;
    const score=dist-dot*14;
    if(score<bestScore){bestScore=score;bestA=a;}
  });
  if(bestA){
    P.magnet=bestA; P.magnetT=0; SFX.magnet();
    burst(bestA.pos,0x3ff2dd,22,5,0,0.6);
  }
}
function moveDir(){
  const f=((keys.KeyW||keys.ArrowUp)?1:0)-((keys.KeyS||keys.ArrowDown)?1:0);
  const r=((keys.KeyD||keys.ArrowRight)?1:0)-((keys.KeyA||keys.ArrowLeft)?1:0);
  const sin=Math.sin(camYaw),cos=Math.cos(camYaw);
  const d=new THREE.Vector3(-sin*f+cos*r,0,-cos*f-sin*r);
  if(d.lengthSq()>0)d.normalize();
  return d;
}

// ---------- Física ----------
const GRAV=-31,MAXSPEED=11.5;
function stepPlayer(dt){
  // Subpasos a 180 Hz: ni cayendo a máxima velocidad se atraviesa una plataforma.
  const n=clamp(Math.ceil(dt/(1/180)),1,10),h=dt/n;
  for(let i=0;i<n;i++)stepPlayerOnce(h);
}
function stepPlayerOnce(dt){
  const wasGrounded=P.grounded;
  if(P.magnet){
    P.magnetT+=dt;
    const target=P.magnet.pos;
    const to=target.clone().sub(P.pos); const dist=to.length();
    const speed=34+P.magnetT*46;
    P.vel.copy(to.normalize().multiplyScalar(speed));
    P.pos.addScaledVector(P.vel,dt);
    P.yaw=Math.atan2(P.vel.x,P.vel.z);
    burst(P.pos.clone().add(new THREE.Vector3(0,1.2,0)),0x3ff2dd,2,1.5,0,0.4);
    if(dist<2.1||P.magnetT>1.4){
      const launch=new THREE.Vector3(-Math.sin(camYaw),0,-Math.cos(camYaw));
      P.vel.set(launch.x*17,10.5,launch.z*17);
      P.magnet.cool=1.2; P.magnet=null; P.jumps=1; P.dashReady=true;
      fovKick=Math.max(fovKick,13); shake=Math.max(shake,0.22);
      addCombo(2,'MAGNETIC RUSH'); SFX.magnet();
      burst(P.pos.clone().add(new THREE.Vector3(0,1.4,0)),0xffffff,26,7,2,0.7);
    }
    return;
  }
  const dir=moveDir();
  P.slide=!!(keys.ControlLeft||keys.ControlRight)&&P.grounded;
  const accel=P.grounded?(P.slide?2.2:46):26;
  if(P.dashT>0){P.dashT-=dt;}
  else if(dir.lengthSq()>0){
    P.vel.x+=dir.x*accel*dt; P.vel.z+=dir.z*accel*dt;
    const hs=Math.hypot(P.vel.x,P.vel.z),cap=P.slide?19:MAXSPEED;
    if(hs>cap&&P.grounded){P.vel.x*=cap/hs;P.vel.z*=cap/hs;}
    const targetYaw=Math.atan2(dir.x,dir.z);
    let dy=targetYaw-P.yaw;
    while(dy>Math.PI)dy-=Math.PI*2; while(dy<-Math.PI)dy+=Math.PI*2;
    P.yaw+=dy*Math.min(1,dt*13);
  }else if(P.grounded){
    const f=Math.max(0,1-dt*(P.slide?0.7:9));
    P.vel.x*=f;P.vel.z*=f;
  }
  // salto variable + doble salto + coyote + buffer
  P.coyote=P.grounded?0.13:Math.max(0,P.coyote-dt);
  P.jumpBuf=Math.max(0,P.jumpBuf-dt);
  if(P.jumpBuf>0){
    if(P.grounded||P.coyote>0){
      P.vel.y=12.6; P.grounded=false; P.coyote=0; P.jumpBuf=0; P.jumps=1;
      SFX.jump(); burst(P.pos,0xffffff,10,2.5,0.5,0.45);
    }else if(P.jumps<2){
      P.vel.y=11.4; P.jumpBuf=0; P.jumps=2; SFX.djump(); addCombo(1,'DOBLE SALTO');
      burst(P.pos.clone().add(new THREE.Vector3(0,0.4,0)),0x3ff2dd,18,3.5,-1,0.55);
    }
  }
  if(!keys.Space&&P.vel.y>5)P.vel.y+=GRAV*1.7*dt; // corte de salto
  P.vel.y+=GRAV*dt;
  P.vel.y=Math.max(P.vel.y,-34);
  const prevPos=P.pos.clone();
  P.pos.addScaledVector(P.vel,dt);
  // Colisión robusta con TODAS las plataformas registradas:
  //  - barrido (swept): si los pies cruzan la cara superior en este subpaso, aterriza;
  //  - snap al suelo al bajar rampas o plataformas que descienden;
  //  - step-up: bordes de hasta 0,58 m se suben sin atascarse;
  //  - laterales sólidos: ya no se entra por el costado y se cae a través del suelo;
  //  - plataformas inclinadas con su altura real según la posición X.
  P.grounded=false; const prevPlat=P.groundPlat; P.groundPlat=null;
  let bestTop=-Infinity,bestPlat=null;
  const R=0.42,STEP=0.58,SNAP=0.62,HEIGHT=2.0;
  platforms.forEach(p=>{
    if(p.type==='fall'&&p.state===2)return;
    const m=p.mesh.position;
    const dx=P.pos.x-m.x,dz=P.pos.z-m.z;
    const overlapX=p.hw+R-Math.abs(dx),overlapZ=p.hd+R-Math.abs(dz);
    if(overlapX<=0||overlapZ<=0)return;
    const top=m.y-(p.type==='tilt'?Math.tan(p.mesh.rotation.z)*clamp(dx,-p.hw,p.hw):0);
    const bottom=top-(p.hh+0.45);
    if(p.type==='fan'&&Math.abs(dx)<1.95&&Math.abs(dz)<1.95&&
       P.pos.y>=top-0.6&&P.pos.y<top+12.5){
      // Columna de aire: empuja hacia arriba en todo el chorro, no solo al tocar la base.
      P.vel.y=Math.min(P.vel.y+95*dt,13.5);
      P.jumps=1; P.dashReady=true;
      if(Math.random()<0.25)burst(P.pos,0xbffcff,2,1,4,0.5);
      return;
    }
    const crossing=prevPos.y>=top-0.38&&P.pos.y<=top+0.03;
    const snap=wasGrounded&&P.vel.y<=1.5&&prevPos.y>=top-SNAP&&
               P.pos.y<=top+SNAP&&P.pos.y>=top-SNAP;
    const stepUp=P.vel.y<=2.5&&top-P.pos.y>0.001&&top-P.pos.y<=STEP&&prevPos.y>=top-STEP-0.12;
    if(P.vel.y<=2.5&&(crossing||snap||stepUp)){
      if(top>bestTop){bestTop=top;bestPlat=p;}
    }else if(P.pos.y<top-STEP&&P.pos.y+HEIGHT>bottom){
      // Costado sólido: expulsar por el eje de menor penetración.
      if(overlapX<overlapZ){
        const dir=dx>=0?1:-1;
        P.pos.x=m.x+dir*(p.hw+R);
        if(P.vel.x*dir<0)P.vel.x=0;
      }else{
        const dir=dz>=0?1:-1;
        P.pos.z=m.z+dir*(p.hd+R);
        if(P.vel.z*dir<0)P.vel.z=0;
      }
    }else if(P.vel.y>0&&prevPos.y+HEIGHT<=bottom+0.35&&P.pos.y+HEIGHT>bottom){
      P.pos.y=bottom-HEIGHT; P.vel.y=Math.min(P.vel.y,0); // techo
    }
  });
  if(bestPlat){
    const p=bestPlat;
    P.pos.y=bestTop;
    if(p.type==='bounce'){
      P.vel.y=21; P.jumps=1; P.dashReady=true; SFX.bounce(); addCombo(1,'REBOTE');
      p.top.scale.set(1.25,0.45,1.25);
      burst(P.pos,0xffa53f,20,5,3,0.6);
    }else if(p.type==='fan'){
      P.vel.y=Math.min(P.vel.y+95*dt,13.5);
      P.grounded=false; P.jumps=1;
      if(Math.random()<0.3)burst(P.pos,0xbffcff,2,1,4,0.5);
    }else{
      P.vel.y=0; P.grounded=true; P.groundPlat=p; P.jumps=0; P.dashReady=true;
      if(p.belt)P.pos.z+=p.belt*dt;
      if(p.type==='fall'&&p.state===0){p.state=1;p.fallT=0;}
    }
  }
  if(P.grounded&&!wasGrounded){
    P.landSquash=1; SFX.land();
    burst(P.pos,0xffffff,12,3,1,0.5);
    if(combo>=4)addCombo(0,'¡LIMPIO!');
  }
  // caída al vacío
  if(P.pos.y<-26){
    combo=0; $('combo').textContent='';
    burst(P.pos,0xffffff,24,5,4,0.8);
    resetPlayer(respawn.clone().add(new THREE.Vector3(0,0.4,0)));
    toast('¡Otra vez! Desde el checkpoint');
  }
  // meta: nave de evacuación del nivel
  if(state==='playing'&&Math.hypot(P.pos.x-finishPos.x,P.pos.z-finishPos.z)<5.5&&
     P.pos.y>finishPos.y-1.5)finishLevel();
}

// ---------- Mundo vivo ----------
let worldT=0,alarmT=0,boomT=6;
function updateWorld(dt){
  worldT+=dt;
  turbines.forEach((t,i)=>t.rotation.z+=dt*(1.1+i*0.13)*(sectionIdx===2?1.7:1));
  fans.forEach(f=>f.rotation.y+=dt*22);
  spinners.forEach((s,i)=>{s.rotation.x+=dt*0.5;s.rotation.y+=dt*0.7;});
  alarms.forEach((a,i)=>{
    const on=sectionIdx===2?(Math.sin(worldT*7+i)>0):true;
    a.material=M.glowOrange; a.visible=on;
    const s=sectionIdx===2&&on?1.7:1; a.scale.set(s,s,s);
  });
  platforms.forEach(p=>{
    const prev=p.mesh.position.clone();
    if(p.type==='move'){
      const off=Math.sin(worldT*p.speed+p.phase)*p.amp;
      if(p.axis==='x')p.mesh.position.x=p.base.x+off;
      if(p.axis==='y')p.mesh.position.y=p.base.y+off;
      if(p.axis==='z')p.mesh.position.z=p.base.z+off;
    }
    if(p.type==='tilt')p.mesh.rotation.z=Math.sin(worldT*p.speed)*p.tilt;
    if(p.type==='fall'&&p.state===1){
      p.fallT+=dt;
      p.mesh.position.x=p.base.x+rand(-0.05,0.05);
      if(p.fallT>0.85){p.state=2;SFX.boom();}
    }
    if(p.type==='fall'&&p.state===2){
      p.mesh.position.y-=dt*13; p.mesh.rotation.x+=dt*0.7;
      if(p.mesh.position.y<p.base.y-46){p.state=0;p.fallT=0;p.mesh.rotation.x=0;
        p.mesh.position.copy(p.base);}
    }
    if(p.top)p.top.scale.lerp(new THREE.Vector3(1,1,1),Math.min(1,dt*9));
    if(dt>0)p.vel.copy(p.mesh.position).sub(prev).divideScalar(dt);
    // Si Bicho va subido en una plataforma móvil, se mueve exactamente con ella.
    if(p.type==='move'&&P.grounded&&P.groundPlat===p)
      P.pos.add(p.mesh.position.clone().sub(prev));
  });
  anchors.forEach(a=>{
    a.cool=Math.max(0,a.cool-dt);
    a.r1.rotation.x+=dt*2.2;a.r1.rotation.y+=dt*1.6;
    a.r2.rotation.z+=dt*2.8;
    const near=P.pos.distanceTo(a.pos)<34;
    const s=(near?1.22:1)+Math.sin(worldT*4)*0.07;
    a.mesh.scale.set(s,s,s);
    a.core.material=a.cool>0?M.steel:M.glow;
  });
  orbs.forEach(o=>{
    if(o.taken)return;
    o.mesh.position.y=o.baseY+Math.sin(worldT*3+o.pos.z)*0.22;
    o.halo.position.copy(o.mesh.position); if(o.glow)o.glow.position.copy(o.mesh.position);
    o.halo.rotation.x+=dt*2.4;o.halo.rotation.y+=dt*1.8;
    if(state==='playing'&&P.pos.clone().add(new THREE.Vector3(0,1.3,0)).distanceTo(o.mesh.position)<1.7){
      o.taken=true;o.mesh.visible=false;o.halo.visible=false;if(o.glow)o.glow.visible=false;orbCount++;
      SFX.orb();addCombo(1,'ORBE');
      burst(o.mesh.position,0xffa53f,18,4,2,0.6);
    }
  });
  checkpoints.forEach((c,i)=>{
    c.flag.rotation.y=Math.sin(worldT*3+i)*0.25;
    if(state==='playing'&&!c.hit&&P.pos.distanceTo(c.pos)<5.5){
      c.hit=true; respawn=c.pos.clone(); sectionIdx=i+1;
      intensity=sectionIdx>=2?1:0.45;
      $('section').textContent=c.label;
      toast('✔ '+c.label); SFX.checkpoint();
      if(sectionIdx===2)SFX.alarm();
      burst(c.pos.clone().add(new THREE.Vector3(0,3,0)),0x3ff2dd,30,6,4,0.9);
    }
  });
  // ambiente sección 3: explosiones y alarmas
  if(sectionIdx===2&&state==='playing'){
    alarmT-=dt; boomT-=dt;
    if(alarmT<=0){SFX.alarm();alarmT=2.6;}
    if(boomT<=0){
      boomT=rand(3.5,7); SFX.boom(); shake=Math.max(shake,0.3);
      burst(new THREE.Vector3(P.pos.x+rand(-24,24),P.pos.y+rand(-4,10),P.pos.z-rand(18,50)),
        0xff7a1a,42,9,5,1.2);
    }
  }
  // vapor de maquinaria
  if(Math.random()<0.35){
    burst(new THREE.Vector3(P.pos.x+rand(-20,20),P.pos.y+rand(-6,4),P.pos.z-rand(6,44)),
      0xffffff,1,0.6,2.2,1.6);
  }
  if(ship){ship.position.y=shipBaseY+Math.sin(worldT*1.4)*0.45;
  ship.rotation.z=Math.sin(worldT*0.9)*0.03;}
  sun.position.set(P.pos.x+60,90,P.pos.z+40);
  sun.target.position.copy(P.pos);
  sky.position.copy(camera.position);
  planet.rotation.y+=dt*0.01;
  dust.position.set(P.pos.x,Math.sin(worldT*0.35)*1.4,P.pos.z-18);
  dust.rotation.y=worldT*0.012;
}

// ---------- Animación procedural de Bicho ----------
function animateBot(dt){
  bot.position.copy(P.pos);
  bot.rotation.y=P.yaw;
  const hs=Math.hypot(P.vel.x,P.vel.z);
  const speedF=clamp(hs/MAXSPEED,0,1.6);
  P.landSquash=Math.max(0,P.landSquash-dt*6);
  const squash=1-P.landSquash*0.2;
  let stretch=1;
  if(!P.grounded)stretch=1+clamp(Math.abs(P.vel.y)/110,0,0.13);
  botBody.scale.set(1+(1-squash)*0.55,squash*stretch,1+(1-squash)*0.4);
  const L=legFL,R=legFR,HL=legHL,HR=legHR;
  if(P.grounded&&hs>0.6){
    // trote/galope: pares diagonales, balanceo de cuerpo, cabeza, orejas y cola
    P.runPhase+=dt*(5.5+hs*1.05);
    const ph=P.runPhase,gallop=clamp((hs-8)/8,0,1);
    const swing=0.72+0.38*speedF;
    const fL=Math.sin(ph),fR=Math.sin(ph+Math.PI*(1-gallop*0.75));
    const hL=Math.sin(ph+Math.PI*(1-gallop*0.6)),hR=Math.sin(ph+Math.PI*2-gallop*0.8);
    L.hip.rotation.x=fL*swing; R.hip.rotation.x=fR*swing;
    HL.hip.rotation.x=hL*swing*0.92; HR.hip.rotation.x=hR*swing*0.92;
    L.knee.rotation.x=Math.max(0,-Math.cos(ph))*0.95;
    R.knee.rotation.x=Math.max(0,-Math.cos(ph+Math.PI*(1-gallop*0.75)))*0.95;
    HL.knee.rotation.x=Math.max(0,Math.cos(ph+Math.PI))*0.8;
    HR.knee.rotation.x=Math.max(0,Math.cos(ph))*0.8;
    botBody.position.y=Math.abs(Math.sin(ph))*0.13*speedF;
    botBody.rotation.x=0.05*speedF+Math.sin(ph*2)*0.045*speedF+(P.slide?0.34:0);
    botBody.rotation.z=Math.sin(ph)*0.05*speedF;
    dogHead.rotation.x=Math.sin(ph*2+0.7)*0.07*speedF-0.04*speedF;
    dogHead.position.y=1.56+Math.sin(ph*2+0.4)*0.045*speedF;
    earL.rotation.x=earR.rotation.x=-0.25*speedF+Math.sin(ph*2-0.9)*0.16*speedF;
    earL.rotation.z=-0.16-Math.abs(Math.sin(ph))*0.1;
    earR.rotation.z=0.16+Math.abs(Math.sin(ph))*0.1;
    tail.rotation.y=Math.sin(ph*1.4)*0.55;
    tail.rotation.x=-0.9-0.35*speedF+Math.sin(ph*2)*0.1;
    if(P.slide&&Math.random()<0.6)burst(P.pos,0xffd23f,2,2,1,0.4);
  }else if(!P.grounded){
    // salto/vuelo: patas delanteras adelante, traseras atrás, orejas pegadas
    const rising=P.vel.y>1,mag=P.magnet?1:0;
    L.hip.rotation.x=lerp(L.hip.rotation.x,rising?-1.05:-0.55-mag*0.5,dt*9);
    R.hip.rotation.x=lerp(R.hip.rotation.x,rising?-0.85:-0.35-mag*0.5,dt*9);
    HL.hip.rotation.x=lerp(HL.hip.rotation.x,rising?0.75:0.5+mag*0.45,dt*9);
    HR.hip.rotation.x=lerp(HR.hip.rotation.x,rising?0.95:0.7+mag*0.45,dt*9);
    L.knee.rotation.x=lerp(L.knee.rotation.x,0.55,dt*9);
    R.knee.rotation.x=lerp(R.knee.rotation.x,0.75,dt*9);
    HL.knee.rotation.x=lerp(HL.knee.rotation.x,0.35,dt*9);
    HR.knee.rotation.x=lerp(HR.knee.rotation.x,0.2,dt*9);
    botBody.rotation.x=lerp(botBody.rotation.x,clamp(-P.vel.y*0.012,-0.28,0.34)+mag*0.25,dt*7);
    botBody.position.y=0;
    dogHead.rotation.x=lerp(dogHead.rotation.x,rising?-0.14:0.1,dt*8);
    earL.rotation.x=earR.rotation.x=lerp(earL.rotation.x,-0.85,dt*8);
    tail.rotation.y=Math.sin(worldT*9)*0.7;
    tail.rotation.x=lerp(tail.rotation.x,-1.5,dt*7);
  }else{
    // reposo: respiración, jadeo con lengua, cola contenta, orejas atentas
    const breath=Math.sin(worldT*2.6);
    botBody.position.y=breath*0.02;
    chestMesh.scale.set(0.98+breath*0.018,1.02+breath*0.022,1.18);
    [L,R,HL,HR].forEach(leg=>{
      leg.hip.rotation.x=lerp(leg.hip.rotation.x,0,dt*10);
      leg.knee.rotation.x=lerp(leg.knee.rotation.x,0,dt*10);
    });
    botBody.rotation.x=lerp(botBody.rotation.x,0,dt*8);
    botBody.rotation.z=Math.sin(worldT*1.6)*0.015;
    dogHead.rotation.x=Math.sin(worldT*1.3)*0.045;
    dogHead.rotation.y=Math.sin(worldT*0.55)*0.14;
    dogHead.position.y=1.56+breath*0.015;
    const twitch=(worldT%4.7)>4.55?Math.sin(worldT*46)*0.14:0;
    earL.rotation.x=lerp(earL.rotation.x,twitch,dt*14);
    earR.rotation.x=lerp(earR.rotation.x,0,dt*10);
    earL.rotation.z=-0.16; earR.rotation.z=0.16;
    tail.rotation.y=Math.sin(worldT*6.5)*0.65;
    tail.rotation.x=-0.95+Math.sin(worldT*6.5)*0.07;
  }
  if(P.grounded&&hs>0.6)dogHead.rotation.y=lerp(dogHead.rotation.y,0,dt*8);
  // lengua jadeando según esfuerzo
  const pant=0.65+clamp(hs/14,0,1)*0.75+Math.sin(worldT*(7+hs))*0.12;
  tongue.scale.set(0.85,0.32,pant*1.5);
  tongue.position.z=0.56+pant*0.14;
  jaw.position.y=-0.36-clamp(hs/30,0,0.35)*0.14-Math.abs(Math.sin(worldT*8))*0.012*(hs>2?1:0.3);
  // equilibrio en pasarela estrecha: cola y orejas trabajando
  if(P.groundPlat&&P.groundPlat.hw<2&&P.grounded){
    earL.rotation.z=-0.55;earR.rotation.z=0.55;
    tail.rotation.y=Math.sin(worldT*11)*0.95;
    botBody.rotation.z=Math.sin(worldT*5)*0.07;
  }
  // parpadeo
  const blink=(worldT%3.4)>3.28?0.1:1;
  dogEyes.forEach(e=>e.scale.y=blink*(hs>16?0.72:1));
  // estela
  trailPts.unshift(P.pos.clone().add(new THREE.Vector3(0,1.15,0)));
  if(trailPts.length>TRAIL)trailPts.pop();
  const tp=trailGeo.attributes.position.array;
  for(let i=0;i<TRAIL;i++){
    const q=trailPts[Math.min(i,trailPts.length-1)]||P.pos;
    tp[i*3]=q.x;tp[i*3+1]=q.y;tp[i*3+2]=q.z;
  }
  trailGeo.attributes.position.needsUpdate=true;
  trail.material.opacity=hs>12?0.9:0.28;
  trail.material.color.set(P.magnet?0x3ff2dd:0xffa53f);
}

// ---------- Cámara ----------
function updateCamera(dt){
  const target=P.pos.clone().add(new THREE.Vector3(0,1.75,0));
  if(state==='menu'){
    const a=worldT*0.14;
    camera.position.set(Math.sin(a)*17,6.5,12+Math.cos(a)*17);
    camera.lookAt(0,2.4,-14);
    camera.fov=lerp(camera.fov,58,dt*3);camera.updateProjectionMatrix();
    return;
  }
  const hs=Math.hypot(P.vel.x,P.vel.z);
  const dist=camDist+clamp(hs-11,0,14)*0.24;
  const back=new THREE.Vector3(
    Math.sin(camYaw)*Math.cos(camPitch),
    Math.sin(camPitch),
    Math.cos(camYaw)*Math.cos(camPitch)).multiplyScalar(dist);
  const desired=target.clone().add(back);
  camera.position.lerp(desired,Math.min(1,dt*7.5));
  if(shake>0){
    camera.position.x+=rand(-shake,shake)*0.35;
    camera.position.y+=rand(-shake,shake)*0.35;
    shake=Math.max(0,shake-dt*1.8);
  }
  const look=target.clone().add(new THREE.Vector3(-Math.sin(camYaw)*4,0.4,-Math.cos(camYaw)*4));
  camera.lookAt(look);
  fovKick=Math.max(0,fovKick-dt*26);
  const targetFov=62+clamp(hs-11,0,16)*0.75+fovKick;
  camera.fov=lerp(camera.fov,targetFov,Math.min(1,dt*6));
  camera.updateProjectionMatrix();
}

// ---------- Flujo de partida ----------
function startGame(level){
  audio(); if(AC&&AC.state==='suspended')AC.resume();
  loadLevel(typeof level==='number'?level:currentLevel);
  fullReset(); state='playing';
  $('menu').classList.add('hidden');$('finish').classList.add('hidden');
  $('pause').classList.add('hidden');$('hud').classList.remove('hidden');
  toast(LEVELS[currentLevel].name+' · ¡Escapa, Bicho! WASD o flechas');
  renderer.domElement.requestPointerLock&&renderer.domElement.requestPointerLock();
}
function resume(){
  state='playing';$('pause').classList.add('hidden');
  renderer.domElement.requestPointerLock&&renderer.domElement.requestPointerLock();
}
function toMenu(){
  state='menu';
  $('finish').classList.add('hidden');$('pause').classList.add('hidden');
  $('hud').classList.add('hidden');$('menu').classList.remove('hidden');
  document.exitPointerLock&&document.exitPointerLock();
  loadLevel(currentLevel); fullReset(); refreshLevelButtons();
}
function finishLevel(){
  state='finish'; SFX.win();
  document.exitPointerLock&&document.exitPointerLock();
  const def=LEVELS[currentLevel];
  const isBest=!best||timer<best;
  if(isBest){best=timer;localStorage.setItem('bicho-best-'+currentLevel,String(best));}
  const done=completedLevels();
  if(!done.includes(currentLevel))done.push(currentLevel);
  localStorage.setItem('bicho-completed',JSON.stringify(done));
  localStorage.setItem('bicho-unlocked',
    String(Math.max(unlockedLevels(),Math.min(LEVELS.length,currentLevel+2))));
  refreshLevelButtons();
  const score=orbCount*100+maxCombo*60+Math.max(0,Math.round((def.par*1.6-timer)*22));
  const rank=timer<=def.par&&orbCount>=Math.ceil(orbs.length*0.45)?'S':
             timer<=def.par*1.25?'A':timer<=def.par*1.6?'B':'C';
  $('finish-kicker').textContent=currentLevel>=LEVELS.length-1?
    '🏆 ¡HAS COMPLETADO LAS AVENTURAS DE BICHO!':'¡NIVEL COMPLETADO! 🎉';
  $('next').style.display=currentLevel<LEVELS.length-1?'':'none';
  if(currentLevel<LEVELS.length-1)
    $('next').textContent='▶ Nivel siguiente: '+LEVELS[currentLevel+1].short;
  $('rank').textContent=rank;
  $('rank').style.color=rank==='S'?'#ffd23f':rank==='A'?'#3ff2dd':rank==='B'?'#ffa53f':'#ffffff';
  $('finish-stats').innerHTML=
    def.name+'<br>Tiempo <b>'+fmt(timer)+'</b>'+(isBest?' · ¡NUEVO RÉCORD! 🏆':'')+'<br>'+
    'Orbes ◉ '+orbCount+' / '+orbs.length+' · Combo máximo ×'+maxCombo+'<br>'+
    'Puntuación <b>'+score.toLocaleString('es-ES')+'</b> · Récord '+fmt(best);
  $('finish').classList.remove('hidden');
  // celebración: saltos y confeti de partículas
  let n=0;const iv=setInterval(()=>{
    P.vel.y=8;burst(P.pos.clone().add(new THREE.Vector3(0,2.6,0)),
      [0x3ff2dd,0xffa53f,0xffd23f,0xe84a5f][n%4],36,7,5,1.1);
    if(++n>7)clearInterval(iv);
  },330);
}
$('play').onclick=()=>startGame(currentLevel);
$('again').onclick=()=>startGame(currentLevel);
$('next').onclick=()=>startGame(currentLevel+1);
$('to-menu').onclick=toMenu;
$('resume').onclick=resume;
$('restart').onclick=()=>startGame(currentLevel);

// ---------- Bucle principal ----------
let last=performance.now();
function loop(now){
  requestAnimationFrame(loop);
  let dt=Math.min(0.033,(now-last)/1000); last=now;
  if(state==='playing'){
    timer+=dt;
    comboT-=dt; if(comboT<=0&&combo>0){combo=0;$('combo').textContent='';}
    updateWorld(dt);
    stepPlayer(dt);
    $('timer').textContent=fmt(timer);
    $('best').textContent=best?'Récord '+fmt(best):'';
    $('orbs').textContent='◉ '+orbCount+' / '+orbs.length;
    $('dash-ind').textContent=P.dashReady?'DASH ●':'DASH ○';
    $('dash-ind').style.opacity=P.dashReady?1:0.4;
    let nearAnchor=false;
    anchors.forEach(a=>{if(a.cool<=0&&P.pos.distanceTo(a.pos)<34)nearAnchor=true;});
    $('magnet-ind').textContent=P.magnet?'🧲 MAGNETIC RUSH!':nearAnchor?'🧲 Pulsa E':'';
  }
  if(state!=='paused'){
    if(state!=='playing')updateWorld(dt);
    if(state==='finish'){P.vel.y+=GRAV*dt;P.pos.y+=P.vel.y*dt;
      if(P.pos.y<finishPos.y){P.pos.y=finishPos.y;P.vel.y=0;}}
    animateBot(dt);
    updateParticles(dt);
  }
  updateCamera(dt);
  renderer.render(scene,camera);
}
loadLevel(0);
fullReset();
refreshLevelButtons();
requestAnimationFrame(loop);
