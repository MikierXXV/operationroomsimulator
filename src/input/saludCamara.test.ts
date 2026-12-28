import { describe, expect, it } from 'vitest';
import { FALLOS_SEGUIDOS, MS_EN_NEGRO, SaludCamara } from './saludCamara';

describe('SaludCamara', () => {
  it('avisa de imagen negra solo si dura, y lo retira al volver la luz', () => {
    const s = new SaludCamara();
    s.luz(2, 0);
    s.luz(2, MS_EN_NEGRO - 1);
    expect(s.problema()).toBeNull();
    s.luz(2, MS_EN_NEGRO);
    expect(s.problema()).toBe('negra');
    s.luz(90, MS_EN_NEGRO + 500);
    expect(s.problema()).toBeNull();
  });

  it('un rato oscuro interrumpido vuelve a contar desde cero', () => {
    const s = new SaludCamara();
    s.luz(2, 0);
    s.luz(90, 1000);
    s.luz(2, MS_EN_NEGRO);
    expect(s.problema()).toBeNull();
  });

  it('avisa tras fallos seguidos, no por fallos sueltos', () => {
    const s = new SaludCamara();
    for (let i = 0; i < FALLOS_SEGUIDOS - 1; i++) s.fallo();
    s.acierto();
    s.fallo();
    expect(s.problema()).toBeNull();
    for (let i = 1; i < FALLOS_SEGUIDOS; i++) s.fallo();
    expect(s.problema()).toBe('deteccion');
    s.acierto();
    expect(s.problema()).toBeNull();
  });
});
