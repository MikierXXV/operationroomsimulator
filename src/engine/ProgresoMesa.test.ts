import { describe, expect, it } from 'vitest';
import { CLAVE_MESA, insigniasDe, ProgresoMesa } from './ProgresoMesa';
import { Progress } from './Progress';
import type { Resultado } from './mesa/tipos';

const CLAVE_V1 = 'operationsimulator.progress.v1';
/** Tal como lo escribe la versión de `main`, con su sangría rara incluida: se compara byte a byte. */
const V1_REAL =
  '{"skin-suture":{"bestScore":100,"bestTimeMs":48211,"passed":true,"attempts":2,"history":[{"score":100,"elapsedMs":48211,"passed":true,"missing":0,"wrong":0,"at":1766750000000},{"score":60,"elapsedMs":90000,"passed":false,"missing":2,"wrong":0,"at":1766740000000}]},"appendectomy":{"bestScore":72,"bestTimeMs":null,"passed":false,"attempts":1,"history":[]}}';

function almacen(inicial: Record<string, string> = {}): Storage {
  const m = new Map(Object.entries(inicial));
  return {
    getItem: (k: string) => m.get(k) ?? null,
    setItem: (k: string, v: string) => void m.set(k, v),
    removeItem: (k: string) => void m.delete(k),
  } as Storage;
}

function resultado(cambios: Partial<Resultado> = {}): Resultado {
  return {
    nota: 100,
    aprobado: true,
    partes: {
      seleccion: 30,
      zona: 25,
      orden: 10,
      orientacion: 10,
      recuento: { gasa: 8, cortante: 8, instrumento: 6, orden: 3, total: 25 },
    },
    graves: [],
    errores: [],
    espejo: { auxiliar: false, mayo: false },
    semilla: 7,
    modo: 'examen',
    imprevisto: null,
    elapsedMs: 60000,
    ...cambios,
  };
}

describe('ProgresoMesa', () => {
  it('deja la clave v1 idéntica y la marca antigua sigue legible', () => {
    const s = almacen({ [CLAVE_V1]: V1_REAL });
    const antiguo = new Progress(s);
    const p = new ProgresoMesa(s);
    p.marcarAviso();
    p.aprender('skin-suture');
    p.examen('skin-suture', resultado());
    expect(s.getItem(CLAVE_V1)).toBe(V1_REAL);
    expect(antiguo.get('skin-suture')?.bestScore).toBe(100);
    // La marca antigua no cuenta como examen aprobado.
    expect(new ProgresoMesa(almacen({ [CLAVE_V1]: V1_REAL })).get('skin-suture')).toBeNull();
  });

  it('guarda aprendida, mejor examen, desglose, semilla y los últimos 10', () => {
    const s = almacen();
    const p = new ProgresoMesa(s);
    p.aprender('skin-suture');
    for (let i = 0; i < 12; i++) p.examen('skin-suture', resultado({ nota: 80 + i, semilla: i }), i);
    p.examen('skin-suture', resultado({ nota: 99, aprobado: false, semilla: 99 }), 99);
    const leido = new ProgresoMesa(s).get('skin-suture')!;
    expect(leido.aprendida).toBe(true);
    expect(leido.examenes).toBe(13);
    expect(leido.ultimos).toHaveLength(10);
    expect(leido.ultimos[0].semilla).toBe(99);
    // Un suspenso con más nota no quita el puesto a un aprobado.
    expect(leido.mejor).toMatchObject({ nota: 91, semilla: 11, aprobado: true });
    expect(leido.mejor?.partes.recuento.total).toBe(25);
  });

  it.each(['{', '42', '{"formato":9}', '{"formato":2,"operaciones":{"skin-suture":{"ultimos":[null,3]}}}'])(
    'con v2 dañado (%s) se juega igual y v1 queda intacto',
    (basura) => {
      const s = almacen({ [CLAVE_V1]: V1_REAL, [CLAVE_MESA]: basura });
      const p = new ProgresoMesa(s);
      p.examen('skin-suture', resultado());
      expect(new ProgresoMesa(s).get('skin-suture')?.examenes).toBe(1);
      expect(s.getItem(CLAVE_V1)).toBe(V1_REAL);
    },
  );

  it('con el almacén bloqueado sigue en memoria', () => {
    const bloqueado = {
      getItem: () => {
        throw new Error('bloqueado');
      },
      setItem: () => {
        throw new Error('bloqueado');
      },
    } as unknown as Storage;
    for (const s of [bloqueado, null]) {
      const p = new ProgresoMesa(s);
      p.aprender('skin-suture');
      p.examen('skin-suture', resultado());
      expect(p.get('skin-suture')).toMatchObject({ aprendida: true, examenes: 1 });
    }
  });

  it('da insignias solo sin fallos graves y «A la primera» solo en el primer examen', () => {
    expect(insigniasDe(resultado(), true)).toEqual(['cuentas-claras', 'todo-en-su-sitio', 'a-la-primera']);
    expect(insigniasDe(resultado(), false)).not.toContain('a-la-primera');
    expect(insigniasDe(resultado({ graves: [{ tipo: 'total', unidades: [] }] }), true)).toEqual([]);
  });
});
