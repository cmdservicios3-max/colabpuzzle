import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const LEADERBOARD_FILE = path.resolve(__dirname, 'leaderboard.json');

// Ensure the file exists
if (!fs.existsSync(LEADERBOARD_FILE)) {
  fs.writeFileSync(LEADERBOARD_FILE, JSON.stringify([]));
}

// Read the leaderboard from file
function readLeaderboard() {
  try {
    const data = fs.readFileSync(LEADERBOARD_FILE, 'utf8');
    return JSON.parse(data);
  } catch (error) {
    console.error('[Leaderboard] Error reading file:', error);
    return [];
  }
}

// Write the leaderboard to file
function writeLeaderboard(data) {
  try {
    fs.writeFileSync(LEADERBOARD_FILE, JSON.stringify(data, null, 2));
  } catch (error) {
    console.error('[Leaderboard] Error writing file:', error);
  }
}

/**
 * Add a new record to the leaderboard
 * @param {Object} record - { name, time, timestamp, mode, difficulty, grid }
 */
export function addRecord(record) {
  const data = readLeaderboard();
  data.push(record);
  writeLeaderboard(data);
  console.log(`[Leaderboard] Added record for ${record.name} - ${record.time / 1000}s`);
}

/**
 * Get the leaderboard filtered by time period
 * @param {string} period - 'day', 'week', 'month'
 * @returns {Array} Top 10 records for the period sorted by time (fastest first)
 */
export function getLeaderboardByPeriod(period) {
  const data = readLeaderboard();
  const now = Date.now();
  let msInPeriod;

  if (period === 'day') {
    msInPeriod = 24 * 60 * 60 * 1000;
  } else if (period === 'week') {
    msInPeriod = 7 * 24 * 60 * 60 * 1000;
  } else if (period === 'month') {
    msInPeriod = 30 * 24 * 60 * 60 * 1000;
  } else {
    // Default to all time if invalid period
    msInPeriod = Infinity;
  }

  const filtered = data.filter(record => (now - record.timestamp) <= msInPeriod);

  // Sort by time (ascending) and take top 10
  return filtered
    .sort((a, b) => a.time - b.time)
    .slice(0, 10);
}
