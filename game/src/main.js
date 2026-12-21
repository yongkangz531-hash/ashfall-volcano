// ASHFALL — dive into the erupting volcano, drop the water bomb dead-centre.
// 24 sorties, 14 volcanic isles, 4 aircraft. You start already flying at the
// Cinderholm crater: no menu, the first drop is thirty seconds away.
import { createState, startMission, step, dropBomb, saveCareer } from './sim.js';
import { drawScene } from './render.js';
import { drawHud, drawWall, drawHangar, drawLogbook } from './hud.js';
import { createInput } from './input.js';
import { ensureAudio, updateAudio, playEvent } from './audio.js';
import { stageShot } from './shots.js';
import { MISSIONS } from './data.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const status = document.getElementById('status');
const state = createState();

const params = new URLSearchParams(location.search);
const shot = params.get('shot');
if (shot) stageShot(shot, state);

function resize() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.floor(window.innerWidth * dpr);
  canvas.height = Math.floor(window.innerHeight * dpr);
}
window.addEventListener('resize', resize);
resize();

function nextMission() {
  const id = state.mission.def.id;
  startMission(state, id >= MISSIONS.length ? 1 : id + 1);
}

const input = createInput(canvas, {
  onAnyInput: ensureAudio,
  onKey(code) {
    const p = state.plane;
    if (code === 'Space') dropBomb(state);
    else if (code === 'KeyC') state.view = state.view === 'chase' ? 'cockpit' : 'chase';
    else if (code === 'KeyF') { p.flaps = (p.flaps + 1) % 3; state.events.push({ kind: 'banner' }); }
    else if (code === 'KeyG') { p.gear = !p.gear; state.events.push({ kind: 'banner' }); }
    else if (code === 'KeyM') state.screen = state.screen === 'wall' ? 'fly' : 'wall';
    else if (code === 'KeyH') state.screen = state.screen === 'hangar' ? 'fly' : 'hangar';
    else if (code === 'KeyL') state.screen = state.screen === 'logbook' ? 'fly' : 'logbook';
    else if (code === 'Escape') state.screen = 'fly';
    else if (code === 'KeyR') startMission(state, state.mission.def.id);
    else if (code === 'Enter' && state.mission.phase !== 'active') nextMission();
    else if (state.screen === 'wall' && /^Digit[0-9]$/.test(code)) {
      const n = Number(code.slice(5));
      if (n >= 1 && n <= 9) startMission(state, n);
    }
  },
  onClick(x, y) {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const cx = x * dpr, cy = y * dpr;
    if (state.screen === 'wall' && state.wallRects) {
      const hit = state.wallRects.find((r) => cx >= r.x && cx <= r.x + r.w && cy >= r.y && cy <= r.y + r.h);
      if (hit) startMission(state, hit.id);
    } else if (state.screen === 'hangar' && state.hangarRects) {
      const hit = state.hangarRects.find((r) => cx >= r.x && cx <= r.x + r.w && cy >= r.y && cy <= r.y + r.h);
      if (hit && hit.unlocked) {
        state.career.aircraft = hit.idx;
        saveCareer(state.career);
        startMission(state, state.mission.def.id);
      }
    }
  },
});

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (state.screen === 'fly' && !shot) step(state, input.poll(), dt);
  else if (shot) step(state, { pitch: 0, roll: 0, yaw: 0, throttle: 0 }, Math.min(dt, 1 / 60) * 0.35);

  for (const ev of state.events.splice(0)) {
    playEvent(ev);
    if (ev.kind === 'banner' && state.banner) status.textContent = state.banner.title;
    if (ev.kind === 'achievement') status.textContent = ev.text;
  }
  updateAudio(state);

  const W = canvas.width, H = canvas.height;
  drawScene(ctx, state, W, H);
  if (state.screen === 'wall') drawWall(ctx, state, W, H);
  else if (state.screen === 'hangar') drawHangar(ctx, state, W, H);
  else if (state.screen === 'logbook') drawLogbook(ctx, state, W, H);
  else drawHud(ctx, state, W, H);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
