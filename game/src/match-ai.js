// Team AI and the autopilot: how the nine players who are not controlled by the human
// think, plus the hands-free driver the screenshot scenes and the headless playtest use.
// Home attacks the right-hand goal; away attacks the left-hand goal.
import { BALL, GOAL_Y, PITCH, PLAYER } from './config.js';
import { carryBall, clampToPitch, dist, kickBall, movePlayer, trapBall, tryTackle } from './match-physics.js';

/** Formation spots (fractions of the pitch) for the five players, home attacking right. */
const SPOTS = [
  { x: 0.06, y: 0.50 }, // keeper
  { x: 0.28, y: 0.28 }, // defender
  { x: 0.28, y: 0.72 }, // defender
  { x: 0.55, y: 0.42 }, // midfielder
  { x: 0.62, y: 0.58 }, // striker (the hero when home)
];

function spotFor(player, index, attackingRight) {
  const s = SPOTS[index];
  const fx = attackingRight ? s.x : 1 - s.x;
  return { x: PITCH.x + fx * PITCH.w, y: PITCH.y + s.y * PITCH.h };
}

/** Speed of a player this step: base speed, skill upgrades, stamina and sprint. */
export function playerSpeed(player, skills, sprinting) {
  let speed = PLAYER.baseSpeed * (1 + 0.12 * skills.speed);
  if (player.team === 'home') speed *= 1 + 0.06 * skills.speed;
  if (player.isHero) speed *= 1.12; // Raka is the star: a touch quicker on the ball
  const tired = player.stamina < 25 ? 0.72 : player.stamina < 55 ? 0.88 : 1;
  if (sprinting && player.stamina > 0) speed *= PLAYER.sprintMult;
  return speed * tired;
}

function moveToward(player, tx, ty, speed, dt) {
  const dx = tx - player.x, dy = ty - player.y;
  const d = Math.hypot(dx, dy);
  if (d < 4) return { x: 0, y: 0 };
  const step = Math.min(d, speed * dt);
  movePlayer(player, (dx / d) * (step / dt), (dy / d) * (step / dt), dt);
  return { x: dx / d, y: dy / d };
}

function nearestOpponentBallCarrier(state, team) {
  let best = null, bestD = Infinity;
  for (const p of state.players) {
    if (p.team === team) continue;
    const d = dist(p.x, p.y, state.ball.x, state.ball.y);
    if (d < bestD) { bestD = d; best = p; }
  }
  return best;
}

/**
 * One AI step for a single non-controlled player. Keepers hold their line and shuffle
 * with the ball; outfielders chase the ball when their team is closest, otherwise drift
 * back to their formation spot. Whoever owns the ball dribbles upfield and shoots or
 * passes when the moment is right.
 */
