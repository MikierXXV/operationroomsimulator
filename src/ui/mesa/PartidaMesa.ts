/**
 * Una partida en las dos mesas, de principio a fin: monta el motor y la escena, lleva la guía de
 * «aprender» o el examen, el recuento con el circulante y la nota. Se llama `empezar` desde el menú y
 * `salir` para volver a él.
 */
import { BotonesPieza } from '../../interaction/BotonesPieza';
import { cargar } from '../../engine/mesa/cargar';
import { MotorMesa } from '../../engine/mesa/MotorMesa';
import { estaPuesta, GRUPOS } from '../../engine/mesa/recuento';
import type { DatosMesa, EstadoMesa, GrupoRecuento, Imprevisto, Modo, Operacion } from '../../engine/mesa/tipos';
import type { ProgresoMesa } from '../../engine/ProgresoMesa';
import type { IdVista } from '../../scene/mesas';
import type { SceneManager } from '../../scene/SceneManager';
import type { Instrument } from '../../types/contracts';
import { soloUnRotulo } from '../../scene/mesas';
import frases from './frases.json';
import { citaFuentes, cuantos, erroresVisibles,NOMBRE_GRUPO, siguientePaso, type Contexto, type Paso } from './guia';
import { boton, nodo, ventana, ventanaAviso, ventanaNota, type BotonVentana } from './pantallas';

export interface OpcionesPartida {
  semilla?: number;
  imprevisto?: Imprevisto;
  perfil?: string;
}

export interface EntornoPartida {
  raiz: HTMLElement;
  scene: SceneManager;
  progreso: ProgresoMesa;
  mirar: (unidad: string) => void;
  /** Se ha vuelto al menú. */
  alSalir: () => void;
  /** «Siguiente nivel»; `null` si no lo hay. */
  /** Lo que viene en el menú detrás de la operación `id`. */
  siguiente: (id: string) => { texto: string; ir: () => void } | null;
}

const VISTAS: [IdVista, string][] = [
  ['auxiliar', 'Auxiliar'],
  ['mayo', 'Mayo'],
  ['ambas', 'Las dos'],
];
const ARMADO_MS = 4000;
const FIN_APRENDER_MS = 900;

export class PartidaMesa {
  readonly datos: DatosMesa = cargar();
  private motor: MotorMesa | null = null;
  private estado: EstadoMesa | null = null;
  private contexto: Contexto | null = null;
  private opciones: OpcionesPartida = {};
  private botones: BotonesPieza | null = null;
  private barra: HTMLElement | null = null;
  private pie: HTMLElement | null = null;
  private vistas = new Map<IdVista, HTMLButtonElement>();
  private reloj: HTMLElement | null = null;
  private relojId = 0;
  private finId = 0;
  /** Todos los nombres a la vez tapan la mesa: salen con su botón. La pieza pedida lleva el suyo siempre. */
  private nombres = false;
  /** La pieza de la que habla la guía. */
  private objetivo: string | undefined;
  private vista: IdVista = 'auxiliar';
  private saltadas = new Set<string>();
  /** Lo último que ha dicho el circulante. */
  private voz = '';
  private broma = 0;
  private fase: Paso['fase'] | null = null;
  private bromeadoEnMayo = false;
  /** Panel de «decir total», abierto o no, con lo que lleva marcado. */
  private total: { grupo: GrupoRecuento; n: number } | null = null;
  private detalle = false;

  constructor(private entorno: EntornoPartida) {}

  get activa(): boolean {
    return this.motor !== null;
  }

  get modo(): Modo | null {
    return this.motor?.modo ?? null;
  }

  /** El motor, solo para las pruebas en desarrollo. */
  get motorActual(): MotorMesa | null {
    return this.motor;
  }

  /** La pieza tal como la puede enseñar la ficha: en examen, sin nombre ni descripción. */
  instrumento(unidad: string): Instrument | undefined {
    const inst = this.datos.instrumentos[this.entorno.scene.mesas?.instrumentoDe(unidad) ?? ''];
    return inst && this.modo === 'examen' ? { ...inst, name: '', description: '' } : inst;
  }

  get sinBromas(): boolean {
    return this.entorno.progreso.sinBromas;
  }

  acercaDe(operacion: Operacion): void {
    ventanaAviso(this.entorno.raiz, this.hacerContexto(operacion, operacion.perfil), 'Cerrar', () => {});
  }

