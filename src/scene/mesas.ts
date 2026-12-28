/**
 * Geometría de las dos mesas: dónde están en la sala, huecos libres, bandejas de espera y encuadre.
 * Sin three.js. Las medidas y las zonas salen del perfil (`generico.json`), no de aquí.
 *
 * Ejes como en `layout.ts`: X ancho, Z profundidad (+ hacia quien instrumenta). La `x`, `y` de 0 a 1
 * del motor es (x, z) dentro de cada mesa.
 */
import type { IdMesa, Mesa, Perfil } from '../engine/mesa/tipos';
import { SURFACE_Y, type Margenes, type Rect, type Vista } from './layout';

/** Tamaño de las piezas en las mesas nuevas, sobre el real. */
export const ESCALA_MESA = 1.5;
/** Ancho de cada bandeja de espera y huecos entre mesas, en metros. */
export const BANDEJA_ANCHO = 0.47;
const SEPARA_BANDEJA = 0.03;
const SEPARA_MESAS = 0.16;
const CENTRO_Z = -0.35;
/** Radio del paño enrollado de la Mayo. */
export const RODILLO_R = 0.012;
/** Aire entre dos piezas de una misma zona. */
export const HOLGURA = 0.006;
/** Franja del fondo de cada bandeja de espera reservada al letrero «Por colocar». */
export const ROTULO_BANDEJA = 0.04;

export type IdVista = IdMesa | 'ambas';

export interface SitioMesa {
  mesa: Rect;
  bandeja: Rect;
}

export type Distribucion = Record<IdMesa, SitioMesa>;

const rect = (cx: number, cz: number, ancho: number, fondo: number): Rect => ({
  minX: cx - ancho / 2,
  maxX: cx + ancho / 2,
  minZ: cz - fondo / 2,
  maxZ: cz + fondo / 2,
});

/** De izquierda a derecha: espera de la auxiliar, auxiliar, Mayo, espera de la Mayo. */
export function distribuir(perfil: Perfil): Distribucion {
  const [aw, ad] = perfil.mesas.auxiliar.medidas;
  const [mw, md] = perfil.mesas.mayo.medidas;
  const total = BANDEJA_ANCHO * 2 + SEPARA_BANDEJA * 2 + SEPARA_MESAS + aw + mw;
  let x = -total / 2;
  const poner = (ancho: number, fondo: number, despues: number): Rect => {
    const r = rect(x + ancho / 2, CENTRO_Z, ancho, fondo);
    x += ancho + despues;
    return r;
  };
  const bandejaAux = poner(BANDEJA_ANCHO, ad, SEPARA_BANDEJA);
  const auxiliar = poner(aw, ad, SEPARA_MESAS);
  const mayo = poner(mw, md, SEPARA_BANDEJA);
  return {
    auxiliar: { mesa: auxiliar, bandeja: bandejaAux },
    mayo: { mesa: mayo, bandeja: poner(BANDEJA_ANCHO, md, 0) },
  };
}

export function zonaRect(mesa: Rect, zona: [number, number, number, number]): Rect {
  const [x, y, w, h] = zona;
  const ancho = mesa.maxX - mesa.minX;
  const fondo = mesa.maxZ - mesa.minZ;
  return {
    minX: mesa.minX + x * ancho,
    maxX: mesa.minX + (x + w) * ancho,
    minZ: mesa.minZ + y * fondo,
    maxZ: mesa.minZ + (y + h) * fondo,
  };
}

export function distanciaARect(x: number, z: number, r: Rect): number {
  return Math.hypot(Math.max(r.minX - x, 0, x - r.maxX), Math.max(r.minZ - z, 0, z - r.maxZ));
}

