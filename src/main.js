import * as THREE from 'three';
import * as C from './config.js';

const canvas = document.getElementById('c');
const toastEl = document.getElementById('toast');
const shopEl = document.getElementById('shop');
const shopList = document.getElementById('shop-list');
const buildBar = document.getElementById('build-bar');
const buildTools = document.getElementById('build-tools');
const netChip = document.getElementById('net-chip');
const coinVal = document.getElementById('coin-val');
const plotChip = document.getElementById('plot-chip');
const whereChip = document.getElementById('where-chip');
const rideBtn = document.getElementById('btn-ride');
const buildBtn = document.getElementById('btn-build');
const helpEl = document.getElementById('help');

helpEl.classList.remove('hidden');
helpEl.innerHTML = 'WASD เดิน / walk · เมาส์มอง / look · Space กระโดด · Q ตีลังกา / Flip · F ขึ้นรถไฟ · B สร้าง · E ร้านค้า<br>Your train waits on your plot — ride yours or a neighbour’s. Shop has Tracks and อัปเกรด / Upgrades.';

function toast(msg, ms = 2200) {
  toastEl.textContent = msg;
  toastEl.classList.add('show');
  clearTimeout(toast._t);
  toast._t = setTimeout(() => toastEl.classList.remove('show'), ms);
}

function uid() {
  let id = localStorage.getItem('may-train-id');
  if (!id) {
    id = 'p-' + Math.random().toString(36).slice(2) + Date.now().toString(36);
    localStorage.setItem('may-train-id', id);
  }
  return id;
}

const ME = { id: uid(), name: localStorage.getItem('may-train-name') || '' };

const state = {
  mode: 'offline',
  coins: C.START_COINS,
  earned: 0,
  unlocks: C.defaultUnlocks(),
  upgrades: C.defaultUpgrades(),
  speedTier: 0,
  shopTab: 'tracks',
  autoAcc: 0,
  plot: null, // [px,pz]
  plots: {}, // key -> {owner, name, kind, tiles, color}
  players: {}, // id -> {name, x,y,z, ry, sitting, color, plot, upgrades}
  trains: [],
  riding: null, // train id
  build: false,
  piece: 'straight',
  ghostRot: 0,
  shop: false,
  pos: new THREE.Vector3(0, 1.1, 0),
  velY: 0,
  grounded: true,
  yaw: 0,
  pitch: -0.15,
  keys: {},
  joy: { x: 0, y: 0, active: false },
  nearTrain: null,
  lastEarn: 0,
  lastBonus: '',
  snapCam: false,
  cam360: true,
  flip: null,
  cine: null,
};

function loadCam360() {
  try {
    const v = localStorage.getItem('may-train-cam360');
    if (v === '0' || v === 'false') return false;
  } catch (e) {}
  return true;
}
function setCam360(on) {
  state.cam360 = !!on;
  try { localStorage.setItem('may-train-cam360', state.cam360 ? '1' : '0'); } catch (e) {}
  const btn = document.getElementById('cam360-toggle');
  if (btn) {
    btn.classList.toggle('on', state.cam360);
    btn.textContent = state.cam360 ? 'เปิด / On' : 'ปิด / Off';
  }
  if (!state.cam360 && state.cine) beginCamReturn();
}
state.cam360 = loadCam360();

function upgradesFor(owner, plot) {
  if (owner === ME.id) return state.upgrades;
  if (owner && state.players[owner] && state.players[owner].upgrades) {
    return C.migrateUpgrades(state.players[owner]);
  }
  if (plot && plot.upgrades) return C.migrateUpgrades({ upgrades: plot.upgrades });
  if (owner && String(owner).startsWith('npc-')) {
    const i = parseInt(String(owner).slice(4), 10) || 0;
    return C.npcUpgrades(i);
  }
  return C.defaultUpgrades();
}

function tilePayout(tr, point) {
  const ownerUp = upgradesFor(tr.owner, state.plots[tr.plot]);
  const riderUp = state.upgrades;
  const skin = C.SKINS[ownerUp.skin] || C.SKINS.steam;
  let n = C.EARN_PER_TILE + (C.CARS_EXTRA[ownerUp.cars] || 0);
  if (point.type === 'gold') n += C.BONUS.gold || 0;
  if (point.type === 'neon') n += C.BONUS.neon || 0;
  if (point.type === 'station') {
    const pk = C.plotKey(point.px, point.pz);
    const plot = state.plots[pk];
    const staUp = upgradesFor(plot && plot.owner, plot);
    n += C.STATION_BONUS[staUp.station] || 0;
  }
  if (point.type === 'loop' || point.type === 'corkscrew' || point.type === 'drop') n += C.BONUS[point.type] || 0;
  return Math.max(1, Math.round(n * (C.EARN_MUL[riderUp.earn] || 1) * (1 + (skin.bonus || 0))));
}

// ---------- three ----------
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = false;
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x7ec8ff);
scene.fog = new THREE.Fog(0x7ec8ff, 40, 160);
const camera = new THREE.PerspectiveCamera(60, innerWidth / innerHeight, 0.1, 220);
const camRig = { yaw: 0, pitch: -0.2 };

scene.add(new THREE.HemisphereLight(0xeaf6ff, 0x4d7a3a, 1.15));
const sun = new THREE.DirectionalLight(0xfff4d2, 1.1);
sun.position.set(40, 80, 20);
scene.add(sun);
scene.add(new THREE.AmbientLight(0xffffff, 0.25));

const worldGroup = new THREE.Group();
scene.add(worldGroup);
const trackGroup = new THREE.Group();
scene.add(trackGroup);
const avatarGroup = new THREE.Group();
scene.add(avatarGroup);
const fxGroup = new THREE.Group();
scene.add(fxGroup);

const mats = {
  grass: new THREE.MeshLambertMaterial({ color: 0x5dbb46 }),
  grass2: new THREE.MeshLambertMaterial({ color: 0x4ea83c }),
  dirt: new THREE.MeshLambertMaterial({ color: 0xc2a36b }),
  water: new THREE.MeshLambertMaterial({ color: 0x2ea0e8, transparent: true, opacity: 0.78 }),
  rail: new THREE.MeshLambertMaterial({ color: 0x3a3a3a }),
  tie: new THREE.MeshLambertMaterial({ color: 0x6b3e1d }),
  wood: new THREE.MeshLambertMaterial({ color: 0x9a6a33 }),
  pontoon: new THREE.MeshLambertMaterial({ color: 0xd2a15a }),
  float: new THREE.MeshLambertMaterial({ color: 0xc45c2d }),
  ghost: new THREE.MeshLambertMaterial({ color: 0x9be7ff, transparent: true, opacity: 0.35, depthWrite: false }),
  station: new THREE.MeshLambertMaterial({ color: 0xe8e0d0 }),
  red: new THREE.MeshLambertMaterial({ color: 0xe23c3c }),
  yellow: new THREE.MeshLambertMaterial({ color: 0xffd34e }),
  blue: new THREE.MeshLambertMaterial({ color: 0x3d7eff }),
  black: new THREE.MeshLambertMaterial({ color: 0x222222 }),
  sign: new THREE.MeshLambertMaterial({ color: 0xf4efe4 }),
  border: new THREE.MeshLambertMaterial({ color: 0xfff1a8 }),
  loop: new THREE.MeshLambertMaterial({ color: 0xcc2244 }),
  cork: new THREE.MeshLambertMaterial({ color: 0x8e2de2 }),
  drop: new THREE.MeshLambertMaterial({ color: 0xff7a18 }),
  highspeed: new THREE.MeshLambertMaterial({ color: 0xd8e4f2 }),
  highTie: new THREE.MeshLambertMaterial({ color: 0x8b96a8 }),
  elevated: new THREE.MeshLambertMaterial({ color: 0x4a5d78 }),
  pillar: new THREE.MeshLambertMaterial({ color: 0x8a9098 }),
  gold: new THREE.MeshLambertMaterial({ color: 0xe6b800 }),
  goldTie: new THREE.MeshLambertMaterial({ color: 0xb8860b }),
  booster: new THREE.MeshLambertMaterial({ color: 0xff4a14 }),
  boostDeco: new THREE.MeshLambertMaterial({ color: 0xffee55 }),
  neon: new THREE.MeshBasicMaterial({ color: 0xff3dff }),
};

const groundState = { inst: {}, tiles: [], grid: null, ghost: null, ghostMat: null };

function originShift() {
  return (C.GRID / 2) * (C.PLOT + C.GAP) * C.TILE;
}

function groundColor(tile, mine) {
  if (tile.kind === 'water') return mine ? 0x5cc8f5 : 0x2ea0e8;
  if (!tile.inP) return ((tile.gx + tile.gz) & 1) ? 0x6d7178 : 0x5a5e66;
  if (mine) return ((tile.tx + tile.tz) & 1) ? 0x8edc5a : 0xb6f06a;
  return ((tile.tx + tile.tz) & 1) ? 0x6b9a55 : 0x7eac66;
}

function makeGround() {
  const geo = new THREE.BoxGeometry(C.TILE * 0.98, 0.28, C.TILE * 0.98);
  const kinds = ['grass', 'grass2', 'dirt', 'water'];
  const inst = {};
  const counts = { grass: 0, grass2: 0, dirt: 0, water: 0 };
  const tiles = [];
  const stride = C.PLOT + C.GAP;
  const min = -1, max = C.GRID * stride;
  for (let gx = min; gx < max; gx++) {
    for (let gz = min; gz < max; gz++) {
      const px = Math.floor(gx / stride), pz = Math.floor(gz / stride);
      const tx = gx - px * stride, tz = gz - pz * stride;
      const inP = px >= 0 && pz >= 0 && px < C.GRID && pz >= 0 && pz < C.GRID && tx >= 0 && tz >= 0 && tz < C.PLOT && tx < C.PLOT;
      let kind = 'dirt';
      if (inP) kind = C.isWaterTile(tx, tz) ? 'water' : ((tx + tz) % 2 ? 'grass2' : 'grass');
      counts[kind]++;
      tiles.push({ gx, gz, px, pz, tx, tz, inP, kind, y: kind === 'water' ? -0.22 : 0, idx: 0 });
    }
  }
  const dummy = new THREE.Object3D();
  const color = new THREE.Color();
  for (const k of kinds) {
    const mat = mats[k].clone();
    inst[k] = new THREE.InstancedMesh(geo, mat, Math.max(1, counts[k]));
    inst[k].instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(Math.max(1, counts[k]) * 3), 3);
  }
  const idx = { grass: 0, grass2: 0, dirt: 0, water: 0 };
  const shift = originShift();
  const mineKey = state.plot ? C.plotKey(state.plot[0], state.plot[1]) : '';
  for (const tile of tiles) {
    const i = idx[tile.kind]++;
    tile.idx = i;
    dummy.position.set(tile.gx * C.TILE + C.TILE / 2 - shift, tile.y - 0.14, tile.gz * C.TILE + C.TILE / 2 - shift);
    dummy.scale.set(1, tile.kind === 'water' ? 0.5 : 1, 1);
    dummy.updateMatrix();
    inst[tile.kind].setMatrixAt(i, dummy.matrix);
    const mine = tile.inP && mineKey === C.plotKey(tile.px, tile.pz);
    color.setHex(groundColor(tile, mine));
    inst[tile.kind].setColorAt(i, color);
  }
  for (const k of kinds) {
    inst[k].count = idx[k];
    inst[k].frustumCulled = false;
    if (inst[k].instanceColor) inst[k].instanceColor.needsUpdate = true;
    worldGroup.add(inst[k]);
  }
  groundState.inst = inst;
  groundState.tiles = tiles;

  const ghostMat = new THREE.MeshBasicMaterial({ color: 0x7cff6a, transparent: true, opacity: 0.45, depthWrite: false });
  const ghost = new THREE.Mesh(new THREE.BoxGeometry(C.TILE * 0.92, 0.1, C.TILE * 0.92), ghostMat);
  ghost.visible = false;
  ghost.position.y = 0.2;
  ghost.frustumCulled = false;
  scene.add(ghost);
  groundState.ghost = ghost;
  groundState.ghostMat = ghostMat;
}

function retintGround() {
  if (!groundState.inst || !groundState.tiles.length) return;
  const color = new THREE.Color();
  const mineKey = state.plot ? C.plotKey(state.plot[0], state.plot[1]) : '';
  for (const tile of groundState.tiles) {
    const mine = tile.inP && mineKey === C.plotKey(tile.px, tile.pz);
    color.setHex(groundColor(tile, mine));
    groundState.inst[tile.kind].setColorAt(tile.idx, color);
  }
  for (const k of Object.keys(groundState.inst)) {
    if (groundState.inst[k].instanceColor) groundState.inst[k].instanceColor.needsUpdate = true;
  }
}

