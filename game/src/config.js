// Road to Glory: Rivalry — every tuning number, team and story line in one place.
// The pitch is a fixed 1280x720 logical area; the renderer scales it to the window.
export const FIELD = { width: 1280, height: 720 };

// Pitch rectangle (the green), goals on the left and right ends.
export const PITCH = { x: 96, y: 96, w: 1088, h: 528 };
export const GOAL = { half: 62, depth: 26 }; // goal mouth half-height, goal box depth
export const GOAL_Y = FIELD.height / 2;

export const STEP = 1 / 60;
export const MATCH_SECONDS = 120; // a full match lasts 2:00 of real play
export const HALF_SECONDS = 60;
export const GOLDEN_GOAL_SECONDS = 30;

export const BALL = { radius: 9, friction: 0.985, maxSpeed: 780, shootSpeed: 640, passSpeed: 430 };

export const PLAYER = { radius: 15, baseSpeed: 168, sprintMult: 1.45, staminaMax: 100, staminaDrain: 26, staminaRegen: 9 };

export const TEAMS = {
  home: { name: 'Nusantara Stars', short: 'NUS', color: '#2f7de1', dark: '#1b4f96', kit: '#ffd23e' },
  qf:   { name: 'Pelita Rovers',   short: 'PEL', color: '#e14b4b', dark: '#8f2323', kit: '#ffffff' },
  sf:   { name: 'Harimau United',  short: 'HAR', color: '#e07b2f', dark: '#8f4a12', kit: '#1d1d1d' },
  fin:  { name: 'Rajawali FC',     short: 'RAJ', color: '#7a4fd0', dark: '#4a2a86', kit: '#e8e8e8' },
};

export const HERO = { name: 'Raka Pratama', number: 9, team: 'Nusantara Stars' };
export const RIVAL = {
  name: 'Dimas Anggara', number: 10, team: 'Rajawali FC',
  taunt: '"Raka... kau cuma anak kemarin sore. Final ini milikku."',
  beaten: '"...Kau menang hari ini. Tapi rivalitas ini belum selesai, Raka."',
};

// Career arc: three rounds of the Piala Cakrawala.
export const ROUNDS = [
  { key: 'qf', label: 'PEREMPAT FINAL', opponent: 'qf', prize: 'Menang: lolos ke semifinal' },
  { key: 'sf', label: 'SEMIFINAL', opponent: 'sf', prize: 'Menang: lolos ke FINAL' },
  { key: 'fin', label: 'FINAL', opponent: 'fin', prize: 'Menang: JUARA Piala Cakrawala' },
];

// Story beats shown before each round. The rival arc: Dimas mocks Raka before the
// quarter-final, watches from the stands in the semi, then faces him in the final.
export const STORY = [
  {
    round: 0, title: 'PEREMPAT FINAL', sub: 'Piala Cakrawala — Stadion Gelora Nusantara',
    lines: [
      'Raka Pratama, striker #9 Nusantara Stars, menatap papan skor yang masih kosong.',
      'Di tribun VIP, Dimas Anggara — kapten Rajawali FC — tertawa keras.',
      RIVAL.taunt,
      'Pelita Rovers menunggu di lapangan. Jawab ejekan itu dengan gol.',
    ],
  },
  {
    round: 1, title: 'SEMIFINAL', sub: 'Piala Cakrawala — Stadion Gelora Nusantara',
    lines: [
      'Satu kemenangan lagi menuju final. Harimau United terkenal keras dan tak kenal ampun.',
      'Dari lorong stadion, Dimas Anggara menatap Raka sambil tersenyum sinis.',
      '"Menanglah hari ini... supaya aku bisa mengalahkanmu sendiri di final."',
      'Penonton mulai meneriakkan nama Raka. Jangan kecewakan mereka.',
    ],
  },
  {
    round: 2, title: 'FINAL', sub: 'Piala Cakrawala — Stadion Gelora Nusantara',
    lines: [
      'Inilah dia. Final Piala Cakrawala: Nusantara Stars vs Rajawali FC.',
      'Dimas Anggara berdiri di tengah lapangan, menunjuk Raka dari seberang.',
      '"Tidak ada lagi tempat bersembunyi, Raka. Sembilan puluh menit... eh, dua menit penentuan."',
      'Satu laga. Satu trofi. Satu rival yang harus dikalahkan.',
    ],
  },
];

export const UPGRADES = [
  { key: 'speed', name: 'Kecepatan', desc: '+12% kecepatan lari seluruh tim' },
  { key: 'shot', name: 'Tembakan', desc: '+12% kekuatan & akurasi tembakan' },
  { key: 'stamina', name: 'Stamina', desc: '+25 stamina maks & pulih lebih cepat' },
];

export const CROWD_CHANTS = [
  'NUSANTARA! NUSANTARA!',
  'RA-KA! RA-KA! RA-KA!',
  'GOOOL! GOOOL! GOOOL!',
  'BIRU KUNING JUARA!',
];

export const PALETTE = {
  backdrop: '#0c1420', grassA: '#2f9e4f', grassB: '#2a8f47', line: '#eaf6ec',
  stand: '#1c2733', standSeat: '#31465c', panel: '#101c2b', panelEdge: '#2f7de1',
  text: '#f2f6fa', muted: '#aebfd0', gold: '#ffd23e', red: '#ff5a5a',
  home: '#2f7de1', away: '#e14b4b', ball: '#ffffff',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';
export const BEST_KEY = 'rivalry.best-round';
