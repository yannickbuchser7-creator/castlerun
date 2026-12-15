// ===== CastleRun 2: Spiellogik (ohne Grafik, auch in Node testbar) =====
const W = 960, H = 540, GROUND = 392;
const PC_X = 128, EC_X = 832; // Front der linken / rechten Burg
const MAXLV = 100;
const VERSION = 2;

// cls: Klasse für das Konter-System
const UNITS = {
  bauer:    {name:'Bauer',          cost:15,  hp:45,   dmg:7,  rate:0.8, range:22,  speed:46, cd:0.7, unlock:1,  r:12, cls:'inf'},
  schwert:  {name:'Schwertkämpfer', cost:30,  hp:100,  dmg:13, rate:0.9, range:24,  speed:40, cd:1.4, unlock:2,  r:13, cls:'inf'},
  bogen:    {name:'Bogenschütze',   cost:40,  hp:50,   dmg:11, rate:1.3, range:190, speed:38, cd:2,   unlock:5,  r:12, proj:'arrow', cls:'fern'},
  moench:   {name:'Mönch',          cost:50,  hp:80,   dmg:7,  rate:1.4, range:130, speed:36, cd:3,   unlock:8,  r:12, proj:'holy', cls:'unt'},
  pike:     {name:'Pikenier',       cost:60,  hp:160,  dmg:19, rate:1.0, range:44,  speed:36, cd:2.5, unlock:10, r:14, cls:'speer'},
  ritter:   {name:'Ritter',         cost:110, hp:340,  dmg:32, rate:1.0, range:32,  speed:72, cd:4,   unlock:18, r:22, cls:'kav'},
  katapult: {name:'Katapult',       cost:160, hp:200,  dmg:55, rate:3.2, range:310, speed:22, cd:7,   unlock:28, r:22, proj:'stone', splash:44, siege:1.5, cls:'bel'},
  berserker:{name:'Berserker',      cost:85,  hp:180,  dmg:27, rate:0.75,range:26,  speed:54, cd:3.5, unlock:35, r:15, cls:'inf'},
  paladin:  {name:'Paladin',        cost:250, hp:950,  dmg:58, rate:1.1, range:34,  speed:34, cd:9,   unlock:42, r:18, cls:'inf'},
  drache:   {name:'Drache',         cost:420, hp:1500, dmg:45, rate:1.0, range:130, speed:42, cd:12,  unlock:60, r:26, proj:'fire', splash:36, fly:true, cls:'flug'},
  boss:     {name:'Schwarzer Ritter',cost:400,hp:1300, dmg:50, rate:1.4, range:40,  speed:26, cd:0,   unlock:999, r:28, cls:'inf'}
};
// Katapult an Burgen (14.12., yanko: geskillt zerstörte es eine Burg mit 2 Schüssen): ein Treffer höchstens 10 % der Burg,
// also immer mindestens 10 Treffer für eine volle Burg, egal wie hoch Stufe, Kaserne, Skillbaum oder Brandgeschoss sind
const SIEGE_CAP = 0.1;
const ORDER = ['bauer','schwert','bogen','moench','pike','ritter','katapult','berserker','paladin','drache'];
const KIDX = ORDER.concat(['boss']);
const PROJ_K = ['arrow','stone','fire','holy','farrow'];
const ABIL_UNLOCK = 3;
const UMAX = 20; // höchste Stufe einer Figur
const DECK = 8;  // Karten pro Kampf

// ---------- Konter-System ----------
const CLS = {inf:'Infanterie', fern:'Fernkampf', unt:'Heiler', speer:'Speerträger', kav:'Kavallerie', bel:'Belagerung', flug:'Flieger'};
const CTR = { // Angreifer-Klasse -> Ziel-Klasse -> Schadensfaktor
  kav:   {fern:1.6, bel:1.6, unt:1.5},
  speer: {kav:1.8, flug:1.3},
  fern:  {speer:1.5, flug:1.5},
  bel:   {inf:1.35, speer:1.35},
  flug:  {inf:1.25, bel:1.4, unt:1.3},
  inf:   {fern:1.15, unt:1.15},
  unt:   {}
};
function ctr(a, b) { return (CTR[UNITS[a].cls] || {})[UNITS[b].cls] || 1; }
function strongVs(k) { const o = CTR[UNITS[k].cls] || {}; return Object.keys(o).map(c => CLS[c]); }
function weakVs(k) { const c = UNITS[k].cls, o = []; for (const a in CTR) if (CTR[a][c] && CTR[a][c] >= 1.3) o.push(CLS[a]); return o; }

// ---------- Aktiv-Skills ----------
const SKILLS = {
  bauer:    {n:'Mistgabel-Sturm', cd:14, d:'Alle Bauern: +60 % Tempo und +50 % Schaden für 5 s.'},
  schwert:  {n:'Wirbelhieb',      cd:12, d:'Jeder Schwertkämpfer trifft alle Feinde um sich herum mit doppeltem Schaden.'},
  bogen:    {n:'Feuersalve',      cd:15, d:'Jeder Bogenschütze schiesst 3 Brandpfeile, die Feinde in Brand setzen.'},
  moench:   {n:'Segen',           cd:18, d:'Heilt Verbündete um jeden Mönch um 25 % und gibt ihnen 6 s lang +25 % Schaden.'},
  pike:     {n:'Speerwall',       cd:14, d:'Pikeniere halten 5 s die Stellung: halber Schaden, jeder Stoss wirft Feinde zurück.'},
  ritter:   {n:'Schildwall',      cd:16, d:'Ritter blocken 4 s lang alle Geschosse gegen sich und die Truppen direkt dahinter.'},
  katapult: {n:'Brandgeschoss',   cd:16, d:'Jedes Katapult feuert sofort ein riesiges Brandgeschoss (dreifacher Schaden).'},
  berserker:{n:'Raserei',         cd:15, d:'Berserker: +80 % Angriffstempo und 35 % Lebensraub für 5 s, nehmen aber +20 % Schaden.'},
  paladin:  {n:'Heiliges Licht',  cd:20, d:'Heilt Verbündete im Umkreis um 35 % und versengt nahe Feinde.'},
  drache:   {n:'Flammenstoss',    cd:18, d:'Jeder Drache speit einen Flammenkegel: dreifacher Schaden und Brand.'}
};

// ---------- Synergien ----------
const SYN = [
  {n:'Heilaura', d:'Mönch nahe bei Ritter oder Paladin: diese heilen 3 % pro Sekunde.'},
  {n:'Schildwall-Deckung', d:'Bogenschützen hinter einem Ritter: +20 % Reichweite.'},
  {n:'Phalanx', d:'Pikenier neben Schwertkämpfer: beide nehmen 15 % weniger Schaden.'},
  {n:'Kriegsgeschrei', d:'Berserker in der Nähe: Bauern machen +25 % Schaden.'}
];
const SYN_OF = {moench:[0], ritter:[0, 1], paladin:[0], bogen:[1], pike:[2], schwert:[2], berserker:[3], bauer:[3]};