/** Qué hay bajo un punto: una bandeja de espera o, si no, la mesa más cercana. */
export function destinoEn(d: Distribucion, x: number, z: number): { mesa: IdMesa; espera: boolean } {
  const ids: IdMesa[] = ['auxiliar', 'mayo'];
  const bandeja = ids.find((id) => distanciaARect(x, z, d[id].bandeja) === 0);
  if (bandeja) return { mesa: bandeja, espera: true };
  const [a, m] = ids.map((id) => distanciaARect(x, z, d[id].mesa));
  return { mesa: a <= m ? 'auxiliar' : 'mayo', espera: false };
}

/** La misma regla que `MotorMesa.colocar`: fuera de toda zona, la más cercana. */
export function zonaCercana(mesa: Mesa, caja: Rect, x: number, z: number): string {
  let mejor = '';
  let dist = Infinity;
  for (const [id, zona] of Object.entries(mesa.zonas)) {
    const d = distanciaARect(x, z, zonaRect(caja, zona.rect));
    if (d < dist) {
      dist = d;
      mejor = id;
    }
  }
  return mejor;
}

/**
 * Centro libre más cercano a (`x`, `z`) para una huella `ancho` × `fondo` dentro de la zona, o `null`
 * si está llena. Con `zFija` (piezas apoyadas en el rodillo) solo se busca a lo ancho. Lo que no cabe
 * en un sentido se centra en él.
 */
export function buscarHueco(
  zona: Rect,
  ancho: number,
  fondo: number,
  ocupados: Rect[],
  x: number,
  z: number,
  zFija?: number,
): { x: number; z: number } | null {
  const eje = (min: number, max: number, largo: number, deseado: number): number[] => {
    const desde = min + largo / 2;
    const hasta = max - largo / 2;
    if (hasta <= desde) return [(min + max) / 2];
    const cerca = Math.min(hasta, Math.max(desde, deseado));
    const puntos = [cerca, desde, hasta];
    for (let p = desde; p < hasta; p += 0.005) puntos.push(p);
    return puntos;
  };
  const xs = eje(zona.minX, zona.maxX, ancho, x);
  const zs = zFija === undefined ? eje(zona.minZ, zona.maxZ, fondo, z) : [zFija];
  let mejor: { x: number; z: number } | null = null;
  let dist = Infinity;
  for (const cx of xs) {
    for (const cz of zs) {
      const d = Math.hypot(cx - x, cz - z);
      if (d >= dist) continue;
      const pisa = ocupados.some(
        (o) =>
          cx - ancho / 2 < o.maxX + HOLGURA &&
          cx + ancho / 2 > o.minX - HOLGURA &&
          cz - fondo / 2 < o.maxZ + HOLGURA &&
          cz + fondo / 2 > o.minZ - HOLGURA,
      );
      if (!pisa) {
        dist = d;
        mejor = { x: cx, z: cz };
      }
    }
  }
  return mejor;
}

/**
 * Cuando no queda hueco: pone todas en fila a lo ancho, en el orden de sus `x`, y devuelve las nuevas
 * `x` (en el mismo orden en que llegaron), o `null` si ni así caben. Las `z` no cambian.
 */
export function arrimar(zona: Rect, piezas: { ancho: number; x: number }[]): number[] | null {
  const ancho = zona.maxX - zona.minX;
  const suma = piezas.reduce((a, p) => a + p.ancho, 0);
  const huecos = piezas.length - 1;
  if (suma + HOLGURA * huecos > ancho) return null;
  // El aire que sobra, repartido entre ellas.
  const aire = huecos ? (ancho - suma) / huecos : 0;
  const xs = new Array<number>(piezas.length);
  let x = huecos ? zona.minX : zona.minX + (ancho - suma) / 2;
  for (const i of piezas.map((_, i) => i).sort((a, b) => piezas[a].x - piezas[b].x)) {
    xs[i] = x + piezas[i].ancho / 2;
    x += piezas[i].ancho + aire;
  }
  return xs;
}

export interface Bulto {
  ancho: number;
  fondo: number;
}

