/**
 * PrivateTray — renders pieces in the player's private tray (only visible to them).
 */
import { makeDraggable } from '../utils/DragDrop.js';

export function renderPrivatePieces(pieces) {
  const container = document.getElementById('private-pieces');
  const countEl = document.getElementById('private-count');
  container.innerHTML = '';
  countEl.textContent = `${pieces.length} pieza${pieces.length !== 1 ? 's' : ''}`;

  pieces.forEach((piece) => {
    const el = createPieceElement(piece);
    makeDraggable(el, piece.id_pieza, 'private');
    container.appendChild(el);
  });
}

function createPieceElement(piece) {
  const el = document.createElement('div');
  el.className = 'puzzle-piece';
  el.dataset.pieceId = piece.id_pieza;

  const frag = piece.imagen_fragmento;
  el.style.backgroundImage = `url(${frag.imagePath})`;
  el.style.backgroundSize = frag.bgSize;
  el.style.backgroundPosition = `${frag.bgPosX}% ${frag.bgPosY}%`;

  // Add a subtle lock icon indicator
  const lockBadge = document.createElement('div');
  lockBadge.style.cssText = `
    position: absolute;
    bottom: 3px;
    right: 3px;
    font-size: 10px;
    background: rgba(0,0,0,0.5);
    border-radius: 4px;
    padding: 1px 4px;
    pointer-events: none;
  `;
  lockBadge.textContent = '🔒';
  el.appendChild(lockBadge);

  return el;
}
