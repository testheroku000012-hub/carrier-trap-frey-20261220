// Layered Canvas2D pseudo-3D rendering: dusk/night/dawn ocean, pitching carrier,
// chase-view jet, meatball, and a lit instrument panel + big HUD readouts.
import { W, H, HORIZON, LEGS } from './config.js';
import { meatball } from './logic.js';

function rng(seed) { let a = seed >>> 0; return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;

function poly(c, pts, fill) { c.beginPath(); pts.forEach((p, i) => i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])); c.closePath(); c.fillStyle = fill; c.fill(); }
function line(c, x1, y1, x2, y2, stroke, w = 2) { c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.strokeStyle = stroke; c.lineWidth = w; c.stroke(); }
function text(c, s, x, y, size, color, align = 'left', bold = true) {
  c.font = `${bold ? '700 ' : ''}${size}px "Segoe UI", Arial, sans-serif`;
  c.textAlign = align; c.textBaseline = 'middle';
  c.fillStyle = 'rgba(0,0,0,.55)'; c.fillText(s, x + 2, y + 2);
  c.fillStyle = color; c.fillText(s, x, y);
}

export function deckGeom(st) {
  const dist = Math.max(-120, st.dist);
  const k = clamp(1180 / (dist + 430), 0.36, 3.1);
  const pitch = Math.sin(st.time * 0.9 + st.legIndex * 2) * st.leg.pitchAmp;
  const cx = 640 - st.lat * 300 * clamp(k / 2, 0.3, 1.15);
  const rampY = clamp(326 + 80 * k + pitch * 4 * k, 350, 612);
  const bowY = rampY - 138 * k;
  const rampHalf = Math.min(560, 142 * k), bowHalf = Math.min(380, 92 * k);
  const bowCx = cx + 34 * k; // angled deck slews to port visually
  return { k, cx, rampY, bowY, rampHalf, bowHalf, bowCx, pitch };
}
const deckPoint = (g, t, side) => [lerp(g.cx, g.bowCx, t) + side * lerp(g.rampHalf, g.bowHalf, t), lerp(g.rampY, g.bowY, t)];

function drawSky(c, st) {
  const leg = st.leg;
  const grad = c.createLinearGradient(0, 0, 0, HORIZON + 30);
  leg.sky.forEach((col, i) => grad.addColorStop(i / (leg.sky.length - 1), col));
  c.fillStyle = grad; c.fillRect(0, 0, W, HORIZON + 30);
  // stars
  if (leg.stars > 0) {
    const r = rng(42);
    for (let i = 0; i < 220; i++) {
      const x = r() * W, y = r() * HORIZON * 0.85, s = r();
      c.globalAlpha = leg.stars * (0.35 + 0.65 * s) * (0.7 + 0.3 * Math.sin(st.time * 2 + i));
      c.fillStyle = '#dfe9ff'; c.fillRect(x, y, s > 0.9 ? 2.4 : 1.4, s > 0.9 ? 2.4 : 1.4);
    }
    c.globalAlpha = 1;
  }
  // sun / moon with glow
  const sx = leg.sun.x * W, sy = leg.sun.y * H;
  const glow = c.createRadialGradient(sx, sy, 4, sx, sy, leg.sun.r * 4.2);
  glow.addColorStop(0, leg.sun.glow); glow.addColorStop(1, 'rgba(0,0,0,0)');
  c.fillStyle = glow; c.fillRect(sx - 260, sy - 260, 520, 520);
  c.beginPath(); c.arc(sx, sy, leg.sun.r, 0, 7); c.fillStyle = leg.sun.color; c.fill();
  if (leg.sun.moon) { c.beginPath(); c.arc(sx + 13, sy - 7, leg.sun.r * 0.86, 0, 7); c.fillStyle = leg.sky[1]; c.fill(); }
  // clouds: layered lit puffs drifting
  const r = rng(7 + st.legIndex * 13);
  for (let i = 0; i < 15; i++) {
    const baseX = r() * (W + 300) - 150, y = 36 + r() * 215, s = 0.5 + r() * 1.15;
    const x = ((baseX + st.time * (4 + s * 5)) % (W + 340)) - 170;
    for (let p = 0; p < 5; p++) {
      const px = x + (p - 2) * 34 * s, py = y + Math.sin(p * 2.1 + i) * 7 * s, pr = (26 - Math.abs(p - 2) * 5) * s;
      c.beginPath(); c.ellipse(px, py, pr * 1.7, pr * 0.62, 0, 0, 7); c.fillStyle = leg.cloud; c.fill();
      c.beginPath(); c.ellipse(px, py + pr * 0.34, pr * 1.55, pr * 0.4, 0, 0, 7); c.fillStyle = leg.cloudLit; c.fill();
    }
  }
  // distant coast + lighthouse, both sides of the horizon
  const coast = st.legIndex === 1 ? '#0a1626' : '#33406b';
  poly(c, [[0, HORIZON + 4], [0, HORIZON - 26], [90, HORIZON - 44], [190, HORIZON - 30], [300, HORIZON - 12], [380, HORIZON + 4]], coast);
  poly(c, [[W, HORIZON + 4], [W, HORIZON - 20], [1150, HORIZON - 52], [1040, HORIZON - 34], [950, HORIZON - 10], [900, HORIZON + 4]], coast);
  const blink = (st.time % 2.4) < 0.35;
  c.fillStyle = '#e8e2d4'; c.fillRect(1136, HORIZON - 78, 9, 30);
  c.fillStyle = '#c33'; c.fillRect(1136, HORIZON - 70, 9, 6); c.fillRect(1136, HORIZON - 58, 9, 6);
  if (blink) { const g2 = c.createRadialGradient(1140, HORIZON - 82, 2, 1140, HORIZON - 82, 60); g2.addColorStop(0, 'rgba(255,240,180,.95)'); g2.addColorStop(1, 'rgba(255,240,180,0)'); c.fillStyle = g2; c.fillRect(1075, HORIZON - 145, 130, 130); }
}

