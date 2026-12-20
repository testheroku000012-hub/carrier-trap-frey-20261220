import { test } from 'node:test';
import assert from 'node:assert/strict';
import { wireFromTouchdown, gradeTrap, fuelBurnPerSecond, applyBolter, applyWaveoff, meatball, shouldWaveOff, finalScore, finalGrade } from '../game/src/logic.js';

test('wire geometry: 3-wire is the aim point, short is ramp, long is bolter', () => {
  assert.equal(wireFromTouchdown(86), 3);
  assert.equal(wireFromTouchdown(62), 2);
  assert.equal(wireFromTouchdown(38), 1);
  assert.equal(wireFromTouchdown(110), 4);
  assert.equal(wireFromTouchdown(10), 0);
  assert.equal(wireFromTouchdown(160), 5);
});

test('grading: perfect 3-wire beats sloppy 1-wire and bolter', () => {
  const perfect = gradeTrap({ wire: 3, centerline: 0, sinkRateFpm: 720, speedKt: 135 });
  assert.equal(perfect.points, 1000);
  assert.equal(perfect.grade, 'OK 3-WIRE');
  const sloppy = gradeTrap({ wire: 1, centerline: 0.8, sinkRateFpm: 1200, speedKt: 155 });
  assert.ok(sloppy.points < 300);
  assert.equal(gradeTrap({ wire: 5, centerline: 0, sinkRateFpm: 700, speedKt: 135 }).grade, 'BOLTER');
  assert.equal(gradeTrap({ wire: 0, centerline: 0, sinkRateFpm: 700, speedKt: 135 }).points, 0);
});

test('fuel: bolter and wave-off cost, burner is thirsty', () => {
  assert.equal(applyBolter(50), 36);
  assert.equal(applyWaveoff(50), 42);
  assert.equal(applyBolter(5), 0);
  assert.ok(fuelBurnPerSecond(1) > fuelBurnPerSecond(0.5) * 2);
  assert.ok(fuelBurnPerSecond(0) > 0);
});

test('meatball and wave-off envelope', () => {
  assert.equal(meatball(0), 0);
  assert.equal(meatball(99), 1);
  assert.equal(meatball(-99), -1);
  assert.equal(shouldWaveOff({ distM: 300, glideslopeErrorFt: -40, centerline: 0, speedKt: 135 }), true);
  assert.equal(shouldWaveOff({ distM: 900, glideslopeErrorFt: -40, centerline: 0, speedKt: 135 }), false);
  assert.equal(shouldWaveOff({ distM: 300, glideslopeErrorFt: 0, centerline: 0, speedKt: 135 }), false);
});

test('final score and grade', () => {
  assert.equal(finalScore([1000, 900, 950], 50), 2850 + 400);
  assert.match(finalGrade(3400, 3), /TOP HOOK/);
  assert.match(finalGrade(100, 0), /NO TRAPS/);
});
