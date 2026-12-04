// The flight HUD, laid out on the 1280 x 720 screen: ship gauges (fuel, hull, life-support days,
// data) top left, the triangulation banner and relic pips top centre with the current objective,
// a sensor minimap top right above the discovery log, navigation and the field guide bottom left,
// context prompts and the scan meter bottom centre, hazard warnings, toasts and the card that
// lands with each discovery.
import { GALAXY, SECONDS_PER_DAY, VIEW, VOLUME_LINE } from '../config.js';
import { HAZARDS, WORLD_TYPES } from '../catalog.js';
import { ringAt } from '../galaxy.js';
import { currentDay, scoopTarget } from '../expedition.js';
import { currentObjective } from '../objective.js';
import { estimateTrip, shipSpeed } from '../ship.js';
import { canDock } from '../station.js';
import { bearingEnd } from '../bearings.js';
import { drawAnomalyGlyph, drawRelic } from './craft-art.js';
import { toScreen } from './flight-view.js';
import { drawWorld } from './planet-art.js';
import { COLORS, FONTS, drawGauge, drawPanel, drawPip, fitText, grouped, label, shortDistance, wrapText } from './theme.js';

const W = VIEW.width;
const H = VIEW.height;

function drawShipPanel(ctx, state) {
  const { ship, stats } = state;
  drawPanel(ctx, 14, 12, 300, 150, `LANTERN SURVEYOR · DAY ${currentDay(state)} · SORTIE ${state.sorties}`);
  drawGauge(ctx, 28, 52, 272, 'FUEL', ship.fuel, stats.maxFuel, COLORS.fuel, `${Math.round(ship.fuel)} / ${stats.maxFuel}`);
  drawGauge(ctx, 28, 80, 272, 'HULL', ship.hull, stats.maxHull, COLORS.hull, `${Math.round(ship.hull)} / ${stats.maxHull}`);
  drawGauge(ctx, 28, 108, 272, 'LIFE SUPPORT', ship.days, stats.maxDays, COLORS.life, `${Math.ceil(ship.days)} days`);
  label(ctx, 'DATA', 28, 146, { size: 11, weight: 700, color: COLORS.dim });
  label(ctx, `${grouped(state.carried)} aboard`, 66, 146, { size: 15, weight: 700, color: COLORS.data, font: FONTS.mono });
  label(ctx, `${grouped(state.banked)} banked`, 300, 146, { size: 13, weight: 700, color: COLORS.brass, align: 'right', font: FONTS.mono });
}

/** The relic row: one pip per relic showing unknown, bearings, fixed or recovered. */
export function drawRelicPips(ctx, galaxy, x, y, spacing) {
  galaxy.relics.forEach((relic, i) => {
    const px = x + i * spacing;
    const color = relic.def.color;
    if (relic.recovered) {
      drawRelic(ctx, relic, px, y, 8, 0);
    } else {
      drawPip(ctx, px, y, 8, relic.bearings.length > 0 ? color : COLORS.faint, relic.fixed);
      const needed = relic.id === 4 ? 4 : 2;
      const tick = 16 / needed;
      for (let b = 0; b < needed; b += 1) {
        ctx.fillStyle = b < relic.bearings.length ? color : 'rgba(255,255,255,0.15)';
        ctx.fillRect(px - 8 + b * tick, y + 12, tick - 2, 3);
      }
    }
  });
}

function drawBanner(ctx, state, objective) {
  const w = 600;
  const x = W / 2 - w / 2;
  drawPanel(ctx, x, 12, w, 90);
  label(ctx, '✦ EVERY FIND CASTS A BEARING · CROSS TWO TO FIX A RELIC ✦', W / 2, 33, { size: 14, weight: 800, color: COLORS.brass, align: 'center' });
  const found = state.galaxy.relics.filter((r) => r.recovered).length;
  label(ctx, `RELICS ${found}/5`, x + 18, 60, { size: 13, weight: 800, color: COLORS.ink });
  drawRelicPips(ctx, state.galaxy, x + 120, 54, 34);
  const named = state.galaxy.relics.find((r) => r.fixed && !r.recovered) ?? state.galaxy.relics.find((r) => r.bearings.length > 0 && !r.recovered);
  if (named) {
    const status = named.fixed ? 'FIXED: fly to the crossing' : named.id === 4 ? `${named.bearings.length}/4 bearings` : '1 of 2 bearings';
    label(ctx, `${named.def.label} · ${status}`, x + w - 18, 60, { size: 12, weight: 700, color: named.def.color, align: 'right' });
  }
  const tone = objective.tone === 'warn' ? COLORS.warn : objective.tone === 'relic' ? '#ffd36b' : COLORS.cyan;
  ctx.fillStyle = 'rgba(255,255,255,0.05)';
  ctx.fillRect(x + 10, 72, w - 20, 22);
  ctx.font = `700 13px ${FONTS.ui}`;
  label(ctx, `NEXT ▶ ${fitText(ctx, objective.text, w - 90)}`, W / 2, 88, { size: 13, weight: 700, color: tone, align: 'center' });
}

