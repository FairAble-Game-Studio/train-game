export const TILE = 2;
export const PLOT = 24;
export const GAP = 4;
export const GRID = 6;
export const START_COINS = 50;
export const SECOND_TRAIN_PRICE = 150;
export const EARN_PER_TILE = 1;
export const REFUND = 0.5;

export const PRICES = {
  straight: 5,
  curve: 8,
  station: 20,
  deco_tree: 12,
  deco_lamp: 12,
  deco_bench: 12,
  invisible: 25,
  water: 22,
  unlock_water: 20,
  unlock_invisible: 30,
  unlock_extreme: 60,
  unlock_special: 25,
  loop: 100,
  corkscrew: 90,
  drop: 70,
  highspeed: 28,
  elevated: 30,
  gold: 40,
  booster: 32,
  neon: 28,
};

export const UNLOCK_EARNED = { water: 40, invisible: 80, extreme: 180, special: 50 };

export const BONUS = { loop: 15, corkscrew: 12, drop: 8, gold: 3, neon: 1 };

export const SHOP = [
  { id: 'straight', name: 'รางตรง / Straight', desc: 'รางพื้นฐาน วางได้บนดิน / Basic rail on land', kind: 'piece', price: PRICES.straight },
  { id: 'curve', name: 'รางโค้ง / Curve', desc: 'เลี้ยว 90° บนดิน / 90° turn on land', kind: 'piece', price: PRICES.curve },
  { id: 'station', name: 'สถานี / Station', desc: 'จุดขึ้น-ลงรถไฟ / Boarding platform', kind: 'piece', price: PRICES.station },
  { id: 'deco_tree', name: 'ต้นไม้ / Tree', desc: 'ของตกแต่ง / Decoration', kind: 'piece', price: PRICES.deco_tree },
  { id: 'deco_lamp', name: 'โคมไฟ / Lamp', desc: 'ของตกแต่ง / Decoration', kind: 'piece', price: PRICES.deco_lamp },
  { id: 'deco_bench', name: 'ม้านั่ง / Bench', desc: 'ของตกแต่ง / Decoration', kind: 'piece', price: PRICES.deco_bench },
  { id: 'unlock_water', name: 'ปลดล็อกรางลอยน้ำ / Unlock Water Track', desc: 'ต้องหาเงินรวม 40 เหรียญก่อน / Need 40 coins earned', kind: 'unlock', price: PRICES.unlock_water, need: 'water', tag: 'premium' },
  { id: 'water', name: 'รางลอยน้ำ / Water Track', desc: 'วางบนน้ำได้ เป็นรางโป๊ะลอยน้ำ / Pontoon rails on water only', kind: 'piece', price: PRICES.water, need: 'water', tag: 'premium' },
  { id: 'unlock_invisible', name: 'ปลดล็อกรางล่องหน / Unlock Invisible Track', desc: 'ต้องหาเงินรวม 80 เหรียญก่อน / Need 80 coins earned', kind: 'unlock', price: PRICES.unlock_invisible, need: 'invisible', tag: 'premium' },
  { id: 'invisible', name: 'รางล่องหน / Invisible Track', desc: 'รางโปร่งใส รถไฟเหมือนลอยได้ เห็นเส้นจางตอนโหมดสร้าง / Ghost rails, visible in build mode only', kind: 'piece', price: PRICES.invisible, need: 'invisible', tag: 'premium' },
  { id: 'unlock_extreme', name: 'ปลดล็อกสายโหด / Unlock Extreme Tracks', desc: 'ต้องหาเงินรวม 180 เหรียญก่อน / Need 180 coins earned', kind: 'unlock', price: PRICES.unlock_extreme, need: 'extreme', tag: 'extreme' },
  { id: 'loop', name: 'วงวนหัวทิ่ม / Loop-the-loop', desc: 'วนตั้ง รถไฟและผู้โดยสารกลับหัว โบนัส +15 / Vertical loop, upside down, +15 bonus', kind: 'piece', price: PRICES.loop, need: 'extreme', tag: 'extreme' },
  { id: 'corkscrew', name: 'เกลียวม้วน / Corkscrew', desc: 'ม้วนตัวแบบบาร์เรลโรล โบนัส +12 / Barrel roll, +12 bonus', kind: 'piece', price: PRICES.corkscrew, need: 'extreme', tag: 'extreme' },
  { id: 'drop', name: 'ทางลงชัน / Big Drop', desc: 'ขึ้นเนินแล้วพุ่งลงชัน โบนัส +8 / Hill then steep drop, +8 bonus', kind: 'piece', price: PRICES.drop, need: 'extreme', tag: 'extreme' },
  { id: 'unlock_special', name: 'ปลดล็อกรางพิเศษ / Unlock Special Tracks', desc: 'ต้องหาเงินรวม 50 เหรียญก่อน / Need 50 coins earned', kind: 'unlock', price: PRICES.unlock_special, need: 'special', tag: 'premium' },
  { id: 'highspeed', name: 'รางความเร็วสูง / High-speed Rail', desc: 'รถไฟวิ่งเร็วขึ้นบนรางนี้ (x1.85) / 1.85× speed on this rail', kind: 'piece', price: PRICES.highspeed, need: 'special', tag: 'premium' },
  { id: 'elevated', name: 'รางยกระดับ / Elevated Bridge', desc: 'รางสูง ข้ามทางเดินและรางอื่นได้ / Raised, crosses paths and other track', kind: 'piece', price: PRICES.elevated, need: 'special', tag: 'premium' },
  { id: 'gold', name: 'รางทอง / Gold Track', desc: 'โบนัส +3 เหรียญต่อช่อง สำหรับทุกคนที่นั่งผ่าน / +3 coins per tile for any rider', kind: 'piece', price: PRICES.gold, need: 'special', tag: 'premium' },
  { id: 'booster', name: 'รางเร่ง / Booster Track', desc: 'พุ่งเร็วชั่วคราวหลังเหยียบราง / Speed burst after entering', kind: 'piece', price: PRICES.booster, need: 'special', tag: 'premium' },
  { id: 'neon', name: 'รางนีออน / Neon Rainbow', desc: 'รางสวยสีรุ้ง +1 เหรียญต่อช่อง / Cosmetic rainbow rails, +1 coin per tile', kind: 'piece', price: PRICES.neon, need: 'special', tag: 'premium' },
];