export function aiStep(state, player, index, dt, random, skills) {
  const ball = state.ball;
  const attackingRight = player.team === 'home';
  const goalX = attackingRight ? PITCH.x + PITCH.w : PITCH.x;
  const speed = playerSpeed(player, skills, false);
  const isKeeper = index === 0;
  if (player.tackleCd > 0) player.tackleCd -= dt;

  // Stamina: outfielders tire while sprinting after the ball, recover while jogging.
  if (!isKeeper) {
    const chasing = dist(player.x, player.y, ball.x, ball.y) < 260;
    player.stamina = Math.max(0, Math.min(PLAYER.staminaMax * (1 + 0.25 * skills.stamina),
      player.stamina + (chasing ? -PLAYER.staminaDrain * 0.35 : PLAYER.staminaRegen * 0.5) * dt));
  }

  if (isKeeper) {
    const gx = attackingRight ? PITCH.x + 26 : PITCH.x + PITCH.w - 26;
    // The closer the ball is to this keeper's goal, the tighter the keeper tracks it.
    const nearGoal = Math.abs(ball.x - gx) < 320;
    const track = nearGoal ? 0.7 : 0.45;
    const ty = GOAL_Y + (ball.y - GOAL_Y) * track;
    // Sweeper-keeper: an opponent dribbling right up to the goal gets rushed —
    // the keeper comes out and smothers the ball instead of watching it walked in.
    const carrierClose = ball.owner && ball.owner.team !== player.team && Math.abs(ball.x - gx) < 190;
    if (carrierClose) {
      moveToward(player, ball.x, ball.y, speed, dt);
      tryTackle(ball, player, random);
    } else {
      moveToward(player, gx, ty, speed * 0.8, dt);
    }
    // A keeper who catches the ball distributes it upfield after a short hold —
    // never stands on it for the rest of the match.
    if (ball.owner === player) {
      player.holdTimer += dt;
      if (player.holdTimer > 0.6) {
        player.holdTimer = 0;
        const mate = bestPassTarget(state, player);
        if (mate) { kickBall(ball, player.x, player.y, mate.x, mate.y, BALL.passSpeed, player); ball.owner = null; }
      }
    } else player.holdTimer = 0;
    return;
  }

  if (ball.owner === player) {
    // Dribble upfield, veer toward the goal, shoot inside range, pass when crowded.
    const nearGoal = Math.abs(ball.x - goalX) < 240;
    const crowded = nearestOpponentBallCarrier(state, player.team);
    const crowdD = crowded ? dist(crowded.x, crowded.y, player.x, player.y) : 999;
    if (nearGoal && Math.abs(ball.y - GOAL_Y) < 150 && random() < 0.025) {
      const aim = GOAL_Y + (random() - 0.5) * 160;
      kickBall(ball, player.x, player.y, goalX, aim, BALL.shootSpeed * (1 + 0.1 * skills.shot), player);
      ball.owner = null;
      state.lastShotBy = player;
      return;
    }
    if (crowdD < 42 && random() < 0.05) {
      const mate = bestPassTarget(state, player);
      if (mate) {
        kickBall(ball, player.x, player.y, mate.x, mate.y, BALL.passSpeed, player);
        ball.owner = null;
        return;
      }
    }
    const dir = moveToward(player, goalX, GOAL_Y + (player.y - GOAL_Y) * 0.4, speed, dt);
    carryBall(ball, player, dir.x, dir.y);
    return;
  }

  // Chase the ball if I am my team's closest outfielder, else hold formation.
  let closest = null, closestD = Infinity;
  for (const p of state.players) {
    if (p.team !== player.team || p.role === 'keeper') continue;
    const d = dist(p.x, p.y, ball.x, ball.y);
    if (d < closestD) { closestD = d; closest = p; }
  }
  if (closest === player && closestD < 520) {
    moveToward(player, ball.x, ball.y, speed, dt);
    if (ball.owner && ball.owner.team !== player.team) tryTackle(ball, player, random);
    else trapBall(ball, player);
  } else {
    const spot = spotFor(player, index, attackingRight);
    // Push the formation up when our team has the ball.
    const push = ball.owner && ball.owner.team === player.team ? 90 : 0;
    moveToward(player, spot.x + (attackingRight ? push : -push), spot.y, speed * 0.7, dt);
    trapBall(ball, player);
  }
}

/** The teammate best placed to receive a pass: ahead, open, and not offside-simple. */
export function bestPassTarget(state, passer) {
  let best = null, bestScore = -Infinity;
  for (const p of state.players) {
    if (p.team !== passer.team || p === passer || p.role === 'keeper') continue;
    const forward = passer.team === 'home' ? p.x - passer.x : passer.x - p.x;
    if (forward < -40) continue;
    let nearestFoe = Infinity;
    for (const f of state.players) {
      if (f.team === passer.team) continue;
      nearestFoe = Math.min(nearestFoe, dist(f.x, f.y, p.x, p.y));
    }
    const score = forward * 0.6 + nearestFoe;
    if (score > bestScore) { bestScore = score; best = p; }
  }
  return best;
}

/**
 * Autopilot: drives the controlled player (and, when the ball is owned by a teammate,
 * nudges the team) so a match can play itself for screenshots and headless playtests.
 * Chase the ball, dribble upfield, shoot in range, pass when crowded.
 */
export function autopilotControl(state, controlled, skills, random) {
  const ball = state.ball;
  const goalX = PITCH.x + PITCH.w;

  if (ball.owner === controlled) {
    const nearGoal = Math.abs(ball.x - goalX) < 300;
    if (nearGoal && Math.abs(ball.y - GOAL_Y) < 160) {
      return { steer: { x: 0, y: 0 }, shoot: true, pass: false, sprint: false };
    }
    const foe = nearestOpponentBallCarrier(state, 'home');
    if (foe && dist(foe.x, foe.y, controlled.x, controlled.y) < 42 && random() < 0.4) {
      return { steer: { x: 0, y: 0 }, shoot: false, pass: true, sprint: false };
    }
    const dx = goalX - controlled.x, dy = GOAL_Y - controlled.y;
    const d = Math.hypot(dx, dy) || 1;
    return { steer: { x: dx / d, y: dy / d * 0.5 }, shoot: false, pass: false, sprint: Math.abs(ball.x - goalX) > 420 };
  }
  const dx = ball.x - controlled.x, dy = ball.y - controlled.y;
  const d = Math.hypot(dx, dy) || 1;
  return { steer: { x: dx / d, y: dy / d }, shoot: false, pass: false, sprint: d > 200 };
}
