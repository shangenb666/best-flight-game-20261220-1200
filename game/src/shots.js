// Deterministic screenshot states (?shot=cover|scoop|cards|ledger). Each
// one poses the real game — same renderer, same HUD — at a moment that
// shows the mechanism: heavy climb toward a fire, the lake skim itself,
// the decision cards, and the settlement ledger.

import { AIRCRAFT, MISSIONS, FIREGROUNDS } from './config.js';
import { makePlane } from './flight.js';
import { makeFires, makeRings } from './world.js';
import { makeCards, settleSortie } from './cards.js';

export function shotState(name) {
  const base = {
    screen: 'flying',
    craftIndex: 1,
    fleet: AIRCRAFT,
    mission: MISSIONS[0],
    ground: FIREGROUNDS[10],
    wind: 4,
    clock: 214,
    progress: 1,
    firesOut: 1,
    scoops: 2,
    ringsTaken: 0,
    bank: 1240,
    foam: false,
    gamble: 0,
    gambleWon: 0,
    gambleLost: 0,
    cards: null,
    cardClock: 0,
    cardFocus: 0,
    ledger: null,
    message: '',
    messageUntil: 0,
    cameraMode: 'chase',
    particles: [],
    paused: true,
    shot: name,
  };

  if (name === 'cover') {
    // Heavy climb out of Kettle Lake toward the fire line, tank near full,
    // drop ring ahead, one head already out, smoke leaning downwind.
    const plane = makePlane(AIRCRAFT[1]); // Mule M-7
    Object.assign(plane, {
      x: 520, z: 1260, alt: 520, heading: 0.62, pitch: 0.14, roll: -0.34,
      speed: 64, throttle: 0.88, water: 2050, fuel: 78, heat: 0.55, vertical: 9,
    });
    plane.damage = { radiator: 0.42, floats: 0.28 };
    const fires = makeFires(7, 4, 4);
    fires[0] = { x: 1500, z: 1900, intensity: 0.95, radius: 190, out: false, smoke: 3 };
    fires[1] = { x: 2100, z: 1500, intensity: 0.8, radius: 150, out: false, smoke: 8 };
    fires[2] = { x: 950, z: 1750, intensity: 0, radius: 140, out: true, smoke: 0 };
    fires[3] = { x: 2600, z: 2100, intensity: 0.65, radius: 130, out: false, smoke: 5 };
    return { ...base, plane, fires, rings: makeRings(3, 3), message: 'HEAVY — CLIMB EARLY, LINE UP THE FIRE HEAD' };
  }

  if (name === 'scoop') {
    // The skim itself: low over Kettle Lake, doors open, spray flying,
    // tank filling, stall speed climbing with every litre.
    const plane = makePlane(AIRCRAFT[3]); // Heron H-4
    Object.assign(plane, {
      x: -1150, z: 1050, alt: 17, heading: 0.5, pitch: 0.03, roll: 0.1,
      speed: 58, throttle: 0.94, water: 940, fuel: 86, heat: 0.48, scooping: true,
    });
    plane.damage = { scoop: 0.38 };
    const fires = makeFires(11, 3, 4);
    fires[0] = { x: 1500, z: 1900, intensity: 0.9, radius: 180, out: false, smoke: 4 };
    const particles = [];
    for (let i = 0; i < 90; i++) {
      particles.push({
        x: plane.x - Math.sin(plane.heading) * i * 3.4 + Math.sin(i * 2.7) * 14,
        z: plane.z - Math.cos(plane.heading) * i * 3.4 + Math.cos(i * 1.9) * 14,
        alt: 4 + (i % 11) * 3.2,
        size: 10 + (i % 5) * 4,
        life: 1 - i / 110,
        color: '#dff4ff',
      });
    }
    return {
      ...base, plane, fires, rings: makeRings(5, 2), particles,
      mission: MISSIONS[2], progress: 2, message: '',
    };
  }

  if (name === 'cards') {
    // Mid-sortie radio: three offers over the live valley, prices falling.
    const plane = makePlane(AIRCRAFT[0]); // Kestrel K-2
    Object.assign(plane, {
      x: 500, z: 600, alt: 560, heading: 0.7, pitch: 0.05, roll: 0.22,
      speed: 66, throttle: 0.8, water: 620, fuel: 54, heat: 0.71,
    });
    plane.damage = { engine: 0.72, radiator: 0.45, 'wing-l': 0.36 };
    const state = {
      ...base, plane, fires: makeFires(7, 4, 4), rings: makeRings(3, 3),
      mission: MISSIONS[6], progress: 2, firesOut: 2,
    };
    state.fires[0] = { x: 1500, z: 1900, intensity: 0.9, radius: 180, out: false, smoke: 2 };
    state.cards = makeCards(state);
    state.cardClock = 9;
    state.cardFocus = 0;
    return state;
  }

  // ledger: the settlement after a kept contract, damage and all.
  const plane = makePlane(AIRCRAFT[4]); // Anvil A-9
  Object.assign(plane, {
    x: 300, z: -1500, alt: 380, heading: 0.35, pitch: 0.02, roll: -0.12,
    speed: 59, throttle: 0.62, water: 0, fuel: 41, heat: 0.6,
  });
  plane.damage = { engine: 0.74, floats: 0.52, tank: 0.38, aileron: 0.21 };
  const state = {
    ...base, plane, fires: makeFires(7, 3, 4), rings: makeRings(3, 2),
    mission: MISSIONS[0], progress: 3, firesOut: 3, scoops: 4, gambleWon: 147,
  };
  state.fires.forEach((fire) => { fire.out = true; });
  state.ledger = settleSortie(state, 'won');
  return state;
}
