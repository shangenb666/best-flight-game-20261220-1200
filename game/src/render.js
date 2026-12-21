// Rendering: a painter's-algorithm valley. Camera-space grid polygons for
// the terrain, billboard pines and houses, smoke columns, fire heads, the
// drop ring, and a chase-view aircraft drawn part by part so tank, floats
// and damage are visible on the bird itself.

import { terrainHeight, surfaceKind, LAKE, RUNWAY } from './world.js';
import { dropImpact, clamp } from './flight.js';

const SURFACE = {
  water: ['#2e6f8e', '#3d87a8'],
  scorched: ['#4c4038', '#40362f'],
  shore: ['#c9b183', '#b89c6e'],
  grass: ['#6d8f4e', '#5d7f42'],
  pine: ['#43663c', '#385434'],
  rock: ['#8a7f74', '#776c61'],
  runway: ['#4a4d52', '#42454a'],
};

export function makeCamera(plane, mode) {
  const back = mode === 'cockpit' ? 0 : 46;
  return {
    x: plane.x - Math.sin(plane.heading) * back,
    z: plane.z - Math.cos(plane.heading) * back,
    alt: plane.alt + (mode === 'cockpit' ? 3 : 15),
    heading: plane.heading,
    pitch: plane.pitch * 0.55 - 0.06,
    roll: plane.roll * 0.45,
  };
}

// Project a world point. Returns null behind the camera.
export function project(cam, x, z, alt, w, h) {
  const dx = x - cam.x;
  const dz = z - cam.z;
  const sin = Math.sin(cam.heading);
  const cos = Math.cos(cam.heading);
  const forward = dx * sin + dz * cos;
  const right = dx * cos - dz * sin;
  if (forward < 12) return null;
  const f = h * 1.05;
  const horizon = h * 0.42 + cam.pitch * h * 0.55;
  const sx = w / 2 + (right / forward) * f;
  const sy = horizon - ((alt - cam.alt) / forward) * f;
  // Roll the whole frame a little with the bank.
  const cx = w / 2;
  const cy = h / 2;
  const r = -cam.roll * 0.35;
  return {
    x: cx + (sx - cx) * Math.cos(r) - (sy - cy) * Math.sin(r),
    y: cy + (sx - cx) * Math.sin(r) + (sy - cy) * Math.cos(r),
    depth: forward,
    scale: f / forward,
  };
}

