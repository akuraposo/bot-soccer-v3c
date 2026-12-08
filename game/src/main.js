// Boot and the one loop: input is read every frame, the match advances in fixed 1/60 s
// steps, and the renderer paints what is there. The game moves between screens:
// title → story → play → (upgrade → story → play) → full-time → champions.
// ?seed=N fixes the match. ?shot=cover|rival|goal|champions (with &seed=N) stages that
// scene instead of running the loop, paints it twice and sets window.__shotReady.
import { STEP } from './config.js';
import { createRandom } from './random.js';
import { createCareer } from './career.js';
import { createCrowd } from './crowd.js';
import { createMatch, EVENT_FULL_TIME, EVENT_GOAL_AWAY, EVENT_GOAL_HOME, EVENT_GOLDEN_GOAL, EVENT_HALF } from './match-core.js';
import { autopilotControl } from './match-ai.js';
import { ACTION_CONFIRM, ACTION_PAUSE, ACTION_PASS, ACTION_SHOOT, ACTION_UPGRADE_1, ACTION_UPGRADE_2, ACTION_UPGRADE_3, ACTION_WIND, createInput } from './input.js';
import { createSound } from './sound.js';
import { createRenderer, SCREEN_CHAMPIONS, SCREEN_FULLTIME, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_STORY, SCREEN_TITLE, SCREEN_UPGRADE } from './match-render.js';
import { stageShot } from './shots.js';

const MAX_FRAME = 0.25;
const AUTOPLAY_PARAM = 'autoplay';

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);
const autoplay = params.get(AUTOPLAY_PARAM) === '1';

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const random = createRandom(seed);
const careerApi = createCareer();
const career = careerApi.career;
const crowd = createCrowd(random);
const sound = createSound();
const renderer = createRenderer(canvas);

let match = null;
let screen = SCREEN_TITLE;

function announce(message) { status.textContent = message; }

function startMatch() {
  match = createMatch(random, careerApi.opponentKey(), career.skills);
  screen = SCREEN_PLAY;
  sound.unlock();
  sound.whistle(false);
  announce(`Kick-off. ${match.state.awayName}. Menangkan laga ini.`);
}

function runShot(name) {
  const scene = stageShot(name, seed);
  match = scene.match;
  // The staged scene carries its own crowd (its meter, chant and wave are part of
  // the scene); draw that one, not the fresh crowd from boot.
  const sceneCrowd = scene.crowd;
  let painted = 0;
  function paint() {
    renderer.draw(match, sceneCrowd, scene.screen, scene.career, 1 / 60);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let accumulator = 0;
  let last = performance.now();

  function toStory() {
    screen = SCREEN_STORY;
    announce(`Ronde ${career.round + 1}. Tekan Spasi untuk kick-off.`);
  }

  function toFulltime() {
    screen = SCREEN_FULLTIME;
    const outcome = careerApi.applyResult(match);
    if (outcome === 'champion') {
      screen = SCREEN_CHAMPIONS;
      sound.goal();
      announce('JUARA! Nusantara Stars menjuarai Piala Cakrawala!');
    } else if (outcome === 'upgrade') {
      announce(`Menang! +3 skill point. Pilih upgrade.`);
    } else if (outcome === 'replay') {
      announce('Seri. Main ulang pertandingan ini.');
    } else {
      sound.concede();
      announce('Kalah. Perjalanan berakhir di sini.');
    }
    window.__fulltime = true;
    window.__result = match.state.winner;
  }

  // Actions are taken once per frame and shared: screen changes consume confirm /
  // pause / upgrade keys, play consumes pass / shoot / wind keys. Taking them twice
  // would swallow a press between the two calls.
  function handleActions(actions) {
    if (actions & ACTION_PAUSE) {
      if (screen === SCREEN_PLAY) { screen = SCREEN_PAUSED; announce('Jeda.'); }
      else if (screen === SCREEN_PAUSED) { screen = SCREEN_PLAY; announce('Lanjut.'); }
      return;
    }
    if (screen === SCREEN_TITLE && (actions & ACTION_CONFIRM)) { careerApi.reset(); toStory(); sound.click(); return; }
    if (screen === SCREEN_STORY && (actions & ACTION_CONFIRM)) { startMatch(); return; }
    if (screen === SCREEN_UPGRADE) {
      if (actions & ACTION_UPGRADE_1) { careerApi.applyUpgrade('speed'); sound.click(); toStory(); }
      else if (actions & ACTION_UPGRADE_2) { careerApi.applyUpgrade('shot'); sound.click(); toStory(); }
      else if (actions & ACTION_UPGRADE_3) { careerApi.applyUpgrade('stamina'); sound.click(); toStory(); }
      return;
    }
    if (screen === SCREEN_FULLTIME && (actions & ACTION_CONFIRM)) {
      const outcome = match.state.winner;
      if (outcome === 'home') { screen = SCREEN_UPGRADE; announce('Pilih upgrade.'); }
      else if (outcome === 'draw') { startMatch(); }
      else { careerApi.reset(); screen = SCREEN_TITLE; }
      return;
    }
    if (screen === SCREEN_CHAMPIONS && (actions & ACTION_CONFIRM)) {
      careerApi.reset();
      screen = SCREEN_TITLE;
      announce('Road to Glory: Rivalry. Tekan Spasi untuk mulai.');
    }
  }

  function step(actions) {
    if (screen !== SCREEN_PLAY || !match) return;
    const auto = autoplay ? autopilotControl(match.state, match.state.hero, career.skills, random) : null;
    const steer = auto ? auto.steer : input.steer();
    const control = {
      steer,
      sprint: auto ? auto.sprint : input.sprinting(),
      pass: auto ? auto.pass : Boolean(actions & ACTION_PASS),
      shoot: auto ? auto.shoot : Boolean(actions & ACTION_SHOOT),
      wind: auto ? false : Boolean(actions & ACTION_WIND),
    };
    if (!autoplay && (actions & ACTION_WIND) && match.state.windUsed === false && match.state.clock >= match.state.windAvailableAt) sound.wind();
    const events = match.step(STEP, control, random);
    crowd.step(STEP, match.state.clock);
    if (events & EVENT_GOAL_HOME) { crowd.goalHome(); sound.goal(); announce(`GOOOL! Raka mencetak gol! ${match.state.home}-${match.state.away}.`); }
    if (events & EVENT_GOAL_AWAY) { crowd.goalAway(); sound.concede(); announce(`Gol lawan. ${match.state.home}-${match.state.away}.`); }
    if (events & EVENT_HALF) { announce('Babak kedua dimulai. Second Wind siap — tekan E.'); }
    if (events & (EVENT_FULL_TIME | EVENT_GOLDEN_GOAL)) { sound.whistle(true); toFulltime(); }
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    const actions = input.takeActions();
    handleActions(actions);
    if (screen === SCREEN_PLAY) {
      while (accumulator >= STEP && screen === SCREEN_PLAY) {
        step(actions);
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(match, crowd, screen, career, 1 / 60);
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) { screen = SCREEN_PAUSED; announce('Jeda.'); }
  });

  announce('Road to Glory: Rivalry. Tekan Spasi untuk mulai.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
