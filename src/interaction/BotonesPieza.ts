/**
 * Botones de la pieza elegida en las dos mesas: girar, mirar, pasar a la otra mesa, contar y devolver.
 * El encabezado dice sobre qué pieza actúan. Van en DOM, así que valen igual con ratón, dedo y mano
 * (`HandUiController` los reconoce por `.mesa-botones`). La tecla R gira.
 */
import type { IdMesa } from '../engine/mesa/tipos';

export interface AccionesBotones {
  onGirar: () => void;
  onMirar: () => void;
  onPasar: () => void;
  onContar: () => void;
  onDevolver: () => void;
}

export interface PiezaElegida {
  /** Nombre a la vista; en examen no lo hay. */
  nombre: string;
  mesa: IdMesa;
  contable: boolean;
}

export class BotonesPieza {
  private raiz = document.createElement('div');
  private titulo = document.createElement('div');
  private girar: HTMLButtonElement;
  private mirar: HTMLButtonElement;
  private pasar: HTMLButtonElement;
  private contar: HTMLButtonElement;
  private devolver: HTMLButtonElement;

  constructor(contenedor: HTMLElement, private cb: AccionesBotones) {
    this.raiz.className = 'mesa-botones';
    this.titulo.className = 'mesa-elegida';
    this.titulo.setAttribute('aria-live', 'polite');
    this.raiz.appendChild(this.titulo);
    this.girar = this.crear('↻ Girar', () => this.cb.onGirar());
    this.mirar = this.crear('🔍 Mirar', () => this.cb.onMirar());
    this.pasar = this.crear('⇄ A otra mesa', () => this.cb.onPasar());
    this.contar = this.crear('✓ Contar', () => this.cb.onContar());
    this.devolver = this.crear('↩ Devolver', () => this.cb.onDevolver());
    contenedor.appendChild(this.raiz);
    this.pintar(null);
    window.addEventListener('keydown', this.tecla);
  }

  private tecla = (e: KeyboardEvent): void => {
    // Con la ficha abierta, la pieza de detrás no se toca.
    if (document.querySelector('.inspector-overlay.open')) return;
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
    this.raiz.appendChild(b);
    return b;
  }

  pintar(p: PiezaElegida | null): void {
    this.titulo.textContent = p ? p.nombre || 'Pieza elegida' : 'Toca una pieza';
    for (const b of [this.girar, this.mirar, this.pasar, this.devolver]) b.disabled = !p;
    this.contar.disabled = !p?.contable;
    this.pasar.textContent = !p ? '⇄ A otra mesa' : p.mesa === 'auxiliar' ? '⇄ A la Mayo' : '⇄ A la auxiliar';
  }

  destruir(): void {
    window.removeEventListener('keydown', this.tecla);
    this.raiz.remove();
  }
}
