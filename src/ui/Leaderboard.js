/**
 * Leaderboard.js — Manages the ranking UI modal and API fetching
 */
export function initLeaderboard() {
  const btnShow = document.getElementById('btn-show-ranking');
  const btnClose = document.getElementById('btn-close-ranking');
  const modal = document.getElementById('leaderboard-modal');
  const tabs = document.querySelectorAll('#ranking-tabs .tab-btn');
  const tbody = document.getElementById('ranking-body');

  let currentPeriod = 'day';

  if (!btnShow || !btnClose || !modal) return;

  btnShow.addEventListener('click', () => {
    modal.classList.add('active');
    loadRanking(currentPeriod);
  });

  btnClose.addEventListener('click', () => {
    modal.classList.remove('active');
  });

  tabs.forEach(tab => {
    tab.addEventListener('click', (e) => {
      tabs.forEach(t => t.classList.remove('active'));
      e.target.classList.add('active');
      currentPeriod = e.target.dataset.period;
      loadRanking(currentPeriod);
    });
  });

  async function loadRanking(period) {
    if (!tbody) return;
    tbody.innerHTML = '<tr><td colspan="4">Cargando...</td></tr>';

    try {
      const response = await fetch(`/api/leaderboard?period=${period}`);
      const data = await response.json();

      if (!data || data.length === 0) {
        tbody.innerHTML = '<tr><td colspan="4" style="text-align:center; padding: 20px;">Aún no hay récords para este período</td></tr>';
        return;
      }

      tbody.innerHTML = '';
      data.forEach((record, index) => {
        const tr = document.createElement('tr');
        
        // Format time (ms -> MM:SS)
        const totalSeconds = Math.floor(record.time / 1000);
        const mins = String(Math.floor(totalSeconds / 60)).padStart(2, '0');
        const secs = String(totalSeconds % 60).padStart(2, '0');
        const timeStr = `${mins}:${secs}`;

        // Medal emojis for top 3
        let rankStr = `${index + 1}`;
        if (index === 0) rankStr = '🥇';
        if (index === 1) rankStr = '🥈';
        if (index === 2) rankStr = '🥉';

        let nameDisplay = record.name;
        if (record.mode === 'duelo') {
            nameDisplay += ` <span style="font-size:10px; background:var(--accent); color:white; padding:2px 6px; border-radius:10px;">Duelo</span>`;
        }

        tr.innerHTML = `
          <td style="font-weight:bold; font-size:18px; text-align:center;">${rankStr}</td>
          <td style="font-weight:600;">${nameDisplay}</td>
          <td style="font-weight:800; color:var(--accent);">${timeStr}</td>
          <td style="color:var(--text-muted); font-size:12px;">${record.grid}</td>
        `;

        // Highlight top 3
        if (index < 3) {
            tr.style.background = 'rgba(255, 237, 0, 0.1)';
        }

        tbody.appendChild(tr);
      });
    } catch (error) {
      console.error('Error fetching leaderboard:', error);
      tbody.innerHTML = '<tr><td colspan="4" style="color:red; text-align:center;">Error al cargar datos</td></tr>';
    }
  }
}