export function drawSky(ctx, w, h, cam, time) {
  const grad = ctx.createLinearGradient(0, 0, 0, h * 0.62);
  grad.addColorStop(0, '#7fb2d9');
  grad.addColorStop(0.55, '#c4dcea');
  grad.addColorStop(1, '#f4dfba');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);
  // Sun with a warm halo, fixed in the west.
  const sun = project(cam, cam.x - 9000, cam.z + 3500, 2600, w, h);
  if (sun) {
    const halo = ctx.createRadialGradient(sun.x, sun.y, 4, sun.x, sun.y, 190);
    halo.addColorStop(0, 'rgba(255,244,200,0.95)');
    halo.addColorStop(1, 'rgba(255,244,200,0)');
    ctx.fillStyle = halo;
    ctx.fillRect(sun.x - 200, sun.y - 200, 400, 400);
    ctx.fillStyle = '#fff6d8';
    ctx.beginPath();
    ctx.arc(sun.x, sun.y, 30, 0, Math.PI * 2);
    ctx.fill();
  }
  // Cloud puffs drifting on the wind, seeded so shots are stable.
  ctx.fillStyle = 'rgba(255,255,255,0.82)';
  for (let i = 0; i < 26; i++) {
    const cx = ((i * 1733 + time * 14) % 15000) - 7500;
    const cz = ((i * 2917) % 13000) - 6500;
    const p = project(cam, cx, cz, 1150 + (i % 5) * 90, w, h);
    if (!p || p.x < -220 || p.x > w + 220) continue;
    const s = clamp(p.scale * 260, 14, 130);
    for (const [ox, oy, r] of [[0, 0, 1], [-0.8, 0.18, 0.7], [0.85, 0.15, 0.75], [0.2, -0.3, 0.65]]) {
      ctx.beginPath();
      ctx.ellipse(p.x + ox * s, p.y + oy * s * 0.4, s * r, s * r * 0.36, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // Far rim mountains, two parallax silhouettes.
  for (const [dist, tone, lift] of [[9500, '#a8bfd2', 620], [7600, '#87a3ba', 440]]) {
    ctx.fillStyle = tone;
    ctx.beginPath();
    ctx.moveTo(0, h);
    for (let sx = 0; sx <= w; sx += 24) {
      const a = cam.heading + (sx / w - 0.5) * 1.9;
      const peak = lift * (0.55 + 0.45 * Math.abs(Math.sin(a * 7.3 + dist))) +
        180 * Math.sin(a * 23 + dist);
      const p = project(cam, cam.x + Math.sin(a) * dist, cam.z + Math.cos(a) * dist, peak, w, h);
      ctx.lineTo(sx, p ? p.y : h * 0.4);
    }
    ctx.lineTo(w, h);
    ctx.closePath();
    ctx.fill();
  }
}

export function drawTerrain(ctx, w, h, cam, time) {
  const rows = [];
  for (let i = 0; i < 27; i++) rows.push(55 * Math.pow(1.175, i));
  const cols = [];
  for (let i = -14; i <= 14; i++) cols.push(i / 14);
  const sin = Math.sin(cam.heading);
  const cos = Math.cos(cam.heading);
  const grid = rows.map((depth) =>
    cols.map((c) => {
      const right = c * depth * 1.25;
      const x = cam.x + sin * depth + cos * right;
      const z = cam.z + cos * depth - sin * right;
      const alt = terrainHeight(x, z);
      return { x, z, alt, p: project(cam, x, z, alt, w, h) };
    }),
  );
  for (let r = rows.length - 2; r >= 0; r--) {
    for (let c = 0; c < cols.length - 1; c++) {
      const a = grid[r][c];
      const b = grid[r][c + 1];
      const d = grid[r + 1][c + 1];
      const e = grid[r + 1][c];
      if (!a.p || !b.p || !d.p || !e.p) continue;
      const mx = (a.x + d.x) / 2;
      const mz = (a.z + d.z) / 2;
      const kind = surfaceKind(mx, mz);
      const checker = (Math.floor(mx / 420) + Math.floor(mz / 420)) % 2 === 0;
      ctx.fillStyle = SURFACE[kind][checker ? 0 : 1];
      if (kind === 'water') {
        const sparkle = 0.5 + 0.5 * Math.sin(time * 2.2 + mx * 0.02 + mz * 0.013);
        ctx.fillStyle = sparkle > 0.82 ? '#7fc4dd' : SURFACE.water[checker ? 0 : 1];
      }
      ctx.beginPath();
      ctx.moveTo(a.p.x, a.p.y);
      ctx.lineTo(b.p.x, b.p.y);
      ctx.lineTo(d.p.x, d.p.y);
      ctx.lineTo(e.p.x, e.p.y);
      ctx.closePath();
      ctx.fill();
    }
  }
  drawRunwayMarkings(ctx, w, h, cam);
}

function drawRunwayMarkings(ctx, w, h, cam) {
  const sin = Math.sin(RUNWAY.heading);
  const cos = Math.cos(RUNWAY.heading);
  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  for (let i = -7; i <= 7; i++) {
    const along = i * 110;
    const a = project(cam, RUNWAY.x + sin * along, RUNWAY.z + cos * along, 97, w, h);
    const b = project(cam, RUNWAY.x + sin * (along + 55), RUNWAY.z + cos * (along + 55), 97, w, h);
    if (!a || !b) continue;
    ctx.lineWidth = clamp(a.scale * 5, 1, 7);
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
  }
  const label = project(cam, RUNWAY.x, RUNWAY.z, 130, w, h);
  if (label && label.depth < 5200) {
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    ctx.font = `700 ${clamp(label.scale * 26, 9, 22)}px system-ui`;
    ctx.textAlign = 'center';
    ctx.fillText('EMBER STRIP', label.x, label.y);
  }
  const lakeLabel = project(cam, LAKE.x, LAKE.z, 110, w, h);
  if (lakeLabel && lakeLabel.depth < 5200) {
    ctx.fillStyle = 'rgba(235,248,255,0.92)';
    ctx.font = `700 ${clamp(lakeLabel.scale * 30, 9, 24)}px system-ui`;
    ctx.textAlign = 'center';
    ctx.fillText('KETTLE LAKE — SKIM TO FILL', lakeLabel.x, lakeLabel.y);
  }
}

export function drawProps(ctx, w, h, cam, props) {
  const visible = [];
  for (const prop of props) {
    const alt = terrainHeight(prop.x, prop.z);
    const p = project(cam, prop.x, prop.z, alt, w, h);
    if (p && p.depth < 4600 && p.x > -80 && p.x < w + 80) visible.push({ prop, p, alt });
  }
  visible.sort((a, b) => b.p.depth - a.p.depth);
  for (const { prop, p } of visible) {
    const s = prop.size * p.scale;
    if (s < 2.2) continue;
    if (prop.kind === 'pine') {
      ctx.fillStyle = '#5a4230';
      ctx.fillRect(p.x - s * 0.05, p.y - s * 0.3, s * 0.1, s * 0.3);
      ctx.fillStyle = prop.tone > 0.5 ? '#2f5636' : '#3a6a40';
      for (let tier = 0; tier < 3; tier++) {
        const tw = s * (0.62 - tier * 0.15);
        const ty = p.y - s * (0.28 + tier * 0.3);
        ctx.beginPath();
        ctx.moveTo(p.x - tw / 2, ty);
        ctx.lineTo(p.x + tw / 2, ty);
        ctx.lineTo(p.x, ty - s * 0.42);
        ctx.closePath();
        ctx.fill();
      }
    } else if (prop.kind === 'house') {
      ctx.fillStyle = '#e6d7bd';
      ctx.fillRect(p.x - s * 0.5, p.y - s * 0.55, s, s * 0.55);
      ctx.fillStyle = '#9a4a32';
      ctx.beginPath();
      ctx.moveTo(p.x - s * 0.62, p.y - s * 0.55);
      ctx.lineTo(p.x + s * 0.62, p.y - s * 0.55);
      ctx.lineTo(p.x, p.y - s * 1.05);
      ctx.closePath();
      ctx.fill();
    } else if (prop.kind === 'hangar') {
      ctx.fillStyle = '#7d8894';
      ctx.beginPath();
      ctx.arc(p.x, p.y, s * 0.7, Math.PI, 0);
      ctx.lineTo(p.x + s * 0.7, p.y);
      ctx.lineTo(p.x - s * 0.7, p.y);
      ctx.fill();
      ctx.fillStyle = '#39424c';
      ctx.fillRect(p.x - s * 0.34, p.y - s * 0.42, s * 0.68, s * 0.42);
    } else if (prop.kind === 'tower') {
      ctx.fillStyle = '#cfd6dc';
      ctx.fillRect(p.x - s * 0.14, p.y - s, s * 0.28, s);
      ctx.fillStyle = '#2e4a5e';
      ctx.fillRect(p.x - s * 0.3, p.y - s * 1.22, s * 0.6, s * 0.26);
    }
  }
}

export function drawFiresAndRings(ctx, w, h, cam, fires, rings, time) {
  for (const ring of rings) {
    if (ring.taken) continue;
    const p = project(cam, ring.x, ring.z, ring.alt, w, h);
    if (!p) continue;
    const r = clamp(ring.radius * p.scale, 8, 190);
    ctx.strokeStyle = '#ffd34d';
    ctx.lineWidth = clamp(r * 0.07, 2, 9);
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, r, r * 0.92, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,211,77,0.16)';
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, r, r * 0.92, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  const sorted = [...fires].sort((a, b) => {
    const da = Math.hypot(a.x - cam.x, a.z - cam.z);
    const db = Math.hypot(b.x - cam.x, b.z - cam.z);
    return db - da;
  });
  for (const fire of sorted) {
    const base = terrainHeight(fire.x, fire.z);
    const p = project(cam, fire.x, fire.z, base, w, h);
    if (!p) continue;
    const s = fire.radius * p.scale;
    if (!fire.out) {
      // Smoke column leaning downwind.
      for (let i = 0; i < 7; i++) {
        const sp = project(cam, fire.x + i * 46, fire.z + i * 12, base + 90 + i * 95, w, h);
        if (!sp) continue;
        const r = clamp((46 + i * 24) * sp.scale, 4, 72);
        ctx.fillStyle = `rgba(70,64,60,${0.3 - i * 0.03})`;
        ctx.beginPath();
        ctx.ellipse(sp.x, sp.y, r, r * 0.62, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      // Flame tongues.
      for (let i = 0; i < 9; i++) {
        const fx = fire.x + Math.sin(i * 2.4 + fire.smoke) * fire.radius * 0.55;
        const fz = fire.z + Math.cos(i * 1.9) * fire.radius * 0.4;
        const fp = project(cam, fx, fz, base, w, h);
        if (!fp) continue;
        const fh = clamp((70 + 55 * Math.sin(time * 7 + i * 1.7)) * fire.intensity * fp.scale, 3, 150);
        const fw = fh * 0.42;
        const grad = ctx.createLinearGradient(fp.x, fp.y, fp.x, fp.y - fh);
        grad.addColorStop(0, '#d94f1e');
        grad.addColorStop(0.6, '#f28c28');
        grad.addColorStop(1, '#ffd34d');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.moveTo(fp.x - fw / 2, fp.y);
        ctx.quadraticCurveTo(fp.x, fp.y - fh * 0.55, fp.x + Math.sin(time * 5 + i) * fw * 0.3, fp.y - fh);
        ctx.quadraticCurveTo(fp.x + fw * 0.3, fp.y - fh * 0.5, fp.x + fw / 2, fp.y);
        ctx.closePath();
        ctx.fill();
      }
      // Target ring around the head: the thing you are aiming the drop at.
      ctx.strokeStyle = 'rgba(255,90,40,0.95)';
      ctx.lineWidth = clamp(s * 0.05, 2, 7);
      ctx.setLineDash([10, 7]);
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, clamp(s, 10, 260), clamp(s, 10, 260) * 0.34, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    } else {
      ctx.fillStyle = 'rgba(40,36,32,0.55)';
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, clamp(s, 8, 240), clamp(s, 8, 240) * 0.32, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#bff0c8';
      ctx.font = `700 ${clamp(s * 0.34, 10, 26)}px system-ui`;
      ctx.textAlign = 'center';
      ctx.fillText('OUT ✓', p.x, p.y - clamp(s * 0.4, 12, 40));
    }
  }
}

// The predicted impact ring: where the water will actually land.
export function drawDropRing(ctx, w, h, cam, plane, wind) {
  if (plane.water < 40 || plane.scooping) return;
  const hit = dropImpact(plane, wind);
  const p = project(cam, hit.x, hit.z, terrainHeight(hit.x, hit.z) + 4, w, h);
  if (!p) return;
  const r = clamp(120 * p.scale, 12, 150);
  ctx.strokeStyle = '#57d7ff';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.ellipse(p.x, p.y, r, r * 0.36, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(p.x - r * 0.4, p.y);
  ctx.lineTo(p.x + r * 0.4, p.y);
  ctx.moveTo(p.x, p.y - r * 0.2);
  ctx.lineTo(p.x, p.y + r * 0.2);
  ctx.stroke();
  ctx.fillStyle = '#dff6ff';
  ctx.font = '700 13px system-ui';
  ctx.textAlign = 'center';
  ctx.fillText('DROP RING', p.x, p.y - r * 0.36 - 8);
}

export function drawParticles(ctx, w, h, cam, particles) {
  for (const pt of particles) {
    const p = project(cam, pt.x, pt.z, pt.alt, w, h);
    if (!p) continue;
    const r = clamp(pt.size * p.scale, 1.5, 11);
    ctx.fillStyle = pt.color;
    ctx.globalAlpha = clamp(pt.life, 0, 1) * 0.85;
    ctx.beginPath();
    ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

// The aircraft, chase view, part by part: wings flex with bank, the belly
// tank shows its water level, floats trail spray while scooping, a damaged
// engine smokes, and the prop is a translucent disc with a hub.
export function drawAircraft(ctx, w, h, plane, time) {
  const cx = w / 2;
  const cy = h * 0.62 + Math.sin(time * 2.1) * 3 - plane.pitch * 60;
  const s = Math.min(w, h) / 660;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(-plane.roll * 0.82);
  ctx.scale(s, s);
  const craft = plane.craft;

  // Shadow of the wing on nothing — a soft ellipse grounds the bird.
  ctx.fillStyle = 'rgba(20,30,20,0.18)';
  ctx.beginPath();
  ctx.ellipse(0, 118, 210, 26, 0, 0, Math.PI * 2);
  ctx.fill();

  // Tailplane and fin.
  ctx.fillStyle = craft.trim;
  ctx.beginPath();
  ctx.moveTo(-86, 46); ctx.lineTo(86, 46); ctx.lineTo(58, 66); ctx.lineTo(-58, 66);
  ctx.closePath(); ctx.fill();
  ctx.beginPath();
  ctx.moveTo(-7, 58); ctx.lineTo(7, 58); ctx.lineTo(5, -6); ctx.lineTo(-14, 20);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = craft.paint;
  ctx.fillRect(-7, 2, 13, 16);

  // Main wing, slight dihedral, ailerons deflect with roll input.
  const flex = Math.abs(plane.roll) * 14;
  for (const side of [-1, 1]) {
    const grad = ctx.createLinearGradient(0, 0, side * 240, 0);
    grad.addColorStop(0, craft.paint);
    grad.addColorStop(1, shade(craft.paint, -28));
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(side * 18, -16);
    ctx.lineTo(side * 238, 6 - flex);
    ctx.lineTo(side * 244, 24 - flex);
    ctx.lineTo(side * 20, 30);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = craft.trim;
    ctx.fillRect(side * 196 - (side < 0 ? 34 : 0), 10 - flex, 34, 9);
    // Wingtip light.
    ctx.fillStyle = side < 0 ? '#ff5a4d' : '#53e08a';
    ctx.beginPath();
    ctx.arc(side * 240, 14 - flex, 5, 0, Math.PI * 2);
    ctx.fill();
  }

  // Fuselage.
  const body = ctx.createLinearGradient(-34, 0, 34, 0);
  body.addColorStop(0, shade(craft.paint, -36));
  body.addColorStop(0.45, craft.paint);
  body.addColorStop(1, shade(craft.paint, -18));
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.moveTo(0, -88);
  ctx.quadraticCurveTo(34, -70, 36, -6);
  ctx.quadraticCurveTo(34, 52, 14, 72);
  ctx.lineTo(-14, 72);
  ctx.quadraticCurveTo(-34, 52, -36, -6);
  ctx.quadraticCurveTo(-34, -70, 0, -88);
  ctx.fill();
  ctx.fillStyle = craft.trim;
  ctx.fillRect(-35, 34, 70, 9);

  // Canopy with a lit instrument glow inside.
  const canopy = ctx.createLinearGradient(0, -72, 0, -14);
  canopy.addColorStop(0, '#bfe6f7');
  canopy.addColorStop(1, '#2c5a78');
  ctx.fillStyle = canopy;
  ctx.beginPath();
  ctx.ellipse(0, -42, 21, 31, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(120,255,190,0.85)';
  ctx.fillRect(-13, -30, 7, 5);
  ctx.fillRect(-3, -30, 7, 5);
  ctx.fillRect(7, -30, 7, 5);
  ctx.fillStyle = 'rgba(255,255,255,0.55)';
  ctx.beginPath();
  ctx.ellipse(-8, -56, 6, 14, -0.4, 0, Math.PI * 2);
  ctx.fill();

  // Belly tank with the water level drawn inside it.
  ctx.fillStyle = '#31424f';
  roundRect(ctx, -30, 44, 60, 30, 12);
  ctx.fill();
  const fill = plane.water / craft.tank;
  if (fill > 0.01) {
    ctx.save();
    roundRect(ctx, -30, 44, 60, 30, 12);
    ctx.clip();
    ctx.fillStyle = '#57b7e8';
    ctx.fillRect(-30, 44 + 30 * (1 - fill), 60, 30 * fill);
    ctx.restore();
  }
  ctx.strokeStyle = 'rgba(255,255,255,0.5)';
  ctx.lineWidth = 1.6;
  roundRect(ctx, -30, 44, 60, 30, 12);
  ctx.stroke();
  ctx.fillStyle = '#eaf6ff';
  ctx.font = '700 11px system-ui';
  ctx.textAlign = 'center';
  ctx.fillText(`${Math.round(plane.water)}L`, 0, 63);

  // Floats and struts.
  ctx.strokeStyle = '#22303a';
  ctx.lineWidth = 5;
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(side * 16, 40);
    ctx.lineTo(side * 58, 84);
    ctx.stroke();
    ctx.fillStyle = craft.trim;
    ctx.beginPath();
    ctx.ellipse(side * 62, 92, 17, 42, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = shade(craft.trim, 30);
    ctx.beginPath();
    ctx.ellipse(side * 62, 66, 12, 14, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Propeller disc and hub, ahead of the nose.
  ctx.fillStyle = 'rgba(30,34,38,0.20)';
  ctx.beginPath();
  ctx.ellipse(0, -86, 74, 15, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(30,34,38,0.45)';
  ctx.lineWidth = 3;
  const blade = time * (6 + plane.throttle * 26);
  for (let i = 0; i < 3; i++) {
    const a = blade + (i * Math.PI * 2) / 3;
    ctx.beginPath();
    ctx.moveTo(0, -86);
    ctx.lineTo(Math.cos(a) * 72, -86 + Math.sin(a) * 13);
    ctx.stroke();
  }
  ctx.fillStyle = '#1d262e';
  ctx.beginPath();
  ctx.arc(0, -86, 9, 0, Math.PI * 2);
  ctx.fill();

  // Damage smoke from a hot or hurt engine.
  if (plane.heat > 0.82 || (plane.damage.engine || 0) > 0.3) {
    for (let i = 0; i < 6; i++) {
      const t = (time * 1.6 + i / 6) % 1;
      ctx.fillStyle = `rgba(60,56,52,${0.4 * (1 - t)})`;
      ctx.beginPath();
      ctx.arc(10 + t * 46, -78 + t * 30, 7 + t * 22, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

export function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function shade(hex, amount) {
  const n = parseInt(hex.slice(1), 16);
  const r = clamp((n >> 16) + amount, 0, 255);
  const g = clamp(((n >> 8) & 255) + amount, 0, 255);
  const b = clamp((n & 255) + amount, 0, 255);
  return `rgb(${r},${g},${b})`;
}
