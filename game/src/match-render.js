// Drawing only: the pitch, the stands and crowd, the players, the ball, the HUD and
// every screen. The 1280x720 playfield is scaled to fit the window, the margin filled
// with the backdrop colour. No rules live here — only pixels.
import { FIELD, FONT, GOAL, GOAL_Y, PALETTE, PITCH, PLAYER, RIVAL, ROUNDS, STORY, TEAMS, UPGRADES } from './config.js';
import { clockText } from './match-core.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_STORY = 'story';
export const SCREEN_UPGRADE = 'upgrade';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_FULLTIME = 'fulltime';
export const SCREEN_CHAMPIONS = 'champions';

const CROWD_TOP = 8, CROWD_BOTTOM = 664;

function shade(hex, f) {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.min(255, Math.round(((n >> 16) & 255) * f));
  const g = Math.min(255, Math.round(((n >> 8) & 255) * f));
  const b = Math.min(255, Math.round((n & 255) * f));
  return `rgb(${r},${g},${b})`;
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  const fonts = new Map();
  let time = 0;

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    canvas.width = Math.round(window.innerWidth * ratio);
    canvas.height = Math.round(window.innerHeight * ratio);
    view.scale = Math.min(canvas.width / FIELD.width, canvas.height / FIELD.height);
    view.x = (canvas.width - FIELD.width * view.scale) / 2;
    view.y = (canvas.height - FIELD.height * view.scale) / 2;
  }

  function text(value, x, y, size, color, align, weight) {
    const key = size + (weight || '');
    if (!fonts.has(key)) fonts.set(key, `${weight ? weight + ' ' : ''}${size}px ${FONT}`);
    ctx.font = fonts.get(key);
    ctx.fillStyle = color;
    ctx.textAlign = align || 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillText(value, x, y);
  }

  function panel(x, y, w, h, edge) {
    ctx.fillStyle = PALETTE.panel;
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = edge || PALETTE.panelEdge;
    ctx.lineWidth = 3;
    ctx.strokeRect(x + 1.5, y + 1.5, w - 3, h - 3);
  }

  function drawStands(crowd) {
    ctx.fillStyle = PALETTE.stand;
    ctx.fillRect(0, 0, FIELD.width, PITCH.y - 8);
    ctx.fillRect(0, PITCH.y + PITCH.h + 8, FIELD.width, FIELD.height - PITCH.y - PITCH.h - 8);
    const rows = [CROWD_TOP + 14, CROWD_TOP + 40, CROWD_TOP + 66, CROWD_BOTTOM - 66, CROWD_BOTTOM - 40, CROWD_BOTTOM - 14];
    for (const dot of crowd.state.dots) {
      const top = dot.row < 3;
      const rowY = top ? rows[dot.row] : rows[3 + dot.row];
      const x = 24 + (dot.i + 0.5) * ((FIELD.width - 48) / 46);
      const lift = crowd.dotLift(dot, time);
      ctx.fillStyle = dot.hue < 0.45 ? '#d8e4f0' : dot.hue < 0.7 ? '#e8b64c' : dot.hue < 0.85 ? '#7fb3e8' : '#e87f7f';
      ctx.beginPath();
      ctx.arc(x, rowY - lift, 5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawPitch() {
    for (let s = 0; s < 8; s += 1) {
      ctx.fillStyle = s % 2 === 0 ? PALETTE.grassA : PALETTE.grassB;
      ctx.fillRect(PITCH.x + (s * PITCH.w) / 8, PITCH.y, PITCH.w / 8, PITCH.h);
    }
    ctx.strokeStyle = PALETTE.line;
    ctx.lineWidth = 3;
    ctx.strokeRect(PITCH.x, PITCH.y, PITCH.w, PITCH.h);
    ctx.beginPath();
    ctx.moveTo(FIELD.width / 2, PITCH.y);
    ctx.lineTo(FIELD.width / 2, PITCH.y + PITCH.h);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(FIELD.width / 2, GOAL_Y, 72, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(FIELD.width / 2, GOAL_Y, 5, 0, Math.PI * 2);
    ctx.fillStyle = PALETTE.line;
    ctx.fill();
    // Penalty boxes and goals.
    ctx.strokeRect(PITCH.x, GOAL_Y - 120, 130, 240);
    ctx.strokeRect(PITCH.x + PITCH.w - 130, GOAL_Y - 120, 130, 240);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(PITCH.x - GOAL.depth, GOAL_Y - GOAL.half, GOAL.depth, GOAL.half * 2);
    ctx.fillRect(PITCH.x + PITCH.w, GOAL_Y - GOAL.half, GOAL.depth, GOAL.half * 2);
    ctx.strokeStyle = '#c8ccd2';
    ctx.strokeRect(PITCH.x - GOAL.depth, GOAL_Y - GOAL.half, GOAL.depth, GOAL.half * 2);
    ctx.strokeRect(PITCH.x + PITCH.w, GOAL_Y - GOAL.half, GOAL.depth, GOAL.half * 2);
  }

  function drawPlayer(p, isHero, teamDef) {
    const tired = p.stamina < 25;
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.beginPath();
    ctx.ellipse(p.x, p.y + PLAYER.radius - 2, PLAYER.radius, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = teamDef.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, PLAYER.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = teamDef.kit;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(p.x, p.y, PLAYER.radius - 1.5, 0, Math.PI * 2);
    ctx.stroke();
    if (isHero) {
      ctx.strokeStyle = PALETTE.gold;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(p.x, p.y, PLAYER.radius + 5, 0, Math.PI * 2);
      ctx.stroke();
    }
    text(String(p.number), p.x, p.y + 5, 14, '#ffffff', 'center', '700');
    if (tired) text('~', p.x, p.y - PLAYER.radius - 4, 16, PALETTE.gold, 'center', '700');
  }

  function drawBall(ball) {
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath();
    ctx.ellipse(ball.x, ball.y + 7, 8, 3.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PALETTE.ball;
    ctx.beginPath();
    ctx.arc(ball.x, ball.y, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#222';
    ctx.beginPath();
    ctx.arc(ball.x - 2, ball.y - 1, 3, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawHud(match, crowd) {
    const s = match.state;
    panel(340, 12, 600, 58, PALETTE.panelEdge);
    text(`NUS  ${s.home} - ${s.away}  ${s.awayShort}`, 640, 40, 26, PALETTE.text, 'center', '800');
    text(clockText(s) + (s.half === 2 && !s.goldenGoal ? '  •  BABAK 2' : s.goldenGoal ? '  •  GOLDEN GOAL' : '  •  BABAK 1'), 640, 62, 14, PALETTE.muted, 'center');
    // Crowd meter (top left) and stamina (bottom left).
    panel(12, 12, 210, 52, '#31465c');
    text('PENONTON', 24, 32, 13, PALETTE.muted, 'left', '700');
    ctx.fillStyle = '#31465c';
    ctx.fillRect(24, 38, 186, 12);
    ctx.fillStyle = crowd.state.meter > 70 ? PALETTE.gold : '#7fb3e8';
    ctx.fillRect(24, 38, 186 * (crowd.state.meter / 100), 12);
    text(`${Math.round(crowd.state.meter)}%  ${crowd.state.chant}`, 24, 84, 15, PALETTE.gold, 'left', '700');
    panel(12, 656, 300, 52, '#31465c');
    text(`STAMINA RAKA  ${Math.round(s.hero.stamina)}`, 24, 676, 13, PALETTE.muted, 'left', '700');
    ctx.fillStyle = '#31465c';
    ctx.fillRect(24, 682, 276, 12);
    ctx.fillStyle = s.hero.stamina > 50 ? '#58d68d' : s.hero.stamina > 25 ? PALETTE.gold : '#ff5a5a';
    ctx.fillRect(24, 682, 276 * (s.hero.stamina / 100), 12);
    if (!s.windUsed && s.clock >= s.windAvailableAt) {
      text('SECOND WIND siap! Tekan E — pulihkan stamina tim', 640, 700, 17, PALETTE.gold, 'center', '700');
    } else if (s.windFlash > 0) {
      text('SECOND WIND! Stamina tim pulih!', 640, 700, 17, '#58d68d', 'center', '800');
    }
    // Goal banner.
    if (s.goalBanner > 0) {
      const big = s.goalByHome;
      ctx.fillStyle = big ? 'rgba(255,210,62,0.92)' : 'rgba(255,90,90,0.92)';
      ctx.fillRect(440, 300, 400, 96);
      text(big ? 'GOOOL!' : 'GOL LAWAN', 640, 348, 52, big ? '#1a1a1a' : '#ffffff', 'center', '900');
      text(big ? 'Raka Pratama! Penonton meledak!' : `${s.awayName} memperkecil ketertinggalan`, 640, 380, 18, big ? '#1a1a1a' : '#ffffff', 'center', '700');
    }
    // Controls hint.
    text('WASD/←↑↓→ gerak • Shift sprint • X umpan • Spasi/C tembak • E Second Wind • P jeda', 640, 716, 13, PALETTE.muted, 'center');
  }

  function drawPanelScreen(title, lines, prompt, accent) {
    panel(240, 150, 800, 420, accent || PALETTE.panelEdge);
    text(title, 640, 220, 44, PALETTE.text, 'center', '900');
    let y = 280;
    for (const line of lines) {
      text(line, 640, y, 20, PALETTE.muted, 'center');
      y += 34;
    }
    text(prompt, 640, 520, 22, PALETTE.gold, 'center', '700');
  }

  function drawStory(roundIndex, career) {
    const story = STORY[roundIndex];
    const lines = [...story.lines];
    lines.push('');
    lines.push(`Laga ${roundIndex + 1} dari 3  •  ${ROUNDS[roundIndex].prize}`);
    lines.push(`Skill: Kecepatan ${career.skills.speed} • Tembakan ${career.skills.shot} • Stamina ${career.skills.stamina}`);
    drawPanelScreen(story.title, lines, 'Tekan Spasi / klik untuk kick-off', '#7a4fd0');
    text(story.sub, 640, 250, 18, PALETTE.gold, 'center', '700');
  }

  function drawUpgrade(career) {
    const lines = [
      `Menang ${career.lastResult || ''}! +3 skill point untuk Raka & tim.`,
      'Pilih SATU upgrade (tekan 1, 2, atau 3):',
      '',
      `1 — ${UPGRADES[0].name}: ${UPGRADES[0].desc}`,
      `2 — ${UPGRADES[1].name}: ${UPGRADES[1].desc}`,
      `3 — ${UPGRADES[2].name}: ${UPGRADES[2].desc}`,
    ];
    drawPanelScreen('LEVEL UP!', lines, 'Tekan 1 / 2 / 3 untuk memilih upgrade', PALETTE.gold);
  }

  function drawFulltime(match, career) {
    const s = match.state;
    const lines = [];
    if (s.winner === 'home') {
      lines.push(`${TEAMS.home.name} ${s.home} - ${s.away} ${s.awayName}`);
      lines.push(s.goldenGoal ? 'GOLDEN GOAL! Raka jadi pahlawan!' : 'Kemenangan! Lolos ke ronde berikut.');
      lines.push(`Tembakan ${s.shots.home} • Penyelamatan kiper ${s.saves}`);
    } else if (s.winner === 'away') {
      lines.push(`${TEAMS.home.name} ${s.home} - ${s.away} ${s.awayName}`);
      lines.push('Kalah. Perjalanan Raka berakhir di sini.');
      lines.push(RIVAL.beaten);
    } else {
      lines.push(`${TEAMS.home.name} ${s.home} - ${s.away} ${s.awayName}`);
      lines.push('Seri! Main ulang pertandingan ini.');
    }
    drawPanelScreen('FULL-TIME', lines, s.winner === 'home' ? 'Tekan Spasi untuk lanjut' : s.winner === 'draw' ? 'Tekan Spasi untuk main ulang' : 'Tekan Spasi untuk kembali ke judul', s.winner === 'home' ? '#58d68d' : '#ff5a5a');
  }

  function drawChampions(career) {
    const lines = [
      'Nusantara Stars JUARA Piala Cakrawala!',
      'Raka Pratama mengangkat trofi di tengah sorakan penonton.',
      RIVAL.beaten,
      `Skill akhir — Kecepatan ${career.skills.speed} • Tembakan ${career.skills.shot} • Stamina ${career.skills.stamina}`,
    ];
    panel(240, 130, 800, 460, PALETTE.gold);
    text('🏆  JUARA!  🏆', 640, 210, 52, PALETTE.gold, 'center', '900');
    let y = 280;
    for (const line of lines) { text(line, 640, y, 20, PALETTE.muted, 'center'); y += 34; }
    text('Tekan Spasi untuk main lagi dari awal', 640, 530, 22, PALETTE.gold, 'center', '700');
  }

  function drawTitle(career) {
    text('ROAD TO GLORY', 640, 210, 76, PALETTE.text, 'center', '900');
    text('R I V A L R Y', 640, 262, 34, PALETTE.gold, 'center', '800');
    text('Mode karier 3 laga • Rival: Dimas Anggara (#10, Rajawali FC) • Golden goal • Second Wind', 640, 300, 18, PALETTE.muted, 'center');
    text('Bawa Raka Pratama (#9) menjuarai Piala Cakrawala. Menang = +3 skill point.', 640, 330, 18, PALETTE.muted, 'center');
    text('WASD gerak • Shift sprint • X umpan • Spasi tembak • E Second Wind', 640, 372, 17, PALETTE.text, 'center', '700');
    text('Tekan Spasi / klik untuk mulai', 640, 430, 24, PALETTE.gold, 'center', '700');
    if (career.bestRound > 0) text(`Rekor: mencapai ronde ${career.bestRound} dari 3`, 640, 470, 16, PALETTE.muted, 'center');
  }

  /** Paint one frame. `screen` selects the overlay; the pitch is always underneath. */
  function draw(match, crowd, screen, career, dt) {
    time += dt || 0.016;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = PALETTE.backdrop;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    drawStands(crowd);
    drawPitch();
    if (match) {
      const s = match.state;
      const awayDef = TEAMS[s.opponentKey];
      for (const p of s.players) drawPlayer(p, p === s.hero, p.team === 'home' ? TEAMS.home : awayDef);
      drawBall(s.ball);
      if (screen === SCREEN_PLAY || screen === SCREEN_PAUSED) drawHud(match, crowd);
      if (screen === SCREEN_PAUSED) drawPanelScreen('JEDA', ['Pertandingan dijeda.', 'P / Esc untuk lanjut.'], 'Tekan P untuk melanjutkan');
    }
    if (screen === SCREEN_TITLE) drawTitle(career);
    else if (screen === SCREEN_STORY) drawStory(career.round, career);
    else if (screen === SCREEN_UPGRADE) drawUpgrade(career);
    else if (screen === SCREEN_FULLTIME) drawFulltime(match, career);
    else if (screen === SCREEN_CHAMPIONS) drawChampions(career);
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw };
}
