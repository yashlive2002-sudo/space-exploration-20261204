// The sky behind everything, painted once per seed: a domain-warped nebula texture that spans the
// whole galaxy (the flight view scrolls it slowly, the chart shows it whole), three parallax
// layers of background stars, and near space dust that streaks with the ship's drift.
import { GALAXY } from '../config.js';
import { fbm2 } from '../noise.js';
import { createRandom } from '../random.js';

const NEBULA_SIZE = 560;
const STAR_TILE = 2048;
const NEBULA_PARALLAX = 0.09;

function smooth(edge0, edge1, x) {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

function hexToRgb(hex) {
  const n = Number.parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

/** Paints the galaxy-wide nebula into a canvas: two gas colours, dark dust lanes, a warm core. */
function paintNebula(seed) {
  const canvas = document.createElement('canvas');
  canvas.width = NEBULA_SIZE;
  canvas.height = NEBULA_SIZE;
  const ctx = canvas.getContext('2d');
  const image = ctx.createImageData(NEBULA_SIZE, NEBULA_SIZE);
  const random = createRandom(seed ^ 0xbeef);
  const palettes = [
    ['#1b3a8a', '#b03a8f', '#2bb3b1'],
    ['#3a1f8a', '#d0603a', '#3a8ad0'],
    ['#14507a', '#8a2fb0', '#e0a040'],
  ];
  const [a, b, c] = random.pick(palettes).map(hexToRgb);
  const s = seed % 10000;
  const freq = 5.5 / NEBULA_SIZE;
  for (let y = 0; y < NEBULA_SIZE; y += 1) {
    for (let x = 0; x < NEBULA_SIZE; x += 1) {
      const u = x * freq;
      const v = y * freq;
      const wx = fbm2(u + 3.1, v + 1.7, s + 11, 3) * 2.2;
      const wy = fbm2(u - 2.3, v + 4.9, s + 23, 3) * 2.2;
      const density = fbm2(u + wx, v + wy, s + 37, 5);
      const hue = fbm2(u * 0.7 + 9, v * 0.7 - 4, s + 51, 3);
      const lanes = smooth(0.52, 0.68, fbm2(u * 2.2 + wy, v * 2.2 + wx, s + 67, 4));
      const cx = x / NEBULA_SIZE - 0.5;
      const cy = y / NEBULA_SIZE - 0.5;
      const core = Math.max(0, 1 - Math.hypot(cx, cy) * 5.5);
      let glow = smooth(0.38, 0.82, density) * (1 - lanes * 0.75);
      glow = glow * 0.85 + core * core * 0.5;
      const mixB = smooth(0.35, 0.65, hue);
      const mixC = smooth(0.6, 0.85, density) * 0.6;
      const i = (y * NEBULA_SIZE + x) * 4;
      for (let k = 0; k < 3; k += 1) {
        const base = a[k] * (1 - mixB) + b[k] * mixB;
        const tinted = base * (1 - mixC) + c[k] * mixC;
        image.data[i + k] = Math.min(255, tinted * glow * 1.1 + core * core * 120);
      }
      image.data[i + 3] = Math.min(255, glow * 255);
    }
  }
  ctx.putImageData(image, 0, 0);
  return canvas;
}

function makeStarLayer(random, count, minSize, maxSize, parallax) {
  const stars = [];
  const tints = ['#ffffff', '#cfe2ff', '#ffe9c9', '#ffd0d8', '#d6fff4'];
  for (let i = 0; i < count; i += 1) {
    stars.push({ x: random.next() * STAR_TILE, y: random.next() * STAR_TILE, size: random.range(minSize, maxSize), alpha: random.range(0.35, 1), color: random.pick(tints), twinkle: random.next() * 6.28 });
  }
  return { stars, parallax };
}

/** Builds the sky for a seed: the nebula canvas, star layers and dust. */
export function createSky(seed) {
  const random = createRandom(seed ^ 0x51c7);
  return {
    nebula: paintNebula(seed),
    layers: [makeStarLayer(random, 520, 0.5, 1.2, 0.05), makeStarLayer(random, 260, 0.8, 1.8, 0.12), makeStarLayer(random, 90, 1.2, 2.6, 0.22)],
    dust: Array.from({ length: 70 }, () => ({ x: random.next() * 1600, y: random.next() * 1000, alpha: random.range(0.15, 0.45) })),
  };
}

/** World extent the nebula texture covers, edge to edge. */
export const NEBULA_SPAN = GALAXY.radius * 2.2;

/** Draws nebula, star layers and dust for a camera { x, y, zoom } onto the logical screen. */
export function drawSky(ctx, sky, camera, ship, time, width, height) {
  ctx.fillStyle = '#04050d';
  ctx.fillRect(0, 0, width, height);
  // Nebula: a slow parallax over the galaxy-wide texture.
  // The texture is drawn `span` pixels across, so about a fifth of it fills the screen, and it
  // slides by `span` over the galaxy's whole width: far away, it barely moves.
  const span = NEBULA_SPAN * NEBULA_PARALLAX;
  const scale = span / NEBULA_SIZE;
  const cx = width / 2 - (camera.x / NEBULA_SPAN + 0.5) * span;
  const cy = height / 2 - (camera.y / NEBULA_SPAN + 0.5) * span;
  ctx.save();
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.globalAlpha = 0.95;
  ctx.drawImage(sky.nebula, cx, cy, NEBULA_SIZE * scale, NEBULA_SIZE * scale);
  ctx.restore();
  // Star layers.
  for (const layer of sky.layers) {
    for (const star of layer.stars) {
      const sx = (((star.x - camera.x * layer.parallax) % STAR_TILE) + STAR_TILE) % STAR_TILE - (STAR_TILE - width) / 2;
      const sy = (((star.y - camera.y * layer.parallax) % STAR_TILE) + STAR_TILE) % STAR_TILE - (STAR_TILE - height) / 2;
      if (sx < -3 || sy < -3 || sx > width + 3 || sy > height + 3) continue;
      ctx.globalAlpha = star.alpha * (0.75 + 0.25 * Math.sin(time * 1.7 + star.twinkle));
      ctx.fillStyle = star.color;
      ctx.fillRect(sx, sy, star.size, star.size);
    }
  }
  ctx.globalAlpha = 1;
  // Dust in the ship's own frame: streaks along the drift show speed.
  if (ship) {
    const vx = ship.vx * camera.zoom * 0.05;
    const vy = ship.vy * camera.zoom * 0.05;
    ctx.lineWidth = 1.2;
    for (const mote of sky.dust) {
      const sx = ((((mote.x - camera.x * camera.zoom) % 1600) + 1600) % 1600) - 160;
      const sy = ((((mote.y - camera.y * camera.zoom) % 1000) + 1000) % 1000) - 140;
      ctx.strokeStyle = `rgba(200,220,255,${mote.alpha})`;
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(sx - vx, sy - vy);
      ctx.stroke();
    }
  }
}
