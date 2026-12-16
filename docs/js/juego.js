'use strict';
/* BICHOBOT — SKYBREAK. Plataformas 3D con Three.js. Todo generado por código. */
const $=id=>document.getElementById(id);
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const lerp=(a,b,t)=>a+(b-a)*t;
const rand=(a,b)=>a+Math.random()*(b-a);

// ---------- Renderer / escena ----------
const renderer=new THREE.WebGLRenderer({antialias:true});
renderer.setSize(innerWidth,innerHeight);
renderer.setPixelRatio(Math.min(devicePixelRatio,2));
renderer.shadowMap.enabled=true;
renderer.shadowMap.type=THREE.PCFSoftShadowMap;
renderer.outputEncoding=THREE.sRGBEncoding;
$('game').appendChild(renderer.domElement);

const scene=new THREE.Scene();
scene.background=new THREE.Color(0x8fd4f2);
scene.fog=new THREE.Fog(0xa8dcf5,90,340);
const camera=new THREE.PerspectiveCamera(62,innerWidth/innerHeight,0.1,900);

const sun=new THREE.DirectionalLight(0xfff2dd,1.55);
sun.position.set(60,90,40); sun.castShadow=true;
sun.shadow.mapSize.set(2048,2048);
sun.shadow.camera.left=-55;sun.shadow.camera.right=55;
sun.shadow.camera.top=55;sun.shadow.camera.bottom=-55;
sun.shadow.camera.far=280; sun.shadow.bias=-0.0004;
scene.add(sun); scene.add(sun.target);
scene.add(new THREE.HemisphereLight(0xbfe8ff,0xffd9b0,0.75));
const fill=new THREE.DirectionalLight(0x9fe8ff,0.35); fill.position.set(-50,30,-60); scene.add(fill);

// Cielo degradado (esfera grande con shader simple)
const sky=new THREE.Mesh(new THREE.SphereGeometry(760,24,16),new THREE.ShaderMaterial({
  side:THREE.BackSide,depthWrite:false,fog:false,
  uniforms:{top:{value:new THREE.Color(0x2f7fd0)},mid:{value:new THREE.Color(0x8fd4f2)},bot:{value:new THREE.Color(0xffe3c2)}},
  vertexShader:'varying vec3 vP; void main(){vP=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',
  fragmentShader:'uniform vec3 top;uniform vec3 mid;uniform vec3 bot;varying vec3 vP;'+
    'void main(){float h=normalize(vP).y; vec3 c=h>0.12?mix(mid,top,smoothstep(0.12,0.65,h)):mix(bot,mid,smoothstep(-0.25,0.12,h));'+
    'gl_FragColor=vec4(c,1.0);}'
}));
scene.add(sky);

