// All drawing: the sheet from above, house, stones, brush trail, sweepers,
// scoreboard with end / hammer / score, aim preview and meters.
import { VIEW, SHEET, TEAMS, COLOURS, PHYSICS, WEIGHT_ZONES, clamp } from './config.js';
import { shotName } from './rules.js';

let pebble = null;
function makePebble() {
  pebble = document.createElement('canvas');
  pebble.width = VIEW.width; pebble.height = VIEW.height;
  const c = pebble.getContext('2d');
  let seed = 1234567;
  const rnd = () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
  for (let i = 0; i < 5200; i++) {
    const x = SHEET.left + rnd() * (SHEET.right - SHEET.left);
    const y = SHEET.top + rnd() * (SHEET.bottom - SHEET.top);
    c.fillStyle = rnd() > 0.5 ? 'rgba(255,255,255,0.5)' : 'rgba(120,170,210,0.28)';
    c.beginPath(); c.arc(x, y, 0.8 + rnd() * 1.5, 0, Math.PI * 2); c.fill();
  }
  for (let i = 0; i < 46; i++) { // faint skate scuffs along the sheet
    c.strokeStyle = 'rgba(140,185,220,0.16)';
    c.lineWidth = 1 + rnd() * 2;
    c.beginPath();
    const y = SHEET.top + rnd() * (SHEET.bottom - SHEET.top);
    c.moveTo(SHEET.left + rnd() * 300, y);
    c.bezierCurveTo(500, y + rnd() * 24 - 12, 850, y + rnd() * 24 - 12, SHEET.right - rnd() * 200, y);
    c.stroke();
  }
}

function roundRect(c, x, y, w, h, r) {
  c.beginPath();
  c.moveTo(x + r, y);
  c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r);
  c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r);
  c.closePath();
}
function text(c, str, x, y, size, colour, align = 'left', weight = '700') {
  c.fillStyle = colour;
  c.font = `${weight} ${size}px "Segoe UI", system-ui, sans-serif`;
  c.textAlign = align; c.textBaseline = 'middle';
  c.fillText(str, x, y);
}

export function drawScene(c, state, ui) {
  if (!pebble) makePebble();
  drawBackdrop(c);
  drawSheet(c, state);
  drawBrushTrail(c, state);
  if (ui.previewPath && state.phase === 'aim') drawAimPreview(c, state, ui);
  for (const s of state.stones) if (s.inPlay) drawStone(c, s, state);
  if (state.phase === 'aim') drawDeliveryStone(c, state);
  if (state.phase === 'slide' && state.runner) drawSweepers(c, state, ui.time);
  drawIceParticles(c, state);
  drawHouseInset(c, state);
  drawScoreboard(c, state);
  drawBottomBar(c, state, ui);
  if (state.phase === 'menu') drawMenu(c, state, ui);
  if (state.phase === 'endScore') drawEndBanner(c, state);
  if (state.phase === 'matchOver') drawMatchBanner(c, state);
  if (state.paused) drawPause(c);
  if (state.help) drawHelp(c);
}

function drawBackdrop(c) {
  const g = c.createLinearGradient(0, 0, 0, VIEW.height);
  g.addColorStop(0, '#0a1c30'); g.addColorStop(1, '#12314f');
  c.fillStyle = g; c.fillRect(0, 0, VIEW.width, VIEW.height);
  // Arena boards with the club's own sponsors, above and below the ice.
  c.fillStyle = '#f4f8fb';
  c.fillRect(SHEET.left - 14, SHEET.top - 30, SHEET.right - SHEET.left + 28, 22);
  c.fillRect(SHEET.left - 14, SHEET.bottom + 8, SHEET.right - SHEET.left + 28, 22);
  const ads = ['NORTHLIGHT', 'FROSTLINE CLUB', 'PEBBLE & CO', 'AURORA ICE', 'GRANITE WORKS', 'NORTHLIGHT'];
  ads.forEach((ad, i) => {
    const x = 150 + i * 198;
    text(c, ad, x, SHEET.top - 19, 13, i % 2 ? '#1c6fe8' : '#e8641c', 'center', '800');
    text(c, ad, x, SHEET.bottom + 19, 13, i % 2 ? '#e8641c' : '#1c6fe8', 'center', '800');
  });
}

