import './styles.css';
import { Game } from '@/core/Game';

function requireElement(id: string): HTMLElement {
  const el = document.getElementById(id);
  if (!el) throw new Error(`Missing #${id} element`);
  return el;
}

// Block browser pinch/double-tap zoom so the game can own those gestures.
document.addEventListener('gesturestart', (e) => e.preventDefault());
document.addEventListener('dblclick', (e) => e.preventDefault(), { passive: false });

const game = new Game();
game.start(requireElement('stage'), requireElement('hud')).catch((err: unknown) => {
  console.error('[MarcoZero] Failed to start', err);
  requireElement('hud').textContent = 'Não foi possível iniciar o jogo neste navegador.';
});
