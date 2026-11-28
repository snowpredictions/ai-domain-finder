# untakendomain.com

A free finder of **.com domain names that are still unregistered**. Names are checked against the public
Verisign RDAP service for .com, grouped by topic, and published on a static website.

- `docs/` is the website (plain HTML/JS, deployed on Vercel with `docs` as the root directory).
- `docs/api/suggest.js` is an optional serverless function that understands a business description with an AI model
  (needs `NVIDIA_API_KEY` or `ANTHROPIC_API_KEY` as Vercel environment variables; never committed).
- `miner.mjs` builds candidate names and checks them against the registry (slowly and politely).
- `build-index.mjs` builds the compact files the website loads (`docs/data/`).
- `build-seo.mjs` regenerates the static category and research pages.

## How it runs
One GitHub Actions job runs **once a day** (`.github/workflows/mine.yml`), checks at most 20,000 names (`MAX_CHECKS`, about one hour), rebuilds `docs/data/` and commits it. There is no continuous or self-restarting workflow.
The website loads its data from its own `data/` folder.

## Run it yourself
```
node miner.mjs                       # BRAND=1 NO_AI=1 MINE_MINUTES=5 node miner.mjs for a short test
node build-index.mjs                 # builds data/all.json.gz and data/summary.json
```
Copy `_env.example` to `.env` for local keys (the `.env` file is ignored by git).

Names are suggestions. A free domain is not a free trademark: check trademark records before you register a name.

## Enabling the daily job
The workflow file is stored as `ops/mine.workflow.yml`. To switch it on, move it to `.github/workflows/mine.yml`
(for example with "Add file" on github.com, or after giving your token the `workflow` scope). Until then the website works
with the data snapshot in `docs/data/`.
