// Ember Scoop — main loop. Hangar, sortie, radio cards, settlement, next
// sortie from the 1,728-board. The tank is the game: skim to fill, climb
// heavy, drop on the fire line, come home light and read the ledger.

import { AIRCRAFT, MISSIONS, FIREGROUNDS, sortieBoard } from './config.js';
import { makePlane, stepFlight, dropImpact } from './flight.js';
import { makeFires, makeRings, stepFires, scatterProps, terrainHeight } from './world.js';
import {
  makeCamera, drawSky, drawTerrain, drawProps, drawFiresAndRings,
  drawDropRing, drawParticles, drawAircraft,
} from './render.js';
import { drawHud } from './hud.js';
import { makeCards, settleSortie } from './cards.js';
import { makeInput } from './input.js';
import { makeAudio } from './audio.js';
import { shotState } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const status = document.getElementById('status');
const props = scatterProps();
const board = sortieBoard();
const audio = makeAudio();

let W = 1280;
let H = 800;
function resize() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  W = window.innerWidth;
  H = window.innerHeight;
  canvas.width = Math.round(W * dpr);
  canvas.height = Math.round(H * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
window.addEventListener('resize', resize);
resize();

const params = new URLSearchParams(location.search);
const shot = params.get('shot');

let sortieIndex = Math.floor(Math.random() * board.length);
let state = null;
state = newSortie(1, true);
if (shot) state = shotState(shot);

function newSortie(craftIndex, hangar) {
  const entry = board[sortieIndex % board.length];
  const mission = MISSIONS.find((m) => m.id === entry.mission) || MISSIONS[0];
  const craft = AIRCRAFT[craftIndex];
  const fireCount = mission.goal === 'fires' ? mission.need + 1 : 3;
  return {
    screen: hangar ? 'hangar' : 'flying',
    craftIndex,
    fleet: AIRCRAFT,
    plane: makePlane(craft),
    mission,
    ground: entry.ground,
    wind: entry.wind,
    fires: makeFires(entry.seed, fireCount, entry.wind),
    rings: makeRings(entry.seed, mission.goal === 'rings' ? mission.need : 3),
    clock: 300,
    progress: 0,
    firesOut: 0,
    scoops: 0,
    ringsTaken: 0,
    bank: state?.bank ?? 1240,
    foam: false,
    gamble: 0,
    gambleWon: 0,
    gambleLost: 0,
    cards: null,
    cardClock: 0,
    cardFocus: 0,
    cardsOffered: false,
    ledger: null,
    message: '',
    messageUntil: 0,
    cameraMode: 'chase',
    particles: [],
    drops: [],
    paused: false,
    wasFull: false,
  };
}

function say(text, seconds = 3) {
  state.message = text;
  state.messageUntil = performance.now() / 1000 + seconds;
  status.textContent = text;
}

function dropTank() {
  const { plane } = state;
  if (state.screen !== 'flying' || state.cards || state.ledger) return;
  if (plane.water < 40) {
    say('TANK DRY — SKIM THE LAKE FIRST');
    return;
  }
  const amount = plane.water;
  plane.water = 0;
  state.drops.push({
    x: plane.x, z: plane.z, alt: plane.alt,
    vx: Math.sin(plane.heading) * plane.speed,
    vz: Math.cos(plane.heading) * plane.speed,
    vy: plane.vertical, amount, foam: state.foam,
  });
  state.foam = false;
  audio.drop();
  say(`AWAY — ${Math.round(amount)} LITRES, LIGHT AGAIN`);
}

function landDrop(drop) {
  const reach = 150 + drop.amount * 0.09 + (drop.foam ? 70 : 0);
  let killed = 0;
  for (const fire of state.fires) {
    if (fire.out) continue;
    const dist = Math.hypot(fire.x - drop.x, fire.z - drop.z);
    if (dist < reach + fire.radius * 0.5) {
      const power = drop.amount / (dist + 120) * (drop.foam ? 1.5 : 1);
      fire.intensity -= power;
      if (fire.intensity <= 0.12) {
        fire.out = true;
        killed++;
        state.firesOut++;
      }
    }
  }
  for (let i = 0; i < 70; i++) {
    state.particles.push({
      x: drop.x + (Math.random() - 0.5) * reach * 1.6,
      z: drop.z + (Math.random() - 0.5) * reach * 1.6,
      alt: terrainHeight(drop.x, drop.z) + Math.random() * 46,
      size: 12 + Math.random() * 22,
      life: 1,
      color: drop.foam ? '#ffffff' : '#bfe8ff',
    });
  }
  audio.splash();
  if (state.gamble) {
    if (killed > 0) {
      state.gambleWon = state.gamble;
      say('ONE-DROP KILL — THE CREW PAYS THE POT');
    } else {
      state.gambleLost = state.gamble;
      say('THE CREW KEEPS YOUR STAKE');
    }
    state.gamble = 0;
  } else if (killed > 0) {
    say(`FIRE HEAD OUT — ${state.firesOut} DOWN`);
  } else {
    say('DROP SPENT — LEAD THE FIRE, NOT THE SMOKE');
  }
  updateProgress();
}

function updateProgress() {
  const { mission } = state;
  state.progress =
    mission.goal === 'fires' ? state.firesOut :
    mission.goal === 'scoops' ? state.scoops :
    state.ringsTaken;
  if (state.progress >= mission.need && !state.ledger) finishSortie('won');
}

function finishSortie(outcome) {
  state.ledger = settleSortie(state, outcome);
  const total = state.ledger.lines.reduce((sum, line) => sum + line.amount, 0);
  state.bank += total;
  state.cards = null;
  if (outcome === 'won') audio.win();
  say(outcome === 'won' ? 'CONTRACT KEPT' : 'CONTRACT LOST', 4);
}

function pickCard(index) {
  if (!state.cards || !state.cards[index]) return;
  const card = state.cards[index];
  const price = Math.max(0, Math.round(card.price - state.cardClock * card.decay));
  state.bank -= price;
  card.apply(state);
  state.cards = null;
  say(`${card.title.toUpperCase()} — $${price} SETTLED`);
}

const input = makeInput(canvas, {
  onDrop: () => { audio.start(); dropTank(); },
  onGesture: () => audio.start(),
  onCamera: () => {
    state.cameraMode = state.cameraMode === 'chase' ? 'cockpit' : 'chase';
    say(state.cameraMode === 'chase' ? 'CHASE VIEW' : 'COCKPIT VIEW');
  },
  onPause: () => { state.paused = !state.paused; },
  onRestart: () => {
    if (state.screen === 'flying') {
      state = newSortie(state.craftIndex, false);
      say('SORTIE RESTARTED FROM THE STRIP');
    }
  },
  onThrottleWheel: (delta) => {
    state.plane.throttle = Math.max(0, Math.min(1, state.plane.throttle + delta));
  },
  onDigit: (digit) => {
    audio.start();
    if (state.screen === 'hangar' && digit <= AIRCRAFT.length) {
      state = newSortie(digit - 1, true);
    } else if (state.cards) {
      pickCard(digit - 1);
    }
  },
  onConfirm: () => {
    audio.start();
    if (state.screen === 'hangar') {
      const craftIndex = state.craftIndex;
      state = newSortie(craftIndex, false);
      say(`${state.mission.name.toUpperCase()} — ${state.mission.brief}`, 5);
    } else if (state.ledger) {
      sortieIndex += 37;
      state = newSortie(state.craftIndex, true);
    }
  },
});

let last = performance.now() / 1000;
function frame() {
  const now = performance.now() / 1000;
  const dt = Math.min(0.05, now - last);
  last = now;
  if (!state.paused && !shot) step(dt, now);
  draw(now);
  requestAnimationFrame(frame);
}

function step(dt, now) {
  if (state.message && now > state.messageUntil) state.message = '';
  if (state.screen !== 'flying' || state.ledger) return;
  const events = [];
  if (state.cards) {
    state.cardClock += dt;
    if (state.cardClock > 45) {
      state.cards = null;
      say('THE OFFERS LAPSED — PRICES WAIT FOR NOBODY');
    }
    // The valley does not pause for radio calls; the bird flies on.
    stepFlight(state.plane, { pitch: 0, roll: 0, throttleDelta: 0, brake: false }, dt, state.wind, events);
  } else {
    stepFlight(state.plane, input.poll(), dt, state.wind, events);
  }
  for (const event of events) {
    if (event === 'tank-full' && !state.wasFull) {
      state.scoops++;
      state.wasFull = true;
      say('TANK FULL — HEAVY BIRD, CLIMB EARLY');
      updateProgress();
    }
    if (event.startsWith('fault:')) {
      audio.fault();
      const [, part, severity] = event.split(':');
      say(`FAULT — ${part.toUpperCase()} ${severity.toUpperCase()}`);
    }
    if (event === 'crashed') finishSortie('lost');
  }
  if (state.plane.water < state.plane.craft.tank * 0.4) state.wasFull = false;
  stepFires(state.fires, dt, state.wind);
  state.clock -= dt;
  if (state.clock <= 0 && !state.ledger) finishSortie('lost');

  // Rings: threading one counts when the bird passes through its disc.
  for (const ring of state.rings) {
    if (ring.taken) continue;
    const dist = Math.hypot(ring.x - state.plane.x, ring.z - state.plane.z);
    if (dist < ring.radius && Math.abs(ring.alt - state.plane.alt) < 90) {
      ring.taken = true;
      state.ringsTaken++;
      say(`RING THREADED — ${state.ringsTaken} OF ${state.mission.need}`);
      updateProgress();
    }
  }

  // Falling drops.
  for (const drop of state.drops) {
    drop.vy -= 9.8 * dt;
    drop.x += drop.vx * dt;
    drop.z += drop.vz * dt;
    drop.alt += drop.vy * dt;
    state.particles.push({
      x: drop.x + (Math.random() - 0.5) * 26,
      z: drop.z + (Math.random() - 0.5) * 26,
      alt: drop.alt, size: 16 + Math.random() * 14, life: 0.9,
      color: drop.foam ? '#ffffff' : '#9fdcff',
    });
    if (drop.alt <= terrainHeight(drop.x, drop.z) + 2) {
      drop.done = true;
      landDrop(drop);
    }
  }
  state.drops = state.drops.filter((drop) => !drop.done);

  // Scoop spray and particle decay.
  if (state.plane.scooping) {
    for (let i = 0; i < 4; i++) {
      state.particles.push({
        x: state.plane.x - Math.sin(state.plane.heading) * 30 + (Math.random() - 0.5) * 30,
        z: state.plane.z - Math.cos(state.plane.heading) * 30 + (Math.random() - 0.5) * 30,
        alt: state.plane.alt - 6 + Math.random() * 16,
        size: 9 + Math.random() * 12, life: 0.8, color: '#dff4ff',
      });
    }
  }
  for (const pt of state.particles) {
    pt.life -= dt * 0.55;
    pt.alt += dt * 7;
  }
  state.particles = state.particles.filter((pt) => pt.life > 0);

  // One radio call per sortie, halfway through the work.
  if (!state.cardsOffered && state.progress >= Math.ceil(state.mission.need / 2) && !state.ledger) {
    state.cardsOffered = true;
    state.cards = makeCards(state);
    state.cardClock = 0;
    audio.card();
    say('RADIO FROM THE STRIP — THREE OFFERS, PRICES FALLING');
  }
  audio.update(state.plane);
  void dropImpact;
}

function draw(now) {
  const time = shot ? 12.5 : now;
  const cam = makeCamera(state.plane, state.cameraMode);
  drawSky(ctx, W, H, cam, time);
  drawTerrain(ctx, W, H, cam, time);
  drawProps(ctx, W, H, cam, props);
  drawFiresAndRings(ctx, W, H, cam, state.fires, state.rings, time);
  drawDropRing(ctx, W, H, cam, state.plane, state.wind);
  drawParticles(ctx, W, H, cam, state.particles);
  if (state.cameraMode === 'chase' || state.screen === 'hangar') {
    drawAircraft(ctx, W, H, state.plane, time);
  } else {
    drawCockpitFrame();
  }
  drawHud(ctx, W, H, state);
}

function drawCockpitFrame() {
  ctx.fillStyle = 'rgba(18,28,36,0.92)';
  ctx.beginPath();
  ctx.moveTo(0, H);
  ctx.lineTo(0, H * 0.78);
  ctx.quadraticCurveTo(W / 2, H * 0.66, W, H * 0.78);
  ctx.lineTo(W, H);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#7dffb0';
  ctx.font = '700 15px ui-monospace, monospace';
  ctx.textAlign = 'center';
  ctx.fillText(
    `TANK ${Math.round(state.plane.water)}L · HEAT ${Math.round(state.plane.heat * 100)}% · FUEL ${Math.round(state.plane.fuel)}%`,
    W / 2, H * 0.86,
  );
}

status.textContent = 'Ember Scoop: skim the lake to fill your belly tank, climb heavy, drop on the fire line.';
requestAnimationFrame(frame);
