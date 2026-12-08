// Synthesised sound only — no audio files, no network. A tiny WebAudio helper: short
// oscillator blips for kicks and whistles, filtered noise for the crowd cheer. Everything
// is guarded: if audio is unavailable the game plays on silently.
export function createSound() {
  let ctx = null;
  let muted = false;
  let cheerNodes = [];

  function ensure() {
    if (ctx) return ctx;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
    } catch { return null; }
    return ctx;
  }

  function tone(freq, dur, type, gain, slideTo) {
    if (muted) return;
    const ac = ensure();
    if (!ac) return;
    try {
      const osc = ac.createOscillator();
      const g = ac.createGain();
      osc.type = type || 'sine';
      osc.frequency.setValueAtTime(freq, ac.currentTime);
      if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, ac.currentTime + dur);
      g.gain.setValueAtTime(gain || 0.12, ac.currentTime);
      g.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + dur);
      osc.connect(g).connect(ac.destination);
      osc.start();
      osc.stop(ac.currentTime + dur + 0.02);
    } catch { /* sound is decoration */ }
  }

  function cheer(seconds) {
    if (muted) return;
    const ac = ensure();
    if (!ac) return;
    try {
      const len = Math.floor(ac.sampleRate * seconds);
      const buf = ac.createBuffer(1, len, ac.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
      const src = ac.createBufferSource();
      src.buffer = buf;
      const filter = ac.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = 900;
      filter.Q.value = 0.6;
      const g = ac.createGain();
      g.gain.value = 0.25;
      src.connect(filter).connect(g).connect(ac.destination);
      src.start();
      cheerNodes.push(src);
    } catch { /* sound is decoration */ }
  }

  return {
    unlock() { const ac = ensure(); if (ac && ac.state === 'suspended') ac.resume().catch(() => {}); },
    toggleMute() { muted = !muted; return muted; },
    kick() { tone(140, 0.09, 'triangle', 0.16, 70); },
    pass() { tone(320, 0.06, 'sine', 0.1, 240); },
    whistle(long) {
      tone(2350, long ? 0.7 : 0.22, 'square', 0.05);
      tone(2450, long ? 0.7 : 0.22, 'square', 0.04);
    },
    goal() { tone(523, 0.16, 'sine', 0.14); tone(659, 0.16, 'sine', 0.14); tone(784, 0.34, 'sine', 0.16); cheer(2.2); },
    concede() { tone(392, 0.25, 'sawtooth', 0.06, 220); },
    wind() { tone(440, 0.12, 'sine', 0.12, 880); tone(880, 0.2, 'sine', 0.1); },
    click() { tone(660, 0.05, 'sine', 0.08); },
  };
}
