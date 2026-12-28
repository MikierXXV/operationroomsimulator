/**
 * Qué toca hacer ahora en «aprender», y cómo se cuenta cada fallo. Lógica pura: lee el estado del motor
 * y devuelve una frase con su porqué. No decide reglas ni puntúa.
 */
import type {
  DatosMesa,
  ErrorMesa,
  EstadoMesa,
  GrupoRecuento,
  IdMesa,
  Operacion,
  Perfil,
  Pieza,
  Porque,
  Unidad,
} from '../../engine/mesa/tipos';
import { estaPuesta, GRUPOS } from '../../engine/mesa/recuento';

export interface Contexto {
  datos: DatosMesa;
  operacion: Operacion;
  perfil: Perfil;
}

export interface Paso {
  fase: 'auxiliar' | 'recuento' | 'mayo' | 'repaso' | 'hecho';
  texto: string;
  porque?: Porque;
  /** Pieza opcional que se puede saltar. */
  opcional?: string;
  /** Unidad de la que habla, para señalarla en la mesa. */
  unidad?: string;
}

export const NOMBRE_GRUPO: Record<GrupoRecuento, string> = {
  gasa: 'gasas',
  cortante: 'cortantes',
  instrumento: 'instrumentos',
};

/** «1 gasa», «2 gasas». */
export function cuantos(n: number, grupo: GrupoRecuento): string {
  return `${n} ${n === 1 ? grupo : NOMBRE_GRUPO[grupo]}`;
}

const NOMBRE_MESA: Record<IdMesa, string> = { auxiliar: 'la mesa auxiliar', mayo: 'la Mayo' };

export function nombreDe(c: Contexto, instrumento: string): string {
  return c.datos.instrumentos[instrumento]?.name ?? instrumento;
}

/** El nombre de una pieza dentro de una frase: entre comillas, sin tocar mayúsculas ni género. */
const citar = (c: Contexto, instrumento: string): string => `«${nombreDe(c, instrumento)}»`;

/** Con su fuente, o diciendo que es cosa del juego. */
export function citaFuentes(c: Contexto, porque: Porque): string {
  const titulos = porque.fuentes.map((f) => c.datos.fuentes[f]?.titulo ?? f);
  return titulos.length ? `Fuente: ${titulos.join(' · ')}` : 'Convención elegida para este juego';
}

const sitio = (ref: string): [IdMesa, string] => ref.split('.') as [IdMesa, string];

function rotulo(c: Contexto, ref: string): string {
  const [mesa, zona] = sitio(ref);
  return `«${c.perfil.mesas[mesa].zonas[zona].rotulo}» de ${NOMBRE_MESA[mesa]}`;
}

/** Dónde espera cada pieza en la auxiliar mientras se cuenta. */
export function zonaDeRecuento(pieza: Pieza): string {
  if (pieza.zona?.startsWith('auxiliar.')) return pieza.zona;
  return pieza.cuenta === 'cortante' ? 'auxiliar.cortantes' : 'auxiliar.instrumental';
}

/** ¿Está la unidad en la zona donde se cuenta (o en su pareja de espejo)? */
function enRecuento(c: Contexto, pieza: Pieza, u: Unidad): boolean {
  if ('espera' in u.sitio) return false;
  const [mesa, zona] = sitio(zonaDeRecuento(pieza));
  const pareja = c.perfil.mesas[mesa].espejo.find((p) => p.includes(zona));
  return u.sitio.mesa === mesa && (pareja ?? [zona]).includes(u.sitio.zona);
}

const unidadesDe = (e: EstadoMesa, instrumento: string): Unidad[] =>
  e.unidades.filter((u) => u.instrumento === instrumento);

const piezaDe = (c: Contexto, instrumento: string): Pieza =>
  c.operacion.piezas.find((p) => p.instrumento === instrumento)!;

/**
 * Los fallos que merece la pena decir ahora. Una pieza de la Mayo que espera su recuento en la
 * auxiliar todavía no está mal puesta.
 */
export function erroresVisibles(c: Contexto, e: EstadoMesa): ErrorMesa[] {
  return e.errores.flatMap((error): ErrorMesa[] => {
    if (error.tipo !== 'zona') return [error];
    const pieza = piezaDe(c, error.instrumento!);
    const unidades = error.unidades.filter((id) => !enRecuento(c, pieza, e.unidades.find((u) => u.id === id)!));
    return unidades.length ? [{ ...error, unidades }] : [];
  });
}