export const NPCS = [
  { plot: [0, 0], name: 'คุณบัว / Bua', color: 0xe85d4c },
  { plot: [5, 0], name: 'น้องเฟิร์น / Fern', color: 0x3cb371 },
  { plot: [0, 5], name: 'ลุงสมชาย / Somchai', color: 0x4a7dff },
  { plot: [5, 5], name: 'พี่มิ้นท์ / Mint', color: 0x9b59d0 },
  { plot: [0, 2], name: 'เจมส์ / James', color: 0xf0a202 },
  { plot: [5, 3], name: 'น้ำฝน / Namfon', color: 0x1abc9c },
  { plot: [2, 0], name: 'ครูแดง / Daeng', color: 0xd7263d },
  { plot: [3, 5], name: 'ดาว / Dao', color: 0x5dade2 },
];

export const DIRS = [
  { x: 0, z: -1 }, // N
  { x: 1, z: 0 },  // E
  { x: 0, z: 1 },  // S
  { x: -1, z: 0 }, // W
];

export function plotKey(px, pz) { return px + ',' + pz; }

export function isWaterTile(tx, tz) {
  // pond + river strip on each plot, away from the default starter loop (tx 8-16, tz 4-11)
  if (tx >= 2 && tx <= 10 && tz >= 16 && tz <= 21) return true;
  if (tx >= 10 && tx <= 21 && tz >= 18 && tz <= 20) return true;
  return false;
}

export function inPlot(tx, tz) {
  return tx >= 0 && tz >= 0 && tx < PLOT && tz < PLOT;
}

export function plotOrigin(px, pz) {
  const stride = (PLOT + GAP) * TILE;
  return {
    x: (px - GRID / 2) * stride,
    z: (pz - GRID / 2) * stride,
  };
}

export function tileWorld(px, pz, tx, tz) {
  const o = plotOrigin(px, pz);
  return { x: o.x + (tx + 0.5) * TILE, z: o.z + (tz + 0.5) * TILE };
}

