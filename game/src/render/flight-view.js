// The flight view: a camera that leads the ship's drift and pulls back with speed, and the world
// drawn through it in layers: sky, ion storms, orbits, bearing lines, stars, belts, worlds,
// anomalies, relics, the station, the predicted drift path, the scanner's beam, effects and the
// surveyor itself.
import { VIEW } from '../config.js';
import { bearingEnd } from '../bearings.js';
import { gravityAt, rockPosition } from '../hazards.js';
import { drawSky } from './sky.js';
import { drawStar, drawWorld } from './planet-art.js';
import { drawAnomalyGlyph, drawRelic, drawRock, drawStation, drawSurveyor } from './craft-art.js';
import { COLORS, FONTS, label } from './theme.js';

const CX = VIEW.width / 2;
const CY = VIEW.height / 2;

/** A camera centred on the station. */
export function createCamera() {
  return { x: 0, y: 0, zoom: 0.8 };
}

/** Eases the camera toward the ship, leading its drift and zooming out as it speeds up. */
export function followShip(camera, ship, dt, snap = false) {
  const speed = Math.hypot(ship.vx, ship.vy);
  const zoom = Math.max(0.5, Math.min(0.95, 0.95 - speed / 1300));
  const tx = ship.x + ship.vx * 0.45;
  const ty = ship.y + ship.vy * 0.45;
  const k = snap ? 1 : Math.min(1, dt * 3);
  camera.x += (tx - camera.x) * k;
  camera.y += (ty - camera.y) * k;
  camera.zoom += (zoom - camera.zoom) * (snap ? 1 : Math.min(1, dt * 1.5));
}

/** World point to logical screen point. */
export function toScreen(camera, x, y) {
  return { x: (x - camera.x) * camera.zoom + CX, y: (y - camera.y) * camera.zoom + CY };
}

function onScreen(p, r) {
  return p.x + r > -60 && p.x - r < VIEW.width + 60 && p.y + r > -60 && p.y - r < VIEW.height + 60;
}

