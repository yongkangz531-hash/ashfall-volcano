// ASHFALL HUD and career screens: mission card, tapes, minimap, banner,
// the 24-sortie mission wall, hangar and logbook/achievement wall.
import { ISLES, MISSIONS, AIRCRAFT, ACHIEVEMENTS, TYPE_LABEL } from './data.js';
import { totalStars, objectivePoint, aircraftOf } from './sim.js';

const FONT = '"Arial Narrow", Arial, sans-serif';

function panel(ctx, x, y, w, h, alpha = 0.62) {
  ctx.fillStyle = `rgba(10,6,5,${alpha})`;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,140,50,0.55)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
}

function text(ctx, str, x, y, size, color = '#fff', align = 'left', weight = 800) {
  ctx.font = `${weight} ${size}px ${FONT}`;
  ctx.textAlign = align;
  ctx.fillStyle = color;
  ctx.fillText(str, x, y);
}

function bar(ctx, x, y, w, h, frac, color, label, value) {
  text(ctx, label, x, y - 4, 13, '#e8d9c4');
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 4); ctx.fill();
  ctx.fillStyle = color;
  ctx.beginPath(); ctx.roundRect(x, y, Math.max(0, Math.min(1, frac)) * w, h, 4); ctx.fill();
  text(ctx, value, x + w + 8, y + h - 1, 14, '#fff');
}

