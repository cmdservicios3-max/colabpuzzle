import express from 'express';
import { createServer } from 'http';
import { Server } from 'socket.io';
import { fileURLToPath } from 'url';
import path from 'path';
import { GameState } from './GameState.js';
import { generatePuzzlePieces } from './PuzzleGenerator.js';
import { addRecord, getLeaderboardByPeriod } from './Leaderboard.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');

const app = express();
const httpServer = createServer(app);
const io = new Server(httpServer, {
  cors: { origin: '*' },
});

// In production serve static files from dist, in dev use Vite dev server
const isProd = process.env.NODE_ENV === 'production';
if (isProd) {
  app.use(express.static(path.join(rootDir, 'dist')));
} else {
  app.use(express.static(path.join(rootDir, 'public')));
}

// Store all active games
const games = new Map();

// Available puzzle images
const PUZZLE_IMAGES = [
  { file: 'puzzle1.png', label: 'Messi' },
  { file: 'puzzle2.png', label: 'Obelisco' },
];

io.on('connection', (socket) => {
  console.log(`[Socket] Connected: ${socket.id}`);
  let currentGameId = null;
  let currentPlayerName = null;

  // --- CREATE GAME ---
  socket.on('create-game', ({ playerName, gridRows, gridCols, puzzleImageIndex, difficulty, mode }) => {
    const gameId = generateGameId();
    
    // Create the master game wrapper
    const gameWrapper = {
      id: gameId,
      mode: mode || 'colaborativo', // 'colaborativo' | 'duelo'
      gridRows,
      gridCols,
      puzzleImageIndex: typeof puzzleImageIndex === 'number' ? puzzleImageIndex : 0,
      difficulty: difficulty || 'facil',
      started: false,
      players: new Map(), // socketId -> { name, team }
      stateA: new GameState(gameId, gridRows, gridCols),
      stateB: mode === 'duelo' ? new GameState(gameId, gridRows, gridCols) : null,
      readyPlayers: new Set(),
      victoryAchieved: false,
      startTime: null, // Timer start
    };

    // Auto-assign host to Team A in duel mode, or no team in collab
    const initialTeam = gameWrapper.mode === 'duelo' ? 'A' : null;
    gameWrapper.players.set(socket.id, { name: playerName, team: initialTeam });
    gameWrapper.stateA.addPlayer(socket.id, playerName, initialTeam);
    
    games.set(gameId, gameWrapper);

    currentGameId = gameId;
    currentPlayerName = playerName;
    socket.join(gameId);

    socket.emit('game-created', {
      gameId,
      players: getWrapperPlayersInfo(gameWrapper),
      gridRows,
      gridCols,
      mode: gameWrapper.mode,
    });

    console.log(`[Game] Created: ${gameId} [${gameWrapper.mode}] by ${playerName}`);
  });

  // --- JOIN GAME ---
  socket.on('join-game', ({ gameId, playerName }) => {
    const gameWrapper = games.get(gameId);
    if (!gameWrapper) {
      socket.emit('error-msg', { message: 'Partida no encontrada' });
      return;
    }
    if (gameWrapper.started) {
      socket.emit('error-msg', { message: 'La partida ya comenzó' });
      return;
    }
    if (gameWrapper.players.has(socket.id)) {
      socket.emit('error-msg', { message: 'Ya estás en esta partida' });
      return;
    }

    // Assign team (default to A for simplicity if playing duel, they can switch later)
    const initialTeam = gameWrapper.mode === 'duelo' ? 'A' : null;
    gameWrapper.players.set(socket.id, { name: playerName, team: initialTeam });
    
    if (initialTeam === 'B') {
      gameWrapper.stateB.addPlayer(socket.id, playerName, 'B');
    } else {
      gameWrapper.stateA.addPlayer(socket.id, playerName, initialTeam);
    }

    currentGameId = gameId;
    currentPlayerName = playerName;
    socket.join(gameId);

    io.to(gameId).emit('player-joined', {
      players: getWrapperPlayersInfo(gameWrapper),
      gameId,
      mode: gameWrapper.mode,
    });

    console.log(`[Game] ${playerName} joined ${gameId}`);
  });

  // --- JOIN TEAM (duel mode only) ---
  socket.on('join-team', ({ team }) => {
    const gameWrapper = games.get(currentGameId);
    if (!gameWrapper || gameWrapper.started || gameWrapper.mode !== 'duelo') return;
    if (team !== 'A' && team !== 'B') return;

    const pA = gameWrapper.stateA.players.get(socket.id);
    const pB = gameWrapper.stateB.players.get(socket.id);
    const name = currentPlayerName;

    // Remove from current team state
    gameWrapper.stateA.removePlayer(socket.id);
    gameWrapper.stateB.removePlayer(socket.id);

    // Update wrapper
    gameWrapper.players.set(socket.id, { name, team });

    // Add to new team state
    if (team === 'A') gameWrapper.stateA.addPlayer(socket.id, name, 'A');
    else gameWrapper.stateB.addPlayer(socket.id, name, 'B');

    // Broadcast update
    io.to(currentGameId).emit('player-joined', {
      players: getWrapperPlayersInfo(gameWrapper),
      gameId: currentGameId,
      mode: 'duelo',
    });
  });

  // --- START GAME ---
  socket.on('start-game', ({ gameId }) => {
    const gameWrapper = games.get(gameId);
    if (!gameWrapper || gameWrapper.started) return;

    if (gameWrapper.mode === 'duelo') {
      // Validate teams have at least 1 player each for testing (realistically 2)
      if (gameWrapper.stateA.players.size < 1 || gameWrapper.stateB.players.size < 1) {
        socket.emit('error-msg', { message: 'Se necesita al menos 1 jugador en cada equipo' });
        return;
      }
    }

    gameWrapper.started = true;
    gameWrapper.startTime = Date.now(); // Record start time

    // Generate puzzle pieces
    const imgIndex = gameWrapper.puzzleImageIndex || 0;
    const puzzleImage = PUZZLE_IMAGES[imgIndex].file;
    const pieces = generatePuzzlePieces(gameWrapper.gridRows, gameWrapper.gridCols, puzzleImage);
    
    // Init states
    gameWrapper.stateA.initGame(pieces);
    if (gameWrapper.mode === 'duelo') {
      // Generate a fresh set of pieces for team B with new IDs (using the same config)
      // Actually, we can reuse generatePuzzlePieces to get a deep clone with same correct cells but different piece IDs
      const piecesB = generatePuzzlePieces(gameWrapper.gridRows, gameWrapper.gridCols, puzzleImage);
      gameWrapper.stateB.initGame(piecesB);
    }

    // Send each player their own view based on their team
    for (const [playerId, pData] of gameWrapper.players) {
      const playerSocket = io.sockets.sockets.get(playerId);
      const state = (pData.team === 'B') ? gameWrapper.stateB : gameWrapper.stateA;
      
      if (playerSocket) {
        playerSocket.emit('game-started', {
          pieces: state.getPiecesForPlayer(playerId),
          neutralPieces: state.getNeutralPieces(),
          canvasPieces: state.getCanvasPieces(),
          gridRows: gameWrapper.gridRows,
          gridCols: gameWrapper.gridCols,
          puzzleImage,
          totalPieces: state.pieces.size,
          difficulty: gameWrapper.difficulty,
          mode: gameWrapper.mode,
          team: pData.team,
        });
      }
    }

    console.log(`[Game] Started: ${gameId} (Mode: ${gameWrapper.mode})`);
  });

  // --- PLAYER READY (for facil mode) ---
  socket.on('player-ready', () => {
    const gameWrapper = games.get(currentGameId);
    if (!gameWrapper || !gameWrapper.started) return;

    gameWrapper.readyPlayers.add(socket.id);

    // Broadcast who is ready
    const readyInfo = [];
    for (const [pid, p] of gameWrapper.players) {
      readyInfo.push({ id: pid, name: p.name, team: p.team, ready: gameWrapper.readyPlayers.has(pid) });
    }
    io.to(currentGameId).emit('ready-update', { players: readyInfo });

    // If all players ready, signal to start
    if (gameWrapper.readyPlayers.size >= gameWrapper.players.size) {
      io.to(currentGameId).emit('all-ready', {});
      console.log(`[Game] All players ready on ${currentGameId}`);
    }
  });

  // --- MOVE TO CANVAS (from private or neutral) ---
  socket.on('move-to-canvas', ({ pieceId, cellId }) => {
    const gameWrapper = games.get(currentGameId);
    if (!gameWrapper || !gameWrapper.started || gameWrapper.victoryAchieved) return;

    const pData = gameWrapper.players.get(socket.id);
    if (!pData) return;

    const state = (pData.team === 'B') ? gameWrapper.stateB : gameWrapper.stateA;

    const result = state.moveToCanvas(pieceId, cellId, socket.id);
    if (!result.success) {
      socket.emit('error-msg', { message: result.message });
      return;
    }

    // Broadcast updated state to ONLY this team's players
    broadcastStateToTeam(gameWrapper, currentGameId, pData.team);

    // Check victory
    if (state.checkVictory()) {
      gameWrapper.victoryAchieved = true;
      const endTime = Date.now();
      const timeMs = endTime - gameWrapper.startTime;
      
      let msg = '¡Felicidades! ¡Han completado el rompecabezas!';
      let winnerName = pData.team ? `Equipo ${pData.team}` : pData.name;

      if (gameWrapper.mode === 'duelo') {
        msg = `¡El Equipo ${pData.team} ha ganado el duelo!`;
        winnerName = `Equipo ${pData.team}`;
      }
      
      // Save record to leaderboard
      addRecord({
        name: winnerName,
        time: timeMs,
        timestamp: endTime,
        mode: gameWrapper.mode,
        difficulty: gameWrapper.difficulty,
        grid: `${gameWrapper.gridRows}x${gameWrapper.gridCols}`
      });

      io.to(currentGameId).emit('victory', { message: msg, timeMs });
      console.log(`[Game] Victory on ${currentGameId} by ${winnerName} in ${timeMs}ms`);
    }
  });

  // --- MOVE TO NEUTRAL (from private or canvas) ---
  socket.on('move-to-neutral', ({ pieceId }) => {
    const gameWrapper = games.get(currentGameId);
    if (!gameWrapper || !gameWrapper.started || gameWrapper.victoryAchieved) return;

    const pData = gameWrapper.players.get(socket.id);
    if (!pData) return;

    const state = (pData.team === 'B') ? gameWrapper.stateB : gameWrapper.stateA;

    const result = state.moveToNeutral(pieceId, socket.id);
    if (!result.success) {
      socket.emit('error-msg', { message: result.message });
      return;
    }

    broadcastStateToTeam(gameWrapper, currentGameId, pData.team);
  });

  // --- DISCONNECT ---
  socket.on('disconnect', () => {
    console.log(`[Socket] Disconnected: ${socket.id}`);
    if (currentGameId) {
      const gameWrapper = games.get(currentGameId);
      if (gameWrapper) {
        const pData = gameWrapper.players.get(socket.id);
        if (pData) {
          const state = (pData.team === 'B') ? gameWrapper.stateB : gameWrapper.stateA;
          state.playerDisconnected(socket.id);
          gameWrapper.players.delete(socket.id);
          gameWrapper.readyPlayers.delete(socket.id);
          
          if (gameWrapper.started) {
            broadcastStateToTeam(gameWrapper, currentGameId, pData.team);
          } else {
            // Update lobby if not started
            io.to(currentGameId).emit('player-joined', {
              players: getWrapperPlayersInfo(gameWrapper),
              gameId: currentGameId,
              mode: gameWrapper.mode,
            });
          }
        }

        // If no players left, remove the game
        if (gameWrapper.players.size === 0) {
          games.delete(currentGameId);
          console.log(`[Game] Removed: ${currentGameId} (no players)`);
        }
      }
    }
  });
});

