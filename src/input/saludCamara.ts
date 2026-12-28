/**
 * ¿Sirve de algo lo que llega de la cámara? Lógica pura, sin DOM, para que «Manos activas» no se
 * quede en pantalla cuando no puede haber manos: tapa cerrada o detección que falla una y otra vez.
 */
export type ProblemaCamara = 'negra' | 'deteccion';

/** Luminancia media (0-255) por debajo de la cual la imagen se da por negra. */
export const LUZ_MINIMA = 16;
/** Cuánto tiene que durar en negro: la autoexposición tarda un momento al encender. */
export const MS_EN_NEGRO = 3000;
/** Detecciones fallidas SEGUIDAS para avisar: a 15 Hz, un segundo. */
export const FALLOS_SEGUIDOS = 15;

export class SaludCamara {
  private negraDesde: number | null = null;
  private fallos = 0;
  private negra = false;

  /** Una muestra de la imagen. */
  luz(valor: number, ahora: number): void {
    if (valor >= LUZ_MINIMA) {
      this.negraDesde = null;
      this.negra = false;
      return;
    }
    this.negraDesde ??= ahora;
    this.negra = ahora - this.negraDesde >= MS_EN_NEGRO;
  }

  acierto(): void {
    this.fallos = 0;
  }

  fallo(): void {
    this.fallos += 1;
  }

  problema(): ProblemaCamara | null {
    if (this.negra) return 'negra';
    return this.fallos >= FALLOS_SEGUIDOS ? 'deteccion' : null;
  }
}
