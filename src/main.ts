import './styles.css';
import { GameEngine } from './game/engine';
import { UIManager } from './ui';

const rootEl = document.getElementById('game-root');
const canvas = document.getElementById('game-canvas') as HTMLCanvasElement | null;
const overlayEl = document.getElementById('ui-overlay');

if (!rootEl || !canvas || !overlayEl) {
  throw new Error('Missing game mount elements');
}

let ui: UIManager;

const engine = new GameEngine(canvas, rootEl, {
  onScreenChange: (screen) => {
    ui.render(screen);
  },
  onFullscreenError: (msg) => {
    ui.showToast(msg);
  }
});

ui = new UIManager(overlayEl, engine);
ui.render(engine.screen);

// Read-only test hook for Playwright E2E assertions
(window as unknown as { __SF_TEST__?: { getSnapshot: () => ReturnType<GameEngine['getSnapshot']> } }).__SF_TEST__ = {
  getSnapshot: () => engine.getSnapshot()
};
