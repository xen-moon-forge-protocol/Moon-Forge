# Mirrors

*Status 2026-12-16.* Moon Forge's site, epoch files and documentation are served from its GitHub repository. If the project's GitHub account falls, the site, the oracle, the keeper and the epoch files stop and payouts pause; the reward pool stays locked in the program. The copies below exist so that what was already published can still be read, checked and used. None of them can publish an epoch; that needs the oracle key, or the oracle seat rules ([IMMUTABILITY.md](../IMMUTABILITY.md#if-the-oracle-disappears)).

Every copy is checked against the chain, not trusted: each epoch's data hash is stored on-chain when it is published, and the program bytes are checked with their executable hash. There is no copy of the epoch files outside GitHub, on Arweave or elsewhere, and none is planned: their copies are every clone of the repository and the 90-day artifact of the oracle run that built them, and any copy, from anyone, is accepted only if its data hash equals the one on-chain.

| What | Where | Status | How to check a copy |
|---|---|---|---|
| Source, docs, epoch files, airdrop list | any clone of `https://github.com/xen-moon-forge-protocol/Moon-Forge` | always | the deployed program: `solana-verify get-program-hash` = `802f5769158e5f5198c77abdc66ef45bf7ec7ac40c746575013026852cf61800`, rebuilt from tag `program-2026-11-25` ([UPGRADE-2026-11.md](UPGRADE-2026-11.md#2-source-binary-and-how-to-check-the-hash)) |
| Site, AI texts and repository files (read-only copies) | Arweave: the copies listed in `frontend/public/links.json` (`mirrors`) and `deployments/mirrors.json`, each a path manifest readable on turbo-gateway.com and ar-io.dev; the epoch files (`epochs/`, `feed/`) are left out (decision of 2026-10-25) | permanent once uploaded; a copy is a snapshot of its commit and date | every file's sha256 against the copy's `MIRROR.json`, and the X1 program ID shown by the copy (`57UE1U1t23ztg2noLp8pcpGW1B1Xw25rLH6ra9Mchea9`); never trust a copy that shows another |
| Epoch files (base and extra) | `frontend/public/epochs/` in any clone; the artifact of the oracle run that built each file, kept 90 days by GitHub Actions | always (the clone); 90 days (the run artifact) | `cd oracle && npm run verify -- <file>` compares the file with the epoch's on-chain data hash and recomputes its leaves and root from the inputs it records |
| Artifact metadata and images | `https://turbo-gateway.com/MiZZ0Y4GM4YLtuYLPLfT8zGYJCyUQEKuBhWfm2eR6FU/` (Arweave, compiled into the program); the same files under the site's `/nft/` folder | files permanent on Arweave; the program points at them since the upgrade (fixed at the freeze) | the program's `METADATA_BASE_URI` constant; the file hashes in `deployments/nft-arweave-final.json` (the earlier record `deployments/nft-arweave.json` is void) |
| Documentation manifest | Arweave, uploaded at the freeze (its id is published in the freeze record) | at the freeze | its file list carries a sha256 per document |
| The site | build it from source and host it anywhere (below) | any time | the program id the build checks (`57UE1U1t23ztg2noLp8pcpGW1B1Xw25rLH6ra9Mchea9`); never trust a copy that shows another |

## After a takeover of the oracle seat

If the oracle seat changes hands under its rules ([community takeover runbook](../OPERATORS.md#community-takeover-runbook)), the new seat holder publishes with its own keys and hosts its epoch files, and a copy of the site if it wants one, on any static host. Nothing in such a copy has to be trusted: the agent kit reads epoch files from any directory or HTTPS URL (`{ dir }` or `{ url }`) and checks every leaf against the root and the data hash that the program stored on-chain when the epoch was published, so a wrong or altered file is refused wherever it comes from.

## Host your own copy of the site

```bash
git clone https://github.com/xen-moon-forge-protocol/Moon-Forge && cd Moon-Forge/frontend
npm ci --ignore-scripts
npm run build              # checks the program id and writes dist/
npx vite preview           # or serve dist/ from any static host
```

A self-hosted copy talks to the same program through any X1 RPC. It is unofficial: the official channels are listed in [PRESS-KIT.md](PRESS-KIT.md#official-channels), and nobody from Moon Forge will ever announce a new program id, a migration or a claim site.
