// Ember Scoop — catalogue data. Every count on the banner is counted from
// these tables: 6 aircraft x 12 mission kinds x 24 firegrounds = 1,728
// sorties; 14 parts x 6 aircraft = 84 part swaps; 14 parts x 3 severities
// = 42 faults. Nothing here is a round number invented for the cover.

export const GAME_NAME = 'EMBER SCOOP';
export const MECHANISM =
  'Skim the lake to fill your belly tank, climb heavy, drop on the fire line';

export const AIRCRAFT = [
  { id: 'kestrel', name: 'Kestrel K-2', role: 'trainer scooper', tank: 900, power: 0.92, wing: 1.06, hull: 100, paint: '#e8b13c', trim: '#274b63' },
  { id: 'mule', name: 'Mule M-7', role: 'heavy hauler', tank: 2400, power: 1.18, wing: 0.94, hull: 150, paint: '#c8552e', trim: '#f2e3c6' },
  { id: 'dart', name: 'Dart D-1', role: 'fast scout', tank: 550, power: 1.28, wing: 0.9, hull: 80, paint: '#3f7fbf', trim: '#eaf2f8' },
  { id: 'heron', name: 'Heron H-4', role: 'lake specialist', tank: 1500, power: 1.04, wing: 1.12, hull: 115, paint: '#4d9b78', trim: '#173d2c' },
  { id: 'anvil', name: 'Anvil A-9', role: 'ridge worker', tank: 1900, power: 1.1, wing: 0.98, hull: 170, paint: '#7a6a9b', trim: '#efe9f7' },
  { id: 'sparrow', name: 'Sparrow S-3', role: 'night spotter', tank: 750, power: 0.98, wing: 1.1, hull: 90, paint: '#d96f8e', trim: '#40202c' },
];

export const MISSIONS = [
  { id: 'fireline', name: 'Hold the fire line', goal: 'fires', need: 3, pay: 420, brief: 'Three fire heads are walking toward the pine stand. Drown each one.' },
  { id: 'village', name: 'Village roof watch', goal: 'fires', need: 2, pay: 380, brief: 'Sparks on the thatch. Two drops, close to the houses, no misses.' },
  { id: 'scoop-race', name: 'Scoop race', goal: 'scoops', need: 4, pay: 300, brief: 'Four full tanks before the clock. Every skim is a decision.' },
  { id: 'ridge-drop', name: 'Ridge drop', goal: 'fires', need: 3, pay: 510, brief: 'Fire above the tree line, thin air, heavy tank. Climb early.' },
  { id: 'photo', name: 'Smoke photo run', goal: 'rings', need: 3, pay: 340, brief: 'Thread three survey rings over the burn so the crew can map it.' },
  { id: 'cargo', name: 'Crew cargo drop', goal: 'rings', need: 2, pay: 360, brief: 'Drop the load through two marked rings to the ground crew.' },
  { id: 'wind', name: 'Crosswind line', goal: 'fires', need: 3, pay: 560, brief: 'The wind is taking every drop sideways. Lead the fire, not the smoke.' },
  { id: 'dawn', name: 'Dawn patrol', goal: 'rings', need: 4, pay: 330, brief: 'Four rings before the thermals wake up and start shoving.' },
  { id: 'twin-lakes', name: 'Twin lakes relay', goal: 'scoops', need: 5, pay: 460, brief: 'Alternate lakes. A half tank now beats a full tank late.' },
  { id: 'ember', name: 'Ember chase', goal: 'fires', need: 4, pay: 640, brief: 'Spot fires keep starting downwind. Stay light, stay quick.' },
  { id: 'runway', name: 'Runway foam pass', goal: 'rings', need: 2, pay: 390, brief: 'Foam the strip through two low rings, then land the heavy bird.' },
  { id: 'last-light', name: 'Last light', goal: 'fires', need: 3, pay: 700, brief: 'Three heads, one sunset, no second chances on the ledger.' },
];

export const FIREGROUNDS = [
  'Alder Flats', 'Bracken Hollow', 'Cinder Creek', 'Dunmore Ridge',
  'Elk Meadow', 'Foxglove Slope', 'Granite Bowl', 'Heron Marsh',
  'Ironwood Stand', 'Juniper Bench', 'Kettle Lake', 'Larch Terrace',
  'Mossback Hill', 'Nightjar Fen', 'Osprey Reach', 'Pumice Field',
  'Quarry Rim', 'Redtail Bluff', 'Siltwater Bend', 'Tamarack Shelf',
  'Umber Vale', 'Vetch Prairie', 'Willow Narrows', 'Yarrow Summit',
];

export const PARTS = [
  { id: 'engine', name: 'Engine', price: 180, effect: 'power' },
  { id: 'prop', name: 'Propeller', price: 90, effect: 'power' },
  { id: 'tank', name: 'Belly tank', price: 140, effect: 'tank' },
  { id: 'scoop', name: 'Scoop doors', price: 75, effect: 'scoop' },
  { id: 'wing-l', name: 'Left wing', price: 160, effect: 'wing' },
  { id: 'wing-r', name: 'Right wing', price: 160, effect: 'wing' },
  { id: 'aileron', name: 'Ailerons', price: 65, effect: 'roll' },
  { id: 'elevator', name: 'Elevator', price: 65, effect: 'pitch' },
  { id: 'rudder', name: 'Rudder', price: 55, effect: 'yaw' },
  { id: 'floats', name: 'Floats', price: 110, effect: 'scoop' },
  { id: 'fuel', name: 'Fuel line', price: 70, effect: 'fuel' },
  { id: 'radiator', name: 'Radiator', price: 85, effect: 'heat' },
  { id: 'radio', name: 'Radio', price: 45, effect: 'pay' },
  { id: 'skin', name: 'Fuselage skin', price: 95, effect: 'hull' },
];

export const SEVERITIES = [
  { id: 'scorched', name: 'scorched', factor: 0.92, repair: 0.35 },
  { id: 'cracked', name: 'cracked', factor: 0.78, repair: 0.7 },
  { id: 'failed', name: 'failed', factor: 0.55, repair: 1.25 },
];

export const COUNTS = {
  aircraft: AIRCRAFT.length,
  missions: MISSIONS.length,
  firegrounds: FIREGROUNDS.length,
  sorties: AIRCRAFT.length * MISSIONS.length * FIREGROUNDS.length,
  parts: PARTS.length,
  swaps: PARTS.length * AIRCRAFT.length,
  faults: PARTS.length * SEVERITIES.length,
};

// The one-line pitch, mechanism first; the counts follow it in the title.
export const PITCH =
  'Ember Scoop — skim the lake to fill your belly tank, climb heavy, ' +
  'drop on the fire line';

export const BANNER =
  `${COUNTS.sorties.toLocaleString('en-US')} SORTIES · ${COUNTS.missions} MISSION KINDS · ` +
  `${COUNTS.aircraft} AIRCRAFT · ${COUNTS.swaps} PART SWAPS · ${COUNTS.faults} FAULTS · ` +
  `${COUNTS.firegrounds} FIREGROUNDS`;

// The full sortie board: every aircraft x mission x fireground pairing,
// generated, with a deterministic weather seed per sortie.
export function sortieBoard() {
  const board = [];
  for (const craft of AIRCRAFT) {
    for (const mission of MISSIONS) {
      FIREGROUNDS.forEach((ground, gi) => {
        board.push({
          craft: craft.id, mission: mission.id, ground,
          seed: (craft.name.length * 131 + mission.name.length * 17 + gi * 977) % 100000,
          wind: ((gi * 37 + mission.pay) % 13) - 6,
        });
      });
    }
  }
  return board;
}
