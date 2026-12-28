import type { HandShape, Pointer } from '../types/contracts';
import {
  aperturaPinza,
  distancia,
  HOLGURA_PX,
  IMAN_PX,
  Mantener,
  PINZA_ABRIR,
  PINZA_CERRAR,
  PINZA_FIJAR,
  type Diana,
} from './mantener';

/**
 * Manos sobre la interfaz de DOM: menú, lista de instrumentos y botones.
 *
 * POR QUÉ EXISTE. El HUD es DOM y el cursor de la mano es un anillo 3D que se proyecta sobre el
 * plano de la mesa (`SceneManager.updateCursor`). Sobre el panel, ese anillo cae DETRÁS del panel,
 * así que apuntar a un botón con la mano era literalmente imposible: no había forma de saber a qué
 * estabas señalando ni de pulsarlo. Quien jugaba con las manos se quedaba sin menú y sin botones, y
 * tenía que ir al ratón para cualquier cosa que no fuera mover instrumentos.
 *
 * CÓMO FUNCIONA. No sintetiza eventos de puntero ni duplica la lógica del HUD: localiza el botón
 * bajo la mano (o el más cercano) y, al mantenerse sobre él o pellizcar, le llama a `click()`. Los
 * manejadores que ya tiene `Hud.ts` se reutilizan tal cual; `data-mantenido` les dice que la
 * pulsación ha sido por tiempo. La lógica del anillo vive en `mantener.ts`.
 *
 * La pieza que lo hace limpio es que **`elementFromPoint` respeta `pointer-events: none`**. Como
 * `#hud` lo tiene puesto y solo los botones y los paneles `.interactive` lo reactivan, preguntar por
 * el elemento bajo la mano ya distingue «estoy sobre la interfaz» de «estoy sobre la mesa» sin
 * mantener a mano una lista de rectángulos que se desincronizaría al primer cambio de diseño.
 */

/** Lo que se considera pulsable. `[data-mano]` deja marcar cualquier cosa a futuro. */
const DIANAS = 'button, .hud-check, summary, a[href], [data-mano]';

export class HandUiController {
  private cursor: HTMLElement;
  private mantener = new Mantener();
  private pantalla = '';
  /** Diana fijada al empezar a cerrar los dedos: el cursor se desplaza justo al pellizcar. */
  private fijada: { clave: string; hasta: number } | null = null;
  private apertura = 1;
  private dosDedos = false;
  /** Estado anterior de la pinza por mano, para detectar el flanco y no repetir el clic. */
  private wasPinching = new Map<string, boolean>();
  /** Diana resaltada ahora mismo; se guarda para poder quitarle la clase al salir. */
  private resaltada: Element | null = null;
  /** Y de la mano en el frame anterior mientras dura el gesto de dos dedos, para el desplazamiento. */
  private scrollPrevY: number | null = null;
  /** Última velocidad y contenedor, para seguir deslizando al levantar los dedos. */
  private scrollVel = 0;
  private scrollEl: HTMLElement | null = null;
  private scrollRaf = 0;
  /** Postura de la mano en el frame anterior, para detectar el flanco puño↔abierta. */
  private formaPrevia: HandShape = 'other';

  constructor(root: HTMLElement) {
    this.cursor = document.createElement('div');
    this.cursor.className = 'hand-cursor';
    this.cursor.hidden = true;
    root.appendChild(this.cursor);
  }

