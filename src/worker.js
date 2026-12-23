const FILES = globalThis.__FILES_DATA;

import * as C from './config.js';

function ctype(path) {
  if (path.endsWith('.html')) return 'text/html;charset=utf-8';
  if (path.endsWith('.js')) return 'application/javascript;charset=utf-8';
  if (path.endsWith('.css')) return 'text/css;charset=utf-8';
  if (path.endsWith('.png')) return 'image/png';
  if (path.endsWith('.json')) return 'application/json';
  if (path.endsWith('.webmanifest')) return 'application/manifest+json';
  return 'application/octet-stream';
}

function decodeBase64(b64) {
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes;
}

function servePath(path) {
  if (path === '/' || path === '') path = '/index.html';
  let file = FILES[path];
  let resolved = path;
  if (!file && (path.endsWith('/') || !path.split('/').pop().includes('.'))) {
    file = FILES['/index.html'];
    resolved = '/index.html';
  }
  if (!file) return null;
  const noStore = resolved === '/index.html' || resolved === '/sw.js' || resolved === '/version.json'
    || resolved === '/train/index.html' || resolved === '/train/game.js' || resolved === '/train/style.css';
  const immutable = resolved.startsWith('/assets/');
  const cache = noStore ? 'no-store' : (immutable ? 'public, max-age=31536000, immutable' : 'public, max-age=300');
  return new Response(decodeBase64(file[1]), {
    headers: { 'content-type': file[0] || ctype(resolved), 'cache-control': cache },
  });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    let path = url.pathname;
    try { path = decodeURIComponent(path); } catch {}

    if (path === '/train/ws') {
      if (!env.TRAIN_WORLD) return new Response('multiplayer unavailable', { status: 501 });
      const id = env.TRAIN_WORLD.idFromName('lobby');
      return env.TRAIN_WORLD.get(id).fetch(request);
    }

    if (path === '/train') {
      const dest = new URL('/train/', url);
      dest.search = url.search;
      return Response.redirect(dest.toString(), 302);
    }
    if (path === '/train/') {
      const file = FILES['/train/index.html'];
      if (!file) return new Response('train missing', { status: 500 });
      return new Response(decodeBase64(file[1]), {
        headers: { 'content-type': 'text/html;charset=utf-8', 'cache-control': 'no-store' },
      });
    }
    if (path.startsWith('/train/')) {
      const file = FILES[path];
      if (!file) return new Response('Not found', { status: 404, headers: { 'content-type': 'text/plain;charset=utf-8' } });
      const noStore = path.endsWith('.html') || path.endsWith('.js') || path.endsWith('.css');
      return new Response(decodeBase64(file[1]), {
        headers: { 'content-type': file[0] || ctype(path), 'cache-control': noStore ? 'no-store' : 'public, max-age=300' },
      });
    }

    const res = servePath(path);
    if (res) return res;
    return new Response('Not found', { status: 404, headers: { 'content-type': 'text/plain;charset=utf-8' } });
  },
};

export class TrainWorld {
  constructor(ctx, env) {
    this.ctx = ctx;
    this.env = env;
    this.ready = this.ctx.blockConcurrencyWhile(() => this.load());
  }

  async load() {
    let data = await this.ctx.storage.get('world');
    if (!data) {
      data = this.seed();
      await this.ctx.storage.put('world', data);
    }
    this.world = data;
    const dirty = this.migrateWorld();
    if (dirty || this.world._secondTrainRepaired !== 2) {
      this.world._secondTrainRepaired = 2;
      await this.save();
    }
    this.sockets = new Map(); // not persisted
  }

