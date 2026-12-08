// Career: the three-round Piala Cakrawala, skill points, upgrades and the rival arc.
// The career owns which round we are on and what the hero has earned; the match owns
// the 120 seconds on the pitch.
import { BEST_KEY, ROUNDS } from './config.js';

export function createCareer() {
  let bestRound = 0;
  try { bestRound = Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0; } catch { bestRound = 0; }

  const career = {
    round: 0, // 0 = QF, 1 = SF, 2 = final
    skills: { speed: 0, shot: 0, stamina: 0 },
    points: 0,
    lastResult: '',
    champion: false,
    bestRound,
    eliminated: false,
  };

  function saveBest() {
    try { window.localStorage.setItem(BEST_KEY, String(career.bestRound)); } catch { /* storage optional */ }
  }

  /** The opponent key for the current round. */
  function opponentKey() { return ROUNDS[career.round].opponent; }

  /** Apply a match result. Returns 'upgrade' | 'champion' | 'eliminated' | 'replay'. */
  function applyResult(match) {
    const s = match.state;
    if (s.winner === 'home') {
      career.bestRound = Math.max(career.bestRound, career.round + 1);
      saveBest();
      career.points += 3;
      career.lastResult = `${ROUNDS[career.round].label} ${s.home}-${s.away}`;
      if (career.round === 2) {
        career.champion = true;
        return 'champion';
      }
      return 'upgrade';
    }
    if (s.winner === 'draw') return 'replay';
    career.eliminated = true;
    return 'eliminated';
  }

  /** Spend the earned points on one upgrade, then advance to the next round. */
  function applyUpgrade(key) {
    if (key === 'speed') career.skills.speed += 1;
    else if (key === 'shot') career.skills.shot += 1;
    else if (key === 'stamina') career.skills.stamina += 1;
    career.points = Math.max(0, career.points - 3);
    career.round += 1;
  }

  function reset() {
    career.round = 0;
    career.skills = { speed: 0, shot: 0, stamina: 0 };
    career.points = 0;
    career.lastResult = '';
    career.champion = false;
    career.eliminated = false;
  }

  return { career, opponentKey, applyResult, applyUpgrade, reset };
}
