// ===== CastleRun: Spiellogik (ohne Grafik, auch in Node testbar) =====
const W = 960, H = 540, GROUND = 392;
const PC_X = 128, EC_X = 832; // Front der linken / rechten Burg
const MAXLV = 100;

const UNITS = {
  bauer:    {name:'Bauer',          cost:15,  hp:45,   dmg:7,  rate:0.8, range:22,  speed:46, cd:0.7, unlock:1,  r:12},
  schwert:  {name:'Schwertkämpfer', cost:30,  hp:100,  dmg:13, rate:0.9, range:24,  speed:40, cd:1.4, unlock:2,  r:13},
  bogen:    {name:'Bogenschütze',   cost:40,  hp:50,   dmg:11, rate:1.3, range:190, speed:38, cd:2,   unlock:5,  r:12, proj:'arrow'},
  pike:     {name:'Pikenier',       cost:60,  hp:160,  dmg:19, rate:1.0, range:44,  speed:36, cd:2.5, unlock:10, r:14},
  ritter:   {name:'Ritter',         cost:110, hp:340,  dmg:32, rate:1.0, range:32,  speed:72, cd:4,   unlock:18, r:22},
  katapult: {name:'Katapult',       cost:160, hp:200,  dmg:55, rate:3.2, range:310, speed:22, cd:7,   unlock:28, r:22, proj:'stone', splash:44, siege:3},
  paladin:  {name:'Paladin',        cost:250, hp:950,  dmg:58, rate:1.1, range:34,  speed:34, cd:9,   unlock:42, r:18},
  drache:   {name:'Drache',         cost:420, hp:1500, dmg:45, rate:1.0, range:130, speed:42, cd:12,  unlock:60, r:26, proj:'fire', splash:36, fly:true},
  boss:     {name:'Schwarzer Ritter',cost:400,hp:1300, dmg:50, rate:1.4, range:40,  speed:26, cd:0,   unlock:999, r:28}
};
const ORDER = ['bauer','schwert','bogen','pike','ritter','katapult','paladin','drache'];
const KIDX = ORDER.concat(['boss']);
const PROJ_K = ['arrow','stone','fire'];
const ABIL_UNLOCK = 3;
const UMAX = 20; // höchste Stufe einer Figur

const UPG = {
  mauer:   {name:'Mauern',       base:6,  max:25},
  schatz:  {name:'Schatzkammer', base:6,  max:25},
  kaserne: {name:'Kaserne',      base:9,  max:25},
  turm:    {name:'Bogenturm',    base:10, max:25}
};
const UPG_KEYS = ['mauer','schatz','kaserne','turm'];
function upgCost(k, l) { return Math.round(UPG[k].base * (1 + l * 0.75)); }
function unitCost(k, l) { return Math.round((2 + 1.5 * ORDER.indexOf(k)) * (1 + 0.5 * (l - 1))); } // l = aktuelle Stufe
function unitMul(l) { return 1 + 0.1 * (l - 1); }
const POWS = ['POW!','BAM!','KLONK!','ZACK!','WUMMS!'];

