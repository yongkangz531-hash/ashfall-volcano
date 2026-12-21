// ASHFALL renderer: pseudo-3D projection of a volcanic archipelago on one canvas.
// Painter's algorithm, far to near: sky, sea grid, isle cones with lava caps and
// ash plumes, strips, rings, particles, then the aircraft (chase or cockpit).
import { ISLES } from './data.js';
import { terrainHeight, stripOf, predictDrop, objectivePoint, aircraftOf } from './sim.js';

export const PALETTES = {
  day:   { skyTop: '#5f97c4', skyMid: '#a8c8dd', skyLow: '#e8e0cd', sea: '#17506e', seaLine: 'rgba(190,225,240,0.20)',
           coneDark: '#3d2f28', coneLight: '#7a5f4a', lava: '#ff6a00', lavaCore: '#ffd23e', sun: '#fff3cf', ash: 'rgba(90,80,75,0.35)' },
  dusk:  { skyTop: '#160b2e', skyMid: '#5c1e3e', skyLow: '#ff5a1f', sea: '#0d1019', seaLine: 'rgba(255,140,60,0.16)',
           coneDark: '#120c0a', coneLight: '#7a4a2a', lava: '#ff7a00', lavaCore: '#ffe08a', sun: '#ffb02e', ash: 'rgba(40,26,24,0.5)' },
  night: { skyTop: '#03050d', skyMid: '#0a1226', skyLow: '#1a2440', sea: '#05080f', seaLine: 'rgba(120,160,220,0.13)',
           coneDark: '#070708', coneLight: '#332e38', lava: '#ff6a00', lavaCore: '#ffd23e', sun: '#e8eefc', ash: 'rgba(20,20,28,0.55)' },
  storm: { skyTop: '#191c20', skyMid: '#33302c', skyLow: '#6b5540', sea: '#10151a', seaLine: 'rgba(200,210,215,0.14)',
           coneDark: '#141110', coneLight: '#5d4c3c', lava: '#ff7a00', lavaCore: '#ffe08a', sun: '#cfc4ae', ash: 'rgba(52,48,44,0.55)' },
};

function sub(a, b) { return [a[0] - b[0], a[1] - b[1], a[2] - b[2]]; }
function dot(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }
function cross(a, b) { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; }
function norm(a) { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }

export function makeCamera(state, W, H) {
  const p = state.plane;
  const fwdH = [Math.cos(p.heading), 0, Math.sin(p.heading)];
  let cam, look;
  if (state.view === 'cockpit') {
    cam = [p.x, p.alt + 3, p.z];
    look = [p.x + fwdH[0] * 400, p.alt + 3 + Math.sin(p.pitch) * 400, p.z + fwdH[2] * 400];
  } else {
    const back = 58, up = 17 - Math.sin(p.pitch) * 26;
    cam = [p.x - fwdH[0] * back, p.alt + up, p.z - fwdH[2] * back];
    look = [p.x + fwdH[0] * 260, p.alt + Math.sin(p.pitch) * 120 - 6, p.z + fwdH[2] * 260];
  }
  if (state.shake > 0) {
    cam[0] += (Math.random() - 0.5) * state.shake * 6;
    cam[1] += (Math.random() - 0.5) * state.shake * 6;
  }
  const fwd = norm(sub(look, cam));
  let right = norm(cross(fwd, [0, 1, 0]));
  let up2 = cross(right, fwd);
  // Roll the camera with the aircraft (partial in chase, near-full in cockpit).
  const roll = p.roll * (state.view === 'cockpit' ? 0.92 : 0.5);
  const cr = Math.cos(roll), sr = Math.sin(roll);
  const r2 = [right[0] * cr + up2[0] * sr, right[1] * cr + up2[1] * sr, right[2] * cr + up2[2] * sr];
  const u2 = [-right[0] * sr + up2[0] * cr, -right[1] * sr + up2[1] * cr, -right[2] * sr + up2[2] * cr];
  right = r2; up2 = u2;
  const f = H * 0.92;
  return {
    cam, fwd, right, up: up2, f,
    project(x, alt, z) {
      const v = [x - cam[0], alt - cam[1], z - cam[2]];
      const cz = dot(v, fwd);
      if (cz < 4) return null;
      return {
        x: W / 2 + (dot(v, right) / cz) * f,
        y: H / 2 - (dot(v, up2) / cz) * f,
        z: cz, s: f / cz,
      };
    },
  };
}

function poly(ctx, pts, fill) {
  if (pts.length < 3) return;
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
}

