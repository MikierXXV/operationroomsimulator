/**
 * «Apuntar y mantener»: la lógica para pulsar botones con la mano sin pellizcar.
 *
 * Sin DOM ni relojes propios —el tiempo y las dianas entran por parámetro— para poder probarla con
 * punteros simulados. Quien la usa es `HandUiController`.
 */

/** Cuánto hay que quedarse sobre un botón para pulsarlo. */
export const MANTENER_MS = 900;
/** Las acciones que borran o abandonan la partida piden el doble. */
export const MANTENER_RIESGO_MS = 1800;
/** Margen alrededor de un botón dentro del cual el puntero se engancha a él. */
export const IMAN_PX = 40;
/** Holgura extra para soltar lo ya enganchado: un temblor no cambia de diana. */
export const HOLGURA_PX = 20;
/** Una pérdida de detección (o salida de la diana) más corta que esto no reinicia el anillo. */
export const GRACIA_MS = 200;
/** Lo que hay que mover la mano tras cambiar de pantalla antes de que algo pueda pulsarse. */
export const MOVIMIENTO_PX = 40;

export interface Diana {
  /** Estable entre repintados: el HUD rehace el DOM. */
  clave: string;
  izq: number;
  arr: number;
  der: number;
  aba: number;
  riesgo?: boolean;
}

export function distancia(d: Diana, x: number, y: number): number {
  return Math.hypot(Math.max(d.izq - x, 0, x - d.der), Math.max(d.arr - y, 0, y - d.aba));
}

export interface Entrada {
  ahora: number;
  /** `null` si no se detecta la mano. */
  punto: { x: number; y: number } | null;
  dianas: Diana[];
  /** Diana que está literalmente debajo del puntero; manda sobre el imán. */
  debajo?: string | null;
  /** `false`: solo se puede conservar la diana actual, no enganchar otra (puntero sobre la mesa). */
  captar?: boolean;
  /** Hay un gesto en marcha (dos dedos, puño, pellizco): el anillo no avanza. */
  quieto?: boolean;
}

export interface Salida {
  /** Diana enganchada, para resaltarla. */
  clave: string | null;
  /** De 0 a 1, lo que lleva lleno el anillo. */
  avance: number;
  /** Clave que hay que pulsar ahora mismo; solo sale una vez por visita. */
  pulsar: string | null;
}

export class Mantener {
  private clave: string | null = null;
  private lleno = 0;
  private antes: number | null = null;
  /** Momento en que se dejó de ver la diana actual; `null` si se está viendo. */
  private perdidaDesde: number | null = null;
  /** Diana ya pulsada (o vetada): hay que salir de ella para repetir. */
  private gastada: string | null = null;
  /** Tras cambiar de pantalla: `vetar` anota dónde estaba la mano y veta lo que tenga debajo. */
  private vetar = true;
  private origen: { x: number; y: number } | null = null;

  /** Cambio de pantalla: nada se pulsa hasta que la mano se mueva a una diana nueva. */
  cambiarPantalla(): void {
    this.clave = null;
    this.gastada = null;
    this.perdidaDesde = null;
    this.lleno = 0;
    this.vetar = true;
    this.origen = null;
  }

  /** La diana se ha pulsado por otra vía (pellizco): no vuelve a llenarse hasta salir. */
  pulsada(clave: string): void {
    this.clave = clave;
    this.gastada = clave;
    this.lleno = 0;
  }

  paso(e: Entrada): Salida {
    // Se recorta el salto: un tirón del navegador no debe llenar el anillo de golpe.
    const dt = this.antes === null ? 0 : Math.min(100, e.ahora - this.antes);
    this.antes = e.ahora;

    const vista = e.punto ? this.elegir(e, e.punto) : null;

    if (e.punto && this.vetar) {
      this.vetar = false;
      this.origen = e.punto;
      this.gastada = vista;
    }
    if (e.punto && this.origen && Math.hypot(e.punto.x - this.origen.x, e.punto.y - this.origen.y) >= MOVIMIENTO_PX) {
      this.origen = null;
    }

    if (this.clave !== null && vista !== this.clave) {
      this.perdidaDesde ??= e.ahora;
      // Microcorte: se conserva todo, sin avanzar.
      if (e.ahora - this.perdidaDesde <= GRACIA_MS) return this.salida(e.dianas, null);
    }
    this.perdidaDesde = null;
    if (vista !== this.clave) {
      this.clave = vista;
      this.lleno = 0;
      // Perder la mano no es salir del botón: lo ya pulsado sigue gastado.
      if (e.punto && vista !== this.gastada) this.gastada = null;
    } else if (this.clave === null && vista === null && e.punto) {
      this.gastada = null;
    }

    const diana = e.dianas.find((d) => d.clave === this.clave);
    if (!diana || this.clave === this.gastada || this.origen || e.quieto) return this.salida(e.dianas, null);

    this.lleno += dt;
    if (this.lleno < duracion(diana)) return this.salida(e.dianas, null);
    this.gastada = this.clave;
    this.lleno = 0;
    return this.salida(e.dianas, this.clave);
  }

  private salida(dianas: Diana[], pulsar: string | null): Salida {
    const diana = dianas.find((d) => d.clave === this.clave);
    const avance = pulsar ? 1 : diana ? Math.min(1, this.lleno / duracion(diana)) : 0;
    return { clave: this.clave, avance, pulsar };
  }

  private elegir(e: Entrada, p: { x: number; y: number }): string | null {
    const captar = e.captar ?? true;
    const actual = e.dianas.find((d) => d.clave === this.clave);
    const debajo = e.debajo ?? null;
    if (debajo !== null) return debajo;
    if (actual && distancia(actual, p.x, p.y) <= IMAN_PX + HOLGURA_PX) return actual.clave;
    if (!captar) return null;
    let mejor: string | null = null;
    let cerca = IMAN_PX;
    for (const d of e.dianas) {
      const dist = distancia(d, p.x, p.y);
      if (dist <= cerca) {
        cerca = dist;
        mejor = d.clave;
      }
    }
    return mejor;
  }
}

function duracion(d: Diana): number {
  return d.riesgo ? MANTENER_RIESGO_MS : MANTENER_MS;
}

/**
 * Pinza medida respecto al tamaño de la mano, con histéresis.
 *
 * La de `HandTracker` usa una distancia fija en la imagen (0,06): con la mano lejos se dispara con los
 * dedos aún abiertos y con la mano cerca cuesta cerrarla. Solo la usa la interfaz; el agarre de la
 * mesa sigue con la suya.
 */
export const PINZA_CERRAR = 0.4;
export const PINZA_ABRIR = 0.65;
/** A partir de aquí los dedos «se están cerrando» y se fija la diana. */
export const PINZA_FIJAR = 0.8;

export function aperturaPinza(puntos: { x: number; y: number; z: number }[]): number | null {
  if (puntos.length < 21) return null;
  const d = (a: number, b: number): number =>
    Math.hypot(puntos[a].x - puntos[b].x, puntos[a].y - puntos[b].y, (puntos[a].z - puntos[b].z) * 0.5);
  const mano = d(0, 9);
  return mano > 0 ? d(4, 8) / mano : null;
}
