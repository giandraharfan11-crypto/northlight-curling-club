// Curling rules: who throws, what counts, hammer, free-guard zone.
import { SHEET, MATCH, dist2 } from './config.js';

export function inHouse(s) {
  return dist2(s.x, s.y, SHEET.teeX, SHEET.centreY) <=
    (SHEET.houseRadius + SHEET.stoneRadius) ** 2;
}
export function distanceToButton(s) {
  return Math.hypot(s.x - SHEET.teeX, s.y - SHEET.centreY);
}
// The free-guard zone: between hog line and tee line, outside the house.
export function inFreeGuardZone(s) {
  return s.x > SHEET.hogX && s.x < SHEET.teeX && !inHouse(s) &&
    s.y > SHEET.top && s.y < SHEET.bottom;
}
export function outOfPlay(s) {
  const r = SHEET.stoneRadius;
  return s.x - r > SHEET.backX || s.y - r < SHEET.top || s.y + r > SHEET.bottom ||
    s.x + r < SHEET.left;
}

// Score a finished end: the team owning the closest stone counts every one
// of its stones nearer the button than the opponent's best.
export function scoreEnd(stones) {
  const counting = stones.filter(s => s.inPlay && inHouse(s))
    .sort((a, b) => distanceToButton(a) - distanceToButton(b));
  if (!counting.length) return { team: -1, points: 0, counting: [] };
  const team = counting[0].team;
  const winners = [];
  for (const s of counting) {
    if (s.team !== team) break;
    winners.push(s);
  }
  return { team, points: winners.length, counting: winners };
}

// The team without hammer throws first; stones alternate, hammer last.
export function throwingTeam(hammer, stonesThrown) {
  const first = 1 - hammer;
  return stonesThrown % 2 === 0 ? first : hammer;
}
export function stonesLeftInEnd(stonesThrown) {
  return MATCH.stonesPerEnd * 2 - stonesThrown;
}

// After a delivery settles: remove stones out of play, apply the hog-line
// rule (a stone stopping short of the hog without touching anything is
// removed), and police the free-guard zone for the first stones of the end.
// `before` is a snapshot of positions taken before the delivery.
export function settleDelivery(stones, runner, before, stonesThrownBefore) {
  const notes = [];
  for (const s of stones) {
    if (s.inPlay && outOfPlay(s)) { s.inPlay = false; s.moving = false; notes.push('out'); }
  }
  if (runner.inPlay && !runner.touched && runner.x + SHEET.stoneRadius < SHEET.hogX) {
    runner.inPlay = false;
    notes.push('hogged');
  }
  if (stonesThrownBefore < MATCH.freeGuardStones) {
    const removedGuard = before.some(old =>
      old.team !== runner.team && inFreeGuardZone(old) &&
      !stones.find(s => s.id === old.id && s.inPlay));
    if (removedGuard) {
      // Restore the end to how it stood; the delivered stone is removed.
      for (const s of stones) {
        const old = before.find(o => o.id === s.id);
        if (old) { s.x = old.x; s.y = old.y; s.inPlay = old.inPlay; }
        s.vx = 0; s.vy = 0; s.moving = false;
      }
      runner.inPlay = false;
      notes.push('free-guard');
    }
  }
  return notes;
}

// Who holds hammer next end: the team scored against; a blank end keeps it.
export function nextHammer(hammer, result) {
  if (result.team === -1) return hammer;
  return 1 - result.team;
}

// True when the next delivery is the hammer stone — the last of the end.
export function isHammerStone(hammer, stonesThrown) {
  return stonesThrown === MATCH.stonesPerEnd * 2 - 1 &&
    throwingTeam(hammer, stonesThrown) === hammer;
}

export function shotName(speed) {
  if (speed < 245) return 'Guard weight';
  if (speed < 335) return 'Draw weight';
  if (speed < 415) return 'Hack weight';
  if (speed < 500) return 'Takeout weight';
  return 'Peel weight';
}