  pausar(tapado: boolean): void {
    if (tapado) this.motor?.pausar();
    else this.motor?.reanudar();
  }

  empezar(idOperacion: string, modo: Modo, opciones: OpcionesPartida = {}): void {
    const operacion = this.datos.operaciones[idOperacion];
    if (!operacion) return;
    this.salir(false);
    const perfil = opciones.perfil ?? operacion.perfil;
    const { progreso, raiz } = this.entorno;
    if (!progreso.avisoVisto) {
      ventanaAviso(raiz, this.hacerContexto(operacion, perfil), 'Entendido, empezar', () => {
        progreso.marcarAviso();
        this.empezar(idOperacion, modo, opciones);
      });
      return;
    }
    this.opciones = opciones;
    this.contexto = this.hacerContexto(operacion, perfil);
    this.saltadas.clear();
    this.nombres = false;
    this.objetivo = undefined;
    this.fase = null;
    this.total = null;
    this.bromeadoEnMayo = false;
    this.voz = frases.saludo;

    this.motor = new MotorMesa(
      { onStateChange: (e) => this.alCambiar(e) },
      {
        datos: this.datos,
        operacion: operacion.id,
        perfil,
        modo,
        semilla: opciones.semilla,
        imprevisto: opciones.imprevisto,
        primeraPartida: !progreso.get(operacion.id)?.aprendida,
      },
    );
    this.estado = this.motor.getEstado();
    this.montar(modo);
  }

  salir(avisar = true): void {
    window.clearInterval(this.relojId);
    window.clearTimeout(this.finId);
    this.finId = 0;
    this.entorno.raiz.querySelectorAll('.mesa-velo').forEach((n) => n.remove());
    if (this.motor) {
      const { scene, raiz } = this.entorno;
      this.motor = null;
      this.estado = null;
      this.botones?.destruir();
      this.barra?.remove();
      this.pie?.remove();
      this.botones = this.barra = this.pie = this.reloj = null;
      this.vistas.clear();
      raiz.classList.remove('modo-mesas');
      scene.setNombres(false);
      scene.reservarAbajo(0);
      scene.desmontarMesas();
    }
    if (avisar) this.entorno.alSalir();
  }

  private hacerContexto(operacion: Operacion, perfil: string): Contexto {
    return { datos: this.datos, operacion, perfil: this.datos.perfiles[perfil] };
  }

  // --- Montaje ------------------------------------------------------------

  private montar(modo: Modo): void {
    const { raiz, scene } = this.entorno;
    const motor = this.motor!;
    raiz.classList.add('modo-mesas');

    this.botones = new BotonesPieza(raiz, {
      onGirar: () => scene.mesas?.girar(),
      onMirar: () => {
        const s = scene.mesas?.seleccion();
        if (s) this.entorno.mirar(s.unidad);
      },
      onPasar: () => scene.mesas?.pasar(),
      onContar: () => this.contar(),
      onDevolver: () => {
        const s = scene.mesas?.seleccion();
        if (!s) return;
        this.voz = frases.devuelto;
        motor.devolver(s.unidad);
      },
    });

    this.barra = nodo('div', 'mesa-barra mesa-ui');
    this.barra.appendChild(this.confirmar('☰ Menú', '¿Salir?', () => this.salir()));
    const grupo = nodo('div', 'mesa-grupo');
    grupo.setAttribute('aria-label', 'Mesa que se mira');
    for (const [vista, texto] of VISTAS) {
      const b = boton('mesa-btn', texto, () => this.ver(vista));
      this.vistas.set(vista, b);
      grupo.appendChild(b);
    }
    this.barra.appendChild(grupo);
    this.barra.appendChild(
      boton('mesa-btn', 'Decir total', () => {
        this.total = this.total ? null : { grupo: 'gasa', n: 0 };
        this.pintar();
      }),
    );
    if (modo === 'aprender') {
      const b = boton('mesa-btn', 'Nombres', () => {
        this.nombres = !this.nombres;
        b.setAttribute('aria-pressed', String(this.nombres));
        scene.setNombres(this.nombres);
        if (this.nombres && soloUnRotulo(window.innerHeight)) {
          this.voz = frases.tocaUnaPieza;
          this.pintar();
        }
      });
      b.setAttribute('aria-pressed', String(this.nombres));
      this.barra.appendChild(b);
    } else {
      const b = this.confirmar('He terminado', '¿Seguro? Pulsa otra vez', () => void motor.terminar());
      b.classList.add('mesa-fin');
      this.barra.appendChild(b);
    }
    this.pie = nodo('div', 'mesa-pie mesa-ui');
    this.reloj = nodo('span', 'mesa-reloj');
    raiz.append(this.barra, this.pie);

    // Más su separación del borde: sin ella, la pizarra rozaba las bandejas en el móvil.
    scene.reservarAbajo(this.pie.offsetHeight + 8);
    scene.montarMesas(
      {
        perfil: this.contexto!.perfil,
        instrumentos: this.datos.instrumentos,
        rasgos: this.datos.rasgos,
        modo,
        ordenes: motor,
        onSeleccion: () => this.pintarBotones(),
        onAviso: (texto) => {
          this.voz = texto;
          this.pintar();
        },
      },
      this.estado!,
    );
    scene.setNombres(modo === 'aprender' && this.nombres);
    this.ver('auxiliar');
    this.relojId = window.setInterval(() => this.pintarReloj(), 500);
    this.pintar();
  }

