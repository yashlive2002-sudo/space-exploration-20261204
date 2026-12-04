// The star chart [M]: the whole galaxy on one sheet over its nebula, with the three depth rings
// and their pay multipliers, every known system and world, anomalies, ion storms, the bearing
// lines and their crossings, the ship's life-support range, and a side panel of relics, the field
// guide and the survey totals. A click plots a course and prices the trip in fuel and days.
import { GALAXY, SECONDS_PER_DAY, VIEW } from '../config.js';
import { WORLD_TYPES } from '../catalog.js';
import { bearingEnd } from '../bearings.js';
import { currentDay } from '../expedition.js';
import { estimateTrip } from '../ship.js';
import { NEBULA_SPAN } from './sky.js';
import { drawAnomalyGlyph, drawRelic } from './craft-art.js';
import { COLORS, FONTS, drawPanel, drawPip, fitText, grouped, label, shortDistance } from './theme.js';

/** The chart sheet's square on screen. */
export const CHART_BOX = { x: 20, y: 20, size: 680 };

const SCALE = CHART_BOX.size / (GALAXY.radius * 2.1);
const CX = CHART_BOX.x + CHART_BOX.size / 2;
const CY = CHART_BOX.y + CHART_BOX.size / 2;

/** World point to chart point. */
export function chartPoint(x, y) {
  return { x: CX + x * SCALE, y: CY + y * SCALE };
}

/** Chart point back to world point (for plotting a course with a click). */
export function chartToWorld(px, py) {
  return { x: (px - CX) / SCALE, y: (py - CY) / SCALE };
}

/** True when a logical-screen point lies on the chart sheet. */
export function insideChart(px, py) {
  return px >= CHART_BOX.x && px <= CHART_BOX.x + CHART_BOX.size && py >= CHART_BOX.y && py <= CHART_BOX.y + CHART_BOX.size;
}

function drawSheet(ctx, sky) {
  const { x, y, size } = CHART_BOX;
  ctx.fillStyle = '#04050d';
  ctx.fillRect(x, y, size, size);
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, size, size);
  ctx.clip();
  const span = NEBULA_SPAN * SCALE;
  ctx.globalAlpha = 0.85;
  ctx.drawImage(sky.nebula, CX - span / 2, CY - span / 2, span, span);
  ctx.globalAlpha = 1;
  // A fine grid like a surveyor's plotting sheet.
  ctx.strokeStyle = 'rgba(242,196,109,0.07)';
  ctx.lineWidth = 1;
  for (let g = 0; g <= size; g += 40) {
    ctx.beginPath();
    ctx.moveTo(x + g, y);
    ctx.lineTo(x + g, y + size);
    ctx.moveTo(x, y + g);
    ctx.lineTo(x + size, y + g);
    ctx.stroke();
  }
  ctx.restore();
  ctx.strokeStyle = COLORS.panelEdge;
  ctx.strokeRect(x, y, size, size);
}

