// node cap.mjs <antes|prefijo> <carpeta-de-salida>  — capturas de la mesa y del visor (Chrome headless, CDP).
// Necesita `npx vite --port 5197`. Las vistas «abierto» piden public/_abierto-tmp.glb
// (portaagujas.py ... -- public/_abierto-tmp.glb abierto); bórralo al terminar.
import { spawn } from 'node:child_process';
import { writeFileSync, mkdirSync, rmSync } from 'node:fs';
import { join, resolve } from 'node:path';

const pref = process.argv[2] ?? 'x';
const URL_BASE = process.env.URL_BASE ?? 'http://localhost:5197/';
const out = resolve(process.argv[3] ?? 'shots');
mkdirSync(out, { recursive: true });
const perfil = join(out, 'perfil-chrome');
const chrome = spawn('C:/Program Files/Google/Chrome/Application/chrome.exe', [
  '--headless=new', '--remote-debugging-port=9347', `--user-data-dir=${perfil}`, '--use-angle=d3d11',
  '--enable-gpu', '--hide-scrollbars', '--no-first-run', 'about:blank',
], { stdio: 'ignore' });
const dormir = (ms) => new Promise((r) => setTimeout(r, ms));

// [nombre, pieza, rx, ry, zoom, punto del eje X que se centra (fracción de la semilongitud), corte, abierto]
const VISTAS = [
  ['needle-holder-planta', 'needle-holder', 1.57, 0, 1, null],
  ['needle-holder-tres', 'needle-holder', 0.75, -0.5, 1, null],
  ['needle-holder-punta', 'needle-holder', 1.1, -0.35, 3, 0.86],
  ['needle-holder-cremallera', 'needle-holder', 1.0, 0, 6, -0.56],
  ['adson-forceps-planta', 'adson-forceps', 1.57, 0, 1, null],
  ['adson-forceps-tres', 'adson-forceps', 0.75, -0.5, 1, null],
  ['adson-forceps-punta', 'adson-forceps', 0.4, -0.35, 3, 0.86],
  // De frente: se recorta lo que queda detrás de las puntas.
  ['adson-forceps-frente', 'adson-forceps', 0.15, -1.38, 1, 0.97, [0.045, 1, 0.016]],
  // De perfil desde las anillas: se recorta lo de delante y lo de detrás de la cremallera.
  ['needle-holder-perfil', 'needle-holder', 0.12, 1.5708, 1, -0.565, [0.022, 0.004, 0.004]],
  ['needle-holder-abierto', 'needle-holder', 1.57, 0, 1, null, 0, true],
  // Para comparar a igual apertura: el modelo anterior viene abierto de fábrica.
  ['needle-holder-abiertotres', 'needle-holder', 0.75, -0.5, 1, null, 0, true],
  ['needle-holder-abiertopunta', 'needle-holder', 1.1, -0.35, 3, 0.86, 0, true],
  ['needle-holder-caras', 'needle-holder', 0.35, 0, 6.5, 0.83, 0, true],
];

