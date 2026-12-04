// Worlds and stars, painted procedurally. Each world's surface is computed pixel by pixel on a
// sphere from 3D noise in its type's style (oceans and continents, lava cracks, gas bands, ice
// fractures, crystal veins, craters, toxic fog), cached as a sprite, then lit at draw time from
// its star's direction with an atmosphere rim and, for giants, rings.
import { fbm3, noise3, ridge3 } from '../noise.js';
import { createRandom } from '../random.js';

const cache = new Map();

function hexToRgb(hex) {
  const n = Number.parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function rampColor(ramp, t) {
  const x = Math.max(0, Math.min(0.999, t)) * (ramp.length - 1);
  const i = Math.floor(x);
  const f = x - i;
  const a = ramp[i];
  const b = ramp[i + 1];
  return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f];
}

function smooth(e0, e1, x) {
  const t = Math.max(0, Math.min(1, (x - e0) / (e1 - e0)));
  return t * t * (3 - 2 * t);
}

/** Craters on a sphere: a list of unit centres and radii for the barren style. */
function makeCraters(seed) {
  const random = createRandom(seed);
  const list = [];
  for (let i = 0; i < 26; i += 1) {
    const z = random.range(-1, 1);
    const a = random.next() * Math.PI * 2;
    const r = Math.sqrt(1 - z * z);
    list.push({ x: Math.cos(a) * r, y: Math.sin(a) * r, z, size: random.range(0.06, 0.24) });
  }
  return list;
}

/** Surface colour of a world type's style at unit-sphere point (x, y, z). */
function surfaceColor(style, ramp, x, y, z, s, craters) {
  switch (style) {
    case 'gas': {
      const warp = fbm3(x * 2, y * 2, z * 2, s + 5, 3) * 0.9;
      const raw = noise3(0, y * 7 + warp * 2.4, 0.5, s + 9) * 0.65 + fbm3(x * 3, y * 14, z * 3, s + 13, 3) * 0.35;
      const band = Math.max(0, Math.min(1, 0.5 + (raw - 0.5) * 1.9));
      const storm = smooth(0.78, 0.9, fbm3(x * 4 + 2, y * 6, z * 4, s + 21, 3));
      const c = rampColor(ramp, band);
      return [c[0] + storm * 60, c[1] + storm * 30, c[2] + storm * 10];
    }
    case 'ocean':
    case 'jungle': {
      const h = fbm3(x * 1.8, y * 1.8, z * 1.8, s, 5);
      const sea = style === 'ocean' ? 0.6 : 0.47;
      let c;
      if (h < sea) c = rampColor(ramp.slice(0, 3), (h / sea) * 0.9);
      else c = rampColor(ramp.slice(2), (h - sea) / (1 - sea) * 1.6);
      const ice = smooth(0.82, 0.9, Math.abs(y) + fbm3(x * 3, y * 3, z * 3, s + 3, 2) * 0.15);
      const cloud = smooth(0.55, 0.75, fbm3(x * 2.6 + 7, y * 4.2, z * 2.6, s + 77, 4));
      const k = Math.max(ice, cloud * 0.85);
      return [c[0] + (240 - c[0]) * k, c[1] + (246 - c[1]) * k, c[2] + (255 - c[2]) * k];
    }
    case 'lava': {
      const crust = fbm3(x * 2.5, y * 2.5, z * 2.5, s, 4);
      const crack = ridge3(x * 3, y * 3, z * 3, s + 31, 3);
      const glow = smooth(0.72, 0.95, crack);
      const c = rampColor(ramp.slice(0, 3), crust);
      const hot = rampColor(ramp.slice(2), glow);
      return [c[0] + (hot[0] - c[0]) * glow, c[1] + (hot[1] - c[1]) * glow, c[2] + (hot[2] - c[2]) * glow];
    }
    case 'barren': {
      let h = fbm3(x * 3, y * 3, z * 3, s, 4);
      for (const cr of craters) {
        const d = Math.hypot(x - cr.x, y - cr.y, z - cr.z) / cr.size;
        if (d < 1.25) h += d < 1 ? -0.22 * (1 - d * d) : 0.18 * (1.25 - d) * 4;
      }
      return rampColor(ramp, h);
    }
    case 'desert': {
      const base = fbm3(x * 1.5, y * 1.5, z * 1.5, s, 4);
      const dunes = Math.sin((y * 22 + fbm3(x * 2, y * 2, z * 2, s + 3, 3) * 9) * 1.0) * 0.5 + 0.5;
      return rampColor(ramp, base * 0.75 + dunes * 0.25);
    }
    case 'ice': {
      const base = fbm3(x * 2, y * 2, z * 2, s, 4);
      const crack = smooth(0.8, 0.95, ridge3(x * 4, y * 4, z * 4, s + 17, 3));
      const c = rampColor(ramp, 0.45 + base * 0.6);
      return [c[0] * (1 - crack * 0.55), c[1] * (1 - crack * 0.35), c[2] * (1 - crack * 0.1)];
    }
    case 'crystal': {
      const base = fbm3(x * 2.2, y * 2.2, z * 2.2, s, 3);
      const vein = smooth(0.7, 0.92, ridge3(x * 5, y * 5, z * 5, s + 41, 3));
      const facet = Math.floor(noise3(x * 6, y * 6, z * 6, s + 3) * 4) / 4;
      return rampColor(ramp, base * 0.45 + facet * 0.3 + vein * 0.5);
    }
    case 'toxic':
    default: {
      const swirl = fbm3(x * 2 + fbm3(x * 3, y * 3, z * 3, s + 1, 3) * 1.5, y * 4, z * 2, s, 4);
      return rampColor(ramp, swirl);
    }
  }
}

