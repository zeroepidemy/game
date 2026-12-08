import './styles.css';
import { Game } from '@/core/Game';

function requireElement(id: string): HTMLElement {
  const el = document.getElementById(id);
  if (!el) throw new Error(`Missing #${id} element`);
  return el;
}

// Block browser pinch/double-tap zoom so the game owns those gestures.
document.addEventListener('gesturestart', (e) => e.preventDefault());
document.addEventListener('dblclick', (e) => e.preventDefault(), { passive: false });

const game = new Game();
// Debug handle for automated browser tests in development builds only.
if (import.meta.env.DEV) (window as unknown as { __marcoZero: Game }).__marcoZero = game;
game.start(requireElement('stage'), requireElement('hud')).catch((err: unknown) => {
  console.error('[MarcoZero] Failed to start', err);
  requireElement('hud').textContent = 'Não foi possível iniciar o jogo neste navegador.';
});