function drawSheet(c, state) {
  const { left, right, top, bottom, centreY } = SHEET;
  const g = c.createLinearGradient(left, top, right, bottom);
  g.addColorStop(0, COLOURS.iceTop); g.addColorStop(0.55, '#dff1fc'); g.addColorStop(1, COLOURS.iceBottom);
  c.save();
  roundRect(c, left, top, right - left, bottom - top, 18);
  c.fillStyle = g; c.fill();
  c.clip();
  c.drawImage(pebble, 0, 0);
  // Free-guard zone tint between hog line and house.
  c.fillStyle = 'rgba(242,179,61,0.10)';
  c.fillRect(SHEET.hogX, top, SHEET.teeX - SHEET.houseRadius - SHEET.hogX, bottom - top);
  // Centre line and side lines.
  c.strokeStyle = COLOURS.line; c.lineWidth = 2;
  line(c, left, centreY, right, centreY);
  line(c, left, top + 26, right, top + 26);
  line(c, left, bottom - 26, right, bottom - 26);
  // Hog line (red), tee line and back line (blue).
  c.strokeStyle = COLOURS.hog; c.lineWidth = 7;
  line(c, SHEET.hogX, top, SHEET.hogX, bottom);
  c.strokeStyle = COLOURS.tee; c.lineWidth = 3;
  line(c, SHEET.teeX, top, SHEET.teeX, bottom);
  line(c, SHEET.backX, top, SHEET.backX, bottom);
  text(c, 'HOG LINE', SHEET.hogX, top + 14, 11, '#b23a36', 'center', '800');
  text(c, 'FREE-GUARD ZONE', (SHEET.hogX + SHEET.teeX - SHEET.houseRadius) / 2, bottom - 14, 11, '#9a7414', 'center', '800');
  drawHouse(c, SHEET.teeX, centreY, SHEET.houseRadius);
  // The hack the stones are delivered from.
  c.fillStyle = '#33506e';
  roundRect(c, SHEET.hackX - 26, centreY - 30, 16, 60, 5); c.fill();
  c.fillStyle = '#5b7d9e';
  roundRect(c, SHEET.hackX - 22, centreY - 24, 8, 48, 4); c.fill();
  text(c, 'HACK', SHEET.hackX - 18, centreY + 48, 11, '#52748f', 'center', '800');
  c.restore();
  c.strokeStyle = '#8fb8d8'; c.lineWidth = 2;
  roundRect(c, left, top, right - left, bottom - top, 18); c.stroke();
}
function line(c, x1, y1, x2, y2) { c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.stroke(); }

export function drawHouse(c, cx, cy, r) {
  const rings = [
    [r, '#2f6fb4'], [r * 0.72, '#ffffff'], [r * 0.46, '#d64541'], [r * 0.2, '#ffffff'],
  ];
  for (const [radius, colour] of rings) {
    c.beginPath(); c.arc(cx, cy, radius, 0, Math.PI * 2);
    c.fillStyle = colour; c.fill();
    c.strokeStyle = 'rgba(30,70,110,0.35)'; c.lineWidth = 1.5; c.stroke();
  }
  c.beginPath(); c.arc(cx, cy, 5, 0, Math.PI * 2);
  c.fillStyle = '#10263d'; c.fill();
  // Cross hairs through the button.
  c.strokeStyle = 'rgba(16,38,61,0.4)'; c.lineWidth = 2;
  line(c, cx - r, cy, cx + r, cy);
  line(c, cx, cy - r, cx, cy + r);
}

