// ASHFALL simulation: flight model, mission logic, career persistence.
// Pure state + step function; rendering and input live elsewhere.
import { ISLES, MISSIONS, AIRCRAFT, ACHIEVEMENTS } from './data.js';

export const GRAV = 9.81;
const SAVE_KEY = 'ashfall-career-v1';

export function terrainHeight(x, z) {
  let h = 0;
  for (const isle of ISLES) {
    const d = Math.hypot(x - isle.x, z - isle.z);
    if (d < isle.r) {
      const t = 1 - d / isle.r;
      // Cone with a crater dip at the very top.
      const cone = isle.h * Math.pow(t, 1.35);
      const crater = d < isle.r * 0.16 ? isle.h * 0.14 * (1 - d / (isle.r * 0.16)) : 0;
      h = Math.max(h, cone - crater);
    }
  }
  return h;
}

export function nearestIsle(x, z) {
  let best = null, bd = Infinity;
  for (const isle of ISLES) {
    const d = Math.hypot(x - isle.x, z - isle.z);
    if (d < bd) { bd = d; best = isle; }
  }
  return { isle: best, dist: bd };
}

// Runway geometry for an isle: a flat strip on the shore apron.
export function stripOf(isle) {
  if (isle.strip === null) return null;
  const cx = isle.x + Math.cos(isle.strip + 1.57) * isle.r * 0.82;
  const cz = isle.z + Math.sin(isle.strip + 1.57) * isle.r * 0.82;
  return { cx, cz, heading: isle.strip, length: 620, width: 46, alt: Math.max(4, terrainHeight(cx, cz)) };
}

export function loadCareer() {
  const fresh = { stars: {}, logbook: [], achievements: [], visited: [], aircraft: 0, sorties: 0 };
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return fresh;
    const parsed = JSON.parse(raw);
    return { ...fresh, ...parsed };
  } catch { return fresh; }
}

export function saveCareer(career) {
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(career)); } catch { /* private mode */ }
}

export function totalStars(career) {
  return Object.values(career.stars).reduce((a, b) => a + b, 0);
}

export function createState() {
  const career = loadCareer();
  const state = {
    career,
    t: 0,
    view: 'chase',           // chase | cockpit
    screen: 'fly',           // fly | wall | hangar | logbook
    banner: null,            // {title, sub, until}
    events: [],              // audio / toast cues consumed by main
    particles: [],
    bomb: null,
    mission: null,
    plane: null,
    env: { time: 'dusk', windDir: 0.7, windSpeed: 6, gust: 0 },
    shake: 0,
    flash: 0,
  };
  startMission(state, 1);
  return state;
}

function banner(state, title, sub, seconds = 4.5) {
  state.banner = { title, sub, until: state.t + seconds };
  state.events.push({ kind: 'banner', title });
}

export function aircraftOf(state) {
  return AIRCRAFT[state.career.aircraft] || AIRCRAFT[0];
}