  migrateWorld() {
    const players = this.world.players || {};
    const plots = this.world.plots || {};
    // Repair bad secondTrain flags from early deploys: only keep it when a
    // real purchase was recorded (secondTrainPaid). Everyone else is cleared
    // so the shop stops showing Owned and train 1 always spawns.
    for (const p of Object.values(players)) {
      p.online = false;
      p.unlocks = { ...C.defaultUnlocks(), ...(p.unlocks || {}) };
      p.upgrades = C.migrateUpgrades(p);
      const paid = p.upgrades && p.upgrades.secondTrainPaid === true;
      p.upgrades.secondTrain = paid;
      p.upgrades.secondTrainPaid = paid;
    }
    let dirty = this.world._secondTrainRepaired !== 2;
    const paidOwners = new Set();
    for (const [id, p] of Object.entries(players)) {
      if (p.upgrades && p.upgrades.secondTrainPaid === true) paidOwners.add(id);
      else if (p.upgrades && p.upgrades.secondTrain) dirty = true;
    }
    for (const [k, plot] of Object.entries(plots)) {
      if (!k || !plot) { delete plots[k]; dirty = true; continue; }
      const paid = !!(plot.owner && paidOwners.has(plot.owner));
      if (!!plot.secondTrain !== paid) dirty = true;
      plot.secondTrain = paid;
    }
    C.NPCS.forEach((n, i) => {
      const [px, pz] = n.plot;
      const k = C.plotKey(px, pz);
      const plot = this.world.plots && this.world.plots[k];
      if (plot && plot.kind === 'npc') {
        plot.tiles = C.npcTiles(C.npcKind(i));
        plot.upgrades = C.npcUpgrades(i);
        if (plot.secondTrain) plot.secondTrain = false;
      }
    });
    return dirty;
  }

  seed() {
    const plots = {};
    C.NPCS.forEach((n, i) => {
      const kind = C.npcKind(i);
      const [px, pz] = n.plot;
      plots[C.plotKey(px, pz)] = {
        owner: 'npc-' + i, name: n.name, kind: 'npc', color: n.color, tiles: C.npcTiles(kind),
        upgrades: C.npcUpgrades(i),
      };
    });
    return { plots, players: {}, used: {} };
  }

  async save() {
    const { plots, players, used } = this.world;
    const slimPlayers = {};
    for (const [id, p] of Object.entries(players)) {
      slimPlayers[id] = { name: p.name, coins: p.coins, earned: p.earned, unlocks: p.unlocks, upgrades: p.upgrades || C.migrateUpgrades(p), speedTier: p.speedTier, plot: p.plot, color: p.color, lastSeen: p.lastSeen || 0 };
    }
    await this.ctx.storage.put('world', { plots, players: slimPlayers, used, _secondTrainRepaired: this.world._secondTrainRepaired || 0 });
  }

  plotCoords() {
    const prefs = [];
    const seen = new Set();
    for (let r = 0; r < 3; r++) {
      for (let x = 2 - r; x <= 3 + r; x++) {
        for (let z = 2 - r; z <= 3 + r; z++) {
          if (x >= 0 && z >= 0 && x < C.GRID && z < C.GRID) {
            const k = x + ',' + z;
            if (!seen.has(k)) { seen.add(k); prefs.push([x, z]); }
          }
        }
      }
    }
    return prefs;
  }

  playerConnected(id) {
    if (!id) return false;
    try {
      for (const sock of this.ctx.getWebSockets()) {
        const sid = (sock.deserializeAttachment() || {}).id;
        if (sid === id) return true;
      }
    } catch {}
    return false;
  }

  plotReclaimable(plot) {
    if (!plot || plot.kind === 'npc') return false;
    const owner = plot.owner;
    if (!owner || String(owner).startsWith('npc-')) return false;
    if (this.playerConnected(owner)) return false;
    const p = this.world.players[owner];
    // Keep plots that actually paid for a second train. Everything else
    // can be reclaimed when the 6x6 lobby is full so a new player still
    // gets a free train 1.
    if (p && p.upgrades && p.upgrades.secondTrainPaid === true) return false;
    return true;
  }

  assignPlot(id, name) {
    const prefs = this.plotCoords();
    for (const [x, z] of prefs) {
      const k = C.plotKey(x, z);
      if (!this.world.plots[k]) {
        this.world.plots[k] = {
          owner: id, name: name + ' · ที่ดิน', kind: 'player', color: C.colorFromId(id), tiles: C.starterLoop(),
        };
        return [x, z];
      }
      if (this.world.plots[k].owner === id) return [x, z];
    }
    // Lobby is full: reclaim the oldest abandoned starter plot so a new
    // player still gets a free train 1, without evicting paying/built plots.
    let best = null, bestSeen = Infinity;
    for (const [x, z] of prefs) {
      const k = C.plotKey(x, z);
      const plot = this.world.plots[k];
      if (!this.plotReclaimable(plot)) continue;
      const prev = this.world.players[plot.owner];
      const seen = (prev && prev.lastSeen) || 0;
      if (seen < bestSeen) { bestSeen = seen; best = [x, z, k, plot, prev]; }
    }
    if (!best) return null;
    const [x, z, k, plot, prev] = best;
    if (prev && prev.plot && C.plotKey(prev.plot[0], prev.plot[1]) === k) prev.plot = null;
    plot.owner = id;
    plot.name = name + ' · ที่ดิน';
    plot.kind = 'player';
    plot.color = C.colorFromId(id);
    plot.tiles = C.starterLoop();
    plot.secondTrain = false;
    return [x, z];
  }