export function drawStone(c, s, state) {
  const r = SHEET.stoneRadius, team = TEAMS[s.team];
  c.save();
  c.translate(s.x, s.y);
  c.beginPath(); c.ellipse(3, 5, r, r * 0.92, 0, 0, Math.PI * 2);
  c.fillStyle = 'rgba(20,50,80,0.28)'; c.fill();
  const g = c.createRadialGradient(-6, -7, 3, 0, 0, r);
  g.addColorStop(0, '#f2f5f7'); g.addColorStop(0.55, '#c3ccd4'); g.addColorStop(1, '#77828e');
  c.beginPath(); c.arc(0, 0, r, 0, Math.PI * 2); c.fillStyle = g; c.fill();
  c.strokeStyle = '#4c5864'; c.lineWidth = 1.6; c.stroke();
  // Granite speckle.
  c.fillStyle = 'rgba(70,84,98,0.5)';
  for (let i = 0; i < 7; i++) {
    const a = s.id * 2.39 + i * 0.9, d = 5 + (i * 37 % 9);
    c.beginPath(); c.arc(Math.cos(a) * d, Math.sin(a) * d, 1.1, 0, Math.PI * 2); c.fill();
  }
  // Coloured handle, rotating with the stone's turn.
  c.rotate(s.angle);
  const hg = c.createLinearGradient(-r, 0, r, 0);
  hg.addColorStop(0, team.handleDark); hg.addColorStop(0.5, team.handle); hg.addColorStop(1, team.handleDark);
  c.fillStyle = hg;
  roundRect(c, -11, -4.5, 22, 9, 4.5); c.fill();
  c.strokeStyle = 'rgba(0,0,0,0.3)'; c.lineWidth = 1; c.stroke();
  c.beginPath(); c.arc(0, 0, 3.4, 0, Math.PI * 2);
  c.fillStyle = '#e8edf1'; c.fill();
  c.restore();
  if (state && state.countingIds && state.countingIds.includes(s.id)) {
    c.beginPath(); c.arc(s.x, s.y, r + 5 + Math.sin(Date.now() / 220) * 1.6, 0, Math.PI * 2);
    c.strokeStyle = COLOURS.gold; c.lineWidth = 3; c.stroke();
  }
  if (state && state.runner && s.id === state.runner.id && state.phase === 'slide') {
    c.beginPath(); c.arc(s.x, s.y, r + 4, 0, Math.PI * 2);
    c.strokeStyle = team.glow; c.lineWidth = 2.5; c.stroke();
  }
}

function drawDeliveryStone(c, state) {
  const ghost = { id: 999, team: state.turn, x: SHEET.hackX, y: SHEET.centreY, angle: state.aim.spin * 0.7 };
  drawStone(c, ghost, null);
  // The skip's broom marks the target line in the house.
  const tx = SHEET.teeX, ty = SHEET.centreY + Math.tan(state.aim.angle) * (SHEET.teeX - SHEET.hackX);
  c.save(); c.translate(tx, clamp(ty, SHEET.top + 20, SHEET.bottom - 20));
  c.strokeStyle = '#7a4b21'; c.lineWidth = 4; line(c, 0, 0, 26, -30);
  c.fillStyle = TEAMS[state.turn].handle;
  roundRect(c, -13, -6, 26, 12, 5); c.fill();
  c.restore();
}

// The swept path stays visible as a polished, lighter brush trail.
function drawBrushTrail(c, state) {
  if (!state.trail.length) return;
  c.save();
  for (const p of state.trail) {
    const a = clamp(0.52 - p.age * 0.06, 0, 0.52);
    if (a <= 0) continue;
    c.fillStyle = `rgba(255,255,255,${a})`;
    c.beginPath();
    c.ellipse(p.x, p.y, 20, 13, p.dir, 0, Math.PI * 2);
    c.fill();
    c.strokeStyle = `rgba(150,200,235,${a * 0.8})`;
    c.lineWidth = 1.4;
    for (let i = -2; i <= 2; i++) {
      const ox = Math.cos(p.dir + Math.PI / 2) * i * 5, oy = Math.sin(p.dir + Math.PI / 2) * i * 5;
      line(c, p.x + ox - Math.cos(p.dir) * 14, p.y + oy - Math.sin(p.dir) * 14,
        p.x + ox + Math.cos(p.dir) * 14, p.y + oy + Math.sin(p.dir) * 14);
    }
  }
  c.restore();
}

