/* Drives the real page in an installed Chrome or Edge, with no dependency.

   The rest of the suite reads the sources as text: it can tell that a line is
   there, not that clicking a button still does something. This starts the
   project's own server on a free port, opens a headless browser on a throwaway
   profile and talks to it over the DevTools protocol.

   CHROME_PATH overrides the browser that is looked for. */

import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../../', import.meta.url));
const CANDIDATES = [
  process.env.CHROME_PATH,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
  '/usr/bin/chromium-browser',
];

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const freePort = () => new Promise((resolve, reject) => {
  const probe = createServer();
  probe.once('error', reject);
  probe.listen(0, '127.0.0.1', () => {
    const { port } = probe.address();
    probe.close(() => resolve(port));
  });
});

async function startServer() {
  const port = await freePort();
  const child = spawn(process.execPath, ['server.cjs'], {
    cwd: root, env: { ...process.env, PORT: String(port) }, stdio: ['ignore', 'pipe', 'inherit'],
  });
  await new Promise((resolve, reject) => {
    child.stdout.once('data', resolve);
    child.once('exit', (code) => reject(new Error(`server.cjs stopped with ${code}`)));
  });
  return { url: `http://127.0.0.1:${port}`, stop: () => child.kill() };
}

async function startChrome() {
  const executable = CANDIDATES.find((path) => path && existsSync(path));
  if (!executable) throw new Error('no Chrome or Edge found: set CHROME_PATH');
  const profile = await mkdtemp(join(tmpdir(), 'naruto-behaviour-'));
  const child = spawn(executable, [
    '--headless=new', '--remote-debugging-port=0', `--user-data-dir=${profile}`,
    '--no-first-run', '--no-default-browser-check', '--disable-extensions',
    '--disable-background-networking', '--disable-sync', '--mute-audio',
    '--autoplay-policy=no-user-gesture-required', '--window-size=1366,860',
    '--enable-unsafe-swiftshader', 'about:blank',
  ], { stdio: 'ignore' });
  let port = '';
  for (let i = 0; i < 200 && !port; i++) {
    await sleep(50);
    port = await readFile(join(profile, 'DevToolsActivePort'), 'utf8').then((text) => text.split('\n')[0], () => '');
  }
  if (!port) { child.kill(); throw new Error('the browser did not open its debugging port'); }
  const stop = async () => {
    const gone = new Promise((resolve) => child.once('exit', resolve));
    child.kill();
    await gone;
    // The profile can stay locked for a moment after the process is gone.
    await rm(profile, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 }).catch(() => {});
  };
  return { port, stop };
}

async function connect(port) {
  const targets = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
  const target = targets.find((entry) => entry.type === 'page');
  const socket = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => { socket.onopen = resolve; socket.onerror = reject; });
  const pending = new Map();
  const listeners = [];
  let next = 0;
  socket.onmessage = ({ data }) => {
    const message = JSON.parse(data);
    if (message.id) {
      const { resolve, reject } = pending.get(message.id);
      pending.delete(message.id);
      if (message.error) reject(new Error(message.error.message));
      else resolve(message.result);
    } else listeners.forEach((listener) => listener(message));
  };
  return {
    send: (method, params = {}) => new Promise((resolve, reject) => {
      pending.set(++next, { resolve, reject });
      socket.send(JSON.stringify({ id: next, method, params }));
    }),
    on: (listener) => listeners.push(listener),
    close: () => socket.close(),
  };
}

// key name -> [code, virtual key code, typed text]
const KEYS = {
  Enter: ['Enter', 13, '\r'], Escape: ['Escape', 27], ArrowDown: ['ArrowDown', 40], ArrowUp: ['ArrowUp', 38], ArrowLeft: ['ArrowLeft', 37], ArrowRight: ['ArrowRight', 39],
  ' ': ['Space', 32, ' '], '`': ['Backquote', 192, '`'], 0: ['Digit0', 48, '0'], 3: ['Digit3', 51, '3'],
};

export async function openAtlas() {
  const server = await startServer();
  const chrome = await startChrome();
  const cdp = await connect(chrome.port);
  const errors = [];
  cdp.on(({ method, params }) => {
    if (method === 'Runtime.exceptionThrown') {
      errors.push(params.exceptionDetails.exception?.description ?? params.exceptionDetails.text);
    }
    if (method === 'Runtime.consoleAPICalled' && params.type === 'error') {
      errors.push(params.args.map((arg) => arg.value ?? arg.description).join(' '));
    }
    if (method === 'Log.entryAdded' && params.entry.level === 'error') {
      errors.push(`${params.entry.text} ${params.entry.url ?? ''}`);
    }
  });
  await cdp.send('Runtime.enable');
  await cdp.send('Page.enable');
  await cdp.send('Log.enable');

  /* Evaluates in the page. A string is an expression; `await import('/src/…')`
     in it reaches the very modules the page is running. */
  async function run(expression) {
    const { result, exceptionDetails } = await cdp.send('Runtime.evaluate', {
      expression, awaitPromise: true, returnByValue: true, replMode: true,
    });
    if (exceptionDetails) throw new Error(exceptionDetails.exception?.description ?? exceptionDetails.text);
    return result.value;
  }

  // 20 s: a first focus on a big village compiles shaders, and a machine busy with other work answers several times slower. A real hang still fails.
  async function waitFor(expression, { timeout = 20000, what = expression } = {}) {
    const end = Date.now() + timeout;
    for (;;) {
      const value = await run(expression).catch(() => undefined);
      if (value) return value;
      if (Date.now() > end) throw new Error(`timed out waiting for ${what}`);
      await sleep(60);
    }
  }

  async function open(query = '') {
    await cdp.send('Page.navigate', { url: `${server.url}/${query}` });
    await sleep(200);
    await waitFor("document.getElementById('loader')?.classList.contains('is-done')", { timeout: 90000, what: 'the loader to finish' });
  }

  async function key(name, { ctrl = false } = {}) {
    const [code, virtual, text] = KEYS[name] ?? [`Key${name.toUpperCase()}`, name.toUpperCase().charCodeAt(0), name];
    const base = { key: name, code, windowsVirtualKeyCode: virtual, modifiers: ctrl ? 2 : 0 };
    await cdp.send('Input.dispatchKeyEvent', { type: 'keyDown', ...base, ...(text && !ctrl ? { text } : {}) });
    await cdp.send('Input.dispatchKeyEvent', { type: 'keyUp', ...base });
  }

  /* A real mouse click at the middle of the element, so that something lying on
     top of it makes the test fail the way it would fail a visitor. */
  async function click(selector) {
    const box = await waitFor(`(() => {
      const el = document.querySelector(${JSON.stringify(selector)});
      if (!el) return null;
      el.scrollIntoView({ block: 'nearest', inline: 'nearest' });
      const r = el.getBoundingClientRect();
      if (!r.width || !r.height) return null;
      const x = r.x + r.width / 2, y = r.y + r.height / 2;
      const hit = document.elementFromPoint(x, y);
      return el.contains(hit) ? { x, y } : null;
    })()`, { what: `${selector} to be clickable` });
    const at = { x: box.x, y: box.y, button: 'left', clickCount: 1 };
    await cdp.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: box.x, y: box.y });
    await cdp.send('Input.dispatchMouseEvent', { type: 'mousePressed', ...at });
    await cdp.send('Input.dispatchMouseEvent', { type: 'mouseReleased', ...at });
  }

  return {
    run, waitFor, open, key, click, sleep, errors,
    type: (text) => cdp.send('Input.insertText', { text }),
    close: async () => { cdp.close(); await chrome.stop(); server.stop(); },
  };
}