  /**
   * Procesa los punteros y devuelve `true` si se los queda.
   *
   * Devolver un booleano en lugar de actuar en silencio es lo que permite a `main.ts` decidir el
   * enrutado: si la interfaz se ha quedado los punteros, el agarre no debe verlos.
   */
  update(pointers: Pointer[]): boolean {
    // El ratón ya interactúa con el DOM por su cuenta; aquí solo se atienden manos.
    const manos = pointers.filter((p) => p.source === 'hand');
    const ahora = performance.now();
    if (manos.length === 0) {
      // Puede ser un microcorte: el anillo no se reinicia todavía.
      this.mantener.paso({ ahora, punto: null, dianas: [] });
      this.ocultar();
      return false;
    }

    // Manda la que esté pellizcando; si ninguna, la primera. Con dos manos en cuadro, la que actúa
    // es la que hace el gesto, no la que pasaba por ahí.
    const mano = manos.find((p) => p.isPinching) ?? manos[0];
    const px = mano.x * window.innerWidth;
    const py = mano.y * window.innerHeight;

    const firma = firmaPantalla();
    if (firma !== this.pantalla) {
      this.pantalla = firma;
      this.fijada = null;
      this.mantener.cambiarPantalla();
    }

    // La pinza de la interfaz se mide respecto a la mano; la del agarre (`isPinching`) no se toca.
    const apertura = aperturaPinza(mano.landmarks ?? []);
    const antes = this.wasPinching.get(mano.id);
    const pellizcando =
      apertura === null ? mano.isPinching : apertura < (antes ? PINZA_ABRIR : PINZA_CERRAR);
    this.wasPinching.set(mano.id, pellizcando);
    // Solo el flanco de subida. Una mano que aparece ya cerrada no cuenta.
    const clic = pellizcando && antes === false;

    const bajoLaMano = document.elementFromPoint(px, py);
    const sobreUi = esInterfaz(bajoLaMano);
    // En el menú todo es interfaz: detrás solo está la sala.
    const enMenu = Boolean(document.querySelector('#app:not(.modo-mesas) > #hud.en-menu'));

    /*
     * Puño ↔ mano abierta: desplegar o plegar los historiales del menú.
     *
     * Se ignora mientras se pellizca: un pellizco se clasifica como puño —comprobado con manos
     * reales—, así que sin esta condición cada clic con la mano plegaría además los historiales.
     */
    if (sobreUi && this.gestoHistoriales(mano.isPinching ? 'other' : mano.handShape ?? 'other')) {
      this.mantener.cambiarPantalla();
    }

    const dosDedos = sobreUi && mano.handShape === 'two-fingers';
    // Tras desplazar, lo que haya quedado bajo la mano no se pulsa solo.
    if (this.dosDedos && !dosDedos) this.mantener.cambiarPantalla();
    this.dosDedos = dosDedos;

    const { dianas, elementos, claves } = dianasCerca(px, py);
    const directa = bajoLaMano?.closest(DIANAS);
    const salida = this.mantener.paso({
      ahora,
      punto: { x: px, y: py },
      dianas,
      debajo: directa ? claves.get(directa) ?? null : null,
      captar: sobreUi || enMenu,
      quieto: dosDedos || pellizcando || mano.handShape === 'fist',
    });

    // Sobre la mesa la pinza es para coger: la interfaz solo conserva lo que ya tenía enganchado.
    if (!sobreUi && !enMenu && (pellizcando || salida.clave === null)) {
      this.ocultar();
      return false;
    }

    this.cursor.hidden = false;
    this.cursor.style.left = `${px}px`;
    this.cursor.style.top = `${py}px`;
    this.cursor.style.setProperty('--avance', String(salida.avance));
    this.cursor.classList.toggle('manteniendo', salida.avance > 0);
    this.cursor.classList.toggle('pinching', pellizcando);

    /*
     * Dos dedos: desplazar la lista, como en un trackpad.
     *
     * Manda sobre el resaltado y el clic. Mientras se desplaza no se está apuntando a nada, y dejar
     * la diana encendida invitaría a pellizcar justo cuando la lista se está moviendo debajo.
     */
    if (dosDedos) {
      this.resaltar(null);
      this.fijada = null;
      this.cursor.classList.add('dos-dedos');
      const contenedor = contenedorDesplazable(bajoLaMano);
      if (contenedor && this.scrollPrevY !== null) {
        // Factor bajado de 1.6 a 1.15: con 1.6 un gesto normal se comía la lista entera y había que
        // buscar hacia atrás. Y se guarda la velocidad para poder soltar con inercia.
        const delta = (py - this.scrollPrevY) * -1.15;
        contenedor.scrollTop += delta;
        this.scrollVel = delta;
        this.scrollEl = contenedor;
      }
      this.scrollPrevY = py;
      return true;
    }
    this.cursor.classList.remove('dos-dedos');
    this.soltarConInercia();

    if (apertura !== null) {
      const cerrando = apertura < PINZA_FIJAR && apertura < this.apertura - 0.02;
      if (cerrando && !this.fijada && salida.clave) this.fijada = { clave: salida.clave, hasta: ahora + 600 };
      if (apertura >= PINZA_FIJAR || (this.fijada && ahora > this.fijada.hasta)) this.fijada = null;
      this.apertura = apertura;
    }
    const apuntada = this.fijada?.clave ?? salida.clave;
    this.resaltar((apuntada && elementos.get(apuntada)) || null);
    // En el menú el progreso se dibuja en el borde de la diana: el anillo del cursor taparía su texto.
    (this.resaltada as HTMLElement | null)?.style.setProperty('--avance', String(salida.avance));
    this.cursor.classList.toggle('en-borde', enMenu && this.resaltada !== null);

    /*
     * LA PINZA MANDA SOBRE LA FORMA. Aquí no se descarta nada por parecer un puño.
     *
     * Medido con una mano real: de 50 muestras, 30 estaban pellizcando y las 30 se clasificaron
     * como `fist`. Al pellizcar, el índice se curva y los demás se recogen, así que un pellizco y un
     * puño son casi indistinguibles por la postura de los dedos.
     */
    if (clic && apuntada) {
      const diana = elementos.get(apuntada);
      if (diana) {
        this.mantener.pulsada(apuntada);
        pulsar(diana, false);
      }
      this.fijada = null;
    } else if (salida.pulsar) {
      const diana = elementos.get(salida.pulsar);
      if (diana) pulsar(diana, true);
    }

    return true;
  }

