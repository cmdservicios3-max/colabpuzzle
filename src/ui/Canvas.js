/**
 * Canvas — renders the puzzle grid (lienzo) and handles piece placement/removal.
 * Dynamically adapts cell sizes to the image's natural aspect ratio.
 */
import { makeDraggable, makeDropTarget } from '../utils/DragDrop.js';
import { socketClient } from '../utils/SocketClient.js';

let gridRows = 0;
let gridCols = 0;
let puzzleImage = '';
let cellW = 90;
let cellH = 90;

/**
 * Preload the image, detect its natural size, and compute cell dimensions
 * that preserve the original aspect ratio within available space.
 */
export function initCanvas(rows, cols, image) {
  gridRows = rows;
  gridCols = cols;
  puzzleImage = image;

  const img = new Image();
  img.src = `/images/${image}`;
  img.onload = () => buildGrid(img.naturalWidth, img.naturalHeight);
  img.onerror = () => buildGrid(cols * 90, rows * 90); // fallback square
}

function buildGrid(imgW, imgH) {
  // Available space (leave room for header, tray, neutral zone, and padding)
  const availW = window.innerWidth - 280; // 220 neutral + padding
  const availH = window.innerHeight - 230; // header + tray + padding

  // Max total grid pixel size that fits the screen
  const maxGridW = Math.min(availW * 0.85, 800);
  const maxGridH = Math.min(availH * 0.9, 700);

  // Cell sizes preserving image aspect ratio
  const imgAspect = imgW / imgH;
  const gridAspect = gridCols / gridRows;

  let totalW, totalH;
  if (imgAspect > gridAspect) {
    // Image is wider → fit to width
    totalW = maxGridW;
    totalH = totalW / imgAspect;
    if (totalH > maxGridH) { totalH = maxGridH; totalW = totalH * imgAspect; }
  } else {
    // Image is taller → fit to height
    totalH = maxGridH;
    totalW = totalH * imgAspect;
    if (totalW > maxGridW) { totalW = maxGridW; totalH = totalW / imgAspect; }
  }

  cellW = Math.floor(totalW / gridCols);
  cellH = Math.floor(totalH / gridRows);

  // Minimum cell size
  cellW = Math.max(cellW, 40);
  cellH = Math.max(cellH, 40);

  // Set CSS custom properties so pieces everywhere adapt
  const root = document.documentElement;
  root.style.setProperty('--cell-w', cellW + 'px');
  root.style.setProperty('--cell-h', cellH + 'px');
  root.style.setProperty('--piece-w', (cellW - 4) + 'px');
  root.style.setProperty('--piece-h', (cellH - 4) + 'px');

  // Build the grid
  const gridEl = document.getElementById('canvas-grid');
  gridEl.innerHTML = '';
  gridEl.style.gridTemplateColumns = `repeat(${gridCols}, ${cellW}px)`;
  gridEl.style.gridTemplateRows = `repeat(${gridRows}, ${cellH}px)`;

  for (let r = 0; r < gridRows; r++) {
    for (let c = 0; c < gridCols; c++) {
      const cellId = `${r}-${c}`;
      const cell = document.createElement('div');
      cell.className = 'grid-cell';
      cell.id = `cell-${cellId}`;
      cell.dataset.cellId = cellId;

      // Drop target
      makeDropTarget(cell, cellId, (pieceId, cellId2, source) => {
        socketClient.moveToCanvas(pieceId, cellId2);
      });

      gridEl.appendChild(cell);
    }
  }
}

/** Expose computed cell dimensions for other modules */
export function getCellSize() { return { cellW, cellH }; }

export function renderCanvasPieces(canvasPieces) {
  // Clear all cells first
  document.querySelectorAll('.grid-cell').forEach((cell) => {
    cell.innerHTML = '';
    cell.classList.remove('occupied', 'correct');
  });

  canvasPieces.forEach((piece) => {
    const cell = document.getElementById(`cell-${piece.celda_actual}`);
    if (!cell) return;

    const el = createPieceElement(piece);
    cell.appendChild(el);
    cell.classList.add('occupied');

    // Check if correct position
    if (piece.celda_actual === piece.celda_correcta) {
      cell.classList.add('correct');
    }

    // Clicking a piece on canvas sends it to neutral
    el.addEventListener('click', (e) => {
      e.stopPropagation();
      socketClient.moveToNeutral(piece.id_pieza);
    });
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

export function getGridDimensions() {
  return { gridRows, gridCols };
}
