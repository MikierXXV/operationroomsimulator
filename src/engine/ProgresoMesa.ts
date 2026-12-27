/**
 * Progreso de las operaciones de la mesa nueva, en su propia clave (`…progress.v2`). La clave v1 de
 * `Progress` no se toca desde aquí: como mucho se lee a través de él para enseñar la marca antigua.
 *
 * Como `Progress`, todo el acceso al almacén está blindado: si falta, está lleno o trae basura, se
 * juega igual con lo que haya en memoria.
 */
import type { Desglose, Imprevisto, Resultado } from './mesa/tipos';

export const CLAVE_MESA = 'operationsimulator.progress.v2';
const MAX_ULTIMOS = 10;
const APROBADO_SITIO = 45;
const RECUENTO_COMPLETO = 25;

export type Insignia = 'cuentas-claras' | 'todo-en-su-sitio' | 'a-la-primera';

export interface ExamenGuardado {
  nota: number;
  aprobado: boolean;
  elapsedMs: number;
  semilla: number;
  imprevisto: Imprevisto | null;
  at: number;
}

export interface ProgresoOperacion {
  aprendida: boolean;
  mejor: (ExamenGuardado & { partes: Desglose }) | null;
  /** Veces que se ha hecho el examen. */
  examenes: number;
  /** El más reciente primero. */
  ultimos: ExamenGuardado[];
  insignias: Insignia[];
}

interface Almacen {
  formato: 2;
  avisoVisto: boolean;
  sinBromas: boolean;
  operaciones: Record<string, ProgresoOperacion>;
}

const vacio = (): Almacen => ({ formato: 2, avisoVisto: false, sinBromas: false, operaciones: {} });

const operacionVacia = (): ProgresoOperacion => ({
  aprendida: false,
  mejor: null,
  examenes: 0,
  ultimos: [],
  insignias: [],
});

/** Lo que se gana con un examen. Solo sin fallos graves. */
export function insigniasDe(r: Resultado, primerExamen: boolean): Insignia[] {
  if (r.graves.length) return [];
  const ganadas: Insignia[] = [];
  if (r.partes.recuento.total >= RECUENTO_COMPLETO) ganadas.push('cuentas-claras');
  if (r.partes.zona + r.partes.orden + r.partes.orientacion >= APROBADO_SITIO - 1e-9) {
    ganadas.push('todo-en-su-sitio');
  }
  if (primerExamen && r.aprobado) ganadas.push('a-la-primera');
  return ganadas;
}

export class ProgresoMesa {
  private datos: Almacen;

  constructor(private storage: Storage | null = leerStorage()) {
    this.datos = this.cargar();
  }

  get(operacion: string): ProgresoOperacion | null {
    return this.datos.operaciones[operacion] ?? null;
  }

  get avisoVisto(): boolean {
    return this.datos.avisoVisto;
  }

  marcarAviso(): void {
    this.datos.avisoVisto = true;
    this.guardar();
  }

  get sinBromas(): boolean {
    return this.datos.sinBromas;
  }

  setSinBromas(valor: boolean): void {
    this.datos.sinBromas = valor;
    this.guardar();
  }

  aprender(operacion: string): void {
    this.entrada(operacion).aprendida = true;
    this.guardar();
  }

  /** Apunta un examen y devuelve las insignias que se ganan en él. */
  examen(operacion: string, r: Resultado, at: number = Date.now()): Insignia[] {
    const p = this.entrada(operacion);
    const ganadas = insigniasDe(r, p.examenes === 0);
    const intento: ExamenGuardado = {
      nota: r.nota,
      aprobado: r.aprobado,
      elapsedMs: r.elapsedMs,
      semilla: r.semilla,
      imprevisto: r.imprevisto,
      at,
    };
    p.examenes++;
    p.ultimos = [intento, ...p.ultimos].slice(0, MAX_ULTIMOS);
    if (!p.mejor || esMejor(intento, p.mejor)) p.mejor = { ...intento, partes: r.partes };
    p.insignias = [...new Set([...p.insignias, ...ganadas])];
    this.guardar();
    return ganadas;
  }

  private entrada(operacion: string): ProgresoOperacion {
    return (this.datos.operaciones[operacion] ??= operacionVacia());
  }

  private cargar(): Almacen {
    const datos = vacio();
    try {
      const crudo = this.storage?.getItem(CLAVE_MESA);
      if (!crudo) return datos;
      const leido: unknown = JSON.parse(crudo);
      if (!esObjeto(leido) || leido.formato !== 2) return datos;
      datos.avisoVisto = leido.avisoVisto === true;
      datos.sinBromas = leido.sinBromas === true;
      if (esObjeto(leido.operaciones)) {
        for (const [id, o] of Object.entries(leido.operaciones)) {
          if (!esObjeto(o)) continue;
          datos.operaciones[id] = {
            aprendida: o.aprendida === true,
            mejor: esExamen(o.mejor) && esObjeto((o.mejor as { partes?: unknown }).partes)
              ? (o.mejor as ProgresoOperacion['mejor'])
              : null,
            examenes: typeof o.examenes === 'number' ? o.examenes : 0,
            ultimos: Array.isArray(o.ultimos) ? o.ultimos.filter(esExamen).slice(0, MAX_ULTIMOS) : [],
            insignias: Array.isArray(o.insignias) ? (o.insignias as Insignia[]) : [],
          };
        }
      }
    } catch {
      return vacio();
    }
    return datos;
  }

  private guardar(): void {
    try {
      this.storage?.setItem(CLAVE_MESA, JSON.stringify(this.datos));
    } catch {
      // Cuota llena o almacén bloqueado: se sigue en memoria.
    }
  }
}

/** Antes un aprobado que un suspenso; a igualdad, la nota. */
function esMejor(a: ExamenGuardado, b: ExamenGuardado): boolean {
  return a.aprobado !== b.aprobado ? a.aprobado : a.nota > b.nota;
}

function esObjeto(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

function esExamen(v: unknown): v is ExamenGuardado {
  return esObjeto(v) && typeof v.nota === 'number' && typeof v.elapsedMs === 'number';
}

function leerStorage(): Storage | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}
