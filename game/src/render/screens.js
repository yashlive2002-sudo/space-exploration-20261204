// The screens around the flight: the title (how to play and what the galaxy holds), Lodestar
// Station's upgrade bay with its 18 upgrades, the pause card, and the ending (lost or the Heart
// recovered) with the expedition's ledger.
import { VIEW, VOLUME_LINE } from '../config.js';
import { UPGRADES, nextUpgradeCost } from '../station.js';
import { currentDay } from '../expedition.js';
import { drawRelicPips } from './hud.js';
import { drawStation as drawStationArt, drawSurveyor } from './craft-art.js';
import { drawWorld } from './planet-art.js';
import { COLORS, FONTS, drawPanel, fitText, grouped, label } from './theme.js';

const W = VIEW.width;
const H = VIEW.height;

/** The world the title screen shows: the most striking one, a ringed giant if there is one. */
export function titleWorld(galaxy) {
  return galaxy.worlds.find((w) => w.ringed && w.radius > 120) ?? galaxy.worlds.find((w) => w.type.id === 'crystal') ?? galaxy.worlds[0];
}

/** Draws the title over the sky: the name, the idea, the controls and the volume line. */
export function drawTitle(ctx, state, time, best) {
  const world = titleWorld(state.galaxy);
  const bigR = 230;
  drawWorld(ctx, world, W - 300, H / 2 + 30, bigR, -0.8, -0.45);
  drawSurveyor(ctx, W - 610 + Math.sin(time * 0.6) * 10, H / 2 - 120 + Math.cos(time * 0.5) * 6, -0.35, 3.2, { thrusting: true, time });
  const veil = ctx.createLinearGradient(0, 0, 760, 0);
  veil.addColorStop(0, 'rgba(4,5,14,0.7)');
  veil.addColorStop(0.75, 'rgba(4,5,14,0.45)');
  veil.addColorStop(1, 'rgba(4,5,14,0)');
  ctx.fillStyle = veil;
  ctx.fillRect(0, 0, 760, H);
  label(ctx, 'LODESTAR', 64, 150, { size: 78, weight: 700, color: COLORS.brass, font: FONTS.title });
  label(ctx, 'DRIFT', 64, 222, { size: 78, weight: 700, color: COLORS.ink, font: FONTS.title });
  label(ctx, 'A surveyor’s voyage through a hand-charted galaxy', 68, 256, { size: 17, color: COLORS.dim, font: FONTS.title });
  ctx.fillStyle = COLORS.brass;
  ctx.fillRect(68, 274, 380, 2);
  label(ctx, 'Every discovery casts a bearing.', 68, 308, { size: 20, weight: 700, color: '#ffd36b', font: FONTS.title });
  label(ctx, 'Cross two bearings to fix a hidden relic.', 68, 334, { size: 20, weight: 700, color: '#ffd36b', font: FONTS.title });
  const lines = [
    ['W / S', 'thrust · retro brake (burns fuel)'],
    ['A / D', 'turn: you drift where you were going'],
    ['SPACE', 'hold to scan worlds, anomalies, relics'],
    ['F', 'scoop fuel from giants · dock at the station'],
    ['M', 'star chart · click it to plot a course'],
  ];
  lines.forEach(([key, text], i) => {
    const y = 382 + i * 26;
    ctx.fillStyle = 'rgba(242,196,109,0.15)';
    ctx.fillRect(68, y - 16, 62, 22);
    label(ctx, key, 99, y, { size: 13, weight: 800, color: COLORS.brass, align: 'center', font: FONTS.mono });
    label(ctx, text, 144, y, { size: 14, color: COLORS.ink });
  });
  label(ctx, 'Fuel buys speed; days run out while you coast. Bank data at Lodestar Station to buy upgrades.', 68, 534, { size: 13, color: COLORS.dim });
  label(ctx, 'Deeper rings pay more, and burn hotter.', 68, 554, { size: 13, color: COLORS.dim });
  const blink = 0.6 + 0.4 * Math.sin(time * 3);
  ctx.globalAlpha = blink;
  label(ctx, 'PRESS ENTER OR CLICK TO LAUNCH', 68, 604, { size: 20, weight: 800, color: COLORS.cyan });
  ctx.globalAlpha = 1;
  if (best > 0) label(ctx, `Best charted: ${grouped(best)} data`, 68, 632, { size: 13, color: COLORS.brass });
  ctx.fillStyle = 'rgba(4,6,16,0.8)';
  ctx.fillRect(0, H - 34, W, 34);
  label(ctx, VOLUME_LINE.toUpperCase(), W / 2, H - 12, { size: 13, weight: 800, color: COLORS.brass, align: 'center' });
  label(ctx, `${world.name} · ${world.type.label}`, W - 300, H / 2 + bigR + 70, { size: 13, weight: 600, color: COLORS.dim, align: 'center' });
}