  publicPlots() {
    const out = {};
    for (const [k, plot] of Object.entries(this.world.plots || {})) {
      if (k && plot) out[k] = plot;
    }
    return out;
  }

  publicPlayers() {
    const out = {};
    for (const [id, p] of Object.entries(this.world.players)) {
      if (p.online) out[id] = { name: p.name, x: p.x, y: p.y, z: p.z, ry: p.ry, sitting: p.sitting, color: p.color, plot: p.plot, upgrades: p.upgrades || C.defaultUpgrades() };
    }
    return out;
  }

  async fetch(request) {
    await this.ready;
    if (request.headers.get('Upgrade') !== 'websocket') return new Response('expected websocket', { status: 426 });
    const pair = new WebSocketPair();
    this.ctx.acceptWebSocket(pair[1]);
    return new Response(null, { status: 101, webSocket: pair[0] });
  }

  async webSocketMessage(ws, raw) {
    await this.ready;
    let msg; try { msg = JSON.parse(typeof raw === 'string' ? raw : new TextDecoder().decode(raw)); } catch { return; }
    const att = this.ctx.getTags ? null : ws.deserializeAttachment();
    if (msg.t === 'join') {
      const id = String(msg.id || '').slice(0, 40);
      const name = String(msg.name || 'ผู้เล่น').slice(0, 16);
      if (!id) return;
      ws.serializeAttachment({ id });
      let p = this.world.players[id];
      if (!p) {
        const plot = this.assignPlot(id, name);
        p = {
          name, coins: C.START_COINS, earned: 0, unlocks: C.defaultUnlocks(), upgrades: C.defaultUpgrades(), speedTier: 0,
          plot, color: C.colorFromId(id), x: 0, y: 1.1, z: 0, ry: 0, sitting: false, online: true, lastEarn: 0,
        };
        p.lastSeen = Date.now();
        this.world.players[id] = p;
        await this.save();
      } else {
        p.name = name;
        p.online = true;
        p.lastSeen = Date.now();
        p.unlocks = { ...C.defaultUnlocks(), ...(p.unlocks || {}) };
        p.upgrades = C.migrateUpgrades(p);
        if (p.plot && this.world.plots[C.plotKey(p.plot[0], p.plot[1])]) {
          const pl = this.world.plots[C.plotKey(p.plot[0], p.plot[1])];
          pl.name = name + ' · ที่ดิน';
          // Derive the plot flag from a verified purchase only. Never copy
          // a leftover plot.secondTrain back onto the player (that was
          // marking people as Owned without a buy).
          pl.secondTrain = p.upgrades.secondTrainPaid === true;
        }
      }
      ws.send(JSON.stringify({
        t: 'welcome',
        plot: p.plot,
        coins: p.coins,
        earned: p.earned,
        unlocks: p.unlocks,
        upgrades: p.upgrades,
        speedTier: p.speedTier,
        plots: this.publicPlots(),
        players: this.publicPlayers(),
      }));
      this.broadcast({ t: 'players', players: this.publicPlayers() }, id);
      if (p.plot) {
        const pk = C.plotKey(p.plot[0], p.plot[1]);
        const pl = this.world.plots[pk];
        if (pl) this.broadcast({ t: 'plot', key: pk, plot: pl }, id);
      }
      return;
    }
    const id = (ws.deserializeAttachment() || {}).id;
    if (!id || !this.world.players[id]) return;
    const p = this.world.players[id];
    if (msg.t === 'pos') {
      p.x = +msg.x || 0; p.y = +msg.y || 0; p.z = +msg.z || 0; p.ry = +msg.ry || 0; p.sitting = !!msg.sitting; p.online = true;
      this.broadcast({ t: 'players', players: this.publicPlayers() });
    }
    if (msg.t === 'flip') {
      const now = Date.now();
      if (now - (p.lastFlip || 0) < 600) return;
      p.lastFlip = now;
      this.broadcast({ t: 'flip', id }, id);
    }
    if (msg.t === 'earn') {
      const now = Date.now();
      const n = Math.min(80, Math.max(0, Math.floor(+msg.n || 0)));
      if (n && now - (p.lastEarn || 0) >= 60) {
        p.lastEarn = now;
        p.coins += n;
        p.earned += n;
        this.maybeAutounlock(p);
        ws.send(JSON.stringify({ t: 'you', coins: p.coins, earned: p.earned, unlocks: p.unlocks, upgrades: p.upgrades }));
        if (n > 1) this.saveSoon();
      }
    }
    if (msg.t === 'buy') {
      const item = C.SHOP.find((s) => s.id === msg.item);
      if (!item) return;
      if (item.kind === 'piece') return; // charged on build/place
      if (p.coins < item.price) return ws.send(JSON.stringify({ t: 'error', error: 'เหรียญไม่พอ / Not enough coins' }));
      if (item.kind === 'unlock') {
        if (p.earned < (C.UNLOCK_EARNED[item.need] || 0)) return ws.send(JSON.stringify({ t: 'error', error: 'ต้องหาเงินให้ถึงก่อน / Earn more first' }));
        if (p.unlocks[item.need]) return;
        p.coins -= item.price;
        p.unlocks[item.need] = true;
      }
      if (item.kind === 'upgrade') {
        if (item.tier === 2 && p.speedTier < 1) return;
        if (p.speedTier >= item.tier) return;
        p.coins -= item.price;
        p.speedTier = item.tier;
      }
      await this.save();
      ws.send(JSON.stringify({ t: 'you', coins: p.coins, earned: p.earned, unlocks: p.unlocks, upgrades: p.upgrades, speedTier: p.speedTier }));
    }
    if (msg.t === 'upgrade') {
      p.upgrades = C.migrateUpgrades(p);
      if (msg.id === 'skin') {
        const skin = C.SKINS[msg.skin];
        if (!skin) return;
        const owned = (p.upgrades.skinsOwned || []).includes(skin.id);
        if (!owned) {
          if (p.earned < skin.needEarned) return ws.send(JSON.stringify({ t: 'error', error: 'ต้องหาเงินให้ถึงก่อน / Earn more first' }));
          if (p.coins < skin.price) return ws.send(JSON.stringify({ t: 'error', error: 'เหรียญไม่พอ / Not enough coins' }));
          p.coins -= skin.price;
          p.upgrades.skinsOwned = [...(p.upgrades.skinsOwned || ['steam']), skin.id];
        }
        p.upgrades.skin = skin.id;
      } else if (msg.id === 'secondTrain') {
        if (p.upgrades.secondTrain) {
          return ws.send(JSON.stringify({ t: 'you', coins: p.coins, upgrades: p.upgrades }));
        }
        if (p.coins < C.SECOND_TRAIN_PRICE) return ws.send(JSON.stringify({ t: 'error', error: 'เหรียญไม่พอ / Not enough coins' }));
        p.coins -= C.SECOND_TRAIN_PRICE;
        p.upgrades.secondTrain = true;
        p.upgrades.secondTrainPaid = true;
        if (p.plot) {
          const pk = C.plotKey(p.plot[0], p.plot[1]);
          const plot = this.world.plots[pk];
          if (plot && plot.owner === id) {
            plot.secondTrain = true;
            this.broadcast({ t: 'plot', key: pk, plot });
          }
        }
      } else {
        const tree = C.UPGRADE_TREE[msg.id];
        if (!tree) return;
        const cur = p.upgrades[tree.id] | 0;
        const next = tree.levels[cur];
        if (!next) return;
        if (p.earned < next.needEarned) return ws.send(JSON.stringify({ t: 'error', error: 'ต้องหาเงินให้ถึงก่อน / Earn more first' }));
        if (p.coins < next.price) return ws.send(JSON.stringify({ t: 'error', error: 'เหรียญไม่พอ / Not enough coins' }));
        p.coins -= next.price;
        p.upgrades[tree.id] = next.lvl;
      }
      await this.save();
      ws.send(JSON.stringify({ t: 'you', coins: p.coins, earned: p.earned, unlocks: p.unlocks, upgrades: p.upgrades }));
      this.broadcast({ t: 'player-up', id, upgrades: p.upgrades }, id);
    }
    if (msg.t === 'build' && p.plot) {
      const key = C.plotKey(p.plot[0], p.plot[1]);
      const plot = this.world.plots[key];
      if (!plot || plot.owner !== id) return;
      const tiles = msg.tiles && typeof msg.tiles === 'object' ? msg.tiles : null;
      if (!tiles) return;
      const clean = {};
      let ok = true;
      for (const [tk, tile] of Object.entries(tiles)) {
        const [tx, tz] = tk.split(',').map(Number);
        if (!C.inPlot(tx, tz) || !tile || !tile.type) continue;
        const wet = C.isWaterTile(tx, tz);
        if (tile.type === 'water' && !wet) { ok = false; break; }
        if (tile.type !== 'water' && wet && C.isTrack(tile.type)) { ok = false; break; }
        const need = C.TRACK_NEED[tile.type];
        if (need && !p.unlocks[need] && plot.tiles && plot.tiles[tk] && plot.tiles[tk].type === tile.type) {
          // allow existing
        } else if (need && !p.unlocks[need] && !(plot.tiles && plot.tiles[tk])) {
          ok = false; break;
        }
        clean[tk] = { type: String(tile.type).slice(0, 24), rot: (tile.rot | 0) };
      }
      if (!ok) return ws.send(JSON.stringify({ t: 'error', error: 'วางไม่ถูกต้อง / Invalid placement' }));
      plot.tiles = clean;
      if (typeof msg.coins === 'number' && msg.coins <= p.coins && msg.coins >= 0) p.coins = Math.floor(msg.coins);
      await this.save();
      this.broadcast({ t: 'plot', key, plot });
      ws.send(JSON.stringify({ t: 'you', coins: p.coins }));
    }
    if (msg.t === 'reset' && p.plot) {
      const mode = msg.mode === 'fresh' ? 'fresh' : (msg.mode === 'keep' ? 'keep' : '');
      if (!mode) return;
      const key = C.plotKey(p.plot[0], p.plot[1]);
      const plot = this.world.plots[key];
      if (!plot || plot.owner !== id) {
        return ws.send(JSON.stringify({ t: 'error', error: 'ไม่ใช่ที่ดินของคุณ / Not your plot' }));
      }
      plot.tiles = C.starterLoop();
      if (mode === 'fresh') {
        p.coins = C.START_COINS;
        p.earned = 0;
        p.unlocks = C.defaultUnlocks();
        p.upgrades = C.defaultUpgrades();
        p.speedTier = 0;
        plot.secondTrain = false;
        if (p.upgrades) { p.upgrades.secondTrain = false; p.upgrades.secondTrainPaid = false; }
      }
      await this.save();
      this.broadcast({ t: 'plot', key, plot });
      if (mode === 'fresh') this.broadcast({ t: 'player-up', id, upgrades: p.upgrades }, id);
      ws.send(JSON.stringify({
        t: 'you',
        coins: p.coins,
        earned: p.earned,
        unlocks: p.unlocks,
        upgrades: p.upgrades,
        speedTier: p.speedTier,
        reset: mode,
      }));
    }
  }

  maybeAutounlock() {}

  broadcast(obj, except) {
    const s = JSON.stringify(obj);
    for (const sock of this.ctx.getWebSockets()) {
      try {
        const id = (sock.deserializeAttachment() || {}).id;
        if (except && id === except) continue;
        sock.send(s);
      } catch {}
    }
  }

  saveSoon() {
    clearTimeout(this._st);
    this._st = setTimeout(() => this.save(), 800);
  }

  async webSocketClose(ws) {
    await this.ready;
    const id = (ws.deserializeAttachment() || {}).id;
    if (id && this.world.players[id]) {
      this.world.players[id].online = false;
      this.world.players[id].lastSeen = Date.now();
      this.broadcast({ t: 'players', players: this.publicPlayers() });
      await this.save();
    }
  }
}
