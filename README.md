# Ridge Runner

[![make.fun](https://make.fun/badge/best-flight-game-20261126-0057.svg)](https://make.fun/bounty/best-flight-game-20261126-0057)
[![rank](https://make.fun/badge/best-flight-game-20261126-0057/Rieee-delrey/flight-game-20261126/rank.svg)](https://make.fun/bounty/best-flight-game-20261126-0057)
[![reward](https://make.fun/badge/best-flight-game-20261126-0057/Rieee-delrey/flight-game-20261126/reward.svg)](https://make.fun/bounty/best-flight-game-20261126-0057)

A dusk flight down the valley: take off from the strip, thread the gold
rings over a river valley of fields, lake and mountains, mind the fuel,
and land on the far strip for the bonus. Three missions — Ring Run,
Valley Dash against the clock, and Bush Pilot on half a tank — one
aircraft, one valley, no two sorties quite the same.

## Play

Open `game/index.html` in a desktop browser (or `node serve.ts` and visit
http://localhost:8080). No network, no build step, no assets to download:
every sound is synthesised with WebAudio.

- **W / S** — throttle up / down
- **Arrow keys** — steer, climb, descend
- **Mouse** — steer toward the pointer; **wheel** sets the throttle
- **Space** — airbrake
- **1 / 2 / 3** — pick a mission on the title screen
- **P** — pause, **M** — mute

Fly through the centre of a ring for a bonus. Clip one and the airframe
takes damage. Run dry and she becomes a glider; stall her and she drops.
Land gentle, slow and straight on a strip to bank the landing bonus.

## Layout

- `game/src/config.js` — tuning numbers, missions and palette
- `game/src/course.js` — the valley: rings, river, fields, lake, runways
- `game/src/flight.js` — the flight model and the sortie rules
- `game/src/input.js` — keyboard and mouse
- `game/src/audio.js` — synthesised engine, wind and chimes
- `game/src/render.js` — the chase view: sky, ridges, ground, rings, plane
- `game/src/hud.js` — instruments, title cards and end-of-sortie panel
- `game/src/shots.js` — staged screenshot scenes, flown by autopilot
- `game/src/main.js` — boot and the fixed-step loop
- `main.ts` — hands the game in (copies `game/` and `screenshots/`,
  writes `dossier.json` with the vendored make.fun library)

An entry for the [best flight game bounty](https://make.fun/bounty/best-flight-game-20261126-0057) on make.fun.