try {
  let pagina;
  for (let i = 0; i < 60 && !pagina; i++) {
    await dormir(250);
    pagina = await fetch('http://127.0.0.1:9347/json').then((r) => r.json()).then((l) => l.find((t) => t.type === 'page')).catch(() => null);
  }
  const ws = new WebSocket(pagina.webSocketDebuggerUrl);
  await new Promise((r) => ws.addEventListener('open', r));
  let id = 0;
  const pend = new Map();
  const consola = [];
  ws.addEventListener('message', (e) => {
    const m = JSON.parse(e.data);
    if (m.id) pend.get(m.id)?.(m);
    else if (m.method === 'Runtime.consoleAPICalled' && ['warning', 'error'].includes(m.params.type)) consola.push(m.params.args.map((a) => a.value ?? a.description).join(' '));
    else if (m.method === 'Runtime.exceptionThrown') consola.push(m.params.exceptionDetails.text);
  });
  const cdp = (method, params = {}) => new Promise((r) => { pend.set(++id, r); ws.send(JSON.stringify({ id, method, params })); });
  const js = async (expr) => {
    const r = await cdp('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true });
    if (r.result.exceptionDetails) throw new Error(r.result.exceptionDetails.exception?.description);
    return r.result.result.value;
  };
  const foto = async (nombre, clip) => {
    const r = await cdp('Page.captureScreenshot', { format: 'png', ...(clip ? { clip } : {}) });
    writeFileSync(join(out, `${pref}-${nombre}.png`), Buffer.from(r.result.data, 'base64'));
  };
  const ventana = (width, height, deviceScaleFactor, mobile) =>
    cdp('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor, mobile });
  await cdp('Runtime.enable');
  await cdp('Page.enable');

  for (const [w, h, movil] of [[1366, 768, false], [844, 390, true]]) {
    await ventana(w, h, 1, movil);
    await cdp('Page.navigate', { url: URL_BASE });
    await dormir(5000);
    // El «antes» se pone en memoria, con el mismo largo que el nuevo para comparar a igual escala.
    if (pref === 'antes') await js(`Object.assign(__sim.engine.getInstrument('needle-holder'),{glb:'assets/instruments/wenschel_hemostat.glb',glbLength:0.16});
      Object.assign(__sim.engine.getInstrument('adson-forceps'),{glb:'assets/instruments/surgical_instrument.glb',glbPart:6,glbLength:0.12});`);
    await js(`__sim.engine.selectOperation('skin-suture')`);
    await dormir(4000);
    await foto(`mesa-${w}`);
    // Los dos pilotos en la bandeja, a triple densidad para poder recortarlos.
    await ventana(w, h, 3, movil);
    await js(`for (const i of ['needle-holder','adson-forceps']) { const g=__sim.scene.slots.get(i).group; g.position.z += 1;
      __sim.scene.placeIn(i,'tray'); __sim.engine.addToTray(i); g.position.z -= 0.05; }`);
    await dormir(2500);
    await foto(`bandeja-${w}`);
    await ventana(w, h, 1, movil);
    await dormir(800);
    if (w !== 1366) continue;
    for (const [vista, pieza, rx, ry, zoom, dx, corte, abierto] of VISTAS) {
      // La variante abierta solo existe para la hoja. El «antes» ya viene abierto de fábrica.
      if (abierto && pref !== 'antes') await js(`__sim.engine.getInstrument('needle-holder').glb='_abierto-tmp.glb'`);
      await js(`__sim.inspector.open(__sim.engine.getInstrument('${pieza}'))`);
      await dormir(1800);
      if (pref === 'antes' && pieza === 'adson-forceps') await js(`for (const o of __sim.inspector.pivot.children) { const y=o.position.clone().set(0,1,0); o.position.applyAxisAngle(y,Math.PI); o.rotateOnWorldAxis(y,Math.PI); }; 0`);
      await js(`(()=>{const v=__sim.inspector; delete v.camera.lookAt; v.camera.far=100; v.camera.updateProjectionMatrix();
        v.velY=0; v.dragging=true; v.zoom=${zoom};
        v.camera.position.x=0; v.camera.position.y=0; v.pivot.rotation.set(0,0,0); v.pivot.updateMatrixWorld(true);
        let max=null; v.pivot.traverse(o=>{ if(!o.isMesh) return; o.geometry.computeBoundingBox(); const b=o.geometry.boundingBox.clone().applyMatrix4(o.matrixWorld); if(!max) max=b; else max.union(b); });
        v.pivot.rotation.set(${rx},${ry},0);
        if(${dx}!==null){ const p=v.pivot.position.clone().set(max.max.x*(${dx}),0,0).applyEuler(v.pivot.rotation);
          v.camera.lookAt=()=>{}; v.camera.rotation.set(0,0,0); v.camera.position.x=p.x; v.camera.position.y=p.y; v.punto=p; }
      })()`);
      await dormir(400);
      // El visor fija la distancia según el zoom: se despeja el zoom que deja la cámara a 45 mm de las puntas.
      if (corte) await js(`(()=>{const v=__sim.inspector; const [d,delante,detras]=[${corte}]; v.zoom=v.camera.position.z*v.zoom/(v.punto.z+d);
        v.camera.near=Math.max(0.002,d-delante); v.camera.far=d+detras; v.camera.updateProjectionMatrix();})()`);
      await dormir(400);
      const [x, y, width, height] = await js(`(()=>{const b=__sim.inspector.canvas.getBoundingClientRect();return [b.x,b.y,b.width,b.height]})()`);
      await foto(vista, { x, y, width, height, scale: 2 });
      await js(`__sim.inspector.close()`);
      await dormir(200);
    }
  }
  console.log('consola:', consola.slice(0, 8).join(' | ') || 'limpia');
  ws.close();
} finally {
  chrome.kill();
  await dormir(1500);
  try { rmSync(perfil, { recursive: true, force: true }); } catch {}
}