// --- API Endpoints ---
app.get('/api/leaderboard', (req, res) => {
  const period = req.query.period || 'day';
  const data = getLeaderboardByPeriod(period);
  res.json(data);
});

function getWrapperPlayersInfo(wrapper) {
  const info = [];
  for (const [id, p] of wrapper.players) {
    info.push({ id, name: p.name, team: p.team });
  }
  return info;
}

function broadcastStateToTeam(wrapper, gameId, team) {
  const state = (team === 'B') ? wrapper.stateB : wrapper.stateA;
  for (const [playerId, pData] of wrapper.players) {
    if (pData.team === team) {
      const playerSocket = io.sockets.sockets.get(playerId);
      if (playerSocket) {
        playerSocket.emit('state-update', {
          privatePieces: state.getPiecesForPlayer(playerId),
          neutralPieces: state.getNeutralPieces(),
          canvasPieces: state.getCanvasPieces(),
        });
      }
    }
  }
}

function generateGameId() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let id = '';
  for (let i = 0; i < 6; i++) {
    id += chars[Math.floor(Math.random() * chars.length)];
  }
  return id;
}

const PORT = process.env.PORT || 3000;

// In dev mode, also start vite as middleware
if (!isProd) {
  const { createServer: createViteServer } = await import('vite');
  const vite = await createViteServer({
    server: { middlewareMode: true },
    appType: 'spa',
  });
  app.use(vite.middlewares);
}

httpServer.listen(PORT, () => {
  console.log(`\n🧩 Puzzle Server running at http://localhost:${PORT}\n`);
});

