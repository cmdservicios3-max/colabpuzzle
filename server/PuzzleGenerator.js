/**
 * PuzzleGenerator — creates piece definitions from a grid.
 * Each piece maps to a region of the source image via CSS background positioning.
 */

/**
 * Generate array of piece definitions for a gridRows x gridCols puzzle.
 * @param {number} gridRows
 * @param {number} gridCols
 * @param {string} imagePath - relative path to the puzzle image (e.g. 'puzzle1.jpg')
 * @returns {Array<{ id_pieza: string, celda_correcta: string, imagen_fragmento: object }>}
 */
export function generatePuzzlePieces(gridRows, gridCols, imagePath) {
  const pieces = [];

  for (let row = 0; row < gridRows; row++) {
    for (let col = 0; col < gridCols; col++) {
      const cellId = `${row}-${col}`;
      pieces.push({
        id_pieza: `piece-${cellId}`,
        celda_correcta: cellId,
        imagen_fragmento: {
          imagePath: `/images/${imagePath}`,
          row,
          col,
          totalRows: gridRows,
          totalCols: gridCols,
          // CSS background-position percentages
          bgPosX: gridCols > 1 ? (col / (gridCols - 1)) * 100 : 0,
          bgPosY: gridRows > 1 ? (row / (gridRows - 1)) * 100 : 0,
          bgSize: `${gridCols * 100}% ${gridRows * 100}%`,
        },
      });
    }
  }

  return pieces;
}
