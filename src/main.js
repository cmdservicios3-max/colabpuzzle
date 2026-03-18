/**
 * main.js — Application entry point.
 * Connects all modules: Lobby, Canvas, NeutralZone, PrivateTray, VictoryModal.
 */
import { socketClient } from './utils/SocketClient.js';
import { initLobby } from './ui/Lobby.js';
import { initCanvas, renderCanvasPieces } from './ui/Canvas.js';
import { initNeutralZone, renderNeutralPieces } from './ui/NeutralZone.js';
import { renderPrivatePieces } from './ui/PrivateTray.js';
import { showVictory } from './ui/VictoryModal.js';
import { initLeaderboard } from './ui/Leaderboard.js';

// --- State ---
let gameId = null;
let playerName = null;
let isHost = false;
let puzzleImage = null;
let gameMode = 'colaborativo';

// --- Timer State ---
let timerInterval = null;
let gameStartTime = null;

// --- Screens ---
function showScreen(screenId) {
  document.querySelectorAll('.screen').forEach((s) => s.classList.remove('active'));
  document.getElementById(screenId).classList.add('active');
}

// --- Toast notifications ---
function showToast(message, isError = false) {
  const container = document.getElementById('toast-container');
  const toast = document.createElement('div');
  toast.className = `toast${isError ? ' error' : ''}`;
  toast.textContent = message;
  container.appendChild(toast);
  setTimeout(() => toast.remove(), 3000);
}

// --- Initialize ---
function init() {
  socketClient.connect();
  initLeaderboard();

  // Lobby callbacks
  initLobby(
    // onGameCreated
    (data, name) => {
      gameId = data.gameId;
      playerName = name;
      isHost = true;
      gameMode = data.mode || 'colaborativo';
      showWaitingRoom(data.gameId, data.players, gameMode);
    },
    // onGameJoined
    (data, name) => {
      if (!gameId && data.gameId) {
        gameId = data.gameId;
        playerName = name;
      }
      if (gameId) {
        gameMode = data.mode || 'colaborativo';
        showWaitingRoom(gameId, data.players, gameMode);
      }
    }
  );

  // --- Socket event handlers ---

  // Also handle player-joined updates in waiting room
  socketClient.on('player-joined', (data) => {
    if (gameId) {
      gameMode = data.mode || 'colaborativo';
      updatePlayersList(data.players, gameMode);
    }
  });

  // Store game data for deferred start
  let pendingGameData = null;

  // Game started — handle difficulty flow
  socketClient.on('game-started', (data) => {
    puzzleImage = data.puzzleImage;
    pendingGameData = data;

    const difficulty = data.difficulty || 'dificil';

    if (difficulty === 'facil') {
      // Show image, wait for all players to confirm
      showPreviewScreen(data.puzzleImage, 'facil');
    } else if (difficulty === 'media') {
      // Show image for 4 seconds, then auto-start
      showPreviewScreen(data.puzzleImage, 'media');
    } else {
      // Difícil: no preview, start immediately
      startGameUI(data);
    }
  });

  // Ready updates (facil mode)
  socketClient.on('ready-update', (data) => {
    const container = document.getElementById('ready-players');
    container.innerHTML = '';
    data.players.forEach((p) => {
      const el = document.createElement('div');
      el.className = `ready-item ${p.ready ? 'is-ready' : ''}`;
      el.innerHTML = `<span>${p.ready ? '✅' : '⏳'}</span> <span>${p.name}</span>`;
      container.appendChild(el);
    });
    const readyCount = data.players.filter((p) => p.ready).length;
    document.getElementById('preview-ready-text').textContent =
      `${readyCount}/${data.players.length} listos`;
  });

  // All players ready — start the game
  socketClient.on('all-ready', () => {
    if (pendingGameData) {
      startGameUI(pendingGameData);
      pendingGameData = null;
    }
  });

  // Start Timer explicitly on UI start
  function startTimer() {
    stopTimer();
    gameStartTime = Date.now();
    timerInterval = setInterval(updateTimerDisplay, 1000);
    updateTimerDisplay();
  }

  function stopTimer() {
    if (timerInterval) {
      clearInterval(timerInterval);
      timerInterval = null;
    }
  }

  function updateTimerDisplay() {
    if (!gameStartTime) return;
    const now = Date.now();
    const diff = Math.floor((now - gameStartTime) / 1000);
    const mins = String(Math.floor(diff / 60)).padStart(2, '0');
    const secs = String(diff % 60).padStart(2, '0');
    const timerEl = document.getElementById('game-timer');
    if (timerEl) timerEl.textContent = `${mins}:${secs}`;
  }

  // State update (any piece movement)
  socketClient.on('state-update', (data) => {
    renderPrivatePieces(data.privatePieces);
    renderNeutralPieces(data.neutralPieces);
    renderCanvasPieces(data.canvasPieces);

    const total = data.privatePieces.length + data.neutralPieces.length + data.canvasPieces.length;
    updatePieceCounter(data.canvasPieces.length, total);
  });

  // Victory!
  socketClient.on('victory', (data) => {
    stopTimer();
    
    // Format final time string
    let timeStr = "";
    if (data.timeMs) {
      const totalSeconds = Math.floor(data.timeMs / 1000);
      const mins = String(Math.floor(totalSeconds / 60)).padStart(2, '0');
      const secs = String(totalSeconds % 60).padStart(2, '0');
      timeStr = `Tiempo: ${mins}:${secs}`;
    }
    
    showVictory(data.message, puzzleImage, timeStr);
  });

  // Errors
  socketClient.on('error-msg', (data) => {
    showToast(data.message, true);
  });

  // Exit button
  const btnExit = document.getElementById('btn-exit-game');
  if (btnExit) {
    btnExit.addEventListener('click', () => {
      if (confirm('¿Seguro que querés salir de la partida?')) {
        window.location.reload();
      }
    });
  }
}

