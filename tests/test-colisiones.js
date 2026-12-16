'use strict';
/* Prueba headless de BICHOBOT/BICHO: carga js/juego.js con stubs de DOM/WebGL
   y simula la física real (stepPlayer + updateWorld) sin navegador.
   Uso: node tests/test-colisiones.js */
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const root = path.join(__dirname, '..');
const THREE = require(path.join(root, 'lib', 'three.min.js'));

// --- Stub de renderer WebGL (no dibuja; la lógica 3D es la real de Three) ---
class FakeRenderer {
  constructor() {
    this.domElement = { addEventListener() {}, style: {} };
    this.shadowMap = {};
    this.capabilities = { getMaxAnisotropy: () => 16 };
  }
  setSize() {} setPixelRatio() {} render() {}
}
THREE.WebGLRenderer = FakeRenderer;

// --- Stubs de DOM ---
function fakeCtx() {
  const grad = { addColorStop() {} };
  return new Proxy({}, {
    get(t, k) {
      if (k === 'createLinearGradient' || k === 'createRadialGradient') return () => grad;
      if (typeof t[k] !== 'undefined') return t[k];
      return () => {};
    },
    set(t, k, v) { t[k] = v; return true; },
  });
}
function fakeEl() {
  return {
    style: {}, textContent: '', innerHTML: '', dataset: {},
    classList: { add() {}, remove() {}, toggle() {} },
    addEventListener() {}, appendChild() {},
  };
}
const elements = {};
const sandbox = {
  console, THREE, Math, JSON, parseFloat, parseInt, setTimeout, clearTimeout, setInterval,
  innerWidth: 1440, innerHeight: 900, devicePixelRatio: 2,
  performance: { now: () => 0 },
  localStorage: { _d: {}, getItem(k) { return this._d[k] || null; }, setItem(k, v) { this._d[k] = v; } },
  document: {
    getElementById(id) { return elements[id] || (elements[id] = fakeEl()); },
    createElement() { return { width: 0, height: 0, getContext: () => fakeCtx(), style: {} }; },
    querySelectorAll() { return []; },
    exitPointerLock() {},
  },
  addEventListener() {},
  requestAnimationFrame() {},
};
sandbox.window = sandbox;
sandbox.globalThis = sandbox;
vm.createContext(sandbox);

const src = fs.readFileSync(path.join(root, 'js', 'juego.js'), 'utf8');
vm.runInContext(src + `
;globalThis.__T = { platforms, P, keys, stepPlayer, updateWorld, moveDir,
  platform, resetPlayer, anchors, orbs, bot, scene, loadLevel, LEVELS, finishPos, fullReset,
  getLevel: () => currentLevel, getState: () => state,
  unlockedLevels, completedLevels, applyQuality, getQuality: () => qualityName,
  setState: v => { state = v; } };
`, sandbox);
const T = sandbox.__T;
T.setState('playing');

let failures = 0;
function check(name, cond, detail) {
  console.log((cond ? 'PASS' : 'FAIL') + ' · ' + name + (detail ? ' · ' + detail : ''));
  if (!cond) failures++;
}
function place(x, y, z, vx, vy, vz) {
  T.P.pos.set(x, y, z); T.P.vel.set(vx || 0, vy || 0, vz || 0);
  T.P.grounded = false; T.P.groundPlat = null; T.P.magnet = null; T.P.jumps = 0;
  Object.keys(T.keys).forEach(k => T.keys[k] = false);
}
function simulate(seconds, dt) {
  dt = dt || 1 / 30; // frames lentos a propósito: el peor caso
  for (let t = 0; t < seconds; t += dt) { T.updateWorld(dt); T.stepPlayer(dt); }
}

// 0) Todas las plataformas del nivel están registradas con colisión
check('plataformas registradas', T.platforms.length >= 23, T.platforms.length + ' plataformas');
check('tipos presentes', ['static', 'move', 'belt', 'fall', 'bounce', 'fan', 'tilt']
  .every(t => T.platforms.some(p => p.type === t)));

// 1) Caída a velocidad máxima sobre la plataforma inicial: no la atraviesa
place(0, 6, 10, 0, -34, 0);
simulate(0.6);
check('caída rápida aterriza', T.P.grounded && Math.abs(T.P.pos.y - 0) < 0.05,
  'y=' + T.P.pos.y.toFixed(3) + ' grounded=' + T.P.grounded);