// ---------- Skillbäume: 3 Äste × (Stufe 1: 3 Ränge, Stufe 2: 2 Ränge, Meister: 1 Rang) ----------
// Effekte: hp dmg rate speed armor ls crit skcd skpow regen siege heal = Anteil; range splash healr = Pixel; Flags = 1
const SP = 10; // höchstens 10 Skillpunkte pro Krieger
function spFor(l) { return Math.max(0, Math.min(SP, Math.floor((l || 1) / 2))); } // 1 Punkt je 2 Stufen, alle erst auf Stufe 20
const NODE_MAX = [3, 2, 1];
const N = (n, e, d) => ({n, e, d});
const TREES = {
  bauer: [
    {n:'Horde', c:'#8a6a3a', nodes:[N('Billig', {cost:0.08}, '−8 % Kosten'), N('Schnell rekrutiert', {cd:0.18}, '−18 % Wartezeit'), N('Zwillinge', {twin:1}, '25 %: ein zweiter Bauer kommt gratis mit')]},
    {n:'Wut', c:'#c0392b', nodes:[N('Geschärfte Gabel', {dmg:0.1}, '+10 % Schaden'), N('Zäh', {hp:0.12}, '+12 % Leben'), N('Letzte Wut', {last:1}, 'Unter 35 % Leben: +50 % Schaden, −30 % Schaden erlitten')]},
    {n:'Plünderer', c:'#e08a2f', nodes:[N('Flink', {speed:0.08}, '+8 % Tempo'), N('Brandstifter', {siege:0.25}, '+25 % Schaden an Burgen'), N('Fackel', {burn:1}, 'Treffer setzen Feinde in Brand')]}
  ],
  schwert: [
    {n:'Verteidiger', c:'#2f7de1', nodes:[N('Kettenhemd', {hp:0.1}, '+10 % Leben'), N('Schildblock', {armor:0.06}, '−6 % Schaden erlitten'), N('Schildwacht', {shieldaura:1}, 'Verbündete in der Nähe: −15 % Schaden erlitten')]},
    {n:'Klingenmeister', c:'#c0392b', nodes:[N('Schärfe', {dmg:0.08}, '+8 % Schaden'), N('Präzision', {crit:0.08}, '+8 % Chance auf doppelten Schaden'), N('Wirbelklinge', {cleave:1}, 'Hiebe treffen auch Feinde neben dem Ziel')]},
    {n:'Veteran', c:'#7a4fb0', nodes:[N('Drill', {rate:0.08}, '+8 % Angriffstempo'), N('Kampfrausch', {ls:0.06}, '6 % Lebensraub'), N('Wirbelmeister', {skpow:0.6, skcd:0.25}, 'Wirbelhieb: +60 % Stärke, −25 % Abklingzeit')]}
  ],
  bogen: [
    {n:'Scharfschütze', c:'#2f7de1', nodes:[N('Langbogen', {range:12}, '+12 Reichweite'), N('Zielwasser', {crit:0.1}, '+10 % Chance auf doppelten Schaden'), N('Durchschuss', {pierce:1}, 'Pfeile treffen auch den Feind dahinter')]},
    {n:'Feuer', c:'#e0442f', nodes:[N('Pech', {dmg:0.08}, '+8 % Schaden'), N('Glut', {skpow:0.2}, 'Feuersalve +20 %'), N('Brandpfeile', {burn:1}, 'Jeder Pfeil setzt in Brand')]},
    {n:'Schnellschuss', c:'#3f8a30', nodes:[N('Flinke Finger', {rate:0.08}, '+8 % Angriffstempo'), N('Leichtes Leder', {speed:0.1, hp:0.08}, '+10 % Tempo, +8 % Leben'), N('Salvenmeister', {skcd:0.35, skpow:0.3}, 'Feuersalve: −35 % Abklingzeit, +30 % Stärke')]}
  ],
  moench: [
    {n:'Heiler', c:'#3f8a30', nodes:[N('Kräuterkunde', {heal:0.18}, '+18 % Heilung'), N('Fürsorge', {healr:25}, '+25 Heil-Reichweite'), N('Wunder', {skpow:0.7}, 'Segen +70 %')]},
    {n:'Eiferer', c:'#e0442f', nodes:[N('Glaubensfeuer', {dmg:0.2}, '+20 % Schaden'), N('Bussgewand', {hp:0.12}, '+12 % Leben'), N('Läuterung', {burn:1}, 'Lichtstrahlen setzen in Brand')]},
    {n:'Prediger', c:'#ffb02e', nodes:[N('Ermutigung', {skcd:0.1}, '−10 % Abklingzeit Segen'), N('Standhaft', {armor:0.08}, '−8 % Schaden erlitten'), N('Kriegspredigt', {aura:1}, 'Verbündete in der Nähe: +15 % Schaden')]}
  ],
  pike: [
    {n:'Wall', c:'#2f7de1', nodes:[N('Dicker Wams', {hp:0.1}, '+10 % Leben'), N('Igel', {armor:0.07}, '−7 % Schaden erlitten'), N('Unerschütterlich', {last:1}, 'Unter 35 % Leben: +50 % Schaden, −30 % Schaden erlitten')]},
    {n:'Reiterschreck', c:'#c0392b', nodes:[N('Lange Pike', {range:6}, '+6 Reichweite'), N('Stossen', {dmg:0.1}, '+10 % Schaden'), N('Aushebeln', {stun:1}, '20 %: Ziel ist kurz betäubt')]},
    {n:'Phalanx', c:'#7a4fb0', nodes:[N('Formation', {skpow:0.15}, 'Speerwall +15 %'), N('Drill', {cd:0.12}, '−12 % Wartezeit'), N('Schildaura', {shieldaura:1}, 'Verbündete in der Nähe: −15 % Schaden erlitten')]}
  ],
  ritter: [
    {n:'Tank', c:'#2f7de1', nodes:[N('Plattenrüstung', {hp:0.12}, '+12 % Leben'), N('Schildträger', {armor:0.07}, '−7 % Schaden erlitten'), N('Bollwerk', {shieldaura:1}, 'Verbündete in der Nähe: −15 % Schaden erlitten')]},
    {n:'Schaden', c:'#c0392b', nodes:[N('Lanzenstoss', {dmg:0.1}, '+10 % Schaden'), N('Sturmangriff', {speed:0.1}, '+10 % Tempo'), N('Durchbruch', {knock:1, first:1}, 'Erster Stoss dreifach, Treffer werfen zurück')]},
    {n:'Anführer', c:'#ffb02e', nodes:[N('Banner', {skcd:0.1}, '−10 % Abklingzeit Schildwall'), N('Ehrenkodex', {regen:0.006}, 'heilt 0,6 % pro Sekunde'), N('Feldherr', {aura:1}, 'Verbündete in der Nähe: +15 % Schaden')]}
  ],
  katapult: [
    {n:'Belagerer', c:'#8a6a3a', nodes:[N('Schwere Steine', {siege:0.05}, '+5 % Schaden an Burgen'), N('Gegengewicht', {range:15}, '+15 Reichweite'), N('Mauerbrecher', {siege:0.15}, '+15 % Schaden an Burgen (höchstens 10 % der Burg pro Treffer)')]},
    {n:'Artillerist', c:'#e0442f', nodes:[N('Splitter', {splash:8}, '+8 Wirkungsradius'), N('Pulver', {dmg:0.1}, '+10 % Schaden'), N('Brandsatz', {burn:1}, 'Einschläge setzen in Brand')]},
    {n:'Mechaniker', c:'#3f8a30', nodes:[N('Gute Räder', {speed:0.15}, '+15 % Tempo'), N('Verstärkt', {hp:0.15}, '+15 % Leben'), N('Schnellladung', {rate:0.3}, '+30 % Angriffstempo')]}
  ],
  berserker: [
    {n:'Blutdurst', c:'#a3121e', nodes:[N('Blutrausch', {ls:0.05}, '5 % Lebensraub'), N('Narben', {hp:0.1}, '+10 % Leben'), N('Unsterblich', {last:1}, 'Unter 35 % Leben: +50 % Schaden, −30 % Schaden erlitten')]},
    {n:'Gemetzel', c:'#c0392b', nodes:[N('Doppelaxt', {dmg:0.1}, '+10 % Schaden'), N('Toben', {rate:0.08}, '+8 % Angriffstempo'), N('Schlachter', {cleave:1}, 'Hiebe treffen auch Feinde neben dem Ziel')]},
    {n:'Wilder', c:'#e08a2f', nodes:[N('Sprinter', {speed:0.1}, '+10 % Tempo'), N('Urwut', {skpow:0.25}, 'Raserei +25 %'), N('Todesschrei', {boom:1}, 'Explodiert beim Tod und trifft Feinde in der Nähe')]}
  ],
  paladin: [
    {n:'Beschützer', c:'#2f7de1', nodes:[N('Segensrüstung', {armor:0.06}, '−6 % Schaden erlitten'), N('Glaube', {hp:0.1}, '+10 % Leben'), N('Schutzaura', {shieldaura:1}, 'Verbündete in der Nähe: −15 % Schaden erlitten')]},
    {n:'Kreuzritter', c:'#c0392b', nodes:[N('Heiliger Zorn', {dmg:0.1}, '+10 % Schaden'), N('Urteil', {crit:0.08}, '+8 % Chance auf doppelten Schaden'), N('Richtschwert', {stun:1}, '20 %: Ziel ist kurz betäubt')]},
    {n:'Lichtbringer', c:'#ffb02e', nodes:[N('Strahlen', {skpow:0.15}, 'Heiliges Licht +15 %'), N('Andacht', {skcd:0.12}, '−12 % Abklingzeit'), N('Heilige Aura', {healaura:1}, 'Verbündete in der Nähe heilen 2 % pro Sekunde')]}
  ],
  drache: [
    {n:'Uralt', c:'#3f8a30', nodes:[N('Schuppenpanzer', {hp:0.1}, '+10 % Leben'), N('Zähigkeit', {regen:0.006}, 'heilt 0,6 % pro Sekunde'), N('Drachenhaut', {armor:0.25}, '−25 % Schaden erlitten')]},
    {n:'Inferno', c:'#e0442f', nodes:[N('Glutkern', {dmg:0.1}, '+10 % Schaden'), N('Weite Flammen', {splash:10}, '+10 Wirkungsradius'), N('Höllenfeuer', {burn:1}, 'Feuer brennt nach')]},
    {n:'Schrecken', c:'#7a4fb0', nodes:[N('Schwingen', {speed:0.1}, '+10 % Tempo'), N('Brüllen', {skcd:0.12}, '−12 % Abklingzeit'), N('Furcht', {stun:1}, '20 %: Ziel ist kurz betäubt')]}
  ]
};
function trNew() { return [0, 0, 0, 0, 0, 0, 0, 0, 0]; }
function trUsed(a) { let n = 0; for (const v of a) n += v; return n; }
function trValid(a, max) {
  if (!Array.isArray(a) || a.length !== 9) return false;
  for (let b = 0; b < 3; b++) {
    const r = [a[b * 3], a[b * 3 + 1], a[b * 3 + 2]];
    for (let i = 0; i < 3; i++) if (!(Number.isInteger(r[i]) && r[i] >= 0 && r[i] <= NODE_MAX[i])) return false;
    if (r[1] > 0 && r[0] < 1) return false;
    if (r[2] > 0 && r[0] + r[1] < 3) return false;
  }
  return trUsed(a) <= (max === undefined ? SP : max);
}
function trCan(a, i, max) { const b = a.slice(); b[i]++; return trValid(b, max); }
function trMods(k, a) {
  const m = {};
  if (!TREES[k] || !trValid(a)) return m;
  for (let b = 0; b < 3; b++) for (let i = 0; i < 3; i++) {
    const r = a[b * 3 + i]; if (!r) continue;
    const e = TREES[k][b].nodes[i].e;
    for (const x in e) m[x] = (m[x] || 0) + e[x] * r;
  }
  return m;
}
function trRandom(rand, pts) { // zufälliger, gültiger Baum für Bots
  rand = rand || Math.random; pts = pts === undefined ? SP : pts;
  const a = trNew(), b = (rand() * 3) | 0;
  if (pts >= 4) { a[b * 3] = 2; a[b * 3 + 1] = 1; a[b * 3 + 2] = 1; }
  for (let i = 0; i < 40 && trUsed(a) < pts; i++) { const j = ((rand() * 3) | 0) * 3 + (rand() < 0.6 ? 0 : 1); if (trCan(a, j, pts)) a[j]++; }
  return a;
}

// ---------- Skins und Truhen ----------
const RAR = ['Gewöhnlich', 'Selten', 'Episch', 'Legendär'];
const RAR_COL = ['#b9b2a3', '#3f9be8', '#b45ee0', '#ffb02e'];
const DUP_GOLD = [15, 35, 90, 250];
const SKINS = [
  {id:'wald',   n:'Waldläufer',  r:0, m:'#3f7a3a', d:'#24502a', l:'#8fcf7a', b:'#4f6b3a'},
  {id:'rost',   n:'Rostbraun',   r:0, m:'#9a5a2a', d:'#5e3416', l:'#d79a62', b:'#8a4a22', s:'#a07050'},
  {id:'asche',  n:'Aschgrau',    r:0, m:'#7a7f88', d:'#4a4e56', l:'#b9bec6', b:'#5a5e66', s:'#8a8f96'},
  {id:'moor',   n:'Moorviolett', r:0, m:'#6a4a8a', d:'#3e2a56', l:'#ab8ad0', b:'#4a3a5a'},
  {id:'bronze', n:'Bronze',      r:1, m:'#b0762a', d:'#6e4614', l:'#e6b467', s:'#c08a3a', b:'#7a5228'},
  {id:'frost',  n:'Frost',       r:1, m:'#6fc6e8', d:'#2f7fa6', l:'#d4f4ff', s:'#cfefff', b:'#5a8aa6'},
  {id:'blut',   n:'Blutrot',     r:1, m:'#a3121e', d:'#5c0810', l:'#e0505a', s:'#7a2a2a', b:'#5c0810'},
  {id:'gold',   n:'Gold',        r:2, m:'#e0b020', d:'#8a6a10', l:'#fff0a0', s:'#f2c230', b:'#a07818'},
  {id:'schatten',n:'Schatten',   r:2, m:'#2a2438', d:'#120e1c', l:'#6a5a8a', s:'#3a3448', b:'#1c1626'},
  {id:'knochen',n:'Knochen',     r:2, m:'#e8e0c8', d:'#9a907a', l:'#ffffff', s:'#efe6cf', b:'#b8ad90'},
  {id:'hoelle', n:'Höllenfeuer', r:3, m:'#d8401a', d:'#6a1408', l:'#ffb040', s:'#3a1a14', b:'#6a1408'},
  {id:'geist',  n:'Geisterhaft', r:3, m:'#7af0d0', d:'#2a8a78', l:'#d8fff4', s:'#bff8ea', b:'#3aa890'}
];
const SKIN_BY = {}; SKINS.forEach(s => SKIN_BY[s.id] = s);
// Eine Truhe je Liga (10 Ligen seit 14.12.). Je höher die Liga, desto mehr Gold/Kronen und desto bessere Seltenheit.
const CHEST = ['Holztruhe', 'Steintruhe', 'Bronzetruhe', 'Eisentruhe', 'Silbertruhe', 'Goldtruhe', 'Platintruhe', 'Diamanttruhe', 'Meistertruhe', 'Legendentruhe'];
const NCH = CHEST.length;
const CHEST_PRICE = 300;
const CHEST_ODDS = [ // Gewöhnlich, Selten, Episch, Legendär
  [0.72, 0.245, 0.03, 0.005], [0.66, 0.29, 0.04, 0.01], [0.60, 0.33, 0.055, 0.015], [0.53, 0.37, 0.08, 0.02], [0.46, 0.40, 0.11, 0.03],
  [0.38, 0.43, 0.15, 0.04], [0.30, 0.45, 0.19, 0.06], [0.20, 0.47, 0.25, 0.08], [0.10, 0.48, 0.31, 0.11], [0.03, 0.45, 0.37, 0.15]];