// Two sweepers brush ahead of the running stone, brooms working side to side.
function drawSweepers(c, state, time) {
  const s = state.runner;
  const sp = Math.hypot(s.vx, s.vy) || 1;
  const fx = s.vx / sp, fy = s.vy / sp, px = -fy, py = fx;
  const team = TEAMS[s.team];
  for (const side of [-1, 1]) {
    const bx = s.x + fx * 34 + px * side * 30;
    const by = s.y + fy * 34 + py * side * 30;
    const scrub = state.sweeping ? Math.sin(time * 19 + side) * 9 : Math.sin(time * 3 + side) * 2;
    const headX = s.x + fx * 30 + px * scrub;
    const headY = s.y + fy * 30 + py * scrub;
    c.save();
    c.beginPath(); c.ellipse(bx + 3, by + 6, 15, 11, 0, 0, Math.PI * 2);
    c.fillStyle = 'rgba(20,50,80,0.25)'; c.fill();
    // Broom shaft and head.
    c.strokeStyle = '#6d4420'; c.lineWidth = 3.5;
    line(c, bx, by, headX, headY);
    c.save(); c.translate(headX, headY); c.rotate(Math.atan2(fy, fx));
    c.fillStyle = state.sweeping ? COLOURS.gold : team.handle;
    roundRect(c, -5, -15, 10, 30, 4); c.fill();
    c.restore();
    // Body from above: team jacket, head, cap.
    const g = c.createRadialGradient(bx - 4, by - 5, 3, bx, by, 15);
    g.addColorStop(0, team.glow); g.addColorStop(1, team.handleDark);
    c.beginPath(); c.arc(bx, by, 14, 0, Math.PI * 2); c.fillStyle = g; c.fill();
    c.strokeStyle = 'rgba(0,0,0,0.3)'; c.stroke();
    c.beginPath(); c.arc(bx, by, 7, 0, Math.PI * 2);
    c.fillStyle = '#f0c8a0'; c.fill();
    c.beginPath(); c.arc(bx, by, 7, Math.PI * 0.9, Math.PI * 1.9);
    c.fillStyle = team.handleDark; c.fill();
    c.restore();
  }
  if (state.sweeping) {
    text(c, 'SWEEP!', s.x, s.y - 52, 17, '#b23a36', 'center', '900');
  }
}

function drawAimPreview(c, state, ui) {
  const path = ui.previewPath;
  c.save();
  c.setLineDash([2, 11]);
  c.strokeStyle = TEAMS[state.turn].handle;
  c.lineWidth = 4; c.lineCap = 'round';
  c.beginPath();
  path.forEach((p, i) => i === 0 ? c.moveTo(p.x, p.y) : c.lineTo(p.x, p.y));
  c.stroke();
  c.setLineDash([]);
  const end = path[path.length - 1];
  c.globalAlpha = 0.45;
  drawStone(c, { id: 998, team: state.turn, x: end.x, y: end.y, angle: 0.6 }, null);
  c.globalAlpha = 1;
  c.restore();
}

// A magnified house in the corner so shot stone is never in doubt.
function drawHouseInset(c, state) {
  const cx = 118, cy = 216, r = 58;
  c.save();
  c.beginPath(); c.arc(cx, cy, r + 7, 0, Math.PI * 2);
  c.fillStyle = 'rgba(13,34,56,0.88)'; c.fill();
  c.strokeStyle = COLOURS.panelEdge; c.lineWidth = 2; c.stroke();
  c.beginPath(); c.arc(cx, cy, r, 0, Math.PI * 2); c.clip();
  c.fillStyle = '#e8f4fc'; c.fillRect(cx - r, cy - r, r * 2, r * 2);
  drawHouse(c, cx, cy, r * 0.92);
  const scale = (r * 0.92) / SHEET.houseRadius;
  for (const s of state.stones) {
    if (!s.inPlay) continue;
    const x = cx + (s.x - SHEET.teeX) * scale, y = cy + (s.y - SHEET.centreY) * scale;
    if (Math.hypot(x - cx, y - cy) > r) continue;
    c.beginPath(); c.arc(x, y, SHEET.stoneRadius * scale, 0, Math.PI * 2);
    c.fillStyle = TEAMS[s.team].handle; c.fill();
    c.strokeStyle = '#33475c'; c.lineWidth = 1; c.stroke();
  }
  c.restore();
  text(c, 'HOUSE CAM', cx, cy + r + 16, 10, COLOURS.muted, 'center', '800');
}