export function startMission(state, id) {
  const mission = MISSIONS.find((m) => m.id === id) || MISSIONS[0];
  const isle = ISLES[mission.isle];
  const ac = aircraftOf(state);
  // Start already flying, lined up on the isle from 2.6 km out, so the first
  // thirty seconds are: see the volcano, dive, act, payoff. No menu in the way.
  const approach = Math.atan2(isle.z - 0, isle.x - 0) + 2.6;
  const sx = isle.x - Math.cos(approach) * 1950;
  const sz = isle.z - Math.sin(approach) * 1950;
  state.plane = {
    x: sx, z: sz, alt: isle.h + 420,
    heading: approach, pitch: -0.04, roll: 0,
    speed: ac.speed * 0.88, throttle: 0.72,
    flaps: 0, gear: false, fuel: 1, damage: 0,
    vy: 0, onGround: false, groundSpeed: 0, stall: false, engineOut: false,
    sinkAtTouch: 0, touchdown: null,
  };
  state.env.time = mission.time;
  state.env.windSpeed = mission.time === 'storm' ? 17 : mission.time === 'night' ? 8 : 6;
  state.env.windDir = (mission.id * 0.83) % (Math.PI * 2);
  state.bomb = null;
  state.particles.length = 0;
  const rt = {
    def: mission, isle, timer: 0, phase: 'active', score: 0, stars: 0,
    bombs: ac.bomb, drops: 0, dropScores: [], rings: [], ringsHit: 0, ringsMissed: 0,
    evacStage: 'land', loadTimer: 0, photoBest: 0, result: null, refillHint: false,
    plumeTime: 0, visitedThisSortie: new Set(),
  };
  if (mission.type === 'gates') {
    const n = mission.id === 20 ? 7 : mission.id === 8 || mission.id === 13 ? 6 : 5;
    for (let i = 0; i < n; i++) {
      const a = approach + (i / n) * Math.PI * 2 + 0.5;
      const rad = isle.r * (1.25 + 0.18 * Math.sin(i * 2.1));
      rt.rings.push({
        x: isle.x + Math.cos(a) * rad, z: isle.z + Math.sin(a) * rad,
        alt: isle.h * (0.75 + 0.3 * Math.sin(i * 1.7 + 1)) + 140,
        r: 108, hit: false, missed: false,
      });
    }
  }
  if (mission.type === 'douse') {
    // Lava flow line running from crater rim toward the town shore.
    const a = Math.atan2(isle.z, isle.x) + 0.9;
    rt.flow = {
      x1: isle.x + Math.cos(a) * isle.r * 0.18, z1: isle.z + Math.sin(a) * isle.r * 0.18,
      x2: isle.x + Math.cos(a) * isle.r * 0.92, z2: isle.z + Math.sin(a) * isle.r * 0.92,
    };
  }
  state.mission = rt;
  state.screen = 'fly';
  const objective = {
    crater: 'DROP THE WATER BOMB INTO THE CRATER',
    douse: 'BUCKET LINE — 3 PASSES OVER THE LAVA FLOW',
    gates: `THREAD ${rt.rings.length} ASH RINGS`,
    evac: 'LAND ON THE STRIP — LOAD — CLIMB OUT',
    photo: 'LOW SURVEY PASS OVER THE CRATER',
    flare: 'DROP A FLARE ON THE STRIP THRESHOLD',
  }[mission.type];
  banner(state, objective, `${mission.title} · ${isle.name} · SPACE drops · C cockpit · M missions`, 6);
  return rt;
}

function award(state, id) {
  if (!state.career.achievements.includes(id)) {
    state.career.achievements.push(id);
    const def = ACHIEVEMENTS.find((a) => a.id === id);
    state.events.push({ kind: 'achievement', text: `ACHIEVEMENT — ${def ? def.name : id}` });
    saveCareer(state.career);
  }
}

function finishMission(state, score, verdict) {
  const rt = state.mission;
  if (rt.phase !== 'active') return;
  rt.phase = 'done';
  rt.score = Math.round(score);
  const timeBonus = rt.timer <= rt.def.par ? 1 : 0;
  const cleanBonus = state.plane.damage < 0.25 ? 1 : 0;
  rt.stars = Math.max(1, Math.min(3, 1 + timeBonus + cleanBonus - (score < 45 ? 1 : 0)));
  if (score >= 80 && rt.timer <= rt.def.par * 1.4) rt.stars = Math.max(rt.stars, 2);
  const prev = state.career.stars[rt.def.id] || 0;
  if (rt.stars > prev) state.career.stars[rt.def.id] = rt.stars;
  state.career.sorties += 1;
  state.career.logbook.unshift({
    mission: rt.def.title, isle: rt.isle.name, score: rt.score, stars: rt.stars,
    seconds: Math.round(rt.timer), verdict,
  });
  state.career.logbook = state.career.logbook.slice(0, 40);
  saveCareer(state.career);
  if (rt.def.time === 'night') award(state, 'night-owl');
  if (rt.def.time === 'storm') award(state, 'storm-rider');
  if (state.plane.damage === 0) award(state, 'untouched');
  if (rt.def.id === 24) award(state, 'ashfall');
  if (totalStars(state.career) >= 36) award(state, 'halfway');
  if (totalStars(state.career) >= AIRCRAFT[3].stars) award(state, 'phoenix');
  if (state.career.visited.length >= ISLES.length) award(state, 'all-isles');
  banner(state, `${'★'.repeat(rt.stars)}${'☆'.repeat(3 - rt.stars)}  ${verdict}`,
    `Score ${rt.score} · ${Math.round(rt.timer)}s · ENTER next sortie · M mission wall`, 9);
  state.events.push({ kind: 'finish', stars: rt.stars });
}