function drawSea(c, st, g) {
  const leg = st.leg;
  const grad = c.createLinearGradient(0, HORIZON, 0, H);
  leg.sea.forEach((col, i) => grad.addColorStop(i / (leg.sea.length - 1), col));
  c.fillStyle = grad; c.fillRect(0, HORIZON, W, H - HORIZON);
  // sun glitter path
  const sx = leg.sun.x * W;
  const r = rng(99);
  for (let i = 0; i < 130; i++) {
    const y = HORIZON + 6 + Math.pow(r(), 1.6) * (H - HORIZON - 20);
    const spread = 30 + (y - HORIZON) * 0.55;
    const x = sx + (r() - 0.5) * 2 * spread + Math.sin(st.time * 1.7 + i * 3.1) * 6;
    c.globalAlpha = 0.12 + r() * 0.4 * (st.legIndex === 1 ? 0.5 : 1);
    c.fillStyle = st.legIndex === 1 ? '#bcd4f5' : '#ffcf8a';
    c.fillRect(x, y, 6 + r() * 26 * (y - HORIZON) / 300, 2);
  }
  c.globalAlpha = 1;
  // scrolling wave dashes (own motion over water)
  const r2 = rng(1234);
  for (let i = 0; i < 90; i++) {
    const seedY = r2(), x0 = r2() * W;
    const prog = (seedY + st.time * 0.028 * (0.4 + seedY)) % 1;
    const y = HORIZON + 8 + prog * prog * (H - HORIZON);
    const x = 640 + (x0 - 640) * (0.35 + prog * 1.15);
    c.globalAlpha = 0.05 + prog * 0.22;
    c.strokeStyle = '#cfe4ff'; c.lineWidth = 1 + prog * 2;
    c.beginPath(); c.moveTo(x, y); c.lineTo(x + 14 + prog * 46, y); c.stroke();
  }
  c.globalAlpha = 1;
  // carrier wake: foam V trailing toward viewer
  const wy = g.rampY + 30 * g.k;
  for (const s of [-1, 1]) {
    const grad2 = c.createLinearGradient(g.cx, wy, g.cx + s * 560, H);
    grad2.addColorStop(0, 'rgba(230,244,255,.5)'); grad2.addColorStop(1, 'rgba(230,244,255,0)');
    poly(c, [[g.cx + s * g.rampHalf * 0.55, wy], [g.cx + s * (g.rampHalf * 0.55 + 26 * g.k), wy + 8], [g.cx + s * 600, H], [g.cx + s * 430, H]], grad2);
  }
  const r3 = rng(555);
  for (let i = 0; i < 70; i++) {
    const p = r3(), y = wy + p * (H - wy), spread = g.rampHalf * 0.6 + p * 480;
    c.globalAlpha = 0.35 * (1 - p);
    c.fillStyle = '#eaf5ff';
    c.beginPath(); c.ellipse(g.cx + (r3() - 0.5) * 2 * spread, y, 8 + p * 42, 2.5 + p * 5, 0, 0, 7); c.fill();
  }
  c.globalAlpha = 1;
}

