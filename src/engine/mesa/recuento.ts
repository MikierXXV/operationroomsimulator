/** Reglas del recuento (apartado 4): qué hay en cada grupo y si lo declarado cuadra. */
import type { ErrorMesa, GrupoContado, GrupoRecuento, Unidad } from './tipos';

export const GRUPOS: GrupoRecuento[] = ['gasa', 'cortante', 'instrumento'];

export interface Declaracion {
  total: number;
  /** Lo señalado y puesto en el momento de declarar. */
  unidades: string[];
  /** Se declaró con un paquete equivocado en las mesas. */
  conPaqueteErroneo: boolean;
}

export interface Recuento {
  senaladas: Record<GrupoRecuento, Set<string>>;
  declarado: Record<GrupoRecuento, Declaracion | null>;
  /** Orden en que se declaró cada grupo por primera vez. */
  secuencia: GrupoRecuento[];
  /** Grupos reanudados de una forma que el perfil no admite. */
  malReanudados: Set<GrupoRecuento>;
}

export function recuentoVacio(): Recuento {
  return {
    senaladas: { gasa: new Set(), cortante: new Set(), instrumento: new Set() },
    declarado: { gasa: null, cortante: null, instrumento: null },
    secuencia: [],
    malReanudados: new Set(),
  };
}

/** Está puesta en una zona de cualquiera de las mesas o en la espera de la Mayo. */
export function estaPuesta(u: Unidad): boolean {
  return !('espera' in u.sitio && u.sitio.mesa === 'auxiliar');
}

/** Reabierto: lo puesto ya no es lo mismo que se contó. */
export function reabierto(declaracion: Declaracion, puestas: string[]): boolean {
  const contadas = new Set(declaracion.unidades);
  return contadas.size !== puestas.length || puestas.some((id) => !contadas.has(id));
}

export function vistaRecuento(r: Recuento): Record<GrupoRecuento, GrupoContado> {
  const vista = (g: GrupoRecuento): GrupoContado => ({
    senaladas: [...r.senaladas[g]],
    declarado: r.declarado[g]?.total ?? null,
  });
  return { gasa: vista('gasa'), cortante: vista('cortante'), instrumento: vista('instrumento') };
}

export interface EstadoGrupo {
  /** ¿Da sus puntos? */
  correcto: boolean;
  errores: ErrorMesa[];
  /** Los errores que además son fallo grave. */
  graves: ErrorMesa[];
}

/**
 * Juzga un grupo. `puestas` son las unidades del grupo que hay en las mesas; `paqueteErroneo`, las
 * de un paquete equivocado que siga puesto.
 */
export function juzgarGrupo(
  r: Recuento,
  grupo: GrupoRecuento,
  puestas: string[],
  paqueteErroneo: string[],
): EstadoGrupo {
  const d = r.declarado[grupo];
  const errores: ErrorMesa[] = [];
  const graves: ErrorMesa[] = [];
  const grave = (tipo: ErrorMesa['tipo'], unidades: string[]): void => {
    const e: ErrorMesa = { tipo, grupo, unidades };
    errores.push(e);
    graves.push(e);
  };

  if (!d) {
    if (puestas.length) grave('sin-declarar', puestas);
    return { correcto: false, errores, graves };
  }
  if (reabierto(d, puestas)) grave('reabierto', puestas);
  else if (d.total !== puestas.length) grave('total', puestas);
  if (paqueteErroneo.length && d.conPaqueteErroneo) grave('paquete-erroneo', paqueteErroneo);
  if (r.malReanudados.has(grupo)) errores.push({ tipo: 'interrupcion', grupo, unidades: [] });

  return { correcto: puestas.length > 0 && errores.length === 0, errores, graves };
}