function drawScoreboard(c, state) {
  c.fillStyle = COLOURS.panel;
  c.fillRect(0, 0, VIEW.width, 104);
  c.fillStyle = COLOURS.gold; c.fillRect(0, 104, VIEW.width, 3);
  text(c, 'NORTHLIGHT', 24, 30, 24, '#ffffff', 'left', '900');
  text(c, 'CURLING CLUB', 24, 58, 13, COLOURS.muted, 'left', '800');
  text(c, state.phase === 'menu' ? 'CHAMPIONSHIP MATCH' :
    `END ${Math.min(state.end, state.endsTotal)} OF ${state.endsTotal}${state.extraEnd ? ' · EXTRA END' : ''}`,
    24, 84, 14, COLOURS.gold, 'left', '800');

  // End-by-end score grid in the sport's own style.
  const gx = 322, gw = 52;
  text(c, 'END', gx - 12, 24, 11, COLOURS.muted, 'right', '800');
  for (let e = 1; e <= state.endsTotal; e++) {
    const x = gx + (e - 1) * gw;
    const live = e === state.end && state.phase !== 'matchOver';
    if (live) { c.fillStyle = 'rgba(242,179,61,0.18)'; roundRect(c, x - 3, 10, gw - 4, 84, 6); c.fill(); }
    text(c, String(e), x + gw / 2 - 4, 24, 13, live ? COLOURS.gold : COLOURS.muted, 'center', '800');
    for (let t = 0; t < 2; t++) {
      const v = state.scores[t][e - 1];
      text(c, v === undefined ? '·' : String(v), x + gw / 2 - 4, 52 + t * 30, 19,
        v ? TEAMS[t].glow : COLOURS.muted, 'center', '900');
    }
  }
  const tx = gx + state.endsTotal * gw + 26;
  text(c, 'TOTAL', tx + 24, 24, 11, COLOURS.muted, 'center', '800');
  for (let t = 0; t < 2; t++) {
    text(c, String(state.totals[t]), tx + 24, 52 + t * 30, 26, '#ffffff', 'center', '900');
  }

  // Team rows: name, hammer, stones still to throw this end.
  for (let t = 0; t < 2; t++) {
    const y = 52 + t * 30;
    c.beginPath(); c.arc(238, y, 10, 0, Math.PI * 2);
    c.fillStyle = TEAMS[t].handle; c.fill();
    c.strokeStyle = '#dfe9f2'; c.lineWidth = 2; c.stroke();
    text(c, TEAMS[t].name.toUpperCase(), 218, y, 14, '#ffffff', 'right', '800');
    if (state.hammer === t) drawHammer(c, tx + 92, y, COLOURS.gold);
    const thrown = state.thrownByTeam[t];
    for (let i = 0; i < 8; i++) {
      const x = tx + 132 + i * 22;
      c.beginPath(); c.arc(x, y, 8, 0, Math.PI * 2);
      if (i < 8 - thrown) { c.fillStyle = TEAMS[t].handle; c.fill(); }
      c.strokeStyle = i < 8 - thrown ? '#dfe9f2' : '#44617e';
      c.lineWidth = 1.6; c.stroke();
    }
  }
  text(c, 'HAMMER', tx + 92, 24, 11, COLOURS.gold, 'center', '800');
  text(c, 'STONES LEFT', tx + 132 + 3.5 * 22, 24, 11, COLOURS.muted, 'center', '800');
  if (state.turn >= 0 && (state.phase === 'aim' || state.phase === 'slide')) {
    text(c, `${TEAMS[state.turn].name.toUpperCase()} TO THROW`, VIEW.width - 24, 84, 13,
      TEAMS[state.turn].glow, 'right', '800');
  }
}

function drawHammer(c, x, y, colour) {
  c.save(); c.translate(x, y); c.rotate(-0.6);
  c.fillStyle = '#a9743f'; c.fillRect(-2.5, -2, 5, 17);
  c.fillStyle = colour;
  roundRect(c, -11, -12, 22, 10, 3); c.fill();
  c.restore();
}

function drawBottomBar(c, state, ui) {
  c.fillStyle = COLOURS.panel;
  c.fillRect(0, 692, VIEW.width, 28);
  text(c, state.message || '', 24, 706, 14, '#ffffff', 'left', '700');
  const hint = state.phase === 'aim'
    ? 'Mouse aim · hold SPACE/click for weight · Q/E turn · H help'
    : state.phase === 'slide'
      ? 'Hold SPACE / mouse to SWEEP — straighter and farther'
      : 'P pause · R restart · M mute · H help';
  text(c, hint, VIEW.width - 24, 706, 12.5, COLOURS.muted, 'right', '600');

  if (state.phase === 'aim' && state.turn === 0) drawWeightMeter(c, state);
  if (state.phase === 'slide') drawSweepMeter(c, state);
}