  private ver(vista: IdVista): void {
    this.vista = vista;
    this.entorno.scene.verMesa(vista);
    for (const [v, b] of this.vistas) b.setAttribute('aria-pressed', String(v === vista));
    this.marcarVistaPedida();
    // Una broma al pasar a montar la Mayo en el examen: no depende de si algo va bien o mal.
    if (vista === 'mayo' && this.modo === 'examen' && !this.bromeadoEnMayo) {
      this.bromeadoEnMayo = true;
      this.bromear();
      this.pintar();
    }
  }

  /** Si la pieza pedida está en la mesa que no se ve, el botón de esa mesa lo dice. */
  private marcarVistaPedida(): void {
    const u = this.objetivo ? this.estado?.unidades.find((x) => x.id === this.objetivo) : undefined;
    for (const [v, b] of this.vistas) {
      b.classList.toggle('pide', !!u && this.vista !== 'ambas' && v === u.sitio.mesa && v !== this.vista);
    }
  }

  /** Acción que pierde o cierra la mesa: pide un segundo gesto. */
  private confirmar(texto: string, pregunta: string, accion: () => void): HTMLButtonElement {
    let desarmar = 0;
    const b = boton('mesa-btn', texto, () => {
      if (desarmar) {
        window.clearTimeout(desarmar);
        desarmar = 0;
        b.textContent = texto;
        accion();
        return;
      }
      // Mantener la mano el doble de tiempo ya es deliberado; no hace falta preguntar.
      if (b.dataset.mantenido) {
        accion();
        return;
      }
      b.textContent = pregunta;
      desarmar = window.setTimeout(() => {
        desarmar = 0;
        b.textContent = texto;
      }, ARMADO_MS);
    });
    b.dataset.clave = texto;
    b.dataset.riesgo = '';
    return b;
  }

  // --- Estado ---------------------------------------------------------------

  private bromear(): void {
    if (this.sinBromas) return;
    this.voz = frases.bromas[this.broma++ % frases.bromas.length];
  }

  private alCambiar(e: EstadoMesa): void {
    const antes = this.estado!;
    this.estado = e;
    if (!this.motor || !this.pie) return;
    for (const g of GRUPOS) {
      const n = e.recuento[g].senaladas.length;
      if (n > antes.recuento[g].senaladas.length) {
        this.voz = (n === 1 ? frases.apuntadoUno : frases.apuntado).replace('{cuantos}', cuantos(n, g));
      }
      const total = e.recuento[g].declarado;
      if (total !== null && total !== antes.recuento[g].declarado) {
        this.voz = frases.total.replace('{cuantos}', cuantos(total, g));
      }
    }
    if (e.interrupcion && !antes.interrupcion) {
      this.voz = frases.interrupcion;
      this.total = null;
    }
    this.entorno.scene.mesas?.pintar(e);
    if (e.resultado) {
      if (antes.fase !== 'terminada') this.terminada(e);
      return;
    }
    this.pintar();
  }

  private contar(): void {
    const s = this.entorno.scene.mesas?.seleccion();
    if (!s || !this.motor) return;
    const antes = this.estado;
    this.voz = '';
    this.motor.contar(s.unidad);
    if (this.estado === antes) {
      this.voz = frases.yaApuntado;
      this.pintar();
    }
  }