function defUL() { const o = {}; ORDER.forEach(k => o[k] = 1); return o; }
function defSave() { return {max:1, stars:{}, kronen:0, up:{mauer:0, schatz:0, kaserne:0, turm:0}, ul:defUL(), snd:1, pvpW:0, pvpL:0, vol:defVol(), ai:{lvl:1, best:0, w:0}}; }
function defVol() { return {master:0.8, kampf:1, trommel:0.9, burg:1, menue:0.7, hall:0.5}; }
function fixSave(s) {
  const o = Object.assign(defSave(), s || {});
  o.up = Object.assign(defSave().up, (s && s.up) || {});
  o.ul = Object.assign(defUL(), (s && s.ul) || {});
  o.stars = Object.assign({}, (s && s.stars) || {});
  o.ai = Object.assign({lvl:1, best:0, w:0}, (s && s.ai) || {});
  o.vol = Object.assign(defVol(), (s && s.vol) || {});
  for (const k in o.vol) o.vol[k] = Math.max(0, Math.min(1, +o.vol[k] || 0));
  return o;
}
function loadout(sv) { return {max:sv.max, up:Object.assign({}, sv.up), ul:Object.assign({}, sv.ul)}; }
function progressScore(s) {
  let n = s.max * 100000 + (s.kronen || 0);
  for (const k of UPG_KEYS) n += ((s.up && s.up[k]) || 0) * 100;
  for (const k of ORDER) n += ((s.ul && s.ul[k]) || 1) * 100;
  return n;
}
function cleanLoadout(lo) { // Daten des Online-Gegners begrenzen
  const n = (v, a, b) => Math.max(a, Math.min(b, Math.floor(+v) || a));
  const o = {max:n(lo && lo.max, 1, MAXLV), up:{}, ul:{}};
  for (const k of UPG_KEYS) o.up[k] = n(lo && lo.up && lo.up[k], 0, UPG[k].max);
  for (const k of ORDER) o.ul[k] = n(lo && lo.ul && lo.ul[k], 1, UMAX);
  return o;
}

// Seite aus einem Spielstand (Spieler oder Online-Gegner)
function sideFrom(lo) {
  const u = lo.up, pm = 1 + 0.07 * u.kaserne, mul = {};
  ORDER.forEach(k => mul[k] = pm * unitMul((lo.ul && lo.ul[k]) || 1));
  const hp = Math.round(800 * (1 + 0.2 * u.mauer));
  return {hp, hpMax:hp, coins:40 + 15 * u.schatz, income:5 + 0.6 * u.schatz, mul, max:lo.max,
    tdmg: u.turm > 0 ? 9 * (1 + 0.35 * u.turm) : 0, trate:1.3, tcd:1, ai:false, pm, vis:Math.min(5, Math.floor(u.mauer / 5)), turm:u.turm};
}
function aiBoost(lvl) { return 0.9 * Math.pow(1.06, lvl - 1); }
function sideAI(lo, lvl) { // KI-Gegner: deine eigene Stärke plus Aufschlag, der mit jedem Sieg wächst
  const s = sideFrom(lo), b = aiBoost(lvl);
  for (const k in s.mul) s.mul[k] *= b;
  s.hp = s.hpMax = Math.round(s.hpMax * b); s.income *= 1 + (b - 1) * 0.6; s.coins *= b; s.tdmg *= b;
  s.pm *= b; s.ai = true; s.max = Math.max(lo.max, 2);
  s.vis = Math.min(5, s.vis + 1);
  return s;
}
function sideCampaign(L) {
  const em = 1 + 0.024 * (L - 1), mul = {};
  KIDX.forEach(k => mul[k] = em);
  const hp = Math.round(700 * (1 + 0.07 * (L - 1)));
  return {hp, hpMax:hp, coins:15 + L * 3, income:3.2 + L * 0.12, mul, max:Math.max(1, L - 1),
    tdmg: L >= 15 ? 6 * em : 0, trate:1.8, tcd:2, ai:true, pm:em, vis:Math.min(5, Math.floor((L - 1) / 20)), turm:L >= 15 ? 1 : 0};
}