function crash(state, why) {
  const rt = state.mission;
  if (rt.phase !== 'active') return;
  rt.phase = 'failed';
  state.shake = 1.4; state.flash = 1;
  banner(state, 'DOWN IN THE ASH', `${why} · R retry sortie · M mission wall`, 9);
  state.events.push({ kind: 'crash' });
  burst(state, state.plane.x, state.plane.z, state.plane.alt, 90, 'spark');
}

export function burst(state, x, z, alt, n, kind) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2, sp = 6 + Math.random() * 26;
    state.particles.push({
      x, z, alt, vx: Math.cos(a) * sp, vz: Math.sin(a) * sp,
      vy: 4 + Math.random() * 22, life: 0, ttl: 1.6 + Math.random() * 2.4, kind,
      size: 3 + Math.random() * 9,
    });
  }
}

// Where a bomb dropped right now would land (predictor arc endpoint).
export function predictDrop(state) {
  const p = state.plane;
  let { x, z, alt } = p;
  let vx = Math.cos(p.heading) * p.speed, vz = Math.sin(p.heading) * p.speed;
  let vy = Math.sin(p.pitch) * p.speed;
  const wx = Math.cos(state.env.windDir) * state.env.windSpeed;
  const wz = Math.sin(state.env.windDir) * state.env.windSpeed;
  const dt = 0.12, path = [];
  for (let i = 0; i < 160; i++) {
    vy -= GRAV * dt;
    vx += (wx - vx) * 0.08 * dt; vz += (wz - vz) * 0.08 * dt;
    x += vx * dt; z += vz * dt; alt += vy * dt;
    if (i % 4 === 0) path.push({ x, z, alt });
    if (alt <= terrainHeight(x, z)) break;
  }
  return { x, z, alt: terrainHeight(x, z), path };
}

export function dropBomb(state) {
  const rt = state.mission, p = state.plane;
  if (rt.phase !== 'active' || state.bomb || p.onGround) return false;
  if (rt.bombs <= 0) {
    banner(state, 'TANK EMPTY', 'Skim the sea below 30 m to refill the bucket', 3);
    state.events.push({ kind: 'denied' });
    return false;
  }
  rt.bombs -= 1; rt.drops += 1;
  state.bomb = {
    x: p.x, z: p.z, alt: p.alt - 4,
    vx: Math.cos(p.heading) * p.speed, vz: Math.sin(p.heading) * p.speed,
    vy: Math.sin(p.pitch) * p.speed - 2,
    kind: rt.def.type === 'flare' ? 'flare' : 'water',
  };
  state.events.push({ kind: 'drop' });
  return true;
}

function distToSegment(px, pz, x1, z1, x2, z2) {
  const dx = x2 - x1, dz = z2 - z1;
  const t = Math.max(0, Math.min(1, ((px - x1) * dx + (pz - z1) * dz) / (dx * dx + dz * dz)));
  return Math.hypot(px - (x1 + dx * t), pz - (z1 + dz * t));
}

