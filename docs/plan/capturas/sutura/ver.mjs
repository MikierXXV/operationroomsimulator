// node ver.mjs <carpeta-salida> <nombre>=<ruta-glb>:<vista,vista> ...   (vistas: planta tres punta cola lado)
// Opciones: ANCHO, ALTO, CAMPO (mm, misma escala). Necesita `npx vite --port 5197`.
import { spawn } from 'node:child_process';
import { writeFileSync, mkdirSync, rmSync } from 'node:fs';
import { join, resolve } from 'node:path';

const [salida, ...piezas] = process.argv.slice(2);
const out = resolve(salida);
mkdirSync(out, { recursive: true });
const perfil = join(out, 'perfil-chrome');
const chrome = spawn('C:/Program Files/Google/Chrome/Application/chrome.exe', [
  '--headless=new', '--remote-debugging-port=9348', `--user-data-dir=${perfil}`, '--use-angle=d3d11',
  '--enable-gpu', '--no-first-run', 'about:blank',
], { stdio: 'ignore' });
const dormir = (ms) => new Promise((r) => setTimeout(r, ms));
const { ANCHO = '760', ALTO = '460', CAMPO = '0' } = process.env;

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
  ws.addEventListener('message', (e) => { const m = JSON.parse(e.data); if (m.id) pend.get(m.id)?.(m); });
  const cdp = (method, params = {}) => new Promise((r) => { pend.set(++id, r); ws.send(JSON.stringify({ id, method, params })); });
  const js = async (expr) => {
    const r = await cdp('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true });
    if (r.result.exceptionDetails) throw new Error(r.result.exceptionDetails.exception?.description);
    return r.result.result.value;
  };
  await cdp('Page.enable');
  await cdp('Page.navigate', { url: 'http://localhost:5197/docs/plan/capturas/sutura/visor.html' });
  for (let i = 0; i < 80 && !(await js('window.listo === true')); i++) await dormir(250);
  for (const p of piezas) {
    const [nombre, resto] = p.split('=');
    const [ruta, vistas] = resto.split(':');
    for (const v of vistas.split(',')) {
      const url = await js(`render('/${ruta}', '${v}', ${ANCHO}, ${ALTO}, ${CAMPO})`);
      writeFileSync(join(out, `${nombre}-${v}.png`), Buffer.from(url.split(',')[1], 'base64'));
    }
  }
  ws.close();
} finally {
  chrome.kill();
  await dormir(1200);
  try { rmSync(perfil, { recursive: true, force: true }); } catch {}
}