class Battle {
  // opts: {demo:true} | {pvp: loadout des Gegners} | {ai: KI-Stufe}
  constructor(L, sv, opts) {
    opts = opts || {};
    this.L = L; this.sv = sv; this.demo = !!opts.demo; this.pvp = !!opts.pvp; this.aiLvl = opts.ai || 0;
    this.t = 0; this.units = []; this.proj = []; this.fx = []; this.uid = 0; this.fxid = 0;
    this.S = {};
    this.S[1] = sideFrom(loadout(sv));
    this.S[-1] = this.pvp ? sideFrom(cleanLoadout(opts.pvp)) : this.aiLvl ? sideAI(loadout(sv), this.aiLvl) : sideCampaign(L);
    for (const sd of [1, -1]) { const s = this.S[sd]; s.cool = {}; ORDER.forEach(k => s.cool[k] = 0); s.abil = 0; s.rain = -1; s.shake = 0; }
    this.abilMax = 28; this.cap = this.pvp ? 28 : 45;
    this.enext = null; this.edelay = 3;
    this.bossDone = this.pvp || !!this.aiLvl || L % 10 !== 0;
    this.over = 0; this.kills = 0;
    this.sfx = null;
  }
  get pc() { return this.S[1].hp; } get pcMax() { return this.S[1].hpMax; }
  get ec() { return this.S[-1].hp; } get ecMax() { return this.S[-1].hpMax; }
  get coins() { return this.S[1].coins; } get cool() { return this.S[1].cool; } get abil() { return this.S[1].abil; }
  get pshake() { return this.S[1].shake; } get eshake() { return this.S[-1].shake; }
  snd(n) { if (this.sfx) this.sfx(n); }
  addFx(f) { f.id = ++this.fxid; this.fx.push(f); }
  unlocked(k, sd) { return UNITS[k].unlock <= this.S[sd || 1].max; }
  abilOn(sd) { return this.pvp || this.S[sd || 1].max >= ABIL_UNLOCK; }
  count(side) { let n = 0; for (const u of this.units) if (u.side === side) n++; return n; }
  canBuy(k, sd) { sd = sd || 1; const s = this.S[sd]; return !this.over && this.unlocked(k, sd) && s.coins >= UNITS[k].cost && s.cool[k] <= 0 && this.count(sd) < this.cap; }
  buy(k, sd) {
    sd = sd || 1;
    if (!this.canBuy(k, sd)) return false;
    const s = this.S[sd];
    s.coins -= UNITS[k].cost; s.cool[k] = UNITS[k].cd; this.spawn(k, sd); this.snd('spawn');
    return true;
  }
  useAbil(sd) {
    sd = sd || 1; const s = this.S[sd];
    if (!this.abilOn(sd) || s.abil < this.abilMax || this.over) return false;
    s.abil = 0; s.rain = 0.55;
    for (let i = 0; i < 34; i++) this.addFx({k:'rain', x:sd > 0 ? 190 + Math.random() * 640 : 130 + Math.random() * 640, t:-Math.random() * 0.4, life:0.55, side:sd});
    this.addFx({k:'pow', x:480, y:190, s:'PFEILHAGEL!', t:0, life:1.3, big:1});
    this.snd('abil');
    return true;
  }
  spawn(k, side) {
    const d = UNITS[k], hp = d.hp * this.S[side].mul[k];
    this.units.push({k, side, id: ++this.uid, x: side > 0 ? PC_X - 4 : EC_X + 4, y: Math.random() * 24 - 12,
      hp, max: hp, dmg: d.dmg * this.S[side].mul[k], cd: Math.random() * 0.3, anim: Math.random() * 6, walk: true, atk: 0, hit: 0});
  }
  pickEnemy() {
    if (this.aiLvl) return this.pickSmart();
    const av = ORDER.filter(k => UNITS[k].unlock <= Math.max(1, this.L - 1));
    const w = av.map((k, i) => 1 + i * this.L / 20);
    let r = Math.random() * w.reduce((a, b) => a + b, 0);
    for (let i = 0; i < av.length; i++) { r -= w[i]; if (r <= 0) return av[i]; }
    return av[0];
  }
  pickSmart() { // KI-Duell: reagiert auf das Schlachtfeld
    const av = ORDER.filter(k => UNITS[k].unlock <= this.S[-1].max);
    const mine = this.count(-1), theirs = this.count(1);
    let front = 0; for (const u of this.units) if (u.side > 0) front = Math.max(front, u.x);
    const danger = front > EC_X - 260;
    const w = av.map((k, i) => {
      let x = 1 + i * 1.3;
      if ((danger || theirs > mine + 3) && UNITS[k].cost <= 60) x *= 3; // schnell verteidigen
      if (UNITS[k].proj && theirs > 4) x *= 1.6;
      return x;
    });
    let r = Math.random() * w.reduce((a, b) => a + b, 0);
    for (let i = 0; i < av.length; i++) { r -= w[i]; if (r <= 0) return av[i]; }
    return av[0];
  }
  hurt(e, d) {
    if (e.hp <= 0) return;
    e.hp -= d; e.hit = 0.15;
    if (e.hp <= 0) this.kill(e);
  }
  kill(e) {
    const d = UNITS[e.k];
    this.addFx({k:'puff', x:e.x, y:GROUND + e.y - (d.fly ? 70 : 22), t:0, life:0.6, big:d.r > 20});
    const killer = -e.side, r = e.k === 'boss' ? 150 : Math.round(d.cost * 0.55);
    this.S[killer].coins += r;
    if (killer > 0) this.kills++;
    this.addFx({k:'txt', x:e.x, y:GROUND + e.y - 64, s:'+' + r, col:'#ffd23f', t:0, life:1, side:killer});
    this.snd(killer > 0 ? 'coin' : 'die');
  }
  hitCastle(side, d) {
    if (this.demo) return;
    if ((this.pvp || this.aiLvl) && this.t > 90) d *= 1 + (this.t - 90) / 20; // Belagerung: Kämpfe dauern nicht ewig
    const s = this.S[side]; s.hp = Math.max(0, s.hp - d); s.shake = 0.2;
    this.snd('castle');
  }
  stepUnit(u, dt) {
    const d = UNITS[u.k];
    u.anim += dt; if (u.hit > 0) u.hit -= dt; if (u.atk > 0) u.atk -= dt; u.cd -= dt;
    let best = null, bd = 1e9;
    for (const e of this.units) {
      if (e.side === u.side || e.hp <= 0) continue;
      const dx = (e.x - u.x) * u.side;
      if (dx < -12 || dx >= bd) continue;
      bd = dx; best = e;
    }
    const cdist = u.side > 0 ? EC_X - u.x : u.x - PC_X;
    if (best && bd <= d.range + UNITS[best.k].r) { u.walk = false; if (u.cd <= 0) this.attack(u, best); }
    else if (cdist <= d.range + 6) { u.walk = false; if (u.cd <= 0) this.attack(u, null); }
    else { u.walk = true; u.x += u.side * d.speed * dt; }
  }
  attack(u, tgt) {
    const d = UNITS[u.k];
    u.cd = d.rate; u.atk = 0.35;
    const castle = !tgt, dmg = u.dmg * (castle ? (d.siege || 1) : 1);
    if (d.proj) {
      const h = d.fly ? 78 : (u.k === 'katapult' ? 52 : 34);
      this.proj.push({k:d.proj, side:u.side, x0:u.x + u.side * 12, y0:GROUND + u.y - h, tgt,
        tx: castle ? (u.side > 0 ? EC_X + 26 : PC_X - 26) : tgt.x,
        ty: castle ? GROUND - 70 : GROUND + tgt.y - (UNITS[tgt.k].fly ? 70 : 24),
        t:0, dur: d.proj === 'stone' ? 1.1 : d.proj === 'fire' ? 0.45 : 0.6,
        arc: d.proj === 'stone' ? 120 : d.proj === 'arrow' ? 40 : 8, dmg, splash:d.splash || 0, castle});
      this.snd(d.proj === 'arrow' ? 'bow' : 'throw');
    } else {
      if (castle) this.hitCastle(-u.side, dmg); else this.hurt(tgt, dmg);
      if (Math.random() < 0.16) this.addFx({k:'pow', x: castle ? (u.side > 0 ? EC_X : PC_X) : (u.x + tgt.x) / 2,
        y: GROUND - 56 + Math.random() * 20, s: POWS[(Math.random() * POWS.length) | 0], t:0, life:0.5});
      this.snd('hit');
    }
  }
  stepProj(p, dt) {
    p.t += dt;
    if (p.tgt && p.tgt.hp > 0) { p.tx = p.tgt.x; p.ty = GROUND + p.tgt.y - (UNITS[p.tgt.k].fly ? 70 : 24); }
    if (p.t < p.dur) return;
    p.done = true;
    if (p.castle) this.hitCastle(-p.side, p.dmg);
    if (p.splash) {
      for (const e of this.units) if (e.side !== p.side && e.hp > 0 && Math.abs(e.x - p.tx) <= p.splash) this.hurt(e, p.dmg);
      this.addFx({k:'boom', x:p.tx, y:p.ty, t:0, life:0.5, fire:p.k === 'fire'});
      this.snd('boom');
    } else if (!p.castle && p.tgt && p.tgt.hp > 0) this.hurt(p.tgt, p.dmg);
  }
  towers(dt) {
    for (const sd of [1, -1]) {
      const s = this.S[sd];
      if (!s.tdmg || (s.tcd -= dt) > 0) continue;
      let tg = null, td = 1e9;
      for (const e of this.units) {
        if (e.side === sd || e.hp <= 0) continue;
        const dist = sd > 0 ? e.x - PC_X : EC_X - e.x;
        if (dist < 310 && dist < td) { td = dist; tg = e; }
      }
      if (!tg) continue;
      s.tcd = s.trate;
      this.proj.push({k:'arrow', side:sd, x0:sd > 0 ? 96 : W - 96, y0:GROUND - 150, tgt:tg, tx:tg.x, ty:GROUND + tg.y - 24, t:0, dur:0.7, arc:30,
        dmg:s.tdmg, splash:0, castle:false});
    }
  }
  update(dt) {
    for (const f of this.fx) f.t += dt;
    this.fx = this.fx.filter(f => f.t < f.life);
    for (const sd of [1, -1]) if (this.S[sd].shake > 0) this.S[sd].shake -= dt;
    if (this.over) return;
    this.t += dt;
    for (const sd of [1, -1]) {
      const s = this.S[sd];
      s.coins += s.income * dt;
      for (const k of ORDER) if (s.cool[k] > 0) s.cool[k] -= dt;
      if (this.abilOn(sd) && s.abil < this.abilMax) s.abil = Math.min(this.abilMax, s.abil + dt);
      if (s.rain >= 0 && (s.rain -= dt) < 0) {
        const dmg = 40 * s.pm + 5 * (this.pvp ? 30 : this.L);
        for (const e of this.units) if (e.side !== sd && e.hp > 0 && (sd > 0 ? e.x > 180 : e.x < W - 180)) this.hurt(e, dmg);
      }
    }
    if ((this.pvp || this.aiLvl) && this.t > 120 && !this.demo) { // Belagerung: beide Burgen bröckeln langsam
      const k = 0.004 * (1 + (this.t - 120) / 30);
      for (const sd of [1, -1]) this.S[sd].hp = Math.max(0, this.S[sd].hp - this.S[sd].hpMax * k * dt);
    }
    // Gegner-KI (Feldzug und KI-Duell)
    const E = this.S[-1];
    if (E.ai && (this.edelay -= dt) <= 0) {
      if (!this.enext) this.enext = this.pickEnemy();
      if (E.coins >= UNITS[this.enext].cost && this.count(-1) < 45) {
        E.coins -= UNITS[this.enext].cost; this.spawn(this.enext, -1); this.enext = null;
        this.edelay = 0.6 + Math.random() * 1.2;
      }
    }
    if (this.aiLvl && this.abilOn(-1) && E.abil >= this.abilMax) { let n = 0; for (const u of this.units) if (u.side > 0 && u.x > 300) n++; if (n >= 4) this.useAbil(-1); }
    if (this.aiLvl && this.enext && E.coins < UNITS[this.enext].cost && this.edelay < -6) this.enext = null;
    if (!this.bossDone && this.t > 22) {
      this.bossDone = true; this.spawn('boss', -1);
      this.addFx({k:'pow', x:700, y:200, s:'BOSS!', t:0, life:1.4, big:1});
      this.snd('boss');
    }
    for (const u of this.units) if (u.hp > 0) this.stepUnit(u, dt);
    for (const p of this.proj) this.stepProj(p, dt);
    this.towers(dt);
    this.units = this.units.filter(u => u.hp > 0);
    this.proj = this.proj.filter(p => !p.done);
    if (this.S[-1].hp <= 0) { this.over = 1; this.snd('win'); }
    else if (this.S[1].hp <= 0) { this.over = -1; this.snd('lose'); }
  }
  stars() { const r = this.pc / this.pcMax; return r > 0.7 ? 3 : r > 0.35 ? 2 : 1; }

