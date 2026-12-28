/**
 * Las ventanas de la mesa nueva: aviso de práctica orientativa (apartado 10), nota del examen y final
 * de «aprender». Solo pintan; lo que hace cada botón llega de fuera.
 */
import type { Insignia } from '../../engine/ProgresoMesa';
import type { ErrorMesa, Resultado } from '../../engine/mesa/tipos';
import { ajustarCorte, quedaPorVer } from '../hudScroll';
import { citaFuentes, describirError, type Contexto } from './guia';

export interface BotonVentana {
  texto: string;
  principal?: boolean;
  accion: () => void;
}

const INSIGNIAS: Record<Insignia, string> = {
  'cuentas-claras': 'Cuentas claras',
  'todo-en-su-sitio': 'Todo en su sitio',
  'a-la-primera': 'A la primera',
};

export const nombreInsignia = (i: Insignia): string => INSIGNIAS[i] ?? i;

const IMPREVISTOS = {
  'paquete-corto': 'un paquete con 9 gasas',
  'jeringa-sin-etiqueta': 'una jeringa sin etiqueta',
  interrupcion: 'una interrupción en mitad del recuento',
};

export function nodo(etiqueta: string, clase = '', texto = ''): HTMLElement {
  const n = document.createElement(etiqueta);
  if (clase) n.className = clase;
  if (texto) n.textContent = texto;
  return n;
}

export function boton(clase: string, texto: string, accion: () => void): HTMLButtonElement {
  const b = nodo('button', clase, texto) as HTMLButtonElement;
  b.type = 'button';
  b.onclick = accion;
  return b;
}

/** Ventana centrada y con desplazamiento. Devuelve el velo: quitarlo la cierra. */
export function ventana(raiz: HTMLElement, titulo: string, cuerpo: HTMLElement[], botones: BotonVentana[]): HTMLElement {
  const velo = nodo('div', 'mesa-velo mesa-ui');
  const caja = nodo('div', 'mesa-ventana');
  caja.setAttribute('role', 'dialog');
  caja.setAttribute('aria-label', titulo);
  const texto = nodo('div', 'mesa-ventana-cuerpo');
  texto.append(...cuerpo);
  const acciones = nodo('div', 'mesa-ventana-acciones');
  for (const b of botones) {
    const nuevo = boton(`hud-btn${b.principal ? ' primary' : ''}`, b.texto, () => {
      velo.remove();
      b.accion();
    });
    // Abandonan la partida: con la mano piden mantener más tiempo.
    if (/Menú|Repetir|Salir/.test(b.texto)) nuevo.dataset.riesgo = '';
    acciones.appendChild(nuevo);
  }
  const mas = boton('hud-mas', '▼ Más abajo', () => texto.scrollBy({ top: texto.clientHeight * 0.8, behavior: 'smooth' }));
  caja.append(nodo('h2', '', titulo), texto, mas, acciones);
  velo.appendChild(caja);
  raiz.appendChild(velo);
  const marcar = (): void => {
    // Primero sin hueco para el aviso, para saber si de verdad no cabe todo.
    caja.classList.remove('desborda');
    texto.style.marginBottom = '';
    caja.classList.toggle('desborda', quedaPorVer(0, texto.clientHeight, texto.scrollHeight));
    if (caja.classList.contains('desborda')) ajustarCorte(texto);
    caja.classList.toggle('hay-mas', quedaPorVer(texto.scrollTop, texto.clientHeight, texto.scrollHeight));
  };
  texto.addEventListener(
    'scroll',
    () => caja.classList.toggle('hay-mas', quedaPorVer(texto.scrollTop, texto.clientHeight, texto.scrollHeight)),
    { passive: true },
  );
  const alCambiarTamano = (): void => {
    if (velo.isConnected) marcar();
    else window.removeEventListener('resize', alCambiarTamano);
  };
  window.addEventListener('resize', alCambiarTamano, { passive: true });
  marcar();
  window.setTimeout(() => velo.isConnected && texto.scrollTop === 0 && marcar(), 400);
  return velo;
}