function drawStorms(ctx, state, camera, time) {
  for (const storm of state.galaxy.storms) {
    const p = toScreen(camera, storm.x, storm.y);
    const r = storm.radius * camera.zoom;
    if (!onScreen(p, r)) continue;
    for (let i = 0; i < 6; i += 1) {
      const a = storm.seed + i * 1.7 + time * 0.04 * (i % 2 ? 1 : -1);
      const bx = p.x + Math.cos(a) * r * 0.45;
      const by = p.y + Math.sin(a * 1.3) * r * 0.45;
      const g = ctx.createRadialGradient(bx, by, 0, bx, by, r * 0.75);
      g.addColorStop(0, 'rgba(170,110,255,0.16)');
      g.addColorStop(1, 'rgba(120,60,200,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(bx, by, r * 0.75, 0, Math.PI * 2);
      ctx.fill();
    }
    // Lightning: a forked flash now and then.
    const flash = Math.sin(time * 7 + storm.seed) > 0.93;
    if (flash) {
      ctx.strokeStyle = 'rgba(230,210,255,0.8)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      let lx = p.x + Math.cos(storm.seed + time) * r * 0.4;
      let ly = p.y + Math.sin(storm.seed * 2 + time) * r * 0.4;
      ctx.moveTo(lx, ly);
      for (let i = 0; i < 6; i += 1) {
        lx += Math.sin(time * 13 + i * 2.1) * 30;
        ly += 22;
        ctx.lineTo(lx, ly);
      }
      ctx.stroke();
    }
    label(ctx, 'ION STORM', p.x, p.y - r * 0.85, { size: 11, weight: 700, color: 'rgba(210,180,255,0.7)', align: 'center' });
  }
}

function drawOrbits(ctx, state, camera) {
  const { galaxy } = state;
  ctx.lineWidth = 1;
  for (const system of galaxy.systems) {
    const p = toScreen(camera, system.x, system.y);
    const r = system.extent * camera.zoom;
    if (!onScreen(p, r)) continue;
    for (const id of system.worldIds) {
      const world = galaxy.worlds[id];
      ctx.strokeStyle = world.scanned ? 'rgba(159,227,255,0.16)' : 'rgba(242,196,109,0.12)';
      ctx.setLineDash([4, 10]);
      ctx.beginPath();
      ctx.arc(p.x, p.y, world.orbit * camera.zoom, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.setLineDash([]);
    if (system.belt) {
      ctx.strokeStyle = 'rgba(255,176,122,0.06)';
      ctx.lineWidth = system.belt.width * camera.zoom;
      ctx.beginPath();
      ctx.arc(p.x, p.y, system.belt.radius * camera.zoom, 0, Math.PI * 2);
      ctx.stroke();
      ctx.lineWidth = 1;
    }
  }
}

/**
 * The words along a bearing line, set a little way out from its source and turned to read along
 * it: which relic the line points at. Only drawn once the line is long enough to carry them.
 */
function drawBearingLabel(ctx, from, angle, relic, drawnLength, sourceRadius) {
  const text = `BEARING ▸ ${relic.def.label.toUpperCase()}`;
  ctx.font = `800 12px ${FONTS.ui}`;
  const w = ctx.measureText(text).width + 16;
  const at = sourceRadius + 16 + w / 2;
  if (drawnLength < at + w) return;
  const x = from.x + Math.cos(angle) * at;
  const y = from.y + Math.sin(angle) * at;
  if (!onScreen({ x, y }, 0)) return;
  const upright = Math.cos(angle) < 0 ? angle + Math.PI : angle;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(upright);
  ctx.fillStyle = 'rgba(5,7,18,0.8)';
  ctx.fillRect(-w / 2, -21, w, 17);
  label(ctx, text, 0, -8, { size: 12, weight: 800, color: relic.def.color, align: 'center' });
  ctx.restore();
}

/** Bearing lines: dashed rays drawing themselves out from their source toward a hidden relic. */
function drawBearings(ctx, state, camera, time) {
  for (const relic of state.galaxy.relics) {
    if (relic.recovered) continue;
    for (const bearing of relic.bearings) {
      const reveal = Math.min(1, bearing.age / 1.6);
      const end = bearingEnd(bearing);
      const a = toScreen(camera, bearing.x, bearing.y);
      const b = toScreen(camera, bearing.x + (end.x - bearing.x) * reveal, bearing.y + (end.y - bearing.y) * reveal);
      ctx.save();
      ctx.strokeStyle = relic.def.color;
      ctx.globalAlpha = 0.2;
      ctx.lineWidth = 14;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
      ctx.globalAlpha = 0.95;
      ctx.lineWidth = 3;
      ctx.setLineDash([18, 10]);
      ctx.lineDashOffset = -time * 40;
      ctx.stroke();
      ctx.restore();
      const source = state.galaxy.worlds.find((w) => w.name === bearing.source);
      drawBearingLabel(ctx, a, bearing.angle, relic, Math.hypot(b.x - a.x, b.y - a.y), (source ? source.radius : 30) * camera.zoom);
    }
    if (relic.fixed) {
      const p = toScreen(camera, relic.x, relic.y);
      const r = 70 + Math.sin(time * 3) * 6;
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(time * 0.6);
      ctx.strokeStyle = relic.def.color;
      ctx.lineWidth = 2.5;
      for (let i = 0; i < 4; i += 1) {
        ctx.rotate(Math.PI / 2);
        ctx.beginPath();
        ctx.arc(0, 0, r, 0.15, Math.PI / 2 - 0.15);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(r + 6, 0);
        ctx.lineTo(r + 22, 0);
        ctx.stroke();
      }
      ctx.restore();
      label(ctx, `RELIC FIX · ${relic.def.label.toUpperCase()}`, p.x, p.y - r - 18, { size: 12, weight: 700, color: relic.def.color, align: 'center' });
    }
  }
}

function drawSystems(ctx, state, camera, time) {
  const { galaxy, ship } = state;
  for (const system of galaxy.systems) {
    const p = toScreen(camera, system.x, system.y);
    const r = system.star.radius * camera.zoom;
    if (onScreen(p, r * 7)) drawStar(ctx, system.star, p.x, p.y, r, time + system.seed);
    if (system.star.radiation > 0 && onScreen(p, r * 3.4)) {
      // The radiation zone a hot star throws, marked so a pilot can skirt it.
      ctx.save();
      ctx.strokeStyle = 'rgba(159,216,255,0.55)';
      ctx.lineWidth = 1.5;
      ctx.setLineDash([3, 9]);
      ctx.lineDashOffset = time * 12;
      ctx.beginPath();
      ctx.arc(p.x, p.y, r * 3.4, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
      label(ctx, `☢ ${system.star.label.toUpperCase()} · RADIATION`, p.x, p.y - r * 3.4 - 8, { size: 11, weight: 800, color: 'rgba(159,216,255,0.85)', align: 'center' });
    }
    if (system.belt && onScreen(p, (system.belt.radius + system.belt.width) * camera.zoom)) {
      for (const rock of system.belt.rocks) {
        const w = rockPosition(system, rock, state.time);
        const q = toScreen(camera, w.x, w.y);
        const rr = rock.size * camera.zoom;
        if (onScreen(q, rr)) drawRock(ctx, rock, q.x, q.y, rr, time);
      }
    }
  }
  for (const world of galaxy.worlds) {
    const p = toScreen(camera, world.x, world.y);
    const r = world.radius * camera.zoom;
    if (!onScreen(p, r * 1.9)) continue;
    const system = galaxy.systems[world.systemId];
    const lx = system.x - world.x;
    const ly = system.y - world.y;
    const ld = Math.hypot(lx, ly) || 1;
    drawWorld(ctx, world, p.x, p.y, r, lx / ld, ly / ld);
    const near = Math.hypot(world.x - ship.x, world.y - ship.y) < world.radius + 1400;
    if (world.signal >= 0 && !world.scanned) {
      const pulse = (time * 0.8) % 1;
      ctx.strokeStyle = `rgba(255,211,107,${0.8 * (1 - pulse)})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(p.x, p.y, r * (1.25 + pulse * 0.6), 0, Math.PI * 2);
      ctx.stroke();
      label(ctx, `≋ SIGNAL · ${galaxy.relics[world.signal].def.label.toUpperCase()}`, p.x, p.y - r * 1.85 - 8, { size: 11, weight: 800, color: '#ffd36b', align: 'center' });
    }
    if (near || world.scanned) {
      const tag = world.scanned ? `${world.name} · ${world.type.label}` : `${world.name} · unscanned`;
      label(ctx, tag, p.x, p.y + r + 16, { size: 12, weight: 600, color: world.scanned ? COLORS.data : COLORS.brass, align: 'center' });
      if (world.skimLeft > 0 && world.scanned) label(ctx, `scoopable ${Math.round(world.skimLeft)} fuel`, p.x, p.y + r + 44, { size: 10, color: COLORS.fuel, align: 'center' });
    }
  }
  for (const anomaly of galaxy.anomalies) {
    const p = toScreen(camera, anomaly.x, anomaly.y);
    if (!onScreen(p, 40)) continue;
    ctx.globalAlpha = anomaly.scanned ? 0.35 : 1;
    drawAnomalyGlyph(ctx, anomaly.type.glyph, p.x, p.y, 40 * Math.max(0.8, camera.zoom), anomaly.type.color, time + anomaly.spin);
    ctx.globalAlpha = 1;
    label(ctx, anomaly.scanned ? anomaly.type.label : `? ${anomaly.name}`, p.x, p.y + 34, { size: 11, weight: 600, color: anomaly.type.color, align: 'center' });
  }
  for (const relic of galaxy.relics) {
    // A relic just recovered stays in view, swelling and fading, while its card is up.
    const landing = relic.recovered && state.card && state.card.ref === relic ? state.card.age / state.card.life : -1;
    if (landing < 0 && (relic.recovered || !(relic.sensed || relic.fixed))) continue;
    const p = toScreen(camera, relic.x, relic.y);
    if (!onScreen(p, 80)) continue;
    const swell = landing < 0 ? 1 : 1.6 + landing * 0.8;
    ctx.globalAlpha = landing < 0 ? 1 : Math.max(0, 1 - landing * 1.1);
    drawRelic(ctx, relic, p.x, p.y, 26 * Math.max(0.8, camera.zoom) * swell, time);
    ctx.globalAlpha = 1;
    label(ctx, relic.def.label, p.x, p.y + 52 * swell, { size: 13, weight: 800, color: relic.def.color, align: 'center' });
  }
  const st = toScreen(camera, galaxy.station.x, galaxy.station.y);
  if (onScreen(st, 300)) {
    drawStation(ctx, st.x, st.y, galaxy.station.radius * camera.zoom, time);
    label(ctx, 'LODESTAR STATION', st.x, st.y + galaxy.station.radius * camera.zoom + 26, { size: 12, weight: 700, color: COLORS.cyan, align: 'center' });
  }
}

/** The ship's drift path for the next seconds under gravity, as fading dots. */
function drawDriftPath(ctx, state, camera) {
  const { ship, galaxy } = state;
  let x = ship.x;
  let y = ship.y;
  let vx = ship.vx;
  let vy = ship.vy;
  const dt = 0.1;
  for (let i = 1; i <= 40; i += 1) {
    const g = gravityAt(galaxy, x, y);
    vx += g.ax * dt;
    vy += g.ay * dt;
    x += vx * dt;
    y += vy * dt;
    if (i % 2) continue;
    const p = toScreen(camera, x, y);
    ctx.fillStyle = `rgba(127,230,255,${0.75 * (1 - i / 42)})`;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 2.2, 0, Math.PI * 2);
    ctx.fill();
  }
}

/** The scanner: brackets on the target, and while scanning a beam, sweep rings and a progress arc. */
function drawScanner(ctx, state, camera, time) {
  const { scan, ship } = state;
  if (!scan.target) return;
  const ref = scan.target.ref;
  const p = toScreen(camera, ref.x, ref.y);
  const r = (scan.target.kind === 'world' ? ref.radius : 40) * camera.zoom + 14;
  const s = toScreen(camera, ship.x, ship.y);
  ctx.save();
  ctx.strokeStyle = COLORS.cyan;
  ctx.lineWidth = 2;
  const k = r * 0.35;
  for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
    ctx.beginPath();
    ctx.moveTo(p.x + sx * r, p.y + sy * (r - k));
    ctx.lineTo(p.x + sx * r, p.y + sy * r);
    ctx.lineTo(p.x + sx * (r - k), p.y + sy * r);
    ctx.stroke();
  }
  if (scan.active || scan.progress > 0) {
    if (scan.active) {
      const beam = ctx.createLinearGradient(s.x, s.y, p.x, p.y);
      beam.addColorStop(0, 'rgba(127,230,255,0.85)');
      beam.addColorStop(1, 'rgba(127,230,255,0.15)');
      ctx.strokeStyle = beam;
      ctx.lineWidth = 1.5;
      for (const off of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(s.x, s.y);
        const a = Math.atan2(p.y - s.y, p.x - s.x) + Math.PI / 2;
        ctx.lineTo(p.x + Math.cos(a) * r * 0.8 * off, p.y + Math.sin(a) * r * 0.8 * off);
        ctx.stroke();
      }
      for (let i = 0; i < 3; i += 1) {
        const t = (time * 1.6 + i / 3) % 1;
        ctx.strokeStyle = `rgba(127,230,255,${0.7 * (1 - t)})`;
        ctx.beginPath();
        ctx.arc(p.x, p.y, r * (0.4 + t * 0.9), 0, Math.PI * 2);
        ctx.stroke();
      }
      // Sweep line across the target.
      ctx.save();
      ctx.beginPath();
      ctx.arc(p.x, p.y, r - 10, 0, Math.PI * 2);
      ctx.clip();
      const sweepY = p.y - r + ((time * 1.8) % 1) * r * 2;
      ctx.fillStyle = 'rgba(127,230,255,0.25)';
      ctx.fillRect(p.x - r, sweepY - 3, r * 2, 6);
      ctx.restore();
    }
    ctx.strokeStyle = 'rgba(255,255,255,0.15)';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(p.x, p.y, r + 10, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = COLORS.cyan;
    ctx.beginPath();
    ctx.arc(p.x, p.y, r + 10, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.min(1, scan.progress));
    ctx.stroke();
    label(ctx, `SCAN ${Math.round(scan.progress * 100)}%`, p.x + r + 18, p.y - r - 2, { size: 13, weight: 700, color: COLORS.cyan, font: FONTS.mono });
  }
  ctx.restore();
}

function drawFx(ctx, state, camera) {
  const { fx } = state;
  for (const ring of fx.rings) {
    const t = ring.age / ring.life;
    const p = toScreen(camera, ring.x, ring.y);
    ctx.strokeStyle = ring.color;
    ctx.globalAlpha = 1 - t;
    ctx.lineWidth = ring.width * (1 - t * 0.5);
    ctx.beginPath();
    ctx.arc(p.x, p.y, ring.radius * camera.zoom * (0.2 + t * 0.8), 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.globalCompositeOperation = 'lighter';
  for (const part of fx.particles) {
    const p = toScreen(camera, part.x, part.y);
    if (!onScreen(p, 4)) continue;
    const t = part.age / part.life;
    ctx.globalAlpha = 1 - t;
    ctx.fillStyle = part.color;
    const size = part.size * (1 - t * 0.5) * Math.max(0.7, camera.zoom);
    ctx.fillRect(p.x - size / 2, p.y - size / 2, size, size);
  }
  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 1;
  for (const f of fx.floaters) {
    const p = toScreen(camera, f.x, f.y);
    ctx.globalAlpha = Math.min(1, (1 - f.age / f.life) * 2);
    label(ctx, f.text, p.x, p.y, { size: 18, weight: 800, color: f.color, align: 'center', font: FONTS.mono });
  }
  ctx.globalAlpha = 1;
}

/** Draws the whole flight view for this frame. */
export function drawFlightView(ctx, state, camera, sky, time) {
  const { ship } = state;
  // An impact jolts the whole view for a moment.
  const shake = state.shake ?? 0;
  if (shake > 0) camera = { ...camera, x: camera.x + (Math.sin(time * 97) * 14 * shake) / camera.zoom, y: camera.y + (Math.cos(time * 83) * 14 * shake) / camera.zoom };
  drawSky(ctx, sky, camera, state.docked ? null : ship, time, VIEW.width, VIEW.height);
  drawStorms(ctx, state, camera, time);
  drawOrbits(ctx, state, camera);
  drawBearings(ctx, state, camera, time);
  drawSystems(ctx, state, camera, time);
  if (!state.docked && state.outcome === null) {
    drawDriftPath(ctx, state, camera);
    drawScanner(ctx, state, camera, time);
  }
  drawFx(ctx, state, camera);
  if (!state.docked && state.outcome !== 'lost') {
    const s = toScreen(camera, ship.x, ship.y);
    const halo = ctx.createRadialGradient(s.x, s.y, 0, s.x, s.y, 46);
    halo.addColorStop(0, 'rgba(255,200,110,0.18)');
    halo.addColorStop(1, 'rgba(255,200,110,0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(s.x, s.y, 46, 0, Math.PI * 2);
    ctx.fill();
    drawSurveyor(ctx, s.x, s.y, ship.angle, Math.max(1.25, camera.zoom * 1.7), { thrusting: ship.thrusting, retro: ship.retro, turning: ship.turning, time });
    // Drift vector: where the ship is actually going, which is not where it points.
    const speed = Math.hypot(ship.vx, ship.vy);
    if (speed > 20) {
      const len = Math.min(90, speed * 0.16);
      const ex = s.x + (ship.vx / speed) * len;
      const ey = s.y + (ship.vy / speed) * len;
      ctx.strokeStyle = 'rgba(127,230,255,0.9)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(s.x, s.y);
      ctx.lineTo(ex, ey);
      ctx.stroke();
      const a = Math.atan2(ship.vy, ship.vx);
      ctx.beginPath();
      ctx.moveTo(ex, ey);
      ctx.lineTo(ex - Math.cos(a - 0.5) * 8, ey - Math.sin(a - 0.5) * 8);
      ctx.moveTo(ex, ey);
      ctx.lineTo(ex - Math.cos(a + 0.5) * 8, ey - Math.sin(a + 0.5) * 8);
      ctx.stroke();
    }
  }
}