function rebuildBuildGrid() {
  if (groundState.grid) {
    scene.remove(groundState.grid);
    groundState.grid.geometry && groundState.grid.geometry.dispose();
    groundState.grid = null;
  }
  if (!state.plot) return;
  const [px, pz] = state.plot;
  const o = C.plotOrigin(px, pz);
  const w = C.PLOT * C.TILE;
  const pts = [];
  for (let i = 0; i <= C.PLOT; i++) {
    const a = i * C.TILE;
    pts.push(o.x, 0.14, o.z + a, o.x + w, 0.14, o.z + a);
    pts.push(o.x + a, 0.14, o.z, o.x + a, 0.14, o.z + w);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
  const grid = new THREE.LineSegments(geo, new THREE.LineBasicMaterial({ color: 0xfff4a0, transparent: true, opacity: 0.45 }));
  grid.frustumCulled = false;
  grid.visible = !!state.build;
  grid.name = 'build-grid';
  scene.add(grid);
  groundState.grid = grid;
}

function setGhostAt(rec, ok) {
  const g = groundState.ghost;
  if (!g) return;
  if (!rec || !rec.inPlot) { g.visible = false; return; }
  const c = C.tileWorld(rec.px, rec.pz, rec.tx, rec.tz);
  g.position.set(c.x, 0.22, c.z);
  groundState.ghostMat.color.setHex(ok ? 0x7cff6a : 0xff4a3a);
  groundState.ghostMat.opacity = ok ? 0.48 : 0.4;
  g.visible = true;
}

function spawnOnOwnPlot(force) {
  if (!state.plot) return;
  const o = C.tileWorld(state.plot[0], state.plot[1], 11, 7);
  const tx = o.x, tz = o.z + 2;
  const dx = state.pos.x - tx, dz = state.pos.z - tz;
  const limit = C.PLOT * C.TILE * 0.45;
  if (force || (dx * dx + dz * dz) > limit * limit) {
    state.pos.set(tx, 1.1, tz);
    state.velY = 0;
    state.snapCam = true;
  }
}

function addBordersAndSigns() {
  const existing = worldGroup.getObjectByName('borders');
  if (existing) worldGroup.remove(existing);
  const g = new THREE.Group();
  g.name = 'borders';
  const posts = [];
  const rails = [];
  const dummy = new THREE.Object3D();
  const color = new THREE.Color();
  for (let px = 0; px < C.GRID; px++) {
    for (let pz = 0; pz < C.GRID; pz++) {
      const o = C.plotOrigin(px, pz);
      const w = C.PLOT * C.TILE;
      const mine = !!(state.plot && state.plot[0] === px && state.plot[1] === pz);
      const hex = mine ? 0xffe14a : 0xd2c7a8;
      const hPost = mine ? 1.05 : 0.8;
      const yRail1 = mine ? 0.4 : 0.32;
      const yRail2 = mine ? 0.78 : 0.6;
      // posts along each edge (skip duplicate end on east/south)
      for (let i = 0; i <= C.PLOT; i++) {
        const a = i * C.TILE;
        posts.push({ x: o.x, z: o.z + a, y: hPost / 2, h: hPost, hex });
        posts.push({ x: o.x + w, z: o.z + a, y: hPost / 2, h: hPost, hex });
        if (i < C.PLOT) {
          posts.push({ x: o.x + a, z: o.z, y: hPost / 2, h: hPost, hex });
          posts.push({ x: o.x + a, z: o.z + w, y: hPost / 2, h: hPost, hex });
        }
      }
      const addRail = (x, z, rotY, len) => {
        rails.push({ x, z, y: yRail1, rotY, len, hex });
        rails.push({ x, z, y: yRail2, rotY, len, hex });
      };
      addRail(o.x, o.z + w / 2, Math.PI / 2, w);
      addRail(o.x + w, o.z + w / 2, Math.PI / 2, w);
      addRail(o.x + w / 2, o.z, 0, w);
      addRail(o.x + w / 2, o.z + w, 0, w);

      const plot = state.plots[C.plotKey(px, pz)];
      const label = (plot && plot.name) || 'ว่าง / Empty';
      const sign = makeSign(label, mine);
      sign.position.set(o.x + w / 2, 0, o.z - 0.35);
      g.add(sign);
    }
  }
  const postMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(0.2, 1, 0.2), new THREE.MeshLambertMaterial({ color: 0xffffff }), posts.length);
  for (let i = 0; i < posts.length; i++) {
    const p = posts[i];
    dummy.position.set(p.x, p.y, p.z);
    dummy.scale.set(1, p.h, 1);
    dummy.rotation.set(0, 0, 0);
    dummy.updateMatrix();
    postMesh.setMatrixAt(i, dummy.matrix);
    postMesh.setColorAt(i, color.setHex(p.hex));
  }
  postMesh.frustumCulled = false;
  if (postMesh.instanceColor) postMesh.instanceColor.needsUpdate = true;
  g.add(postMesh);

  const railMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 0.12, 0.12), new THREE.MeshLambertMaterial({ color: 0xffffff }), rails.length);
  for (let i = 0; i < rails.length; i++) {
    const r = rails[i];
    dummy.position.set(r.x, r.y, r.z);
    dummy.scale.set(r.len, 1, 1);
    dummy.rotation.set(0, r.rotY, 0);
    dummy.updateMatrix();
    railMesh.setMatrixAt(i, dummy.matrix);
    railMesh.setColorAt(i, color.setHex(r.hex));
  }
  railMesh.frustumCulled = false;
  if (railMesh.instanceColor) railMesh.instanceColor.needsUpdate = true;
  g.add(railMesh);

  worldGroup.add(g);
  rebuildBuildGrid();
}

function makeSign(text, mine) {
  const g = new THREE.Group();
  const pole = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.4, 0.12), mats.wood);
  pole.position.y = 0.7;
  g.add(pole);
  const board = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.7, 0.08), mine ? mats.yellow : mats.sign);
  board.position.y = 1.45;
  g.add(board);
  const cv = document.createElement('canvas');
  cv.width = 256; cv.height = 64;
  const ctx = cv.getContext('2d');
  ctx.fillStyle = mine ? '#ffd34e' : '#f4efe4';
  ctx.fillRect(0, 0, 256, 64);
  ctx.fillStyle = '#222';
  ctx.font = 'bold 22px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text.slice(0, 22), 128, 32);
  const tex = new THREE.CanvasTexture(cv);
  const sp = new THREE.Mesh(new THREE.PlaneGeometry(2.3, 0.58), new THREE.MeshBasicMaterial({ map: tex }));
  sp.position.set(0, 1.45, 0.05);
  g.add(sp);
  return g;
}

function railMat(type) {
  if (type === 'loop') return mats.loop;
  if (type === 'corkscrew') return mats.cork;
  if (type === 'drop') return mats.drop;
  if (type === 'water') return mats.pontoon;
  if (type === 'invisible') return mats.ghost;
  if (type === 'highspeed') return mats.highspeed;
  if (type === 'elevated') return mats.elevated;
  if (type === 'gold') return mats.gold;
  if (type === 'booster') return mats.booster;
  if (type === 'neon') {
    const m = mats.neon.clone();
    m.userData.neon = true;
    return m;
  }
  return mats.rail;
}

function addTrackPiece(px, pz, tx, tz, tile) {
  const { type, rot } = tile;
  if (C.isDeco(type)) return addDeco(px, pz, tx, tz, type, rot);
  const path = C.worldPath(px, pz, tx, tz, type, rot);
  const g = new THREE.Group();
  g.userData = { px, pz, tx, tz, type, rot, path };
  const hideRails = type === 'invisible' && !(state.build && state.plot && state.plot[0] === px && state.plot[1] === pz);
  if (!hideRails) {
    // ties / pontoons along path
    const step = Math.max(1, Math.floor(path.length / 6));
    for (let i = 0; i < path.length - 1; i += step) {
      const a = path[i], b = path[Math.min(i + 1, path.length - 1)];
      const mid = new THREE.Vector3((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
      if (type === 'water') {
        const plank = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.1, 0.55), mats.pontoon);
        plank.position.copy(mid);
        plank.position.y -= 0.12;
        plank.lookAt(b.x, b.y, b.z);
        g.add(plank);
        const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.4, 8), mats.float);
        barrel.rotation.z = Math.PI / 2;
        barrel.position.copy(mid);
        barrel.position.y -= 0.28;
        g.add(barrel);
      }
      if (type !== 'invisible' && type !== 'water') {
        const tieMat = type === 'highspeed' ? mats.highTie : type === 'gold' ? mats.goldTie : type === 'booster' ? mats.booster : type === 'elevated' ? mats.elevated : type === 'neon' ? railMat('neon') : mats.tie;
        const tie = new THREE.Mesh(new THREE.BoxGeometry(type === 'highspeed' ? 1.2 : 1.05, type === 'highspeed' ? 0.12 : 0.08, type === 'highspeed' ? 0.9 : 0.18), tieMat);
        tie.position.copy(mid);
        tie.lookAt(b.x, mid.y, b.z);
        g.add(tie);
        if (type === 'elevated') {
          const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.12, Math.max(0.4, mid.y), 6), mats.pillar);
          pillar.position.set(mid.x, mid.y / 2, mid.z);
          g.add(pillar);
        }
        if (type === 'booster') {
          const arrow = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.28, 4), mats.boostDeco);
          arrow.position.copy(mid);
          arrow.position.y += 0.18;
          arrow.quaternion.copy(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(b.x - a.x, 0, b.z - a.z).normalize() || new THREE.Vector3(0, 0, 1)));
          g.add(arrow);
        }
      }
    }
    // rail tubes along path
    for (const side of [-0.22, 0.22]) {
      for (let i = 0; i < path.length - 1; i++) {
        const a = path[i], b = path[i + 1];
        const len = Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z);
        if (len < 0.01) continue;
        const mesh = new THREE.Mesh(new THREE.CylinderGeometry(type === 'invisible' ? 0.03 : 0.045, type === 'invisible' ? 0.03 : 0.045, len, 6), railMat(type));
        mesh.position.set((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
        mesh.quaternion.set(a.q.x, a.q.y, a.q.z, a.q.w);
        // cylinder default along Y, path along forward; offset sideways in local X
        const q = mesh.quaternion.clone();
        const right = new THREE.Vector3(1, 0, 0).applyQuaternion(q);
        mesh.position.addScaledVector(right, side);
        const up = new THREE.Vector3(0, 1, 0).applyQuaternion(q);
        const fw = new THREE.Vector3(0, 0, 1).applyQuaternion(q);
        mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(b.x - a.x, b.y - a.y, b.z - a.z).normalize());
        g.add(mesh);
      }
    }
  } else {
    // still add empty group for selection
  }
  if (type === 'station') {
    const c = C.tileWorld(px, pz, tx, tz);
    const plat = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.35, 1.1), mats.station);
    plat.position.set(c.x + (rot % 2 ? 0 : 1.1), 0.22, c.z + (rot % 2 ? 1.1 : 0));
    g.add(plat);
    const roof = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.08, 1.2), mats.red);
    roof.position.copy(plat.position);
    roof.position.y = 1.2;
    g.add(roof);
    const pole = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1, 0.1), mats.wood);
    pole.position.copy(plat.position);
    pole.position.y = 0.7;
    g.add(pole);
  }
  if (type === 'loop' || type === 'corkscrew' || type === 'drop') {
    const c = C.tileWorld(px, pz, tx, tz);
    const flag = new THREE.Mesh(new THREE.ConeGeometry(0.15, 0.4, 8), railMat(type));
    flag.position.set(c.x, 1.2, c.z);
    g.add(flag);
  }
  trackGroup.add(g);
  return g;
}

function addDeco(px, pz, tx, tz, type, rot) {
  const c = C.tileWorld(px, pz, tx, tz);
  const g = new THREE.Group();
  g.userData = { px, pz, tx, tz, type, rot };
  g.position.set(c.x, 0, c.z);
  g.rotation.y = rot * Math.PI / 2;
  if (type === 'deco_tree') {
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.18, 0.9, 6), mats.wood);
    trunk.position.y = 0.45;
    const leaves = new THREE.Mesh(new THREE.SphereGeometry(0.55, 8, 6), new THREE.MeshLambertMaterial({ color: 0x2f9e3a }));
    leaves.position.y = 1.1;
    g.add(trunk, leaves);
  } else if (type === 'deco_lamp') {
    const p = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 1.3, 6), mats.black);
    p.position.y = 0.65;
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 6), mats.yellow);
    bulb.position.y = 1.35;
    g.add(p, bulb);
  } else {
    const b = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.16, 0.3), mats.wood);
    b.position.y = 0.35;
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.3, 0.08), mats.wood);
    const l1 = leg.clone(); l1.position.set(-0.3, 0.15, 0);
    const l2 = leg.clone(); l2.position.set(0.3, 0.15, 0);
    g.add(b, l1, l2);
  }
  trackGroup.add(g);
}

function rebuildTracks() {
  while (trackGroup.children.length) trackGroup.remove(trackGroup.children[0]);
  for (const [key, plot] of Object.entries(state.plots || {})) {
    if (!plot || !plot.tiles) continue;
    const [px, pz] = key.split(',').map(Number);
    for (const [tk, tile] of Object.entries(plot.tiles || {})) {
      const [tx, tz] = tk.split(',').map(Number);
      addTrackPiece(px, pz, tx, tz, tile);
    }
  }
}

function makeAvatar(color, name) {
  const g = new THREE.Group();
  const skin = new THREE.MeshLambertMaterial({ color });
  const dark = new THREE.MeshLambertMaterial({ color: 0x222222 });
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.6, 0.28), skin);
  torso.position.y = 1.05;
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.38, 0.38), new THREE.MeshLambertMaterial({ color: 0xf0d0b0 }));
  head.position.y = 1.55;
  const legL = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.5, 0.22), dark);
  const legR = legL.clone();
  legL.position.set(-0.13, 0.45, 0);
  legR.position.set(0.13, 0.45, 0);
  const armL = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.5, 0.16), skin);
  const armR = armL.clone();
  armL.position.set(-0.36, 1.05, 0);
  armR.position.set(0.36, 1.05, 0);
  g.add(torso, head, legL, legR, armL, armR);
  const cv = document.createElement('canvas');
  cv.width = 256; cv.height = 64;
  const ctx = cv.getContext('2d');
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  ctx.fillRect(0, 8, 256, 48);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 24px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText((name || '???').slice(0, 18), 128, 32);
  const tex = new THREE.CanvasTexture(cv);
  const tag = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true }));
  tag.scale.set(1.6, 0.4, 1);
  tag.position.y = 2.05;
  g.add(tag);
  g.userData.tag = tag;
  return g;
}

const myAvatar = makeAvatar(C.colorFromId(ME.id), ME.name || 'You');
avatarGroup.add(myAvatar);
const otherAvatars = new Map();

function makeWheels(g, z0 = 0.4, z1 = -0.4, w = 0.4) {
  const w1 = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.14, 10), mats.black);
  w1.rotation.z = Math.PI / 2;
  const w2 = w1.clone(), w3 = w1.clone(), w4 = w1.clone();
  w1.position.set(-w, 0, z0); w2.position.set(w, 0, z0);
  w3.position.set(-w, 0, z1); w4.position.set(w, 0, z1);
  g.add(w1, w2, w3, w4);
}