// --- Preview Screen ---
function showPreviewScreen(image, mode) {
  showScreen('preview-screen');

  const previewImg = document.getElementById('preview-image');
  previewImg.style.backgroundImage = `url(/images/${image})`;

  const title = document.getElementById('preview-title');
  const timer = document.getElementById('preview-timer');
  const readySection = document.getElementById('preview-ready-section');
  const btnReady = document.getElementById('btn-ready');

  if (mode === 'facil') {
    title.textContent = '📸 Memoricen la imagen';
    timer.textContent = '';
    timer.style.display = 'none';
    readySection.style.display = '';
    btnReady.disabled = false;
    btnReady.innerHTML = '<span class="btn-icon">✅</span> ¡Listo!';
    btnReady.onclick = () => {
      btnReady.disabled = true;
      btnReady.innerHTML = '<span class="btn-icon">⏳</span> Esperando...';
      socketClient.playerReady();
    };
  } else if (mode === 'media') {
    title.textContent = '⏱️ Memoricen la imagen';
    readySection.style.display = 'none';
    timer.style.display = '';
    let seconds = 4;
    timer.textContent = seconds;
    const interval = setInterval(() => {
      seconds--;
      timer.textContent = seconds > 0 ? seconds : '¡Ya!';
      if (seconds <= 0) {
        clearInterval(interval);
        socketClient.playerReady();
      }
    }, 1000);
  }
}

// --- Start Game UI ---
function startGameUI(data) {
  showScreen('game-screen');

  // Update header
  document.getElementById('game-info-badge').textContent =
    `Partida: ${gameId} | Piezas: 0/${data.totalPieces}`;
  document.getElementById('player-badge').textContent = playerName;

  // Init game zones
  initCanvas(data.gridRows, data.gridCols, data.puzzleImage);
  initNeutralZone();

  // Render initial state
  renderPrivatePieces(data.pieces);
  renderNeutralPieces(data.neutralPieces);
  renderCanvasPieces(data.canvasPieces);
  updatePieceCounter(data.canvasPieces.length, data.totalPieces);
  
  // Start the timer display
  if (typeof startTimer === 'function') {
      startTimer();
  } else {
      // Fallback if scoped poorly
      window.gameStartTime = Date.now();
      window.timerInterval = setInterval(() => {
        const diff = Math.floor((Date.now() - window.gameStartTime) / 1000);
        const mins = String(Math.floor(diff / 60)).padStart(2, '0');
        const secs = String(diff % 60).padStart(2, '0');
        const timerEl = document.getElementById('game-timer');
        if (timerEl) timerEl.textContent = `${mins}:${secs}`;
      }, 1000);
  }
}

