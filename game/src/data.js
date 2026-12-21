// ASHFALL world data: fourteen volcanic isles, twenty-four sorties, four aircraft,
// twelve achievements. Everything the career screen and the mission wall show comes
// from these tables, so the numbers in the title are the numbers in the game.

// Isle layout on a 24 km square of black sea. x east, z north, metres.
// h = cone height, r = cone base radius, lava = eruption strength 0..1,
// strip = runway heading (radians) or null, town = lit settlement on the shore.
export const ISLES = [
  { name: 'CINDERHOLM',  x: 0,     z: 0,     r: 1500, h: 620, lava: 1.0,  strip: 0.4,  town: true  },
  { name: 'EMBER CAY',   x: -4200, z: 2600,  r: 900,  h: 340, lava: 0.55, strip: 1.1,  town: false },
  { name: 'ASHFALL REEF',x: 4600,  z: 1800,  r: 1100, h: 430, lava: 0.8,  strip: 0.8,  town: true  },
  { name: 'SULPHUR BAY', x: -2600, z: -3800, r: 1250, h: 480, lava: 0.65, strip: 2.2,  town: true  },
  { name: 'PYRE POINT',  x: 3800,  z: -3400, r: 800,  h: 300, lava: 0.45, strip: 0.9,  town: false },
  { name: 'MAGMA SHOAL', x: 800,   z: 5600,  r: 1000, h: 390, lava: 0.7,  strip: 1.7,  town: false },
  { name: 'OBSIDIAN',    x: -6800, z: -600,  r: 1350, h: 540, lava: 0.9,  strip: 2.8,  town: true  },
  { name: 'FUMAROLE',    x: 7200,  z: 5200,  r: 850,  h: 320, lava: 0.5,  strip: null, town: false },
  { name: 'BASALT ROCK', x: -8200, z: 6400,  r: 950,  h: 360, lava: 0.35, strip: 0.2,  town: false },
  { name: 'KILN ISLAND', x: 2400,  z: -7600, r: 1150, h: 460, lava: 0.75, strip: 1.4,  town: true  },
  { name: 'COLD ASH',    x: -5400, z: -8200, r: 1050, h: 410, lava: 0.25, strip: 2.5,  town: false },
  { name: 'VENT SISTER', x: 8800,  z: -1800, r: 900,  h: 380, lava: 0.6,  strip: 0.6,  town: false },
  { name: 'SCORIA',      x: -9800, z: 2200,  r: 800,  h: 290, lava: 0.4,  strip: 1.2,  town: true  },
  { name: 'LAST LIGHT',  x: 6200,  z: 9800,  r: 1200, h: 500, lava: 0.85, strip: 1.9,  town: true  },
];