function chestOdds(tier) { return CHEST_ODDS[Math.max(0, Math.min(NCH - 1, tier | 0))].slice(); }
const CHEST_GOLD = [15, 25, 35, 50, 70, 95, 125, 165, 215, 280]; // Grund-Gold je Truhe (dazu Zufall)
// Burg-Skins: nur aus Platin- bis Legendentruhen, rein optisch
const CASTLES = [
  {id:'eis',     n:'Eisburg',     r:2},
  {id:'knochen', n:'Knochenburg', r:2},
  {id:'lava',    n:'Lavaburg',    r:3},
  {id:'geist',   n:'Geisterburg', r:3}
];
const CASTLE_BY = {}; CASTLES.forEach(s => CASTLE_BY[s.id] = s);
const CASTLE_CH = [0, 0, 0, 0, 0, 0, 0.05, 0.1, 0.14, 0.18]; // Chance auf einen Burg-Skin je Truhe
const CHEST_KR = [3, 5, 7, 10, 13, 17, 22, 28, 35, 45];     // Kronen je Truhe (nur Feldzug, im Duell und in der Rangliste ohne Wirkung)
const PITY = 10;                             // spätestens jede 10. Truhe mindestens Episch
function pityLeft(sv) { return Math.max(1, PITY - (sv.pity || 0)); }
function openChest(sv, tier, rand) {
  rand = rand || Math.random;
  const odds = chestOdds(tier); let r = rand(), rar = 0;
  for (let i = 0; i < 4; i++) { if (r < odds[i]) { rar = i; break; } r -= odds[i]; rar = i; }
  const pity = (sv.pity || 0) >= PITY - 1 && rar < 2;
  if (pity) rar = 2;
  const kr = Math.round(CHEST_KR[tier] * cfgF('kr'));
  let gold = Math.round((CHEST_GOLD[tier] + Math.floor(rand() * (10 + tier * 5))) * cfgF('gold'));
  sv.kronen = (sv.kronen || 0) + kr;
  sv.csk = sv.csk || [];
  const free = CASTLES.filter(c => !sv.csk.includes(c.id));
  if (free.length && rand() < CASTLE_CH[tier]) { // Burg-Skin statt Krieger-Skin
    const w = c => c.r === 3 ? (tier >= NCH - 1 ? 2 : 1) : 3, tot = free.reduce((n, c) => n + w(c), 0);
    let q = rand() * tot, cs = free[free.length - 1];
    for (const c of free) { q -= w(c); if (q < 0) { cs = c; break; } }
    sv.csk.push(cs.id); sv.pity = 0;
    sv.gold = (sv.gold || 0) + gold;
    return {cs:cs.id, rar:cs.r, dup:false, gold, kr, tier, pity:false};
  }
  const pool = SKINS.filter(s => s.r === rar), skin = pool[(rand() * pool.length) | 0];
  const k = ORDER[(rand() * ORDER.length) | 0];
  sv.sk = sv.sk || {}; sv.sk[k] = sv.sk[k] || [];
  const dup = sv.sk[k].includes(skin.id);
  if (dup) gold += DUP_GOLD[rar]; else sv.sk[k].push(skin.id);
  sv.gold = (sv.gold || 0) + gold;
  sv.pity = rar >= 2 ? 0 : (sv.pity || 0) + 1;
  return {k, skin:skin.id, rar, dup, gold, kr, tier, pity};
}
// Saison-Titel, z. B. «Legende S1»: Schlüssel 'liga-saison'
function titleOk(t) { return typeof t === 'string' && /^[0-9]-[1-9][0-9]{0,2}$/.test(t); }
function titleName(t) { if (!titleOk(t)) return ''; const [li, s] = t.split('-'); return LEAGUES[+li].n + ' S' + s; }
function titleLi(t) { return titleOk(t) ? +t[0] : -1; }

// ---------- Rangliste ----------
// 10 Ligen (14.12., yanko). Die alten 6 Ligen behalten ihre Punktgrenzen (ausser Gold 1200 -> 1000),
// dazwischen kamen Stein, Eisen, Platin und Meister.
const LEAGUES = [
  {n:'Holz', min:0, c:'#8a5a2e'}, {n:'Stein', min:150, c:'#8f8a80'}, {n:'Bronze', min:300, c:'#b0762a'}, {n:'Eisen', min:500, c:'#6f8294'},
  {n:'Silber', min:700, c:'#b9c4cf'}, {n:'Gold', min:1000, c:'#e0b020'}, {n:'Platin', min:1350, c:'#7fe0c0'}, {n:'Diamant', min:1800, c:'#6fd6f0'},
  {n:'Meister', min:2150, c:'#e0503a'}, {n:'Legende', min:2500, c:'#c04ae0'}
];
const OLD_LI = [0, 2, 4, 5, 7, 9]; // alte Liga-/Truhen-Nummer (6 Ligen) -> neue (10 Ligen)
function league(rp) { let i = 0; for (let j = 0; j < LEAGUES.length; j++) if (rp >= LEAGUES[j].min) i = j; return i; }
const SEASON_MS = 28 * 864e5, SEASON_0 = Date.UTC(2026, 11, 1);
function seasonOf(now) { return Math.max(1, Math.floor((now - SEASON_0) / SEASON_MS) + 1); }
function seasonEnds(now) { return SEASON_0 + seasonOf(now) * SEASON_MS; }
function defRk() { return {rp:0, best:0, w:0, l:0, streak:0, season:0, sbest:0}; }
function seasonCheck(sv, now) { // neue Saison: Belohnung nach bester Liga, Punkte halbiert
  const s = seasonOf(now), rk = sv.rk;
  if (!rk.season) { rk.season = s; return null; }
  if (rk.season === s) return null;
  const li = league(rk.sbest || 0), played = rk.w + rk.l > 0, old = rk.season;
  rk.season = s; rk.rp = Math.floor(rk.rp / 2); rk.sbest = rk.rp;
  if (!played) return null;
  const gold = 100 + li * 85, nch = 1 + Math.min(2, li >> 1); sv.gold += gold;
  for (let i = 0; i < nch; i++) addChest(sv, li);
  const ti = li + '-' + old;
  sv.tis = sv.tis || []; if (!sv.tis.includes(ti)) sv.tis.push(ti);
  if (titleLi(sv.ti) <= li) sv.ti = ti; // besserer oder gleich guter Titel wird gleich getragen
  return {li, gold, chests:nch, ti};
}
const CB_FULL = 100, CB_WIN = 34, CB_LOSS = 10; // Truhen-Balken: 3 Siege oder z. B. 2 Siege + 4 Niederlagen = 1 Truhe
function addChest(sv, tier) { sv.chests = sv.chests || []; if (sv.chests.length < 30) sv.chests.push(tier); }
const BOT_A = ['Graf', 'Baron', 'Ritter', 'Lady', 'Hexe', 'Fürst', 'Herzogin', 'Söldner', 'Mönch', 'Jarl'];
const BOT_B = ['Rabenherz', 'Eisenzahn', 'Blutmond', 'Nebelklinge', 'Aschenkron', 'Wolfsbann', 'Dornfels', 'Schattenfurt', 'Grimmbart', 'Krähenstein', 'Sturmfang', 'Moorgrund'];
// Rangliste: jeder spielt mit seinen eigenen Krieger-Stufen. Bot-Stufen wachsen mit der Liga.
// Holz/Bronze: nie über dem Stufen-Schnitt deines Ranglisten-Decks. Ab Silber dürfen Bots etwas darüber liegen
// (BOT_PLUS, 14.12., yanko: Rangliste schwerer), höchstens bis BOT_LV der Liga.
const BOT_LV = [1, 2, 3, 5, 7, 10, 12, 14, 16, 18];
const BOT_PLUS = [0, 0, 0, 0, 1, 1, 1, 2, 2, 2];
const BOT_PTS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]; // höchstens so viele Skillpunkte je Krieger
function botLevel(li, myLv) { return Math.max(1, Math.min(UMAX, BOT_LV[li], Math.round(myLv === undefined ? UMAX : myLv) + BOT_PLUS[li])); }
function makeBot(rp, rand, maxPts, myLv) { // maxPts: Bots haben nie mehr Skillpunkte als der Spieler im Schnitt; myLv: Stufen-Schnitt des Spieler-Decks
  rand = rand || Math.random;
  const brp = Math.max(0, Math.round(rp + (rand() - 0.45) * 140)), li = league(brp);
  const pool = ORDER.slice(), deck = [];
  while (deck.length < DECK) deck.push(pool.splice((rand() * pool.length) | 0, 1)[0]);
  if (!deck.some(k => UNITS[k].proj)) deck[7] = 'bogen';
  const tr = {}, skin = {}, ul = {}, base = botLevel(li, myLv);
  const pts = Math.min(BOT_PTS[li], maxPts === undefined ? SP : maxPts + BOT_PLUS[li]);
  for (const k of ORDER) { ul[k] = Math.max(1, base - (rand() < 0.3 ? 1 : 0)); tr[k] = trRandom(rand, Math.min(pts, spFor(ul[k]))); }
  for (const k of deck) if (rand() < 0.25 + li * 0.055) { const s = SKINS[(rand() * (li >= 5 ? 12 : 7)) | 0]; skin[k] = s.id; }
  const cs = li >= 6 && rand() < CASTLE_CH[li] * 2.2 ? CASTLES[(rand() * CASTLES.length) | 0].id : '';
  const iq = Math.min(0.95, 0.12 + li * 0.085 + (li >= 4 ? 0.05 : 0) + (brp - LEAGUES[li].min) / 4000);
  return {name:BOT_A[(rand() * BOT_A.length) | 0] + ' ' + BOT_B[(rand() * BOT_B.length) | 0], rp:brp, li, deck, tr, skin, iq, cs, ul};
}
function settleRanked(sv, win, bot) {
  const rk = sv.rk, li0 = league(rk.rp), diff = Math.max(-1, Math.min(1, (bot.rp - rk.rp) / 300));
  let d;
  if (win) { rk.streak = Math.max(0, rk.streak) + 1; d = Math.round(28 + diff * 8) + Math.min(4, rk.streak - 1) * 4; rk.w++; }
  else { rk.streak = 0; d = -Math.round((18 - diff * 6) * [0.4, 0.55, 0.7, 0.85, 1, 1, 1.05, 1.1, 1.15, 1.2][li0]); rk.l++; }
  rk.rp = Math.max(0, rk.rp + d); rk.best = Math.max(rk.best, rk.rp); rk.sbest = Math.max(rk.sbest || 0, rk.rp);
  const li = league(rk.rp), gold = Math.round((win ? 25 + li * 6 + Math.min(4, rk.streak - 1) * 5 : 6) * cfgF('gold')), kr = Math.round((win ? 6 : 2) * cfgF('kr'));
  sv.gold = (sv.gold || 0) + gold;
  sv.kronen += kr;
  // Truhen-Balken: jedes Spiel lädt ihn (Sieg mehr, Niederlage weniger), voll = Truhe der aktuellen Liga
  const cb0 = sv.cb || 0, add = (win ? CB_WIN : CB_LOSS) * (CFG.chest ? 2 : 1);
  let cb = cb0 + add, nch = 0;
  while (cb >= CB_FULL) { cb -= CB_FULL; nch++; addChest(sv, li); }
  sv.cb = cb;
  return {rk:true, win, d, rp:rk.rp, li, li0, gold, kr, chest:nch ? li : -1, nch, cb0, cb, add, streak:rk.streak, bot:bot.name};
}

