// The flight model. One physical idea runs the whole game: the belly tank.
// Water is mass. A full tank raises the stall speed, widens the turn,
// steepens the dive and steadies the bird in gusts; an empty tank climbs
// and turns tight but gets shoved around. Scooping is a low skim that
// fills the tank and spikes the drag; dropping is instant lightness.

import { terrainHeight, lakeDepth } from './world.js';

export function makePlane(craft) {
  return {
    x: -2400, z: -600, alt: 520,
    heading: 0.85, pitch: 0.02, roll: 0,
    speed: 62, throttle: 0.72, vertical: 0,
    water: 0, fuel: 100, heat: 0.25,
    scooping: false, stalled: false, grounded: false, crashed: false,
    craft,
    damage: {}, // partId -> 0..1 wear, written by heat, hard skims and fire
  };
}

export function massFactor(plane) {
  return 1 + (plane.water / plane.craft.tank) * 0.85;
}

// Climb margin at full throttle, for the HUD's heavy-bird warning: when
// this goes negative the only way up is to drop water or dive for speed.
export function climbMargin(plane) {
  const mass = massFactor(plane);
  return plane.craft.power * 26 / mass - 0.0042 * plane.speed * plane.speed / mass - 4.5;
}

export function stallSpeed(plane) {
  return (30 / plane.craft.wing) * Math.sqrt(massFactor(plane));
}

function wear(plane, part, amount, events) {
  const before = plane.damage[part] || 0;
  plane.damage[part] = Math.min(1, before + amount);
  if (before < 0.34 && plane.damage[part] >= 0.34) events.push(`fault:${part}:scorched`);
  if (before < 0.67 && plane.damage[part] >= 0.67) events.push(`fault:${part}:cracked`);
  if (before < 1 && plane.damage[part] >= 1) events.push(`fault:${part}:failed`);
}

// input: { pitch:-1..1, roll:-1..1, throttleDelta, brake, drop }
export function stepFlight(plane, input, dt, wind, events) {
  const mass = massFactor(plane);
  const ground = terrainHeight(plane.x, plane.z);
  const agl = plane.alt - ground;

  // Throttle and engine heat: full power heavy is how radiators die.
  plane.throttle = clamp(plane.throttle + input.throttleDelta * dt * 0.55, 0, 1);
  const power = plane.craft.power * (1 - (plane.damage.engine || 0) * 0.45);
  plane.heat = clamp(
    plane.heat + dt * (plane.throttle * mass * 0.055 - 0.028 - plane.speed * 0.00035),
    0, 1.15,
  );
  if (plane.heat > 1) wear(plane, 'radiator', dt * 0.05, events);
  plane.fuel = Math.max(0, plane.fuel - dt * plane.throttle * 0.32);
  const thrust = plane.fuel > 0 ? plane.throttle * power * 26 : 0;

  // Scooping: low over water with the doors open. Drag spikes, the nose
  // wants to pitch down, and the tank fills at a rate the floats allow.
  const overWater = lakeDepth(plane.x, plane.z) > 0.08;
  plane.scooping = overWater && agl < 26 && plane.speed > 34 && plane.water < plane.craft.tank;
  let drag = 0.0042 * plane.speed * plane.speed * (1 + Math.abs(plane.roll) * 0.7);
  if (plane.scooping) {
    const rate = 520 * (1 - (plane.damage.scoop || 0) * 0.6);
    plane.water = Math.min(plane.craft.tank, plane.water + rate * dt);
    drag += 9.5;
    plane.pitch -= dt * 0.12;
    if (agl < 7) {
      wear(plane, 'floats', dt * 0.06, events);
      wear(plane, 'scoop', dt * 0.04, events);
    }
    if (plane.water >= plane.craft.tank) events.push('tank-full');
  }

  // Pitch and roll answer slower when heavy; aileron damage dulls roll.
  const authority = 1 / Math.sqrt(mass);
  plane.pitch = clamp(plane.pitch + input.pitch * dt * 0.85 * authority, -0.62, 0.55);
  const rollAuthority = authority * (1 - (plane.damage.aileron || 0) * 0.55);
  const targetRoll = input.roll * 1.05;
  plane.roll += (targetRoll - plane.roll) * Math.min(1, dt * 3.2 * rollAuthority + dt * 0.4);
  if (input.roll === 0) plane.roll *= Math.max(0, 1 - dt * 1.4);

  // Speed: thrust against drag and gravity along the flight path.
  const gravityAlongPath = -Math.sin(plane.pitch) * 9.8 * mass;
  plane.speed = clamp(plane.speed + (thrust / mass - drag / mass + gravityAlongPath) * dt, 8, 150);
  if (input.brake) plane.speed = Math.max(24, plane.speed - dt * 16);

  // Stall: below the (mass-dependent) stall speed the wing lets go.
  plane.stalled = plane.speed < stallSpeed(plane);
  const lift = plane.stalled ? 0.35 : 1;

  // Turn rate from bank; heavy birds carve wide, light birds snap round.
  const turn = Math.tan(clamp(plane.roll, -1.1, 1.1)) * 9.8 / Math.max(26, plane.speed) / mass;
  plane.heading += turn * dt * 2.1;

  // Vertical: pitch climbs, sink grows with mass and bank, gusts shove a
  // light bird and barely move a heavy one.
  const gust = Math.sin(performance.now() * 0.0011 + plane.x * 0.002) * wind * 0.55 / mass;
  const sink = (2.2 + (mass - 1) * 6.5 + Math.abs(plane.roll) * 3.4) / plane.craft.wing;
  plane.vertical = Math.sin(plane.pitch) * plane.speed * lift - sink + gust;
  plane.alt += plane.vertical * dt;

  // Forward motion, wind drift.
  plane.x += (Math.sin(plane.heading) * plane.speed + wind * 1.6) * dt;
  plane.z += Math.cos(plane.heading) * plane.speed * dt;
  plane.x = clamp(plane.x, -7000, 7000);
  plane.z = clamp(plane.z, -7000, 7000);

  // Ground contact: a gentle arrival on the runway is a landing; anything
  // else at speed is a crash that writes the damage ledger for you.
  if (plane.alt <= ground + 2) {
    plane.alt = ground + 2;
    const gentle = plane.vertical > -6 && Math.abs(plane.roll) < 0.35;
    if (gentle && plane.speed < 58) {
      plane.grounded = true;
      plane.speed = Math.max(0, plane.speed - dt * 14);
      plane.vertical = 0;
    } else if (!plane.crashed) {
      plane.crashed = true;
      wear(plane, 'skin', 0.8, events);
      wear(plane, 'wing-l', 0.6, events);
      wear(plane, 'floats', 0.7, events);
      events.push('crashed');
    }
  } else {
    plane.grounded = false;
  }
  return plane;
}

// Where a drop released now would land: ballistic, with wind drift. The
// HUD draws the target ring here, so leading the fire is a skill, not luck.
export function dropImpact(plane, wind) {
  let x = plane.x;
  let z = plane.z;
  let alt = plane.alt;
  let vx = Math.sin(plane.heading) * plane.speed;
  let vz = Math.cos(plane.heading) * plane.speed;
  let vy = plane.vertical;
  for (let t = 0; t < 14; t += 0.1) {
    vy -= 9.8 * 0.1;
    vx += (wind * 1.6 - vx) * 0.012;
    x += vx * 0.1;
    z += vz * 0.1;
    alt += vy * 0.1;
    if (alt <= terrainHeight(x, z)) break;
  }
  return { x, z };
}

export function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}