function drawCarrier(c, st, g) {
  const { k } = g, leg = st.leg;
  const night = st.legIndex === 1;
  // hull
  const hullBot = g.rampY + 46 * k;
  poly(c, [[g.cx - g.rampHalf * 1.02, g.rampY], [g.cx + g.rampHalf * 1.02, g.rampY],
           [g.cx + g.rampHalf * 0.72, hullBot], [g.cx - g.rampHalf * 0.72, hullBot]], night ? '#131c2a' : '#2c3648');
  poly(c, [[g.cx - g.rampHalf * 0.72, hullBot], [g.cx + g.rampHalf * 0.72, hullBot],
           [g.cx + g.rampHalf * 0.6, hullBot + 16 * k], [g.cx - g.rampHalf * 0.6, hullBot + 16 * k]], night ? '#0b1220' : '#1d2534');
  // hull number + stern lights
  if (k > 0.75) text(c, '73', g.cx, g.rampY + 30 * k, Math.min(44, 17 * k), 'rgba(235,242,255,.85)', 'center');
  for (let i = -4; i <= 4; i++) {
    c.beginPath(); c.arc(g.cx + i * g.rampHalf * 0.2, g.rampY + 6 * k, Math.max(1.6, 1.7 * k), 0, 7);
    c.fillStyle = leg.deckLight; c.fill();
  }
  // flight deck (angled strip)
  const corners = [deckPoint(g, 0, -1), deckPoint(g, 0, 1), deckPoint(g, 1, 1), deckPoint(g, 1, -1)];
  poly(c, corners, night ? '#1a2334' : '#39445a');
  // deck edge safety netting tint + edge lights
  for (const side of [-1, 1]) {
    for (let i = 0; i <= 16; i++) {
      const [x, y] = deckPoint(g, i / 16, side);
      c.beginPath(); c.arc(x, y, Math.max(1.5, 1.8 * k), 0, 7);
      c.fillStyle = side < 0 ? '#ff5a4e' : '#51ff8a'; c.globalAlpha = 0.9; c.fill(); c.globalAlpha = 1;
    }
  }
  // landing area markings: threshold bars, centerline dashes, foul lines
  for (let i = -3; i <= 3; i++) {
    const a = deckPoint(g, 0.015, i * 0.24), b = deckPoint(g, 0.09, i * 0.24);
    line(c, a[0], a[1], b[0], b[1], 'rgba(255,255,255,.92)', Math.max(2, 3.4 * k));
  }
  for (let i = 0; i < 9; i++) {
    const a = deckPoint(g, 0.12 + i * 0.095, 0), b = deckPoint(g, 0.165 + i * 0.095, 0);
    line(c, a[0], a[1], b[0], b[1], 'rgba(255,235,170,.95)', Math.max(2, 3 * k));
  }
  for (const side of [-0.86, 0.86]) {
    const a = deckPoint(g, 0.02, side), b = deckPoint(g, 0.98, side);
    line(c, a[0], a[1], b[0], b[1], 'rgba(255,90,78,.75)', Math.max(1.5, 2 * k));
  }
  // arresting wires 1-4 with numbers
  const wireT = [0.20, 0.36, 0.52, 0.68];
  wireT.forEach((t, i) => {
    const a = deckPoint(g, t, -0.92), b = deckPoint(g, t, 0.92);
    const caught = st.phase === 'trap' && st.wire === i + 1;
    line(c, a[0], a[1], b[0], b[1], caught ? '#ffe14e' : 'rgba(220,230,245,.95)', Math.max(2, (caught ? 5 : 3) * k));
    if (k > 0.65) {
      const [nx, ny] = deckPoint(g, t, -1.06);
      text(c, String(i + 1), nx, ny, Math.min(34, 13 * k), caught ? '#ffe14e' : '#eaf2ff', 'center');
    }
    // wire supports
    for (const s of [-0.92, 0.92]) { const [x, y] = deckPoint(g, t, s); c.fillStyle = '#ffd24e'; c.fillRect(x - 2.5 * k, y - 2.5 * k, 5 * k, 5 * k); }
  });
  // parked jets silhouettes on bow + deck crew dots
  if (k > 0.55) {
    for (const [t, s, col] of [[0.86, -0.55, '#232f45'], [0.93, 0.35, '#27334c'], [0.78, 0.62, '#202b40']]) {
      const [x, y] = deckPoint(g, t, s), u = k * 0.45;
      poly(c, [[x, y - 26 * u], [x + 7 * u, y - 4 * u], [x + 30 * u, y + 12 * u], [x + 9 * u, y + 12 * u], [x + 6 * u, y + 22 * u], [x - 6 * u, y + 22 * u], [x - 9 * u, y + 12 * u], [x - 30 * u, y + 12 * u], [x - 7 * u, y - 4 * u]], col);
    }
    const r = rng(31);
    const crewCols = ['#ffd24e', '#ff5a4e', '#51ff8a', '#eaf2ff', '#4ec9ff'];
    for (let i = 0; i < 26; i++) {
      const [x, y] = deckPoint(g, 0.1 + r() * 0.85, (r() - 0.5) * 1.7);
      c.beginPath(); c.arc(x, y, Math.max(1.4, Math.min(4, 1.9 * k)), 0, 7); c.fillStyle = crewCols[i % 5]; c.fill();
    }
  }
  // island tower (starboard, beside the bow)
  const [ix, iy] = deckPoint(g, 0.82, 1.16);
  const iw = 30 * k, ih = 84 * k;
  poly(c, [[ix - iw / 2, iy], [ix + iw / 2, iy], [ix + iw * 0.38, iy - ih], [ix - iw * 0.38, iy - ih]], night ? '#182335' : '#333f55');
  c.fillStyle = night ? '#ffe9a8' : '#bfe0ff';
  for (let row = 0; row < 4; row++) for (let colI = 0; colI < 3; colI++)
    c.fillRect(ix - iw * 0.3 + colI * iw * 0.24, iy - ih * (0.82 - row * 0.17), iw * 0.15, ih * 0.07);
  line(c, ix, iy - ih, ix, iy - ih - 34 * k, '#aebdd4', Math.max(1.5, 2 * k));
  line(c, ix - 15 * k, iy - ih - 26 * k, ix + 15 * k, iy - ih - 26 * k, '#aebdd4', Math.max(1.2, 1.6 * k));
  const beacon = (st.time % 1.6) < 0.8;
  c.beginPath(); c.arc(ix, iy - ih - 37 * k, Math.max(2, 2.6 * k), 0, 7);
  c.fillStyle = beacon ? '#ff4040' : '#7a2020'; c.fill();
  if (k > 0.8) text(c, '73', ix, iy - ih * 0.42, Math.min(30, 12 * k), 'rgba(235,242,255,.9)', 'center');
  // meatball / Fresnel lens left of the ramp + datum bars
  const [mx, my] = deckPoint(g, 0.06, -1.22);
  const mh = 54 * k;
  c.fillStyle = 'rgba(8,12,20,.88)';
  c.fillRect(mx - 13 * k, my - mh / 2 - 8 * k, 26 * k, mh + 16 * k);
  c.strokeStyle = '#8fa8c8'; c.lineWidth = Math.max(1, 1.4 * k); c.strokeRect(mx - 13 * k, my - mh / 2 - 8 * k, 26 * k, mh + 16 * k);
  for (let i = -2; i <= 2; i++) {
    line(c, mx - 11 * k, my + i * mh / 5, mx - 4 * k, my + i * mh / 5, '#51ff8a', Math.max(1.6, 2.2 * k));
    line(c, mx + 4 * k, my + i * mh / 5, mx + 11 * k, my + i * mh / 5, '#51ff8a', Math.max(1.6, 2.2 * k));
  }
  const ballY = my - meatball(st.gsErr) * mh * 0.42;
  const ballCol = st.gsErr < -16 ? '#ff4040' : '#ffb02e';
  const bg = c.createRadialGradient(mx, ballY, 1, mx, ballY, 13 * k);
  bg.addColorStop(0, ballCol); bg.addColorStop(1, 'rgba(0,0,0,0)');
  c.fillStyle = bg; c.fillRect(mx - 15 * k, ballY - 15 * k, 30 * k, 30 * k);
  c.beginPath(); c.arc(mx, ballY, Math.max(3, 4.6 * k), 0, 7); c.fillStyle = ballCol; c.fill();
  if (k > 0.7) text(c, 'BALL', mx, my + mh / 2 + 18 * k, Math.min(20, 8.5 * k), '#cfe6ff', 'center');
  // LSO platform + wave-off lights
  const [lx, ly] = deckPoint(g, 0.03, -1.05);
  if (st.waveoffFlash && (st.time * 4) % 1 < 0.55) {
    for (let i = 0; i < 3; i++) { c.beginPath(); c.arc(lx + (i - 1) * 12 * k, ly - 14 * k, 4.5 * k, 0, 7); c.fillStyle = '#ff3030'; c.fill(); }
  }
}