// ---------- Burg-Ausbau ----------
const UPG = {
  mauer:   {name:'Mauern',       base:6,  max:25},
  schatz:  {name:'Schatzkammer', base:6,  max:25},
  kaserne: {name:'Kaserne',      base:9,  max:25},
  turm:    {name:'Bogenturm',    base:10, max:25}
};
const UPG_KEYS = ['mauer','schatz','kaserne','turm'];
function upgCost(k, l) { return Math.round(UPG[k].base * (1 + l * 0.75)); }
function unitCost(k, l) { return Math.round((2 + 1.5 * Math.min(7, ORDER.indexOf(k) * 0.8)) * (1 + 0.5 * (l - 1))); } // l = aktuelle Stufe
function unitMul(l) { return 1 + 0.1 * (l - 1); }
const POWS = ['POW!','BAM!','KLONK!','ZACK!','WUMMS!'];

function defUL() { const o = {}; ORDER.forEach(k => o[k] = 1); return o; }
function defTr() { const o = {}; ORDER.forEach(k => o[k] = trNew()); return o; }
function defSave() { return {v:VERSION, max:1, stars:{}, kronen:0, up:{mauer:0, schatz:0, kaserne:0, turm:0}, ul:defUL(), snd:1, pvpW:0, pvpL:0, vol:defVol(), ai:{lvl:1, best:0, w:0},
  deck:[], tr:defTr(), skin:{}, sk:{}, gold:0, chests:[], rk:defRk(), seen:{}, pity:0, csk:[], cs:'', tis:[], ti:'', cb:0, lg:10, ddk:[], lz:{L:0, n:0}, bon:0}; }
function defVol() { return {master:0.8, kampf:1, stimme:0.8, schritt:0.6, trommel:0.9, burg:1, menue:0.7, hall:0.5}; }
function cleanDeck(d, max) {
  const o = [];
  for (const k of (Array.isArray(d) ? d : [])) if (UNITS[k] && ORDER.includes(k) && !o.includes(k) && (!max || UNITS[k].unlock <= max) && o.length < DECK) o.push(k);
  return o;
}
function fixSave(s) {
  const o = Object.assign(defSave(), s || {});
  o.up = Object.assign(defSave().up, (s && s.up) || {});
  o.ul = Object.assign(defUL(), (s && s.ul) || {});
  o.stars = Object.assign({}, (s && s.stars) || {});
  o.ai = Object.assign({lvl:1, best:0, w:0}, (s && s.ai) || {});
  o.vol = Object.assign(defVol(), (s && s.vol) || {});
  for (const k in o.vol) o.vol[k] = Math.max(0, Math.min(1, +o.vol[k] || 0));
  o.deck = cleanDeck(o.deck);
  o.ddk = cleanDeck(o.ddk); // eigenes Duell-Deck (alle Krieger wählbar), leer = wie Feldzug-Deck
  if (!o.deck.length) { const un = ORDER.filter(k => UNITS[k].unlock <= o.max); o.deck = un.length > DECK ? un.slice(-DECK) : ORDER.slice(0, DECK); }
  o.tr = defTr(); for (const k of ORDER) if (s && s.tr && trValid(s.tr[k], spFor(o.ul[k]))) o.tr[k] = s.tr[k].slice();
  o.sk = {}; o.skin = {};
  for (const k of ORDER) {
    const own = ((s && s.sk && s.sk[k]) || []).filter(id => SKIN_BY[id]);
    if (own.length) o.sk[k] = [...new Set(own)];
    const cur = s && s.skin && s.skin[k];
    if (cur && own.includes(cur)) o.skin[k] = cur;
  }
  o.gold = Math.max(0, Math.floor(+o.gold || 0));
  const old = s && s.v !== undefined && s.lg !== 10; // Spielstand aus der Zeit mit 6 Ligen: Truhen und Titel umrechnen
  o.chests = (Array.isArray(o.chests) ? o.chests : []).map(t => { t = t | 0; return old ? OLD_LI[Math.max(0, Math.min(5, t))] : Math.max(0, Math.min(NCH - 1, t)); }).slice(0, 30);
  if (old) { const m = t => titleOk(t) ? OLD_LI[Math.min(5, +t[0])] + t.slice(1) : t; o.tis = (Array.isArray(o.tis) ? o.tis : []).map(m); o.ti = m(o.ti); }
  o.lg = 10; o.cb = Math.max(0, Math.min(CB_FULL - 1, Math.floor(+o.cb || 0)));
  o.rk = Object.assign(defRk(), (s && s.rk) || {});
  o.pity = Math.max(0, Math.min(PITY - 1, Math.floor(+o.pity || 0)));
  o.csk = [...new Set((Array.isArray(o.csk) ? o.csk : []).filter(id => CASTLE_BY[id]))];
  o.cs = o.csk.includes(o.cs) ? o.cs : '';
  o.tis = [...new Set((Array.isArray(o.tis) ? o.tis : []).filter(titleOk))].slice(-40);
  o.ti = o.tis.includes(o.ti) ? o.ti : '';
  o.seen = Object.assign({}, (s && s.seen) || {});
  const lz = (s && s.lz) || {}; o.lz = {L:Math.max(0, Math.min(MAXLV, lz.L | 0)), n:Math.max(0, Math.min(BONUS_LOSS - 1, lz.n | 0))};
  o.bon = Math.max(0, Math.min(MAXLV, (s && s.bon) | 0));
  o.v = VERSION;
  return o;
}
// Deck für Feldzug und Duelle: gewählte Karten, mit freigeschalteten Kriegern aufgefüllt
function playDeck(sv) {
  const d = cleanDeck(sv.deck, sv.max);
  for (const k of ORDER) if (d.length < DECK && UNITS[k].unlock <= sv.max && !d.includes(k)) d.push(k);
  return d;
}
function rankedAvgLv(sv) { const d = rankedDeck(sv); return d.reduce((n, k) => n + ((sv.ul && sv.ul[k]) || 1), 0) / d.length; }
function rankedDeck(sv) {
  const d = cleanDeck(sv.deck);
  for (const k of ORDER) if (d.length < DECK && !d.includes(k)) d.push(k);
  return d;
}
// Duell-Deck: frei gewählte 8 Krieger (im Duell sind alle 10 verfügbar), sonst das Feldzug-Deck, aufgefüllt
function duelDeck(sv) {
  const d = cleanDeck(sv.ddk && sv.ddk.length ? sv.ddk : sv.deck);
  for (const k of ORDER) if (d.length < DECK && !d.includes(k)) d.push(k);
  return d;
}
function loadout(sv) { return {v:VERSION, dv:DUEL_V, dm:sv.dtree ? 1 : 0, max:sv.max, up:Object.assign({}, sv.up), ul:Object.assign({}, sv.ul), deck:playDeck(sv), dk:duelDeck(sv), tr:JSON.parse(JSON.stringify(sv.tr || {})), skin:Object.assign({}, sv.skin || {}), cs:sv.cs || '', ti:sv.ti || ''}; }
function rankedLo(deck, tr, skin, lv) { // gleiche Burg für beide; lv = eigene Krieger-Stufen (Rangliste), ohne lv alle Stufe 10 (Duell)
  const ul = {}; ORDER.forEach(k => ul[k] = lv ? Math.max(1, Math.min(UMAX, Math.floor(+lv[k]) || 1)) : 10);
  return {v:VERSION, max:MAXLV, up:{mauer:10, schatz:10, kaserne:10, turm:5}, ul, deck, tr, skin:skin || {}};
}
function progressScore(s) {
  let n = s.max * 100000 + (s.kronen || 0) + (s.gold || 0) + ((s.rk && (s.rk.w + s.rk.l)) || 0) * 50;
  for (const k of UPG_KEYS) n += ((s.up && s.up[k]) || 0) * 100;
  for (const k of ORDER) n += ((s.ul && s.ul[k]) || 1) * 100 + ((s.sk && s.sk[k] && s.sk[k].length) || 0) * 60;
  return n;
}
// Duell: alle Werte gleich (Stufe 10, gleiche Burg, alle Krieger). Zwei Modi, der Gastgeber wählt:
// ohne Skillbaum = exakt gleiche Werte; mit Skillbaum = beide 10 Punkte, eigene Ast-Wahl (fehlende Punkte automatisch).
const DUEL_V = 5; // 4: eigenes Duell-Deck (lo.dk), 5: Startsignal vor dem Duell
function trFill(a, pts) { // fehlende Skillpunkte setzen: zuerst im meistgenutzten Ast, Knoten der Reihe nach
  a = trValid(a) ? a.slice() : trNew();
  const sum = b => a[b * 3] + a[b * 3 + 1] + a[b * 3 + 2];
  for (const b of [0, 1, 2].sort((x, y) => sum(y) - sum(x) || x - y))
    for (let i = 0; i < 3; i++) while (trUsed(a) < pts && trCan(a, b * 3 + i, pts)) a[b * 3 + i]++;
  return a;
} // Duell-Regeln; beide Spieler brauchen dieselbe Fassung
function duelLo(lo, tree) {
  const tr = {}, skin = {};
  for (const k of ORDER) { tr[k] = tree ? trFill(lo && lo.tr && lo.tr[k], SP) : trNew(); const id = lo && lo.skin && lo.skin[k]; if (typeof id === 'string' && SKIN_BY[id]) skin[k] = id; }
  const d = cleanDeck(lo && (Array.isArray(lo.dk) && lo.dk.length ? lo.dk : lo.deck));
  for (const k of ORDER) if (d.length < DECK && !d.includes(k)) d.push(k);
  const o = rankedLo(d, tr, skin); o.cs = lo && CASTLE_BY[lo.cs] ? lo.cs : ''; o.ti = lo && titleOk(lo.ti) ? lo.ti : '';
  return o;
}
function cleanLoadout(lo) { // Daten des Online-Gegners begrenzen
  const n = (v, a, b) => Math.max(a, Math.min(b, Math.floor(+v) || a));
  const o = {v:VERSION, max:n(lo && lo.max, 1, MAXLV), up:{}, ul:{}, tr:{}};
  for (const k of UPG_KEYS) o.up[k] = n(lo && lo.up && lo.up[k], 0, UPG[k].max);
  for (const k of ORDER) { o.ul[k] = n(lo && lo.ul && lo.ul[k], 1, UMAX); const t = lo && lo.tr && lo.tr[k]; o.tr[k] = trValid(t, spFor(o.ul[k])) ? t.slice() : trNew(); }
  o.skin = {}; for (const k of ORDER) { const id = lo && lo.skin && lo.skin[k]; if (typeof id === 'string' && SKIN_BY[id]) o.skin[k] = id; }
  o.deck = cleanDeck(lo && lo.deck, o.max);
  if (!o.deck.length) o.deck = ORDER.filter(k => UNITS[k].unlock <= o.max).slice(0, DECK);
  o.cs = lo && typeof lo.cs === 'string' && CASTLE_BY[lo.cs] ? lo.cs : ''; o.ti = lo && titleOk(lo.ti) ? lo.ti : '';
  return o;
}

