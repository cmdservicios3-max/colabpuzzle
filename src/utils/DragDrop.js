/**
 * DragDrop — HTML5 drag-and-drop system for puzzle pieces.
 * Supports dragging pieces between private tray, neutral zone, and canvas grid cells.
 */

let currentDragPieceId = null;
let currentDragSource = null; // 'private' | 'neutral' | 'canvas'
let ghostEl = null;

/**
 * Make a piece element draggable.
 * @param {HTMLElement} el - The piece element
 * @param {string} pieceId - The piece ID
 * @param {string} source - Where the piece lives: 'private', 'neutral', 'canvas'
 */
export function makeDraggable(el, pieceId, source) {
  el.setAttribute('draggable', 'true');
  el.dataset.pieceId = pieceId;
  el.dataset.source = source;

  el.addEventListener('dragstart', (e) => {
    currentDragPieceId = pieceId;
    currentDragSource = source;
    el.classList.add('dragging');

    // Set minimal drag image (we use custom ghost)
    const emptyImg = new Image();
    emptyImg.src = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';
    e.dataTransfer.setDragImage(emptyImg, 0, 0);
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', pieceId);

    // Create ghost
    ghostEl = el.cloneNode(true);
    ghostEl.classList.add('drag-ghost');
    ghostEl.style.width = el.offsetWidth + 'px';
    ghostEl.style.height = el.offsetHeight + 'px';
    document.body.appendChild(ghostEl);
    moveGhost(e.clientX, e.clientY);
  });

  el.addEventListener('dragend', () => {
    el.classList.remove('dragging');
    if (ghostEl) {
      ghostEl.remove();
      ghostEl = null;
    }
    currentDragPieceId = null;
    currentDragSource = null;

    // Remove all drag-over highlights
    document.querySelectorAll('.drag-over').forEach((c) => c.classList.remove('drag-over'));
  });
}

// Track ghost position globally
document.addEventListener('drag', (e) => {
  if (ghostEl && e.clientX > 0 && e.clientY > 0) {
    moveGhost(e.clientX, e.clientY);
  }
});

function moveGhost(x, y) {
  if (!ghostEl) return;
  ghostEl.style.left = (x - 40) + 'px';
  ghostEl.style.top = (y - 40) + 'px';
}

/**
 * Make a grid cell accept drops.
 * @param {HTMLElement} cellEl - The grid cell element
 * @param {string} cellId - The cell ID (e.g., '0-2')
 * @param {Function} onDrop - Callback(pieceId, cellId, source)
 */
export function makeDropTarget(cellEl, cellId, onDrop) {
  cellEl.addEventListener('dragover', (e) => {
    e.preventDefault();
    if (!cellEl.classList.contains('occupied')) {
      e.dataTransfer.dropEffect = 'move';
      cellEl.classList.add('drag-over');
    }
  });

  cellEl.addEventListener('dragleave', () => {
    cellEl.classList.remove('drag-over');
  });

  cellEl.addEventListener('drop', (e) => {
    e.preventDefault();
    cellEl.classList.remove('drag-over');
    if (currentDragPieceId && !cellEl.classList.contains('occupied')) {
      onDrop(currentDragPieceId, cellId, currentDragSource);
    }
  });
}

/**
 * Make the neutral zone accept drops from private tray.
 * @param {HTMLElement} zoneEl - The neutral zone container
 * @param {Function} onDrop - Callback(pieceId, source)
 */
export function makeNeutralDropTarget(zoneEl, onDrop) {
  zoneEl.addEventListener('dragover', (e) => {
    e.preventDefault();
    if (currentDragSource === 'private') {
      e.dataTransfer.dropEffect = 'move';
      zoneEl.style.outline = '2px dashed var(--accent-light)';
    }
  });

  zoneEl.addEventListener('dragleave', () => {
    zoneEl.style.outline = '';
  });

  zoneEl.addEventListener('drop', (e) => {
    e.preventDefault();
    zoneEl.style.outline = '';
    if (currentDragPieceId && currentDragSource === 'private') {
      onDrop(currentDragPieceId, currentDragSource);
    }
  });
}

export function getCurrentDrag() {
  return { pieceId: currentDragPieceId, source: currentDragSource };
}
