/**
 * Contrato de la mesa nueva (formato 2). Lo leen la escena (T5) y las pantallas (T6).
 *
 * Coordenadas: `x`, `y` de 0 a 1 dentro de cada mesa, vista por quien instrumenta: `x` de izquierda
 * a derecha, `y` de lejos (el paciente, en la Mayo) a cerca.
 *
 * Giro: `0` = mangos hacia quien instrumenta (+y); `180` = al revés. En una pieza curva, girarla
 * también cambia el lado al que mira la curva.
 */
import type { Instrument } from '../../types/contracts';

export type IdMesa = 'auxiliar' | 'mayo';
export type Modo = 'aprender' | 'examen';
export type Cuenta = 'gasa' | 'cortante' | 'instrumento' | 'varios';
/** Grupos cuyo total se declara. Los «varios» los da por vistos el circulante. */
export type GrupoRecuento = 'gasa' | 'cortante' | 'instrumento';
export type Papel = 'obligatoria' | 'opcional' | 'trampa';
export type Giro = 0 | 180;
export type Imprevisto = 'paquete-corto' | 'jeringa-sin-etiqueta' | 'interrupcion';
export type ModoReanudar = 'seguir' | 'empezar';

export interface Porque {
  texto: string;
  /** Ids de `fuentes.json`. Vacía: «Convención elegida para este juego». */
  fuentes: string[];
}

export interface Fuente {
  id: string;
  titulo: string;
  url: string;
  sostiene: string;
}

export interface Rasgos {
  anillas: boolean;
  curva: boolean;
  /** Largo y ancho en metros. */
  huella: [number, number];
}

export interface Pieza {
  instrumento: string;
  cantidad: number;
  papel: Papel;
  cuenta: Cuenta;
  /** 'mesa.zona'. Las trampas no tienen. */
  zona?: string;
  acepta: string[];
  /** Las unidades se colocan juntas, como un paquete, y se cuentan una a una. */
  paquete?: boolean;
  grave?: boolean;
  /** Solo trampas: id de la pieza correcta que trae el circulante al devolver esta. */
  sustituye?: string;
  porque: Porque;
}

export interface Operacion {
  formato: 2;
  id: string;
  nombre: string;
  nivel: number;
  especialidad: string;
  encargo: string;
  nota: string;
  perfil: string;
  piezas: Pieza[];
  pasos: string[];
  imprevistos: Imprevisto[];
}

export interface Zona {
  rotulo: string;
  /** [x, y, ancho, alto], de 0 a 1. */
  rect: [number, number, number, number];
  /** Puesto en el orden de izquierda a derecha. Sin él, la zona no entra en el orden. */
  orden?: number;
  porque?: Porque;
}

export interface Mesa {
  /** Ancho y fondo en metros. */
  medidas: [number, number];
  rodillo: boolean;
  /** Parejas de zonas que se intercambian al leer la mesa al revés. Vacía: el espejo no vale. */
  espejo: [string, string][];
  zonas: Record<string, Zona>;
}

export interface Perfil {
  formato: 1;
  id: string;
  nombre: string;
  mesas: Record<IdMesa, Mesa>;
  orientacion: {
    mangos: 'quien-instrumenta' | 'paciente';
    exigir: 'coherencia' | 'sentido';
    curvas: 'mismo-lado';
    porque?: Porque;
  };
  recuento: {
    orden: Cuenta[];
    gasasPorPaquete: number;
    trasInterrupcion: 'cualquiera' | ModoReanudar;
    porque?: Porque;
  };
}

/** Todo lo cargado y validado. */
export interface DatosMesa {
  operaciones: Record<string, Operacion>;
  perfiles: Record<string, Perfil>;
  /** Los de `catalog.json` más los de `instrumentos.json`. */
  instrumentos: Record<string, Instrument>;
  rasgos: Record<string, Rasgos>;
  fuentes: Record<string, Fuente>;
}

export type SitioUnidad =
  | { mesa: IdMesa; zona: string; x: number; y: number }
  /** Bandeja de espera. La de la auxiliar significa «no puesta». */
  | { mesa: IdMesa; espera: true };

export interface Unidad {
  /** 'mosquito-forceps#1'. */
  id: string;
  instrumento: string;
  /** Las unidades con el mismo valor forman un paquete y se mueven juntas. */
  paquete?: string;
  sitio: SitioUnidad;
  giro: Giro;
}

export interface GrupoContado {
  /** Ids señalados. */
  senaladas: string[];
  /** Último total dicho, o `null` si aún no se ha declarado. */
  declarado: number | null;
}

export type TipoError =
  | 'obligatoria-ausente'
  | 'trampa'
  | 'zona'
  | 'orientacion-mangos'
  | 'orientacion-curvas'
  | 'sin-declarar'
  | 'reabierto'
  | 'total'
  | 'paquete-erroneo'
  | 'interrupcion';

export interface ErrorMesa {
  tipo: TipoError;
  unidades: string[];
  instrumento?: string;
  grupo?: GrupoRecuento;
  porque?: Porque;
}

export interface Desglose {
  seleccion: number;
  zona: number;
  orden: number;
  orientacion: number;
  recuento: { gasa: number; cortante: number; instrumento: number; orden: number; total: number };
}

export interface Resultado {
  /** Redondeada, de 0 a 100. */
  nota: number;
  aprobado: boolean;
  /** Sin redondear. */
  partes: Desglose;
  graves: ErrorMesa[];
  /** Todos los fallos, graves incluidos: es el «qué repasar». */
  errores: ErrorMesa[];
  /** Si la mejor lectura de cada mesa ha sido la de espejo. */
  espejo: Record<IdMesa, boolean>;
  semilla: number;
  modo: Modo;
  imprevisto: Imprevisto | null;
  elapsedMs: number;
}

export interface EstadoMesa {
  fase: 'preparando' | 'terminada';
  modo: Modo;
  semilla: number;
  pausado: boolean;
  unidades: Unidad[];
  recuento: Record<GrupoRecuento, GrupoContado>;
  /** Recuento interrumpido: hay que llamar a `reanudarRecuento` antes de seguir contando. */
  interrupcion: boolean;
  /** En aprender, los errores del momento. En examen, vacío hasta terminar. */
  errores: ErrorMesa[];
  resultado: Resultado | null;
}
