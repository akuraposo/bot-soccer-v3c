// Ball and player physics: movement, friction, tackles, keeper saves and goal detection.
// Pure numbers in, numbers out — no drawing, no browser. The pitch, goals and players
// live in the state object created by match-core.js.
import { BALL, GOAL, GOAL_Y, PITCH, PLAYER } from './config.js';

export const GOAL_HOME = 1; // home scores in the right-hand goal
export const GOAL_AWAY = 2; // away scores in the left-hand goal

function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }

/** Keep a player inside the pitch (keepers may step into their goal box). */
export function clampToPitch(p) {
  p.x = clamp(p.x, PITCH.x + PLAYER.radius, PITCH.x + PITCH.w - PLAYER.radius);
  p.y = clamp(p.y, PITCH.y + PLAYER.radius, PITCH.y + PITCH.h - PLAYER.radius);
}

/** Move a player by a velocity for dt, with pitch clamping. */
export function movePlayer(p, vx, vy, dt) {
  p.x += vx * dt;
  p.y += vy * dt;
  clampToPitch(p);
}

/** Distance between two points. */
export function dist(ax, ay, bx, by) { return Math.hypot(ax - bx, ay - by); }

/**
 * Advance the ball one step: friction, wall bounces (top/bottom and behind the goals),
 * and goal detection. Returns GOAL_HOME / GOAL_AWAY when the ball crosses a goal line
 * inside the mouth, else 0. The ball stops dead on a goal so the banner can play.
 */
export function stepBall(ball, dt) {
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  ball.vx *= BALL.friction;
  ball.vy *= BALL.friction;
  if (Math.hypot(ball.vx, ball.vy) < 4) { ball.vx = 0; ball.vy = 0; }

  const top = PITCH.y + BALL.radius, bottom = PITCH.y + PITCH.h - BALL.radius;
  if (ball.y < top) { ball.y = top; ball.vy = Math.abs(ball.vy) * 0.6; }
  if (ball.y > bottom) { ball.y = bottom; ball.vy = -Math.abs(ball.vy) * 0.6; }

  const left = PITCH.x, right = PITCH.x + PITCH.w;
  const inMouth = Math.abs(ball.y - GOAL_Y) < GOAL.half;
  if (ball.x - BALL.radius <= left) {
    if (inMouth && ball.vx < 0) { ball.vx = 0; ball.vy = 0; return GOAL_AWAY; }
    ball.x = left + BALL.radius;
    ball.vx = Math.abs(ball.vx) * 0.55;
  }
  if (ball.x + BALL.radius >= right) {
    if (inMouth && ball.vx > 0) { ball.vx = 0; ball.vy = 0; return GOAL_HOME; }
    ball.x = right - BALL.radius;
    ball.vx = -Math.abs(ball.vx) * 0.55;
  }
  return 0;
}

/** Kick the ball from (x, y) toward (tx, ty) at `speed`. `kicker` (optional) marks
 * whose team kicked it, so teammates can trap a firm pass while opponents cannot
 * casually trap a shot; a new kick also resets the keeper's one save attempt. */
export function kickBall(ball, x, y, tx, ty, speed, kicker) {
  const d = Math.hypot(tx - x, ty - y) || 1;
  ball.vx = ((tx - x) / d) * speed;
  ball.vy = ((ty - y) / d) * speed;
  ball.x = x + ((tx - x) / d) * (PLAYER.radius + BALL.radius + 2);
  ball.y = y + ((ty - y) / d) * (PLAYER.radius + BALL.radius + 2);
  if (kicker) ball.kickTeam = kicker.team;
  ball.saveTried = false;
}

/**
 * A player traps a loose ball that touches them: the ball sticks to their feet and
 * they become the owner. A firm pass from a teammate can be trapped, but a fast
 * ball from an opponent (a shot) cannot be casually trapped — it must be saved
 * or scored, so a shot on goal is never swallowed by a defender standing in its path.
 */
export function trapBall(ball, player) {
  if (ball.owner) return false;
  const limit = ball.kickTeam === player.team ? 500 : 380;
  if (Math.hypot(ball.vx, ball.vy) > limit) return false;
  // Keepers cover more ground around the goal line than outfielders.
  const reach = player.role === 'keeper' ? PLAYER.radius + BALL.radius + 22 : PLAYER.radius + BALL.radius + 4;
  if (dist(ball.x, ball.y, player.x, player.y) > reach) return false;
  ball.owner = player;
  ball.vx = 0; ball.vy = 0;
  return true;
}

/** The ball follows its owner, a step ahead in the direction they move. */
export function carryBall(ball, owner, mx, my) {
  const len = Math.hypot(mx, my) || 1;
  ball.x = owner.x + (mx / len) * (PLAYER.radius + BALL.radius + 2);
  ball.y = owner.y + (my / len) * (PLAYER.radius + BALL.radius + 2);
  if (mx === 0 && my === 0) { ball.x = owner.x; ball.y = owner.y + PLAYER.radius + BALL.radius + 2; }
}

/**
 * A defender within tackling range wins a loose-or-owned ball: the ball pops loose
 * toward the tackler's own half. Tackles have a cooldown, so a dribbler who beats
 * one defender gets a real run at goal instead of being swarmed every step.
 * Returns true on a successful tackle.
 */
export function tryTackle(ball, defender, random) {
  const owner = ball.owner;
  if (!owner || owner.team === defender.team) return false;
  if (defender.tackleCd > 0) return false;
  if (dist(defender.x, defender.y, owner.x, owner.y) > PLAYER.radius * 2 + 6) return false;
  defender.tackleCd = 1.4;
  if (random() > 0.3) return false; // a mistimed tackle: nothing happens
  ball.owner = null;
  const dir = defender.team === 'home' ? 1 : -1;
  ball.vx = dir * (60 + random() * 80);
  ball.vy = (random() - 0.5) * 300;
  ball.x = defender.x + dir * (PLAYER.radius + BALL.radius + 2);
  ball.y = defender.y;
  return true;
}

/**
 * The keeper dives at a fast ball heading for their goal: if the keeper is close to
 * the ball's line, the shot is parried away. One attempt per shot — the keeper does
 * not get a fresh dice roll every frame while the ball flies at them.
 * Returns true when a save happened.
 */
export function keeperSave(ball, keeper, random) {
  if (ball.owner) return false;
  if (ball.saveTried) return false;
  const speed = Math.hypot(ball.vx, ball.vy);
  if (speed < 260) return false;
  const goalX = keeper.team === 'home' ? PITCH.x : PITCH.x + PITCH.w;
  const towards = keeper.team === 'home' ? ball.vx < 0 : ball.vx > 0;
  if (!towards) return false;
  if (Math.abs(ball.x - goalX) > 150) return false;
  if (Math.abs(ball.y - keeper.y) > 55) return false;
  ball.saveTried = true;
  if (random() > 0.72) return false; // the shot beats the keeper
  ball.vx = -ball.vx * 0.45;
  ball.vy = (random() - 0.5) * 420;
  ball.owner = null;
  return true;
}