export function drawHud(ctx, state, W, H) {
  const p = state.plane, rt = state.mission, s = Math.min(W, H) / 720;
  const ac = aircraftOf(state);

  // --- mission card, top-left ---
  panel(ctx, 16, 14, 318 * s + 44, 118 * s + 26);
  text(ctx, `ASHFALL · SORTIE ${rt.def.id}/24`, 30, 42 * s + 8, 15 * s + 4, '#ffb02e');
  text(ctx, rt.def.title.toUpperCase(), 30, 74 * s + 10, 30 * s + 8, '#fff', 'left', 900);
  text(ctx, `${TYPE_LABEL[rt.def.type]} · ${rt.isle.name} · ${rt.def.time.toUpperCase()}`, 30, 100 * s + 12, 16 * s + 4, '#ffd9ae');
  const progress = rt.def.type === 'gates' ? `RINGS ${rt.ringsHit}/${rt.rings.length}`
    : rt.def.type === 'douse' ? `PASSES ${rt.dropScores.filter((v) => v >= 45).length}/3 · BOMBS ${rt.bombs}`
    : rt.def.type === 'evac' ? (rt.evacStage === 'land' ? 'LAND ON THE STRIP' : rt.evacStage === 'load' ? 'LOADING…' : 'CLIMB OUT!')
    : `BOMBS ${rt.bombs}/${ac.bomb}`;
  text(ctx, progress, 30, 126 * s + 14, 17 * s + 4, '#37e08b');
  const timer = `${Math.floor(rt.timer / 60)}:${String(Math.floor(rt.timer % 60)).padStart(2, '0')}`;
  text(ctx, `${timer} / PAR ${rt.def.par}s`, 318 * s + 46, 126 * s + 14, 16 * s + 4,
    rt.timer <= rt.def.par ? '#37e08b' : '#ffb02e', 'right');

  // --- heading tape, top-centre ---
  const tapeW = 320 * s + 40, tapeX = W / 2 - tapeW / 2;
  panel(ctx, tapeX, 14, tapeW, 40 * s + 12, 0.5);
  const hdg = ((p.heading * 180 / Math.PI) % 360 + 360) % 360;
  for (let d = -60; d <= 60; d += 10) {
    const deg = Math.round((hdg + d) / 10) * 10;
    const x = W / 2 + (deg - hdg) * (tapeW / 130);
    if (x < tapeX + 8 || x > tapeX + tapeW - 8) continue;
    const label = deg % 360 === 0 ? 'N' : deg % 360 === 90 ? 'E' : deg % 360 === 180 ? 'S'
      : deg % 360 === 270 ? 'W' : String(((deg % 360) + 360) % 360 / 10).padStart(2, '0');
    text(ctx, label, x, 42 * s + 10, 16 * s + 4, label.length === 1 ? '#ffd23e' : '#cfc4ae', 'center');
  }
  ctx.fillStyle = '#ff5a1f';
  ctx.beginPath();
  ctx.moveTo(W / 2 - 8, 16); ctx.lineTo(W / 2 + 8, 16); ctx.lineTo(W / 2, 30); ctx.closePath(); ctx.fill();

  const cockpit = state.view === 'cockpit';
  // --- speed / altitude readouts, right ---
  if (!cockpit) {
  const rx = W - 196 * s - 40;
  panel(ctx, rx, H * 0.30, 168 * s + 24, 132 * s + 30, 0.5);
  text(ctx, 'SPEED', rx + 16, H * 0.30 + 30 * s + 6, 14 * s + 3, '#e8d9c4');
  text(ctx, `${Math.round(p.speed * 1.94)}`, rx + 16, H * 0.30 + 68 * s + 8, 40 * s + 10, p.stall ? '#ff2e4d' : '#fff', 'left', 900);
  text(ctx, 'kt', rx + 118 * s + 16, H * 0.30 + 68 * s + 8, 16 * s + 4, '#e8d9c4');
  text(ctx, 'ALTITUDE', rx + 16, H * 0.30 + 98 * s + 12, 14 * s + 3, '#e8d9c4');
  text(ctx, `${Math.round(p.alt * 3.28)}`, rx + 16, H * 0.30 + 134 * s + 14, 34 * s + 8, '#fff', 'left', 900);
  text(ctx, 'ft', rx + 118 * s + 16, H * 0.30 + 134 * s + 14, 16 * s + 4, '#e8d9c4');
  if (p.stall) text(ctx, 'STALL!', rx + 92 * s + 12, H * 0.30 + 30 * s + 6, 20 * s + 5, '#ff2e4d', 'center', 900);

  }
  // --- throttle / fuel / damage, bottom-left ---
  if (!cockpit) {
  const bx = 16, by = H - 150 * s - 44;
  panel(ctx, bx, by, 300 * s + 50, 132 * s + 30, 0.55);
  bar(ctx, bx + 16, by + 30 * s + 8, 190 * s + 30, 13, p.throttle, '#ff7a00', 'THROTTLE', `${Math.round(p.throttle * 100)}%`);
  bar(ctx, bx + 16, by + 66 * s + 12, 190 * s + 30, 13, p.fuel, p.fuel < 0.18 ? '#ff2e4d' : '#37e08b', 'FUEL', `${Math.round(p.fuel * 100)}%`);
  bar(ctx, bx + 16, by + 102 * s + 16, 190 * s + 30, 13, p.damage, '#ff2e4d', 'DAMAGE', `${Math.round(p.damage * 100)}%`);
  text(ctx, `FLAPS ${p.flaps}/2  GEAR ${p.gear ? 'DOWN' : 'UP'}  ${ac.name}`,
    bx + 16, by + 126 * s + 24, 14 * s + 3, '#ffd9ae');

  }
  // --- minimap, top-right ---
  const mw = 168 * s + 32, mx = W - mw - 16, my = 14;
  panel(ctx, mx, my, mw, mw * 0.92, 0.55);
  const mapX = (x) => mx + mw / 2 + (x / 11500) * (mw / 2 - 8);
  const mapY = (z) => my + mw * 0.46 - (z / 11500) * (mw / 2 - 8);
  for (const isle of ISLES) {
    const x = mapX(isle.x), y = mapY(isle.z);
    ctx.beginPath();
    ctx.arc(x, y, Math.max(3, isle.r / 11500 * mw * 0.5), 0, Math.PI * 2);
    ctx.fillStyle = isle === rt.isle ? '#ff5a1f' : '#7a5a40';
    ctx.fill();
    ctx.beginPath(); ctx.arc(x, y, 2.2, 0, Math.PI * 2);
    ctx.fillStyle = '#ffd23e'; ctx.fill();
  }
  const obj = objectivePoint(state);
  ctx.strokeStyle = '#ffd23e'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(mapX(obj.x), mapY(obj.z), 9 + Math.sin(state.t * 4) * 2.5, 0, Math.PI * 2); ctx.stroke();
  ctx.save();
  ctx.translate(mapX(p.x), mapY(p.z));
  ctx.rotate(-p.heading + Math.PI / 2);
  ctx.fillStyle = '#fff';
  ctx.beginPath();
  ctx.moveTo(0, -9); ctx.lineTo(6, 7); ctx.lineTo(0, 3); ctx.lineTo(-6, 7); ctx.closePath(); ctx.fill();
  ctx.restore();
  text(ctx, '14 ISLES', mx + mw / 2, my + mw * 0.92 - 8, 13 * s + 3, '#e8d9c4', 'center');

  // --- career chip, bottom-right ---
  if (!cockpit) {
  const stars = totalStars(state.career);
  panel(ctx, W - 252 * s - 40, H - 86 * s - 34, 236 * s + 24, 58 * s + 14, 0.55);
  text(ctx, `★ ${stars}/72  CAREER`, W - 236 * s - 24, H - 52 * s - 24, 22 * s + 6, '#ffd23e', 'left', 900);
  text(ctx, `${state.career.achievements.length}/12 achievements · L logbook`, W - 236 * s - 24, H - 26 * s - 18, 14 * s + 3, '#e8d9c4');

  }
  // --- controls hint, bottom-centre ---
  if (!cockpit) {
  text(ctx, '←→ roll · ↑↓ pitch · SHIFT/CTRL throttle · SPACE drop · C cockpit · F flaps · G gear · M missions · H hangar',
    W / 2, H - 14, 14 * s + 3, 'rgba(255,240,220,0.85)', 'center', 700);

  }
  // --- banner ---
  if (state.banner) {
    const bw = Math.min(W * 0.72, 880);
    panel(ctx, W / 2 - bw / 2, H * 0.215, bw, 88 * s + 24, 0.66);
    let bs = 40 * s + 12;
    ctx.font = `900 ${bs}px ${FONT}`;
    while (ctx.measureText(state.banner.title).width > bw - 36 && bs > 18) { bs -= 2; ctx.font = `900 ${bs}px ${FONT}`; }
    text(ctx, state.banner.title, W / 2, H * 0.215 + 46 * s + 14, bs, '#ffd23e', 'center', 900);
    text(ctx, state.banner.sub, W / 2, H * 0.215 + 76 * s + 18, 19 * s + 5, '#fff', 'center', 700);
  }
}

