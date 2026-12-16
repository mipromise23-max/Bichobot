'use strict';
/* Headless: ciudad libre + misiones. node tests/test-colisiones.js */
const fs=require('fs'),path=require('path'),vm=require('vm');
const root=path.join(__dirname,'..');
const THREE=require(path.join(root,'lib','three.min.js'));
class FakeRenderer{constructor(){this.domElement={addEventListener(){},style:{}};
 this.shadowMap={};this.capabilities={getMaxAnisotropy:()=>16};}
 setSize(){} setPixelRatio(){} render(){}}
THREE.WebGLRenderer=FakeRenderer;
function fakeCtx(){const grad={addColorStop(){}};
 return new Proxy({},{get(t,k){
   if(k==='createLinearGradient'||k==='createRadialGradient')return()=>grad;
   if(k==='measureText')return()=>({width:100});
   if(typeof t[k]!=='undefined')return t[k];
   return()=>{};},
  set(t,k,v){t[k]=v;return true;}});}
function fakeEl(){return{style:{},textContent:'',innerHTML:'',dataset:{},
 classList:{add(){},remove(){},toggle(){}},addEventListener(){},appendChild(){},
 getContext:()=>fakeCtx()};}
const elements={};
const sandbox={console,THREE,Math,JSON,parseFloat,parseInt,setTimeout,clearTimeout,
 innerWidth:1440,innerHeight:900,devicePixelRatio:2,performance:{now:()=>0},
 localStorage:{_d:{},getItem(k){return this._d[k]||null;},setItem(k,v){this._d[k]=v;}},
 document:{getElementById:id=>elements[id]||(elements[id]=fakeEl()),
  createElement:()=>({width:0,height:0,style:{},getContext:()=>fakeCtx()}),
  querySelectorAll:()=>[],exitPointerLock(){},pointerLockElement:null},
 addEventListener(){},requestAnimationFrame(){}};
sandbox.window=sandbox;sandbox.globalThis=sandbox;
vm.createContext(sandbox);
const src=fs.readFileSync(path.join(root,'js','juego.js'),'utf8');
vm.runInContext(src+`
;globalThis.__T={P,keys,stepPlayer,updateWorld,moveDir,loadLevel,LEVELS,colliders,
 getCars:()=>cars,getBones:()=>bones,getMarkers:()=>markers,
 getMission:()=>mission,startMission,MISSION_DEFS,interact,jump,
 getState:()=>state,setState:v=>{state=v;},applyQuality,getQuality:()=>qualityName,
 getRewards:()=>totalRewards,homePos,completeMission,
 setCamYaw:v=>{camYaw=v;},dog,dogParts,scene};`,sandbox);
const T=sandbox.__T;T.setState('playing');
let failures=0;
function check(name,cond,detail){console.log((cond?'PASS':'FAIL')+' · '+name+(detail?' · '+detail:''));if(!cond)failures++;}
function clearKeys(){Object.keys(T.keys).forEach(k=>T.keys[k]=false);}
function sim(sec,dt){dt=dt||1/30;for(let t=0;t<sec;t+=dt){T.stepPlayer(dt);T.updateWorld(dt);}}
function place(x,z){T.P.pos.set(x,0,z);T.P.vel.set(0,0,0);T.P.y=0;T.P.grounded=true;clearKeys();}

// ciudad y niveles
check('5 barrios',T.LEVELS.length===5);
check('colisiones de edificios/coches',T.colliders.length>80,T.colliders.length+' AABB');
check('tráfico en marcha',T.getCars().length>=10,T.getCars().length+' coches');
check('6 marcadores de misión',T.getMarkers().length===6);
check('huesos escondidos',T.getBones().length===T.LEVELS[0].bones);

// flechas = WASD
clearKeys();T.keys.ArrowUp=true;const a=T.moveDir();
clearKeys();T.keys.KeyW=true;const b=T.moveDir();
check('flechas equivalen a WASD',a.f===b.f&&a.s===b.s);
clearKeys();T.keys.ArrowLeft=true;check('flecha izquierda',T.moveDir().s===-1);

// correr libre por la calle sin caer a través del suelo
place(0,62);T.setCamYaw(0);T.keys.KeyW=true;sim(3);
check('corre por la ciudad a ras de suelo',T.P.pos.y===0&&T.P.pos.z<45,
 'pos='+T.P.pos.toArray().map(v=>v.toFixed(1)).join(','));

