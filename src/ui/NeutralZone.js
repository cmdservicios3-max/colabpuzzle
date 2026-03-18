/**
 * NeutralZone — renders pieces in the shared neutral zone (visible to all).
 */
import { makeDraggable, makeNeutralDropTarget } from '../utils/DragDrop.js';
import { socketClient } from '../utils/SocketClient.js';

let initialized = false;

export function initNeutralZone() {
  if (initialized) return;
  initialized = true;

  const container = document.getElementById('neutral-pieces');

  // Neutral zone accepts drops from private tray
  makeNeutralDropTarget(container, (pieceId, source) => {
    if (source === 'private') {
      socketClient.moveToNeutral(pieceId);
    }
  });
}

export function renderNeutralPieces(pieces) {
  const container = document.getElementById('neutral-pieces');
  const countEl = document.getElementById('neutral-count');
  container.innerHTML = '';
  countEl.textContent = `${pieces.length} pieza${pieces.length !== 1 ? 's' : ''}`;

  pieces.forEach((piece) => {
    const el = createPieceElement(piece);
    makeDraggable(el, piece.id_pieza, 'neutral');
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

  return el;
}
