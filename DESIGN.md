# Ember Scoop — design notes

## The mechanism

Skim the lake to fill your belly tank, climb heavy, drop on the fire line.
Water is mass, and mass is the flight model: `massFactor` in
`game/src/flight.js` scales stall speed (square root), turn rate, climb,
sink, gust response and control authority from the tank level. Scooping
adds a drag spike and a nose-down pitch moment; dropping is instant
lightness. There is no separate "cargo" system — the same litres that
drown fires are the litres that make the bird hard to fly.

## Why it is a decision, not a meter

- A half tank now beats a full tank late: fires grow and walk downwind
  while you skim, so fill level is a timing bet.
- Heavy is stable in gusts and fast in a dive; light turns tight and
  climbs. Crosswind missions punish a light bird; ridge missions punish a
  heavy one.
- The drop ring is ballistic with wind drift, so accuracy is leading the
  fire, and a miss costs a whole scoop cycle.
- Damage is part-level (14 parts × scorched/cracked/failed = 42 faults):
  heat cooks the radiator, hard skims bend floats and scoop doors, a
  cracked aileron dulls roll. Repairs are priced per part and settled by
  name, so nursing a hurt bird is an economic choice.
- Mid-sortie radio cards (part swap, fuel + foam, crew gamble) have prices
  that decay by the second and preview their settlement line by line; the
  valley keeps flying while you read them.

## Content volume

6 aircraft × 12 mission kinds × 24 firegrounds = 1,728 generated sorties,
each with a deterministic weather seed and wind. 14 parts × 6 aircraft =
84 part swaps. The banner strip on every frame carries those counts, and
the README counts them from the same tables in `game/src/config.js`.

## Look

One valley, one style: analytic terrain in camera-space polygons (grass,
pine, rock, shore, water, runway), billboard pines and a village, smoke
columns leaning downwind, flame tongues, dashed target rings around fire
heads, and a chase-view aircraft drawn part by part — wing flex, ailerons,
canopy with lit instruments, floats, prop disc, and the water level drawn
inside the belly tank. HUD: compass, altitude/speed tapes, heading, stall
speed, mass factor, climb margin, tank, fuel, wind, heat, and the worst
three damaged parts, always on screen.

## Failure reads as what happened

A stall drops the nose and flashes the warning with the mass-dependent
stall speed beside it; a hard skim writes floats and scoop doors into the
damage ledger; a crash settles with airframe recovery named as its own
line. Nothing ends on a generic game-over screen — the ledger is the
ending, and ENTER is the next sortie.

## Sound

All synthesized with WebAudio: engine hum from throttle, wind from speed,
scoop spray, drop and splash, radio blips, fault buzz, contract chime.
Starts on the first gesture; screenshot mode is silent.