export function worldToTile(x, z) {
  const stride = PLOT + GAP;
  const fx = x / TILE + (GRID / 2) * stride;
  const fz = z / TILE + (GRID / 2) * stride;
  const px = Math.floor(fx / stride);
  const pz = Math.floor(fz / stride);
  const tx = Math.floor(fx - px * stride);
  const tz = Math.floor(fz - pz * stride);
  if (px < 0 || pz < 0 || px >= GRID || pz >= GRID) return null;
  if (tx < 0 || tz < 0 || tx >= PLOT || tz >= PLOT) return { px, pz, tx, tz, inPlot: false, road: true };
  return { px, pz, tx, tz, inPlot: true, road: false };
}

export const SIX_ROT = ['water', 'invisible', 'highspeed', 'elevated', 'gold', 'booster', 'neon'];

export function maxRot(type) {
  if (SIX_ROT.includes(type)) return 6;
  if (type === 'curve' || String(type).startsWith('deco_')) return 4;
  return 2;
}

export function connections(type, rot) {
  const cap = maxRot(type);
  rot = ((rot % cap) + cap) % cap;
  if (SIX_ROT.includes(type)) {
    if (rot < 2) return rot % 2 === 0 ? [0, 2] : [1, 3];
    return [[0, 1], [1, 2], [2, 3], [3, 0]][rot - 2];
  }
  const straightish = ['straight', 'station', 'loop', 'corkscrew', 'drop'];
  if (straightish.includes(type)) return rot % 2 === 0 ? [0, 2] : [1, 3];
  if (type === 'curve') {
    return [[0, 1], [1, 2], [2, 3], [3, 0]][rot];
  }
  return [];
}

export function isTrack(type) {
  return ['straight', 'curve', 'station', 'invisible', 'water', 'loop', 'corkscrew', 'drop', 'highspeed', 'elevated', 'gold', 'booster', 'neon'].includes(type);
}

export const TRACK_NEED = {
  water: 'water', invisible: 'invisible',
  loop: 'extreme', corkscrew: 'extreme', drop: 'extreme',
  highspeed: 'special', elevated: 'special', gold: 'special', booster: 'special', neon: 'special',
};

export function isDeco(type) {
  return String(type).startsWith('deco_');
}

export function trackDuration(type, speed) {
  const base = { loop: 1.85, corkscrew: 1.65, drop: 1.45, station: 0.7, curve: 0.5 };
  const d = base[type] || 0.42;
  return d / Math.max(0.6, speed);
}

function rotPoint(x, y, z, rot) {
  const a = rot * Math.PI / 2;
  const c = Math.cos(a), s = Math.sin(a);
  return { x: x * c + z * s, y, z: -x * s + z * c };
}

function quatFromAxes(forward, up) {
  // orthonormal basis: x = up × forward?  right = forward × up
  const fx = forward.x, fy = forward.y, fz = forward.z;
  const fl = Math.hypot(fx, fy, fz) || 1;
  const F = { x: fx / fl, y: fy / fl, z: fz / fl };
  let ux = up.x, uy = up.y, uz = up.z;
  const d = F.x * ux + F.y * uy + F.z * uz;
  ux -= F.x * d; uy -= F.y * d; uz -= F.z * d;
  const ul = Math.hypot(ux, uy, uz) || 1;
  ux /= ul; uy /= ul; uz /= ul;
  const rx = uy * F.z - uz * F.y;
  const ry = uz * F.x - ux * F.z;
  const rz = ux * F.y - uy * F.x;
  // rotation matrix columns: right, up, forward (Three.js looks -Z, we'll use lookAlong separately)
  const m00 = rx, m01 = ux, m02 = F.x;
  const m10 = ry, m11 = uy, m12 = F.y;
  const m20 = rz, m21 = uz, m22 = F.z;
  const tr = m00 + m11 + m22;
  let qw, qx, qy, qz;
  if (tr > 0) {
    const S = Math.sqrt(tr + 1) * 2;
    qw = 0.25 * S; qx = (m21 - m12) / S; qy = (m02 - m20) / S; qz = (m10 - m01) / S;
  } else if (m00 > m11 && m00 > m22) {
    const S = Math.sqrt(1 + m00 - m11 - m22) * 2;
    qw = (m21 - m12) / S; qx = 0.25 * S; qy = (m01 + m10) / S; qz = (m02 + m20) / S;
  } else if (m11 > m22) {
    const S = Math.sqrt(1 + m11 - m00 - m22) * 2;
    qw = (m02 - m20) / S; qx = (m01 + m10) / S; qy = 0.25 * S; qz = (m12 + m21) / S;
  } else {
    const S = Math.sqrt(1 + m22 - m00 - m11) * 2;
    qw = (m10 - m01) / S; qx = (m02 + m20) / S; qy = (m12 + m21) / S; qz = 0.25 * S;
  }
  return { x: qx, y: qy, z: qz, w: qw };
}