export function drawWall(ctx, state, W, H) {
  ctx.fillStyle = 'rgba(8,4,3,0.88)';
  ctx.fillRect(0, 0, W, H);
  const s = Math.min(W, H) / 720;
  text(ctx, 'ASHFALL — 24 SORTIES OVER 14 VOLCANIC ISLES', W / 2, 58 * s + 14, 38 * s + 10, '#ffd23e', 'center', 900);
  text(ctx, `Career ★ ${totalStars(state.career)}/72 · click a sortie or press its number · M / ESC back to the sky`,
    W / 2, 92 * s + 16, 18 * s + 5, '#e8d9c4', 'center', 700);
  const cols = 4, rows = 6;
  const gw = W * 0.94, gh = H - 128 * s - 30;
  const cw = gw / cols, ch = gh / rows;
  const x0 = (W - gw) / 2, y0 = 104 * s + 18;
  state.wallRects = [];
  MISSIONS.forEach((m, i) => {
    const x = x0 + (i % cols) * cw + 6, y = y0 + Math.floor(i / cols) * ch + 5;
    const w = cw - 12, h = ch - 10;
    state.wallRects.push({ x, y, w, h, id: m.id });
    const current = state.mission.def.id === m.id;
    ctx.fillStyle = current ? 'rgba(255,90,31,0.30)' : 'rgba(255,255,255,0.06)';
    ctx.beginPath(); ctx.roundRect(x, y, w, h, 10); ctx.fill();
    ctx.strokeStyle = current ? '#ff7a00' : 'rgba(255,170,90,0.4)';
    ctx.lineWidth = current ? 3 : 1.5;
    ctx.stroke();
    const stars = state.career.stars[m.id] || 0;
    text(ctx, `${m.id}. ${m.title}`, x + 12, y + 26 * s + 6, 19 * s + 5, '#fff', 'left', 900);
    text(ctx, `${TYPE_LABEL[m.type]} · ${ISLES[m.isle].name}`, x + 12, y + 48 * s + 8, 14 * s + 4, '#ffd9ae');
    text(ctx, `${m.time.toUpperCase()} · PAR ${m.par}s`, x + 12, y + 68 * s + 10, 14 * s + 4, '#b8a88e');
    text(ctx, '★'.repeat(stars) + '☆'.repeat(3 - stars), x + w - 10, y + 68 * s + 10, 17 * s + 5, '#ffd23e', 'right');
  });
}