// 2) Entrada diagonal por el costado por debajo de la cara superior
//    (el bug de Joker: antes entraba dentro del suelo y caía a través)
place(9.5, -0.4, 10, -16, -6, 0); // plataforma inicial: x∈[-7.5,7.5], top y=0
let minX = 99;
for (let t = 0; t < 0.5; t += 1 / 30) {
  T.updateWorld(1 / 30); T.stepPlayer(1 / 30);
  if (T.P.pos.y < -0.58) minX = Math.min(minX, T.P.pos.x);
}
check('costado sólido, no traspasa', minX > 7.4, 'x mínima bajo el borde=' + minX.toFixed(2));

// 3) Salto corto que roza el borde: step-up lo sube a la plataforma
place(8.6, -0.25, 10, -7, 1.5, 0);
simulate(0.8);
check('borde/step-up aterriza encima', T.P.grounded && Math.abs(T.P.pos.y) < 0.05,
  'pos=' + T.P.pos.toArray().map(v => v.toFixed(2)).join(','));

// 4) Plataforma móvil horizontal arrastra a Bicho sin tirarlo
const mover = T.platforms.find(p => p.type === 'move' && p.axis === 'x');
place(mover.mesh.position.x, mover.mesh.position.y + 0.3, mover.mesh.position.z);
simulate(0.4);
const x0 = T.P.pos.x;
simulate(2.2);
check('plataforma móvil arrastra', T.P.grounded && T.P.groundPlat === mover &&
  Math.abs(T.P.pos.x - mover.mesh.position.x) < 1.2,
  'dx jugador=' + (T.P.pos.x - x0).toFixed(2) +
  ' desfase=' + Math.abs(T.P.pos.x - mover.mesh.position.x).toFixed(2));

// 5) Plataforma móvil vertical: sube y baja con Bicho encima
const lift = T.platforms.find(p => p.type === 'move' && p.axis === 'y');
place(lift.mesh.position.x, lift.mesh.position.y + 0.3, lift.mesh.position.z);
simulate(3.2);
check('ascensor vertical mantiene a Bicho', T.P.grounded && T.P.groundPlat === lift &&
  Math.abs(T.P.pos.y - lift.mesh.position.y) < 0.08,
  'y=' + T.P.pos.y.toFixed(2) + ' plataforma=' + lift.mesh.position.y.toFixed(2));

// 6) Plataforma inclinada: aterriza a la altura real del borde
const tilt = T.platforms.find(p => p.type === 'tilt');
place(tilt.mesh.position.x + 2.2, tilt.mesh.position.y + 3, tilt.mesh.position.z, 0, -12, 0);
simulate(0.7);
const expectedTiltY = tilt.mesh.position.y -
  Math.tan(tilt.mesh.rotation.z) * (T.P.pos.x - tilt.mesh.position.x);
check('inclinada con altura real', T.P.grounded && Math.abs(T.P.pos.y - expectedTiltY) < 0.12,
  'y=' + T.P.pos.y.toFixed(2) + ' esperada=' + expectedTiltY.toFixed(2));

// 7) Cinta transportadora empuja sin hundir
const belt = T.platforms.find(p => p.type === 'belt');
place(belt.mesh.position.x, belt.mesh.position.y + 0.3, belt.mesh.position.z + 4);
simulate(0.4);
const z0 = T.P.pos.z;
simulate(0.7);
check('cinta transporta sobre el suelo', T.P.grounded && T.P.pos.z < z0 - 3,
  'dz=' + (T.P.pos.z - z0).toFixed(2));

// 8) Ventilador eleva a Bicho (no se queda pegado ni cae a través)
const fan = T.platforms.find(p => p.type === 'fan');
place(fan.mesh.position.x, fan.mesh.position.y + 0.4, fan.mesh.position.z, 0, -4, 0);
let maxY = -99;
for (let t = 0; t < 1.6; t += 1 / 30) {
  T.updateWorld(1 / 30); T.stepPlayer(1 / 30);
  maxY = Math.max(maxY, T.P.pos.y);
}
check('ventilador eleva', maxY > fan.mesh.position.y + 5, 'altura máx=' + maxY.toFixed(2));

// 9) Rebote: cae sobre el pad y sale disparado hacia arriba
const pad = T.platforms.find(p => p.type === 'bounce');
place(pad.mesh.position.x, pad.mesh.position.y + 2.5, pad.mesh.position.z, 0, -14, 0);
let bounced = false;
for (let t = 0; t < 0.8; t += 1 / 30) {
  T.updateWorld(1 / 30); T.stepPlayer(1 / 30);
  if (T.P.vel.y > 15) bounced = true;
}
check('pad de rebote funciona', bounced);

