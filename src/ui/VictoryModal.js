/**
 * VictoryModal — displays the victory screen when the puzzle is complete.
 */

export function showVictory(message, puzzleImage, timeStr) {
  const modal = document.getElementById('victory-modal');
  const title = document.getElementById('victory-title');
  const desc = document.getElementById('victory-desc');
  const timeEl = document.getElementById('victory-time');
  const imageDiv = document.getElementById('victory-image');
  const confettiContainer = document.getElementById('confetti-container');

  if (message) {
    if (message.includes('ganado')) {
      title.textContent = '¡Fin del duelo!';
      desc.textContent = message;
    } else {
      desc.textContent = message;
    }
  }

  if (timeStr) {
    timeEl.textContent = timeStr;
  } else {
    timeEl.textContent = "";
  }

  if (puzzleImage) {
    imageDiv.style.backgroundImage = `url(/images/${puzzleImage})`;
  }

  // Generate confetti
  confettiContainer.innerHTML = '';
  const colors = ['#6366f1', '#a78bfa', '#f59e0b', '#22c55e', '#ef4444', '#ec4899', '#06b6d4'];
  for (let i = 0; i < 50; i++) {
    const particle = document.createElement('div');
    particle.className = 'confetti-particle';
    particle.style.left = Math.random() * 100 + '%';
    particle.style.top = -10 + 'px';
    particle.style.backgroundColor = colors[Math.floor(Math.random() * colors.length)];
    particle.style.animationDelay = Math.random() * 3 + 's';
    particle.style.animationDuration = (2 + Math.random() * 2) + 's';
    particle.style.width = (6 + Math.random() * 6) + 'px';
    particle.style.height = (6 + Math.random() * 6) + 'px';
    confettiContainer.appendChild(particle);
  }

  modal.classList.add('active');

  modal.classList.add('active');
}
