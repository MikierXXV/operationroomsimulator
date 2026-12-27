/** La nota sobre 100 (apartado 6). Lógica pura sobre una foto de las mesas. */
import { estaPuesta, GRUPOS, juzgarGrupo, type Recuento } from './recuento';
import type {
  Desglose,
  ErrorMesa,
  IdMesa,
  Operacion,
  Perfil,
  Pieza,
  Rasgos,
  Unidad,
} from './tipos';

export interface Foto {
  operacion: Operacion;
  perfil: Perfil;
  rasgos: Record<string, Rasgos>;
  unidades: Unidad[];
  /** Paquetes que llegaron con un número equivocado. */
  paquetesErroneos: Set<string>;
  recuento: Recuento;
}

export interface Puntuacion {
  nota: number;
  aprobado: boolean;
  partes: Desglose;
  graves: ErrorMesa[];
  errores: ErrorMesa[];
  espejo: Record<IdMesa, boolean>;
}

/** Nombre de zona con el que se lee `zona` de una mesa en espejo. */
function reflejar(perfil: Perfil, mesa: IdMesa, zona: string): string {
  for (const [a, b] of perfil.mesas[mesa].espejo) {
    if (zona === a) return b;
    if (zona === b) return a;
  }
  return zona;
}

interface Lectura {
  espejo: Record<IdMesa, boolean>;
  zona: number;
  orden: number;
  /** Unidades puestas que no están en un sitio válido. */
  fuera: { pieza: Pieza; unidades: string[] }[];
}

function leer(foto: Foto, espejo: Record<IdMesa, boolean>): Lectura {
  const { operacion, perfil, unidades } = foto;
  let evaluadas = 0;
  let validas = 0;
  const fuera: Lectura['fuera'] = [];
  const enFila: { x: number; orden: number }[] = [];

  for (const pieza of operacion.piezas) {
    if (pieza.papel === 'trampa') continue;
    const puestas = unidades.filter((u) => u.instrumento === pieza.instrumento && estaPuesta(u));
    if (pieza.papel === 'obligatoria' || puestas.length) evaluadas++;

    const sitios = [pieza.zona!, ...pieza.acepta];
    const mal = puestas.filter((u) => {
      if ('espera' in u.sitio) return true;
      const { mesa, zona } = u.sitio;
      const leida = espejo[mesa] ? reflejar(perfil, mesa, zona) : zona;
      return !sitios.includes(`${mesa}.${leida}`);
    });
    if (puestas.length && !mal.length) validas++;
    if (mal.length) fuera.push({ pieza, unidades: mal.map((u) => u.id) });

    // Orden: el que le toca es el de su zona de la Mayo que tenga puesto en la fila.
    const orden = sitios
      .filter((s) => s.startsWith('mayo.'))
      .map((s) => perfil.mesas.mayo.zonas[s.slice('mayo.'.length)].orden)
      .find((o) => o !== undefined);
    if (orden === undefined) continue;
    for (const u of puestas) {
      if ('espera' in u.sitio || u.sitio.mesa !== 'mayo') continue;
      if (perfil.mesas.mayo.zonas[u.sitio.zona].orden === undefined) continue;
      enFila.push({ x: espejo.mayo ? 1 - u.sitio.x : u.sitio.x, orden });
    }
  }

  let parejas = 0;
  let bien = 0;
  for (let i = 0; i < enFila.length; i++) {
    for (let j = i + 1; j < enFila.length; j++) {
      const a = enFila[i];
      const b = enFila[j];
      if (a.orden === b.orden) continue;
      parejas++;
      if ((a.x - b.x) * (a.orden - b.orden) > 0) bien++;
    }
  }

  return {
    espejo,
    zona: evaluadas ? (25 * validas) / evaluadas : 0,
    orden: parejas ? (10 * bien) / parejas : 0,
    fuera,
  };
}

/** La mejor lectura, sumando zona y orden. A igualdad gana la normal. */
function mejorLectura(foto: Foto): Lectura {
  const opciones = (m: IdMesa): boolean[] =>
    foto.perfil.mesas[m].espejo.length ? [false, true] : [false];
  let mejor: Lectura | null = null;
  for (const auxiliar of opciones('auxiliar')) {
    for (const mayo of opciones('mayo')) {
      const l = leer(foto, { auxiliar, mayo });
      if (!mejor || l.zona + l.orden > mejor.zona + mejor.orden + 1e-9) mejor = l;
    }
  }
  return mejor!;
}

