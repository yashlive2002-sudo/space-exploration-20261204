// Hand-built vector art for everything that is not a world or a star: the Lantern-class surveyor
// (a needle bow, swept brass-trimmed wings, twin nacelles and the amber lantern core it is named
// for), its engine flame, Lodestar Station, the eight anomaly glyphs, relics and asteroid rocks.
import { createRandom } from '../random.js';

/** Draws the surveyor at screen (x, y), facing `angle`, `scale` screen pixels per unit of art. */
export function drawSurveyor(ctx, x, y, angle, scale, { thrusting = false, retro = false, turning = 0, time = 0 } = {}) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.scale(scale, scale);
  // Engine flame behind the nacelles.
  if (thrusting) {
    const flick = 1 + Math.sin(time * 47) * 0.12 + Math.sin(time * 31) * 0.08;
    for (const side of [-1, 1]) {
      const flame = ctx.createLinearGradient(-16, 0, -16 - 30 * flick, 0);
      flame.addColorStop(0, 'rgba(255,245,210,0.95)');
      flame.addColorStop(0.35, 'rgba(255,170,60,0.8)');
      flame.addColorStop(1, 'rgba(255,90,30,0)');
      ctx.fillStyle = flame;
      ctx.beginPath();
      ctx.moveTo(-16, side * 13 - 3.5);
      ctx.quadraticCurveTo(-16 - 34 * flick, side * 13, -16, side * 13 + 3.5);
      ctx.closePath();
      ctx.fill();
    }
  }
  if (retro) {
    ctx.fillStyle = 'rgba(190,235,255,0.8)';
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(14, side * 5);
      ctx.lineTo(22, side * 14);
      ctx.lineTo(17, side * 4);
      ctx.fill();
    }
  }
  if (turning !== 0) {
    ctx.fillStyle = 'rgba(190,235,255,0.7)';
    ctx.fillRect(16, -turning * 7 - 1, 5, 2);
  }
  // Wings.
  ctx.lineJoin = 'round';
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(6, side * 5);
    ctx.lineTo(-12, side * 21);
    ctx.lineTo(-19, side * 20);
    ctx.lineTo(-11, side * 6);
    ctx.closePath();
    ctx.fillStyle = '#34446e';
    ctx.fill();
    ctx.strokeStyle = '#f2c46d';
    ctx.lineWidth = 1.3;
    ctx.stroke();
    // Nacelle.
    ctx.fillStyle = '#5b6f9e';
    ctx.fillRect(-20, side * 13 - 3, 13, 6);
    ctx.strokeStyle = '#1b2238';
    ctx.lineWidth = 1;
    ctx.strokeRect(-20, side * 13 - 3, 13, 6);
    ctx.fillStyle = thrusting ? '#ffe6a8' : '#8a5a2a';
    ctx.fillRect(-21, side * 13 - 2, 2, 4);
  }
  // Hull: a long needle with a keel.
  const hull = ctx.createLinearGradient(0, -8, 0, 8);
  hull.addColorStop(0, '#9fb2dc');
  hull.addColorStop(0.5, '#56699a');
  hull.addColorStop(1, '#27304f');
  ctx.beginPath();
  ctx.moveTo(30, 0);
  ctx.lineTo(8, -6.5);
  ctx.lineTo(-15, -5);
  ctx.lineTo(-18, 0);
  ctx.lineTo(-15, 5);
  ctx.lineTo(8, 6.5);
  ctx.closePath();
  ctx.fillStyle = hull;
  ctx.fill();
  ctx.strokeStyle = '#f2c46d';
  ctx.lineWidth = 1.4;
  ctx.stroke();
  // Canopy stripe.
  ctx.fillStyle = '#7fe6ff';
  ctx.beginPath();
  ctx.moveTo(22, 0);
  ctx.lineTo(12, -2.2);
  ctx.lineTo(10, 0);
  ctx.lineTo(12, 2.2);
  ctx.closePath();
  ctx.fill();
  // The lantern core.
  const pulse = 0.8 + Math.sin(time * 3) * 0.2;
  const lantern = ctx.createRadialGradient(-4, 0, 0, -4, 0, 12 * pulse);
  lantern.addColorStop(0, 'rgba(255,240,190,1)');
  lantern.addColorStop(0.3, 'rgba(255,190,80,0.85)');
  lantern.addColorStop(1, 'rgba(255,150,40,0)');
  ctx.fillStyle = lantern;
  ctx.beginPath();
  ctx.arc(-4, 0, 12 * pulse, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#fff3cf';
  ctx.beginPath();
  ctx.arc(-4, 0, 2.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/** Lodestar Station: a slowly turning ring on spokes around a lit hub, with a docking light. */
export function drawStation(ctx, x, y, r, time) {
  ctx.save();
  ctx.translate(x, y);
  const halo = ctx.createRadialGradient(0, 0, r * 0.2, 0, 0, r * 2.6);
  halo.addColorStop(0, 'rgba(127,230,255,0.22)');
  halo.addColorStop(1, 'rgba(127,230,255,0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(0, 0, r * 2.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.rotate(time * 0.15);
  ctx.strokeStyle = '#8fa3cf';
  ctx.lineWidth = r * 0.06;
  for (let i = 0; i < 6; i += 1) {
    const a = (i / 6) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * r * 0.25, Math.sin(a) * r * 0.25);
    ctx.lineTo(Math.cos(a) * r * 0.9, Math.sin(a) * r * 0.9);
    ctx.stroke();
  }
  ctx.lineWidth = r * 0.16;
  ctx.strokeStyle = '#4a5c8c';
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.stroke();
  ctx.lineWidth = r * 0.04;
  ctx.strokeStyle = '#f2c46d';
  ctx.beginPath();
  ctx.arc(0, 0, r * 1.08, 0, Math.PI * 2);
  ctx.stroke();
  for (let i = 0; i < 24; i += 1) {
    const a = (i / 24) * Math.PI * 2;
    ctx.fillStyle = i % 3 === 0 ? '#ffe6a8' : '#7fe6ff';
    ctx.globalAlpha = 0.5 + 0.5 * Math.sin(time * 2 + i);
    ctx.fillRect(Math.cos(a) * r - 2, Math.sin(a) * r - 2, 4, 4);
  }
  ctx.globalAlpha = 1;
  const hub = ctx.createRadialGradient(0, 0, 0, 0, 0, r * 0.3);
  hub.addColorStop(0, '#fff8e0');
  hub.addColorStop(1, '#6d82b8');
  ctx.fillStyle = hub;
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.28, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/** One of the eight anomaly glyphs, `size` pixels across, in `color`. */
export function drawAnomalyGlyph(ctx, glyph, x, y, size, color, time) {
  ctx.save();
  ctx.translate(x, y);
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = Math.max(1.2, size * 0.07);
  const s = size / 2;
  switch (glyph) {
    case 'hulk':
      ctx.rotate(time * 0.2);
      ctx.beginPath();
      ctx.moveTo(-s, -s * 0.3);
      ctx.lineTo(s * 0.4, -s * 0.5);
      ctx.lineTo(s * 0.9, 0);
      ctx.lineTo(s * 0.2, s * 0.45);
      ctx.lineTo(-s * 0.7, s * 0.3);
      ctx.closePath();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-s * 0.2, -s * 0.4);
      ctx.lineTo(0, s * 0.4);
      ctx.stroke();
      break;
    case 'cache':
      ctx.rotate(time * 0.6);
      ctx.strokeRect(-s * 0.55, -s * 0.55, s * 1.1, s * 1.1);
      ctx.globalAlpha = 0.5;
      ctx.fillRect(-s * 0.3, -s * 0.3, s * 0.6, s * 0.6);
      break;
    case 'comet': {
      const tail = ctx.createLinearGradient(0, 0, -s * 2.4, s * 0.8);
      tail.addColorStop(0, color);
      tail.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = tail;
      ctx.beginPath();
      ctx.moveTo(0, -s * 0.3);
      ctx.lineTo(-s * 2.4, s * 0.8);
      ctx.lineTo(0, s * 0.3);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(0, 0, s * 0.32, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'beacon': {
      const p = (time * 1.4) % 1;
      ctx.globalAlpha = 1 - p;
      ctx.beginPath();
      ctx.arc(0, 0, s * (0.4 + p), 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = 1;
      ctx.beginPath();
      ctx.arc(0, 0, s * 0.25, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'rift':
      ctx.rotate(time * 1.5);
      for (let i = 0; i < 3; i += 1) {
        ctx.rotate((Math.PI * 2) / 3);
        ctx.beginPath();
        ctx.arc(s * 0.3, 0, s * 0.6, Math.PI * 0.6, Math.PI * 1.5);
        ctx.stroke();
      }
      break;
    case 'probe':
      ctx.rotate(time * 0.3);
      ctx.strokeRect(-s * 0.2, -s * 0.2, s * 0.4, s * 0.4);
      ctx.fillRect(-s, -s * 0.12, s * 0.65, s * 0.24);
      ctx.fillRect(s * 0.35, -s * 0.12, s * 0.65, s * 0.24);
      break;
    case 'swarm':
      for (let i = 0; i < 7; i += 1) {
        const a = time * (0.8 + i * 0.1) + i * 0.9;
        const rr = s * (0.3 + (i % 3) * 0.25);
        ctx.save();
        ctx.translate(Math.cos(a) * rr, Math.sin(a) * rr);
        ctx.rotate(a * 2);
        ctx.beginPath();
        ctx.moveTo(0, -s * 0.18);
        ctx.lineTo(s * 0.14, s * 0.12);
        ctx.lineTo(-s * 0.14, s * 0.12);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
      break;
    case 'echo':
    default:
      for (let i = 0; i < 3; i += 1) {
        ctx.globalAlpha = 1 - i * 0.3;
        ctx.beginPath();
        ctx.arc(0, 0, s * (0.3 + i * 0.3), -0.8, 0.8);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(0, 0, s * (0.3 + i * 0.3), Math.PI - 0.8, Math.PI + 0.8);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
      ctx.beginPath();
      ctx.arc(0, 0, s * 0.12, 0, Math.PI * 2);
      ctx.fill();
  }
  ctx.restore();
}

/** A relic: a slowly turning crystal reliquary in its colour with orbiting shards. */
export function drawRelic(ctx, relic, x, y, size, time) {
  const color = relic.def.color;
  ctx.save();
  ctx.translate(x, y);
  const glow = ctx.createRadialGradient(0, 0, 0, 0, 0, size * 2.4);
  glow.addColorStop(0, 'rgba(255,248,220,0.7)');
  glow.addColorStop(0.3, `${color}66`);
  glow.addColorStop(1, `${color}00`);
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(0, 0, size * 2.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.rotate(time * 0.5);
  ctx.beginPath();
  ctx.moveTo(0, -size);
  ctx.lineTo(size * 0.55, 0);
  ctx.lineTo(0, size);
  ctx.lineTo(-size * 0.55, 0);
  ctx.closePath();
  ctx.fillStyle = '#fffaf0';
  ctx.fill();
  ctx.strokeStyle = color;
  ctx.lineWidth = size * 0.08;
  ctx.stroke();
  for (let i = 0; i < 5; i += 1) {
    const a = time * 1.2 + (i / 5) * Math.PI * 2;
    ctx.fillStyle = color;
    ctx.fillRect(Math.cos(a) * size * 1.5 - 2, Math.sin(a) * size * 1.5 - 2, 4, 4);
  }
  ctx.restore();
}

const rockShapes = new Map();

/** A belt rock's outline: a jagged polygon fixed by its seed. */
function rockShape(seed) {
  let shape = rockShapes.get(seed);
  if (shape) return shape;
  const random = createRandom(seed);
  shape = [];
  const n = 7 + random.int(0, 3);
  for (let i = 0; i < n; i += 1) shape.push({ a: (i / n) * Math.PI * 2, r: random.range(0.7, 1.15) });
  rockShapes.set(seed, shape);
  return shape;
}

/** Draws a belt rock at screen (x, y) with screen size `r`. */
export function drawRock(ctx, rock, x, y, r, time) {
  const shape = rockShape(rock.seed);
  const spin = rock.spin * time;
  ctx.beginPath();
  shape.forEach((p, i) => {
    const px = x + Math.cos(p.a + spin) * p.r * r;
    const py = y + Math.sin(p.a + spin) * p.r * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  });
  ctx.closePath();
  ctx.fillStyle = '#5a4a44';
  ctx.fill();
  ctx.strokeStyle = '#b08a6a';
  ctx.lineWidth = 1;
  ctx.stroke();
}
