'use strict';
/* Headless: pueblo Pokémon, misiones y regresión del pincho de Bicho.
   node tests/test-colisiones.js */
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
 getBones:()=>bones,getMarkers:()=>markers,getNPCs:()=>npcs,getClouds:()=>clouds,
 getBerryBushes:()=>berryBushes,getTallGrass:()=>tallGrassSpots,
 getMission:()=>mission,startMission,MISSION_DEFS,interact,jump,animateDog,
 getState:()=>state,setState:v=>{state=v;},applyQuality,getQuality:()=>qualityName,
 getRewards:()=>totalRewards,homePos,completeMission,tryBite,nearestPerson,
 getBiteCount:()=>biteCount,getBiteAnim:()=>biteAnimT,updateNPC,
 setCamYaw:v=>{camYaw=v;},setElapsed:v=>{elapsed=v;},dog,dogParts,scene,MAT,
 qualitySettings,getPost:()=>post,getGrass:()=>grassField,skyUniforms,renderFrame};`,sandbox);
const T=sandbox.__T;T.setState('playing');
let failures=0;
function check(name,cond,detail){console.log((cond?'PASS':'FAIL')+' · '+name+(detail?' · '+detail:''));if(!cond)failures++;}
function clearKeys(){Object.keys(T.keys).forEach(k=>T.keys[k]=false);}
function sim(sec,dt){dt=dt||1/30;for(let t=0;t<sec;t+=dt){T.stepPlayer(dt);T.updateWorld(dt);T.animateDog(dt);}}
function place(x,z){T.P.pos.set(x,0,z);T.P.vel.set(0,0,0);T.P.y=0;T.P.grounded=true;clearKeys();}

// REGRESIÓN PINCHO: animar 20 s (parpadeos + lengua) y auditar TODAS las escalas
let maxScale=0,maxScaleY=0;
for(let t=0;t<20;t+=1/60){
 T.P.speed=(t%4<2)?9:0; // correr y parar: lengua fuera/dentro
 T.animateDog(1/60);
 T.dog.traverse(o=>{if(o.isMesh){
  maxScale=Math.max(maxScale,Math.abs(o.scale.x),Math.abs(o.scale.y),Math.abs(o.scale.z));
  maxScaleY=Math.max(maxScaleY,Math.abs(o.scale.y));}});
}
check('sin pincho: ninguna escala de Bicho supera 1',maxScale<=1.0,'max='+maxScale.toFixed(3));
const lid=T.dogParts.eyes[0].lid,tongue=T.dogParts.tongue;
check('párpado = base×factor (≤0.014×2.6)',lid.scale.y<=0.014*2.6+1e-9,'lid.y='+lid.scale.y.toFixed(4));
check('lengua = base×factor (≤0.012×1.35)',tongue.scale.y<=0.012*1.35+1e-9,'tongue.y='+tongue.scale.y.toFixed(4));
T.dog.updateMatrixWorld(true);
const bbox=new THREE.Box3().setFromObject(T.dog);
check('Bicho mide como un perro (<1.6 m alto)',(bbox.max.y-bbox.min.y)<1.6,
 'alto='+(bbox.max.y-bbox.min.y).toFixed(2)+' m');

// pueblo Pokémon
check('5 zonas',T.LEVELS.length===5);
check('zonas pueblo/bosque/playa/montaña/pradera',
 T.LEVELS.map(l=>l.name).join('|')==='Pueblo Bicho|Bosque Verde|Playa Azul|Montaña Nevada|Pradera Flor');
check('colisiones casas/árboles/lago',T.colliders.length>80,T.colliders.length+' AABB');
check('6 marcadores de misión',T.getMarkers().length===6);
check('sin misión de tráfico',!T.MISSION_DEFS.some(d=>d.id==='trafico'));
check('misión de bayas existe',T.MISSION_DEFS.some(d=>d.id==='bayas'));
check('vecinos + Diva',T.getNPCs().length===5&&T.getNPCs().some(n=>n.kind==='diva'));
check('hierba alta con arbustos de bayas',T.getTallGrass().length>4&&T.getBerryBushes().length>4,
 T.getTallGrass().length+' manchas, '+T.getBerryBushes().length+' arbustos');
check('nubes en el cielo',T.getClouds().length>=12);
check('huesos escondidos',T.getBones().length===T.LEVELS[0].bones);

// flechas = WASD
clearKeys();T.keys.ArrowUp=true;const a=T.moveDir();
clearKeys();T.keys.KeyW=true;const b=T.moveDir();
check('flechas equivalen a WASD',a.f===b.f&&a.s===b.s);
clearKeys();T.keys.ArrowLeft=true;check('flecha izquierda',T.moveDir().s===-1);

// correr por el camino sin caer a través del suelo
place(0,62);T.setCamYaw(0);T.keys.KeyW=true;sim(3);
check('corre por el pueblo a ras de suelo',T.P.pos.y===0&&T.P.pos.z<45,
 'pos='+T.P.pos.toArray().map(v=>v.toFixed(1)).join(','));

// salto aterriza
place(0,40);T.jump();sim(1.2);
check('saltito aterriza',T.P.grounded&&T.P.pos.y===0);

// casa sólida
const c=T.colliders.find(c=>(c.maxX-c.minX)>6&&(c.maxZ-c.minZ)>5);
place(c.minX-3,(c.minZ+c.maxZ)/2);T.setCamYaw(-Math.PI/2);
T.keys.KeyW=true;T.keys.ShiftLeft=true;sim(2.5);
check('casa sólida, no traspasa',T.P.pos.x<=c.minX-0.3,
 'x='+T.P.pos.x.toFixed(2)+' muro='+c.minX.toFixed(2));

// límites
place(94,0);T.setCamYaw(-Math.PI/2);T.keys.KeyW=true;sim(2);
check('límite de la zona',T.P.pos.x<=95.3,'x='+T.P.pos.x.toFixed(1));

// nubes se mueven y agua no rompe updateWorld
const cloudX=T.getClouds()[0].position.x;T.setElapsed(10);sim(1);
check('nubes en movimiento',T.getClouds()[0].position.x!==cloudX);

// misión entrega
const m=T.getMarkers()[0];place(m.x,m.z);T.interact();
check('misión aceptada en marcador',!!T.getMission()&&T.getMission().def.id==='entrega');
place(T.getMission().target.x,T.getMission().target.z);sim(0.2);
check('paquete recogido, segunda etapa',T.getMission()&&T.getMission().stage===1);
place(T.getMission().target.x,T.getMission().target.z);sim(0.2);
check('entrega completada y recompensa',!T.getMission()&&T.getRewards()>=30,'🦴='+T.getRewards());

// rastro
T.startMission(T.MISSION_DEFS[1]);
check('rastro con 8 huellas',T.getMission().points.length===8);
for(let i=0;i<8&&T.getMission();i++){place(T.getMission().target.x,T.getMission().target.z);sim(0.15);}
check('rastro completado',!T.getMission());

// Erebo
T.startMission(T.MISSION_DEFS[2]);
place(T.getMission().target.x,T.getMission().target.z);sim(0.2);
check('Erebo encontrado, vuelve a casa',T.getMission()&&T.getMission().stage===1);
place(T.getMission().target.x,T.getMission().target.z);sim(0.2);
check('Erebo rescatado',!T.getMission());

// carrera
T.startMission(T.MISSION_DEFS[3]);
check('carrera con tiempo',T.getMission().timeLeft>0);
for(let i=0;i<7&&T.getMission();i++){place(T.getMission().target.x,T.getMission().target.z);sim(0.15);}
check('carrera completada',!T.getMission());

// bayas en hierba alta
T.startMission(T.MISSION_DEFS[4]);
check('bayas: objetivo 5 arbustos',!!T.getMission()&&T.getMission().need===5);
for(let i=0;i<8&&T.getMission();i++){
 const bush=T.getBerryBushes().find(x=>!x.taken);
 if(!bush)break;place(bush.x,bush.z);sim(0.2);}
check('bayas completadas',!T.getMission());

// hueso
const bone=T.getBones().find(x=>!x.taken);
place(bone.x,bone.z);sim(0.3);
check('hueso recogido al pasar',bone.taken);


// vecinos reales articulados
const people=T.getNPCs().filter(n=>n.kind!=='diva');
check('4 personas + Diva',people.length===4);
people.forEach(n=>{
 let meshes=0;n.group.traverse(o=>{if(o.isMesh)meshes++;});
 check('persona detallada '+n.name,meshes>75,meshes+' piezas');
 check('articulaciones '+n.name,!!n.parts&&n.parts.arms.length===2&&n.parts.legs.length===2&&
  n.parts.arms.every(a=>a.shoulder&&a.elbow&&a.hand)&&
  n.parts.legs.every(l=>l.hip&&l.knee&&l.foot)&&!!n.parts.head&&!!n.parts.mouth);
 check('bocadillo ¡Ay! oculto '+n.name,!!n.bubble&&n.bubble.visible===false);
});
const skins=new Set(people.map(n=>n.parts.profile.skin));
const hairs=new Set(people.map(n=>n.parts.profile.hairStyle));
check('tonos de piel y peinados variados',skins.size===4&&hairs.size===4,
 [...hairs].join(','));
// andar articulado: las piernas se mueven al pasear
const walker=people[0];walker.mode='walk';walker.idleT=0;
walker.targetX=walker.group.position.x+8;walker.targetZ=walker.group.position.z;
const hipBefore=walker.parts.legs[0].hip.rotation.x;sim(1.2);
check('andar con piernas/brazos articulados',
 Math.abs(walker.parts.legs[0].hip.rotation.x-hipBefore)>0.05&&walker.speedNow>0.5,
 'vel='+walker.speedNow.toFixed(2));

// mordida traviesa: cerca de una persona
const victim=people[1];
victim.mode='walk';victim.idleT=5;victim.biteCd=0;
place(victim.group.position.x+1.4,victim.group.position.z);
const bitesBefore=T.getBiteCount();
check('F muerde a persona cercana',T.tryBite()===true);
sim(0.35);
check('mordida cuenta y bocadillo ¡Ay!',T.getBiteCount()===bitesBefore+1&&victim.bubble.visible===true,
 'mordidas='+T.getBiteCount());
check('persona se sobresalta y huye',victim.mode==='flee'&&victim.startleT>0);
const fleeStart={x:victim.group.position.x,z:victim.group.position.z};
sim(1.6);
const fled=Math.hypot(victim.group.position.x-fleeStart.x,victim.group.position.z-fleeStart.z);
check('sale corriendo varios metros',fled>3.5,'huyó '+fled.toFixed(1)+' m');
check('brazos arriba al huir',Math.abs(victim.parts.arms[0].shoulder.rotation.z)>1.2,
 'rotZ='+victim.parts.arms[0].shoulder.rotation.z.toFixed(2));
sim(9);
check('vuelve a pasear tras la mordida',victim.mode==='walk'||victim.idleT>0,'modo='+victim.mode);
check('bocadillo se oculta',victim.bubble.visible===false);

// mordida al aire no cuenta; Diva no se muerde
place(0,-80);const b2=T.getBiteCount();sim(1); // deja pasar el cooldown
check('mordida al aire no cuenta',T.tryBite()===false);
sim(0.6);check('contador intacto sin persona',T.getBiteCount()===b2);
const diva=T.getNPCs().find(n=>n.kind==='diva');
place(diva.group.position.x+1.2,diva.group.position.z);sim(1);
T.tryBite();sim(0.6);
check('a Diva no se le muerde',T.getBiteCount()===b2&&diva.mode!=='flee');

// morder no rompe la misión activa
T.startMission(T.MISSION_DEFS[0]);
const victim2=people[2];victim2.mode='walk';victim2.idleT=5;victim2.biteCd=0;
place(victim2.group.position.x+1.3,victim2.group.position.z);sim(1);
T.tryBite();sim(0.5);
check('misión sigue activa tras morder',!!T.getMission()&&T.getMission().def.id==='entrega');
place(T.getMission().target.x,T.getMission().target.z);sim(0.2);
place(T.getMission().target.x,T.getMission().target.z);sim(0.2);
check('misión se completa igual',!T.getMission());

// cada zona carga
for(let i=0;i<5;i++){T.loadLevel(i);T.setState('playing');
 check('zona '+(i+1)+' '+T.LEVELS[i].name,
  T.getMarkers().length===6&&T.getBones().length===T.LEVELS[i].bones&&T.getNPCs().length===5,
  T.colliders.length+' colisiones, '+T.getBerryBushes().length+' arbustos');}

// calidad
check('Ultra HD por defecto',T.getQuality()==='ultra');
T.applyQuality('media');check('selector calidad media',T.getQuality()==='media');
T.applyQuality('ultra');
// gráficos realistas: postprocesado, paleta natural, vegetación instanciada
const qU=T.qualitySettings('ultra'),qA=T.qualitySettings('alta'),qM=T.qualitySettings('media');
check('Ultra: post+bloom+sombras 4096',qU.post&&qU.bloom>qA.bloom&&qU.shadow===4096);
check('Media sin post (rendimiento)',qM.post===false&&qM.grass<qU.grass);
check('post con fallback headless (sin GL no rompe)',T.getPost()===null);
T.renderFrame(); // no debe lanzar sin contexto GL
check('renderFrame seguro headless',true);
const sat=c=>{const col=new THREE.Color(c),hsl={};col.getHSL(hsl);return hsl.s;};
check('paleta natural desaturada (no dibujo)',
 T.LEVELS.every(l=>sat(l.sky)<0.45&&l.roofs.every(r=>sat(r)<0.65)),
 'sat cielo='+T.LEVELS.map(l=>sat(l.sky).toFixed(2)).join(','));
check('cielo shader + niebla atmosférica',
 !!T.skyUniforms.topColor.value&&!!T.scene.fog&&T.scene.fog.far<=400);
check('hierba instanciada densa en Ultra',
 !!T.getGrass()&&T.getGrass().isInstancedMesh&&T.getGrass().count===7000,
 T.getGrass()?T.getGrass().count+' briznas':'sin hierba');
T.applyQuality('media');
check('hierba se reduce en Media',T.getGrass().count===1400);
T.applyQuality('ultra');

// modelo Bicho
let meshes=0;T.dog.traverse(o=>{if(o.isMesh)meshes++;});
check('modelo Bicho detallado',meshes>90,meshes+' piezas');
check('4 patas animadas',T.dogParts.legs.length===4);
check('cola segmentada con punta blanca',T.dogParts.tail.length===7);
check('orejas con muelle 2 ejes',T.dogParts.ears.length===2&&
 T.dogParts.ears.every(e=>typeof e.velZ==='number'));
check('ojos con párpado inferior',T.dogParts.eyes.every(e=>!!e.lidLow));
// identidad: parche SOLO en el lado izquierdo de la cabeza (+x local)
let patchLeft=0,patchRight=0;
T.dogParts.head.traverse(o=>{if(o.isMesh&&o.material===T.MAT.patch){
 if(o.position.x>0.02)patchLeft++;else if(o.position.x<-0.02)patchRight++;}});
check('parche marrón solo ojo izquierdo',patchLeft>=5&&patchRight===0,
 patchLeft+' piezas izq, '+patchRight+' dcha');
// patitas delanteras blancas, traseras atigradas
const pawMat=leg=>leg.paw.children[0].material;
check('patitas delanteras blancas',
 pawMat(T.dogParts.legs[0])===T.MAT.white&&pawMat(T.dogParts.legs[1])===T.MAT.white);
check('patas traseras atigradas',
 pawMat(T.dogParts.legs[2])===T.MAT.brindle&&pawMat(T.dogParts.legs[3])===T.MAT.brindle);
check('4 dedos por pata',T.dogParts.legs.every(l=>l.paw.children.length>=13),
 T.dogParts.legs.map(l=>l.paw.children.length).join(','));
// animación suavizada y parpadeo con pico base×2.6
T.P.speed=11;let lidPeak=0;
for(let t=0;t<6;t+=1/60){T.animateDog(1/60);
 lidPeak=Math.max(lidPeak,T.dogParts.eyes[0].lid.scale.y);}
check('velocidad de animación suavizada',T.dogParts.animSpeed>10,
 'animSpeed='+T.dogParts.animSpeed.toFixed(2));
check('parpadeo suave sin pasar de base×2.6',lidPeak>0.014&&lidPeak<=0.014*2.6+1e-9,
 'pico='+lidPeak.toFixed(4));

console.log(failures?('\n'+failures+' FALLOS'):'\nTODO PASS');
process.exit(failures?1:0);
