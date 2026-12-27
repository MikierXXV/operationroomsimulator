import { describe, expect, it } from 'vitest';
import {
  AL_INSTRUMENTAL,
  contarGrupo,
  contarTodo,
  crear,
  datos,
  deGrupo,
  montar,
  orientar,
  perfecta,
  type Partida,
} from './apoyoPruebas';
import type { MotorMesa } from './MotorMesa';
import type { IdMesa, Resultado } from './tipos';

function jugar(partida: Partida = {}, antesDeContar?: (m: MotorMesa) => void): Resultado {
  const { motor } = crear();
  montar(motor, partida);
  orientar(motor);
  antesDeContar?.(motor);
  contarTodo(motor);
  return motor.terminar();
}

/** Las cinco columnas de la tabla y la nota. */
function fila(r: Resultado) {
  const p = r.partes;
  return [
    Math.round(p.seleccion * 100) / 100,
    p.zona,
    p.orden,
    p.orientacion,
    p.recuento.total,
    r.nota,
    r.aprobado,
  ];
}

describe('tabla de cuentas del apartado 6', () => {
  it('perfecta, con todas las opcionales: 100', () => {
    expect(fila(jugar())).toEqual([30, 25, 10, 10, 25, 100, true]);
  });

  it.each<[string, IdMesa[]]>([
    ['la Mayo', ['mayo']],
    ['la auxiliar', ['auxiliar']],
    ['las dos', ['auxiliar', 'mayo']],
  ])('%s en espejo: 100', (_, espejo) => {
    const r = jugar({ espejo });
    expect(fila(r)).toEqual([30, 25, 10, 10, 25, 100, true]);
    expect(r.espejo).toEqual({ auxiliar: espejo.includes('auxiliar'), mayo: espejo.includes('mayo') });
  });

  it('sin mosquitos ni bisturí: 100', () => {
    const r = jugar({ sin: ['mosquito-forceps', 'scalpel-3', 'blade-10'] });
    expect(fila(r)).toEqual([30, 25, 10, 10, 25, 100, true]);
  });

  it('además la Adson sin dientes: 97', () => {
    expect(fila(jugar({ trampas: ['adson-plain'] }))).toEqual([26.67, 25, 10, 10, 25, 97, true]);
  });

  it('además la jeringa sin etiqueta: 97, grave', () => {
    const r = jugar({ trampas: ['syringe-unlabeled'] });
    expect(fila(r)).toEqual([26.67, 25, 10, 10, 25, 97, false]);
    expect(r.graves.map((g) => g.tipo)).toEqual(['trampa']);
  });

  it('con mosquitos, sin la tijera: 94, grave', () => {
    const r = jugar({ sin: ['mayo-scissors', 'scalpel-3', 'blade-10'] });
    expect(fila(r)).toEqual([26.67, 22.5, 10, 10, 25, 94, false]);
    expect(r.graves.map((g) => [g.tipo, g.instrumento])).toEqual([
      ['obligatoria-ausente', 'mayo-scissors'],
    ]);
  });

  it('un mosquito girado al revés que el resto: 90', () => {
    const r = jugar({}, (m) => m.girar('mosquito-forceps#1'));
    expect(fila(r)).toEqual([30, 25, 10, 0, 25, 90, true]);
    expect(r.errores.map((e) => e.tipo)).toEqual(['orientacion-mangos', 'orientacion-curvas']);
  });

  it('dando por bueno un paquete de 9 gasas: 92, grave', () => {
    const { motor } = crear({ imprevisto: 'paquete-corto' });
    perfecta(motor);
    const r = motor.terminar();
    expect(motor.getEstado().recuento.gasa.declarado).toBe(9);
    expect(fila(r)).toEqual([30, 25, 10, 10, 17, 92, false]);
    expect(r.graves.map((g) => g.tipo)).toEqual(['paquete-erroneo']);
  });

  it('mesa vacía: 0, grave', () => {
    const r = crear().motor.terminar();
    expect(fila(r)).toEqual([0, 0, 0, 0, 0, 0, false]);
    expect(r.graves).toHaveLength(9);
  });
});

