// Keyboard + mouse: aim with the mouse, charge weight by holding, sweep by
// holding while the stone runs. Exposes a tiny event surface to main.js.
import { VIEW, SHEET, clamp } from './config.js';

export function createInput(canvas, handlers) {
  const input = {
    mouseX: SHEET.teeX, mouseY: SHEET.centreY,
    holding: false, keys: new Set(),
  };
  function toGame(ev) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: (ev.clientX - rect.left) / rect.width * VIEW.width,
      y: (ev.clientY - rect.top) / rect.height * VIEW.height,
    };
  }
  canvas.addEventListener('mousemove', ev => {
    const p = toGame(ev);
    input.mouseX = p.x; input.mouseY = p.y;
    handlers.onAim(p.x, p.y);
  });
  canvas.addEventListener('mousedown', ev => {
    const p = toGame(ev);
    input.holding = true;
    handlers.onPress(p.x, p.y);
  });
  window.addEventListener('mouseup', () => {
    if (input.holding) { input.holding = false; handlers.onRelease(); }
  });
  // Touch mirrors the mouse so a tablet on the bench can play too.
  canvas.addEventListener('touchstart', ev => {
    ev.preventDefault();
    const p = toGame(ev.touches[0]);
    input.mouseX = p.x; input.mouseY = p.y; input.holding = true;
    handlers.onAim(p.x, p.y); handlers.onPress(p.x, p.y);
  }, { passive: false });
  canvas.addEventListener('touchmove', ev => {
    ev.preventDefault();
    const p = toGame(ev.touches[0]);
    input.mouseX = p.x; input.mouseY = p.y;
    handlers.onAim(p.x, p.y);
  }, { passive: false });
  canvas.addEventListener('touchend', ev => {
    ev.preventDefault();
    if (input.holding) { input.holding = false; handlers.onRelease(); }
  }, { passive: false });
  window.addEventListener('keydown', ev => {
    if (ev.repeat) return;
    const key = ev.key.toLowerCase();
    input.keys.add(key);
    if (key === ' ' || key.startsWith('arrow')) ev.preventDefault();
    if (key === ' ') { input.holding = true; handlers.onPress(input.mouseX, input.mouseY); }
    handlers.onKey(key);
  });
  window.addEventListener('keyup', ev => {
    const key = ev.key.toLowerCase();
    input.keys.delete(key);
    if (key === ' ' && input.holding) { input.holding = false; handlers.onRelease(); }
  });
  // Aim angle from the hack toward the mouse, kept on the sheet.
  input.aimAngle = () => {
    const dx = Math.max(120, input.mouseX - SHEET.hackX);
    const dy = clamp(input.mouseY - SHEET.centreY, -330, 330);
    return clamp(Math.atan2(dy, dx), -0.42, 0.42);
  };
  return input;
}