/** Screen rectangles of the station's buttons: six upgrades and launch. */
export function stationButtons() {
  const buttons = UPGRADES.map((u, i) => ({ id: u.id, x: 330 + (i % 3) * 300, y: 190 + Math.floor(i / 3) * 162, w: 284, h: 150 }));
  buttons.push({ id: 'launch', x: 790, y: 530, w: 424, h: 58 });
  return buttons;
}

function drawUpgradeIcon(ctx, icon, x, y, color) {
  ctx.save();
  ctx.translate(x, y);
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = 2;
  switch (icon) {
    case 'tank':
      ctx.strokeRect(-9, -14, 18, 28);
      ctx.fillRect(-6, -2, 12, 13);
      break;
    case 'engine':
      ctx.beginPath();
      ctx.moveTo(-12, -8);
      ctx.lineTo(6, -8);
      ctx.lineTo(14, 0);
      ctx.lineTo(6, 8);
      ctx.lineTo(-12, 8);
      ctx.closePath();
      ctx.stroke();
      ctx.fillRect(-18, -3, 6, 6);
      break;
    case 'scanner':
      for (let i = 1; i <= 3; i += 1) {
        ctx.beginPath();
        ctx.arc(-8, 6, i * 6, -1.2, 0.1);
        ctx.stroke();
      }
      ctx.fillRect(-10, 4, 4, 4);
      break;
    case 'plating':
      ctx.beginPath();
      ctx.moveTo(0, -14);
      ctx.lineTo(12, -8);
      ctx.lineTo(10, 6);
      ctx.lineTo(0, 14);
      ctx.lineTo(-10, 6);
      ctx.lineTo(-12, -8);
      ctx.closePath();
      ctx.stroke();
      break;
    case 'life':
      ctx.beginPath();
      ctx.arc(0, 0, 12, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillRect(-2, -8, 4, 16);
      ctx.fillRect(-8, -2, 16, 4);
      break;
    case 'scoop':
    default:
      ctx.beginPath();
      ctx.arc(0, -2, 12, 0, Math.PI);
      ctx.stroke();
      ctx.fillRect(-2, -14, 4, 12);
  }
  ctx.restore();
}

/** The station's upgrade bay over a dimmed flight view. */
export function drawStation(ctx, state, time, lastBanked) {
  ctx.fillStyle = 'rgba(3,4,12,0.72)';
  ctx.fillRect(0, 0, W, H);
  drawPanel(ctx, 20, 20, W - 40, H - 40);
  label(ctx, 'LODESTAR STATION', 44, 70, { size: 34, weight: 700, color: COLORS.brass, font: FONTS.title });
  label(ctx, `Upgrade bay · Day ${currentDay(state)} · Sortie ${state.sorties} complete`, 46, 96, { size: 14, color: COLORS.dim });
  // Ledger column.
  label(ctx, 'BANKED DATA', 46, 150, { size: 12, weight: 800, color: COLORS.dim });
  label(ctx, grouped(state.banked), 46, 190, { size: 40, weight: 800, color: COLORS.brass, font: FONTS.mono });
  label(ctx, `+${grouped(lastBanked)} this sortie`, 46, 214, { size: 13, weight: 700, color: COLORS.life });
  label(ctx, 'Fuel, hull and life support restored.', 46, 244, { size: 12, color: COLORS.dim });
  label(ctx, 'RELICS', 46, 290, { size: 12, weight: 800, color: COLORS.dim });
  drawRelicPips(ctx, state.galaxy, 58, 316, 34);
  label(ctx, 'FIELD GUIDE', 46, 374, { size: 12, weight: 800, color: COLORS.dim });
  label(ctx, `${state.guide.length} / 10 world types`, 46, 396, { size: 15, weight: 700, color: COLORS.ink });
  label(ctx, 'DATA CHARTED', 46, 436, { size: 12, weight: 800, color: COLORS.dim });
  label(ctx, grouped(state.charted), 46, 460, { size: 18, weight: 700, color: COLORS.data, font: FONTS.mono });
  // The station itself, the surveyor berthed in its ring.
  drawStationArt(ctx, 150, 590, 86, time);
  drawSurveyor(ctx, 150, 590 - 86, -Math.PI / 2 + Math.sin(time) * 0.04, 1.7, { time });
  label(ctx, 'UPGRADES · 6 SYSTEMS × 3 TIERS', 330, 176, { size: 13, weight: 800, color: COLORS.brass });
  const buttons = stationButtons();
  UPGRADES.forEach((upgrade, i) => {
    const b = buttons[i];
    const level = state.levels[upgrade.id];
    const cost = nextUpgradeCost(state.levels, upgrade.id);
    const affordable = cost !== null && state.banked >= cost;
    ctx.fillStyle = affordable ? 'rgba(242,196,109,0.12)' : 'rgba(255,255,255,0.04)';
    ctx.fillRect(b.x, b.y, b.w, b.h);
    ctx.strokeStyle = affordable ? COLORS.brass : 'rgba(255,255,255,0.15)';
    ctx.strokeRect(b.x, b.y, b.w, b.h);
    drawUpgradeIcon(ctx, upgrade.icon, b.x + 32, b.y + 38, affordable ? COLORS.brass : COLORS.dim);
    label(ctx, `[${i + 1}] ${upgrade.label}`, b.x + 62, b.y + 34, { size: 17, weight: 700, color: COLORS.ink, font: FONTS.title });
    for (let t = 0; t < 3; t += 1) {
      ctx.fillStyle = t < level ? COLORS.brass : 'rgba(255,255,255,0.12)';
      ctx.fillRect(b.x + 62 + t * 34, b.y + 46, 28, 7);
    }
    const now = level === 0 ? 'base' : `${upgrade.values[level - 1]}`;
    const next = cost === null ? 'MAX' : `${upgrade.values[level]}`;
    label(ctx, `${upgrade.unit}: ${now} → ${next}`, b.x + 16, b.y + 84, { size: 14, color: COLORS.ink });
    label(ctx, cost === null ? 'Fully upgraded' : `Cost ${grouped(cost)} data`, b.x + 16, b.y + 110, { size: 14, weight: 700, color: affordable ? COLORS.brass : COLORS.dim, font: FONTS.mono });
    label(ctx, cost === null ? '' : affordable ? 'CLICK OR PRESS TO BUY' : `need ${grouped(cost - state.banked)} more`, b.x + 16, b.y + 134, { size: 11, weight: 700, color: affordable ? COLORS.life : COLORS.faint });
  });
  drawSortieReport(ctx, state);
  const launch = buttons[6];
  const glow = 0.7 + 0.3 * Math.sin(time * 3);
  ctx.fillStyle = `rgba(127,230,255,${0.15 * glow})`;
  ctx.fillRect(launch.x, launch.y, launch.w, launch.h);
  ctx.strokeStyle = COLORS.cyan;
  ctx.strokeRect(launch.x, launch.y, launch.w, launch.h);
  label(ctx, 'LAUNCH NEXT SORTIE  [L / ENTER]', launch.x + launch.w / 2, launch.y + 36, { size: 17, weight: 800, color: COLORS.cyan, align: 'center' });
  label(ctx, 'Bearings stay on the chart between sorties:', launch.x, launch.y + 86, { size: 12, color: COLORS.dim });
  label(ctx, 'plan the route on [M] before you launch.', launch.x, launch.y + 104, { size: 12, color: COLORS.dim });
}

/** What the sortie just flown found: the log back to the last launch, newest first. */
function drawSortieReport(ctx, state) {
  const x = 330;
  const y = 520;
  const w = 430;
  drawPanel(ctx, x, y, w, 162, 'SORTIE REPORT');
  const entries = [];
  for (const entry of state.log.slice(1)) {
    if (entry.kind === 'dock') break;
    entries.push(entry);
    if (entries.length === 6) break;
  }
  if (entries.length === 0) label(ctx, 'Nothing charted this sortie.', x + 14, y + 52, { size: 12, color: COLORS.dim });
  entries.forEach((entry, i) => {
    const ry = y + 50 + i * 19;
    label(ctx, `D${entry.day}`, x + 14, ry, { size: 10, weight: 700, color: COLORS.dim, font: FONTS.mono });
    ctx.font = `600 12px ${FONTS.ui}`;
    label(ctx, fitText(ctx, entry.text, w - 110), x + 50, ry, { size: 12, weight: 600, color: entry.color });
    if (entry.value > 0) label(ctx, `+${entry.value}`, x + w - 14, ry, { size: 11, weight: 700, color: COLORS.brass, align: 'right', font: FONTS.mono });
  });
}

/** The pause card. */
export function drawPause(ctx) {
  ctx.fillStyle = 'rgba(3,4,12,0.6)';
  ctx.fillRect(0, 0, W, H);
  drawPanel(ctx, W / 2 - 200, H / 2 - 70, 400, 140);
  label(ctx, 'PAUSED', W / 2, H / 2 - 12, { size: 34, weight: 700, color: COLORS.brass, align: 'center', font: FONTS.title });
  label(ctx, 'P or ESC to resume · N mutes sound', W / 2, H / 2 + 28, { size: 14, color: COLORS.dim, align: 'center' });
}

/** The ending: the surveyor lost, or the Lodestar Heart recovered, with the ledger. */
export function drawEnding(ctx, state, time) {
  const won = state.outcome === 'won';
  ctx.fillStyle = won ? 'rgba(20,16,4,0.55)' : 'rgba(20,3,6,0.6)';
  ctx.fillRect(0, 0, W, H);
  drawPanel(ctx, W / 2 - 320, 110, 640, 470);
  label(ctx, won ? 'THE LODESTAR HEART IS FOUND' : 'THE SURVEYOR IS LOST', W / 2, 176, { size: 34, weight: 700, color: won ? '#fff3c4' : COLORS.warn, align: 'center', font: FONTS.title });
  label(ctx, won ? 'Five relics, one chart, and a way home for everyone after you.' : 'Its chart drifts on. The bearings you cast still point the way.', W / 2, 208, { size: 15, color: COLORS.dim, align: 'center', font: FONTS.title });
  drawRelicPips(ctx, state.galaxy, W / 2 - 68, 250, 34);
  const scanned = state.galaxy.worlds.filter((w) => w.scanned).length;
  const rows = [
    ['Days aloft', `${currentDay(state)}`],
    ['Sorties flown', `${state.sorties}`],
    ['Worlds scanned', `${scanned} / ${state.galaxy.worlds.length}`],
    ['Field guide', `${state.guide.length} / 10 types`],
    ['Anomalies resolved', `${state.galaxy.anomalies.filter((a) => a.scanned).length} / ${state.galaxy.anomalies.length}`],
    ['Data charted', grouped(state.charted)],
  ];
  rows.forEach(([name, value], i) => {
    label(ctx, name, W / 2 - 220, 310 + i * 30, { size: 16, color: COLORS.dim });
    label(ctx, value, W / 2 + 220, 310 + i * 30, { size: 17, weight: 700, color: COLORS.ink, align: 'right', font: FONTS.mono });
  });
  const blink = 0.6 + 0.4 * Math.sin(time * 3);
  ctx.globalAlpha = blink;
  label(ctx, 'PRESS ENTER FOR A NEW EXPEDITION', W / 2, 545, { size: 18, weight: 800, color: COLORS.cyan, align: 'center' });
  ctx.globalAlpha = 1;
}