function drawWeightMeter(c, state) {
  const x = 356, y = 646, w = 568, h = 34;
  c.save();
  c.fillStyle = 'rgba(13,34,56,0.92)';
  roundRect(c, x - 14, y - 46, w + 28, h + 60, 10); c.fill();
  c.strokeStyle = COLOURS.panelEdge; c.stroke();
  const px = v => x + (v - PHYSICS.minSpeed) / (PHYSICS.maxSpeed - PHYSICS.minSpeed) * w;
  let lo = PHYSICS.minSpeed;
  for (const zone of WEIGHT_ZONES) {
    c.fillStyle = zone.colour;
    c.fillRect(px(lo), y, px(zone.upTo) - px(lo), h);
    text(c, zone.label, (px(lo) + px(zone.upTo)) / 2, y + h / 2, 11, 'rgba(10,25,40,0.85)', 'center', '900');
    lo = zone.upTo;
  }
  const marker = px(state.aim.speed);
  c.fillStyle = '#ffffff';
  c.beginPath();
  c.moveTo(marker, y - 9); c.lineTo(marker - 8, y - 22); c.lineTo(marker + 8, y - 22);
  c.closePath(); c.fill();
  c.fillRect(marker - 2, y - 4, 4, h + 8);
  text(c, `${shotName(state.aim.speed).toUpperCase()}  ·  TURN ${state.aim.spin > 0 ? 'IN (curls left)' : 'OUT (curls right)'}`,
    x + w / 2, y - 32, 14, '#ffffff', 'center', '800');
  c.restore();
}

function drawSweepMeter(c, state) {
  const x = 466, y = 652, w = 348;
  c.save();
  c.fillStyle = 'rgba(13,34,56,0.92)';
  roundRect(c, x - 14, y - 26, w + 28, 52, 10); c.fill();
  c.strokeStyle = COLOURS.panelEdge; c.stroke();
  text(c, state.sweeping ? 'SWEEPING — HOLDING THE LINE' : 'SWEEPERS READY', x + w / 2, y - 12, 12,
    state.sweeping ? COLOURS.gold : COLOURS.muted, 'center', '800');
  c.fillStyle = '#274b6b'; roundRect(c, x, y, w, 14, 7); c.fill();
  c.fillStyle = state.stamina > 0.25 ? COLOURS.good : COLOURS.warn;
  roundRect(c, x, y, w * clamp(state.stamina, 0, 1), 14, 7); c.fill();
  c.restore();
}

function banner(c, title, lines, accent) {
  c.save();
  c.fillStyle = 'rgba(6,18,32,0.55)';
  c.fillRect(0, 107, VIEW.width, VIEW.height - 107);
  const w = 580, h = 120 + lines.length * 34, cx = 585, x = cx - w / 2, y = 250;
  c.fillStyle = 'rgba(13,34,56,0.96)';
  roundRect(c, x, y, w, h, 16); c.fill();
  c.strokeStyle = accent; c.lineWidth = 3; c.stroke();
  text(c, title, cx, y + 52, 38, '#ffffff', 'center', '900');
  lines.forEach((l, i) => text(c, l, cx, y + 102 + i * 34, 18, COLOURS.text, 'center', '600'));
  c.restore();
}
function drawEndBanner(c, state) {
  const r = state.lastEndResult;
  if (!r) return;
  if (r.team === -1) {
    banner(c, `END ${state.end} — BLANK`, [
      'No stone counted. The hammer stays put.',
      `${TEAMS[state.hammer].name} keeps hammer for end ${state.end + 1}.`,
      'Press SPACE for the next end',
    ], COLOURS.muted);
  } else {
    banner(c, `${TEAMS[r.team].name.toUpperCase()} SCORES ${r.points}`, [
      `End ${state.end}: ${TEAMS[0].name} ${state.totals[0]} — ${state.totals[1]} ${TEAMS[1].name}`,
      r.points >= 3 ? 'A big end — the house erupts!' : 'Hammer passes to the team scored against.',
      'Press SPACE for the next end',
    ], TEAMS[r.team].handle);
  }
}
function drawMatchBanner(c, state) {
  const winner = state.totals[0] > state.totals[1] ? 0 : 1;
  banner(c, `${TEAMS[winner].name.toUpperCase()} WINS ${state.totals[winner]}–${state.totals[1 - winner]}`, [
    winner === 0 ? 'You take the Northlight championship!' : 'Azure takes the championship this time.',
    `Final after ${state.end} ends · hammer last held by ${TEAMS[state.hammer].name}`,
    'Press R or click Play again for a rematch',
  ], COLOURS.gold);
}
function drawPause(c) {
  banner(c, 'PAUSED', ['Press P to resume · R to restart the match'], COLOURS.muted);
}