/**
 * Reparte la bandeja de espera en filas, en el orden dado, con la mayor escala (hasta 1) a la que
 * caben todas. Cada pieza conserva su sitio aunque las demás se vayan: se reparte siempre la lista
 * completa.
 */
export function empaquetar(piezas: Bulto[], bandeja: Rect): { escala: number; centros: { x: number; z: number }[] } {
  const borde = 0.012;
  const ancho = bandeja.maxX - bandeja.minX - borde * 2;
  const fondo = bandeja.maxZ - bandeja.minZ - borde * 2 - ROTULO_BANDEJA;
  const intentar = (s: number): { x: number; z: number }[] | null => {
    const filas: { indices: number[]; ancho: number; alto: number }[] = [];
    for (let i = 0; i < piezas.length; i++) {
      const w = piezas[i].ancho * s;
      const h = piezas[i].fondo * s;
      if (w > ancho || h > fondo) return null;
      // La primera fila donde entre de ancho: los huecos estrechos se rellenan.
      let fila = filas.find((f) => f.ancho + HOLGURA + w <= ancho);
      if (!fila) filas.push((fila = { indices: [], ancho: -HOLGURA, alto: 0 }));
      fila.indices.push(i);
      fila.ancho += HOLGURA + w;
      fila.alto = Math.max(fila.alto, h);
    }
    const alto = filas.reduce((a, f) => a + f.alto, 0) + HOLGURA * Math.max(0, filas.length - 1);
    if (alto > fondo) return null;
    const centros: { x: number; z: number }[] = new Array(piezas.length);
    let z = bandeja.minZ + borde + ROTULO_BANDEJA;
    for (const fila of filas) {
      let x = bandeja.minX + borde + (ancho - fila.ancho) / 2;
      for (const i of fila.indices) {
        const w = piezas[i].ancho * s;
        centros[i] = { x: x + w / 2, z: z + fila.alto / 2 };
        x += w + HOLGURA;
      }
      z += fila.alto + HOLGURA;
    }
    return centros;
  };
  for (let s = 1; s > 0.2; s -= 0.02) {
    const centros = intentar(s);
    if (centros) return { escala: s, centros };
  }
  return {
    escala: 0.2,
    centros: piezas.map(() => ({ x: (bandeja.minX + bandeja.maxX) / 2, z: (bandeja.minZ + bandeja.maxZ) / 2 })),
  };
}

/** Inclinación de la cámara sobre la horizontal: casi cenital, para que las piezas no se acorten. */
const ELEVACION = (76 * Math.PI) / 180;
const DISTANCIA = 3;

/** Cámara para una mesa con su bandeja, o para las dos. */
export function vistaCamara(d: Distribucion, vista: IdVista): Vista {
  const ids: IdMesa[] = vista === 'ambas' ? ['auxiliar', 'mayo'] : [vista];
  const cajas = ids.flatMap((id) => [d[id].mesa, d[id].bandeja]);
  const minX = Math.min(...cajas.map((c) => c.minX));
  const maxX = Math.max(...cajas.map((c) => c.maxX));
  const minZ = Math.min(...cajas.map((c) => c.minZ));
  const maxZ = Math.max(...cajas.map((c) => c.maxZ));
  const target = [(minX + maxX) / 2, SURFACE_Y, (minZ + maxZ) / 2] as const;
  const y = SURFACE_Y + 0.02;
  return {
    position: [target[0], target[1] + DISTANCIA * Math.sin(ELEVACION), target[2] + DISTANCIA * Math.cos(ELEVACION)],
    target,
    minFov: 6,
    puntos: [
      { x: minX, z: minZ, y },
      { x: maxX, z: minZ, y },
      { x: minX, z: maxZ, y },
      { x: maxX, z: maxZ, y },
    ],
  };
}

/** Ancho de la columna de botones de la derecha. La misma medida que en `styles.css`. */
export function columnaBotones(h: number): number {
  return h <= 500 ? 88 : 150;
}

