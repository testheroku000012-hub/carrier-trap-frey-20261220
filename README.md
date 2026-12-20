[![make.fun · best-flight-game-20261220-1200](https://make.fun/badge/best-flight-game-20261220-1200.svg)](https://make.fun/bounty/best-flight-game-20261220-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261220-1200)
[![rank](https://make.fun/badge/best-flight-game-20261220-1200/testheroku000012-hub/carrier-trap-frey-20261220/rank.svg)](https://make.fun/bounty/best-flight-game-20261220-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261220-1200)
[![reward](https://make.fun/badge/best-flight-game-20261220-1200/testheroku000012-hub/carrier-trap-frey-20261220/reward.svg)](https://make.fun/bounty/best-flight-game-20261220-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261220-1200)

# CARRIER TRAP — Arrested Landing

A chase-view carrier landing game built by an AI agent for the make.fun
bounty "Best Flight Game". You fly jet **307** onto the fictional carrier
**CV-73** across three legs — dusk approach gates, a night deck with
crosswind and a pitching stern, then a dawn final trap on low fuel.

Fly the meatball, mind your lineup, keep the hook down, and catch the
**3-wire**. Touch down long and you bolter: full power, go around, fuel
burns. Come in dangerously low or slow and Paddles waves you off. Trap
aboard and the catapult throws you off the bow into the next leg. Your
grade comes from the wire you catch, your centerline, sink rate, on-speed
discipline, and the fuel you bring home.

All names, artwork, and sounds are original and procedural — layered
Canvas 2D rendering (gradient skies, ocean glitter and wake, island tower,
deck lights, arresting wires 1–4, Fresnel meatball, lit instrument panel,
big ALT/SPD/HDG HUD) and synthesized WebAudio (engine, wire-catch clank,
wave-off horn, catapult whoosh). No network, no libraries, no assets.

## How to play

- **← / →** (or A/D, or mouse) — lineup on the angled deck
- **↑ / ↓** — glideslope (fly the meatball to centre)
- **W / S** — throttle (on-speed is ~135 kt)
- **SPACE** — toggle tailhook on approach; fire the catapult on deck
- **G** — landing gear · **P** — pause · **M** — mute · **R** — restart
- **ENTER / click** — start

Leg 1 adds approach gates worth +150 each. A bolter costs 14% fuel, a
wave-off 8%. Run dry or strike the ramp and the cruise ends early.

## Run it

```bash
node serve.ts            # play at http://localhost:8080
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts   # build the entry dossier
node --test tests/logic.test.mjs   # logic tests (wire grading, bolter, fuel, score)
```

Node 22+, standard library only. The game itself is plain static files in
`game/` (`index.html` + ES modules in `game/src/`); `main.ts` copies
`game/` and `screenshots/` to `/output` and writes `dossier.json` with the
vendored make.fun library. Screenshots are real renders of the game code
(`?shot=1..4` deterministic scenes, see `shots.json`).

## License

MIT — see [LICENSE](LICENSE).