function sampleLine(points, rot) {
  const out = [];
  for (let i = 0; i < points.length; i++) {
    const p = points[i];
    const w = rotPoint(p.x, p.y, p.z, rot);
    const nxt = points[Math.min(i + 1, points.length - 1)];
    const prv = points[Math.max(i - 1, 0)];
    const a = rotPoint(prv.x, prv.y, prv.z, rot);
    const b = rotPoint(nxt.x, nxt.y, nxt.z, rot);
    const fw = { x: b.x - a.x, y: b.y - a.y, z: b.z - a.z };
    const up = p.up ? rotPoint(p.up.x, p.up.y, p.up.z, rot) : { x: 0, y: 1, z: 0 };
    const roll = p.roll || 0;
    // apply roll around forward
    let upV = up;
    if (roll) {
      const fl = Math.hypot(fw.x, fw.y, fw.z) || 1;
      const F = { x: fw.x / fl, y: fw.y / fl, z: fw.z / fl };
      const ul = Math.hypot(upV.x, upV.y, upV.z) || 1;
      upV = { x: upV.x / ul, y: upV.y / ul, z: upV.z / ul };
      const rx = F.y * upV.z - F.z * upV.y;
      const ry = F.z * upV.x - F.x * upV.z;
      const rz = F.x * upV.y - F.y * upV.x;
      const c = Math.cos(roll), s = Math.sin(roll);
      upV = { x: upV.x * c + rx * s, y: upV.y * c + ry * s, z: upV.z * c + rz * s };
    }
    out.push({ x: w.x, y: w.y, z: w.z, q: quatFromAxes(fw, upV), bonus: !!p.bonus });
  }
  return out;
}

export function localPath(type, rot) {
  const cap = maxRot(type);
  rot = ((rot % cap) + cap) % cap;
  const h = 0.28;
  if (type === 'curve' || (SIX_ROT.includes(type) && rot >= 2)) {
    const pathRot = type === 'curve' ? rot : rot - 2;
    const yh = type === 'water' ? 0.42 : type === 'invisible' ? 0.7 : type === 'elevated' ? 1.7 : h;
    const pts = [];
    for (let i = 0; i <= 8; i++) {
      const t = i / 8;
      const a = t * Math.PI / 2;
      pts.push({ x: Math.sin(a) * TILE / 2, y: yh, z: -Math.cos(a) * TILE / 2 });
    }
    return sampleLine(pts, pathRot);
  }
  if (type === 'loop') {
    const R = 2.35, L = TILE, pts = [];
    for (let i = 0; i <= 40; i++) {
      const t = i / 40;
      const a = t * Math.PI * 2;
      const y = R * (1 - Math.cos(a));
      const z = R * Math.sin(a) + (t - 0.5) * L;
      const cy = R, cz = (t - 0.5) * L;
      pts.push({ x: 0, y, z, up: { x: 0, y: cy - y, z: cz - z }, bonus: t > 0.45 && t < 0.55 });
    }
    return sampleLine(pts, rot);
  }
  if (type === 'corkscrew') {
    const L = TILE * 1.15, pts = [];
    for (let i = 0; i <= 36; i++) {
      const t = i / 36;
      const z = (t - 0.5) * L;
      const y = h + 0.85 + 0.55 * Math.sin(t * Math.PI * 2);
      const x = 0.7 * Math.sin(t * Math.PI * 2);
      pts.push({ x, y, z, roll: t * Math.PI * 2, up: { x: 0, y: 1, z: 0 }, bonus: t > 0.4 && t < 0.7 });
    }
    return sampleLine(pts, rot);
  }
  if (type === 'drop') {
    const L = TILE * 1.3, pts = [];
    for (let i = 0; i <= 28; i++) {
      const t = i / 28;
      const z = (t - 0.5) * L;
      let y;
      if (t < 0.38) {
        const u = t / 0.38;
        y = h + 4.2 * (u * u * (3 - 2 * u));
      } else {
        const u = (t - 0.38) / 0.62;
        y = h + 4.2 * (1 - u) * (1 - u);
      }
      pts.push({ x: 0, y, z, bonus: t > 0.5 && t < 0.75 });
    }
    return sampleLine(pts, rot);
  }
  // straight, station, invisible, water, specials
  const y = type === 'water' ? 0.42 : type === 'invisible' ? 0.7 : type === 'elevated' ? 1.7 : h;
  const pts = [
    { x: 0, y, z: -TILE / 2 },
    { x: 0, y, z: 0 },
    { x: 0, y, z: TILE / 2 },
  ];
  return sampleLine(pts, rot);
}

