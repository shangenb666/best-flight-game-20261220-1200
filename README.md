# Ember Scoop — skim the lake to fill your belly tank, climb heavy, drop on the fire line

[![make.fun · best-flight-game-20261220-1200](https://make.fun/badge/best-flight-game-20261220-1200.svg)](https://make.fun/bounty/best-flight-game-20261220-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261220-1200) [![rank](https://make.fun/badge/best-flight-game-20261220-1200/shangenb666/best-flight-game-20261220-1200/rank.svg)](https://make.fun/bounty/best-flight-game-20261220-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261220-1200) [![reward](https://make.fun/badge/best-flight-game-20261220-1200/shangenb666/best-flight-game-20261220-1200/reward.svg)](https://make.fun/bounty/best-flight-game-20261220-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261220-1200)

**1,728 sorties · 12 mission kinds · 6 aircraft · 84 part swaps · 42 faults · 24 firegrounds**

One physical idea runs the whole game: **the belly tank**. Skim low over
Kettle Lake and the scoop doors fill the tank — and every litre is mass.
A full tank raises the stall speed, widens the turn, steepens the dive and
steadies the bird in gusts. Drop the load on a fire head and you are light
again: tight turns, eager climb, and the wind shoves you around. Every
sortie is that trade, flown over and over: heavy out, light home, and a
ledger at the end that names every dollar.

## The counts, counted from the tables

- **6 aircraft** — Kestrel K-2, Mule M-7, Dart D-1, Heron H-4, Anvil A-9,
  Sparrow S-3, each with its own tank (550–2,400 L), power, wing and paint.
- **12 mission kinds** — hold the fire line, village roof watch, scoop
  race, ridge drop, smoke photo run, crew cargo drop, crosswind line, dawn
  patrol, twin lakes relay, ember chase, runway foam pass, last light.
- **24 firegrounds** — Alder Flats to Yarrow Summit.
- **1,728 sorties** — the generated board: 6 aircraft × 12 mission kinds ×
  24 firegrounds, each with its own wind and weather seed.
- **84 part swaps** — 14 parts (engine, propeller, belly tank, scoop
  doors, both wings, ailerons, elevator, rudder, floats, fuel line,
  radiator, radio, fuselage skin) × 6 aircraft.
- **42 faults** — 14 parts × 3 severities (scorched, cracked, failed),
  each with its own performance factor and repair price.

## How a sortie flies

1. Pick a bird in the hangar (keys 1–6), press ENTER.
2. Skim the lake low and fast: the tank fills, drag spikes, the nose wants
   to pitch down, and the stall speed climbs with the water.
3. Climb heavy toward the smoke. The blue drop ring shows where the water
   will actually land, wind drift included — lead the fire, not the smoke.
4. SPACE drops the tank. A head drowned is a head out; a miss is water
   spent and a light bird over a growing fire.
5. Halfway through, the strip radios three offers — a part swap, fuel and
   foam, a crew gamble — prices falling by the second, each previewing its
   settlement line by line before you commit (keys 1–3).
6. The settlement names every credit and debit, then the part-level damage
   ledger: which parts are scorched, cracked or failed, and what each
   repair costs. ENTER takes the next sortie off the board.

Heat, hard skims and fire write the damage ledger as you fly: a hot engine
cooks the radiator, a low skim bends the floats, a cracked aileron dulls
the roll. Fuel burns, fires grow and walk downwind, and the clock runs.

## Controls

- **← →** bank · **↑ ↓** pitch · **W / S** throttle (or mouse wheel)
- **SPACE** (or click) drop the tank · skim the lake to scoop
- **B** brake · **C** chase/cockpit camera · **P** pause · **R** restart
- **1–6** pick a bird · **1–3** pick a radio card · **ENTER** confirm
- Mouse drag steers.

## Run

```sh
node serve.ts        # then open http://localhost:8080
```

The game is static files under `game/` with no build step and no network
request: any static HTTP server can serve it. `main.ts` hands the entry
in — it copies `game/` and `screenshots/` to `/output` (or
`MAKEFUN_OUTPUT_DIR`) and writes `dossier.json` with the vendored make.fun
library:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

## Layout

- `game/src/config.js` — aircraft, missions, firegrounds, parts, faults,
  and the generated 1,728-sortie board.
- `game/src/flight.js` — the tank-mass flight model, scoop drag, stall,
  drop-ballistics ring.
- `game/src/world.js` — analytic terrain, two lakes, the runway, fires,
  rings, scattered pines and houses.
- `game/src/render.js` — terrain polygons, smoke, flames, the aircraft
  drawn part by part with its water level inside the tank.
- `game/src/hud.js` — compass, altitude/speed/heading tapes, tank panel,
  damage ledger, decision cards, settlement.
- `game/src/cards.js` — radio offers with countdown prices and line-by-line
  settlement previews.
- `game/src/input.js`, `game/src/audio.js`, `game/src/shots.js` — controls,
  synthesized sound, deterministic screenshot states.

Screenshots are deterministic renders of the game itself
(`?shot=cover|scoop|cards|ledger`, listed in `shots.json`): the heavy
climb, the lake skim, the radio cards, and the settlement ledger.

## License

MIT — see [LICENSE](LICENSE).