  // Kompakter Zustand für den Online-Gegner (aus Sicht des Gastgebers)
  snapshot() {
    const r = v => Math.round(v);
    const u = this.units.slice(0, 56).map(x => [x.id, KIDX.indexOf(x.k), x.side, r(x.x), r(x.y), r(x.hp / x.max * 100), x.walk ? 1 : 0, r(Math.max(0, x.atk) * 100)]);
    const p = this.proj.slice(0, 24).map(x => [PROJ_K.indexOf(x.k), r(x.x0), r(x.y0), r(x.tx), r(x.ty), r(x.t * 100), r(x.dur * 100), r(x.arc)]);
    const f = this.fx.filter(x => x.k !== 'rain' && x.t < 0.3).slice(-10).map(x => [x.id, x.k, r(x.x), r(x.y), x.s || '', x.big ? 1 : 0, x.side || 0]);
    const rn = this.fx.some(x => x.k === 'rain' && x.t < 0) ? (this.fx.find(x => x.k === 'rain' && x.t < 0).side) : 0;
    const G = this.S[-1];
    return {t:r(this.t * 10), ov:this.over, h:[r(this.pc), this.pcMax, r(this.ec), this.ecMax],
      c:r(G.coins), ab:r(G.abil * 10), cl:ORDER.map(k => r(Math.max(0, G.cool[k]) * 10)), n:this.count(-1), u, p, f, rn,
      sh:[this.S[1].shake > 0 ? 1 : 0, G.shake > 0 ? 1 : 0]};
  }
}