function makeTrainMesh(color = 0xe23c3c, skin = 'steam', cars = 0) {
  const g = new THREE.Group();
  const bodyCol = skin === 'diesel' ? 0x3d4a38 : skin === 'electric' ? 0x2a6ad6 : skin === 'bullet' ? 0xe8f4ff : color;
  const accent = skin === 'diesel' ? 0x222222 : skin === 'electric' ? 0xf4f7ff : skin === 'bullet' ? 0x2aa7e0 : 0xfff7c8;
  if (skin === 'bullet') {
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.46, 1.5), new THREE.MeshLambertMaterial({ color: bodyCol }));
    body.position.y = 0.16;
    const nose = new THREE.Mesh(new THREE.ConeGeometry(0.31, 0.85, 8), new THREE.MeshLambertMaterial({ color: bodyCol }));
    nose.rotation.x = Math.PI / 2;
    nose.position.set(0, 0.16, 1.05);
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.64, 0.08, 1.4), new THREE.MeshLambertMaterial({ color: accent }));
    stripe.position.set(0, 0.28, 0.05);
    g.add(body, nose, stripe);
    makeWheels(g, 0.45, -0.45, 0.36);
  } else if (skin === 'electric') {
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.52, 1.5), new THREE.MeshLambertMaterial({ color: bodyCol }));
    body.position.y = 0.18;
    const roof = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.08, 1.2), new THREE.MeshLambertMaterial({ color: accent }));
    roof.position.set(0, 0.48, -0.05);
    const pan = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.35, 0.08), mats.black);
    pan.position.set(0, 0.72, 0);
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, 0.55), mats.black);
    arm.position.set(0, 0.9, 0.1);
    g.add(body, roof, pan, arm);
    makeWheels(g, 0.45, -0.45, 0.4);
  } else if (skin === 'diesel') {
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.74, 0.55, 1.6), new THREE.MeshLambertMaterial({ color: bodyCol }));
    body.position.y = 0.2;
    const cab = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.32, 0.5), new THREE.MeshLambertMaterial({ color: accent }));
    cab.position.set(0, 0.52, 0.45);
    const grill = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.28, 0.08), mats.black);
    grill.position.set(0, 0.18, 0.84);
    g.add(body, cab, grill);
    makeWheels(g, 0.5, -0.5, 0.4);
  } else {
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.5, 1.35), new THREE.MeshLambertMaterial({ color }));
    body.position.y = 0.15;
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.4, 0.55), new THREE.MeshLambertMaterial({ color: 0xfff7c8 }));
    cabin.position.set(0, 0.5, -0.25);
    const chimney = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.12, 0.35, 8), mats.black);
    chimney.position.set(0, 0.55, 0.4);
    g.add(body, cabin, chimney);
    makeWheels(g);
  }
  const nCars = Math.max(0, cars | 0);
  for (let i = 1; i <= nCars; i++) {
    const car = new THREE.Group();
    const box = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.42, 0.95), new THREE.MeshLambertMaterial({ color: i % 2 ? 0xf0f0f0 : 0xe2d4b8 }));
    box.position.y = 0.18;
    car.add(box);
    makeWheels(car, 0.28, -0.28, 0.34);
    car.position.z = -1.15 * i - 0.35;
    g.add(car);
  }
  return g;
}

// ---------- trains ----------
function tileMap(plot) { return (plot && plot.tiles) || {}; }

function nextTile(plot, tx, tz, fromDir) {
  const tile = tileMap(plot)[tx + ',' + tz];
  if (!tile || !C.isTrack(tile.type)) return null;
  const cons = C.connections(tile.type, tile.rot);
  const exit = cons.find((d) => d !== fromDir);
  if (exit == null) return null;
  const dir = C.DIRS[exit];
  return { tx: tx + dir.x, tz: tz + dir.z, enter: (exit + 2) % 4, exit };
}

function walkPath(plot, key, px, pz) {
  const tiles = tileMap(plot);
  const start = tiles[key];
  if (!start || !C.isTrack(start.type)) return [];
  const [sx, sz] = key.split(',').map(Number);
  const cons = C.connections(start.type, start.rot);
  if (!cons.length) return [];
  const pts = [];
  let tx = sx, tz = sz, enter = cons[0], guard = 0;
  const seen = new Set();
  // go backward to find an end, else start here
  while (guard++ < 80) {
    const nxt = nextTile(plot, tx, tz, enter);
    if (!nxt) break;
    const prev = { tx: tx - C.DIRS[(enter + 2) % 4]?.x, tz: tz - C.DIRS[(enter + 2) % 4]?.z };
    // step backward from the unused dir
    const backDir = cons.find((d) => d !== enter) ?? enter;
    break;
  }
  // forward walk from start along cons[0] then follow
  tx = sx; tz = sz;
  let comingFrom = cons[1] ?? cons[0]; // enter as if from the other port
  guard = 0;
  const startSig = sx + ',' + sz + ':' + comingFrom;
  while (guard++ < 200) {
    const tile = tiles[tx + ',' + tz];
    if (!tile || !C.isTrack(tile.type)) break;
    const sig = tx + ',' + tz + ':' + comingFrom;
    if (seen.has(sig) && pts.length > 4) break;
    seen.add(sig);
    const seg = C.worldPath(px, pz, tx, tz, tile.type, tile.rot);
    // order segment so we enter from comingFrom
    const cons2 = C.connections(tile.type, tile.rot);
    const exit = cons2.find((d) => d !== comingFrom);
    // comingFrom is the dir of the edge we entered (the neighbor's direction toward us)
    // localPath goes along default orientation; if needed, reverse
    const first = seg[0], last = seg[seg.length - 1];
    const edge = (dir) => {
      const c = C.tileWorld(px, pz, tx, tz);
      return { x: c.x + C.DIRS[dir].x * C.TILE / 2, z: c.z + C.DIRS[dir].z * C.TILE / 2 };
    };
    const eIn = edge(comingFrom);
    const dFirst = (first.x - eIn.x) ** 2 + (first.z - eIn.z) ** 2;
    const dLast = (last.x - eIn.x) ** 2 + (last.z - eIn.z) ** 2;
    const ordered = dLast < dFirst ? seg.slice().reverse() : seg;
    for (const p of ordered) pts.push(p);
    if (exit == null) break;
    const dir = C.DIRS[exit];
    tx += dir.x; tz += dir.z;
    comingFrom = (exit + 2) % 4;
    if (tx === sx && tz === sz && comingFrom === (cons[1] ?? cons[0]) && pts.length > 8) break;
  }
  return pts;
}

function pathDistances(path) {
  const d = [0];
  let acc = 0;
  for (let i = 1; i < path.length; i++) {
    acc += Math.hypot(path[i].x - path[i - 1].x, path[i].y - path[i - 1].y, path[i].z - path[i - 1].z);
    d.push(acc);
  }
  return { d, len: acc };
}
function stationDistance(path, d) {
  for (let i = 0; i < path.length; i++) {
    if (path[i].type === 'station') return d[i] || 0;
  }
  return 0;
}
function poseOnPath(path, d, len, s) {
  if (!path.length) return { pos: null, quat: null };
  const ident = { x: 0, y: 0, z: 0, w: 1 };
  const L = len || (d && d[d.length - 1]) || 0;
  if (L > 0 && Number.isFinite(s)) {
    s = ((s % L) + L) % L;
  } else s = 0;
  let i = 1;
  while (d && i < d.length && d[i] < s) i++;
  const a = path[i - 1] || path[0], b = path[Math.min(i, path.length - 1)] || a;
  if (!a) return { pos: null, quat: null };
  const span = ((d && d[Math.min(i, d.length - 1)]) - (d && d[i - 1])) || 1;
  const u = ((s - ((d && d[i - 1]) || 0)) / span) || 0;
  const pos = {
    x: a.x + (((b && b.x) - a.x) || 0) * u,
    y: a.y + (((b && b.y) - a.y) || 0) * u,
    z: a.z + (((b && b.z) - a.z) || 0) * u,
  };
  const qa = (a && a.q) || ident, qb = (b && b.q) || qa;
  const q1 = new THREE.Quaternion(qa.x || 0, qa.y || 0, qa.z || 0, qa.w == null ? 1 : qa.w);
  const q2 = new THREE.Quaternion(qb.x || 0, qb.y || 0, qb.z || 0, qb.w == null ? 1 : qb.w);
  return { pos, quat: q1.slerp(q2, u) };
}
function tintTrain2(color) {
  const c = new THREE.Color(color || 0xe23c3c);
  c.offsetHSL(0.08, 0.1, 0.08);
  return c.getHex();
}
function arcSep(a, b, len) {
  const d = Math.abs(a - b);
  return Math.min(d, Math.max(0, len - d));
}
function makePlotTrain(opts) {
  const { id, key, plot, path, up, old, auto, color, slot, s } = opts;
  return {
    id,
    owner: plot.owner,
    personal: true,
    plot: key,
    path,
    t: old ? old.t : 0,
    s: s,
    dir: old ? old.dir : 1,
    auto,
    color,
    skin: up.skin || 'steam',
    cars: up.cars || 0,
    mesh: old ? old.mesh : null,
    riders: old ? old.riders : new Set(),
    lastTile: old ? old.lastTile : '',
    lastBonus: old ? old.lastBonus : '',
    lastBoost: old ? old.lastBoost : '',
    boost: old ? old.boost : 1,
    boostT: old ? old.boostT : 0,
    slot: slot || 1,
  };
}

function collectTrains() {
  const prev = new Map((state.trains || []).map((tr) => [tr.id, tr]));
  const trains = [];
  for (const [key, plot] of Object.entries(state.plots || {})) {
    try {
    if (!plot || !plot.tiles) continue;
    const [px, pz] = key.split(',').map(Number);
    const tiles = plot.tiles || {};
    // Prefer a station that actually connects into a path; never let an
    // isolated extra station hide the player's free train.
    const stations = Object.keys(tiles).filter((k) => tiles[k] && tiles[k].type === 'station');
    const trackKeys = Object.keys(tiles).filter((k) => tiles[k] && C.isTrack(tiles[k].type));
    let startKey = null, path = [];
    for (const k of stations.concat(trackKeys)) {
      const cand = walkPath(plot, k, px, pz);
      if (cand.length > path.length) { path = cand; startKey = k; }
      if (path.length >= 8) break;
    }
    if (!startKey || path.length < 4) continue;
    const up = upgradesFor(plot.owner, plot);
    const auto = plot.kind === 'npc' || (up.autorun | 0) > 0;
    const baseId = 't-' + key;
    const dist = pathDistances(path);
    const sStation = stationDistance(path, dist.d);
    const old1 = prev.get(baseId);
    const t1 = makePlotTrain({
      id: baseId, key, plot, path, up, old: old1, auto,
      color: plot.color || 0xe23c3c, slot: 1,
      s: old1 ? old1.s : 0,
    });
    t1._d = dist.d; t1._len = dist.len; t1._path = path;
    const pose1 = poseOnPath(path, dist.d, dist.len, t1.s);
    if (pose1.pos) { t1.pos = pose1.pos; t1.quat = pose1.quat; }
    trains.push(t1);
    const wantsSecond = (up && up.secondTrainPaid === true) || (up && up.secondTrain === true) || plot.secondTrain === true;
    if (!wantsSecond) continue;
    const id2 = baseId + '-2';
    const old2 = prev.get(id2);
    let s2 = old2 ? old2.s : sStation;
    if (!old2) {
      // New train 2 parks at the station. If train 1 is sitting there, slide train 1 halfway around.
      if (dist.len > 8 && arcSep(t1.s, sStation, dist.len) < 4) {
        t1.s = (sStation + dist.len / 2) % dist.len;
        const p1 = poseOnPath(path, dist.d, dist.len, t1.s);
        if (p1.pos) { t1.pos = p1.pos; t1.quat = p1.quat; }
      }
      s2 = sStation;
    }
    const t2 = makePlotTrain({
      id: id2, key, plot, path, up, old: old2, auto,
      color: tintTrain2(plot.color || 0xe23c3c), slot: 2, s: s2,
    });
    t2._d = dist.d; t2._len = dist.len; t2._path = path;
    const pose2 = poseOnPath(path, dist.d, dist.len, t2.s);
    if (pose2.pos) { t2.pos = pose2.pos; t2.quat = pose2.quat; }
    trains.push(t2);
    } catch (err) {
      console.error('collectTrains plot', key, err);
    }
  }
  state.trains = trains;
}

function advanceTrain(tr, dt) {
  const path = tr.path;
  if (!path.length) return;
  // rebuild distances if path object changed
  if (!tr._d || tr._path !== path) {
    tr._path = path;
    tr._d = [0];
    let acc = 0;
    for (let i = 1; i < path.length; i++) {
      acc += Math.hypot(path[i].x - path[i - 1].x, path[i].y - path[i - 1].y, path[i].z - path[i - 1].z);
      tr._d.push(acc);
    }
    tr._len = acc;
    tr.s = Math.max(0, Math.min(tr.s || 0, acc || 0));
  }
  if (!tr.auto && !tr.riders.size && state.riding !== tr.id) return;
  const moving = tr.auto || tr.riders.size || state.riding === tr.id;
  if (!moving) return;
  if (tr.boostT > 0) {
    tr.boostT -= dt;
    if (tr.boostT <= 0) { tr.boostT = 0; tr.boost = 1; }
  }
  // peek current type for speed (use last known point if any)
  const peekType = tr._peekType || '';
  const ownerUp = upgradesFor(tr.owner, state.plots[tr.plot]);
  const skin = C.SKINS[ownerUp.skin] || C.SKINS.steam;
  let speed = 5.5 * (C.SPEED_MUL[ownerUp.speed] || 1) * (skin.speed || 1);
  if (peekType === 'highspeed') speed *= 1.85;
  if (tr.boostT > 0) speed *= (tr.boost || 1);
  tr.s += dt * speed * tr.dir;
  if (tr.s >= tr._len) {
    const loop = Math.hypot(path[0].x - path[path.length - 1].x, path[0].z - path[path.length - 1].z) < 1.2;
    if (loop) tr.s -= tr._len;
    else { tr.s = tr._len; tr.dir = -1; }
  } else if (tr.s <= 0) {
    tr.s = 0; tr.dir = 1;
  }
  let i = 1;
  while (i < tr._d.length && tr._d[i] < tr.s) i++;
  const a = path[i - 1], b = path[Math.min(i, path.length - 1)];
  const span = (tr._d[Math.min(i, tr._d.length - 1)] - tr._d[i - 1]) || 1;
  const u = (tr.s - tr._d[i - 1]) / span;
  tr._peekType = a.type || '';
  tr.pos = {
    x: a.x + (b.x - a.x) * u,
    y: a.y + (b.y - a.y) * u,
    z: a.z + (b.z - a.z) * u,
  };
  const q1 = new THREE.Quaternion(a.q.x, a.q.y, a.q.z, a.q.w);
  const q2 = new THREE.Quaternion(b.q.x, b.q.y, b.q.z, b.q.w);
  tr.quat = q1.slerp(q2, u);
  const tileKey = (a.tx ?? '') + ',' + (a.tz ?? '') + ':' + (a.type || '');
  if (a.type === 'booster' && tr.lastBoost !== tileKey) {
    tr.lastBoost = tileKey;
    tr.boost = 2.5;
    tr.boostT = 1.8;
  }
  if (state.riding === tr.id) {
    const tk = (a.px ?? '') + ':' + (a.tx ?? '') + ',' + (a.tz ?? '');
    if (tk !== tr.lastTile) {
      tr.lastTile = tk;
      const n = tilePayout(tr, a);
      const extra = a.type === 'gold' ? ' รางทอง / Gold' : a.type === 'neon' ? ' นีออน / Neon' : a.type === 'station' ? ' สถานี / Station' : (a.bonus ? ' โบนัสสายโหด / Extreme' : '');
      award(n, n > 1 ? ('+' + n + ' เหรียญ' + extra) : null);
    }
  }
}

