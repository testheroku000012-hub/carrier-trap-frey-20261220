// CARRIER TRAP — game state, flight model, input. Rendering in render.js,
// pure grading/fuel rules in logic.js, synthesized sound in audio.js.
import { LEGS, TUNING } from './config.js';
import { wireFromTouchdown, gradeTrap, fuelBurnPerSecond, applyBolter, applyWaveoff, shouldWaveOff, finalScore, finalGrade } from './logic.js';
import { draw } from './render.js';
import { ensureAudio, setEngine, toggleMute, isMuted, sfx } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(location.search);
const shot = params.get('shot');

const st = {
  phase: 'title', legIndex: 0, leg: LEGS[0], time: 0,
  dist: 950, lat: 0, gsErr: 2, spd: 135, throttle: 0.62, fuel: 100,
  hook: true, gear: true, rollVis: 0, vsi: -700, hdg: 273, alt: 260,
  score: 0, traps: [], bolters: 0, wire: 0, gates: [],
  msg: '', submsg: '', msgColor: '#ffd24e', msgT: 0, lso: '“Call the ball.”',
  waveoffFlash: false, flash: 0, muted: false, endTitle: '', endLines: [],
  phaseT: 0, pitchInput: 0, rollInput: 0, warned: false, pausedFrom: null,
};
const keys = new Set();
let mouseSteer = null;

function say(msg, sub = '', color = '#ffd24e', dur = 2.6) {
  st.msg = msg; st.submsg = sub; st.msgColor = color; st.msgT = dur;
}
function makeGates() {
  st.gates = [
    { dist: 1950, lat: -0.35, gs: 6, passed: false, hit: false },
    { dist: 1350, lat: 0.3, gs: -4, passed: false, hit: false },
    { dist: 750, lat: 0, gs: 0, passed: false, hit: false },
  ];
}
function startLeg(i, keepFuel) {
  st.legIndex = i; st.leg = LEGS[i];
  st.dist = st.leg.startDist; st.lat = 0; st.gsErr = 4;
  st.spd = 138; st.throttle = 0.62; st.hook = true; st.gear = true;
  st.wire = 0; st.warned = false; st.waveoffFlash = false;
  if (!keepFuel) st.fuel = st.leg.fuel;
  makeGates();
  st.phase = 'approach'; st.phaseT = 0;
  say(st.leg.name, st.leg.sub, '#ffd24e', 3.2);
  st.lso = '“Call the ball.”';
}
function newGame() {
  st.score = 0; st.traps = []; st.bolters = 0;
  startLeg(0, false);
}
function endGame(title, reason) {
  const total = finalScore(st.traps, st.fuel);
  st.score = total;
  st.phase = 'end'; st.endTitle = title;
  st.endLines = [
    reason,
    `Traps aboard: ${st.traps.length} / 3   Bolters: ${st.bolters}`,
    `Trap points: ${st.traps.join(' + ') || '0'}`,
    `Fuel remaining: ${Math.round(st.fuel)}%  (+${Math.round(st.fuel * 8)})`,
    `FINAL SCORE  ${total}`,
    finalGrade(total, st.traps.length),
  ];
  setEngine(0, false);
}
function goAround(kind) {
  if (kind === 'waveoff') { st.fuel = applyWaveoff(st.fuel); st.waveoffFlash = true; sfx.waveoff(); }
  else { st.fuel = applyBolter(st.fuel); st.bolters++; sfx.bolter(); }
  st.phase = 'bolter'; st.phaseT = 0; st.throttle = 1;
  say(kind === 'waveoff' ? 'WAVE OFF! WAVE OFF!' : 'BOLTER! BOLTER!',
    kind === 'waveoff' ? 'Paddles waves you off — full power, climb.' : 'Hook skipped the wires — full power, go around.',
    '#ff5040', 2.8);
  st.lso = '“Power, power — climb away.”';
}
function touchdown() {
  const deckPitchFt = Math.sin(st.time * 0.9 + st.legIndex * 2) * st.leg.pitchAmp * 3;
  const metresPastRamp = 86 + (st.gsErr + deckPitchFt) * 1.55 + (st.spd - TUNING.approachSpeed) * 0.35;
  const sinkFpm = Math.max(320, 720 - st.pitchInput * 260 + Math.max(0, TUNING.approachSpeed - st.spd) * 9);
  if (!st.hook) { say('HOOK UP!', 'No hook, no wire — bolter.', '#ff5040', 2.4); goAround('bolter'); return; }
  const wire = wireFromTouchdown(metresPastRamp);
  st.wire = wire;
  if (wire === 0) {
    sfx.splash(); st.flash = 1;
    endGame('RAMP STRIKE', 'Too low, too short. The stern ramp ends the pass.');
    return;
  }
  if (wire === 5) { goAround('bolter'); return; }
  const g = gradeTrap({ wire, centerline: st.lat, sinkRateFpm: sinkFpm, speedKt: st.spd });
  st.traps.push(g.points); st.score += g.points;
  st.phase = 'trap'; st.phaseT = 0; st.throttle = 0.15;
  st.fuel = Math.min(100, st.fuel + TUNING.trapFuelBonus);
  sfx.wireCatch(); st.flash = 0.55;
  say(`${wire}-WIRE!  ${g.grade}`, `${g.comment}  +${g.points} pts — SPACE for the catapult.`, '#51ff8a', 4.5);
  st.lso = `“${g.grade}. Nice pass, 307.”`;
}
function catapult() {
  if (st.phase !== 'trap') return;
  st.phase = 'catapult'; st.phaseT = 0; st.throttle = 1; st.hook = false;
  sfx.catapult();
  say('CATAPULT!', st.legIndex < 2 ? 'Off the bow — next leg coming up.' : 'Off the bow — final grade on the board.', '#7dd8ff', 2.2);
}

