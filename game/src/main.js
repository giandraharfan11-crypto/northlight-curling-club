// Northlight Curling Club — match flow: ends, hammer, deliveries, sweeping,
// scoring, and the staged scenes the screenshots are taken from.
import { VIEW, SHEET, TEAMS, MATCH, PHYSICS, clamp } from './config.js';
import { makeStone, stepStones, anyMoving, simulateDelivery, speedOf, projectedStopX } from './physics.js';
import { scoreEnd, throwingTeam, settleDelivery, nextHammer, shotName } from './rules.js';
import { planShot, describeShot } from './ai.js';
import { drawScene } from './render.js';
import { createInput } from './input.js';
import * as audio from './audio.js';

const canvas = document.getElementById('game');
canvas.width = VIEW.width; canvas.height = VIEW.height;
const ctx = canvas.getContext('2d');
const ui = { time: 0, previewPath: null, menuButtons: null };

const state = {
  phase: 'menu', paused: false, help: false,
  end: 1, endsTotal: MATCH.defaultEnds, extraEnd: false,
  scores: [[], []], totals: [0, 0], hammer: 0, turn: 0,
  stones: [], stonesThrown: 0, thrownByTeam: [0, 0],
  aim: { angle: 0, speed: PHYSICS.drawSpeed, spin: 1, charging: false, chargeDir: 1 },
  runner: null, sweeping: false, stamina: 1, trail: [], particles: [],
  message: 'Welcome to Northlight Curling Club',
  countingIds: [], lastEndResult: null, difficulty: 1,
  aiTimer: 0, aiPlan: null, betweenTimer: 0, beforeShot: null,
  shotMode: new URLSearchParams(location.search).get('shot'),
};

function newMatch() {
  state.end = 1; state.extraEnd = false;
  state.scores = [[], []]; state.totals = [0, 0];
  state.hammer = 0; // Amber wins the toss and holds hammer in end 1
  state.lastEndResult = null;
  startEnd();
  state.message = 'End 1 — Azure throws first, Amber holds hammer';
}
function startEnd() {
  state.stones = []; state.stonesThrown = 0; state.thrownByTeam = [0, 0];
  state.trail = []; state.runner = null; state.countingIds = [];
  state.turn = throwingTeam(state.hammer, 0);
  state.phase = 'aim'; state.aiTimer = 0; state.aiPlan = null;
  resetAim();
}
function resetAim() {
  state.aim.angle = 0; state.aim.speed = PHYSICS.drawSpeed;
  state.aim.spin = 1; state.aim.charging = false; state.aim.chargeDir = 1;
}

function deliver(angle, speed, spin) {
  state.beforeShot = state.stones.filter(s => s.inPlay)
    .map(s => ({ id: s.id, team: s.team, x: s.x, y: s.y, inPlay: s.inPlay }));
  const stone = makeStone(state.turn, SHEET.hackX, SHEET.centreY);
  stone.vx = Math.cos(angle) * speed;
  stone.vy = Math.sin(angle) * speed;
  stone.spin = spin; stone.moving = true; stone.delivered = true;
  state.stones.push(stone);
  state.runner = stone;
  state.thrownByTeam[state.turn]++;
  state.trail = []; state.stamina = 1; state.sweeping = false;
  state.phase = 'slide';
  audio.initAudio(); audio.releaseWhoosh();
}

function finishDelivery() {
  const notes = settleDelivery(state.stones, state.runner, state.beforeShot, state.stonesThrown);
  state.stonesThrown++;
  const standing = scoreEnd(state.stones);
  state.countingIds = standing.counting.map(s => s.id);
  const who = TEAMS[state.turn].name;
  if (notes.includes('free-guard')) {
    state.message = 'Free-guard zone! The guard is restored, delivered stone removed';
  } else if (notes.includes('hogged')) {
    state.message = `${who} hogged it — stone removed short of the hog line`;
  } else if (standing.team === -1) {
    state.message = 'House is empty — nobody counting yet';
  } else {
    state.message = `${TEAMS[standing.team].name} lies ${standing.points}` +
      (standing.points > 1 ? ' — building a big end' : ' on the button side');
  }
  audio.stopSlideAudio();
  state.phase = 'between'; state.betweenTimer = 1.0;
}

