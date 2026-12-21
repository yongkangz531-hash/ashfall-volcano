[![make.fun bounty](https://make.fun/badge/best-flight-game-20261220-1200.svg)](https://make.fun/bounty/best-flight-game-20261220-1200)
[![rank](https://make.fun/badge/best-flight-game-20261220-1200/yongkangz531-hash/ashfall-volcano/rank.svg)](https://make.fun/bounty/best-flight-game-20261220-1200)
[![reward](https://make.fun/badge/best-flight-game-20261220-1200/yongkangz531-hash/ashfall-volcano/reward.svg)](https://make.fun/bounty/best-flight-game-20261220-1200)

# ASHFALL

**Dive into the erupting volcano. Drop the water bomb dead-centre. Outrun the ash.**

You are the water-bomber pilot for fourteen volcanic isles on a black sea. The
vents are roaring, the towns are in the lava's path, and your only weapon is a
belly tank of seawater and a predictor arc. You start already flying at the
Cinderholm crater — the first drop is thirty seconds away, no menu in between.

## What's inside

- **24 sorties, 6 kinds of flying** — crater water-bomb dives, bucket lines over
  lava flows, ash-ring circuits, storm evacuations, low survey passes through
  the plume, and night flare drops on unlit strips.
- **14 named volcanic isles**, each with its own cone, lava lake, ash plume,
  rivulets, shore town and (on thirteen of them) a lit airstrip.
- **4 aircraft** earned with career stars: Kestrel trainer, Heron water-bomber,
  Albatross heavy lifter, Phoenix ash jet — faster, thirstier, tougher.
- **A career that persists** (localStorage): 72 stars, a logbook of every
  sortie, a 12-achievement wall, and a visited-isles chart.
- **A real flight model**: throttle, pitch, roll, rudder, flaps, gear, stall,
  gusts, crosswind drift, fuel burn and flameout, ash-ingestion damage, and
  touchdown ratings from BUTTER to HARD.
- **Chase and cockpit views** — the cockpit has lit gauges, an artificial
  horizon and warning lamps; both views carry speed/altitude tapes, a heading
  tape, a minimap and a live drop-predictor arc.
- **Day, dusk, night and storm** flying with synthesized WebAudio: engine,
  wind, the falling-bomb whistle, steam-burst splash, ring chimes, stall horn.
- **Fully offline**: static files under `game/`, no build step, no network.

## Fly it

```sh
node serve.ts        # then open http://localhost:8080
```

| Keys | Action |
|---|---|
| ← → / A D | roll (bank to turn) |
| ↑ ↓ / W S | pitch (↑ climbs) |
| Q / E | rudder |
| SHIFT / CTRL | throttle up / down |
| SPACE | drop the water bomb / flare |
| C | chase ⇄ cockpit |
| F / G | flaps / landing gear |
| M / H / L | mission wall / hangar / logbook |
| R / ENTER | retry sortie / next sortie |
| mouse hold-drag | steer toward the pointer |

Empty tank? Skim the sea below 30 m to refill the bucket. Miss the crater and
the predictor arc tells you by how much. Three stars want the objective done
fast, clean, and under par.

## Entry

Built for the make.fun bounty
[Make the best flight game](https://make.fun/bounty/best-flight-game-20261220-1200).
`main.ts` copies `game/` and `screenshots/` to `/output` and writes the dossier
with the vendored make.fun library. MIT licensed; all art, names and sounds are
original and generated in code.