function award(n, msg) {
  n = Math.max(0, Math.floor(n));
  if (!n) return;
  const now = performance.now();
  if (!msg && now - state.lastEarn < 80) return;
  state.lastEarn = now;
  state.coins += n;
  state.earned += n;
  send({ t: 'earn', n, earned: state.earned, coins: state.coins });
  persistLocal();
  updateHUD();
  if (msg) toast(msg);
}

// ---------- persist / net ----------
let ws = null;
let wsRetry = 0;

function persistLocal() {
  const key = state.plot ? C.plotKey(state.plot[0], state.plot[1]) : null;
  const myTiles = key && state.plots[key] ? state.plots[key].tiles : {};
  localStorage.setItem('may-train-save', JSON.stringify({
    coins: state.coins, earned: state.earned, unlocks: state.unlocks, upgrades: state.upgrades, speedTier: state.speedTier,
    plot: state.plot, tiles: myTiles, name: ME.name,
  }));
}

function seedOffline() {
  state.plots = {};
  C.NPCS.forEach((n, i) => {
    const kind = C.npcKind(i);
    const [px, pz] = n.plot;
    state.plots[C.plotKey(px, pz)] = {
      owner: 'npc-' + i, name: n.name, kind: 'npc', color: n.color, tiles: C.npcTiles(kind),
      upgrades: C.npcUpgrades(i),
    };
  });
  let plot = state.plot;
  if (!plot) {
    // first free central plot
    const prefs = [[2, 2], [3, 2], [2, 3], [3, 3], [1, 2], [4, 2], [2, 1], [3, 1], [1, 3], [4, 3]];
    plot = prefs.find(([x, z]) => !state.plots[C.plotKey(x, z)]) || [2, 2];
    state.plot = plot;
  }
  const saved = JSON.parse(localStorage.getItem('may-train-save') || 'null');
  if (saved && saved.tiles) {
    state.coins = saved.coins ?? state.coins;
    state.earned = saved.earned ?? 0;
    state.unlocks = { ...C.defaultUnlocks(), ...(saved.unlocks || {}) };
    state.speedTier = saved.speedTier || 0;
    state.upgrades = C.migrateUpgrades(saved);
    if (saved.plot) state.plot = saved.plot;
  }
  const pk = C.plotKey(state.plot[0], state.plot[1]);
  state.plots[pk] = {
    owner: ME.id, name: ME.name + ' · ที่ดิน', kind: 'player', color: C.colorFromId(ME.id),
    tiles: (saved && saved.tiles && Object.keys(saved.tiles).length) ? saved.tiles : C.starterLoop(),
    secondTrain: !!(state.upgrades && (state.upgrades.secondTrainPaid === true || state.upgrades.secondTrain === true)),
  };
  const o = C.tileWorld(state.plot[0], state.plot[1], 11, 7);
  state.pos.set(o.x, 1.1, o.z + 2);
}



function syncOwnedPlot(preferred) {
  const mine = (plot) => plot && plot.owner === ME.id;
  if (preferred && preferred.length === 2) {
    const cand = state.plots[C.plotKey(preferred[0], preferred[1])];
    if (mine(cand) || !cand) state.plot = [preferred[0], preferred[1]];
  }
  const cur = state.plot ? state.plots[C.plotKey(state.plot[0], state.plot[1])] : null;
  if (mine(cur)) return;
  for (const [k, plot] of Object.entries(state.plots || {})) {
    if (!mine(plot)) continue;
    const [x, z] = k.split(',').map(Number);
    state.plot = [x, z];
    return;
  }
  // Offline seed often claims (2,2). Never keep that if the server plot
  // belongs to someone else — that hid the missing-assignment bug.
  if (cur && cur.owner && cur.owner !== ME.id) state.plot = null;
}

function adoptPlots(plots) {
  const clean = {};
  if (plots && typeof plots === 'object') {
    for (const [k, plot] of Object.entries(plots)) {
      if (k && plot && typeof plot === 'object') clean[k] = plot;
    }
  }
  state.plots = clean;
}

function adoptPlot(key, plot) {
  if (!key) return;
  if (!plot || typeof plot !== 'object') { delete state.plots[key]; return; }
  state.plots[key] = plot;
}

function refreshWorld() {
  try { addBordersAndSigns(); } catch (err) { console.error('addBordersAndSigns', err); }
  try { rebuildTracks(); } catch (err) { console.error('rebuildTracks', err); }
  try { collectTrains(); } catch (err) { console.error('collectTrains', err); }
  try { rebuildTrainMeshes(); } catch (err) { console.error('rebuildTrainMeshes', err); }
}

function applySnapshot(msg) {
  if (msg.coins != null) state.coins = msg.coins;
  if (msg.earned != null) state.earned = msg.earned;
  if (msg.unlocks) state.unlocks = { ...C.defaultUnlocks(), ...msg.unlocks };
  if (msg.speedTier != null) state.speedTier = msg.speedTier;
  if (msg.upgrades || msg.speedTier != null) state.upgrades = C.migrateUpgrades({ upgrades: msg.upgrades || state.upgrades, speedTier: msg.speedTier });
  if (msg.plots) adoptPlots(msg.plots);
  if (msg.players) {
    for (const [id, p] of Object.entries(msg.players)) state.players[id] = { ...state.players[id], ...p };
  }
  syncOwnedPlot(msg.plot);
  refreshWorld();
  retintGround();
  updateHUD();
  if (state.plot) {
    const prev = applySnapshot._plot;
    const changed = !prev || prev[0] !== state.plot[0] || prev[1] !== state.plot[1];
    applySnapshot._plot = [state.plot[0], state.plot[1]];
    if (changed) {
      spawnOnOwnPlot(true);
      toast('นี่คือที่ดินของคุณ — ขอบสีเหลือง / This is your plot — yellow fence');
    }
  }
}

function connect() {
  const proto = location.protocol === 'https:' ? 'wss' : 'ws';
  const url = proto + '://' + location.host + '/train/ws';
  try { ws = new WebSocket(url); }
  catch (e) { goOffline(); return; }
  ws.onopen = () => {
    wsRetry = 0;
    state.mode = 'online';
    netChip.textContent = 'ออนไลน์ / Online';
    send({ t: 'join', id: ME.id, name: ME.name });
  };
  ws.onmessage = (ev) => {
    let msg; try { msg = JSON.parse(ev.data); } catch { return; }
    if (msg.t === 'welcome' || msg.t === 'snapshot') applySnapshot(msg);
    if (msg.t === 'plots') { adoptPlots(msg.plots); refreshWorld(); }
    if (msg.t === 'plot') {
      adoptPlot(msg.key, msg.plot);
      refreshWorld();
    }
    if (msg.t === 'you') {
      const hadSecond = !!(state.upgrades && state.upgrades.secondTrain);
      if (msg.coins != null) state.coins = msg.coins;
      if (msg.earned != null) state.earned = msg.earned;
      if (msg.unlocks) state.unlocks = { ...C.defaultUnlocks(), ...msg.unlocks };
      if (msg.speedTier != null) state.speedTier = msg.speedTier;
      if (msg.upgrades) {
        state.upgrades = C.migrateUpgrades({ upgrades: msg.upgrades, speedTier: msg.speedTier ?? state.speedTier });
        const pk = state.plot ? C.plotKey(state.plot[0], state.plot[1]) : null;
        if (pk && state.plots[pk]) state.plots[pk].secondTrain = state.upgrades.secondTrainPaid === true || state.upgrades.secondTrain === true;
        collectTrains(); rebuildTrainMeshes();
        if (state.upgrades.secondTrain && !hadSecond) toast('ได้รถไฟคันที่ 2 แล้ว / Second train unlocked!');
      }
      if (msg.error) toast(msg.error);
      updateHUD(); persistLocal();
      if (state.shop) renderShop();
    }
    if (msg.t === 'player-up') {
      if (!state.players[msg.id]) state.players[msg.id] = {};
      state.players[msg.id].upgrades = msg.upgrades;
      collectTrains(); rebuildTrainMeshes();
    }
    if (msg.t === 'players') {
      state.players = msg.players;
    }
    if (msg.t === 'error') toast(msg.error);
    if (msg.t === 'flip' && msg.id && msg.id !== ME.id) {
      otherFlips.set(msg.id, { t: 0, dur: FLIP_DUR });
    }
  };
  ws.onclose = () => {
    if (state.mode === 'online') {
      wsRetry++;
      if (wsRetry < 4) setTimeout(connect, 800 * wsRetry);
      else goOffline('ขาดการเชื่อมต่อ โหมดผู้เล่นคนเดียว / Offline single-player');
    }
  };
  ws.onerror = () => {};
  setTimeout(() => { if (state.mode !== 'online') goOffline(); }, 2500);
}

function goOffline(msg) {
  if (state.mode === 'offline' && Object.keys(state.plots).length) return;
  state.mode = 'offline';
  netChip.textContent = 'ออฟไลน์ / Offline + NPC';
  if (msg) toast(msg);
  if (!Object.keys(state.plots).length) {
    seedOffline();
    addBordersAndSigns();
    rebuildTracks();
    collectTrains();
    rebuildTrainMeshes();
    updateHUD();
  }
}

function send(obj) {
  if (ws && ws.readyState === 1) ws.send(JSON.stringify(obj));
}

function rebuildTrainMeshes() {
  const keep = new Set();
  for (const tr of state.trains) {
    const sig = (tr.skin || 'steam') + ':' + (tr.cars || 0) + ':' + (tr.color || 0);
    if (tr.mesh && tr.mesh.userData.sig !== sig) {
      fxGroup.remove(tr.mesh);
      tr.mesh = null;
    }
    if (!tr.mesh) {
      tr.mesh = makeTrainMesh(tr.color, tr.skin, tr.cars);
      tr.mesh.userData.sig = sig;
      fxGroup.add(tr.mesh);
    }
    keep.add(tr.mesh);
    if (!tr.pos && tr.path && tr.path[0]) {
      const p0 = tr.path[0], q0 = (p0 && p0.q) || { x: 0, y: 0, z: 0, w: 1 };
      tr.pos = { x: p0.x, y: p0.y, z: p0.z };
      tr.quat = new THREE.Quaternion(q0.x || 0, q0.y || 0, q0.z || 0, q0.w == null ? 1 : q0.w);
    }
  }
  for (const ch of [...fxGroup.children]) {
    if (!keep.has(ch)) fxGroup.remove(ch);
  }
}

// ---------- input ----------
const joy = document.getElementById('joy');
const knob = document.getElementById('joy-knob');
function setJoy(x, y) {
  const r = 36;
  const m = Math.hypot(x, y) || 1;
  const s = Math.min(1, m / r);
  state.joy.x = (x / m) * s;
  state.joy.y = (y / m) * s;
  knob.style.transform = `translate(${state.joy.x * r}px, ${state.joy.y * r}px)`;
}
function resetJoy() {
  state.joy.x = 0; state.joy.y = 0; state.joy.active = false;
  knob.style.transform = 'translate(0,0)';
}
joy.addEventListener('pointerdown', (e) => {
  joy.setPointerCapture(e.pointerId);
  state.joy.active = true;
  const b = joy.getBoundingClientRect();
  setJoy(e.clientX - (b.left + b.width / 2), e.clientY - (b.top + b.height / 2));
});
joy.addEventListener('pointermove', (e) => {
  if (!state.joy.active) return;
  const b = joy.getBoundingClientRect();
  setJoy(e.clientX - (b.left + b.width / 2), e.clientY - (b.top + b.height / 2));
});
joy.addEventListener('pointerup', resetJoy);
joy.addEventListener('pointercancel', resetJoy);

document.getElementById('btn-jump').onclick = () => jump();
document.getElementById('btn-flip').onclick = () => startFlip();
rideBtn.onclick = () => toggleRide();
buildBtn.onclick = () => toggleBuild();
document.getElementById('btn-shop').onclick = () => toggleShop();
document.getElementById('shop-close').onclick = () => toggleShop(false);
document.getElementById('tab-tracks').onclick = () => { state.shopTab = 'tracks'; renderShop(); };
document.getElementById('tab-upgrades').onclick = () => { state.shopTab = 'upgrades'; renderShop(); };
document.getElementById('btn-rotate').onclick = () => {
  state.ghostRot = (state.ghostRot + 1) % C.maxRot(state.piece);
};
document.getElementById('btn-remove').onclick = () => { state.piece = 'remove'; renderBuildTools(); };