// Seite aus einem Spielstand (Spieler oder Online-Gegner)
function sideFrom(lo) {
  const u = lo.up, pm = 1 + 0.07 * u.kaserne, mul = {}, mod = {};
  ORDER.forEach(k => { mul[k] = pm * unitMul((lo.ul && lo.ul[k]) || 1); mod[k] = trMods(k, lo.tr && lo.tr[k]); });
  mul.boss = pm; mod.boss = {};
  const hp = Math.round(800 * (1 + 0.2 * u.mauer));
  const deck = lo.deck && lo.deck.length ? lo.deck.slice(0, DECK) : ORDER.filter(k => UNITS[k].unlock <= lo.max).slice(0, DECK);
  return {hp, hpMax:hp, coins:40 + 15 * u.schatz, income:5 + 0.6 * u.schatz, mul, mod, deck, skin:lo.skin || {}, cs:lo.cs || '', max:lo.max,
    tdmg: u.turm > 0 ? 9 * (1 + 0.35 * u.turm) : 0, trate:1.3, tcd:1, ai:false, iq:0, pm, vis:Math.min(5, Math.floor(u.mauer / 5)), turm:u.turm};
}
function aiBoost(lvl) { return 0.9 * Math.pow(1.06, lvl - 1); }
function sideAI(lo, lvl) { // KI-Gegner: deine eigene Stärke plus Aufschlag, der mit jedem Sieg wächst
  const s = sideFrom(Object.assign({}, lo, {deck:ORDER.filter(k => UNITS[k].unlock <= Math.max(lo.max, 2))}));
  const b = aiBoost(lvl);
  for (const k in s.mul) s.mul[k] *= b;
  for (const k of ORDER) s.mod[k] = trMods(k, trRandom(undefined, spFor((lo.ul && lo.ul[k]) || 1)));
  s.hp = s.hpMax = Math.round(s.hpMax * b); s.income *= 1 + (b - 1) * 0.6; s.coins *= b; s.tdmg *= b;
  s.pm *= b; s.ai = true; s.cs = ''; s.iq = Math.min(0.8, 0.3 + lvl * 0.03); s.max = Math.max(lo.max, 2);
  s.vis = Math.min(5, s.vis + 1);
  return s;
}
// Rangliste: Einkommen der Bots je Liga (14.12., yanko: schwerer; vorher 0.97/0.92/0.99/1.1/1.2/1.32), dazu Admin-Regler rk
const RK_HARD = [1, 1, 1, 1, 1.04, 1.1, 1.16, 1.22, 1.27, 1.32];
const RK_ALL = 1.2; // 14.12., yanko: ganze Rangliste nochmals 20 % schwerer (Bot-Einkommen in allen Ligen)
const FZ_HARD = 1.3; // Grundschwierigkeit Feldzug (14.12., yanko: Feldzug schwerer)
const FZ_LATE = 0.025; // je Level ab 80 zusätzlich (yanko: ab 80 wirklich schwerer)
function fzMul(L) { // Feldzug-Härte: Grundwert × Admin-Regler, wächst von Level 3 bis 20 langsam ein (Einstieg bleibt leicht)
  const f = FZ_HARD * cfgF('fz');
  const late = L >= 80 ? 1 + FZ_LATE * (L - 79) : 1; // ab Level 80 steil: Gipfel soll wirklich schwer sein
  return (1 + (f - 1) * Math.min(1, Math.max(0, (L - 2) / 18))) * (1 + (late - 1) * cfgF('fz'));
}
// Bonusrunde «Schatzjagd» (14.12., yanko): nach 3 echten Niederlagen am gleichen Feldzug-Level genau eine leichte Runde,
// in der man 30–70 Kronen sammelt. Aufgeben zählt nicht (dann gibt es kein settle()).
const BONUS_LOSS = 3, BONUS_T = 45, BONUS_MIN = 30, BONUS_MAX = 70, BONUS_SACK = 2, BONUS_KILLS = 15, BONUS_CASTLE = 10;
function sideBonus(L) { // Räuberlager: deutlich schwächer als das Level selbst, keine Schützen, kein Boss
  const s = sideCampaign(L);
  for (const k in s.mul) s.mul[k] *= 0.55;
  s.pm *= 0.55; s.hp = s.hpMax = Math.round(s.hpMax * 0.6); s.income *= 0.5; s.coins *= 0.5; s.tdmg = 0; s.turm = 0; s.iq = 0;
  return s;
}
function sideCampaign(L) {
  const f = fzMul(L);
  const em = (1 + 0.024 * (L - 1)) * (L >= 8 ? 1.12 : 1) * f, mul = {}, mod = {}; // +12 %: Spieler haben jetzt Skills und Skillbäume
  KIDX.forEach(k => { mul[k] = em; mod[k] = {}; });
  const hp = Math.round(700 * (1 + 0.07 * (L - 1)) * f);
  return {hp, hpMax:hp, coins:(15 + L * 3) * f, income:(3.2 + L * 0.12) * (1 + (f - 1) * 0.6), mul, mod, skin:{}, max:Math.max(1, L - 1),
    deck:ORDER.filter(k => UNITS[k].unlock <= Math.max(1, L - 1)),
    tdmg: L >= 15 ? 6 * em : 0, trate:1.8, tcd:2, ai:true, iq:L >= 12 ? Math.min(0.55, L / 120) : 0, pm:em, vis:Math.min(5, Math.floor((L - 1) / 20)), turm:L >= 15 ? 1 : 0};
}