  private terminada(e: EstadoMesa): void {
    const { raiz, progreso } = this.entorno;
    const c = this.contexto!;
    const r = e.resultado!;
    const id = c.operacion.id;
    window.clearInterval(this.relojId);
    this.total = null;
    const siguiente = this.entorno.siguiente(id);
    const comunes: BotonVentana[] = [
      ...(siguiente ? [{ texto: siguiente.texto, accion: () => { this.salir(); siguiente.ir(); } }] : []),
      { texto: 'Menú de niveles', accion: () => this.salir() },
    ];
    if (r.modo === 'aprender') {
      progreso.aprender(id);
      ventana(raiz, 'Aprendida', [
        nodo('p', 'hud-ok', 'Las dos mesas están montadas y contadas.'),
        nodo('p', '', 'Ahora puedes examinarte: sin nombres, sin ayudas y con un imprevisto.'),
      ], [
        { texto: 'Hacer el examen', principal: true, accion: () => this.empezar(id, 'examen', { perfil: this.opciones.perfil }) },
        ...comunes,
      ]);
      return;
    }
    const ganadas = progreso.examen(id, r);
    ventanaNota(raiz, c, r, formatoTiempo(r.elapsedMs), this.sinBromas ? [] : ganadas, [
      { texto: 'Otro examen', principal: true, accion: () => this.empezar(id, 'examen', { perfil: this.opciones.perfil }) },
      {
        texto: `Repetir la partida ${r.semilla}`,
        accion: () => this.empezar(id, 'examen', { perfil: this.opciones.perfil, semilla: r.semilla }),
      },
      ...comunes,
    ]);
  }

  // --- Pintado --------------------------------------------------------------

  private pintarBotones(): void {
    const s = this.entorno.scene.mesas?.seleccion() ?? null;
    if (!s || !this.estado) {
      this.botones?.pintar(null);
      return;
    }
    const unidad = this.estado.unidades.find((u) => u.id === s.unidad);
    const cuenta = this.contexto!.operacion.piezas.find((p) => p.instrumento === s.instrumento)?.cuenta;
    this.botones?.pintar({
      nombre: this.instrumento(s.unidad)?.name ?? '',
      mesa: s.mesa,
      contable: !!unidad && estaPuesta(unidad) && cuenta !== 'varios' && !this.estado.interrupcion,
    });
  }

  private pintarReloj(): void {
    if (!this.reloj || !this.motor) return;
    const modo = this.motor.modo === 'examen' ? 'Examen' : 'Aprender';
    this.reloj.textContent = `${modo} · ${formatoTiempo(this.motor.getElapsedMs())}`;
  }

  private pintar(): void {
    const e = this.estado;
    const pie = this.pie;
    if (!e || !pie || !this.motor || e.fase === 'terminada') return;
    this.pintarBotones();
    this.pintarReloj();
    pie.replaceChildren();
    pie.classList.toggle('contando', !!this.total && !e.interrupcion);
    // Fuera de la guía no se pide ninguna pieza; en examen, nunca.
    if (this.motor.modo === 'examen' || this.total || e.interrupcion) this.pedir(undefined);

    const cabecera = nodo('div', 'mesa-pie-cab');
    const pizarra = GRUPOS.map((g) => {
      const { senaladas, declarado } = e.recuento[g];
      return `${NOMBRE_GRUPO[g]} ${senaladas.length} (total ${declarado ?? '—'})`;
    }).join(' · ');
    cabecera.append(this.reloj!, nodo('span', 'mesa-pizarra', `Pizarra: ${pizarra}`));
    pie.appendChild(cabecera);

    if (e.interrupcion) {
      const exigido = this.contexto!.perfil.recuento.trasInterrupcion;
      const fila = nodo('div', 'mesa-fila');
      fila.appendChild(nodo('strong', '', 'Recuento interrumpido.'));
      // El grupo a medias es el que tiene piezas señaladas y aún no tiene total.
      const aMedias = GRUPOS.find((g) => e.recuento[g].senaladas.length && e.recuento[g].declarado === null);
      const grupo = aMedias ? NOMBRE_GRUPO[aMedias] : 'piezas';
      for (const [modo, texto] of [['seguir', `Seguir donde iba (${grupo})`], ['empezar', `Contar ${grupo} desde cero`]] as const) {
        // En aprender no se ofrece lo que el perfil no admite; en examen, decidirlo es parte de la prueba.
        if (this.motor.modo === 'aprender' && exigido !== 'cualquiera' && exigido !== modo) continue;
        fila.appendChild(
          boton('mesa-btn', texto, () => {
            this.voz = frases.reanudado;
            this.motor!.reanudarRecuento(modo);
          }),
        );
      }
      pie.append(fila, nodo('div', 'mesa-voz', `Circulante: ${this.voz}`));
      return;
    }

    if (this.total) {
      pie.appendChild(this.panelTotal(this.total));
      return;
    }

    if (this.motor.modo === 'aprender') this.pintarGuia(pie, e);
    else {
      pie.appendChild(
        nodo('div', 'mesa-objetivo', `${this.contexto!.operacion.encargo} Arrastra las piezas a las mesas, cuenta el material y pulsa «He terminado».`),
      );
    }
    if (this.voz) pie.appendChild(nodo('div', 'mesa-voz', `Circulante: ${this.voz}`));
  }