  /** Oculta el cursor y olvida el anillo. Se llama al cerrar el modal o cambiar de modo. */
  reposo(): void {
    this.ocultar();
    this.mantener.cambiarPantalla();
    this.wasPinching.clear();
    this.fijada = null;
    this.pantalla = '';
  }

  private ocultar(): void {
    this.cursor.hidden = true;
    this.cursor.classList.remove('pinching', 'dos-dedos', 'manteniendo');
    this.soltarConInercia();
    this.resaltar(null);
  }

  /**
   * Puño ↔ mano abierta: pliega o despliega los historiales del menú.
   *
   * Se dispara en el FLANCO —al llegar a la postura— y no por estar en ella. Es imprescindible:
   * la mano abierta es la postura de reposo, así que reaccionar al estado abriría los historiales
   * continuamente mientras la mano descansa en cuadro.
   *
   * Y solo actúa si hay historiales en pantalla, lo que lo limita al menú por sí solo: durante la
   * partida, abrir la mano sobre la mesa no hace nada. No hace falta pasarle la fase del juego.
   */
  private gestoHistoriales(forma: HandShape): boolean {
    const anterior = this.formaPrevia;
    this.formaPrevia = forma;
    if (forma === anterior) return false;
    if (forma !== 'open' && forma !== 'fist') return false;
    // De 'other' a 'open' no cuenta: abrir la mano tiene que venir de un puño para ser deliberado.
    if (forma === 'open' && anterior !== 'fist') return false;

    const historiales = document.querySelectorAll<HTMLDetailsElement>('.hud-historial');
    let cambiado = false;
    historiales.forEach((d) => {
      cambiado ||= d.open !== (forma === 'open');
      d.open = forma === 'open';
    });
    return cambiado;
  }

  /**
   * Al levantar los dedos, la lista sigue deslizando y frena poco a poco.
   *
   * Sin esto se paraba en seco en cuanto el gesto se deshacía —o en cuanto la detección perdía un
   * frame—, que es justo la sensación de que «la lista se atasca». Con rozamiento, el gesto se
   * termina solo y perdona los microcortes de la cámara.
   */
  private soltarConInercia(): void {
    this.scrollPrevY = null;
    if (this.scrollRaf || !this.scrollEl || Math.abs(this.scrollVel) < 0.6) {
      this.scrollVel = 0;
      return;
    }
    const paso = (): void => {
      this.scrollVel *= 0.92; // rozamiento
      if (!this.scrollEl || Math.abs(this.scrollVel) < 0.4) {
        this.scrollRaf = 0;
        this.scrollVel = 0;
        return;
      }
      this.scrollEl.scrollTop += this.scrollVel;
      this.scrollRaf = requestAnimationFrame(paso);
    };
    this.scrollRaf = requestAnimationFrame(paso);
  }

