/**
 * Botones de las dos mesas: qué mesa se mira y qué se hace con la pieza elegida (girar, mirar,
 * pasar). Van en DOM, así que valen igual con ratón, dedo y mano (`HandUiController` los reconoce por
 * `.mesa-botones`). La tecla R gira.
 */
import type { IdVista } from '../scene/mesas';

export interface AccionesBotones {
  onVista: (vista: IdVista) => void;
  onGirar: () => void;
  onMirar: () => void;
  onPasar: () => void;
}

const VISTAS: [IdVista, string][] = [
  ['auxiliar', 'Auxiliar'],
  ['mayo', 'Mayo'],
  ['ambas', 'Las dos'],
];
const AVISO_MS = 2600;

export class BotonesPieza {
  private raiz = document.createElement('div');
  private fila = document.createElement('div');
  private aviso = document.createElement('div');
  private vistas = new Map<IdVista, HTMLButtonElement>();
  private acciones: HTMLButtonElement[] = [];
  private temporizador: number | null = null;

  constructor(contenedor: HTMLElement, private cb: AccionesBotones) {
    this.raiz.className = 'mesa-botones';
    this.fila.className = 'mesa-botones mesa-extra';
    this.aviso.className = 'mesa-aviso';
    this.aviso.setAttribute('role', 'status');

    for (const [vista, texto] of VISTAS) {
      const b = this.crear(texto, () => this.cb.onVista(vista));
      b.classList.add('mesa-vista');
      this.vistas.set(vista, b);
      this.raiz.appendChild(b);
    }
    for (const [texto, accion] of [
      ['↻ Girar', () => this.cb.onGirar()],
      ['🔍 Mirar', () => this.cb.onMirar()],
      ['⇄ Pasar', () => this.cb.onPasar()],
    ] as [string, () => void][]) {
      const b = this.crear(texto, accion);
      this.acciones.push(b);
      this.raiz.appendChild(b);
    }
    contenedor.append(this.raiz, this.fila, this.aviso);
    this.haySeleccion(false);
    window.addEventListener('keydown', this.tecla);
  }

  private tecla = (e: KeyboardEvent): void => {
    if ((e.key === 'r' || e.key === 'R') && !e.ctrlKey && !e.metaKey && !e.repeat) this.cb.onGirar();
  };

  private crear(texto: string, accion: () => void): HTMLButtonElement {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'mesa-btn';
    b.textContent = texto;
    b.onclick = () => {
      accion();
      // Sin esto, la barra espaciadora volvería a pulsar el último botón.
      b.blur();
    };
    return b;
  }

  /** Botón de la fila de arriba (lo que aún no tiene sitio propio en la interfaz). */
  anadir(texto: string, accion: () => void): HTMLButtonElement {
    const b = this.crear(texto, accion);
    this.fila.appendChild(b);
    return b;
  }

  marcarVista(vista: IdVista): void {
    for (const [v, b] of this.vistas) b.setAttribute('aria-pressed', String(v === vista));
  }

  haySeleccion(si: boolean): void {
    for (const b of this.acciones) b.disabled = !si;
  }

  avisar(texto: string, fijo = false): void {
    if (this.temporizador !== null) window.clearTimeout(this.temporizador);
    this.aviso.textContent = texto;
    this.aviso.classList.add('visible');
    this.temporizador = fijo
      ? null
      : window.setTimeout(() => this.aviso.classList.remove('visible'), AVISO_MS);
  }
}