// salto normal aterriza en el suelo sólido
place(0,40);T.jump();sim(1.2);
check('saltito aterriza',T.P.grounded&&T.P.pos.y===0);

// edificio sólido: no lo atraviesa corriendo contra él
const c=T.colliders.find(c=>(c.maxX-c.minX)>8&&(c.maxZ-c.minZ)>8);
place(c.minX-3,(c.minZ+c.maxZ)/2);T.setCamYaw(-Math.PI/2); // mirar +x
T.keys.KeyW=true;T.keys.ShiftLeft=true;sim(2.5);
check('edificio sólido, no traspasa',T.P.pos.x<=c.minX-0.3,
 'x='+T.P.pos.x.toFixed(2)+' muro='+c.minX.toFixed(2));

// límites del barrio
place(94,0);T.setCamYaw(-Math.PI/2);T.keys.KeyW=true;sim(2);
check('límite del barrio',T.P.pos.x<=95.3,'x='+T.P.pos.x.toFixed(1));

// aceptar misión en marcador con E
const m=T.getMarkers()[0];place(m.x,m.z);T.interact();
check('misión aceptada en marcador',!!T.getMission()&&T.getMission().def.id==='entrega');
check('objetivo de entrega marcado',!!T.getMission().target);
// completar entrega: ir al paquete y luego al portal
place(T.getMission().target.x,T.getMission().target.z);sim(0.2);
check('paquete recogido, segunda etapa',T.getMission()&&T.getMission().stage===1);
place(T.getMission().target.x,T.getMission().target.z);sim(0.2);
check('entrega completada y recompensa',!T.getMission()&&T.getRewards()>=30,'🦴='+T.getRewards());

// misión rastro de huellas
T.startMission(T.MISSION_DEFS[1]);
check('rastro con 8 huellas',T.getMission().points.length===8);
for(let i=0;i<8&&T.getMission();i++){
 place(T.getMission().target.x,T.getMission().target.z);sim(0.15);}
check('rastro completado',!T.getMission());

// misión Erebo
T.startMission(T.MISSION_DEFS[2]);
place(T.getMission().target.x,T.getMission().target.z);sim(0.2);
check('Erebo encontrado, vuelve a casa',T.getMission()&&T.getMission().stage===1);
place(T.getMission().target.x,T.getMission().target.z);sim(0.2);
check('Erebo rescatado',!T.getMission());

// carrera contrarreloj
T.startMission(T.MISSION_DEFS[3]);
check('carrera con tiempo',T.getMission().timeLeft>0);
for(let i=0;i<7&&T.getMission();i++){
 place(T.getMission().target.x,T.getMission().target.z);sim(0.15);}
check('carrera completada',!T.getMission());

// huesos: recoger uno cuenta
const bone=T.getBones().find(x=>!x.taken);
place(bone.x,bone.z);sim(0.3);
check('hueso recogido al pasar',bone.taken);

// coche: choque frena pero no mata ni atraviesa suelo
const car=T.getCars()[0];place(car.group.position.x,car.group.position.z);
T.P.invuln=0;sim(0.1);
check('choque con coche = tropiezo',T.P.stumble>0&&T.P.pos.y===0);

// cada barrio carga con su tráfico/marcadores
for(let i=0;i<5;i++){T.loadLevel(i);T.setState('playing');
 check('barrio '+(i+1)+' '+T.LEVELS[i].name,
  T.getMarkers().length===6&&T.getCars().length>=10&&T.getBones().length===T.LEVELS[i].bones,
  T.getCars().length+' coches, '+T.colliders.length+' colisiones');}

// calidad Ultra HD por defecto y selector
check('Ultra HD por defecto',T.getQuality()==='ultra');
T.applyQuality('media');check('selector calidad media',T.getQuality()==='media');
T.applyQuality('ultra');

// Bicho: parche solo ojo izquierdo existe en el modelo (piezas)
let meshes=0;T.dog.traverse(o=>{if(o.isMesh)meshes++;});
check('modelo Bicho detallado',meshes>90,meshes+' piezas');
check('4 patas animadas',T.dogParts.legs.length===4);

console.log(failures?('\n'+failures+' FALLOS'):'\nTODO PASS');
process.exit(failures?1:0);