function drawGates(c, st, g) {
  if (!st.leg.gates || st.phase !== 'approach') return;
  for (const gate of st.gates) {
    if (gate.passed || gate.dist > st.dist - 40 || gate.dist < st.dist - 1500) continue;
    const rel = st.dist - gate.dist;
    const k = clamp(1500 / (rel + 430), 0.3, 3.2);
    const x = 640 + (gate.lat - st.lat) * 300 * clamp(k / 2, 0.3, 1.1);
    const y = 400 - gate.gs * 3.2 * k - (st.gsErr) * 0.8;
    const r = 62 * k;
    c.beginPath(); c.arc(x, y, r, 0, 7);
    c.strokeStyle = gate.hit ? '#51ff8a' : 'rgba(255,210,78,.95)'; c.lineWidth = Math.max(3, 5 * k); c.stroke();
    c.beginPath(); c.arc(x, y, r * 0.86, 0, 7);
    c.strokeStyle = 'rgba(255,255,255,.5)'; c.lineWidth = 2; c.stroke();
    text(c, 'GATE', x, y - r - 14, Math.min(24, 11 * k), '#ffd24e', 'center');
  }
}

function drawPlane(c, st) {
  const bank = clamp(st.rollVis, -0.6, 0.6);
  const px = 640 + st.lat * 66, py = 580 - clamp(st.gsErr, -40, 40) * 0.55 + Math.sin(st.time * 2.2) * 3;
  const s = st.phase === 'trap' || st.phase === 'catapult' ? 1.28 : 1.15;
  c.save(); c.translate(px, py); c.rotate(bank * 0.55); c.scale(s, s);
  // afterburner flame
  if (st.throttle > 0.72 && st.phase !== 'trap') {
    const fl = 46 + st.throttle * 70 + Math.sin(st.time * 40) * 9;
    const fg = c.createLinearGradient(0, 34, 0, 34 + fl);
    fg.addColorStop(0, 'rgba(190,230,255,.95)'); fg.addColorStop(0.35, 'rgba(255,170,60,.9)'); fg.addColorStop(1, 'rgba(255,80,30,0)');
    poly(c, [[-17, 34], [17, 34], [0, 34 + fl]], fg);
  }
  // swept wings
  const wing = '#5a6a86', wingDark = '#42506a';
  poly(c, [[-16, -6], [-138, 44], [-146, 58], [-20, 30]], wing);
  poly(c, [[16, -6], [138, 44], [146, 58], [20, 30]], wing);
  poly(c, [[-16, -6], [-138, 44], [-110, 46], [-18, 12]], wingDark);
  poly(c, [[16, -6], [138, 44], [110, 46], [18, 12]], wingDark);
  // wing stripes + nav lights
  line(c, -128, 46, -34, 8, '#e8703a', 5); line(c, 128, 46, 34, 8, '#e8703a', 5);
  c.beginPath(); c.arc(-144, 54, 5, 0, 7); c.fillStyle = '#ff4040'; c.fill();
  c.beginPath(); c.arc(144, 54, 5, 0, 7); c.fillStyle = '#40ff70'; c.fill();
  // tailplanes + twin fins
  poly(c, [[-12, 26], [-64, 52], [-62, 62], [-10, 42]], wingDark);
  poly(c, [[12, 26], [64, 52], [62, 62], [10, 42]], wingDark);
  poly(c, [[-30, 30], [-38, -22], [-24, -26], [-16, 28]], '#4c5c78');
  poly(c, [[30, 30], [38, -22], [24, -26], [16, 28]], '#4c5c78');
  poly(c, [[-38, -22], [-24, -26], [-23, -12], [-35, -9]], '#e8703a');
  poly(c, [[38, -22], [24, -26], [23, -12], [35, -9]], '#e8703a');
  // fuselage (chase view: spine, canopy, twin nozzles)
  const body = c.createLinearGradient(-30, 0, 30, 0);
  body.addColorStop(0, '#46587a'); body.addColorStop(0.5, '#8ba0c2'); body.addColorStop(1, '#46587a');
  poly(c, [[0, -78], [13, -44], [24, 6], [26, 38], [14, 48], [-14, 48], [-26, 38], [-24, 6], [-13, -44]], body);
  // canopy glass with sunset glint
  const can = c.createLinearGradient(0, -74, 0, -26);
  can.addColorStop(0, st.legIndex === 1 ? '#9fd0ff' : '#ffd9a0'); can.addColorStop(0.5, '#3d6ea8'); can.addColorStop(1, '#1c3555');
  c.beginPath(); c.ellipse(0, -50, 11.5, 26, 0, 0, 7); c.fillStyle = can; c.fill();
  c.beginPath(); c.ellipse(-4, -60, 4, 12, -0.3, 0, 7); c.fillStyle = 'rgba(255,255,255,.75)'; c.fill();
  // spine stripe + squadron band
  line(c, 0, -24, 0, 34, '#e8703a', 5);
  text(c, '307', 0, 18, 17, '#eef4ff', 'center');
  // intakes + nozzles
  poly(c, [[-26, 2], [-38, 16], [-36, 40], [-25, 40]], '#33415c');
  poly(c, [[26, 2], [38, 16], [36, 40], [25, 40]], '#33415c');
  for (const nx of [-13, 13]) {
    c.beginPath(); c.ellipse(nx, 44, 10.5, 7.5, 0, 0, 7); c.fillStyle = '#141a26'; c.fill();
    c.beginPath(); c.ellipse(nx, 44, 6, 4, 0, 0, 7); c.fillStyle = st.throttle > 0.4 ? '#ff9a3c' : '#3a465e'; c.fill();
  }
  // landing gear + tailhook
  if (st.gear) {
    line(c, -16, 40, -20, 66, '#c8d4e6', 4); line(c, 16, 40, 20, 66, '#c8d4e6', 4); line(c, 0, -30, 0, -6, '#c8d4e6', 3);
    c.fillStyle = '#10141e';
    c.beginPath(); c.ellipse(-21, 70, 7, 10, 0, 0, 7); c.fill();
    c.beginPath(); c.ellipse(21, 70, 7, 10, 0, 0, 7); c.fill();
  }
  if (st.hook) {
    line(c, 0, 44, 0, 84, '#ffd24e', 4);
    line(c, 0, 84, -9, 76, '#ffd24e', 4);
    c.beginPath(); c.arc(0, 86, 4, 0, 7); c.fillStyle = '#ffe14e'; c.fill();
  }
  c.restore();
  return { px, py };
}

