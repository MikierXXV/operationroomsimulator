/**
 * Las dos mesas en three.js. No puntúa ni decide reglas: manda órdenes al motor (`OrdenesMesa`) y pinta
 * el estado que este devuelve. Solo elige el hueco donde se ve cada pieza, para que no se pisen.
 *
 * Todas las medidas de las piezas se toman del modelo que haya montado, así que cambiar un GLB no
 * obliga a tocar nada aquí.
 */
import * as THREE from 'three';
import type { EstadoMesa, IdMesa, Modo, Perfil, Rasgos, SitioUnidad, Unidad, Giro } from '../engine/mesa/tipos';
import type { Instrument } from '../types/contracts';
import { iluminar, opacar, type InstrumentFactory } from './InstrumentFactory';
import { INSTRUMENT_SCALE, SURFACE_Y, type Rect } from './layout';
import {
  arrimar,
  buscarHueco,
  destinoEn,
  distanciaARect,
  distribuir,
  empaquetar,
  ESCALA_MESA,
  RODILLO_R,
  zonaCercana,
  zonaRect,
  type Distribucion,
} from './mesas';

/** Las órdenes del motor que salen de la escena. */
export interface OrdenesMesa {
  colocar(unidad: string, mesa: IdMesa, x: number, y: number): void;
  pasar(unidad: string, mesa: IdMesa): void;
  girar(unidad: string): void;
}

export interface MontajeMesas {
  perfil: Perfil;
  instrumentos: Record<string, Instrument>;
  rasgos: Record<string, Rasgos>;
  modo: Modo;
  ordenes: OrdenesMesa;
  /** Cambia la pieza elegida (la de los botones). */
  onSeleccion?: () => void;
  onAviso?: (texto: string) => void;
}

/** Una unidad suelta, o un paquete entero. */
interface Pieza3D {
  clave: string;
  ids: string[];
  instrumento: string;
  grupos: Map<string, THREE.Group>;
  sitio: SitioUnidad;
  giro: Giro;
  contadas: Set<string>;
  /** Medidas del modelo sin escalar: largo (su eje X) y ancho (Z). */
  largo: number;
  ancho: number;
  /** Cómo está puesta: centro, giro sobre Y, escala y huella ya girada. */
  x: number;
  y: number;
  z: number;
  rotY: number;
  inclinacion: number;
  k: number;
  w: number;
  d: number;
}

const RADIO_COGER = 0.085;
const RADIO_MIRAR = 0.03;
const HISTERESIS = 0.65;
const ALTURA_EN_MANO = 0.1;
/** Movimiento (fracción de pantalla) por debajo del cual soltar es solo elegir. */
const TOQUE_RATON = 0.012;
const TOQUE_MANO = 0.035;

const VERDE = 0x1f8f88;
const AMBAR = 0xf4b942;

export interface Rotulable {
  id: string;
  nombre: string;
  centro: THREE.Vector3;
  a: THREE.Vector3;
  b: THREE.Vector3;
}

export interface Letrero {
  texto: string;
  punto: THREE.Vector3;
  clase: 'zona' | 'mesa';
}

export class EscenaMesas {
  readonly grupo = new THREE.Group();
  readonly distribucion: Distribucion;
  private piezas = new Map<string, Pieza3D>();
  /** Orden de aparición: fija el sitio de cada pieza en las bandejas de espera. */
  private orden: string[] = [];
  private cogida: { clave: string; desde: { x: number; y: number }; movida: boolean; mano: boolean } | null = null;
  private elegida: string | null = null;
  private senalada: string | null = null;
  private marco: THREE.LineLoop;
  private destino: THREE.LineLoop;
  private pulsos = new Map<string, number>();

  constructor(
    private factory: InstrumentFactory,
    private montaje: MontajeMesas,
  ) {
    this.distribucion = distribuir(montaje.perfil);
    this.construir();
    this.marco = crearMarco(AMBAR);
    this.destino = crearMarco(0x7dffb0);
    this.grupo.add(this.marco, this.destino);
  }

  get modo(): Modo {
    return this.montaje.modo;
  }

  // --- Muebles ------------------------------------------------------------