export function plotBounds(px, pz, margin = 0) {
  const o = plotOrigin(px, pz);
  const w = PLOT * TILE;
  return { minX: o.x + margin, maxX: o.x + w - margin, minZ: o.z + margin, maxZ: o.z + w - margin };
}

export function clampPathToPlot(path, px, pz, margin = 0.06) {
  const b = plotBounds(px, pz, margin);
  return path.map((p) => ({
    ...p,
    x: Math.min(b.maxX, Math.max(b.minX, p.x)),
    z: Math.min(b.maxZ, Math.max(b.minZ, p.z)),
  }));
}

export function pathFitsPlot(path, px, pz, slop = 0.12) {
  const b = plotBounds(px, pz, -slop);
  return path.every((p) => p.x >= b.minX && p.x <= b.maxX && p.z >= b.minZ && p.z <= b.maxZ);
}

export function worldPath(px, pz, tx, tz, type, rot, opts = {}) {
  const c = tileWorld(px, pz, tx, tz);
  const raw = localPath(type, rot).map((p) => ({
    x: p.x + c.x,
    y: p.y,
    z: p.z + c.z,
    q: p.q,
    bonus: p.bonus,
    type,
    px, pz, tx, tz,
  }));
  if (opts.raw) return raw;
  return clampPathToPlot(raw, px, pz, 0.06);
}

export function starterLoop() {
  const tiles = {};
  const put = (x, z, type, rot) => { tiles[x + ',' + z] = { type, rot }; };
  for (let x = 10; x <= 13; x++) put(x, 6, 'straight', 1);
  put(14, 6, 'curve', 1);
  put(14, 7, 'straight', 0);
  put(14, 8, 'straight', 0);
  put(14, 9, 'curve', 2);
  for (let x = 13; x >= 10; x--) put(x, 9, 'straight', 1);
  put(9, 9, 'curve', 3);
  put(9, 8, 'straight', 0);
  put(9, 7, 'straight', 0);
  put(9, 6, 'curve', 0);
  put(11, 6, 'station', 1);
  return tiles;
}

export function npcTiles(kind) {
  const t = starterLoop();
  const put = (x, z, type, rot) => { t[x + ',' + z] = { type, rot }; };
  if (kind === 0 || kind === 'water') {
    for (let z = 10; z <= 15; z++) put(9, z, 'straight', 0);
    put(9, 16, 'water', 0);
    put(9, 17, 'water', 0);
    put(9, 18, 'water', 0);
    put(9, 19, 'water', 5);
    put(8, 19, 'water', 1);
    put(7, 19, 'water', 1);
    put(6, 19, 'water', 3);
    put(6, 20, 'water', 2);
    put(7, 20, 'water', 1);
    put(8, 20, 'water', 1);
    put(9, 20, 'water', 4);
    put(9, 14, 'gold', 0);
    put(9, 15, 'booster', 0);
  }
  if (kind === 1 || kind === 'invisible') {
    put(16, 6, 'curve', 0);
    put(16, 5, 'invisible', 0);
    put(16, 4, 'invisible', 0);
    put(16, 3, 'curve', 0);
    put(17, 3, 'invisible', 1);
    put(18, 3, 'invisible', 1);
    put(19, 3, 'curve', 1);
    put(19, 4, 'invisible', 0);
    put(19, 5, 'invisible', 0);
    put(19, 6, 'curve', 2);
    put(18, 6, 'gold', 1);
    put(17, 6, 'neon', 1);
  }
  if (kind === 2 || kind === 'extreme') {
    put(16, 6, 'straight', 1);
    put(17, 6, 'loop', 1);
    put(18, 6, 'corkscrew', 1);
    put(19, 6, 'drop', 1);
    put(20, 6, 'curve', 1);
    put(20, 7, 'straight', 0);
    put(20, 8, 'straight', 0);
    put(20, 9, 'curve', 2);
    put(19, 9, 'straight', 1);
    put(18, 9, 'straight', 1);
    put(17, 9, 'straight', 1);
    put(16, 9, 'straight', 1);
    put(15, 6, 'booster', 1);
    put(15, 9, 'highspeed', 1);
  }
  if (kind === 3 || kind === 'special') {
    put(16, 6, 'highspeed', 1);
    put(17, 6, 'gold', 1);
    put(18, 6, 'booster', 1);
    put(19, 6, 'elevated', 1);
    put(20, 6, 'curve', 1);
    put(20, 7, 'elevated', 0);
    put(20, 8, 'elevated', 0);
    put(20, 9, 'curve', 2);
    put(19, 9, 'neon', 1);
    put(18, 9, 'neon', 1);
    put(17, 9, 'gold', 1);
    put(16, 9, 'highspeed', 1);
  }
  return t;
}