function update(dt) {
  st.time += dt;
  if (st.msgT > 0) { st.msgT -= dt; if (st.msgT <= 0) { st.msg = ''; st.submsg = ''; } }
  st.flash = Math.max(0, st.flash - dt * 2.2);
  const up = keys.has('ArrowUp') || keys.has('KeyI');
  const down = keys.has('ArrowDown') || keys.has('KeyK');
  const left = keys.has('ArrowLeft') || keys.has('KeyA');
  const right = keys.has('ArrowRight') || keys.has('KeyD');
  st.pitchInput = (up ? 1 : 0) - (down ? 1 : 0);
  st.rollInput = (right ? 1 : 0) - (left ? 1 : 0);
  if (mouseSteer && st.phase === 'approach') {
    st.rollInput = Math.max(-1, Math.min(1, mouseSteer.x * 1.6));
    st.pitchInput = Math.max(-1, Math.min(1, -mouseSteer.y * 1.6));
  }
  st.rollVis += ((st.rollInput * 0.85) - st.rollVis) * Math.min(1, dt * 6);
  if (keys.has('KeyW')) st.throttle = Math.min(1, st.throttle + dt * 0.55);
  if (keys.has('KeyS')) st.throttle = Math.max(0, st.throttle - dt * 0.55);

  if (st.phase === 'approach') {
    const targetSpd = 92 + st.throttle * 118;
    st.spd += (targetSpd - st.spd) * Math.min(1, dt * 0.55);
    st.dist -= st.spd * 0.514 * dt;
    st.gsErr += (st.pitchInput * 30 - Math.max(0, TUNING.approachSpeed - st.spd) * 0.35) * dt;
    st.gsErr = Math.max(-70, Math.min(70, st.gsErr));
    st.lat += (st.rollInput * 0.5 + st.leg.wind * 0.055) * dt;
    st.lat = Math.max(-1.6, Math.min(1.6, st.lat));
    st.fuel -= fuelBurnPerSecond(st.throttle) * dt;
    st.vsi = -720 + st.pitchInput * 620 - Math.max(0, TUNING.approachSpeed - st.spd) * 14;
    // gates
    for (const gate of st.gates) {
      if (!gate.passed && st.leg.gates && st.dist < gate.dist) {
        gate.passed = true;
        if (Math.abs(st.lat - gate.lat) < 0.5 && Math.abs(st.gsErr - gate.gs) < 20) {
          gate.hit = true; st.score += 150; sfx.gate();
          say('GATE +150', 'Clean through the approach gate.', '#51ff8a', 1.6);
        }
      }
    }
    // LSO chatter
    st.lso = st.gsErr < -16 ? '“Power! You’re low.”' :
      st.gsErr > 18 ? '“You’re high — ease it down.”' :
      Math.abs(st.lat) > 0.55 ? '“Lineup, lineup…”' :
      st.spd < 118 ? '“Power, power.”' : '“Roger ball. Keep it coming.”';
    if (!st.warned && shouldWaveOff({ distM: st.dist, glideslopeErrorFt: st.gsErr, centerline: st.lat, speedKt: st.spd })) {
      st.warned = true; goAround('waveoff'); return;
    }
    if (st.fuel <= 0) { st.fuel = 0; sfx.splash(); endGame('OUT OF FUEL', 'Flameout short of the ship. The sea is patient.'); return; }
    if (st.dist <= 0) touchdown();
  } else if (st.phase === 'trap') {
    st.phaseT += dt;
    st.spd = Math.max(0, st.spd - dt * 95);
    st.dist = Math.max(-78, st.dist - st.spd * 0.514 * dt);
    st.gsErr += (0 - st.gsErr) * Math.min(1, dt * 5);
    st.lat += (0 - st.lat) * Math.min(1, dt * 2.5);
    st.vsi = 0;
    if (st.phaseT > 6) catapult();
  } else if (st.phase === 'catapult') {
    st.phaseT += dt;
    st.spd = Math.min(185, st.spd + dt * 150);
    st.dist += (40 + st.phaseT * 520) * dt;
    st.gsErr = Math.min(90, st.gsErr + dt * 55);
    st.fuel -= fuelBurnPerSecond(1) * dt;
    if (st.phaseT > 1.9) {
      if (st.legIndex < 2) startLeg(st.legIndex + 1, true);
      else endGame('CRUISE COMPLETE', 'Three traps, one boat, zero bent jets.');
    }
  } else if (st.phase === 'bolter') {
    st.phaseT += dt;
    st.spd = Math.min(190, st.spd + dt * 60);
    st.dist += st.spd * 0.514 * dt * 0.55;
    st.gsErr = Math.min(110, st.gsErr + dt * 70);
    st.fuel -= fuelBurnPerSecond(1) * dt;
    if (st.phaseT > 2.6) {
      st.waveoffFlash = false;
      if (st.fuel <= 4) { endGame('BINGO FUEL', 'No fuel for another pass — divert ashore.'); return; }
      const keep = st.fuel;
      startLeg(st.legIndex, true); st.fuel = keep; st.dist = st.leg.startDist * 0.72;
      say('BACK IN THE GROOVE', `Fuel ${Math.round(st.fuel)}% — make this one count.`, '#ffb02e', 2.6);
    }
  }
  st.alt = Math.max(0, TUNING.deckAltFt + st.gsErr + Math.max(0, st.dist) * 0.2 + (st.phase === 'bolter' || st.phase === 'catapult' ? st.gsErr * 2 : 0));
  if (st.phase === 'trap') st.alt = TUNING.deckAltFt;
  st.hdg = (273 + st.lat * 7 + st.rollVis * 6 + 360) % 360;
  setEngine(st.throttle, st.phase !== 'title' && st.phase !== 'end');
}

