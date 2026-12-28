import { describe, expect, it } from 'vitest';
import { aperturaPinza, Mantener, MANTENER_MS, MANTENER_RIESGO_MS, type Diana, type Entrada } from './mantener';

const A: Diana = { clave: 'a', izq: 100, arr: 100, der: 300, aba: 164 };
const B: Diana = { clave: 'b', izq: 100, arr: 200, der: 300, aba: 264 };
const RIESGO: Diana = { ...A, riesgo: true };

/** Deja la mano `ms` en un punto, a 16 ms por fotograma, y devuelve lo pulsado y el último estado. */
function simulador(m = new Mantener(), dianas: Diana[] = [A, B]) {
  let t = 0;
  const estar = (ms: number, punto: Entrada['punto'], extra: Partial<Entrada> = {}) => {
    const pulsadas: string[] = [];
    let ultimo = { clave: null as string | null, avance: 0 };
    for (const fin = t + ms; t < fin; ) {
      t += 16;
      const s = m.paso({ ahora: t, punto, dianas, ...extra });
      if (s.pulsar) pulsadas.push(s.pulsar);
      ultimo = s;
    }
    return { pulsadas, ...ultimo };
  };
  // La mano entra por fuera: el primer fotograma tras «cambiar de pantalla» veta lo que tenga debajo.
  estar(32, { x: 600, y: 600 });
  return { m, estar };
}

const enA = { x: 200, y: 130 };
const enB = { x: 200, y: 230 };

describe('mantener para pulsar', () => {
  it('llena el anillo y pulsa al cumplirse el tiempo, no antes', () => {
    const { estar } = simulador();
    const antes = estar(MANTENER_MS - 100, enA);
    expect(antes.pulsadas).toEqual([]);
    expect(antes.avance).toBeGreaterThan(0.7);
    expect(estar(200, enA).pulsadas).toEqual(['a']);
  });

  it('el imán engancha a 30 px, no a 50', () => {
    expect(simulador().estar(100, { x: 330, y: 130 }).clave).toBe('a');
    expect(simulador().estar(100, { x: 351, y: 130 }).clave).toBeNull();
  });

  it('un temblor no suelta la diana ni reinicia el anillo', () => {
    const { estar } = simulador();
    estar(600, enA);
    estar(100, { x: 350, y: 130 }); // 50 px fuera: dentro de la holgura
    expect(estar(400, enA).pulsadas).toEqual(['a']);
  });

  it('un microcorte de detección no reinicia; uno largo sí', () => {
    const { estar } = simulador();
    estar(600, enA);
    estar(180, null);
    expect(estar(400, enA).pulsadas).toEqual(['a']);

    const otro = simulador();
    otro.estar(600, enA);
    otro.estar(400, null);
    expect(otro.estar(400, enA).pulsadas).toEqual([]);
  });

  it('pulsa una vez por visita', () => {
    const { estar } = simulador();
    expect(estar(3000, enA).pulsadas).toEqual(['a']);
    estar(400, { x: 600, y: 130 });
    expect(estar(1200, enA).pulsadas).toEqual(['a']);
  });

  it('no repite tras un corte de detección sobre el mismo botón ya pulsado', () => {
    const { estar } = simulador();
    estar(1200, enA);
    estar(180, null);
    expect(estar(1500, enA).pulsadas).toEqual([]);
  });

  it('tras cambiar de pantalla no encadena: hay que ir a una diana nueva', () => {
    const { m, estar } = simulador();
    estar(1200, enA);
    m.cambiarPantalla();
    expect(estar(3000, enA).pulsadas).toEqual([]);
    expect(estar(1200, enB).pulsadas).toEqual(['b']);
  });

  it('tras cambiar de pantalla, un temblor sin moverse no pulsa la vecina', () => {
    const { m, estar } = simulador();
    m.cambiarPantalla();
    estar(32, { x: 200, y: 175 });
    expect(estar(3000, { x: 200, y: 190 }).pulsadas).toEqual([]);
  });

  it('lo que borra o abandona exige más tiempo', () => {
    const { estar } = simulador(new Mantener(), [RIESGO]);
    expect(estar(MANTENER_RIESGO_MS - 200, enA).pulsadas).toEqual([]);
    expect(estar(300, enA).pulsadas).toEqual(['a']);
  });

  it('con un gesto en marcha el anillo no avanza', () => {
    const { estar } = simulador();
    expect(estar(3000, enA, { quieto: true }).avance).toBe(0);
  });

  it('sobre la mesa no engancha botones nuevos', () => {
    expect(simulador().estar(2000, { x: 320, y: 130 }, { captar: false }).clave).toBeNull();
  });

  it('pulsada por pellizco, no vuelve a llenarse', () => {
    const { m, estar } = simulador();
    estar(300, enA);
    m.pulsada('a');
    expect(estar(2000, enA).pulsadas).toEqual([]);
  });
});

describe('pinza relativa al tamaño de la mano', () => {
  const mano = (escala: number) => {
    const p = Array.from({ length: 21 }, () => ({ x: 0, y: 0, z: 0 }));
    p[9] = { x: 0, y: escala, z: 0 };
    p[4] = { x: 0.3 * escala, y: 0, z: 0 };
    return p;
  };

  it('da lo mismo de cerca que de lejos', () => {
    expect(aperturaPinza(mano(0.3))).toBeCloseTo(0.3);
    expect(aperturaPinza(mano(0.08))).toBeCloseTo(0.3);
  });
});
