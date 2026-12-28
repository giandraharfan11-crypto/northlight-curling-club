// The Azure skip: plans draws, guards, freezes and takeouts by simulating
// each candidate delivery on a cloned sheet and scoring the position.
import { SHEET, PHYSICS, DIFFICULTY, clamp } from './config.js';
import { simulateDelivery } from './physics.js';
import { scoreEnd, inHouse, distanceToButton, inFreeGuardZone } from './rules.js';

function angleTo(x, y) { return Math.atan2(y - SHEET.centreY, x - SHEET.hackX); }

// How good is this sheet for `team` if the end stopped right now?
export function evaluatePosition(stones, team) {
  const result = scoreEnd(stones);
  let value = 0;
  if (result.team === team) value += 3 + result.points * 2.2;
  else if (result.team !== -1) value -= 3 + result.points * 2.2;
  for (const s of stones) {
    if (!s.inPlay) continue;
    const d = distanceToButton(s);
    const mine = s.team === team ? 1 : -1;
    if (inHouse(s)) value += mine * Math.max(0, 1.6 - d / 130);
    else if (inFreeGuardZone(s) && Math.abs(s.y - SHEET.centreY) < 70) value += mine * 0.55;
  }
  return value;
}

function candidateShots(stones, team, hammer, stonesThrown) {
  const shots = [];
  const foe = stones.filter(s => s.inPlay && s.team !== team);
  const mine = stones.filter(s => s.inPlay && s.team === team);
  const lastStone = stonesThrown === 15;
  const spinFor = (targetY) => targetY < SHEET.centreY ? 1 : -1;

  // Draws: to the button, and to either side of it behind cover.
  for (const dy of [0, -52, 52, -96, 96]) {
    const ty = SHEET.centreY + dy;
    shots.push({ kind: 'draw', angle: angleTo(SHEET.teeX, ty) + spinFor(ty) * 0.045,
      speed: PHYSICS.drawSpeed + Math.abs(dy) * 0.05, spin: spinFor(ty) });
  }
  // Guards in front of the house, centre and corner.
  for (const dy of [0, -78, 78]) {
    const ty = SHEET.centreY + dy;
    shots.push({ kind: 'guard', angle: angleTo(SHEET.teeX - 215, ty) + spinFor(ty) * 0.04,
      speed: PHYSICS.guardSpeed, spin: spinFor(ty) });
  }
  // Takeouts and freezes on every opposing stone that matters.
  for (const target of foe) {
    if (!inHouse(target) && !inFreeGuardZone(target)) continue;
    const spin = target.y < SHEET.centreY ? 1 : -1;
    shots.push({ kind: 'takeout', angle: angleTo(target.x, target.y) + spin * 0.012,
      speed: PHYSICS.takeoutSpeed, spin, target });
    shots.push({ kind: 'peel', angle: angleTo(target.x, target.y) + spin * 0.012,
      speed: 528, spin, target });
    if (inHouse(target)) {
      shots.push({ kind: 'freeze', angle: angleTo(target.x - 36, target.y) + spin * 0.04,
        speed: PHYSICS.drawSpeed - 6, spin, target });
    }
  }
  // Raises: nudge a friendly guard back into the house.
  for (const guard of mine) {
    if (!inFreeGuardZone(guard)) continue;
    const spin = guard.y < SHEET.centreY ? 1 : -1;
    shots.push({ kind: 'raise', angle: angleTo(guard.x, guard.y) + spin * 0.02,
      speed: 372, spin, target: guard });
  }
  // Come-around behind a friendly guard.
  for (const guard of mine) {
    if (!inFreeGuardZone(guard)) continue;
    const ty = guard.y + (guard.y < SHEET.centreY ? 44 : -44);
    shots.push({ kind: 'come-around', angle: angleTo(SHEET.teeX - 30, ty) + spinFor(ty) * 0.05,
      speed: PHYSICS.drawSpeed + 4, spin: spinFor(ty) });
  }
  if (lastStone && hammer === team) {
    shots.push({ kind: 'draw', angle: angleTo(SHEET.teeX, SHEET.centreY),
      speed: PHYSICS.drawSpeed, spin: 1 });
  }
  return shots;
}

// Pick a delivery: simulate every candidate, keep the best position, then
// blur it by the difficulty's execution error.
export function planShot(state, difficultyIndex, rng = Math.random) {
  const team = state.turn;
  const level = DIFFICULTY[difficultyIndex];
  const shots = candidateShots(state.stones, team, state.hammer, state.stonesThrown);
  let best = null;
  for (const shot of shots) {
    const sim = simulateDelivery(shot.angle, shot.speed, shot.spin, state.stones, null);
    let value = evaluatePosition(sim.stones, team);
    if (shot.kind === 'guard' && state.stonesThrown >= 10) value -= 0.8;
    if (shot.kind === 'takeout' && state.stonesThrown < 5) value -= 1.4; // free-guard era
    value += rng() * 0.12;
    if (!best || value > best.value) best = { ...shot, value };
  }
  if (rng() < level.blunder && shots.length > 2) {
    best = shots[Math.floor(rng() * shots.length)];
  }
  const gauss = () => (rng() + rng() + rng() - 1.5) / 1.5;
  return {
    kind: best.kind,
    angle: best.angle + gauss() * level.aimError,
    speed: clamp(best.speed + gauss() * level.weightError, PHYSICS.minSpeed, PHYSICS.maxSpeed),
    spin: best.spin,
  };
}

export function describeShot(kind, teamName) {
  const lines = {
    draw: `${teamName} draws toward the button`,
    guard: `${teamName} puts up a guard`,
    takeout: `${teamName} calls the takeout`,
    peel: `${teamName} peels the guard away`,
    freeze: `${teamName} freezes onto the shot stone`,
    'come-around': `${teamName} comes around the guard`,
    raise: `${teamName} raises the guard into the house`,
  };
  return lines[kind] || `${teamName} delivers`;
}
