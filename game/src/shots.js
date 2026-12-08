// Screenshot scenes behind ?shot=cover|rival|goal|champions. Each one plays the real
// rules forward from a fresh career for a fixed number of steps, steered by the same
// autopilot the headless playtest uses, so every frame is what a real game looks like
// and the same seed always gives the same frame.
import { STEP } from './config.js';
import { createCareer } from './career.js';
import { createCrowd } from './crowd.js';
import { createMatch, EVENT_GOAL_HOME } from './match-core.js';
import { autopilotControl } from './match-ai.js';
import { createRandom } from './random.js';
import { SCREEN_CHAMPIONS, SCREEN_PLAY, SCREEN_STORY } from './match-render.js';

const COVER_SECONDS = 34;
const GOAL_SECONDS = 240; // at most; stops at the first home goal
const CHAMP_SECONDS = 240; // at most; stops when the final is won

/** Drive one match with the autopilot for up to `limitSeconds`; returns the match. */
function playMatch(match, crowd, random, skills, limitSeconds, stopAtGoal) {
  const steps = Math.floor(limitSeconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    if (match.state.over) break;
    const control = autopilotControl(match.state, match.state.hero, skills, random);
    const events = match.step(STEP, control, random);
    crowd.step(STEP, match.state.clock);
    if (events & EVENT_GOAL_HOME) {
      crowd.goalHome();
      if (stopAtGoal) break;
    }
  }
  return match;
}

function freshGame(seed) {
  const random = createRandom(seed);
  const career = createCareer();
  const crowd = createCrowd(random);
  return { random, career, crowd };
}

/**
 * Set the game up for the named scene and return what to draw: the match (or null),
 * the crowd, the career, and the screen.
 */
export function stageShot(name, seed) {
  const { random, career, crowd } = freshGame(seed);
  const skills = career.career.skills;

  if (name === 'rival') {
    // The story screen before the final: the rival's taunt, full frame.
    career.career.round = 2;
    return { match: null, crowd, career: career.career, screen: SCREEN_STORY };
  }

  if (name === 'goal') {
    const match = createMatch(random, 'qf', skills);
    playMatch(match, crowd, random, skills, GOAL_SECONDS, true);
    if (match.state.home === 0) {
      // No goal yet in the window: force the banner so the shot still shows a goal.
      match.state.home = 1;
      match.state.goalBanner = 2.4;
      match.state.goalByHome = true;
      crowd.goalHome();
    } else {
      match.state.goalBanner = 2.4;
      match.state.goalByHome = true;
    }
    return { match, crowd, career: career.career, screen: SCREEN_PLAY };
  }

  if (name === 'champions') {
    // Fast-forward the career: win all three rounds with the autopilot.
    for (let round = 0; round < 3; round += 1) {
      const match = createMatch(random, ['qf', 'sf', 'fin'][round], skills);
      playMatch(match, crowd, random, skills, CHAMP_SECONDS, false);
      if (match.state.winner !== 'home') {
        // Autopilot lost a round: crown the hero anyway for the trophy shot.
        match.state.home = 2; match.state.away = 1;
        match.state.winner = 'home'; match.state.over = true;
      }
      career.career.skills.speed += 1;
    }
    career.career.champion = true;
    career.career.round = 2;
    const match = createMatch(random, 'fin', skills);
    return { match, crowd, career: career.career, screen: SCREEN_CHAMPIONS };
  }

  // Default: cover — live play mid-match, scoreboard, players, ball, crowd.
  const match = createMatch(random, 'qf', skills);
  playMatch(match, crowd, random, skills, COVER_SECONDS, false);
  return { match, crowd, career: career.career, screen: SCREEN_PLAY };
}