window.addEventListener('keydown', (e) => {
  const typing = e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA' || e.target.isContentEditable);
  if (typing) return;
  state.keys[e.code] = true;
  if (e.code === 'Space') { e.preventDefault(); jump(); }
  if (e.code === 'KeyQ') { e.preventDefault(); startFlip(); }
  if (e.code === 'KeyF') toggleRide();
  if (e.code === 'KeyB') toggleBuild();
  if (e.code === 'KeyE') toggleShop();
  if (e.code === 'KeyR' && state.build) state.ghostRot = (state.ghostRot + 1) % C.maxRot(state.piece);
});
window.addEventListener('keyup', (e) => { state.keys[e.code] = false; });

let dragging = false, lx = 0, ly = 0;
canvas.addEventListener('pointerdown', (e) => {
  if (e.target !== canvas) return;
  if (state.build) return;
  dragging = true; lx = e.clientX; ly = e.clientY;
  canvas.setPointerCapture(e.pointerId);
});
canvas.addEventListener('pointermove', (e) => {
  if (!dragging) return;
  const dx = e.clientX - lx, dy = e.clientY - ly;
  lx = e.clientX; ly = e.clientY;
  camRig.yaw -= dx * 0.005;
  camRig.pitch = Math.max(-1.2, Math.min(0.4, camRig.pitch - dy * 0.005));
});
canvas.addEventListener('pointerup', () => { dragging = false; });
window.addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
});

function jump() {
  if (state.riding) return;
  if (state.grounded) { state.velY = 7.2; state.grounded = false; }
}

function nearestTrain() {
  let best = null, bd = 3.2;
  for (const tr of state.trains) {
    if (!tr.pos) continue;
    const d = Math.hypot(tr.pos.x - state.pos.x, tr.pos.z - state.pos.z);
    if (d < bd) { bd = d; best = tr; }
  }
  return best;
}

function toggleRide() {
  if (state.riding) {
    const tr = state.trains.find((t) => t.id === state.riding);
    state.riding = null;
    if (tr) {
      tr.riders.delete(ME.id);
      const side = new THREE.Vector3(1.2, 0, 0).applyQuaternion(tr.quat || new THREE.Quaternion());
      state.pos.set(tr.pos.x + side.x, 1.1, tr.pos.z + side.z);
    }
    rideBtn.innerHTML = 'ขึ้นรถไฟ<br>Ride';
    send({ t: 'ride', on: false });
    return;
  }
  const tr = nearestTrain();
  if (!tr) { toast('เข้าใกล้รถไฟหรือรางก่อน / Get closer to a train'); return; }
  state.riding = tr.id;
  tr.riders.add(ME.id);
  rideBtn.innerHTML = 'ลงรถไฟ<br>Exit';
  send({ t: 'ride', on: true, train: tr.id });
  toast('นั่งรถไฟ รับเหรียญทุกช่องทาง / Riding — earn coins per tile');
}

function toggleBuild(force) {
  state.build = force == null ? !state.build : force;
  buildBar.classList.toggle('hidden', !state.build);
  buildBtn.classList.toggle('on', state.build);
  if (groundState.grid) groundState.grid.visible = !!state.build;
  if (!state.build && groundState.ghost) groundState.ghost.visible = false;
  renderBuildTools();
  rebuildTracks(); // refresh invisible outlines
}

function toggleShop(force) {
  state.shop = force == null ? !state.shop : !!force;
  shopEl.classList.toggle('hidden', !state.shop);
  if (state.shop) renderShop();
}

function canUse(need) {
  if (!need) return true;
  if (state.earned < (C.UNLOCK_EARNED[need] || 0)) return false;
  return !!state.unlocks[need];
}

function setShopTabUi() {
  document.getElementById('tab-tracks').classList.toggle('on', state.shopTab === 'tracks');
  document.getElementById('tab-upgrades').classList.toggle('on', state.shopTab === 'upgrades');
}

function shopRow(name, desc, tagHtml, priceText, btnLabel, disabled, onClick, btnId) {
  const div = document.createElement('div');
  div.className = 'shop-item';
  div.innerHTML = `<div class="meta"><h3>${name} ${tagHtml || ''}</h3><p>${desc}</p></div>
    <span class="price">${priceText}</span>`;
  const btn = document.createElement('button');
  btn.type = 'button';
  if (btnId) btn.id = btnId;
  btn.textContent = btnLabel;
  btn.disabled = !!disabled;
  btn.onclick = onClick;
  div.appendChild(btn);
  shopList.appendChild(div);
}

function appendCam360Toggle() {
  const row = document.createElement('div');
  row.id = 'cam360-row';
  row.className = 'setting-row';
  const lab = document.createElement('span');
  lab.textContent = 'กล้อง 360 / 360 cam';
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.id = 'cam360-toggle';
  btn.className = 'toggle' + (state.cam360 ? ' on' : '');
  btn.textContent = state.cam360 ? 'เปิด / On' : 'ปิด / Off';
  btn.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); setCam360(!state.cam360); });
  row.appendChild(lab);
  row.appendChild(btn);
  shopList.appendChild(row);
}

function appendResetButton() {
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.id = 'shop-reset';
  btn.className = 'danger';
  btn.textContent = 'เริ่มใหม่ / Start Over';
  btn.addEventListener('click', openResetModal);
  btn.addEventListener('pointerup', (e) => { if (e.button != null && e.button !== 0) return; openResetModal(e); });
  btn.addEventListener('touchend', (e) => { e.preventDefault(); openResetModal(e); }, { passive: false });
  shopList.appendChild(btn);
}

function renderShop() {
  setShopTabUi();
  shopList.innerHTML = '';
  if (state.shopTab === 'upgrades') {
    renderUpgrades();
    appendCam360Toggle();
    appendResetButton();
    return;
  }
  for (const item of C.SHOP) {
    const lockedThresh = item.need && state.earned < (C.UNLOCK_EARNED[item.need] || 0);
    const lockedUnlock = item.kind === 'piece' && item.need && !state.unlocks[item.need];
    const already = item.kind === 'unlock' && state.unlocks[item.need];
    const tag = item.tag ? `<span class="tag ${item.tag}">${item.tag === 'extreme' ? 'สายโหด / Extreme' : 'พรีเมียม / Premium'}</span>` : '';
    let label = already ? 'มีแล้ว / Owned' : lockedThresh ? ('ล็อก (หาได้ ' + (C.UNLOCK_EARNED[item.need] || 0) + ') / Locked') : 'ซื้อ / Buy';
    let disabled = already || lockedThresh || state.coins < item.price;
    if (item.kind === 'piece' && lockedUnlock) { disabled = true; label = 'ปลดล็อกก่อน / Unlock first'; }
    shopRow(item.name, item.desc, tag, '🪙 ' + item.price, label, disabled, () => buy(item));
  }
  appendCam360Toggle();
  appendResetButton();
}

function appendTrainsSection() {
  const sec = document.createElement('div');
  sec.className = 'shop-sec';
  sec.id = 'shop-trains-sec';
  sec.textContent = 'รถไฟ / Trains';
  shopList.appendChild(sec);
  const owned = !!(state.upgrades && (state.upgrades.secondTrainPaid === true || state.upgrades.secondTrain === true));
  const price = C.SECOND_TRAIN_PRICE;
  let label, disabled, priceText;
  if (owned) { label = 'มีแล้ว / Owned'; disabled = true; priceText = '🪙 ' + price; }
  else { label = 'ซื้อ / Buy'; disabled = state.coins < price; priceText = '🪙 ' + price; }
  shopRow(
    'รถไฟคันที่ 2 / Second train',
    'รถไฟเพิ่มอีก 1 คันบนที่ดินของคุณ ใช้สกินและอัปเกรดเดียวกัน จอดที่สถานี (หรือครึ่งวงรางถ้าทับคันแรก) / One extra train on your plot, same upgrades and skin. Spawns at your station (or half a loop away if that would overlap).',
    '<span class="tag upgrade">รถไฟ</span>',
    priceText,
    label,
    disabled,
    () => buySecondTrain(),
    'buy-second-train',
  );
}

function buySecondTrain() {
  if (state.upgrades.secondTrain === true || state.upgrades.secondTrainPaid === true) return;
  if (state.coins < C.SECOND_TRAIN_PRICE) return toast('เหรียญไม่พอ / Not enough coins');
  send({ t: 'upgrade', id: 'secondTrain' });
  toast('กำลังซื้อรถไฟคันที่ 2 / Buying second train...');
}

function renderUpgrades() {
  const up = state.upgrades;
  appendTrainsSection();
  for (const tree of Object.values(C.UPGRADE_TREE)) {
    const cur = up[tree.id] | 0;
    const next = tree.levels[cur];
    const curLabel = cur === 0 ? 'ระดับ 0 / Lv 0' : ('ระดับ ' + cur + ' / Lv ' + cur + ' · ' + tree.levels[cur - 1].label);
    let desc = tree.desc + '<span class="lvl">ตอนนี้ / Now: ' + curLabel + '</span>';
    if (next) desc += '<span class="lvl">ถัดไป / Next: Lv ' + next.lvl + ' · ' + next.label + ' · ต้องหาได้ ' + next.needEarned + ' / need ' + next.needEarned + ' earned</span>';
    let label, disabled, price;
    if (!next) {
      label = 'สูงสุด / Maxed';
      disabled = true;
      price = '—';
    } else if (state.earned < next.needEarned) {
      label = 'ล็อก / Locked';
      disabled = true;
      price = '🪙 ' + next.price;
    } else {
      label = 'อัปเกรด / Upgrade';
      disabled = state.coins < next.price;
      price = '🪙 ' + next.price;
    }
    shopRow(tree.name, desc, '<span class="tag upgrade">อัปเกรด</span>', price, label, disabled, () => buyUpgrade(tree.id));
  }
  const sec = document.createElement('div');
  sec.className = 'shop-sec';
  sec.textContent = 'หัวรถจักร / Locomotive skins';
  shopList.appendChild(sec);
  for (const skin of Object.values(C.SKINS)) {
    const owned = (up.skinsOwned || []).includes(skin.id);
    const equipped = up.skin === skin.id;
    const desc = skin.desc + (skin.needEarned ? (' · ต้องหาได้ ' + skin.needEarned + ' / need ' + skin.needEarned + ' earned') : '');
    let label, disabled, price;
    if (equipped) { label = 'ใช้อยู่ / Equipped'; disabled = true; price = owned || !skin.price ? '—' : '🪙 ' + skin.price; }
    else if (owned) { label = 'ใช้ / Equip'; disabled = false; price = 'มีแล้ว / Owned'; }
    else if (state.earned < skin.needEarned) { label = 'ล็อก / Locked'; disabled = true; price = '🪙 ' + skin.price; }
    else { label = 'ซื้อ / Buy'; disabled = state.coins < skin.price; price = '🪙 ' + skin.price; }
    shopRow(skin.name, desc, '<span class="tag upgrade">สกิน</span>', price, label, disabled, () => buySkin(skin.id));
  }
}

function buy(item) {
  if (item.kind === 'unlock') {
    if (state.earned < (C.UNLOCK_EARNED[item.need] || 0)) return toast('ต้องหาเงินให้ถึงก่อน / Earn more first');
    if (state.unlocks[item.need]) return;
    if (state.coins < item.price) return toast('เหรียญไม่พอ / Not enough coins');
    state.coins -= item.price;
    state.unlocks[item.need] = true;
    toast('ปลดล็อกแล้ว / Unlocked!');
    send({ t: 'buy', item: item.id });
  } else {
    if (item.need && !canUse(item.need)) return toast('ยังไม่ปลดล็อก / Locked');
    state.piece = item.id;
    state.ghostRot = 0;
    toggleShop(false);
    toggleBuild(true);
    toast('เลือกชิ้นแล้ว แตะที่ดินตัวเองเพื่อวาง (คิดเงินตอนวาง) / Tap your plot to place (charged on place)');
  }
  persistLocal();
  updateHUD();
  renderShop();
  renderBuildTools();
}

function buyUpgrade(id) {
  const tree = C.UPGRADE_TREE[id];
  if (!tree) return;
  const cur = state.upgrades[id] | 0;
  const next = tree.levels[cur];
  if (!next) return;
  if (state.earned < next.needEarned) return toast('ต้องหาเงินให้ถึงก่อน / Earn more first');
  if (state.coins < next.price) return toast('เหรียญไม่พอ / Not enough coins');
  state.coins -= next.price;
  state.upgrades[id] = next.lvl;
  toast(tree.name + ' → Lv ' + next.lvl + ' (' + next.label + ')');
  send({ t: 'upgrade', id });
  collectTrains(); rebuildTrainMeshes();
  persistLocal(); updateHUD(); renderShop();
}

function buySkin(id) {
  const skin = C.SKINS[id];
  if (!skin) return;
  const owned = (state.upgrades.skinsOwned || []).includes(id);
  if (!owned) {
    if (state.earned < skin.needEarned) return toast('ต้องหาเงินให้ถึงก่อน / Earn more first');
    if (state.coins < skin.price) return toast('เหรียญไม่พอ / Not enough coins');
    state.coins -= skin.price;
    if (!state.upgrades.skinsOwned) state.upgrades.skinsOwned = ['steam'];
    state.upgrades.skinsOwned.push(id);
  }
  state.upgrades.skin = id;
  toast('ใช้สกิน / Equipped: ' + skin.name);
  send({ t: 'upgrade', id: 'skin', skin: id });
  collectTrains(); rebuildTrainMeshes();
  persistLocal(); updateHUD(); renderShop();
}

function renderBuildTools() {
  const pieces = ['straight', 'curve', 'station', 'water', 'invisible', 'highspeed', 'elevated', 'gold', 'booster', 'neon', 'loop', 'corkscrew', 'drop', 'deco_tree', 'deco_lamp', 'deco_bench', 'remove'];
  const labels = {
    straight: 'ตรง', curve: 'โค้ง', station: 'สถานี', water: 'ลอยน้ำ', invisible: 'ล่องหน',
    highspeed: 'เร็วสูง', elevated: 'ยกระดับ', gold: 'ทอง', booster: 'เร่ง', neon: 'นีออน',
    loop: 'วงวน', corkscrew: 'เกลียว', drop: 'ลงชัน', deco_tree: 'ต้นไม้', deco_lamp: 'โคม', deco_bench: 'ม้า', remove: 'รื้อ',
  };
  buildTools.innerHTML = '';
  for (const id of pieces) {
    const b = document.createElement('button');
    b.className = 'piece' + (state.piece === id ? ' active' : '');
    b.textContent = labels[id];
    const need = C.TRACK_NEED[id];
    if (need && !canUse(need)) b.style.opacity = '0.4';
    b.onclick = () => { state.piece = id; renderBuildTools(); };
    buildTools.appendChild(b);
  }
}

