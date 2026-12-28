// Stone physics: ice drag, the curl of a turning stone, and collisions.
import { SHEET, PHYSICS, clamp } from './config.js';

let nextStoneId = 1;
export function makeStone(team, x, y) {
  return {
    id: nextStoneId++, team, x, y, vx: 0, vy: 0,
    spin: 0, angle: Math.random() * Math.PI * 2,
    moving: false, inPlay: true, delivered: false, touched: false,
  };
}
export function cloneStone(s) { return { ...s }; }
export function speedOf(s) { return Math.hypot(s.vx, s.vy); }

// Advance every moving stone by dt seconds. `sweeping` is true while the
// delivering team brushes in front of the running stone.
export function stepStones(stones, dt, sweeping, runnerId) {
  const events = [];
  const sub = Math.max(1, Math.ceil(dt / (1 / 240)));
  const h = dt / sub;
  for (let i = 0; i < sub; i++) {
    for (const s of stones) {
      if (!s.inPlay || !s.moving) continue;
      const sp = speedOf(s);
      if (sp <= PHYSICS.stopSpeed) { s.vx = 0; s.vy = 0; s.moving = false; continue; }
      const swept = sweeping && s.id === runnerId;
      const drag = PHYSICS.friction * (swept ? PHYSICS.sweptFriction : 1);
      // Curl: a turning stone bends sideways, harder as it slows — the
      // late break every curler plans around. Sweeping holds it straighter.
      const curlAccel = s.spin * PHYSICS.curl * (130 / (sp + 70)) * (swept ? PHYSICS.sweptCurl : 1);
      const px = s.vy / sp, py = -s.vx / sp; // left of travel (screen y grows down)
      s.vx += px * curlAccel * h;
      s.vy += py * curlAccel * h;
      const sp2 = speedOf(s);
      const slowed = Math.max(0, sp2 - drag * h);
      s.vx *= slowed / sp2; s.vy *= slowed / sp2;
      s.x += s.vx * h; s.y += s.vy * h;
      s.angle += s.spin * h * 1.6;
      if (slowed <= PHYSICS.stopSpeed) { s.vx = 0; s.vy = 0; s.moving = false; }
    }
    collide(stones, events);
  }
  return events;
}

// Equal-mass elastic collisions with a little energy loss and spin transfer.
export function collide(stones, events) {
  const r = SHEET.stoneRadius, min = r * 2;
  for (let i = 0; i < stones.length; i++) {
    for (let j = i + 1; j < stones.length; j++) {
      const a = stones[i], b = stones[j];
      if (!a.inPlay || !b.inPlay) continue;
      const dx = b.x - a.x, dy = b.y - a.y;
      const d2 = dx * dx + dy * dy;
      if (d2 >= min * min || d2 === 0) continue;
      const d = Math.sqrt(d2), nx = dx / d, ny = dy / d;
      const overlap = (min - d) / 2;
      a.x -= nx * overlap; a.y -= ny * overlap;
      b.x += nx * overlap; b.y += ny * overlap;
      const rvx = b.vx - a.vx, rvy = b.vy - a.vy;
      const along = rvx * nx + rvy * ny;
      if (along >= 0) continue;
      const impulse = -(1 + PHYSICS.restitution) * along / 2;
      a.vx -= impulse * nx; a.vy -= impulse * ny;
      b.vx += impulse * nx; b.vy += impulse * ny;
      const kick = clamp(Math.abs(along) / 300, 0, 1);
      b.spin = clamp(b.spin + a.spin * 0.35 * kick, -1, 1);
      a.spin *= 0.55;
      a.moving = speedOf(a) > PHYSICS.stopSpeed;
      b.moving = speedOf(b) > PHYSICS.stopSpeed;
      a.touched = b.touched = true;
      events.push({ type: 'hit', power: Math.abs(along), x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
    }
  }
}

export function anyMoving(stones) { return stones.some(s => s.inPlay && s.moving); }

// Where the running stone would stop on empty ice if nobody swept again —
// the sweepers' cue, and a fair picture of the weight actually delivered.
export function projectedStopX(s) {
  return s.x + (s.vx * Math.abs(s.vx)) / (2 * PHYSICS.friction);
}

// Where a delivery would come to rest on empty ice (aim preview + AI brain).
export function simulateDelivery(angle, speed, spin, stones, sweepPlan) {
  const ghost = makeStone(-1, SHEET.hackX, SHEET.centreY);
  ghost.vx = Math.cos(angle) * speed;
  ghost.vy = Math.sin(angle) * speed;
  ghost.spin = spin; ghost.moving = true; ghost.delivered = true;
  const world = stones.filter(s => s.inPlay).map(cloneStone);
  world.push(ghost);
  const path = [{ x: ghost.x, y: ghost.y }];
  let t = 0;
  while (anyMoving(world) && t < 14) {
    const sweeping = sweepPlan ? sweepPlan(ghost, t) : false;
    stepStones(world, 1 / 60, sweeping, ghost.id);
    t += 1 / 60;
    if (path.length === 0 || Math.hypot(ghost.x - path[path.length - 1].x, ghost.y - path[path.length - 1].y) > 26) {
      path.push({ x: ghost.x, y: ghost.y });
    }
  }
  path.push({ x: ghost.x, y: ghost.y });
  return { path, stones: world, runner: ghost, seconds: t };
}