function gauge(c, x, y, r, label, value01, needleCol, warn) {
  c.beginPath(); c.arc(x, y, r, 0, 7); c.fillStyle = '#0d1524'; c.fill();
  c.strokeStyle = warn ? '#ff5040' : '#5f7fa8'; c.lineWidth = 2.5; c.stroke();
  for (let i = 0; i <= 10; i++) {
    const a = Math.PI * 0.75 + i / 10 * Math.PI * 1.5;
    line(c, x + Math.cos(a) * (r - 7), y + Math.sin(a) * (r - 7), x + Math.cos(a) * (r - 2), y + Math.sin(a) * (r - 2), i > 8 ? '#ff5040' : '#9fc0e8', 2);
  }
  const a = Math.PI * 0.75 + clamp(value01, 0, 1) * Math.PI * 1.5;
  line(c, x, y, x + Math.cos(a) * (r - 9), y + Math.sin(a) * (r - 9), needleCol, 3.5);
  c.beginPath(); c.arc(x, y, 4, 0, 7); c.fillStyle = '#dfeaff'; c.fill();
  text(c, label, x, y + r - 9, 12, '#9fc0e8', 'center');
}

function drawHUD(c, st) {
  // top-left big readouts (thumbnail-readable)
  const boxes = [
    ['ALT', `${Math.round(st.alt)} FT`, st.alt < 90 && st.phase === 'approach' ? '#ff5040' : '#7dffb0'],
    ['SPD', `${Math.round(st.spd)} KT`, st.spd < 112 ? '#ffb02e' : '#7dffb0'],
    ['HDG', `${String(Math.round(st.hdg)).padStart(3, '0')}°`, '#7dd8ff'],
  ];
  boxes.forEach(([label, val, col], i) => {
    const x = 18 + i * 168;
    c.fillStyle = 'rgba(4,12,22,.78)'; c.fillRect(x, 14, 158, 62);
    c.strokeStyle = 'rgba(110,180,255,.65)'; c.lineWidth = 2; c.strokeRect(x, 14, 158, 62);
    text(c, label, x + 12, 32, 17, '#9fc0e8');
    text(c, val, x + 12, 58, 31, col);
  });
  // top-right: leg, score, fuel bar
  c.fillStyle = 'rgba(4,12,22,.78)'; c.fillRect(946, 14, 316, 88);
  c.strokeStyle = 'rgba(110,180,255,.65)'; c.lineWidth = 2; c.strokeRect(946, 14, 316, 88);
  text(c, st.leg.name, 962, 34, 19, '#ffd24e');
  text(c, `SCORE ${st.score}`, 962, 60, 21, '#ffffff');
  text(c, 'FUEL', 1096, 60, 15, '#9fc0e8');
  c.fillStyle = '#22314a'; c.fillRect(1142, 51, 104, 16);
  c.fillStyle = st.fuel < 22 ? '#ff5040' : st.fuel < 40 ? '#ffb02e' : '#51ff8a';
  c.fillRect(1142, 51, 104 * clamp(st.fuel / 100, 0, 1), 16);
  text(c, `${Math.round(st.fuel)}%`, 1194, 86, 15, '#dfeaff', 'center');
  text(c, `WIRE ${st.wire ? st.wire : '—'}  BOLTERS ${st.bolters}`, 962, 86, 15, '#9fc0e8');
  // left attitude ball
  const ax = 84, ay = 196, ar = 56;
  c.save(); c.beginPath(); c.arc(ax, ay, ar, 0, 7); c.clip();
  c.translate(ax, ay); c.rotate(-st.rollVis * 0.8); c.translate(0, clamp(st.gsErr, -30, 30) * 0.7);
  c.fillStyle = '#2e6db4'; c.fillRect(-ar - 10, -ar - 40, (ar + 10) * 2, ar + 40);
  c.fillStyle = '#7a5230'; c.fillRect(-ar - 10, 0, (ar + 10) * 2, ar + 40);
  line(c, -ar, 0, ar, 0, '#ffffff', 2.5);
  for (const d of [-24, -12, 12, 24]) line(c, -18, d, 18, d, 'rgba(255,255,255,.75)', 2);
  c.restore();
  c.beginPath(); c.arc(ax, ay, ar, 0, 7); c.strokeStyle = '#5f7fa8'; c.lineWidth = 3; c.stroke();
  line(c, ax - 34, ay, ax - 12, ay, '#ffd24e', 4); line(c, ax + 12, ay, ax + 34, ay, '#ffd24e', 4);
  c.beginPath(); c.arc(ax, ay, 4, 0, 7); c.fillStyle = '#ffd24e'; c.fill();
  text(c, 'ATT', ax, ay + ar + 16, 14, '#9fc0e8', 'center');
  // right: throttle + hook/gear lamps + distance
  const tx = 1196;
  c.fillStyle = 'rgba(4,12,22,.78)'; c.fillRect(tx - 56, 150, 112, 196);
  c.strokeStyle = 'rgba(110,180,255,.5)'; c.lineWidth = 2; c.strokeRect(tx - 56, 150, 112, 196);
  text(c, 'THR', tx, 168, 15, '#9fc0e8', 'center');
  c.fillStyle = '#22314a'; c.fillRect(tx - 14, 184, 28, 104);
  const th = clamp(st.throttle, 0, 1);
  c.fillStyle = th > 0.85 ? '#ff7a3c' : '#51c8ff'; c.fillRect(tx - 14, 184 + 104 * (1 - th), 28, 104 * th);
  text(c, st.hook ? 'HOOK ↓' : 'HOOK UP', tx, 306, 15, st.hook ? '#51ff8a' : '#ff5040', 'center');
  text(c, st.gear ? 'GEAR ↓' : 'GEAR UP', tx, 328, 15, st.gear ? '#51ff8a' : '#9fc0e8', 'center');
  // range readout left-bottom above panel
  const rangeTxt = st.phase === 'approach' ? `RANGE ${Math.max(0, Math.round(st.dist))} M` :
    st.phase === 'trap' ? `TRAP! ${st.wire}-WIRE` : st.phase === 'catapult' ? 'CATAPULT!' : st.phase === 'title' ? 'CV-73 IN SIGHT' : st.phase.toUpperCase();
  c.fillStyle = 'rgba(4,12,22,.78)'; c.fillRect(18, 586, 252, 48);
  c.strokeStyle = 'rgba(110,180,255,.5)'; c.strokeRect(18, 586, 252, 48);
  text(c, rangeTxt, 34, 610, 24, '#7dd8ff');
  // ILS-style lineup / glideslope needles (right of center, never covering deck)
  if (st.phase === 'approach') {
    const ix = 916, iy = 330;
    c.fillStyle = 'rgba(4,12,22,.62)'; c.fillRect(ix - 52, iy - 52, 104, 104);
    c.strokeStyle = 'rgba(110,180,255,.5)'; c.strokeRect(ix - 52, iy - 52, 104, 104);
    line(c, ix, iy - 44, ix, iy + 44, 'rgba(160,200,240,.4)', 1.5);
    line(c, ix - 44, iy, ix + 44, iy, 'rgba(160,200,240,.4)', 1.5);
    const nx = ix + clamp(st.lat, -1, 1) * 40, ny = iy - clamp(st.gsErr / 30, -1, 1) * 40;
    line(c, nx, iy - 40, nx, iy + 40, '#ffd24e', 3.5);
    line(c, ix - 40, ny, ix + 40, ny, '#51ff8a', 3.5);
    text(c, 'LINEUP', ix, iy + 66, 13, '#9fc0e8', 'center');
  }
  // bottom lit instrument panel
  const panelY = 652;
  const pg = c.createLinearGradient(0, panelY, 0, H);
  pg.addColorStop(0, '#1b2740'); pg.addColorStop(1, '#0a1120');
  c.fillStyle = pg; c.fillRect(0, panelY, W, H - panelY);
  line(c, 0, panelY, W, panelY, '#5f7fa8', 3);
  for (let i = 0; i < 24; i++) { c.beginPath(); c.arc(30 + i * 53, panelY + 8, 2.2, 0, 7); c.fillStyle = '#8fa8c8'; c.fill(); }
  gauge(c, 330, panelY + 36, 30, 'ALT', st.alt / 900, '#7dffb0', st.alt < 90);
  gauge(c, 440, panelY + 36, 30, 'SPD', st.spd / 220, '#7dd8ff', st.spd < 112);
  gauge(c, 550, panelY + 36, 30, 'VSI', 0.5 + clamp(st.vsi, -2000, 2000) / 4000, '#ffd24e', st.vsi < -1100);
  gauge(c, 730, panelY + 36, 30, 'FUEL', st.fuel / 100, '#51ff8a', st.fuel < 22);
  gauge(c, 840, panelY + 36, 30, 'N1', st.throttle, '#ff9a3c', st.throttle > 0.92);
  gauge(c, 950, panelY + 36, 30, 'AOA', clamp((150 - st.spd) / 70, 0, 1), '#ff7ad9', st.spd < 112);
  text(c, 'CV-73 · LSO NET', 110, panelY + 24, 16, '#9fc0e8');
  text(c, st.lso || '“Call the ball.”', 110, panelY + 48, 17, '#ffe9a8');
  text(c, st.muted ? 'M SOUND OFF' : 'M SOUND ON', 1170, panelY + 36, 14, '#9fc0e8', 'center');
}