// ---------- Materiales ----------
const M={
  white:new THREE.MeshStandardMaterial({color:0xf4f7fa,roughness:0.35,metalness:0.25}),
  orange:new THREE.MeshStandardMaterial({color:0xff7a1a,roughness:0.45,metalness:0.2}),
  dark:new THREE.MeshStandardMaterial({color:0x232a33,roughness:0.5,metalness:0.55}),
  steel:new THREE.MeshStandardMaterial({color:0x9fb4c4,roughness:0.3,metalness:0.8}),
  red:new THREE.MeshStandardMaterial({color:0xe8342e,roughness:0.4,metalness:0.3}),
  black:new THREE.MeshStandardMaterial({color:0x14181f,roughness:0.35,metalness:0.4}),
  yarn:new THREE.MeshStandardMaterial({color:0xc23b4e,roughness:0.95,metalness:0}),
  glow:new THREE.MeshBasicMaterial({color:0x3ff2dd}),
  glowOrange:new THREE.MeshBasicMaterial({color:0xffa53f}),
  cloud:new THREE.MeshStandardMaterial({color:0xffffff,roughness:1,metalness:0,transparent:true,opacity:0.92}),
  glass:new THREE.MeshStandardMaterial({color:0x9fe8ff,roughness:0.1,metalness:0.1,transparent:true,opacity:0.55}),
};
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
  scene.add(inst);
  // capa lejana bajo el recorrido
  const inst2=new THREE.InstancedMesh(geo,M.cloud,160);
  for(let i=0;i<160;i++){
    d.position.set(rand(-260,260),rand(-70,-48),rand(80,-620));
    d.scale.set(rand(26,60),rand(6,11),rand(20,44));
    d.rotation.y=rand(0,Math.PI); d.updateMatrix(); inst2.setMatrixAt(i,d.matrix);
  }
  scene.add(inst2);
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
  box(w*0.96,0.09,0.28,M.glow,0,0.02,d/2-0.35,g).castShadow=false;
  box(w*0.96,0.09,0.28,M.glow,0,0.02,-d/2+0.35,g).castShadow=false;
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
  const light=new THREE.PointLight(0x3ff2dd,0.9,14); g.add(light);
  anchors.push({mesh:g,pos:new THREE.Vector3(x,y,z),r1:r1,r2:r2,core:core,cool:0});
}
function orb(x,y,z){
  const m=sph(0.42,M.glowOrange,x,y,z); m.castShadow=false;
  const halo=new THREE.Mesh(new THREE.TorusGeometry(0.62,0.045,8,24),M.glow);
  halo.position.set(x,y,z); scene.add(halo);
  orbs.push({mesh:m,halo:halo,pos:new THREE.Vector3(x,y,z),taken:false,baseY:y});
}
function orbLine(x,y,z0,z1,n){for(let i=0;i<n;i++)orb(x,y,z0+(z1-z0)*(n===1?0:i/(n-1)));}
function checkpoint(x,y,z,label){
  const g=new THREE.Group(); g.position.set(x,y,z); scene.add(g);
  cyl(0.16,0.22,4.4,M.dark,0,2.2,0,g,10);
  const flag=box(1.7,0.95,0.08,M.orange,0.95,3.8,0,g);
  const orbTop=sph(0.3,M.glow,0,4.6,0,g); orbTop.castShadow=false;
  checkpoints.push({pos:new THREE.Vector3(x,y,z),label:label,flag:flag,hit:false});
}

// ---------- NIVEL ----------
// Sección 1 — El despertar
platform(0,0,10,15,18);                                   // plataforma inicial
box(0.5,7,0.5,M.dark,-6.4,3.5,16); box(0.5,7,0.5,M.dark,6.4,3.5,16);
box(13.4,0.7,0.7,M.orange,0,7,16);
const sign=box(7,1.5,0.25,M.dark,0,5.9,16);
box(6.4,0.28,0.1,M.glow,0,6.15,15.85).castShadow=false;
box(4.6,0.28,0.1,M.glowOrange,0,5.6,15.85).castShadow=false;
orbLine(0,1.6,-2,-2,1); orb(-3,1.6,4); orb(3,1.6,4);
platform(0,0.4,-8,8,9);
platform(0,1.0,-22,7,8,{type:'move',axis:'x',amp:5,speed:0.9});
orbLine(0,2.8,-18,-26,3);
platform(0,1.6,-38,7,14,{type:'belt',belt:-9});           // cinta transportadora
for(let i=0;i<6;i++)box(6.2,0.1,0.5,M.dark,0,1.68,-44+i*2.2).castShadow=false;
orbLine(0,3.2,-34,-44,3);
fanLift(0,1.8,-54);                                        // ventilador elevador
platform(0,10.5,-66,9,10);
orb(0,12,-66); orb(-2.6,12,-63); orb(2.6,12,-63);
platform(6,11,-80,6,7);
anchor(0,14.5,-76); anchor(3,15.5,-88);
platform(0,11.5,-96,9,10);
orbLine(0,13.2,-92,-100,3);
checkpoint(0,11.5,-96,'SECCIÓN 2 · EL NÚCLEO INDUSTRIAL');

