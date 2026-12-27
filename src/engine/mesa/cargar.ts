/**
 * Lee y valida los JSON de la mesa. Las operaciones y los perfiles se descubren con
 * `import.meta.glob`: añadir un fichero basta. Se importan como texto para que un JSON roto diga
 * qué fichero es.
 */
import type { Instrument } from '../../types/contracts';
import catalogo from '../catalog.json';
import type {
  Cuenta,
  DatosMesa,
  Fuente,
  IdMesa,
  Operacion,
  Perfil,
  Pieza,
  Rasgos,
} from './tipos';

/** Ruta -> texto del fichero. */
export type Ficheros = Record<string, string>;

export interface Entradas {
  operaciones: Ficheros;
  perfiles: Ficheros;
  instrumentos: [ruta: string, texto: string];
  fuentes: [ruta: string, texto: string];
  catalogo?: Instrument[];
}

type Obj = Record<string, unknown>;

const MESAS: IdMesa[] = ['auxiliar', 'mayo'];
const CUENTAS: Cuenta[] = ['gasa', 'cortante', 'instrumento', 'varios'];
const PAPELES = ['obligatoria', 'opcional', 'trampa'];
const PASOS = ['auxiliar', 'recuento', 'mayo', 'repaso'];
const IMPREVISTOS = ['paquete-corto', 'jeringa-sin-etiqueta', 'interrupcion'];

function fallo(fichero: string, campo: string, mensaje: string): never {
  throw new Error(`${fichero}: ${campo}: ${mensaje}`);
}

function leer(fichero: string, texto: string): Obj {
  let valor: unknown;
  try {
    valor = JSON.parse(texto);
  } catch (e) {
    fallo(fichero, 'JSON', `mal escrito (${(e as Error).message})`);
  }
  return objeto(fichero, '(raíz)', valor);
}

