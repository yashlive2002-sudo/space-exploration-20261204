// Takes the entry's screenshots from the game's own rendering (Node 22+, standard library only):
// it serves game/ on a local port, starts a headless Chromium-family browser with the DevTools
// protocol on, opens each shots.json scene at 1280 x 720, waits for window.__shotReady and saves
// the frame as a JPEG under 256 KiB. Console errors and uncaught exceptions are printed, and any
// make the run exit 1.
//
//   node tools/capture.ts --browser "<path to msedge or chrome>" [--out screenshots] [--only 1-cover.jpg]
//   node tools/capture.ts --browser "<path>" --shots preview.json --out .shots-tmp   (try other scenes)
//   node tools/capture.ts --browser "<path>" --play     (drives a live game with keys, saves to .shots-tmp/)
import { spawn } from 'node:child_process';
import { createReadStream, mkdirSync, mkdtempSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { extname, join, normalize, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(fileURLToPath(new URL('..', import.meta.url)));
const gameDir = join(root, 'game');
const args = process.argv.slice(2);
const flag = (name: string): string | undefined => {
  const i = args.indexOf(name);
  return i === -1 ? undefined : args[i + 1];
};
const browserPath = flag('--browser') ?? 'msedge';
const outDir = resolve(root, flag('--out') ?? 'screenshots');
const only = flag('--only');
const shotsFile = resolve(root, flag('--shots') ?? 'shots.json');
const play = args.includes('--play');
const port = 8000 + Math.floor(Math.random() * 900);
const debugPort = 9300 + Math.floor(Math.random() * 600);

const MIME: Record<string, string> = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.css': 'text/css', '.png': 'image/png', '.jpg': 'image/jpeg' };

/** Serves game/ on 127.0.0.1:port. */
function serveGame() {
  return createServer((req, res) => {
    let path = decodeURIComponent(new URL(req.url ?? '/', 'http://x').pathname);
    if (path.endsWith('/')) path += 'index.html';
    const file = resolve(join(gameDir, normalize(path)));
    if (!file.startsWith(gameDir + sep)) return void res.writeHead(403).end();
    try {
      if (!statSync(file).isFile()) throw new Error('dir');
    } catch {
      return void res.writeHead(404).end();
    }
    res.writeHead(200, { 'content-type': MIME[extname(file)] ?? 'application/octet-stream', 'cache-control': 'no-store' });
    createReadStream(file).pipe(res);
  }).listen(port, '127.0.0.1');
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Waits for the browser's DevTools endpoint and returns the first page's WebSocket URL. */
async function pageSocketUrl(): Promise<string> {
  for (let i = 0; i < 100; i += 1) {
    try {
      const list = (await (await fetch(`http://127.0.0.1:${debugPort}/json/list`)).json()) as { type: string; webSocketDebuggerUrl: string }[];
      const page = list.find((t) => t.type === 'page');
      if (page) return page.webSocketDebuggerUrl;
    } catch {
      // not up yet
    }
    await sleep(150);
  }
  throw new Error('the browser did not open its DevTools port');
}

/** A minimal DevTools client: send(method, params) resolves with the result. */
function connect(url: string) {
  const ws = new WebSocket(url);
  let nextId = 1;
  const pending = new Map<number, (v: any) => void>();
  const problems: string[] = [];
  ws.addEventListener('message', (event) => {
    const msg = JSON.parse(String(event.data));
    if (msg.id && pending.has(msg.id)) {
      pending.get(msg.id)!(msg.result ?? msg);
      pending.delete(msg.id);
    } else if (msg.method === 'Runtime.exceptionThrown') {
      problems.push(`exception: ${msg.params.exceptionDetails.exception?.description ?? msg.params.exceptionDetails.text}`);
    } else if (msg.method === 'Runtime.consoleAPICalled' && (msg.params.type === 'error' || msg.params.type === 'warning')) {
      problems.push(`console.${msg.params.type}: ${msg.params.args.map((a: any) => a.value ?? a.description).join(' ')}`);
    }
  });
  const opened = new Promise((r) => ws.addEventListener('open', r));
  return {
    opened,
    problems,
    send(method: string, params: object = {}): Promise<any> {
      const id = nextId++;
      ws.send(JSON.stringify({ id, method, params }));
      return new Promise((r) => pending.set(id, r));
    },
    close: () => ws.close(),
  };
}

async function evaluate(cdp: ReturnType<typeof connect>, expression: string) {
  const r = await cdp.send('Runtime.evaluate', { expression, returnByValue: true });
  return r.result?.value;
}

async function capture(cdp: ReturnType<typeof connect>, file: string) {
  let quality = 90;
  for (;;) {
    const shot = await cdp.send('Page.captureScreenshot', { format: 'jpeg', quality, clip: { x: 0, y: 0, width: 1280, height: 720, scale: 1 } });
    const bytes = Buffer.from(shot.data, 'base64');
    if (bytes.length <= 250 * 1024 || quality <= 50) {
      writeFileSync(file, bytes);
      console.log(`${file}: ${bytes.length} bytes, quality ${quality}`);
      return;
    }
    quality -= 5;
  }
}

async function key(cdp: ReturnType<typeof connect>, code: string, keyName: string, type: 'keyDown' | 'keyUp') {
  await cdp.send('Input.dispatchKeyEvent', { type, code, key: keyName, windowsVirtualKeyCode: keyName === ' ' ? 32 : keyName === 'Enter' ? 13 : keyName.toUpperCase().charCodeAt(0) });
}

async function main() {
  const server = serveGame();
  const profile = mkdtempSync(join(tmpdir(), 'lodestar-shots-'));
  const browser = spawn(browserPath, ['--headless=new', `--remote-debugging-port=${debugPort}`, `--user-data-dir=${profile}`, '--window-size=1280,720', '--hide-scrollbars', '--mute-audio', '--no-first-run', 'about:blank'], { stdio: 'ignore' });
  let failed = false;
  try {
    const cdp = connect(await pageSocketUrl());
    await cdp.opened;
    await cdp.send('Runtime.enable');
    await cdp.send('Page.enable');
    await cdp.send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 720, deviceScaleFactor: 1, mobile: false });
    if (play) {
      const tmp = join(root, '.shots-tmp');
      mkdirSync(tmp, { recursive: true });
      await cdp.send('Page.navigate', { url: `http://127.0.0.1:${port}/?seed=7` });
      await sleep(2500);
      await capture(cdp, join(tmp, 'play-0-title.jpg'));
      await key(cdp, 'Enter', 'Enter', 'keyDown');
      await key(cdp, 'Enter', 'Enter', 'keyUp');
      await sleep(400);
      await key(cdp, 'KeyW', 'w', 'keyDown');
      await key(cdp, 'KeyD', 'd', 'keyDown');
      await sleep(900);
      await key(cdp, 'KeyD', 'd', 'keyUp');
      await sleep(1500);
      await capture(cdp, join(tmp, 'play-1-thrust.jpg'));
      await key(cdp, 'KeyW', 'w', 'keyUp');
      await key(cdp, 'KeyM', 'm', 'keyDown');
      await key(cdp, 'KeyM', 'm', 'keyUp');
      await sleep(500);
      // Plot a course with a click on the chart, then fly with it marked.
      for (const type of ['mousePressed', 'mouseReleased']) await cdp.send('Input.dispatchMouseEvent', { type, x: 560, y: 200, button: 'left', clickCount: 1 });
      await sleep(300);
      await capture(cdp, join(tmp, 'play-2-chart.jpg'));
      await key(cdp, 'KeyM', 'm', 'keyDown');
      await key(cdp, 'KeyM', 'm', 'keyUp');
      await key(cdp, 'Space', ' ', 'keyDown');
      await sleep(1200);
      await key(cdp, 'Space', ' ', 'keyUp');
      await capture(cdp, join(tmp, 'play-3-course.jpg'));
    } else {
      mkdirSync(outDir, { recursive: true });
      const shots = JSON.parse(readFileSync(shotsFile, 'utf8')) as { name: string; query: string }[];
      for (const shot of shots) {
        if (only && shot.name !== only) continue;
        await cdp.send('Page.navigate', { url: `http://127.0.0.1:${port}/${shot.query}` });
        let ready = false;
        for (let i = 0; i < 200 && !ready; i += 1) {
          await sleep(100);
          ready = (await evaluate(cdp, 'window.__shotReady === true')) === true;
        }
        if (!ready) {
          console.error(`${shot.name}: the scene never set window.__shotReady`);
          failed = true;
          continue;
        }
        await capture(cdp, join(outDir, shot.name));
        const probe = flag('--eval');
        if (probe) console.log(`${shot.name} eval:`, JSON.stringify(await evaluate(cdp, probe)));
      }
    }
    for (const p of cdp.problems) console.error(p);
    if (cdp.problems.length > 0) failed = true;
    cdp.close();
  } finally {
    browser.kill();
    server.close();
  }
  process.exitCode = failed ? 1 : 0;
}

await main();
