// Northlight Curling Club — sheet geometry, teams and tuning in one place.
export const VIEW = { width: 1280, height: 720 };

export const SHEET = {
  left: 56, right: 1224, top: 138, bottom: 664,
  hackX: 148, hogX: 448, teeX: 1032, backX: 1206,
  centreY: 401, houseRadius: 148, stoneRadius: 17,
};

export const TEAMS = [
  { id: 0, name: 'Amber', short: 'AMB', handle: '#e8641c', handleDark: '#a53f0c', glow: '#ffb37a' },
  { id: 1, name: 'Azure', short: 'AZU', handle: '#1c6fe8', handleDark: '#0d4396', glow: '#8fc2ff' },
];

export const MATCH = {
  endsChoices: [4, 6, 8, 10],
  defaultEnds: 8,
  stonesPerEnd: 8,
  freeGuardStones: 5,
};

export const PHYSICS = {
  friction: 52,            // px/s^2 of ice drag on an unswept stone
  sweptFriction: 0.62,     // sweeping multiplies drag by this
  curl: 15.5,              // lateral curl strength at full turn
  sweptCurl: 0.22,         // sweeping also holds the line straighter
  restitution: 0.93,       // stone-on-stone bounce
  stopSpeed: 4,            // below this a stone is at rest
  minSpeed: 175,           // softest delivery the power meter offers
  maxSpeed: 565,           // hardest takeout weight
  drawSpeed: 306,          // weight that stops on the button, unswept
  guardSpeed: 262,         // weight that stops in front of the house
  takeoutSpeed: 452,       // firm hitting weight
};

export const DIFFICULTY = [
  { name: 'Club', aimError: 0.011, weightError: 13, blunder: 0.10 },
  { name: 'Provincial', aimError: 0.006, weightError: 8, blunder: 0.04 },
  { name: 'World', aimError: 0.0028, weightError: 4.5, blunder: 0.01 },
];

export const COLOURS = {
  ink: '#10263d', panel: '#0d2238', panelEdge: '#2b587f',
  iceTop: '#eaf6fd', iceBottom: '#cfe8f7', line: '#7fb2d9',
  hog: '#d64541', tee: '#3d7ab5', gold: '#f2b33d', text: '#eaf4fc',
  muted: '#9db9d2', good: '#43d17c', warn: '#ffb03a',
};

// Weight zones shown on the delivery meter, softest to hardest.
export const WEIGHT_ZONES = [
  { upTo: 245, label: 'GUARD', colour: '#43d17c' },
  { upTo: 335, label: 'DRAW', colour: '#2f9e6e' },
  { upTo: 415, label: 'HACK', colour: '#f2b33d' },
  { upTo: 500, label: 'TAKEOUT', colour: '#e8762c' },
  { upTo: PHYSICS.maxSpeed, label: 'PEEL', colour: '#d64541' },
];

export function clamp(value, lo, hi) { return Math.max(lo, Math.min(hi, value)); }
export function lerp(a, b, t) { return a + (b - a) * t; }
export function dist2(ax, ay, bx, by) { const dx = ax - bx, dy = ay - by; return dx * dx + dy * dy; }