// Sección 2 — El núcleo industrial
turbine(0,17,-112,9,true);
platform(0,12,-112,6,16);
orbLine(0,14,-106,-118,3);
platform(-4,12.5,-130,6,8,{type:'tilt',tilt:0.16,speed:1.1});
platform(4,13,-143,6,8,{type:'move',axis:'y',amp:2.6,speed:1.15});
orb(4,16.5,-143);
bouncePad(0,13.5,-156);
turbine(0,22,-172,11,true);                                // gran turbina: atravesarla con Magnetic Rush
anchor(0,19,-164); anchor(0,22,-172); anchor(0,20,-182); anchor(0,17,-192);
orb(0,23.5,-172); orb(0,21,-182);
platform(0,14,-200,8,12,{type:'belt',belt:-13});           // conducto de aceleración
orbLine(0,15.8,-196,-206,3);
platform(0,14.5,-216,3.2,16);                              // pasarela estrecha (equilibrio)
orbLine(0,16.2,-212,-222,3);
platform(7,15,-230,6,7);                                   // ruta alternativa alta
orb(7,17.5,-230); orb(7,17.5,-226);
anchor(3,19,-238);
platform(0,15,-246,10,11);
checkpoint(0,15,-246,'SECCIÓN 3 · EL COLAPSO');
orbLine(0,16.8,-242,-250,3);

// Sección 3 — El colapso (plataformas que caen)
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
platform(0,19,-406,16,20);                                 // plataforma de evacuación
orbLine(0,21,-400,-404,2);

// Nave de evacuación
const ship=new THREE.Group(); ship.position.set(0,21.5,-412); scene.add(ship);
(function buildShip(){
  const body=cyl(1.9,2.5,7,M.white,0,0,0,ship,20); body.rotation.x=Math.PI/2;
  const nose=sph(1.9,M.orange,0,0,-3.4,ship); nose.scale.z=1.25;
  const canopy=sph(1.25,M.glass,0,1.15,-1.2,ship); canopy.scale.set(1,0.72,1.5);
  box(7.6,0.28,2.2,M.orange,0,-0.5,2.2,ship);
  box(0.28,2.4,1.6,M.red,0,1.5,3.2,ship);
  [-2.6,2.6].forEach(x=>{
    const eng=cyl(0.85,1.05,3.4,M.dark,x,-0.7,2.4,ship,16); eng.rotation.x=Math.PI/2;
    const glow=cyl(0.62,0.62,0.25,M.glow,x,-0.7,4.15,ship,16); glow.rotation.x=Math.PI/2; glow.castShadow=false;
  });
  const beam=new THREE.Mesh(new THREE.CylinderGeometry(1.7,2.6,7,20,1,true),
    new THREE.MeshBasicMaterial({color:0x3ff2dd,transparent:true,opacity:0.14,side:THREE.DoubleSide,depthWrite:false}));
  beam.position.set(0,-4.6,0); ship.add(beam);
})();

// Decoración del recorrido: torres, turbinas laterales, tuberías
tower(-26,-30,52,5); tower(30,-70,64,6); tower(-34,-120,58,5.5);
tower(36,-170,72,7); tower(-30,-220,60,5); tower(32,-275,66,6);
tower(-36,-330,56,5.5); tower(30,-385,62,6); tower(-24,26,46,4.5); tower(26,20,54,5);
turbine(-24,16,-95,8,false); turbine(26,20,-150,10,false);
turbine(-28,18,-245,9,false); turbine(27,22,-320,10,false); turbine(-25,15,-375,8,false);
pipes(-11,6,-40,44,false); pipes(12,8,-135,50,false);
pipes(-12,9,-235,46,false); pipes(13,10,-340,48,false);
pipes(-9,4,-90,26,true); pipes(10,5,-205,28,true); pipes(-10,6,-300,26,true);
// anillos energéticos decorativos
for(let i=0;i<9;i++){
  const r=new THREE.Mesh(new THREE.TorusGeometry(rand(4,7),0.14,8,40),
    i%2?M.glow:M.glowOrange);
  r.position.set((i%2?1:-1)*rand(16,30),rand(10,26),-40-i*44);
  r.rotation.set(rand(0,3),rand(0,3),0); scene.add(r); spinners.push(r);
}