describe('trampas', () => {
  const trampas = datos.operaciones['skin-suture'].piezas.filter((p) => p.papel === 'trampa');

  it('son las seis del apartado 2 y solo la jeringa es grave', () => {
    expect(trampas.map((p) => p.instrumento).sort()).toEqual([
      'adson-plain',
      'gauze-plain',
      'kelly-forceps',
      'metzenbaum-scissors',
      'retractor-farabeuf',
      'syringe-unlabeled',
    ]);
    expect(trampas.filter((p) => p.grave).map((p) => p.instrumento)).toEqual(['syringe-unlabeled']);
  });

  it.each(trampas.map((p) => p.instrumento))('%s resta en selección y se cuenta', (id) => {
    const { motor } = crear();
    perfecta(motor, { trampas: [id] });
    const grupo = trampas.find((p) => p.instrumento === id)!.cuenta as 'gasa';
    expect(deGrupo(motor, grupo).map((u) => u.id)).toContain(`${id}#1`);
    const r = motor.terminar();
    expect(r.nota).toBe(97);
    expect(r.aprobado).toBe(id !== 'syringe-unlabeled');
    expect(r.errores.map((e) => [e.tipo, e.instrumento])).toEqual([['trampa', id]]);
  });

  it('en la espera de la Mayo cuenta como puesta; en la de la auxiliar, no', () => {
    const { motor } = crear();
    motor.pasar('adson-plain#1', 'mayo');
    expect(motor.terminar().errores.map((e) => e.tipo)).toContain('trampa');
    const otro = crear().motor;
    otro.pasar('adson-plain#1', 'mayo');
    otro.retirar('adson-plain#1');
    expect(otro.terminar().errores.map((e) => e.tipo)).not.toContain('trampa');
  });
});

describe('fallos graves del recuento', () => {
  const graves = (preparar: (m: MotorMesa) => void) => {
    const { motor } = crear();
    montar(motor);
    orientar(motor);
    preparar(motor);
    return motor.terminar();
  };

  it('un grupo con piezas sin declarar', () => {
    const r = graves((m) => {
      contarGrupo(m, 'gasa');
      contarGrupo(m, 'cortante');
    });
    expect(r.graves.map((g) => [g.tipo, g.grupo])).toEqual([['sin-declarar', 'instrumento']]);
    expect(r.partes.recuento).toMatchObject({ instrumento: 0, orden: 0, total: 16 });
  });

  it('un total distinto del real', () => {
    const r = graves((m) => {
      contarGrupo(m, 'gasa');
      contarGrupo(m, 'cortante', 1);
      contarGrupo(m, 'instrumento');
    });
    expect(r.graves.map((g) => [g.tipo, g.grupo])).toEqual([['total', 'cortante']]);
    expect(r.partes.recuento.total).toBe(17);
  });

  it('declarar sin haber señalado todas las unidades', () => {
    const r = graves((m) => {
      contarGrupo(m, 'gasa');
      contarGrupo(m, 'cortante');
      m.declararTotal('instrumento', 5);
    });
    expect(r.graves.map((g) => g.tipo)).toEqual(['reabierto']);
  });

  it('fuera de orden solo se pierden los 3 puntos, y cuenta la primera vez', () => {
    const r = graves((m) => {
      contarGrupo(m, 'cortante');
      contarGrupo(m, 'gasa');
      contarGrupo(m, 'instrumento');
      contarGrupo(m, 'cortante');
    });
    expect(r.partes.recuento.total).toBe(22);
    expect(r.graves).toEqual([]);
  });
});