function drawRings(ctx) {
  GALAXY.rings.forEach((ring) => {
    ctx.strokeStyle = 'rgba(242,196,109,0.28)';
    ctx.setLineDash([3, 6]);
    ctx.beginPath();
    ctx.arc(CX, CY, ring.outer * SCALE, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    label(ctx, `${ring.label.toUpperCase()} ×${ring.valueScale}`, CX, CY - ring.outer * SCALE + 13, { size: 10, weight: 800, color: 'rgba(242,196,109,0.75)', align: 'center' });
  });
}

function drawBodies(ctx, state, time) {
  const { galaxy } = state;
  for (const storm of galaxy.storms) {
    const p = chartPoint(storm.x, storm.y);
    const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, storm.radius * SCALE);
    g.addColorStop(0, 'rgba(170,110,255,0.35)');
    g.addColorStop(1, 'rgba(170,110,255,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(p.x, p.y, storm.radius * SCALE, 0, Math.PI * 2);
    ctx.fill();
  }
  for (const system of galaxy.systems) {
    const p = chartPoint(system.x, system.y);
    if (!system.known) {
      ctx.fillStyle = 'rgba(200,200,220,0.35)';
      ctx.beginPath();
      ctx.arc(p.x, p.y, 2.5, 0, Math.PI * 2);
      ctx.fill();
      label(ctx, '?', p.x + 6, p.y + 4, { size: 11, weight: 700, color: COLORS.faint });
      continue;
    }
    const glow = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, 14);
    glow.addColorStop(0, system.star.color);
    glow.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 14, 0, Math.PI * 2);
    ctx.fill();
    let scanned = 0;
    for (const id of system.worldIds) {
      const world = galaxy.worlds[id];
      if (world.scanned) scanned += 1;
      if (!world.known) continue;
      const w = chartPoint(world.x, world.y);
      ctx.strokeStyle = 'rgba(255,255,255,0.08)';
      ctx.beginPath();
      ctx.arc(p.x, p.y, world.orbit * SCALE, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = world.scanned ? world.type.ramp[3] : 'rgba(242,196,109,0.6)';
      ctx.beginPath();
      ctx.arc(w.x, w.y, world.type.style === 'gas' ? 3.2 : 2.4, 0, Math.PI * 2);
      ctx.fill();
      if (world.signal >= 0 && !world.scanned) {
        ctx.strokeStyle = '#ffd36b';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(w.x, w.y, 5 + Math.sin(time * 4) * 1.2, 0, Math.PI * 2);
        ctx.stroke();
        ctx.lineWidth = 1;
      }
    }
    if (system.belt) {
      ctx.strokeStyle = 'rgba(255,176,122,0.3)';
      ctx.setLineDash([1, 3]);
      ctx.beginPath();
      ctx.arc(p.x, p.y, system.belt.radius * SCALE, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    label(ctx, system.name, p.x, p.y - 16, { size: 11, weight: 700, color: COLORS.ink, align: 'center' });
    label(ctx, `${scanned}/${system.worldIds.length}`, p.x, p.y + 24, { size: 10, weight: 700, color: scanned === system.worldIds.length ? COLORS.life : COLORS.dim, align: 'center', font: FONTS.mono });
  }
  for (const anomaly of galaxy.anomalies) {
    if (!anomaly.known) continue;
    const p = chartPoint(anomaly.x, anomaly.y);
    ctx.globalAlpha = anomaly.scanned ? 0.35 : 1;
    drawAnomalyGlyph(ctx, anomaly.type.glyph, p.x, p.y, 14, anomaly.type.color, time);
    ctx.globalAlpha = 1;
  }
  const home = chartPoint(galaxy.station.x, galaxy.station.y);
  ctx.strokeStyle = COLORS.cyan;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(home.x, home.y, 6, 0, Math.PI * 2);
  ctx.stroke();
  label(ctx, 'LODESTAR STATION', home.x, home.y + 18, { size: 10, weight: 800, color: COLORS.cyan, align: 'center' });
}

function drawRelicLines(ctx, state, time) {
  for (const relic of state.galaxy.relics) {
    for (const b of relic.bearings) {
      if (relic.recovered) continue;
      const a = chartPoint(b.x, b.y);
      const e = chartPoint(bearingEnd(b).x, bearingEnd(b).y);
      ctx.strokeStyle = relic.def.color;
      ctx.lineWidth = 1.8;
      ctx.setLineDash([7, 5]);
      ctx.lineDashOffset = -time * 20;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(e.x, e.y);
      ctx.stroke();
      ctx.setLineDash([]);
      drawPip(ctx, a.x, a.y, 4, relic.def.color, true);
    }
    const p = chartPoint(relic.x, relic.y);
    if (relic.recovered) {
      drawRelic(ctx, relic, p.x, p.y, 7, time);
    } else if (relic.fixed) {
      ctx.strokeStyle = relic.def.color;
      ctx.lineWidth = 2;
      const r = 10 + Math.sin(time * 4) * 2;
      ctx.beginPath();
      ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
      ctx.moveTo(p.x - r - 6, p.y);
      ctx.lineTo(p.x + r + 6, p.y);
      ctx.moveTo(p.x, p.y - r - 6);
      ctx.lineTo(p.x, p.y + r + 6);
      ctx.stroke();
      label(ctx, relic.def.label, p.x, p.y - r - 10, { size: 11, weight: 800, color: relic.def.color, align: 'center' });
    } else if (relic.sensed) {
      ctx.strokeStyle = relic.def.color;
      ctx.setLineDash([2, 3]);
      ctx.beginPath();
      ctx.arc(p.x, p.y, 16, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }
  }
}

function drawShipMarks(ctx, state, waypoint) {
  const { ship, stats } = state;
  const p = chartPoint(ship.x, ship.y);
  // Reach on life support: every point inside this ellipse (its foci the ship and the station)
  // can be visited on the way home before the days run out.
  const cruise = stats.maxSpeed * 0.8;
  const budget = ship.days * SECONDS_PER_DAY * cruise;
  const home = chartPoint(state.galaxy.station.x, state.galaxy.station.y);
  const focal = Math.hypot(ship.x - state.galaxy.station.x, ship.y - state.galaxy.station.y);
  if (budget > focal) {
    const a = (budget / 2) * SCALE;
    const c = (focal / 2) * SCALE;
    const b = Math.sqrt(Math.max(0, a * a - c * c));
    const tilt = Math.atan2(home.y - p.y, home.x - p.x);
    ctx.fillStyle = 'rgba(125,255,196,0.05)';
    ctx.strokeStyle = 'rgba(125,255,196,0.6)';
    ctx.setLineDash([5, 5]);
    ctx.beginPath();
    ctx.ellipse((p.x + home.x) / 2, (p.y + home.y) / 2, a, b, tilt, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.setLineDash([]);
    // The label sits at the end of the minor axis on the left, clear of the course line.
    const side = Math.cos(tilt + Math.PI / 2) < 0 ? 1 : -1;
    const lx = (p.x + home.x) / 2 + Math.cos(tilt + Math.PI / 2) * b * side;
    const ly = (p.y + home.y) / 2 + Math.sin(tilt + Math.PI / 2) * b * side;
    label(ctx, 'REACH & RETURN', lx, ly - 4, { size: 10, weight: 800, color: 'rgba(125,255,196,0.95)', align: 'center' });
    label(ctx, 'ON LIFE SUPPORT', lx, ly + 8, { size: 10, weight: 800, color: 'rgba(125,255,196,0.95)', align: 'center' });
  } else {
    label(ctx, 'LIFE SUPPORT TOO LOW TO RETURN', p.x, p.y - 18, { size: 11, weight: 800, color: COLORS.warn, align: 'center' });
  }
  if (waypoint) {
    const w = chartPoint(waypoint.x, waypoint.y);
    const trip = estimateTrip(ship, stats, waypoint.x, waypoint.y, SECONDS_PER_DAY);
    ctx.strokeStyle = COLORS.cyan;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
    ctx.lineTo(w.x, w.y);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(w.x, w.y, 6, 0, Math.PI * 2);
    ctx.stroke();
    const ok = trip.fuel <= ship.fuel && trip.days <= ship.days;
    label(ctx, `COURSE ${shortDistance(trip.dist)} u · ${Math.ceil(trip.fuel)} fuel · ${Math.ceil(trip.days)} d`, w.x, w.y + 34, { size: 11, weight: 800, color: ok ? COLORS.cyan : COLORS.warn, align: 'center', font: FONTS.mono });
  }
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(ship.angle);
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.moveTo(9, 0);
  ctx.lineTo(-6, -5);
  ctx.lineTo(-3, 0);
  ctx.lineTo(-6, 5);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  const speed = Math.hypot(ship.vx, ship.vy);
  if (speed > 10) {
    ctx.strokeStyle = COLORS.cyan;
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
    ctx.lineTo(p.x + ship.vx * SCALE * 6, p.y + ship.vy * SCALE * 6);
    ctx.stroke();
  }
}

function relicStatus(relic) {
  if (relic.recovered) return { text: 'RECOVERED', color: relic.def.color };
  if (relic.fixed) return { text: 'FIXED · go!', color: relic.def.color };
  if (relic.id === 4) return { text: `${relic.bearings.length}/4 bearings`, color: relic.bearings.length ? '#ffd36b' : COLORS.faint };
  if (relic.bearings.length === 1) return { text: '1 bearing', color: '#ffd36b' };
  if (relic.sensed) return { text: 'faint signal', color: COLORS.dim };
  return { text: 'unknown', color: COLORS.faint };
}

function drawSidePanel(ctx, state) {
  const { galaxy } = state;
  const x = 716;
  const w = VIEW.width - x - 16;
  drawPanel(ctx, x, 20, w, 268, `STAR CHART · DAY ${currentDay(state)}`);
  label(ctx, 'RELICS: cross two bearings to fix each one', x + 14, 62, { size: 12, weight: 700, color: COLORS.brass });
  galaxy.relics.forEach((relic, i) => {
    const y = 90 + i * 38;
    const status = relicStatus(relic);
    drawPip(ctx, x + 24, y - 4, 7, relic.bearings.length || relic.recovered ? relic.def.color : COLORS.faint, relic.fixed || relic.recovered);
    label(ctx, relic.def.label, x + 42, y, { size: 14, weight: 700, color: relic.recovered || relic.fixed ? relic.def.color : COLORS.ink, font: FONTS.title });
    label(ctx, status.text, x + w - 14, y, { size: 12, weight: 700, color: status.color, align: 'right' });
    ctx.font = `400 11px ${FONTS.ui}`;
    const hint = relic.id === 4 ? 'Each relic recovered casts a bearing here' : relic.def.perk;
    label(ctx, fitText(ctx, hint, w - 60), x + 42, y + 15, { size: 11, color: COLORS.dim });
  });

  drawPanel(ctx, x, 300, w, 150, 'FIELD GUIDE · 10 WORLD TYPES');
  WORLD_TYPES.forEach((type, i) => {
    const col = i % 2;
    const row = Math.floor(i / 2);
    const px = x + 22 + col * (w / 2);
    const py = 340 + row * 21;
    const found = state.guide.includes(type.id);
    ctx.fillStyle = found ? type.ramp[3] : 'rgba(255,255,255,0.08)';
    ctx.beginPath();
    ctx.arc(px, py - 4, 6, 0, Math.PI * 2);
    ctx.fill();
    label(ctx, found ? type.label : '— unseen —', px + 14, py, { size: 12, weight: found ? 600 : 400, color: found ? COLORS.ink : COLORS.faint });
  });

  drawPanel(ctx, x, 462, w, 120, 'SURVEY');
  const scanned = galaxy.worlds.filter((w2) => w2.scanned).length;
  const anomalies = galaxy.anomalies.filter((a) => a.scanned).length;
  const known = galaxy.systems.filter((s) => s.known).length;
  const rows = [
    ['Worlds scanned', `${scanned} / ${galaxy.worlds.length}`],
    ['Anomalies resolved', `${anomalies} / ${galaxy.anomalies.length}`],
    ['Systems charted', `${known} / ${galaxy.systems.length}`],
    ['Data charted', grouped(state.charted)],
  ];
  rows.forEach(([name, value], i) => {
    label(ctx, name, x + 14, 504 + i * 20, { size: 12, color: COLORS.dim });
    label(ctx, value, x + w - 14, 504 + i * 20, { size: 13, weight: 700, color: COLORS.ink, align: 'right', font: FONTS.mono });
  });

  drawPanel(ctx, x, 594, w, 106, 'LEGEND');
  const legend = [
    ['#ffd36b', 'signal world: its scan casts a bearing'],
    [COLORS.cyan, 'click the chart to plot a course'],
    ['rgba(125,255,196,0.9)', 'reach & return on life support'],
    ['#c9a2ff', 'ion storm: drag, slow scans'],
  ];
  legend.forEach(([color, text], i) => {
    ctx.fillStyle = color;
    ctx.fillRect(x + 16, 628 + i * 18, 10, 10);
    label(ctx, text, x + 34, 637 + i * 18, { size: 11, color: COLORS.ink });
  });
}

/** Draws the star chart screen. */
export function drawChart(ctx, state, sky, waypoint, time) {
  ctx.fillStyle = '#05060f';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  drawSheet(ctx, sky);
  ctx.save();
  ctx.beginPath();
  ctx.rect(CHART_BOX.x, CHART_BOX.y, CHART_BOX.size, CHART_BOX.size);
  ctx.clip();
  drawRings(ctx);
  drawBodies(ctx, state, time);
  drawRelicLines(ctx, state, time);
  drawShipMarks(ctx, state, waypoint);
  ctx.restore();
  drawSidePanel(ctx, state);
  label(ctx, '[M] back to flight · click to plot a course', CHART_BOX.x + 10, CHART_BOX.y + CHART_BOX.size - 10, { size: 11, weight: 700, color: COLORS.dim });
}
