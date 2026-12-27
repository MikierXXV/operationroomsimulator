import { describe, expect, it } from 'vitest';
import { cargar } from '../../engine/mesa/cargar';
import { MotorMesa } from '../../engine/mesa/MotorMesa';
import type { EstadoMesa, GrupoRecuento, IdMesa, Imprevisto, Unidad } from '../../engine/mesa/tipos';
import { citaFuentes, cuantos, describirError, siguientePaso,zonaDeRecuento, type Contexto } from './guia';

const datos = cargar();
const operacion = datos.operaciones['skin-suture'];
const c: Contexto = { datos, operacion, perfil: datos.perfiles[operacion.perfil] };

describe('el circulante cuenta en singular y en plural', () => {
  it('no dice «1 gasas»', () => {
    expect(cuantos(1, 'gasa')).toBe('1 gasa');
    expect(cuantos(10, 'gasa')).toBe('10 gasas');
    expect(cuantos(1, 'instrumento')).toBe('1 instrumento');
    expect(cuantos(0, 'cortante')).toBe('0 cortantes');
  });
});

function motor(imprevisto: Imprevisto | null): MotorMesa {
  return new MotorMesa(
    { onStateChange: () => {} },
    { datos, operacion: operacion.id, modo: 'aprender', semilla: 3, imprevisto },
  );
}

function colocar(m: MotorMesa, u: Unidad, ref: string): void {
  const [mesa, zona] = ref.split('.') as [IdMesa, string];
  const [x, y, w, h] = c.perfil.mesas[mesa].zonas[zona].rect;
  m.colocar(u.id, mesa, x + w / 2, y + h / 2);
}

/** Hace lo que la guía pide, sin leer el texto: lo pendiente de la fase que anuncia. */
function obedecer(m: MotorMesa, e: EstadoMesa): void {
  const paso = siguientePaso(c, e, new Set());
  const pieza = (u: Unidad) => operacion.piezas.find((p) => p.instrumento === u.instrumento)!;
  const mala = e.unidades.find((u) => pieza(u).sustituye);
  if (e.interrupcion) return m.reanudarRecuento('seguir');
  if (paso.texto.includes('«Devolver»')) {
    return m.devolver((mala ?? e.unidades.find((u) => u.paquete))!.id);
  }
  if (paso.fase === 'auxiliar') {
    const u = e.unidades.find((x) => pieza(x).papel !== 'trampa' && 'espera' in x.sitio)!;
    return colocar(m, u, zonaDeRecuento(pieza(u)));
  }
  if (paso.fase === 'recuento') {
    for (const g of ['gasa', 'cortante', 'instrumento'] as GrupoRecuento[]) {
      const puestas = e.unidades.filter((u) => pieza(u).cuenta === g && !('espera' in u.sitio));
      const libre = puestas.find((u) => !e.recuento[g].senaladas.includes(u.id));
      if (libre) return m.contar(libre.id);
      if (e.recuento[g].declarado !== puestas.length) return m.declararTotal(g, puestas.length);
    }
  }
  if (paso.fase === 'mayo') {
    const u = e.unidades.find(
      (x) => pieza(x).zona?.startsWith('mayo.') && (x.sitio.mesa !== 'mayo' || 'espera' in x.sitio),
    )!;
    return colocar(m, u, pieza(u).zona!);
  }
  if (paso.texto.includes('«Girar»')) {
    const anillas = e.unidades.filter((u) => datos.rasgos[u.instrumento].anillas && u.sitio.mesa === 'mayo');
    return m.girar(anillas.find((u) => u.giro !== 0)!.id);
  }
  throw new Error(`Paso sin salida: ${paso.fase} · ${paso.texto}`);
}

describe('guía de aprender', () => {
  it.each([null, 'paquete-corto', 'jeringa-sin-etiqueta', 'interrupcion'] as (Imprevisto | null)[])(
    'siguiendo los pasos se llega a una mesa de 100 (imprevisto: %s)',
    (imprevisto) => {
      const m = motor(imprevisto);
      const fases = new Set<string>();
      for (let i = 0; i < 200; i++) {
        const e = m.getEstado();
        const paso = siguientePaso(c, e, new Set());
        if (paso.fase === 'hecho') break;
        fases.add(paso.fase);
        obedecer(m, e);
      }
      expect(siguientePaso(c, m.getEstado(), new Set()).fase).toBe('hecho');
      expect([...fases]).toEqual(expect.arrayContaining(['auxiliar', 'recuento', 'mayo']));
      const r = m.terminar();
      expect(r.graves).toEqual([]);
      expect(r.nota).toBe(100);
    },
  );

  it('una trampa puesta se explica antes de seguir', () => {
    const m = motor(null);
    const trampa = m.getEstado().unidades.find((u) => u.instrumento === 'adson-plain')!;
    colocar(m, trampa, 'mayo.diseccion');
    const paso = siguientePaso(c, m.getEstado(), new Set());
    expect(paso.texto).toContain('No debería estar');
    expect(paso.porque?.fuentes).toEqual(['F6']);
  });

  it('las opcionales saltadas no se piden', () => {
    const paso = siguientePaso(c, motor(null).getEstado(), new Set(['mosquito-forceps']));
    expect(paso.opcional).not.toBe('mosquito-forceps');
  });

  it('cada porqué dice su fuente o que es una convención', () => {
    expect(citaFuentes(c, { texto: '', fuentes: [] })).toBe('Convención elegida para este juego');
    expect(citaFuentes(c, { texto: '', fuentes: ['F1'] })).toContain('AST');
  });

  it('los fallos de recuento se dicen en castellano correcto', () => {
    expect(describirError(c, { tipo: 'reabierto', grupo: 'instrumento', unidades: [] })).toContain(
      'los instrumentos de la mesa después de contarlos',
    );
  });
});