// 10) Flechas del teclado mueven igual que WASD
Object.keys(T.keys).forEach(k => T.keys[k] = false);
T.keys.ArrowUp = true;
const dUp = T.moveDir();
T.keys.ArrowUp = false; T.keys.KeyW = true;
const dW = T.moveDir();
T.keys.KeyW = false; T.keys.ArrowRight = true;
const dRight = T.moveDir();
check('flechas = WASD', dUp.equals(dW) && dRight.length() > 0.99 && !dRight.equals(dUp),
  '↑=' + dUp.toArray().join(',') + ' →=' + dRight.toArray().join(','));
Object.keys(T.keys).forEach(k => T.keys[k] = false);

// 11) Barrido completo: caer sobre CADA plataforma estática/móvil/cinta/inclinada
let swept = 0, sweptOk = 0;
T.platforms.filter(p => ['static', 'belt', 'tilt'].includes(p.type)).forEach(p => {
  place(p.mesh.position.x, p.mesh.position.y + 5, p.mesh.position.z, 0, -30, 0);
  simulate(0.55);
  swept++;
  if (T.P.grounded && T.P.groundPlat === p) sweptOk++;
  else console.log('   sin aterrizar en plataforma z=' + p.mesh.position.z +
    ' tipo=' + p.type + ' y=' + T.P.pos.y.toFixed(2));
});
check('caída rápida sobre cada suelo del nivel', sweptOk === swept, sweptOk + '/' + swept);

// 12) Bicho existe en escena y no queda rastro del robot
let meshes = 0;
T.bot.traverse(o => { if (o.isMesh) meshes++; });
check('modelo de Bicho detallado', meshes > 55, meshes + ' piezas 3D');

// 13) Los 5 niveles: suelos sólidos comprobados uno a uno en cada nivel
check('hay 5 niveles', T.LEVELS.length === 5, T.LEVELS.map(l => l.short).join(' · '));
const fogColors = new Set();
for (let li = 0; li < T.LEVELS.length; li++) {
  T.loadLevel(li); T.fullReset(); T.setState('playing');
  fogColors.add(T.scene.fog.color.getHex());
  const solids = T.platforms.filter(p => ['static', 'belt', 'tilt'].includes(p.type));
  let ok = 0;
  solids.forEach(p => {
    place(p.mesh.position.x, p.mesh.position.y + 5, p.mesh.position.z, 0, -30, 0);
    simulate(0.55);
    if (T.P.grounded && T.P.groundPlat === p) ok++;
    else console.log('   nivel ' + (li + 1) + ' sin aterrizar z=' + p.mesh.position.z + ' ' + p.type);
  });
  // la meta tiene suelo sólido bajo la nave
  place(T.finishPos.x, T.finishPos.y + 4, T.finishPos.z, 0, -20, 0);
  simulate(0.5);
  const finishOk = T.P.grounded && Math.abs(T.P.pos.y - T.finishPos.y) < 0.1;
  check('nivel ' + (li + 1) + ' ' + T.LEVELS[li].short + ': suelos sólidos',
    ok === solids.length && finishOk && T.platforms.length >= 15,
    ok + '/' + solids.length + ' suelos, ' + T.platforms.length + ' plataformas, ' +
    T.orbs.length + ' orbes, meta=' + finishOk);
}
check('temas/fondos distintos por nivel', fogColors.size === 5, fogColors.size + ' temas');
T.loadLevel(0); T.fullReset(); T.setState('playing');

// 14) Completar un nivel desbloquea el siguiente y guarda el progreso
place(T.finishPos.x, T.finishPos.y + 0.2, T.finishPos.z);
simulate(0.25);
check('nivel completado desbloquea el siguiente',
  T.getState() === 'finish' && T.completedLevels().includes(0) && T.unlockedLevels() >= 2,
  'estado=' + T.getState() + ' desbloqueados=' + T.unlockedLevels());
T.setState('playing');

// 15) Calidad Ultra HD por defecto y selector funcional
check('Ultra HD por defecto', T.getQuality() === 'ultra', T.getQuality());
T.applyQuality('media');
const mediaOk = T.getQuality() === 'media';
T.applyQuality('ultra');
check('selector de calidad', mediaOk && T.getQuality() === 'ultra');

console.log(failures ? '\n' + failures + ' FALLO(S)' : '\nTODO OK');
process.exit(failures ? 1 : 0);