function drawBanners(c, st) {
  if (st.msg) {
    c.font = '800 40px "Segoe UI", Arial, sans-serif';
    const wdt = c.measureText(st.msg).width + 56;
    c.fillStyle = 'rgba(4,12,22,.72)'; c.fillRect(640 - wdt / 2, 92, wdt, st.submsg ? 84 : 58);
    c.strokeStyle = 'rgba(255,210,78,.8)'; c.lineWidth = 2; c.strokeRect(640 - wdt / 2, 92, wdt, st.submsg ? 84 : 58);
    text(c, st.msg, 640, st.submsg ? 118 : 121, 38, st.msgColor || '#ffd24e', 'center');
    if (st.submsg) text(c, st.submsg, 640, 152, 19, '#eaf2ff', 'center', false);
  }
  // controls strip (always visible, small, above panel right)
  text(c, '←→ lineup · ↑↓ glide · W/S throttle · SPACE hook/catapult · P pause', 1262, 632, 15, 'rgba(220,235,255,.92)', 'right', false);
}

export function draw(c, st) {
  st.leg = LEGS[st.legIndex];
  drawSky(c, st);
  const g = deckGeom(st);
  drawSea(c, st, g);
  drawCarrier(c, st, g);
  drawGates(c, st, g);
  drawPlane(c, st);
  drawHUD(c, st);
  drawBanners(c, st);
  if (st.phase === 'title') {
    c.fillStyle = 'rgba(4,10,20,.55)'; c.fillRect(56, 120, 470, 330);
    c.strokeStyle = '#ffd24e'; c.lineWidth = 3; c.strokeRect(56, 120, 470, 330);
    text(c, 'CARRIER TRAP', 84, 168, 52, '#ffd24e');
    text(c, 'Arrested landing, three legs:', 84, 212, 20, '#eaf2ff', 'left', false);
    text(c, 'dusk quals · night deck · dawn, low fuel', 84, 240, 20, '#eaf2ff', 'left', false);
    text(c, 'Catch the 3-wire. Mind the meatball.', 84, 276, 20, '#7dffb0', 'left', false);
    text(c, 'Bolter = go around, fuel burns.', 84, 304, 20, '#ffb02e', 'left', false);
    text(c, '←→ lineup   ↑↓ glideslope', 84, 348, 20, '#dfeaff');
    text(c, 'W/S throttle   SPACE hook', 84, 378, 20, '#dfeaff');
    text(c, '▶  Press ENTER or click to fly', 84, 420, 24, '#51ff8a');
  }
  if (st.phase === 'paused') {
    c.fillStyle = 'rgba(4,10,20,.6)'; c.fillRect(490, 280, 300, 110);
    c.strokeStyle = '#7dd8ff'; c.lineWidth = 3; c.strokeRect(490, 280, 300, 110);
    text(c, 'PAUSED', 640, 322, 40, '#7dd8ff', 'center');
    text(c, 'P to resume · R restart', 640, 362, 18, '#eaf2ff', 'center', false);
  }
  if (st.phase === 'end') {
    c.fillStyle = 'rgba(4,10,20,.72)'; c.fillRect(66, 110, 520, 400);
    c.strokeStyle = '#ffd24e'; c.lineWidth = 3; c.strokeRect(66, 110, 520, 400);
    text(c, st.endTitle, 94, 158, 42, '#ffd24e');
    st.endLines.forEach((ln, i) => text(c, ln, 94, 212 + i * 36, 22, '#eaf2ff', 'left', i === st.endLines.length - 2));
    text(c, '▶  ENTER to fly again', 94, 478, 24, '#51ff8a');
  }
  if (st.flash > 0) { c.fillStyle = `rgba(255,255,255,${st.flash * 0.35})`; c.fillRect(0, 0, W, H); }
}