// Ensure timer is accessible globally if needed
window.stopTimer = function() {
    if (window.timerInterval) clearInterval(window.timerInterval);
};

// --- Waiting Room ---
function showWaitingRoom(code, players, mode) {
  showScreen('waiting-screen');
  document.getElementById('display-game-code').textContent = code;
  updatePlayersList(players, mode);

  // Copy code button
  document.getElementById('btn-copy-code').onclick = () => {
    navigator.clipboard.writeText(code).then(() => showToast('¡Código copiado!'));
  };

  // Start game button (host only)
  const btnStart = document.getElementById('btn-start-game');
  const hint = document.getElementById('waiting-hint');
  if (isHost) {
    btnStart.style.display = '';
    btnStart.disabled = false;
    hint.textContent = mode === 'duelo' 
      ? 'Asegurate de que haya al menos 1 jugador por equipo antes de iniciar.'
      : 'Podés iniciar la partida cuando estén listos.';
    btnStart.onclick = () => {
      socketClient.startGame(gameId);
    };
  } else {
    btnStart.style.display = 'none';
    hint.textContent = 'Esperando a que el anfitrión inicie la partida...';
  }
}

function updatePlayersList(players, mode) {
  const layout = document.getElementById('players-layout');
  layout.innerHTML = '';

  if (mode === 'colaborativo') {
    const list = document.createElement('div');
    list.className = 'players-list';
    players.forEach((p) => {
      const item = document.createElement('div');
      item.className = 'player-item';
      item.innerHTML = `
        <div class="player-avatar">${p.name.charAt(0).toUpperCase()}</div>
        <span class="player-name">${p.name}</span>
      `;
      list.appendChild(item);
    });
    layout.appendChild(list);
  } else if (mode === 'duelo') {
    // Two columns for duel mode
    const teamA = players.filter(p => p.team === 'A');
    const teamB = players.filter(p => p.team === 'B');

    layout.className = 'players-layout duel-layout';
    
    // Team A
    const colA = document.createElement('div');
    colA.className = 'team-column';
    colA.innerHTML = `<h3>Equipo A (${teamA.length})</h3>`;
    const listA = document.createElement('div');
    listA.className = 'players-list team-A';
    teamA.forEach(p => listA.appendChild(createBasePlayerItem(p)));
    colA.appendChild(listA);
    const btnJoinA = document.createElement('button');
    btnJoinA.className = 'btn-secondary btn-join-team';
    btnJoinA.textContent = 'Unirse al Equipo A';
    btnJoinA.onclick = () => socketClient.joinTeam('A');
    colA.appendChild(btnJoinA);

    // Team B
    const colB = document.createElement('div');
    colB.className = 'team-column';
    colB.innerHTML = `<h3>Equipo B (${teamB.length})</h3>`;
    const listB = document.createElement('div');
    listB.className = 'players-list team-B';
    teamB.forEach(p => listB.appendChild(createBasePlayerItem(p)));
    colB.appendChild(listB);
    const btnJoinB = document.createElement('button');
    btnJoinB.className = 'btn-secondary btn-join-team';
    btnJoinB.textContent = 'Unirse al Equipo B';
    btnJoinB.onclick = () => socketClient.joinTeam('B');
    colB.appendChild(btnJoinB);

    layout.appendChild(colA);
    layout.appendChild(colB);
  }

  // Update start button state
  const btnStart = document.getElementById('btn-start-game');
  if (isHost) {
    if (mode === 'duelo') {
      const teamA = players.filter(p => p.team === 'A');
      const teamB = players.filter(p => p.team === 'B');
      btnStart.disabled = teamA.length < 1 || teamB.length < 1;
    } else {
      btnStart.disabled = players.length < 1;
    }
  }
}

function createBasePlayerItem(p) {
  const item = document.createElement('div');
  item.className = 'player-item';
  item.innerHTML = `
    <div class="player-avatar" style="background: var(--${p.team === 'A' ? 'primary' : 'danger'})">
      ${p.name.charAt(0).toUpperCase()}
    </div>
    <span class="player-name">${p.name}</span>
  `;
  return item;
}

function updatePieceCounter(placed, total) {
  const el = document.getElementById('game-info-badge');
  if (el) {
    el.textContent =
      `Partida: ${gameId} | Piezas: ${placed}/${total}`;
  }
}

// --- Start app ---
init();