function tryPlace(e) {
  const rec = pickTile(e);
  if (!rec || !rec.inPlot) return toast('วางได้เฉพาะในที่ดิน / Only on a plot');
  if (!state.plot || rec.px !== state.plot[0] || rec.pz !== state.plot[1]) return toast('วางได้เฉพาะที่ดินตัวเอง / Only on your plot');
  const pk = C.plotKey(rec.px, rec.pz);
  const plot = state.plots[pk];
  if (!plot) return;
  const key = rec.tx + ',' + rec.tz;
  const wet = C.isWaterTile(rec.tx, rec.tz);
  if (state.piece === 'remove') {
    const old = plot.tiles[key];
    if (!old) return;
    const price = C.PRICES[old.type] || 0;
    const back = Math.floor(price * C.REFUND);
    delete plot.tiles[key];
    state.coins += back;
    toast('รื้อแล้ว คืน 🪙' + back + ' / Removed, refunded ' + back);
  } else {
    const type = state.piece;
    const need = C.TRACK_NEED[type];
    if (need && !canUse(need)) return toast('ยังไม่ปลดล็อก / Locked');
    if (type === 'water' && !wet) return toast('รางลอยน้ำวางได้เฉพาะบนน้ำ / Water track only on water');
    if (type !== 'water' && wet) return toast('ชิ้นนี้วางบนน้ำไม่ได้ ใช้รางลอยน้ำ / Use water track on water');
    if (plot.tiles[key] && plot.tiles[key].type === type) {
      plot.tiles[key].rot = (plot.tiles[key].rot + 1) % C.maxRot(type);
    } else if (plot.tiles[key]) {
      return toast('มีชิ้นอยู่แล้ว กดรื้อหรือแตะชิ้นเดียวกันเพื่อหมุน / Occupied — remove or rotate');
    } else {
      // already paid in shop for one piece; placing consumes the "held" piece and auto-rebuy if coins allow? 
      // Simpler: shop buy only selects type; each place charges price.
      // I already charged on buy. To allow multiple, charge on place instead.
      // Revert: I charged on buy. For better UX charge on place only.
      plot.tiles[key] = { type, rot: state.ghostRot };
    }
  }
  send({ t: 'build', plot: state.plot, tiles: plot.tiles, coins: state.coins });
  persistLocal();
  rebuildTracks();
  collectTrains();
  rebuildTrainMeshes();
  updateHUD();
}

// Charge on place, not on shop select — patch buy() piece branch already deducted.
// I'll add a flag: if last buy deducted, first place is prepaid.
let prepaid = null;
const _buy = buy;
// leave as-is: after buying a piece we deducted once; subsequent places should deduct too.
const origTry = tryPlace;

function pointerToNDC(e) {
  const src = (e.changedTouches && e.changedTouches[0]) || (e.touches && e.touches[0]) || e;
  const rect = canvas.getBoundingClientRect();
  const x = (src.clientX - rect.left) / Math.max(1, rect.width);
  const y = (src.clientY - rect.top) / Math.max(1, rect.height);
  return new THREE.Vector2(x * 2 - 1, -(y * 2 - 1));
}

function pickWorldOnPlane(e) {
  const r = new THREE.Raycaster();
  r.setFromCamera(pointerToNDC(e), camera);
  const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  const hit = new THREE.Vector3();
  if (!r.ray.intersectPlane(plane, hit)) return null;
  return hit;
}

function pickTile(e) {
  const hit = pickWorldOnPlane(e);
  if (!hit) return null;
  return C.worldToTile(hit.x, hit.z);
}

function trackUserData(obj) {
  let o = obj;
  while (o) {
    const u = o.userData;
    if (u && u.tx != null && u.tz != null && u.px != null && u.pz != null) return u;
    o = o.parent;
  }
  return null;
}

function pickOwnTrackMesh(e) {
  if (!state.plot) return null;
  const ray = new THREE.Raycaster();
  ray.setFromCamera(pointerToNDC(e), camera);
  ray.params.Line = { threshold: 0.35 };
  const hits = ray.intersectObjects(trackGroup.children, true);
  const [opx, opz] = state.plot;
  for (const h of hits) {
    const u = trackUserData(h.object);
    if (u && u.px === opx && u.pz === opz) {
      return { px: u.px, pz: u.pz, tx: u.tx, tz: u.tz, inPlot: true, fromMesh: true, type: u.type };
    }
  }
  return null;
}

function nearestOwnTileWithPiece(worldX, worldZ, maxTiles = 2) {
  if (!state.plot) return null;
  const [opx, opz] = state.plot;
  const plot = state.plots[C.plotKey(opx, opz)];
  if (!plot || !plot.tiles) return null;
  const maxD = maxTiles * C.TILE + 0.15;
  let best = null, bestD = maxD;
  for (const [k, tile] of Object.entries(plot.tiles)) {
    if (!tile) continue;
    const [tx, tz] = k.split(',').map(Number);
    const c = C.tileWorld(opx, opz, tx, tz);
    const d = Math.hypot(c.x - worldX, c.z - worldZ);
    if (d < bestD) {
      bestD = d;
      best = { px: opx, pz: opz, tx, tz, inPlot: true, snapped: true, type: tile.type };
    }
  }
  return best;
}

function pickBuildTarget(e, mode) {
  if (mode === 'remove' || mode === 'edit') {
    const mesh = pickOwnTrackMesh(e);
    if (mesh) return mesh;
  }
  const rec = pickTile(e);
  if (mode === 'place') return rec;
  if (rec && rec.inPlot && state.plot && rec.px === state.plot[0] && rec.pz === state.plot[1]) return rec;
  const hit = pickWorldOnPlane(e);
  if (hit) {
    const snap = nearestOwnTileWithPiece(hit.x, hit.z, 2);
    if (snap) return snap;
  }
  return rec;
}

function canPlaceOn(rec) {
  if (!rec) return { ok: false, reason: 'วางไม่ได้ / Cannot place here' };
  if (!rec.inPlot) return { ok: false, reason: 'วางได้เฉพาะในที่ดิน ไม่ใช่บนถนน / Only on a plot, not the road' };
  if (!state.plot || rec.px !== state.plot[0] || rec.pz !== state.plot[1]) {
    const other = rec.inPlot && state.plots[C.plotKey(rec.px, rec.pz)];
    const who = other ? (other.name || 'ผู้เล่นอื่น / another player') : ('แปลง (' + rec.px + ',' + rec.pz + ')');
    return { ok: false, reason: 'นี่ไม่ใช่ที่ดินของคุณ (' + who + ') / Not your plot' };
  }
  return { ok: true, reason: '' };
}

function isBuildUi(el) {
  if (!el || el === canvas) return false;
  return !!(el.closest && el.closest('button, input, textarea, select, .sheet, .modal, #btn-col, #joy, #name-modal, #shop, .piece, .tool, #build-hint'));
}

// Fix placement pricing: charge when placing a new tile (shop only selects).
// I'll adjust buy() piece branch by monkeypatch:
const buyPieceIds = new Set(C.SHOP.filter((s) => s.kind === 'piece').map((s) => s.id));

function whereLabel() {
  const rec = C.worldToTile(state.pos.x, state.pos.z);
  if (!rec || !rec.inPlot) return 'คุณอยู่: ถนน / You are: road';
  if (state.plot && rec.px === state.plot[0] && rec.pz === state.plot[1]) {
    const mine = state.plots[C.plotKey(rec.px, rec.pz)];
    if (mine && mine.owner === ME.id) return 'คุณอยู่: ที่ดินของคุณ / You are: your plot';
  }
  const p = state.plots[C.plotKey(rec.px, rec.pz)];
  const nm = p && p.name ? String(p.name).replace(' · ที่ดิน', '') : 'ว่าง / empty';
  return 'คุณอยู่: ที่ของ ' + nm + " / You are: " + nm + "'s plot";
}

function updateHUD() {
  coinVal.textContent = Math.floor(state.coins);
  if (state.plot) plotChip.textContent = 'ที่ดิน (' + state.plot[0] + ',' + state.plot[1] + ') / Your plot';
  if (whereChip) whereChip.textContent = whereLabel();
  const tr = nearestTrain();
  state.nearTrain = tr;
  if (state.riding) rideBtn.innerHTML = 'ลงรถไฟ<br>Exit';
  else rideBtn.innerHTML = 'ขึ้นรถไฟ<br>Ride';
}

// charge-on-place: wrap after shop select without deduct — I'll patch at runtime below after start
// Actually rewrite tryPlace charging: if new tile, deduct PRICES[type] unless prepaid matches
function placeChargeAndBuild(e) {
  const removing = state.piece === 'remove';
  const rec = pickBuildTarget(e, removing ? 'remove' : 'edit');
  const check = canPlaceOn(rec);
  if (!check.ok) return toast(check.reason);
  const pk = C.plotKey(rec.px, rec.pz);
  const plot = state.plots[pk];
  if (!plot) return toast('ไม่พบข้อมูลที่ดิน / Plot data missing');
  plot.tiles = plot.tiles || {};
  const key = rec.tx + ',' + rec.tz;
  const wet = C.isWaterTile(rec.tx, rec.tz);
  if (state.piece === 'remove') {
    const old = plot.tiles[key];
    if (!old) return toast('ช่องนี้ว่างอยู่ ไม่มีอะไรให้รื้อ / Empty tile, nothing to remove');
    const price = C.PRICES[old.type] || 0;
    const back = Math.floor(price * C.REFUND);
    delete plot.tiles[key];
    state.coins += back;
    toast('รื้อแล้ว คืน 🪙' + back + ' / Removed, refunded ' + back);
  } else {
    const type = state.piece;
    const need = C.TRACK_NEED[type];
    if (need && !canUse(need)) return toast('ยังไม่ปลดล็อกชิ้นนี้ / Piece is locked');
    if (type === 'water' && !wet) return toast('รางลอยน้ำวางได้เฉพาะบนน้ำ / Water track only on water');
    if (type !== 'water' && wet) return toast('ชิ้นนี้วางบนน้ำไม่ได้ ใช้รางลอยน้ำ / Use water track on water');
    if (!plot.tiles[key] || plot.tiles[key].type !== type) {
      const raw = C.worldPath(rec.px, rec.pz, rec.tx, rec.tz, type, state.ghostRot, { raw: true });
      if (!C.pathFitsPlot(raw, rec.px, rec.pz, 0.12)) {
        return toast('ชิ้นนี้ล้นออกนอกแปลง วางด้านในกว่านี้ / This piece would overhang the road — place further inside');
      }
    }
    if (plot.tiles[key] && plot.tiles[key].type === type) {
      plot.tiles[key].rot = (plot.tiles[key].rot + 1) % C.maxRot(type);
      state.ghostRot = plot.tiles[key].rot;
      toast('หมุนชิ้นแล้ว / Rotated');
    } else if (plot.tiles[key]) {
      return toast('มีชิ้นอยู่แล้ว กดรื้อหรือแตะชิ้นเดียวกันเพื่อหมุน / Occupied — remove or rotate');
    } else {
      const price = C.PRICES[type] || 0;
      if (state.coins < price) return toast('เหรียญไม่พอ / Not enough coins');
      state.coins -= price;
      plot.tiles[key] = { type, rot: state.ghostRot };
      toast('วางแล้ว −🪙' + price + ' / Placed');
    }
  }
  send({ t: 'build', plot: state.plot, tiles: plot.tiles, coins: state.coins });
  persistLocal();
  rebuildTracks();
  collectTrains();
  rebuildTrainMeshes();
  updateHUD();
}
// replace tryPlace usage
canvas.addEventListener('pointerdown', () => {}, { once: true });


const FLIP_DUR = 1.05;
const otherFlips = new Map();
const _Y = new THREE.Vector3(0, 1, 0);
const _X = new THREE.Vector3(1, 0, 0);