function orientacion(foto: Foto): { puntos: number; errores: ErrorMesa[] } {
  const { operacion, perfil, rasgos, unidades } = foto;
  const conAnillas = unidades.filter((u) => {
    const pieza = operacion.piezas.find((p) => p.instrumento === u.instrumento)!;
    return (
      pieza.papel !== 'trampa' &&
      rasgos[u.instrumento].anillas &&
      !('espera' in u.sitio) &&
      u.sitio.mesa === 'mayo'
    );
  });
  if (conAnillas.length < 2) return { puntos: 0, errores: [] };

  const { exigir, mangos, porque } = perfil.orientacion;
  const sentido = mangos === 'quien-instrumenta' ? 0 : 180;
  const mangosBien =
    exigir === 'sentido'
      ? conAnillas.every((u) => u.giro === sentido)
      : conAnillas.every((u) => u.giro === conAnillas[0].giro);
  const curvas = conAnillas.filter((u) => rasgos[u.instrumento].curva);
  const curvasBien = curvas.every((u) => u.giro === curvas[0].giro);

  const errores: ErrorMesa[] = [];
  if (!mangosBien) {
    errores.push({ tipo: 'orientacion-mangos', unidades: conAnillas.map((u) => u.id), porque });
  }
  if (curvas.length >= 2 && !curvasBien) {
    errores.push({ tipo: 'orientacion-curvas', unidades: curvas.map((u) => u.id), porque });
  }
  // Sin dos curvas que comparar, sus 5 puntos van con los mangos.
  const puntos =
    curvas.length < 2 ? (mangosBien ? 10 : 0) : (mangosBien ? 5 : 0) + (curvasBien ? 5 : 0);
  return { puntos, errores };
}

export function puntuar(foto: Foto): Puntuacion {
  const { operacion, perfil, unidades, recuento, paquetesErroneos } = foto;
  const errores: ErrorMesa[] = [];
  const graves: ErrorMesa[] = [];

  let obligatorias = 0;
  let obligatoriasPuestas = 0;
  let trampasPuestas = 0;
  for (const pieza of operacion.piezas) {
    const puestas = unidades
      .filter((u) => u.instrumento === pieza.instrumento && estaPuesta(u))
      .map((u) => u.id);
    const base = { instrumento: pieza.instrumento, porque: pieza.porque };
    if (pieza.papel === 'obligatoria') {
      obligatorias++;
      if (puestas.length) obligatoriasPuestas++;
      else {
        const e: ErrorMesa = { tipo: 'obligatoria-ausente', unidades: [], ...base };
        errores.push(e);
        graves.push(e);
      }
    } else if (pieza.papel === 'trampa' && puestas.length) {
      trampasPuestas++;
      const e: ErrorMesa = { tipo: 'trampa', unidades: puestas, ...base };
      errores.push(e);
      if (pieza.grave) graves.push(e);
    }
  }
  const seleccion = obligatorias
    ? (30 * Math.max(0, obligatoriasPuestas - trampasPuestas)) / obligatorias
    : 0;

  const lectura = mejorLectura(foto);
  for (const { pieza, unidades: ids } of lectura.fuera) {
    errores.push({
      tipo: 'zona',
      unidades: ids,
      instrumento: pieza.instrumento,
      porque: pieza.porque,
    });
  }

  const giro = orientacion(foto);
  errores.push(...giro.errores);

  const partesRecuento = { gasa: 0, cortante: 0, instrumento: 0, orden: 0, total: 0 };
  const puntos = { gasa: 8, cortante: 8, instrumento: 6 };
  for (const grupo of GRUPOS) {
    const delGrupo = unidades.filter(
      (u) =>
        estaPuesta(u) &&
        operacion.piezas.find((p) => p.instrumento === u.instrumento)!.cuenta === grupo,
    );
    const erroneas = delGrupo.filter((u) => u.paquete && paquetesErroneos.has(u.paquete));
    const juicio = juzgarGrupo(
      recuento,
      grupo,
      delGrupo.map((u) => u.id),
      erroneas.map((u) => u.id),
    );
    if (juicio.correcto) partesRecuento[grupo] = puntos[grupo];
    errores.push(...juicio.errores);
    graves.push(...juicio.graves);
  }
  const debido = perfil.recuento.orden.filter((c) => c !== 'varios');
  if (debido.length && debido.every((g, i) => recuento.secuencia[i] === g)) partesRecuento.orden = 3;
  partesRecuento.total =
    partesRecuento.gasa + partesRecuento.cortante + partesRecuento.instrumento + partesRecuento.orden;

  const partes: Desglose = {
    seleccion,
    zona: lectura.zona,
    orden: lectura.orden,
    orientacion: giro.puntos,
    recuento: partesRecuento,
  };
  const nota = Math.round(
    partes.seleccion + partes.zona + partes.orden + partes.orientacion + partesRecuento.total,
  );
  return {
    nota,
    aprobado: nota >= 80 && graves.length === 0,
    partes,
    graves,
    errores,
    espejo: lectura.espejo,
  };
}
