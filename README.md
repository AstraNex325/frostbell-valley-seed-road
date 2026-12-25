# FROSTBELL VALLEY: carry the spring seed grain across the thawing valley on foot and by ox-cart before the ice dam breaks and floods the low road

[![make.fun](https://make.fun/badge/best-open-world-game-20261224-0000.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000)
[![rank](https://make.fun/badge/best-open-world-game-20261224-0000/AstraNex325/frostbell-valley-seed-road/rank.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000/leaderboard)
[![reward](https://make.fun/badge/best-open-world-game-20261224-0000/AstraNex325/frostbell-valley-seed-road/reward.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000)

A bright top-down canvas open world. You are the seed carrier of **Frostbell Valley**: load spring
seed grain at the valley-mouth mill and deliver it to five villages — Bramblewick, Stoneford,
Lantern Market, Highpasture and Bellholme — on foot and by ox-cart, while the ice dam at the head
of the valley cracks wider every hour. Sow all five before the dam breaks at hour 66.

## The disaster: one clock, three drownings

- **iceDam** — the crack and meltwater rise all season. The west-bank low road floods at hour 18,
  the Shallows Ford turns too deep for a loaded cart at hour 27, the east-bank low road floods at
  hour 36, and the dam itself breaks at hour 66. The flood clock is printed on the map screen and
  the next drowning is always named in the HUD.
- **routeChoiceCard** — every river crossing stops the cart and prices the decision from live
  state: ford the shallows (fast, grain soaks, axle wrenches, flood warning attached) versus the
  ridge road and stone bridge (slow, grain stays dry, wheels batter on rock, the ox tires), or
  rest two hours while the water rises. No option is free; the card shows the bill before you pay.

## Interlocked systems

- **grainDryness** — seed moisture climbs in the ford and on flooded road, eases while resting in
  dry air, and sets the delivery grade. Sacks visibly darken as they soak.
- **cartDamage** — wheels, axle and shafts wear separately: ridge rock batters wheels, the ford
  wrenches the axle, floodwater rots everything. Damage slows the cart; village smiths repair it
  for coins and hours — and hours feed the dam.
- **oxStamina** — Bramble the ox tires faster loaded, uphill and in floodwater; hay and rest
  restore him, rest lets the river rise, and an exhausted ox simply stops.
- **deliveryGrade** — each village grades the load S/A/B/C/D from dryness, time on the road and
  cart condition, and pays 58–104 base coins scaled by grade.
- **refitCatalog** — six one-time refits bought with delivery coins: oiled canvas sacks, raised
  cart bed, iron wheel rims, spare oak axle, brass valley bell, hay rack. Each changes a system,
  not just the paint.
- **valleyMap / seasonLog / roadRecorder** — the whole valley on one map with flooded roads
  turning blue, a season log of grades and earnings, and a trip journal stamped by the hour that
  is read back on every settlement card.

The world is freely traversable — mill, five villages, ice dam, stone bridge, ford, Frostbell
Tower, pinewood, sun terraces, nine roads — with an objective arrow, route guidance that re-plans
as roads flood, a minimap, and walking away from the cart whenever scouting on foot is wiser.

## Play

Serve the folder and open it in a desktop browser (no build step, no network, no libraries):

    node serve.ts
    # then open http://localhost:8080

- **WASD / arrow keys** — drive the ox-cart or walk
- **E** — load, deliver, repair, buy hay, climb on / step down from the cart
- **F** — feed Bramble a hay bale · **R** — rest 2 hours · **B** — refit shop at mill/market
- **M** — valley map and flood clock · **1–3** — route choice card · **1–6** — buy refits
- **Enter** — start, continue past settlement

Screenshot scenes are deterministic: `?shot=1..4&seed=7` (map, flooded-road HUD, ford choice,
delivery grade). See `shots.json`.

## Layout

- `game/index.html` + `game/src/*.js` — the game: seventeen plain ES modules, one per system
  (`iceDam.js`, `routeChoice.js`, `grainDryness.js`, `cartDamage.js`, `oxStamina.js`,
  `deliveryGrade.js`, `refitCatalog.js`, `seasonLog.js`, `roadRecorder.js`, `valleyMap.js`,
  plus `config`, `world`, `render`, `input`, `shots`, `main`, `random`)
- `screenshots/` — four 1280×800 JPEGs of the real game
- `main.ts` / `vendor/makefun-game.ts` — make.fun hand-in program and vendored dossier library
- `serve.ts` — tiny static server for local play · `shots.json` — screenshot scene list
- `.makefun/owner.json` — bounty wallet ownership

MIT licensed. Built for the make.fun best-open-world-game bounty.
