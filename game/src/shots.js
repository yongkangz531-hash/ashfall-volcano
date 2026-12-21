// ASHFALL screenshot scenes behind ?shot=cover|cockpit|wall|storm. Each one puts
// the real simulation into a moment a player actually reaches — lined up on the
// crater, in the cockpit at night, reading the mission wall, banking through a
// storm — and lets the normal renderer draw it. Nothing is composited.
import { startMission, burst } from './sim.js';
import { ISLES } from './data.js';

function lineUp(state, isleIdx, dist, altAbove, pitch, roll) {
  const isle = ISLES[isleIdx];
  const p = state.plane;
  const approach = p.heading;
  p.x = isle.x - Math.cos(approach) * dist;
  p.z = isle.z - Math.sin(approach) * dist;
  p.alt = isle.h + altAbove;
  p.pitch = pitch;
  p.roll = roll;
  p.throttle = 0.82;
  p.speed = 66;
}

export function stageShot(name, state) {
  if (name === 'cockpit') {
    startMission(state, 10); // Black Water Bomb, night crater drop
    state.view = 'cockpit';
    lineUp(state, 2, 2100, 430, -0.14, 0.10);
    state.t = 14;
  } else if (name === 'wall') {
    startMission(state, 1);
    state.screen = 'wall';
    state.t = 6;
  } else if (name === 'storm') {
    startMission(state, 24); // ASHFALL, storm finale
    state.view = 'chase';
    lineUp(state, 0, 1900, 500, -0.24, 0.52);
    state.t = 22;
    // A bomb already away, arcing for the vent, steam bursting off the rim.
    const p = state.plane;
    state.bomb = {
      x: p.x + Math.cos(p.heading) * 330, z: p.z + Math.sin(p.heading) * 330,
      alt: p.alt - 120, vx: Math.cos(p.heading) * 60, vz: Math.sin(p.heading) * 60,
      vy: -18, kind: 'water',
    };
    state.mission.bombs = 0;
    burst(state, ISLES[0].x + 180, ISLES[0].z - 120, ISLES[0].h * 0.92, 34, 'steam');
    burst(state, ISLES[0].x - 140, ISLES[0].z + 160, ISLES[0].h * 0.9, 20, 'splash');
  } else {
    // Cover: sortie 1, diving at the erupting Cinderholm crater, predictor arc
    // running from the belly tank to the lava lake.
    startMission(state, 1);
    state.view = 'chase';
    lineUp(state, 0, 1780, 400, -0.23, 0.16);
    state.t = 9;
  }
  if (state.banner) state.banner.until = state.t + 999;
  return state;
}
