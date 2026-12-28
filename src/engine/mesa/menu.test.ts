import { describe, expect, it } from 'vitest';
import { cargarDesde, entradasDelJuego } from './cargar';
import { menuDeOperaciones } from './menu';

const CATALOGO = [
  { id: 'skin-suture', level: 1 },
  { id: 'appendectomy', level: 2 },
  { id: 'cholecystectomy', level: 3 },
];

describe('menú de operaciones', () => {
  it('con las operaciones de serie, la sutura abre las dos mesas y el orden no cambia', () => {
    const menu = menuDeOperaciones(CATALOGO, Object.values(cargarDesde(entradasDelJuego()).operaciones));
    expect(menu.map((e) => e.id)).toEqual(['skin-suture', 'appendectomy', 'cholecystectomy']);
    expect(menu.map((e) => e.mesa)).toEqual([true, false, false]);
  });

  it('añadir un fichero JSON basta para que salga en el menú', () => {
    const entradas = entradasDelJuego();
    const nueva = JSON.parse(entradas.operaciones['../../data/operaciones/skin-suture.json']);
    Object.assign(nueva, { id: 'otra-sutura', nombre: 'Otra sutura' });
    entradas.operaciones['../../data/operaciones/otra-sutura.json'] = JSON.stringify(nueva);
    const menu = menuDeOperaciones(CATALOGO, Object.values(cargarDesde(entradas).operaciones));
    expect(menu.map((e) => e.id)).toEqual(['skin-suture', 'otra-sutura', 'appendectomy', 'cholecystectomy']);
    expect(menu[1]).toEqual({ id: 'otra-sutura', nivel: 1, mesa: true });
  });
});