function shade(hex, k) {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.min(255, ((n >> 16) & 255) * k), g = Math.min(255, ((n >> 8) & 255) * k), b = Math.min(255, (n & 255) * k);
  return `rgb(${r | 0},${g | 0},${b | 0})`;
}

export function drawScene(ctx, state, W, H) {
  const pal = PALETTES[state.env.time] || PALETTES.dusk;
  const cam = makeCamera(state, W, H);
  const p = state.plane;

  // --- sky ---
  const sky = ctx.createLinearGradient(0, 0, 0, H * 0.72);
  sky.addColorStop(0, pal.skyTop); sky.addColorStop(0.55, pal.skyMid); sky.addColorStop(1, pal.skyLow);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, H);

  // Sun / moon low on the horizon, ahead-left of the start line.
  const sunDir = state.env.time === 'night' ? 2.4 : 0.9;
  const sun = cam.project(p.x + Math.cos(sunDir) * 30000, state.env.time === 'day' ? 5200 : 900, p.z + Math.sin(sunDir) * 30000);
  if (sun) {
    const glow = ctx.createRadialGradient(sun.x, sun.y, 0, sun.x, sun.y, H * 0.34);
    glow.addColorStop(0, state.env.time === 'night' ? 'rgba(200,215,255,0.35)' : 'rgba(255,150,50,0.55)');
    glow.addColorStop(1, 'rgba(255,120,40,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, W, H);
    ctx.beginPath();
    ctx.arc(sun.x, sun.y, state.env.time === 'night' ? 22 : 30, 0, Math.PI * 2);
    ctx.fillStyle = pal.sun;
    ctx.fill();
  }
  if (state.env.time === 'night' || state.env.time === 'dusk') {
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    for (let i = 0; i < 130; i++) {
      const sx = ((i * 7919) % 1000) / 1000 * W, sy = ((i * 104729) % 1000) / 1000 * H * 0.5;
      ctx.globalAlpha = 0.25 + ((i * 31) % 10) / 14;
      ctx.fillRect(sx, sy, 2, 2);
    }
    ctx.globalAlpha = 1;
  }

  // --- sea ---
  const horizonY = H / 2 + (cam.fwd[1] * cam.f) / Math.max(0.2, Math.hypot(cam.fwd[0], cam.fwd[2]));
  const seaGrad = ctx.createLinearGradient(0, horizonY, 0, H);
  seaGrad.addColorStop(0, shade(pal.sea.startsWith('#') ? pal.sea : '#0d1019', 1.7));
  seaGrad.addColorStop(1, pal.sea);
  ctx.fillStyle = seaGrad;
  ctx.fillRect(0, Math.max(0, horizonY), W, H - Math.max(0, horizonY));

  // Sea grid: projected lines every 800 m around the camera.
  ctx.strokeStyle = pal.seaLine;
  ctx.lineWidth = 1;
  const R = 9500, step = 800;
  const gx = Math.round(p.x / step) * step, gz = Math.round(p.z / step) * step;
  for (let o = -R; o <= R; o += step) {
    for (const vertical of [true, false]) {
      ctx.beginPath();
      let pen = false;
      for (let s = -R; s <= R; s += 650) {
        const wx = vertical ? gx + o : gx + s;
        const wz = vertical ? gz + s : gz + o;
        const q = cam.project(wx, 0, wz);
        if (q && q.x > -W && q.x < W * 2 && q.y > -H && q.y < H * 2) {
          if (pen) ctx.lineTo(q.x, q.y); else { ctx.moveTo(q.x, q.y); pen = true; }
        } else pen = false;
      }
      ctx.stroke();
    }
  }

  // --- isles, far to near ---
  const sorted = [...ISLES].sort((a, b) =>
    Math.hypot(b.x - p.x, b.z - p.z) - Math.hypot(a.x - p.x, a.z - p.z));
  for (const isle of sorted) {
    const dist = Math.hypot(isle.x - p.x, isle.z - p.z);
    if (dist > 16000) continue;
    drawIsle(ctx, state, cam, isle, pal, dist, W, H);
  }

  // --- mission rings ---
  const rt = state.mission;
  if (rt.def.type === 'gates') {
    rt.rings.forEach((ring, i) => {
      const active = i === rt.ringsHit + rt.ringsMissed;
      drawRing(ctx, cam, ring, state, active);
    });
  }
  if (rt.def.type === 'douse' && rt.flow) {
    ctx.strokeStyle = 'rgba(255,210,62,0.9)';
    ctx.lineWidth = 3;
    ctx.setLineDash([10, 8]);
    ctx.beginPath();
    let pen = false;
    for (let s = 0; s <= 1.001; s += 0.08) {
      const wx = rt.flow.x1 + (rt.flow.x2 - rt.flow.x1) * s;
      const wz = rt.flow.z1 + (rt.flow.z2 - rt.flow.z1) * s;
      const q = cam.project(wx, terrainHeight(wx, wz) + 14, wz);
      if (q) { if (pen) ctx.lineTo(q.x, q.y); else { ctx.moveTo(q.x, q.y); pen = true; } }
    }
    ctx.stroke();
    ctx.setLineDash([]);
  }

  // --- drop predictor arc ---
  const droppable = ['crater', 'douse', 'flare'].includes(rt.def.type);
  if (droppable && rt.phase === 'active' && rt.bombs > 0 && !state.bomb && !p.onGround) {
    const pred = predictDrop(state);
    ctx.strokeStyle = 'rgba(255,210,62,0.55)'; ctx.lineWidth = 2.5; ctx.beginPath();
    let arcPen = false;
    for (const pt of pred.path) { const q = cam.project(pt.x, pt.alt, pt.z); if (q && q.z > 130) { if (arcPen) ctx.lineTo(q.x, q.y); else { ctx.moveTo(q.x, q.y); arcPen = true; } } }
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,210,62,0.95)';
    for (const pt of pred.path) {
      const q = cam.project(pt.x, pt.alt, pt.z);
      if (q && q.z > 130) { ctx.beginPath(); ctx.arc(q.x, q.y, Math.min(6, Math.max(2.5, 5 * q.s * 10)), 0, Math.PI * 2); ctx.fill(); }
    }
    const land = cam.project(pred.x, pred.alt + 6, pred.z);
    if (land) {
      const r = Math.min(46, Math.max(9, 26 * land.s * 10));
      ctx.strokeStyle = '#ffd23e'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(land.x, land.y, r, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(land.x - r, land.y); ctx.lineTo(land.x + r, land.y);
      ctx.moveTo(land.x, land.y - r); ctx.lineTo(land.x, land.y + r);
      ctx.stroke();
    }
  }

  // --- bomb in flight ---
  if (state.bomb) {
    const b = state.bomb;
    const q = cam.project(b.x, b.alt, b.z);
    if (q) {
      ctx.fillStyle = b.kind === 'flare' ? '#ffe08a' : '#bfe6ff';
      ctx.beginPath(); ctx.arc(q.x, q.y, Math.max(3, 5 * q.s * 10), 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.6)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(q.x, q.y);
      ctx.lineTo(q.x - b.vx * q.s * 2.2, q.y + b.vy * q.s * 2.2); ctx.stroke();
    }
  }

  // --- particles ---
  for (const q0 of state.particles) {
    const q = cam.project(q0.x, q0.alt, q0.z);
    if (!q) continue;
    const lifeK = 1 - q0.life / q0.ttl;
    const r = Math.min(42, Math.max(1.5, q0.size * q.s * 6 * (q0.kind === 'steam' ? 1 + q0.life * 0.6 : 1)));
    ctx.globalAlpha = Math.min(0.85, lifeK * 0.9);
    ctx.fillStyle = q0.kind === 'steam' ? '#e8e2da' : q0.kind === 'splash' ? '#bfe6ff'
      : q0.kind === 'flare' ? '#ffd23e' : q0.kind === 'spark' ? '#ff8a2a' : '#8a7a6a';
    ctx.beginPath(); ctx.arc(q.x, q.y, r, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;

  // --- ambient ash fall (dusk/storm) ---
  if (state.env.time === 'storm' || state.env.time === 'dusk') {
    ctx.fillStyle = state.env.time === 'storm' ? 'rgba(220,225,230,0.5)' : 'rgba(255,180,120,0.45)';
    for (let i = 0; i < 90; i++) {
      const ax = ((i * 613 + state.t * (state.env.time === 'storm' ? 900 : 130)) % (W + 80)) - 40;
      const ay = ((i * 389 + state.t * (state.env.time === 'storm' ? 1400 : 210)) % (H + 40)) - 20;
      if (state.env.time === 'storm') ctx.fillRect(ax, ay, 2, 13);
      else { ctx.beginPath(); ctx.arc(ax, ay, 2, 0, Math.PI * 2); ctx.fill(); }
    }
  }

  // --- objective marker ---
  if (rt.phase === 'active') {
    const obj = objectivePoint(state);
    const q = cam.project(obj.x, obj.alt + 90, obj.z);
    const d = Math.hypot(obj.x - p.x, obj.z - p.z);
    if (q && q.x > -80 && q.x < W + 80 && q.y > -80 && q.y < H + 80) {
      const bob = Math.sin(state.t * 3) * 5;
      ctx.save();
      ctx.translate(q.x, q.y + bob);
      ctx.rotate(Math.PI / 4);
      ctx.fillStyle = '#ffd23e';
      ctx.strokeStyle = '#140b06'; ctx.lineWidth = 2;
      ctx.fillRect(-11, -11, 22, 22); ctx.strokeRect(-11, -11, 22, 22);
      ctx.restore();
      ctx.font = '800 17px "Arial Narrow", Arial, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#fff';
      ctx.strokeStyle = 'rgba(0,0,0,0.75)'; ctx.lineWidth = 4;
      const label = `${obj.label} · ${d >= 1000 ? (d / 1000).toFixed(1) + ' km' : Math.round(d) + ' m'}`;
      ctx.strokeText(label, q.x, q.y + bob - 26);
      ctx.fillText(label, q.x, q.y + bob - 26);
    }
  }

  // --- aircraft ---
  if (state.view === 'cockpit') drawCockpit(ctx, state, W, H, pal);
  else drawChasePlane(ctx, state, W, H);

  if (state.flash > 0) {
    ctx.fillStyle = `rgba(255,255,255,${state.flash * 0.85})`;
    ctx.fillRect(0, 0, W, H);
  }
  // Vignette for contrast.
  const vig = ctx.createRadialGradient(W / 2, H / 2, H * 0.45, W / 2, H / 2, H * 0.95);
  vig.addColorStop(0, 'rgba(0,0,0,0)'); vig.addColorStop(1, 'rgba(0,0,0,0.42)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, W, H);
  return cam;
}

function drawIsle(ctx, state, cam, isle, pal, dist, W, H) {
  const SEG = 26;
  const rimR = isle.r * 0.17, rimH = isle.h * 0.93;
  const basePts = [], rimPts = [];
  for (let i = 0; i <= SEG; i++) {
    const a = (i / SEG) * Math.PI * 2;
    const wob = 1 + 0.07 * Math.sin(a * 3 + isle.x * 0.001);
    basePts.push(cam.project(isle.x + Math.cos(a) * isle.r * wob, 0, isle.z + Math.sin(a) * isle.r * wob));
    rimPts.push(cam.project(isle.x + Math.cos(a) * rimR, rimH, isle.z + Math.sin(a) * rimR));
  }
  // Cone facets, shaded by facing.
  for (let i = 0; i < SEG; i++) {
    const b1 = basePts[i], b2 = basePts[i + 1], r1 = rimPts[i], r2 = rimPts[i + 1];
    if (!b1 || !b2 || !r1 || !r2) continue;
    if (b1.x < -W || b1.x > W * 2) continue;
    const a = (i / SEG) * Math.PI * 2;
    const facing = 0.5 + 0.5 * Math.cos(a - 0.9);
    const k = 0.45 + facing * 1.15;
    poly(ctx, [b1, b2, r2, r1], shade(pal.coneLight, 0.30 + k * 0.72));
    // Lava rivulets on the hot isles.
    if (isle.lava > 0.45 && i % 5 === 2) {
      ctx.strokeStyle = pal.lava;
      ctx.globalAlpha = 0.55 + isle.lava * 0.4;
      ctx.lineWidth = Math.max(1, 900 / Math.max(300, dist));
      ctx.beginPath();
      ctx.moveTo(r1.x, r1.y);
      ctx.lineTo((r1.x + b1.x) / 2 + (b1.x - r1.x) * 0.08, (r1.y + b1.y) / 2);
      ctx.lineTo(b1.x, b1.y);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
  }
  // Mid-slope contour ring so the cone reads as a mountain, not a disc.
  ctx.strokeStyle = 'rgba(0,0,0,0.28)';
  ctx.lineWidth = Math.max(1, 700 / Math.max(300, dist));
  ctx.beginPath();
  let cpen = false;
  for (let i = 0; i <= SEG; i++) {
    const a = (i / SEG) * Math.PI * 2;
    const q = cam.project(isle.x + Math.cos(a) * isle.r * 0.55, isle.h * 0.42, isle.z + Math.sin(a) * isle.r * 0.55);
    if (q) { if (cpen) ctx.lineTo(q.x, q.y); else { ctx.moveTo(q.x, q.y); cpen = true; } }
  }
  ctx.stroke();
  // Shore foam ring.
  ctx.strokeStyle = 'rgba(230,240,245,0.35)';
  ctx.lineWidth = Math.max(1, 1400 / Math.max(300, dist));
  ctx.beginPath();
  let pen = false;
  for (const q of basePts) {
    if (q) { if (pen) ctx.lineTo(q.x, q.y); else { ctx.moveTo(q.x, q.y); pen = true; } }
  }
  ctx.stroke();

  // Crater lava lake with pulsing glow.
  const centre = cam.project(isle.x, isle.h * 0.9, isle.z);
  if (centre && dist < 14000) {
    const pulse = 0.85 + 0.15 * Math.sin(state.t * 2.2 + isle.x);
    const r = Math.max(3, Math.min(90, rimR * centre.s * pulse));
    const glow = ctx.createRadialGradient(centre.x, centre.y, 0, centre.x, centre.y, r * 2.6);
    glow.addColorStop(0, `rgba(255,122,0,${0.34 * isle.lava})`);
    glow.addColorStop(1, 'rgba(255,80,0,0)');
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(centre.x, centre.y, r * 2.6, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath();
    ctx.ellipse(centre.x, centre.y, r, r * 0.42, 0, 0, Math.PI * 2);
    ctx.fillStyle = pal.lava;
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(centre.x, centre.y, r * 0.55, r * 0.23, 0, 0, Math.PI * 2);
    ctx.fillStyle = pal.lavaCore;
    ctx.fill();
  }

  // Ash plume: stacked translucent puffs drifting downwind.
  if (isle.lava > 0.28 && dist < 15000) {
    const windX = Math.cos(state.env.windDir), windZ = Math.sin(state.env.windDir);
    for (let i = 0; i < 15; i++) {
      const k = i / 15;
      const rise = ((state.t * 26 + i * 97) % 620);
      const alt = isle.h + 30 + rise;
      const drift = rise * (state.env.time === 'storm' ? 1.5 : 0.55);
      const q = cam.project(isle.x + windX * drift + Math.sin(i * 2.7 + state.t * 0.4) * 40,
        alt, isle.z + windZ * drift);
      if (!q) continue;
      const r = Math.max(3, (20 + rise * 0.15) * q.s * (0.55 + isle.lava * 0.55));
      ctx.globalAlpha = 0.34 * (1 - k * 0.5) * isle.lava + 0.05;
      ctx.fillStyle = state.env.time === 'day' ? '#6a5f57' : '#4a3428';
      ctx.beginPath(); ctx.arc(q.x, q.y, r, 0, Math.PI * 2); ctx.fill();
      if (i < 4) { // lit from below by the crater
        ctx.globalAlpha = 0.13 * isle.lava;
        ctx.fillStyle = '#ff7a00';
        ctx.beginPath(); ctx.arc(q.x, q.y + r * 0.4, r * 0.72, 0, Math.PI * 2); ctx.fill();
      }
    }
    ctx.globalAlpha = 1;
    // Eruption sparks fountain.
    if (isle.lava > 0.6 && dist < 7000) {
      ctx.fillStyle = '#ffb02e';
      for (let i = 0; i < 26; i++) {
        const ph = (state.t * 0.55 + i / 26) % 1;
        const a = i * 2.399;
        const q = cam.project(isle.x + Math.cos(a) * ph * rimR * 1.5,
          isle.h + Math.sin(ph * Math.PI) * 190, isle.z + Math.sin(a) * ph * rimR * 1.5);
        if (q) { ctx.globalAlpha = 1 - ph; ctx.beginPath(); ctx.arc(q.x, q.y, Math.max(1.6, 3.4 * q.s * 10), 0, Math.PI * 2); ctx.fill(); }
      }
      ctx.globalAlpha = 1;
    }
  }

  // Town lights on the shore.
  if (isle.town && state.env.time !== 'day' && dist < 9000) {
    ctx.fillStyle = '#ffd98a';
    for (let i = 0; i < 34; i++) {
      const a = 0.8 + (i / 34) * 1.5 + Math.sin(i * 7.1) * 0.05;
      const rr = isle.r * (0.86 + 0.1 * Math.sin(i * 3.3));
      const wx = isle.x + Math.cos(a) * rr, wz = isle.z + Math.sin(a) * rr;
      const q = cam.project(wx, terrainHeight(wx, wz) + 8, wz);
      if (q) { ctx.globalAlpha = 0.55 + 0.45 * Math.sin(state.t * 2 + i * 1.7); ctx.fillRect(q.x - 1.6, q.y - 1.6, 3.2, 3.2); }
    }
    ctx.globalAlpha = 1;
  }

  // Airstrip with threshold bars and edge lights.
  const strip = stripOf(isle);
  if (strip && dist < 11000) {
    const dx = Math.cos(strip.heading), dz = Math.sin(strip.heading);
    const px = -dz, pz = dx;
    const corner = (along, side) => cam.project(
      strip.cx + dx * along + px * side, strip.alt + 2, strip.cz + dz * along + pz * side);
    const c = [corner(-strip.length / 2, -strip.width / 2), corner(strip.length / 2, -strip.width / 2),
               corner(strip.length / 2, strip.width / 2), corner(-strip.length / 2, strip.width / 2)];
    if (c.every(Boolean)) {
      poly(ctx, c, state.env.time === 'day' ? '#3c4148' : '#191c22');
      ctx.strokeStyle = 'rgba(255,255,255,0.75)';
      ctx.lineWidth = Math.max(1, 500 / Math.max(300, dist));
      ctx.beginPath();
      const m1 = corner(-strip.length / 2 + 30, 0), m2 = corner(strip.length / 2 - 30, 0);
      if (m1 && m2) { ctx.setLineDash([14, 12]); ctx.moveTo(m1.x, m1.y); ctx.lineTo(m2.x, m2.y); ctx.stroke(); ctx.setLineDash([]); }
      // Edge + threshold lights.
      for (let s = -0.5; s <= 0.501; s += 0.1) {
        for (const side of [-1, 1]) {
          const q = corner(strip.length * s, side * strip.width / 2);
          if (q) {
            ctx.fillStyle = Math.abs(s) > 0.45 ? '#37e08b' : '#ffd98a';
            ctx.beginPath(); ctx.arc(q.x, q.y, Math.max(1.4, 260 / Math.max(300, dist)), 0, Math.PI * 2); ctx.fill();
          }
        }
      }
    }
  }

  // Isle name label when close enough to matter.
  if (dist < 6500 && isle !== state.mission.isle) {
    const q = cam.project(isle.x, isle.h + 240, isle.z);
    if (q && q.x > 0 && q.x < W) {
      ctx.font = '800 15px "Arial Narrow", Arial, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = 'rgba(255,255,255,0.92)';
      ctx.strokeStyle = 'rgba(0,0,0,0.7)'; ctx.lineWidth = 4;
      ctx.strokeText(isle.name, q.x, q.y);
      ctx.fillText(isle.name, q.x, q.y);
    }
  }
}

function drawRing(ctx, cam, ring, state, active) {
  const pts = [];
  const heading = Math.atan2(ring.z - state.plane.z, ring.x - state.plane.x);
  const px = -Math.sin(heading), pz = Math.cos(heading);
  for (let i = 0; i <= 30; i++) {
    const a = (i / 30) * Math.PI * 2;
    const q = cam.project(ring.x + px * Math.cos(a) * ring.r,
      ring.alt + Math.sin(a) * ring.r, ring.z + pz * Math.cos(a) * ring.r);
    if (!q) return;
    pts.push(q);
  }
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (const q of pts) ctx.lineTo(q.x, q.y);
  ctx.closePath();
  if (ring.hit) { ctx.strokeStyle = 'rgba(55,224,139,0.85)'; ctx.lineWidth = 4; }
  else if (ring.missed) { ctx.strokeStyle = 'rgba(160,160,160,0.4)'; ctx.lineWidth = 3; }
  else if (active) {
    const pulse = 0.75 + 0.25 * Math.sin(state.t * 5);
    ctx.strokeStyle = `rgba(255,210,62,${pulse})`; ctx.lineWidth = 7;
    ctx.shadowColor = '#ff7a00'; ctx.shadowBlur = 22;
  } else { ctx.strokeStyle = 'rgba(255,160,60,0.55)'; ctx.lineWidth = 4; }
  ctx.stroke();
  ctx.shadowBlur = 0;
}

function drawChasePlane(ctx, state, W, H) {
  const p = state.plane, ac = aircraftOf(state);
  const cx = W / 2, cy = H * 0.62 - Math.sin(p.pitch) * H * 0.10;
  const s = Math.min(W, H) / 720;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(-p.roll * 0.55);
  ctx.scale(s, s);
  // Shadow blob handled by scene; draw aircraft rear three-quarter.
  const paint = ac.paint, dark = shade(paint, 0.55), darker = shade(paint, 0.34);
  // Wings (swept, with tip tanks).
  poly(ctx, [{ x: -16, y: 6 }, { x: -218, y: 44 }, { x: -228, y: 62 }, { x: -20, y: 30 }], dark);
  poly(ctx, [{ x: 16, y: 6 }, { x: 218, y: 44 }, { x: 228, y: 62 }, { x: 20, y: 30 }], shade(paint, 0.8));
  ctx.fillStyle = '#14100e';
  ctx.beginPath(); ctx.ellipse(-224, 58, 17, 9, 0.3, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(224, 58, 17, 9, -0.3, 0, Math.PI * 2); ctx.fill();
  // Wing stripes + nav lights.
  ctx.fillStyle = '#fff';
  ctx.fillRect(-196, 38, 34, 7); ctx.fillRect(162, 38, 34, 7);
  ctx.fillStyle = '#ff2e4d'; ctx.beginPath(); ctx.arc(-228, 60, 6, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#37e08b'; ctx.beginPath(); ctx.arc(228, 60, 6, 0, Math.PI * 2); ctx.fill();
  // Tailplane + fin.
  poly(ctx, [{ x: -8, y: -34 }, { x: -86, y: -16 }, { x: -88, y: -4 }, { x: -8, y: -18 }], darker);
  poly(ctx, [{ x: 8, y: -34 }, { x: 86, y: -16 }, { x: 88, y: -4 }, { x: 8, y: -18 }], dark);
  poly(ctx, [{ x: -7, y: -30 }, { x: 0, y: -104 }, { x: 12, y: -104 }, { x: 9, y: -28 }], paint);
  ctx.fillStyle = '#14100e';
  ctx.font = '900 17px Arial'; ctx.textAlign = 'center';
  ctx.fillText('ASH', 2, -72);
  // Fuselage.
  const fus = ctx.createLinearGradient(-34, 0, 34, 0);
  fus.addColorStop(0, darker); fus.addColorStop(0.45, paint); fus.addColorStop(1, dark);
  ctx.fillStyle = fus;
  ctx.beginPath();
  ctx.moveTo(0, -46);
  ctx.bezierCurveTo(30, -40, 36, 6, 26, 44);
  ctx.bezierCurveTo(18, 66, -18, 66, -26, 44);
  ctx.bezierCurveTo(-36, 6, -30, -40, 0, -46);
  ctx.fill();
  // Canopy.
  ctx.fillStyle = '#9fd8ef';
  ctx.beginPath(); ctx.ellipse(0, -18, 17, 26, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.beginPath(); ctx.ellipse(-6, -28, 6, 13, -0.3, 0, Math.PI * 2); ctx.fill();
  // Water-bomb tank under the belly (gone once dropped dry).
  if (state.mission.bombs > 0) {
    ctx.fillStyle = '#ff5a1f';
    ctx.beginPath(); ctx.ellipse(0, 58, 21, 15, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.font = '900 13px Arial';
    ctx.fillText('H₂O', 0, 63);
  }
  // Prop blur disc at the nose (seen over the canopy).
  ctx.globalAlpha = 0.16 + p.throttle * 0.14;
  ctx.fillStyle = '#e8e2da';
  ctx.beginPath(); ctx.ellipse(0, -52, 62, 13, 0, 0, Math.PI * 2); ctx.fill();
  ctx.globalAlpha = 1;
  // Exhaust / ash streaks at speed.
  if (p.speed > 55) {
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 3;
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(side * 222, 62);
      ctx.lineTo(side * (252 + p.speed), 78);
      ctx.stroke();
    }
  }
  ctx.restore();
}

function drawCockpit(ctx, state, W, H, pal) {
  const p = state.plane;
  const s = Math.min(W, H) / 720;
  // Windscreen pillars and glareshield.
  ctx.fillStyle = '#0c0a09';
  poly(ctx, [{ x: 0, y: H }, { x: 0, y: 0 }, { x: W * 0.055, y: 0 }, { x: W * 0.16, y: H }], '#0c0a09');
  poly(ctx, [{ x: W, y: H }, { x: W, y: 0 }, { x: W * 0.945, y: 0 }, { x: W * 0.84, y: H }], '#0c0a09');
  poly(ctx, [{ x: 0, y: 0 }, { x: W, y: 0 }, { x: W, y: H * 0.045 }, { x: 0, y: H * 0.045 }], '#0c0a09');
  // Nose.
  poly(ctx, [{ x: W * 0.40, y: H * 0.78 }, { x: W * 0.60, y: H * 0.78 }, { x: W * 0.54, y: H * 0.66 }, { x: W * 0.46, y: H * 0.66 }],
    shade(aircraftOf(state).paint, 0.7));
  // Panel.
  const panelY = H * 0.76;
  const grad = ctx.createLinearGradient(0, panelY, 0, H);
  grad.addColorStop(0, '#241d18'); grad.addColorStop(1, '#0e0b09');
  ctx.fillStyle = grad;
  ctx.fillRect(W * 0.10, panelY, W * 0.80, H - panelY);
  ctx.strokeStyle = '#ff7a00'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(W * 0.10, panelY); ctx.lineTo(W * 0.90, panelY); ctx.stroke();

  const gauge = (cx, cy, r, frac, label, value, color) => {
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fillStyle = '#050505'; ctx.fill();
    ctx.strokeStyle = '#5a4a3a'; ctx.lineWidth = 2.5; ctx.stroke();
    for (let i = 0; i <= 10; i++) {
      const a = Math.PI * 0.75 + (i / 10) * Math.PI * 1.5;
      ctx.strokeStyle = i >= 8 ? '#ff2e4d' : '#cfc4ae'; ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * r * 0.8, cy + Math.sin(a) * r * 0.8);
      ctx.lineTo(cx + Math.cos(a) * r * 0.94, cy + Math.sin(a) * r * 0.94);
      ctx.stroke();
    }
    const a = Math.PI * 0.75 + Math.max(0, Math.min(1, frac)) * Math.PI * 1.5;
    ctx.strokeStyle = color; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(cx, cy);
    ctx.lineTo(cx + Math.cos(a) * r * 0.78, cy + Math.sin(a) * r * 0.78); ctx.stroke();
    ctx.fillStyle = '#fff'; ctx.textAlign = 'center';
    ctx.font = `900 ${Math.round(21 * s)}px Arial`;
    ctx.fillText(value, cx, cy + r * 0.52);
    ctx.font = `700 ${Math.round(12 * s)}px Arial`;
    ctx.fillStyle = '#b8a88e';
    ctx.fillText(label, cx, cy + r * 0.52 + 17 * s);
  };
  const cy = panelY + (H - panelY) * 0.52, r = (H - panelY) * 0.40;
  gauge(W * 0.24, cy, r, p.speed / 130, 'KNOTS', String(Math.round(p.speed * 1.94)), '#ffd23e');
  // Artificial horizon.
  const hx = W * 0.50, hy = cy;
  ctx.save();
  ctx.beginPath(); ctx.arc(hx, hy, r, 0, Math.PI * 2); ctx.clip();
  ctx.translate(hx, hy); ctx.rotate(p.roll);
  ctx.fillStyle = '#2a5a86'; ctx.fillRect(-r * 1.6, -r * 1.6 + p.pitch * r * 1.6, r * 3.2, r * 1.6);
  ctx.fillStyle = '#6b4a2a'; ctx.fillRect(-r * 1.6, p.pitch * r * 1.6, r * 3.2, r * 1.6);
  ctx.fillStyle = '#fff'; ctx.fillRect(-r * 1.6, p.pitch * r * 1.6 - 1.5, r * 3.2, 3);
  ctx.restore();
  ctx.beginPath(); ctx.arc(hx, hy, r, 0, Math.PI * 2);
  ctx.strokeStyle = '#5a4a3a'; ctx.lineWidth = 2.5; ctx.stroke();
  ctx.strokeStyle = '#ffd23e'; ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(hx - r * 0.55, hy); ctx.lineTo(hx - r * 0.16, hy); ctx.lineTo(hx, hy + r * 0.13);
  ctx.lineTo(hx + r * 0.16, hy); ctx.lineTo(hx + r * 0.55, hy);
  ctx.stroke();
  gauge(W * 0.76, cy, r, p.alt / 2200, 'ALT FT', String(Math.round(p.alt * 3.28)), '#37e08b');
  // Warning lamps.
  const lamp = (x, on, color, text) => {
    ctx.fillStyle = on ? color : '#2a211a';
    ctx.beginPath(); ctx.arc(x, panelY + 20 * s, 8 * s, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = on ? '#fff' : '#6a5a48';
    ctx.font = `800 ${Math.round(13 * s)}px Arial`; ctx.textAlign = 'left';
    ctx.fillText(text, x + 13 * s, panelY + 25 * s);
  };
  lamp(W * 0.36, p.stall, '#ff2e4d', 'STALL');
  lamp(W * 0.47, p.gear, '#37e08b', 'GEAR');
  lamp(W * 0.57, p.damage > 0.45, '#ffb02e', 'DAMAGE');
  lamp(W * 0.68, p.fuel < 0.18, '#ffb02e', 'FUEL');
  void pal;
}
