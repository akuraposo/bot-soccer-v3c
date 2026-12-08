// Match core: state, kickoff, the clock, goals, golden goal and the match flow.
// No drawing here. Physics lives in match-physics.js, decisions in match-ai.js.
import { BALL, FIELD, GOAL_Y, MATCH_SECONDS, GOLDEN_GOAL_SECONDS, HALF_SECONDS, PITCH, PLAYER, TEAMS } from './config.js';
import { GOAL_AWAY, GOAL_HOME, carryBall, clampToPitch, keeperSave, kickBall, stepBall, trapBall } from './match-physics.js';
import { aiStep, bestPassTarget, playerSpeed } from './match-ai.js';

export const EVENT_GOAL_HOME = 1;
export const EVENT_GOAL_AWAY = 2;
export const EVENT_HALF = 4;
export const EVENT_FULL_TIME = 8;
export const EVENT_GOLDEN_GOAL = 16;

function makePlayer(team, role, index, x, y) {
  return { team, role, index, x, y, stamina: PLAYER.staminaMax, number: role === 'keeper' ? 1 : index + 4, tackleCd: 0, holdTimer: 0 };
}

/** Formation spots for a fresh kickoff, home on the left attacking right. */
function kickoffSpots(attackingRight) {
  const base = [
    { x: 0.05, y: 0.50 }, { x: 0.26, y: 0.28 }, { x: 0.26, y: 0.72 },
    { x: 0.48, y: 0.40 }, { x: 0.50, y: 0.58 },
  ];
  return base.map((s) => ({
    x: PITCH.x + (attackingRight ? s.x : 1 - s.x) * PITCH.w,
    y: PITCH.y + s.y * PITCH.h,
  }));
}