/** El aviso del apartado 10, con lo que de verdad se puede consultar. */
export function ventanaAviso(raiz: HTMLElement, c: Contexto, boton_: string, alCerrar: () => void): void {
  const aviso = nodo('p');
  aviso.append(
    nodo('strong', '', 'Esto es una práctica, no un protocolo. '),
    'Cada hospital prepara la mesa a su manera, y manda la de tu centro. Aquí se enseña una forma genérica, basada en guías que puedes consultar. No sirve para decidir sobre un paciente ni acredita formación.',
  );
  const lista = nodo('ul', 'mesa-fuentes');
  for (const f of Object.values(c.datos.fuentes)) {
    const li = nodo('li');
    const a = nodo('a', '', f.titulo) as HTMLAnchorElement;
    a.href = f.url;
    a.target = '_blank';
    a.rel = 'noopener';
    li.appendChild(a);
    lista.appendChild(li);
  }
  ventana(raiz, 'Antes de empezar', [aviso, nodo('p', 'hud-dim', c.operacion.nota), nodo('div', 'hud-sub', 'Guías consultadas'), lista], [
    { texto: boton_, principal: true, accion: alCerrar },
  ]);
}

function repaso(c: Contexto, errores: ErrorMesa[], graves: ErrorMesa[]): HTMLElement {
  const lista = nodo('ul', 'mesa-repaso');
  // Los graves, primero.
  for (const e of [...graves, ...errores.filter((x) => !graves.includes(x))]) {
    const li = nodo('li', graves.includes(e) ? 'grave' : '');
    li.appendChild(nodo('span', '', `${graves.includes(e) ? 'Fallo grave. ' : ''}${describirError(c, e)}`));
    if (e.porque) li.appendChild(nodo('small', '', `${e.porque.texto} ${citaFuentes(c, e.porque)}.`));
    lista.appendChild(li);
  }
  return lista;
}

const cifra = (n: number): string => String(Math.round(n * 100) / 100).replace('.', ',');

export function ventanaNota(
  raiz: HTMLElement,
  c: Contexto,
  r: Resultado,
  tiempo: string,
  insignias: Insignia[],
  botones: BotonVentana[],
): void {
  const nota = nodo('div', `hud-score ${r.aprobado ? 'ok' : 'bad'}`);
  nota.append(String(r.nota), nodo('span', '', '/100'));
  const veredicto = nodo(
    'p',
    r.aprobado ? 'hud-ok' : 'hud-bad',
    r.aprobado ? '✅ Aprobado' : r.graves.length ? '❌ Suspenso: hay fallos graves' : '❌ Suspenso: hacen falta 80',
  );

  const { partes } = r;
  const tabla = nodo('table', 'mesa-desglose');
  const filas: [string, number, number][] = [
    ['Selección', partes.seleccion, 30],
    ['Zona', partes.zona, 25],
    ['Orden', partes.orden, 10],
    ['Orientación', partes.orientacion, 10],
    ['Recuento: gasas', partes.recuento.gasa, 8],
    ['Recuento: cortantes', partes.recuento.cortante, 8],
    ['Recuento: instrumentos', partes.recuento.instrumento, 6],
    ['Recuento: en orden', partes.recuento.orden, 3],
  ];
  for (const [nombre, puntos, max] of filas) {
    const tr = nodo('tr');
    tr.append(nodo('th', '', nombre), nodo('td', '', `${cifra(puntos)} / ${max}`));
    tabla.appendChild(tr);
  }

  const datos = nodo(
    'p',
    'hud-dim',
    `Tiempo ${tiempo} (no puntúa) · Partida n.º ${r.semilla} · Imprevisto de esta partida: ${r.imprevisto ? IMPREVISTOS[r.imprevisto] : 'ninguno'}`,
  );
  // Primero la nota y los fallos con su porqué; el desglose y lo demás, al bajar.
  const cabecera = nodo('div', 'mesa-nota');
  cabecera.append(nota, veredicto);
  const cuerpo: HTMLElement[] = [cabecera, nodo('div', 'hud-sub', 'Qué repasar')];
  cuerpo.push(r.errores.length ? repaso(c, r.errores, r.graves) : nodo('p', '', 'Nada: la mesa está completa y contada.'));
  if (insignias.length) {
    const fila = nodo('div', 'mesa-insignias');
    for (const i of insignias) fila.appendChild(nodo('span', 'hud-chip', `🏅 ${nombreInsignia(i)}`));
    cuerpo.push(fila);
  }
  cuerpo.push(nodo('div', 'hud-sub', 'Desglose'), tabla, datos);
  cuerpo.push(nodo('p', 'hud-dim', 'Los pesos y el aprobado son una decisión de diseño de este juego, no un criterio profesional.'));
  ventana(raiz, c.operacion.nombre, cuerpo, botones);
}