function bombLanded(state, b) {
  const rt = state.mission;
  const ground = terrainHeight(b.x, b.z);
  if (b.kind === 'flare') {
    burst(state, b.x, b.z, ground + 6, 60, 'flare');
    state.events.push({ kind: 'flare' });
  } else {
    burst(state, b.x, b.z, ground + 8, 110, 'steam');
    burst(state, b.x, b.z, ground + 4, 50, 'splash');
    state.events.push({ kind: 'splash' });
  }
  state.shake = Math.max(state.shake, 0.35);
  if (rt.def.type === 'crater') {
    const d = Math.hypot(b.x - rt.isle.x, b.z - rt.isle.z);
    const score = Math.max(0, 100 - d / 4.2);
    rt.dropScores.push(score);
    if (score >= 55) {
      award(state, 'first-drop');
      if (score >= 95) award(state, 'dead-centre');
      finishMission(state, score, score >= 95 ? 'DEAD-CENTRE. THE MOUNTAIN BLINKS.' : 'CRATER HIT — STEAM COLUMN RISING');
    } else {
      banner(state, d < 420 ? 'CLOSE — OFF THE RIM' : 'MISS — WIDE OF THE VENT',
        `${Math.round(d)} m from centre · skim the sea to refill · drop again`, 4);
    }
  } else if (rt.def.type === 'douse') {
    const d = distToSegment(b.x, b.z, rt.flow.x1, rt.flow.z1, rt.flow.x2, rt.flow.z2);
    const score = Math.max(0, 100 - d / 3.4);
    rt.dropScores.push(score);
    const good = rt.dropScores.filter((s) => s >= 45).length;
    if (good >= 3) {
      finishMission(state, rt.dropScores.reduce((a, s) => a + s, 0) / rt.dropScores.length,
        'THE FLOW STOPS. THE TOWN BREATHES.');
    } else {
      banner(state, `PASS ${good} OF 3 ON THE FLOW`, `${Math.round(d)} m off the lava line · refill low over the sea`, 4);
    }
  } else if (rt.def.type === 'flare') {
    const strip = stripOf(rt.isle) || { cx: rt.isle.x, cz: rt.isle.z };
    const d = Math.hypot(b.x - strip.cx, b.z - strip.cz);
    const score = Math.max(0, 100 - d / 5);
    rt.dropScores.push(score);
    if (score >= 50) finishMission(state, score, 'THRESHOLD LIT — THE FERRY IS COMING IN');
    else banner(state, 'FLARE WIDE', `${Math.round(d)} m from the threshold · refill and go again`, 4);
  }
}

