/**
 * Lobby — handles create/join game UI in the lobby screen.
 */
import { socketClient } from '../utils/SocketClient.js';

let selectedGridRows = 4;
let selectedGridCols = 4;
let selectedImageIndex = 0;
let selectedDifficulty = 'facil';
let selectedMode = 'colaborativo';

const DIFF_HINTS = {
  facil: 'Se muestra la imagen antes de empezar',
  media: 'La imagen aparece 4 segundos y empieza',
  dificil: 'Sin mostrar la imagen — ¡buena suerte!',
};

const MODE_HINTS = {
  colaborativo: 'Todos cooperan en el mismo tablero',
  duelo: 'Dos equipos compiten por armar el puzzle primero',
};

export function initLobby(onGameCreated, onGameJoined) {
  const tabCreate = document.getElementById('tab-create');
  const tabJoin = document.getElementById('tab-join');
  const panelCreate = document.getElementById('panel-create');
  const panelJoin = document.getElementById('panel-join');
  const createNameInput = document.getElementById('create-name');
  const joinNameInput = document.getElementById('join-name');
  const joinCodeInput = document.getElementById('join-code');
  const btnCreate = document.getElementById('btn-create-game');
  const btnJoin = document.getElementById('btn-join-game');

  // Tab switching
  tabCreate.addEventListener('click', () => {
    tabCreate.classList.add('active');
    tabJoin.classList.remove('active');
    panelCreate.classList.add('active');
    panelJoin.classList.remove('active');
  });

  tabJoin.addEventListener('click', () => {
    tabJoin.classList.add('active');
    tabCreate.classList.remove('active');
    panelJoin.classList.add('active');
    panelCreate.classList.remove('active');
  });

  // Mode selection
  const modeHint = document.getElementById('mode-hint');
  document.querySelectorAll('.mode-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.mode-btn').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      selectedMode = btn.dataset.mode;
      modeHint.textContent = MODE_HINTS[selectedMode];
    });
  });

  // Grid size selection
  document.querySelectorAll('.grid-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.grid-btn').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      selectedGridRows = parseInt(btn.dataset.rows);
      selectedGridCols = parseInt(btn.dataset.cols);
    });
  });

  // Image selection
  document.querySelectorAll('.img-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.img-btn').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      selectedImageIndex = parseInt(btn.dataset.index);
    });
  });

  // Difficulty selection
  const diffHint = document.getElementById('diff-hint');
  document.querySelectorAll('.diff-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.diff-btn').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      selectedDifficulty = btn.dataset.diff;
      diffHint.textContent = DIFF_HINTS[selectedDifficulty];
    });
  });

  // Enable/disable buttons based on input
  createNameInput.addEventListener('input', () => {
    btnCreate.disabled = !createNameInput.value.trim();
  });

  const validateJoin = () => {
    btnJoin.disabled = !(joinNameInput.value.trim() && joinCodeInput.value.trim().length >= 4);
  };
  joinNameInput.addEventListener('input', validateJoin);
  joinCodeInput.addEventListener('input', validateJoin);

  // Create game
  btnCreate.addEventListener('click', () => {
    const name = createNameInput.value.trim();
    if (!name) return;
    socketClient.createGame(name, selectedGridRows, selectedGridCols, selectedImageIndex, selectedDifficulty, selectedMode);
  });

  // Join game
  btnJoin.addEventListener('click', () => {
    const name = joinNameInput.value.trim();
    const code = joinCodeInput.value.trim().toUpperCase();
    if (!name || !code) return;
    socketClient.joinGame(code, name);
  });

  // Socket events
  socketClient.on('game-created', (data) => {
    onGameCreated(data, createNameInput.value.trim());
  });

  socketClient.on('player-joined', (data) => {
    onGameJoined(data, joinNameInput.value.trim());
  });
}
