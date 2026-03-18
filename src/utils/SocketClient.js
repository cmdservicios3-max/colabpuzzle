/**
 * SocketClient — wrapper around socket.io-client for all game communication.
 */
import { io } from 'socket.io-client';

class SocketClient {
  constructor() {
    this.socket = null;
    this.handlers = {};
  }

  connect() {
    this.socket = io(window.location.origin);

    this.socket.on('connect', () => {
      console.log('[Socket] Connected:', this.socket.id);
      this._emit('connected', { id: this.socket.id });
    });

    this.socket.on('disconnect', () => {
      console.log('[Socket] Disconnected');
      this._emit('disconnected');
    });

    // Game events
    const events = [
      'game-created', 'player-joined', 'game-started',
      'state-update', 'victory', 'error-msg',
      'ready-update', 'all-ready',
    ];
    events.forEach((event) => {
      this.socket.on(event, (data) => this._emit(event, data));
    });
  }

  on(event, handler) {
    if (!this.handlers[event]) this.handlers[event] = [];
    this.handlers[event].push(handler);
  }

  off(event, handler) {
    if (!this.handlers[event]) return;
    this.handlers[event] = this.handlers[event].filter((h) => h !== handler);
  }

  _emit(event, data) {
    if (this.handlers[event]) {
      this.handlers[event].forEach((h) => h(data));
    }
  }

  // --- Game actions ---
  createGame(playerName, gridRows, gridCols, puzzleImageIndex, difficulty, mode) {
    this.socket.emit('create-game', { playerName, gridRows, gridCols, puzzleImageIndex, difficulty, mode });
  }

  joinGame(gameId, playerName) {
    this.socket.emit('join-game', { gameId, playerName });
  }

  startGame(gameId) {
    this.socket.emit('start-game', { gameId });
  }

  moveToCanvas(pieceId, cellId) {
    this.socket.emit('move-to-canvas', { pieceId, cellId });
  }

  moveToNeutral(pieceId) {
    this.socket.emit('move-to-neutral', { pieceId });
  }

  playerReady() {
    this.socket.emit('player-ready', {});
  }

  joinTeam(team) {
    this.socket.emit('join-team', { team });
  }
}

export const socketClient = new SocketClient();