export function describirError(c: Contexto, error: ErrorMesa): string {
  const nombre = error.instrumento ? nombreDe(c, error.instrumento) : '';
  const grupo = error.grupo ? NOMBRE_GRUPO[error.grupo] : '';
  switch (error.tipo) {
    case 'obligatoria-ausente':
      return `Falta en la mesa: ${nombre}.`;
    case 'trampa':
      return `No debería estar en la mesa: ${nombre}.`;
    case 'zona': {
      const pieza = piezaDe(c, error.instrumento!);
      return `${nombre}: su sitio es ${rotulo(c, pieza.zona!)}.`;
    }
    case 'orientacion-mangos':
      return 'Los mangos de las piezas con anillas no miran todos al mismo lado.';
    case 'orientacion-curvas':
      return 'Las piezas curvas no miran todas al mismo lado.';
    case 'sin-declarar':
      return `No has dicho el total de ${grupo}.`;
    case 'reabierto':
      return `Han cambiado las ${grupo} de la mesa después de contarlas: hay que contar ese grupo otra vez.`
        .replace('las instrumentos', 'los instrumentos')
        .replace('las cortantes', 'los cortantes')
        .replace('contarlas', error.grupo === 'gasa' ? 'contarlas' : 'contarlos');
    case 'total':
      return `El total de ${grupo} que has dicho no coincide con lo que hay en la mesa.`;
    case 'paquete-erroneo':
      return 'Has dado por bueno un paquete de gasas con un número equivocado: se devuelve entero.';
    case 'interrupcion':
      return `El perfil de este hospital no permite reanudar así el recuento de ${grupo}.`;
  }
}