// ---------- BICHOBOT: robot de hilo con sombrero ----------
const bot=new THREE.Group(); scene.add(bot);
const botBody=new THREE.Group(); bot.add(botBody);
let armL,armR,legL,legR,visor,hat,scarf;
(function buildBot(){
  // piernas articuladas
  function leg(side){
    const hip=new THREE.Group(); hip.position.set(0.24*side,0.78,0); botBody.add(hip);
    cyl(0.13,0.11,0.5,M.black,0,-0.25,0,hip,10);
    const boot=box(0.3,0.2,0.52,M.red,0,-0.56,0.09,hip);
    box(0.32,0.09,0.56,M.white,0,-0.68,0.09,hip);
    return hip;
  }
  legL=leg(-1); legR=leg(1);
  // torso: carcasa negra con ovillo de hilo rojo y detalles
  const torso=sph(0.62,M.black,0,1.25,0,botBody); torso.scale.set(1,1.08,0.92);
  const belly=sph(0.46,M.yarn,0,1.18,0.3,botBody); belly.scale.set(0.9,1,0.62);
  for(let i=0;i<4;i++){
    const wrap=new THREE.Mesh(new THREE.TorusGeometry(0.44-i*0.015,0.045,8,28),
      new THREE.MeshStandardMaterial({color:i%2?0xe84a5f:0xa92c3e,roughness:0.95}));
    wrap.position.set(0,1.18,0.34); wrap.rotation.x=0.5+i*0.32; botBody.add(wrap);
  }
  const core=sph(0.17,M.glow,0,1.32,0.66,botBody); core.castShadow=false;
  box(0.7,0.16,0.16,M.red,0,1.78,0.42,botBody).rotation.x=0.35;
  // mochila propulsora
  box(0.62,0.85,0.4,M.dark,0,1.35,-0.62,botBody);
  [-0.2,0.2].forEach(x=>{
    cyl(0.13,0.17,0.4,M.steel,x,0.85,-0.62,botBody,12);
    const f=sph(0.11,M.glowOrange,x,0.6,-0.62,botBody); f.castShadow=false;
  });
  // brazos articulados con manos de hilo
  function arm(side){
    const sh=new THREE.Group(); sh.position.set(0.62*side,1.62,0); botBody.add(sh);
    sph(0.21,M.red,0,0,0,sh);
    cyl(0.1,0.09,0.52,M.black,0.08*side,-0.3,0,sh,10);
    sph(0.19,M.yarn,0.14*side,-0.62,0,sh);
    return sh;
  }
  armL=arm(-1); armR=arm(1);
  // cabeza redondeada + visor digital expresivo
  const head=sph(0.58,M.black,0,2.35,0,botBody); head.scale.set(1.05,0.95,0.95);
  visor=box(0.86,0.46,0.3,new THREE.MeshStandardMaterial({color:0x0a1420,roughness:0.15,metalness:0.4}),0,2.38,0.4,botBody);
  visor.geometry=new THREE.BoxGeometry(0.86,0.46,0.3);
  const eyeMat=new THREE.MeshBasicMaterial({color:0x3ff2dd});
  [-0.2,0.2].forEach(x=>{
    const e=box(0.13,0.22,0.05,eyeMat,x,2.42,0.57,botBody); e.castShadow=false;
    e.name='eye';
  });
  const mouth=box(0.3,0.06,0.05,eyeMat,0,2.2,0.57,botBody); mouth.castShadow=false; mouth.name='mouth';
  sph(0.13,M.red,-0.58,2.35,0,botBody); sph(0.13,M.red,0.58,2.35,0,botBody); // orejeras
  // sombrero
  hat=new THREE.Group(); hat.position.set(0.06,2.86,0); hat.rotation.z=-0.1; botBody.add(hat);
  cyl(0.78,0.82,0.09,M.dark,0,0,0,hat,26);
  cyl(0.42,0.5,0.52,M.black,0,0.28,0,hat,22);
  cyl(0.52,0.52,0.16,M.red,0,0.1,0,hat,22);
  const bobble=sph(0.14,M.yarn,0.3,0.58,0,hat);
  // bufanda de hilo (movimiento secundario)
  scarf=new THREE.Group(); scarf.position.set(0,1.95,-0.25); botBody.add(scarf);
  const ring=new THREE.Mesh(new THREE.TorusGeometry(0.42,0.14,10,24),M.yarn);
  ring.rotation.x=Math.PI/2.2; ring.castShadow=true; scarf.add(ring);
  box(0.34,0.9,0.1,M.yarn,0.25,-0.5,-0.35,scarf).rotation.x=0.4;
})();

