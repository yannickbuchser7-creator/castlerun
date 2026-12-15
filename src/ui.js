// ===== CastleRun: Grafik, Menüs, Steuerung =====
const FONT = "'Bangers', Impact, 'Arial Black', sans-serif";
const OL = '#2a1a12';
const TEAM = {'1': {m:'#2f7de1', d:'#1c4c99', l:'#8cc0ff'}, '-1': {m:'#de3b2a', d:'#8f2114', l:'#ff9f86'}};
const SKIN = '#f5c99c';
const KEY = 'castlerun_v2', KEY_V1 = 'castlerun_v1';
const TAU = Math.PI * 2;

const cv = document.getElementById('game');
const ctx = cv.getContext('2d');
let DPR = 1, scale = 1, offX = 0, offY = 0, EX = 0, EY = 0;
const FULL = c => c.fillRect(-EX, -EY, W + 2 * EX, H + 2 * EY);

let save = loadSave(KEY) || loadSave(KEY_V1) || fixSave(null); // Version 2 übernimmt beim ersten Start den Stand von Version 1 (die alte Version bleibt unverändert)
function loadSave(key) {
  try { const s = JSON.parse(localStorage.getItem(key)); if (s && s.up) return fixSave(s); } catch (e) {}
  return null;
}
function store() { try { localStorage.setItem(NET.key || KEY, JSON.stringify(save)); } catch (e) {} cloudSave(); }

// ---------- Zeichenhelfer ----------
function rr(c, x, y, w, h, r) { c.beginPath(); if (c.roundRect) c.roundRect(x, y, w, h, r); else c.rect(x, y, w, h); }
function circ(c, x, y, r) { c.beginPath(); c.arc(x, y, r, 0, TAU); }
const LW = 0.5;
function P(c, fill, lw) { c.fillStyle = fill; c.fill(); c.lineWidth = (lw || 3) * LW; c.strokeStyle = OL; c.lineJoin = 'round'; c.stroke(); }
function line(c, pts, col, lw) { c.beginPath(); c.moveTo(pts[0], pts[1]); for (let i = 2; i < pts.length; i += 2) c.lineTo(pts[i], pts[i + 1]); c.strokeStyle = col; c.lineWidth = col === OL ? lw * 0.6 : lw * 0.75; c.lineCap = 'round'; c.lineJoin = 'round'; c.stroke(); }
function poly(c, pts) { c.beginPath(); c.moveTo(pts[0], pts[1]); for (let i = 2; i < pts.length; i += 2) c.lineTo(pts[i], pts[i + 1]); c.closePath(); }
function txt(c, s, x, y, size, fill, align, stroke) {
  c.font = size + 'px ' + FONT; c.textAlign = align || 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round';
  c.lineWidth = Math.max(2.5, size / 7); c.strokeStyle = stroke || OL; c.strokeText(s, x, y);
  c.fillStyle = fill || '#fff'; c.fillText(s, x, y);
}
function lerp(a, b, t) { return a + (b - a) * t; }
function coin(c, x, y, r) {
  circ(c, x, y, r); P(c, '#ffcf33', 2.5);
  circ(c, x, y, r * 0.62); c.strokeStyle = '#d99a00'; c.lineWidth = 2; c.stroke();
  circ(c, x - r * 0.35, y - r * 0.35, r * 0.2); c.fillStyle = '#fff6c4'; c.fill();
}
function crown(c, x, y, s) {
  c.save(); c.translate(x, y); c.scale(s, s);
  poly(c, [-12, 8, -14, -8, -6, 0, 0, -12, 6, 0, 14, -8, 12, 8]); P(c, '#ffcf33', 2.5);
  circ(c, 0, 3, 2.5); c.fillStyle = '#e0442f'; c.fill();
  c.restore();
}
function star(c, x, y, r, fill) {
  c.beginPath();
  for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, rad = i % 2 ? r * 0.45 : r; c.lineTo(x + Math.cos(a) * rad, y + Math.sin(a) * rad); }
  c.closePath(); P(c, fill, 3);
}
function burst(c, x, y, r, n, fill) {
  c.beginPath();
  for (let i = 0; i < n * 2; i++) { const a = i * Math.PI / n, rad = i % 2 ? r * 0.62 : r; c.lineTo(x + Math.cos(a) * rad, y + Math.sin(a) * rad); }
  c.closePath(); P(c, fill, 3);
}

// ---------- Kämpfer ----------
function legs(c, ph, col, len, boot) {
  for (const s of [-1, 1]) {
    c.save(); c.translate(s * 4, -len); c.rotate(Math.sin(ph + (s > 0 ? 0 : Math.PI)) * 0.5);
    rr(c, -3.5, 0, 7, len, 3); P(c, col, 2.5);
    rr(c, -3.5, len - 4, 10, 5, 2); P(c, boot || '#4a2f1f', 2.5);
    c.restore();
  }
}
function head(c, x, y, r, side, angry) {
  circ(c, x, y, r); P(c, SKIN, 2.5);
  circ(c, x + r, y + 2, r * 0.3); P(c, '#eeb488', 2);
  circ(c, x + r * 0.42, y - 1, r * 0.32); P(c, '#fff', 1.8);
  circ(c, x + r * 0.52, y - 0.5, r * 0.15); c.fillStyle = OL; c.fill();
  const ang = side < 0 || angry;
  line(c, [x + r * 0.1, y - r * (ang ? 0.62 : 0.72), x + r * 0.75, y - r * (ang ? 0.42 : 0.72)], OL, 2.2);
  line(c, [x + r * 0.35, y + r * 0.55, x + r * 0.7, y + r * (ang ? 0.5 : 0.62)], OL, 2);
}
function swing(p, idle) {
  if (p < 0) return idle;
  if (p < 0.35) return lerp(idle, -1.4, p / 0.35);
  if (p < 0.65) return lerp(-1.4, 1.25, (p - 0.35) / 0.3);
  return lerp(1.25, idle, (p - 0.65) / 0.35);
}
function arm(c, x, y, ang, len, col, wfn) {
  c.save(); c.translate(x, y); c.rotate(ang);
  if (wfn) { c.save(); c.translate(len, 0); wfn(c); c.restore(); }
  rr(c, -3, -3.5, len + 3, 7, 3.5); P(c, col, 2.5);
  circ(c, len, 0, 3.8); P(c, SKIN, 2);
  c.restore();
}
function sword(len, glow) {
  return c => {
    rr(c, -2.5, -len, 5, len - 2, 2); P(c, glow ? '#f4fbff' : '#dfe7ee', 2.2);
    line(c, [0, -len + 4, 0, -5], '#9fb0bf', 1.2);
    rr(c, -7, -4, 14, 4, 2); P(c, '#d4a42a', 2);
  };
}
function thrust(p) { return p < 0 ? 0 : Math.sin(Math.min(1, p) * Math.PI) * 12; }

const DRAW = {
  bauer(c, t, ph, bob, p, u) {
    legs(c, ph, '#7a5a3a', 14);
    c.translate(0, -bob);
    rr(c, -9, -35, 18, 23, 6); P(c, t.b || '#b07d4a');
    poly(c, [-9, -31, -4, -35, 9, -18, 9, -13]); P(c, t.m, 2);
    head(c, 1, -45, 10, u.side);
    c.beginPath(); c.ellipse(1, -51, 17, 4.5, 0, 0, TAU); P(c, '#f2d16b', 2.5);
    c.beginPath(); c.arc(1, -52, 9, Math.PI, 0); P(c, '#f2d16b', 2.5);
    line(c, [-8, -53, 10, -53], '#c94a3a', 3);
    c.save(); c.translate(2 + thrust(p), -25);
    rr(c, -16, -2, 44, 4.5, 2); P(c, '#9b6b3a', 2);
    line(c, [28, -7, 28, 7], '#7d8791', 3.5);
    for (const yy of [-7, 0, 7]) line(c, [28, yy, 39, yy], '#7d8791', 3);
    circ(c, 0, 0, 3.8); P(c, SKIN, 2);
    c.restore();
  },
  schwert(c, t, ph, bob, p, u) {
    legs(c, ph, '#5b4636', 14);
    c.translate(0, -bob);
    circ(c, -8, -24, 10); P(c, t.m, 2.5); circ(c, -8, -24, 4); P(c, '#d4a42a', 2);
    rr(c, -9, -36, 18, 24, 6); P(c, t.m);
    rr(c, -9, -17, 18, 5, 2); P(c, '#6b4a2e', 2);
    head(c, 1, -46, 10, u.side);
    c.beginPath(); c.arc(1, -48, 11, Math.PI * 1.02, -0.02); c.closePath(); P(c, t.s || '#b8c2cc', 2.5);
    rr(c, 9, -50, 3, 9, 1); P(c, t.s || '#b8c2cc', 2);
    arm(c, 1, -30, swing(p, 0.55), 11, t.m, sword(26));
  },
  bogen(c, t, ph, bob, p, u) {
    legs(c, ph, '#4f5b33', 14);
    c.translate(0, -bob);
    rr(c, -14, -38, 6, 18, 2); P(c, t.b || '#8a5a2e', 2);
    for (const yy of [-41, -39]) line(c, [-12, yy + 3, -10, yy - 4], '#eee', 2);
    rr(c, -9, -35, 18, 23, 6); P(c, t.m);
    poly(c, [-9, -46, -20, -36, -8, -38]); P(c, t.d, 2.5);
    circ(c, 0, -46, 12); P(c, t.d, 2.5);
    head(c, 2, -45, 9.5, u.side);
    const pull = p < 0 ? 2 : p < 0.6 ? 2 + p / 0.6 * 8 : 2;
    c.save(); c.translate(2, -29); c.rotate(-0.12);
    rr(c, -3, -3.5, 16, 7, 3.5); P(c, t.m, 2.5);
    c.beginPath(); c.moveTo(13, -17); c.quadraticCurveTo(26, 0, 13, 17); c.strokeStyle = OL; c.lineWidth = 4.5; c.stroke();
    c.strokeStyle = '#a8703a'; c.lineWidth = 3; c.stroke();
    line(c, [13, -17, 13 - pull, 0, 13, 17], '#f4f0e0', 1.3);
    if (p >= 0 && p < 0.6) line(c, [13 - pull, 0, 26, 0], '#6b4a2e', 2);
    circ(c, 13, 0, 3.8); P(c, SKIN, 2);
    c.restore();
  },
  pike(c, t, ph, bob, p, u) {
    legs(c, ph, '#4b3b2e', 15);
    c.translate(0, -bob);
    rr(c, -10, -37, 20, 25, 6); P(c, t.s || '#9aa3ab');
    rr(c, -10, -37, 20, 14, 5); P(c, t.m, 2.5);
    head(c, 1, -47, 10, u.side);
    c.beginPath(); c.ellipse(1, -52, 17, 4, 0, 0, TAU); P(c, t.s || '#aeb8c2', 2.5);
    c.beginPath(); c.arc(1, -53, 9, Math.PI, 0); P(c, t.s || '#aeb8c2', 2.5);
    c.save(); c.translate(thrust(p), -27);
    rr(c, -22, -2.2, 70, 4.5, 2); P(c, '#8d5f33', 2);
    poly(c, [47, -6, 62, 0, 47, 6]); P(c, '#dfe7ee', 2.2);
    circ(c, 4, 0, 3.8); P(c, SKIN, 2);
    c.restore();
  },
  ritter(c, t, ph, bob, p, u) {
    const g = u.walk ? u.anim * 12 : 0;
    for (const [x, o] of [[-15, 0], [-9, Math.PI], [10, Math.PI / 2], [16, Math.PI * 1.5]]) {
      c.save(); c.translate(x, -22); c.rotate(Math.sin(g + o) * 0.45);
      rr(c, -2.8, 0, 5.6, 22, 2.5); P(c, '#7b4b2a', 2.2);
      rr(c, -3, 18, 6, 4, 1); P(c, '#2f2a26', 2);
      c.restore();
    }
    c.translate(0, -bob);
    c.beginPath(); c.moveTo(-22, -34); c.quadraticCurveTo(-38, -30, -32, -12); c.quadraticCurveTo(-28, -24, -20, -28); P(c, '#3d2a1c', 2.5);
    c.beginPath(); c.ellipse(0, -31, 25, 12, 0, 0, TAU); P(c, '#a8693c');
    poly(c, [16, -38, 26, -58, 34, -56, 24, -30]); P(c, '#a8693c', 2.5);
    c.beginPath(); c.ellipse(32, -55, 10, 6, 0.35, 0, TAU); P(c, '#a8693c', 2.5);
    poly(c, [27, -61, 29, -68, 32, -61]); P(c, '#a8693c', 2);
    circ(c, 31, -57, 1.6); c.fillStyle = OL; c.fill();
    line(c, [18, -44, 25, -58], '#3d2a1c', 4);
    c.beginPath(); c.moveTo(-22, -34); c.lineTo(20, -36); c.lineTo(22, -24);
    for (let i = 0; i < 6; i++) c.quadraticCurveTo(18 - i * 7, -16, 15 - i * 7, -22);
    c.closePath(); P(c, t.m, 2.5);
    line(c, [-12, -26, 10, -26], '#ffd94a', 2.5);
    rr(c, -9, -60, 16, 24, 5); P(c, t.s || '#b8c2cc');
    rr(c, -9, -50, 16, 7, 2); P(c, t.m, 2);
    rr(c, -8, -76, 15, 17, 5); P(c, t.s || '#c7d0d8', 2.5);
    line(c, [-1, -69, 7, -69], OL, 2.5);
    c.beginPath(); c.moveTo(-4, -76); c.quadraticCurveTo(-10, -90, -18, -84); c.quadraticCurveTo(-10, -82, -6, -74); P(c, t.l, 2);
    c.save(); c.translate(4 + thrust(p) * 1.2, -48);
    rr(c, -16, -2.5, 62, 5, 2.5); P(c, t.m, 2);
    poly(c, [46, -3, 58, 0, 46, 3]); P(c, '#dfe7ee', 2);
    c.beginPath(); c.ellipse(4, 0, 3, 8, 0, 0, TAU); P(c, t.s || '#b8c2cc', 2);
    c.restore();
  },
  katapult(c, t, ph, bob, p, u) {
    const roll = u.walk ? u.anim * 4 : 0;
    poly(c, [-20, -20, -6, -42, 0, -42, -10, -20]); P(c, t.b || '#8a5a2e', 2.5);
    rr(c, -26, -24, 52, 10, 3); P(c, t.b || '#9b6a38');
    let a;
    if (p < 0) a = Math.PI + 0.35;
    else if (p < 0.35) a = lerp(Math.PI + 0.35, Math.PI * 2 - 1.17, p / 0.35);
    else a = lerp(Math.PI * 2 - 1.17, Math.PI + 0.35, (p - 0.35) / 0.65);
    c.save(); c.translate(-4, -40); c.rotate(a);
    rr(c, -4, -3, 40, 6, 3); P(c, t.b || '#7a4b24', 2.5);
    c.beginPath(); c.arc(38, 0, 7, 0, Math.PI); c.closePath(); P(c, '#6b4022', 2.2);
    if (p < 0 || p > 0.8) { circ(c, 38, -3, 5.5); P(c, '#8d8d8d', 2); }
    c.restore();
    circ(c, -4, -40, 3.5); P(c, '#d4a42a', 2);
    line(c, [20, -24, 20, -46], OL, 5); line(c, [20, -24, 20, -46], '#6b4022', 3);
    poly(c, [20, -46, 34, -42, 20, -38]); P(c, t.m, 2);
    for (const x of [-16, 16]) {
      circ(c, x, -9, 10); P(c, t.b || '#a8703a', 2.5);
      for (let i = 0; i < 3; i++) { const aa = roll + i * Math.PI / 3; line(c, [x - Math.cos(aa) * 8, -9 - Math.sin(aa) * 8, x + Math.cos(aa) * 8, -9 + Math.sin(aa) * 8], '#6b4022', 2); }
      circ(c, x, -9, 3); P(c, '#555', 1.5);
    }
  },
  paladin(c, t, ph, bob, p, u) {
    c.scale(1.28, 1.28);
    const fl = Math.sin(u.anim * 6) * 3;
    c.beginPath(); c.moveTo(-6, -36); c.quadraticCurveTo(-22, -20, -20 + fl, -6); c.lineTo(-6, -10); c.closePath(); P(c, t.d, 2.5);
    legs(c, ph, '#aeb8c2', 14, '#6f7a85');
    c.translate(0, -bob);
    rr(c, -10, -37, 20, 25, 6); P(c, t.s || '#c7d0d8');
    rr(c, -6, -36, 12, 22, 3); P(c, t.m, 2);
    poly(c, [0, -32, 3, -26, 0, -20, -3, -26]); P(c, '#ffd94a', 1.5);
    rr(c, -8, -57, 17, 19, 6); P(c, t.s || '#d5dde4', 2.5);
    line(c, [0, -49, 9, -49], OL, 2.8);
    line(c, [3, -55, 3, -41], '#9fb0bf', 1.5);
    c.beginPath(); c.moveTo(-2, -57); c.quadraticCurveTo(-6, -70, -16, -64); c.quadraticCurveTo(-8, -62, -5, -55); P(c, t.l, 2);
    arm(c, 1, -31, swing(p, 0.5), 11, '#c7d0d8', sword(36, true));
  },
  drache(c, t, ph, bob, p, u) {
    const fy = u.icon ? -26 : -72 + Math.sin(u.anim * 3) * 5, flap = Math.sin(u.anim * 7) * 10;
    c.translate(0, fy);
    poly(c, [-4, -6, -12, -40 - flap, -34, -30 - flap, -26, -4]); P(c, t.d, 2.5);
    c.beginPath(); c.moveTo(-20, 2); c.quadraticCurveTo(-44, 16, -56, 0); c.lineTo(-50, 8); c.quadraticCurveTo(-40, 12, -20, 8); c.closePath(); P(c, t.m, 2.5);
    poly(c, [-56, 0, -64, -6, -60, 4]); P(c, '#ffd94a', 2);
    for (const x of [-8, 10]) { rr(c, x - 3, 6, 6, 12, 3); P(c, t.m, 2.2); }
    c.beginPath(); c.ellipse(0, 0, 27, 15, -0.08, 0, TAU); P(c, t.m);
    c.beginPath(); c.ellipse(4, 7, 18, 6, -0.08, 0, TAU); P(c, '#ffe3a3', 2);
    for (let i = 0; i < 4; i++) poly(c, [-14 + i * 8, -13, -10 + i * 8, -21, -6 + i * 8, -13]), P(c, '#ffd94a', 1.8);
    poly(c, [18, -6, 28, -24, 36, -20, 26, 2]); P(c, t.m, 2.5);
    const jaw = p >= 0 && p < 0.7 ? 0.45 : 0.08;
    c.save(); c.translate(36, -22); c.rotate(jaw);
    rr(c, 0, -2, 18, 6, 3); P(c, t.d, 2.2); c.restore();
    c.beginPath(); c.ellipse(38, -25, 14, 8, -0.15, 0, TAU); P(c, t.m, 2.5);
    poly(c, [30, -31, 26, -42, 36, -32]); P(c, '#fff4d6', 2);
    circ(c, 41, -27, 3.2); P(c, '#fff', 1.5); circ(c, 42, -27, 1.5); c.fillStyle = OL; c.fill();
    circ(c, 50, -25, 1.3); c.fillStyle = OL; c.fill();
    poly(c, [4, -8, 2, -44 + flap, 26, -38 + flap, 16, -6]); P(c, t.l, 2.5);
    line(c, [4, -8, 12, -40 + flap], t.d, 2); line(c, [10, -7, 20, -38 + flap], t.d, 2);
  },
  moench(c, t, ph, bob, p, u) {
    legs(c, ph, '#4a3a2a', 12);
    c.translate(0, -bob);
    c.beginPath(); c.moveTo(-10, -38); c.lineTo(10, -38); c.lineTo(14, -9); c.lineTo(-14, -9); c.closePath(); P(c, t.b || '#5b4636');
    poly(c, [-3.5, -38, 3.5, -38, 3, -12, -3, -12]); P(c, t.m, 2);
    line(c, [-12, -22, 12, -22], '#c9a24a', 2.5); line(c, [-6, -22, -8, -12], '#c9a24a', 2);
    head(c, 1, -46, 9.5, u.side);
    c.beginPath(); c.arc(0, -47, 12.5, Math.PI * 0.92, Math.PI * 2.02); c.lineTo(11, -40); c.quadraticCurveTo(4, -52, -6, -52); c.quadraticCurveTo(-12, -46, -11, -38); c.closePath(); P(c, t.b || '#4a3828', 2.5);
    const lift = p >= 0 ? Math.sin(Math.min(1, p) * Math.PI) : 0;
    c.save(); c.translate(10, -27 - lift * 4); c.rotate(-0.25 * lift);
    rr(c, -1.8, -32, 3.6, 46, 1.5); P(c, '#8d5f33', 2);
    c.globalAlpha = 0.3 + 0.25 * lift + 0.1 * Math.sin(u.anim * 4); circ(c, 0, -36, 11); c.fillStyle = '#ffe98a'; c.fill(); c.globalAlpha = 1;
    circ(c, 0, -36, 5.5); P(c, '#fff3a0', 2);
    circ(c, -2, 0, 3.6); P(c, SKIN, 2);
    c.restore();
  },
  berserker(c, t, ph, bob, p, u) {
    c.scale(1.1, 1.1);
    legs(c, ph, '#5a4030', 14, '#3a2a1c');
    c.translate(0, -bob);
    c.beginPath(); c.moveTo(-11, -40); c.quadraticCurveTo(-24, -26, -19, -10); c.lineTo(-13, -15); c.lineTo(-10, -9); c.lineTo(-6, -16); c.closePath(); P(c, t.b || '#6b5a48', 2.5);
    rr(c, -10, -38, 21, 25, 7); P(c, SKIN);
    line(c, [-5, -31, 0, -27, 5, -31], '#c9906a', 2);
    line(c, [-7, -35, 7, -21], t.m, 3); line(c, [-7, -27, -2, -22], t.m, 2.5);
    rr(c, -10, -17, 21, 6, 2); P(c, t.d, 2); circ(c, 1, -14, 2.5); P(c, '#d4a42a', 1.5);
    head(c, 1, -47, 10, u.side, true);
    poly(c, [-4, -43, 8, -43, 5, -32, 1, -30, -2, -34]); P(c, '#b5522a', 2);
    c.beginPath(); c.arc(1, -49, 10.5, Math.PI * 1.02, -0.02); c.closePath(); P(c, '#8a8f96', 2.5);
    c.beginPath(); c.moveTo(-8, -53); c.quadraticCurveTo(-19, -56, -16, -69); c.quadraticCurveTo(-13, -59, -4, -57); P(c, '#efe6cf', 2);
    c.beginPath(); c.moveTo(10, -53); c.quadraticCurveTo(21, -56, 18, -69); c.quadraticCurveTo(15, -59, 6, -57); P(c, '#efe6cf', 2);
    const axe = c2 => { rr(c2, -2, -30, 4, 33, 2); P(c2, '#6b4022', 2); c2.beginPath(); c2.moveTo(1, -31); c2.quadraticCurveTo(17, -34, 15, -17); c2.quadraticCurveTo(8, -22, 1, -21); P(c2, t.s || '#b8c2cc', 2.2); };
    arm(c, -4, -32, swing(p < 0 ? -1 : (p + 0.5) % 1, 0.9), 10, SKIN, axe);
    arm(c, 3, -31, swing(p, 0.6), 11, SKIN, axe);
  },
  boss(c, t, ph, bob, p, u) {
    c.scale(1.7, 1.7);
    const fl = Math.sin(u.anim * 5) * 3;
    c.beginPath(); c.moveTo(-6, -38); c.quadraticCurveTo(-24, -22, -22 + fl, -4); c.lineTo(-6, -10); c.closePath(); P(c, '#6b1010', 2.5);
    legs(c, ph, '#3a3a48', 14, '#1f1f28');
    c.translate(0, -bob);
    rr(c, -11, -38, 22, 26, 6); P(c, '#44445a');
    poly(c, [-11, -38, -18, -44, -8, -34]); P(c, '#7d7d90', 2);
    poly(c, [9, -38, 16, -45, 6, -34]); P(c, '#7d7d90', 2);
    rr(c, -9, -58, 18, 20, 6); P(c, '#2c2c38', 2.5);
    poly(c, [-6, -56, -14, -70, -2, -58]); P(c, '#f1e6cc', 2);
    poly(c, [6, -56, 12, -71, 9, -56]); P(c, '#f1e6cc', 2);
    rr(c, 1, -51, 8, 3, 1.5); c.fillStyle = '#ff3b2a'; c.fill();
    arm(c, 1, -32, swing(p, 0.5), 12, '#44445a', c2 => {
      rr(c2, -2.5, -34, 5, 34, 2); P(c2, '#6b4022', 2);
      c2.beginPath(); c2.moveTo(2, -34); c2.quadraticCurveTo(18, -30, 16, -16); c2.quadraticCurveTo(8, -22, 2, -20); P(c2, '#b8c2cc', 2.2);
    });
  }
};

const UH = {drache:118, ritter:94, paladin:80, boss:128, katapult:60, berserker:72};
function drawUnit(c, u, bx, by, s) {
  const d = UNITS[u.k], sk = u.skin ? SKIN_BY[u.skin] : null, tm = sk || TEAM[u.side];
  c.save(); c.translate(bx, by);
  const sc = (s || 1) * (1 + u.y * 0.006);
  c.scale(u.side * sc, sc);
  if (u.hit > 0) c.translate((Math.random() - 0.5) * 4, 0);
  c.fillStyle = 'rgba(40,30,20,.25)'; c.beginPath(); c.ellipse(0, 2, d.r + 4, 5, 0, 0, TAU); c.fill();
  if (sk && !u.icon) { c.beginPath(); c.ellipse(0, 2, d.r + 7, 6, 0, 0, TAU); c.strokeStyle = TEAM[u.side].m; c.lineWidth = 3; c.stroke(); }
  if (sk && sk.r >= 2) skinFx(c, sk, u, d, true);
  const ph = u.walk ? u.anim * 9 : 0, bob = u.walk ? Math.abs(Math.sin(ph)) * 2 : 0;
  const p = u.atk > 0 ? 1 - u.atk / 0.35 : -1;
  if (sk && sk.id === 'geist') c.globalAlpha *= 0.7;
  c.save(); DRAW[u.k](c, tm, ph, bob, p, u); c.restore();
  if (sk && sk.id === 'geist') c.globalAlpha /= 0.7;
  if (sk && sk.r >= 1) skinFx(c, sk, u, d, false);
  c.restore();
  if (!u.icon) drawStatus(c, u, bx, by);
}
// Effekte seltener Skins (hinter bzw. vor der Figur)
function skinFx(c, sk, u, d, back) {
  const h = UH[u.k] || 56, cy = u.k === 'drache' ? (u.icon ? -26 : -72) : -h * 0.45, a = u.anim || T, A0 = c.globalAlpha;
  c.save();
  if (back) {
    const g = c.createRadialGradient(0, cy, 4, 0, cy, h * 0.75);
    g.addColorStop(0, sk.l + (sk.r >= 3 ? 'aa' : '66')); g.addColorStop(1, sk.l + '00');
    c.fillStyle = g; c.globalAlpha = A0 * (0.7 + 0.3 * Math.sin(a * 3)); c.beginPath(); c.ellipse(0, cy, h * 0.6, h * 0.75, 0, 0, TAU); c.fill();
    if (sk.id === 'hoelle') for (let i = 0; i < 5; i++) {
      const q = (a * 1.6 + i / 5) % 1, x = Math.sin(i * 2.3 + a) * d.r * 0.9, y = -q * h * 1.1;
      c.globalAlpha = A0 * (1 - q); c.beginPath(); c.moveTo(x - 5, y); c.quadraticCurveTo(x, y - 16, x + 5, y); c.quadraticCurveTo(x, y + 5, x - 5, y); c.fillStyle = i % 2 ? '#ffb040' : '#e0442f'; c.fill();
    }
    if (sk.id === 'geist') for (let i = 0; i < 4; i++) {
      const q = (a * 0.8 + i / 4) % 1; c.globalAlpha = A0 * 0.5 * (1 - q);
      circ(c, Math.sin(i * 1.7 + a * 2) * d.r, cy - q * h * 0.7, 5 + q * 6); c.fillStyle = '#d8fff4'; c.fill();
    }
  } else {
    const n = sk.r >= 2 ? 3 : 1;
    for (let i = 0; i < n; i++) {
      const q = (a * 0.9 + i / n) % 1, tw = Math.sin(q * Math.PI);
      const x = Math.cos(i * 2.1 + a * 0.5) * d.r * 0.9, y = cy + Math.sin(i * 1.3 + a * 0.7) * h * 0.4;
      c.globalAlpha = A0 * tw; c.beginPath();
      for (let j = 0; j < 8; j++) { const an = j * Math.PI / 4, rad = j % 2 ? 1.2 : 4.5 * tw + 1; c.lineTo(x + Math.cos(an) * rad, y + Math.sin(an) * rad); }
      c.closePath(); c.fillStyle = sk.id === 'frost' ? '#ffffff' : sk.l; c.fill();
    }
  }
  c.restore();
}
function unitStatus(u) {
  if (u.st !== undefined) return u.st;
  const b = u.buf && u.buf.t > 0 ? u.buf : null;
  return (b ? (b.wall ? 1 : 0) | (b.shield ? 2 : 0) | (b.rate ? 4 : 0) | (b.spd ? 32 : 0) : 0) | (u.burn > 0 ? 8 : 0) | (u.stun > 0 ? 16 : 0);
}
function drawStatus(c, u, bx, by) {
  const st = unitStatus(u); if (!st) return;
  const d = UNITS[u.k], h = UH[u.k] || 62, top = by - h, a = u.anim || T;
  if (st & 4) { // Raserei
    c.globalAlpha = 0.35 + 0.15 * Math.sin(a * 12); c.beginPath(); c.ellipse(bx, by - h * 0.45, d.r + 10, h * 0.6, 0, 0, TAU); c.fillStyle = '#e0141e'; c.fill(); c.globalAlpha = 1;
  }
  if (st & 32) for (let i = 0; i < 3; i++) line(c, [bx - u.side * (d.r + 6 + i * 3), by - 12 - i * 12, bx - u.side * (d.r + 22 + i * 3), by - 12 - i * 12], 'rgba(255,240,200,.7)', 2.5);
  if (st & 2) { // Schildwall
    c.save(); c.translate(bx + u.side * (d.r + 4), by - 40); c.scale(u.side, 1);
    c.globalAlpha = 0.55 + 0.15 * Math.sin(a * 6);
    c.beginPath(); c.moveTo(0, -38); c.quadraticCurveTo(18, -30, 16, 0); c.quadraticCurveTo(14, 26, 0, 38); c.quadraticCurveTo(6, 0, 0, -38); P(c, '#8cc0ff', 2.5);
    line(c, [3, -20, 3, 20], '#ffe14d', 3);
    c.restore(); c.globalAlpha = 1;
  }
  if (st & 1) { // Speerwall
    c.save(); c.translate(bx + u.side * (d.r + 2), by - 18); c.scale(u.side, 1);
    for (let i = 0; i < 3; i++) { line(c, [-6, 8 - i * 9, 22, -4 - i * 9], OL, 4); line(c, [-6, 8 - i * 9, 22, -4 - i * 9], '#8d5f33', 2.4); poly(c, [20, -8 - i * 9, 29, -6 - i * 9, 22, 0 - i * 9]); P(c, '#dfe7ee', 1.5); }
    c.restore();
  }
  if (st & 8) for (let i = 0; i < 3; i++) { // Brand
    const q = (a * 2.2 + i / 3) % 1, x = bx + (i - 1) * d.r * 0.6, y = by - 10 - q * h * 0.7;
    c.globalAlpha = 1 - q; c.beginPath(); c.moveTo(x - 6, y); c.quadraticCurveTo(x, y - 18, x + 6, y); c.quadraticCurveTo(x, y + 6, x - 6, y); c.fillStyle = i === 1 ? '#ffcf33' : '#ff6a1a'; c.fill();
  }
  c.globalAlpha = 1;
  if (st & 16) for (let i = 0; i < 3; i++) { const an = a * 5 + i * TAU / 3; star(c, bx + Math.cos(an) * 14, top - 6 + Math.sin(an) * 4, 5, '#ffe14d'); }
}
function hpBar(c, u, bx, by) {
  if (u.hp >= u.max) return;
  const d = UNITS[u.k], h = d.fly ? 120 : u.k === 'boss' ? 130 : u.k === 'ritter' ? 96 : u.k === 'paladin' ? 82 : u.k === 'berserker' ? 76 : 66;
  const w = Math.max(24, d.r * 2), r = Math.max(0, u.hp / u.max);
  rr(c, bx - w / 2, by - h, w, 6, 3); P(c, '#3a2a22', 2);
  rr(c, bx - w / 2 + 1, by - h + 1, (w - 2) * r, 4, 2); c.fillStyle = u.side > 0 ? '#5fe06b' : '#ff6a4d'; c.fill();
}

// ---------- Burg ----------
// Burg-Skins: Steinfarbe, Fugen, Dächer und Verzierungen (rein optisch)
const CLOOK_STD = {id:'', st:'#8e8798', br:'rgba(30,25,40,.45)'};
const CLOOKS = {
  eis:     {id:'eis', st:'#bfe3f2', br:'rgba(40,100,140,.5)', roof:'#3f8fc0', win:'#bff4ff'},
  knochen: {id:'knochen', st:'#e6dcc0', br:'rgba(110,90,60,.55)', roof:'#4a3a2e', win:'#ffd56b'},
  lava:    {id:'lava', st:'#3e2e2c', br:'rgba(255,120,30,.85)', roof:'#7a1a0a', win:'#ff8a2a'},
  geist:   {id:'geist', st:'#5f8f88', br:'rgba(190,255,235,.4)', roof:'#1f4a44', win:'#9fffe0'}
};
let CL = CLOOK_STD;
function bricks(c, x, y, w, h) {
  c.strokeStyle = CL.br; c.lineWidth = CL.id === 'lava' ? 1.5 + Math.sin(T * 3) * 0.6 : 1.5;
  for (let yy = y + 12, row = 0; yy < y + h - 4; yy += 13, row++) {
    c.beginPath(); c.moveTo(x + 3, yy); c.lineTo(x + w - 3, yy); c.stroke();
    for (let xx = x + 6 + (row % 2) * 9; xx < x + w - 6; xx += 18) { c.beginPath(); c.moveTo(xx, yy); c.lineTo(xx, yy + 13); c.stroke(); }
  }
}
function icicles(c, x, y, w) {
  for (let xx = x + 4, i = 0; xx < x + w - 4; xx += 9, i++) { poly(c, [xx, y, xx + 6, y, xx + 3, y + 7 + (i % 3) * 4]); c.fillStyle = '#e8faff'; c.fill(); }
}
function lavaDrip(c, x, y, t) {
  const q = (t * 0.5) % 1; rr(c, x - 2.5, y, 5, 10 + q * 26, 2.5); c.fillStyle = '#ff7a1a'; c.fill();
  circ(c, x, y + 12 + q * 26, 3.2); c.fillStyle = '#ffcf5a'; c.fill();
}
function merlons(c, x, y, w, col) {
  const n = Math.max(2, Math.round(w / 16)), mw = w / (n * 2 - 1);
  for (let i = 0; i < n; i++) { rr(c, x + i * mw * 2, y - 10, mw, 11, 1); P(c, col, 2.5); }
}
function flag(c, x, y, col, t, big) {
  line(c, [x, y, x, y - 28], OL, 4); line(c, [x, y, x, y - 28], '#8a5a2e', 2);
  const L = big ? 30 : 22;
  c.beginPath(); c.moveTo(x, y - 28);
  for (let i = 0; i <= 6; i++) c.lineTo(x + i * L / 6, y - 28 + Math.sin(t * 6 + i) * 2.5 * (i / 6));
  for (let i = 6; i >= 0; i--) c.lineTo(x + i * L / 6, y - 16 + Math.sin(t * 6 + i) * 2.5 * (i / 6));
  c.closePath(); P(c, col, 2.5);
}
function tower(c, x, w, top, B, roof, t, lv, flagCol) {
  rr(c, x, top, w, B - top, 3); P(c, CL.st);
  bricks(c, x, top, w, B - top);
  merlons(c, x - 2, top + 1, w + 4, CL.st);
  poly(c, [x - 7, top - 8, x + w / 2, top - 8 - w * 0.95, x + w + 7, top - 8]); P(c, CL.roof || roof);
  if (CL.id === 'eis') { poly(c, [x + w * 0.22, top - 8 - w * 0.95 * 0.56, x + w / 2, top - 8 - w * 0.95, x + w * 0.78, top - 8 - w * 0.95 * 0.56, x + w * 0.6, top - 8 - w * 0.95 * 0.5, x + w * 0.45, top - 8 - w * 0.95 * 0.6, x + w * 0.32, top - 8 - w * 0.95 * 0.52]); P(c, '#f4fcff', 1.5); icicles(c, x, top + 1, w); }
  if (CL.id === 'knochen') { circ(c, x + w / 2, top + 22, 7); P(c, '#f6efdc', 1.8); circ(c, x + w / 2 - 2.5, top + 21, 1.8); c.fillStyle = OL; c.fill(); circ(c, x + w / 2 + 2.5, top + 21, 1.8); c.fill(); }
  if (CL.id === 'lava') lavaDrip(c, x + w * 0.3, top + 1, t);
  line(c, [x + w / 2, top - 10 - w * 0.9, x + w * 0.25, top - 9], 'rgba(255,255,255,.35)', 3);
  if (lv >= 3) { circ(c, x + w / 2, top - 8 - w * 0.95, 4); P(c, '#ffcf33', 2); }
  flag(c, x + w / 2, top - 10 - w * 0.95, flagCol, t, lv >= 4);
}
function win(c, x, y, w, h) {
  c.beginPath(); c.moveTo(x, y + h); c.lineTo(x, y + w / 2); c.arc(x + w / 2, y + w / 2, w / 2, Math.PI, 0); c.lineTo(x + w, y + h); c.closePath(); P(c, '#3a2a22', 2.5);
  c.beginPath(); c.moveTo(x + 3, y + h - 2); c.lineTo(x + 3, y + w / 2 + 1); c.arc(x + w / 2, y + w / 2 + 1, w / 2 - 3, Math.PI, 0); c.lineTo(x + w - 3, y + h - 2); c.closePath(); c.fillStyle = CL.win || '#ffd56b'; c.fill();
}
const CRACKS = [[36, -60, 44, -48, 40, -38, 48, -26], [110, -120, 104, -108, 112, -96], [70, -88, 78, -80, 74, -70, 82, -60], [20, -150, 28, -140, 24, -128], [96, -40, 90, -30, 98, -20]];
function drawCastle(c, side, lv, ratio, t, shake, turm, cs) {
  const tm = TEAM[side], B = GROUND + 18;
  CL = CLOOKS[cs] || CLOOK_STD;
  c.save();
  if (CL.id === 'geist') { c.save(); c.translate(side < 0 ? W - 66 : 66, B - 120); c.globalAlpha = 0.22 + Math.sin(t * 2) * 0.06; circ(c, 0, 0, 150); const g = c.createRadialGradient(0, 0, 10, 0, 0, 150); g.addColorStop(0, '#9fffe0'); g.addColorStop(1, 'rgba(159,255,224,0)'); c.fillStyle = g; c.fill(); c.restore(); }
  if (side < 0) { c.translate(W, 0); c.scale(-1, 1); }
  if (shake > 0 && OPT.shake) c.translate((Math.random() - 0.5) * 5, (Math.random() - 0.5) * 2);
  c.save(); c.translate(0, B);
  tower(c, 4, 52, -200, 0, tm.m, t, lv, tm.m);
  if (lv >= 1) tower(c, 50, 42, -250, 0, tm.d, t + 1, lv, tm.l);
  rr(c, 20, -118, 92, 118, 2); P(c, CL.st);
  bricks(c, 20, -118, 92, 118);
  merlons(c, 18, -117, 96, CL.st);
  if (CL.id === 'eis') icicles(c, 20, -117, 92);
  if (CL.id === 'lava') { lavaDrip(c, 52, -117, t + 0.4); lavaDrip(c, 90, -117, t + 0.8); }
  win(c, 34, -96, 14, 22); win(c, 62, -96, 14, 22);
  if (lv >= 2) for (const x of [30, 70]) { poly(c, [x, -108, x + 16, -108, x + 16, -76, x + 8, -82, x, -76]); P(c, tm.m, 2.5); circ(c, x + 8, -98, 3.5); P(c, '#ffcf33', 1.8); }
  tower(c, 88, 50, -158, 0, tm.m, t + 2, lv, tm.m);
  c.beginPath(); c.moveTo(98, 0); c.lineTo(98, -36); c.arc(113, -36, 15, Math.PI, 0); c.lineTo(128, 0); c.closePath(); P(c, '#5a3a22');
  c.save(); c.clip();
  for (let x = 101; x < 128; x += 6) line(c, [x, -54, x, 0], '#2f2a26', 2.2);
  for (let y = -46; y < 0; y += 8) line(c, [96, y, 130, y], '#2f2a26', 2.2);
  c.restore();
  win(c, 105, -120, 16, 26);
  if (CL.id === 'knochen') { // Schädel über dem Tor, Knochen gekreuzt
    for (const sd of [-1, 1]) { c.save(); c.translate(113, -58); c.rotate(sd * 0.7); rr(c, -20, -2.5, 40, 5, 2.5); P(c, '#f6efdc', 1.5); c.restore(); }
    circ(c, 113, -60, 10); P(c, '#f6efdc', 2); circ(c, 109, -61, 3); c.fillStyle = OL; c.fill(); circ(c, 117, -61, 3); c.fill(); rr(c, 108, -53, 10, 5, 1.5); P(c, '#f6efdc', 1.5);
  }
  if (CL.id === 'lava') for (let i = 0; i < 5; i++) { const q = (t * 0.4 + i / 5) % 1; circ(c, 20 + ((i * 37) % 100) + Math.sin(q * 6 + i) * 6, -40 - q * 200, 2.5 * (1 - q) + 0.8); c.fillStyle = `rgba(255,${140 + i * 20},40,${1 - q})`; c.fill(); }
  if (CL.id === 'geist') for (let i = 0; i < 4; i++) { const q = (t * 0.25 + i / 4) % 1, gx = 10 + ((i * 41) % 120) + Math.sin(t * 2 + i) * 10, gy = -30 - q * 230; c.globalAlpha = Math.sin(q * Math.PI) * 0.7; c.beginPath(); c.arc(gx, gy, 7, Math.PI, 0); c.lineTo(gx + 7, gy + 10); c.lineTo(gx + 3, gy + 7); c.lineTo(gx, gy + 10); c.lineTo(gx - 3, gy + 7); c.lineTo(gx - 7, gy + 10); c.closePath(); c.fillStyle = '#e8fff8'; c.fill(); c.globalAlpha = 1; }
  if (turm > 0) {
    c.save(); c.translate(26, -206);
    circ(c, 4, -6, 7); P(c, SKIN, 2); circ(c, 4, -8, 8); c.save(); c.clip(); c.fillStyle = tm.d; c.fillRect(-6, -18, 20, 8); c.restore();
    c.beginPath(); c.moveTo(14, -16); c.quadraticCurveTo(22, -6, 14, 4); c.strokeStyle = OL; c.lineWidth = 4; c.stroke(); c.strokeStyle = '#a8703a'; c.lineWidth = 2; c.stroke();
    c.restore();
  }
  if (ratio < 0.66) for (let i = 0; i < (ratio < 0.33 ? 5 : 3); i++) line(c, CRACKS[i], OL, 2.5);
  c.restore();
  if (ratio < 0.4) for (let i = 0; i < 4; i++) {
    const k = (t * 0.6 + i / 4) % 1;
    circ(c, 66 + Math.sin(k * 6 + i) * 10, B - 130 - k * 90, 8 + k * 14);
    c.fillStyle = `rgba(70,60,55,${0.45 * (1 - k)})`; c.fill();
  }
  c.restore(); CL = CLOOK_STD;
}
function castlePreview(c, x, y, s, cs) { // kleine Burg, Grundlinie bei y
  c.save(); c.translate(x - 66 * s, y); c.scale(s, s); c.translate(0, -(GROUND + 18)); drawCastle(c, 1, 2, 1, T, 0, 0, cs); c.restore();
}

// ---------- Hintergrund ----------
let BG = null;
function makeBG() {
  const b = document.createElement('canvas'); b.width = Math.ceil((W + 2 * EX) * DPR); b.height = Math.ceil((H + 2 * EY) * DPR);
  const c = b.getContext('2d'); c.scale(DPR, DPR); c.translate(EX, EY);
  const XL = -EX - 20, XR = W + EX + 20, YB = H + EY;
  let g = c.createLinearGradient(0, 0, 0, GROUND); g.addColorStop(0, '#120d22'); g.addColorStop(0.55, '#3a2340'); g.addColorStop(1, '#7a3b3a');
  c.fillStyle = '#120d22'; FULL(c); c.fillStyle = g; c.fillRect(XL, 0, XR - XL, H + EY);
  circ(c, 480, 96, 60); c.fillStyle = 'rgba(220,90,70,.18)'; c.fill(); circ(c, 480, 96, 30); P(c, '#e8c9a8', 4); for (const [x, y, r] of [[470, 88, 6], [492, 104, 4], [484, 84, 3]]) { circ(c, x, y, r); c.fillStyle = '#cfae8e'; c.fill(); }
  const SW = XR - XL; for (let i = 0; i < Math.round(40 * SW / W); i++) { circ(c, XL + (i * 211) % SW, (i * 67) % 170 - (i % 3 ? 0 : EY * ((i * 31) % 10) / 10), i % 5 ? 1 : 1.8); c.fillStyle = 'rgba(255,240,220,.7)'; c.fill(); }
  const mts = [[90, 190], [180, 260], [300, 170], [420, 250], [540, 200], [660, 270], [780, 180], [900, 240], [960, 220]];
  for (let x = -30, k = 0; x > XL - 120; x -= 120, k++) mts.unshift([x, k % 2 ? 200 : 250]);
  for (let x = 1050, k = 0; x < XR + 120; x += 120, k++) mts.push([x, k % 2 ? 230 : 185]);
  c.beginPath(); c.moveTo(XL, 300);
  for (const [x, y] of mts) c.lineTo(x, y);
  c.lineTo(XR, 330); c.lineTo(XL, 330); c.closePath(); P(c, '#2c2440', 3);
  for (const [x, y] of [[90, 190], [300, 170], [780, 180]]) { poly(c, [x - 22, y + 24, x, y, x + 20, y + 22, x + 8, y + 16, x - 6, y + 22]); P(c, '#8a8099', 2.5); }
  c.beginPath(); c.moveTo(XL, 320); c.lineTo(0, 330); c.bezierCurveTo(160, 270, 300, 300, 420, 320); c.bezierCurveTo(560, 280, 760, 270, 960, 320); c.lineTo(XR, 310); c.lineTo(XR, 380); c.lineTo(XL, 380); c.closePath(); P(c, '#2f3d2b', 3);
  for (const [x, y, s] of [[240, 302, 1], [272, 308, 0.8], [600, 290, 1.1], [640, 298, 0.85], [700, 292, 0.9]]) {
    rr(c, x - 3 * s, y - 10 * s, 6 * s, 26 * s, 2); P(c, '#3a2a22', 2.5);
    line(c, [x, y - 4 * s, x - 12 * s, y - 16 * s, x - 16 * s, y - 14 * s], OL, 4 * s); line(c, [x, y - 8 * s, x + 10 * s, y - 22 * s, x + 16 * s, y - 22 * s], OL, 4 * s); line(c, [x, y - 10 * s, x - 2 * s, y - 24 * s], OL, 3.5 * s);
  }
  c.beginPath(); c.moveTo(XL, 360); c.lineTo(0, 360); c.bezierCurveTo(240, 340, 700, 350, 960, 356); c.lineTo(XR, 356); c.lineTo(XR, YB); c.lineTo(XL, YB); c.closePath(); P(c, '#26331f', 3);
  rr(c, XL - 10, GROUND - 22, XR - XL + 20, 46, 20); P(c, '#6e5a44', 3);
  c.fillStyle = 'rgba(30,20,12,.35)';
  for (let i = 0; i < Math.round(70 * SW / W); i++) { const x = XL + (i * 137) % SW, y = GROUND - 14 + ((i * 53) % 34); c.beginPath(); c.ellipse(x, y, 4 + (i % 3), 2, 0, 0, TAU); c.fill(); }
  c.strokeStyle = '#4a5a36'; c.lineWidth = 2.5; c.lineCap = 'round';
  for (let i = 0; i < Math.round(60 * SW / W); i++) { const x = XL + (i * 97) % SW, y = 352 + (i % 4) * 4; c.beginPath(); c.moveTo(x, y + 6); c.lineTo(x - 3, y - 2); c.moveTo(x + 4, y + 6); c.lineTo(x + 5, y - 3); c.stroke(); }
  BG = b;
}
const CLOUDS = [[80, 60, 1], [330, 110, 0.8], [600, 50, 1.2], [820, 120, 0.9]];
function drawSky(c, t) {
  c.drawImage(BG, -EX, -EY, W + 2 * EX, H + 2 * EY);
  if (!OPT.gfx) { c.fillStyle = 'rgba(8,4,16,.25)'; FULL(c); return; }
  for (const [x0, y, s] of CLOUDS) {
    const x = ((x0 + EX + t * 8 * s) % (W + 2 * EX + 160)) - 80 - EX;
    c.save(); c.translate(x, y); c.scale(s, s);
    c.beginPath(); c.arc(-22, 4, 16, 0, TAU); c.arc(0, -6, 22, 0, TAU); c.arc(24, 4, 15, 0, TAU); c.fillStyle = OL; c.fill();
    c.beginPath(); c.arc(-22, 4, 13, 0, TAU); c.arc(0, -6, 19, 0, TAU); c.arc(24, 4, 12, 0, TAU); c.fillStyle = '#4b4160'; c.fill();
    c.restore();
  }
  for (let i = 0; i < 4; i++) {
    const x = ((i * 260 + EX + t * (30 + i * 6)) % (W + 2 * EX + 100)) - 50 - EX, y = 70 + i * 34 + Math.sin(t * 2 + i) * 10, f = Math.sin(t * 14 + i) * 6;
    poly(c, [x, y, x - 8, y - 4 - f, x - 16, y + 2 - f, x - 10, y + 1, x, y + 4, x + 10, y + 1, x + 16, y + 2 - f, x + 8, y - 4 - f]); c.fillStyle = '#0c0814'; c.fill();
  }
  if (!VIG) { VIG = c.createRadialGradient(W / 2, H / 2, 200, W / 2, H / 2, 620 + EX); VIG.addColorStop(0, 'rgba(0,0,0,0)'); VIG.addColorStop(1, 'rgba(8,4,16,.55)'); }
  c.fillStyle = VIG; FULL(c);
}
let VIG = null;

// ---------- Effekte & Geschosse ----------
function drawProj(c, p) {
  if (p.t < 0) return;
  const k = Math.min(1, p.t / p.dur);
  const pos = q => [lerp(p.x0, p.tx, q), lerp(p.y0, p.ty, q) - Math.sin(q * Math.PI) * p.arc];
  const [x, y] = pos(k), [x2, y2] = pos(Math.min(1, k + 0.03));
  if (p.k === 'arrow' || p.k === 'farrow') {
    const a = Math.atan2(y2 - y, x2 - x);
    c.save(); c.translate(x, y); c.rotate(a);
    line(c, [-12, 0, 8, 0], OL, 3.5); line(c, [-12, 0, 8, 0], '#a8703a', 1.8);
    poly(c, [8, -3.5, 14, 0, 8, 3.5]); P(c, '#dfe7ee', 1.5);
    poly(c, [-12, 0, -16, -4, -10, 0, -16, 4]); P(c, '#fff', 1.2);
    c.restore();
    if (p.k === 'farrow') { c.save(); c.translate(x, y); c.rotate(a); c.globalAlpha = 0.6; circ(c, 13, 0, 7); c.fillStyle = '#ff8a2a'; c.fill(); c.globalAlpha = 1; circ(c, 13, 0, 3.5); c.fillStyle = '#fff3a0'; c.fill(); c.restore(); }
  } else if (p.k === 'holy') {
    for (let i = 3; i > 0; i--) { const [hx, hy] = pos(Math.max(0, k - i * 0.06)); c.globalAlpha = 0.18 * (4 - i); circ(c, hx, hy, 5 + i); c.fillStyle = '#ffe98a'; c.fill(); }
    c.globalAlpha = 0.45; circ(c, x, y, 10); c.fillStyle = '#fff3a0'; c.fill(); c.globalAlpha = 1; circ(c, x, y, 4.5); P(c, '#fffbe6', 1.5);
  } else if (p.k === 'stone') { circ(c, x, y, 8); P(c, '#8d8d8d', 2.5); circ(c, x - 2, y - 2, 2.5); c.fillStyle = '#b5b5b5'; c.fill(); }
  else { const g = p.big ? 1.8 : 1; circ(c, x, y, 11 * g); c.fillStyle = 'rgba(255,140,40,.45)'; c.fill(); circ(c, x, y, 7 * g); P(c, '#ffb02e', 2); circ(c, x, y, 3 * g); c.fillStyle = '#fff3a0'; c.fill(); }
}
function drawFx(c, f) {
  const k = f.t / f.life;
  if (f.k === 'txt') { c.globalAlpha = 1 - k; txt(c, f.s, f.x, f.y - k * 30, 22, f.col); coin(c, f.x + 24, f.y - k * 30, 7); c.globalAlpha = 1; }
  else if (f.k === 'pow') {
    const s = f.big ? 1.4 : 0.8, sc = (k < 0.15 ? k / 0.15 : 1) * s;
    c.save(); c.translate(f.x, f.y); c.scale(sc, sc); c.rotate(-0.12); c.globalAlpha = k > 0.7 ? (1 - k) / 0.3 : 1;
    burst(c, 0, 0, f.big ? 70 : 38, 9, '#ffe14d'); txt(c, f.s, 0, 2, f.big ? 30 : 22, '#e0442f');
    c.restore(); c.globalAlpha = 1;
  } else if (f.k === 'puff' || f.k === 'boom') {
    const n = f.k === 'boom' || f.big ? 7 : 5, R = (f.k === 'boom' ? (f.big ? 52 : 30) : f.big ? 26 : 18) * (0.5 + k);
    c.globalAlpha = 1 - k;
    for (let i = 0; i < n; i++) { const a = i / n * TAU; circ(c, f.x + Math.cos(a) * R * 0.6, f.y + Math.sin(a) * R * 0.4, R * 0.45); P(c, f.fire ? '#ffb02e' : f.k === 'boom' ? '#d9c8b0' : '#fff', 2); }
    if (f.k === 'puff') for (let i = 0; i < 3; i++) star(c, f.x + (i - 1) * 16, f.y - 16 - k * 24, 6, '#ffe14d');
    c.globalAlpha = 1;
  } else if (f.k === 'slash') {
    c.save(); c.translate(f.x, f.y); c.rotate(k * 5 * (f.side || 1)); c.globalAlpha = 1 - k;
    for (let i = 0; i < 2; i++) { c.beginPath(); c.arc(0, 0, 44 + i * 10, i * Math.PI, i * Math.PI + 2.2); c.strokeStyle = i ? '#ffe3a3' : '#fff'; c.lineWidth = 6 - i * 2; c.lineCap = 'round'; c.stroke(); }
    c.restore(); c.globalAlpha = 1;
  } else if (f.k === 'holy') {
    const R = (f.r || 150) * Math.min(1, k * 1.6);
    c.globalAlpha = 0.6 * (1 - k); c.beginPath(); c.ellipse(f.x, f.y + 20, R, R * 0.28, 0, 0, TAU); c.fillStyle = 'rgba(255,233,138,.35)'; c.fill(); c.strokeStyle = '#fff3a0'; c.lineWidth = 4; c.stroke();
    for (let i = 0; i < 8; i++) { const a = i / 8 * TAU + k; line(c, [f.x + Math.cos(a) * 14, f.y - 20 + Math.sin(a) * 14, f.x + Math.cos(a) * (30 + k * 40), f.y - 20 + Math.sin(a) * (30 + k * 40)], '#fff3a0', 3); }
    c.globalAlpha = 1;
  } else if (f.k === 'flame') {
    const sd = f.side || 1;
    for (let i = 0; i < 16; i++) {
      const q = i / 16, x = f.x + sd * q * 175 * Math.min(1, k * 2.5), y = f.y + q * 70 + Math.sin(i * 7.3 + f.t * 20) * 10 * q, r = 8 + q * 24 * (1 - k * 0.5);
      c.globalAlpha = (1 - k) * (0.9 - q * 0.4); circ(c, x, y, r); c.fillStyle = q < 0.3 ? '#fff3a0' : q < 0.65 ? '#ffb02e' : '#e0442f'; c.fill();
    }
    c.globalAlpha = 1;
  } else if (f.k === 'heal') {
    c.globalAlpha = 1 - k; const y = f.y - k * 26;
    rr(c, f.x - 3.5, y - 10, 7, 20, 2); P(c, '#5fe06b', 1.5); rr(c, f.x - 10, y - 3.5, 20, 7, 2); P(c, '#5fe06b', 1.5);
    c.globalAlpha = 1;
  } else if (f.k === 'block') {
    c.globalAlpha = 1 - k; c.save(); c.translate(f.x, f.y); c.scale(1 + k * 0.4, 1 + k * 0.4);
    c.beginPath(); c.moveTo(0, -14); c.lineTo(12, -9); c.quadraticCurveTo(12, 8, 0, 15); c.quadraticCurveTo(-12, 8, -12, -9); c.closePath(); P(c, '#8cc0ff', 2.5);
    c.restore(); txt(c, 'BLOCK', f.x, f.y - 26 - k * 12, 16, '#8cc0ff'); c.globalAlpha = 1;
  } else if (f.k === 'stun' || f.k === 'spark') {
    c.globalAlpha = 1 - k; burst(c, f.x, f.y, (f.k === 'stun' ? 16 : 11) * (0.6 + k), 6, f.k === 'stun' ? '#ffe14d' : '#ff8a2a'); c.globalAlpha = 1;
  } else if (f.k === 'rain' && f.t > 0) {
    const y = lerp(-20, GROUND - 6, Math.min(1, f.t / 0.5));
    c.save(); c.translate(f.x - 40 * (1 - f.t / 0.5), y); c.rotate(1.2);
    line(c, [-14, 0, 8, 0], OL, 3.5); line(c, [-14, 0, 8, 0], '#a8703a', 1.8); poly(c, [8, -3.5, 14, 0, 8, 3.5]); P(c, '#dfe7ee', 1.5);
    c.restore();
  }
}

// ---------- Ton: realistische Klänge, beim Start physikalisch berechnet (Metall-Moden, gezupfte Sehne, Trommeln, Hall) ----------
let AC = null, lastSnd = {}, MASTER = null, REV = null, SB = null, WET = null, CURV = 1;
const SCAT = {chop:'kampf', holy:'kampf', block:'kampf', chest:'menue', chestopen:'menue', chestrare:'menue', sk_bauer:'kampf', sk_schwert:'kampf', sk_bogen:'kampf', sk_moench:'kampf', sk_pike:'kampf', sk_ritter:'kampf', sk_katapult:'kampf', sk_berserker:'kampf', sk_paladin:'kampf', sk_drache:'kampf', hit:'kampf', impact:'kampf', breath:'kampf', march:'schritt', voice:'stimme', bow:'kampf', abil:'kampf', die:'kampf', spawn:'trommel', win:'trommel', lose:'trommel', boss:'trommel', fanfare:'trommel', castle:'burg', boom:'burg', throw:'burg', coin:'menue', click:'menue', buy:'menue'};
function applyVol() { if (MASTER) MASTER.gain.value = save.vol.master; if (WET) WET.gain.value = save.vol.hall * 0.45; }
const rnd = (a, b) => a + Math.random() * (b - a);
function biq(d, sr, type, f, q, f2) { // RBJ-Biquad, optional Frequenz-Verlauf f -> f2
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0, b0, b1, b2, a1, a2; const n = d.length;
  const coef = fr => {
    const w = 2 * Math.PI * Math.min(fr, sr * 0.45) / sr, cs = Math.cos(w), al = Math.sin(w) / (2 * q), a0 = 1 + al;
    if (type === 'lp') { b0 = (1 - cs) / 2; b1 = 1 - cs; b2 = b0; }
    else if (type === 'hp') { b0 = (1 + cs) / 2; b1 = -(1 + cs); b2 = b0; }
    else { b0 = al; b1 = 0; b2 = -al; }
    b0 /= a0; b1 /= a0; b2 /= a0; a1 = -2 * cs / a0; a2 = (1 - al) / a0;
  };
  coef(f);
  for (let i = 0; i < n; i++) {
    if (f2 && i % 64 === 0) coef(f * Math.pow(f2 / f, i / n));
    const x = d[i], y = b0 * x + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2;
    x2 = x1; x1 = x; y2 = y1; y1 = y; d[i] = y;
  }
  return d;
}
function nz(n) { const d = new Float32Array(n); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1; return d; }
function add(dst, src, off, g) { for (let i = 0; i < src.length && i + off < dst.length; i++) dst[i + off] += src[i] * g; }
function envd(d, sr, tau, att) { for (let i = 0; i < d.length; i++) { const t = i / sr; d[i] *= Math.exp(-t / tau) * (att ? Math.min(1, t / att) : 1); } return d; }
function modes(sr, sec, f0, ratios, tau, amps) {
  const n = Math.floor(sec * sr), d = new Float32Array(n);
  ratios.forEach((r, k) => {
    const f = f0 * r * (1 + rnd(-0.004, 0.004)); if (f > sr * 0.45) return;
    const w = 2 * Math.PI * f / sr, ph = Math.random() * 6.28, tk = tau / Math.sqrt(r) * rnd(0.8, 1.2), a = (amps ? amps[k] : 1 / (1 + k * 0.4)) * rnd(0.7, 1);
    for (let i = 0; i < n; i++) d[i] += a * Math.sin(w * i + ph) * Math.exp(-i / sr / tk);
  });
  return d;
}
function buf(d) {
  let m = 0; for (let i = 0; i < d.length; i++) m = Math.max(m, Math.abs(d[i]));
  const b = AC.createBuffer(1, d.length, AC.sampleRate), o = b.getChannelData(0);
  for (let i = 0; i < d.length; i++) o[i] = m ? d[i] / m : 0;
  for (let i = 0; i < Math.min(40, d.length); i++) o[i] *= i / 40;
  return b;
}
const G = {
  clang(sr, low) { // Klinge auf Klinge
    const sec = low ? 1.4 : 0.9, n = Math.floor(sec * sr), f0 = low ? rnd(700, 850) : rnd(1500, 2300), d = new Float32Array(n);
    add(d, modes(sr, sec, f0, [1, 1.006, 2.756, 2.771, 5.404, 5.43, 8.933, 13.34, 18.64], low ? 0.9 : 0.42), 0, 0.55);
    add(d, envd(biq(nz(Math.floor(0.02 * sr)), sr, 'hp', 3000, 0.7), sr, 0.003), 0, 1);
    add(d, envd(biq(nz(Math.floor(0.12 * sr)), sr, 'bp', f0 * 2.2, 6), sr, 0.05), 0, 0.5);
    return d;
  },
  clash(sr) { // dumpfer Schwerthieb: Stahl trifft Stahl und Schild, wenig Nachklingen
    const sec = 0.5, n = Math.floor(sec * sr), f0 = rnd(420, 620), d = new Float32Array(n);
    add(d, modes(sr, sec, f0, [1, 1.012, 2.756, 2.78, 5.404], 0.16, [1, 0.8, 0.45, 0.35, 0.15]), 0, 0.5);
    add(d, envd(biq(nz(Math.floor(0.08 * sr)), sr, 'lp', 1800, 0.8), sr, 0.018), 0, 1);
    add(d, envd(Float32Array.from({length:Math.floor(0.2 * sr)}, (_, i) => Math.sin(2 * Math.PI * rnd(95, 115) * i / sr)), sr, 0.045), 0, 0.8);
    add(d, envd(biq(nz(Math.floor(0.06 * sr)), sr, 'bp', rnd(700, 900), 3), sr, 0.02), 0, 0.5);
    return biq(d, sr, 'lp', 2600, 0.7);
  },
  swish(sr) { // Klinge durch die Luft
    const n = Math.floor(0.22 * sr), d = biq(nz(n), sr, 'bp', rnd(300, 450), 1.6, rnd(1300, 1800));
    for (let i = 0; i < n; i++) d[i] *= Math.pow(Math.sin(Math.PI * i / n), 3); return d;
  },
  bow(sr) { // Sehne + Holz + Pfeil zischt
    const sec = 0.55, n = Math.floor(sec * sr), d = new Float32Array(n), f = rnd(95, 135), L = Math.round(sr / f);
    const ks = new Float32Array(Math.floor(0.4 * sr)), line = biq(nz(L), sr, 'lp', 2500, 0.7);
    for (let i = 0; i < ks.length; i++) { const j = i % L, v = line[j]; line[j] = 0.497 * (v + line[(j + 1) % L]); ks[i] = v; }
    add(d, envd(ks, sr, 0.12), 0, 0.9);
    add(d, envd(Float32Array.from({length:Math.floor(0.12 * sr)}, (_, i) => Math.sin(2 * Math.PI * 75 * i / sr)), sr, 0.035), 0, 0.7);
    add(d, envd(biq(nz(Math.floor(0.01 * sr)), sr, 'bp', 2200, 1), sr, 0.002), 0, 0.8);
    const w = biq(nz(Math.floor(0.38 * sr)), sr, 'bp', rnd(4500, 5500), 3, 1300); envd(w, sr, 0.14, 0.02);
    add(d, w, Math.floor(0.02 * sr), 0.55);
    return d;
  },
  thunk(sr) { // Pfeil / Schlag trifft Körper oder Schild
    const n = Math.floor(0.25 * sr), d = new Float32Array(n);
    add(d, envd(biq(nz(n), sr, 'lp', 700, 0.8), sr, 0.03), 0, 1);
    add(d, envd(Float32Array.from({length:n}, (_, i) => Math.sin(2 * Math.PI * rnd(110, 130) * i / sr)), sr, 0.05), 0, 0.7);
    add(d, envd(biq(nz(Math.floor(0.03 * sr)), sr, 'bp', 1400, 2), sr, 0.006), 0, 0.5);
    return d;
  },
  snare(sr) {
    const n = Math.floor(0.35 * sr), d = new Float32Array(n);
    add(d, envd(biq(biq(nz(n), sr, 'hp', 1500, 0.7), sr, 'lp', 9000, 0.7), sr, 0.11), 0, 0.8);
    add(d, modes(sr, 0.35, 185, [1, 1.59, 2.14], 0.06, [1, 0.6, 0.3]), 0, 0.9);
    return d;
  },
  kick(sr) { // Grosse Kriegstrommel
    const n = Math.floor(0.9 * sr), d = new Float32Array(n); let ph = 0;
    for (let i = 0; i < n; i++) { const t = i / sr, f = 48 + 70 * Math.exp(-t / 0.05); ph += 2 * Math.PI * f / sr; d[i] = Math.sin(ph) * Math.exp(-t / 0.35); }
    add(d, envd(biq(nz(Math.floor(0.05 * sr)), sr, 'lp', 1500, 0.7), sr, 0.01), 0, 0.5);
    return d;
  },
  crash(sr) {
    const n = Math.floor(2 * sr), d = envd(biq(nz(n), sr, 'hp', 4000, 0.6), sr, 0.6, 0.003);
    add(d, modes(sr, 2, rnd(420, 480), [1, 2.31, 3.97, 5.8, 7.1, 9.3], 0.9), 0, 0.08); return d;
  },
  rubble(sr) { // Steine bröckeln
    const n = Math.floor(0.7 * sr), d = new Float32Array(n);
    add(d, envd(biq(nz(n), sr, 'lp', 400, 0.7), sr, 0.12), 0, 1);
    for (let k = 0; k < 22; k++) {
      const off = Math.floor(sr * 0.5 * Math.pow(Math.random(), 1.6)), g = Math.exp(-off / sr / 0.25) * rnd(0.2, 0.6);
      add(d, envd(biq(nz(Math.floor(0.03 * sr)), sr, 'bp', rnd(700, 3000), 3), sr, 0.006), off, g);
    }
    return d;
  },
  coin(sr) {
    const n = Math.floor(0.4 * sr), d = new Float32Array(n), f = rnd(2600, 3200);
    add(d, modes(sr, 0.35, f, [1, 1.59, 2.14, 2.3, 2.65, 2.92], 0.12), 0, 1);
    add(d, modes(sr, 0.3, f * rnd(1.05, 1.15), [1, 1.59, 2.14, 2.3], 0.1), Math.floor(0.07 * sr), 0.6);
    return d;
  },
  creak(sr) { // Holz des Katapults ächzt und schwingt
    const n = Math.floor(0.6 * sr), d = new Float32Array(n);
    for (let t = 0, k = 0; t < 0.22 * sr; k++) { add(d, envd(biq(nz(Math.floor(0.004 * sr)), sr, 'bp', 900, 4), sr, 0.002), Math.floor(t), 0.6); t += sr / (60 + k * 3); }
    const w = biq(nz(Math.floor(0.4 * sr)), sr, 'bp', 400, 1.5, 1200); for (let i = 0; i < w.length; i++) w[i] *= Math.sin(Math.PI * i / w.length);
    add(d, w, Math.floor(0.2 * sr), 0.8); return d;
  },
  bell(sr, f0) { // Handglocke: echte Glocken-Teiltöne (Hum, Prime, Terz, Quinte, Nominal)
    const sec = 2.2, f = f0 || rnd(620, 760), d = modes(sr, sec, f, [0.5, 1, 1.183, 1.506, 2, 2.514, 2.662, 3.011, 4.166], 1.1, [0.5, 1, 0.6, 0.35, 0.7, 0.25, 0.2, 0.15, 0.08]);
    add(d, envd(biq(nz(Math.floor(0.015 * sr)), sr, 'bp', f * 3, 2), sr, 0.003), 0, 0.6); return d;
  },
  horn(sr, f0) { // Kriegshorn: Grundton mit Obertönen, Lippen-Vibrato, sich öffnender Klang
    const sec = 1.5, n = Math.floor(sec * sr), d = new Float32Array(n), f = f0 || rnd(105, 118); let ph = 0;
    for (let i = 0; i < n; i++) {
      const t = i / sr, fi = f * (1 + 0.012 * Math.sin(2 * Math.PI * 5.5 * t) * Math.min(1, t / 0.4)) * (t < 0.08 ? 0.94 + t * 0.75 : 1);
      ph += 2 * Math.PI * fi / sr; const br = Math.min(1, t / 0.25);
      let v = 0; for (let h = 1; h <= 12; h++) v += Math.sin(ph * h) / Math.pow(h, 1.6 - br * 0.7);
      d[i] = v * Math.min(1, t / 0.07) * (t > sec - 0.35 ? (sec - t) / 0.35 : 1);
    }
    add(d, envd(biq(nz(n), sr, 'bp', f * 6, 1.5), sr, 0.5), 0, 0.15);
    return biq(d, sr, 'lp', 2400, 0.7);
  },
  roar(sr) { // Feuerstoss des Drachen: Fauchen mit tiefem Grollen und Knistern
    const sec = 1.3, n = Math.floor(sec * sr), d = biq(nz(n), sr, 'bp', 500, 0.9, 1500);
    for (let i = 0; i < n; i++) { const t = i / sr; d[i] *= Math.min(1, t / 0.12) * Math.exp(-Math.max(0, t - 0.4) / 0.35); }
    const r = biq(nz(n), sr, 'lp', 160, 0.9); for (let i = 0; i < n; i++) r[i] *= 2.5 * Math.min(1, i / sr / 0.1) * Math.exp(-i / sr / 0.6);
    add(d, r, 0, 1);
    for (let k = 0; k < 40; k++) add(d, envd(biq(nz(Math.floor(0.008 * sr)), sr, 'hp', 2500, 0.7), sr, 0.002), Math.floor(Math.random() * n * 0.9), rnd(0.2, 0.6));
    return d;
  },
  whoosh(sr) { // Feuerball / grosses Geschoss
    const n = Math.floor(0.7 * sr), d = biq(nz(n), sr, 'bp', 250, 1.2, 900);
    for (let i = 0; i < n; i++) d[i] *= Math.pow(Math.sin(Math.PI * i / n), 2);
    for (let k = 0; k < 18; k++) add(d, envd(biq(nz(Math.floor(0.006 * sr)), sr, 'hp', 3000, 0.7), sr, 0.002), Math.floor(Math.random() * n), rnd(0.1, 0.4));
    return d;
  },
  latch(sr) { // Truhenschloss springt auf
    const n = Math.floor(0.5 * sr), d = new Float32Array(n);
    add(d, modes(sr, 0.4, rnd(1800, 2200), [1, 2.76, 5.4], 0.06), 0, 0.6);
    add(d, envd(biq(nz(Math.floor(0.03 * sr)), sr, 'bp', 3000, 2), sr, 0.004), 0, 1);
    add(d, modes(sr, 0.3, rnd(900, 1100), [1, 2.76, 5.4], 0.05), Math.floor(0.09 * sr), 0.5);
    return d;
  },
  tick(sr) { const n = Math.floor(0.05 * sr), d = envd(biq(nz(n), sr, 'bp', 2000, 3), sr, 0.006); add(d, envd(Float32Array.from({length:n}, (_, i) => Math.sin(2 * Math.PI * 900 * i / sr)), sr, 0.01), 0, 0.4); return d; }
};
// ---------- Krieger-Klänge: Waffen je Klasse, Material des Getroffenen, Stimmen, Schritte (alles selbst berechnet) ----------
// Stimmlippen-Puls (Rosenberg) mit Zittern, Rauheit, Hauch und Knarren am Ende; f0(t) und amp(t) als Verlauf
function glottis(sr, sec, f0, amp, o) {
  const n = Math.floor(sec * sr), v = new Float32Array(n), gate = new Float32Array(n);
  let i = 0, prev = 0;
  while (i < n) {
    const t = i / sr; let f = f0(t) * (1 + (Math.random() * 2 - 1) * o.jit);
    if (o.fry && t > o.fry && Math.random() < 0.55) f *= rnd(0.45, 0.6); // knarrende, brechende Stimme
    const T = Math.max(8, Math.round(sr / f)), a = amp(t) * (1 + (Math.random() * 2 - 1) * o.shim), Tp = Math.round(T * (o.oq || 0.42)), Tn = Math.max(2, Math.round(T * 0.07)); // kurzer, harter Verschluss = gepresster Schrei
    for (let j = 0; j < T && i + j < n; j++) {
      const g = j < Tp ? 0.5 * (1 - Math.cos(Math.PI * j / Tp)) : j < Tp + Tn ? Math.cos(Math.PI * (j - Tp) / (2 * Tn)) : 0;
      const x = a * g; v[i + j] = (x - prev) * T * 0.5; prev = x; // Abstrahlung an den Lippen = Ableitung
      gate[i + j] = a * (j < Tp + Tn ? 1 : 0.3);
    }
    i += T;
  }
  const h = biq(nz(n), sr, 'hp', 400, 0.7);
  for (let k = 0; k < n; k++) { const t = k / sr; v[k] += h[k] * gate[k] * (o.br + (o.br2 || 0) * t / sec) * 1.6; }
  return v;
}
// Vokaltrakt: Kaskade aus Formant-Resonatoren (Klatt), Formanten gleiten von A nach B
function tract(d, sr, A, B, bw) {
  const n = d.length;
  for (let k = 0; k < A.length; k++) {
    let y1 = 0, y2 = 0, a = 1, b = 0, c = 0;
    for (let i = 0; i < n; i++) {
      if (i % 32 === 0) { const q = i / n, f = A[k] + (B[k] - A[k]) * q * q * (3 - 2 * q), r = Math.exp(-Math.PI * bw[k] / sr); b = 2 * r * Math.cos(2 * Math.PI * f / sr); c = -r * r; a = 1 - b - c; }
      const y = a * d[i] + b * y1 + c * y2; y2 = y1; y1 = y; d[i] = y;
    }
  }
  for (let i = n - 1; i > 0; i--) d[i] -= 0.92 * d[i - 1];
  const hi = biq(biq(Float32Array.from(d), sr, 'hp', 1700, 0.7), sr, 'hp', 1700, 0.7); add(d, hi, 0, 4); // Präsenz: obere Formanten wie beim Schreien, auch auf Handy-Lautsprechern hörbar
  return biq(d, sr, 'lp', 5500, 0.7);
}
const VOW = {a:[760, 1180, 2500, 3500], o:[560, 860, 2420, 3400], u:[440, 820, 2300, 3300], e:[620, 1450, 2480, 3450], h:[600, 1150, 2400, 3350]}, VBW = [90, 120, 180, 260];
const vsc = (v, s) => v.map(f => f * s);
function chirp(sr, sec, f0, f1, tau) { const n = Math.floor(sec * sr), d = new Float32Array(n); let ph = 0; for (let i = 0; i < n; i++) { const t = i / sr; ph += 2 * Math.PI * (f1 + (f0 - f1) * Math.exp(-t / (tau * 0.8))) / sr; d[i] = Math.sin(ph) * Math.exp(-t / tau); } return d; }
function grains(sr, sec, cnt, lo, hi, g) { // viele winzige Knackser: Kies, Splitter, Kettenglieder
  const d = new Float32Array(Math.floor(sec * sr));
  for (let k = 0; k < cnt; k++) add(d, envd(biq(nz(Math.floor(0.006 * sr)), sr, 'bp', rnd(lo, hi), 2), sr, rnd(0.0008, 0.0025)), Math.floor(d.length * 0.85 * Math.pow(Math.random(), 1.5)), rnd(0.2, 1) * g);
  return d;
}
function sweep(sr, sec, f0, f1, q, pw) { const n = Math.floor(sec * sr), d = biq(nz(n), sr, 'bp', f0, q, f1); for (let i = 0; i < n; i++) { const x = i / n; d[i] *= Math.pow(Math.sin(Math.PI * Math.pow(x, pw || 1)), 2); } return d; }
const PLATE = [1, 1.48, 2.11, 2.9, 3.72, 4.61, 5.93], WOOD = [1, 1.72, 2.63, 3.91, 5.2];
Object.assign(G, {
  anvil(sr) { return G.clang(sr, true); },
  // --- Stimmen ---
  grunt(sr) { // kurzer Kraftlaut beim Zuschlagen («Hah!»)
    const sec = rnd(0.17, 0.27), s = rnd(0.9, 1.08), p0 = rnd(135, 175), p1 = rnd(95, 120);
    const d = glottis(sr, sec, t => p1 + (p0 - p1) * Math.exp(-t / 0.08), t => Math.min(1, t / 0.012) * Math.exp(-Math.max(0, t - 0.05) / 0.07), {jit:0.025, shim:0.12, br:0.35, oq:0.36});
    return tract(d, sr, vsc(VOW.h, s), vsc(VOW.u, s * 0.95), VBW);
  },
  cry(sr) { // Schmerzensschrei bei einem Treffer («Ahh!»)
    const sec = rnd(0.3, 0.45), s = rnd(0.92, 1.08), pk = rnd(230, 310), p1 = rnd(150, 180);
    const d = glottis(sr, sec, t => t < 0.05 ? pk * (0.8 + 4 * t) : p1 + (pk - p1) * Math.exp(-(t - 0.05) / 0.12), t => Math.min(1, t / 0.02) * Math.exp(-Math.max(0, t - 0.08) / 0.12) * (1 + 0.35 * Math.sin(2 * Math.PI * 38 * t)), {jit:0.04, shim:0.18, br:0.3, oq:0.38});
    return tract(d, sr, vsc(VOW.a, s), vsc(VOW.e, s), VBW);
  },
  death(sr, deep) { // Todesschrei: bricht, fällt ab, endet als Röcheln
    const sec = rnd(0.85, 1.25), s = deep ? rnd(0.84, 0.92) : rnd(0.92, 1.08), pk = deep ? rnd(130, 160) : rnd(210, 270), pe = deep ? rnd(55, 70) : rnd(80, 100);
    const d = glottis(sr, sec, t => t < 0.12 ? pk * (0.85 + 1.25 * t) : pe + (pk - pe) * Math.exp(-(t - 0.12) / (sec * 0.33)),
      t => Math.min(1, t / 0.03) * Math.exp(-Math.max(0, t - 0.15) / (sec * 0.35)) * (1 - Math.min(0.5, t / sec * 0.6) * (0.5 + 0.5 * Math.sin(2 * Math.PI * 7 * t))),
      {jit:0.035, shim:0.16, br:0.22, br2:0.5, oq:0.4, fry:sec * 0.55});
    const v = tract(d, sr, vsc(VOW.a, s), vsc(VOW.u, s), VBW);
    const ex = sweep(sr, 0.35, 900, 500, 0.8); add(v, ex, Math.floor((sec - 0.3) * sr), 0.12); // letzter Atemzug
    const out = new Float32Array(Math.floor((sec + 0.1) * sr)); add(out, v, 0, 1); return out;
  },
  deathd(sr) { return G.death(sr, true); },
  droar(sr) { // Drache stirbt: tiefes, brechendes Brüllen
    const sec = 1.6, d = glottis(sr, sec, t => 70 - 35 * t / sec, t => Math.min(1, t / 0.08) * Math.exp(-Math.max(0, t - 0.4) / 0.45), {jit:0.08, shim:0.3, br:0.6, br2:0.4, oq:0.5, fry:0.5});
    const v = tract(d, sr, vsc(VOW.a, 0.55), vsc(VOW.u, 0.5), [120, 150, 220, 300]); add(v, G.roar(sr), 0, 0.12); return v;
  },
  // --- Waffen in der Luft ---
  heavy(sr) { return sweep(sr, rnd(0.3, 0.38), rnd(150, 210), rnd(600, 800), 1.3, 1.4); }, // Axt / Zweihänder
  stab(sr) { return sweep(sr, rnd(0.1, 0.14), rnd(700, 900), rnd(2400, 3000), 2.2, 0.6); }, // Speerstoss
  club(sr) { return sweep(sr, rnd(0.18, 0.24), rnd(140, 180), rnd(420, 520), 1.4, 1.2); }, // Holzwaffe / Mistgabel
  // --- Treffer je Material ---
  flesh(sr) { // Klinge in Körper und Stoff: dumpf, kurzer Riss, etwas Nässe
    const n = Math.floor(0.3 * sr), d = new Float32Array(n);
    add(d, chirp(sr, 0.25, rnd(150, 190), rnd(65, 80), 0.045), 0, 0.45);
    add(d, envd(biq(nz(n), sr, 'lp', 1300, 0.8), sr, 0.025), 0, 1);
    add(d, envd(biq(nz(n), sr, 'bp', rnd(800, 1100), 1.2), sr, 0.016), 0, 1.2);
    add(d, envd(biq(nz(Math.floor(0.05 * sr)), sr, 'bp', rnd(3500, 4500), 1.2, 1400), sr, 0.02), 0, 0.6);
    const w = biq(nz(Math.floor(0.14 * sr)), sr, 'bp', rnd(550, 800), 2), m = biq(Float32Array.from(nz(w.length), Math.abs), sr, 'lp', 60, 0.7);
    for (let i = 0; i < w.length; i++) w[i] *= m[i] * 4 * Math.exp(-i / sr / 0.05);
    add(d, w, Math.floor(0.008 * sr), 0.8); return d;
  },
  blunt(sr) { // Keule / Stiel / Pferdehuf in Körper: tief, ohne Schnitt
    const n = Math.floor(0.3 * sr), d = new Float32Array(n);
    add(d, chirp(sr, 0.28, rnd(120, 150), rnd(50, 62), 0.05), 0, 0.55);
    add(d, envd(biq(nz(n), sr, 'lp', 700, 0.8), sr, 0.03), 0, 1.2);
    add(d, envd(biq(nz(n), sr, 'bp', rnd(550, 800), 1.3), sr, 0.02), 0, 1.3);
    add(d, envd(biq(nz(Math.floor(0.02 * sr)), sr, 'bp', 1400, 1.5), sr, 0.004), 0, 0.5); return d;
  },
  chain(sr) { // Kettenhemd klirrt
    const sec = rnd(0.16, 0.26), d = new Float32Array(Math.floor(sec * sr)), c = 26 + (Math.random() * 24) | 0;
    for (let k = 0; k < c; k++) add(d, modes(sr, 0.05, rnd(2400, 7000), [1, 2.41, 4.07], rnd(0.006, 0.016)), Math.floor(d.length * 0.8 * Math.pow(Math.random(), 1.4)), rnd(0.15, 0.6));
    return d;
  },
  mail(sr) { // Hieb auf Kettenhemd über Polsterung
    const d = G.blunt(sr), c = G.chain(sr); for (let i = 0; i < d.length; i++) d[i] *= 0.8;
    add(d, c, 0, 0.9); add(d, modes(sr, 0.2, rnd(1300, 2000), PLATE, 0.04), 0, 0.25); return d;
  },
  plate(sr) { // Hieb auf Plattenrüstung: gedämpftes Blech, nicht Glocke
    const n = Math.floor(0.6 * sr), d = new Float32Array(n);
    add(d, modes(sr, 0.6, rnd(380, 640), PLATE, rnd(0.08, 0.13), [1, 0.8, 0.7, 0.5, 0.4, 0.3, 0.2]), 0, 0.6);
    add(d, envd(biq(nz(Math.floor(0.012 * sr)), sr, 'hp', 2500, 0.7), sr, 0.002), 0, 0.9);
    add(d, envd(biq(nz(Math.floor(0.1 * sr)), sr, 'lp', 300, 0.8), sr, 0.025), 0, 0.8);
    add(d, G.chain(sr), Math.floor(0.01 * sr), 0.25); return d;
  },
  clank(sr) { // Rüstungsteile klappern beim Gehen
    const n = Math.floor(0.2 * sr), d = new Float32Array(n);
    add(d, modes(sr, 0.12, rnd(800, 1500), PLATE, 0.025), 0, 1); add(d, modes(sr, 0.1, rnd(900, 1700), PLATE, 0.02), Math.floor(rnd(0.03, 0.06) * sr), 0.6); return d;
  },
  parry(sr) { // Klinge auf Klinge, mit Schaben
    const n = Math.floor(0.8 * sr), d = new Float32Array(n);
    add(d, modes(sr, 0.8, rnd(1700, 2500), [1, 1.004, 2.756, 5.404, 8.933], rnd(0.18, 0.3), [1, 0.7, 0.5, 0.3, 0.15]), 0, 0.5);
    add(d, envd(biq(nz(Math.floor(0.01 * sr)), sr, 'hp', 3500, 0.7), sr, 0.0015), 0, 1);
    add(d, sweep(sr, rnd(0.08, 0.14), rnd(2200, 2800), rnd(4500, 6000), 5), Math.floor(0.004 * sr), 0.35); return d;
  },
  shieldw(sr) { // Holzschild fängt den Schlag
    const n = Math.floor(0.35 * sr), d = new Float32Array(n);
    add(d, modes(sr, 0.35, rnd(160, 230), WOOD, 0.04), 0, 0.9);
    add(d, envd(biq(nz(n), sr, 'lp', 1100, 0.8), sr, 0.012), 0, 0.8);
    add(d, modes(sr, 0.2, rnd(700, 900), PLATE, 0.03), 0, 0.15); return d;
  },
  woodhit(sr) { // Treffer am Katapult-Holz, mit Splittern
    const n = Math.floor(0.4 * sr), d = new Float32Array(n);
    add(d, modes(sr, 0.4, rnd(260, 380), WOOD, 0.05), 0, 0.9);
    add(d, envd(biq(nz(n), sr, 'lp', 900, 0.8), sr, 0.015), 0, 0.6);
    add(d, grains(sr, 0.1, 10, 1800, 5000, 0.5), 0, 1); return d;
  },
  woodbreak(sr) { // Katapult bricht zusammen
    const n = Math.floor(1.2 * sr), d = new Float32Array(n);
    add(d, envd(biq(nz(Math.floor(0.08 * sr)), sr, 'hp', 1200, 0.7), sr, 0.012), 0, 1);
    add(d, grains(sr, 0.25, 30, 1500, 5000, 0.6), 0, 1);
    add(d, G.creak(sr), Math.floor(0.05 * sr), 0.5);
    for (let k = 0; k < 6; k++) add(d, G.woodhit(sr), Math.floor(rnd(0.2, 0.75) * sr), rnd(0.3, 0.8));
    add(d, chirp(sr, 0.5, 90, 45, 0.12), Math.floor(0.3 * sr), 0.7); return d;
  },
  stone(sr) { // Waffe schlägt auf Burgmauer: Klicken, Grus, Funken-Klingeln
    const n = Math.floor(0.3 * sr), d = new Float32Array(n);
    add(d, envd(biq(nz(Math.floor(0.01 * sr)), sr, 'hp', 2500, 0.7), sr, 0.002), 0, 1);
    add(d, grains(sr, 0.1, 18, 2000, 6000, 0.5), 0, 1);
    add(d, envd(biq(nz(n), sr, 'lp', 260, 0.8), sr, 0.02), 0, 0.8);
    add(d, modes(sr, 0.15, rnd(2800, 3600), [1, 2.756], 0.03), 0, 0.15); return d;
  },
  scale(sr) { // Drachenhaut: ledrig, schwer
    const n = Math.floor(0.4 * sr), d = new Float32Array(n);
    add(d, chirp(sr, 0.35, 90, 45, 0.08), 0, 1); add(d, envd(biq(nz(n), sr, 'lp', 380, 0.8), sr, 0.05), 0, 0.9);
    add(d, envd(biq(nz(Math.floor(0.03 * sr)), sr, 'bp', 1100, 1.5), sr, 0.008), 0, 0.5); return d;
  },
  // --- Pfeil schlägt ein ---
  arrowf(sr) { const d = new Float32Array(Math.floor(0.2 * sr)); add(d, envd(biq(nz(Math.floor(0.01 * sr)), sr, 'bp', 3000, 1.5), sr, 0.002), 0, 0.7); add(d, envd(biq(nz(d.length), sr, 'lp', 500, 0.8), sr, 0.018), 0, 1); add(d, chirp(sr, 0.12, 160, 100, 0.03), 0, 0.6); return d; },
  arrowm(sr) { const d = new Float32Array(Math.floor(0.3 * sr)); add(d, envd(biq(nz(Math.floor(0.01 * sr)), sr, 'hp', 3000, 0.7), sr, 0.0015), 0, 1); add(d, modes(sr, 0.3, rnd(2200, 3400), PLATE, 0.04), 0, 0.5); add(d, envd(biq(nz(d.length), sr, 'lp', 400, 0.8), sr, 0.012), 0, 0.4); return d; },
  arroww(sr) { // Pfeil bleibt im Holz stecken und der Schaft zittert
    const d = new Float32Array(Math.floor(0.45 * sr)); add(d, modes(sr, 0.2, rnd(420, 600), WOOD, 0.03), 0, 0.8);
    add(d, envd(biq(nz(Math.floor(0.01 * sr)), sr, 'bp', 2500, 1.5), sr, 0.002), 0, 0.6);
    const f = rnd(90, 130), q = Float32Array.from({length:Math.floor(0.4 * sr)}, (_, i) => Math.sin(2 * Math.PI * f * i / sr) * Math.exp(-i / sr / 0.12)); add(d, biq(q, sr, 'lp', 600, 0.7), 0, 0.35); return d;
  },
  // --- Bewegung ---
  step(sr) { // Stiefel auf Erde und Kies: Ferse, dann Ballen
    const d = new Float32Array(Math.floor(0.22 * sr)), o2 = Math.floor(rnd(0.03, 0.055) * sr);
    add(d, envd(biq(nz(Math.floor(0.08 * sr)), sr, 'lp', rnd(500, 700), 0.8), sr, 0.016), 0, 1);
    add(d, envd(biq(nz(Math.floor(0.08 * sr)), sr, 'lp', rnd(700, 900), 0.8), sr, 0.014), o2, 0.6);
    add(d, grains(sr, 0.1, 16 + (Math.random() * 10) | 0, 1200, 4500, 0.6), 0, 1);
    add(d, envd(biq(nz(Math.floor(0.08 * sr)), sr, 'bp', 2200, 1), sr, 0.03), 0, 0.08); return d;
  },
  hoof(sr) { // Huf auf Erdboden
    const d = new Float32Array(Math.floor(0.2 * sr));
    add(d, modes(sr, 0.2, rnd(240, 360), [1, 2.21, 3.6], 0.016), 0, 0.6); add(d, chirp(sr, 0.12, 110, 65, 0.03), 0, 0.8);
    add(d, envd(biq(nz(d.length), sr, 'lp', 500, 0.8), sr, 0.014), 0, 0.8); add(d, grains(sr, 0.08, 8, 1200, 3500, 0.3), 0, 1); return d;
  },
  wheel(sr) { // Katapult-Räder rumpeln und knarren
    const n = Math.floor(0.75 * sr), d = biq(nz(n), sr, 'lp', 140, 0.8), m = biq(Float32Array.from(nz(n), Math.abs), sr, 'lp', 12, 0.7);
    for (let i = 0; i < n; i++) d[i] *= m[i] * 6 * Math.sin(Math.PI * i / n);
    if (Math.random() < 0.6) { const c = new Float32Array(n); for (let t = 0, k = 0; t < 0.18 * sr; k++) { add(c, envd(biq(nz(Math.floor(0.004 * sr)), sr, 'bp', rnd(600, 900), 4), sr, 0.002), Math.floor(t), 0.5); t += sr / (45 + k * 4); } add(d, c, Math.floor(rnd(0.1, 0.4) * sr), 0.4); }
    add(d, grains(sr, 0.7, 10, 800, 2500, 0.2), 0, 1); return d;
  },
  wing(sr) { // Drachenflügel schlagen
    const n = Math.floor(0.5 * sr), d = biq(nz(n), sr, 'lp', 260, 0.9, 700);
    for (let i = 0; i < n; i++) { const x = i / n; d[i] *= Math.pow(Math.sin(Math.PI * x), 2) * (1 + 0.35 * Math.sin(2 * Math.PI * 24 * i / sr)) * 2.5; }
    add(d, chirp(sr, 0.2, 70, 45, 0.05), Math.floor(0.22 * sr), 0.5); return d;
  },
  body(sr) { // Körper sinkt zu Boden: Knie, dann Oberkörper
    const d = new Float32Array(Math.floor(0.55 * sr)), o2 = Math.floor(rnd(0.12, 0.2) * sr);
    add(d, chirp(sr, 0.15, 120, 80, 0.035), 0, 0.5); add(d, envd(biq(nz(Math.floor(0.12 * sr)), sr, 'lp', 320, 0.8), sr, 0.025), 0, 0.6);
    add(d, chirp(sr, 0.3, 95, 50, 0.06), o2, 0.4); add(d, envd(biq(nz(Math.floor(0.2 * sr)), sr, 'lp', 700, 0.8), sr, 0.04), o2, 1.2);
    add(d, grains(sr, 0.15, 18, 1200, 4000, 0.5), o2, 1); add(d, envd(biq(nz(Math.floor(0.2 * sr)), sr, 'bp', 2500, 1), sr, 0.06), o2, 0.3); return d;
  },
  clatter(sr) { // Rüstung und Waffe scheppern auf den Boden
    const d = new Float32Array(Math.floor(0.9 * sr)); let t = 0, g = 1, dt = rnd(0.09, 0.14);
    for (let k = 0, c = 4 + (Math.random() * 3) | 0; k < c; k++) { add(d, modes(sr, 0.25, rnd(500, 1500), PLATE, rnd(0.03, 0.07)), Math.floor(t * sr), g); add(d, envd(biq(nz(Math.floor(0.01 * sr)), sr, 'hp', 2500, 0.7), sr, 0.002), Math.floor(t * sr), g * 0.5); t += dt; dt *= rnd(0.6, 0.8); g *= rnd(0.5, 0.75); }
    return d;
  }
});
const SVAR = {grunt:6, cry:5, death:6, deathd:4, droar:2, heavy:3, stab:3, club:3, flesh:5, blunt:4, chain:5, mail:4, plate:4, clank:4, parry:4, shieldw:3, woodhit:3, woodbreak:2, stone:4, scale:3, arrowf:4, arrowm:3, arroww:3, step:8, hoof:5, wheel:3, wing:3, body:4, clatter:3};
// Wer welche Waffe führt und was er am Leib trägt
const WPN = {bauer:'club', schwert:'blade', pike:'spear', ritter:'blade', berserker:'axe', paladin:'great', boss:'great', drache:'claw'};
const MAT = {bauer:'flesh', bogen:'flesh', moench:'flesh', berserker:'flesh', schwert:'mail', pike:'mail', ritter:'plate', paladin:'plate', boss:'plate', katapult:'wood', drache:'scale'};
const PARRY = {schwert:0.3, ritter:0.22, paladin:0.3, boss:0.35, pike:0.12};
const DEEP = {berserker:1, paladin:1, boss:1};
const panOf = x => Math.max(-1, Math.min(1, (x - W / 2) / (W / 2))) * 0.7;
let PAN = 0, VLAST = -1;
function voice(k, t, vol, rate, gap) { // Stimmen haben eigenen Regler und überlagern sich nicht zu oft
  if (t - VLAST < (gap || 0.3)) return; VLAST = t;
  const c = CURV; CURV = save.vol.stimme; if (CURV > 0.01) play(k, t, vol, rate); CURV = c;
}
function sfxHit(o, t) { // Nahkampf: Schwung der Waffe, dann Aufprall je nach Rüstung des Getroffenen
  const a = o.a, v = o.v, w = WPN[a] || 'blade', big = w === 'axe' || w === 'great' || w === 'claw', m = v ? MAT[v] || 'flesh' : 'stone';
  if (w === 'blade') play('swish', t, 0.24, a === 'ritter' ? 0.85 : 1); else if (w === 'spear') play('stab', t, 0.32); else if (w === 'club') play('club', t, 0.3); else play('heavy', t, 0.34, w === 'claw' ? 0.7 : 1);
  const ti = t + (w === 'spear' ? 0.05 : big ? 0.12 : 0.075), hr = big ? 0.82 : 1;
  const blocked = v && PARRY[v] && w !== 'club' && w !== 'claw' && Math.random() < PARRY[v];
  if (blocked) { if (v === 'schwert' && Math.random() < 0.5) play('shieldw', ti, 0.7); else play('parry', ti, 0.5, big ? 0.85 : 1); }
  else if (m === 'flesh') play(w === 'club' || w === 'claw' ? 'blunt' : 'flesh', ti, big ? 0.95 : 0.8, hr);
  else if (m === 'mail') { play(w === 'club' ? 'blunt' : 'flesh', ti, 0.7, hr); play('chain', ti, 0.45); }
  else if (m === 'plate') play('plate', ti, w === 'club' ? 0.45 : 0.62, w === 'club' ? 0.75 : hr);
  else if (m === 'wood') play('woodhit', ti, 0.75, hr);
  else if (m === 'scale') play('scale', ti, 0.9, hr);
  else play('stone', ti, 0.6, hr);
  if (big && !blocked) play('blunt', ti, 0.45, 0.7);
  if (a !== 'drache' && Math.random() < (a === 'berserker' ? 0.3 : 0.09)) voice('grunt', t - 0.03, a === 'berserker' ? 0.5 : 0.3, DEEP[a] ? rnd(0.82, 0.9) : rnd(0.95, 1.08), 0.25);
  else if (v && m !== 'wood' && m !== 'scale' && !blocked && Math.random() < 0.1) voice('cry', ti + 0.02, 0.3, DEEP[v] ? 0.85 : rnd(0.95, 1.06), 0.35);
}
function sfxDie(v, t) {
  if (v === 'katapult') { play('woodbreak', t, 0.9); return; }
  if (v === 'drache') { voice('droar', t, 0.6, 1, 0.05); play('scale', t + 0.6, 0.8, 0.6); play('kick', t + 0.62, 0.7, 0.6); play('body', t + 0.6, 0.9, 0.6); return; }
  voice(DEEP[v] ? 'deathd' : 'death', t, 0.5, rnd(0.96, 1.04), 0.12);
  const tf = t + rnd(0.28, 0.42), m = MAT[v];
  play('body', tf, 0.8, DEEP[v] || v === 'ritter' ? 0.82 : 1);
  if (m === 'plate') play('clatter', tf + 0.03, 0.55); else if (m === 'mail') { play('chain', tf, 0.55, 0.9); play('clatter', tf + 0.08, 0.25, 1.3); } else if (WPN[v]) play('clatter', tf + 0.1, 0.18, 1.4);
}
function sfxImpact(o, t) { // Pfeil trifft
  const m = MAT[o.v] || 'flesh';
  if (m === 'wood') play('arroww', t, 0.6); else if (m === 'plate') play('arrowm', t, 0.45); else if (m === 'mail') { play('arrowf', t, 0.55); play('chain', t, 0.25, 1.1); } else if (m === 'scale') play('scale', t, 0.45, 1.4); else play('arrowf', t, 0.6);
  if (m !== 'wood' && m !== 'scale' && Math.random() < 0.12) voice('cry', t + 0.02, 0.28, DEEP[o.v] ? 0.85 : rnd(0.95, 1.06), 0.35);
}
// Schritte, Hufe, Räder, Flügel: so oft wie Truppen laufen, gedeckelt, im Stereobild dort, wo sie gehen
const MG = {bauer:'inf', bogen:'inf', moench:'inf', berserker:'inf', schwert:'mail', pike:'mail', paladin:'plate', boss:'plate', ritter:'horse', katapult:'wheel', drache:'wing'};
const MRATE = {inf:1.9, mail:1.75, plate:1.45, horse:2.1, wheel:1.15, wing:1.5}, MCAP = {inf:4, mail:4, plate:3, horse:2, wheel:2, wing:2}, MACC = {};
function marchTick(b, dt) {
  if (!save.snd || !AC || !SB || !MASTER || save.vol.schritt < 0.01 || save.vol.master < 0.01) return;
  const g = {}; for (const u of b.units) if (u.walk && u.hp > 0 && !(u.stun > 0) && MG[u.k]) (g[MG[u.k]] = g[MG[u.k]] || []).push(u);
  for (const k in MRATE) {
    const L = g[k]; if (!L) { MACC[k] = Math.random(); continue; }
    MACC[k] += dt * MRATE[k] * Math.min(L.length, MCAP[k]);
    while (MACC[k] >= 1) { MACC[k] -= 1; const u = L[(Math.random() * L.length) | 0]; marchSnd(k, u.x, AC.currentTime + Math.random() * 0.05, Math.min(1, 0.55 + 0.12 * L.length)); }
  }
}
function marchSnd(k, x, t, v) {
  const c = CURV, p = PAN; CURV = save.vol.schritt; PAN = panOf(x);
  if (k === 'inf') play('step', t, 0.3 * v);
  else if (k === 'mail') { play('step', t, 0.32 * v, 0.92); play('chain', t + 0.01, 0.13 * v); }
  else if (k === 'plate') { play('step', t, 0.4 * v, 0.78); play('clank', t + 0.01, 0.12 * v); }
  else if (k === 'horse') { [0, 0.075, 0.165].forEach((d, i) => play('hoof', t + d, (0.28 + i * 0.06) * v, rnd(0.95, 1.05))); play('chain', t + 0.06, 0.07 * v, 0.8); }
  else if (k === 'wheel') play('wheel', t, 0.4 * v);
  else if (k === 'wing') play('wing', t, 0.45 * v);
  CURV = c; PAN = p;
}
// Echte Aufnahmen (CC0, Quellen in snd/QUELLEN.md): ersetzen die berechneten Klänge, sobald sie geladen sind.
// Wo sie fehlen (z. B. im claude.ai-Artifact), bleibt der berechnete Klang.
const REAL = {swish:6,bow:1,flesh:6,blunt:5,plate:8,clank:5,parry:5,shieldw:5,woodhit:8,stone:5,arrowf:5,arrowm:5,arroww:5,step:10,chain:3,body:6,clatter:3,droar:4}, RB = {};
const RALIAS = {heavy:'swish', stab:'swish', club:'swish'}, RRATE = {heavy:0.72, stab:1.35, club:0.85};
function loadReal() {
  if (!/^https?:/.test(location.protocol) || typeof fetch !== 'function') return;
  for (const k in REAL) for (let i = 0; i < REAL[k]; i++) {
    fetch('snd/' + k + i + '.mp3').then(r => { if (!r.ok) throw 0; return r.arrayBuffer(); })
      .then(a => new Promise((ok, no) => AC.decodeAudioData(a, ok, no)))
      .then(b => { const d = b.getChannelData(0); let m = 0; for (let j = 0; j < d.length; j++) m = Math.max(m, Math.abs(d[j])); if (m > 0) for (let j = 0; j < d.length; j++) d[j] /= m; (RB[k] = RB[k] || []).push(b); })
      .catch(() => {});
  }
}
function audioSetup() {
  if (SB) return;
  const sr = AC.sampleRate; SB = {};
  MASTER = AC.createGain(); MASTER.gain.value = save.vol.master;
  const comp = AC.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 4;
  MASTER.connect(comp); comp.connect(AC.destination);
  // Hall wie in einem Burghof
  REV = AC.createConvolver(); const ir = AC.createBuffer(2, Math.floor(1.6 * sr), sr);
  for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.exp(-i / sr / 0.4); biq(d, sr, 'lp', 3500, 0.7); }
  REV.buffer = ir; WET = AC.createGain(); WET.gain.value = save.vol.hall * 0.45; const wet = WET; REV.connect(wet); wet.connect(comp);
  // Klänge werden nach und nach im Hintergrund berechnet, damit nichts ruckelt; was sofort gebraucht wird, entsteht beim ersten Abspielen
  loadReal(); fanLoad();
  const q = Object.keys(SVAR_ALL()); (function warm() { const k = q.shift(); if (!k) return; sbank(k); setTimeout(warm, 12); })();
}
const SVAR_ALL = () => Object.assign({clang:1, clash:4, swish:4, bow:3, thunk:3, snare:3, kick:2, crash:1, rubble:2, coin:2, creak:1, tick:1, bell:2, horn:1, roar:1, whoosh:2, latch:1, anvil:1}, SVAR);
function sbank(k) {
  if (SB[k]) return SB[k]; if (!G[k]) return null;
  const sr = AC.sampleRate, n = SVAR_ALL()[k] || 2; SB[k] = [];
  for (let i = 0; i < n; i++) SB[k].push(buf(G[k](sr)));
  return SB[k];
}
function play(k, t, vol, rate) {
  let list = RB[RALIAS[k] || k], r = rate || 1;
  if (list && list.length) { if (RALIAS[k]) r *= RRATE[k]; } else { list = sbank(k); if (!list) return; }
  const s = AC.createBufferSource(), g = AC.createGain();
  s.buffer = list[(Math.random() * list.length) | 0]; s.playbackRate.value = r * rnd(0.94, 1.06);
  g.gain.value = vol * CURV * rnd(0.85, 1); s.connect(g);
  let out = g; if (PAN && AC.createStereoPanner) { const p = AC.createStereoPanner(); p.pan.value = PAN; g.connect(p); out = p; }
  out.connect(MASTER); out.connect(REV); s.start(Math.max(t, AC.currentTime));
}
// ---------- Startsignal vor jedem Kampf ----------
// Fanfare aus echten Aufnahmen (Trompeten, Waldhorn, Pauken, Becken aus VSCO 2 CE, CC0; siehe snd/QUELLEN.md).
// Aufbau: «2» ta-ta-ta-taa, «1» ta-ta-ta-taa, bei 2,0 s (Kampfbeginn) der Schlussakkord mit Pauke.
// Fehlt die Datei (z. B. im claude.ai-Artifact), spielt eine berechnete Fanfare im gleichen Takt.
const CD_LEN = 2; let FAN = null, FANLD = false;
function fanLoad() {
  if (FANLD || !AC || !/^https?:/.test(location.protocol) || typeof fetch !== 'function') return; FANLD = true;
  fetch('snd/fanfare.mp3').then(r => { if (!r.ok) throw 0; return r.arrayBuffer(); })
    .then(a => new Promise((ok, no) => AC.decodeAudioData(a, ok, no))).then(b => { FAN = b; }).catch(() => {});
}
function sfxFanfare(t, left) { // left = Sekunden bis Kampfbeginn (Gast im Duell steigt evtl. etwas später ein)
  const off = Math.max(0, Math.min(CD_LEN, CD_LEN - left));
  if (FAN) {
    const s = AC.createBufferSource(), g = AC.createGain(), w = AC.createGain();
    s.buffer = FAN; g.gain.value = 0.95 * CURV; w.gain.value = 0.35; s.connect(g); g.connect(MASTER); g.connect(w); w.connect(REV);
    s.start(t, off); return;
  }
  const at = (d, k, v, r) => { if (d >= off - 0.01) play(k, t + d - off, v, r); };
  for (const b of [0, 1]) { for (let i = 0; i < 3; i++) { at(b + i * 0.15, 'horn', 0.3, 1.5 + b * 0.25); at(b + i * 0.15, 'snare', 0.18); } at(b + 0.45, 'horn', 0.5, 1.12 + b * 0.25); at(b + 0.45, 'kick', 0.6, 0.7); }
  at(2, 'horn', 0.6, 1.5); at(2, 'horn', 0.5, 1); at(2, 'kick', 0.9, 0.6); at(2, 'crash', 0.45);
}
function sfx(n, o) {
  if (OPT.vib) vibe(n, o);
  if (!save.snd || !AC) return;
  audioSetup();
  CURV = save.vol[SCAT[n]] === undefined ? 1 : save.vol[SCAT[n]]; if (CURV < 0.01 || save.vol.master < 0.01) return;
  const t = AC.currentTime;
  if (lastSnd[n] && t - lastSnd[n] < ({spawn:0.3, hit:0.07, bow:0.06, coin:0.08, castle:0.12, die:0.05, impact:0.06}[n] || 0.05)) return; lastSnd[n] = t;
  PAN = o && o.x !== undefined ? panOf(o.x) : 0;
  switch (n) {
    case 'hit': sfxHit(o && o.a ? o : {a:'schwert', v:['bauer', 'schwert', 'ritter'][(Math.random() * 3) | 0]}, t); break;
    case 'impact': sfxImpact(o, t); break;
    case 'breath': play('roar', t, 0.4, 1.35); play('whoosh', t, 0.3, 1.2); break;
    case 'march': for (let i = 0; i < 4; i++) marchSnd(['inf', 'mail', 'plate', 'horse'][i], W / 2, t + i * 0.32, 1); break;
    case 'voice': voice('death', t, 0.5, 1, 0); break;
    case 'bow': play('bow', t, 0.55); break;
    case 'spawn': // Militär-Trommel: ra-ta-ta-BUMM
      play('snare', t, 0.22); play('snare', t + 0.07, 0.25); play('snare', t + 0.14, 0.3); play('snare', t + 0.24, 0.5); play('kick', t + 0.24, 0.7); break;
    case 'coin': play('coin', t, 0.25); break;
    case 'die': if (o && o.v) sfxDie(o.v, t); else play('thunk', t, 0.6); break;
    case 'castle': play('stone', t, 0.75); play('rubble', t + 0.03, 0.35); play('kick', t, 0.22, 0.8); break; // Schlag auf Stein
    case 'throw': play('creak', t, 0.6); break;
    case 'boom': play('kick', t, 0.9, 0.7); play('rubble', t + 0.03, 0.8); break;
    case 'abil': for (let i = 0; i < 7; i++) play('bow', t + i * 0.05 + Math.random() * 0.03, 0.4); break;
    case 'click': play('tick', t, 0.4); break;
    case 'buy': play('anvil', t, 0.6); play('kick', t, 0.3, 1.4); break;
    case 'win': for (let i = 0; i < 14; i++) play('snare', t + i * 0.055, 0.12 + i * 0.03); play('kick', t + 0.8, 1); play('crash', t + 0.8, 0.6); break;
    case 'lose': for (let i = 0; i < 3; i++) play('kick', t + i * 0.55, 0.9, 0.75 - i * 0.08); break;
    case 'chop': play('swish', t, 0.25); play('thunk', t + 0.06, 0.7, 0.85); play('clash', t + 0.07, 0.35, 0.8); break;
    case 'holy': play('bell', t, 0.12, 2); break;
    case 'block': play('thunk', t, 0.55, 1.3); play('clang', t + 0.01, 0.18, 0.7); break;
    case 'sk_bauer': play('horn', t, 0.5, 1.2); for (let i = 0; i < 6; i++) play('snare', t + 0.3 + i * 0.09, 0.2 + i * 0.04); break;
    case 'sk_schwert': for (let i = 0; i < 3; i++) play('swish', t + i * 0.07, 0.4); play('clash', t + 0.2, 0.8); play('clash', t + 0.26, 0.6); break;
    case 'sk_bogen': for (let i = 0; i < 6; i++) play('bow', t + i * 0.06, 0.35); play('whoosh', t + 0.15, 0.5, 1.4); break;
    case 'sk_moench': play('bell', t, 0.5); play('bell', t + 0.35, 0.35, 1.26); break;
    case 'sk_paladin': play('bell', t, 0.55, 0.75); play('bell', t + 0.2, 0.4, 1.5); play('crash', t, 0.2); break;
    case 'sk_pike': play('kick', t, 0.8, 1.2); play('kick', t + 0.18, 0.8, 1.2); play('clash', t + 0.18, 0.6, 0.9); break;
    case 'sk_ritter': play('anvil', t, 0.45, 0.8); play('thunk', t + 0.05, 0.8); play('anvil', t + 0.16, 0.35, 0.7); play('kick', t + 0.16, 0.5, 1.1); break;
    case 'sk_katapult': play('creak', t, 0.7, 0.8); play('whoosh', t + 0.25, 0.7, 0.8); break;
    case 'sk_berserker': play('horn', t, 0.6, 0.8); play('kick', t + 0.2, 0.8, 0.9); play('kick', t + 0.45, 0.8, 0.9); break;
    case 'sk_drache': play('roar', t, 0.9); play('kick', t, 0.5, 0.6); break;
    case 'chest': play('creak', t, 0.5, 1.2); play('thunk', t + 0.05, 0.4, 0.7); break;
    case 'chestopen': play('latch', t, 0.7); play('kick', t + 0.05, 0.6, 0.9); play('crash', t + 0.08, 0.35); for (let i = 0; i < 6; i++) play('coin', t + 0.2 + i * 0.07, 0.25); break;
    case 'chestrare': play('bell', t, 0.5); play('bell', t + 0.25, 0.4, 1.5); play('crash', t, 0.5); break;
    case 'fanfare': sfxFanfare(t, o && o.left !== undefined ? o.left : CD_LEN); break;
    case 'boss': play('kick', t, 1, 0.6); play('kick', t + 0.45, 1, 0.6); play('kick', t + 0.9, 1, 0.55); break;
  }
}

// ---------- Szenen ----------
let toast2 = null, UIR = {}; // UIR: Lage der Knöpfe mit id in diesem Bild (für das Tutorial)
function reg(id, e) { UIR[id] = {x:e.x, y:e.y, w:e.w, h:e.h, b:e.fn ? e : null}; if (e.fn) btns.push(e); }
let scene = 'title', B = null, demo = null, res = null, paused = false, speed = 1, page = 0, T = 0, btns = [], endTimer = 0, toast = null;
const press = {x:-1, y:-1, on:false};

function button(c, x, y, w, h, label, col, fn, opt) {
  opt = opt || {};
  const down = press.on && press.x >= x && press.x <= x + w && press.y >= y && press.y <= y + h && !opt.off;
  const dy = down ? 3 : 0;
  rr(c, x, y + 5, w, h, 14); c.fillStyle = OL; c.fill();
  rr(c, x, y + dy, w, h, 14); P(c, opt.off ? '#9a9088' : col, 3.5);
  rr(c, x + 6, y + dy + 5, w - 12, h * 0.3, 8); c.fillStyle = 'rgba(255,255,255,.25)'; c.fill();
  if (label) txt(c, label, x + w / 2, y + h / 2 + dy + 1, opt.size || 26, '#fff');
  const e = fn && !opt.off ? {x, y, w, h, fn} : null;
  if (e) btns.push(e);
  if (opt.id) UIR[opt.id] = {x, y, w, h, b:e};
  return dy;
}
function panel(c, x, y, w, h, col) { rr(c, x + 6, y + 8, w, h, 18); c.fillStyle = 'rgba(42,26,18,.6)'; c.fill(); rr(c, x, y, w, h, 18); P(c, col || '#d9c294', 4); }
// Saison-Titel mit Rahmen in Liga-Farbe; gibt die Breite zurück
function titleTag(c, x, y, t, sz, align) {
  const n = titleName(t); if (!n) return 0;
  const li = titleLi(t), col = LEAGUES[li].c; sz = sz || 14;
  c.font = sz + 'px ' + FONT; const w = c.measureText(n).width + sz * 1.6, h = sz * 1.7;
  const x0 = align === 'center' ? x - w / 2 : align === 'right' ? x - w : x;
  rr(c, x0, y - h / 2, w, h, h / 2); c.fillStyle = '#2a1a12'; c.fill();
  c.lineWidth = li >= 7 ? 3 : 2; c.strokeStyle = col; c.stroke();
  if (li >= 8) { c.save(); rr(c, x0, y - h / 2, w, h, h / 2); c.clip(); const q = ((T * 0.5) % 1) * (w + 40) - 20; c.globalAlpha = 0.35; poly(c, [x0 + q - 8, y - h, x0 + q + 4, y - h, x0 + q - 8, y + h, x0 + q - 20, y + h]); c.fillStyle = '#fff'; c.fill(); c.restore(); }
  if (li >= 5) { crown(c, x0 + 2, y - h / 2 + 1, sz / 22); }
  txt(c, n, x0 + w / 2, y + 1, sz, col, 'center', '#000');
  return w;
}
function kronenBadge(c, x, y) {
  rr(c, x, y, 150, 40, 20); P(c, '#5a3a22', 3);
  crown(c, x + 24, y + 21, 1.1); txt(c, String(save.kronen), x + 46, y + 22, 26, '#ffe14d', 'left');
}
function small(c, s, x, y, col, align, sz) { c.font = (sz || 15) + 'px system-ui, sans-serif'; c.fillStyle = col || '#e6d3a8'; c.textAlign = align || 'center'; c.textBaseline = 'middle'; c.fillText(s, x, y); }
function go(s) {
  oppView = false; deckEd = null;
  if (B && B.pvp) netLeaveMatch();
  scene = s; paused = false; if (s !== 'battle') { B = null; res = null; }
}
function startAi() {
  B = new Battle(30, save, {ai:save.ai.lvl}); B.sfx = sfx; res = null; endTimer = 0; paused = false; scene = 'battle'; B.siegeMsg = false;
  toast = {s:'KI-Stufe ' + save.ai.lvl + ': Die KI kämpft mit deinen Truppen, nur stärker.', t:4};
  startSig(B);
}
function startLevel(L) {
  B = new Battle(L, save); B.sfx = sfx; res = null; endTimer = 0; paused = false; scene = 'battle';
  if (!save.seen.tut && save.max <= 2 && !TUT) tutStart(false);
  if (L === 1 && !save.stars[1] && !TUT) toast = {s:'Tippe unten auf einen Kämpfer, um ihn loszuschicken!', t:6};
  if (L % 10 === 0) toast = {s:'Boss-Level! Der Schwarze Ritter kommt.', t:4};
  startSig(B);
}
// Bonusrunde «Schatzjagd»: nach 3 echten Niederlagen am gleichen Level (save.bon = Level)
function startBonus(L) {
  if (!save.bon) return;
  B = new Battle(L || save.bon, save, {bonus:true}); B.sfx = sfx; res = null; endTimer = 0; paused = false; speed = 1; scene = 'battle';
  toast = {s:'Schatzjagd! Tippe auf die Goldsäcke und besiege die Räuber.', t:5};
  startSig(B);
}
// Startsignal: 2 s Countdown mit Fanfare. Solange er läuft, steht der Kampf (keine Münzen, keine KI, kein Einsetzen).
// Im Tutorial (erster Feldzug-Kampf) fällt er weg, damit die Führung nicht gestört wird.
function startSig(b) {
  b.cd = TUT && TUT.i < 3 ? 0 : CD_LEN; b.go = b.cd > 0 ? 0 : 9;
  if (b.cd > 0) sfx('fanfare', {left:b.cd});
}
function cdHold(b) { return !!(b && b.cd > 0); }
// Anzeige: Kriegsbanner mit Schild und gekreuzten Schwertern, darin gross die Sekunden; danach «Zu den Waffen!»
function drawStartSig(c, b, dt) {
  if (b.cd === undefined || b.go === undefined || b.go > 1.1) return;
  const ease = k => 1 - Math.pow(1 - Math.max(0, Math.min(1, k)), 3), cx = W / 2;
  let yo, a = 1;
  if (b.cd > 0) yo = -300 * (1 - ease((CD_LEN - b.cd) / 0.32));
  else { if (!paused || b.pvp) b.go += dt; yo = -340 * ease((b.go - 0.15) / 0.45); a = Math.max(0, 1 - Math.max(0, b.go - 0.7) / 0.4); }
  c.save(); c.globalAlpha = a;
  c.fillStyle = 'rgba(8,4,16,' + (b.cd > 0 ? 0.42 : 0.42 * Math.max(0, 1 - b.go / 0.4)) + ')'; c.fillRect(-EX, -EY, W + 2 * EX, 434 + EY);
  const y0 = 96 + yo, wv = i => Math.sin(T * 2.6 + i) * 4; // Tuch weht leicht
  // Stange mit Spitzen und Kordeln
  line(c, [cx - 100, y0, cx - 70, y0 - 26, cx + 70, y0 - 26, cx + 100, y0], '#c9a227', 2.5);
  line(c, [cx - 128, y0, cx + 128, y0], OL, 14); line(c, [cx - 128, y0, cx + 128, y0], '#5a3a22', 9);
  for (const sx of [-1, 1]) { poly(c, [cx + sx * 128, y0 - 9, cx + sx * 146, y0, cx + sx * 128, y0 + 9]); P(c, '#c9a227', 2.5); }
  // Tuch: dunkles Blutrot mit Schwalbenschwanz und Goldborte
  const bot = y0 + 258;
  poly(c, [cx - 104, y0 + 4, cx + 104, y0 + 4, cx + 104 + wv(0), bot, cx + wv(1), bot - 44, cx - 104 + wv(2), bot]); P(c, b.bonus ? '#6e4a08' : '#5e1414', 4);
  poly(c, [cx - 92, y0 + 14, cx + 92, y0 + 14, cx + 92 + wv(0), bot - 20, cx + wv(1), bot - 60, cx - 92 + wv(2), bot - 20]);
  c.strokeStyle = '#c9a227'; c.lineWidth = 3; c.stroke();
  for (const sx of [-52, 0, 52]) line(c, [cx + sx, y0 + 18, cx + sx + wv(sx) * 0.6, bot - 40], 'rgba(0,0,0,.22)', 10);
  // Gekreuzte Schwerter hinter dem Schild
  const sy = y0 + 122;
  for (const r of [-0.72, 0.72]) {
    c.save(); c.translate(cx, sy); c.rotate(r);
    poly(c, [-6, -92, 0, -106, 6, -92, 6, 58, -6, 58]); P(c, '#b9c2ca', 2.5); line(c, [0, -90, 0, 50], 'rgba(255,255,255,.45)', 2);
    rr(c, -24, 56, 48, 9, 4); P(c, '#c9a227', 2.5); rr(c, -5, 64, 10, 28, 3); P(c, '#4a2f1c', 2.5); circ(c, 0, 96, 7); P(c, '#c9a227', 2.5);
    c.restore();
  }
  // Schild aus dunklem Eisen
  const shY = y0 + 52;
  c.beginPath(); c.moveTo(cx - 62, shY); c.lineTo(cx + 62, shY); c.lineTo(cx + 62, shY + 58);
  c.quadraticCurveTo(cx + 60, shY + 116, cx, shY + 146); c.quadraticCurveTo(cx - 60, shY + 116, cx - 62, shY + 58); c.closePath(); P(c, '#26202e', 4);
  c.beginPath(); c.moveTo(cx - 52, shY + 9); c.lineTo(cx + 52, shY + 9); c.lineTo(cx + 52, shY + 58);
  c.quadraticCurveTo(cx + 50, shY + 106, cx, shY + 132); c.quadraticCurveTo(cx - 50, shY + 106, cx - 52, shY + 58); c.closePath();
  c.strokeStyle = '#c9a227'; c.lineWidth = 3; c.stroke();
  for (const [x, y] of [[-46, 8], [46, 8], [-46, 66], [46, 66]]) { circ(c, cx + x, shY + y, 3.5); P(c, '#c9a227', 1.5); }
  if (b.cd > 0) {
    const n = Math.ceil(b.cd), ph = n - b.cd, pop = 1 + 0.7 * Math.max(0, 1 - ph / 0.2); // jede Sekunde springt die Zahl auf
    c.save(); c.translate(cx, shY + 66); c.scale(pop, pop); txt(c, String(n), 0, 0, 104, '#ffe14d', 'center', '#2a0a0a'); c.restore();
    txt(c, b.bonus ? 'Bonusrunde: Schatzjagd!' : b.pvp ? 'Macht euch bereit!' : 'Haltet euch bereit!', cx, bot + 34, 30, b.bonus ? '#ffe14d' : '#e6d3a8', 'center', '#1a0d08');
  } else {
    const pop = 1 + 0.5 * Math.max(0, 1 - b.go / 0.18);
    c.save(); c.translate(cx, 236); c.scale(pop, pop);
    burst(c, 0, 0, 150, 16, b.bonus ? 'rgba(255,207,51,.55)' : 'rgba(192,57,43,.55)');
    txt(c, b.bonus ? 'Auf zur Schatzjagd!' : 'Zu den Waffen!', 0, 0, b.bonus ? 64 : 76, '#ffe14d', 'center', '#3a0606'); c.restore();
  }
  c.restore();
}

function drawBattleField(c, b) {
  drawSky(c, T);
  if (b.bonus) drawGoldRain(c);
  drawCastle(c, 1, b.S[1].vis, b.pc / b.pcMax, T, b.pshake, b.S[1].turm, b.S[1].cs);
  drawCastle(c, -1, b.S[-1].vis, b.ec / b.ecMax, T + 0.5, b.eshake, b.S[-1].turm, b.S[-1].cs);
  const list = b.units.slice().sort((a, b2) => a.y - b2.y);
  for (const u of list) drawUnit(c, u, u.x, GROUND + u.y, 1);
  for (const u of list) hpBar(c, u, u.x, GROUND + u.y);
  for (const p of b.proj) drawProj(c, p);
  if (b.bonus) for (const l of b.loot) drawSack(c, l);
  for (const f of b.fx) if (!(f.k === 'txt' && f.side < 0)) drawFx(c, f);
}
// Schatzjagd-Look: goldener Schimmer am Himmel und ein leiser Münzregen im Hintergrund
function drawGoldRain(c) {
  const g = c.createLinearGradient(0, -EY, 0, GROUND);
  g.addColorStop(0, 'rgba(255,190,60,.20)'); g.addColorStop(1, 'rgba(255,215,90,.06)');
  c.fillStyle = g; c.fillRect(-EX, -EY, W + 2 * EX, GROUND + EY);
  for (let i = 0; i < 26; i++) {
    const sp = 40 + (i * 37) % 50, x = ((i * 97.3) % (W + 2 * EX)) - EX + Math.sin(T * 0.8 + i) * 12, y = ((T * sp + i * 71) % (GROUND + EY + 40)) - EY - 20;
    c.save(); c.globalAlpha = 0.55; c.translate(x, y); c.scale(Math.max(0.15, Math.abs(Math.cos(T * 3 + i))), 1); coin(c, 0, 0, 5); c.restore();
  }
}
// Goldsack (gold = Schatztruhe, doppelt so viel). Liegt er am Boden, blinkt er kurz bevor er verschwindet.
function drawSack(c, l) {
  const B0 = B, age = l.land && B0 ? B0.t - l.land : 0;
  if (age > 2.5 && Math.floor(age * 8) % 2) return;
  c.save(); c.translate(l.x, l.y); if (!l.land) c.rotate(Math.sin(l.t * 5) * 0.2);
  const s = l.gold ? 1.25 : 1; c.scale(s, s);
  circ(c, 0, -34, 26 + Math.sin(T * 6) * 3); c.fillStyle = 'rgba(255,225,77,.28)'; c.fill(); // Schein, damit man ihn sieht
  if (l.gold) { rr(c, -18, -30, 36, 24, 4); P(c, '#8a5a2e', 2.5); c.beginPath(); c.arc(0, -30, 18, Math.PI, 0); c.closePath(); P(c, '#a8703a', 2.5); rr(c, -4, -34, 8, 10, 2); P(c, '#ffcf33', 2); }
  else {
    c.beginPath(); c.moveTo(-8, -46); c.quadraticCurveTo(-24, -30, -18, -12); c.quadraticCurveTo(0, -2, 18, -12); c.quadraticCurveTo(24, -30, 8, -46); c.closePath(); P(c, '#b58a4a', 2.5);
    line(c, [-9, -44, 9, -44], '#5a3a22', 4); poly(c, [-6, -46, -12, -56, 0, -50, 12, -56, 6, -46]); P(c, '#b58a4a', 2);
    coin(c, 0, -24, 7);
  }
  c.restore();
}

function hpBig(c, x, y, w, r, col, label, right) {
  rr(c, x, y, w, 26, 13); P(c, '#3a2a22', 3);
  rr(c, x + 3, y + 3, Math.max(0, (w - 6) * r), 20, 10); c.fillStyle = col; c.fill();
  rr(c, x + 6, y + 5, Math.max(0, (w - 12) * r), 6, 3); c.fillStyle = 'rgba(255,255,255,.3)'; c.fill();
  txt(c, label, right ? x + w - 12 : x + 12, y + 14, 18, '#fff', right ? 'right' : 'left');
}
function shortName(n) { n = String(n || 'Spieler'); return n.length > 16 ? n.slice(0, 15) + '…' : n; }

function forfeit() {
  if (!B || B.over) return;
  if (B instanceof NetView) { NET.cmd('ff'); B.over = -1; }
  else B.S[1].hp = 0;
}

function sceneBattle(c, dt) {
  const b = B;
  if (b.pvp) {
    netBattleTick(dt);
    if (res) netRematchTick(dt);
    if (B !== b) return; // Revanche gestartet oder Duell abgebrochen
    if (b.cd > 0) { b.cd = Math.max(0, b.cd - dt); if (b instanceof Battle) dt = 0; } // Gastgeber hält den Kampf an, der Gast zeigt nur an
    if (dt > 0) { let s = dt; while (s > 0) { const st = Math.min(s, 1 / 60); b.update(st); s -= st; } }
    if (!b.over && !cdHold(b)) marchTick(b, dt);
  } else if (!paused && !res && !tutHold() && b.cd > 0) b.cd = Math.max(0, b.cd - dt); // Startsignal in echter Zeit, auch bei x2
  else if (!paused && !res && !tutHold()) { let s = dt * speed; while (s > 0) { const st = Math.min(s, 1 / 60); b.update(st); s -= st; } if (!b.over) marchTick(b, dt * speed); }
  else if (res) b.update(dt);
  drawBattleField(c, b);
  if (b.bonus && !res && !paused && !cdHold(b) && !b.over) for (const l of b.loot) btns.push({x:l.x - 40, y:l.y - 80, w:80, h:90, fn:() => b.grab(l.id)}); // Goldsack antippen
  // HUD oben
  hpBig(c, 64, 12, 240, b.pc / b.pcMax, '#4fd35c', 'Deine Burg ' + Math.ceil(b.pc));
  hpBig(c, W - 304, 12, 290, b.ec / b.ecMax, '#ff5a3c', Math.ceil(b.ec) + (b.pvp ? ' ' + shortName(NET.oppName) : b.rk ? ' ' + shortName(b.rk.name) : b.aiLvl ? ' KI-Burg' : b.bonus ? ' Räuberlager' : ' Feindesburg'), true);
  rr(c, 64, 46, 150, 38, 19); P(c, '#5a3a22', 3); coin(c, 86, 65, 12); UIR.coins = {x:64, y:46, w:150, h:38}; txt(c, String(Math.max(0, Math.floor(b.coins))), 106, 66, 26, '#ffe14d', 'left');
  if (b.pvp) {
    txt(c, 'Online-Duell', W / 2, 26, 30, '#fff');
    if (!res) { button(c, W / 2 - 130, 48, 130, 40, 'Aufgeben', '#8a6a4a', forfeit, {size:22}); button(c, W / 2 + 6, 48, 124, 40, 'Gegner', '#7a2fb0', () => { oppView = true; }, {size:22}); }
  } else {
    txt(c, b.bonus ? 'Schatzjagd' : b.rk ? 'Rangliste · ' + LEAGUES[league(save.rk.rp)].n : b.aiLvl ? 'KI-Duell · Stufe ' + b.aiLvl : 'Level ' + b.L + (b.L % 10 === 0 ? ' · Boss' : ''), W / 2, 26, 30, b.bonus ? '#ffe14d' : '#fff');
    if (b.bonus) {
      speed = 1; button(c, W / 2 - 150, 48, 64, 40, 'II', '#8a6a4a', () => { paused = true; }, {size:24});
      rr(c, W / 2 - 78, 48, 228, 40, 20); P(c, '#5a3a22', 3); crown(c, W / 2 - 56, 68, 1); txt(c, String(b.bonusKr()), W / 2 - 38, 69, 24, '#ffe14d', 'left');
      const left = Math.max(0, Math.ceil(BONUS_T - b.t)); txt(c, left + ' s', W / 2 + 128, 69, 22, left <= 10 ? '#ff8a70' : '#fff', 'right');
      rr(c, W / 2 + 14, 62, 60, 12, 6); c.fillStyle = '#3a2a22'; c.fill(); rr(c, W / 2 + 14, 62, 60 * Math.min(1, b.t / BONUS_T), 12, 6); c.fillStyle = '#ffcf33'; c.fill();
    } else if (b.rk) { button(c, W / 2 - 130, 48, 64, 40, 'II', '#8a6a4a', () => { paused = true; }, {size:24}); button(c, W / 2 - 58, 48, 64, 40, 'x' + speed, speed > 1 ? '#e08a2f' : '#8a6a4a', () => { speed = speed > 1 ? 1 : 2; }, {size:24}); button(c, W / 2 + 14, 48, 124, 40, 'Gegner', '#7a2fb0', () => { oppView = true; paused = true; }, {size:22}); }
    else {
    button(c, W / 2 - 74, 48, 64, 40, 'II', '#8a6a4a', () => { paused = true; }, {size:24});
    button(c, W / 2 + 10, 48, 64, 40, 'x' + speed, speed > 1 ? '#e08a2f' : '#8a6a4a', () => { speed = speed > 1 ? 1 : 2; }, {size:24});
    }
  }
  // Kartenleiste unten
  c.fillStyle = '#4a2f1c'; c.fillRect(0, 434, W, H - 434);
  line(c, [0, 434, W, 434], OL, 4);
  for (let x = 0; x < W; x += 48) line(c, [x, 440, x, H], 'rgba(0,0,0,.12)', 2);
  const slots = b.deck.slice(0, DECK); for (const k of ORDER) if (slots.length < DECK && !slots.includes(k) && !b.unlocked(k)) slots.push(k);
  slots.forEach((k, i) => {
    const d = UNITS[k], x = 10 + i * 103, y = 442, w = 96, h = 90, un = b.unlocked(k) && b.deck.includes(k), ok = b.canBuy(k), cost = b.costOf(k);
    rr(c, x, y + 4, w, h, 12); c.fillStyle = OL; c.fill();
    rr(c, x, y, w, h, 12); P(c, un ? (ok ? '#d9c294' : '#b29f7c') : '#7d6a58', 3);
    if (un) {
      c.save(); rr(c, x + 3, y + 3, w - 6, h - 6, 10); c.clip();
      const big = k === 'ritter' || k === 'drache' || k === 'katapult';
      drawUnit(c, {k, side:1, x:0, y:0, anim:T * (ok ? 1 : 0), walk:false, atk:0, hit:0, hp:1, max:1, icon:1}, x + w / 2 - (k === 'drache' ? 8 : 0), y + 66, big ? 0.62 : 0.85);
      c.restore();
      rr(c, x + 8, y + h - 24, w - 16, 20, 10); P(c, '#5a3a22', 2);
      coin(c, x + 22, y + h - 14, 7); txt(c, String(cost), x + 34, y + h - 13, 18, b.coins >= cost ? '#ffe14d' : '#ff8a70', 'left');
      const lv = b.pvp ? 10 : save.ul[k] || 1; // Rangliste: eigene Stufe, Duell: alle Stufe 10
      if (lv > 1 || b.rk) { circ(c, x + w - 14, y + 14, 11); P(c, '#2f7de1', 2.5); txt(c, String(lv), x + w - 14, y + 15, 15, '#fff'); }
      if (b.cool[k] > 0) { const r = b.cool[k] / d.cd; rr(c, x + 3, y + 3, w - 6, (h - 6) * Math.min(1, r), 10); c.fillStyle = 'rgba(30,20,10,.5)'; c.fill(); }
      if (!ok) { rr(c, x + 3, y + 3, w - 6, h - 30, 10); c.fillStyle = 'rgba(60,40,20,.25)'; c.fill(); }
      reg('card_' + k, {x, y, w, h, fn: () => cdHold(b) || b.buy(k)});
      skillBadge(c, b, k, x + 19, y + 19);
    } else {
      rr(c, x + w / 2 - 13, y + 26, 26, 22, 4); P(c, '#c9a227', 2.5);
      c.beginPath(); c.arc(x + w / 2, y + 26, 9, Math.PI, 0); c.strokeStyle = OL; c.lineWidth = 4; c.stroke(); c.strokeStyle = '#c9a227'; c.lineWidth = 2.5; c.stroke();
      txt(c, 'ab Lv ' + d.unlock, x + w / 2, y + 68, 18, '#d9c294');
    }
  });
  // Pfeilhagel
  const ax = 838, ay = 442, aw = 112, ah = 90;
  if (b.abilOn()) {
    const ready = b.abil >= b.abilMax;
    button(c, ax, ay, aw, ah, '', ready ? '#e0442f' : '#8a6a4a', () => cdHold(b) || b.useAbil(), {off:!ready});
    for (let i = 0; i < 3; i++) { c.save(); c.translate(ax + 34 + i * 20, ay + 32); c.rotate(1.1); line(c, [-12, 0, 8, 0], OL, 4); line(c, [-12, 0, 8, 0], '#ffe3a3', 2); poly(c, [8, -4, 15, 0, 8, 4]); P(c, '#dfe7ee', 1.5); c.restore(); }
    txt(c, 'Pfeilhagel', ax + aw / 2, ay + 66, 19, '#fff');
    if (!ready) { rr(c, ax + 10, ay + 78, aw - 20, 7, 3); c.fillStyle = '#3a2a22'; c.fill(); rr(c, ax + 10, ay + 78, (aw - 20) * b.abil / b.abilMax, 7, 3); c.fillStyle = '#ffe14d'; c.fill(); }
  } else {
    rr(c, ax, ay, aw, ah, 14); P(c, '#7d6a58', 3); txt(c, 'Pfeilhagel', ax + aw / 2, ay + 36, 19, '#d9c294'); txt(c, 'ab Lv ' + ABIL_UNLOCK, ax + aw / 2, ay + 64, 18, '#d9c294');
  }
  if (!b.over && !save.seen.sk && b.deck.some(k => b.skillReady(k))) { save.seen.sk = 1; store(); toast = {s:'Spezialfähigkeit bereit! Tippe auf den leuchtenden Knopf oben links auf der Karte.', t:5}; }
  if ((b.aiLvl || b.rk || b instanceof Battle && b.pvp) && b.t > 120 && !b.siegeMsg) { b.siegeMsg = true; toast = {s:'Belagerung! Beide Burgen bröckeln jetzt.', t:3}; }
  if (toast && !tutHold() && !cdHold(b) && (toast.t -= dt) > 0) { panel(c, W / 2 - 320, 100, 640, 54, '#e6d3a8'); txt(c, toast.s, W / 2, 128, toast.s.length > 52 ? 18 : 24, '#2f7de1'); }
  // Ende
  if (b.over && !res) {
    endTimer += dt;
    if (endTimer > 1.3) { res = b.pvp ? settlePvp(save, b.over > 0) : b.rk ? settleRanked(save, b.over > 0, b.rk) : b.aiLvl ? settleAi(save, b.over > 0) : settle(save, b); if (b.pvp) res.note = b.note || ''; store(); if (b.pvp) netEndMatch(); if (res.rk) { res.t0 = T; if (res.li > res.li0) setTimeout(() => sfx('chestrare'), 600); else if (res.nch) setTimeout(() => sfx('chest'), 1500); } if (res.rk) topPush(); if (res.bonusNew) setTimeout(() => sfx('chestrare'), 700); if (res.bonus) setTimeout(() => sfx('chestopen'), 400); }
  }
  if (!res && !oppView) drawStartSig(c, b, dt);
  if (oppView && !res && b.oppLo) { drawOpp(c, b); return; }
  if (res) { oppView = false; drawResult(c); }
  else if (paused && !b.pvp && !tutHold()) drawPause(c);
}

function drawPause(c) {
  c.fillStyle = 'rgba(20,12,6,.55)'; FULL(c);
  panel(c, W / 2 - 200, 120, 400, 290);
  txt(c, 'Pause', W / 2, 170, 52, '#ffe14d');
  button(c, W / 2 - 140, 214, 280, 58, 'Weiter', '#3f8a30', () => { paused = false; });
  button(c, W / 2 - 140, 290, 280, 58, B && B.bonus ? 'Später spielen' : 'Aufgeben', '#c0392b', () => { if (B && B.rk) { paused = false; forfeit(); } else go('map'); });
  button(c, W / 2 - 140, 366, 280, 34, 'Einstellungen', '#8a6a4a', () => openSet(), {size:20});
}

function drawResult(c) {
  c.fillStyle = 'rgba(20,12,6,.55)'; FULL(c);
  panel(c, W / 2 - 250, 60, 500, 420);
  if (res.bonus) { drawResultBonus(c); return; }
  if (res.win) burst(c, W / 2, 112, 120, 14, '#ffe14d');
  txt(c, res.win ? 'Sieg!' : 'Niederlage', W / 2, 112, 66, res.win ? '#3f8a30' : '#c0392b');
  if (res.rk) { drawResultRanked(c); return; }
  if (res.ai) {
    txt(c, res.win ? 'Die KI ist geschlagen! Nächste Stufe: ' + res.lvl : 'Die KI war stärker. Nächste Stufe: ' + res.lvl, W / 2, 190, 24, '#5a3a22', 'center', '#d9c294');
  } else if (res.pvp) {
    txt(c, res.note || (res.win ? 'Du hast ' + shortName(NET.oppName) + ' besiegt!' : shortName(NET.oppName) + ' hat gewonnen.'), W / 2, 190, 24, '#5a3a22', 'center', '#d9c294');
  } else if (res.win) for (let i = 0; i < 3; i++) star(c, W / 2 - 70 + i * 70, 196 - (i === 1 ? 12 : 0), 28, i < res.st ? '#ffd23f' : '#8a7a68');
  else if (res.bonusNew && save.bon) {
    txt(c, 'Bonusrunde freigeschaltet!', W / 2, 182, 30 + Math.sin(T * 5) * 1.5, '#ffcf33', 'center', '#5a3a22');
    small(c, 'Schatzjagd: Sammle ' + BONUS_MIN + '–' + BONUS_MAX + ' Kronen, um deine Krieger zu stärken.', W / 2, 212, '#5a3a22', 'center', 16);
  } else {
    txt(c, 'Bau deine Burg aus und versuch es nochmal!', W / 2, 182, 22, '#5a3a22', 'center', '#d9c294');
    if (!save.bon && res.lzN) small(c, 'Bonusrunde nach ' + BONUS_LOSS + ' Niederlagen in diesem Level: ' + res.lzN + ' / ' + BONUS_LOSS, W / 2, 212, '#5a3a22', 'center', 15);
  }
  crown(c, W / 2 - 60, 252, 1.4); txt(c, '+' + res.kr + ' Kronen', W / 2 - 36, 253, 32, '#ffe14d', 'left');
  let y = 292;
  if (res.newUnit) { txt(c, 'Neuer Krieger: ' + UNITS[res.newUnit].name + '!', W / 2, y, 26, '#2f7de1'); y += 30; if (!save.deck.includes(res.newUnit)) { small(c, 'Dein Deck ist voll: Nimm ihn im Menü «Krieger» ins Deck.', W / 2, y - 6, '#5a3a22'); y += 18; } }
  if (res.newAbil) { txt(c, 'Neu: Pfeilhagel freigeschaltet!', W / 2, y, 26, '#2f7de1'); y += 30; }
  if (res.win && res.L === MAXLV) txt(c, 'Alle 100 Level geschafft!', W / 2, y, 26, '#e0442f');
  if (res.ai) {
    txt(c, 'KI-Rekord: Stufe ' + (save.ai.best || 0) + ' · ' + (save.ai.w || 0) + ' Siege', W / 2, y + 10, 22, '#5a3a22', 'center', '#d9c294');
    button(c, W / 2 - 230, 396, 140, 58, 'Lobby', '#8a6a4a', () => go('online'), {size:24});
    button(c, W / 2 - 75, 396, 150, 58, 'Ausbauen', '#2f7de1', () => go('shop'), {size:24});
    button(c, W / 2 + 90, 396, 140, 58, 'Nächste', '#3f8a30', startAi, {size:24});
    return;
  }
  if (res.pvp) {
    txt(c, 'Duelle: ' + (save.pvpW || 0) + ' Siege, ' + (save.pvpL || 0) + ' Niederlagen', W / 2, y + 2, 22, '#5a3a22', 'center', '#d9c294');
    const rv = NET.mr ? rvOpp() : null, nx = (NET.round || 1) + 1, they = rv === nx, me = NET.rvMe === nx, fr = NET.oppGone ? rvFriend() : null;
    if (NET.oppGone) small(c, NET.oppGone, W / 2, y + 36, '#8f2114', 'center', 16);
    else if (they && !me) txt(c, shortName(NET.oppName) + ' will eine Revanche!', W / 2, y + 36, 22 + Math.sin(T * 6), '#2f7de1', 'center', '#d9c294');
    else if (me) small(c, 'Revanche angefragt. Warte auf ' + shortName(NET.oppName) + ' …', W / 2, y + 36, '#5a3a22', 'center', 16);
    else if (NET.mr) small(c, 'Revanche: gleicher Modus (' + (B && B.dm ? 'mit' : 'ohne') + ' Skillbaum), beide müssen zustimmen. Vorher kannst du dein Deck ändern.', W / 2, y + 36, '#5a3a22', 'center', 13);
    button(c, W / 2 - 230, 396, 140, 58, 'Lobby', '#8a6a4a', () => go('online'), {size:24});
    button(c, W / 2 - 75, 396, 150, 58, 'Deck ändern', '#b8862b', openDeckEd, {size:21, off:me});
    if (fr) button(c, W / 2 + 90, 396, 140, 58, 'Neu fordern', '#c0392b', () => { go('online'); frChallenge(fr); }, {size:20});
    else button(c, W / 2 + 90, 396, 140, 58, they && !me ? 'Annehmen' : me ? 'Warte …' : 'Revanche', they && !me ? '#3f8a30' : '#c0392b', rematchAsk, {size:they && !me ? 24 : 22, off:!NET.mr || !!NET.oppGone || me});
    return;
  }
  const nx = res.win && res.L < MAXLV;
  button(c, W / 2 - 230, 396, 140, 58, 'Karte', '#8a6a4a', () => go('map'), {size:24});
  button(c, W / 2 - 75, 396, 150, 58, 'Ausbauen', '#2f7de1', () => go('shop'), {size:24, id:'res_shop'});
  if (!res.win && save.bon && !TUT) button(c, W / 2 + 90, 396, 140, 58, 'Schatzjagd', '#c9a227', () => startBonus(), {size:22});
  else button(c, W / 2 + 90, 396, 140, 58, nx ? 'Weiter' : 'Nochmal', '#3f8a30', () => startLevel(nx ? res.L + 1 : res.L), {size:24});
}
function drawResultBonus(c) {
  burst(c, W / 2, 108, 84, 14, '#ffcf33');
  txt(c, res.fell ? 'Schatzjagd vorbei' : 'Schatz geborgen!', W / 2, 112, 56, '#c9a227');
  const p = res.parts, rows = [['Grundschatz', p.base], ['Goldsäcke', p.sack], ['Besiegte Räuber', p.kills], ['Räuberlager beschädigt', p.castle]];
  rows.forEach(([n, v], i) => { small(c, n, W / 2 - 150, 184 + i * 26, '#5a3a22', 'left', 18); small(c, '+' + v, W / 2 + 150, 184 + i * 26, '#5a3a22', 'right', 18); });
  crown(c, W / 2 - 70, 300, 1.6); txt(c, '+' + res.kr + ' Kronen', W / 2 - 42, 301, 36, '#ffe14d', 'left');
  small(c, res.kr >= BONUS_MAX ? 'Maximum erreicht!' : 'Höchstens ' + BONUS_MAX + ' Kronen pro Schatzjagd.', W / 2, 340, '#5a3a22', 'center', 15);
  button(c, W / 2 - 230, 396, 140, 58, 'Karte', '#8a6a4a', () => go('map'), {size:24});
  button(c, W / 2 - 75, 396, 150, 58, 'Ausbauen', '#2f7de1', () => go('shop'), {size:24});
  button(c, W / 2 + 90, 396, 140, 58, 'Level ' + res.L, '#3f8a30', () => startLevel(res.L), {size:22});
}

function sceneTitle(c, dt) {
  if (!demo) { demo = new Battle(30, {max:60, up:{mauer:0, schatz:20, kaserne:5, turm:0}, ul:{}}, {demo:true}); }
  demo.update(dt);
  if (Math.random() < dt * 0.9) { const k = ORDER[(Math.random() * 6) | 0]; demo.S[1].coins = 9999; demo.S[1].cool[k] = 0; demo.buy(k); }
  demo.units = demo.units.filter(u => u.side < 0 || u.x < 700);
  drawBattleField(c, demo);
  c.save(); c.translate(W / 2, 118); c.rotate(-0.04);
  burst(c, 0, 0, 180, 16, '#b8862b');
  txt(c, 'CastleRun', 0, -8, 88, '#e0442f');
  txt(c, 'Die Burgen-Schlacht', 0, 54, 28, '#2f7de1');
  c.rotate(0.12); burst(c, 230, -30, 34, 10, '#e0442f'); txt(c, 'II', 230, -28, 34, '#ffe14d');
  c.restore();
  button(c, W / 2 - 316, 262, 304, 66, 'Feldzug', '#3f8a30', () => { page = Math.floor((save.max - 1) / 20); go('map'); }, {size:34});
  button(c, W / 2 + 12, 262, 304, 66, 'Rangliste', '#7a2fb0', () => go('ranked'), {size:34});
  if (save.chests.length) { circ(c, W / 2 + 306, 266, 15); P(c, '#e0442f', 3); txt(c, String(save.chests.length), W / 2 + 306, 267, 18, '#fff'); }
  button(c, W / 2 - 316, 342, 152, 54, 'Fähigkeitsbaum', '#b8862b', () => go('krieger'), {size:20, id:'menu_tree'});
  button(c, W / 2 - 156, 342, 152, 54, 'Ausbauen', '#2f7de1', () => go('shop'), {size:24, id:'menu_shop'});
  button(c, W / 2 + 4, 342, 152, 54, 'Bestenliste', '#1f7a6a', openTop, {size:22});
  button(c, W / 2 + 164, 342, 152, 54, 'Online-Duell', '#c0392b', () => go('online'), {size:21});
  kronenBadge(c, W - 166, 14); goldBadge(c, W - 166, 60);
  button(c, W - 166, 108, 150, 40, 'Tutorial', '#e08a2f', () => tutStart(true), {size:22});
  if (!save.seen.tut && save.max > 2 && !save.seen.tutHint && !(toast2 && toast2.t > 0)) { save.seen.tutHint = 1; store(); toast2 = {s:'Neu: Tippe oben rechts auf «Tutorial» für eine kurze Führung zu Aufwerten und Skillbaum.', t:7}; }
  if (!save.seen.v2) { save.seen.v2 = 1; store(); toast2 = {s:'Neu: Mönch und Berserker, Skillbäume, Spezialfähigkeiten, Rangliste mit Truhen und Skins!', t:7}; }
  if (toast2 && (toast2.t -= dt) > 0) { panel(c, W / 2 - 330, 410, 660, 46, '#e6d3a8'); small(c, toast2.s, W / 2, 433, '#2f7de1', 'center', 15); }
  btns.unshift({x:W / 2 - 200, y:20, w:400, h:200, fn:adminTap});
  if (FB && NET.uid && CFG.admin === NET.uid) button(c, 66, 62, 160, 40, 'Admin', '#1f7a6a', openAdmin, {size:20});
  const ev = cfgEvent();
  if (!(toast2 && toast2.t > 0) && (CFG.msg || ev)) { panel(c, W / 2 - 330, 410, 660, 46, '#ffe9a8'); small(c, CFG.msg ? (CFG.msg + (ev ? ' · ' + ev : '')) : ev, W / 2, 433, '#8f2114', 'center', 15); }
  txt(c, 'Level ' + save.max + ' / ' + MAXLV + ' · ' + LEAGUES[league(save.rk.rp)].n + '-Liga', W / 2, 486, 22, '#fff');
  menuChest(c);
  if (FB) button(c, 66, 14, 160, 40, NET.uid ? 'Mein Konto' : 'Anmelden', NET.uid ? '#3f8a30' : '#c0392b', accMenu, {size:20});
  small(c, FB && NET.uid ? 'Angemeldet als ' + shortName(ACC.user) + (p2pName() !== ACC.user ? ' (Spielername ' + shortName(p2pName()) + ')' : '') + (NET.cloud === 'ok' ? ' · Fortschritt im Konto gespeichert' : NET.cloud === 'fehler' ? ' · Konto nicht erreichbar' : ' · Konto wird geladen …') : NET.p2p ? 'Spieler: ' + p2pName() + ' · Ohne Konto: Spielstand nur auf diesem Gerät' : NET.uid ? 'Angemeldet als ' + shortName(NET.me) + (NET.cloud === 'ok' ? ' · Fortschritt im Konto gespeichert' : ' · Konto wird geladen …') : 'Nicht angemeldet · Fortschritt nur auf diesem Gerät', W / 2, 514);
}

function sceneMap(c) {
  drawSky(c, T);
  c.fillStyle = 'rgba(42,26,18,.35)'; FULL(c);
  txt(c, 'Feldzug', W / 2, 40, 48, '#ffe14d');
  kronenBadge(c, W - 166, 14);
  const pages = Math.ceil(MAXLV / 20);
  for (let i = 0; i < 20; i++) {
    const L = page * 20 + i + 1, col = i % 5, row = (i / 5) | 0, x = 150 + col * 140, y = 84 + row * 92;
    const open = L <= save.max, boss = L % 10 === 0, st = save.stars[L] || 0;
    c.save(); c.translate(x, y);
    c.beginPath(); c.moveTo(-44, 0); c.lineTo(44, 0); c.lineTo(44, 34); c.quadraticCurveTo(40, 58, 0, 72); c.quadraticCurveTo(-40, 58, -44, 34); c.closePath();
    P(c, !open ? '#7d6a58' : boss ? '#8f2114' : L === save.max ? '#3f8a30' : '#2f7de1', 3.5);
    if (boss && open) crown(c, 0, -2, 1);
    txt(c, open ? String(L) : '?', 0, 30, 32, open ? '#fff' : '#b29f7c');
    if (open && st) for (let s = 0; s < 3; s++) star(c, -22 + s * 22, 58 - (s === 1 ? 3 : 0), 9, s < st ? '#ffd23f' : '#8a7a68');
    c.restore();
    if (open) btns.push({x:x - 46, y:y - 4, w:92, h:80, fn:() => startLevel(L)});
  }
  if (page > 0) button(c, 20, 220, 64, 80, '<', '#8a6a4a', () => page--, {size:40});
  if (page < pages - 1) button(c, W - 84, 220, 64, 80, '>', '#8a6a4a', () => page++, {size:40});
  if (save.bon) { button(c, W / 2 - 150, 460, 300, 56, 'Schatzjagd (Level ' + save.bon + ')', '#c9a227', () => startBonus(), {size:22}); crown(c, W / 2 + 134, 462, 1.1); }
  else txt(c, 'Seite ' + (page + 1) + ' / ' + pages, W / 2, 470, 22, '#fff');
  button(c, 20, 460, 150, 56, 'Zurück', '#8a6a4a', () => go('title'), {size:24});
  button(c, W - 230, 460, 210, 56, 'Ausbauen', '#2f7de1', () => go('shop'), {size:24, id:'map_shop'});
}

const UPG_INFO = {
  mauer:   {d:'Mehr Leben für deine Burg', st:[['Burg-Leben', l => String(Math.round(800 * (1 + 0.2 * l)))]]},
  schatz:  {d:'Mehr Münzen in jedem Kampf', st:[['Startmünzen', l => String(40 + 15 * l)], ['Münzen pro Sek.', l => (5 + 0.6 * l).toFixed(1)]]},
  kaserne: {d:'Alle Kämpfer werden stärker', st:[['Kampfkraft', l => Math.round((1 + 0.07 * l) * 100) + ' %']]},
  turm:    {d:'Schützen schiessen von der Burg', st:[['Pfeilschaden', l => l ? String(Math.round(9 * (1 + 0.35 * l))) : '–']]}
};
function upgIcon(c, k, x, y) {
  c.save(); c.translate(x, y);
  if (k === 'mauer') { rr(c, -34, -14, 68, 34, 2); P(c, '#8e8798'); bricks(c, -34, -14, 68, 34); merlons(c, -36, -13, 72, '#8e8798'); }
  else if (k === 'schatz') { rr(c, -30, -6, 60, 30, 4); P(c, '#8a5a2e'); c.beginPath(); c.arc(0, -6, 30, Math.PI, 0); c.closePath(); P(c, '#a8703a'); rr(c, -6, -10, 12, 14, 2); P(c, '#ffcf33', 2.5); coin(c, -22, 24, 9); coin(c, 26, 22, 9); }
  else if (k === 'kaserne') { for (const s of [-1, 1]) { c.save(); c.translate(s * 16, 22); c.rotate(-s * 0.7); c.scale(1.5, 1.5); sword(32)(c); c.restore(); } c.beginPath(); c.moveTo(-14, 0); c.lineTo(14, 0); c.lineTo(14, 12); c.quadraticCurveTo(10, 24, 0, 30); c.quadraticCurveTo(-10, 24, -14, 12); c.closePath(); P(c, '#2f7de1', 2.5); }
  else { c.translate(0, 14); c.scale(0.75, 0.75); tower(c, -18, 36, -6, 30, '#2f7de1', T, 0, '#2f7de1'); }
  c.restore();
}
let shopTab = 'burg';
// Fortschrittsbalken für Stufen (Text liegt im Balken)
function lvBar(c, x, y, w, h, l, mx, col) {
  rr(c, x, y, w, h, h / 2); P(c, '#4a3322', 2.5);
  const f = Math.max(0, Math.min(1, l / mx));
  if (f > 0) { rr(c, x + 2, y + 2, Math.max(h - 4, (w - 4) * f), h - 4, (h - 4) / 2); c.fillStyle = col; c.fill(); }
  txt(c, l >= mx ? 'Stufe ' + l + ' · Max' : 'Stufe ' + l + ' / ' + mx, x + w / 2, y + h / 2 + 1, h - 3, '#fff');
}
function arrowR(c, x, y, s) {
  c.save(); c.translate(x, y); c.scale(s, s);
  poly(c, [-7, -3, 1, -3, 1, -8, 9, 0, 1, 8, 1, 3, -7, 3]); P(c, '#3f8a30', 2.5); c.restore();
}
function heartIco(c, x, y, s) {
  c.save(); c.translate(x, y); c.scale(s, s); c.beginPath(); c.moveTo(0, 6);
  c.bezierCurveTo(-10, -1, -7, -9, 0, -4); c.bezierCurveTo(7, -9, 10, -1, 0, 6); P(c, '#d33b2c', 2); c.restore();
}
function swordIco(c, x, y, s) { c.save(); c.translate(x, y + 7 * s); c.rotate(0.6); c.scale(s * 0.9, s * 0.9); sword(16)(c); c.restore(); }
// Kaufen-Knopf mit Krone und Preis; zeigt «Max» oder fehlende Kronen
function buyBtn(c, x, y, w, h, mx, cost, fn, sz, id) {
  sz = sz || 22;
  if (mx) { rr(c, x, y + 4, w, h, 14); c.fillStyle = OL; c.fill(); rr(c, x, y, w, h, 14); P(c, '#b8860b', 3.5); star(c, x + w / 2 - 34, y + h / 2, 10, '#ffe14d'); txt(c, 'Max', x + w / 2 + 8, y + h / 2 + 1, sz, '#fff'); return; }
  const can = save.kronen >= cost, dy = button(c, x, y, w, h, '', '#3f8a30', fn, {off:!can, id});
  c.font = sz + 'px ' + FONT; const lab = w >= 150 ? 'Ausbauen' : 'Stufe +1', tw = c.measureText(lab).width, nw = c.measureText(String(cost)).width;
  const tot = tw + 14 + 22 + 4 + nw, x0 = x + (w - tot) / 2, cy = y + h / 2 + dy + 1;
  txt(c, lab, x0, cy, sz, '#fff', 'left');
  crown(c, x0 + tw + 14 + 11, cy - 1, 0.85);
  txt(c, String(cost), x0 + tw + 14 + 26, cy, sz, can ? '#fff' : '#ffb3a8', 'left');
}
function shopHint(c, s) {
  rr(c, 186, 476, W - 386, 44, 12); c.fillStyle = 'rgba(42,26,18,.75)'; c.fill();
  small(c, s, W / 2, 498, '#e6d3a8', 'center', 13);
}
function sceneShop(c) {
  drawSky(c, T);
  c.fillStyle = 'rgba(18,13,34,.55)'; FULL(c);
  txt(c, 'Ausbauen', W / 2, 36, 44, '#ffe14d');
  kronenBadge(c, W - 166, 14);
  button(c, 66, 12, 120, 44, 'Burg', shopTab === 'burg' ? '#c0392b' : '#5a4636', () => { shopTab = 'burg'; }, {size:24});
  button(c, 196, 12, 140, 44, 'Kämpfer', shopTab === 'unit' ? '#c0392b' : '#5a4636', () => { shopTab = 'unit'; }, {size:24, id:'tab_unit'});
  if (shopTab === 'burg') shopBurg(c); else shopUnits(c);
  button(c, 20, 470, 150, 56, 'Zurück', '#8a6a4a', () => go('title'), {size:24, id:'shop_back'});
  button(c, W - 200, 470, 180, 56, 'Zum Feldzug', '#3f8a30', () => { page = Math.floor((save.max - 1) / 20); go('map'); }, {size:24});
}
function shopBurg(c) {
  UPG_KEYS.forEach((k, i) => {
    const x = 26 + i * 232, y = 70, w = 212, h = 390, l = save.up[k], mx = l >= UPG[k].max, cost = upgCost(k, l), I = UPG_INFO[k];
    panel(c, x, y, w, h);
    // Kopf: Name auf dunklem Band, Symbol im Medaillon
    rr(c, x + 10, y + 10, w - 20, 34, 10); P(c, '#5a3a22', 2.5);
    txt(c, UPG[k].name, x + w / 2, y + 28, 24, '#ffe14d');
    circ(c, x + w / 2, y + 92, 42); P(c, '#3a2a3e', 3);
    c.save(); circ(c, x + w / 2, y + 92, 40); c.clip(); upgIcon(c, k, x + w / 2, y + 86); c.restore();
    small(c, I.d, x + w / 2, y + 150, '#5a3a22', 'center', 13);
    lvBar(c, x + 16, y + 166, w - 32, 22, l, UPG[k].max, '#2f7de1');
    // Wirkung: jetzt → nächste Stufe
    const bx = x + 12, by = y + 200, bw = w - 24, bh = 112;
    rr(c, bx, by, bw, bh, 12); c.fillStyle = 'rgba(90,58,34,.14)'; c.fill();
    const cx = mx ? bx + bw / 2 : bx + bw * 0.25;
    small(c, mx ? 'ENDSTUFE ERREICHT' : 'JETZT', cx, by + 14, '#8a6a4a', 'center', 11);
    small(c, mx ? '' : 'DANACH', bx + bw * 0.75, by + 14, '#3f8a30', 'center', 11);
    const rows = I.st, rh = rows.length > 1 ? 50 : 70;
    rows.forEach(([lab, v], j) => {
      const ry = by + 28 + j * rh + (rows.length > 1 ? 0 : 6);
      small(c, lab, bx + bw / 2, ry + 6, '#5a3a22', 'center', 13);
      txt(c, v(l), cx, ry + 28, 22, '#fff', 'center', OL);
      if (!mx) { arrowR(c, bx + bw / 2, ry + 28, 1.3); txt(c, v(l + 1), bx + bw * 0.75, ry + 28, 22, '#8ff07a', 'center', OL); }
    });
    buyBtn(c, x + 14, y + 334, w - 28, 44, mx, cost, () => { save.kronen -= cost; save.up[k]++; store(); sfx('buy'); });
    if (!mx && save.kronen < cost) small(c, 'Noch ' + (cost - save.kronen) + ' Kronen nötig', x + w / 2, y + 323, '#8f2114', 'center', 11);
  });
  shopHint(c, 'Gilt im Feldzug und gegen die KI. Im Duell sind beide Burgen gleich stark.');
}
function shopUnits(c) {
  const pm = 1 + 0.07 * save.up.kaserne;
  ORDER.forEach((k, i) => {
    const x = 14 + (i % 5) * 188, y = 66 + ((i / 5) | 0) * 202, w = 178, h = 192, d = UNITS[k];
    const un = d.unlock <= save.max, l = save.ul[k] || 1, mx = l >= UMAX, cost = unitCost(k, l);
    panel(c, x, y, w, h, un ? '#d9c294' : '#a8977a');
    rr(c, x + 8, y + 8, w - 16, 28, 9); P(c, un ? '#5a3a22' : '#5c5046', 2.5);
    txt(c, d.name, x + w / 2, y + 23, d.name.length > 12 ? 17 : 21, un ? '#ffe14d' : '#c9bca4');
    const big = k === 'ritter' || k === 'drache' || k === 'katapult';
    if (!un) {
      c.globalAlpha = 0.3;
      drawUnit(c, {k, side:1, x:0, y:0, anim:0, walk:false, atk:0, hit:0, hp:1, max:1, icon:1, skin:save.skin[k]}, x + w / 2 - 6, y + 130, big ? 0.6 : 0.95);
      c.globalAlpha = 1;
      // Schloss
      c.beginPath(); c.arc(x + w / 2, y + 86, 11, Math.PI, 0); c.lineWidth = 6; c.strokeStyle = OL; c.stroke();
      c.beginPath(); c.arc(x + w / 2, y + 86, 11, Math.PI, 0); c.lineWidth = 3; c.strokeStyle = '#b8ab98'; c.stroke();
      rr(c, x + w / 2 - 18, y + 84, 36, 28, 6); P(c, '#d4a42a', 3); circ(c, x + w / 2, y + 96, 4); c.fillStyle = OL; c.fill();
      txt(c, 'ab Level ' + d.unlock, x + w / 2, y + 164, 20, '#fff');
      return;
    }
    lvBar(c, x + 10, y + 42, w - 20, 18, l, UMAX, '#2f7de1');
    rr(c, x + 8, y + 66, 64, 72, 10); c.fillStyle = 'rgba(58,42,62,.25)'; c.fill();
    drawUnit(c, {k, side:1, x:0, y:0, anim:T, walk:true, atk:0, hit:0, hp:1, max:1, icon:1, skin:save.skin[k]}, x + 36, y + 128, big ? 0.5 : 0.72);
    const hp = v => Math.round(d.hp * pm * unitMul(v)), dm = v => Math.round(d.dmg * pm * unitMul(v));
    const stat = (ico, a, b, ry) => {
      ico(c, x + 86, ry, 1);
      txt(c, String(a), x + 98, ry + 1, 18, '#fff', 'left');
      if (!mx) { c.font = '18px ' + FONT; const aw = c.measureText(String(a)).width; arrowR(c, x + 110 + aw, ry + 1, 0.75); txt(c, String(b), x + 119 + aw, ry + 1, 18, '#8ff07a', 'left'); }
    };
    stat(heartIco, hp(l), hp(l + 1), y + 80);
    stat(swordIco, dm(l), dm(l + 1), y + 104);
    const sp = spFor(l), sp1 = !mx && spFor(l + 1) > sp;
    rr(c, x + 78, y + 118, w - 86, 18, 9); c.fillStyle = sp1 ? '#7a2fb0' : 'rgba(122,47,176,.35)'; c.fill();
    small(c, sp + ' Skillpunkte' + (sp1 ? ' › ' + (sp + 1) : ''), x + 78 + (w - 86) / 2, y + 128, '#fff', 'center', 11);
    buyBtn(c, x + 10, y + 144, w - 20, 38, mx, cost, () => { save.kronen -= cost; save.ul[k] = l + 1; store(); sfx('buy'); }, 19, 'up_' + k);
  });
  shopHint(c, 'Kaserne-Bonus (+' + Math.round(save.up.kaserne * 7) + ' %) ist eingerechnet. Skills, Skins und Deck: Menü «Fähigkeitsbaum».');
}

// ---------- Online: Konto und Duelle ----------
const NET = {user:null, db:null, room:null, uid:null, me:'', key:null, cloud:'', names:{}, peers:[], myPeer:null,
  chal:null, acc:null, match:null, mr:null, role:null, oppPeer:null, oppName:'', mpeers:[], seq:0, cmds:[], ack:0,
  push:0, waitT:0, lastSnap:0, lastOpp:0, lastSt:null, msg:'', ready:false};

async function netInit() {
  if (!(window.claude && typeof window.claude.use === 'function')) { NET.p2p = typeof window.Peer === 'function'; NET.ready = true; const inv = /^#duell-/.test(location.hash || ''); if (NET.p2p) p2pBoot(); accInit(inv); return; }
  const get = n => window.claude.use(n).catch(() => null);
  const [user, db, room] = await Promise.all([get('user'), get('db'), get('room')]);
  NET.user = user; NET.db = db; NET.room = room; NET.ready = true;
  if (user) {
    try { NET.uid = await user.id(); } catch (e) {}
    try { const me = await user.me(); NET.me = (me && me.name) || ''; } catch (e) {}
  }
  if (db && NET.uid) cloudLoad();
  if (room) {
    room.onPeers(ch => {
      NET.peers = ch.peers;
      const m = ch.peers.find(p => p.sameTab); if (m) NET.myPeer = m.peer;
      resolveNames(ch.peers);
      lobbyCheck();
    }, () => { NET.room = null; });
    lobbyPresence();
  }
}
function resolveNames(peers) {
  if (!NET.user) return;
  const ids = peers.map(p => p.by).filter(id => id && !(id in NET.names));
  if (!ids.length) return;
  ids.forEach(id => NET.names[id] = '');
  NET.user.profiles(ids).then(ps => { for (const id of ids) NET.names[id] = (ps && ps[id] && ps[id].name) || 'Spieler'; }).catch(() => {});
}
function peerName(p) { return (p && p.by && NET.names[p.by]) || 'Spieler'; }
const V2KEYS = ['deck', 'ddk', 'tr', 'skin', 'sk', 'gold', 'chests', 'rk', 'seen', 'pity', 'csk', 'cs', 'tis', 'ti', 'cb', 'lg'];
function v2Score(o) { if (!o) return -1; let n = (o.gold || 0) + ((o.rk && (o.rk.w + o.rk.l)) || 0) * 50 + ((o.chests && o.chests.length) || 0) * 40 + ((o.csk && o.csk.length) || 0) * 400 + ((o.tis && o.tis.length) || 0) * 300; for (const k in (o.sk || {})) n += (o.sk[k] || []).length * 60; return n; }
async function cloudLoad() {
  const key = KEY + '_' + NET.uid, local2 = loadSave(key), local = local2 || loadSave(KEY_V1 + '_' + NET.uid);
  let snap;
  const getDoc = async () => {
    if (NET.fb) return fbGet();
    const a = await NET.db.doc('data/users/' + NET.uid + '/save2').get();
    if (a.exists) return {exists:true, s2:a.data().s};
    if (!a.exists && a.metadata && a.metadata.fromCache) return a;
    const b = await NET.db.doc('data/users/' + NET.uid + '/save').get();
    return b.exists ? {exists:true, s:b.data().s} : b;
  };
  try { snap = await Promise.race([getDoc(), new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), 10000))]); }
  catch (e) { NET.cloud = 'fehler'; return; }
  if (!snap.exists && snap.metadata && snap.metadata.fromCache) { NET.cloud = 'fehler'; return; }
  let remote = null, remote2 = null;
  if (snap.exists) { try { remote2 = snap.s2 ? fixSave(JSON.parse(snap.s2)) : null; remote = remote2 || (snap.s ? fixSave(JSON.parse(snap.s)) : null); } catch (e) {} }
  let best = remote || local || save;
  if (local && remote && progressScore(local) > progressScore(remote)) best = local;
  if (!remote && !local && progressScore(save) < progressScore(best)) best = save;
  const snd = save.snd, mergeUid = k => { const m = {}; for (const o of [remote, local, best]) for (const f of ((o && o[k]) || [])) if (f && f.uid) m[f.uid] = f; return Object.values(m); };
  const fr = mergeUid('fr'), frq = mergeUid('frq').filter(q => !fr.some(f => f.uid === q.uid));
  let v2 = null; for (const o of [remote2, local2, save.rk && (save.rk.w + save.rk.l) ? save : null]) if (o && v2Score(o) > v2Score(v2)) v2 = o;
  const merged = Object.assign({}, best); if (v2) for (const k of V2KEYS) merged[k] = v2[k];
  save = fixSave(merged); save.snd = snd; save.fr = fr; save.frq = frq; NET.key = key; NET.cloud = 'ok';
  try { localStorage.setItem(key, JSON.stringify(save)); } catch (e) {}
  if (!remote2 || progressScore(save) > progressScore(remote2) || v2Score(save) > v2Score(remote2)) cloudSave();
}
let cloudBusy = false, cloudDirty = false;
function cloudSave() {
  if (!(NET.db || NET.fb) || !NET.uid || NET.cloud !== 'ok') return;
  cloudDirty = true; if (cloudBusy) return; cloudBusy = true;
  setTimeout(async () => {
    while (cloudDirty) {
      cloudDirty = false;
      try { if (NET.fb) await fbPut(); else await NET.db.doc('data/users/' + NET.uid + '/save2').set({s:JSON.stringify(save), at:Date.now()}); } catch (e) { NET.cloud = 'ok'; }
    }
    cloudBusy = false;
  }, 1200);
}
function lobbyPresence() {
  if (!NET.room) return;
  NET.room.presence({app:'cr', lv:save.max, w:save.pvpW || 0, chal:NET.chal, acc:NET.acc, busy:!!NET.match}).catch(() => {});
}
function san(s) { return String(s || '').toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 40) || 'x'; }
function lobbyPeers() { return NET.peers.filter(p => !p.isMe && p.kind === 'viewer' && p.presence && p.presence.app === 'cr'); }
function challenge(p) { NET.chal = p.peer; NET.acc = null; NET.msg = 'Herausforderung an ' + peerName(p) + ' gesendet …'; lobbyPresence(); }
function accept(p) { NET.acc = p.peer; NET.chal = null; lobbyPresence(); startMatch('g', p); }
function lobbyCheck() {
  if (!NET.chal || NET.match) return;
  const t = NET.peers.find(p => p.peer === NET.chal);
  if (t && t.presence && t.presence.acc === NET.myPeer) startMatch('h', t);
}
async function startMatch(role, p) {
  if (NET.match) return;
  NET.role = role; NET.oppPeer = p.peer; NET.oppName = peerName(p);
  NET.match = 'm-' + san(role === 'h' ? NET.myPeer : p.peer);
  NET.seq = 0; NET.cmds = []; NET.ack = 0; NET.rPt = 0; NET.lastSt = null; NET.waitT = 0; NET.msg = ''; rvReset();
  lobbyPresence(); scene = 'netwait';
  try {
    NET.mr = await NET.room.join(NET.match);
    NET.mr.onPeers(ch => { NET.mpeers = ch.peers; }, () => {});
    NET.mr.presence({role, lo:loadout(save), st:null, cmd:[]}).catch(() => {});
  } catch (e) { netAbort('Verbindung fehlgeschlagen.'); }
}
function duelToast(dm, host) { toast = {s:'Duell ' + (dm ? 'mit' : 'ohne') + ' Skillbaum' + (host ? '' : ' (vom Gastgeber gewählt)') + '. Beide gleich stark.', t:3.5}; }
function netAbort(msg) { netLeaveMatch(); NET.msg = msg; B = null; res = null; scene = 'online'; }
function netLeaveMatch() {
  const mr = NET.mr, bye = !!(mr && res && res.pvp && !NET.oppGone), peer = bye && NET.p2p ? NET.peer : null;
  if (mr) {
    if (bye) { // Ergebnis-Bildschirm verlassen: dem Gegner sagen, dass keine Revanche kommt, dann trennen
      mr.presence({rv:-1}).catch(() => {});
      setTimeout(() => { mr.leave().catch(() => {}); if (peer) { try { peer.destroy(); } catch (e) {} } }, 1500);
    } else mr.leave().catch(() => {});
  }
  if (peer) NET.peer = null;
  NET.mr = null; NET.match = null; NET.chal = null; NET.acc = null; NET.mpeers = []; if (NET.p2p) p2pReset(); lobbyPresence();
}
// ---- Revanche: Die Verbindung bleibt nach dem Duell offen. Beide tippen auf «Revanche», dann startet die nächste Runde im gleichen Modus. ----
function rvReset() { NET.round = 1; NET.rvMe = 0; NET.rvSeen = 0; NET.oppGone = ''; NET.endAt = 0; NET.goneT = 0; }
function netEndMatch() { NET.endAt = performance.now(); NET.goneT = 0; }
function netQuiet() { if (NET.mr) NET.mr.leave().catch(() => {}); NET.mr = null; NET.match = null; NET.mpeers = []; if (NET.p2p) p2pReset(); lobbyPresence(); }
function rvOpp() { const o = oppInMatch(); return o ? (+o.presence.rv || 0) : null; }
function rematchAsk() {
  if (!NET.mr || NET.oppGone || NET.rvMe > NET.round) return;
  NET.rvMe = NET.round + 1; NET.mr.presence({rv:NET.rvMe}).catch(() => {}); sfx('coin');
}
function rvFriend() { const uid = NET.oppUid || (NET.dTarget && NET.dTarget.uid); return FB && NET.uid && uid ? (save.fr || []).find(f => f.uid === uid) : null; }
function netRematchTick(dt) {
  if (!NET.mr || NET.oppGone || !res || !res.pvp) return;
  const now = performance.now(), o = oppInMatch(), rv = o ? (+o.presence.rv || 0) : 0;
  NET.goneT = o ? 0 : (NET.goneT || 0) + dt;
  if (rv < 0 || NET.goneT > 5) { NET.oppGone = shortName(NET.oppName) + ' hat das Duell verlassen.'; netQuiet(); return; }
  if (NET.endAt && now - NET.endAt > 120000) { NET.oppGone = 'Keine Revanche: Die Zeit ist abgelaufen.'; netLeaveMatch(); return; }
  if (rv === NET.round + 1 && NET.rvSeen !== rv) { NET.rvSeen = rv; if (NET.rvMe !== rv) sfx('boss'); }
  if (NET.rvMe !== NET.round + 1 || rv !== NET.round + 1) return;
  if (NET.role === 'h') { // Gastgeber startet die neue Runde, gleicher Modus wie vorher
    const lag = B.lag || 0.2, dm = B.dm;
    if (!o.presence.lo) return;
    NET.round++;
    B = new Battle(30, save, {pvp:o.presence.lo, tree:!!dm}); B.sfx = sfx; B.lag = lag; startSig(B);
    NET.lastOpp = now; NET.push = 0;
  } else { // Gast wartet auf den ersten Spielstand der neuen Runde
    const st = o.presence.st;
    if (!st || (+st.rd || 1) !== NET.round + 1 || !o.presence.lo) return;
    NET.round++; NET.cmds = [];
    B = new NetView(loadout(save), o.presence.lo);
    NET.lastSnap = now; B.apply(st); NET.lastSt = st; NET.rPt = +st.pt || 0;
  }
  res = null; endTimer = 0; NET.endAt = 0; oppView = false;
  toast = {s:'Revanche! Runde ' + NET.round + ', wieder ' + (B.dm ? 'mit' : 'ohne') + ' Skillbaum.', t:3};
}
function oppInMatch() { if (NET.p2p) return NET.mr && NET.mr.theirs ? {isMe:false, presence:NET.mr.theirs} : null; return NET.mpeers.find(p => !p.isMe && p.presence && p.presence.role === (NET.role === 'h' ? 'g' : 'h')); }
NET.cmd = a => {
  NET.seq++; NET.cmds.push([NET.seq, a]); if (NET.cmds.length > 10) NET.cmds.shift();
  const pe = NET.role === 'g' && NET.rPt ? [NET.rPt, Math.round(performance.now() - NET.lastSnap)] : null; // für die Messung der Verzögerung beim Gastgeber
  if (NET.mr) NET.mr.presence(pe ? {cmd:NET.cmds, pe} : {cmd:NET.cmds}).catch(() => {});
};

function sceneNetWait(c, dt) {
  drawSky(c, T);
  c.fillStyle = 'rgba(20,12,6,.45)'; FULL(c);
  panel(c, W / 2 - 260, 140, 520, 240);
  txt(c, 'Duell startet', W / 2, 190, 44, '#ffe14d');
  small(c, 'Verbinde mit ' + shortName(NET.oppName) + ' …', W / 2, 250, '#5a3a22');
  button(c, W / 2 - 100, 300, 200, 54, 'Abbrechen', '#8a6a4a', () => netAbort(''), {size:24});
  NET.waitT += dt;
  if (NET.p2p && NET.mr && (NET.resend = (NET.resend || 0) - dt) <= 0) { NET.resend = 1; NET.mr.presence(NET.mr.mine); }
  if (NET.waitT > 25) { netAbort('Keine Verbindung zu ' + shortName(NET.oppName) + '.'); return; }
  const o = oppInMatch();
  if (!o) return;
  if (o.presence.lo && o.presence.lo.v !== VERSION) { netAbort(shortName(NET.oppName) + ' spielt noch die alte CastleRun-Version. Für Duelle braucht ihr beide Version 2.'); return; }
  if (o.presence.lo && o.presence.lo.dv !== DUEL_V) { netAbort('Ihr habt verschiedene Duell-Regeln. Ladet beide die Seite neu und versucht es nochmal.'); return; }
  if (NET.role === 'h' && o.presence.lo) {
    B = new Battle(30, save, {pvp:o.presence.lo, tree:!!save.dtree}); B.sfx = sfx; duelToast(B.dm, true); res = null; endTimer = 0; scene = 'battle'; startSig(B);
    B.lag = NET.mr && NET.mr.relay ? 0.8 : 0.2; NET.peKey = ''; // Startwert, wird mit jedem Befehl des Gastes nachgemessen
    NET.lastOpp = performance.now(); NET.push = 0;
  } else if (NET.role === 'g' && o.presence.lo && o.presence.st) {
    B = new NetView(loadout(save), o.presence.lo); duelToast(B.dm, false); res = null; endTimer = 0; scene = 'battle';
    NET.lastSnap = performance.now(); B.apply(o.presence.st); NET.lastSt = o.presence.st; NET.rPt = +o.presence.st.pt || 0;
  }
}

function netBattleTick(dt) {
  const now = performance.now(), o = oppInMatch();
  if (o) NET.lastOpp = now;
  if (NET.role === 'h') {
    if (o && Array.isArray(o.presence.cmd) && !cdHold(B)) { // während des Startsignals bleiben Befehle liegen
      for (const cm of o.presence.cmd) {
        if (!Array.isArray(cm) || typeof cm[0] !== 'number' || cm[0] <= NET.ack) continue;
        NET.ack = cm[0];
        const pe = o.presence.pe; // Wie lange brauchte der Gast vom Sehen bis zur Ankunft seines Befehls?
        if (Array.isArray(pe) && pe.join() !== NET.peKey) {
          NET.peKey = pe.join();
          const l = (now - (+pe[0] || 0) - (+pe[1] || 0)) / 1000 + (NET.mr.relay ? 0.45 : 0.12) / 2;
          if (l >= 0 && l < 5) B.lag = Math.max(0.05, Math.min(1.5, B.lag * 0.7 + l * 0.3));
        }
        const a = String(cm[1] || '');
        if (a === 'a') B.useAbil(-1);
        else if (a === 'ff') { if (!B.over) { B.S[-1].hp = 0; B.note = shortName(NET.oppName) + ' hat aufgegeben.'; } }
        else if (a[0] === 'k') { const k = ORDER[parseInt(a.slice(1), 10)]; if (k) B.buy(k, -1); }
        else if (a[0] === 's') { const k = ORDER[parseInt(a.slice(1), 10)]; if (k) B.useSkill(k, -1); }
      }
    }
    if (!B.over && now - NET.lastOpp > 8000) { // Abbruch: gewertet nach Burg-Leben, nicht automatisch für den Gastgeber
      if (B.pc / B.pcMax > B.ec / B.ecMax) B.S[-1].hp = 0; else B.S[1].hp = 0;
      B.note = 'Verbindung zu ' + shortName(NET.oppName) + ' verloren. Gewertet nach Burg-Leben.';
    }
    if ((NET.push -= dt) <= 0 && NET.mr) {
      NET.push = NET.mr.relay ? 0.45 : 0.12;
      const st = B.snapshot(); st.ak = NET.ack; st.pt = Math.round(now); st.rd = NET.round || 1; if (B.cd > 0) st.cd = Math.round(B.cd * 100);
      while (JSON.stringify(st).length > 3500 && st.u.length) { st.u.pop(); st.p.pop(); }
      NET.mr.presence({st}).catch(() => {});
    }
  } else {
    if (o && o.presence.st && o.presence.st !== NET.lastSt && (+o.presence.st.rd || 1) === (NET.round || 1)) { NET.lastSt = o.presence.st; B.apply(o.presence.st); NET.lastSnap = now; NET.rPt = +o.presence.st.pt || 0; }
    if (!B.over && now - NET.lastSnap > 8000) { B.over = B.pc / B.pcMax > B.ec / B.ecMax ? 1 : -1; B.note = 'Verbindung zu ' + shortName(NET.oppName) + ' verloren. Gewertet nach Burg-Leben.'; }
  }
}

// Ansicht für den Gast: zeigt den Zustand des Gastgebers gespiegelt
class NetView {
  constructor(myLo, oppLo) {
    this.pvp = true; this.L = 30; this.units = []; this.proj = []; this.fx = []; this.map = new Map(); this.seen = new Set();
    this.dm = oppLo && oppLo.dm ? 1 : 0; // Modus wählt der Gastgeber
    const a = sideFrom(duelLo(myLo, this.dm)), b = sideFrom(duelLo(oppLo, this.dm));
    this.S = {};
    this.S[1] = {cs:a.cs, vis:a.vis, turm:a.turm, max:a.max, coins:0, cool:{}, sk:{}, abil:0, hp:a.hp, hpMax:a.hpMax, shake:0, deck:a.deck, mod:a.mod};
    this.S[-1] = {cs:b.cs, vis:b.vis, turm:b.turm, hp:b.hp, hpMax:b.hpMax, shake:0};
    ORDER.forEach(k => { this.S[1].cool[k] = 0; this.S[1].sk[k] = 0; });
    this.oppLo = duelLo(oppLo, this.dm);
    this.abilMax = 28; this.over = 0; this.n = 0; this.cap = 28; this.lastRn = 0; this.rawCoins = 0;
  }
  get pc() { return this.S[1].hp; } get pcMax() { return this.S[1].hpMax; }
  get ec() { return this.S[-1].hp; } get ecMax() { return this.S[-1].hpMax; }
  get coins() { return this.S[1].coins; } get cool() { return this.S[1].cool; } get abil() { return this.S[1].abil; }
  get pshake() { return this.S[1].shake; } get eshake() { return this.S[-1].shake; }
  get deck() { return this.S[1].deck; }
  unlocked(k) { return UNITS[k].unlock <= this.S[1].max; }
  abilOn() { return true; }
  costOf(k) { return Math.round(UNITS[k].cost * (1 - ((this.S[1].mod[k] || {}).cost || 0))); }
  pending() { let s = 0; for (const [q, a] of NET.cmds) if (q > NET.ack && a[0] === 'k') s += this.costOf(ORDER[+a.slice(1)]); return s; }
  canBuy(k) { const s = this.S[1]; return !this.over && this.unlocked(k) && s.deck.includes(k) && s.coins >= this.costOf(k) && s.cool[k] <= 0 && this.n < this.cap; }
  buy(k) {
    if (!this.canBuy(k)) return false;
    NET.cmd('k' + ORDER.indexOf(k)); this.S[1].cool[k] = UNITS[k].cd * (1 - ((this.S[1].mod[k] || {}).cd || 0)); this.S[1].coins -= this.costOf(k); sfx('spawn');
    return true;
  }
  skillReady(k) { return !this.over && this.S[1].deck.includes(k) && this.S[1].sk[k] <= 0 && this.units.some(u => u.side === 1 && u.k === k); }
  skillCd(k) { return SKILLS[k].cd * (1 - ((this.S[1].mod[k] || {}).skcd || 0)); }
  useSkill(k) { if (!this.skillReady(k)) return false; NET.cmd('s' + ORDER.indexOf(k)); this.S[1].sk[k] = this.skillCd(k); sfx('sk_' + k); return true; }
  useAbil() { if (this.over || this.S[1].abil < this.abilMax) return false; NET.cmd('a'); this.S[1].abil = 0; sfx('abil'); return true; }
  apply(s) {
    if (!s || !Array.isArray(s.h)) return;
    const cd = (+s.cd || 0) / 100; // Startsignal: Gastgeber gibt den Takt vor, danach zählt der Gast selbst weiter
    if (this.cd === undefined) { this.cd = Math.min(CD_LEN, cd); this.go = cd > 0 ? 0 : 9; if (cd > 0) sfx('fanfare', {left:this.cd}); }
    else if (!cd) this.cd = 0;
    const num = v => +v || 0;
    if (s.ov) this.over = -num(s.ov);
    if (typeof s.ak === 'number') { NET.ack = Math.max(NET.ack, s.ak); NET.cmds = NET.cmds.filter(c => c[0] > NET.ack); }
    this.S[1].hp = num(s.h[2]); this.S[1].hpMax = num(s.h[3]) || 1; this.S[-1].hp = num(s.h[0]); this.S[-1].hpMax = num(s.h[1]) || 1;
    this.S[1].coins = num(s.c) - this.pending();
    if (!NET.cmds.some(c => c[1] === 'a')) this.S[1].abil = num(s.ab) / 10;
    if (Array.isArray(s.cl)) ORDER.forEach((k, i) => { this.S[1].cool[k] = Math.max(this.S[1].cool[k], num(s.cl[i]) / 10); });
    if (Array.isArray(s.sk)) ORDER.forEach((k, i) => { this.S[1].sk[k] = Math.max(this.S[1].sk[k], num(s.sk[i]) / 10); });
    this.n = num(s.n);
    if (Array.isArray(s.sh)) { if (s.sh[1]) this.S[1].shake = 0.2; if (s.sh[0]) this.S[-1].shake = 0.2; }
    const keep = new Set();
    for (const a of (Array.isArray(s.u) ? s.u : [])) {
      if (!Array.isArray(a)) continue;
      const k = KIDX[a[1]]; if (!k) continue;
      const id = num(a[0]); keep.add(id);
      let u = this.map.get(id);
      if (!u) { u = {k, side:-Math.sign(num(a[2])) || 1, x:W - num(a[3]), y:num(a[4]), hp:num(a[5]), max:100, anim:Math.random() * 6, walk:true, atk:0, hit:0}; if (u.side > 0 && save.skin[k]) u.skin = save.skin[k]; else if (u.side < 0 && this.oppLo.skin[k]) u.skin = this.oppLo.skin[k]; this.map.set(id, u); }
      u.st = num(a[8]);
      u.tx = W - num(a[3]); u.y = num(a[4]);
      const hp = num(a[5]); if (hp < u.hp) u.hit = 0.15; u.hp = Math.max(1, hp);
      u.walk = !!a[6];
      if (num(a[7]) > 0 && u.atk <= 0.05) { u.atk = num(a[7]) / 100; this.atkSnd(u); }
    }
    for (const id of [...this.map.keys()]) if (!keep.has(id)) { const u = this.map.get(id); if (u.hp > 0 && UNITS[u.k]) sfx('die', {v:u.k, x:u.x}); this.map.delete(id); }
    this.units = [...this.map.values()];
    this.proj = (Array.isArray(s.p) ? s.p : []).filter(Array.isArray).map(a => ({k:PROJ_K[a[0]] || 'arrow', x0:W - num(a[1]), y0:num(a[2]), tx:W - num(a[3]), ty:num(a[4]), t:num(a[5]) / 100, dur:Math.max(0.05, num(a[6]) / 100), arc:num(a[7])}));
    for (const f of (Array.isArray(s.f) ? s.f : [])) {
      if (!Array.isArray(f) || this.seen.has(f[0])) continue;
      this.seen.add(f[0]);
      const k = ['pow', 'puff', 'boom', 'txt', 'slash', 'holy', 'flame', 'heal', 'block', 'stun', 'spark'].includes(f[1]) ? f[1] : 'puff';
      if (k === 'txt' && num(f[6]) !== -1) continue; // nur eigene Münzen anzeigen
      const LIFE = {txt:1, slash:0.45, holy:1, flame:0.8, heal:0.7, block:0.5, stun:0.8, spark:0.3};
      this.fx.push({k, x:W - num(f[2]), y:num(f[3]), s:String(f[4] || '').slice(0, 22), big:!!f[5], side:-num(f[6]), r:num(f[7]), t:0, col:'#ffd23f', life:LIFE[k] || (k === 'pow' ? (f[5] ? 1.3 : 0.5) : 0.6)});
      if (k === 'txt') sfx('coin'); else if (k === 'boom') sfx('boom'); else if (k === 'block') sfx('block');
      else if (k === 'pow' && f[5] && num(f[6]) === 1) { const sk = ORDER.find(q => (SKILLS[q].n.toUpperCase() + '!') === f[4]); if (sk) sfx('sk_' + sk); }
    }
    if (s.rn && s.rn !== this.lastRn) for (let i = 0; i < 34; i++) this.fx.push({k:'rain', x:130 + Math.random() * 700, t:-Math.random() * 0.4, life:0.55});
    this.lastRn = s.rn || 0;
  }
  atkSnd(u) { // Gast im Duell: Klang aus dem Angriff ableiten, den der Gastgeber meldet
    const d = UNITS[u.k]; if (!d) return;
    if (d.proj) { sfx(d.proj === 'arrow' ? 'bow' : d.proj === 'holy' ? 'holy' : u.k === 'drache' ? 'breath' : 'throw', {x:u.x}); return; }
    let tg = null, bd = 90; for (const e of this.units) if (e.side !== u.side && Math.abs(e.x - u.x) < bd) { bd = Math.abs(e.x - u.x); tg = e; }
    sfx('hit', {a:u.k, v:tg ? tg.k : null, x:tg ? tg.x : u.x});
  }
  update(dt) {
    for (const f of this.fx) f.t += dt;
    this.fx = this.fx.filter(f => f.t < f.life);
    for (const sd of [1, -1]) if (this.S[sd].shake > 0) this.S[sd].shake -= dt;
    for (const u of this.units) { u.anim += dt; if (u.tx !== undefined) { if (NET.mr && NET.mr.relay && u.walk && UNITS[u.k]) u.tx += UNITS[u.k].speed * u.side * dt; u.x += (u.tx - u.x) * Math.min(1, dt * 10); } if (u.atk > 0) u.atk -= dt; if (u.hit > 0) u.hit -= dt; }
    for (const p of this.proj) p.t = Math.min(p.dur, p.t + dt);
    if (this.over) return;
    for (const k of ORDER) { if (this.S[1].cool[k] > 0) this.S[1].cool[k] -= dt; if (this.S[1].sk[k] > 0) this.S[1].sk[k] -= dt; }
    if (this.S[1].abil < this.abilMax) this.S[1].abil = Math.min(this.abilMax, this.S[1].abil + dt);
  }
}

// ---------- Direkte Duelle per Einladungslink (Webseite ohne claude.ai) ----------
function cleanName(s) { return String(s || '').replace(/[\u0000-\u001f\u007f-\u009f​-‏‪-‮⁦-⁩]/g, '').trim().slice(0, 16) || 'Gegner'; }
function p2pName() { if (!save.name) { save.name = 'Ritter ' + (100 + Math.floor(Math.random() * 900)); store(); } return save.name; }
function p2pReset() { if (NET.peer) { try { NET.peer.destroy(); } catch (e) {} } NET.peer = null; NET.hosting = false; NET.invite = ''; NET.joining = false; NET.code = ''; }
function p2pBoot() {
  const m = /^#duell-([a-z0-9]{4,12})$/.exec(location.hash || '');
  if (!m) return;
  try { history.replaceState(null, '', location.pathname + location.search); } catch (e) {}
  scene = 'online'; p2pJoin(m[1]);
}
function p2pHost(code) {
  if (!code) { p2pReset(); NET.msg = ''; code = Math.random().toString(36).slice(2, 8); NET.copied = ''; NET.oppUid = ''; }
  else if (NET.peer) { try { NET.peer.destroy(); } catch (e) {} }
  const peer = new Peer('castlerun-' + code, {debug:0});
  NET.peer = peer; NET.hosting = true; NET.code = code;
  peer.on('open', () => { NET.invite = location.origin + location.pathname + '#duell-' + code; NET.hostErr = 0; });
  peer.on('connection', conn => { if (NET.match) { try { conn.close(); } catch (e) {} return; } conn.on('open', () => startMatchP2P('h', conn)); });
  peer.on('disconnected', () => { if (NET.hosting && !NET.match && !document.hidden) setTimeout(p2pHostRevive, 1000); });
  peer.on('error', e => {
    if (NET.match || !NET.hosting) return;
    const t = (e && e.type) || '';
    if (t === 'unavailable-id' || t === 'network' || t === 'server-error' || t === 'socket-error' || t === 'socket-closed') { NET.hostErr = (NET.hostErr || 0) + 1; if (NET.hostErr < 20) setTimeout(p2pHostRevive, 3000); return; }
    NET.msg = 'Verbindungsfehler (' + (t || 'unbekannt') + '). Versuch es nochmal.'; NET.hosting = false;
  });
}
// Handy wechselt zu WhatsApp: Verbindung zum Vermittlungs-Server kann abreissen -> beim Zurückkommen wiederherstellen (gleicher Link)
function p2pHostRevive() {
  if (!NET.hosting || NET.match || !NET.code || document.hidden) return;
  const p = NET.peer;
  if (p && !p.destroyed && p.open) return;
  if (p && !p.destroyed && p.disconnected) { try { p.reconnect(); return; } catch (e) {} }
  p2pHost(NET.code);
}
document.addEventListener('visibilitychange', () => { if (!document.hidden && NET.p2p) setTimeout(p2pHostRevive, 300); });
function p2pJoin(code, relayTo) {
  p2pReset(); NET.msg = ''; NET.joining = true; NET.oppUid = relayTo || '';
  if (relayTo && FB && NET.uid) setTimeout(() => { if (NET.joining && !NET.match) { NET.joining = false; startMatchRelay('g', code, relayTo); } }, 6000);
  const peer = new Peer({debug:0}); NET.peer = peer;
  const t0 = Date.now(); let tries = 0;
  const attempt = () => {
    if (!NET.joining || NET.match || peer.destroyed) return;
    tries++;
    const conn = peer.connect('castlerun-' + code, {reliable:true});
    conn.on('open', () => { if (!NET.joining) return; NET.joining = false; startMatchP2P('g', conn); });
  };
  peer.on('open', attempt);
  peer.on('disconnected', () => { if (NET.joining && !peer.destroyed) { try { peer.reconnect(); } catch (e) {} } });
  peer.on('error', e => {
    if (NET.match || !NET.joining) return;
    const t = (e && e.type) || '';
    if (Date.now() - t0 > 120000) { NET.joining = false; NET.msg = 'Keine Verbindung. Bitte deinen Freund um einen neuen Link.'; return; }
    if (t === 'peer-unavailable') { NET.msg = 'Warte auf deinen Freund … Er muss CastleRun offen haben (nicht nur WhatsApp).'; setTimeout(attempt, 3000); return; }
    if (t === 'network' || t === 'socket-error' || t === 'socket-closed' || t === 'server-error') { NET.msg = 'Verbindung wird wiederhergestellt …'; setTimeout(() => { try { if (peer.disconnected) peer.reconnect(); else attempt(); } catch (er) {} }, 3000); return; }
    NET.joining = false; NET.msg = 'Verbindung fehlgeschlagen (' + (t || '?') + ').';
  });
  // Falls die Verbindung zwar gefunden wird, aber nie aufgeht (z. B. Netz blockiert): nach 25 s neu versuchen
  const watch = setInterval(() => {
    if (!NET.joining || NET.match || peer.destroyed) { clearInterval(watch); return; }
    if (Date.now() - t0 > 120000) { clearInterval(watch); NET.joining = false; NET.msg = 'Keine Verbindung. Bitte deinen Freund um einen neuen Link.'; return; }
    if (peer.open && (Date.now() - t0) > 25000 * tries) attempt();
  }, 5000);
}
function startMatchP2P(role, conn) {
  if (NET.match) return;
  NET.role = role; NET.match = 'p2p'; NET.hosting = false; NET.oppName = 'Gegner';
  NET.seq = 0; NET.cmds = []; NET.ack = 0; NET.rPt = 0; NET.lastSt = null; NET.waitT = 0; NET.msg = ''; NET.resend = 0; rvReset();
  const R = {theirs:null, mine:{}, conn};
  conn.on('data', d => {
    if (!d || typeof d !== 'object' || !d.p || typeof d.p !== 'object') return;
    R.theirs = Object.assign({}, R.theirs || {}, d.p);
    if (typeof R.theirs.name === 'string') NET.oppName = cleanName(R.theirs.name);
  });
  conn.on('close', () => { R.theirs = null; });
  R.presence = p => { Object.assign(R.mine, p); try { if (conn.open) conn.send({p}); } catch (e) {} return Promise.resolve(); };
  R.leave = () => { try { conn.close(); } catch (e) {} return Promise.resolve(); };
  NET.mr = R; scene = 'netwait';
  R.presence({role, lo:loadout(save), name:p2pName(), st:null, cmd:[]});
}
function p2pLobby(c) {
  txt(c, 'Du: ' + p2pName(), 90, 114, 22, '#2f7de1', 'left', '#d9c294');
  button(c, 330, 96, 160, 36, 'Name ändern', '#8a6a4a', () => {
    askForm({title:'Spielername', fields:[{k:'n', label:'Dein Name (max. 16 Zeichen)', value:save.name, max:16, ac:'nickname'}], ok:'Speichern',
      submit: v => { if (!v.n.trim()) return 'Bitte einen Namen eingeben.'; save.name = cleanName(v.n); store(); return null; }});
  }, {size:18});
  if (NET.joining) { txt(c, 'Verbinde mit der Einladung …', W / 2, 250, 30, '#5a3a22', 'center', '#d9c294'); }
  else if (NET.hosting && NET.dTarget) {
    txt(c, 'Herausforderung an ' + shortName(NET.dTarget.user) + ' gesendet', W / 2, 200, 30, '#5a3a22', 'center', '#d9c294');
    small(c, 'Warte auf Antwort … Das Duell startet automatisch, sobald ' + shortName(NET.dTarget.user) + ' annimmt (max. 2 Minuten).', W / 2, 250, '#5a3a22');
    button(c, W / 2 - 100, 290, 200, 46, 'Abbrechen', '#8a6a4a', () => { p2pReset(); NET.dTarget = null; }, {size:20});
  }
  else if (NET.hosting) {
    txt(c, NET.invite ? 'Schick diesen Link an deinen Freund:' : 'Einladung wird erstellt …', W / 2, 180, 26, '#5a3a22', 'center', '#d9c294');
    if (NET.invite) {
      rr(c, 110, 204, 740, 40, 10); P(c, '#e6d3a8', 2.5); small(c, NET.invite, W / 2, 224, '#2f7de1', 'center', 16);
      button(c, 160, 262, 200, 46, NET.copied === 'ok' ? 'Kopiert!' : 'Link kopieren', '#3f8a30', () => {
        try { navigator.clipboard.writeText(NET.invite).then(() => { NET.copied = 'ok'; }, () => { NET.copied = 'no'; }); } catch (e) { NET.copied = 'no'; }
      }, {size:20});
      if (navigator.share) button(c, 380, 262, 200, 46, 'Teilen …', '#2f7de1', () => { navigator.share({title:'CastleRun-Duell', text:'Fordere mich in CastleRun heraus!', url:NET.invite}).catch(() => {}); }, {size:20});
      button(c, 600, 262, 200, 46, 'Abbrechen', '#8a6a4a', () => { p2pReset(); }, {size:20});
      small(c, 'Warte auf deinen Freund … Nach dem Senden sofort zu CastleRun zurückwechseln und das Spiel offen lassen.', W / 2, 336, '#5a3a22', 'center', 14);
      small(c, NET.peer && NET.peer.open ? 'Bereit: dein Freund kann jetzt beitreten.' : 'Verbinde mit dem Server …', W / 2, 360, NET.peer && NET.peer.open ? '#3f8a30' : '#8f2114', 'center', 14);
    }
  } else if (FB && NET.uid && NET.cloud === 'ok') {
    friendsPanel(c);
    button(c, 84, 404, 250, 34, 'Per Link einladen', '#c0392b', () => { NET.dTarget = null; p2pHost(); }, {size:18});
  } else {
    if (FB && !NET.uid) button(c, 610, 142, 270, 40, 'Anmelden für Freunde', '#3f8a30', accLogin, {size:20});
    button(c, W / 2 - 150, 170, 300, 60, 'Freund einladen', '#c0392b', () => { NET.dTarget = null; p2pHost(); }, {size:28});
    ['1. Tippe auf «Freund einladen».', '2. Schick den Link per WhatsApp, SMS oder Mail.', '3. Sobald dein Freund den Link öffnet, startet das Duell.']
      .forEach((s, i) => small(c, s, W / 2, 262 + i * 28, '#5a3a22'));
  }
  if (NET.msg) small(c, NET.msg, FB && NET.uid && !NET.hosting && !NET.joining ? 610 : W / 2, 432, '#8f2114', 'center', FB && NET.uid ? 13 : 15);
  else if (!(FB && NET.uid)) small(c, 'Beide gleich stark. Den Modus unten wählt, wer einlädt. Sieg: 12 Kronen, Niederlage: 4.', W / 2, 432, '#5a3a22');
}

function sceneOnline(c) {
  drawSky(c, T);
  c.fillStyle = 'rgba(20,12,6,.45)'; FULL(c);
  txt(c, 'Online-Duell', W / 2, 40, 48, '#ffe14d');
  kronenBadge(c, W - 166, 14);
  panel(c, 60, 80, 840, 370);
  button(c, 600, 92, 280, 44, 'Gegen die KI · Stufe ' + save.ai.lvl, '#e08a2f', startAi, {size:20});
  if (!NET.ready) { txt(c, 'Verbinde …', W / 2, 250, 32, '#5a3a22', 'center', '#d9c294'); }
  else if (NET.p2p) p2pLobby(c);
  else if (!NET.room) {
    txt(c, 'Online-Duelle sind hier nicht verfügbar', 90, 114, 24, '#c0392b', 'left', '#d9c294');
    const L = ['Für Duelle braucht jeder Spieler ein claude.ai-Konto und muss angemeldet sein.',
      'Der Besitzer des Spiels lädt Freunde in claude.ai über «Teilen» ein.',
      'Danach öffnen beide das Spiel, tippen auf «Online-Duell» und sehen sich hier.',
      'Der Feldzug funktioniert auch ohne Anmeldung.'];
    L.concat(['Bis dahin kannst du jederzeit endlos gegen die KI kämpfen (Knopf oben rechts).']).forEach((s, i) => small(c, s, W / 2, 180 + i * 34, '#5a3a22'));
  } else {
    txt(c, 'Du: ' + shortName(NET.me || 'Spieler') + ' · Level ' + save.max + ' · ' + (save.pvpW || 0) + ' Duell-Siege', 90, 114, 20, '#2f7de1', 'left', '#d9c294');
    const ps = lobbyPeers(), seen = new Set(), rows = [];
    for (const p of ps) { const key = p.by || p.peer; if (seen.has(key)) continue; seen.add(key); rows.push(p); }
    if (!rows.length) {
      txt(c, 'Gerade ist niemand online', W / 2, 220, 28, '#5a3a22', 'center', '#d9c294');
      small(c, 'Schick deinen Freunden das Spiel. Sobald sie «Online-Duell» öffnen, erscheinen sie hier.', W / 2, 262, '#5a3a22');
      small(c, 'Bis dahin: Kämpf oben rechts endlos gegen die KI. Jeder Sieg macht sie stärker.', W / 2, 292, '#8f2114');
    }
    rows.slice(0, 5).forEach((p, i) => {
      const y = 140 + i * 58, pr = p.presence || {};
      rr(c, 84, y, 792, 50, 12); P(c, '#e6d3a8', 2.5);
      txt(c, shortName(peerName(p)), 104, y + 26, 24, '#5a3a22', 'left', '#e6d3a8');
      small(c, 'Level ' + (Math.floor(+pr.lv) || 1) + ' · ' + (Math.floor(+pr.w) || 0) + ' Siege' + (p.guest ? ' · Gast' : ''), 420, y + 26, '#5a3a22');
      const incoming = pr.chal === NET.myPeer && !pr.busy;
      if (pr.busy) small(c, 'im Duell', 790, y + 26, '#8a6a4a');
      else if (incoming) button(c, 700, y + 6, 166, 38, 'Annehmen', '#3f8a30', () => accept(p), {size:20});
      else if (NET.chal === p.peer) small(c, 'wartet auf Antwort …', 780, y + 26, '#8a6a4a');
      else button(c, 700, y + 6, 166, 38, 'Herausfordern', '#c0392b', () => challenge(p), {size:20});
    });
    if (NET.msg) small(c, NET.msg, FB && NET.uid && !NET.hosting && !NET.joining ? 610 : W / 2, 432, '#8f2114', 'center', FB && NET.uid ? 13 : 15);
    else small(c, 'Im Duell sind beide gleich stark: alle Krieger auf Stufe 10, gleiche Burg. Sieg: 12 Kronen, Niederlage: 4 Kronen.', W / 2, 432, '#5a3a22');
  }
  button(c, 20, 470, 150, 56, 'Zurück', '#8a6a4a', () => { NET.chal = null; NET.msg = ''; if (NET.p2p) p2pReset(); lobbyPresence(); go('title'); }, {size:24});
  button(c, 180, 470, 142, 56, 'Duell-Deck', '#b8862b', openDeckEd, {size:20});
  button(c, W / 2 - 150, 470, 300, 56, 'Duell ' + (save.dtree ? 'mit' : 'ohne') + ' Skillbaum', save.dtree ? '#7a4fb0' : '#5a7a3a', () => { save.dtree = save.dtree ? 0 : 1; store(); toast = {s:save.dtree ? 'Mit Skillbaum: beide haben 10 Punkte je Krieger, jeder wählt seine Äste.' : 'Ohne Skillbaum: jeder Krieger ist auf beiden Seiten exakt gleich stark.', t:3.5}; }, {size:20});
  button(c, W - 200, 470, 180, 56, 'Ausbauen', '#2f7de1', () => go('shop'), {size:24});
}

// ---------- Duell-Deck bearbeiten (Online-Menü und zwischen Revanchen) ----------
// Im Duell sind alle 10 Krieger verfügbar, alle auf Stufe 10. Man wählt 8. Der Gegner sieht das Deck erst im Kampf.
var deckEd = null; // var: wird schon in go() gebraucht
function openDeckEd() {
  if (NET.rvMe > (NET.round || 1) && res && res.pvp) return; // Revanche schon angefragt: Deck steht fest
  deckEd = {d:duelDeck(save), scene, msg:null};
}
function deckEdSave() {
  save.ddk = deckEd.d.slice(); store(); deckEd = null;
  if (NET.mr) NET.mr.presence({lo:loadout(save)}).catch(() => {}); // für die nächste Revanche
  toast = {s:'Duell-Deck gespeichert.', t:2};
}
function drawDeckEd(c, dt) {
  const E = deckEd;
  if (E.scene !== scene || (res && res.pvp && NET.rvMe > (NET.round || 1))) { deckEd = null; return; }
  btns = [];
  c.fillStyle = 'rgba(20,12,6,.65)'; FULL(c);
  panel(c, 90, 22, 780, 496);
  txt(c, 'Duell-Deck', W / 2, 58, 40, '#ffe14d');
  small(c, 'Im Duell hast du alle Krieger, alle auf Stufe 10. Wähle ' + DECK + '. Dein Gegner sieht sie erst im Kampf.', W / 2, 92, '#5a3a22', 'center', 14);
  ORDER.forEach((k, i) => {
    const x = 112 + (i % 5) * 150, y = 110 + ((i / 5) | 0) * 168, w = 140, h = 158, on = E.d.includes(k), big = k === 'ritter' || k === 'drache' || k === 'katapult';
    rr(c, x, y, w, h, 12); P(c, on ? '#f6e0a0' : '#b5a68a', on ? 3.5 : 2);
    if (on) { rr(c, x, y, w, h, 12); c.strokeStyle = '#3f8a30'; c.lineWidth = 3; c.stroke(); }
    c.save(); rr(c, x + 3, y + 3, w - 6, h - 50, 10); c.clip();
    if (!on) c.globalAlpha = 0.45;
    drawUnit(c, {k, side:1, x:0, y:0, anim:on ? T : 1, walk:false, atk:0, hit:0, hp:1, max:1, icon:1, skin:save.skin[k]}, x + w / 2 - (k === 'drache' ? 6 : 0), y + 102, big ? 0.7 : 1);
    c.restore(); c.globalAlpha = 1;
    txt(c, UNITS[k].name, x + w / 2, y + h - 36, UNITS[k].name.length > 12 ? 16 : 19, '#5a3a22', 'center', on ? '#f6e0a0' : '#b5a68a');
    small(c, CLS[UNITS[k].cls], x + w / 2, y + h - 19, '#7a5a3a', 'center', 11);
    if (on) { circ(c, x + w - 16, y + 16, 12); P(c, '#3f8a30', 2); txt(c, '✓', x + w - 16, y + 17, 15, '#fff'); }
    btns.push({x, y, w, h, fn:() => {
      if (on) E.d = E.d.filter(q => q !== k);
      else if (E.d.length >= DECK) { E.msg = {s:'Das Deck ist voll (' + DECK + '). Nimm zuerst einen Krieger heraus.', t:2.5}; return; }
      else E.d.push(k);
    }});
  });
  const n = E.d.length, ok = n === DECK;
  txt(c, n + ' / ' + DECK + ' Krieger', 562, 462, 24, ok ? '#3f8a30' : '#c0392b', 'center', '#d9c294');
  button(c, 112, 444, 160, 50, 'Abbrechen', '#8a6a4a', () => { deckEd = null; }, {size:22});
  button(c, 286, 448, 150, 42, 'Wie Feldzug', '#8a6a4a', () => { E.d = duelDeck({deck:save.deck}); }, {size:18});
  button(c, 688, 444, 160, 50, 'Speichern', '#3f8a30', deckEdSave, {size:24, off:!ok});
  if (!ok) small(c, 'Noch ' + (DECK - n) + ' wählen', 562, 488, '#8f2114', 'center', 13);
  if (E.msg && (E.msg.t -= dt) > 0) { panel(c, W / 2 - 280, 236, 560, 54, '#e6d3a8'); txt(c, E.msg.s, W / 2, 264, 19, '#c0392b'); }
}

// ---------- Einstellungen ----------
// Gerätebezogene Optionen (nicht im Konto, weil sie vom Handy abhängen): Vibration, Wackeln, Grafik, Bildschirm wach
const OPT_KEY = 'castlerun_opt';
const OPT = Object.assign({vib:1, shake:1, gfx:1, wake:1}, (() => { try { return JSON.parse(localStorage.getItem(OPT_KEY)) || {}; } catch (e) { return {}; } })());
function optStore() { try { localStorage.setItem(OPT_KEY, JSON.stringify(OPT)); } catch (e) {} }
const CAN_VIB = typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function';
function vibe(n, o) {
  if (!CAN_VIB) return;
  let p = 0;
  if (n === 'castle') { if (o && o.x === PC_X) p = 30; }
  else if (n === 'win') p = [60, 50, 60, 50, 120];
  else if (n === 'lose') p = [250];
  else if (n === 'boss') p = [40, 40, 40];
  else if (n === 'abil') p = 20;
  if (p) try { navigator.vibrate(p); } catch (e) {}
}
let WAKE = null;
function wakeOn() {
  if (!OPT.wake || WAKE || !navigator.wakeLock || document.hidden) return;
  navigator.wakeLock.request('screen').then(w => { WAKE = w; w.addEventListener('release', () => { WAKE = null; }); }).catch(() => {});
}
function wakeOff() { if (WAKE) { try { WAKE.release(); } catch (e) {} WAKE = null; } }
document.addEventListener('visibilitychange', () => { if (!document.hidden) wakeOn(); });

let showSet = false, drag = null, setTab = 'ton', setResume = false;
function openSet() {
  if (scene === 'battle' && B && !B.pvp && !res && !paused) { paused = true; setResume = true; }
  showSet = true;
}
function closeSet() {
  showSet = false; store(); optStore();
  if (setResume) { setResume = false; if (scene === 'battle' && B && !res) paused = false; }
}
// Zahnrad oben links, auf jedem Bildschirm
function gear(c, x, y, r, col) {
  c.save(); c.translate(x, y); c.rotate(T * 0.15);
  c.beginPath();
  const n = 8;
  for (let i = 0; i < n * 2; i++) {
    const a0 = i / (n * 2) * TAU, a1 = (i + 1) / (n * 2) * TAU, rr0 = i % 2 ? r * 0.74 : r;
    c.arc(0, 0, rr0, a0 + (i % 2 ? 0 : 0.06), a1 - (i % 2 ? 0 : 0.06));
  }
  c.closePath(); c.fillStyle = col; c.fill(); c.lineWidth = 3; c.strokeStyle = OL; c.stroke();
  circ(c, 0, 0, r * 0.32); c.fillStyle = '#4a2f1c'; c.fill(); c.lineWidth = 2.5; c.strokeStyle = OL; c.stroke();
  c.restore();
}
function gearBtn(c) {
  const x = 14, y = 12, s = 44;
  const down = press.on && press.x >= x && press.x <= x + s && press.y >= y && press.y <= y + s;
  rr(c, x, y + 4, s, s, 12); c.fillStyle = OL; c.fill();
  rr(c, x, y + (down ? 3 : 0), s, s, 12); P(c, '#8a6a4a', 3);
  gear(c, x + s / 2, y + s / 2 + (down ? 3 : 0), 15, '#e6d3a8');
  btns.push({x:x - 6, y:y - 6, w:s + 12, h:s + 12, fn:openSet});
}
const VOLS = [['master', 'Gesamtlautstärke', 'hit'], ['kampf', 'Waffen und Treffer', 'hit'], ['stimme', 'Schreie und Stimmen', 'voice'], ['schritt', 'Schritte und Hufe', 'march'], ['trommel', 'Truppen-Trommel', 'spawn'],
  ['burg', 'Burg und Katapult', 'boom'], ['menue', 'Münzen und Menü', 'coin'], ['hall', 'Hall (Burghof)', 'bow']];
function onOff(c, y, on, fn, off) {
  c.globalAlpha = off ? 0.45 : 1;
  button(c, 520, y - 20, 120, 40, 'An', on ? '#3f8a30' : '#8a6a4a', off ? null : () => fn(1), {size:20});
  button(c, 650, y - 20, 120, 40, 'Aus', on ? '#8a6a4a' : '#c0392b', off ? null : () => fn(0), {size:20});
  c.globalAlpha = 1;
}
function setRow(c, y, label, note, on, fn, off) {
  txt(c, label, 190, y - 6, 22, '#5a3a22', 'left', '#d9c294');
  if (note) small(c, note, 190, y + 16, '#7a5a3a', 'left', 13);
  onOff(c, y, on, fn, off);
}
function drawSettings(c) {
  btns = [];
  c.fillStyle = 'rgba(20,12,6,.65)'; FULL(c);
  panel(c, 140, 16, 680, 508);
  gear(c, 196, 56, 18, '#b8862b');
  txt(c, 'Einstellungen', 226, 56, 38, '#ffe14d', 'left');
  [['ton', 'Ton'], ['spiel', 'Spiel'], ['konto', 'Konto']].forEach(([k, l], i) => button(c, 500 + i * 102, 34, 94, 40, l, setTab === k ? '#c0392b' : '#8a6a4a', () => { setTab = k; }, {size:20}));
  line(c, [164, 92, 796, 92], 'rgba(90,58,34,.35)', 2);
  if (scene === 'battle' && B && B.pvp && !res) small(c, 'Online-Duell: Der Kampf läuft weiter, solange dieses Fenster offen ist.', W / 2, 106, '#c0392b', 'center', 14);
  else if (setResume) small(c, 'Der Kampf ist pausiert, solange die Einstellungen offen sind.', W / 2, 106, '#7a5a3a', 'center', 14);
  if (setTab === 'ton') {
    txt(c, 'Ton', 190, 138, 24, '#5a3a22', 'left', '#d9c294');
    onOff(c, 138, save.snd, v => { save.snd = v; store(); });
    VOLS.forEach(([k, label, pv], i) => {
      const y = 186 + i * 32, sx = 500, sw = 230, v = save.vol[k];
      c.globalAlpha = save.snd ? 1 : 0.45;
      small(c, label, 190, y, '#5a3a22', 'left', 17);
      rr(c, sx, y - 6, sw, 12, 6); P(c, '#6b4426', 2.5);
      rr(c, sx, y - 6, Math.max(12, sw * v), 12, 6); c.fillStyle = k === 'master' ? '#c0392b' : '#3f8a30'; c.fill();
      circ(c, sx + sw * v, y, 13); P(c, '#e6d3a8', 3);
      small(c, Math.round(v * 100) + ' %', 796, y, '#5a3a22', 'right', 16);
      c.globalAlpha = 1;
      btns.push({x:sx - 16, y:y - 16, w:sw + 32, h:32, drag:true, preview:pv, fn:(x) => { save.vol[k] = Math.round(Math.max(0, Math.min(1, (x - sx) / sw)) * 20) / 20; applyVol(); }});
    });
    button(c, 220, 462, 200, 44, 'Standard', '#8a6a4a', () => { save.vol = defVol(); applyVol(); store(); sfx('spawn'); }, {size:20});
  } else if (setTab === 'spiel') {
    setRow(c, 144, 'Vibration', CAN_VIB ? 'Bei Treffern auf deine Burg, Sieg und Niederlage' : 'Dieses Gerät oder dieser Browser kann nicht vibrieren (z. B. iPhone)', OPT.vib && CAN_VIB, v => { OPT.vib = v; optStore(); if (v) vibe('abil'); }, !CAN_VIB);
    setRow(c, 208, 'Burgen wackeln', 'Burg zittert bei Treffern', OPT.shake, v => { OPT.shake = v; optStore(); });
    setRow(c, 272, 'Grafik: volle Qualität', 'Aus = Akku sparen (weniger Effekte, 30 Bilder/s)', OPT.gfx, v => { OPT.gfx = v; optStore(); resize(); });
    const canWake = !!navigator.wakeLock;
    setRow(c, 336, 'Bildschirm bleibt an', canWake ? 'Handy schaltet den Bildschirm beim Spielen nicht ab' : 'Wird von diesem Browser nicht unterstützt', OPT.wake && canWake, v => { OPT.wake = v; optStore(); if (v) wakeOn(); else wakeOff(); }, !canWake);
    const de = document.documentElement, canFull = !!(de.requestFullscreen || de.webkitRequestFullscreen), isFull = !!(document.fullscreenElement || document.webkitFullscreenElement);
    txt(c, 'Vollbild', 190, 394, 22, '#5a3a22', 'left', '#d9c294');
    small(c, canFull ? 'Ohne Browserleiste spielen' : 'iPhone: in Safari «Teilen» → «Zum Home-Bildschirm»', 190, 416, '#7a5a3a', 'left', 13);
    if (canFull) button(c, 520, 380, 250, 40, isFull ? 'Vollbild beenden' : 'Vollbild starten', '#2f7de1', () => { if (isFull) { (document.exitFullscreen || document.webkitExitFullscreen).call(document); } else goFull(); }, {size:20});
    small(c, 'Sprache: Deutsch (weitere Sprachen folgen)', 190, 450, '#7a5a3a', 'left', 13);
  } else {
    const logged = !!NET.uid;
    txt(c, 'Konto', 190, 144, 24, '#5a3a22', 'left', '#d9c294');
    small(c, logged ? 'Angemeldet als ' + shortName(FB ? ACC.user : NET.me) : 'Nicht angemeldet', 190, 176, '#2a1a12', 'left', 17);
    small(c, logged ? (NET.cloud === 'ok' ? 'Dein Fortschritt wird im Konto gespeichert.' : NET.cloud === 'fehler' ? 'Konto gerade nicht erreichbar, Fortschritt bleibt auf diesem Gerät.' : 'Konto wird geladen …') : 'Fortschritt nur auf diesem Gerät. Mit Konto spielst du auf jedem Gerät weiter.', 190, 200, '#7a5a3a', 'left', 14);
    if (FB) button(c, 190, 222, 250, 44, logged ? 'Mein Konto' : 'Anmelden', logged ? '#3f8a30' : '#c0392b', () => { closeSet(); accMenu(); }, {size:22});
    if (FB || NET.p2p) small(c, 'Spielername im Duell: ' + shortName(p2pName()), 190, 290, '#5a3a22', 'left', 15);
    txt(c, 'Spiel', 190, 334, 24, '#5a3a22', 'left', '#d9c294');
    small(c, 'Level ' + save.max + ' / ' + MAXLV + ' · ' + LEAGUES[league(save.rk.rp)].n + '-Liga · ' + save.kronen + ' Kronen', 190, 362, '#2a1a12', 'left', 15);
    small(c, 'CastleRun II · Töne: freie Aufnahmen (CC0) und eigene Klangsynthese', 190, 390, '#7a5a3a', 'left', 13);
    small(c, 'Ton-Einstellungen werden mit dem Konto gespeichert,', 190, 412, '#7a5a3a', 'left', 13);
    small(c, 'die Spiel-Optionen nur auf diesem Gerät.', 190, 430, '#7a5a3a', 'left', 13);
  }
  button(c, 540, 462, 200, 44, 'Fertig', '#3f8a30', closeSet, {size:22});
}

// ---------- Rahmen, Eingabe, Schleife ----------
function resize() {
  const vw = window.innerWidth, vh = window.innerHeight;
  DPR = OPT.gfx ? Math.min(2, window.devicePixelRatio || 1) : 1;
  scale = Math.min(vw / W, vh / H);
  EX = Math.min(320, Math.max(0, (vw / scale - W) / 2)); EY = Math.min(200, Math.max(0, (vh / scale - H) / 2));
  const cw = (W + 2 * EX) * scale, ch = (H + 2 * EY) * scale;
  cv.style.width = cw + 'px'; cv.style.height = ch + 'px';
  cv.width = Math.round(cw * DPR); cv.height = Math.round(ch * DPR);
  VIG = null; makeBG();
}
function toLogical(e) { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * (W + 2 * EX) - EX, (e.clientY - r.top) / r.height * (H + 2 * EY) - EY]; }
cv.addEventListener('pointerdown', e => {
  e.preventDefault(); wakeOn();
  if (!AC) { try { AC = new (window.AudioContext || window.webkitAudioContext)(); } catch (er) {} }
  if (AC && AC.state === 'suspended') AC.resume();
  const [x, y] = toLogical(e); press.x = x; press.y = y; press.on = true;
  for (let i = btns.length - 1; i >= 0; i--) { const b = btns[i]; if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) { if (b.drag) { drag = b; b.fn(x, y); } else { sfx('click'); b.fn(); } break; } }
});
window.addEventListener('pointermove', e => { if (!drag) return; const [x, y] = toLogical(e); drag.fn(x, y); });
window.addEventListener('pointerup', () => { press.on = false; if (drag) { const pv = drag.preview; drag = null; store(); if (pv) sfx(pv); } });
window.addEventListener('keydown', e => {
  if (DLG.classList.contains('on')) return;
  if (showSet) { if (e.key === 'Escape') closeSet(); return; }
  if (TUT && TUT.i < 3) return; // Tutorial-Schritte im Kampf: nur getippt
  if (scene === 'battle' && B && !res) {
    if ((e.key === 'p' || e.key === 'Escape') && !B.pvp) paused = !paused;
    if (cdHold(B)) return; // Startsignal läuft
    const n = parseInt(e.key, 10), dk = B.deck || []; if (n >= 1 && n <= 8 && dk[n - 1]) { if (e.shiftKey) B.useSkill(dk[n - 1]); else B.buy(dk[n - 1]); }
    const qi = 'qwertzui'.indexOf(e.key); if (qi >= 0 && dk[qi]) B.useSkill(dk[qi]);
    if (e.key === ' ') B.useAbil();
  }
});
document.addEventListener('visibilitychange', () => { if (document.hidden && scene === 'battle' && B && !B.pvp && !res) paused = true; });
window.addEventListener('resize', resize);
document.getElementById('rot-ok').addEventListener('click', () => goFull());
const PORTRAIT = window.matchMedia ? window.matchMedia('(orientation:portrait) and (max-width:700px)') : null;
function portraitCheck() { if (PORTRAIT && PORTRAIT.matches && scene === 'battle' && B && !B.pvp && !res) paused = true; }
if (PORTRAIT) { if (PORTRAIT.addEventListener) PORTRAIT.addEventListener('change', portraitCheck); else if (PORTRAIT.addListener) PORTRAIT.addListener(portraitCheck); }


// Eingabe-Fenster (ersetzt window.prompt, das in vielen App-Browsern blockiert ist)
const DLG = document.getElementById('dlg');
function askForm(o) { // o: {title, fields:[{k,label,type,value,ac}], ok, cancel, alt:{label,fn}, submit(vals)->Promise<string|null> (Fehlertext)}
  const f = DLG.querySelector('form'), box = f.querySelector('.fields'), err = f.querySelector('.err');
  f.querySelector('h2').textContent = o.title; box.innerHTML = ''; err.textContent = '';
  if (o.note) { const n = document.createElement('div'); n.className = 'note'; n.textContent = o.note; box.appendChild(n); }
  const ins = {};
  o.fields.forEach(fd => { const l = document.createElement('label'); l.textContent = fd.label; const i = document.createElement('input');
    i.type = fd.type || 'text'; i.value = fd.value || ''; i.maxLength = fd.max || 40; if (fd.ac) i.autocomplete = fd.ac; i.autocapitalize = 'off'; i.spellcheck = false;
    l.appendChild(i); box.appendChild(l); ins[fd.k] = i; });
  const old = f.querySelector('.alt'); if (old) old.remove();
  if (o.alt) { const a = document.createElement('button'); a.type = 'button'; a.className = 'alt'; a.textContent = o.alt.label; a.onclick = () => { close(); o.alt.fn(); }; f.appendChild(a); }
  const [bc, bo] = f.querySelectorAll('.row button'); bo.textContent = o.ok || 'OK'; bc.textContent = o.cancel || 'Abbrechen';
  bc.style.display = o.noCancel ? 'none' : '';
  function close() { DLG.classList.remove('on'); f.onsubmit = null; }
  bc.onclick = () => { close(); if (o.onCancel) o.onCancel(); };
  let busy = false;
  f.onsubmit = e => { e.preventDefault(); if (busy) return; const v = {}; for (const k in ins) v[k] = ins[k].value; busy = true; bo.disabled = true; err.textContent = '';
    Promise.resolve(o.submit(v)).then(m => { busy = false; bo.disabled = false; if (m) err.textContent = m; else close(); },
      e2 => { busy = false; bo.disabled = false; err.textContent = (e2 && e2.message) || String(e2); }); };
  DLG.classList.add('on'); setTimeout(() => { const first = o.fields[0] && ins[o.fields[0].k]; if (first) first.focus(); }, 50);
}
DLG.addEventListener('pointerdown', e => e.stopPropagation());

// ---- Konten (GitHub-Version): Firebase Auth + Firestore über REST, ohne SDK ----
const FB = (typeof window.CR_FB === 'object' && window.CR_FB && window.CR_FB.key) ? window.CR_FB : null;
const ACC = {user:'', rt:'', tok:'', exp:0, k:'castlerun_acc'};
const accMail = u => u.toLowerCase() + '@spieler.castlerun.app';
const ACC_ERR = {EMAIL_EXISTS:'Dieser Name ist schon vergeben.', INVALID_LOGIN_CREDENTIALS:'Name oder Passwort falsch.', EMAIL_NOT_FOUND:'Diesen Namen gibt es nicht.',
  INVALID_PASSWORD:'Passwort falsch.', TOO_MANY_ATTEMPTS_TRY_LATER:'Zu viele Versuche. Bitte später nochmal.', USER_DISABLED:'Dieses Konto ist gesperrt.'};
function accErr(m) { m = String(m || ''); if (ACC_ERR[m]) return ACC_ERR[m]; if (/WEAK_PASSWORD/.test(m)) return 'Das Passwort braucht mindestens 6 Zeichen.'; if (/INVALID_EMAIL/.test(m)) return 'Ungültiger Name.'; return 'Fehler: ' + m; }
async function fbPost(url, body, form) {
  let r; try { r = await fetch(url, {method:'POST', headers:{'Content-Type':form ? 'application/x-www-form-urlencoded' : 'application/json'}, body:form ? body : JSON.stringify(body)}); }
  catch (e) { throw new Error('Keine Internetverbindung.'); }
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(accErr(j.error && j.error.message));
  return j;
}
function accKeep(j) {
  ACC.tok = j.idToken || j.id_token; ACC.rt = j.refreshToken || j.refresh_token; ACC.exp = Date.now() + (parseInt(j.expiresIn || j.expires_in, 10) || 3600) * 1000;
  NET.uid = j.localId || j.user_id || NET.uid;
  try { localStorage.setItem(ACC.k, JSON.stringify({rt:ACC.rt, user:ACC.user, uid:NET.uid})); } catch (e) {}
}
async function fbTok() {
  if (ACC.tok && Date.now() < ACC.exp - 60000) return ACC.tok;
  const j = await fbPost('https://securetoken.googleapis.com/v1/token?key=' + FB.key, 'grant_type=refresh_token&refresh_token=' + encodeURIComponent(ACC.rt), true);
  accKeep(j); return ACC.tok;
}
const fbDoc = () => 'https://firestore.googleapis.com/v1/projects/' + FB.pid + '/databases/(default)/documents/users/' + NET.uid;
async function fbGet() {
  const r = await fetch(fbDoc(), {headers:{Authorization:'Bearer ' + await fbTok()}});
  if (r.status === 404) return {exists:false};
  if (!r.ok) throw new Error('get ' + r.status);
  const j = await r.json(); const f = j.fields || {};
  return {exists:!!((f.s && f.s.stringValue) || (f.s2 && f.s2.stringValue)), s:f.s && f.s.stringValue, s2:f.s2 && f.s2.stringValue};
}
async function fbPut() {
  const body = {fields:{s2:{stringValue:JSON.stringify(save)}, user:{stringValue:ACC.user}, name:{stringValue:save.name || ''}, at2:{integerValue:String(Date.now())}}};
  const r = await fetch(fbDoc() + '?updateMask.fieldPaths=s2&updateMask.fieldPaths=user&updateMask.fieldPaths=name&updateMask.fieldPaths=at2', {method:'PATCH', headers:{Authorization:'Bearer ' + await fbTok(), 'Content-Type':'application/json'}, body:JSON.stringify(body)});
  if (!r.ok) throw new Error('put ' + r.status);
}
function accStart(user, j, fresh) {
  ACC.user = user; accKeep(j); NET.fb = true; NET.cloud = '';
  if (fresh && (!save.name || /^Ritter \d+$/.test(save.name))) save.name = user;
  return cloudLoad().then(() => { frBoot(); if (!save.name) { save.name = user; store(); } toast = {s:'Angemeldet als ' + user, t:2.5}; });
}
function accCheck(v, neu) {
  const u = String(v.u || '').trim();
  if (!/^[A-Za-z0-9_]{3,16}$/.test(u)) return 'Name: 3 bis 16 Zeichen, nur Buchstaben a-z, Zahlen und _.';
  if (String(v.p || '').length < 6) return 'Das Passwort braucht mindestens 6 Zeichen.';
  if (neu && v.p !== v.p2) return 'Die Passwörter stimmen nicht überein.';
  return null;
}
function accSignup() {
  askForm({title:'Konto erstellen', ok:'Erstellen', cancel:'Ohne Konto',
    fields:[{k:'u', label:'Spielername (3-16 Zeichen, a-z, 0-9, _)', max:16, ac:'username'}, {k:'p', label:'Passwort (mind. 6 Zeichen)', type:'password', ac:'new-password', max:64}, {k:'p2', label:'Passwort wiederholen', type:'password', ac:'new-password', max:64}],
    note:'Merk dir dein Passwort gut. Es kann nicht zurückgesetzt werden.',
    alt:{label:'Ich habe schon ein Konto: Anmelden', fn:accLogin}, onCancel:accSkip,
    submit: async v => { const bad = accCheck(v, true); if (bad) return bad; const u = v.u.trim();
      const j = await fbPost('https://identitytoolkit.googleapis.com/v1/accounts:signUp?key=' + FB.key, {email:accMail(u), password:v.p, returnSecureToken:true});
      await accStart(u, j, true); return null; }});
}
function accLogin() {
  askForm({title:'Anmelden', ok:'Anmelden', cancel:'Ohne Konto',
    fields:[{k:'u', label:'Spielername', max:16, ac:'username', value:ACC.user}, {k:'p', label:'Passwort', type:'password', ac:'current-password', max:64}],
    alt:{label:'Noch kein Konto? Konto erstellen', fn:accSignup}, onCancel:accSkip,
    submit: async v => { const bad = accCheck(v, false); if (bad) return bad; const u = v.u.trim();
      if (NET.uid) accLogout(true);
      const j = await fbPost('https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=' + FB.key, {email:accMail(u), password:v.p, returnSecureToken:true});
      await accStart(u, j, false); return null; }});
}
function accSkip() { try { localStorage.setItem(ACC.k + '_skip', '1'); } catch (e) {} }
function accLogout(silent) {
  frStop();
  NET.uid = null; NET.key = null; NET.cloud = ''; NET.fb = false; ACC.tok = ''; ACC.rt = ''; ACC.exp = 0;
  try { localStorage.removeItem(ACC.k); } catch (e) {}
  const snd = save.snd; save = loadSave(KEY) || loadSave(KEY_V1) || fixSave(null); save.snd = snd;
  if (!silent) toast = {s:'Abgemeldet', t:2};
}
function accMenu() {
  if (!NET.uid) { accLogin(); return; }
  askForm({title:'Mein Konto', fields:[], ok:'Abmelden', cancel:'Schliessen',
    note:'Angemeldet als ' + ACC.user + '. Dein Fortschritt wird im Konto gespeichert, du kannst dich auf jedem Gerät anmelden.',
    alt:{label:'Mit anderem Konto anmelden', fn:accLogin},
    submit: () => { accLogout(); return null; }});
}
function accInit(invite) {
  if (!FB) return;
  cfgLoad(); setInterval(cfgLoad, 300000);
  let st = null; try { st = JSON.parse(localStorage.getItem(ACC.k)); } catch (e) {}
  if (st && st.rt) {
    ACC.rt = st.rt; ACC.user = st.user || ''; NET.uid = st.uid; NET.fb = true; NET.cloud = '';
    fbTok().then(() => cloudLoad()).then(frBoot).catch(e => { if (/falsch|gesperrt|Fehler: (TOKEN_EXPIRED|INVALID_REFRESH_TOKEN|USER_NOT_FOUND)/.test(e.message)) { accLogout(true); accLogin(); } else NET.cloud = 'fehler'; });
    return;
  }
  let skip = null; try { skip = localStorage.getItem(ACC.k + '_skip'); } catch (e) {}
  if (!skip && !invite) setTimeout(accSignup, 600);
}

// Vollbild + Querformat auf Handys (Android/Chrome; iPhone kann das nur über «Zum Home-Bildschirm»)
const MOBILE = window.matchMedia && window.matchMedia('(pointer:coarse)').matches;
const FS_OK = !!(document.documentElement.requestFullscreen || document.documentElement.webkitRequestFullscreen) && window.self === window.top && !window.claude;
function isFull() { return !!(document.fullscreenElement || document.webkitFullscreenElement); }
function goFull() {
  if (!MOBILE || !FS_OK || isFull()) return;
  const el = document.documentElement, rq = el.requestFullscreen ? el.requestFullscreen({navigationUI:'hide'}) : el.webkitRequestFullscreen();
  Promise.resolve(rq).then(() => { try { return screen.orientation && screen.orientation.lock && screen.orientation.lock('landscape'); } catch (e) {} }).catch(() => {}).then(() => setTimeout(resize, 300));
}
cv.addEventListener('pointerdown', goFull, true);
DLG.addEventListener('pointerdown', goFull, true);
document.addEventListener('fullscreenchange', () => setTimeout(resize, 200));
window.addEventListener('orientationchange', () => setTimeout(resize, 300));
if (MOBILE && FS_OK) document.getElementById('rot-ok').style.display = '';
(function iosHint() {
  const ios = /iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1 && MOBILE);
  const standalone = navigator.standalone || (window.matchMedia && window.matchMedia('(display-mode: fullscreen), (display-mode: standalone)').matches);
  if (!ios || standalone || FS_OK || window.claude) return;
  let seen = 0; try { seen = +localStorage.getItem('castlerun_ioshint') || 0; } catch (e) {}
  if (seen >= 3) return;
  try { localStorage.setItem('castlerun_ioshint', String(seen + 1)); } catch (e) {}
  const el = document.getElementById('ios'); el.classList.add('on');
  el.querySelector('button').onclick = () => { el.classList.remove('on'); try { localStorage.setItem('castlerun_ioshint', '9'); } catch (e) {} };
  setTimeout(() => el.classList.remove('on'), 15000);
})();

// ---- Freunde (nur mit Konto): names/{name} = öffentliches Verzeichnis, inbox/{uid}/msgs = Anfragen und Duell-Einladungen ----
const FSB = () => 'https://firestore.googleapis.com/v1/projects/' + FB.pid + '/databases/(default)/documents/';
function toF(o) { const f = {}; for (const k in o) f[k] = typeof o[k] === 'number' ? {integerValue:String(Math.round(o[k]))} : {stringValue:String(o[k])}; return {fields:f}; }
function fromF(d) { const o = {}, f = (d && d.fields) || {}; for (const k in f) o[k] = 'integerValue' in f[k] ? +f[k].integerValue : f[k].stringValue; o._name = d && d.name; return o; }
async function fsReq(method, url, body) {
  const r = await fetch(url, {method, headers:{Authorization:'Bearer ' + await fbTok(), 'Content-Type':'application/json'}, body:body ? JSON.stringify(body) : undefined});
  if (r.status === 404) return null;
  if (!r.ok) { const e = new Error('fs ' + r.status); e.status = r.status; throw e; }
  return r.status === 204 ? {} : r.json().catch(() => ({}));
}
const FR = {on:false, poll:null, seen:{}, busy:false, page:0, shown:{}};
const lc = u => String(u || '').toLowerCase();
function frSend(toUid, msg) { return fsReq('POST', FSB() + 'inbox/' + toUid + '/msgs', toF(Object.assign({from:NET.uid, user:ACC.user, at:Date.now()}, msg))); }
async function frBoot() {
  if (!FB || !NET.uid || !ACC.user) return;
  if (!save.fr) save.fr = []; if (!save.frq) save.frq = [];
  try { const d = await fsReq('GET', FSB() + 'names/' + lc(ACC.user));
    if (!d) await fsReq('PATCH', FSB() + 'names/' + lc(ACC.user) + '?currentDocument.exists=false', toF({uid:NET.uid, user:ACC.user, seen:Date.now()}));
  } catch (e) {}
  topPush();
  FR.on = true; FR.lastSeen = 0; FR.lastSt = 0;
  if (!FR.poll) FR.poll = setInterval(frTick, 5000);
  frTick();
}
// ---- Bestenliste: Ranglistenpunkte der Saison stehen im öffentlichen Verzeichnis names/{name} (rp, rs = Saison, rw = Siege) ----
const TOP = {st:'', list:[], me:0, at:0};
function topPush() {
  if (!FB || !NET.uid || !ACC.user || !save.rk) return;
  const rk = save.rk, s = rk.season || seasonOf(Date.now());
  fsReq('PATCH', FSB() + 'names/' + lc(ACC.user) + '?updateMask.fieldPaths=rp&updateMask.fieldPaths=rs&updateMask.fieldPaths=rw&currentDocument.exists=true', toF({rp:rk.rp, rs:s, rw:rk.w})).catch(() => {});
  fsReq('PATCH', FSB() + 'names/' + lc(ACC.user) + '?updateMask.fieldPaths=ti&currentDocument.exists=true', toF({ti:save.ti || ''})).catch(() => {}); // Titel separat, falls die Regel das Feld nicht erlaubt
}
async function topLoad() {
  TOP.st = 'laden'; TOP.list = []; TOP.me = 0;
  try {
    const q = {structuredQuery:{from:[{collectionId:'names'}], orderBy:[{field:{fieldPath:'rp'}, direction:'DESCENDING'}], limit:200}};
    const r = await fsReq('POST', FSB().replace(/\/$/, '') + ':runQuery', q);
    const s = seasonOf(Date.now()), all = [];
    for (const x of (r || [])) if (x && x.document) { const o = fromF(x.document); if (o.rs === s && o.user && !cfgHidden(o.user)) all.push(o); }
    const mine = all.find(o => o.uid === NET.uid);
    if (mine) { mine.rp = save.rk.rp; mine.ti = save.ti; } else if (save.rk.season === s) all.push({user:ACC.user, uid:NET.uid, rp:save.rk.rp, rw:save.rk.w, ti:save.ti});
    all.sort((a, b) => b.rp - a.rp || (b.rw || 0) - (a.rw || 0));
    TOP.list = all; TOP.me = all.findIndex(o => o.uid === NET.uid) + 1; TOP.st = 'ok'; TOP.at = Date.now();
  } catch (e) { TOP.st = 'fehler'; }
}
function openTop() {
  go('top');
  if (FB && NET.uid && ACC.user && (TOP.st !== 'ok' || Date.now() - TOP.at > 30000)) { topPush(); setTimeout(topLoad, 600); }
}
function sceneTop(c, dt) {
  drawSky(c, T); c.fillStyle = 'rgba(20,12,6,.55)'; FULL(c);
  txt(c, 'Bestenliste', W / 2, 34, 46, '#ffe14d');
  const now = Date.now();
  small(c, 'Rangliste · Saison ' + seasonOf(now) + ' · die besten Spieler mit Konto' + (TOP.st === 'ok' && TOP.list.length ? ' · ' + TOP.list.length + ' dabei' : ''), W / 2, 70, '#e6d3a8', 'center', 16);
  panel(c, W / 2 - 330, 88, 660, 374);
  const msg = s => wrapText(c, s, W / 2, 250, 560, 22, '#5a3a22', 20, 'center');
  if (!FB) msg('Die Bestenliste gibt es in der Web-Version mit Spielerkonto.');
  else if (!NET.uid || !ACC.user) msg('Melde dich mit einem Konto an, damit du die Bestenliste siehst und selbst darin erscheinst.');
  else if (TOP.st === 'laden' || !TOP.st) msg('Bestenliste wird geladen …');
  else if (TOP.st === 'fehler') msg('Die Bestenliste ist gerade nicht erreichbar. Versuche es später nochmals.');
  else if (!TOP.list.length) msg('Diese Saison hat noch niemand ein Ranglistenspiel gemacht. Sei der Erste!');
  else {
    const rows = TOP.list.slice(0, 10), y0 = 108, rh = 29;
    small(c, 'Platz', W / 2 - 290, y0, '#8a6a4a', 'center', 13); small(c, 'Spieler', W / 2 - 240, y0, '#8a6a4a', 'left', 13);
    small(c, 'Liga', W / 2 + 120, y0, '#8a6a4a', 'center', 13); small(c, 'Punkte', W / 2 + 270, y0, '#8a6a4a', 'right', 13);
    const row = (o, i, y) => {
      const me = o.uid === NET.uid, li = league(o.rp);
      if (me) { rr(c, W / 2 - 316, y - 14, 632, 28, 8); c.fillStyle = 'rgba(255,225,77,.45)'; c.fill(); }
      if (i < 3) { circ(c, W / 2 - 290, y, 12); P(c, ['#e0b020', '#b9c4cf', '#b0762a'][i], 2); }
      txt(c, String(i + 1), W / 2 - 290, y + 1, 17, i < 3 ? '#fff' : '#5a3a22', 'center', i < 3 ? OL : '#d9c294');
      txt(c, shortName(o.user) + (me ? ' (du)' : ''), W / 2 - 240, y + 1, 19, me ? '#8f2114' : '#5a3a22', 'left', '#d9c294');
      if (titleOk(o.ti)) { const tx = W / 2 - 230 + c.measureText(shortName(o.user) + (me ? ' (du)' : '')).width; if (tx < W / 2 - 50) titleTag(c, tx, y + 1, o.ti, 12, 'left'); }
      leagueEmblem(c, W / 2 + 70, y + 1, li, 0.17);
      txt(c, LEAGUES[li].n, W / 2 + 88, y + 1, 17, LEAGUES[li].c, 'left', '#3a2a22');
      txt(c, String(o.rp), W / 2 + 270, y + 1, 19, '#5a3a22', 'right', '#d9c294');
    };
    rows.forEach((o, i) => row(o, i, y0 + 24 + i * rh));
    if (TOP.me > 10) { small(c, '…', W / 2, y0 + 24 + 10 * rh - 8, '#8a6a4a'); row(TOP.list[TOP.me - 1], TOP.me - 1, y0 + 24 + 10 * rh + 10); }
    else if (!TOP.me) small(c, 'Du bist noch nicht dabei: spiele diese Saison ein Ranglistenspiel.', W / 2, y0 + 24 + 10 * rh + 8, '#8a6a4a');
  }
  button(c, 20, 478, 150, 52, 'Zurück', '#8a6a4a', () => go('title'), {size:24});
  button(c, W / 2 - 110, 484, 220, 48, 'Zur Rangliste', '#7a2fb0', () => go('ranked'), {size:22});
  if (FB && NET.uid && ACC.user) button(c, W - 190, 478, 170, 52, 'Neu laden', '#2f7de1', () => { TOP.st = 'laden'; topPush(); setTimeout(topLoad, 600); }, {size:22, off:TOP.st === 'laden'});
}
// ---- Admin: Einstellungen in config/game (lesen alle, schreiben nur die Admin-Konto-ID laut Firestore-Regel) ----
const CFG_URL = () => FSB() + 'config/game';
const CFG_NUM = {rk:[50, 200, 5], fz:[50, 200, 10], gold:[50, 500, 50], kr:[50, 500, 50]};
function cfgApply(o) {
  for (const k in CFG_NUM) if (typeof o[k] === 'number') CFG[k] = Math.max(CFG_NUM[k][0], Math.min(CFG_NUM[k][1], o[k]));
  CFG.chest = o.chest ? 1 : 0; CFG.msg = String(o.msg || '').slice(0, 90); CFG.hide = String(o.hide || ''); CFG.admin = String(o.admin || '');
}
async function cfgLoad() {
  try { const r = await fetch(CFG_URL()); if (r.ok) cfgApply(fromF(await r.json())); } catch (e) {}
}
function cfgHidden(u) { const h = lc(CFG.hide).split(/[\s,;]+/).filter(Boolean); return h.includes(lc(u)); }
function cfgEvent() {
  const a = [];
  if (CFG.gold > 100) a.push('Event: ' + (CFG.gold / 100) + '× Gold');
  if (CFG.kr > 100) a.push((a.length ? '' : 'Event: ') + (CFG.kr / 100) + '× Kronen');
  if (CFG.chest) a.push((a.length ? '' : 'Event: ') + 'Truhen-Balken lädt doppelt so schnell');
  return a.join(' · ');
}
let ADM = null, admTaps = [];
function adminTap() { const n = Date.now(); admTaps = admTaps.filter(t => n - t < 3000); admTaps.push(n); if (admTaps.length >= 5) { admTaps = []; openAdmin(); } }
function openAdmin() {
  ADM = {d:Object.assign({}, CFG), st:'', msg:''}; go('admin');
  if (FB) cfgLoad().then(() => { if (ADM) ADM.d = Object.assign({}, CFG); });
}
function admRule() { return "match /config/{doc} {\n  allow read: if true;\n  allow write: if request.auth != null && request.auth.uid == '" + (NET.uid || 'DEINE-KONTO-ID') + "';\n}"; }
async function admSave() {
  const d = ADM.d; ADM.st = 'speichern';
  const body = toF({rk:d.rk, fz:d.fz, gold:d.gold, kr:d.kr, chest:d.chest ? 1 : 0, msg:d.msg || '', hide:d.hide || '', admin:NET.uid, at:Date.now()});
  try { await fsReq('PATCH', CFG_URL(), body); cfgApply(fromF(body)); ADM.st = 'ok'; sfx('buy'); }
  catch (e) { ADM.st = e.status === 403 ? 'verboten' : 'fehler'; }
}
function sceneAdmin(c, dt) {
  drawSky(c, T); c.fillStyle = 'rgba(20,12,6,.6)'; FULL(c);
  txt(c, 'Admin', W / 2, 34, 46, '#ffe14d');
  if (!FB || !NET.uid || !ACC.user) {
    panel(c, W / 2 - 330, 90, 660, 300);
    wrapText(c, FB ? 'Melde dich zuerst mit deinem Admin-Konto an.' : 'Die Admin-Seite gibt es nur in der Web-Version mit Konto.', W / 2, 230, 560, 24, '#5a3a22', 20, 'center');
    button(c, 20, 478, 150, 52, 'Zurück', '#8a6a4a', () => go('title'), {size:24});
    return;
  }
  const d = ADM.d, x0 = W / 2 - 330;
  panel(c, x0, 66, 660, 400);
  const rowNum = (i, k, label, fmt) => {
    const y = 96 + i * 44, [mn, mx, st] = CFG_NUM[k];
    small(c, label, x0 + 30, y, '#5a3a22', 'left', 18);
    button(c, x0 + 400, y - 18, 50, 36, '−', '#8a6a4a', () => { d[k] = Math.max(mn, d[k] - st); ADM.st = ''; }, {size:24, off:d[k] <= mn});
    txt(c, fmt(d[k]), x0 + 515, y + 1, 22, '#2f7de1', 'center', '#d9c294');
    button(c, x0 + 580, y - 18, 50, 36, '+', '#8a6a4a', () => { d[k] = Math.min(mx, d[k] + st); ADM.st = ''; }, {size:24, off:d[k] >= mx});
  };
  rowNum(0, 'rk', 'Ranglisten-Bots (Stärke)', v => v + ' %');
  rowNum(1, 'fz', 'Feldzug-Gegner (Stärke)', v => v + ' %');
  rowNum(2, 'gold', 'Gold-Belohnung', v => (v / 100) + '×');
  rowNum(3, 'kr', 'Kronen-Belohnung', v => (v / 100) + '×');
  small(c, 'Truhen-Event (Balken lädt doppelt)', x0 + 30, 272, '#5a3a22', 'left', 18);
  button(c, x0 + 400, 254, 110, 36, 'An', d.chest ? '#3f8a30' : '#8a6a4a', () => { d.chest = 1; ADM.st = ''; }, {size:20});
  button(c, x0 + 520, 254, 110, 36, 'Aus', d.chest ? '#8a6a4a' : '#c0392b', () => { d.chest = 0; ADM.st = ''; }, {size:20});
  small(c, 'Nachricht im Hauptmenü', x0 + 30, 314, '#5a3a22', 'left', 18);
  small(c, d.msg ? '«' + (d.msg.length > 34 ? d.msg.slice(0, 33) + '…' : d.msg) + '»' : '(keine)', x0 + 30, 334, '#8a6a4a', 'left', 14);
  button(c, x0 + 400, 296, 230, 36, 'Ändern', '#2f7de1', () => askForm({title:'Nachricht im Hauptmenü', ok:'Übernehmen', note:'Leer lassen = keine Nachricht.',
    fields:[{k:'m', label:'Text (max. 90 Zeichen)', value:d.msg, max:90}], submit:v => { d.msg = v.m.trim(); ADM.st = ''; return null; }}), {size:20});
  small(c, 'In der Bestenliste ausblenden', x0 + 30, 362, '#5a3a22', 'left', 18);
  small(c, d.hide ? (d.hide.length > 36 ? d.hide.slice(0, 35) + '…' : d.hide) : '(niemand)', x0 + 30, 382, '#8a6a4a', 'left', 14);
  button(c, x0 + 400, 344, 230, 36, 'Ändern', '#2f7de1', () => askForm({title:'Spieler ausblenden', ok:'Übernehmen', note:'Spielernamen mit Komma trennen.',
    fields:[{k:'h', label:'Namen', value:d.hide, max:400}], submit:v => { d.hide = v.h.trim(); ADM.st = ''; return null; }}), {size:20});
  button(c, x0 + 30, 410, 200, 40, 'Standard', '#8a6a4a', () => { Object.assign(d, {rk:100, fz:100, gold:100, kr:100, chest:0}); ADM.st = ''; }, {size:20});
  const stx = {speichern:['Wird gespeichert …', '#5a3a22'], ok:['Gespeichert. Gilt für alle Spieler (spätestens nach 5 Minuten).', '#3f8a30'],
    verboten:['Keine Berechtigung: die Firebase-Regel für dein Konto fehlt noch.', '#c0392b'], fehler:['Speichern fehlgeschlagen. Später nochmals versuchen.', '#c0392b']}[ADM.st];
  if (stx) wrapText(c, stx[0], x0 + 440, 422, 380, 16, stx[1], 14, 'center');
  small(c, 'Deine Konto-ID: ' + NET.uid, W / 2, 474, '#e6d3a8', 'center', 13);
  button(c, 20, 482, 150, 50, 'Zurück', '#8a6a4a', () => { ADM = null; go('title'); }, {size:24});
  button(c, W / 2 - 120, 486, 240, 46, 'Regel kopieren', '#7a2fb0', () => { try { navigator.clipboard.writeText(admRule()).then(() => { toast = {s:'Regel kopiert', t:2}; }); } catch (e) {} }, {size:20});
  button(c, W - 200, 482, 180, 50, 'Speichern', '#3f8a30', admSave, {size:24, off:ADM.st === 'speichern'});
  if (toast && (toast.t -= dt) > 0) { panel(c, W / 2 - 200, 200, 400, 50, '#e6d3a8'); txt(c, toast.s, W / 2, 226, 20, '#3f8a30'); }
}
function frStop() { FR.on = false; if (FR.poll) clearInterval(FR.poll); FR.poll = null; FR.seen = {}; }
async function frTick() {
  if (!FR.on || !NET.uid || document.hidden || FR.busy) return;
  FR.busy = true;
  try {
    const now = Date.now();
    if (now - FR.lastSeen > 45000) { FR.lastSeen = now; fsReq('PATCH', FSB() + 'names/' + lc(ACC.user) + '?updateMask.fieldPaths=seen', toF({seen:now})).catch(() => {}); }
    if (now - FR.lastSt > 30000 && (save.fr || []).length && (scene === 'online' || scene === 'title')) {
      FR.lastSt = now;
      await Promise.all(save.fr.slice(0, 30).map(f => fsReq('GET', FSB() + 'names/' + lc(f.user)).then(d => { if (d) FR.seen[f.uid] = fromF(d).seen || 0; }).catch(() => {})));
    }
    const list = await fsReq('GET', FSB() + 'inbox/' + NET.uid + '/msgs?pageSize=50');
    const docs = ((list && list.documents) || []).map(fromF).sort((a, b) => a.at - b.at);
    for (const m of docs) {
      if (m.t === 'r') {
        if (NET.mr && NET.mr.relay) continue; // gehört dem laufenden Relay
        if (NET.hosting && NET.dTarget && !NET.match && m.code === NET.code && m.from === NET.dTarget.uid) { startMatchRelay('h', NET.code, m.from); continue; }
        if (Date.now() - m.at < 30000) continue;
      } else await frHandle(m);
      fsReq('DELETE', 'https://firestore.googleapis.com/v1/' + m._name).catch(() => {});
    }
  } catch (e) {}
  FR.busy = false;
}
function frHas(uid) { return (save.fr || []).some(f => f.uid === uid); }
async function frHandle(m) {
  if (!m.from || m.from === NET.uid) return;
  const who = {uid:m.from, user:cleanName(m.user)};
  if (m.t === 'anfrage') {
    if (frHas(m.from)) { frSend(m.from, {t:'ok'}).catch(() => {}); return; }
    if (!save.frq.some(q => q.uid === m.from)) { save.frq.push(who); store(); toast = {s:who.user + ' möchte dein Freund sein (Online-Duell)', t:4}; sfx('coin'); }
  } else if (m.t === 'ok') {
    if (!frHas(m.from)) { save.fr.push(who); store(); toast = {s:who.user + ' ist jetzt dein Freund!', t:3}; if (/^Anfrage an/.test(NET.msg)) NET.msg = ''; }
    save.frq = save.frq.filter(q => q.uid !== m.from);
  } else if (m.t === 'weg') {
    save.fr = save.fr.filter(f => f.uid !== m.from); store();
  } else if (m.t === 'nein') {
    if (NET.dTarget && NET.dTarget.uid === m.from && NET.hosting) { p2pReset(); NET.dTarget = null; NET.msg = who.user + ' hat die Herausforderung abgelehnt.'; }
  } else if (m.t === 'duell') {
    if (Date.now() - m.at > 120000 || !/^[a-z0-9]{4,12}$/.test(m.code || '')) return;
    if (NET.match || NET.joining || (scene === 'battle' && B && !res)) { frSend(m.from, {t:'nein'}).catch(() => {}); return; }
    if (DLG.classList.contains('on')) return;
    sfx('boss');
    askForm({title:'Herausforderung!', fields:[], ok:'Annehmen', cancel:'Ablehnen', note:who.user + ' fordert dich zum Duell heraus.',
      onCancel:() => { frSend(m.from, {t:'nein'}).catch(() => {}); },
      submit:() => { if (scene === 'battle') { B = null; res = null; } go('online'); NET.msg = ''; p2pJoin(m.code, m.from); return null; }});
  }
}
function frAdd() {
  askForm({title:'Freund hinzufügen', ok:'Anfrage senden', fields:[{k:'u', label:'Spielername deines Freundes (Kontoname)', max:16, ac:'off'}],
    submit: async v => {
      const u = String(v.u || '').trim();
      if (!/^[A-Za-z0-9_]{3,16}$/.test(u)) return 'Ungültiger Name.';
      if (lc(u) === lc(ACC.user)) return 'Das bist du selbst.';
      const d = await fsReq('GET', FSB() + 'names/' + lc(u)).catch(() => 'err');
      if (d === 'err') return 'Keine Verbindung. Versuch es nochmal.';
      if (!d) return 'Diesen Spieler gibt es nicht. Er muss zuerst ein Konto erstellen.';
      const o = fromF(d); if (frHas(o.uid)) return o.user + ' ist schon dein Freund.';
      const q = save.frq.find(x => x.uid === o.uid);
      if (q) { frAccept(q); return null; }
      await frSend(o.uid, {t:'anfrage'});
      NET.msg = 'Anfrage an ' + o.user + ' gesendet. Sobald er annimmt, erscheint er in deiner Liste.'; return null;
    }});
}
function frAccept(q) { save.frq = save.frq.filter(x => x.uid !== q.uid); if (!frHas(q.uid)) save.fr.push({uid:q.uid, user:q.user}); store(); frSend(q.uid, {t:'ok'}).catch(() => {}); }
function frDecline(q) { save.frq = save.frq.filter(x => x.uid !== q.uid); store(); }
function frRemove(f) {
  askForm({title:'Freund entfernen?', fields:[], ok:'Entfernen', note:f.user + ' wird aus deiner Freundesliste entfernt.',
    submit:() => { save.fr = save.fr.filter(x => x.uid !== f.uid); store(); frSend(f.uid, {t:'weg'}).catch(() => {}); return null; }});
}
function frChallenge(f) {
  NET.dTarget = f; p2pHost(); NET.msg = '';
  const t0 = Date.now(), iv = setInterval(() => {
    if (!NET.hosting || NET.dTarget !== f) { clearInterval(iv); return; }
    if (NET.peer && NET.peer.open && NET.code) { clearInterval(iv); frSend(f.uid, {t:'duell', code:NET.code}).catch(() => { NET.msg = 'Einladung konnte nicht gesendet werden.'; }); }
    else if (Date.now() - t0 > 15000) { clearInterval(iv); NET.msg = 'Keine Verbindung zum Server.'; p2pReset(); }
  }, 300);
  setTimeout(() => { if (NET.hosting && NET.dTarget === f && !NET.match) { p2pReset(); NET.dTarget = null; NET.msg = f.user + ' hat nicht reagiert. Versuch es später nochmal.'; } }, 120000);
}
function frOnline(f) { return Date.now() - (FR.seen[f.uid] || 0) < 100000; }
function friendsPanel(c) {
  txt(c, 'Deine Freunde', 90, 162, 24, '#5a3a22', 'left', '#d9c294');
  button(c, 610, 142, 270, 40, '+ Freund hinzufügen', '#3f8a30', frAdd, {size:20});
  const rows = (save.frq || []).map(q => ({q})).concat((save.fr || []).slice().sort((a, b) => (frOnline(b) ? 1 : 0) - (frOnline(a) ? 1 : 0)).map(f => ({f})));
  if (!rows.length) {
    small(c, 'Noch keine Freunde. Tippe auf «+ Freund hinzufügen» und gib den Kontonamen deines Freundes ein.', W / 2, 230, '#5a3a22');
    small(c, 'Danach kannst du ihn hier direkt herausfordern, ohne Link.', W / 2, 256, '#5a3a22');
  }
  const per = 4, pages = Math.max(1, Math.ceil(rows.length / per)); FR.page = Math.min(FR.page, pages - 1);
  rows.slice(FR.page * per, FR.page * per + per).forEach((r, i) => {
    const y = 192 + i * 50;
    rr(c, 84, y, 792, 44, 10); P(c, r.q ? '#f2e2a8' : '#e6d3a8', 2.5);
    if (r.q) {
      txt(c, shortName(r.q.user), 104, y + 23, 22, '#5a3a22', 'left', '#e6d3a8'); small(c, 'möchte dein Freund sein', 420, y + 23, '#8a6a4a');
      button(c, 600, y + 5, 130, 34, 'Annehmen', '#3f8a30', () => frAccept(r.q), {size:18});
      button(c, 740, y + 5, 126, 34, 'Ablehnen', '#8a6a4a', () => frDecline(r.q), {size:18});
    } else {
      const f = r.f, on = frOnline(f);
      circ(c, 104, y + 22, 7); P(c, on ? '#4fd34a' : '#8a8a8a', 2);
      txt(c, shortName(f.user), 120, y + 23, 22, '#5a3a22', 'left', '#e6d3a8'); small(c, on ? 'online' : 'offline', 420, y + 23, on ? '#3f8a30' : '#8a6a4a');
      button(c, 640, y + 5, 180, 34, 'Herausfordern', '#c0392b', () => frChallenge(f), {size:18});
      button(c, 828, y + 5, 40, 34, '✕', '#8a6a4a', () => frRemove(f), {size:16});
    }
  });
  if (pages > 1) { small(c, (FR.page + 1) + ' / ' + pages, 480, 404, '#5a3a22');
    if (FR.page > 0) button(c, 400, 390, 50, 30, '<', '#8a6a4a', () => FR.page--, {size:18});
    if (FR.page < pages - 1) button(c, 510, 390, 50, 30, '>', '#8a6a4a', () => FR.page++, {size:18}); }
}

// ---- Ersatzverbindung über Firebase, wenn sich zwei Handys nicht direkt verbinden können (Mobilfunk-NAT) ----
function startMatchRelay(role, code, otherUid) {
  if (NET.match) return;
  if (NET.peer) { try { NET.peer.destroy(); } catch (e) {} NET.peer = null; }
  NET.hosting = false; NET.joining = false;
  NET.role = role; NET.match = 'relay'; NET.oppName = NET.dTarget ? NET.dTarget.user : 'Gegner'; NET.oppUid = otherUid;
  NET.seq = 0; NET.cmds = []; NET.ack = 0; NET.rPt = 0; NET.lastSt = null; NET.waitT = 0; NET.msg = ''; NET.resend = 0; rvReset();
  const R = {theirs:null, mine:{}, relay:true, dirty:true, alive:true, lastAt:0, busy:false};
  const tick = async () => {
    if (!R.alive) return;
    if (R.busy) return; R.busy = true;
    try {
      if (R.dirty) { R.dirty = false; await frSend(otherUid, {t:'r', code, d:JSON.stringify(R.mine)}); }
      const list = await fsReq('GET', FSB() + 'inbox/' + NET.uid + '/msgs?pageSize=60');
      const docs = ((list && list.documents) || []).map(fromF).filter(m => m.t === 'r');
      let best = null;
      for (const m of docs) {
        if (m.code === code && m.from === otherUid && (!best || m.at > best.at)) best = m;
        fsReq('DELETE', 'https://firestore.googleapis.com/v1/' + m._name).catch(() => {});
      }
      if (best && best.at >= R.lastAt) {
        R.lastAt = best.at;
        try { const p = JSON.parse(best.d); if (p && typeof p === 'object') { R.theirs = Object.assign({}, R.theirs || {}, p); if (typeof R.theirs.name === 'string') NET.oppName = cleanName(R.theirs.name); } } catch (e) {}
      }
    } catch (e) {}
    R.busy = false;
  };
  R.iv = setInterval(tick, 500);
  R.presence = p => { Object.assign(R.mine, p); R.dirty = true; return Promise.resolve(); };
  R.leave = () => { R.alive = false; clearInterval(R.iv); return Promise.resolve(); };
  NET.mr = R; scene = 'netwait';
  R.presence({role, lo:loadout(save), name:p2pName(), st:null, cmd:[]});
  tick();
}

// ---------- Version 2: Krieger-Menü, Rangliste, Truhen ----------
function goldBadge(c, x, y) { rr(c, x, y, 150, 40, 20); P(c, '#5a3a22', 3); coin(c, x + 24, y + 20, 12); txt(c, String(save.gold || 0), x + 46, y + 22, 26, '#ffe14d', 'left'); }
function wrapText(c, s, x, y, maxW, lh, col, sz, align) {
  c.font = (sz || 13) + 'px system-ui, sans-serif';
  const words = String(s).split(' '); let ln = '', yy = y;
  for (const w of words) { const t = ln ? ln + ' ' + w : w; if (c.measureText(t).width > maxW && ln) { small(c, ln, x, yy, col, align || 'left', sz); ln = w; yy += lh; c.font = (sz || 13) + 'px system-ui, sans-serif'; } else ln = t; }
  if (ln) small(c, ln, x, yy, col, align || 'left', sz);
  return yy + lh;
}
function skillIcon(c, x, y, r, col) {
  poly(c, [x + r * 0.2, y - r, x - r * 0.55, y + r * 0.12, x - r * 0.02, y + r * 0.12, x - r * 0.25, y + r, x + r * 0.6, y - r * 0.2, x + r * 0.08, y - r * 0.2]); P(c, col, 1.8);
}
function skillBadge(c, b, k, x, y) {
  const has = b.units.some(u => u.side === 1 && u.k === k && u.hp > 0), ready = b.skillReady(k), cd = b.S[1].sk[k] || 0, full = b.skillCd(k);
  const r = 15 * (ready ? 1 + 0.12 * Math.sin(T * 8) : 1);
  if (ready) { c.globalAlpha = 0.55; circ(c, x, y, r + 6); c.fillStyle = '#ffcf33'; c.fill(); c.globalAlpha = 1; }
  circ(c, x, y, r); P(c, ready ? '#e0442f' : '#5a3a22', 2.5);
  if (cd > 0) { c.beginPath(); c.moveTo(x, y); c.arc(x, y, r - 2, -Math.PI / 2, -Math.PI / 2 + TAU * (1 - Math.min(1, cd / full))); c.closePath(); c.fillStyle = 'rgba(255,207,51,.4)'; c.fill(); }
  skillIcon(c, x, y, 10, ready ? '#ffe14d' : has ? '#b29f7c' : '#7d6a58');
  if (has) btns.push({x:x - 20, y:y - 20, w:42, h:42, fn:() => { if (cdHold(b)) return; if (!b.useSkill(k) && cd > 0) toast = {s:SKILLS[k].n + ' lädt noch ' + Math.ceil(cd) + ' s.', t:1.5}; }});
}
let kSel = 'bauer', kTab = 'baum', kMsg = null;
function sceneKrieger(c, dt) {
  drawSky(c, T); c.fillStyle = 'rgba(20,12,6,.5)'; FULL(c);
  txt(c, 'Fähigkeitsbaum', 190, 32, 40, '#ffe14d');
  goldBadge(c, W - 166, 8);
  ORDER.forEach((k, i) => {
    const x = 14 + (i % 2) * 158, y = 62 + ((i / 2) | 0) * 80, w = 152, h = 74, sel = k === kSel, inDeck = save.deck.includes(k);
    rr(c, x, y + 3, w, h, 12); c.fillStyle = OL; c.fill();
    rr(c, x, y, w, h, 12); P(c, sel ? '#ffe9a8' : '#d9c294', sel ? 4 : 2.5);
    c.save(); rr(c, x + 2, y + 2, w - 4, h - 4, 10); c.clip();
    const big = k === 'ritter' || k === 'drache' || k === 'katapult';
    drawUnit(c, {k, side:1, x:0, y:0, anim:sel ? T : 0, walk:false, atk:0, hit:0, hp:1, max:1, icon:1, skin:save.skin[k]}, x + 34 - (k === 'drache' ? 6 : 0), y + 68, big ? 0.46 : 0.64);
    c.restore();
    txt(c, UNITS[k].name, x + 102, y + 20, UNITS[k].name.length > 10 ? 15 : 19, '#5a3a22', 'center', sel ? '#ffe9a8' : '#d9c294');
    small(c, 'Stufe ' + (save.ul[k] || 1) + ' · ' + trUsed(save.tr[k]) + '/' + spFor(save.ul[k]) + ' Pkt.', x + 102, y + 40, '#8a6a4a', 'center', 11);
    if (inDeck) { rr(c, x + 74, y + 50, 56, 17, 8); P(c, '#3f8a30', 1.5); small(c, 'im Deck', x + 102, y + 59, '#fff', 'center', 11); }
    btns.push({x, y, w, h, fn:() => { kSel = k; }});
  });
  const k = kSel, d = UNITS[k], sk = SKILLS[k], big = k === 'ritter' || k === 'drache' || k === 'katapult';
  panel(c, 330, 54, 616, 414);
  drawUnit(c, {k, side:1, x:0, y:0, anim:T, walk:true, atk:0, hit:0, hp:1, max:1, icon:1, skin:save.skin[k]}, 384 - (k === 'drache' ? 8 : 0), 160, big ? 0.85 : 1.2);
  txt(c, d.name, 440, 82, 30, '#5a3a22', 'left', '#d9c294');
  small(c, CLS[d.cls] + (d.unlock > save.max ? ' · im Feldzug ab Level ' + d.unlock + ' (Rangliste: sofort)' : ''), 440, 106, '#8a6a4a', 'left', 13);
  small(c, 'Stark gegen: ' + (strongVs(k).join(', ') || '–'), 440, 124, '#3f8a30', 'left', 13);
  small(c, 'Schwach gegen: ' + (weakVs(k).join(', ') || '–'), 440, 141, '#c0392b', 'left', 13);
  skillIcon(c, 450, 163, 9, '#e0442f'); txt(c, sk.n + ' · alle ' + Math.round(SKILLS[k].cd * (1 - (trMods(k, save.tr[k]).skcd || 0))) + ' s', 464, 164, 18, '#c0392b', 'left', '#d9c294');
  wrapText(c, sk.d, 440, 184, 340, 15, '#5a3a22', 13);
  const syn = (SYN_OF[k] || []).map(i => SYN[i].n + ': ' + SYN[i].d).join('  ');
  if (syn) wrapText(c, 'Synergie · ' + syn, 344, 222, 588, 14, '#7a2fb0', 12);
  const inDeck = save.deck.includes(k);
  button(c, 792, 64, 144, 36, inDeck ? 'Aus dem Deck' : 'Ins Deck', inDeck ? '#8a6a4a' : '#3f8a30', () => {
    if (inDeck) { if (save.deck.length <= 1) { kMsg = {s:'Mindestens ein Krieger muss im Deck bleiben.', t:3}; return; } save.deck = save.deck.filter(q => q !== k); }
    else { if (save.deck.length >= DECK) { kMsg = {s:'Dein Deck ist voll (8). Nimm zuerst einen Krieger heraus.', t:3}; return; } save.deck.push(k); }
    store();
  }, {size:18});
  button(c, 792, 108, 144, 34, 'Skillbaum', kTab === 'baum' ? '#c0392b' : '#8a6a4a', () => { kTab = 'baum'; }, {size:18});
  button(c, 792, 150, 144, 34, 'Skins ' + ((save.sk[k] || []).length) + '/' + SKINS.length, kTab === 'skins' ? '#c0392b' : '#8a6a4a', () => { kTab = 'skins'; }, {size:18});
  if (kTab === 'baum') {
    const lv = save.ul[k] || 1, pts = spFor(lv), a = save.tr[k], left = pts - trUsed(a);
    TREES[k].forEach((br, bi) => {
      const x = 342 + bi * 200, w = 192;
      rr(c, x, 252, w, 24, 10); P(c, br.c, 2); txt(c, br.n, x + w / 2, 265, 17, '#fff');
      br.nodes.forEach((nd, ni) => {
        const y = 282 + ni * 52, h = 48, idx = bi * 3 + ni, r = a[idx], can = trCan(a, idx, pts), mx = NODE_MAX[ni];
        rr(c, x, y, w, h, 10); P(c, r ? '#f6e0a0' : can ? '#f6ecd2' : '#b5a68a', can ? 3 : 2);
        if (can) { rr(c, x, y, w, h, 10); c.strokeStyle = '#3f8a30'; c.lineWidth = 2; c.stroke(); }
        if (r) { rr(c, x + 3, y + 3, 7, h - 6, 3); c.fillStyle = br.c; c.fill(); }
        txt(c, (ni === 2 ? '★ ' : '') + nd.n, x + 15, y + 13, 15, ni === 2 ? '#c0392b' : '#5a3a22', 'left', r ? '#f6e0a0' : can ? '#f6ecd2' : '#b5a68a');
        for (let j = 0; j < mx; j++) { circ(c, x + w - 11 - j * 13, y + 12, 5); P(c, j < r ? br.c : '#e6d3a8', 1.5); }
        wrapText(c, nd.d, x + 15, y + 29, w - 22, 12, '#5a3a22', 11);
        reg('node_' + k + '_' + idx, {x, y, w, h, fn:can ? () => { a[idx]++; store(); sfx('buy'); } : null});
      });
    });
    small(c, 'Stufe ' + lv + ': ' + pts + ' von ' + SP + ' Punkten, frei ' + left + (lv < UMAX ? ' · nächster Punkt auf Stufe ' + (pts * 2 + 2) : ' · alle Punkte!') + ' · ★ braucht 3 im Ast', 344, 450, left ? '#3f8a30' : '#5a3a22', 'left', 12);
    button(c, 818, 436, 118, 28, 'Zurücksetzen', '#8a6a4a', () => { save.tr[k] = trNew(); store(); }, {size:16});
  } else {
    const own = save.sk[k] || [], cells = [null].concat(SKINS);
    cells.forEach((s2, i) => {
      const x = 340 + (i % 7) * 86, y = 252 + ((i / 7) | 0) * 104, w = 80, h = 98, has = !s2 || own.includes(s2.id), cur = (save.skin[k] || null) === (s2 ? s2.id : null);
      rr(c, x, y, w, h, 10); P(c, cur ? '#ffe9a8' : has ? '#e6d3a8' : '#7d6a58', cur ? 4 : 2);
      c.save(); rr(c, x + 2, y + 16, w - 4, h - 34, 8); c.clip();
      if (!has) c.globalAlpha = 0.22;
      drawUnit(c, {k, side:1, x:0, y:0, anim:cur ? T : 1, walk:false, atk:0, hit:0, hp:1, max:1, icon:1, skin:s2 ? s2.id : ''}, x + w / 2 - (k === 'drache' ? 4 : 0), y + 76, big ? 0.4 : 0.56);
      c.restore(); c.globalAlpha = 1;
      if (!has) txt(c, '?', x + w / 2, y + 48, 30, '#e6d3a8');
      small(c, s2 ? s2.n : 'Standard', x + w / 2, y + 9, has ? '#2a1a12' : '#d9c294', 'center', 11);
      rr(c, x + 4, y + h - 16, w - 8, 13, 6); c.fillStyle = s2 ? RAR_COL[s2.r] : '#8cc0ff'; c.fill();
      small(c, s2 ? RAR[s2.r] : 'Team-Farbe', x + w / 2, y + h - 9, '#2a1a12', 'center', 10);
      if (has) btns.push({x, y, w, h, fn:() => { if (s2) save.skin[k] = s2.id; else delete save.skin[k]; store(); }});
    });
    small(c, 'Neue Skins gibt es in Truhen: Gewinne in der Rangliste oder kaufe Truhen mit Gold.', 638, 459, '#5a3a22', 'center', 12);
  }
  button(c, 14, 472, 150, 54, 'Zurück', '#8a6a4a', () => go('title'), {size:24});
  button(c, 176, 472, 140, 54, 'Rangliste', '#7a2fb0', () => go('ranked'), {size:22});
  small(c, 'Deck: ' + save.deck.length + ' / ' + DECK + ' Krieger', 638, 498, '#ffe14d', 'center', 15);
  small(c, 'Feldzug: Deck, aufgefüllt mit freigeschalteten Kriegern. Duell: eigenes Duell-Deck (im Online-Menü), alle Stufe 10.', 638, 518, '#e6d3a8', 'center', 12);
  if (kMsg && (kMsg.t -= dt) > 0) { panel(c, W / 2 - 280, 200, 560, 54, '#e6d3a8'); txt(c, kMsg.s, W / 2, 228, 20, '#c0392b'); }
}

// ----- Rangliste -----
const CHEST_COL = ['#a8703a', '#a9a398', '#c0843a', '#8a9cae', '#cfd8e0', '#f2c230', '#9ff0d4', '#7fe4f8', '#f0705a', '#d070f0'];
function leagueEmblem(c, x, y, li, s) {
  const L = LEAGUES[li];
  c.save(); c.translate(x, y); c.scale(s, s);
  if (li >= 6) burst(c, 0, 4, 70, 12, L.c + '66');
  c.beginPath(); c.moveTo(-42, -46); c.lineTo(42, -46); c.lineTo(42, 6); c.quadraticCurveTo(38, 40, 0, 58); c.quadraticCurveTo(-38, 40, -42, 6); c.closePath(); P(c, L.c, 4);
  c.beginPath(); c.moveTo(-30, -35); c.lineTo(30, -35); c.lineTo(30, 4); c.quadraticCurveTo(27, 30, 0, 44); c.quadraticCurveTo(-27, 30, -30, 4); c.closePath(); P(c, '#3a2a22', 2.5);
  for (const sd of [-1, 1]) { c.save(); c.translate(sd * 14, 26); c.rotate(-sd * 0.7); c.scale(1.2, 1.2); sword(34)(c); c.restore(); }
  if (li >= 5) crown(c, 0, -56, 1.6);
  if (li >= 7) { poly(c, [0, -18, 10, -6, 0, 8, -10, -6]); P(c, li >= 8 ? '#ffd0f0' : '#bff4ff', 2); }
  if (li < 5) for (let i = 0; i <= li; i++) star(c, (i - li / 2) * 12, -16, 5, '#fff'); // Sterne für die unteren Ligen
  c.restore();
}
function chestIcon(c, x, y, s, tier, lid, shake) {
  const band = CHEST_COL[tier] || CHEST_COL[0];
  c.save(); c.translate(x + (shake ? (Math.random() - 0.5) * shake : 0), y + (shake ? (Math.random() - 0.5) * shake * 0.4 : 0)); c.scale(s, s);
  c.fillStyle = 'rgba(0,0,0,.3)'; c.beginPath(); c.ellipse(0, 54, 84, 10, 0, 0, TAU); c.fill();
  rr(c, -70, -18, 140, 68, 8); P(c, '#7a4b24', 4);
  for (const yy of [0, 18, 34]) line(c, [-66, yy, 66, yy], 'rgba(40,20,10,.5)', 2.5);
  for (const xx of [-52, 52]) { rr(c, xx - 8, -18, 16, 68, 3); P(c, band, 3); }
  c.save(); c.translate(-70, -18); c.rotate(-(lid || 0) * 1.95);
  c.beginPath(); c.moveTo(0, 0); c.lineTo(140, 0); c.lineTo(140, -18); c.quadraticCurveTo(70, -50, 0, -18); c.closePath(); P(c, '#8a5a2e', 4);
  for (const xx of [18, 122]) { c.beginPath(); c.moveTo(xx - 8, 0); c.lineTo(xx + 8, 0); c.lineTo(xx + 8, -30 + Math.abs(xx - 70) * 0.18); c.lineTo(xx - 8, -30 + Math.abs(xx - 70) * 0.18); c.closePath(); P(c, band, 3); }
  c.restore();
  if (!lid) { rr(c, -13, -26, 26, 28, 5); P(c, band, 3); rr(c, -3, -16, 6, 10, 2); c.fillStyle = OL; c.fill(); }
  if (tier >= 6) for (let i = 0; i < 3; i++) { const q = (T * 0.8 + i / 3) % 1; c.globalAlpha = Math.sin(q * Math.PI); star(c, -60 + i * 60, -40 - q * 20, 6, '#fff'); c.globalAlpha = 1; }
  c.restore();
}
let rkMsg = null, SR = null;
function myAvgPts() { const d = rankedDeck(save); return Math.ceil(d.reduce((n, k) => n + trUsed(save.tr[k] || trNew()), 0) / d.length); }
function startSearch() { SR = {t:0, bot:makeBot(save.rk.rp, undefined, myAvgPts(), rankedAvgLv(save)), dur:1.3 + Math.random() * 1.7, snd:0}; B = null; res = null; scene = 'search'; }
function startRanked(bot) {
  B = new Battle(30, save, {rk:bot}); B.sfx = sfx; res = null; endTimer = 0; paused = false; speed = 1; scene = 'battle'; startSig(B);
  toast = {s:'Rangliste: Deine Krieger kämpfen mit ihrer eigenen Stufe. Konter den Gegner und nutze Spezialfähigkeiten!', t:3.5};
}
// Ligen-Leiter: alle 10 Ligen nebeneinander, die aktuelle gross, erreichte farbig, noch offene grau
function leagueLadder(c, x, y, li, best) {
  const n = LEAGUES.length, step = 41, x0 = x - step * (n - 1) / 2, top = league(best || 0);
  line(c, [x0, y, x0 + step * (n - 1), y], '#3a2a22', 4);
  line(c, [x0, y, x0 + step * li, y], LEAGUES[li].c, 4);
  for (let i = 0; i < n; i++) {
    const cx = x0 + i * step, on = i === li;
    if (on) { circ(c, cx, y, 20); c.fillStyle = 'rgba(255,225,77,.55)'; c.fill(); }
    c.globalAlpha = i <= top ? 1 : 0.35;
    leagueEmblem(c, cx, y - 1, i, on ? 0.27 : 0.2);
    c.globalAlpha = 1;
    small(c, LEAGUES[i].n, cx, y + (on ? 26 : 22), on ? '#8f2114' : i <= top ? '#5a3a22' : '#9a8a7a', 'center', on ? 12 : 10);
  }
}
// Truhen-Balken: jedes Ranglisten-Spiel lädt ihn, voll = Truhe der aktuellen Liga
function chestBar(c, x, y, w, v, li, glow) {
  const q = Math.max(0, Math.min(1, v / CB_FULL));
  rr(c, x, y, w, 16, 8); P(c, '#3a2a22', 2);
  if (q > 0) { rr(c, x + 2, y + 2, Math.max(12, (w - 4) * q), 12, 6); c.fillStyle = glow ? '#ffe14d' : CHEST_COL[li] || '#f2c230'; c.fill(); }
  for (let i = 1; i < 3; i++) line(c, [x + w * i * CB_WIN / CB_FULL, y + 3, x + w * i * CB_WIN / CB_FULL, y + 13], 'rgba(58,42,34,.35)', 1.5);
  txt(c, Math.round(v) + ' / ' + CB_FULL, x + w / 2, y + 9, 12, '#fff', 'center', '#2a1a12');
}
// Hauptmenü unten rechts: kompakter Truhen-Balken, bereite Truhe direkt öffnen
function menuChest(c) {
  const li = league(save.rk.rp), n = save.chests.length, x = W - 200, y = 460, w = 190, h = 74, cb = save.cb || 0;
  rr(c, x, y, w, h, 14); c.fillStyle = 'rgba(42,26,18,.78)'; c.fill(); c.strokeStyle = n ? '#ffe14d' : '#b8862b'; c.lineWidth = n ? 3 : 2; c.stroke();
  chestIcon(c, x + 30, y + 30, 0.26, n ? save.chests[0] : li, 0, n && Math.sin(T * 9) > 0.9 ? 2 : 0);
  if (n) { circ(c, x + 46, y + 14, 11); P(c, '#e0442f', 2); txt(c, String(n), x + 46, y + 15, 13, '#fff'); }
  small(c, 'Truhen-Balken', x + 62, y + 12, '#e6d3a8', 'left', 13);
  chestBar(c, x + 62, y + 22, w - 72, cb, li);
  if (n) button(c, x + 10, y + 42, w - 20, 26, n > 1 ? 'Truhe öffnen (' + n + ')' : 'Truhe öffnen', '#3f8a30', () => openChestScene('title'), {size:17, id:'menu_chest'});
  else {
    small(c, 'Noch ' + Math.ceil((CB_FULL - cb) / CB_WIN) + ' Sieg' + (CB_FULL - cb > CB_WIN ? 'e' : '') + ' bis ' + CHEST[li], x + w / 2, y + 56, '#e6d3a8', 'center', 12);
    btns.push({x, y, w, h, fn:() => go('ranked')});
  }
}
function sceneRanked(c, dt) {
  const sc = seasonCheck(save, Date.now()); if (sc !== null || !save.rk.season) store();
  if (sc) rkMsg = {s:'Neue Saison! ' + sc.gold + ' Gold, ' + sc.chests + (sc.chests > 1 ? ' Truhen' : ' Truhe') + ' und Titel «' + titleName(sc.ti) + '»', t:7};
  drawSky(c, T); c.fillStyle = 'rgba(20,12,6,.5)'; FULL(c);
  txt(c, 'Rangliste', W / 2, 32, 44, '#ffe14d');
  goldBadge(c, W - 166, 8);
  const rk = save.rk, li = league(rk.rp), L = LEAGUES[li], nx = LEAGUES[li + 1];
  panel(c, 30, 62, 430, 392);
  leagueLadder(c, 245, 104, li, rk.best);
  leagueEmblem(c, 245, 196, li, 0.68);
  txt(c, L.n + '-Liga', 245, 258, 32, L.c);
  txt(c, rk.rp + ' Punkte', 245, 288, 22, '#5a3a22', 'center', '#d9c294');
  const r = nx ? (rk.rp - L.min) / (nx.min - L.min) : 1;
  rr(c, 70, 302, 350, 16, 8); P(c, '#3a2a22', 2); rr(c, 72, 304, 346 * Math.max(0.03, Math.min(1, r)), 12, 6); c.fillStyle = L.c; c.fill();
  small(c, nx ? 'Noch ' + (nx.min - rk.rp) + ' Punkte bis ' + nx.n + ' (Liga ' + (li + 2) + ' von ' + LEAGUES.length + ')' : 'Höchste Liga erreicht!', 245, 332, '#5a3a22', 'center', 14);
  small(c, rk.w + ' Siege · ' + rk.l + ' Niederlagen' + (rk.streak > 1 ? ' · Siegesserie ' + rk.streak : ''), 245, 352, '#5a3a22', 'center', 14);
  small(c, 'Bestwert: ' + rk.best + ' Punkte · Saison-Bestwert: ' + (rk.sbest || 0), 245, 372, '#8a6a4a', 'center', 13);
  const now = Date.now(), days = Math.max(0, Math.ceil((seasonEnds(now) - now) / 864e5));
  small(c, 'Saison ' + seasonOf(now) + ' · endet in ' + days + (days === 1 ? ' Tag' : ' Tagen'), 245, 398, '#7a2fb0', 'center', 15);
  wrapText(c, 'Am Saisonende gibt es Gold, Truhen und einen Titel je nach bester Liga, danach werden die Punkte halbiert.', 245, 420, 380, 14, '#8a6a4a', 12, 'center');
  panel(c, 490, 62, 440, 392);
  txt(c, 'Dein Ranglisten-Deck', 710, 86, 22, '#5a3a22', 'center', '#d9c294');
  rankedDeck(save).forEach((k, i) => {
    const x = 506 + (i % 4) * 104, y = 104 + ((i / 4) | 0) * 80, big = k === 'ritter' || k === 'drache' || k === 'katapult';
    rr(c, x, y, 96, 72, 10); P(c, '#e6d3a8', 2);
    c.save(); rr(c, x + 2, y + 2, 92, 68, 8); c.clip();
    drawUnit(c, {k, side:1, x:0, y:0, anim:T, walk:false, atk:0, hit:0, hp:1, max:1, icon:1, skin:save.skin[k]}, x + 48 - (k === 'drache' ? 6 : 0), y + 64, big ? 0.46 : 0.64);
    c.restore();
    circ(c, x + 82, y + 14, 11); P(c, '#2f7de1', 2); txt(c, String(save.ul[k] || 1), x + 82, y + 15, 13, '#fff');
  });
  button(c, 506, 270, 200, 40, 'Deck und Skins', '#b8862b', () => go('krieger'), {size:19});
  button(c, 714, 270, 200, 40, 'Burg und Titel', '#7a2fb0', () => go('pracht'), {size:19});
  if (save.ti) titleTag(c, 44, 70, save.ti, 13, 'left');
  chestIcon(c, 548, 350, 0.42, li, 0, 0);
  txt(c, 'Truhen: ' + save.chests.length, 600, 326, 22, '#5a3a22', 'left', '#d9c294');
  chestBar(c, 600, 338, 310, save.cb || 0, li);
  small(c, 'Sieg +' + CB_WIN + ' · Niederlage +' + CB_LOSS + (CFG.chest ? ' (Event: doppelt)' : '') + ' · voll = ' + CHEST[li], 600, 364, '#8a6a4a', 'left', 12);
  small(c, pityLeft(save) === 1 ? 'Nächste Truhe garantiert Episch!' : 'Garantie: spätestens in ' + pityLeft(save) + ' Truhen Episch', 600, 378, '#7a2fb0', 'left', 12);
  button(c, 506, 384, 200, 44, save.chests.length ? 'Truhe öffnen' : 'Keine Truhe', '#3f8a30', () => openChestScene('ranked'), {size:20, off:!save.chests.length});
  button(c, 716, 384, 198, 44, '', '#2f7de1', () => { save.gold -= CHEST_PRICE; addChest(save, li); store(); sfx('buy'); }, {off:save.gold < CHEST_PRICE});
  coin(c, 760, 406, 10); txt(c, 'Kaufen ' + CHEST_PRICE, 776, 407, 20, '#fff', 'left');
  small(c, 'Deine Krieger kämpfen mit eigener Stufe und Skillbaum, die Burg ist für beide gleich. Bots wachsen mit der Liga, ab Silber auch etwas über deinen Stufen-Schnitt.', W / 2, 466, '#e6d3a8', 'center', 12);
  button(c, W / 2 - 150, 478, 300, 56, 'Kampf suchen', '#c0392b', startSearch, {size:30});
  button(c, 20, 478, 150, 52, 'Zurück', '#8a6a4a', () => go('title'), {size:24});
  if (rkMsg && (rkMsg.t -= dt) > 0) { panel(c, W / 2 - 340, 200, 680, 54, '#e6d3a8'); txt(c, rkMsg.s, W / 2, 228, 19, '#7a2fb0'); }
}
function sceneSearch(c, dt) {
  drawSky(c, T); c.fillStyle = 'rgba(20,12,6,.55)'; FULL(c);
  panel(c, W / 2 - 300, 90, 600, 340);
  SR.t += dt;
  if (SR.t < SR.dur) {
    txt(c, 'Suche Gegner …', W / 2, 150, 42, '#ffe14d');
    c.save(); c.translate(W / 2, 270); c.rotate(Math.sin(SR.t * 5) * 0.25);
    for (const sd of [-1, 1]) { c.save(); c.translate(sd * 22, 40); c.rotate(-sd * 0.7); c.scale(2, 2); sword(36)(c); c.restore(); }
    c.restore();
    small(c, LEAGUES[league(save.rk.rp)].n + '-Liga · ' + save.rk.rp + ' Punkte', W / 2, 360, '#5a3a22');
  } else {
    if (!SR.snd) { SR.snd = 1; sfx('boss'); }
    const bt = SR.bot;
    txt(c, 'Gegner gefunden!', W / 2, 136, 40, '#ffe14d');
    leagueEmblem(c, W / 2 - 200, 236, bt.li, 0.85);
    txt(c, bt.name, W / 2 - 120, 214, 32, '#c0392b', 'left', '#d9c294');
    small(c, LEAGUES[bt.li].n + '-Liga · ' + bt.rp + ' Punkte · Bot', W / 2 - 120, 250, '#5a3a22', 'left', 16);
    bt.deck.forEach((k, i) => {
      const big = k === 'ritter' || k === 'drache' || k === 'katapult';
      drawUnit(c, {k, side:-1, x:0, y:0, anim:T, walk:false, atk:0, hit:0, hp:1, max:1, icon:1, skin:bt.skin[k] || ''}, W / 2 - 238 + i * 68, 360, big ? 0.42 : 0.58);
    });
    if (SR.t > SR.dur + 2.4) { startRanked(bt); return; }
  }
  button(c, W / 2 - 90, 444, 180, 50, 'Abbrechen', '#8a6a4a', () => go('ranked'), {size:22});
}
function drawResultRanked(c) {
  const L = LEAGUES[res.li];
  txt(c, (res.d >= 0 ? '+' : '') + res.d + ' Punkte', W / 2, 192, 34, res.d >= 0 ? '#3f8a30' : '#c0392b', 'center', '#d9c294');
  small(c, 'Gegen ' + res.bot + ' · jetzt ' + res.rp + ' Punkte · ' + L.n + '-Liga' + (res.streak > 1 ? ' · Serie ' + res.streak : ''), W / 2, 222, '#5a3a22');
  if (res.li > res.li0) txt(c, 'AUFSTIEG: ' + L.n + '-Liga!', W / 2, 252, 30, L.c);
  else if (res.li < res.li0) txt(c, 'Abstieg in die ' + L.n + '-Liga', W / 2, 252, 24, '#c0392b', 'center', '#d9c294');
  coin(c, W / 2 - 130, 290, 13); txt(c, '+' + res.gold + ' Gold', W / 2 - 110, 291, 26, '#ffe14d', 'left');
  crown(c, W / 2 + 50, 290, 1.1); txt(c, '+' + res.kr + ' Kronen', W / 2 + 72, 291, 26, '#ffe14d', 'left');
  // Truhen-Balken läuft vom alten zum neuen Stand; ist er voll geworden, gibt es die Truhe der aktuellen Liga
  const at = Math.min(1, Math.max(0, (T - (res.t0 || 0) - 0.3) / 1.2)), shown = res.cb0 + res.add * at, full = res.nch && shown >= CB_FULL;
  chestIcon(c, W / 2 - 200, 352, 0.3, res.li, full ? 0.4 : 0, full && at < 1 ? 3 : 0);
  chestBar(c, W / 2 - 160, 330, 320, full ? (at >= 1 ? res.cb : CB_FULL) : shown % CB_FULL, res.li, full);
  if (res.nch) txt(c, (res.nch > 1 ? res.nch + ' × ' : '') + CHEST[res.chest] + ' erhalten!', W / 2, 366, 22, '#2f7de1', 'center', '#d9c294');
  else small(c, 'Truhen-Balken +' + res.add + (res.win ? '' : ' · Bei der Niederlage verlierst du nur wenige Punkte.'), W / 2, 366, '#5a3a22', 'center', 14);
  button(c, W / 2 - 230, 396, 140, 58, 'Rangliste', '#8a6a4a', () => go('ranked'), {size:22});
  if (save.chests.length) button(c, W / 2 - 75, 396, 150, 58, 'Truhe öffnen', '#3f8a30', () => openChestScene('ranked'), {size:22});
  else button(c, W / 2 - 75, 396, 150, 58, 'Fähigkeitsbaum', '#b8862b', () => go('krieger'), {size:20});
  button(c, W / 2 + 90, 396, 140, 58, 'Nächster', '#c0392b', startSearch, {size:24});
}
let CH = null, chestBack = 'ranked';
function openChestScene(from) {
  if (!save.chests.length) return;
  CH = {tier:save.chests[0], ph:0, t:0, r:null}; chestBack = from || 'ranked'; B = null; res = null; scene = 'chest';
}
function sceneChest(c, dt) {
  drawSky(c, T); c.fillStyle = 'rgba(10,6,4,.72)'; FULL(c);
  CH.t += dt;
  const tier = CH.tier;
  if (CH.ph === 0) {
    txt(c, CHEST[tier], W / 2, 64, 46, CHEST_COL[tier]);
    chestIcon(c, W / 2, 290 + Math.sin(T * 2) * 4, 1.5, tier, 0, Math.sin(T * 9) > 0.93 ? 4 : 0);
    txt(c, 'Tippen zum Öffnen', W / 2, 430, 30, '#fff');
    small(c, 'Chancen: ' + chestOdds(tier).map((p, i) => RAR[i] + ' ' + (Math.round(p * 1000) / 10) + ' %').join(' · '), W / 2, 466, '#e6d3a8', 'center', 13);
    small(c, 'Inhalt: Gold, ' + CHEST_KR[tier] + ' Kronen und ' + (CASTLE_CH[tier] ? 'ein Krieger-Skin oder Burg-Skin' : 'ein Krieger-Skin'), W / 2, 486, '#e6d3a8', 'center', 13);
    small(c, pityLeft(save) === 1 ? 'Diese Truhe ist garantiert mindestens Episch!' : 'Garantie: spätestens in ' + pityLeft(save) + ' Truhen mindestens Episch', W / 2, 506, pityLeft(save) === 1 ? '#ffb02e' : '#b9a6d0', 'center', 13);
    btns.push({x:-EX, y:-EY, w:W + 2 * EX, h:H + 2 * EY, fn:() => { CH.ph = 1; CH.t = 0; sfx('chest'); }});
    button(c, 20, 478, 150, 50, 'Später', '#8a6a4a', () => go(chestBack), {size:22});
  } else if (CH.ph === 1) {
    chestIcon(c, W / 2, 290, 1.5, tier, 0, 5 + CH.t * 16);
    if (CH.t > 0.4 && !CH.s2) { CH.s2 = 1; sfx('chest'); }
    if (CH.t > 0.95) {
      CH.ph = 2; CH.t = 0; save.chests.shift(); CH.r = openChest(save, tier); store(); sfx('chestopen');
      if (CH.r.rar >= 2 && !CH.r.dup) setTimeout(() => sfx('chestrare'), 260);
      if (CH.r.kr) setTimeout(() => sfx('buy'), 520);
    }
  } else {
    const r = CH.r, col = RAR_COL[r.rar], q = Math.min(1, CH.t / 0.5), big = r.k === 'ritter' || r.k === 'drache' || r.k === 'katapult';
    c.save(); c.translate(W / 2, 300); c.rotate(T * 0.25);
    for (let i = 0; i < 14; i++) { c.rotate(TAU / 14); c.globalAlpha = (0.16 + r.rar * 0.05) * q; poly(c, [0, 0, -34, -520, 34, -520]); c.fillStyle = col; c.fill(); }
    c.restore(); c.globalAlpha = 1;
    chestIcon(c, W / 2, 392, 1.05, tier, Math.min(1, CH.t / 0.25), 0);
    const grow = 0.4 + 0.6 * Math.min(1, CH.t / 0.6);
    if (r.cs) castlePreview(c, W / 2, lerp(440, 400, Math.min(1, CH.t / 0.6)), 0.82 * grow, r.cs);
    else drawUnit(c, {k:r.k, side:1, x:0, y:0, anim:T, walk:false, atk:0, hit:0, hp:1, max:1, icon:1, skin:r.skin}, W / 2 - (r.k === 'drache' ? 10 : 0), lerp(380, 300, Math.min(1, CH.t / 0.6)), (big ? 1.25 : 1.75) * grow);
    txt(c, RAR[r.rar] + '!' + (r.pity ? ' (Garantie)' : ''), W / 2, 56, 44, col);
    txt(c, r.cs ? 'Neuer Burg-Skin: ' + CASTLE_BY[r.cs].n : (r.dup ? 'Doppelt: ' : 'Neuer Skin: ') + SKIN_BY[r.skin].n + ' für ' + UNITS[r.k].name, W / 2, 98, 28, '#fff');
    const gs = '+' + r.gold + ' Gold' + (r.dup ? ' (inkl. ' + DUP_GOLD[r.rar] + ' für Doppelte)' : '');
    c.font = '22px ' + FONT; const gw = c.measureText(gs).width, x0 = W / 2 - (gw + 150) / 2;
    coin(c, x0 + 12, 136, 12); txt(c, gs, x0 + 30, 137, 22, '#ffe14d', 'left');
    crown(c, x0 + gw + 52, 136, 1); txt(c, '+' + r.kr + ' Kronen', x0 + gw + 70, 137, 22, '#ffe14d', 'left');
    if (CH.t > 0.6) {
      if (r.cs) { if (save.cs !== r.cs) button(c, W / 2 - 340, 466, 210, 58, 'Ausrüsten', '#b8862b', () => { save.cs = r.cs; store(); sfx('buy'); }, {size:24}); else txt(c, 'Ausgerüstet!', W / 2 - 235, 495, 24, '#5fe06b'); }
      else if (!r.dup && save.skin[r.k] !== r.skin) button(c, W / 2 - 340, 466, 210, 58, 'Ausrüsten', '#b8862b', () => { save.skin[r.k] = r.skin; store(); sfx('buy'); }, {size:24});
      else if (!r.dup) txt(c, 'Ausgerüstet!', W / 2 - 235, 495, 24, '#5fe06b');
      if (save.chests.length) button(c, W / 2 - 105, 466, 210, 58, 'Nächste (' + save.chests.length + ')', '#3f8a30', () => openChestScene(chestBack), {size:24});
      button(c, W / 2 + 130, 466, 210, 58, 'Fertig', '#8a6a4a', () => go(chestBack), {size:24});
    }
  }
}

// ----- Burg und Titel (rein optisch) -----
function scenePracht(c, dt) {
  drawSky(c, T); c.fillStyle = 'rgba(20,12,6,.55)'; FULL(c);
  txt(c, 'Burg und Titel', W / 2, 32, 44, '#ffe14d');
  kronenBadge(c, W - 166, 8);
  panel(c, 20, 62, 560, 404);
  txt(c, 'Burg-Skins', 300, 86, 24, '#5a3a22', 'center', '#d9c294');
  const list = [{id:'', n:'Steinburg', r:0}].concat(CASTLES);
  list.forEach((o, i) => {
    const x = 34 + i * 108, y = 106, w = 100, h = 196, own = !o.id || save.csk.includes(o.id), on = (save.cs || '') === o.id;
    rr(c, x, y, w, h, 12); P(c, on ? '#cfe8b0' : '#e6d3a8', on ? 4 : 2.5);
    c.save(); rr(c, x + 2, y + 2, w - 4, h - 4, 10); c.clip(); castlePreview(c, x + w / 2, y + 150, 0.44, o.id); c.restore();
    if (!own) { rr(c, x, y, w, h, 12); c.fillStyle = 'rgba(30,20,12,.6)'; c.fill(); txt(c, '?', x + w / 2, y + 80, 44, '#e6d3a8'); }
    txt(c, o.n, x + w / 2, y + 168, o.n.length > 10 ? 14 : 16, own ? '#5a3a22' : '#e6d3a8', 'center', own ? '#e6d3a8' : OL);
    small(c, on ? 'Aktiv' : own ? 'Tippen' : RAR[o.r], x + w / 2, y + 186, on ? '#3f8a30' : own ? '#8a6a4a' : RAR_COL[o.r], 'center', 12);
    if (own && !on) btns.push({x, y, w, h, fn:() => { save.cs = o.id; store(); sfx('buy'); }});
  });
  wrapText(c, 'Burg-Skins gibt es nur in Platin- (5 %), Diamant- (10 %), Meister- (14 %) und Legendentruhen (18 %). Rein optisch, auch im Duell sichtbar.', 300, 322, 520, 17, '#5a3a22', 14, 'center');
  const pl = pityLeft(save), pr = (PITY - pl) / (PITY - 1);
  txt(c, 'Garantie', 300, 370, 20, '#7a2fb0', 'center', '#d9c294');
  rr(c, 90, 386, 420, 18, 9); P(c, '#3a2a22', 2); rr(c, 92, 388, 416 * Math.max(0.03, Math.min(1, pr)), 14, 7); c.fillStyle = '#b45ee0'; c.fill();
  small(c, pl === 1 ? 'Die nächste Truhe ist garantiert mindestens Episch!' : 'Spätestens in ' + pl + ' Truhen gibt es mindestens Episch.', 300, 420, '#5a3a22', 'center', 14);
  small(c, 'Kronen je Truhe: ' + LEAGUES.map((L, i) => L.n + ' ' + CHEST_KR[i]).slice(0, 5).join(' · '), 300, 440, '#8a6a4a', 'center', 11);
  small(c, LEAGUES.map((L, i) => L.n + ' ' + CHEST_KR[i]).slice(5).join(' · '), 300, 454, '#8a6a4a', 'center', 11);
  panel(c, 600, 62, 340, 404);
  txt(c, 'Titel', 770, 86, 24, '#5a3a22', 'center', '#d9c294');
  const tis = (save.tis || []).slice().sort((a, b) => titleLi(b) - titleLi(a) || +b.split('-')[1] - +a.split('-')[1]);
  if (!tis.length) {
    const now = Date.now(), days = Math.max(0, Math.ceil((seasonEnds(now) - now) / 864e5));
    wrapText(c, 'Noch keine Titel. Am Saisonende bekommst du einen Titel für deine beste Liga, zum Beispiel «Legende S' + seasonOf(now) + '». Er erscheint neben deinem Namen in der Bestenliste und im Duell.', 770, 150, 300, 20, '#5a3a22', 15, 'center');
    titleTag(c, 770, 300, (LEAGUES.length - 1) + '-' + seasonOf(now), 16, 'center');
    small(c, 'Saison ' + seasonOf(now) + ' endet in ' + days + (days === 1 ? ' Tag' : ' Tagen'), 770, 340, '#7a2fb0', 'center', 14);
  } else {
    [''].concat(tis).slice(0, 10).forEach((t, i) => {
      const y = 118 + i * 34, on = (save.ti || '') === t;
      rr(c, 616, y - 14, 308, 28, 8); c.fillStyle = on ? 'rgba(95,224,107,.45)' : 'rgba(255,255,255,.25)'; c.fill();
      if (t) titleTag(c, 630, y, t, 15, 'left'); else small(c, 'Kein Titel', 640, y, '#5a3a22', 'left', 15);
      small(c, on ? 'Aktiv' : 'Tragen', 910, y, on ? '#3f8a30' : '#8a6a4a', 'right', 13);
      if (!on) btns.push({x:616, y:y - 14, w:308, h:28, fn:() => { save.ti = t; store(); sfx('click'); topPush(); }});
    });
  }
  button(c, 20, 478, 150, 52, 'Zurück', '#8a6a4a', () => go('ranked'), {size:24});
}

// ----- Gegner ansehen (Duell und Rangliste) -----
let oppView = false;
function botLvTxt(lo) { const v = lo.deck.map(k => lo.ul[k] || 1), a = Math.min(...v), b = Math.max(...v); return a === b ? String(a) : a + '–' + b; }
function closeOpp() { oppView = false; if (B && B.rk) paused = false; }
function drawOpp(c, b) {
  const lo = b.oppLo, name = b.rk ? b.rk.name : NET.oppName, rk = !!b.rk;
  c.fillStyle = 'rgba(20,12,6,.7)'; FULL(c);
  panel(c, 20, 14, 920, 512);
  txt(c, shortName(name), 44, 44, 32, '#c0392b', 'left', '#d9c294');
  if (lo.ti) { c.font = '32px ' + FONT; titleTag(c, 56 + c.measureText(shortName(name)).width, 44, lo.ti, 14, 'left'); }
  small(c, rk ? LEAGUES[b.rk.li].n + '-Liga · ' + b.rk.rp + ' Punkte · Bot · Krieger Stufe ' + botLvTxt(lo) : 'Feldzug-Level ' + lo.max + ' · Mauern ' + lo.up.mauer + ' · Schatzkammer ' + lo.up.schatz + ' · Kaserne ' + lo.up.kaserne + ' · Bogenturm ' + lo.up.turm, 44, 72, '#5a3a22', 'left', 14);
  button(c, 776, 26, 150, 44, 'Schliessen', '#3f8a30', closeOpp, {size:22});
  lo.deck.slice(0, DECK).forEach((k, i) => {
    const x = 34 + (i % 4) * 226, y = 90 + ((i / 4) | 0) * 214, w = 216, h = 204, d = UNITS[k], big = k === 'ritter' || k === 'drache' || k === 'katapult';
    const lv = lo.ul[k] || 1, a = lo.tr[k] || trNew(), used = trUsed(a);
    rr(c, x, y, w, h, 12); P(c, '#e6d3a8', 2.5);
    c.save(); rr(c, x + 2, y + 2, 80, 90, 10); c.clip();
    drawUnit(c, {k, side:1, x:0, y:0, anim:T, walk:false, atk:0, hit:0, hp:1, max:1, icon:1, skin:lo.skin[k] || ''}, x + 42 - (k === 'drache' ? 6 : 0), y + 84, big ? 0.55 : 0.78);
    c.restore();
    txt(c, d.name, x + 148, y + 20, d.name.length > 11 ? 15 : 19, '#5a3a22', 'center', '#e6d3a8');
    circ(c, x + 108, y + 46, 13); P(c, '#2f7de1', 2); txt(c, String(lv), x + 108, y + 47, 15, '#fff');
    small(c, 'Stufe ' + lv, x + 126, y + 46, '#5a3a22', 'left', 12);
    if (lo.skin[k]) { const sk = SKIN_BY[lo.skin[k]]; rr(c, x + 100, y + 78, 108, 15, 7); c.fillStyle = RAR_COL[sk.r]; c.fill(); small(c, 'Skin ' + sk.n, x + 154, y + 86, '#2a1a12', 'center', 10); }
    small(c, used + ' Skillpunkte', x + 126, y + 66, '#7a2fb0', 'left', 12);
    skillIcon(c, x + 14, y + 106, 8, '#e0442f'); small(c, SKILLS[k].n, x + 26, y + 106, '#c0392b', 'left', 13);
    TREES[k].forEach((br, bi) => {
      const yy = y + 130 + bi * 22, pts = a[bi * 3] + a[bi * 3 + 1] + a[bi * 3 + 2];
      rr(c, x + 8, yy - 9, 8, 18, 3); c.fillStyle = br.c; c.fill();
      small(c, br.n, x + 22, yy, pts ? '#2a1a12' : '#9a8a70', 'left', 12);
      for (let j = 0; j < 6; j++) { circ(c, x + 112 + j * 11, yy, 4); c.fillStyle = j < pts ? br.c : '#cbb994'; c.fill(); }
      if (a[bi * 3 + 2]) txt(c, '★', x + 186, yy + 1, 14, '#c0392b');
    });
    const caps = TREES[k].filter((br, bi) => a[bi * 3 + 2]).map(br => br.nodes[2].n);
    small(c, caps.length ? '★ ' + caps.join(', ') : 'kein Meister-Skill', x + w / 2, y + h - 12, caps.length ? '#c0392b' : '#9a8a70', 'center', 12);
    btns.push({x, y, w, h, fn:closeOpp});
  });
  btns.push({x:776, y:26, w:150, h:44, fn:closeOpp});
}

// ---------- Tutorial: Live-Führung durch Einsetzen, Aufwerten und Skillen ----------
// Beim ersten Feldzug-Kampf automatisch (save.seen.tut), danach jederzeit über «Tutorial» im Hauptmenü.
// Jeder Schritt hebt einen echten Knopf hervor; nur dieser (und «Überspringen») reagiert.
let TUT = null;
function tutStart(replay) {
  TUT = {i:0, replay, k:'bauer', t:0, gift:0};
  if (replay) { go('title'); startLevel(1); }
}
function tutEnd() { TUT = null; if (!save.seen.tut) { save.seen.tut = 1; store(); } }
function tutHold() { return !!(TUT && TUT.i < 3 && scene === 'battle' && B && !res); }
function tutNext() { TUT.i++; TUT.t = 0; TUT.enter = false; }
function tutPick() { // welcher Krieger wird aufgewertet: zuerst der Bauer, sonst der erste, der noch steigen kann
  const ok = ORDER.filter(k => UNITS[k].unlock <= save.max && (save.ul[k] || 1) < UMAX);
  return ok.find(k => save.kronen >= unitCost(k, save.ul[k] || 1)) || ok[0] || 'bauer';
}
function tutNode(k) { const a = save.tr[k], pts = spFor(save.ul[k] || 1); for (let i = 0; i < 9; i++) if (trCan(a, i, pts)) return i; return -1; }
// Schritte: {sc: Szene passt?, id: Ziel-Knopf (oder Liste), s: Text, tap: Ziel tippen schaltet weiter}
const TUT_STEPS = [
  {sc:() => scene === 'battle' && B && !res, id:() => Object.keys(UIR).find(i => i.startsWith('card_')), tap:true,
   h:'Krieger einsetzen', s:() => 'Unten sind deine Krieger. Tippe auf die Karte, um einen Krieger in die Schlacht zu schicken!'},
  {sc:() => scene === 'battle' && B && !res, id:() => 'coins',
   h:'Münzen', s:() => 'Jeder Krieger kostet Münzen (Zahl unten auf der Karte). Münzen kommen laufend dazu, und für jeden besiegten Feind gibt es mehr.'},
  {sc:() => scene === 'battle' && B && !res, id:() => null,
   h:'Los geht\'s', s:() => 'Zerstöre die Feindesburg rechts! Schick laufend Krieger los. Nach dem Kampf zeige ich dir, wie du sie stärker machst.' + (TUT.replay ? ' (Verlassen geht über II und Aufgeben.)' : '')},
  {wait:true}, // Kampf läuft frei, bis er vorbei ist
  {sc:() => (scene === 'battle' && res && !res.rk && !res.ai && !res.pvp) || scene === 'map' || scene === 'title', id:() => ['res_shop', 'map_shop', 'menu_shop'].find(i => UIR[i]), tap:true,
   h:'Krieger aufwerten', s:() => 'Für jeden Kampf bekommst du Kronen. Damit machst du deine Krieger stärker. Tippe auf «Ausbauen».'},
  {sc:() => scene === 'shop', id:() => 'tab_unit', tap:true, skip:() => shopTab === 'unit',
   h:'Reiter Kämpfer', s:() => 'Hier verbesserst du jeden Krieger einzeln. Tippe auf den Reiter «Kämpfer».'},
  {sc:() => scene === 'shop' && shopTab === 'unit', id:() => 'up_' + TUT.k, tap:() => !!(UIR['up_' + TUT.k] && UIR['up_' + TUT.k].b),
   enter:() => {
     TUT.k = tutPick(); const l = save.ul[TUT.k] || 1, cost = unitCost(TUT.k, l);
     if (!save.seen.tut && l < UMAX && save.kronen < cost) { TUT.gift = cost - save.kronen; save.kronen = cost; store(); }
   },
   h:'Stufe erhöhen', s:() => {
     const k = TUT.k, l = save.ul[k] || 1, cost = unitCost(k, l), n = UNITS[k].name;
     if (l >= UMAX) return n + ' ist schon auf der höchsten Stufe. Hier steigerst du sonst mit Kronen die Stufe: mehr Leben und Schaden.';
     if (save.kronen < cost) return 'Für Stufe ' + (l + 1) + ' braucht ' + n + ' ' + cost + ' Kronen. Du hast ' + save.kronen + '. Kronen gibt es für jeden Kampf, dann tippst du hier.';
     return (TUT.gift ? 'Geschenk: ' + TUT.gift + ' Kronen! ' : '') + 'Tippe auf den grünen Knopf: ' + n + ' steigt auf Stufe ' + (l + 1) + '. Mehr Leben, mehr Schaden, und alle 2 Stufen gibt es 1 Skillpunkt.';
   }},
  {sc:() => scene === 'shop', id:() => 'shop_back', tap:true,
   h:'Zum Fähigkeitsbaum', s:() => 'Stark! Skillpunkte setzt du im Fähigkeitsbaum ein. Tippe auf «Zurück» ins Hauptmenü.'},
  {sc:() => scene === 'title', id:() => 'menu_tree', tap:true, after:() => { kSel = TUT.k; kTab = 'baum'; },
   h:'Fähigkeitsbaum', s:() => 'Tippe auf «Fähigkeitsbaum».'},
  {sc:() => scene === 'krieger', id:() => { const n = tutNode(TUT.k); return n >= 0 ? 'node_' + TUT.k + '_' + n : null; }, tap:() => tutNode(TUT.k) >= 0,
   enter:() => { kSel = TUT.k; kTab = 'baum'; },
   h:'Skillen', s:() => tutNode(TUT.k) >= 0 ? 'Jeder Krieger hat 3 Äste. Tippe auf die grün umrandete Fähigkeit, um deinen Skillpunkt einzusetzen.'
     : UNITS[TUT.k].name + ' hat gerade keinen freien Skillpunkt. Neue Punkte gibt es alle 2 Stufen. Grün umrandete Felder kannst du antippen.'},
  {sc:() => scene === 'krieger', id:() => null, last:true,
   h:'Geschafft!', s:() => '★-Fähigkeiten brauchen 3 Punkte im selben Ast. «Zurücksetzen» verteilt alle Punkte neu. Die Führung findest du jederzeit im Hauptmenü unter «Tutorial».'}
];
function tutDraw(c, dt) {
  const st = TUT_STEPS[TUT.i];
  if (!st) { tutEnd(); return; }
  if (st.wait) { if (scene !== 'battle' || res) tutNext(); return; }
  if (!st.sc()) return; // falscher Bildschirm: Führung wartet (z. B. Einstellungen offen)
  if (!TUT.enter) { TUT.enter = true; if (st.enter) st.enter(); }
  if (st.skip && st.skip()) { tutNext(); return; }
  TUT.t += dt;
  const id = st.id(), r = id && UIR[id], tapOk = r && r.b && (typeof st.tap === 'function' ? st.tap() : st.tap);
  // abdunkeln, Ziel ausgespart
  const a = Math.min(1, TUT.t * 4), pad = 6;
  c.save(); c.globalAlpha = 0.62 * a; c.fillStyle = '#0c0705';
  c.beginPath(); c.rect(-EX, -EY, W + 2 * EX, H + 2 * EY);
  if (r) { if (c.roundRect) c.roundRect(r.x - pad, r.y - pad, r.w + 2 * pad, r.h + 2 * pad, 14); else c.rect(r.x - pad, r.y - pad, r.w + 2 * pad, r.h + 2 * pad); }
  c.fill('evenodd'); c.restore();
  if (r) { // pulsierender Rahmen und Zeigefinger
    const p = 0.5 + 0.5 * Math.sin(T * 6);
    rr(c, r.x - pad, r.y - pad, r.w + 2 * pad, r.h + 2 * pad, 14); c.lineWidth = 3 + p * 3; c.strokeStyle = '#ffe14d'; c.stroke();
    const up = r.y + r.h / 2 > H / 2, cx = r.x + r.w / 2, bob = Math.sin(T * 6) * 7;
    c.save(); c.translate(cx, up ? r.y - pad - 14 - bob : r.y + r.h + pad + 14 + bob); if (!up) c.rotate(Math.PI);
    poly(c, [0, 0, -16, -20, -7, -20, -7, -42, 7, -42, 7, -20, 16, -20]); P(c, '#ffe14d', 3); c.restore();
  }
  // Sprechblase
  const pw = 600, ph = st.last ? 150 : 128, top = r ? r.y + r.h / 2 > H / 2 : false;
  let py = r ? (top ? Math.max(70, r.y - ph - 70) : Math.min(H - ph - 10, r.y + r.h + 70)) : H / 2 - ph / 2;
  if (r && top && py + ph > r.y - 60) py = Math.max(8, r.y - ph - 62);
  const px = W / 2 - pw / 2;
  panel(c, px, py, pw, ph, '#f6ecd2');
  txt(c, st.h, px + 22, py + 22, 24, '#c0392b', 'left', '#f6ecd2');
  const vis = TUT_STEPS.filter(q => !q.wait);
  small(c, 'Tutorial · ' + (vis.indexOf(st) + 1) + ' / ' + vis.length, px + pw - 20, py + 20, '#8a6a4a', 'right', 12);
  wrapText(c, st.s(), px + 22, py + 50, pw - 44, 19, '#2a1a12', 16);
  // nur Ziel und Tutorial-Knöpfe sind aktiv
  const keep = [];
  if (tapOk) keep.push({x:r.x, y:r.y, w:r.w, h:r.h, fn:() => { r.b.fn(); if (st.after) st.after(); tutNext(); }});
  btns = keep;
  if (!st.last) button(c, px + pw - 150, py + ph - 42, 132, 32, 'Überspringen', '#8a6a4a', () => { tutEnd(); }, {size:16});
  if (!tapOk) button(c, px + pw - (st.last ? 150 : 290), py + ph - 42, st.last ? 132 : 128, 32, st.last ? 'Los geht\'s!' : 'Weiter', '#3f8a30', () => { if (st.last) tutEnd(); else { if (st.after) st.after(); tutNext(); } }, {size:18});
  else small(c, 'Tippe auf den leuchtenden Knopf', px + 22, py + ph - 24, '#3f8a30', 'left', 13);
}

// Auto-Update (nur Webseite): build.sh schreibt version.json + window.CR_VER. Neue Version wird nur in ruhigen Menüs geladen, nie im Kampf/Duell.
const UPD = {v:(typeof window.CR_VER === 'string' && window.CR_VER) || '', next:'', busy:false, t:0, last:0};
if (UPD.v && /[?&]v=/.test(location.search)) { try { history.replaceState(null, '', location.pathname + location.hash); } catch (e) {} }
async function updCheck() {
  if (!UPD.v || UPD.next || navigator.onLine === false) return;
  const now = Date.now(); if (now - UPD.last < 20000) return; UPD.last = now;
  try {
    const r = await fetch('version.json?t=' + now, {cache:'no-store'});
    if (!r.ok) return;
    const j = await r.json();
    if (!(j && typeof j.v === 'string' && j.v && j.v !== UPD.v)) return;
    // Schutz vor Neulade-Schleife, falls der Server kurz noch die alte Seite liefert: gleiche Version höchstens alle 10 Min versuchen
    let tr = null; try { tr = JSON.parse(sessionStorage.getItem('cr_upd') || 'null'); } catch (e) {}
    if (tr && tr.v === j.v && now - tr.t < 600000) return;
    UPD.next = j.v;
  } catch (e) {}
}
function updSafe() {
  if (showSet || deckEd || TUT || DLG.classList.contains('on')) return false;
  if (!['title', 'map', 'shop', 'krieger', 'ranked', 'top', 'online', 'pracht'].includes(scene)) return false;
  if (NET.match || NET.mr || NET.joining || NET.hosting || NET.invite || NET.chal || NET.acc) return false;
  return true;
}
async function updGo() {
  if (UPD.busy) return; UPD.busy = true;
  store(); optStore();
  for (let i = 0; i < 40 && cloudBusy; i++) await new Promise(r => setTimeout(r, 200)); // Cloud-Speichern abwarten (max. 8 s)
  if (!updSafe()) { UPD.busy = false; UPD.t = 0; return; }
  try { sessionStorage.setItem('cr_upd', JSON.stringify({v:UPD.next, t:Date.now()})); } catch (e) {}
  location.replace(location.pathname + '?v=' + encodeURIComponent(UPD.next));
}
function updTick(c, dt) {
  if (!UPD.next) return;
  if (!updSafe()) { UPD.t = 0; if (scene === 'battle' && res) small(c, 'Neue Version bereit – sie wird im Menü geladen.', W / 2, 14, '#ffe14d', 'center', 14); return; }
  UPD.t += dt;
  rr(c, W / 2 - 170, 6, 340, 34, 17); c.fillStyle = 'rgba(20,12,8,.85)'; c.fill();
  small(c, 'Neue Version – Spiel wird neu geladen …', W / 2, 23, '#ffe14d', 'center', 16);
  if (UPD.t > 1.5) updGo();
}
if (UPD.v) {
  setInterval(updCheck, 120000); setTimeout(updCheck, 15000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) { UPD.last = 0; updCheck(); } });
  window.addEventListener('online', () => { UPD.last = 0; updCheck(); });
}

let last = performance.now();
function frame(now) {
  if (!OPT.gfx && now - last < 30) { requestAnimationFrame(frame); return; }
  const dt = Math.min(0.05, (now - last) / 1000); last = now; T += dt;
  btns = []; UIR = {};
  ctx.setTransform(scale * DPR, 0, 0, scale * DPR, EX * scale * DPR, EY * scale * DPR);
  ctx.fillStyle = '#120d22'; FULL(ctx);
  if (scene === 'battle' && B) sceneBattle(ctx, dt);
  else if (scene === 'map') sceneMap(ctx);
  else if (scene === 'shop') sceneShop(ctx);
  else if (scene === 'online') sceneOnline(ctx);
  else if (scene === 'netwait') sceneNetWait(ctx, dt);
  else if (scene === 'krieger') sceneKrieger(ctx, dt);
  else if (scene === 'ranked') sceneRanked(ctx, dt);
  else if (scene === 'top') sceneTop(ctx, dt);
  else if (scene === 'admin') sceneAdmin(ctx, dt);
  else if (scene === 'search') sceneSearch(ctx, dt);
  else if (scene === 'chest') sceneChest(ctx, dt);
  else if (scene === 'pracht') scenePracht(ctx, dt);
  else sceneTitle(ctx, dt);
  if (showSet) drawSettings(ctx); else if (deckEd) drawDeckEd(ctx, dt); else if (!DLG.classList.contains('on')) { gearBtn(ctx); if (TUT) tutDraw(ctx, dt); }
  updTick(ctx, dt);
  requestAnimationFrame(frame);
}
resize();
const fontReady = document.fonts && document.fonts.load ? Promise.race([document.fonts.load('40px Bangers'), new Promise(r => setTimeout(r, 2500))]) : Promise.resolve();
fontReady.then(() => { document.getElementById('loading').remove(); requestAnimationFrame(frame); });
netInit().catch(() => { NET.ready = true; });