/** El primer paso pendiente. `saltadas`: opcionales que el jugador ha dejado fuera. */
export function siguientePaso(c: Contexto, e: EstadoMesa, saltadas: ReadonlySet<string>): Paso {
  const usadas = c.operacion.piezas.filter(
    (p) => p.papel !== 'trampa' && !(p.papel === 'opcional' && saltadas.has(p.instrumento) && !unidadesDe(e, p.instrumento).some(estaPuesta)),
  );
  const errores = erroresVisibles(c, e);

  if (e.interrupcion) {
    return {
      fase: 'recuento',
      texto: 'Te han interrumpido a mitad del recuento: elige si sigues donde ibas o empiezas ese grupo de nuevo.',
      porque: c.perfil.recuento.porque,
    };
  }

  // Una trampa puesta se corrige antes de seguir.
  const trampa = errores.find((x) => x.tipo === 'trampa');
  if (trampa) {
    return {
      fase: 'repaso',
      texto: `${describirError(c, trampa)} Toca esa pieza y pulsa «Devolver», o arrástrala otra vez a «Por colocar».`,
      unidad: trampa.unidades[0],
      porque: trampa.porque,
    };
  }

  // 1. Todo lo que se usa, puesto para contarlo.
  for (const pieza of usadas) {
    const unidades = unidadesDe(e, pieza.instrumento);
    if (!unidades.length) {
      const mala = c.operacion.piezas.find((p) => p.sustituye === pieza.instrumento)!;
      return {
        fase: 'auxiliar',
        texto: `Falta ${citar(c, pieza.instrumento)}: en la bandeja hay ${citar(c, mala.instrumento)}. Toca esa pieza y pulsa «Devolver».`,
        porque: mala.porque,
        unidad: unidadesDe(e, mala.instrumento)[0]?.id,
      };
    }
    const suelta = unidades.find((u) => !estaPuesta(u));
    if (!suelta) continue;
    const ref = zonaDeRecuento(pieza);
    const propia = ref === pieza.zona;
    const zona = c.perfil.mesas[sitio(ref)[0]].zonas[sitio(ref)[1]];
    return {
      fase: 'auxiliar',
      texto: `Arrastra ${citar(c, pieza.instrumento)}${pieza.cantidad > 1 && !pieza.paquete ? ` (son ${pieza.cantidad})` : ''} de «Por colocar» a ${rotulo(c, ref)}${propia ? '' : ' para contarlo'}.`,
      porque: propia ? pieza.porque : zona.porque,
      unidad: suelta.id,
      ...(pieza.papel === 'opcional' ? { opcional: pieza.instrumento } : {}),
    };
  }

  // 2. Recuento, en el orden del perfil.
  const orden = c.perfil.recuento.orden.filter((g): g is GrupoRecuento => GRUPOS.includes(g as GrupoRecuento));
  for (const grupo of orden) {
    const puestas = e.unidades.filter((u) => estaPuesta(u) && piezaDe(c, u.instrumento).cuenta === grupo);
    if (!puestas.length) continue;
    const { senaladas, declarado } = e.recuento[grupo];
    const pendientes = puestas.filter((u) => !senaladas.includes(u.id));
    if (grupo === 'gasa') {
      const corto = puestas.find(
        (u) => u.paquete && puestas.filter((o) => o.paquete === u.paquete).length < c.perfil.recuento.gasasPorPaquete,
      );
      if (corto && !pendientes.length) {
        return {
          fase: 'recuento',
          texto: `El paquete trae ${puestas.length} gasas y no ${c.perfil.recuento.gasasPorPaquete}: tócalo y pulsa «Devolver». No se completa: se aparta entero.`,
          porque: c.perfil.recuento.porque,
          unidad: corto.id,
        };
      }
    }
    if (pendientes.length) {
      const u = pendientes[0];
      const texto = u.paquete
        ? `Recuento de gasas: toca el paquete y pulsa «Contar» una vez por gasa (llevas ${puestas.length - pendientes.length}).`
        : `Recuento de ${NOMBRE_GRUPO[grupo]}: toca ${citar(c, u.instrumento)} y pulsa «Contar».`;
      return { fase: 'recuento', texto, porque: c.perfil.recuento.porque, unidad: u.id };
    }
    if (declarado !== puestas.length || errores.some((x) => x.grupo === grupo)) {
      return {
        fase: 'recuento',
        texto: `Ya has señalado ${grupo === 'gasa' ? 'todas las gasas' : `todos los ${NOMBRE_GRUPO[grupo]}`}: pulsa «Decir total», elige «${NOMBRE_GRUPO[grupo]}» y di cuántos hay.`,
        porque: c.perfil.recuento.porque,
      };
    }
  }

  // 3. La Mayo, de izquierda a derecha.
  const paraMayo = usadas
    .filter((p) => p.zona?.startsWith('mayo.'))
    .sort((a, b) => puesto(c, a) - puesto(c, b));
  for (const pieza of paraMayo) {
    const unidades = unidadesDe(e, pieza.instrumento);
    const mal = errores.find((x) => x.tipo === 'zona' && x.instrumento === pieza.instrumento);
    const falta = unidades.some((u) => u.sitio.mesa !== 'mayo' || 'espera' in u.sitio);
    // La sutura también vale en los cortantes de la auxiliar (`acepta`), pero aquí se enseña su sitio.
    if (!mal && !falta) continue;
    const nombre = citar(c, pieza.instrumento);
    const zona = c.perfil.mesas.mayo.zonas[sitio(pieza.zona!)[1]].rotulo;
    const fuera = unidades.find((u) => u.sitio.mesa !== 'mayo');
    // Se dice dónde está de verdad: en la auxiliar ya no está «Por colocar», sino en una zona.
    const donde = !fuera
      ? ''
      : 'espera' in fuera.sitio
        ? '«Por colocar»'
        : `«${c.perfil.mesas.auxiliar.zonas[fuera.sitio.zona].rotulo}»`;
    return {
      fase: 'mayo',
      texto: fuera
        ? `Monta la Mayo: pulsa «Auxiliar», toca ${nombre} (está en ${donde}) y pulsa «A la Mayo».`
        : `Monta la Mayo: en la mesa «Mayo», arrastra ${nombre} a «${zona}».`,
      porque: pieza.porque,
      // La que falta por poner, no una gemela que ya está en su sitio.
      unidad: (unidades.find((u) => u.sitio.mesa !== 'mayo') ?? unidades.find((u) => 'espera' in u.sitio) ?? unidades[0]).id,
    };
  }

  // 4. Repaso: lo que quede mal.
  const resto = errores[0];
  if (resto) {
    const girar = resto.tipo.startsWith('orientacion') ? ' Toca una y pulsa «Girar».' : '';
    return { fase: 'repaso', texto: `${describirError(c, resto)}${girar}`, porque: resto.porque };
  }
  return { fase: 'hecho', texto: 'Mesa lista.' };
}

/** Puesto de izquierda a derecha en la Mayo; la franja sin orden, al final. */
function puesto(c: Contexto, p: Pieza): number {
  return c.perfil.mesas.mayo.zonas[sitio(p.zona!)[1]].orden ?? 99;
}