/** An arrow at the screen edge toward the objective, when it is out of view. */
function drawObjectiveMarker(ctx, state, camera, objective, time) {
  if (!objective.target) return;
  const color = objective.tone === 'warn' ? COLORS.warn : objective.tone === 'relic' ? '#ffd36b' : COLORS.cyan;
  drawEdgeArrow(ctx, state, camera, objective.target, objective.target.label, color, time);
}

/** The course plotted on the chart: a ring on it in view, an edge arrow otherwise. */
function drawCourseMarker(ctx, state, camera, time) {
  const course = state.waypoint;
  if (!course) return;
  const p = toScreen(camera, course.x, course.y);
  ctx.strokeStyle = COLORS.cyan;
  ctx.lineWidth = 2;
  ctx.setLineDash([6, 6]);
  ctx.beginPath();
  ctx.arc(p.x, p.y, 26 + Math.sin(time * 4) * 3, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  drawEdgeArrow(ctx, state, camera, course, 'COURSE', '#bdf3ff', time);
}

/** An arrow on an inner frame of the screen pointing at an off-screen `target`, with its label and range. */
function drawEdgeArrow(ctx, state, camera, target, name, color, time) {
  const p = toScreen(camera, target.x, target.y);
  const dist = Math.hypot(target.x - state.ship.x, target.y - state.ship.y);
  const margin = 70;
  const inside = p.x > margin && p.x < W - margin && p.y > 100 && p.y < H - 60;
  if (inside) return;
  const cx = W / 2;
  const cy = H / 2;
  const a = Math.atan2(p.y - cy, p.x - cx);
  const rx = W / 2 - 330;
  const ry = H / 2 - 120;
  const t = Math.min(rx / Math.abs(Math.cos(a) || 1e-6), ry / Math.abs(Math.sin(a) || 1e-6));
  const ex = cx + Math.cos(a) * t;
  const ey = cy + Math.sin(a) * t;
  ctx.save();
  ctx.translate(ex, ey);
  ctx.rotate(a);
  ctx.fillStyle = color;
  ctx.globalAlpha = 0.75 + Math.sin(time * 5) * 0.25;
  ctx.beginPath();
  ctx.moveTo(14, 0);
  ctx.lineTo(-6, -9);
  ctx.lineTo(-2, 0);
  ctx.lineTo(-6, 9);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  label(ctx, `${name} · ${shortDistance(dist)}`, ex - Math.cos(a) * 26, ey - Math.sin(a) * 26 + 4, { size: 11, weight: 700, color, align: 'center' });
}

function drawMinimap(ctx, state, time) {
  const { galaxy, ship } = state;
  const cx = W - 108;
  const cy = 104;
  const R = 92;
  const range = 7000;
  const k = R / range;
  drawPanel(ctx, W - 214, 12, 200, 196);
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy + 4, R, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(3,6,18,0.9)';
  ctx.fill();
  ctx.clip();
  const mx = (x) => cx + (x - ship.x) * k;
  const my = (y) => cy + 4 + (y - ship.y) * k;
  ctx.strokeStyle = 'rgba(242,196,109,0.18)';
  ctx.lineWidth = 1;
  for (const ring of GALAXY.rings) {
    ctx.beginPath();
    ctx.arc(mx(0), my(0), ring.inner * k, 0, Math.PI * 2);
    ctx.stroke();
  }
  for (const storm of galaxy.storms) {
    ctx.fillStyle = 'rgba(170,110,255,0.18)';
    ctx.beginPath();
    ctx.arc(mx(storm.x), my(storm.y), storm.radius * k, 0, Math.PI * 2);
    ctx.fill();
  }
  for (const relic of galaxy.relics) {
    if (relic.recovered) continue;
    for (const b of relic.bearings) {
      const e = bearingEnd(b);
      ctx.strokeStyle = relic.def.color;
      ctx.globalAlpha = 0.8;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(mx(b.x), my(b.y));
      ctx.lineTo(mx(e.x), my(e.y));
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    if (relic.fixed || relic.sensed) {
      ctx.strokeStyle = relic.def.color;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(mx(relic.x), my(relic.y), 5 + Math.sin(time * 4) * 1.5, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
  for (const system of galaxy.systems) {
    if (!system.known) continue;
    ctx.fillStyle = system.star.color;
    ctx.beginPath();
    ctx.arc(mx(system.x), my(system.y), 3, 0, Math.PI * 2);
    ctx.fill();
  }
  for (const world of galaxy.worlds) {
    if (!world.known) continue;
    ctx.fillStyle = world.scanned ? COLORS.data : world.signal >= 0 ? '#ffd36b' : COLORS.brass;
    ctx.fillRect(mx(world.x) - 1.5, my(world.y) - 1.5, 3, 3);
  }
  for (const anomaly of galaxy.anomalies) {
    if (!anomaly.known || anomaly.scanned) continue;
    ctx.fillStyle = anomaly.type.color;
    ctx.fillRect(mx(anomaly.x) - 2, my(anomaly.y) - 2, 4, 4);
  }
  ctx.strokeStyle = COLORS.cyan;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(mx(0), my(0), 4, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
  // The ship at the centre.
  ctx.save();
  ctx.translate(cx, cy + 4);
  ctx.rotate(ship.angle);
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.moveTo(7, 0);
  ctx.lineTo(-5, -4);
  ctx.lineTo(-3, 0);
  ctx.lineTo(-5, 4);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  ctx.strokeStyle = COLORS.brassDim;
  ctx.beginPath();
  ctx.arc(cx, cy + 4, R, 0, Math.PI * 2);
  ctx.stroke();
  label(ctx, 'SENSORS 7k', W - 202, 30, { size: 10, weight: 700, color: COLORS.brass });
  label(ctx, '[M] CHART', W - 26, 30, { size: 10, weight: 700, color: COLORS.dim, align: 'right' });
}

/** The little mark before a log line: a disc for a world, a diamond for a relic, a ray for a bearing. */
function drawLogMark(ctx, kind, x, y, color) {
  ctx.fillStyle = color;
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.5;
  if (kind === 'relic') drawPip(ctx, x, y, 4, color, true);
  else if (kind === 'signal') {
    ctx.beginPath();
    ctx.moveTo(x - 4, y + 3);
    ctx.lineTo(x + 4, y - 3);
    ctx.stroke();
  } else if (kind === 'warn') {
    ctx.beginPath();
    ctx.moveTo(x, y - 4);
    ctx.lineTo(x + 4, y + 3);
    ctx.lineTo(x - 4, y + 3);
    ctx.closePath();
    ctx.fill();
  } else if (kind === 'event') ctx.fillRect(x - 3, y - 3, 6, 6);
  else {
    ctx.beginPath();
    ctx.arc(x, y, 3, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawLog(ctx, state) {
  const x = W - 314;
  const y = 216;
  const w = 300;
  const rows = 9;
  drawPanel(ctx, x, y, w, 32 + rows * 23, 'DISCOVERY LOG');
  const entries = state.log.slice(0, rows);
  entries.forEach((entry, i) => {
    const ry = y + 46 + i * 23;
    const fresh = Math.max(0, 1 - entry.age / 1.5);
    if (fresh > 0) {
      ctx.fillStyle = `rgba(255,255,255,${0.12 * fresh})`;
      ctx.fillRect(x + 6, ry - 13, w - 12, 19);
    }
    label(ctx, `D${entry.day}`, x + 10, ry, { size: 10, weight: 700, color: COLORS.dim, font: FONTS.mono });
    drawLogMark(ctx, entry.kind, x + 38, ry - 4, entry.color);
    ctx.font = `600 12.5px ${FONTS.ui}`;
    const valueText = entry.value > 0 ? `+${entry.value}` : '';
    const room = w - 58 - (valueText ? 40 : 0);
    label(ctx, fitText(ctx, entry.text, room), x + 44, ry, { size: 12.5, weight: 600, color: entry.color });
    if (valueText) label(ctx, valueText, x + w - 12, ry, { size: 11, weight: 700, color: COLORS.brass, align: 'right', font: FONTS.mono });
  });
}

function drawNavPanel(ctx, state) {
  const { ship, stats, galaxy } = state;
  const x = 14;
  const y = H - 132;
  drawPanel(ctx, x, y, 300, 104, 'NAVIGATION');
  const ring = GALAXY.rings[ringAt(ship.x, ship.y)];
  label(ctx, `${ring.label.toUpperCase()} · DATA ×${ring.valueScale}`, x + 288, y + 19, { size: 11, weight: 800, color: COLORS.ink, align: 'right' });
  const speed = shipSpeed(ship);
  const heading = ((Math.atan2(ship.vy, ship.vx) * 180) / Math.PI + 450) % 360;
  label(ctx, 'DRIFT', x + 14, y + 46, { size: 10, weight: 700, color: COLORS.dim });
  label(ctx, `${Math.round(speed)} u/s`, x + 56, y + 46, { size: 14, weight: 700, color: COLORS.cyan, font: FONTS.mono });
  label(ctx, `HEADING ${String(Math.round(heading)).padStart(3, '0')}°`, x + 286, y + 46, { size: 12, weight: 700, color: COLORS.ink, align: 'right', font: FONTS.mono });
  const home = estimateTrip(ship, stats, galaxy.station.x, galaxy.station.y, SECONDS_PER_DAY);
  const enough = ship.fuel >= home.fuel && ship.days >= home.days;
  label(ctx, 'HOME', x + 14, y + 70, { size: 10, weight: 700, color: COLORS.dim });
  label(ctx, `${shortDistance(home.dist)} u · ≈${Math.ceil(home.fuel)} fuel · ${Math.ceil(home.days)} d`, x + 56, y + 70, { size: 12, weight: 700, color: enough ? COLORS.life : COLORS.warn, font: FONTS.mono });
  label(ctx, 'GUIDE', x + 14, y + 92, { size: 10, weight: 700, color: COLORS.dim });
  WORLD_TYPES.forEach((type, i) => {
    const found = state.guide.includes(type.id);
    ctx.fillStyle = found ? type.ramp[3] : 'rgba(255,255,255,0.08)';
    ctx.beginPath();
    ctx.arc(x + 64 + i * 17, y + 88, 6, 0, Math.PI * 2);
    ctx.fill();
    if (!found) {
      ctx.strokeStyle = 'rgba(255,255,255,0.2)';
      ctx.stroke();
    }
  });
  label(ctx, `${state.guide.length}/${WORLD_TYPES.length}`, x + 286, y + 92, { size: 11, weight: 700, color: COLORS.ink, align: 'right', font: FONTS.mono });
}

function drawPrompts(ctx, state) {
  const { scan } = state;
  const x = W / 2;
  const y = H - 74;
  const lines = [];
  if (scan.target) {
    const ref = scan.target.ref;
    const name = scan.target.kind === 'world' ? ref.name : scan.target.kind === 'anomaly' ? `${ref.name} (anomaly)` : ref.def.label;
    const steadyText = scan.steadiness < 0.3 ? 'TOO FAST · brake [S] to scan' : 'steady';
    drawPanel(ctx, x - 190, y - 22, 380, 52);
    label(ctx, `[SPACE] SCAN ${name}`, x - 176, y - 2, { size: 13, weight: 700, color: COLORS.cyan });
    label(ctx, steadyText, x + 176, y - 2, { size: 11, weight: 700, color: scan.steadiness < 0.3 ? COLORS.warn : COLORS.life, align: 'right' });
    ctx.fillStyle = 'rgba(255,255,255,0.1)';
    ctx.fillRect(x - 176, y + 8, 352, 8);
    ctx.fillStyle = COLORS.cyan;
    ctx.fillRect(x - 176, y + 8, 352 * Math.min(1, scan.progress), 8);
  }
  const scoop = scoopTarget(state);
  if (scoop && state.ship.fuel < state.stats.maxFuel - 1) lines.push({ text: `[F] SCOOP FUEL from ${scoop.ref.name} (${Math.round(scoop.ref.skimLeft)} left)`, color: COLORS.fuel });
  if (canDock(state)) lines.push({ text: '[F] DOCK at Lodestar Station: bank data, refuel, upgrade', color: COLORS.life });
  else if (Math.hypot(state.ship.x, state.ship.y) < 700 && state.ship.vx * -state.ship.x + state.ship.vy * -state.ship.y > 0) lines.push({ text: 'Slow down near the station, then [F] to dock', color: COLORS.dim });
  if (state.ship.fuel <= 0.5) lines.push({ text: '[R] TOW HOME: tanks dry (lose carried data)', color: COLORS.warn });
  lines.forEach((line, i) => {
    label(ctx, line.text, x, y - 34 - i * 20, { size: 13, weight: 700, color: line.color, align: 'center' });
  });
}

function drawHazards(ctx, state, time) {
  let i = 0;
  for (const [key, hazard] of Object.entries(HAZARDS)) {
    if (!state.hazards[key]) continue;
    const x = W / 2 - 150 + i * 150;
    const y = 110;
    ctx.globalAlpha = 0.7 + 0.3 * Math.sin(time * 8);
    ctx.fillStyle = 'rgba(40,10,10,0.75)';
    ctx.fillRect(x - 68, y, 136, 20);
    ctx.strokeStyle = hazard.color;
    ctx.strokeRect(x - 68, y, 136, 20);
    label(ctx, `⚠ ${hazard.label}`, x, y + 14, { size: 11, weight: 800, color: hazard.color, align: 'center' });
    ctx.globalAlpha = 1;
    i += 1;
  }
}

function drawToasts(ctx, state) {
  state.toasts.slice(-2).forEach((toast, i) => {
    const t = toast.age / toast.life;
    const alpha = Math.min(1, toast.age * 4, (1 - t) * 4);
    const y = 172 + i * 44;
    ctx.globalAlpha = alpha;
    ctx.font = `800 20px ${FONTS.title}`;
    const w = ctx.measureText(toast.text).width + 60;
    ctx.fillStyle = 'rgba(6,8,20,0.82)';
    ctx.fillRect(W / 2 - w / 2, y - 26, w, 38);
    ctx.fillStyle = toast.color;
    ctx.fillRect(W / 2 - w / 2, y - 26, w, 2);
    ctx.fillRect(W / 2 - w / 2, y + 10, w, 2);
    label(ctx, toast.text, W / 2, y, { size: 20, weight: 800, color: toast.color, align: 'center', font: FONTS.title });
    ctx.globalAlpha = 1;
  });
}

/** The card that lands with a discovery: portrait, name, type, traits, value, bearing. */
export function drawDiscoveryCard(ctx, state, time, x = 14, y = 172) {
  const card = state.card;
  if (!card) return;
  const slide = Math.min(1, card.age * 5);
  const fade = Math.min(1, (card.life - card.age) * 2.5);
  ctx.save();
  ctx.globalAlpha = Math.max(0, fade);
  ctx.translate((slide - 1) * 60, 0);
  const w = 300;
  const h = 196;
  drawPanel(ctx, x, y, w, h, card.kind === 'relic' ? 'RELIC RECOVERED' : card.kind === 'anomaly' ? 'ANOMALY RESOLVED' : 'WORLD DISCOVERED');
  const px = x + 62;
  const py = y + 96;
  if (card.kind === 'world') {
    const world = card.ref;
    drawWorld(ctx, world, px, py, 44, -0.7, -0.5);
    label(ctx, world.name, x + 124, y + 52, { size: 17, weight: 700, color: COLORS.ink, font: FONTS.title });
    label(ctx, world.type.label.toUpperCase(), x + 124, y + 72, { size: 11, weight: 800, color: world.type.air ?? COLORS.dim });
    label(ctx, world.type.trait, x + 124, y + 90, { size: 12, color: COLORS.dim });
    if (world.type.skim > 0) label(ctx, `Scoop ${world.type.skim} fuel [F]`, x + 124, y + 108, { size: 12, weight: 600, color: COLORS.fuel });
    if (card.firstOfKind) label(ctx, `NEW TYPE · field guide ${state.guide.length}/10 · ×1.5`, x + 124, y + 126, { size: 11, weight: 700, color: COLORS.life });
    if (card.find) label(ctx, `◆ ${card.find.label}: ${card.find.text}`, x + 16, y + 146, { size: 12, weight: 800, color: card.find.color });
    if (world.signal >= 0) {
      const relic = state.galaxy.relics[world.signal];
      label(ctx, `≋ Bearing cast → ${relic.def.label}`, x + 16, y + 166, { size: 13, weight: 800, color: relic.def.color });
    } else label(ctx, `${GALAXY.rings[state.galaxy.systems[world.systemId].ring].label} world`, x + 16, y + 166, { size: 12, color: COLORS.dim });
  } else if (card.kind === 'anomaly') {
    const anomaly = card.ref;
    drawAnomalyGlyph(ctx, anomaly.type.glyph, px, py, 64, anomaly.type.color, time);
    label(ctx, anomaly.type.label, x + 124, y + 56, { size: 17, weight: 700, color: COLORS.ink, font: FONTS.title });
    label(ctx, anomaly.name, x + 124, y + 76, { size: 11, weight: 800, color: anomaly.type.color });
    ctx.font = `400 12px ${FONTS.ui}`;
    wrapText(ctx, anomaly.type.text, 166).forEach((line, i) => label(ctx, line, x + 124, y + 96 + i * 16, { size: 12, color: COLORS.dim }));
  } else {
    const relic = card.ref;
    drawRelic(ctx, relic, px, py, 26, time);
    label(ctx, relic.def.label, x + 124, y + 56, { size: 18, weight: 700, color: relic.def.color, font: FONTS.title });
    ctx.font = `600 12px ${FONTS.ui}`;
    wrapText(ctx, relic.def.perk, 166).forEach((line, i) => label(ctx, line, x + 124, y + 80 + i * 16, { size: 12, weight: 600, color: COLORS.ink }));
    label(ctx, relic.id < 4 ? '≋ It sings a bearing to the Heart' : 'The Lodestar Heart is found', x + 16, y + 166, { size: 13, weight: 800, color: relic.def.color });
  }
  label(ctx, `+${card.data} DATA`, x + w - 16, y + h - 12, { size: 18, weight: 800, color: COLORS.brass, align: 'right', font: FONTS.mono });
  ctx.restore();
}

function drawFooter(ctx) {
  ctx.fillStyle = 'rgba(4,6,16,0.75)';
  ctx.fillRect(0, H - 20, W, 20);
  label(ctx, `LODESTAR DRIFT · ${VOLUME_LINE}`, 12, H - 6, { size: 11, weight: 700, color: COLORS.brass });
  label(ctx, 'W/S thrust·brake  A/D turn  SPACE scan  F scoop/dock  M chart  P pause', W - 12, H - 6, { size: 11, color: COLORS.dim, align: 'right' });
}

/** Draws the whole flight HUD over the flight view. */
export function drawHud(ctx, state, camera, time) {
  // A discovery lands with a flash; a hit bleeds red at the edges.
  if (state.card && state.card.age < 0.35) {
    ctx.fillStyle = `rgba(255,248,225,${(0.35 - state.card.age) * 0.9})`;
    ctx.fillRect(0, 0, W, H);
  }
  if ((state.shake ?? 0) > 0.05) {
    const edge = ctx.createRadialGradient(W / 2, H / 2, H * 0.35, W / 2, H / 2, W * 0.65);
    edge.addColorStop(0, 'rgba(255,60,60,0)');
    edge.addColorStop(1, `rgba(255,60,60,${0.35 * state.shake})`);
    ctx.fillStyle = edge;
    ctx.fillRect(0, 0, W, H);
  }
  const objective = currentObjective(state);
  drawObjectiveMarker(ctx, state, camera, objective, time);
  drawCourseMarker(ctx, state, camera, time);
  drawShipPanel(ctx, state);
  drawBanner(ctx, state, objective);
  drawHazards(ctx, state, time);
  drawMinimap(ctx, state, time);
  drawLog(ctx, state);
  drawNavPanel(ctx, state);
  drawPrompts(ctx, state);
  drawToasts(ctx, state);
  drawDiscoveryCard(ctx, state, time);
  drawFooter(ctx);
}