// ---- deterministic screenshot scenes (real renders of the game code) ----
function applyShot(n) {
  st.time = 12.3;
  if (n === '1') {
    Object.assign(st, { phase: 'title', legIndex: 0, dist: 980, lat: 0.05, gsErr: 3, spd: 136, throttle: 0.62, fuel: 100, score: 0, wire: 0, msg: '', submsg: '', lso: '“Call the ball.”' });
  } else if (n === '2') {
    Object.assign(st, { phase: 'approach', legIndex: 0, dist: 305, lat: 0.08, gsErr: 3, spd: 135, throttle: 0.63, fuel: 88, score: 300, wire: 0, lso: '“Roger ball. Keep it coming.”' });
    say('CALL THE BALL', 'Meatball centred — fly it to the 3-wire.', '#ffd24e', 99);
  } else if (n === '3') {
    Object.assign(st, { phase: 'trap', legIndex: 0, dist: -26, lat: 0.03, gsErr: 0, spd: 38, throttle: 0.15, fuel: 86, score: 1300, wire: 3, lso: '“OK 3-WIRE. Nice pass, 307.”' });
    say('3-WIRE!  OK 3-WIRE', 'Textbook. Paddles is smiling.  +1000 pts', '#51ff8a', 99);
  } else if (n === '4') {
    Object.assign(st, { phase: 'approach', legIndex: 1, dist: 430, lat: -0.12, gsErr: -4, spd: 137, throttle: 0.66, fuel: 64, score: 1300, wire: 0, bolters: 1, lso: '“Power! You’re a touch low.”' });
    say('LEG 2 — NIGHT DECK', 'Crosswind, pitching deck. Trust the ball.', '#7dd8ff', 99);
  }
  st.leg = LEGS[st.legIndex];
  st.alt = st.phase === 'trap' ? TUNING.deckAltFt : TUNING.deckAltFt + st.gsErr + Math.max(0, st.dist) * 0.2;
  st.hdg = 273 + st.lat * 7; st.vsi = st.phase === 'trap' ? 0 : -700;
  makeGates();
  draw(ctx, st);
}