class Battle {
  // opts: {demo:true} | {pvp: loadout des Gegners} | {ai: KI-Stufe} | {rk: Bot}
  constructor(L, sv, opts) {
    opts = opts || {};
    this.L = L; this.sv = sv; this.demo = !!opts.demo; this.pvp = !!opts.pvp; this.aiLvl = opts.ai || 0; this.rk = opts.rk || null;
    this.t = 0; this.units = []; this.proj = []; this.fx = []; this.uid = 0; this.fxid = 0; this.auraT = 0; this.aiT = 0;
    this.S = {};
    if (this.rk) {
      this.S[1] = sideFrom(rankedLo(rankedDeck(sv), sv.tr, sv.skin, sv.ul));
      this.S[-1] = sideFrom(rankedLo(this.rk.deck, this.rk.tr, this.rk.skin, this.rk.ul));
      const E = this.S[-1]; E.ai = true; E.iq = this.rk.iq; this.S[1].cs = sv.cs || ''; E.cs = this.rk.cs || '';
      const bm = (RK_HARD[this.rk.li] || 1) * RK_ALL * cfgF('rk'); E.income *= bm; E.coins *= bm;
    } else {
      const lo = loadout(sv); lo.skin = sv.skin || {};
      this.dm = opts.tree ? 1 : 0; // Duell-Modus: 1 = mit Skillbaum
      this.S[1] = sideFrom(this.pvp ? duelLo(lo, this.dm) : lo);
      this.S[-1] = this.pvp ? sideFrom(duelLo(opts.pvp, this.dm)) : this.aiLvl ? sideAI(loadout(sv), this.aiLvl) : opts.bonus ? sideBonus(L) : sideCampaign(L);
    }
    this.bonus = !!opts.bonus && !this.pvp && !this.rk && !this.aiLvl;
    if (this.bonus) { const P = this.S[1]; P.coins *= 1.6; P.income *= 1.3; this.bk = 0; this.bkills = 0; this.loot = []; this.lootT = 1.2; this.lootId = 0; }
    for (const sd of [1, -1]) { const s = this.S[sd]; s.cool = {}; s.sk = {}; ORDER.forEach(k => { s.cool[k] = 0; s.sk[k] = 0; }); s.abil = 0; s.rain = -1; s.shake = 0; }
    this.abilMax = 28; this.cap = this.pvp || this.rk ? 30 : 45;
    this.enext = null; this.edelay = 3;
    this.bossDone = this.pvp || !!this.aiLvl || !!this.rk || this.bonus || L % 10 !== 0;
    this.over = 0; this.kills = 0;
    this.oppLo = this.rk ? Object.assign(rankedLo(this.rk.deck, this.rk.tr, this.rk.skin, this.rk.ul), {cs:this.rk.cs || ''}) : this.pvp ? duelLo(opts.pvp, this.dm) : null; // für die Gegner-Ansicht
    this.sfx = null;
    this.lag = 0; this.hq = []; // Duell: Befehle des Gastgebers warten so lange, wie die des Gastes unterwegs sind
  }
  get pc() { return this.S[1].hp; } get pcMax() { return this.S[1].hpMax; }
  get ec() { return this.S[-1].hp; } get ecMax() { return this.S[-1].hpMax; }
  get coins() { return this.S[1].coins; } get cool() { return this.S[1].cool; } get abil() { return this.S[1].abil; }
  get pshake() { return this.S[1].shake; } get eshake() { return this.S[-1].shake; }
  get deck() { return this.S[1].deck; }
  snd(n, o) { if (this.sfx) this.sfx(n, o); }
  addFx(f) { f.id = ++this.fxid; this.fx.push(f); }
  unlocked(k, sd) { return UNITS[k].unlock <= this.S[sd || 1].max; }
  abilOn(sd) { return this.pvp || !!this.rk || this.S[sd || 1].max >= ABIL_UNLOCK; }
  count(side) { let n = 0; for (const u of this.units) if (u.side === side) n++; return n; }
  costOf(k, sd) { return Math.round(UNITS[k].cost * (1 - ((this.S[sd || 1].mod[k] || {}).cost || 0))); }
  cdOf(k, sd) { return UNITS[k].cd * (1 - ((this.S[sd || 1].mod[k] || {}).cd || 0)); }
  canBuy(k, sd) { sd = sd || 1; const s = this.S[sd]; return !this.over && this.unlocked(k, sd) && s.deck.includes(k) && s.coins >= this.costOf(k, sd) && s.cool[k] <= 0 && this.count(sd) + this.queued(sd, 'k') < this.cap; }
  later(sd) { return this.pvp && sd > 0 && this.lag > 0; }
  queued(sd, a, k) { if (sd < 0) return 0; let n = 0; for (const q of this.hq) if (q.a === a && (!k || q.k === k)) n++; return n; }
  buy(k, sd) {
    sd = sd || 1;
    if (!this.canBuy(k, sd)) return false;
    const s = this.S[sd];
    s.coins -= this.costOf(k, sd); s.cool[k] = this.cdOf(k, sd); this.snd('spawn', {x:sd > 0 ? PC_X + 60 : EC_X - 60});
    if (this.later(sd)) { this.hq.push({t:this.t + this.lag, a:'k', k, c:this.costOf(k, sd)}); return true; }
    this.place(k, sd);
    return true;
  }
  place(k, sd) {
    const s = this.S[sd];
    this.spawn(k, sd);
    if (s.mod[k].twin && Math.random() < 0.25 && this.count(sd) < this.cap) this.spawn(k, sd);
  }
  runQueue() { // verzögerte Befehle des Gastgebers ausführen
    while (this.hq.length && this.hq[0].t <= this.t) {
      const q = this.hq.shift(), s = this.S[1];
      if (q.a === 'k') { s.cool[q.k] = this.cdOf(q.k, 1); if (this.count(1) < this.cap) this.place(q.k, 1); else s.coins += q.c; }
      else if (q.a === 's') { s.sk[q.k] = 0; this.useSkill(q.k, 1, true); }
      else if (q.a === 'a') { s.abil = this.abilMax; this.useAbil(1, true); }
    }
  }
  useAbil(sd, now) {
    sd = sd || 1; const s = this.S[sd];
    if (!this.abilOn(sd) || s.abil < this.abilMax || this.over) return false;
    if (!now && this.later(sd)) { if (this.queued(sd, 'a')) return false; s.abil = 0; this.hq.push({t:this.t + this.lag, a:'a'}); return true; }
    s.abil = 0; s.rain = 0.55;
    for (let i = 0; i < 34; i++) this.addFx({k:'rain', x:sd > 0 ? 190 + Math.random() * 640 : 130 + Math.random() * 640, t:-Math.random() * 0.4, life:0.55, side:sd});
    this.addFx({k:'pow', x:480, y:190, s:'PFEILHAGEL!', t:0, life:1.3, big:1});
    this.snd('abil');
    return true;
  }
  // ----- Aktiv-Skills -----
  mine(k, sd) { return this.units.filter(u => u.side === sd && u.k === k && u.hp > 0); }
  skillReady(k, sd) { sd = sd || 1; const s = this.S[sd]; return !this.over && s.deck.includes(k) && s.sk[k] <= 0 && this.units.some(u => u.side === sd && u.k === k && u.hp > 0); }
  skillCd(k, sd) { return SKILLS[k].cd * (1 - ((this.S[sd || 1].mod[k] || {}).skcd || 0)); }
  useSkill(k, sd, now) {
    sd = sd || 1;
    if (!this.skillReady(k, sd)) return false;
    if (!now && this.later(sd)) { if (this.queued(sd, 's', k)) return false; this.S[sd].sk[k] = this.skillCd(k, sd); this.hq.push({t:this.t + this.lag, a:'s', k}); return true; }
    const s = this.S[sd], m = s.mod[k] || {}, pw = 1 + (m.skpow || 0), own = this.mine(k, sd);
    s.sk[k] = this.skillCd(k, sd);
    const foes = () => this.units.filter(e => e.side !== sd && e.hp > 0);
    const buff = (u, o) => { u.buf = Object.assign({t:0}, u.buf && u.buf.t > 0 ? u.buf : {}, o); };
    switch (k) {
      case 'bauer': for (const u of own) buff(u, {t:5 * Math.sqrt(pw), spd:1.6, dmg:Math.min(2.2, 1.5 * Math.sqrt(pw)), k:'sturm'}); break;
      case 'schwert':
        for (const u of own) { for (const e of foes()) if (Math.abs(e.x - u.x) < 62 && !UNITS[e.k].fly) this.hurt(e, u.dmg * 2 * pw * ctr(u.k, e.k), u); this.addFx({k:'slash', x:u.x, y:GROUND + u.y - 26, t:0, life:0.45, side:sd}); u.atk = 0.35; }
        break;
      case 'bogen':
        for (const u of own) {
          const tg = foes().filter(e => (e.x - u.x) * sd > -12 && (e.x - u.x) * sd < 280).sort((a, b) => (a.x - b.x) * sd).slice(0, 3);
          tg.forEach((e, i) => this.shoot(u, e, {k:'farrow', mult:1.3 * pw, burn:1, delay:i * 0.12}));
          u.atk = 0.35;
        }
        break;
      case 'moench':
        for (const u of own) {
          for (const a of this.units) if (a.side === sd && a.hp > 0 && Math.abs(a.x - u.x) < 170) { this.heal(a, a.max * 0.25 * pw); buff(a, {t:6, dmg:Math.max((a.buf && a.buf.t > 0 && a.buf.dmg) || 1, 1.25 * Math.min(1.6, pw)), k:a.buf && a.buf.k}); }
          this.addFx({k:'holy', x:u.x, y:GROUND + u.y - 30, t:0, life:0.9, r:170, side:sd});
        }
        break;
      case 'pike': for (const u of own) buff(u, {t:5 * pw, wall:1, k:'wall'}); break;
      case 'ritter': for (const u of own) buff(u, {t:4 * pw, shield:1, k:'shield'}); break;
      case 'katapult':
        for (const u of own) {
          let best = null, bn = -1;
          for (const e of foes()) { const dx = (e.x - u.x) * sd; if (dx < 0 || dx > 460) continue; let n = 0; for (const f of foes()) if (Math.abs(f.x - e.x) < 70) n++; if (n > bn) { bn = n; best = e; } }
          if (best) this.shoot(u, best, {k:'fire', mult:3 * pw, burn:1, splash:75, big:1});
          else this.shoot(u, null, {k:'fire', mult:3 * pw, splash:75, big:1});
          u.atk = 0.35;
        }
        break;
      case 'berserker': for (const u of own) buff(u, {t:5 * Math.sqrt(pw), rate:1.8, ls:0.35, vuln:1.2, k:'rage'}); break;
      case 'paladin':
        for (const u of own) {
          for (const a of this.units) if (a.side === sd && a.hp > 0 && Math.abs(a.x - u.x) < 160) this.heal(a, a.max * 0.35 * pw);
          for (const e of foes()) if (Math.abs(e.x - u.x) < 110) this.hurt(e, u.dmg * pw, u);
          this.addFx({k:'holy', x:u.x, y:GROUND + u.y - 40, t:0, life:1, r:160, side:sd});
        }
        break;
      case 'drache':
        for (const u of own) {
          for (const e of foes()) { const dx = (e.x - u.x) * sd; if (dx > -10 && dx < 180) { this.hurt(e, u.dmg * 3 * pw * ctr(u.k, e.k), u); this.ignite(e, u.dmg * 0.5 * pw); } }
          this.addFx({k:'flame', x:u.x + sd * 30, y:GROUND + u.y - 80, t:0, life:0.8, side:sd});
          u.atk = 0.35;
        }
        break;
    }
    this.addFx({k:'pow', x:sd > 0 ? 330 : 630, y:170, s:SKILLS[k].n.toUpperCase() + '!', t:0, life:1.1, big:1, side:sd});
    this.snd('sk_' + k);
    return true;
  }
  spawn(k, side) {
    const d = UNITS[k], s = this.S[side], m = s.mod[k] || {}, hp = d.hp * s.mul[k] * (1 + (m.hp || 0));
    this.units.push({k, side, id: ++this.uid, x: side > 0 ? PC_X - 4 : EC_X + 4, y: Math.random() * 24 - 12,
      hp, max: hp, dmg: d.dmg * s.mul[k] * (1 + (m.dmg || 0)), cd: Math.random() * 0.3, anim: Math.random() * 6, walk: true, atk: 0, hit: 0,
      m, buf:null, burn:0, bdps:0, stun:0, first:m.first ? 1 : 0, ht:0.5, ax:{dmg:1, armor:0, regen:0, range:0}, skin:s.skin[k] || ''});
  }
  pickEnemy() {
    if (this.aiLvl || this.rk) return this.pickSmart();
    const av = this.S[-1].deck;
    const w = av.map((k, i) => 1 + i * this.L / 20);
    let r = Math.random() * w.reduce((a, b) => a + b, 0);
    for (let i = 0; i < av.length; i++) { r -= w[i]; if (r <= 0) return av[i]; }
    return av[0];
  }
  pickSmart() { // KI: reagiert auf das Schlachtfeld und kontert (je nach Stärke)
    const E = this.S[-1], av = E.deck.filter(k => UNITS[k].unlock <= E.max), iq = E.iq || 0.3;
    const mine = this.count(-1), theirs = this.count(1);
    let front = 0; for (const u of this.units) if (u.side > 0) front = Math.max(front, u.x);
    const danger = front > EC_X - 260;
    const foes = this.units.filter(u => u.side > 0);
    const w = av.map((k, i) => {
      let x = 1 + ORDER.indexOf(k) * 0.9;
      if ((danger || theirs > mine + 3) && UNITS[k].cost <= 60) x *= 3; // schnell verteidigen
      if (UNITS[k].proj && theirs > 4) x *= 1.6;
      let f = 0; for (const e of foes) f += (ctr(k, e.k) - 1) - (ctr(e.k, k) - 1) * 0.8;
      if (foes.length) x *= Math.max(0.15, 1 + iq * f / Math.sqrt(foes.length) * 1.5);
      return x;
    });
    let r = Math.random() * w.reduce((a, b) => a + b, 0);
    for (let i = 0; i < av.length; i++) { r -= w[i]; if (r <= 0) return av[i]; }
    return av[0];
  }
  aiSkills(sd) {
    const s = this.S[sd], iq = s.iq || 0;
    if (iq <= 0) return;
    for (const k of s.deck) {
      if (!this.skillReady(k, sd) || Math.random() > (this.rk ? iq * iq * 1.2 : iq)) continue;
      const own = this.mine(k, sd);
      const near = own.some(u => this.units.some(e => e.side !== sd && e.hp > 0 && Math.abs(e.x - u.x) < (UNITS[k].proj ? 260 : 120)));
      const hurt = this.units.some(a => a.side === sd && a.hp < a.max * 0.6);
      if ((k === 'moench' || k === 'paladin') ? hurt || near : near) this.useSkill(k, sd);
    }
  }
  heal(e, v) { if (e.hp <= 0 || e.hp >= e.max) return; const h = Math.min(v, e.max - e.hp); e.hp += h; if (h > e.max * 0.08) this.addFx({k:'heal', x:e.x, y:GROUND + e.y - 50, t:0, life:0.7, side:e.side}); }
  ignite(e, dps) { if (e.hp <= 0) return; e.bdps = Math.max(e.burn > 0 ? e.bdps : 0, dps); e.burn = 3; }
  shielded(e) { // steht e hinter (oder in) einem Schildwall?
    for (const r of this.units) if (r.side === e.side && r.k === 'ritter' && r.hp > 0 && r.buf && r.buf.t > 0 && r.buf.shield) { const dx = (r.x - e.x) * e.side; if (dx > -15 && dx < 120) return true; }
    return false;
  }
  hurt(e, d, src) {
    if (e.hp <= 0) return;
    let arm = (e.m.armor || 0) + e.ax.armor;
    const b = e.buf && e.buf.t > 0 ? e.buf : null;
    if (b && b.wall) arm += 0.5;
    if (b && b.shield) arm += 0.3;
    if (e.m.last && e.hp < e.max * 0.35) arm += 0.3;
    d *= Math.max(0.2, 1 - arm) * (b && b.vuln ? b.vuln : 1);
    e.hp -= d; e.hit = 0.15;
    if (src && src.hp > 0) { const ls = (src.m.ls || 0) + (src.buf && src.buf.t > 0 && src.buf.ls ? src.buf.ls : 0); if (ls) src.hp = Math.min(src.max, src.hp + d * ls); }
    if (e.hp <= 0) this.kill(e);
  }
  kill(e) {
    const d = UNITS[e.k];
    this.addFx({k:'puff', x:e.x, y:GROUND + e.y - (d.fly ? 70 : 22), t:0, life:0.6, big:d.r > 20});
    const killer = -e.side, r = e.k === 'boss' ? 150 : Math.round(d.cost * 0.55);
    this.S[killer].coins += r;
    if (killer > 0) { this.kills++; if (this.bonus && this.bkills < BONUS_KILLS) this.bkills++; }
    this.addFx({k:'txt', x:e.x, y:GROUND + e.y - 64, s:'+' + r, col:'#ffd23f', t:0, life:1, side:killer});
    this.snd('die', {v:e.k, x:e.x}); if (killer > 0) this.snd('coin');
    if (e.m.boom) {
      for (const f of this.units) if (f.side !== e.side && f.hp > 0 && Math.abs(f.x - e.x) < 70) this.hurt(f, e.dmg * 1.6, null);
      this.addFx({k:'boom', x:e.x, y:GROUND + e.y - 24, t:0, life:0.5, fire:true}); this.snd('boom', {x:e.x});
    }
  }
  hitCastle(side, d, cap) {
    if (this.demo) return;
    if ((this.pvp || this.aiLvl || this.rk) && this.t > 90) d *= 1 + (this.t - 90) / 20; // Belagerung: Kämpfe dauern nicht ewig
    const s = this.S[side];
    if (cap) d = Math.min(d, s.hpMax * cap); // Belagerungswaffen: ein Treffer nimmt höchstens diesen Anteil der Burg
    s.hp = Math.max(0, s.hp - d); s.shake = 0.2;
    this.snd('castle', {x:side > 0 ? PC_X : EC_X});
  }
  range(u) { return UNITS[u.k].range + (u.m.range || 0) + u.ax.range; }
  stepUnit(u, dt) {
    const d = UNITS[u.k];
    u.anim += dt; if (u.hit > 0) u.hit -= dt; if (u.atk > 0) u.atk -= dt; u.cd -= dt;
    if (u.buf && u.buf.t > 0) u.buf.t -= dt;
    const b = u.buf && u.buf.t > 0 ? u.buf : null;
    const rg = (u.m.regen || 0) + u.ax.regen; if (rg && u.hp < u.max) u.hp = Math.min(u.max, u.hp + u.max * rg * dt);
    if (u.burn > 0) { u.burn -= dt; this.hurt(u, u.bdps * dt, null); if (u.hp <= 0) return; }
    if (u.k === 'moench' && (u.ht -= dt) <= 0) { // Mönch heilt den am stärksten verletzten Verbündeten
      u.ht = 1.1; let tg = null, lo = 0.97;
      for (const a of this.units) if (a.side === u.side && a.hp > 0 && a !== u && Math.abs(a.x - u.x) < 115 + (u.m.healr || 0) && a.hp / a.max < lo) { lo = a.hp / a.max; tg = a; }
      if (tg) { this.heal(tg, (tg.max * 0.045 + 6 * this.S[u.side].mul.moench) * (1 + (u.m.heal || 0))); u.atk = 0.35; }
    }
    if (u.stun > 0) { u.stun -= dt; u.walk = false; return; }
    let best = null, bd = 1e9;
    for (const e of this.units) {
      if (e.side === u.side || e.hp <= 0) continue;
      const dx = (e.x - u.x) * u.side;
      if (dx < -12 || dx >= bd) continue;
      bd = dx; best = e;
    }
    const cdist = u.side > 0 ? EC_X - u.x : u.x - PC_X, R = this.range(u);
    if (best && bd <= R + UNITS[best.k].r) { u.walk = false; if (u.cd <= 0) this.attack(u, best); }
    else if (cdist <= R + 6) { u.walk = false; if (u.cd <= 0) this.attack(u, null); }
    else if (b && b.wall) u.walk = false;
    else { u.walk = true; u.x += u.side * d.speed * (1 + (u.m.speed || 0)) * (b && b.spd ? b.spd : 1) * dt; }
  }
  dmgMul(u) {
    const b = u.buf && u.buf.t > 0 ? u.buf : null;
    let m = u.ax.dmg * (b && b.dmg ? b.dmg : 1);
    if (u.m.last && u.hp < u.max * 0.35) m *= 1.5;
    if (u.first) { m *= 3; u.first = 0; }
    if (u.m.crit && Math.random() < u.m.crit) { m *= 2; this.addFx({k:'pow', x:u.x + u.side * 20, y:GROUND + u.y - 70, s:'KRIT!', t:0, life:0.5}); }
    return m;
  }
  attack(u, tgt) {
    const d = UNITS[u.k], b = u.buf && u.buf.t > 0 ? u.buf : null;
    u.cd = d.rate / (1 + (u.m.rate || 0)) / (b && b.rate ? b.rate : 1); u.atk = 0.35;
    const castle = !tgt, mul = this.dmgMul(u);
    if (d.proj) { this.shoot(u, tgt, {mult:mul}); return; }
    const dmg = u.dmg * mul * (castle ? (d.siege || 1) * (1 + (u.m.siege || 0)) : ctr(u.k, tgt.k));
    if (castle) this.hitCastle(-u.side, dmg);
    else {
      this.hurt(tgt, dmg, u);
      this.onHit(u, tgt, u.m, b && b.wall);
      if (u.m.cleave) for (const e of this.units) if (e !== tgt && e.side !== u.side && e.hp > 0 && Math.abs(e.x - tgt.x) < 38) this.hurt(e, dmg * 0.5, u);
      if (ctr(u.k, tgt.k) > 1.2 && Math.random() < 0.2) this.addFx({k:'pow', x:(u.x + tgt.x) / 2, y:GROUND - 70, s:'KONTER!', t:0, life:0.6});
    }
    if (Math.random() < 0.16) this.addFx({k:'pow', x: castle ? (u.side > 0 ? EC_X : PC_X) : (u.x + tgt.x) / 2,
      y: GROUND - 56 + Math.random() * 20, s: POWS[(Math.random() * POWS.length) | 0], t:0, life:0.5});
    this.snd('hit', {a:u.k, v:castle ? null : tgt.k, x:castle ? (u.side > 0 ? EC_X : PC_X) : tgt.x});
  }
  onHit(u, e, m, wall) {
    if (e.hp <= 0) return;
    if (m.burn) this.ignite(e, u.dmg * 0.3);
    if (m.stun && Math.random() < 0.2 && e.k !== 'boss') { e.stun = 0.8; this.addFx({k:'stun', x:e.x, y:GROUND + e.y - 60, t:0, life:0.8}); }
    if ((m.knock || wall) && !UNITS[e.k].fly && e.k !== 'boss') { e.x = Math.max(PC_X - 4, Math.min(EC_X + 4, e.x + u.side * (wall ? 16 : 22) * 14 / UNITS[e.k].r)); }
  }
  shoot(u, tgt, o) {
    const d = UNITS[u.k], sd = u.side, castle = !tgt, kind = o.k || d.proj;
    const h = d.fly ? 78 : (u.k === 'katapult' ? 52 : 34);
    let dmg = u.dmg * (o.mult || 1);
    if (castle) dmg *= (d.siege || 1) * (1 + (u.m.siege || 0));
    this.proj.push({k:kind, side:sd, src:u, sk:u.k, x0:u.x + sd * 12, y0:GROUND + u.y - h, tgt,
      tx: castle ? (sd > 0 ? EC_X + 26 : PC_X - 26) : tgt.x,
      ty: castle ? GROUND - 70 : GROUND + tgt.y - (UNITS[tgt.k].fly ? 70 : 24),
      t:-(o.delay || 0), dur: kind === 'stone' ? 1.1 : kind === 'fire' ? (u.k === 'katapult' ? 1.1 : 0.45) : kind === 'holy' ? 0.4 : 0.6,
      arc: kind === 'stone' || (kind === 'fire' && u.k === 'katapult') ? 120 : kind === 'arrow' || kind === 'farrow' ? 40 : 8,
      dmg, cap: castle && d.siege ? SIEGE_CAP : 0, splash:(o.splash || d.splash || 0) + (d.splash || o.splash ? (u.m.splash || 0) : 0), castle, burn:o.burn || u.m.burn, pierce:u.m.pierce, big:o.big});
    if (!o.delay) this.snd(kind === 'arrow' || kind === 'farrow' ? 'bow' : kind === 'holy' ? 'holy' : kind === 'fire' && u.k === 'drache' ? 'breath' : 'throw', {x:u.x});
  }
  stepProj(p, dt) {
    p.t += dt;
    if (p.tgt && p.tgt.hp > 0) { p.tx = p.tgt.x; p.ty = GROUND + p.tgt.y - (UNITS[p.tgt.k].fly ? 70 : 24); }
    if (p.t < p.dur) return;
    p.done = true;
    const src = p.src && p.src.hp > 0 ? p.src : null, m = (p.src && p.src.m) || {};
    if (p.castle) this.hitCastle(-p.side, p.dmg, p.cap);
    if (p.splash) {
      for (const e of this.units) if (e.side !== p.side && e.hp > 0 && Math.abs(e.x - p.tx) <= p.splash) {
        if (this.shielded(e)) continue;
        this.hurt(e, p.dmg * ctr(p.sk, e.k), src);
        if (p.burn) this.ignite(e, p.dmg * 0.25);
        if (m.stun && Math.random() < 0.2 && e.k !== 'boss') e.stun = 0.8;
      }
      this.addFx({k:'boom', x:p.tx, y:p.ty, t:0, life:p.big ? 0.8 : 0.5, fire:p.k === 'fire', big:p.big});
      this.snd('boom', {x:p.tx});
    } else if (!p.castle && p.tgt && p.tgt.hp > 0) {
      if (this.shielded(p.tgt)) { this.addFx({k:'block', x:p.tgt.x, y:p.ty, t:0, life:0.5}); this.snd('block'); return; }
      if (p.k === 'arrow' || p.k === 'farrow') this.snd('impact', {v:p.tgt.k, x:p.tx});
      this.hurt(p.tgt, p.dmg * ctr(p.sk, p.tgt.k), src);
      if (p.burn) this.ignite(p.tgt, p.dmg * 0.3);
      if (m.stun && Math.random() < 0.2 && p.tgt.k !== 'boss' && p.tgt.hp > 0) p.tgt.stun = 0.8;
      if (p.pierce) { const nx = this.units.find(e => e.side !== p.side && e.hp > 0 && e !== p.tgt && (e.x - p.tgt.x) * p.side > 0 && (e.x - p.tgt.x) * p.side < 60); if (nx && !this.shielded(nx)) this.hurt(nx, p.dmg * 0.6 * ctr(p.sk, nx.k), src); }
      if (p.k === 'farrow' || p.k === 'holy' && p.burn) this.addFx({k:'spark', x:p.tx, y:p.ty, t:0, life:0.3});
    }
  }
  auras() { // Auren und Synergien (alle 0,2 s)
    const us = this.units;
    for (const u of us) { u.ax.dmg = 1; u.ax.armor = 0; u.ax.regen = 0; u.ax.range = 0; u.syn = 0; }
    for (const a of us) {
      if (a.hp <= 0) continue;
      const m = a.m;
      for (const b of us) {
        if (b.side !== a.side || b.hp <= 0) continue;
        const dx = Math.abs(b.x - a.x);
        if (b !== a && dx < 90) {
          if (m.aura) b.ax.dmg = Math.max(b.ax.dmg, 1.15);
          if (m.shieldaura) b.ax.armor = Math.max(b.ax.armor, 0.15);
          if (m.healaura) b.ax.regen = Math.max(b.ax.regen, 0.02);
        }
        if (a.k === 'moench' && (b.k === 'ritter' || b.k === 'paladin') && dx < 110) { b.ax.regen = Math.max(b.ax.regen, 0.03); b.syn |= 1; }
        if (a.k === 'ritter' && b.k === 'bogen') { const d = (a.x - b.x) * a.side; if (d >= 0 && d < 170) { b.ax.range = UNITS.bogen.range * 0.2; b.syn |= 2; } }
        if (((a.k === 'pike' && b.k === 'schwert') || (a.k === 'schwert' && b.k === 'pike')) && dx < 55) { b.ax.armor = Math.max(b.ax.armor, 0.15); b.syn |= 4; }
        if (a.k === 'berserker' && b.k === 'bauer' && dx < 130) { b.ax.dmg = Math.max(b.ax.dmg, 1.25); b.syn |= 8; }
      }
    }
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
      this.proj.push({k:'arrow', side:sd, sk:'bogen', x0:sd > 0 ? 96 : W - 96, y0:GROUND - 150, tgt:tg, tx:tg.x, ty:GROUND + tg.y - 24, t:0, dur:0.7, arc:30,
        dmg:s.tdmg, splash:0, castle:false});
    }
  }
  update(dt) {
    for (const f of this.fx) f.t += dt;
    this.fx = this.fx.filter(f => f.t < f.life);
    for (const sd of [1, -1]) if (this.S[sd].shake > 0) this.S[sd].shake -= dt;
    if (this.over) return;
    this.t += dt;
    if (this.hq.length) this.runQueue();
    for (const sd of [1, -1]) {
      const s = this.S[sd];
      s.coins += s.income * dt;
      for (const k of ORDER) { if (s.cool[k] > 0) s.cool[k] -= dt; if (s.sk[k] > 0) s.sk[k] -= dt; }
      if (this.abilOn(sd) && s.abil < this.abilMax) s.abil = Math.min(this.abilMax, s.abil + dt);
      if (s.rain >= 0 && (s.rain -= dt) < 0) {
        const dmg = 40 * s.pm + 5 * (this.pvp || this.rk ? 30 : this.L);
        for (const e of this.units) if (e.side !== sd && e.hp > 0 && (sd > 0 ? e.x > 180 : e.x < W - 180) && !this.shielded(e)) this.hurt(e, dmg, null);
      }
    }
    if ((this.pvp || this.aiLvl || this.rk) && this.t > 120 && !this.demo) { // Belagerung: beide Burgen bröckeln langsam
      const k = 0.004 * (1 + (this.t - 120) / 30);
      for (const sd of [1, -1]) this.S[sd].hp = Math.max(0, this.S[sd].hp - this.S[sd].hpMax * k * dt);
    }
    // Gegner-KI (Feldzug, KI-Duell, Rangliste)
    const E = this.S[-1];
    if (E.ai && (this.edelay -= dt) <= 0) {
      if (!this.enext) this.enext = this.pickEnemy();
      if (E.coins >= this.costOf(this.enext, -1) && this.count(-1) < this.cap) {
        E.coins -= this.costOf(this.enext, -1); this.spawn(this.enext, -1); this.enext = null;
        this.edelay = (this.rk ? 1.1 - E.iq * 0.6 : 0.6) + Math.random() * 1.2;
      }
    }
    if (E.ai && (this.aiT -= dt) <= 0) { this.aiT = 0.5; this.aiSkills(-1); }
    if ((this.aiLvl || this.rk) && this.abilOn(-1) && E.abil >= this.abilMax) { let n = 0; for (const u of this.units) if (u.side > 0 && u.x > 300) n++; if (n >= 4) this.useAbil(-1); }
    if ((this.aiLvl || this.rk) && this.enext && E.coins < this.costOf(this.enext, -1) && this.edelay < -6) this.enext = null;
    if (!this.bossDone && this.t > 22) {
      this.bossDone = true; this.spawn('boss', -1);
      this.addFx({k:'pow', x:700, y:200, s:'BOSS!', t:0, life:1.4, big:1});
      this.snd('boss');
    }
    if (this.bonus) this.bonusTick(dt);
    if ((this.auraT -= dt) <= 0) { this.auraT = 0.2; this.auras(); }
    for (const u of this.units) if (u.hp > 0) this.stepUnit(u, dt);
    for (const p of this.proj) this.stepProj(p, dt);
    this.towers(dt);
    this.units = this.units.filter(u => u.hp > 0);
    this.proj = this.proj.filter(p => !p.done);
    const eDead = this.S[-1].hp <= 0, pDead = this.S[1].hp <= 0;
    if (eDead && pDead && this.pvp) { this.over = Math.random() < 0.5 ? 1 : -1; this.snd(this.over > 0 ? 'win' : 'lose'); } // Duell: Gleichstand per Münzwurf, nicht automatisch für den Gastgeber
    else if (eDead) { this.over = 1; this.snd('win'); }
    else if (pDead) { this.over = -1; this.snd('lose'); }
    else if (this.bonus && this.t >= BONUS_T) { this.over = 1; this.snd('win'); } // Zeit um: Schatzjagd endet
  }
  // ----- Bonusrunde: Goldsäcke fallen vom Himmel, Antippen gibt Kronen -----
  bonusTick(dt) {
    if ((this.lootT -= dt) <= 0 && this.t < BONUS_T - 2) {
      this.lootT = 2.4 + Math.random() * 1.2;
      this.loot.push({id:++this.lootId, x:200 + Math.random() * 560, y:-40, t:0, land:0, gold:Math.random() < 0.2});
    }
    for (const l of this.loot) {
      l.t += dt;
      if (!l.land) { l.y += (140 + l.t * 220) * dt; if (l.y >= GROUND - 6) { l.y = GROUND - 6; l.land = this.t; } }
    }
    this.loot = this.loot.filter(l => !l.land || this.t - l.land < 3.5); // liegen gelassen: verschwindet nach 3,5 s
  }
  grab(id) {
    if (!this.bonus || this.over) return false;
    const i = this.loot.findIndex(l => l.id === id); if (i < 0) return false;
    const l = this.loot[i], n = l.gold ? BONUS_SACK * 2 : BONUS_SACK;
    this.loot.splice(i, 1); this.bk += n;
    this.addFx({k:'txt', x:l.x, y:l.y - 40, s:'+' + n + ' Kronen', col:'#ffe14d', t:0, life:1.1, side:1});
    this.snd('coin');
    return true;
  }
  bonusParts() { // Aufschlüsselung der Kronen
    const castle = Math.floor(BONUS_CASTLE * (1 - Math.max(0, this.ec) / this.ecMax)) + (this.ec <= 0 ? 5 : 0);
    return {base:BONUS_MIN, sack:this.bk, kills:this.bkills, castle};
  }
  bonusKr() { const p = this.bonusParts(); return Math.max(BONUS_MIN, Math.min(BONUS_MAX, p.base + p.sack + p.kills + p.castle)); }
  stars() { const r = this.pc / this.pcMax; return r > 0.7 ? 3 : r > 0.35 ? 2 : 1; }

  // Kompakter Zustand für den Online-Gegner (aus Sicht des Gastgebers)
  snapshot() {
    const r = v => Math.round(v);
    const st = x => (x.buf && x.buf.t > 0 ? (x.buf.wall ? 1 : 0) | (x.buf.shield ? 2 : 0) | (x.buf.rate ? 4 : 0) | (x.buf.spd ? 32 : 0) : 0) | (x.burn > 0 ? 8 : 0) | (x.stun > 0 ? 16 : 0);
    const u = this.units.slice(0, 56).map(x => [x.id, KIDX.indexOf(x.k), x.side, r(x.x), r(x.y), r(x.hp / x.max * 100), x.walk ? 1 : 0, r(Math.max(0, x.atk) * 100), st(x)]);
    const p = this.proj.filter(x => x.t >= 0).slice(0, 24).map(x => [PROJ_K.indexOf(x.k), r(x.x0), r(x.y0), r(x.tx), r(x.ty), r(x.t * 100), r(x.dur * 100), r(x.arc)]);
    const f = this.fx.filter(x => x.k !== 'rain' && x.t < 0.3).slice(-12).map(x => [x.id, x.k, r(x.x), r(x.y), x.s || '', x.big ? 1 : 0, x.side || 0, r(x.r || 0)]);
    const rn = this.fx.some(x => x.k === 'rain' && x.t < 0) ? (this.fx.find(x => x.k === 'rain' && x.t < 0).side) : 0;
    const G = this.S[-1];
    return {t:r(this.t * 10), ov:this.over, h:[r(this.pc), this.pcMax, r(this.ec), this.ecMax],
      c:r(G.coins), ab:r(G.abil * 10), cl:ORDER.map(k => r(Math.max(0, G.cool[k]) * 10)), sk:ORDER.map(k => r(Math.max(0, G.sk[k]) * 10)), n:this.count(-1), u, p, f, rn,
      sh:[this.S[1].shake > 0 ? 1 : 0, G.shake > 0 ? 1 : 0]};
  }
}