  private construir(): void {
    const pano = (color: string): THREE.MeshStandardMaterial =>
      new THREE.MeshStandardMaterial({ color, roughness: 1, metalness: 0, envMapIntensity: 0.1 });
    const acero = new THREE.MeshStandardMaterial({ color: '#8b959b', metalness: 0.85, roughness: 0.3 });
    const caja = (r: Rect, alto: number, y: number, mat: THREE.Material): THREE.Mesh => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(r.maxX - r.minX, alto, r.maxZ - r.minZ), mat);
      m.position.set((r.minX + r.maxX) / 2, y, (r.minZ + r.maxZ) / 2);
      m.receiveShadow = true;
      this.grupo.add(m);
      return m;
    };

    for (const id of ['auxiliar', 'mayo'] as IdMesa[]) {
      const { mesa, bandeja } = this.distribucion[id];
      caja(mesa, 0.04, SURFACE_Y - 0.02, pano(id === 'mayo' ? '#10352b' : '#0e2f39'));
      // La bandeja de espera: metal con borde, para que no se confunda con una zona.
      caja(bandeja, 0.04, SURFACE_Y - 0.02, pano('#27343a'));
      const borde = 0.008;
      for (const lado of [
        { ...bandeja, maxZ: bandeja.minZ + borde },
        { ...bandeja, minZ: bandeja.maxZ - borde },
        { ...bandeja, maxX: bandeja.minX + borde },
        { ...bandeja, minX: bandeja.maxX - borde },
      ]) caja(lado, 0.012, SURFACE_Y + 0.006, acero);

      const pata = new THREE.CylinderGeometry(0.018, 0.018, SURFACE_Y - 0.04);
      for (const x of [bandeja.minX + 0.05, mesa.minX + 0.05, mesa.maxX - 0.05, bandeja.maxX - 0.05]) {
        for (const z of [mesa.minZ + 0.05, mesa.maxZ - 0.05]) {
          const p = new THREE.Mesh(pata, acero);
          p.position.set(x, (SURFACE_Y - 0.04) / 2, z);
          this.grupo.add(p);
        }
      }

      const datos = this.montaje.perfil.mesas[id];
      // Los contornos de zona son una pista: solo en aprender.
      if (this.montaje.modo === 'aprender') {
        for (const zona of Object.values(datos.zonas)) {
          const r = zonaRect(mesa, zona.rect);
          const marco = crearMarco(0x9fd8d0, 0.55);
          ponerMarco(marco, r, SURFACE_Y + 0.001);
          this.grupo.add(marco);
        }
      }
    }

    const rodillo = this.rodillo();
    if (rodillo) {
      const largo = rodillo.maxX - rodillo.minX;
      const m = new THREE.Mesh(new THREE.CylinderGeometry(RODILLO_R, RODILLO_R, largo, 16), pano('#4d8f7c'));
      m.rotation.z = Math.PI / 2;
      m.position.set((rodillo.minX + rodillo.maxX) / 2, SURFACE_Y + RODILLO_R, rodillo.minZ + RODILLO_R);
      m.castShadow = true;
      m.receiveShadow = true;
      this.grupo.add(m);
    }
  }

  /** El paño enrollado, de lado a lado de las zonas que tienen orden. */
  private rodillo(): Rect | null {
    const mesa = this.montaje.perfil.mesas.mayo;
    if (!mesa.rodillo) return null;
    const zonas = Object.values(mesa.zonas)
      .filter((z) => z.orden !== undefined)
      .map((z) => zonaRect(this.distribucion.mayo.mesa, z.rect));
    if (!zonas.length) return null;
    const z = (zonas[0].minZ + zonas[0].maxZ) / 2;
    return {
      minX: Math.min(...zonas.map((r) => r.minX)),
      maxX: Math.max(...zonas.map((r) => r.maxX)),
      minZ: z - RODILLO_R,
      maxZ: z + RODILLO_R,
    };
  }

  // --- Estado -------------------------------------------------------------

  pintar(estado: EstadoMesa): void {
    const bultos = new Map<string, Unidad[]>();
    for (const u of estado.unidades) {
      const clave = u.paquete ?? u.id;
      bultos.set(clave, [...(bultos.get(clave) ?? []), u]);
    }
    for (const [clave, pieza] of this.piezas) {
      if (bultos.has(clave)) continue;
      pieza.grupos.forEach((g) => this.quitar(g));
      this.piezas.delete(clave);
      if (this.elegida === clave) this.elegir(null);
    }
    const contadas = new Set(Object.values(estado.recuento).flatMap((g) => g.senaladas));
    for (const [clave, unidades] of bultos) {
      let pieza = this.piezas.get(clave);
      if (!pieza) {
        pieza = {
          clave, ids: [], instrumento: unidades[0].instrumento, grupos: new Map(),
          sitio: unidades[0].sitio, giro: unidades[0].giro, contadas: new Set(),
          largo: 0.1, ancho: 0.05, x: 0, y: SURFACE_Y, z: 0, rotY: 0, inclinacion: 0, k: 1, w: 0.1, d: 0.1,
        };
        this.piezas.set(clave, pieza);
        if (!this.orden.includes(clave)) this.orden.push(clave);
      }
      pieza.ids = unidades.map((u) => u.id);
      pieza.sitio = unidades[0].sitio;
      pieza.giro = unidades[0].giro;
      pieza.contadas = new Set(pieza.ids.filter((id) => contadas.has(id)));
      for (const [id, g] of pieza.grupos) {
        if (pieza.ids.includes(id)) continue;
        this.quitar(g);
        pieza.grupos.delete(id);
      }
      for (const id of pieza.ids) {
        if (pieza.grupos.has(id)) continue;
        const clavePieza = clave;
        const g = this.factory.create(this.montaje.instrumentos[pieza.instrumento], {
          id,
          onReady: () => {
            const p = this.piezas.get(clavePieza);
            if (!p) return; // la mesa se ha desmontado
            this.medir(p);
            this.disponer();
          },
        });
        pieza.grupos.set(id, g);
        this.grupo.add(g);
      }
      this.medir(pieza);
    }
    this.disponer();
  }

  private medir(p: Pieza3D): void {
    const g = p.grupos.values().next().value as THREE.Group | undefined;
    if (!g) return;
    const copia = { pos: g.position.clone(), rot: g.rotation.clone(), esc: g.scale.clone(), padre: g.parent };
    g.removeFromParent();
    g.position.set(0, 0, 0);
    g.rotation.set(0, 0, 0);
    g.scale.setScalar(1);
    g.updateMatrixWorld(true);
    const t = new THREE.Box3().setFromObject(g).getSize(new THREE.Vector3());
    p.largo = Math.max(t.x, 0.01);
    p.ancho = Math.max(t.z, 0.01);
    g.position.copy(copia.pos);
    g.rotation.copy(copia.rot);
    g.scale.copy(copia.esc);
    copia.padre?.add(g);
  }

  /** Coloca todas las piezas donde dice el estado. */
  private disponer(): void {
    const base = ESCALA_MESA / INSTRUMENT_SCALE;
    const lista = this.orden.map((c) => this.piezas.get(c)).filter((p): p is Pieza3D => !!p);
    for (const mesa of ['auxiliar', 'mayo'] as IdMesa[]) {
      // Se reparten todas, estén o no en la bandeja, para que ninguna cambie de hueco.
      const huellas = this.orden.map((c) => {
        const p = this.piezas.get(c);
        return p ? { ancho: p.ancho * base, fondo: p.largo * base } : { ancho: 0, fondo: 0 };
      });
      const reparto = empaquetar(huellas, this.distribucion[mesa].bandeja);
      for (const p of lista) {
        if (p.sitio.mesa !== mesa || !('espera' in p.sitio)) continue;
        const centro = reparto.centros[this.orden.indexOf(p.clave)];
        this.asentar(p, centro.x, centro.z, base * reparto.escala, false);
      }
    }
    for (const p of lista) {
      const s = p.sitio;
      if ('espera' in s) continue;
      const mesa = this.distribucion[s.mesa].mesa;
      const zona = this.montaje.perfil.mesas[s.mesa].zonas[s.zona];
      const r = zonaRect(mesa, zona.rect);
      const x = mesa.minX + s.x * (mesa.maxX - mesa.minX);
      const z = mesa.minZ + s.y * (mesa.maxZ - mesa.minZ);
      const f = this.forma(p, s.mesa, s.zona, p.giro);
      const centroZ = f.zFija ?? acotar(z, r.minZ + f.d / 2, r.maxZ - f.d / 2);
      this.asentar(p, acotar(x, r.minX + f.w / 2, r.maxX - f.w / 2), centroZ, f.k, f.aLoAncho, f.zFija !== undefined);
    }
    this.pintarMarcas();
  }

  /** Cómo quedaría una pieza en una zona: escala, sentido, huella y, si va al rodillo, su `z`. */
  private forma(p: Pieza3D, mesa: IdMesa, zona: string, giro: Giro): {
    k: number; aLoAncho: boolean; w: number; d: number; zFija?: number;
  } {
    const datos = this.montaje.perfil.mesas[mesa].zonas[zona];
    const r = zonaRect(this.distribucion[mesa].mesa, datos.rect);
    const zw = r.maxX - r.minX;
    const zd = r.maxZ - r.minZ;
    const base = ESCALA_MESA / INSTRUMENT_SCALE;
    // En una franja estrecha la pieza se tumba a lo ancho.
    const aLoAncho = p.largo * base > zd && zw > zd;
    const k = Math.min(base, (aLoAncho ? zw : zd) / p.largo, (aLoAncho ? zd : zw) / p.ancho);
    const w = (aLoAncho ? p.largo : p.ancho) * k;
    const d = (aLoAncho ? p.ancho : p.largo) * k;
    const rodillo = mesa === 'mayo' && datos.orden !== undefined ? this.rodillo() : null;
    if (!rodillo || !this.montaje.rasgos[p.instrumento].anillas) return { k, aLoAncho, w, d };
    // Las anillas, a un extremo, descansan sobre el rodillo.
    const alAnillo = Math.max(0, d / 2 - 0.035);
    const z = (rodillo.minZ + rodillo.maxZ) / 2 + (giro === 0 ? -alAnillo : alAnillo);
    return { k, aLoAncho, w, d, zFija: z };
  }

  private asentar(p: Pieza3D, x: number, z: number, k: number, aLoAncho: boolean, apoyada = false): void {
    p.x = x;
    p.z = z;
    p.k = k;
    // Giro 0: puntas hacia el paciente (-Z), o hacia +X si va a lo ancho.
    p.rotY = (aLoAncho ? 0 : Math.PI / 2) + (p.giro === 180 ? Math.PI : 0);
    p.w = (aLoAncho ? p.largo : p.ancho) * k;
    p.d = (aLoAncho ? p.ancho : p.largo) * k;
    p.y = SURFACE_Y;
    p.inclinacion = 0;
    if (apoyada) {
      // Las anillas suben hasta el rodillo y la punta toca el paño.
      p.inclinacion = Math.atan((RODILLO_R * 2) / Math.max(0.05, p.largo * k));
      p.y += RODILLO_R;
    } else {
      const rodillo = this.rodillo();
      const cruza = rodillo && x + p.w / 2 > rodillo.minX && x - p.w / 2 < rodillo.maxX &&
        z + p.d / 2 > rodillo.minZ && z - p.d / 2 < rodillo.maxZ;
      // Lo que cae encima del rodillo se apoya en él en vez de atravesarlo.
      if (cruza) p.y += RODILLO_R * 2;
    }
    if (this.cogida?.clave === p.clave && this.cogida.movida) return;
    let apiladas = 0;
    let aparte = 0;
    for (const id of p.ids) {
      const g = p.grupos.get(id)!;
      // Las gasas ya señaladas pasan a un segundo montón al lado.
      const contada = p.ids.length > 1 && p.contadas.has(id);
      const nivel = contada ? aparte++ : apiladas++;
      const dx = contada ? p.w * 0.45 : p.ids.length > 1 && p.contadas.size ? -p.w * 0.45 : 0;
      g.position.set(x + dx, p.y + nivel * 0.004, z);
      g.rotation.set(0, p.rotY, -p.inclinacion, 'YZX');
      g.scale.setScalar(k);
    }
  }

  private quitar(g: THREE.Group): void {
    g.removeFromParent();
    g.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (!mesh.isMesh) return;
      mesh.geometry?.dispose();
      const mat = mesh.material as THREE.Material | THREE.Material[];
      if (Array.isArray(mat)) mat.forEach((m) => m.dispose());
      else mat?.dispose();
    });
  }

  desmontar(): void {
    this.piezas.forEach((p) => p.grupos.forEach((g) => this.quitar(g)));
    this.piezas.clear();
    this.quitar(this.grupo);
  }

  // --- Señalar, coger y soltar ---------------------------------------------

  private de(id: string | null): Pieza3D | undefined {
    if (!id) return undefined;
    return this.piezas.get(id) ?? [...this.piezas.values()].find((p) => p.ids.includes(id));
  }

  private huella(p: Pieza3D): Rect {
    return { minX: p.x - p.w / 2, maxX: p.x + p.w / 2, minZ: p.z - p.d / 2, maxZ: p.z + p.d / 2 };
  }

  /** La pieza bajo el punto. Entre las que lo contienen, la más pequeña. */
  elegirEn(x: number, z: number, mirar: boolean, preferida: string | null): string | null {
    let mejor: Pieza3D | null = null;
    let puntos = mirar ? RADIO_MIRAR : RADIO_COGER;
    const actual = mirar ? undefined : this.de(preferida);
    for (const p of this.piezas.values()) {
      let dist = distanciaARect(x, z, this.huella(p));
      // Dentro de varias huellas manda la menor.
      if (dist === 0) dist = -0.001 / (1 + p.w * p.d * 100);
      else if (p === actual) dist *= HISTERESIS;
      if (dist < puntos) {
        puntos = dist;
        mejor = p;
      }
    }
    return mejor ? mejor.ids[0] : null;
  }

  senalar(id: string | null): void {
    const nueva = this.de(id)?.clave ?? null;
    if (nueva === this.senalada) return;
    this.senalada = nueva;
    this.pintarMarcas();
  }

  mover(id: string, punto: THREE.Vector3 | null, pantalla: { x: number; y: number }, mano: boolean): void {
    const p = this.de(id);
    if (!p) return;
    if (this.cogida?.clave !== p.clave) {
      this.cogida = { clave: p.clave, desde: pantalla, movida: false, mano };
      this.elegir(p.clave);
    }
    const c = this.cogida;
    const umbral = c.mano ? TOQUE_MANO : TOQUE_RATON;
    if (!c.movida && Math.hypot(pantalla.x - c.desde.x, pantalla.y - c.desde.y) > umbral) c.movida = true;
    if (!c.movida || !punto) {
      this.pintarMarcas();
      return;
    }
    let n = 0;
    for (const g of p.grupos.values()) {
      g.position.set(punto.x, SURFACE_Y + ALTURA_EN_MANO + n++ * 0.004, punto.z);
      g.scale.setScalar(ESCALA_MESA / INSTRUMENT_SCALE);
      g.rotation.set(0, Math.PI / 2 + (p.giro === 180 ? Math.PI : 0), 0, 'YZX');
    }
    this.pintarMarcas();
    this.marcarDestino(p, punto);
  }

  /** Dónde caería la pieza. `null` = la zona está llena. */
  private calcular(p: Pieza3D, punto: THREE.Vector3):
    | { espera: true; mesa: IdMesa }
    | { espera: false; mesa: IdMesa; zona: string; x: number; z: number; hueco: Rect; apartar: { id: string; x: number; z: number }[] }
    | { llena: string } {
    const { mesa, espera } = destinoEn(this.distribucion, punto.x, punto.z);
    if (espera) return { espera: true, mesa };
    const datos = this.montaje.perfil.mesas[mesa];
    const caja = this.distribucion[mesa].mesa;
    const zona = zonaCercana(datos, caja, punto.x, punto.z);
    const r = zonaRect(caja, datos.zonas[zona].rect);
    const f = this.forma(p, mesa, zona, p.giro);
    const otras = [...this.piezas.values()].filter((o) => o !== p && !('espera' in o.sitio) && o.sitio.mesa === mesa);
    let libre = buscarHueco(r, f.w, f.d, otras.map((o) => this.huella(o)), punto.x, punto.z, f.zFija);
    let apartar: { id: string; x: number; z: number }[] = [];
    if (!libre) {
      const vecinas = otras.filter((o) => !('espera' in o.sitio) && o.sitio.zona === zona);
      const xs = arrimar(r, [{ ancho: f.w, x: punto.x }, ...vecinas.map((o) => ({ ancho: o.w, x: o.x }))]);
      if (!xs) return { llena: datos.zonas[zona].rotulo };
      libre = { x: xs[0], z: f.zFija ?? acotar(punto.z, r.minZ + f.d / 2, r.maxZ - f.d / 2) };
      apartar = vecinas.map((o, i) => ({ id: o.ids[0], x: xs[i + 1], z: o.z }));
    }
    const hueco = { minX: libre.x - f.w / 2, maxX: libre.x + f.w / 2, minZ: libre.z - f.d / 2, maxZ: libre.z + f.d / 2 };
    // Al motor va un punto que caiga seguro dentro de la zona.
    return { espera: false, mesa, zona, x: acotar(libre.x, r.minX, r.maxX), z: acotar(libre.z, r.minZ, r.maxZ), hueco, apartar };
  }

  private marcarDestino(p: Pieza3D, punto: THREE.Vector3): void {
    const d = this.calcular(p, punto);
    const marco = this.destino;
    marco.visible = !('espera' in d && d.espera);
    if (!marco.visible) return;
    const mat = marco.material as THREE.LineBasicMaterial;
    // En examen el recuadro no debe enseñar las zonas: solo dónde cae la pieza.
    if ('llena' in d) {
      mat.color.setHex(0xff6b5a);
      const lado = { minX: punto.x - p.w / 2, maxX: punto.x + p.w / 2, minZ: punto.z - p.d / 2, maxZ: punto.z + p.d / 2 };
      ponerMarco(marco, lado, SURFACE_Y + 0.004);
    } else if (!d.espera) {
      mat.color.setHex(0x7dffb0);
      ponerMarco(marco, d.hueco, SURFACE_Y + 0.004);
    }
  }

  /** Suelta. Sin punto (mano perdida) o sin haberse movido, la pieza se queda donde estaba. */
  soltar(id: string, punto: THREE.Vector3 | null): void {
    const p = this.de(id);
    const c = this.cogida;
    this.cogida = null;
    this.destino.visible = false;
    if (!p) return;
    if (!c?.movida || !punto) {
      this.disponer();
      return;
    }
    const d = this.calcular(p, punto);
    if ('llena' in d) {
      this.montaje.onAviso?.(this.montaje.modo === 'aprender' ? `Zona llena: ${d.llena}` : 'Ahí no queda sitio');
      this.disponer();
    } else if (d.espera) {
      this.montaje.ordenes.pasar(p.ids[0], d.mesa);
    } else {
      const caja = this.distribucion[d.mesa].mesa;
      for (const o of [...d.apartar, { id: p.ids[0], x: d.x, z: d.z }]) {
        this.montaje.ordenes.colocar(
          o.id, d.mesa,
          (o.x - caja.minX) / (caja.maxX - caja.minX),
          (o.z - caja.minZ) / (caja.maxZ - caja.minZ),
        );
      }
    }
    // Si el motor no ha cambiado nada (mesa terminada), la pieza vuelve a verse en su sitio.
    this.disponer();
  }

  // --- Pieza elegida --------------------------------------------------------

  elegir(clave: string | null): void {
    if (this.elegida === clave) return;
    this.elegida = clave;
    this.pintarMarcas();
    this.montaje.onSeleccion?.();
  }

  seleccion(): { unidad: string; instrumento: string; mesa: IdMesa } | null {
    const p = this.de(this.elegida);
    return p ? { unidad: p.ids[0], instrumento: p.instrumento, mesa: p.sitio.mesa } : null;
  }

  instrumentoDe(id: string): string | null {
    return this.de(id)?.instrumento ?? null;
  }

  girar(): void {
    const p = this.de(this.elegida);
    if (p && !this.cogida?.movida) this.montaje.ordenes.girar(p.ids[0]);
  }

  /** A la espera de la otra mesa. */
  pasar(): void {
    const p = this.de(this.elegida);
    if (!p || this.cogida?.movida) return;
    this.montaje.ordenes.pasar(p.ids[0], p.sitio.mesa === 'auxiliar' ? 'mayo' : 'auxiliar');
  }

  destellar(id: string): void {
    const p = this.de(id);
    if (p) this.pulsos.set(p.clave, performance.now() + 1200);
  }

  /** Se llama en cada fotograma: solo anima los destellos. */
  animar(ahora: number): void {
    for (const [clave, hasta] of this.pulsos) {
      const p = this.piezas.get(clave);
      if (!p || ahora >= hasta) {
        this.pulsos.delete(clave);
        this.pintarMarcas();
      } else {
        p.grupos.forEach((g) => iluminar(g, 0x33d1c9, 0.6 + 0.45 * Math.sin(ahora * 0.02)));
      }
    }
  }

  private pintarMarcas(): void {
    for (const p of this.piezas.values()) {
      const cogida = this.cogida?.clave === p.clave && this.cogida.movida;
      const senalada = this.senalada === p.clave;
      for (const g of p.grupos.values()) {
        iluminar(g, cogida ? AMBAR : senalada ? VERDE : 0, cogida ? 0.7 : senalada ? 0.45 : 0);
        opacar(g, cogida ? 0.6 : 1);
      }
    }
    const p = this.de(this.elegida);
    this.marco.visible = !!p && !this.cogida?.movida;
    if (p) {
      const h = this.huella(p);
      const m = 0.006;
      ponerMarco(this.marco, { minX: h.minX - m, maxX: h.maxX + m, minZ: h.minZ - m, maxZ: h.maxZ + m }, SURFACE_Y + 0.003);
    }
  }

  // --- Rótulos -------------------------------------------------------------

  rotulables(): Rotulable[] {
    if (this.montaje.modo === 'examen') return [];
    return [...this.piezas.values()].map((p) => {
      const g = p.grupos.get(p.ids[0])!;
      const ax = Math.cos(p.rotY) * (p.largo * p.k) / 2;
      const az = -Math.sin(p.rotY) * (p.largo * p.k) / 2;
      const c = g.position;
      return {
        id: p.ids[0],
        nombre: this.montaje.instrumentos[p.instrumento].name + (p.ids.length > 1 ? ` ×${p.ids.length}` : ''),
        centro: c.clone(),
        a: new THREE.Vector3(c.x - ax, c.y, c.z - az),
        b: new THREE.Vector3(c.x + ax, c.y, c.z + az),
      };
    });
  }

  /**
   * Nombres de las zonas, en el borde lejano de cada una. En examen, ninguno.
   * Con `resumen` (las dos mesas en pantalla estrecha), solo el nombre de cada mesa: los de zona se pisan.
   */
  letreros(mesas: IdMesa[], resumen = false): Letrero[] {
    if (this.montaje.modo === 'examen') return [];
    if (resumen) {
      return mesas.map((id): Letrero => {
        const { mesa } = this.distribucion[id];
        return {
          texto: id === 'mayo' ? 'Mayo' : 'Auxiliar',
          clase: 'mesa',
          punto: new THREE.Vector3((mesa.minX + mesa.maxX) / 2, SURFACE_Y, mesa.minZ),
        };
      });
    }
    return mesas.flatMap((id) => {
      const { mesa, bandeja } = this.distribucion[id];
      const zonas = Object.values(this.montaje.perfil.mesas[id].zonas).map((z): Letrero => {
        const r = zonaRect(mesa, z.rect);
        return { texto: z.rotulo, clase: 'zona', punto: new THREE.Vector3((r.minX + r.maxX) / 2, SURFACE_Y, r.minZ) };
      });
      const espera: Letrero = {
        texto: 'Por colocar',
        clase: 'mesa',
        punto: new THREE.Vector3((bandeja.minX + bandeja.maxX) / 2, SURFACE_Y, bandeja.minZ),
      };
      return [...zonas, espera];
    });
  }
}

function acotar(v: number, min: number, max: number): number {
  return max < min ? (min + max) / 2 : Math.min(max, Math.max(min, v));
}

function crearMarco(color: number, opacity = 1): THREE.LineLoop {
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(12), 3));
  const marco = new THREE.LineLoop(geo, new THREE.LineBasicMaterial({ color, transparent: true, opacity }));
  marco.visible = opacity < 1;
  marco.frustumCulled = false;
  return marco;
}

function ponerMarco(marco: THREE.LineLoop, r: Rect, y: number): void {
  const pos = marco.geometry.getAttribute('position') as THREE.BufferAttribute;
  pos.setXYZ(0, r.minX, y, r.minZ);
  pos.setXYZ(1, r.maxX, y, r.minZ);
  pos.setXYZ(2, r.maxX, y, r.maxZ);
  pos.setXYZ(3, r.minX, y, r.maxZ);
  pos.needsUpdate = true;
}