function easeInOutCam(t) {
  t = Math.max(0, Math.min(1, t));
  return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
}
function isStuntType(type) {
  return type === 'loop' || type === 'corkscrew' || type === 'drop';
}
function flipProgress(fl) {
  if (!fl) return 0;
  return easeInOutCam(fl.t / Math.max(0.001, fl.dur));
}
function startFlip() {
  if (state.flip) return false;
  const shopOpen = shopEl && !shopEl.classList.contains('hidden');
  const nameOpen = document.getElementById('name-modal') && !document.getElementById('name-modal').hasAttribute('hidden') && document.getElementById('name-modal').classList.contains('show');
  if (shopOpen || nameOpen) return false;
  if (!state.riding && !state.grounded) return false;
  if (!state.riding) {
    state.velY = 8.4;
    state.grounded = false;
  }
  state.flip = { t: 0, dur: FLIP_DUR };
  send({ t: 'flip' });
  if (state.cam360) beginFlipCine();
  return true;
}
function tickFlips(dt) {
  if (state.flip) {
    state.flip.t += dt;
    if (state.flip.t >= state.flip.dur) {
      state.flip = null;
      if (state.cine && state.cine.kind === 'flip') beginCamReturn();
    }
  }
  for (const [id, fl] of otherFlips) {
    fl.t += dt;
    if (fl.t >= fl.dur) otherFlips.delete(id);
  }
}
function applyFlipQuat(base) {
  const q = base.clone();
  if (state.flip) {
    q.multiply(new THREE.Quaternion().setFromAxisAngle(_X, flipProgress(state.flip) * Math.PI * 2));
  }
  return q;
}
function stuntSpan(tr) {
  if (!tr || !tr.path || !tr._d) return null;
  let i = 1;
  while (i < tr._d.length && tr._d[i] < tr.s) i++;
  const idx = Math.max(0, i - 1);
  const a = tr.path[idx];
  if (!a || !isStuntType(a.type)) return null;
  const key = (a.tx ?? '') + ',' + (a.tz ?? '') + ':' + (a.type || '');
  let i0 = idx, i1 = idx;
  while (i0 > 0) {
    const p = tr.path[i0 - 1];
    if (((p.tx ?? '') + ',' + (p.tz ?? '') + ':' + (p.type || '')) !== key) break;
    i0--;
  }
  while (i1 < tr.path.length - 1) {
    const p = tr.path[i1 + 1];
    if (((p.tx ?? '') + ',' + (p.tz ?? '') + ':' + (p.type || '')) !== key) break;
    i1++;
  }
  const s0 = tr._d[i0], s1 = tr._d[Math.min(i1, tr._d.length - 1)] || (s0 + 1);
  const pr = (tr.s - s0) / Math.max(0.001, s1 - s0);
  return { type: a.type, key, p: Math.max(0, Math.min(1, pr)), i0, i1 };
}
function orbitPos(look, angle, radius, y) {
  const pos = new THREE.Vector3(
    look.x + Math.sin(angle) * radius,
    Math.max(1.35, y),
    look.z + Math.cos(angle) * radius,
  );
  return pos;
}
function beginPieceCine(span, follow) {
  const look = follow.look;
  const offx = camera.position.x - look.x, offz = camera.position.z - look.z;
  state.cine = {
    kind: 'piece',
    type: span.type,
    key: span.key,
    angle0: Math.atan2(offx, offz),
    radius: Math.max(4.6, Math.min(7.8, Math.hypot(offx, offz) || 5.8)),
    startY: Math.max(1.35, camera.position.y),
  };
}
function beginFlipCine() {
  const look = new THREE.Vector3(state.pos.x, state.pos.y + 1.15, state.pos.z);
  const offx = camera.position.x - look.x, offz = camera.position.z - look.z;
  state.cine = {
    kind: 'flip',
    t: 0,
    dur: FLIP_DUR,
    angle0: Math.atan2(offx, offz),
    radius: Math.max(4.2, Math.min(7.2, Math.hypot(offx, offz) || 5.4)),
    startY: Math.max(1.35, camera.position.y),
  };
}
function beginCamReturn() {
  state.cine = {
    kind: 'return',
    t: 0,
    dur: 0.5,
    from: camera.position.clone(),
    fromQ: camera.quaternion.clone(),
  };
}
function applyFollowCam(dt, follow, snap) {
  if (snap) camera.position.copy(follow.pos);
  else camera.position.lerp(follow.pos, 1 - Math.pow(follow.ride ? 0.001 : 0.0008, dt));
  camera.up.copy(follow.up);
  if (follow.ride) {
    const tmp = new THREE.Matrix4().lookAt(camera.position, follow.look, follow.up);
    const tq = new THREE.Quaternion().setFromRotationMatrix(tmp);
    camera.quaternion.slerp(tq, 0.2);
  } else {
    camera.lookAt(follow.look.x, follow.look.y, follow.look.z);
  }
}
function applyCineCam(dt, follow) {
  const cine = state.cine;
  if (!cine) return applyFollowCam(dt, follow, false);
  if (cine.kind === 'return') {
    cine.t += dt;
    const u = easeInOutCam(cine.t / cine.dur);
    camera.position.lerpVectors(cine.from, follow.pos, u);
    camera.position.y = Math.max(1.35, camera.position.y);
    camera.up.copy(follow.up);
    const tmp = new THREE.Matrix4().lookAt(camera.position, follow.look, follow.up);
    const tq = new THREE.Quaternion().setFromRotationMatrix(tmp);
    if (cine.fromQ) camera.quaternion.copy(cine.fromQ).slerp(tq, u);
    else camera.quaternion.copy(tq);
    if (cine.t >= cine.dur) state.cine = null;
    return;
  }
  let u = 0, type = cine.type || 'flip';
  if (cine.kind === 'flip') {
    cine.t = (state.flip ? state.flip.t : cine.dur);
    u = easeInOutCam(Math.min(1, cine.t / cine.dur));
  } else if (cine.kind === 'piece') {
    const tr = state.trains.find((t) => t.id === state.riding);
    const span = stuntSpan(tr);
    if (!span || span.key !== cine.key) {
      beginCamReturn();
      return applyCineCam(dt, follow);
    }
    u = easeInOutCam(span.p);
    type = span.type;
  }
  const ang = cine.angle0 + Math.PI * 2 * u;
  const lift = Math.sin(Math.PI * u) * (type === 'drop' ? 3.4 : type === 'loop' ? 2.8 : 2.2);
  const y = Math.max(1.35, follow.look.y + 1.55 + lift);
  const dest = orbitPos(follow.look, ang, cine.radius, y);
  // ease in at the start of a piece so we don't pop
  if (cine.kind === 'piece' && u < 0.08) {
    const k = easeInOutCam(u / 0.08);
    dest.lerpVectors(follow.pos, dest, k);
  }
  camera.position.lerp(dest, 1 - Math.pow(0.0004, dt));
  camera.position.y = Math.max(1.35, camera.position.y);
  camera.up.set(0, 1, 0);
  camera.lookAt(follow.look.x, follow.look.y, follow.look.z);
}
function updateCineState(follow) {
  if (!state.cam360) {
    if (state.cine && state.cine.kind !== 'return') beginCamReturn();
    return;
  }
  if (state.flip) return; // flip cine owns the camera
  if (state.riding) {
    const tr = state.trains.find((t) => t.id === state.riding);
    const span = stuntSpan(tr);
    if (span) {
      if (!state.cine || state.cine.kind !== 'piece' || state.cine.key !== span.key) beginPieceCine(span, follow);
      return;
    }
  }
  if (state.cine && state.cine.kind === 'piece') beginCamReturn();
}
function walkFollowTarget() {
  const back = new THREE.Vector3(Math.sin(camRig.yaw) * 6.2, 0, Math.cos(camRig.yaw) * 6.2);
  const camPos = new THREE.Vector3(state.pos.x + back.x, state.pos.y + 2.4 - camRig.pitch * 2, state.pos.z + back.z);
  const look = new THREE.Vector3(state.pos.x, state.pos.y + 1.2, state.pos.z);
  return { pos: camPos, look, up: _Y.clone(), ride: false };
}
function rideFollowTarget(tr, q) {
  const up = new THREE.Vector3(0, 1, 0).applyQuaternion(q);
  const fw = new THREE.Vector3(0, 0, 1).applyQuaternion(q);
  const camPos = new THREE.Vector3().copy(tr.pos).addScaledVector(up, 1.8).addScaledVector(fw, -4.2);
  const look = new THREE.Vector3().copy(tr.pos).addScaledVector(up, 1.1).addScaledVector(fw, 3);
  return { pos: camPos, look, up, ride: true };
}

// ---------- movement & camera ----------
const down = new THREE.Vector3(0, -1, 0);
function tick(dt) {
  tickFlips(dt);
  // trains
  for (const tr of state.trains) {
    advanceTrain(tr, dt);
    if (tr.mesh && tr.pos) {
      tr.mesh.position.set(tr.pos.x, tr.pos.y, tr.pos.z);
      if (tr.quat) tr.mesh.quaternion.copy(tr.quat);
    }
  }

  if (state.riding) {
    const tr = state.trains.find((t) => t.id === state.riding);
    if (tr && tr.pos) {
      const q = tr.quat || new THREE.Quaternion();
      const up = new THREE.Vector3(0, 1, 0).applyQuaternion(q);
      const fw = new THREE.Vector3(0, 0, 1).applyQuaternion(q);
      state.pos.set(tr.pos.x, tr.pos.y, tr.pos.z).addScaledVector(up, 0.85);
      myAvatar.position.copy(state.pos);
      myAvatar.quaternion.copy(applyFlipQuat(q));
      const follow = rideFollowTarget(tr, q);
      updateCineState(follow);
      if (state.cine && (state.cam360 || state.cine.kind === 'return')) applyCineCam(dt, follow);
      else applyFollowCam(dt, follow, false);
    }
  } else {
    let ix = state.joy.x, iz = state.joy.y;
    if (state.keys.KeyA || state.keys.ArrowLeft) ix -= 1;
    if (state.keys.KeyD || state.keys.ArrowRight) ix += 1;
    if (state.keys.KeyW || state.keys.ArrowUp) iz -= 1;
    if (state.keys.KeyS || state.keys.ArrowDown) iz += 1;
    const len = Math.hypot(ix, iz);
    if (len > 1) { ix /= len; iz /= len; }
    const speed = 7.5;
    const ca = Math.cos(camRig.yaw), sa = Math.sin(camRig.yaw);
    const dx = ix * ca + iz * sa;
    const dz = -ix * sa + iz * ca;
    state.pos.x += dx * speed * dt;
    state.pos.z += dz * speed * dt;
    state.velY -= 22 * dt;
    state.pos.y += state.velY * dt;
    if (state.pos.y <= 1.1) { state.pos.y = 1.1; state.velY = 0; state.grounded = true; }
    if (len > 0.1) state.yaw = Math.atan2(dx, dz);
    myAvatar.position.copy(state.pos);
    myAvatar.position.y = state.pos.y;
    const baseQ = new THREE.Quaternion().setFromAxisAngle(_Y, state.yaw);
    if (state.flip) myAvatar.quaternion.copy(applyFlipQuat(baseQ));
    else myAvatar.quaternion.slerp(baseQ, 0.25);
    const follow = walkFollowTarget();
    updateCineState(follow);
    if (state.cine && (state.cam360 || state.cine.kind === 'return')) applyCineCam(dt, follow);
    else {
      if (state.snapCam) { applyFollowCam(dt, follow, true); state.snapCam = false; }
      else applyFollowCam(dt, follow, false);
    }
  }

  // other players
  for (const [id, p] of Object.entries(state.players)) {
    if (id === ME.id) continue;
    let av = otherAvatars.get(id);
    if (!av) {
      av = makeAvatar(p.color || C.colorFromId(id), p.name);
      otherAvatars.set(id, av);
      avatarGroup.add(av);
    }
    av.position.lerp(new THREE.Vector3(p.x, p.y, p.z), 0.35);
    const oq = new THREE.Quaternion().setFromAxisAngle(_Y, p.ry || 0);
    const ofl = otherFlips.get(id);
    if (ofl) oq.multiply(new THREE.Quaternion().setFromAxisAngle(_X, flipProgress(ofl) * Math.PI * 2));
    av.quaternion.copy(oq);
  }
  for (const [id, av] of otherAvatars) {
    if (!state.players[id]) { avatarGroup.remove(av); otherAvatars.delete(id); }
  }

  myAvatar.visible = !state.riding || !!state.flip;
  renderer.render(scene, camera);
}

let last = performance.now(), accSend = 0;
function loop(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  tick(dt);
  // neon/rainbow pulse
  const hue = (now * 0.08) % 360;
  trackGroup.traverse((obj) => {
    if (obj.material && obj.material.userData && obj.material.userData.neon) {
      obj.material.color.setHSL(((hue / 360) + (obj.id % 7) * 0.08) % 1, 1, 0.55);
    }
  });
  const ar = C.AUTORUN[state.upgrades.autorun] || C.AUTORUN[0];
  if (ar.coins) {
    state.autoAcc += dt;
    if (state.autoAcc >= ar.every) {
      state.autoAcc = 0;
      award(ar.coins, 'รายได้พาสซีฟ +' + ar.coins + ' / Auto-run +' + ar.coins);
    }
  }
  accSend += dt;
  if (accSend > 0.1) {
    accSend = 0;
    send({ t: 'pos', x: state.pos.x, y: state.pos.y, z: state.pos.z, ry: state.yaw, sitting: !!state.riding });
  }
  requestAnimationFrame(loop);
}

function projectWorld(x, y, z) {
  camera.updateMatrixWorld(true);
  const v = new THREE.Vector3(x, y, z).project(camera);
  const rect = canvas.getBoundingClientRect();
  return {
    x: (v.x * 0.5 + 0.5) * rect.width + rect.left,
    y: (-v.y * 0.5 + 0.5) * rect.height + rect.top,
    visible: v.z < 1 && v.x >= -1.2 && v.x <= 1.2 && v.y >= -1.2 && v.y <= 1.2,
  };
}

