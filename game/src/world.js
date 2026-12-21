// The valley: analytic terrain, two lakes to skim, a runway, fire heads
// that grow and walk downwind, and survey rings. Everything is a function
// of position, so the world is the same for every pilot and every shot.

export const LAKE = { x: -900, z: 1400, rx: 1500, rz: 900, name: 'Kettle Lake' };
export const LAKE2 = { x: 2600, z: -1800, rx: 1100, rz: 750, name: 'Heron Marsh' };
export const RUNWAY = { x: 300, z: -2600, heading: 0.35, length: 1700, width: 90 };

function ridge(x, z) {
  return (
    Math.sin(x * 0.00042 + 1.7) * Math.cos(z * 0.00037 - 0.6) * 260 +
    Math.sin((x + z) * 0.0009) * 90 +
    Math.cos(Math.hypot(x - 3400, z - 2600) * 0.00055) * 190
  );
}

export function lakeDepth(x, z) {
  for (const lake of [LAKE, LAKE2]) {
    const d = ((x - lake.x) / lake.rx) ** 2 + ((z - lake.z) / lake.rz) ** 2;
    if (d < 1) return 1 - d;
  }
  return 0;
}

export function onRunway(x, z) {
  const dx = x - RUNWAY.x;
  const dz = z - RUNWAY.z;
  const along = dx * Math.sin(RUNWAY.heading) + dz * Math.cos(RUNWAY.heading);
  const across = dx * Math.cos(RUNWAY.heading) - dz * Math.sin(RUNWAY.heading);
  return Math.abs(along) < RUNWAY.length / 2 && Math.abs(across) < RUNWAY.width / 2;
}

// Terrain height in metres. Lakes sit in carved bowls at height 0; the
// runway is graded flat; ridges rise to about 620 m at the valley rim.
export function terrainHeight(x, z) {
  const depth = lakeDepth(x, z);
  if (depth > 0) return -6 * depth;
  let h = 120 + ridge(x, z);
  const rim = Math.max(0, (Math.hypot(x, z) - 5600) / 3200);
  h += rim * rim * 620;
  // Carve a shore shelf around each lake so the skim run has a lip to clear.
  for (const lake of [LAKE, LAKE2]) {
    const d = Math.hypot((x - lake.x) / (lake.rx * 1.35), (z - lake.z) / (lake.rz * 1.35));
    if (d < 1) h = Math.min(h, 14 + d * d * 160);
  }
  if (onRunway(x, z)) return 96;
  const rd = Math.hypot(x - RUNWAY.x, z - RUNWAY.z);
  if (rd < 1500) h = Math.min(h, 96 + (rd / 1500) ** 2 * 240);
  return Math.max(2, h);
}

// Burn scar: ground near a fire head reads scorched, so a drowned head
// leaves a visible mark the next pass can navigate by.
export function nearFire(x, z, fires) {
  return fires.some((fire) => Math.hypot(fire.x - x, fire.z - z) < fire.radius * 1.5);
}

export function surfaceKind(x, z) {
  if (lakeDepth(x, z) > 0.02) return 'water';
  if (onRunway(x, z)) return 'runway';
  const h = terrainHeight(x, z);
  if (h > 430) return 'rock';
  if (h > 300) return 'pine';
  if (h < 40) return 'shore';
  return 'grass';
}

// A fire head: position, intensity 0..1, radius. Fires grow slowly, walk
// downwind, and die when a drop lands close enough with enough water.
export function makeFires(seed, count, wind) {
  const fires = [];
  let s = seed * 7919 + 13;
  const rnd = () => {
    s = (s * 1103515245 + 12345) % 2147483648;
    return s / 2147483648;
  };
  const spots = [
    [1500, 1900], [2100, 900], [900, 300], [2800, 2100],
    [400, 2100], [1900, -300], [3200, 600], [700, 1300],
  ];
  for (let i = 0; i < count; i++) {
    const [bx, bz] = spots[(seed + i * 3) % spots.length];
    fires.push({
      x: bx + (rnd() - 0.5) * 500,
      z: bz + (rnd() - 0.5) * 500,
      intensity: 0.55 + rnd() * 0.45,
      radius: 130 + rnd() * 90,
      out: false,
      smoke: rnd() * 100,
    });
  }
  return fires;
}

export function stepFires(fires, dt, wind) {
  for (const fire of fires) {
    if (fire.out) continue;
    fire.intensity = Math.min(1, fire.intensity + dt * 0.004);
    fire.x += wind * dt * 2.2;
    fire.z += dt * 1.1;
    fire.smoke += dt;
  }
}

// Survey / cargo rings strung along a valley circuit.
export function makeRings(seed, count) {
  const rings = [];
  for (let i = 0; i < count; i++) {
    const a = seed * 0.7 + i * 1.35;
    rings.push({
      x: Math.sin(a) * 2100 + 600,
      z: Math.cos(a * 0.8) * 1900 + 500,
      alt: 420 + (i % 3) * 130,
      radius: 120,
      taken: false,
    });
  }
  return rings;
}

// Deterministic scatter: pines, houses and shore rocks the renderer draws
// as billboards so the terrain reads as a place, not a heightmap demo.
export function scatterProps() {
  const props = [];
  let s = 424243;
  const rnd = () => {
    s = (s * 1103515245 + 12345) % 2147483648;
    return s / 2147483648;
  };
  for (let i = 0; i < 900; i++) {
    const x = (rnd() - 0.5) * 12000;
    const z = (rnd() - 0.5) * 12000;
    const kind = surfaceKind(x, z);
    if (kind === 'pine' || kind === 'grass') {
      props.push({ x, z, kind: 'pine', size: 26 + rnd() * 30, tone: rnd() });
    }
  }
  const village = [[1750, 1550], [1900, 1420], [1620, 1380], [2050, 1600], [1800, 1700]];
  for (const [x, z] of village) props.push({ x, z, kind: 'house', size: 34, tone: rnd() });
  props.push({ x: RUNWAY.x - 260, z: RUNWAY.z + 200, kind: 'hangar', size: 90, tone: 0.4 });
  props.push({ x: RUNWAY.x + 300, z: RUNWAY.z - 300, kind: 'tower', size: 70, tone: 0.6 });
  return props;
}