export function step(state, input, dt) {
  const p = state.plane, rt = state.mission, ac = aircraftOf(state);
  state.t += dt;
  if (rt.phase === 'active') rt.timer += dt;

  // --- environment: wind and gusts ---
  const storm = state.env.time === 'storm';
  state.env.gust = storm
    ? Math.sin(state.t * 0.9) * 9 + Math.sin(state.t * 2.7) * 5
    : Math.sin(state.t * 0.5) * 2.2;
  const windX = Math.cos(state.env.windDir) * (state.env.windSpeed + state.env.gust);
  const windZ = Math.sin(state.env.windDir) * (state.env.windSpeed + state.env.gust);

  // --- controls ---
  p.throttle = Math.max(0, Math.min(1, p.throttle + input.throttle * dt * 0.55));
  const authority = Math.max(0.25, Math.min(1, p.speed / 45));
  if (!p.onGround) {
    p.pitch = Math.max(-0.85, Math.min(0.62, p.pitch + input.pitch * dt * 0.85 * authority));
    p.roll = Math.max(-1.25, Math.min(1.25, p.roll + input.roll * dt * 2.4 * authority));
    if (input.roll === 0) p.roll *= Math.pow(0.35, dt); // wings level themselves
    p.heading += (Math.tan(p.roll) * GRAV / Math.max(28, p.speed) + input.yaw * 0.22) * dt;
  } else {
    p.pitch *= Math.pow(0.02, dt);
    p.roll *= Math.pow(0.02, dt);
    p.heading += input.yaw * dt * 0.35 * Math.min(1, p.speed / 20);
  }

  // --- speed: thrust, drag, gravity along the flight path ---
  const maxSpeed = ac.speed * (1 + p.flaps * -0.06) * (p.gear ? 0.88 : 1);
  const thrust = p.engineOut ? 0 : p.throttle * maxSpeed;
  const accel = (thrust - p.speed) * 0.22 - Math.sin(p.pitch) * GRAV * 0.7
    - p.flaps * 1.6 - (p.gear ? 1.1 : 0);
  p.speed = Math.max(0, p.speed + accel * dt);

  // --- stall ---
  const stallSpeed = 30 - p.flaps * 4.5;
  p.stall = !p.onGround && p.speed < stallSpeed;
  if (p.stall) {
    p.pitch = Math.max(-0.7, p.pitch - dt * 0.9);
    if (Math.random() < dt * 2) state.events.push({ kind: 'stall' });
  }

  // --- vertical motion ---
  const liftSink = p.stall ? -14 : -(2.2 - p.flaps * 0.7);
  p.vy = p.onGround ? 0 : Math.sin(p.pitch) * p.speed * ac.climb + liftSink
    + (storm ? Math.sin(state.t * 3.1) * 2.4 : 0);

  // --- integrate position (air velocity + wind drift) ---
  const vx = Math.cos(p.heading) * p.speed * Math.cos(p.pitch);
  const vz = Math.sin(p.heading) * p.speed * Math.cos(p.pitch);
  if (p.onGround) {
    p.x += Math.cos(p.heading) * p.speed * dt;
    p.z += Math.sin(p.heading) * p.speed * dt;
    p.alt = terrainHeight(p.x, p.z) + 3;
    if (p.throttle > 0.55 && p.speed > 34) { p.onGround = false; p.alt += 2; state.events.push({ kind: 'liftoff' }); }
    if (p.throttle < 0.1) p.speed = Math.max(0, p.speed - dt * 9); // brakes
  } else {
    p.x += (vx + windX * 0.55) * dt;
    p.z += (vz + windZ * 0.55) * dt;
    p.alt += p.vy * dt;
  }
  p.alt = Math.min(p.alt, 3200);

  // --- fuel ---
  if (!p.engineOut) {
    p.fuel -= dt * (0.25 + p.throttle * 0.95) / ac.tank;
    if (p.fuel <= 0) {
      p.fuel = 0; p.engineOut = true;
      banner(state, 'ENGINE OUT — GLIDE', 'No fuel. Put her down somewhere flat.', 5);
      state.events.push({ kind: 'engineout' });
    }
  }

  // --- ash plume: turbulence + ingestion damage ---
  const { isle: near, dist: nearDist } = nearestIsle(p.x, p.z);
  const inPlume = nearDist < near.r * 0.42 && p.alt > near.h * 0.8 && p.alt < near.h + 900 && near.lava > 0.3;
  if (inPlume && !p.onGround) {
    rt.plumeTime += dt;
    p.roll += Math.sin(state.t * 7.3) * dt * 1.6;
    p.damage = Math.min(1, p.damage + dt * 0.012 * near.lava / ac.tough);
    state.shake = Math.max(state.shake, 0.3);
    if (rt.plumeTime > 2.5) award(state, 'plume-runner');
  }
  if (!state.career.visited.includes(near.name) && nearDist < near.r * 1.6) {
    state.career.visited.push(near.name);
    saveCareer(state.career);
  }

  // --- bucket refill: skim the sea ---
  if (!p.onGround && p.alt < 32 && terrainHeight(p.x, p.z) < 2 && p.speed > 38
      && rt.bombs < ac.bomb && rt.phase === 'active') {
    rt.bombs = ac.bomb;
    banner(state, 'BUCKET FULL', `${rt.bombs} drop${rt.bombs > 1 ? 's' : ''} ready`, 2.5);
    state.events.push({ kind: 'refill' });
    burst(state, p.x, p.z, 4, 40, 'splash');
  }

  // --- ground contact ---
  const ground = terrainHeight(p.x, p.z);
  if (!p.onGround && p.alt <= ground + 3) {
    const sink = -p.vy;
    const strip = stripOf(near);
    const onStrip = strip && Math.hypot(p.x - strip.cx, p.z - strip.cz) < strip.length * 0.62;
    const flat = ground < 26 || onStrip;
    p.sinkAtTouch = sink;
    if (!p.gear && ground > 2) {
      p.damage = Math.min(1, p.damage + 0.45 / ac.tough);
      crash(state, 'Belly-first into the ash with the gear up.');
    } else if (sink > 9 || p.speed > 78) {
      p.damage = Math.min(1, p.damage + 0.6 / ac.tough);
      crash(state, `Slammed in at ${sink.toFixed(0)} m/s sink.`);
    } else if (!flat && sink > 4.5) {
      p.damage = Math.min(1, p.damage + 0.35 / ac.tough);
      crash(state, 'Caught the cone slope and cartwheeled.');
    } else {
      p.onGround = true;
      p.alt = ground + 3;
      p.touchdown = { sink, rating: sink < 1 ? 'BUTTER' : sink < 2.5 ? 'SMOOTH' : sink < 5 ? 'FIRM' : 'HARD' };
      if (sink < 1) award(state, 'butter');
      if (sink > 5) p.damage = Math.min(1, p.damage + 0.18 / ac.tough);
      banner(state, `TOUCHDOWN — ${p.touchdown.rating}`, `Sink ${sink.toFixed(1)} m/s · throttle up to climb out`, 3.5);
      state.events.push({ kind: 'touchdown', sink });
      burst(state, p.x, p.z, ground + 3, 36, 'ash');
    }
  }
  if (p.damage >= 1 && rt.phase === 'active') crash(state, 'The airframe gave up.');

  // --- bomb ballistics ---
  if (state.bomb) {
    const b = state.bomb;
    b.vy -= GRAV * dt;
    b.vx += (windX - b.vx) * 0.08 * dt;
    b.vz += (windZ - b.vz) * 0.08 * dt;
    b.x += b.vx * dt; b.z += b.vz * dt; b.alt += b.vy * dt;
    if (b.alt <= terrainHeight(b.x, b.z) + 1) {
      bombLanded(state, b);
      state.bomb = null;
    }
  }

  // --- mission-specific progress ---
  if (rt.phase === 'active') {
    if (rt.def.type === 'gates') {
      const ring = rt.rings[rt.ringsHit + rt.ringsMissed];
      if (ring && !p.onGround) {
        const d = Math.hypot(p.x - ring.x, p.z - ring.z, (p.alt - ring.alt) * 1.4);
        if (d < ring.r) {
          ring.hit = true; rt.ringsHit += 1;
          state.events.push({ kind: 'ring', n: rt.ringsHit });
          burst(state, ring.x, ring.z, ring.alt, 30, 'flare');
          if (rt.ringsHit + rt.ringsMissed >= rt.rings.length) {
            const score = (rt.ringsHit / rt.rings.length) * 100;
            if (rt.ringsMissed === 0) award(state, 'ring-master');
            finishMission(state, score, rt.ringsMissed === 0 ? 'EVERY RING. THE PLUME APPLAUDS.' : 'CHAIN COMPLETE');
          } else {
            banner(state, `RING ${rt.ringsHit} OF ${rt.rings.length}`, 'Next ring is lit — follow the marker', 2.5);
          }
        } else if (d > ring.r * 4.2 && rt.timer > 6) {
          // Flew well past it: count the miss only once clearly beyond.
          const toRing = Math.atan2(ring.z - p.z, ring.x - p.x);
          let rel = toRing - p.heading;
          while (rel > Math.PI) rel -= Math.PI * 2;
          while (rel < -Math.PI) rel += Math.PI * 2;
          if (Math.abs(rel) > 2.2) {
            ring.missed = true; rt.ringsMissed += 1;
            banner(state, 'RING MISSED', 'Chain continues — next ring lit', 2.5);
            state.events.push({ kind: 'denied' });
            if (rt.ringsHit + rt.ringsMissed >= rt.rings.length) {
              finishMission(state, (rt.ringsHit / rt.rings.length) * 100, 'CHAIN COMPLETE');
            }
          }
        }
      }
    } else if (rt.def.type === 'photo') {
      const d = Math.hypot(p.x - rt.isle.x, p.z - rt.isle.z);
      const idealAlt = rt.isle.h + 160;
      if (d < rt.isle.r * 0.55 && !p.onGround) {
        const closeness = Math.max(0, 1 - d / (rt.isle.r * 0.55));
        const altScore = Math.max(0, 1 - Math.abs(p.alt - idealAlt) / 420);
        const steady = Math.max(0, 1 - Math.abs(p.roll) * 1.4);
        rt.photoBest = Math.max(rt.photoBest, (closeness * 0.5 + altScore * 0.3 + steady * 0.2) * 100);
        if (d < rt.isle.r * 0.2 && rt.photoBest > 40) {
          state.flash = 0.9;
          state.events.push({ kind: 'shutter' });
          finishMission(state, rt.photoBest, 'SURVEY FRAME CAPTURED OVER THE VENT');
        }
      }
    } else if (rt.def.type === 'evac') {
      const strip = stripOf(rt.isle);
      if (rt.evacStage === 'land' && p.onGround && p.speed < 6 && strip
          && Math.hypot(p.x - strip.cx, p.z - strip.cz) < strip.length * 0.62) {
        rt.evacStage = 'load'; rt.loadTimer = 4;
        banner(state, 'LOADING — HOLD POSITION', 'Six souls climbing aboard…', 4.5);
        state.events.push({ kind: 'load' });
      } else if (rt.evacStage === 'load') {
        rt.loadTimer -= dt;
        if (rt.loadTimer <= 0) {
          rt.evacStage = 'climb';
          banner(state, 'ALL ABOARD — GO GO GO', 'Full throttle, climb through 150 m', 4.5);
          state.events.push({ kind: 'go' });
        }
      } else if (rt.evacStage === 'climb' && !p.onGround && p.alt > (strip ? strip.alt : 0) + 150) {
        const score = Math.max(35, 100 - state.plane.damage * 90 - Math.max(0, rt.timer - rt.def.par) * 0.25);
        finishMission(state, score, 'EVACUEES SAFE ABOVE THE ASH');
      }
    }
  }

  // --- particles ---
  for (let i = state.particles.length - 1; i >= 0; i--) {
    const q = state.particles[i];
    q.life += dt;
    if (q.life > q.ttl) { state.particles.splice(i, 1); continue; }
    q.x += q.vx * dt; q.z += q.vz * dt; q.alt += q.vy * dt;
    q.vy += (q.kind === 'steam' || q.kind === 'ash' ? 3.5 : -GRAV * 0.55) * dt;
    q.vx *= Math.pow(0.4, dt); q.vz *= Math.pow(0.4, dt);
  }

  state.shake = Math.max(0, state.shake - dt * 1.6);
  state.flash = Math.max(0, state.flash - dt * 2.2);
  if (state.banner && state.t > state.banner.until) state.banner = null;
}

export function objectivePoint(state) {
  const rt = state.mission;
  if (rt.def.type === 'gates') {
    const ring = rt.rings[rt.ringsHit + rt.ringsMissed];
    if (ring) return { x: ring.x, z: ring.z, alt: ring.alt, label: `RING ${rt.ringsHit + rt.ringsMissed + 1}` };
  }
  if (rt.def.type === 'douse' && rt.flow) {
    return { x: (rt.flow.x1 + rt.flow.x2) / 2, z: (rt.flow.z1 + rt.flow.z2) / 2, alt: rt.isle.h * 0.5, label: 'LAVA FLOW' };
  }
  if (rt.def.type === 'evac' || rt.def.type === 'flare') {
    const strip = stripOf(rt.isle);
    if (strip) return { x: strip.cx, z: strip.cz, alt: strip.alt + 30, label: 'STRIP' };
  }
  return { x: rt.isle.x, z: rt.isle.z, alt: rt.isle.h, label: rt.isle.name };
}