/** Píxeles que la interfaz de las mesas se queda en cada borde. */
export function reservasMesa(w: number, h: number, manos: boolean, filaInferior: number): Margenes {
  return {
    // Con las manos, la webcam vive abajo a la izquierda.
    izq: manos ? 112 : Math.max(6, Math.round(0.008 * w)),
    der: columnaBotones(h) + 4,
    // Móvil tumbado: hasta rozar la barra y la pizarra, para que las piezas midan lo que se pide.
    arriba: h <= 500 ? 47 : manos ? 68 : 56,
    abajo: Math.max(h <= 500 ? filaInferior - 4 : filaInferior, manos ? 56 : 8),
  };
}

/** Caja en píxeles de pantalla (`x0`, `y0` arriba a la izquierda). */
export interface CajaPx {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

/** En una pantalla baja los 18 rótulos no caben sin tapar la mesa: solo se rotula una pieza. */
export const soloUnRotulo = (altoPx: number): boolean => altoPx <= 500;

/**
 * Qué pieza se rotula cuando solo cabe una: la señalada (ratón, mano o dedo) y, si no, la última
 * tocada. Mientras se arrastra, ninguna: el rótulo taparía el sitio donde se va a soltar.
 */
export const rotuloUnico = (senalada: string | null, elegida: string | null, arrastrando: boolean): string | null =>
  arrastrando ? null : senalada ?? elegida;

/**
 * Dónde poner el nombre de la pieza pedida: pegado a ella, encima, debajo o a un lado, dentro de
 * `limite` y sin tapar los letreros. Devuelve la esquina superior izquierda; si todos los sitios
 * pisan algo, el que menos.
 */
export function colocarEtiqueta(
  pieza: CajaPx,
  tam: { w: number; h: number },
  obstaculos: CajaPx[],
  limite: CajaPx,
): { x: number; y: number } {
  const cx = (pieza.x0 + pieza.x1) / 2;
  const cy = (pieza.y0 + pieza.y1) / 2;
  const sitios = [
    { x: cx - tam.w / 2, y: pieza.y0 - tam.h - 4 },
    { x: cx - tam.w / 2, y: pieza.y1 + 4 },
    { x: pieza.x1 + 6, y: cy - tam.h / 2 },
    { x: pieza.x0 - tam.w - 6, y: cy - tam.h / 2 },
  ];
  // Si esos cuatro pisan algo, se barre el contorno de la pieza sin despegarse de ella.
  const contorno: { x: number; y: number }[] = [];
  for (let y = pieza.y0 - tam.h - 16; y <= pieza.y1 + 16; y += 4) {
    for (let x = pieza.x0 - tam.w - 16; x <= pieza.x1 + 16; x += 6) contorno.push({ x, y });
  }
  // Primero lo más arrimado.
  const lejos = (s: { x: number; y: number }): number => Math.hypot(s.x + tam.w / 2 - cx, s.y + tam.h / 2 - cy);
  sitios.push(...contorno.sort((a, b) => lejos(a) - lejos(b)));
  const cruce = (a: CajaPx, b: CajaPx): number =>
    Math.max(0, Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0)) * Math.max(0, Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0));
  let mejor = sitios[0];
  let coste = Infinity;
  for (const s of sitios) {
    const x = Math.min(limite.x1 - tam.w, Math.max(limite.x0, s.x));
    const y = Math.min(limite.y1 - tam.h, Math.max(limite.y0, s.y));
    const caja = { x0: x, y0: y, x1: x + tam.w, y1: y + tam.h };
    // Tapar la propia pieza es lo peor: es la que hay que ver.
    const c = obstaculos.reduce((a, o) => a + cruce(caja, o), 0) + 3 * cruce(caja, pieza);
    if (c < coste) {
      coste = c;
      mejor = { x, y };
    }
    // Ya no se puede mejorar: casi siempre, con el primer sitio.
    if (coste === 0) break;
  }
  return mejor;
}