// Sortie types: crater (water bomb into the vent), douse (bucket line over a lava
// flow), gates (thread the ash rings), evac (land, load, take off), photo (low pass
// over the crater), flare (night marker drop on the strip threshold).
// time: day | dusk | night | storm. par: seconds for three stars.
export const MISSIONS = [
  { id: 1,  type: 'crater', isle: 0,  time: 'dusk',  par: 75,  title: 'First Water',        brief: 'Dive at Cinderholm and drop the water bomb dead-centre into the erupting crater.' },
  { id: 2,  type: 'gates',  isle: 1,  time: 'day',   par: 80,  title: 'Ember Gates',        brief: 'Thread five ash rings around Ember Cay before the plume closes in.' },
  { id: 3,  type: 'douse',  isle: 3,  time: 'day',   par: 95,  title: 'Sulphur Line',       brief: 'Lay a bucket line across the Sulphur Bay lava flow, three passes, low and slow.' },
  { id: 4,  type: 'evac',   isle: 2,  time: 'dusk',  par: 130, title: 'Reef Evacuation',    brief: 'Land on the Ashfall Reef strip, load six geologists, and climb out through the ash.' },
  { id: 5,  type: 'photo',  isle: 6,  time: 'day',   par: 70,  title: 'Obsidian Survey',    brief: 'One low pass over the Obsidian crater. Hold her steady through the updraft.' },
  { id: 6,  type: 'crater', isle: 5,  time: 'day',   par: 80,  title: 'Magma Shoal',        brief: 'The Shoal vent is widening. One bomb, dead-centre, before the cone splits.' },
  { id: 7,  type: 'flare',  isle: 9,  time: 'night', par: 85,  title: 'Kiln Flares',        brief: 'Night. Mark the Kiln Island threshold with a flare drop so the ferry can land.' },
  { id: 8,  type: 'gates',  isle: 0,  time: 'dusk',  par: 85,  title: 'Cinder Circuit',     brief: 'Six rings around Cinderholm, the last one inside the ash plume.' },
  { id: 9,  type: 'evac',   isle: 12, time: 'storm', par: 140, title: 'Scoria Stormlift',   brief: 'Storm gusts off Scoria. Get the lighthouse crew out before the surge.' },
  { id: 10, type: 'crater', isle: 2,  time: 'night', par: 85,  title: 'Black Water Bomb',   brief: 'Night crater drop at Ashfall Reef. Fly the glow, trust the predictor arc.' },
  { id: 11, type: 'douse',  isle: 0,  time: 'dusk',  par: 100, title: 'Hold the Town',      brief: 'Lava is walking toward Cinderholm town. Three bucket passes to turn it.' },
  { id: 12, type: 'photo',  isle: 13, time: 'dusk',  par: 75,  title: 'Last Light',         brief: 'Photograph the Last Light vent at dusk for the eruption forecast.' },
  { id: 13, type: 'gates',  isle: 6,  time: 'storm', par: 95,  title: 'Obsidian Slalom',    brief: 'Storm rings at Obsidian. Gusts will shove you off line — ride them.' },
  { id: 14, type: 'crater', isle: 6,  time: 'dusk',  par: 85,  title: 'Obsidian Heart',     brief: 'The biggest vent in the chain. Dive steep, release late, climb hard.' },
  { id: 15, type: 'evac',   isle: 3,  time: 'night', par: 145, title: 'Sulphur Nightlift',  brief: 'Night evacuation from Sulphur Bay. PAPI lights and a crosswind.' },
  { id: 16, type: 'flare',  isle: 0,  time: 'night', par: 90,  title: 'Cinderholm Dark',    brief: 'Mark Cinderholm strip for the relief flight. Ash is eating the lights.' },
  { id: 17, type: 'douse',  isle: 13, time: 'storm', par: 110, title: 'Storm Bucket',       brief: 'Douse the Last Light flow in a storm. The bucket swings — time it.' },
  { id: 18, type: 'photo',  isle: 0,  time: 'storm', par: 80,  title: 'Into the Plume',     brief: 'Survey pass through the Cinderholm plume itself. Ash ingestion is real.' },
  { id: 19, type: 'crater', isle: 13, time: 'storm', par: 95,  title: 'Last Light Dive',    brief: 'Storm dive on the Last Light crater. The predictor arc lies in gusts.' },
  { id: 20, type: 'gates',  isle: 13, time: 'night', par: 95,  title: 'Night Rings',        brief: 'Seven lit rings around Last Light. Miss one and the chain breaks.' },
  { id: 21, type: 'evac',   isle: 0,  time: 'storm', par: 150, title: 'Cinderholm Out',     brief: 'Evacuate Cinderholm town in the storm. Short strip, shorter temper.' },
  { id: 22, type: 'crater', isle: 9,  time: 'night', par: 90,  title: 'Kiln Heart',         brief: 'Night bomb into the Kiln vent. One pass is all the fuel allows.' },
  { id: 23, type: 'douse',  isle: 6,  time: 'night', par: 115, title: 'Obsidian Line',      brief: 'Night bucket line at Obsidian. Follow the lava glow, not the shore.' },
  { id: 24, type: 'crater', isle: 0,  time: 'storm', par: 100, title: 'ASHFALL',            brief: 'The big one. Storm, dusk, the Cinderholm vent at full roar. Dead-centre or nothing.' },
];

// Aircraft unlock with career stars. speed m/s, climb factor, tank seconds of fuel,
// bomb = water bomb capacity, tough = damage tolerance.
export const AIRCRAFT = [
  { name: 'KESTREL',   role: 'trainer',       stars: 0,  speed: 62,  climb: 1.0,  tank: 420, bomb: 1, tough: 1.0,  paint: '#ffb02e' },
  { name: 'HERON',     role: 'water-bomber',  stars: 12, speed: 74,  climb: 1.15, tank: 520, bomb: 2, tough: 1.25, paint: '#ff5a1f' },
  { name: 'ALBATROSS', role: 'heavy lifter',  stars: 30, speed: 84,  climb: 1.3,  tank: 680, bomb: 3, tough: 1.6,  paint: '#ffd23e' },
  { name: 'PHOENIX',   role: 'ash jet',       stars: 52, speed: 112, climb: 1.7,  tank: 460, bomb: 2, tough: 1.35, paint: '#ff2e4d' },
];

export const ACHIEVEMENTS = [
  { id: 'first-drop',   name: 'First Water',      how: 'Land a water bomb in any crater' },
  { id: 'dead-centre',  name: 'Dead-Centre',      how: 'Score 95+ on a crater drop' },
  { id: 'plume-runner', name: 'Plume Runner',     how: 'Fly through an ash plume and live' },
  { id: 'butter',       name: 'Butter',           how: 'Touch down under 1 m/s sink' },
  { id: 'night-owl',    name: 'Night Owl',        how: 'Finish a night sortie' },
  { id: 'storm-rider',  name: 'Storm Rider',      how: 'Finish a storm sortie' },
  { id: 'ring-master',  name: 'Ring Master',      how: 'Clear a gates sortie with no misses' },
  { id: 'all-isles',    name: 'Fourteen Isles',   how: 'Visit every isle in the chain' },
  { id: 'phoenix',      name: 'Phoenix Rising',   how: 'Unlock the Phoenix ash jet' },
  { id: 'halfway',      name: 'Half the Chain',   how: 'Earn 36 career stars' },
  { id: 'ashfall',      name: 'ASHFALL',          how: 'Complete sortie 24' },
  { id: 'untouched',    name: 'Untouched',        how: 'Finish a sortie with zero damage' },
];

export const TYPE_LABEL = {
  crater: 'CRATER BOMB', douse: 'BUCKET LINE', gates: 'ASH RINGS',
  evac: 'EVACUATION', photo: 'SURVEY PASS', flare: 'FLARE DROP',
};