  private resaltar(diana: Element | null): void {
    if (this.resaltada === diana) return;
    this.resaltada?.classList.remove('mano-encima');
    (this.resaltada as HTMLElement | null)?.style.removeProperty('--avance');
    diana?.classList.add('mano-encima');
    this.resaltada = diana;
  }
}

/** Lo que distingue una pantalla de otra: cambia al navegar, no al repintar el mismo panel. */
function firmaPantalla(): string {
  const titulos = Array.from(
    document.querySelectorAll('#hud h2, .hud-modal-titulo, .mesa-ventana h2'),
    (n) => n.textContent,
  );
  const marcas = ['#hud.en-menu', '.hud-modal-overlay', '.modo-mesas', '.mesa-velo'].map((s) =>
    document.querySelector(s) ? '1' : '0',
  );
  return `${marcas.join('')}|${titulos.join('|')}`;
}

/** Los botones al alcance del puntero, con una clave que sobrevive a los repintados. */
function dianasCerca(x: number, y: number) {
  const dianas: Diana[] = [];
  const elementos = new Map<string, HTMLElement>();
  const claves = new Map<Element, string>();
  const repetidas = new Map<string, number>();
  for (const el of document.querySelectorAll<HTMLElement>(DIANAS)) {
    const nombre = el.dataset.clave ?? el.textContent?.trim() ?? '';
    const n = repetidas.get(nombre) ?? 0;
    repetidas.set(nombre, n + 1);
    const r = el.getBoundingClientRect();
    if (r.width === 0 || r.height === 0 || (el as HTMLButtonElement).disabled || !esInterfaz(el)) continue;
    const clave = `${nombre}#${n}`;
    const diana = { clave, izq: r.left, arr: r.top, der: r.right, aba: r.bottom, riesgo: 'riesgo' in el.dataset };
    if (distancia(diana, x, y) > IMAN_PX + HOLGURA_PX) continue;
    // Tapado por una ventana o desplazado fuera de su lista: el imán no lo alcanza.
    const visible = document.elementFromPoint(
      Math.min(Math.max(x, r.left + 3), r.right - 3),
      Math.min(Math.max(y, r.top + 3), r.bottom - 3),
    );
    if (!visible || !el.contains(visible)) continue;
    dianas.push(diana);
    elementos.set(clave, el);
    claves.set(el, clave);
  }
  return { dianas, elementos, claves };
}

function pulsar(diana: HTMLElement, mantenido: boolean): void {
  diana.classList.add('mano-pulsado');
  window.setTimeout(() => diana.classList.remove('mano-pulsado'), 220);
  if (mantenido) diana.dataset.mantenido = '1';
  diana.click();
  delete diana.dataset.mantenido;
}

/**
 * ¿Ese elemento pertenece a la interfaz?
 *
 * Se responde que sí para CUALQUIER cosa del HUD, no solo para los botones. Si solo contaran las
 * dianas, un pellizco sobre el fondo del panel se le pasaría al agarre y cogería el instrumento que
 * hay detrás del panel, que es un efecto desconcertante: la mano está sobre una superficie opaca y
 * aun así pasa algo en la mesa.
 */
/**
 * Sube por los antepasados hasta encontrar algo que de verdad pueda desplazarse.
 *
 * No basta con `overflow: auto` en el CSS: si el contenido cabe entero, ese elemento no scrollea y
 * mover la mano no haría nada aunque el panel de más arriba sí tuviera barra. Por eso se exige
 * `scrollHeight > clientHeight`.
 */
function contenedorDesplazable(desde: Element | null): HTMLElement | null {
  let el = desde as HTMLElement | null;
  while (el && el !== document.body) {
    const overflow = getComputedStyle(el).overflowY;
    if ((overflow === 'auto' || overflow === 'scroll') && el.scrollHeight > el.clientHeight + 1) {
      return el;
    }
    el = el.parentElement;
  }
  return null;
}

function esInterfaz(el: Element | null): boolean {
  if (!el) return false;
  if (el.tagName === 'CANVAS' || el.tagName === 'VIDEO') return false;
  return Boolean(el.closest('#hud, .inspector-overlay, .hud-credits, .mesa-botones, .mesa-ui'));
}