function advanceAfterShot() {
  state.runner = null; state.trail = [];
  if (state.stonesThrown >= MATCH.stonesPerEnd * 2) { finishEnd(); return; }
  state.turn = throwingTeam(state.hammer, state.stonesThrown);
  state.phase = 'aim'; state.aiTimer = 0; state.aiPlan = null;
  resetAim();
  const left = MATCH.stonesPerEnd - state.thrownByTeam[state.turn];
  state.message = `${TEAMS[state.turn].name} to throw — ${left} stone${left === 1 ? '' : 's'} left` +
    (state.turn === state.hammer && left === 1 ? ' · HAMMER STONE' : '');
}

function finishEnd() {
  const result = scoreEnd(state.stones);
  state.lastEndResult = result;
  state.countingIds = result.counting.map(s => s.id);
  for (let t = 0; t < 2; t++) {
    const pts = result.team === t ? result.points : 0;
    state.scores[t][state.end - 1] = pts;
    state.totals[t] += pts;
  }
  state.hammer = nextHammer(state.hammer, result);
  if (result.team === -1) audio.blankTone();
  else { audio.scoreChime(result.points); if (result.points >= 3) audio.crowdSwell(); }
  const lastEnd = state.end >= state.endsTotal;
  if (lastEnd && state.totals[0] !== state.totals[1]) {
    state.phase = 'matchOver';
    state.message = 'Championship decided at Northlight';
    audio.winFanfare();
  } else {
    state.phase = 'endScore';
    state.message = result.team === -1 ? 'Blank end — hammer retained'
      : `${TEAMS[result.team].name} scores ${result.points} in end ${state.end}`;
  }
}

function nextEnd() {
  if (state.end >= state.endsTotal && state.totals[0] === state.totals[1]) {
    state.endsTotal++; state.extraEnd = true;
    state.message = 'Tied — extra end decides the championship';
  }
  state.end++;
  startEnd();
  state.message = `End ${state.end} — ${TEAMS[state.turn].name} throws first, ` +
    `${TEAMS[state.hammer].name} holds hammer`;
}

function aiShouldSweep() {
  const s = state.runner;
  if (!s || speedOf(s) < 30) return false;
  const targetX = state.aiPlan && state.aiPlan.kind === 'guard' ? SHEET.teeX - 210 : SHEET.teeX - 20;
  return projectedStopX(s) < targetX && state.stamina > 0.05;
}

function update(dt) {
  ui.time += dt;
  for (const p of state.trail) p.age += dt;
  state.trail = state.trail.filter(p => p.age < 7);
  for (const p of state.particles) { p.age += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 130 * dt; }
  state.particles = state.particles.filter(p => p.age < 0.7);
  if (state.paused || state.help || state.shotMode) return;

  if (state.phase === 'aim') {
    if (input.keys.has('arrowleft')) state.aim.angle -= dt * 0.14;
    if (input.keys.has('arrowright')) state.aim.angle += dt * 0.14;
    state.aim.angle = clamp(state.aim.angle, -0.42, 0.42);
    if (state.turn === 0 && state.aim.charging) {
      state.aim.speed += state.aim.chargeDir * dt * 300;
      if (state.aim.speed >= PHYSICS.maxSpeed) { state.aim.speed = PHYSICS.maxSpeed; state.aim.chargeDir = -1; }
      if (state.aim.speed <= PHYSICS.minSpeed) { state.aim.speed = PHYSICS.minSpeed; state.aim.chargeDir = 1; }
    }
    if (state.turn === 1) {
      state.aiTimer += dt;
      if (!state.aiPlan && state.aiTimer > 0.55) {
        state.aiPlan = planShot(state, state.difficulty);
        state.message = describeShot(state.aiPlan.kind, TEAMS[1].name) + '…';
      }
      if (state.aiPlan && state.aiTimer > 1.5) {
        const plan = state.aiPlan; state.aiPlan = null;
        deliver(plan.angle, plan.speed, plan.spin);
        state.aiPlan = plan; // kept for the sweep decision
      }
    }
  } else if (state.phase === 'slide') {
    const wantSweep = state.turn === 0 ? input.holding : aiShouldSweep();
    state.sweeping = wantSweep && state.stamina > 0.02 && speedOf(state.runner) > 25;
    state.stamina = clamp(state.stamina + (state.sweeping ? -dt * 0.24 : dt * 0.10), 0, 1);
    const events = stepStones(state.stones, dt, state.sweeping, state.runner.id);
    for (const e of events) {
      if (e.type !== 'hit') continue;
      audio.stoneClick(e.power);
      for (let i = 0; i < 14; i++) {
        const a = Math.random() * Math.PI * 2, v = 30 + Math.random() * 90;
        state.particles.push({ x: e.x, y: e.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 24, age: 0, r: 1 + Math.random() * 2.2 });
      }
    }
    audio.updateSlideAudio(speedOf(state.runner), state.sweeping);
    const s = state.runner;
    if (speedOf(s) > 20) {
      const last = state.trail[state.trail.length - 1];
      if (!last || Math.hypot(s.x - last.x, s.y - last.y) > 17) {
        state.trail.push({ x: s.x + s.vx * 0.09, y: s.y + s.vy * 0.09, age: 0, dir: Math.atan2(s.vy, s.vx) });
      }
    }
    if (!anyMoving(state.stones)) finishDelivery();
  } else if (state.phase === 'between') {
    state.betweenTimer -= dt;
    if (state.betweenTimer <= 0) advanceAfterShot();
  }
}