describe('grupo reabierto', () => {
  it('lo que se añade hay que contarlo', () => {
    const { motor } = crear();
    perfecta(motor);
    motor.colocar('adson-plain#1', ...AL_INSTRUMENTAL);
    const r = motor.terminar();
    expect(r.graves.map((g) => [g.tipo, g.grupo])).toEqual([['reabierto', 'instrumento']]);
    expect(r.partes.recuento.instrumento).toBe(0);
  });

  it('mover de mesa no reabre; quitar y volver a poner, tampoco al final', () => {
    const { motor } = crear({ modo: 'aprender' });
    perfecta(motor);
    motor.pasar('needle-holder#1', 'mayo');
    motor.colocar('needle-holder#1', 'auxiliar', 0.5, 0.74);
    expect(motor.getEstado().errores.map((e) => e.tipo)).not.toContain('reabierto');
    motor.retirar('needle-holder#1');
    expect(motor.getEstado().errores.map((e) => e.tipo)).toContain('reabierto');
    motor.colocar('needle-holder#1', 'mayo', 0.8, 0.4);
    expect(motor.terminar().nota).toBe(100);
  });

  it('el recuento cambia con las opcionales', () => {
    const reales = (sin: string[]) => {
      const { motor } = crear();
      montar(motor, { sin });
      return [
        deGrupo(motor, 'gasa').length,
        deGrupo(motor, 'cortante').length,
        deGrupo(motor, 'instrumento').length,
      ];
    };
    expect(reales(['mosquito-forceps', 'scalpel-3', 'blade-10'])).toEqual([10, 2, 3]);
    expect(reales(['scalpel-3', 'blade-10'])).toEqual([10, 2, 5]);
    expect(reales([])).toEqual([10, 3, 6]);
  });
});

describe('imprevistos', () => {
  it('paquete corto devuelto: llega uno de 10 y se puede sacar el 100', () => {
    const { motor } = crear({ imprevisto: 'paquete-corto' });
    const gasas = () => motor.getEstado().unidades.filter((u) => u.instrumento === 'gauze-xray');
    expect(gasas()).toHaveLength(9);
    motor.devolver(gasas()[0].id);
    expect(gasas()).toHaveLength(10);
    montar(motor, { sin: ['gauze-xray'] });
    motor.colocar(gasas()[0].id, 'auxiliar', 0.25, 0.27);
    orientar(motor);
    contarTodo(motor);
    expect(motor.terminar().nota).toBe(100);
  });

  it('jeringa sin etiqueta: la buena no está hasta que se devuelve la otra', () => {
    const { motor } = crear({ imprevisto: 'jeringa-sin-etiqueta' });
    const hay = (id: string) => motor.getEstado().unidades.some((u) => u.instrumento === id);
    expect([hay('syringe-labeled'), hay('syringe-unlabeled')]).toEqual([false, true]);
    motor.devolver('syringe-unlabeled#1');
    expect([hay('syringe-labeled'), hay('syringe-unlabeled')]).toEqual([true, false]);
    perfecta(motor);
    expect(motor.terminar().nota).toBe(100);
  });

  it('devolver algo que estaba bien no resta: llega otro igual, sin contar', () => {
    const { motor } = crear();
    perfecta(motor);
    motor.devolver('needle-holder#1');
    const nuevo = motor.getEstado().unidades.find((u) => u.instrumento === 'needle-holder')!;
    expect(nuevo).toMatchObject({ id: 'needle-holder#2', sitio: { mesa: 'auxiliar', espera: true } });
    motor.colocar(nuevo.id, 'mayo', 0.8, 0.4);
    orientar(motor);
    contarGrupo(motor, 'instrumento');
    expect(motor.terminar().nota).toBe(100);
  });

  it.each(['seguir', 'empezar'] as const)('interrupción: %s vale en el genérico', (modo) => {
    const { motor } = crear({ imprevisto: 'interrupcion' });
    montar(motor);
    orientar(motor);
    const gasas = deGrupo(motor, 'gasa');
    let i = 0;
    while (!motor.getEstado().interrupcion) motor.contar(gasas[i++].id);
    expect(i).toBeGreaterThanOrEqual(3);
    expect(i).toBeLessThanOrEqual(8);
    motor.contar(gasas[i].id);
    motor.declararTotal('gasa', 10);
    expect(motor.getEstado().recuento.gasa).toMatchObject({ declarado: null });
    expect(motor.getEstado().recuento.gasa.senaladas).toHaveLength(i);
    motor.reanudarRecuento(modo);
    expect(motor.getEstado().recuento.gasa.senaladas).toHaveLength(modo === 'seguir' ? i : 0);
    contarTodo(motor);
    expect(motor.terminar().nota).toBe(100);
  });

  it('si el perfil exige una forma de reanudar y se hace la otra, ese grupo da 0', () => {
    const estricto = structuredClone(datos);
    estricto.perfiles.generico.recuento.trasInterrupcion = 'empezar';
    const { motor } = crear({ datos: estricto, imprevisto: 'interrupcion' });
    perfecta(motor); // reanuda con «seguir»
    const r = motor.terminar();
    expect(r.partes.recuento).toMatchObject({ gasa: 0, total: 17 });
    expect(r.errores.map((e) => e.tipo)).toEqual(['interrupcion']);
    expect(r.graves).toEqual([]);
  });

  it('en examen hay uno, elegido por la semilla; en la primera partida de aprender, ninguno', () => {
    const de = (modo: 'examen' | 'aprender', semilla: number, primeraPartida?: boolean) => {
      const { motor } = crear({ modo, semilla, primeraPartida, imprevisto: undefined });
      return motor.terminar().imprevisto;
    };
    const salidos = new Set(Array.from({ length: 40 }, (_, s) => de('examen', s)));
    expect([...salidos].sort()).toEqual(['interrupcion', 'jeringa-sin-etiqueta', 'paquete-corto']);
    expect(de('examen', 11)).toBe(de('examen', 11));
    expect(de('aprender', 11)).toBeNull();
    expect(de('aprender', 11, false)).toBe(de('examen', 11));
  });
});

