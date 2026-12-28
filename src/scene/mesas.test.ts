import { describe, expect, it } from 'vitest';
import { cargar } from '../engine/mesa/cargar';
import { assertLayout, encuadrar } from './layout';
import {
  arrimar,
  buscarHueco,
  columnaBotones,
  destinoEn,
  colocarEtiqueta,
  distribuir,
  empaquetar,
  ESCALA_MESA,
  HOLGURA,
  reservasMesa,
  rotuloUnico,
  soloUnRotulo,
  vistaCamara,
  zonaCercana,
  zonaRect,
  type IdVista,
} from './mesas';

const datos = cargar();
const perfil = datos.perfiles.generico;
const d = distribuir(perfil);
const TAMANOS = [[1366, 768], [1920, 1080], [844, 390], [667, 375]] as const;

describe('distribución de las dos mesas', () => {
  it('no solapa mesas ni bandejas', () => {
    const cajas = [d.auxiliar.bandeja, d.auxiliar.mesa, d.mayo.mesa, d.mayo.bandeja];
    for (let i = 1; i < cajas.length; i++) expect(cajas[i].minX).toBeGreaterThan(cajas[i - 1].maxX);
  });

  it('manda a la bandeja lo soltado en ella y a la mesa más cercana lo demás', () => {
    const b = d.mayo.bandeja;
    expect(destinoEn(d, (b.minX + b.maxX) / 2, b.minZ + 0.05)).toEqual({ mesa: 'mayo', espera: true });
    expect(destinoEn(d, d.auxiliar.mesa.maxX + 0.01, -0.35)).toEqual({ mesa: 'auxiliar', espera: false });
    expect(destinoEn(d, d.mayo.mesa.minX + 0.1, 0)).toEqual({ mesa: 'mayo', espera: false });
  });

  it('cada centro de zona es de su zona', () => {
    for (const id of ['auxiliar', 'mayo'] as const) {
      for (const [zona, z] of Object.entries(perfil.mesas[id].zonas)) {
        const r = zonaRect(d[id].mesa, z.rect);
        expect(zonaCercana(perfil.mesas[id], d[id].mesa, (r.minX + r.maxX) / 2, (r.minZ + r.maxZ) / 2)).toBe(zona);
      }
    }
  });
});

describe('huecos libres', () => {
  const zona = { minX: 0, maxX: 0.3, minZ: 0, maxZ: 0.2 };

  it('respeta el punto pedido si está libre', () => {
    expect(buscarHueco(zona, 0.05, 0.1, [], 0.1, 0.1)).toEqual({ x: 0.1, z: 0.1 });
  });

  it('mete la pieza dentro de la zona', () => {
    const h = buscarHueco(zona, 0.05, 0.1, [], -1, 1)!;
    expect(h.x).toBeCloseTo(0.025);
    expect(h.z).toBeCloseTo(0.15);
  });

  it('dos piezas en el mismo punto no se pisan', () => {
    const primera = { minX: 0.075, maxX: 0.125, minZ: 0.05, maxZ: 0.15 };
    const h = buscarHueco(zona, 0.05, 0.1, [primera], 0.1, 0.1)!;
    const separadas =
      Math.abs(h.x - 0.1) >= 0.05 + HOLGURA - 1e-9 || Math.abs(h.z - 0.1) >= 0.1 + HOLGURA - 1e-9;
    expect(separadas).toBe(true);
  });

  it('dice que está llena', () => {
    expect(buscarHueco(zona, 0.2, 0.15, [{ minX: 0, maxX: 0.3, minZ: 0, maxZ: 0.2 }], 0.1, 0.1)).toBeNull();
  });

  it('arrima las que hay para hacer sitio, sin cambiar su orden', () => {
    const xs = arrimar(zona, [{ ancho: 0.1, x: 0.29 }, { ancho: 0.09, x: 0.15 }])!;
    expect(xs[1]).toBeCloseTo(0.045);
    expect(xs[0]).toBeCloseTo(0.25);
  });

  it('no arrima lo que no cabe', () => {
    expect(arrimar(zona, [{ ancho: 0.2, x: 0 }, { ancho: 0.1, x: 1 }])).toBeNull();
  });

  it('las piezas apoyadas solo se mueven a lo ancho', () => {
    expect(buscarHueco(zona, 0.05, 0.1, [], 0.1, 0.02, 0.09)!.z).toBe(0.09);
  });
});

