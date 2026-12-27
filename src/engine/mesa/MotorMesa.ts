/**
 * Motor de la mesa nueva: recibe órdenes con nombre y avisa con un estado completo de solo lectura.
 * Sin DOM ni three.js. Una orden imposible (unidad que no existe, mesa ya terminada) no hace nada.
 */
import { validarZonas } from './cargar';
import { puntuar, type Puntuacion } from './puntuar';
import { estaPuesta, GRUPOS,recuentoVacio, vistaRecuento } from './recuento';
import type {
  DatosMesa,
  EstadoMesa,
  ErrorMesa,
  GrupoRecuento,
  IdMesa,
  Imprevisto,
  Modo,
  ModoReanudar,
  Operacion,
  Perfil,
  Pieza,
  Resultado,
  Unidad,
} from './tipos';

export interface OpcionesMotor {
  datos: DatosMesa;
  operacion: string;
  /** Por omisión, el de la operación. */
  perfil?: string;
  modo: Modo;
  semilla?: number;
  /** `null` = ninguno. Sin indicar, lo elige la semilla según el modo. */
  imprevisto?: Imprevisto | null;
  /** En aprender, la primera partida no lleva imprevisto. */
  primeraPartida?: boolean;
  /** Reloj inyectable, como en `OperationEngine`. */
  now?: () => number;
}