function frame(now) {
  const dt = Math.min(0.033, (now - (frame.last || now)) / 1000);
  frame.last = now;
  update(dt);
  ui.previewPath = (state.phase === 'aim' && state.turn === 0)
    ? simulateDelivery(state.aim.angle, state.aim.speed, state.aim.spin, state.stones, null).path
    : null;
  drawScene(ctx, state, ui);
  requestAnimationFrame(frame);
}

const input = createInput(canvas, {
  onAim(x, y) {
    if (state.phase === 'aim' && state.turn === 0 && !state.shotMode) {
      state.aim.angle = input.aimAngle();
    }
  },
  onPress(x, y) {
    audio.initAudio();
    if (state.shotMode || state.paused || state.help) return;
    if (state.phase === 'menu') {
      const b = ui.menuButtons;
      if (!b) return;
      const hit = r => x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;
      if (hit(b.ends)) {
        const i = MATCH.endsChoices.indexOf(state.endsTotal);
        state.endsTotal = MATCH.endsChoices[(i + 1) % MATCH.endsChoices.length];
        audio.uiTick();
      } else if (hit(b.difficulty)) {
        state.difficulty = (state.difficulty + 1) % 3;
        audio.uiTick();
      } else if (hit(b.play)) { newMatch(); audio.uiTick(); }
      return;
    }
    if (state.phase === 'aim' && state.turn === 0) {
      state.aim.charging = true; state.aim.chargeDir = 1;
      state.aim.speed = PHYSICS.minSpeed;
    }
    if (state.phase === 'endScore') nextEnd();
    if (state.phase === 'matchOver') { state.phase = 'menu'; stageMenuIce(); }
  },
  onRelease() {
    if (state.phase === 'aim' && state.turn === 0 && state.aim.charging) {
      state.aim.charging = false;
      state.message = `Amber delivers — ${shotName(state.aim.speed).toLowerCase()}, ` +
        (state.aim.spin > 0 ? 'in-turn' : 'out-turn');
      deliver(state.aim.angle, state.aim.speed, state.aim.spin);
    }
  },
  onKey(key) {
    if (key === 'h') { state.help = !state.help; return; }
    if (key === 'm') { audio.initAudio(); state.message = audio.setMuted(!audio.isMuted()) ? 'Sound off' : 'Sound on'; return; }
    if (state.help) return;
    if (key === 'p') { state.paused = !state.paused; return; }
    if (key === 'r') { state.paused = false; newMatch(); return; }
    if (state.phase === 'menu') {
      if (key === 'arrowleft' || key === 'arrowright') {
        const i = MATCH.endsChoices.indexOf(state.endsTotal);
        const d = key === 'arrowright' ? 1 : -1;
        state.endsTotal = MATCH.endsChoices[(i + d + MATCH.endsChoices.length) % MATCH.endsChoices.length];
      }
      if (key === 'arrowup' || key === 'arrowdown') state.difficulty = (state.difficulty + 1) % 3;
      if (key === 'enter' || key === ' ') newMatch();
      return;
    }
    if (state.phase === 'aim' && state.turn === 0) {
      if (key === 'q') state.aim.spin = 1;
      if (key === 'e') state.aim.spin = -1;
    }
    if (key === ' ' && state.phase === 'endScore') nextEnd();
  },
});

