/**
 * GameState — manages all state for a single puzzle game.
 * Pieces are stored in a Map<string, PieceData> keyed by id_pieza.
 */
export class GameState {
  constructor(gameId, gridRows, gridCols) {
    this.gameId = gameId;
    this.gridRows = gridRows;
    this.gridCols = gridCols;
    this.players = new Map(); // socketId -> { name, joinedAt }
    this.pieces = new Map();  // id_pieza -> PieceData
    this.started = false;
    this.victoryAchieved = false;
  }

  addPlayer(socketId, name, team = null) {
    this.players.set(socketId, { name, team, joinedAt: Date.now() });
  }

  removePlayer(socketId) {
    this.players.delete(socketId);
  }

  getPlayersInfo() {
    const info = [];
    for (const [id, p] of this.players) {
      info.push({ id, name: p.name, team: p.team });
    }
    return info;
  }

  /**
   * Initialize game: distribute pieces evenly among players.
   * @param {Array} pieceDefs - array of { id_pieza, celda_correcta, imagen_fragmento }
   */
  initGame(pieceDefs) {
    this.started = true;
    const playerIds = Array.from(this.players.keys());
    const shuffled = shuffle([...pieceDefs]);

    shuffled.forEach((def, i) => {
      const ownerId = playerIds[i % playerIds.length];
      this.pieces.set(def.id_pieza, {
        id_pieza: def.id_pieza,
        id_partida: this.gameId,
        estado_ubicacion: 'privado',
        propietario_actual: ownerId,
        celda_actual: null,
        celda_correcta: def.celda_correcta,
        imagen_fragmento: def.imagen_fragmento,
      });
    });
  }

  /**
   * Move a piece to the canvas (lienzo).
   * Valid from 'privado' (own pieces) or 'neutral'.
   */
  moveToCanvas(pieceId, cellId, socketId) {
    const piece = this.pieces.get(pieceId);
    if (!piece) return { success: false, message: 'Pieza no encontrada' };

    // Check that cell is not already occupied
    for (const [, p] of this.pieces) {
      if (p.celda_actual === cellId && p.estado_ubicacion === 'lienzo') {
        return { success: false, message: 'Esa celda ya está ocupada' };
      }
    }

    if (piece.estado_ubicacion === 'privado') {
      // Must be the owner
      if (piece.propietario_actual !== socketId) {
        return { success: false, message: 'No es tu pieza' };
      }
    } else if (piece.estado_ubicacion === 'neutral') {
      // Anyone can take from neutral
    } else if (piece.estado_ubicacion === 'lienzo') {
      return { success: false, message: 'La pieza ya está en el lienzo' };
    }

    piece.estado_ubicacion = 'lienzo';
    piece.celda_actual = cellId;
    piece.propietario_actual = null;

    return { success: true };
  }

  /**
   * Move a piece to neutral zone.
   * Valid from 'privado' (own pieces) or 'lienzo' (anyone).
   */
  moveToNeutral(pieceId, socketId) {
    const piece = this.pieces.get(pieceId);
    if (!piece) return { success: false, message: 'Pieza no encontrada' };

    if (piece.estado_ubicacion === 'privado') {
      if (piece.propietario_actual !== socketId) {
        return { success: false, message: 'No es tu pieza' };
      }
    } else if (piece.estado_ubicacion === 'lienzo') {
      // Anyone can remove from canvas
    } else if (piece.estado_ubicacion === 'neutral') {
      return { success: false, message: 'La pieza ya está en la zona neutral' };
    }

    piece.estado_ubicacion = 'neutral';
    piece.celda_actual = null;
    piece.propietario_actual = null;

    return { success: true };
  }

  /**
   * When a player disconnects, move all their private pieces to neutral.
   */
  playerDisconnected(socketId) {
    for (const [, piece] of this.pieces) {
      if (piece.estado_ubicacion === 'privado' && piece.propietario_actual === socketId) {
        piece.estado_ubicacion = 'neutral';
        piece.propietario_actual = null;
      }
    }
    this.removePlayer(socketId);
  }

  /**
   * Check if all pieces are on the canvas in their correct cell.
   */
  checkVictory() {
    for (const [, piece] of this.pieces) {
      if (piece.estado_ubicacion !== 'lienzo' || piece.celda_actual !== piece.celda_correcta) {
        return false;
      }
    }
    return true;
  }

  /** Get pieces in player's private tray */
  getPiecesForPlayer(socketId) {
    const result = [];
    for (const [, piece] of this.pieces) {
      if (piece.estado_ubicacion === 'privado' && piece.propietario_actual === socketId) {
        result.push({ ...piece });
      }
    }
    return result;
  }

  /** Get all pieces in neutral zone */
  getNeutralPieces() {
    const result = [];
    for (const [, piece] of this.pieces) {
      if (piece.estado_ubicacion === 'neutral') {
        result.push({ ...piece });
      }
    }
    return result;
  }

  /** Get all pieces on the canvas */
  getCanvasPieces() {
    const result = [];
    for (const [, piece] of this.pieces) {
      if (piece.estado_ubicacion === 'lienzo') {
        result.push({ ...piece });
      }
    }
    return result;
  }
}

/** Fisher-Yates shuffle */
function shuffle(arr) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}