export function colorFromId(id) {
  let h = 0;
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) >>> 0;
  const hue = h % 360;
  const s = 0.65, l = 0.52;
  const a = s * Math.min(l, 1 - l);
  const f = (n) => {
    const k = (n + hue / 30) % 12;
    const c = l - a * Math.max(Math.min(k - 3, 9 - k, 1), -1);
    return Math.round(c * 255);
  };
  return (f(0) << 16) + (f(8) << 8) + f(4);
}

export function defaultUnlocks() {
  return { water: false, invisible: false, extreme: false, special: false };
}

export function defaultUpgrades() {
  return { speed: 0, cars: 0, earn: 0, skin: 'steam', station: 0, autorun: 0, skinsOwned: ['steam'], secondTrain: false, secondTrainPaid: false };
}

export function migrateUpgrades(p) {
  const u = { ...defaultUpgrades(), ...((p && p.upgrades) || {}) };
  if (!(p && p.upgrades) && p && p.speedTier) {
    u.speed = p.speedTier === 1 ? 2 : p.speedTier >= 2 ? 4 : 0;
  }
  if (!['steam', 'diesel', 'electric', 'bullet'].includes(u.skin)) u.skin = 'steam';
  u.speed = Math.max(0, Math.min(5, u.speed | 0));
  u.cars = Math.max(0, Math.min(4, u.cars | 0));
  u.earn = Math.max(0, Math.min(5, u.earn | 0));
  u.station = Math.max(0, Math.min(3, u.station | 0));
  u.autorun = Math.max(0, Math.min(3, u.autorun | 0));
  const owned = Array.isArray(u.skinsOwned) ? u.skinsOwned.slice() : ['steam'];
  if (!owned.includes('steam')) owned.unshift('steam');
  if (u.skin && !owned.includes(u.skin)) owned.push(u.skin);
  u.skinsOwned = [...new Set(owned)];
  // Only an explicit boolean true from a paid purchase counts.
  // Loose !! would treat unexpected leftover values as owned.
  u.secondTrain = u.secondTrainPaid === true || u.secondTrain === true;
  if (!u.secondTrainPaid) u.secondTrain = false;
  u.secondTrainPaid = u.secondTrainPaid === true;
  return u;
}

export const SPEED_MUL = [1, 1.25, 1.5, 1.85, 2.2, 2.6];
export const CARS_EXTRA = [0, 1, 2, 3, 5];
export const EARN_MUL = [1, 1.25, 1.5, 1.8, 2.2, 2.75];
export const STATION_BONUS = [0, 2, 5, 10];
export const AUTORUN = [
  { coins: 0, every: 9999 },
  { coins: 1, every: 8 },
  { coins: 2, every: 6 },
  { coins: 4, every: 5 },
];

export const SKINS = {
  steam: { id: 'steam', name: 'รถจักรไอน้ำ / Steam', desc: 'โทนคลาสสิก (ค่าเริ่มต้น) / Classic look (default)', price: 0, needEarned: 0, bonus: 0, speed: 1 },
  diesel: { id: 'diesel', name: 'ดีเซล / Diesel', desc: 'โบนัสรายได้ของขบวน +5% / Train earn +5%', price: 45, needEarned: 120, bonus: 0.05, speed: 1 },
  electric: { id: 'electric', name: 'ไฟฟ้า / Electric', desc: 'โบนัสรายได้ของขบวน +10% / Train earn +10%', price: 80, needEarned: 220, bonus: 0.1, speed: 1 },
  bullet: { id: 'bullet', name: 'รถไฟหัวกระสุน / Bullet', desc: 'โบนัสรายได้ +15% และเร็วขึ้นนิด / Train earn +15% and a little faster', price: 130, needEarned: 360, bonus: 0.15, speed: 1.08 },
};