// ---- Staged scenes: real game state, arranged for the screenshots ----
function place(team, x, y, angle = 0.4) {
  const s = makeStone(team, x, y);
  s.angle = angle; s.delivered = true;
  state.stones.push(s);
  return s;
}
function stageMenuIce() {
  state.stones = []; state.trail = []; state.countingIds = [];
  state.scores = [[], []]; state.totals = [0, 0]; state.end = 1;
  state.thrownByTeam = [0, 0]; state.hammer = 0; state.turn = 0;
  place(1, 1024, 394); place(0, 1062, 432, 1.2); place(1, 1098, 366, 2.1);
  place(0, 840, 374, 0.8); place(1, 798, 450, 1.7);
  state.message = 'Welcome to Northlight Curling Club';
}
function stageScores(amber, azure) {
  state.scores = [amber.slice(), azure.slice()];
  state.totals = [amber.reduce((a, b) => a + b, 0), azure.reduce((a, b) => a + b, 0)];
}
function stageShot(name) {
  if (name === 'cover') {
    state.end = 6; state.endsTotal = 8; state.hammer = 0; state.turn = 0;
    stageScores([2, 0, 1, 0, 2], [0, 1, 0, 3, 0]);
    state.thrownByTeam = [7, 7]; state.stonesThrown = 13;
    state.stones = [];
    place(1, 1026, 390, 0.9); place(0, 1064, 434, 2.0); place(1, 1102, 364, 1.4);
    place(0, 966, 330, 0.2); place(1, 1148, 452, 2.6); place(0, 838, 368, 1.1);
    place(1, 794, 452, 0.5); place(0, 1006, 478, 1.9);
    const runner = place(0, 688, 354, 0.7);
    runner.vx = 205; runner.vy = -16; runner.spin = 1; runner.moving = true;
    state.runner = runner; state.phase = 'slide'; state.sweeping = true; state.stamina = 0.72;
    state.trail = [];
    for (let i = 0; i < 26; i++) {
      const t = i / 25;
      state.trail.push({
        x: 210 + t * 500, y: 401 - Math.sin(t * 1.35) * 52, age: (1 - t) * 2.4,
        dir: -0.1 + t * 0.05,
      });
    }
    state.message = 'End 6 — Amber sweeps the draw around the guard, hammer in hand';
  } else if (name === 'aim') {
    state.end = 3; state.endsTotal = 8; state.hammer = 1; state.turn = 0;
    stageScores([1, 0], [0, 2]);
    state.thrownByTeam = [4, 4]; state.stonesThrown = 8;
    state.stones = [];
    place(1, 1038, 398, 1.0); place(0, 1076, 440, 0.3); place(1, 984, 348, 2.2);
    place(0, 852, 356, 1.5); place(1, 806, 468, 0.6); place(0, 1118, 470, 2.8);
    state.phase = 'aim';
    state.aim.angle = 0.032; state.aim.speed = 314; state.aim.spin = 1;
    state.message = 'Amber to throw — draw weight, in-turn, around the centre guard';
  } else if (name === 'house') {
    state.end = 7; state.endsTotal = 8; state.hammer = 1; state.turn = 0;
    state.stones = [];
    const a1 = place(0, 1028, 398, 0.8), a2 = place(0, 1066, 436, 1.9), a3 = place(0, 996, 442, 2.4);
    place(1, 1104, 362, 0.4); place(1, 962, 342, 1.3); place(0, 1136, 462, 2.9);
    place(1, 846, 380, 0.1); place(0, 802, 458, 1.6); place(1, 1180, 398, 2.2);
    stageScores([2, 0, 1, 0, 2, 0, 3], [0, 1, 0, 3, 0, 1, 0]);
    state.thrownByTeam = [8, 8]; state.stonesThrown = 16;
    state.lastEndResult = { team: 0, points: 3, counting: [a1, a2, a3] };
    state.countingIds = [a1.id, a2.id, a3.id];
    state.phase = 'endScore';
    state.message = 'Amber scores 3 in end 7 — hammer passes to Azure';
  } else if (name === 'final') {
    state.end = 8; state.endsTotal = 8; state.hammer = 1; state.turn = 0;
    state.stones = [];
    place(0, 1030, 396, 1.1); place(1, 1070, 438, 0.2); place(0, 992, 348, 2.0);
    place(1, 1110, 368, 1.6); place(0, 850, 390, 0.7); place(1, 1144, 458, 2.7);
    stageScores([2, 0, 1, 0, 2, 0, 3, 0], [0, 1, 0, 3, 0, 1, 0, 1]);
    state.thrownByTeam = [8, 8]; state.stonesThrown = 16;
    state.phase = 'matchOver';
    state.message = 'Championship decided at Northlight';
  }
}

if (state.shotMode) stageShot(state.shotMode);
else stageMenuIce();
requestAnimationFrame(frame);