/** Generador con semilla (mulberry32). */
function azar(semilla: number): () => number {
  let a = semilla >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export class MotorMesa {
  readonly operacion: Operacion;
  readonly perfil: Perfil;
  readonly semilla: number;
  readonly modo: Modo;

  private datos: DatosMesa;
  private onStateChange: (estado: EstadoMesa) => void;
  private now: () => number;
  private imprevisto: Imprevisto | null;
  private unidades: Unidad[] = [];
  private recuento = recuentoVacio();
  private paquetesErroneos = new Set<string>();
  /** Último número usado por instrumento, para que lo que llega nuevo no repita id. */
  private series = new Map<string, number>();
  private paquetes = 0;
  private fase: EstadoMesa['fase'] = 'preparando';
  private resultado: Resultado | null = null;
  private inicio: number;
  private pausadoEn: number | null = null;
  /** Señalamientos aceptados hasta que salta la interrupción; 0 = no la hay o ya saltó. */
  private hastaInterrupcion = 0;
  private interrumpido: GrupoRecuento | null = null;

  constructor(
    events: { onStateChange(estado: EstadoMesa): void },
    opciones: OpcionesMotor,
  ) {
    const { datos } = opciones;
    const operacion = datos.operaciones[opciones.operacion];
    if (!operacion) throw new Error(`La operación «${opciones.operacion}» no existe`);
    const perfil = datos.perfiles[opciones.perfil ?? operacion.perfil];
    if (!perfil) throw new Error(`El perfil «${opciones.perfil}» no existe`);
    validarZonas(`operación ${operacion.id}`, operacion, perfil, datos.rasgos);

    this.datos = datos;
    this.operacion = operacion;
    this.perfil = perfil;
    this.modo = opciones.modo;
    this.onStateChange = (e) => events.onStateChange(e);
    this.now = opciones.now ?? (() => Date.now());
    this.semilla = opciones.semilla ?? Math.floor(Math.random() * 1_000_000);

    const rnd = azar(this.semilla);
    const elegido = operacion.imprevistos[Math.floor(rnd() * operacion.imprevistos.length)] ?? null;
    const toca = this.modo === 'examen' || opciones.primeraPartida === false;
    this.imprevisto =
      opciones.imprevisto !== undefined ? opciones.imprevisto : toca ? elegido : null;
    if (this.imprevisto === 'interrupcion') this.hastaInterrupcion = 3 + Math.floor(rnd() * 6);

    this.montar();
    this.girosIniciales(azar(this.semilla ^ 0x5f3759df));
    this.inicio = this.now();
  }

  /** Todo el material, trampas incluidas, en la espera de la auxiliar. */
  private montar(): void {
    const falta = new Set(
      this.imprevisto === 'jeringa-sin-etiqueta'
        ? this.operacion.piezas.flatMap((p) => (p.sustituye ? [p.sustituye] : []))
        : [],
    );
    let corto = this.imprevisto === 'paquete-corto';
    for (const pieza of this.operacion.piezas) {
      if (falta.has(pieza.instrumento)) continue;
      if (!pieza.paquete) {
        for (let i = 0; i < pieza.cantidad; i++) this.unidades.push(this.nueva(pieza.instrumento));
        continue;
      }
      const tamano = this.perfil.recuento.gasasPorPaquete;
      for (let quedan = pieza.cantidad; quedan > 0; quedan -= tamano) {
        const n = Math.min(tamano, quedan);
        this.unidades.push(...this.nuevoPaquete(pieza.instrumento, corto ? n - 1 : n, corto));
        corto = false;
      }
    }
  }

  private nueva(instrumento: string, paquete?: string): Unidad {
    const n = (this.series.get(instrumento) ?? 0) + 1;
    this.series.set(instrumento, n);
    return {
      id: `${instrumento}#${n}`,
      instrumento,
      ...(paquete ? { paquete } : {}),
      sitio: { mesa: 'auxiliar', espera: true },
      giro: 0,
    };
  }

  private nuevoPaquete(instrumento: string, cuantas: number, erroneo: boolean): Unidad[] {
    const clave = `${instrumento}@${++this.paquetes}`;
    if (erroneo) this.paquetesErroneos.add(clave);
    return Array.from({ length: cuantas }, () => this.nueva(instrumento, clave));
  }

  /**
   * Las piezas con anillas salen giradas o no, y entre las obligatorias (o, si hay menos de dos,
   * entre todas las que puntúan) siempre hay alguna al revés: si no, la orientación se regalaría.
   */
  private girosIniciales(rnd: () => number): void {
    const conAnillas = this.unidades.filter((u) => this.datos.rasgos[u.instrumento].anillas);
    for (const u of conAnillas) u.giro = rnd() < 0.5 ? 0 : 180;
    let clave = conAnillas.filter((u) => this.pieza(u).papel === 'obligatoria');
    if (clave.length < 2) clave = conAnillas.filter((u) => this.pieza(u).papel !== 'trampa');
    if (clave.length > 1 && clave.every((u) => u.giro === clave[0].giro)) {
      const u = clave[Math.floor(rnd() * clave.length)];
      u.giro = u.giro === 0 ? 180 : 0;
    }
  }

  private pieza(u: Unidad): Pieza {
    return this.operacion.piezas.find((p) => p.instrumento === u.instrumento)!;
  }

  private buscar(id: string): Unidad | null {
    if (this.fase !== 'preparando') return null;
    return this.unidades.find((u) => u.id === id) ?? null;
  }

  /** La unidad y, si va en un paquete, sus compañeras. */
  private bulto(id: string): Unidad[] {
    const u = this.buscar(id);
    if (!u) return [];
    return u.paquete ? this.unidades.filter((o) => o.paquete === u.paquete) : [u];
  }

  // --- Órdenes -------------------------------------------------------------

  /** Fuera de toda zona, va a la más cercana de esa mesa. */
  colocar(unidad: string, mesa: IdMesa, x: number, y: number): void {
    const bulto = this.bulto(unidad);
    if (!bulto.length || !Number.isFinite(x) || !Number.isFinite(y)) return;
    let mejor = { zona: '', x, y, d: Infinity };
    for (const [zona, { rect }] of Object.entries(this.perfil.mesas[mesa].zonas)) {
      const [rx, ry, w, h] = rect;
      const cx = Math.min(Math.max(x, rx), rx + w);
      const cy = Math.min(Math.max(y, ry), ry + h);
      const [ancho, fondo] = this.perfil.mesas[mesa].medidas;
      const d = Math.hypot((x - cx) * ancho, (y - cy) * fondo);
      if (d < mejor.d) mejor = { zona, x: cx, y: cy, d };
    }
    for (const u of bulto) u.sitio = { mesa, zona: mejor.zona, x: mejor.x, y: mejor.y };
    this.emit();
  }

  /** A la bandeja de espera de esa mesa. */
  pasar(unidad: string, mesa: IdMesa): void {
    const bulto = this.bulto(unidad);
    if (!bulto.length) return;
    for (const u of bulto) u.sitio = { mesa, espera: true };
    this.emit();
  }

  /** Deja de estar puesta. */
  retirar(unidad: string): void {
    this.pasar(unidad, 'auxiliar');
  }

  girar(unidad: string): void {
    const bulto = this.bulto(unidad);
    if (!bulto.length) return;
    for (const u of bulto) u.giro = u.giro === 0 ? 180 : 0;
    this.emit();
  }

  /** Señala una unidad puesta. En un paquete, cada llamada señala una gasa más. */
  contar(unidad: string): void {
    const u = this.buscar(unidad);
    if (!u || this.interrumpido || !estaPuesta(u)) return;
    const grupo = this.pieza(u).cuenta;
    if (grupo === 'varios') return;
    const senaladas = this.recuento.senaladas[grupo];
    let objetivo: Unidad | undefined = u;
    if (senaladas.has(u.id)) {
      objetivo = u.paquete
        ? this.unidades.find((o) => o.paquete === u.paquete && !senaladas.has(o.id))
        : undefined;
    }
    if (!objetivo) return;
    senaladas.add(objetivo.id);
    if (this.hastaInterrupcion && --this.hastaInterrupcion === 0) this.interrumpido = grupo;
    this.emit();
  }

  declararTotal(grupo: GrupoRecuento, n: number): void {
    if (this.fase !== 'preparando' || this.interrumpido) return;
    if (!GRUPOS.includes(grupo) || !Number.isInteger(n) || n < 0) return;
    const puestas = this.puestasDe(grupo);
    this.recuento.declarado[grupo] = {
      total: n,
      unidades: puestas.filter((u) => this.recuento.senaladas[grupo].has(u.id)).map((u) => u.id),
      conPaqueteErroneo: puestas.some((u) => u.paquete && this.paquetesErroneos.has(u.paquete)),
    };
    if (!this.recuento.secuencia.includes(grupo)) this.recuento.secuencia.push(grupo);
    this.emit();
  }

  /** Tras la interrupción. `empezar` borra lo señalado del grupo que se estaba contando. */
  reanudarRecuento(modo: ModoReanudar): void {
    const grupo = this.interrumpido;
    if (this.fase !== 'preparando' || !grupo) return;
    const exigido = this.perfil.recuento.trasInterrupcion;
    if (exigido !== 'cualquiera' && exigido !== modo) this.recuento.malReanudados.add(grupo);
    if (modo === 'empezar') {
      this.recuento.senaladas[grupo].clear();
      this.recuento.declarado[grupo] = null;
    }
    this.interrumpido = null;
    this.emit();
  }

  /**
   * Al circulante. La trampa que sustituye a otra pieza se cambia por la buena; cualquier otra cosa
   * vuelve igual, a la espera de la auxiliar y sin contar.
   */
  devolver(unidad: string): void {
    const bulto = this.bulto(unidad);
    if (!bulto.length) return;
    const pieza = this.pieza(bulto[0]);
    const fuera = new Set(bulto.map((u) => u.id));
    const donde = this.unidades.indexOf(bulto[0]);
    this.unidades = this.unidades.filter((u) => !fuera.has(u.id));
    for (const g of GRUPOS) fuera.forEach((id) => this.recuento.senaladas[g].delete(id));

    let llegan: Unidad[] = [];
    if (pieza.sustituye) {
      const buena = this.operacion.piezas.find((p) => p.instrumento === pieza.sustituye)!;
      if (!this.unidades.some((u) => u.instrumento === buena.instrumento)) {
        llegan = Array.from({ length: buena.cantidad }, () => this.nueva(buena.instrumento));
      }
    } else if (pieza.paquete) {
      const tamano = Math.min(pieza.cantidad, this.perfil.recuento.gasasPorPaquete);
      llegan = this.nuevoPaquete(pieza.instrumento, tamano, false);
    } else {
      llegan = [{ ...this.nueva(pieza.instrumento), giro: bulto[0].giro }];
    }
    this.unidades.splice(donde, 0, ...llegan);
    this.emit();
  }

  /** Para el reloj (aviso de girar el móvil). */
  pausar(): void {
    if (this.fase !== 'preparando' || this.pausadoEn !== null) return;
    this.pausadoEn = this.now();
    this.emit();
  }

  reanudar(): void {
    if (this.fase !== 'preparando' || this.pausadoEn === null) return;
    this.inicio += this.now() - this.pausadoEn;
    this.pausadoEn = null;
    this.emit();
  }

  /** Congela la mesa y da la nota desglosada. Repetirlo devuelve la misma. */
  terminar(): Resultado {
    if (this.resultado) return this.resultado;
    const elapsedMs = this.getElapsedMs();
    this.resultado = {
      ...this.puntuacion(),
      semilla: this.semilla,
      modo: this.modo,
      imprevisto: this.imprevisto,
      elapsedMs,
    };
    this.fase = 'terminada';
    this.emit();
    return this.resultado;
  }

  // --- Consultas -------------------------------------------------------------

  getElapsedMs(): number {
    if (this.resultado) return this.resultado.elapsedMs;
    return (this.pausadoEn ?? this.now()) - this.inicio;
  }

  getEstado(): EstadoMesa {
    return {
      fase: this.fase,
      modo: this.modo,
      semilla: this.semilla,
      pausado: this.pausadoEn !== null,
      unidades: this.unidades.map((u) => ({ ...u, sitio: { ...u.sitio } })),
      recuento: vistaRecuento(this.recuento),
      interrupcion: this.interrumpido !== null,
      errores: this.resultado
        ? this.resultado.errores
        : this.modo === 'aprender'
          ? this.erroresDelMomento()
          : [],
      resultado: this.resultado,
    };
  }

  private puestasDe(grupo: GrupoRecuento): Unidad[] {
    return this.unidades.filter((u) => estaPuesta(u) && this.pieza(u).cuenta === grupo);
  }

  private puntuacion(): Puntuacion {
    return puntuar({
      operacion: this.operacion,
      perfil: this.perfil,
      rasgos: this.datos.rasgos,
      unidades: this.unidades,
      paquetesErroneos: this.paquetesErroneos,
      recuento: this.recuento,
    });
  }

  /**
   * Lo que ya está mal ahora. Lo que simplemente falta por hacer no es un error, ni lo que está de
   * paso en la espera de la Mayo, ni un grupo que aún no se ha declarado.
   */
  private erroresDelMomento(): ErrorMesa[] {
    const enEspera = new Set(this.unidades.filter((u) => 'espera' in u.sitio).map((u) => u.id));
    return this.puntuacion().errores.flatMap((e): ErrorMesa[] => {
      if (e.tipo === 'obligatoria-ausente' || e.tipo === 'sin-declarar') return [];
      if (e.tipo === 'zona') {
        const unidades = e.unidades.filter((id) => !enEspera.has(id));
        return unidades.length ? [{ ...e, unidades }] : [];
      }
      return [e];
    });
  }

  private emit(): void {
    this.onStateChange(this.getEstado());
  }
}
