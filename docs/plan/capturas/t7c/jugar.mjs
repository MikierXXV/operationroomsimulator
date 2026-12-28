// node jugar.mjs <ancho> <alto> [jugar] — con `npx vite` en marcha. Un tamaño por pasada.
// Capturas de «Nombres», comprobación de los 18 rótulos a un toque y, con `jugar`, una partida
// de aprender entera con «Nombres» encendido, solo con toques.
import { spawn } from 'node:child_process';
import { writeFileSync, rmSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { tmpdir } from 'node:os';

const out = dirname(fileURLToPath(import.meta.url));
const [W, H] = [Number(process.argv[2]), Number(process.argv[3])];
const jugar = process.argv[4] === 'jugar';
const base = 'http://localhost:5197/';
const movil = H <= 500;
const perfil = join(tmpdir(), `perfil-t7c-${process.pid}`);
const chrome = spawn('C:/Program Files/Google/Chrome/Application/chrome.exe', [
  '--headless=new', '--remote-debugging-port=9351', `--user-data-dir=${perfil}`, '--use-angle=d3d11',
  '--enable-gpu', '--hide-scrollbars', '--no-first-run', 'about:blank',
], { stdio: 'ignore' });
const dormir = (ms) => new Promise((r) => setTimeout(r, ms));

try {
  let pagina;
  for (let i = 0; i < 60 && !pagina; i++) {
    await dormir(250);
    pagina = await fetch('http://127.0.0.1:9351/json').then((r) => r.json()).then((l) => l.find((t) => t.type === 'page')).catch(() => null);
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
    else if (m.method === 'Runtime.exceptionThrown') consola.push(m.params.exceptionDetails.exception?.description ?? m.params.exceptionDetails.text);
  });
  const cdp = (method, params = {}) => new Promise((r) => { pend.set(++id, r); ws.send(JSON.stringify({ id, method, params })); });
  const js = async (expression) => {
    const r = await cdp('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
    if (r.result.exceptionDetails) throw new Error(r.result.exceptionDetails.exception.description);
    return r.result.result.value;
  };
  const foto = async (nombre) => {
    const r = await cdp('Page.captureScreenshot', { format: 'png' });
    writeFileSync(join(out, `${W}-${nombre}.png`), Buffer.from(r.result.data, 'base64'));
  };
  // Dedo en el móvil, ratón en el escritorio.
  const puntero = async (tipo, p) => {
    if (movil) {
      await cdp('Input.dispatchTouchEvent', { type: { abajo: 'touchStart', mover: 'touchMove', arriba: 'touchEnd' }[tipo], touchPoints: tipo === 'arriba' ? [] : [{ x: p.x, y: p.y }] });
    } else {
      await cdp('Input.dispatchMouseEvent', { type: { abajo: 'mousePressed', mover: 'mouseMoved', arriba: 'mouseReleased' }[tipo], x: p.x, y: p.y, button: 'left', clickCount: 1 });
    }
    await dormir(60);
  };
  const tocar = async (p) => { await puntero('abajo', p); await puntero('arriba', p); await dormir(250); };
  const arrastrar = async (a, b) => {
    await puntero('abajo', a);
    for (let i = 1; i <= 8; i++) await puntero('mover', { x: a.x + ((b.x - a.x) * i) / 8, y: a.y + ((b.y - a.y) * i) / 8 });
    await puntero('arriba', b);
    await dormir(350);
  };
  const pulsar = async (selector, texto) => {
    const p = await js(`(() => { const b = [...document.querySelectorAll(${JSON.stringify(selector)})].find((n) => !n.disabled && n.getClientRects().length && n.textContent.includes(${JSON.stringify(texto)}));
      if (!b) return null; const r = b.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; })()`);
    if (!p) throw new Error(`No hay botón «${texto}»`);
    await tocar(p);
  };

  await cdp('Runtime.enable');
  await cdp('Page.enable');
  await cdp('Emulation.setDeviceMetricsOverride', { width: W, height: H, deviceScaleFactor: 1, mobile: movil });
  if (movil) await cdp('Emulation.setTouchEmulationEnabled', { enabled: true });
  await cdp('Page.navigate', { url: `${base}?mesa=aprender&semilla=1` });
  await dormir(8000);

  /** Centro en pantalla de una pieza (por unidad). */
  const sitioDe = (unidad) => js(`(() => { const m = __sim.scene.mesas; const p = [...m.piezas.values()].find((q) => q.ids.includes(${JSON.stringify(unidad)}));
    const g = p.grupos.get(p.ids.includes(${JSON.stringify(unidad)}) ? ${JSON.stringify(unidad)} : p.ids[0]); return __sim.scene.enPantalla(g.position); })()`);
  const piezas = () => js(`__sim.scene.mesas.rotulables().concat(__sim.scene.mesas.pedidaVisible() ?? []).map((r) => ({ id: r.id, nombre: r.nombre }))`);
  /** El rótulo visible y lo que tapa: zonas, letreros. */
  const rotulo = () => js(`(() => {
    const s = __sim.scene, ns = [...document.querySelectorAll('.rotulo')];
    const cruce = (a, b) => Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left)) * Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top));
    const zonas = s.mesas.zonasVisibles(s.vista === 'ambas' ? ['auxiliar', 'mayo'] : [s.vista]).map((es) => { const q = es.map((e) => s.enPantalla(e)); const xs = q.map((n) => n.x), ys = q.map((n) => n.y);
      return { left: Math.min(...xs), right: Math.max(...xs), top: Math.min(...ys), bottom: Math.max(...ys) }; });
    const letreros = [...s.capaLetreros.children].map((n) => n.getBoundingClientRect());
    return ns.map((n) => { const r = n.getBoundingClientRect(); return { texto: n.textContent, zona: Math.round(zonas.reduce((a, z) => a + cruce(r, z), 0)), letrero: Math.round(letreros.reduce((a, z) => a + cruce(r, z), 0)) }; });
  })()`);

  await pulsar('button', 'Entendido');
  await dormir(4000);
  await pulsar('.mesa-barra .mesa-btn', 'Nombres');
  await dormir(600);
  await foto('nombres-aux');
  if (movil) console.log('indicación:', await js(`document.querySelector('.mesa-voz')?.textContent`), '| visible:', await js(`(() => { const r = document.querySelector('.mesa-voz')?.getBoundingClientRect(); return !!r && r.height > 0 && r.bottom <= innerHeight + 1; })()`));
  console.log('rótulos sin tocar:', (await rotulo()).length);

  for (const vista of movil ? ['Auxiliar', 'Las dos'] : []) {
    if (vista !== 'Auxiliar') await pulsar('.mesa-barra .mesa-btn', vista);
    await dormir(800);
    const lista = await piezas();
    const fallos = [];
    const antes = await js(`JSON.stringify(__sim.partida.estado.unidades.map((u) => u.sitio))`);
    for (const p of lista) {
      await tocar(await sitioDe(p.id));
      const r = await rotulo();
      const pedida = await js(`__sim.scene.mesas.pedidaVisible()?.id === ${JSON.stringify(p.id)} ? document.querySelector('.rotulo-pedida').textContent : null`);
      const visto = pedida ?? r[0]?.texto;
      if (visto !== p.nombre) fallos.push(`${p.nombre}: se lee «${visto}»`);
      if (r.some((x) => x.zona > 40 || x.letrero > 20)) fallos.push(`${p.nombre}: tapa zona ${r[0].zona}px² letrero ${r[0].letrero}px²`);
    }
    const quieto = antes === (await js(`JSON.stringify(__sim.partida.estado.unidades.map((u) => u.sitio))`));
    console.log(`${vista}: ${lista.length} piezas tocadas, nada movido: ${quieto}; fallos: ${fallos.join(' / ') || 'ninguno'}`);
    // La foto, con una pieza que no sea la pedida: es la que enseña el rótulo nuevo.
    await tocar(await sitioDe(await js(`__sim.scene.mesas.rotulables()[3].id`)));
    await dormir(2500);
    // El rótulo ámbar de la pedida tampoco tapa títulos.
    console.log(vista, 'pedida sobre letrero/barra:', await js(`(() => { const n = document.querySelector('.rotulo-pedida'); if (!n || n.hidden) return 0; const r = n.getBoundingClientRect();
      return Math.round([...__sim.scene.capaLetreros.children, ...document.querySelectorAll('.mesa-barra .mesa-btn')].map((o) => o.getBoundingClientRect())
        .reduce((a, o) => a + Math.max(0, Math.min(r.right, o.right) - Math.max(r.left, o.left)) * Math.max(0, Math.min(r.bottom, o.bottom) - Math.max(r.top, o.top)), 0)); })()`));
    console.log(vista, 'solape entre rótulos:', await js(`(() => { const [a, b] = ['.rotulo', '.rotulo-pedida:not([hidden])'].map((q) => document.querySelector(q)?.getBoundingClientRect()); if (!a || !b) return 0;
      return Math.round(Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left)) * Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top))); })()`));
    await foto(vista === 'Auxiliar' ? 'nombres-aux-tocada' : 'nombres-dos-tocada');
    if (vista === 'Las dos') {
      await js(`__sim.scene.mesas.elegir(null); __sim.scene.setHovered(null)`);
      await dormir(600);
      await foto('nombres-dos');
    }
  }
  if (movil) await pulsar('.mesa-barra .mesa-btn', 'Auxiliar');

  if (jugar) {
    const cuenta = {};
    let previo = '', repetido = 0;
    for (let turno = 0; turno < 250; turno++) {
      const d = await js(`(async () => {
        const g = await import('/src/ui/mesa/guia.ts');
        const p = __sim.partida;
        if (!p.motor || p.estado.fase === 'terminada') return null;
        const paso = g.siguientePaso(p.contexto, p.estado, p.saltadas);
        return { fase: paso.fase, texto: paso.texto, unidad: paso.unidad ?? null, interrupcion: !!p.estado.interrupcion, vista: p.vista,
          sitio: paso.unidad ? p.estado.unidades.find((u) => u.id === paso.unidad).sitio : null,
          recuento: p.estado.recuento, errores: g.erroresVisibles(p.contexto, p.estado),
          unidades: p.estado.unidades.map((u) => ({ id: u.id, instrumento: u.instrumento, puesta: !('espera' in u.sitio), mesa: u.sitio.mesa, giro: u.giro })) };
      })()`);
      if (!d || d.fase === 'hecho') break;
      const clave = JSON.stringify([d.texto, d.recuento, d.interrupcion, d.errores]);
      repetido = clave === previo ? repetido + 1 : 0;
      previo = clave;
      if (repetido > 3) throw new Error(`Atascado en: ${d.texto} :: ${JSON.stringify(d.errores)} ${JSON.stringify(await js(`__sim.partida.estado.unidades.filter((u) => ${JSON.stringify(d.texto)}.includes(__sim.partida.datos.instrumentos[u.instrumento].name)).map((u) => [u.id, u.sitio, u.giro])`))} voz=${await js(`document.querySelector('.mesa-voz')?.textContent`)}`);
      const accion = d.interrupcion ? 'interrupcion' : d.fase;
      cuenta[accion] = (cuenta[accion] ?? 0) + 1;
      if (d.interrupcion) { await pulsar('.mesa-pie .mesa-fila .mesa-btn', ''); continue; }
      if (d.sitio && d.vista !== 'ambas' && d.sitio.mesa !== d.vista) await pulsar('.mesa-barra .mesa-btn', d.sitio.mesa === 'mayo' ? 'Mayo' : 'Auxiliar');
      if (d.texto.includes('Decir total')) {
        const grupo = d.texto.match(/elige «([^»]+)»/)[1];
        const clavesG = { gasas: 'gasa', cortantes: 'cortante', instrumentos: 'instrumento' };
        const n = await js(`(async () => { const p = __sim.partida; return p.estado.unidades.filter((u) => !('espera' in u.sitio) && p.contexto.operacion.piezas.find((x) => x.instrumento === u.instrumento)?.cuenta === '${clavesG[grupo]}').length; })()`);
        await pulsar('.mesa-barra .mesa-btn', 'Decir total');
        await pulsar('.mesa-total .mesa-btn', grupo);
        for (let i = 0; i < n; i++) await pulsar('.mesa-total .mesa-paso', '+');
        await pulsar('.mesa-total .mesa-btn', 'Apuntar total');
        continue;
      }
      const arrastre = d.texto.match(/^Arrastra .* de «Por colocar» a «([^»]+)»/) ?? d.texto.match(/arrastra .* a «([^»]+)»\./);
      if (arrastre) {
        const destino = await js(`(async () => { const { zonaRect } = await import('/src/scene/mesas.ts'); const s = __sim.scene, m = s.mesas;
          const id = ${JSON.stringify(d.sitio.mesa)} && (${JSON.stringify(d.texto)}.includes('Mayo') && !${JSON.stringify(d.texto)}.startsWith('Arrastra') ? 'mayo' : ${JSON.stringify(d.texto)}.includes('de la Mayo') ? 'mayo' : 'auxiliar');
          const z = Object.values(m.montaje.perfil.mesas[id].zonas).find((x) => x.rotulo === ${JSON.stringify(arrastre[1])});
          const r = zonaRect(m.distribucion[id].mesa, z.rect);
          const v = s.camera.position.clone().set((r.minX + r.maxX) / 2, [...m.piezas.values()][0].y, (r.minZ + r.maxZ) / 2);
          return { mesa: id, ...s.enPantalla(v) }; })()`);
        if (d.vista !== 'ambas' && destino.mesa !== (await js(`__sim.partida.vista`))) await pulsar('.mesa-barra .mesa-btn', destino.mesa === 'mayo' ? 'Mayo' : 'Auxiliar');
        await arrastrar(await sitioDe(d.unidad), destino);
        continue;
      }
      let unidad = d.unidad;
      if (!unidad) {
        // Repaso de orientación: se gira una pieza mal puesta.
        const mal = d.errores.find((e) => e.tipo.startsWith('orientacion'));
        if (!mal) throw new Error(`Paso sin acción: ${d.texto}`);
        // La que va distinta de la mayoría.
        const giros = mal.unidades.map((x) => d.unidades.find((u) => u.id === x).giro);
        const veces = (g) => giros.filter((x) => x === g).length;
        unidad = mal.unidades[giros.indexOf([...giros].sort((a, b) => veces(a) - veces(b))[0])];
        const mesa = d.unidades.find((u) => u.id === unidad).mesa;
        if (d.vista !== mesa) await pulsar('.mesa-barra .mesa-btn', mesa === 'mayo' ? 'Mayo' : 'Auxiliar');
      }
      await tocar(await sitioDe(unidad));
      const boton = d.texto.includes('A la Mayo') ? 'A la Mayo' : d.texto.includes('Devolver') ? 'Devolver' : d.texto.includes('Contar') ? 'Contar' : 'Girar';
      await pulsar('.mesa-botones .mesa-btn', boton);
      await dormir(200);
    }
    await dormir(4000);
    const fin = await js(`({ fase: __sim.partida.estado?.fase, resultado: __sim.partida.estado?.resultado })`);
    await foto('partida-final');
    console.log('pasos:', JSON.stringify(cuenta), '| fin:', JSON.stringify(fin).slice(0, 400));
  }
  console.log('consola:', consola.slice(0, 4).join(' | ') || 'limpia');
  ws.close();
} finally {
  chrome.kill();
  await dormir(1500);
  try { rmSync(perfil, { recursive: true, force: true }); } catch {}
}
