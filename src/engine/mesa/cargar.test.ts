import { describe, expect, it } from 'vitest';
import { crear, montar, orientar, contarTodo } from './apoyoPruebas';
import { cargarDesde, entradasDelJuego, type Entradas } from './cargar';

const OPERACION = '../../data/operaciones/skin-suture.json';
const GENERICO = '../../data/perfiles/generico.json';

/** Las entradas reales con un fichero cambiado. */
function con(cambio: (o: any) => void, ruta = OPERACION): Entradas {
  const e = entradasDelJuego();
  const grupo = ruta.includes('/perfiles/') ? e.perfiles : e.operaciones;
  const json = JSON.parse(grupo[ruta]);
  cambio(json);
  grupo[ruta] = JSON.stringify(json);
  return e;
}

describe('datos de la mesa', () => {
  it('se cargan la operación, el perfil, los instrumentos y las fuentes', () => {
    const d = cargarDesde(entradasDelJuego());
    expect(Object.keys(d.operaciones)).toEqual(['skin-suture']);
    expect(Object.keys(d.perfiles)).toEqual(['generico']);
    expect(Object.keys(d.fuentes)).toHaveLength(12);
    expect(d.instrumentos['needle-holder'].name).toBeTruthy();
    expect(d.instrumentos['adson-plain'].name).toBe('Pinza de Adson sin dientes');
    const obligatorias = d.operaciones['skin-suture'].piezas.filter((p) => p.papel === 'obligatoria');
    expect(obligatorias).toHaveLength(9);
  });

  it.each<[string, Entradas, RegExp]>([
    ['una zona', con((o) => (o.piezas[2].zona = 'mayo.nada')), /skin-suture\.json: piezas\[2\]\.zona: .*no existe/],
    ['un instrumento', con((o) => (o.piezas[0].instrumento = 'x')), /piezas\[0\]\.instrumento: .*no existe/],
    ['una fuente', con((o) => (o.piezas[1].porque.fuentes = ['F99'])), /piezas\[1\]\.porque\.fuentes\[0\]: .*F99/],
    ['una cuenta', con((o) => delete o.piezas[3].cuenta), /piezas\[3\]\.cuenta: tiene que ser uno de/],
    ['un tipo', con((o) => (o.piezas[0].cantidad = 'dos')), /piezas\[0\]\.cantidad: tiene que ser un número/],
    ['el perfil', con((o) => (o.perfil = 'otro')), /skin-suture\.json: perfil: /],
    ['una pieza que no cabe', con((o) => (o.piezas[0].cantidad = 9)), /piezas\[0\]\.zona: .*no cabe/],
    ['un rect', con((p) => (p.mesas.mayo.zonas.corte.rect = [0.9, 0, 0.5, 1]), GENERICO), /generico\.json: mesas\.mayo\.zonas\.corte\.rect: /],
  ])('%s mal dice fichero y campo', (_, entradas, mensaje) => {
    expect(() => cargarDesde(entradas)).toThrow(mensaje);
  });

  it('un JSON roto dice qué fichero es', () => {
    const e = entradasDelJuego();
    e.operaciones[OPERACION] = '{ "formato": 2, ';
    expect(() => cargarDesde(e)).toThrow(/skin-suture\.json: JSON: mal escrito/);
  });

  it('un perfil que extiende el genérico cambia el orden sin tocar código', () => {
    const e = entradasDelJuego();
    e.perfiles['../../data/perfiles/prueba.json'] = JSON.stringify({
      formato: 1,
      id: 'prueba',
      extiende: 'generico',
      nombre: 'Prueba',
      mesas: { mayo: { espejo: [], zonas: { corte: { orden: 4 }, sutura: { orden: 1 } } } },
    });
    const datos = cargarDesde(e);
    const p = datos.perfiles.prueba;
    expect(p.mesas.mayo.zonas.corte).toMatchObject({ orden: 4, rotulo: 'Corte' });
    expect(p.mesas.auxiliar).toEqual(datos.perfiles.generico.mesas.auxiliar);

    const nota = (perfil: string) => {
      const { motor } = crear({ datos, perfil });
      montar(motor);
      orientar(motor);
      contarTodo(motor);
      return motor.terminar().partes.orden;
    };
    expect(nota('generico')).toBe(10);
    expect(nota('prueba')).toBeLessThan(10);
  });
});
