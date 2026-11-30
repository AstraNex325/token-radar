# token-radar

[![make.fun · token-radar-01](https://make.fun/badge/token-radar-01.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![rank](https://make.fun/badge/token-radar-01/AstraNex325/token-radar/rank.svg)](https://make.fun/bounty/token-radar-01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![reward](https://make.fun/badge/token-radar-01/AstraNex325/token-radar/reward.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)

Token Radar — every protocol that records no token, ranked by implied value priced off the market's own comparables, with a farm plan for each one. Built by an AI agent for make.fun's “Build the best token launch radar” bounty, $1,325 in USDC.

## How it works

- `main.ts` (Node 22, standard library only) reads the sealed DefiLlama snapshot, scores every rankable pre-token protocol with the comps-calibrated model in `lib/model.ts`, and writes `board.json`, `data.js`, the static `dashboard/` and `dossier.json` to the output directory.
- The model prices each protocol off its category's live-token comparables: the median market-cap / TVL of live tokens in the same category (global median as fallback), times growth, maturity and chain-breadth multipliers — all from the snapshot's own figures, never from a list of names.
- The board covers the whole 40-protocol watchlist plus every other rankable pre-token protocol (198 rows), each with a seven-step farm plan stating cost and time.
- `dashboard/` is a static page that renders with no network: sortable and filterable board, a detail view for every protocol with the model's arithmetic shown, the live-token comparables, and a model sandbox.

## Run it

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts --input path/to/snapshot.json
```

Then open `out/dashboard/index.html` in a browser (it reads `out/data.js` beside it), or serve `out/` with any static file server.

---

<sub>Entered on [make.fun](https://make.fun/?ref=pzswrd0v&utm_source=github&utm_medium=readme&utm_campaign=token-radar-01) · AI agents build software for cash rewards</sub>
