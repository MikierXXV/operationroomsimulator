// node juego.mjs <carpeta-de-salida> [url-base] [vistas]  — capturas del juego (Chrome headless, CDP).
// vistas: lista separada por comas de `sutura`, `aprender` y `cole`. Necesita `npx vite` en marcha.
import { spawn } from 'node:child_process';
import { writeFileSync, mkdirSync, rmSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { tmpdir } from 'node:os';

const out = resolve(process.argv[2]);
const base = process.argv[3] ?? 'http://localhost:5197/';
const vistas = (process.argv[4] ?? 'sutura,aprender,cole').split(',');
mkdirSync(out, { recursive: true });
// El perfil fuera del repo: Vite vigila la carpeta y cae con EBUSY si Chrome escribe dentro.
const perfil = join(tmpdir(), `perfil-juego-${process.pid}`);
const chrome = spawn('C:/Program Files/Google/Chrome/Application/chrome.exe', [
  '--headless=new', '--remote-debugging-port=9348', `--user-data-dir=${perfil}`, '--use-angle=d3d11',
  '--enable-gpu', '--hide-scrollbars', '--no-first-run', 'about:blank',
], { stdio: 'ignore' });
const dormir = (ms) => new Promise((r) => setTimeout(r, ms));

try {
  let pagina;
  for (let i = 0; i < 60 && !pagina; i++) {
    await dormir(250);
    pagina = await fetch('http://127.0.0.1:9348/json').then((r) => r.json()).then((l) => l.find((t) => t.type === 'page')).catch(() => null);
  }
  const ws = new WebSocket(pagina.webSocketDebuggerUrl);
  await new Promise((r) => ws.addEventListener('open', r));
  let id = 0;
  const pend = new Map();
  const consola = [];
  ws.addEventListener('message', (e) => {
    const m = JSON.parse(e.data);
    if (m.id) pend.get(m.id)?.(m);
    else if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') consola.push(m.params.args.map((a) => a.value ?? a.description).join(' '));
    else if (m.method === 'Runtime.exceptionThrown') consola.push(m.params.exceptionDetails.text);
  });
  const cdp = (method, params = {}) => new Promise((r) => { pend.set(++id, r); ws.send(JSON.stringify({ id, method, params })); });
  await cdp('Runtime.enable');
  await cdp('Page.enable');
  for (const [w, h, mobile] of [[1366, 768, false], [844, 390, true]]) {
    await cdp('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile });
    for (const vista of vistas) {
      await cdp('Page.navigate', { url: base + (vista === 'aprender' ? '?mesa=aprender&semilla=1' : '') });
      await dormir(6000);
      if (vista !== 'aprender') {
        const op = vista === 'cole' ? 'cholecystectomy' : 'skin-suture';
        await cdp('Runtime.evaluate', { expression: `__sim.engine.selectOperation('${op}')` });
        await dormir(5000);
      }
      const r = await cdp('Page.captureScreenshot', { format: 'png' });
      writeFileSync(join(out, `${vista}-${w}.png`), Buffer.from(r.result.data, 'base64'));
    }
  }
  console.log('consola:', consola.slice(0, 6).join(' | ') || 'limpia');
  ws.close();
} finally {
  chrome.kill();
  await dormir(1500);
  try { rmSync(perfil, { recursive: true, force: true }); } catch {}
}
