// Boot and the one loop of Lodestar Drift. Input is read every frame, the expedition advances in
// fixed 1/60 s steps, and the screen in front (title, flight, chart, station, pause, ending) is
// painted. The chart stops the clock; the station is where data turns into upgrades.
//
// ?seed=N fixes the galaxy. ?shot=cover|chart|relic|station|title (with &seed=N) stages that scene
// from the real rules instead of running the loop, paints it and sets window.__shotReady.
import { BEST_KEY, STEP } from './config.js';
import { IDLE_CONTROLS, createExpedition, stepExpedition } from './expedition.js';
import { createInput } from './input.js';
import { createAudio } from './audio.js';
import { UPGRADES, buyUpgrade, launchShip } from './station.js';
import { addLog } from './log.js';
import { stageShot } from './shots.js';
import { createView } from './render/view.js';
import { createSky, drawSky } from './render/sky.js';
import { createCamera, drawFlightView, followShip } from './render/flight-view.js';
import { drawHud } from './render/hud.js';
import { chartToWorld, drawChart, insideChart } from './render/chart.js';
import { drawEnding, drawPause, drawStation, drawTitle, stationButtons } from './render/screens.js';

const MAX_FRAME = 0.25;
const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
let seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 1e9);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const view = createView(canvas);

let state = createExpedition(seed);
let sky = createSky(seed);
const camera = createCamera();
const ui = { screen: 'title', lastBanked: 0, best: readBest() };

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off in private windows: the best then lasts this visit only.
  }
}

/** Paints the current screen. */
function paint(time) {
  const ctx = view.ctx;
  view.begin();
  if (ui.screen === 'title') {
    const drift = { x: Math.cos(time * 0.03) * 3000, y: Math.sin(time * 0.02) * 2000, zoom: 0.8 };
    drawSky(ctx, sky, drift, null, time, 1280, 720);
    drawTitle(ctx, state, time, ui.best);
  } else if (ui.screen === 'chart') {
    drawChart(ctx, state, sky, state.waypoint, time);
  } else {
    drawFlightView(ctx, state, camera, sky, time);
    if (ui.screen === 'station') drawStation(ctx, state, time, ui.lastBanked);
    else drawHud(ctx, state, camera, time);
    if (ui.screen === 'paused') drawPause(ctx);
    if (ui.screen === 'ending') drawEnding(ctx, state, time);
  }
  view.end();
}

function runShot(name) {
  const staged = stageShot(name, seed);
  state = staged.state;
  ui.screen = staged.screen;
  ui.lastBanked = staged.lastBanked ?? 0;
  followShip(camera, state.ship, 0, true);
  if (staged.camera) Object.assign(camera, staged.camera);
  let painted = 0;
  function frame() {
    paint(staged.time ?? 12.5);
    painted += 1;
    if (painted < 2) requestAnimationFrame(frame);
    else window.__shotReady = true;
  }
  requestAnimationFrame(frame);
}

function runGame() {
  const input = createInput(canvas, view.toLogical);
  const audio = createAudio();
  let accumulator = 0;
  let last = performance.now();
  let clock = 0;

  function announce(message) {
    status.textContent = message;
  }

  function newExpedition() {
    seed = (seed + 1) >>> 0;
    state = createExpedition(seed);
    sky = createSky(seed);
    followShip(camera, state.ship, 0, true);
  }

  function launch() {
    launchShip(state);
    addLog(state, 'dock', `Sortie ${state.sorties} launched`);
    ui.screen = 'flight';
    followShip(camera, state.ship, 0, true);
    announce(`Sortie ${state.sorties} launched.`);
  }

  function handle(actions, clicks) {
    if (actions.size > 0 || clicks.length > 0) audio.start();
    if (actions.has('mute')) audio.toggleMute();
    switch (ui.screen) {
      case 'title':
        if (actions.has('confirm') || clicks.length > 0) {
          ui.screen = 'flight';
          followShip(camera, state.ship, 0, true);
          announce('Launched. Hold space near a world to scan it.');
        }
        break;
      case 'flight':
        if (actions.has('chart')) ui.screen = 'chart';
        else if (actions.has('pause')) ui.screen = 'paused';
        break;
      case 'chart':
        if (actions.has('chart') || actions.has('pause')) ui.screen = 'flight';
        for (const click of clicks) {
          if (!insideChart(click.x, click.y)) continue;
          state.waypoint = click.button === 2 ? null : chartToWorld(click.x, click.y);
        }
        break;
      case 'paused':
        if (actions.has('pause') || actions.has('confirm')) ui.screen = 'flight';
        break;
      case 'station': {
        UPGRADES.forEach((upgrade, i) => {
          if (actions.has(`digit${i + 1}`) && buyUpgrade(state, upgrade.id)) audio.play(['buy']);
        });
        for (const click of clicks) {
          const hit = stationButtons().find((b) => click.x >= b.x && click.x <= b.x + b.w && click.y >= b.y && click.y <= b.y + b.h);
          if (!hit) continue;
          if (hit.id === 'launch') launch();
          else if (buyUpgrade(state, hit.id)) audio.play(['buy']);
        }
        if (ui.screen === 'station' && actions.has('launch')) launch();
        break;
      }
      case 'ending':
        if (actions.has('confirm')) {
          newExpedition();
          ui.screen = 'flight';
        }
        break;
      default:
        break;
    }
  }

  function step() {
    const before = state.banked;
    stepExpedition(state, input.controls(), STEP);
    audio.play(state.cues);
    if (state.waypoint && Math.hypot(state.waypoint.x - state.ship.x, state.waypoint.y - state.ship.y) < 400) state.waypoint = null;
    if (state.docked) {
      ui.lastBanked = state.banked - before;
      ui.screen = 'station';
      announce(`Docked. ${state.banked} data banked.`);
    } else if (state.outcome !== null) {
      ui.screen = 'ending';
      if (state.charted > ui.best) {
        ui.best = state.charted;
        saveBest(ui.best);
      }
      announce(state.outcome === 'won' ? 'The Lodestar Heart is found.' : 'The surveyor is lost.');
    }
  }

  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    clock += dt;
    const { actions, clicks } = input.take();
    handle(actions, clicks);
    if (ui.screen === 'flight') {
      accumulator += dt;
      while (accumulator >= STEP && ui.screen === 'flight') {
        step();
        accumulator -= STEP;
      }
      followShip(camera, state.ship, dt);
    } else {
      accumulator = 0;
      if (ui.screen === 'station' || ui.screen === 'ending') stepExpedition(state, IDLE_CONTROLS, dt);
    }
    audio.update(state);
    paint(clock);
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && ui.screen === 'flight') ui.screen = 'paused';
  });
  announce('Lodestar Drift. Press Enter or click to launch.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