export function drawHangar(ctx, state, W, H) {
  ctx.fillStyle = 'rgba(8,4,3,0.88)';
  ctx.fillRect(0, 0, W, H);
  const s = Math.min(W, H) / 720;
  const stars = totalStars(state.career);
  text(ctx, 'HANGAR — 4 AIRCRAFT, EARNED WITH STARS', W / 2, 70 * s + 16, 38 * s + 10, '#ffd23e', 'center', 900);
  text(ctx, `You hold ★ ${stars} · click an unlocked aircraft to fly it · H / ESC back`,
    W / 2, 106 * s + 18, 18 * s + 5, '#e8d9c4', 'center', 700);
  const cw = W * 0.215, ch = H * 0.52, y0 = H * 0.24;
  state.hangarRects = [];
  AIRCRAFT.forEach((ac, i) => {
    const x = W * 0.055 + i * (cw + W * 0.018);
    const unlocked = stars >= ac.stars;
    const selected = state.career.aircraft === i;
    state.hangarRects.push({ x, y: y0, w: cw, h: ch, idx: i, unlocked });
    ctx.fillStyle = selected ? 'rgba(255,90,31,0.28)' : 'rgba(255,255,255,0.06)';
    ctx.beginPath(); ctx.roundRect(x, y0, cw, ch, 14); ctx.fill();
    ctx.strokeStyle = selected ? '#ff7a00' : 'rgba(255,170,90,0.4)';
    ctx.lineWidth = selected ? 3.5 : 1.5;
    ctx.stroke();
    // Aircraft silhouette, side view.
    ctx.save();
    ctx.translate(x + cw / 2, y0 + ch * 0.30);
    ctx.scale(s * (0.8 + i * 0.14), s * (0.8 + i * 0.14));
    ctx.fillStyle = unlocked ? ac.paint : '#4a423c';
    ctx.beginPath();
    ctx.moveTo(-95, 12); ctx.quadraticCurveTo(-30, -16, 55, -12);
    ctx.quadraticCurveTo(105, -8, 112, 4); ctx.quadraticCurveTo(60, 16, -20, 16);
    ctx.quadraticCurveTo(-80, 16, -95, 12); ctx.fill();
    ctx.beginPath();
    ctx.moveTo(-88, 10); ctx.lineTo(-112, -34); ctx.lineTo(-88, -36); ctx.lineTo(-66, 6); ctx.closePath(); ctx.fill();
    ctx.beginPath();
    ctx.moveTo(-6, 12); ctx.lineTo(26, 46); ctx.lineTo(48, 46); ctx.lineTo(30, 10); ctx.closePath(); ctx.fill();
    ctx.fillStyle = unlocked ? '#9fd8ef' : '#5a534c';
    ctx.beginPath(); ctx.ellipse(38, -10, 24, 9, -0.08, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    text(ctx, ac.name, x + cw / 2, y0 + ch * 0.56, 32 * s + 9, unlocked ? '#fff' : '#8a7a6a', 'center', 900);
    text(ctx, ac.role.toUpperCase(), x + cw / 2, y0 + ch * 0.56 + 30 * s + 8, 16 * s + 4, '#ffd9ae', 'center');
    const lines = [
      `SPEED ${Math.round(ac.speed * 1.94)} kt`,
      `WATER BOMBS ×${ac.bomb}`,
      `FUEL ${Math.round(ac.tank / 60)} min`,
      `HULL ×${ac.tough.toFixed(2)}`,
    ];
    lines.forEach((line, j) =>
      text(ctx, line, x + cw / 2, y0 + ch * 0.68 + j * (26 * s + 7), 17 * s + 4, '#e8d9c4', 'center', 700));
    text(ctx, unlocked ? (selected ? '● FLYING THIS' : 'CLICK TO FLY') : `🔒 ★ ${ac.stars} TO UNLOCK`,
      x + cw / 2, y0 + ch - 22 * s - 8, 19 * s + 5, unlocked ? '#37e08b' : '#ffb02e', 'center', 900);
  });
}

export function drawLogbook(ctx, state, W, H) {
  ctx.fillStyle = 'rgba(8,4,3,0.9)';
  ctx.fillRect(0, 0, W, H);
  const s = Math.min(W, H) / 720;
  text(ctx, 'LOGBOOK & ACHIEVEMENT WALL', W / 2, 56 * s + 14, 38 * s + 10, '#ffd23e', 'center', 900);
  text(ctx, `★ ${totalStars(state.career)}/72 · ${state.career.sorties} sorties flown · ${state.career.visited.length}/14 isles visited · L / ESC back`,
    W / 2, 90 * s + 16, 18 * s + 5, '#e8d9c4', 'center', 700);
  // Achievements, left two-thirds.
  const cols = 3, cw = W * 0.205, ch = 92 * s + 30, x0 = W * 0.04, y0 = 122 * s + 26;
  ACHIEVEMENTS.forEach((a, i) => {
    const x = x0 + (i % cols) * (cw + 12), y = y0 + Math.floor(i / cols) * (ch + 12);
    const got = state.career.achievements.includes(a.id);
    ctx.fillStyle = got ? 'rgba(255,176,46,0.20)' : 'rgba(255,255,255,0.05)';
    ctx.beginPath(); ctx.roundRect(x, y, cw, ch, 10); ctx.fill();
    ctx.strokeStyle = got ? '#ffb02e' : 'rgba(255,170,90,0.3)';
    ctx.lineWidth = got ? 2.5 : 1.2;
    ctx.stroke();
    text(ctx, got ? '🏆' : '☆', x + 16, y + 40 * s + 10, 26 * s + 7, '#ffd23e');
    text(ctx, a.name, x + 58 * s + 14, y + 36 * s + 10, 20 * s + 6, got ? '#fff' : '#9a8a76', 'left', 900);
    // Wrap the how-to by words.
    const words = a.how.split(' ');
    let line = '', ly = y + 64 * s + 14;
    for (const word of words) {
      if ((line + ' ' + word).length > 26) {
        text(ctx, line, x + 16, ly, 15 * s + 4, '#d9c9ae', 'left', 600);
        ly += 21 * s + 6; line = word;
      } else line = line ? line + ' ' + word : word;
    }
    if (line) text(ctx, line, x + 16, ly, 15 * s + 4, '#d9c9ae', 'left', 600);
  });
  // Recent log entries, right column.
  const lx = W * 0.71;
  text(ctx, 'RECENT SORTIES', lx, 122 * s + 26, 22 * s + 6, '#ffb02e', 'left', 900);
  if (state.career.logbook.length === 0) {
    text(ctx, 'No sorties logged yet.', lx, 156 * s + 30, 17 * s + 4, '#e8d9c4');
    text(ctx, 'The volcano is waiting.', lx, 184 * s + 32, 17 * s + 4, '#e8d9c4');
  }
  state.career.logbook.slice(0, 9).forEach((entry, i) => {
    const y = 156 * s + 30 + i * (52 * s + 14);
    text(ctx, `${'★'.repeat(entry.stars)}${'☆'.repeat(3 - entry.stars)} ${entry.mission}`, lx, y, 19 * s + 5, '#fff', 'left', 900);
    text(ctx, `${entry.isle} · score ${entry.score} · ${entry.seconds}s`, lx, y + 24 * s + 7, 15 * s + 4, '#d9c9ae');
  });
  text(ctx, 'ISLES VISITED', lx, H - 150 * s - 30, 20 * s + 6, '#ffb02e', 'left', 900);
  const visited = ISLES.map((isle) => state.career.visited.includes(isle.name) ? isle.name : '· · ·');
  for (let i = 0; i < visited.length; i += 2) {
    text(ctx, visited.slice(i, i + 2).join('   '), lx, H - 120 * s - 26 + (i / 2) * (22 * s + 6), 14 * s + 4, '#e8d9c4', 'left', 700);
  }
}