window.addEventListener('keydown', (e) => {
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
  ensureAudio();
  if (e.repeat) { keys.add(e.code); return; }
  keys.add(e.code);
  if (e.code === 'KeyM') { st.muted = toggleMute(); }
  if (e.code === 'KeyP') {
    if (st.phase === 'paused') { st.phase = st.pausedFrom || 'approach'; }
    else if (['approach', 'trap', 'bolter', 'catapult'].includes(st.phase)) { st.pausedFrom = st.phase; st.phase = 'paused'; }
  }
  if (e.code === 'KeyR' && st.phase !== 'title') newGame();
  if (e.code === 'Enter') {
    if (st.phase === 'title' || st.phase === 'end') { sfx.click(); newGame(); }
  }
  if (e.code === 'Space') {
    if (st.phase === 'title' || st.phase === 'end') { sfx.click(); newGame(); }
    else if (st.phase === 'trap') catapult();
    else if (st.phase === 'approach') { st.hook = !st.hook; sfx.click(); st.lso = st.hook ? '“Hook down, roger.”' : '“Hook up?! Paddles sees that.”'; }
  }
  if (e.code === 'KeyG' && st.phase === 'approach') st.gear = !st.gear;
});
window.addEventListener('keyup', (e) => keys.delete(e.code));
canvas.addEventListener('pointermove', (e) => {
  const r = canvas.getBoundingClientRect();
  mouseSteer = { x: ((e.clientX - r.left) / r.width - 0.5) * 2, y: ((e.clientY - r.top) / r.height - 0.5) * 2 };
});
canvas.addEventListener('pointerdown', () => {
  ensureAudio();
  if (st.phase === 'title' || st.phase === 'end') newGame();
  else if (st.phase === 'trap') catapult();
});
canvas.addEventListener('touchstart', (e) => {
  ensureAudio();
  const t = e.touches[0], r = canvas.getBoundingClientRect();
  const fx = (t.clientX - r.left) / r.width;
  if (st.phase === 'title' || st.phase === 'end') newGame();
  else if (st.phase === 'trap') catapult();
  else mouseSteer = { x: (fx - 0.5) * 2, y: 0 };
}, { passive: true });

if (shot) {
  applyShot(shot);
  window.__shotReady = true;
} else {
  let last = performance.now();
  const frame = (now) => {
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    if (st.phase !== 'paused') update(dt);
    draw(ctx, st);
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}
