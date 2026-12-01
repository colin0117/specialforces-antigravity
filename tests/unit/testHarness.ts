import { vi } from 'vitest';
import { GameEngine } from '../../src/game/engine';
import { ScreenMode } from '../../src/game/types';

export function createMockCanvasContext(): CanvasRenderingContext2D {
  const noop = () => {};
  const grad = { addColorStop: noop };
  return new Proxy(
    {
      setTransform: noop,
      save: noop,
      restore: noop,
      translate: noop,
      scale: noop,
      rotate: noop,
      fillRect: noop,
      strokeRect: noop,
      clearRect: noop,
      beginPath: noop,
      closePath: noop,
      moveTo: noop,
      lineTo: noop,
      arc: noop,
      arcTo: noop,
      ellipse: noop,
      quadraticCurveTo: noop,
      fill: noop,
      stroke: noop,
      clip: noop,
      setLineDash: noop,
      fillText: noop,
      strokeText: noop,
      createLinearGradient: () => grad
    },
    {
      get(target, prop) {
        if (prop in target) return (target as Record<string | symbol, unknown>)[prop];
        return noop;
      }
    }
  ) as unknown as CanvasRenderingContext2D;
}

export function createHeadlessEngine(width = 1280, height = 720) {
  const root = document.createElement('div');
  const canvas = document.createElement('canvas');
  Object.defineProperty(root, 'clientWidth', { value: width, configurable: true });
  Object.defineProperty(root, 'clientHeight', { value: height, configurable: true });
  canvas.getBoundingClientRect = () =>
    ({
      left: 0,
      top: 0,
      right: width,
      bottom: height,
      width,
      height,
      x: 0,
      y: 0,
      toJSON: () => ({})
    }) as DOMRect;

  const mockCtx = createMockCanvasContext();
  vi.spyOn(canvas, 'getContext').mockReturnValue(mockCtx);

  document.body.innerHTML = '';
  root.appendChild(canvas);
  document.body.appendChild(root);

  const screens: ScreenMode[] = [];
  const engine = new GameEngine(
    canvas,
    root,
    {
      onScreenChange: (s) => screens.push(s)
    },
    { autoStartLoop: false }
  );

  return { engine, canvas, root, screens };
}

export function stepSeconds(engine: GameEngine, seconds: number, fps = 60): void {
  const dt = 1 / fps;
  const frames = Math.ceil(seconds * fps);
  for (let i = 0; i < frames; i++) {
    engine.step(dt);
  }
}