// ---------- Partículas ----------
const PMAX=900;
const pGeo=new THREE.BufferGeometry();
const pPos=new Float32Array(PMAX*3),pCol=new Float32Array(PMAX*3);
pGeo.setAttribute('position',new THREE.BufferAttribute(pPos,3));
pGeo.setAttribute('color',new THREE.BufferAttribute(pCol,3));
const points=new THREE.Points(pGeo,new THREE.PointsMaterial({size:0.32,vertexColors:true,transparent:true,opacity:0.95,depthWrite:false}));
points.frustumCulled=false; scene.add(points);
const parts=[]; let pCursor=0;
const _c=new THREE.Color();
function burst(pos,color,n,speed,up,life){
  _c.set(color);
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
// estela energética (línea que sigue al robot)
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
const START=new THREE.Vector3(0,0.2,12);
let state='menu';           // menu | playing | paused | finish
const P={pos:START.clone(),vel:new THREE.Vector3(),yaw:Math.PI,grounded:false,
  groundPlat:null,coyote:0,jumpBuf:0,jumps:0,dashReady:true,dashT:0,slide:false,
  magnet:null,magnetT:0,landSquash:0,runPhase:0,dead:0};
let camYaw=0,camPitch=0.32,camDist=11,shake=0,fovKick=0;
let timer=0,orbCount=0,combo=0,comboT=0,maxCombo=0,respawn=START.clone(),sectionIdx=0;
let best=parseFloat(localStorage.getItem('bichobot-best')||'0')||0;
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
  orbs.forEach(o=>{o.taken=false;o.mesh.visible=true;o.halo.visible=true;});
  checkpoints.forEach(c=>c.hit=false);
  $('section').textContent='SECCIÓN 1 · EL DESPERTAR';
  resetPlayer(START);
}