/**
 * The cached unlit surface sprite of `world`, painted at least `drawRadius` pixels in radius (in
 * steps of 32) so a world shown large, as on the title, stays sharp.
 */
export function worldSprite(world, drawRadius = world.radius) {
  // Flight never draws a world larger than life, so it reuses one sprite at every zoom.
  const r = drawRadius > world.radius * 1.1 ? Math.ceil(drawRadius / 32) * 32 : Math.ceil(world.radius);
  const key = `${world.id}:${world.type.id}:${r}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const size = r * 2;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const image = ctx.createImageData(size, size);
  const ramp = world.type.ramp.map(hexToRgb);
  const craters = world.type.style === 'barren' ? makeCraters(world.seed) : [];
  const s = world.seed % 100000;
  const ct = Math.cos(world.tilt);
  const st = Math.sin(world.tilt);
  for (let py = 0; py < size; py += 1) {
    for (let px = 0; px < size; px += 1) {
      const nx = (px + 0.5 - r) / r;
      const ny = (py + 0.5 - r) / r;
      const d2 = nx * nx + ny * ny;
      if (d2 > 1) continue;
      const nz = Math.sqrt(1 - d2);
      // Tilt the globe so bands and poles lean.
      const x = nx * ct - ny * st;
      const y = nx * st + ny * ct;
      const c = surfaceColor(world.type.style, ramp, x, y, nz, s, craters);
      const limb = 0.55 + 0.45 * nz;
      const i = (py * size + px) * 4;
      image.data[i] = Math.min(255, c[0] * limb);
      image.data[i + 1] = Math.min(255, c[1] * limb);
      image.data[i + 2] = Math.min(255, c[2] * limb);
      image.data[i + 3] = d2 > 0.985 ? Math.max(0, (1 - d2) / 0.015) * 255 : 255;
    }
  }
  ctx.putImageData(image, 0, 0);
  cache.set(key, canvas);
  return canvas;
}

function drawRingHalf(ctx, x, y, radius, tilt, front, color, seed) {
  const random = createRandom(seed);
  const [cr, cg, cb] = hexToRgb(color);
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(tilt);
  for (let i = 0; i < 9; i += 1) {
    const rr = radius * (1.35 + i * 0.09);
    ctx.beginPath();
    ctx.ellipse(0, 0, rr, rr * 0.28, 0, front ? 0 : Math.PI, front ? Math.PI : Math.PI * 2);
    ctx.strokeStyle = `rgba(${cr},${cg},${cb},${random.range(0.12, 0.5)})`;
    ctx.lineWidth = radius * random.range(0.04, 0.09);
    ctx.stroke();
  }
  ctx.restore();
}

/**
 * Draws `world` at screen (x, y) with screen radius `r`, lit from the direction (lx, ly) toward
 * its star: rings behind, surface, night side, atmosphere, rings in front.
 */
export function drawWorld(ctx, world, x, y, r, lx, ly) {
  const ringColor = world.type.ramp[3];
  if (world.ringed) drawRingHalf(ctx, x, y, r, world.tilt + 0.3, false, ringColor, world.seed);
  ctx.drawImage(worldSprite(world, r), x - r, y - r, r * 2, r * 2);
  // Night side: darkness growing with distance from the point nearest the star.
  const sx = x + lx * r * 0.62;
  const sy = y + ly * r * 0.62;
  const shadow = ctx.createRadialGradient(sx, sy, 0, sx, sy, r * 2);
  shadow.addColorStop(0, 'rgba(2,3,12,0)');
  shadow.addColorStop(0.42, 'rgba(2,3,12,0)');
  shadow.addColorStop(0.62, 'rgba(2,3,12,0.45)');
  shadow.addColorStop(0.8, 'rgba(2,3,12,0.86)');
  shadow.addColorStop(1, 'rgba(2,3,12,0.96)');
  ctx.save();
  ctx.beginPath();
  ctx.arc(x, y, r + 0.5, 0, Math.PI * 2);
  ctx.clip();
  ctx.fillStyle = shadow;
  ctx.fillRect(x - r - 1, y - r - 1, r * 2 + 2, r * 2 + 2);
  ctx.restore();
  if (world.type.air) {
    const [ar, ag, ab] = hexToRgb(world.type.air);
    // From the centre, so the disc inside the limb stays clear (a gradient paints its first
    // colour all through its inner circle).
    const air = ctx.createRadialGradient(x, y, 0, x, y, r * 1.18);
    air.addColorStop(0, `rgba(${ar},${ag},${ab},0)`);
    air.addColorStop(0.76, `rgba(${ar},${ag},${ab},0)`);
    air.addColorStop(0.85, `rgba(${ar},${ag},${ab},0.42)`);
    air.addColorStop(1, `rgba(${ar},${ag},${ab},0)`);
    ctx.beginPath();
    ctx.arc(x, y, r * 1.18, 0, Math.PI * 2);
    ctx.fillStyle = air;
    ctx.fill();
    // Lit crescent of the atmosphere toward the star.
    ctx.beginPath();
    ctx.arc(x, y, r * 1.01, Math.atan2(ly, lx) - 1.1, Math.atan2(ly, lx) + 1.1);
    ctx.strokeStyle = `rgba(${ar},${ag},${ab},0.55)`;
    ctx.lineWidth = Math.max(1.5, r * 0.04);
    ctx.stroke();
  }
  if (world.ringed) drawRingHalf(ctx, x, y, r, world.tilt + 0.3, true, ringColor, world.seed);
}

/** Draws a star at screen (x, y) with screen radius `r`: glow, corona rays, core; twin suns as a pair. */
export function drawStar(ctx, star, x, y, r, time) {
  const [cr, cg, cb] = hexToRgb(star.color);
  const glow = ctx.createRadialGradient(x, y, r * 0.3, x, y, r * 7);
  glow.addColorStop(0, `rgba(${cr},${cg},${cb},0.55)`);
  glow.addColorStop(0.25, `rgba(${cr},${cg},${cb},0.18)`);
  glow.addColorStop(1, `rgba(${cr},${cg},${cb},0)`);
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(x, y, r * 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(time * 0.05);
  ctx.strokeStyle = `rgba(${cr},${cg},${cb},0.22)`;
  for (let i = 0; i < 14; i += 1) {
    const a = (i / 14) * Math.PI * 2;
    const len = r * (1.8 + ((i * 7) % 5) * 0.35 + Math.sin(time * 1.3 + i) * 0.2);
    ctx.lineWidth = r * 0.05;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
    ctx.lineTo(Math.cos(a) * len, Math.sin(a) * len);
    ctx.stroke();
  }
  ctx.restore();
  const bodies = star.id === 'twin'
    ? [[Math.cos(time * 0.4) * r * 0.9, Math.sin(time * 0.4) * r * 0.9, 0.62], [-Math.cos(time * 0.4) * r * 0.9, -Math.sin(time * 0.4) * r * 0.9, 0.5]]
    : [[0, 0, 1]];
  for (const [ox, oy, k] of bodies) {
    const core = ctx.createRadialGradient(x + ox, y + oy, 0, x + ox, y + oy, r * k);
    core.addColorStop(0, star.core);
    core.addColorStop(0.7, star.color);
    core.addColorStop(1, `rgba(${cr},${cg},${cb},0.6)`);
    ctx.fillStyle = core;
    ctx.beginPath();
    ctx.arc(x + ox, y + oy, r * k, 0, Math.PI * 2);
    ctx.fill();
  }
}