function esObjeto(v: unknown): v is Obj {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

function objeto(f: string, c: string, v: unknown): Obj {
  if (!esObjeto(v)) fallo(f, c, 'tiene que ser un objeto');
  return v;
}

function lista(f: string, c: string, v: unknown): unknown[] {
  if (!Array.isArray(v)) fallo(f, c, 'tiene que ser una lista');
  return v;
}

function cadena(f: string, c: string, v: unknown): string {
  if (typeof v !== 'string' || !v) fallo(f, c, 'tiene que ser un texto');
  return v;
}

function numero(f: string, c: string, v: unknown): number {
  if (typeof v !== 'number' || !Number.isFinite(v)) fallo(f, c, 'tiene que ser un número');
  return v;
}

function booleano(f: string, c: string, v: unknown): boolean {
  if (typeof v !== 'boolean') fallo(f, c, 'tiene que ser true o false');
  return v;
}

function uno<T extends string>(f: string, c: string, v: unknown, validos: readonly T[]): T {
  if (!validos.includes(v as T)) fallo(f, c, `tiene que ser uno de: ${validos.join(', ')}`);
  return v as T;
}

function porque(f: string, c: string, v: unknown, fuentes: Record<string, Fuente>): void {
  const o = objeto(f, c, v);
  cadena(f, `${c}.texto`, o.texto);
  lista(f, `${c}.fuentes`, o.fuentes).forEach((id, i) => {
    if (!fuentes[id as string]) fallo(f, `${c}.fuentes[${i}]`, `la fuente «${String(id)}» no existe`);
  });
}

/** `extiende`: los objetos se mezclan campo a campo; listas y valores sueltos se sustituyen. */
function mezclar(base: Obj, encima: Obj): Obj {
  const out: Obj = { ...base };
  for (const [k, v] of Object.entries(encima)) {
    const previo = out[k];
    out[k] = esObjeto(previo) && esObjeto(v) ? mezclar(previo, v) : v;
  }
  return out;
}

function resolverPerfiles(ficheros: Ficheros): Map<string, { fichero: string; datos: Obj }> {
  const crudos = new Map<string, { fichero: string; datos: Obj }>();
  for (const [fichero, texto] of Object.entries(ficheros)) {
    const datos = leer(fichero, texto);
    const id = cadena(fichero, 'id', datos.id);
    if (crudos.has(id)) fallo(fichero, 'id', `el perfil «${id}» está repetido`);
    crudos.set(id, { fichero, datos });
  }
  const resueltos = new Map<string, { fichero: string; datos: Obj }>();
  const resolver = (id: string, cadenaDe: string[]): Obj => {
    const { fichero, datos } = crudos.get(id)!;
    if (datos.extiende === undefined) return datos;
    const padre = cadena(fichero, 'extiende', datos.extiende);
    if (!crudos.has(padre)) fallo(fichero, 'extiende', `el perfil «${padre}» no existe`);
    if (cadenaDe.includes(padre)) fallo(fichero, 'extiende', 'los perfiles se extienden en círculo');
    const { extiende: _, ...propio } = datos;
    return mezclar(resolver(padre, [...cadenaDe, padre]), propio);
  };
  for (const [id, { fichero }] of crudos) resueltos.set(id, { fichero, datos: resolver(id, [id]) });
  return resueltos;
}

function validarPerfil(f: string, d: Obj, fuentes: Record<string, Fuente>): Perfil {
  if (d.formato !== 1) fallo(f, 'formato', 'tiene que ser 1');
  cadena(f, 'nombre', d.nombre);
  const mesas = objeto(f, 'mesas', d.mesas);
  for (const idMesa of MESAS) {
    const c = `mesas.${idMesa}`;
    const mesa = objeto(f, c, mesas[idMesa]);
    const medidas = lista(f, `${c}.medidas`, mesa.medidas);
    if (medidas.length !== 2) fallo(f, `${c}.medidas`, 'son ancho y fondo');
    medidas.forEach((m, i) => {
      if (numero(f, `${c}.medidas[${i}]`, m) <= 0) fallo(f, `${c}.medidas[${i}]`, 'tiene que ser positivo');
    });
    booleano(f, `${c}.rodillo`, mesa.rodillo);
    const zonas = objeto(f, `${c}.zonas`, mesa.zonas);
    if (!Object.keys(zonas).length) fallo(f, `${c}.zonas`, 'no hay ninguna zona');
    for (const [nombre, valor] of Object.entries(zonas)) {
      const cz = `${c}.zonas.${nombre}`;
      const zona = objeto(f, cz, valor);
      cadena(f, `${cz}.rotulo`, zona.rotulo);
      const rect = lista(f, `${cz}.rect`, zona.rect).map((n, i) => numero(f, `${cz}.rect[${i}]`, n));
      const [x, y, w, h] = rect;
      if (rect.length !== 4 || x < 0 || y < 0 || w <= 0 || h <= 0 || x + w > 1.0001 || y + h > 1.0001) {
        fallo(f, `${cz}.rect`, 'es [x, y, ancho, alto] dentro de 0 a 1');
      }
      if (zona.orden !== undefined) numero(f, `${cz}.orden`, zona.orden);
      if (zona.porque !== undefined) porque(f, `${cz}.porque`, zona.porque, fuentes);
    }
    lista(f, `${c}.espejo`, mesa.espejo).forEach((pareja, i) => {
      const p = lista(f, `${c}.espejo[${i}]`, pareja);
      if (p.length !== 2) fallo(f, `${c}.espejo[${i}]`, 'es una pareja de zonas');
      p.forEach((z) => {
        if (!zonas[z as string]) fallo(f, `${c}.espejo[${i}]`, `la zona «${String(z)}» no existe`);
      });
    });
  }
  const orientacion = objeto(f, 'orientacion', d.orientacion);
  uno(f, 'orientacion.mangos', orientacion.mangos, ['quien-instrumenta', 'paciente']);
  uno(f, 'orientacion.exigir', orientacion.exigir, ['coherencia', 'sentido']);
  uno(f, 'orientacion.curvas', orientacion.curvas, ['mismo-lado']);
  if (orientacion.porque !== undefined) porque(f, 'orientacion.porque', orientacion.porque, fuentes);
  const recuento = objeto(f, 'recuento', d.recuento);
  lista(f, 'recuento.orden', recuento.orden).forEach((c, i) => uno(f, `recuento.orden[${i}]`, c, CUENTAS));
  if (numero(f, 'recuento.gasasPorPaquete', recuento.gasasPorPaquete) < 2) {
    fallo(f, 'recuento.gasasPorPaquete', 'tiene que ser 2 o más');
  }
  uno(f, 'recuento.trasInterrupcion', recuento.trasInterrupcion, ['cualquiera', 'seguir', 'empezar']);
  if (recuento.porque !== undefined) porque(f, 'recuento.porque', recuento.porque, fuentes);
  return d as unknown as Perfil;
}

/** ¿Cabe la huella (metros) en la zona, a lo largo o a lo ancho? */
function cabe(perfil: Perfil, zona: string, largo: number, ancho: number): boolean {
  const [idMesa, nombre] = zona.split('.') as [IdMesa, string];
  const mesa = perfil.mesas[idMesa];
  const [, , w, h] = mesa.zonas[nombre].rect;
  const a = w * mesa.medidas[0];
  const b = h * mesa.medidas[1];
  return Math.max(largo, ancho) <= Math.max(a, b) && Math.min(largo, ancho) <= Math.min(a, b);
}

/**
 * Que las zonas de la operación existan en el perfil y que las piezas quepan en ellas. También la usa
 * el motor, porque la pantalla de inicio puede elegir otro perfil.
 */
export function validarZonas(
  fichero: string,
  operacion: Operacion,
  perfil: Perfil,
  rasgos: Record<string, Rasgos>,
): void {
  operacion.piezas.forEach((pieza, i) => {
    const zonas: [string, string][] = [];
    if (pieza.zona) zonas.push([`piezas[${i}].zona`, pieza.zona]);
    pieza.acepta.forEach((z, j) => zonas.push([`piezas[${i}].acepta[${j}]`, z]));
    const [largo, ancho] = rasgos[pieza.instrumento].huella;
    // Las unidades sueltas van una al lado de otra; un paquete ocupa lo que una.
    const juntas = pieza.paquete ? 1 : pieza.cantidad;
    for (const [campo, zona] of zonas) {
      const [idMesa, nombre, ...resto] = zona.split('.');
      const mesa = perfil.mesas[idMesa as IdMesa];
      if (!mesa || !mesa.zonas[nombre] || resto.length) {
        fallo(fichero, campo, `la zona «${zona}» no existe en el perfil «${perfil.id}»`);
      }
      if (!cabe(perfil, zona, largo, ancho * juntas)) {
        fallo(fichero, campo, `«${pieza.instrumento}» no cabe en la zona «${zona}» del perfil «${perfil.id}»`);
      }
    }
  });
}

function validarOperacion(f: string, d: Obj, datos: DatosMesa): Operacion {
  if (d.formato !== 2) fallo(f, 'formato', 'tiene que ser 2');
  for (const c of ['id', 'nombre', 'especialidad', 'encargo', 'nota', 'perfil']) cadena(f, c, d[c]);
  numero(f, 'nivel', d.nivel);
  const perfil = datos.perfiles[d.perfil as string];
  if (!perfil) fallo(f, 'perfil', `el perfil «${String(d.perfil)}» no existe`);

  const vistos = new Set<string>();
  const piezas = lista(f, 'piezas', d.piezas).map((valor, i): Pieza => {
    const c = `piezas[${i}]`;
    const p = objeto(f, c, valor);
    const id = cadena(f, `${c}.instrumento`, p.instrumento);
    if (!datos.instrumentos[id]) fallo(f, `${c}.instrumento`, `el instrumento «${id}» no existe`);
    if (!datos.rasgos[id]) fallo(f, `${c}.instrumento`, `«${id}» no tiene rasgos en instrumentos.json`);
    if (vistos.has(id)) fallo(f, `${c}.instrumento`, `«${id}» está repetido`);
    vistos.add(id);
    const cantidad = numero(f, `${c}.cantidad`, p.cantidad);
    if (!Number.isInteger(cantidad) || cantidad < 1) fallo(f, `${c}.cantidad`, 'tiene que ser un entero de 1 o más');
    const papel = uno(f, `${c}.papel`, p.papel, PAPELES);
    uno(f, `${c}.cuenta`, p.cuenta, CUENTAS);
    if (papel !== 'trampa') cadena(f, `${c}.zona`, p.zona);
    else if (p.zona !== undefined) fallo(f, `${c}.zona`, 'una trampa no tiene zona');
    const acepta = p.acepta === undefined ? [] : lista(f, `${c}.acepta`, p.acepta);
    acepta.forEach((z, j) => cadena(f, `${c}.acepta[${j}]`, z));
    if (p.paquete !== undefined) booleano(f, `${c}.paquete`, p.paquete);
    if (p.grave !== undefined) booleano(f, `${c}.grave`, p.grave);
    porque(f, `${c}.porque`, p.porque, datos.fuentes);
    return { ...(p as unknown as Pieza), acepta: acepta as string[] };
  });
  piezas.forEach((p, i) => {
    if (p.sustituye === undefined) return;
    const buena = piezas.find((o) => o.instrumento === p.sustituye);
    if (!buena || buena.papel === 'trampa') {
      fallo(f, `piezas[${i}].sustituye`, `«${p.sustituye}» no es una pieza correcta de la operación`);
    }
  });
  lista(f, 'pasos', d.pasos).forEach((p, i) => uno(f, `pasos[${i}]`, p, PASOS));
  lista(f, 'imprevistos', d.imprevistos).forEach((x, i) => uno(f, `imprevistos[${i}]`, x, IMPREVISTOS));

  const operacion = { ...(d as unknown as Operacion), piezas };
  validarZonas(f, operacion, perfil, datos.rasgos);
  return operacion;
}

export function cargarDesde(entradas: Entradas): DatosMesa {
  const datos: DatosMesa = {
    operaciones: {},
    perfiles: {},
    instrumentos: {},
    rasgos: {},
    fuentes: {},
  };

  const [fFuentes, tFuentes] = entradas.fuentes;
  lista(fFuentes, 'fuentes', leer(fFuentes, tFuentes).fuentes).forEach((valor, i) => {
    const o = objeto(fFuentes, `fuentes[${i}]`, valor);
    for (const c of ['id', 'titulo', 'url', 'sostiene']) cadena(fFuentes, `fuentes[${i}].${c}`, o[c]);
    datos.fuentes[o.id as string] = o as unknown as Fuente;
  });

  for (const ins of entradas.catalogo ?? (catalogo.instruments as unknown as Instrument[])) {
    datos.instrumentos[ins.id] = ins;
  }
  const [fIns, tIns] = entradas.instrumentos;
  const nuevos = leer(fIns, tIns);
  if (nuevos.formato !== 1) fallo(fIns, 'formato', 'tiene que ser 1');
  lista(fIns, 'instrumentos', nuevos.instrumentos).forEach((valor, i) => {
    const o = objeto(fIns, `instrumentos[${i}]`, valor);
    for (const c of ['id', 'name', 'category']) cadena(fIns, `instrumentos[${i}].${c}`, o[c]);
    if (datos.instrumentos[o.id as string]) {
      fallo(fIns, `instrumentos[${i}].id`, `«${String(o.id)}» ya existe`);
    }
    datos.instrumentos[o.id as string] = o as unknown as Instrument;
  });
  for (const [id, valor] of Object.entries(objeto(fIns, 'rasgos', nuevos.rasgos))) {
    const c = `rasgos.${id}`;
    if (!datos.instrumentos[id]) fallo(fIns, c, `el instrumento «${id}» no existe`);
    const r = objeto(fIns, c, valor);
    booleano(fIns, `${c}.anillas`, r.anillas);
    booleano(fIns, `${c}.curva`, r.curva);
    const huella = lista(fIns, `${c}.huella`, r.huella);
    if (huella.length !== 2) fallo(fIns, `${c}.huella`, 'es largo y ancho');
    huella.forEach((n, i) => numero(fIns, `${c}.huella[${i}]`, n));
    datos.rasgos[id] = r as unknown as Rasgos;
  }

  for (const [id, { fichero, datos: d }] of resolverPerfiles(entradas.perfiles)) {
    datos.perfiles[id] = validarPerfil(fichero, d, datos.fuentes);
  }

  for (const [fichero, texto] of Object.entries(entradas.operaciones)) {
    const operacion = validarOperacion(fichero, leer(fichero, texto), datos);
    if (datos.operaciones[operacion.id]) fallo(fichero, 'id', `la operación «${operacion.id}» está repetida`);
    datos.operaciones[operacion.id] = operacion;
  }
  return datos;
}

/** Los ficheros reales del juego. Vite exige las opciones escritas en cada llamada. */
export function entradasDelJuego(): Entradas {
  const operaciones = import.meta.glob<string>('../../data/operaciones/*.json', { eager: true, query: '?raw', import: 'default' });
  const perfiles = import.meta.glob<string>('../../data/perfiles/*.json', { eager: true, query: '?raw', import: 'default' });
  const instrumentos = import.meta.glob<string>('../../data/instrumentos.json', { eager: true, query: '?raw', import: 'default' });
  const fuentes = import.meta.glob<string>('../../data/fuentes.json', { eager: true, query: '?raw', import: 'default' });
  return {
    // Copias: el objeto del glob no debe poder cambiarse desde fuera.
    operaciones: { ...operaciones },
    perfiles: { ...perfiles },
    instrumentos: Object.entries(instrumentos)[0],
    fuentes: Object.entries(fuentes)[0],
  };
}

export function cargar(): DatosMesa {
  return cargarDesde(entradasDelJuego());
}