  private pedir(unidad: string | undefined): void {
    this.objetivo = unidad;
    this.entorno.scene.mesas?.pedir(unidad ?? null);
    this.marcarVistaPedida();
  }

  private pintarGuia(pie: HTMLElement, e: EstadoMesa): void {
    const c = this.contexto!;
    const paso = siguientePaso(c, e, this.saltadas);
    if (this.fase && paso.fase !== this.fase && !erroresVisibles(c, e).length) this.bromear();
    this.fase = paso.fase;
    this.pedir(paso.unidad);

    const fila = nodo('div', 'mesa-fila');
    fila.appendChild(nodo('div', 'mesa-objetivo', paso.texto));
    if (paso.porque) {
      const b = boton('mesa-btn', this.detalle ? 'Ocultar' : '¿Por qué?', () => {
        this.detalle = !this.detalle;
        this.pintar();
      });
      b.setAttribute('aria-expanded', String(this.detalle));
      fila.appendChild(b);
    }
    if (paso.opcional) {
      fila.appendChild(
        boton('mesa-btn', 'Saltar (opcional)', () => {
          this.saltadas.add(paso.opcional!);
          this.pintar();
        }),
      );
    }
    pie.appendChild(fila);
    if (paso.porque) {
      pie.appendChild(
        nodo('div', `mesa-porque${this.detalle ? ' entero' : ''}`, `${paso.porque.texto} ${citaFuentes(c, paso.porque)}.`),
      );
    }

    if (paso.fase === 'hecho' && !this.finId) {
      this.finId = window.setTimeout(() => {
        this.finId = 0;
        // Se vuelve a mirar: en ese rato la mesa ha podido cambiar.
        if (this.motor && siguientePaso(c, this.estado!, this.saltadas).fase === 'hecho') this.motor.terminar();
      }, FIN_APRENDER_MS);
    }
  }

  private panelTotal(total: { grupo: GrupoRecuento; n: number }): HTMLElement {
    const panel = nodo('div', 'mesa-total');
    panel.appendChild(nodo('strong', '', 'Di el total de:'));
    for (const g of GRUPOS) {
      const b = boton('mesa-btn', NOMBRE_GRUPO[g], () => {
        total.grupo = g;
        total.n = 0;
        this.pintar();
      });
      b.setAttribute('aria-pressed', String(g === total.grupo));
      panel.appendChild(b);
    }
    const paso = (texto: string, suma: number, etiqueta: string): HTMLButtonElement => {
      const b = boton('mesa-btn mesa-paso', texto, () => {
        total.n = Math.max(0, total.n + suma);
        this.pintar();
      });
      b.setAttribute('aria-label', etiqueta);
      return b;
    };
    const numero = nodo('output', 'mesa-numero', String(total.n));
    panel.append(paso('−', -1, 'Uno menos'), numero, paso('+', 1, 'Uno más'), paso('+5', 5, 'Cinco más'));
    panel.appendChild(
      boton('mesa-btn mesa-fin', 'Apuntar total', () => {
        this.total = null;
        this.voz = '';
        this.motor!.declararTotal(total.grupo, total.n);
        this.voz = frases.total.replace('{cuantos}', cuantos(total.n, total.grupo));
        this.pintar();
      }),
    );
    panel.appendChild(
      boton('mesa-btn', 'Cerrar', () => {
        this.total = null;
        this.pintar();
      }),
    );
    return panel;
  }
}

export function formatoTiempo(ms: number): string {
  const s = Math.max(0, Math.floor(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}
