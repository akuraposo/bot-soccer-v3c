# Road to Glory: Rivalry

[![make.fun · best-soccer-game-20261207-1600](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/akuraposo/bot-soccer-v3c/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/akuraposo/bot-soccer-v3c/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)

A complete 5v5 soccer game that plays offline in a desktop browser from its own
files — no network request, no library, keyboard and mouse. Built for the
[best soccer game bounty](https://make.fun/bounty/best-soccer-game-20261207-1600).

## The game

**Road to Glory: Rivalry** — bawa Raka Pratama (#9, Nusantara Stars) menjuarai
Piala Cakrawala dalam mode karier 3 laga: perempat final vs Pelita Rovers,
semifinal vs Harimau United, final vs Rajawali FC.

- **Story arc rival** — kapten lawan Dimas Anggara (#10) mengejek Raka sebelum
  laga, mengintai dari tribun di semifinal, lalu berhadapan langsung di final,
  dengan dialog cerita sebelum tiap laga dan balasan setelah kalah.
- **Reaksi penonton yang terlihat** — crowd meter, chant tribun, dan gelombang
  penonton (the wave) yang bergulir tiap kali Raka mencetak gol.
- **Skill-point upgrade** — menang = +3 skill point; pilih Kecepatan, Tembakan,
  atau Stamina di antara laga.
- **Second Wind** — upgrade mid-match sekali per laga: tekan E di babak kedua
  untuk memulihkan stamina seluruh tim.
- **Golden goal** — seri di 2:00 masuk golden goal 30 detik; masih seri, laga
  diulang. Kalah = turnamen berakhir.
- Pertandingan 5v5 dengan kiper, stamina/sprint, umpan, tembakan, tekel, dan
  penyelamatan; skor, jam, dan babak tampil di scoreboard. Suara sintetis
  WebAudio (peluit, tendangan, sorakan) — tanpa file audio.

## Controls

| Key | Action |
|---|---|
| WASD / panah | Gerak |
| Shift | Sprint (pakai stamina) |
| X | Umpan |
| Spasi / C | Tembak |
| E | Second Wind (sekali per laga, babak 2) |
| 1 / 2 / 3 | Pilih upgrade antar laga |
| P / Esc | Jeda |

## Play

Serve the folder and open it, or just open `game/index.html` in a desktop
browser (ES modules need `http(s)://` or `file://` with module support; the
simplest is the included server):

```sh
node serve.ts
# open http://localhost:8080
```

## Files

- `game/src/config.js` — tuning, teams, story and rival dialogue
- `game/src/match-core.js` — match state, clock, goals, golden goal
- `game/src/match-physics.js` — ball, tackles, keeper saves, goal detection
- `game/src/match-ai.js` — team AI and the autopilot
- `game/src/match-render.js` — pitch, crowd, players, HUD, screens
- `game/src/crowd.js` — crowd meter, chants and the wave
- `game/src/career.js` — career rounds, skill points, upgrades
- `game/src/input.js`, `game/src/sound.js`, `game/src/random.js`, `game/src/shots.js`
- `main.ts` — builds `/output/dossier.json` from `game/` and `screenshots/`

## License

MIT — see [LICENSE](LICENSE).