describe('bandeja de espera', () => {
  /* Todo lo de la operación, un paquete por cada diez gasas. */
  const piezas = datos.operaciones['skin-suture'].piezas.flatMap((p) => {
    const [largo, ancho] = datos.rasgos[p.instrumento].huella;
    const bultos = p.instrumento.startsWith('gauze') ? 1 : p.cantidad;
    return Array.from({ length: bultos }, () => ({ ancho: ancho * ESCALA_MESA, fondo: largo * ESCALA_MESA }));
  });

  for (const id of ['auxiliar', 'mayo'] as const) {
    it(`caben todas sin pisarse en la de ${id}`, () => {
      const bandeja = d[id].bandeja;
      const { escala, centros } = empaquetar(piezas, bandeja);
      expect(escala).toBeGreaterThan(0.4);
      const cajas = piezas.map((p, i) => ({
        minX: centros[i].x - (p.ancho * escala) / 2,
        maxX: centros[i].x + (p.ancho * escala) / 2,
        minZ: centros[i].z - (p.fondo * escala) / 2,
        maxZ: centros[i].z + (p.fondo * escala) / 2,
      }));
      cajas.forEach((a, i) => {
        expect(a.minX).toBeGreaterThanOrEqual(bandeja.minX);
        expect(a.maxX).toBeLessThanOrEqual(bandeja.maxX);
        expect(a.maxZ).toBeLessThanOrEqual(bandeja.maxZ);
        for (const b of cajas.slice(i + 1)) {
          expect(a.minX < b.maxX - 1e-9 && a.maxX > b.minX + 1e-9 && a.minZ < b.maxZ - 1e-9 && a.maxZ > b.minZ + 1e-9).toBe(false);
        }
      });
    });
  }
});

describe('encuadre de las mesas', () => {
  const pantalla = (w: number, h: number, vista: IdVista) => {
    const v = vistaCamara(d, vista);
    const e = encuadrar(w, h, reservasMesa(w, h, false, 8), v);
    // Píxeles por metro en el centro de la mesa.
    const distancia = Math.hypot(...v.position.map((c, i) => c - v.target[i]));
    return { ...e, pxPorMetro: h / (2 * Math.tan((e.fov * Math.PI) / 360) * distancia) };
  };

  it('cabe todo en los cuatro tamaños y en las tres vistas', () => {
    for (const [w, h] of TAMANOS) {
      for (const vista of ['auxiliar', 'mayo', 'ambas'] as const) expect(pantalla(w, h, vista).recortado).toBe(false);
    }
  });

  it('el portaagujas cumple el tamaño mínimo en la mesa que se está mirando', () => {
    const [largo] = datos.rasgos['needle-holder'].huella;
    for (const vista of ['auxiliar', 'mayo'] as const) {
      expect(pantalla(1366, 768, vista).pxPorMetro * largo * ESCALA_MESA).toBeGreaterThanOrEqual(150);
      expect(pantalla(844, 390, vista).pxPorMetro * largo * ESCALA_MESA).toBeGreaterThanOrEqual(100);
    }
  });

  it('la columna de botones queda fuera del área de juego', () => {
    for (const [w, h] of TAMANOS) expect(reservasMesa(w, h, false, 8).der).toBeGreaterThanOrEqual(columnaBotones(h));
  });

  it('no estropea el encuadre de la mesa de siempre', () => {
    expect(assertLayout()).toEqual([]);
  });
});

describe('nombre de la pieza pedida', () => {
  const limite = { x0: 0, y0: 50, x1: 600, y1: 300 };
  const tam = { w: 90, h: 20 };

  it('va encima de la pieza si hay sitio', () => {
    expect(colocarEtiqueta({ x0: 200, y0: 120, x1: 230, y1: 200 }, tam, [], limite)).toEqual({ x: 170, y: 96 });
  });

  it('no tapa un letrero ni se sale de la pantalla', () => {
    const pieza = { x0: 4, y0: 60, x1: 34, y1: 140 };
    const letrero = { x0: 0, y0: 138, x1: 100, y1: 170 };
    const s = colocarEtiqueta(pieza, tam, [letrero], limite);
    expect(s.x).toBeGreaterThanOrEqual(pieza.x1);
    expect(s.y).toBeGreaterThanOrEqual(limite.y0);
  });
});

describe('nombres en una pantalla baja', () => {
  it('rotula una sola pieza en el móvil apaisado y todas en el escritorio', () => {
    expect([375, 390].every(soloUnRotulo)).toBe(true);
    expect([768, 1080].some(soloUnRotulo)).toBe(false);
  });

  it('la señalada manda sobre la tocada, y al arrastrar no hay rótulo', () => {
    expect(rotuloUnico('b', 'a', false)).toBe('b');
    expect(rotuloUnico(null, 'a', false)).toBe('a');
    expect(rotuloUnico(null, null, false)).toBeNull();
    expect(rotuloUnico('b', 'a', true)).toBeNull();
  });
});
