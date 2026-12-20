// CARRIER TRAP — leg definitions and tuning constants.
// Original fictional ship/aircraft; no commercial names or artwork.

export const W = 1280, H = 720;
export const HORIZON = 308;

export const LEGS = [
  {
    name: 'LEG 1 — DUSK QUALS',
    sub: 'Approach gates in the dusk. Catch the 3-wire.',
    sky: ['#2b2a5e', '#7a3b6e', '#e8703a', '#ffb347'],
    sea: ['#1d3a5f', '#12263f', '#0a1828'],
    sun: { x: 0.72, y: 0.40, r: 46, color: '#ffd27a', glow: 'rgba(255,150,60,.55)' },
    stars: 0.25, cloud: 'rgba(90,50,90,.55)', cloudLit: 'rgba(255,160,110,.5)',
    wind: 0, pitchAmp: 0.5, fuel: 100, startDist: 2600, gates: true,
    deckLight: '#ffd9a0',
  },
  {
    name: 'LEG 2 — NIGHT DECK',
    sub: 'Crosswind, pitching deck, black water. Trust the ball.',
    sky: ['#02040c', '#071228', '#0d2242', '#16324f'],
    sea: ['#07182c', '#04101e', '#020810'],
    sun: { x: 0.20, y: 0.16, r: 26, color: '#e8eef7', glow: 'rgba(180,205,255,.35)', moon: true },
    stars: 1, cloud: 'rgba(16,26,48,.7)', cloudLit: 'rgba(120,150,200,.25)',
    wind: 0.55, pitchAmp: 1.6, fuel: 82, startDist: 2400, gates: false,
    deckLight: '#cfe6ff',
  },
  {
    name: 'LEG 3 — DAWN, LOW FUEL',
    sub: 'Final trap for the grade. No fuel for a second look.',
    sky: ['#27406e', '#6e5a8e', '#e88a5a', '#ffd9a0'],
    sea: ['#27506e', '#173650', '#0d2338'],
    sun: { x: 0.30, y: 0.42, r: 52, color: '#ffe9b0', glow: 'rgba(255,190,90,.6)' },
    stars: 0.08, cloud: 'rgba(120,90,130,.5)', cloudLit: 'rgba(255,200,150,.55)',
    wind: -0.3, pitchAmp: 1.0, fuel: 46, startDist: 2200, gates: false,
    deckLight: '#ffe2b0',
  },
];

export const TUNING = {
  approachSpeed: 135,      // knots on-speed
  stallSpeed: 105,
  maxSpeed: 210,
  deckAltFt: 60,           // flight deck height above sea
  wireZones: [38, 62, 86, 110], // metres past the ramp where wires 1..4 sit
  deckLength: 210,         // angled deck usable metres before the bow-end
  bolterFuelCost: 14,
  waveoffFuelCost: 8,
  trapFuelBonus: 6,        // refuel on deck before catapult
};
