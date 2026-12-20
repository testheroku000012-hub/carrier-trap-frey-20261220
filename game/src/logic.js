// Pure game logic for CARRIER TRAP: wire geometry, LSO grading, fuel and score.
// No DOM, no canvas — unit-tested directly under Node.
import { TUNING } from './config.js';

/** Which wire a touchdown `metresPastRamp` catches. 0 = ramp strike/short, 5 = bolter (too long). */
export function wireFromTouchdown(metresPastRamp) {
  const z = TUNING.wireZones;
  if (metresPastRamp < z[0] - 18) return 0;               // short: ramp strike
  for (let i = 0; i < z.length; i++) {
    const next = i + 1 < z.length ? (z[i] + z[i + 1]) / 2 : z[i] + 16;
    if (metresPastRamp <= next) return i + 1;
  }
  return 5;                                                // long: bolter
}

export const WIRE_POINTS = { 0: 0, 1: 420, 2: 760, 3: 1000, 4: 640, 5: 0 };

/**
 * LSO grade for one trap. centerline: -1..1 (0 = on the stripe),
 * sinkRateFpm: descent rate at touchdown, speedKt at touchdown.
 */
export function gradeTrap({ wire, centerline, sinkRateFpm, speedKt }) {
  if (wire === 0) return { points: 0, grade: 'RAMP STRIKE', comment: 'Short. The ramp always wins.' };
  if (wire === 5) return { points: 0, grade: 'BOLTER', comment: 'Long — full power, go around.' };
  let points = WIRE_POINTS[wire];
  points -= Math.round(Math.abs(centerline) * 260);                    // lineup
  points -= Math.max(0, Math.round((sinkRateFpm - 750) / 4));          // hard arrival
  points -= Math.max(0, Math.round(Math.abs(speedKt - TUNING.approachSpeed) * 6)); // on-speed
  points = Math.max(80, points);
  const grade = points >= 920 ? 'OK 3-WIRE' : points >= 760 ? 'OK' : points >= 560 ? '(OK)' : 'FAIR';
  const comment =
    wire === 3 && Math.abs(centerline) < 0.18 ? 'Textbook. Paddles is smiling.' :
    wire === 1 ? 'One-wire — a little close to the ramp for comfort.' :
    wire === 4 ? 'Four-wire — long, but aboard.' :
    Math.abs(centerline) >= 0.45 ? 'Aboard, but mind the lineup.' :
    sinkRateFpm > 1050 ? 'Firm arrival. The jet felt that one.' :
    'Aboard and stopped. Good pass.';
  return { points, grade, comment };
}

/** Fuel burned per second at a throttle setting 0..1 (afterburner is thirsty). */
export function fuelBurnPerSecond(throttle) {
  const t = Math.min(1, Math.max(0, throttle));
  return 0.35 + t * t * 2.4;
}

export function applyBolter(fuel) {
  return Math.max(0, fuel - TUNING.bolterFuelCost);
}
export function applyWaveoff(fuel) {
  return Math.max(0, fuel - TUNING.waveoffFuelCost);
}

/** Meatball position -1 (low) .. +1 (high) from glideslope error in feet at the ramp. */
export function meatball(glideslopeErrorFt) {
  return Math.max(-1, Math.min(1, glideslopeErrorFt / 14));
}

/** Wave-off call: dangerously low/slow/off-line inside decision range. */
export function shouldWaveOff({ distM, glideslopeErrorFt, centerline, speedKt }) {
  if (distM > 420 || distM < 40) return false;
  return glideslopeErrorFt < -26 || Math.abs(centerline) > 0.92 || speedKt < TUNING.stallSpeed;
}

/** Final score: trap points plus fuel saved, minus bolter penalties already in fuel. */
export function finalScore(trapPointsList, fuelRemaining) {
  const traps = trapPointsList.reduce((a, b) => a + b, 0);
  return traps + Math.round(Math.max(0, fuelRemaining) * 8);
}

export function finalGrade(score, traps) {
  if (traps === 0) return 'NO TRAPS — the boat sails on without you';
  if (score >= 3300) return 'TOP HOOK — best pass of the cruise';
  if (score >= 2600) return 'CARRIER QUALIFIED — sharp flying';
  if (score >= 1700) return 'QUALIFIED — aboard is aboard';
  return 'Barely aboard — Paddles wants a word';
}