describe('giros, reloj y órdenes', () => {
  it('portaagujas y tijera salen siempre uno al revés del otro, y la semilla repite', () => {
    const giros = (semilla: number) =>
      crear({ semilla }).motor.getEstado().unidades.map((u) => u.giro);
    for (let semilla = 0; semilla < 50; semilla++) {
      const u = crear({ semilla }).motor.getEstado().unidades;
      const de = (id: string) => u.find((x) => x.id === id)!.giro;
      expect(de('needle-holder#1')).not.toBe(de('mayo-scissors#1'));
    }
    expect(giros(3)).toEqual(giros(3));
  });

  it('suelta fuera de zona va a la más cercana, y el paquete se mueve entero', () => {
    const { motor } = crear();
    motor.colocar('gauze-xray#4', 'mayo', 0.135, 0.02);
    const gasas = motor.getEstado().unidades.filter((u) => u.instrumento === 'gauze-xray');
    expect(gasas).toHaveLength(10);
    for (const g of gasas) expect(g.sitio).toEqual({ mesa: 'mayo', zona: 'corte', x: 0.135, y: 0.1 });
  });

  it('contar varias veces la misma no suma, salvo en un paquete', () => {
    const { motor } = crear();
    montar(motor);
    motor.contar('needle-holder#1');
    motor.contar('needle-holder#1');
    motor.contar('gauze-xray#1');
    motor.contar('gauze-xray#1');
    motor.contar('saline-cup#1');
    const r = motor.getEstado().recuento;
    expect(r.instrumento.senaladas).toEqual(['needle-holder#1']);
    expect(r.gasa.senaladas).toEqual(['gauze-xray#1', 'gauze-xray#2']);
    expect(r.cortante.senaladas).toEqual([]);
  });

  it('el reloj se para y terminar congela la mesa', () => {
    let ahora = 1000;
    const { motor, avisos } = crear({ now: () => ahora });
    ahora = 3000;
    motor.pausar();
    ahora = 9000;
    motor.reanudar();
    ahora = 10000;
    const r = motor.terminar();
    expect(r.elapsedMs).toBe(3000);
    const antes = avisos.length;
    ahora = 20000;
    motor.colocar('needle-holder#1', 'mayo', 0.8, 0.4);
    motor.girar('needle-holder#1');
    expect(avisos).toHaveLength(antes);
    expect(motor.terminar()).toBe(r);
  });

  it('en aprender avisa del error al momento; en examen, solo al terminar', () => {
    const aprender = crear({ modo: 'aprender' }).motor;
    expect(aprender.getEstado().errores).toEqual([]);
    aprender.pasar('needle-holder#1', 'mayo');
    expect(aprender.getEstado().errores).toEqual([]);
    aprender.colocar('needle-holder#1', 'auxiliar', 0.25, 0.27);
    expect(aprender.getEstado().errores.map((e) => e.tipo)).toEqual(['zona']);
    const examen = crear().motor;
    examen.colocar('adson-plain#1', ...AL_INSTRUMENTAL);
    expect(examen.getEstado().errores).toEqual([]);
    examen.terminar();
    expect(examen.getEstado().errores.length).toBeGreaterThan(0);
  });
});