export const UPGRADE_TREE = {
  speed: {
    id: 'speed',
    name: 'ความเร็ว / Speed',
    desc: 'รถไฟของคุณวิ่งเร็วขึ้น / Your personal train runs faster',
    max: 5,
    levels: [
      { lvl: 1, price: 35, needEarned: 120, label: 'x1.25' },
      { lvl: 2, price: 55, needEarned: 180, label: 'x1.5' },
      { lvl: 3, price: 80, needEarned: 260, label: 'x1.85' },
      { lvl: 4, price: 110, needEarned: 360, label: 'x2.2' },
      { lvl: 5, price: 160, needEarned: 500, label: 'x2.6' },
    ],
  },
  cars: {
    id: 'cars',
    name: 'ตู้โดยสาร / Carriages',
    desc: 'เพิ่มตู้และเหรียญต่อช่องสำหรับทุกคนที่นั่งขบวนนี้ / Extra cars and coins/tile for anyone on this train',
    max: 4,
    levels: [
      { lvl: 1, price: 35, needEarned: 120, label: '+1 ตู้, +1 เหรียญ/ช่อง' },
      { lvl: 2, price: 60, needEarned: 200, label: '+2 ตู้, +2 เหรียญ/ช่อง' },
      { lvl: 3, price: 95, needEarned: 300, label: '+3 ตู้, +3 เหรียญ/ช่อง' },
      { lvl: 4, price: 150, needEarned: 420, label: '+4 ตู้, +5 เหรียญ/ช่อง' },
    ],
  },
  earn: {
    id: 'earn',
    name: 'ตัวคูณรายได้ / Earnings multiplier',
    desc: 'คูณเหรียญที่คุณหาได้ทั้งหมด / Multiplies all coins you earn',
    max: 5,
    levels: [
      { lvl: 1, price: 45, needEarned: 140, label: 'x1.25' },
      { lvl: 2, price: 70, needEarned: 220, label: 'x1.5' },
      { lvl: 3, price: 110, needEarned: 320, label: 'x1.8' },
      { lvl: 4, price: 160, needEarned: 430, label: 'x2.2' },
      { lvl: 5, price: 220, needEarned: 560, label: 'x2.75' },
    ],
  },
  station: {
    id: 'station',
    name: 'อัปเกรดสถานี / Station upgrade',
    desc: 'โบนัสเมื่อขบวนผ่านสถานีในที่ดินนี้ / Bonus when any rider passes this plot’s station',
    max: 3,
    levels: [
      { lvl: 1, price: 40, needEarned: 130, label: '+2 เมื่อผ่านสถานี' },
      { lvl: 2, price: 80, needEarned: 250, label: '+5 เมื่อผ่านสถานี' },
      { lvl: 3, price: 130, needEarned: 400, label: '+10 เมื่อผ่านสถานี' },
    ],
  },
  autorun: {
    id: 'autorun',
    name: 'วิ่งอัตโนมัติ / Auto-run income',
    desc: 'ได้เหรียญเรื่อยๆ แม้ไม่ได้ขี่ / Passive coins even while not riding',
    max: 3,
    levels: [
      { lvl: 1, price: 50, needEarned: 150, label: '+1 ทุก 8 วินาที' },
      { lvl: 2, price: 95, needEarned: 280, label: '+2 ทุก 6 วินาที' },
      { lvl: 3, price: 160, needEarned: 420, label: '+4 ทุก 5 วินาที' },
    ],
  },
};

export function npcKind(i) {
  return ['water', 'invisible', 'extreme', 'special'][i % 4];
}

export function npcUpgrades(i) {
  const skins = ['steam', 'diesel', 'electric', 'bullet'];
  return { speed: 1 + (i % 2), cars: 1, earn: 0, skin: skins[i % 4], station: 1, autorun: 0 };
}