// ---------- Entrada ----------
addEventListener('keydown',e=>{
  if(['Space','ControlLeft','ControlRight'].includes(e.code))e.preventDefault();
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
  const f=(keys.KeyW?1:0)-(keys.KeyS?1:0);
  const r=(keys.KeyD?1:0)-(keys.KeyA?1:0);
  const sin=Math.sin(camYaw),cos=Math.cos(camYaw);
  const d=new THREE.Vector3(-sin*f+cos*r,0,-cos*f-sin*r);
  if(d.lengthSq()>0)d.normalize();
  return d;
}

// ---------- Física ----------
const GRAV=-31,MAXSPEED=11.5;
function stepPlayer(dt){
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
  const prevY=P.pos.y;
  P.pos.addScaledVector(P.vel,dt);
  // colisión con plataformas (aterrizaje sobre la cara superior)
  P.grounded=false; const prevPlat=P.groundPlat; P.groundPlat=null;
  platforms.forEach(p=>{
    if(p.type==='fall'&&p.state===2)return;
    const m=p.mesh.position;
    if(Math.abs(P.pos.x-m.x)>p.hw+0.42||Math.abs(P.pos.z-m.z)>p.hd+0.42)return;
    const top=m.y;
    if(P.vel.y<=0.5&&prevY>=top-0.55&&P.pos.y<=top+0.02){
      P.pos.y=top;
      if(p.type==='bounce'){
        P.vel.y=21; P.jumps=1; P.dashReady=true; SFX.bounce(); addCombo(1,'REBOTE');
        p.top.scale.set(1.25,0.45,1.25);
        burst(P.pos,0xffa53f,20,5,3,0.6);
        return;
      }
      if(p.type==='fan'){
        P.vel.y=Math.min(P.vel.y+62*dt,13.5);
        P.grounded=false; P.jumps=1;
        if(Math.random()<0.5)burst(P.pos,0xbffcff,2,1,4,0.5);
        return;
      }
      P.vel.y=0; P.grounded=true; P.groundPlat=p; P.jumps=0; P.dashReady=true;
      if(p.belt){P.pos.z+=p.belt*dt;}
      if(p.type==='move'){P.pos.x+=p.vel.x*dt;P.pos.y+=p.vel.y*dt;P.pos.z+=p.vel.z*dt;}
      if(p.type==='fall'&&p.state===0){p.state=1;p.fallT=0;}
    }
  });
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
  // meta: nave de evacuación
  if(P.pos.z<-404&&Math.abs(P.pos.x)<7&&state==='playing')finishLevel();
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
    o.halo.position.copy(o.mesh.position);
    o.halo.rotation.x+=dt*2.4;o.halo.rotation.y+=dt*1.8;
    if(state==='playing'&&P.pos.clone().add(new THREE.Vector3(0,1.3,0)).distanceTo(o.mesh.position)<1.7){
      o.taken=true;o.mesh.visible=false;o.halo.visible=false;orbCount++;
      SFX.orb();addCombo(1,'ORBE');
      burst(o.mesh.position,0xffa53f,18,4,2,0.6);
    }
  });
  checkpoints.forEach((c,i)=>{
    c.flag.rotation.y=Math.sin(worldT*3+i)*0.25;
    if(state==='playing'&&!c.hit&&P.pos.distanceTo(c.pos)<5.5){
      c.hit=true; respawn=c.pos.clone(); sectionIdx=i+1;
      intensity=sectionIdx===2?1:0.45;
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
  ship.position.y=21.5+Math.sin(worldT*1.4)*0.45;
  ship.rotation.z=Math.sin(worldT*0.9)*0.03;
  sun.position.set(P.pos.x+60,90,P.pos.z+40);
  sun.target.position.copy(P.pos);
  sky.position.copy(camera.position);
}

// ---------- Animación procedural del robot ----------
function animateBot(dt){
  bot.position.copy(P.pos);
  bot.rotation.y=P.yaw;
  const hs=Math.hypot(P.vel.x,P.vel.z);
  const speedF=clamp(hs/MAXSPEED,0,1.6);
  P.landSquash=Math.max(0,P.landSquash-dt*6);
  const squash=1-P.landSquash*0.24;
  let stretch=1;
  if(!P.grounded)stretch=1+clamp(Math.abs(P.vel.y)/90,0,0.16);
  botBody.scale.set(2-squash>1.24?1.24:1+(1-squash)*0.7,squash*stretch,1+(1-squash)*0.7);
  if(P.grounded&&hs>0.6){
    P.runPhase+=dt*(6+hs*1.15);
    const s=Math.sin(P.runPhase),c=Math.cos(P.runPhase);
    legL.rotation.x=s*0.95*speedF; legR.rotation.x=-s*0.95*speedF;
    armL.rotation.x=-s*0.85*speedF; armR.rotation.x=s*0.85*speedF;
    armL.rotation.z=0.25+Math.abs(c)*0.12; armR.rotation.z=-0.25-Math.abs(c)*0.12;
    botBody.position.y=Math.abs(c)*0.14*speedF;
    botBody.rotation.x=0.16*speedF+(P.slide?0.55:0);
    botBody.rotation.z=Math.sin(P.runPhase)*0.05;
    if(P.slide&&Math.random()<0.6)burst(P.pos,0xffd23f,2,2,1,0.4);
  }else if(!P.grounded){
    const rising=P.vel.y>1;
    legL.rotation.x=lerp(legL.rotation.x,rising?-0.7:0.45,dt*9);
    legR.rotation.x=lerp(legR.rotation.x,rising?0.55:-0.35,dt*9);
    armL.rotation.x=lerp(armL.rotation.x,-2.5,dt*8);
    armR.rotation.x=lerp(armR.rotation.x,-2.5,dt*8);
    armL.rotation.z=lerp(armL.rotation.z,0.75,dt*8);
    armR.rotation.z=lerp(armR.rotation.z,-0.75,dt*8);
    botBody.rotation.x=lerp(botBody.rotation.x,P.magnet?0.7:0.22,dt*7);
    botBody.position.y=0;
  }else{
    const b=Math.sin(worldT*2.4)*0.045;
    botBody.position.y=b;
    legL.rotation.x=lerp(legL.rotation.x,0,dt*10);
    legR.rotation.x=lerp(legR.rotation.x,0,dt*10);
    armL.rotation.x=Math.sin(worldT*2.4)*0.1;
    armR.rotation.x=-Math.sin(worldT*2.4)*0.1;
    armL.rotation.z=0.18;armR.rotation.z=-0.18;
    botBody.rotation.x=lerp(botBody.rotation.x,0,dt*8);
    botBody.rotation.z=Math.sin(worldT*1.7)*0.03;
  }
  // equilibrio en pasarela estrecha
  if(P.groundPlat&&P.groundPlat.hw<2&&P.grounded){
    armL.rotation.z=1.25;armR.rotation.z=-1.25;
    botBody.rotation.z=Math.sin(worldT*5)*0.09;
  }
  hat.rotation.z=-0.1+Math.sin(worldT*3.1)*0.05-speedF*0.08;
  hat.position.y=2.86+Math.sin(worldT*4.2)*0.02;
  scarf.rotation.x=clamp(hs*0.045,0,0.85)+Math.sin(worldT*5)*0.08;
  // ojos: parpadeo y expresión de velocidad
  const blink=(worldT%3.4)>3.28?0.12:1;
  botBody.children.forEach(ch=>{
    if(ch.name==='eye')ch.scale.y=blink*(hs>15?0.55:1);
    if(ch.name==='mouth')ch.scale.x=hs>13?1.5:1;
  });
  // estela
  trailPts.unshift(P.pos.clone().add(new THREE.Vector3(0,1.3,0)));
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
  const target=P.pos.clone().add(new THREE.Vector3(0,2.1,0));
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
function startGame(){
  audio(); if(AC&&AC.state==='suspended')AC.resume();
  fullReset(); state='playing';
  $('menu').classList.add('hidden');$('finish').classList.add('hidden');
  $('pause').classList.add('hidden');$('hud').classList.remove('hidden');
  toast('¡Escapa! WASD + ratón · E = Magnetic Rush');
  renderer.domElement.requestPointerLock&&renderer.domElement.requestPointerLock();
}
function resume(){
  state='playing';$('pause').classList.add('hidden');
  renderer.domElement.requestPointerLock&&renderer.domElement.requestPointerLock();
}
function finishLevel(){
  state='finish'; SFX.win();
  document.exitPointerLock&&document.exitPointerLock();
  const isBest=!best||timer<best;
  if(isBest){best=timer;localStorage.setItem('bichobot-best',String(best));}
  const score=orbCount*100+maxCombo*60+Math.max(0,Math.round((150-timer)*22));
  const rank=timer<=105&&orbCount>=18?'S':timer<=125?'A':timer<=155?'B':'C';
  $('rank').textContent=rank;
  $('rank').style.color=rank==='S'?'#ffd23f':rank==='A'?'#3ff2dd':rank==='B'?'#ffa53f':'#ffffff';
  $('finish-stats').innerHTML=
    'Tiempo <b>'+fmt(timer)+'</b>'+(isBest?' · ¡NUEVO RÉCORD! 🏆':'')+'<br>'+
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
$('play').onclick=startGame;
$('again').onclick=startGame;
$('resume').onclick=resume;
$('restart').onclick=startGame;
if(best)$('menu-best').textContent='🏆 Tu récord: '+fmt(best);

// ---------- Bucle principal ----------
let last=performance.now();
function loop(now){
  requestAnimationFrame(loop);
  let dt=Math.min(0.033,(now-last)/1000); last=now;
  if(state==='playing'){
    timer+=dt;
    comboT-=dt; if(comboT<=0&&combo>0){combo=0;$('combo').textContent='';}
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
    updateWorld(dt);
    if(state==='finish'){P.vel.y+=GRAV*dt;P.pos.y+=P.vel.y*dt;
      if(P.pos.y<19){P.pos.y=19;P.vel.y=0;}}
    animateBot(dt);
    updateParticles(dt);
  }
  updateCamera(dt);
  renderer.render(scene,camera);
}
fullReset();
requestAnimationFrame(loop);
