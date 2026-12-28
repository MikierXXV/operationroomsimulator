import { afterEach, describe, expect, it, vi } from 'vitest';
import { HandTracker } from './HandTracker';
import { FALLOS_SEGUIDOS } from './saludCamara';

describe('HandTracker: el bucle de detección', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('sigue tras un error, avisa si se repite y retira el aviso al recuperarse', () => {
    let siguiente: (() => void) | null = null;
    let ahora = 0;
    vi.stubGlobal('requestAnimationFrame', (f: () => void) => { siguiente = f; return 1; });
    vi.stubGlobal('performance', { now: () => ahora });
    vi.stubGlobal('document', { createElement: () => ({ getContext: () => null }) });
    vi.spyOn(console, 'warn').mockImplementation(() => {});

    const video = { currentTime: 0, readyState: 4 };
    const problemas: (string | null)[] = [];
    let roto = true;
    const detectar = vi.fn(() => {
      if (roto) throw new Error('GPU perdida');
      return { landmarks: [], handedness: [] };
    });
    const tracker = new HandTracker(video as unknown as HTMLVideoElement, () => {}, (p) => problemas.push(p));
    Object.assign(tracker, { landmarker: { detectForVideo: detectar }, running: true });

    const fotograma = (): void => {
      ahora += 100;
      video.currentTime += 0.1;
      const f = siguiente!;
      siguiente = null;
      f();
    };
    siguiente = () => (tracker as unknown as { loop(): void }).loop();

    for (let i = 0; i < FALLOS_SEGUIDOS; i++) fotograma();
    expect(siguiente).not.toBeNull();
    expect(problemas).toEqual(['deteccion']);

    roto = false;
    fotograma();
    expect(problemas).toEqual(['deteccion', null]);
    expect(detectar).toHaveBeenCalledTimes(FALLOS_SEGUIDOS + 1);
  });
});