// Belohnung nach dem Feldzug-Kampf (verändert den Spielstand)
// Admin-Einstellungen (aus Firestore config/game, sonst Standard). Faktoren in Prozent.
const CFG = {rk:100, fz:100, gold:100, kr:100, chest:0, msg:'', hide:'', admin:''};
const cfgF = k => Math.max(0.2, Math.min(10, (+CFG[k] || 100) / 100));
function settleBonus(sv, b) { // feste 30–70 Kronen, unabhängig vom Admin-Regler
  const kr = b.bonusKr(), parts = b.bonusParts();
  sv.kronen += kr; sv.bon = 0;
  return {win:true, bonus:true, kr, parts, L:b.L, fell:b.over < 0};
}
function settle(sv, b) {
  if (b.bonus) return settleBonus(sv, b);
  const L = b.L, win = b.over > 0;
  let kr, st = 0, newUnit = null, newAbil = false, bonus = false;
  if (!sv.lz || sv.lz.L !== L) sv.lz = {L, n:0};
  if (win) sv.lz = {L:0, n:0};
  else if (++sv.lz.n >= BONUS_LOSS) { sv.lz.n = 0; sv.bon = L; bonus = true; } // 3 echte Niederlagen hier: Bonusrunde
  if (win) {
    st = b.stars();
    const first = !sv.stars[L];
    kr = first ? 5 + Math.floor(L / 2) + st * 2 : 2 + Math.floor(L / 5) + st;
    sv.stars[L] = Math.max(sv.stars[L] || 0, st);
    if (L === sv.max && L < MAXLV) {
      sv.max = L + 1;
      newUnit = ORDER.find(k => UNITS[k].unlock === sv.max) || null;
      if (newUnit && sv.deck && !sv.deck.includes(newUnit) && sv.deck.length < DECK) sv.deck.push(newUnit);
      newAbil = sv.max === ABIL_UNLOCK;
    }
  } else kr = 1 + Math.floor(L / 10);
  kr = Math.round(kr * cfgF('kr'));
  sv.kronen += kr;
  return {win, st, kr, newUnit, newAbil, L, bonusNew:bonus, lzN:win ? 0 : sv.lz.n};
}
function settleAi(sv, win) {
  const a = sv.ai || {lvl:1, best:0, w:0};
  const kr = Math.round((win ? 8 + a.lvl * 2 : 3) * cfgF('kr'));
  if (win) { a.w = (a.w || 0) + 1; a.best = Math.max(a.best || 0, a.lvl); a.lvl += 3; } else a.lvl = Math.max(1, a.lvl - 1);
  sv.ai = a; sv.kronen += kr;
  return {win, st:0, kr, ai:true, lvl:a.lvl};
}
function settlePvp(sv, win) {
  const kr = Math.round((win ? 12 : 4) * cfgF('kr'));
  sv.kronen += kr; if (win) sv.pvpW = (sv.pvpW || 0) + 1; else sv.pvpL = (sv.pvpL || 0) + 1;
  return {win, st:0, kr, pvp:true};
}

if (typeof module !== 'undefined') module.exports = {BONUS_LOSS, BONUS_T, BONUS_MIN, BONUS_MAX, settleBonus, sideBonus, CFG, Battle, duelLo, duelDeck, trFill, DUEL_V, cleanLoadout, cleanDeck, DECK, SKIN_BY, UNITS, ORDER, UPG, UPG_KEYS, upgCost, unitCost, UMAX, defSave, fixSave, settle, settlePvp, settleAi, settleRanked, MAXLV, loadout, TREES, SKILLS, SKINS, trValid, trCan, trMods, trRandom, trNew, openChest, makeBot, botLevel, BOT_LV, rankedAvgLv, rankedLo, league, LEAGUES, rankedDeck, playDeck, seasonCheck, chestOdds, CASTLES, CASTLE_BY, PITY, pityLeft, titleOk, titleName, titleLi, CHEST_KR, ctr, SP, spFor, trUsed, CHEST, NCH, CB_FULL, CB_WIN, CB_LOSS, RK_HARD, BOT_PLUS, OLD_LI, CASTLE_CH, CHEST_GOLD};
