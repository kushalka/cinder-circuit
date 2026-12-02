// Cinder Circuit tuning: every number that shapes the race lives here, so the rendering and the
// simulation read the same values. The playfield is a fixed 1280x720 logical drawing; the canvas
// scales it to the window, so no rule depends on the browser size.

export const FIELD = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** One race is three laps of the circuit against five rival cars. */
export const RACE = { laps: 3, rivals: 5, countdown: 3.2, attractSpeed: 0.9 };

export const CAR = {
  length: 31,
  width: 16,
  radius: 11,
  engine: 380,
  brake: 640,
  drag: 0.62,
  grip: 8.4,
  gripOffTrack: 4.6,
  steerSlow: 3.15,
  steerFast: 1.5,
  maxSpeed: 388,
  maxSpeedOffTrack: 150,
  revSpeed: 26,
};

/** Road half-width is TRACK.half; the checkered band and the painted "FINISH" use it. */
export const TRACK = { half: 32, samples: 960 };

/** Lap and race times are shown as m:ss.t */
export const TIMING = { laps: RACE.laps };

export const PALETTE = {
  night: '#080a12',
  grass: '#0e1626',
  grassStripe: '#121d31',
  grassGlow: '#1b2c46',
  asphalt: '#262b39',
  asphaltEdge: '#3a4153',
  curbRed: '#e8455f',
  curbCream: '#f2e7d5',
  dash: 'rgba(255,255,255,0.20)',
  kerbShadow: 'rgba(0,0,0,0.45)',
  panel: 'rgba(10,13,24,0.82)',
  panelEdge: 'rgba(255,255,255,0.14)',
  text: '#f3f6fc',
  muted: '#8d97ad',
  amber: '#ffb347',
  cyan: '#5fe3ff',
  red: '#ff5a6e',
  green: '#6df0a8',
  skid: 'rgba(8,9,14,0.55)',
  dust: 'rgba(170,186,210,0.35)',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';

/** The five rivals: body paint, trim colour, number and body type (0 open-wheel, 1 GT). */
export const RIVALS = [
  { paint: '#ff6b4a', trim: '#ffd9c9', number: '07', type: 1, skill: 0.985, line: -13 },
  { paint: '#ffd24a', trim: '#4a3a12', number: '23', type: 0, skill: 0.975, line: 12 },
  { paint: '#7cf07c', trim: '#123f18', number: '44', type: 1, skill: 0.99, line: -7 },
  { paint: '#b18cff', trim: '#2a1a4d', number: '88', type: 1, skill: 0.97, line: 9 },
  { paint: '#ff8cd2', trim: '#4a1738', number: '05', type: 0, skill: 0.995, line: -4 },
];

/** The player's car: white body with a cyan stripe, open wheels, number 1. */
export const PLAYER = { paint: '#f4f7fc', trim: '#26d8ff', number: '1', type: 0 };