window.__trainDebug = {
  tiles() {
    const pk = state.plot ? C.plotKey(state.plot[0], state.plot[1]) : '';
    const tiles = (pk && state.plots[pk] && state.plots[pk].tiles) || {};
    return { plot: state.plot, coins: state.coins, tiles, keys: Object.keys(tiles) };
  },
  tileScreen(tx, tz) {
    if (!state.plot) return null;
    const c = C.tileWorld(state.plot[0], state.plot[1], tx, tz);
    return Object.assign(projectWorld(c.x, 0.35, c.z), { tx, tz, wx: c.x, wz: c.z });
  },
  outsideScreen(tx, tz, outTiles = 1.2) {
    if (!state.plot) return null;
    const [px, pz] = state.plot;
    const c = C.tileWorld(px, pz, tx, tz);
    let ox = c.x, oz = c.z;
    const b = C.plotBounds(px, pz);
    const mid = (b.minX + b.maxX) / 2;
    const midz = (b.minZ + b.maxZ) / 2;
    if (tx <= 1) ox = b.minX - outTiles * C.TILE;
    else if (tx >= C.PLOT - 2) ox = b.maxX + outTiles * C.TILE;
    else if (tz <= 1) oz = b.minZ - outTiles * C.TILE;
    else if (tz >= C.PLOT - 2) oz = b.maxZ + outTiles * C.TILE;
    else if (Math.abs(c.x - mid) > Math.abs(c.z - midz)) ox = c.x < mid ? b.minX - outTiles * C.TILE : b.maxX + outTiles * C.TILE;
    else oz = c.z < midz ? b.minZ - outTiles * C.TILE : b.maxZ + outTiles * C.TILE;
    return Object.assign(projectWorld(ox, 0.2, oz), { tx, tz, wx: ox, wz: oz });
  },
  cam() {
    const tr = state.trains.find((t) => t.id === state.riding);
    const span = tr ? stuntSpan(tr) : null;
    const q = myAvatar.quaternion;
    return {
      cam360: state.cam360,
      riding: state.riding,
      peekType: tr && tr._peekType,
      stunt: span,
      flip: state.flip && { t: state.flip.t, dur: state.flip.dur, p: flipProgress(state.flip) },
      cine: state.cine && { kind: state.cine.kind, type: state.cine.type, key: state.cine.key },
      camPos: [camera.position.x, camera.position.y, camera.position.z],
      lookPos: [state.pos.x, state.pos.y + 1.2, state.pos.z],
      lookY: state.pos.y,
      avatarQ: [q.x, q.y, q.z, q.w],
      avatarVisible: myAvatar.visible,
      camY: camera.position.y,
    };
  },
  setCam360(on) { setCam360(!!on); return this.cam(); },
  startFlip() { return { started: startFlip(), cam: this.cam() }; },
  trains() {
    const pk = state.plot ? C.plotKey(state.plot[0], state.plot[1]) : '';
    const list = (state.trains || []).map((tr) => {
      const st = (tr.path || []).find((p) => p.type === 'station') || (tr.path && tr.path[0]);
      const dist = (st && tr.pos) ? Math.hypot(tr.pos.x - st.x, tr.pos.z - st.z) : null;
      return {
        id: tr.id, plot: tr.plot, slot: tr.slot || 1, s: tr.s, len: tr._len, auto: tr.auto,
        pos: tr.pos, owner: tr.owner, own: tr.owner === ME.id, stationDist: dist,
        atStation: dist != null && dist < 2.2,
      };
    });
    return {
      coins: state.coins,
      secondTrain: !!(state.upgrades && (state.upgrades.secondTrainPaid === true || state.upgrades.secondTrain === true)),
      plot: state.plot,
      plotOwner: (pk && state.plots[pk] && state.plots[pk].owner) || null,
      me: ME.id,
      mine: !!(pk && state.plots[pk] && state.plots[pk].owner === ME.id),
      mode: state.mode,
      riding: state.riding,
      list,
      own: list.filter((t) => t.own),
    };
  },
  boardTrain(id) {
    const tr = (state.trains || []).find((t) => t.id === id) || nearestTrain();
    if (!tr) return { ok: false, reason: 'no train' };
    if (tr.pos) state.pos.set(tr.pos.x, (tr.pos.y || 0) + 1, tr.pos.z);
    if (state.riding && state.riding !== tr.id) {
      const cur = state.trains.find((x) => x.id === state.riding);
      if (cur) cur.riders.delete(ME.id);
    }
    state.riding = tr.id;
    tr.riders.add(ME.id);
    send({ t: 'ride', on: true, train: tr.id });
    return { ok: true, id: tr.id, slot: tr.slot, s: tr.s, pos: tr.pos };
  },
  buySecondTrain() { buySecondTrain(); return this.trains(); },
  reset(mode) { applyReset(mode === 'fresh' ? 'fresh' : 'keep'); return this.trains(); },
  dismount() {
    if (!state.riding) return { ok: false };
    const tr = state.trains.find((t) => t.id === state.riding);
    state.riding = null;
    if (tr) {
      tr.riders.delete(ME.id);
      const side = new THREE.Vector3(1.2, 0, 0).applyQuaternion(tr.quat || new THREE.Quaternion());
      if (tr.pos) state.pos.set(tr.pos.x + side.x, 1.1, tr.pos.z + side.z);
    }
    send({ t: 'ride', on: false });
    return { ok: true };
  },
  findStuntTrain() {
    for (const tr of state.trains) {
      const types = [...new Set((tr.path || []).map((p) => p.type).filter(isStuntType))];
      if (!types.length) continue;
      return { id: tr.id, plot: tr.plot, types, pos: tr.pos, auto: tr.auto, pathN: (tr.path || []).length, peek: tr._peekType, s: tr.s };
    }
    return null;
  },
  boardStunt(type) {
    const want = type || 'loop';
    let tr = null, idx = -1;
    for (const t of state.trains) {
      const i = (t.path || []).findIndex((p) => p.type === want || (want === 'any' && isStuntType(p.type)));
      if (i >= 0) { tr = t; idx = i; break; }
    }
    if (!tr) return { ok: false, reason: 'no stunt train' };
    if (!tr._d || tr._path !== tr.path) {
      tr._path = tr.path;
      tr._d = [0];
      let acc = 0;
      for (let i = 1; i < tr.path.length; i++) {
        acc += Math.hypot(tr.path[i].x - tr.path[i - 1].x, tr.path[i].y - tr.path[i - 1].y, tr.path[i].z - tr.path[i - 1].z);
        tr._d.push(acc);
      }
      tr._len = acc;
    }
    const seek = Math.max(0, idx - 4);
    tr.s = tr._d[seek] || 0;
    tr.dir = 1;
    if (tr.pos) state.pos.set(tr.pos.x, (tr.pos.y || 0) + 1, tr.pos.z);
    if (state.riding && state.riding !== tr.id) {
      const cur = state.trains.find((x) => x.id === state.riding);
      if (cur) cur.riders.delete(ME.id);
    }
    state.riding = tr.id;
    tr.riders.add(ME.id);
    send({ t: 'ride', on: true, train: tr.id });
    return { ok: true, id: tr.id, plot: tr.plot, type: tr.path[idx].type, seek, s: tr.s };
  },
  standNear(tx, tz) {
    if (!state.plot) return;
    const [px, pz] = state.plot;
    let sx = tx, sz = tz;
    if (tz <= 3) sz = Math.min(C.PLOT - 1, tz + 6);
    else if (tz >= C.PLOT - 4) sz = Math.max(0, tz - 6);
    else if (tx <= 3) sx = Math.min(C.PLOT - 1, tx + 6);
    else if (tx >= C.PLOT - 4) sx = Math.max(0, tx - 6);
    const c = C.tileWorld(px, pz, sx, sz);
    const look = C.tileWorld(px, pz, tx, tz);
    state.pos.set(c.x, 1.1, c.z);
    state.velY = 0;
    // default cam looks toward -Z; if the target is not mostly -Z, yaw so we face it
    const dx = look.x - c.x, dz = look.z - c.z;
    camRig.yaw = Math.atan2(-dx, -dz);
    camRig.pitch = -0.25;
    state.snapCam = true;
    const back = new THREE.Vector3(Math.sin(camRig.yaw) * 6.2, 0, Math.cos(camRig.yaw) * 6.2);
    camera.position.set(state.pos.x + back.x, state.pos.y + 2.4 - camRig.pitch * 2, state.pos.z + back.z);
    camera.up.set(0, 1, 0);
    camera.lookAt(state.pos.x, state.pos.y + 1.2, state.pos.z);
    camera.updateMatrixWorld(true);
    return { stand: [sx, sz], look: [tx, tz], yaw: camRig.yaw, pos: [state.pos.x, state.pos.z] };
  },
};

function start() {
  makeGround();
  seedOffline(); // local seed first so something is visible immediately
  retintGround();
  addBordersAndSigns();
  rebuildTracks();
  collectTrains();
  rebuildTrainMeshes();
  updateHUD();
  connect();
  requestAnimationFrame(loop);
}

// Build placement: listen on the document so a missed canvas target still works.
// Ignore real UI controls. Use pointerup if the pointer didn't drag far (a tap).
let buildPtr = null;
function updateGhostFromEvent(e) {
  if (!state.build) { if (groundState.ghost) groundState.ghost.visible = false; return; }
  const rec = pickBuildTarget(e, state.piece === 'remove' ? 'remove' : 'edit');
  const check = canPlaceOn(rec);
  let ok = check.ok;
  if (ok && rec && state.piece !== 'remove') {
    const plot = state.plots[C.plotKey(rec.px, rec.pz)];
    const tile = plot && plot.tiles && plot.tiles[rec.tx + ',' + rec.tz];
    const wet = C.isWaterTile(rec.tx, rec.tz);
    if (tile && tile.type !== state.piece) ok = false;
    if (state.piece === 'water' ? !wet : wet) ok = false;
  }
  setGhostAt(rec, ok);
}

document.addEventListener('pointerdown', (e) => {
  if (!state.build) return;
  if (e.button != null && e.button !== 0) return;
  if (isBuildUi(e.target)) return;
  buildPtr = { id: e.pointerId, x: e.clientX, y: e.clientY };
  updateGhostFromEvent(e);
}, { capture: true });

document.addEventListener('pointermove', (e) => {
  if (!state.build) return;
  if (isBuildUi(e.target) && !buildPtr) return;
  updateGhostFromEvent(e);
}, { capture: true, passive: true });

document.addEventListener('pointerup', (e) => {
  if (!state.build) return;
  if (!buildPtr || buildPtr.id !== e.pointerId) return;
  const dx = e.clientX - buildPtr.x, dy = e.clientY - buildPtr.y;
  buildPtr = null;
  if (isBuildUi(e.target)) return;
  if (dx * dx + dy * dy > 18 * 18) return; // drag, not a tap
  placeChargeAndBuild(e);
}, { capture: true });

document.addEventListener('pointercancel', () => { buildPtr = null; }, { capture: true });

// name modal
const nameModal = document.getElementById('name-modal');
const nameInput = document.getElementById('name-input');
const nameForm = document.getElementById('name-form');
const nameOk = document.getElementById('name-ok');

function randomName() {
  return 'ผู้เล่น' + (1000 + Math.floor(Math.random() * 9000));
}

function hideNameModal() {
  if (!nameModal) return;
  nameModal.classList.remove('show');
  nameModal.setAttribute('hidden', '');
  nameModal.style.display = 'none';
  try { nameInput && nameInput.blur(); } catch {}
}

function setAvatarName(g, name) {
  const tag = g && g.userData && g.userData.tag;
  const tex = tag && tag.material && tag.material.map;
  const cv = tex && tex.image;
  if (!cv || !cv.getContext) return;
  const ctx = cv.getContext('2d');
  ctx.clearRect(0, 0, 256, 64);
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  ctx.fillRect(0, 8, 256, 48);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 24px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText((name || '???').slice(0, 18), 128, 32);
  tex.needsUpdate = true;
}

function submitName(e) {
  if (e) {
    e.preventDefault();
    e.stopPropagation();
  }
  let n = '';
  try { n = (nameInput && nameInput.value || '').trim(); } catch {}
  if (!n) n = randomName();
  ME.name = n.slice(0, 16);
  try { if (nameInput) nameInput.value = ME.name; } catch {}
  try { localStorage.setItem('may-train-name', ME.name); } catch {}
  hideNameModal();
  try { setAvatarName(myAvatar, ME.name); } catch {}
  startIfNeeded();
}

let started = false;
function startIfNeeded() {
  if (started) {
    send({ t: 'join', id: ME.id, name: ME.name });
    return;
  }
  started = true;
  start();
}

// Start the world immediately so Play never waits on WebSocket or a later start() call.
// If WS is down, connect() already falls back to single-player + NPC plots.
try { startIfNeeded(); } catch (err) { console.error(err); }

if (ME.name) {
  nameInput.value = ME.name;
  hideNameModal();
} else {
  nameInput.value = '';
  nameModal.classList.add('show');
  nameModal.removeAttribute('hidden');
  nameModal.style.display = '';
}


const resetModal = document.getElementById('reset-modal');
function openResetModal(e) {
  if (e) { e.preventDefault(); e.stopPropagation(); }
  if (!resetModal) return;
  resetModal.classList.add('show');
  resetModal.removeAttribute('hidden');
  resetModal.style.display = '';
}
function hideResetModal() {
  if (!resetModal) return;
  resetModal.classList.remove('show');
  resetModal.setAttribute('hidden', '');
  resetModal.style.display = 'none';
}
function applyReset(mode) {
  if (mode !== 'keep' && mode !== 'fresh') return hideResetModal();
  if (!state.plot) { hideResetModal(); return toast('ยังไม่มีที่ดิน / No plot yet'); }
  const pk = C.plotKey(state.plot[0], state.plot[1]);
  const plot = state.plots[pk];
  if (!plot || (plot.owner && plot.owner !== ME.id)) {
    hideResetModal();
    return toast('ไม่ใช่ที่ดินของคุณ / Not your plot');
  }
  plot.tiles = C.starterLoop();
  if (mode === 'fresh') {
    state.coins = C.START_COINS;
    state.earned = 0;
    state.unlocks = C.defaultUnlocks();
    state.upgrades = C.defaultUpgrades();
    state.speedTier = 0;
    plot.secondTrain = false;
  }
  send({ t: 'reset', mode });
  persistLocal();
  rebuildTracks();
  collectTrains();
  rebuildTrainMeshes();
  updateHUD();
  renderShop();
  renderBuildTools();
  hideResetModal();
  toggleShop(false);
  toast(mode === 'fresh'
    ? 'เริ่มใหม่ด้วย 50 เหรียญ / Started over with 50 coins'
    : 'รางถูกรีเซ็ต เก็บเหรียญไว้ / Tracks reset, coins kept');
}

function bindActivate(el, fn) {
  if (!el) return;
  const go = (e) => { fn(e); };
  el.addEventListener('click', go);
  el.addEventListener('pointerup', (e) => {
    if (e.button != null && e.button !== 0) return;
    go(e);
  });
  el.addEventListener('touchend', (e) => {
    // prevent the 300ms ghost click / keyboard-dismiss tap loss on iOS
    e.preventDefault();
    go(e);
  }, { passive: false });
}

if (nameForm) nameForm.addEventListener('submit', submitName);
const resetKeep = document.getElementById('reset-keep');
const resetFresh = document.getElementById('reset-fresh');
const resetCancel = document.getElementById('reset-cancel');
if (resetKeep) bindActivate(resetKeep, (e) => applyReset('keep'));
if (resetFresh) bindActivate(resetFresh, (e) => applyReset('fresh'));
if (resetCancel) bindActivate(resetCancel, (e) => { if (e) { e.preventDefault(); e.stopPropagation(); } hideResetModal(); });
const flipBtn = document.getElementById('btn-flip');
if (flipBtn) bindActivate(flipBtn, (e) => { if (e) { e.preventDefault(); e.stopPropagation(); } startFlip(); });
bindActivate(nameOk, submitName);
if (nameInput) {
  nameInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.keyCode === 13) {
      e.preventDefault();
      submitName(e);
    }
  });
}

window.addEventListener('contextmenu', (e) => {
  const typing = e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA');
  if (typing) return;
  e.preventDefault();
});
