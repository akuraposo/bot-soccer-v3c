// The crowd: a meter of noise, chants and the wave. The crowd is a character in this
// game — it roars when Raka scores, groans when the rival does, and the wave rolls
// around the stands after every home goal.
import { CROWD_CHANTS } from './config.js';

const STAND_ROWS = 3;
const DOTS_PER_ROW = 46;

export function createCrowd(random) {
  // One dot per seat: fixed seat, a jump phase, and a wave offset that travels.
  const dots = [];
  for (let row = 0; row < STAND_ROWS; row += 1) {
    for (let i = 0; i < DOTS_PER_ROW; i += 1) {
      dots.push({ row, i, phase: random() * Math.PI * 2, hue: random() });
    }
  }
  const state = {
    meter: 52, // 0..100 — the crowd's mood
    wave: -1, // wave position travelling around the stands, -1 = off
    waveTimer: 0,
    chant: CROWD_CHANTS[0],
    chantTimer: 0,
    roar: 0, // seconds of loud cheering left
    dots,
  };

  function goalHome() {
    state.meter = Math.min(100, state.meter + 26);
    state.wave = 0;
    state.waveTimer = 0;
    state.roar = 2.4;
    state.chant = CROWD_CHANTS[2];
    state.chantTimer = 4;
  }
  function goalAway() {
    state.meter = Math.max(8, state.meter - 20);
    state.roar = 0;
    state.chant = 'Huuuu...';
    state.chantTimer = 3;
  }
  function chance() {
    state.meter = Math.min(100, state.meter + 4);
    state.roar = Math.max(state.roar, 0.7);
  }
  function save() {
    state.meter = Math.min(100, state.meter + 6);
    state.roar = Math.max(state.roar, 1.0);
    state.chant = 'KI-PER! KI-PER!';
    state.chantTimer = 2.5;
  }

  function step(dt, clock) {
    if (state.roar > 0) state.roar -= dt;
    if (state.chantTimer > 0) {
      state.chantTimer -= dt;
      if (state.chantTimer <= 0) state.chant = CROWD_CHANTS[Math.floor(clock / 18) % 2 === 0 ? 0 : 1];
    }
    if (state.wave >= 0) {
      state.waveTimer += dt;
      state.wave = state.waveTimer * 34; // seats per second
      if (state.wave > DOTS_PER_ROW * 2 + STAND_ROWS * 8) state.wave = -1;
    }
    // The meter drifts back toward a calm 50 when nothing happens.
    state.meter += (50 - state.meter) * 0.01 * dt;
  }

  /** How high a seat dot jumps right now: wave + roar + its own idle bounce. */
  function dotLift(dot, time) {
    const wavePos = dot.row * 8 + dot.i;
    const waveLift = state.wave >= 0 ? Math.max(0, 10 - Math.abs(wavePos - state.wave)) * 1.6 : 0;
    const roarLift = state.roar > 0 ? 5 + Math.sin(time * 14 + dot.phase) * 3 : 0;
    const idle = Math.sin(time * 2 + dot.phase) * 1.2;
    return waveLift + roarLift + idle;
  }

  return { state, goalHome, goalAway, chance, save, step, dotLift };
}