function drawMenu(c, state, ui) {
  c.save();
  c.fillStyle = 'rgba(6,18,32,0.42)';
  c.fillRect(0, 107, VIEW.width, VIEW.height - 107);
  const x = 330, y = 168, w = 620, h = 452;
  c.fillStyle = 'rgba(13,34,56,0.96)';
  roundRect(c, x, y, w, h, 18); c.fill();
  c.strokeStyle = COLOURS.gold; c.lineWidth = 3; c.stroke();
  text(c, 'NORTHLIGHT CURLING CLUB', VIEW.width / 2, y + 52, 34, '#ffffff', 'center', '900');
  text(c, 'You skip Amber against the Azure rink. Eight stones a side,', VIEW.width / 2, y + 92, 16, COLOURS.text, 'center', '600');
  text(c, 'hammer last, guards protected early — closest stone scores.', VIEW.width / 2, y + 116, 16, COLOURS.text, 'center', '600');
  const rows = [
    ['ENDS', state.endsTotal + ' ends', 'click / ← →'],
    ['OPPONENT', ['Club', 'Provincial', 'World'][state.difficulty], 'click / ↑ ↓'],
  ];
  rows.forEach(([label, value, hint], i) => {
    const ry = y + 168 + i * 64;
    text(c, label, x + 90, ry, 15, COLOURS.muted, 'left', '800');
    c.fillStyle = '#173a5c'; roundRect(c, x + 230, ry - 22, 200, 44, 10); c.fill();
    c.strokeStyle = COLOURS.panelEdge; c.stroke();
    text(c, value, x + 330, ry, 18, '#ffffff', 'center', '800');
    text(c, hint, x + 455, ry, 12, COLOURS.muted, 'left', '600');
  });
  const by = y + 322;
  const grad = c.createLinearGradient(x + 170, by, x + 450, by + 58);
  grad.addColorStop(0, '#f07a2e'); grad.addColorStop(1, '#d6541a');
  c.fillStyle = grad; roundRect(c, x + 170, by, 280, 58, 14); c.fill();
  text(c, '▶  PLAY MATCH', VIEW.width / 2, by + 29, 22, '#ffffff', 'center', '900');
  text(c, 'Mouse aim · hold SPACE for weight · Q/E turn · hold to sweep', VIEW.width / 2, y + 416, 14, COLOURS.muted, 'center', '600');
  c.restore();
  ui.menuButtons = {
    ends: { x: x + 230, y: y + 168 - 22, w: 200, h: 44 },
    difficulty: { x: x + 230, y: y + 232 - 22, w: 200, h: 44 },
    play: { x: x + 170, y: by, w: 280, h: 58 },
  };
}

// Ice chips kicked up when granite meets granite.
function drawIceParticles(c, state) {
  if (!state.particles || !state.particles.length) return;
  c.save();
  for (const p of state.particles) {
    c.globalAlpha = clamp(1 - p.age / 0.7, 0, 1);
    c.fillStyle = '#ffffff';
    c.beginPath(); c.arc(p.x, p.y, p.r, 0, Math.PI * 2); c.fill();
  }
  c.restore();
}

function drawHelp(c) {
  c.save();
  c.fillStyle = 'rgba(6,18,32,0.62)';
  c.fillRect(0, 107, VIEW.width, VIEW.height - 107);
  const x = 290, y = 140, w = 700, h = 470;
  c.fillStyle = 'rgba(13,34,56,0.97)';
  roundRect(c, x, y, w, h, 16); c.fill();
  c.strokeStyle = COLOURS.panelEdge; c.lineWidth = 2; c.stroke();
  text(c, 'HOW TO PLAY', VIEW.width / 2, y + 42, 28, '#ffffff', 'center', '900');
  const lines = [
    'Aim with the mouse (or ← →). The dotted line is the stone\u2019s path;',
    'the ghost stone is where it stops on empty ice.',
    'Hold SPACE or mouse to charge weight, release to deliver.',
    'Q / E choose the turn — a turning stone curls as it slows.',
    'While your stone runs, hold SPACE / mouse to sweep: the brush',
    'trail shows where sweepers polished the ice — farther, straighter.',
    'Closest stone to the button scores; every stone nearer than the',
    'opponent\u2019s best counts. Hammer throws last each end.',
    'Free-guard zone: guards cannot be removed for the first 5 stones.',
    'A stone stopping short of the hog line untouched is removed.',
    'P pause · R restart · M mute · H close help',
  ];
  lines.forEach((l, i) => text(c, l, VIEW.width / 2, y + 92 + i * 32, 16.5, COLOURS.text, 'center', '600'));
  c.restore();
}