export function createMatch(random, opponentKey, skills) {
  const away = TEAMS[opponentKey];
  const players = [];
  const homeSpots = kickoffSpots(true);
  const awaySpots = kickoffSpots(false);
  const homeRoles = ['keeper', 'defender', 'defender', 'midfielder', 'striker'];
  for (let i = 0; i < 5; i += 1) {
    players.push(makePlayer('home', homeRoles[i], i, homeSpots[i].x, homeSpots[i].y));
    players.push(makePlayer('away', homeRoles[i], i, awaySpots[i].x, awaySpots[i].y));
  }
  const hero = players.find((p) => p.team === 'home' && p.role === 'striker');
  hero.number = 9;
  hero.isHero = true;

  const state = {
    players, hero,
    ball: { x: FIELD.width / 2, y: GOAL_Y, vx: 0, vy: 0, owner: null },
    home: 0, away: 0,
    clock: 0, half: 1, goldenGoal: false, goldenClock: 0,
    over: false, winner: null, // 'home' | 'away' | 'draw'
    goalBanner: 0, goalByHome: false, lastScorer: null,
    windUsed: false, windFlash: 0, windAvailableAt: HALF_SECONDS,
    halfAnnounced: false, shots: { home: 0, away: 0 }, saves: 0,
    opponentKey, awayName: away.name, awayShort: away.short,
    skills,
  };

  function resetPositions(kickoffTeam) {
    const hs = kickoffSpots(true), as = kickoffSpots(false);
    for (let i = 0; i < 5; i += 1) {
      const h = players[i * 2], a = players[i * 2 + 1];
      h.x = hs[i].x; h.y = hs[i].y;
      a.x = as[i].x; a.y = as[i].y;
    }
    state.ball.x = FIELD.width / 2;
    state.ball.y = GOAL_Y;
    state.ball.vx = 0; state.ball.vy = 0;
    state.ball.owner = kickoffTeam === 'home' ? hero : players.find((p) => p.team === 'away' && p.role === 'striker');
  }

  function endMatch() {
    state.over = true;
    state.winner = state.home > state.away ? 'home' : state.away > state.home ? 'away' : 'draw';
  }

  function afterGoal(scorerTeam) {
    state.goalBanner = 2.4;
    state.goalByHome = scorerTeam === 'home';
    if (scorerTeam === 'home') state.home += 1; else state.away += 1;
    state.lastScorer = scorerTeam === 'home' ? state.hero : null;
    if (state.goldenGoal) {
      // Golden goal ends the match at once — but still report the goal itself,
      // so the crowd, the sound and the banner all fire for the winner.
      state.clock = MATCH_SECONDS;
      endMatch();
      return (scorerTeam === 'home' ? EVENT_GOAL_HOME : EVENT_GOAL_AWAY) | EVENT_GOLDEN_GOAL;
    }
    resetPositions(scorerTeam === 'home' ? 'away' : 'home');
    return scorerTeam === 'home' ? EVENT_GOAL_HOME : EVENT_GOAL_AWAY;
  }

  /**
   * One fixed step. `control` is the human/autopilot command for the hero:
   * { steer:{x,y}, sprint, pass, shoot, wind }. Returns event bit flags.
   */
  function step(dt, control, random) {
    let events = 0;
    if (state.over) return events;
    if (state.goalBanner > 0) {
      state.goalBanner -= dt;
      state.clock += dt * 0.25; // the clock barely moves during the celebration
      return events;
    }
    state.clock += dt;
    if (state.windFlash > 0) state.windFlash -= dt;

    if (!state.goldenGoal && state.clock >= HALF_SECONDS && state.half === 1) {
      state.half = 2;
      if (!state.halfAnnounced) { state.halfAnnounced = true; events |= EVENT_HALF; }
    }

    // Second Wind: once per match, only in the second half — restores team stamina.
    if (control.wind && !state.windUsed && state.clock >= state.windAvailableAt) {
      state.windUsed = true;
      state.windFlash = 2.0;
      for (const p of players) if (p.team === 'home') p.stamina = PLAYER.staminaMax * (1 + 0.25 * skills.stamina);
    }

    const hero = state.hero;
    const speed = playerSpeed(hero, skills, control.sprint);
    if (control.sprint && hero.stamina > 0) hero.stamina = Math.max(0, hero.stamina - PLAYER.staminaDrain * dt);
    else hero.stamina = Math.min(PLAYER.staminaMax * (1 + 0.25 * skills.stamina), hero.stamina + PLAYER.staminaRegen * dt);

    // The hero moves; everyone else thinks.
    const mx = control.steer.x, my = control.steer.y;
    if (mx !== 0 || my !== 0) {
      hero.x += mx * speed * dt;
      hero.y += my * speed * dt;
      clampToPitch(hero);
    }
    if (state.ball.owner === hero) carryBall(state.ball, hero, mx, my);

    // Hero actions: pass to the best-placed mate, or shoot at the right-hand goal.
    if (control.pass && state.ball.owner === hero) {
      const mate = bestPassTarget(state, hero);
      if (mate) { kickBall(state.ball, hero.x, hero.y, mate.x, mate.y, BALL.passSpeed, hero); state.ball.owner = null; }
    }
    if (control.shoot && state.ball.owner === hero) {
      const aim = GOAL_Y + (random() - 0.5) * 160;
      kickBall(state.ball, hero.x, hero.y, PITCH.x + PITCH.w, aim, BALL.shootSpeed * (1 + 0.12 * skills.shot), hero);
      state.ball.owner = null;
      state.shots.home += 1;
      state.lastShotBy = hero;
    }

    // AI for the other nine players.
    for (const p of players) {
      if (p === hero) continue;
      aiStep(state, p, p.index, dt, random, skills);
    }

    // Ball: trap, keeper saves, goals.
    if (!state.ball.owner) {
      for (const p of players) if (trapBall(state.ball, p)) break;
      const homeKeeper = players.find((p) => p.team === 'home' && p.role === 'keeper');
      const awayKeeper = players.find((p) => p.team === 'away' && p.role === 'keeper');
      if (keeperSave(state.ball, homeKeeper, random) || keeperSave(state.ball, awayKeeper, random)) state.saves += 1;
      const goal = stepBall(state.ball, dt);
      if (goal === GOAL_HOME) events |= afterGoal('home');
      else if (goal === GOAL_AWAY) events |= afterGoal('away');
    } else {
      // A carried ball still needs its owner to stay in bounds with it.
      state.ball.x = Math.max(PITCH.x, Math.min(PITCH.x + PITCH.w, state.ball.x));
      state.ball.y = Math.max(PITCH.y, Math.min(PITCH.y + PITCH.h, state.ball.y));
    }

    // Full time: a draw goes to a 30-second golden goal, then a replay.
    if (!state.goldenGoal && state.clock >= MATCH_SECONDS) {
      if (state.home === state.away) {
        state.goldenGoal = true;
        state.goldenClock = 0;
        resetPositions('home');
      } else {
        endMatch();
        events |= EVENT_FULL_TIME;
      }
    } else if (state.goldenGoal) {
      state.goldenClock += dt;
      if (state.goldenClock >= GOLDEN_GOAL_SECONDS && !state.over) {
        endMatch(); // still level: the round must be replayed
        events |= EVENT_FULL_TIME;
      }
    }
    return events;
  }

  resetPositions('home');
  return { state, step, resetPositions };
}

/** Clock text: "12:34" of the 2:00 match, or "GG 0:12" in golden goal. */
export function clockText(state) {
  if (state.goldenGoal) {
    const s = Math.floor(state.goldenClock);
    return `GG ${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  }
  const s = Math.min(Math.floor(state.clock), MATCH_SECONDS);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}