// Belohnung nach dem Feldzug-Kampf (verändert den Spielstand)
function settle(sv, b) {
  const L = b.L, win = b.over > 0;
  let kr, st = 0, newUnit = null, newAbil = false;
  if (win) {
    st = b.stars();
    const first = !sv.stars[L];
    kr = first ? 5 + Math.floor(L / 2) + st * 2 : 2 + Math.floor(L / 5) + st;
    sv.stars[L] = Math.max(sv.stars[L] || 0, st);
    if (L === sv.max && L < MAXLV) {
      sv.max = L + 1;
      newUnit = ORDER.find(k => UNITS[k].unlock === sv.max) || null;
      newAbil = sv.max === ABIL_UNLOCK;
    }
  } else kr = 1 + Math.floor(L / 10);
  sv.kronen += kr;
  return {win, st, kr, newUnit, newAbil, L};
}
function settleAi(sv, win) {
  const a = sv.ai || {lvl:1, best:0, w:0};
  const kr = win ? 8 + a.lvl * 2 : 3;
  if (win) { a.w = (a.w || 0) + 1; a.best = Math.max(a.best || 0, a.lvl); a.lvl += 3; } else a.lvl = Math.max(1, a.lvl - 1);
  sv.ai = a; sv.kronen += kr;
  return {win, st:0, kr, ai:true, lvl:a.lvl};
}
function settlePvp(sv, win) {
  const kr = win ? 12 : 4;
  sv.kronen += kr; if (win) sv.pvpW = (sv.pvpW || 0) + 1; else sv.pvpL = (sv.pvpL || 0) + 1;
  return {win, st:0, kr, pvp:true};
}

if (typeof module !== 'undefined') module.exports = {Battle, UNITS, ORDER, UPG, UPG_KEYS, upgCost, unitCost, UMAX, defSave, fixSave, settle, settlePvp, settleAi, MAXLV, loadout};
