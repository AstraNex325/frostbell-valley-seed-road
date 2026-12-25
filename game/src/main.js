// main: boot the canvas, run the fixed-timestep loop, wire input to world.step.
// ?shot=1..4&seed=7 renders a deterministic screenshot scene instead of live play.

import { createGame, objectiveText, step } from './world.js';
import { render, VIEW } from './render.js';
import { createInput, mapDigits } from './input.js';
import { shotState } from './shots.js';

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const ctx = canvas.getContext('2d');

function fitCanvas() {
  const scale = Math.min(window.innerWidth / VIEW.w, window.innerHeight / VIEW.h);
  canvas.width = Math.round(VIEW.w * scale * window.devicePixelRatio);
  canvas.height = Math.round(VIEW.h * scale * window.devicePixelRatio);
  canvas.style.width = `${Math.round(VIEW.w * scale)}px`;
  canvas.style.height = `${Math.round(VIEW.h * scale)}px`;
}
window.addEventListener('resize', fitCanvas);
fitCanvas();

const params = new URLSearchParams(window.location.search);
const seed = Number(params.get('seed')) || 7;
const shot = shotState(params.get('shot'), seed);
const state = shot || createGame(seed);
window.__frostbell = state; // for smoke tests; harmless in play

if (shot) {
  const draw = () => {
    ctx.setTransform(canvas.width / VIEW.w, 0, 0, canvas.height / VIEW.h, 0, 0);
    render(ctx, state);
  };
  draw();
  window.addEventListener('resize', draw);
} else {
  const input = createInput(window);
  let last = performance.now();
  let statusTimer = 0;
  const frame = (now) => {
    const dt = Math.min((now - last) / 1000, 0.05);
    last = now;
    step(state, mapDigits(input.read(), state.screen), dt);
    ctx.setTransform(canvas.width / VIEW.w, 0, 0, canvas.height / VIEW.h, 0, 0);
    render(ctx, state);
    statusTimer += dt;
    if (statusTimer > 1) {
      statusTimer = 0;
      status.textContent = objectiveText(state);
    }
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}
