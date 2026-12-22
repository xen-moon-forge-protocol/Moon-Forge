# Epoch files: the v3 format

What a published epoch file contains, field by field: the meaning of each top-level member, its unit, whether it is inside the data hash committed on X1, and the companion files written next to it. This is the epoch-file format page named in [POLICY-CHANGES.md](../POLICY-CHANGES.md) (commitment 4) and in [docs/spec/REWARDS-V3.md](spec/REWARDS-V3.md) (sections 10 and 17). The rules that produce the numbers are in that specification; this page only says where each number is written.

**Source of truth.** The code that writes and verifies the files: `oracle/src/rewards.ts` (the types `EpochBodyV3`, `EpochFileV3`, `RulesBlockV3`, the functions `dataHashV3`, `inputsOf`, `verifyEpochV3`), `oracle/src/rules-v3.ts` (the rules versions), `oracle/src/flow-v3.ts` (the price sidecar, the gate record, the publication record), `oracle/src/extra.ts` (the extra file) and `oracle/src/index.ts` (the `epoch` and `verify` commands, `index.json`). The examples below are taken from `frontend/public/epochs/epoch-2.json`, the first v3 epoch. If this page and the code ever differ, the code and the published files decide, and the difference is handled as an erratum ([POLICY-CHANGES.md](../POLICY-CHANGES.md#errata)). Where the code does not settle a point, this page says so (section 10).

## 1. The files of one epoch

All files are in `frontend/public/epochs/` (the oracle's `EPOCHS_DIR`), committed to the repository and served by the site.

| File | What it is | Bound to the base file by |
|---|---|---|
| `epoch-<n>.json` | The base epoch: inputs, valuation, allocation, leaves, root, data hash, proofs and the publication record. | itself (its `dataHash` is committed on X1 by `publish_epoch`) |
| `epoch-<n>.prices.json` | The price sidecar: the raw hourly candles each burn was priced from, each chain's on-chain depth and route inputs, the XDEX reading, the quote-token checks. | its sha256 in the base file's `sidecar` member, inside the data hash |
| `extra-<n>.json` | The extra-pot epoch built right after base file n (kind `extra`, its own `version` 1). | `baseDataHash` = base file n's `dataHash` |
| `gate/epoch-<n>.json` | The anomaly gate's hold record, present only when the gate held epoch n. | its own `dataHash` is the data hash of the build that was held (see section 7.3) |
| `index.json` | A list of the published base files. | nothing: a convenience listing, not hashed and not verified |

`epoch-1.json` is a **version 2** file (the last epoch under the v2 rules). It has no `rulesBlock`, no `capacity`, no `sidecar` and no extra file; section 8 lists what it has. Every file from `epoch-2.json` on is version 3.

## 2. Conventions and units

- **Large integers are strings.** Every amount is a canonical unsigned decimal string: no sign, no leading zero, no spaces, no decimal point (`uint` in `rewards.ts`). Counters (chain id, block, log index, timestamp, slot, epoch, hour, day) are JSON numbers, safe non-negative integers (`nat`).
- **Floats are kept out of the hashed body.** The few informational decimals (a pool's `reserveUsd`) are strings. The raw candle arrays with floats live only in the sidecar.
- `createdAt` is the build time on the runner's clock, in exactly the form `Date.toISOString()` writes (UTC, milliseconds, `Z`); it is provenance only and must be within 1 hour of `window.endTs`.

| Unit | Meaning | Where it appears |
|---|---|---|
| lamports | XNT × 10^9 | `freePool`, `capacity`, the burns' `base` … `launchpadPaid`, `targets`, `leaves[].score`, `totalScore`, `legacy`, `publish.budget`, `rulesBlock.tipMin`, `xdex.atBuild.wxntReserveLamports` |
| µUSD (`…Micro`) | US dollars × 10^6 | the burns' `spotMicro` and `valueMicro`, the chains' `L` members and `liquiditySamples`, the curve state `S`, `xntPool` TVL readings, the rules block's `…Micro` constants |
| E18 (`…E18`) | US dollars per whole token × 10^18 | XEN prices (`priceE18`, `medianE18`, `spotE18`, `ref`, `priceCapE18`, `xenUsdE18`), XNT prices (`xntE18`, `xnt.twapE18`, `xnt.usdE18` …), `xnt.peg.usdcxUsdE18` (USD per USDC.X), `xnt.peg.factorE18` (a factor, 10^18 = 1) |
| wei | XEN × 10^18 | the burns' `amountWei`, the chains' `burnedAt` and `totalSupply` |
| bps | parts of 10,000 | `kBps` and every `…Bps` member of the rules block |
| unix seconds | seconds since 1970-01-01 UTC | `window.*`, `publish.publishedAt`, `publish.claims.heldUntil`, gate times: on the X1 clock. A burn's `timestamp` is its own chain's block time |
| unix hours | ⌊unix seconds / 3,600⌋ | the burns' `hour`, the curve state's `hour`, `liquiditySamples[].hour` |
| days | whole days since `window.dayOrigin` | the burns' `day` (the tranche day) |

## 3. The data hash: what is inside and what is outside

`dataHash` = SHA-256 (hex) of the canonical JSON of the whole file **except** `dataHash`, `proofs` and `publish` (`dataHashV3`). Canonical JSON means: object keys sorted at every level, array order kept, no whitespace (`JSON.stringify` of the sorted value). The oracle sends this hash to `publish_epoch`, and the program records it in the `EpochPublished` event with the root, the leaf count and the total score.

| Member | Inside the data hash? | How it is checked |
|---|---|---|
| every member from `version` to `legacy` (section 4) | yes | recomputed by `verify` from the recorded inputs; the hash itself is compared with the file and with the on-chain event |
| `dataHash` | no (it is the hash) | `verify` recomputes it; `verify` compares it with `EpochPublished.data_hash` |
| `proofs` | no | `verify` rebuilds the tree from `leaves` and requires the same proofs |
| `publish` | no | written by the publish run after the transaction; `verify` reads the publication on X1 and checks it against the file, not against this record |

`prevDataHash` (inside the hash) is the previous file's `dataHash`, so the files form a chain: `epoch-2.json` records `3bfe5bd0…`, the data hash of `epoch-1.json`. The price sidecar is covered indirectly: its sha256 is in `sidecar`, inside the hash.

## 4. Top-level members of a v3 base file

In the order the oracle writes them. "Hashed" says whether the member is inside the data hash. The REWARDS-V3 column gives the section of the specification with the rule.

| Member | Hashed | Meaning | Unit or form | REWARDS-V3 |
|---|---|---|---|---|
| `version` | yes | File format: `3`. Version 2 files keep verifying under the v2 rules; a v2 file can never follow a v3 file. | number | 14 |
| `programId` | yes | The X1 program the epoch is published on. | base58 | |
| `epoch` | yes | The epoch number, as numbered by the program. | number | |
| `createdAt` | yes | Build time on the runner's clock (provenance only). | ISO-8601 UTC | 2 |
| `v3FirstEpoch` | yes | The first v3 epoch of this history (`2`); must equal the previous v3 file's. | number | 14 |
| `prevDataHash` | yes | The previous file's `dataHash`. | hex | |
| `kBps` | yes | K, the Launchpad multiplier: 12,500 = 1.25. | bps | 5 |
| `rulesBlock` | yes | The rules this file was built under (section 6). | object | 9 |
| `window` | yes | `startTs` = the on-chain `published_at` of epoch n−1; `endTs` = the X1 block time of `snapshot.slot`; `dayOrigin` = day 0 of the daily tranches, always `startTs`; `days` = ⌈(endTs − startTs) / 86,400⌉, informational. | unix seconds; days | 2 |
| `freePool` | yes | `lamports` = the free reward pool at build, read at `slot`; `open` = the free pool right after epoch n−1 was published (`free_pool_before − budget` of that publication, null without a previous publication); `ref` = F_ref, the base of the capacity (`open`, or the build reading for a first epoch). | lamports; slot | 6, 8 |
| `xnt` | yes | `twapE18` (XDEX TWAP) and `apiE18` (the price API) read at build, `source` (where they came from, free text), `buildE18` = max(twap, api), `prevE18` = the previous epoch's XNT reference, `floorE18` = 0.6 × `prevE18`, `usdE18` = this epoch's XNT reference (the value-weighted median of the burns' 24-hour XNT medians, the next epoch's floor base), `peg` = the USDC.X guard (`usdcxUsdE18`, `guard` ok / high / low / unread, `factorE18`). | E18 | 4.3 |
| `xdex` | yes | `atBuild` = the XDEX WXNT/USDC.X pool read at this build (`pool`, `slot`, `wxntReserveLamports`, `usdcReserveMicro`, `feeBps`), which caps the **next** window's tranches; `capReserve` = the WXNT reserve that caps **this** window (epoch n−1's reading; null at the switch, as in epoch 2). | lamports; µUSDC.X | 6 |
| `sidecar` | yes | `file` = `epoch-<n>.prices.json`, `sha256` = the sha256 of its canonical JSON; null when no sidecar was written. | object | 7.1 of this page |
| `noMarket` | yes | Chains skipped this epoch for lack of an eligible market (sorted chain ids). | array | 11 |
| `xntPool` | yes | The XNT price pool record: `active` = the pool the XNT candles are read from; `pools` = each candidate's TVL readings, most recent first; `deeper` = a candidate whose median TVL is more than 2× the active's (null: none); `weeks` = builds in a row it has been; `next` = the pool the next epoch reads (the one-epoch notice), null = no switch. | µUSD | 4.3 |
| `xntPoolReadings` | yes | The candidates' TVL readings of this build (`tvlMicro` = 2 × the USDC.X side). | µUSD | |
| `switchRefs` | yes | At the v2 → v3 switch only (null otherwise): per chain, the XEN reference prices (`readings`, E18) and liquidity readings (`liquidity`, µUSD) of the last (up to) 4 v2 files, most recent first. | object | 14 |
| `capacity` | yes | The week's capacity and how it was used (section 4.2). | lamports | 6, 7, 8 |
| `chains` | yes | One record per chain read or carried (section 4.3). | array | 4.1, 4.2, 11 |
| `snapshot` | yes | The Artifact snapshot at the window end: `slot` (finalized X1 slot; its block time is `window.endTs`) and `records` (`asset`, `tier`, `owner`, `backing` in lamports, `origin`); `unavailable: {reason}` only when the records could not be read. The base allocation never reads it; it is recorded for the extra pot and the public. | object | 7.5 |
| `burns` | yes | Every burn paid by this epoch, in the arrival order (section 4.4). | array | 4, 5, 7 |
| `targets` | yes | One entry per X1 wallet and tier: `player`, `tier` (0 Launchpad, 1 Orbit, 2 Moon Landing), `target` = what that leaf pays. | lamports | 7.4 |
| `leaves` | yes | The Merkle leaves, one per target, in the same order: `player`, `tier`, `score` = the target. | lamports | 9 |
| `totalScore` | yes | Σ `leaves[].score`; on the upgraded program the on-chain budget equals it. | lamports | 9 |
| `root` | yes | The Merkle root of the leaves (section 5); 32 zero bytes for a heartbeat. | hex | 9 |
| `rateCap` | yes | `"1"` for a paying epoch, `"0"` for a heartbeat. | string | 9 |
| `heartbeat` | yes | Present (`true`) only on an empty base epoch (no burn valued: no leaves, total 0). Absent in epoch 2. | boolean | 10 |
| `legacy` | yes | The Legacy Pilot section, present only when `rulesBlock.legacyPilot` is (section 4.5). | object | POLICY-CHANGES |
| `dataHash` | no | Section 3. | hex | 9 |
| `proofs` | no | Section 5. | object | 9 |
| `publish` | no | The publication record (section 4.6). | object | 10, 12 |

A file printed by a dry run for a window shorter than the minimum carries `provisional: {reason, publishable: false}`; such a file is never written to the epochs directory, never published and never verified as an epoch.

### 4.1 `window`, `freePool` and `xnt` in epoch 2

`window.startTs` 1792287484 (2026-10-18 01:38:04 UTC, the publication of epoch 1), `endTs` 1797859182 (2026-12-21 13:19:42 UTC), `days` 65. This switch window is about 64.5 days long; from day 7 on the whole capacity is open (REWARDS-V3 section 6). `freePool.ref` = `open` = 6432921842 lamports; `freePool.lamports` = 6431177522 at slot 101950962. `xnt.buildE18` = `twapE18` (the larger of the two readings); `floorE18` 111088339898603521 = ⌊0.6 × `prevE18` 185147233164339203⌋.

### 4.2 `capacity`

| Member | Meaning |
|---|---|
| `cash` | C, the week's cash capacity: min(`planCash`, `trancheCap`) |
| `planCash` | ⌊F_ref × 800 / 10,000⌋ |
| `trancheCap` | 7 × ⌊2% × `xdex.capReserve`⌋; null without such a reading (the switch window) |
| `tranche` | τ = ⌊C / 7⌋, the daily release (the first C mod 7 days release τ + 1) |
| `senior` | Σ of every burn's arrival claim |
| `base` | Σ `basePaid`: the Launchpad layers paid, the leftover pass included |
| `bandTotal`, `bandPaid` | Σ `band` of the vesting burns; Σ `bandPaid` of the locked pieces |
| `left` | C − `base` − `bandPaid`: what the week left unused; it stays in the reward pool |
| `lockedMissions`, `splitMissions`, `convertedMissions` | vesting burns locked on their tier; of them, locked in part; vesting burns paid as Launchpad |
| `shortfall` | null, or `{stage, kept, wanted, claim, planned}` when the free pool at build could not carry the plan (REWARDS-V3 section 8) |

Epoch 2: `cash` 514633747 = ⌊6432921842 × 800 / 10,000⌋; `tranche` 73519106 = ⌊514633747 / 7⌋; `senior` = `base` = 399658924 (4 × 99914731); `left` 114974823 = 514633747 − 399658924.

### 4.3 `chains[]`

| Member | Meaning |
|---|---|
| `chainId`, `name`, `portal` | the chain and its portal contract |
| `fromBlockExclusive`, `toBlock` | the block range read: after the previous file's `toBlock`, up to and including this one |
| `skipped` | true when the chain was not read this epoch (its cursor, liquidity and curve are carried) |
| `market` | `spotE18` (the build spot), `refUsdE18` (the aggregator price), `priceSource` (text), `pools` (`address`, `reserveUsd` as a string, `createdAt`); null when there is no market |
| `totalSupply` | XEN total supply at `toBlock`, informational; null when the read failed (`totalSupplyError` then says why) |
| `missionsAt`, `burnedAt` | the portal's `totalMissions()` and `totalBurned()` (wei) at `toBlock`; the burns' mission ids must run contiguously up to `missionsAt` |
| `L` | the liquidity of the curve, in µUSD: `now` (aggregator reading at build), `onChain` (on-chain depth at `toBlock`), `prev` (epoch n−1's), `used` (this window's L), `rule` (frozen, switch, legacy, first, genesis, carried), `stat` (the statistic of this window's readings), `next` (the L frozen for the next window), `nextRule` (clamp or carried), `cap` (the first-reading cap, rule `first` only) |
| `liquiditySamples` | the window's hourly readings `{hour, micro}` |
| `poolCreatedAt` | creation time of the price pool (unix seconds), for the first-reading cap |
| `noMarketRun`, `orphan` | the run of epochs without an eligible market, and the orphaning record (REWARDS-V3 section 11) |
| `refInputs`, `ref`, `priceCapE18`, `xenUsdE18` | the reference values of up to the last 4 epochs (most recent first), their median, the cap 1.25 × `ref`, and this epoch's reference for later epochs = min(build spot, cap) |
| `curveBefore`, `curveAfter` | the curve state `{S, hour}`: `S` in µUSD, `hour` in unix hours |

In epoch 2 every chain has `L.rule` `switch` and `L.nextRule` `carried`, and `liquiditySamples` is empty (the switch window had no recorded hourly samples).

### 4.4 `burns[]`

The recorded inputs of a burn (`chainId`, `txHash`, `logIndex`, `blockNumber`, `missionId`, `pilot` = the EVM address that burned, `amountWei`, `tier`, `x1` = the X1 wallet named in the burn, `timestamp`, and the four price readings `medianE18`, `lastCloseE18`, `xntMedianE18`, `xntLastCloseE18` with `priceSource` and `xntSource`, "candles" or "fallback") followed by what the engine computed:

| Member | Meaning | Unit |
|---|---|---|
| `priceE18`, `priceRule` | the XEN price used and which reading set it (median, last, cap, spot, orphan) | E18 |
| `xntE18`, `xntRule` | the XNT price used and which reading set it (median, last, floor, build) | E18 |
| `hour`, `day` | the burn's unix hour; its tranche day (the window's end day for a backlog or operator burn) | hours; days |
| `backlog`, `operator`, `exception` | a skipped chain's burn ranked after the window; an operator wallet's burn ranked last; the name of a dated exception, else null | |
| `spotMicro`, `valueMicro` | amount × price; the value after the per-chain curve | µUSD |
| `base`, `lp`, `ent`, `band` | the value in lamports at `xntE18`; the Launchpad layer (× K); the entitlement (× K × tier multiplier); `ent − lp` | lamports |
| `senior`, `basePaid`, `bandPaid`, `alloc` | the arrival claim; the Launchpad layer paid (leftover pass included); the band paid; `basePaid + bandPaid` | lamports |
| `lockedLp`, `launchpadPaid`, `split`, `converted`, `leafTier` | the part of `lp` locked on the burn's tier; `basePaid − lockedLp` (what the tier-0 leaf carries); a partial lock; paid as Launchpad; the tier of the leaf that carries the burn's locked piece (0 when nothing locks) | lamports |

Epoch 2 lists 4 Launchpad burns on BSC, each `base` 79931785 and `lp` = `alloc` = 99914731 = ⌊79931785 × 12,500 / 10,000⌋.

### 4.5 `legacy`

Present only when the rules block carries `legacyPilot`. `listing` = the input (`snapshotSha256` and `listed`, the window's burn addresses that the Legacy Pilot list contains); `leftover` = `capacity.left`; `cap` = ⌊leftover × `leftoverBps` / 10,000⌋ (0 in a shortfall week); `wanted` and `paid` = Σ of the `topUps` (each `{burn, pilot, x1, want, paid}`, `burn` an index into `burns`); `used` = every address paid a top-up so far, carried to the next file. Epoch 2: `cap` 28743705 = ⌊114974823 × 2,500 / 10,000⌋, nothing listed, nothing paid.

### 4.6 `publish` (outside the data hash)

Written by the publish run after the transaction (`publishRecordV3` in `flow-v3.ts`, then `index.ts`). It holds `{tx}` alone when every read after the publication failed.

| Member | Meaning |
|---|---|
| `tx` | the `publish_epoch` transaction signature |
| `slot` | the slot of that transaction |
| `budget` | the Epoch account's budget, net of the drop reserve (lamports) |
| `fullBudget`, `dropReserve` | `EpochPublished.budget` and `.drop_reserve`; on the upgraded program the reserve is 0, so both budgets equal `totalScore` |
| `dropSlot` | read from the publication with the other fields; see section 10 |
| `freePoolBefore` | `EpochPublished.free_pool_before` (lamports); the next epoch's F_ref is `freePoolBefore − budget` |
| `publishedAt`, `blockTime` | the Epoch account's `published_at` (the next window's start) and the transaction's block time (unix seconds, X1 clock) |
| `claims` | the claim plan: `tipped` = leaves whose claim pays a keeper tip when a third-party keeper submits it (at least `rulesBlock.tipMin`), `dust` = the others; `heldUntil` = the end of the 48-hour hold, when the publish run claims nothing. A publish run that submits the claims itself records `claimed`, `failed` and `planned` instead. Claims made later by the keeper are not written back: each one is visible on X1 |
| `gate` | only when the anomaly gate held the epoch: `heldAt`, `releasedAt` (X1 time) and the reason codes |

Epoch 2: `tx` `4W8KmM5h…`, `budget` = `fullBudget` = 399658924, `dropReserve` 0, `publishedAt` 1797859199 (2026-12-21 13:19:59 UTC), `claims` 1 tipped, 0 dust, `heldUntil` 1798031999 (2026-12-23 13:19:59 UTC), `gate` held from 2026-12-20 09:42:57 to 2026-12-21 13:19:58 UTC for `wallet-share` and five `liquidity-samples-missing`.

## 5. Leaves, root and proofs

- **Targets to leaves.** All burns of one X1 wallet in one tier are summed into one target; each target becomes one leaf with `score` = `target` (`encodeLeaves`). `verify` requires `leaves[i]` to be `targets[i]` (same player and tier) and every program claim ⌊score × budget / totalScore⌋ to equal its target.
- **Leaf bytes.** `keccak256("MOONFORGE_V2_CLAIM" ‖ epoch u64 LE ‖ player 32 bytes ‖ tier u8 ‖ score u64 LE)` (`oracle/src/merkle.ts`). The domain string is the same as in v2; the program verifies v3 claims with the same leaf.
- **Tree.** Leaves in file order; each parent = keccak256(min(a, b) ‖ max(a, b)) (sorted pair); an odd node is promoted unchanged. `root` is the top hash.
- **Proofs.** `proofs` maps `"<player>:<tier>"` to the list of sibling hashes (hex) from the leaf up. A tree with one leaf has an empty proof: epoch 2 has `"2PfrVsiZ…3wMr:0": []`, and its `root` is that leaf's hash. A heartbeat has `{}`.
- **On-chain.** The program stores `root` and checks each claim's proof against it. `totalScore`, the leaf count and `dataHash` are in the `EpochPublished` event, which `verify` compares with the file.

## 6. The rules block

Every v3 file records one `rulesBlock`, inside the data hash. `verify` recomputes the file only under the block it records, and checks that the block is exactly the version in force for that epoch in `oracle/src/rules-v3.ts` (`rulesInForceErrorV3`), with the pinned program hash.

| Member | Meaning (epoch 2 value) |
|---|---|
| `programRules` | the program binary's rules: `3` = the final upgrade (no drop reserve, the 48-hour claim hold, 0.2 XNT tip minimum) |
| `programHash` | sha256 of the pinned program binary (`4be7e34d…`) |
| `rulesId` | the rules version: `2` for the rules of the first v3 epoch (rulesId 1 was replaced before any v3 epoch and is refused) |
| `tipMin` | a claim pays the keeper tip only from this amount: `"200000000"` lamports (0.2 XNT) |
| `autoClaimMin` | the smallest leaf the oracle and the keeper claim for its burner: `"0"` (every leaf) |
| `dustRule.vestMinEnt` | a vesting burn, or its covered piece, below this is paid as Launchpad: `"20000000"` lamports (0.02 XNT) |
| `tieBreak` | `"keccak256(txHash,logIndex)"`: the order of burns stamped the same second |
| `backlogRule` | `"after-current-senior,first-leftover"` |
| `operatorWallets` | `rule` `"rank-last"`, `wallets` (strictly ascending base58), `exceptions` (`name`, `wallets`, `fromTs`, `untilTs`, `published`); both empty in epoch 2 |
| `priceRules` | `liquidity` (the L rule and its constants), `xntTranche.maxReserveBps` 200, `xntPeg.guardBps` 300, `orphan` (4 skips, 5,000 bps, one-epoch notice), `xntPool` (median TVL over 4 epochs, switch at 2×, 2 weeks, one-epoch notice), `gate` (the anomaly gate's thresholds) |
| `legacyPilot` | present only when the Legacy Pilot rule applies: `cutoffTs` 1793491200 (2026-11-01 00:00 UTC), `sourceChains`, `snapshotSha256`, `burnTopUpBps` 5,000, `leftoverBps` 2,500, `order` `"mission-order"`, `artifactRebateBps` 2,000 |

**Versions.** `rules-v3.ts` holds an append-only list. rulesId 2 applies from the first v3 epoch (epoch 2). rulesId 3 applies from epoch 3 (announced 2026-12-22): rulesId 2 plus the proof-plan wallet as a named exception in `operatorWallets` ([POLICY-CHANGES.md](../POLICY-CHANGES.md#proof-plan-exception-published-2026-12-22)). A later rules change is a new rulesId; a published version is never edited, so old files keep verifying.

## 7. Companion files

### 7.1 `epoch-<n>.prices.json` (the price sidecar)

`kind` `"price-sidecar"`, `version` 1, `programId`, `epoch`, and:

- `candles`: keyed `"<chainId>:<hourStart>"` (XEN on that chain's price pool) or `"xnt:<hourStart>"` (the XDEX pool, in USDC.X), `hourStart` in unix seconds; each entry has `closes` (the closes used, E18 strings), `url` (the request) and `ohlcv` (the raw candles as the API answered, with floats). Epoch 2 has `56:1797444000` and `xnt:1797444000` (the hour starting 2026-12-16 18:00 UTC).
- `depth`: per chain id, `micro` (the on-chain XEN-side depth, µUSD) and `route` (the price pool's reserves and fees at `toBlock`).
- `xdex`: the XDEX reading, equal to the base file's `xdex.atBuild`.
- `quotes`: per valued chain, the quote token's GeckoTerminal price, Chainlink's, and their difference in bps.

`verify` checks that the sidecar's canonical sha256 is the base file's `sidecar.sha256`, that every burn's four readings re-derive from the recorded closes, that the closes re-derive from the raw candles, that each chain's depth equals `L.onChain`, that the XNT candles came from `xntPool.active`, and the quote differences (`verifyPriceSidecarV3`).

### 7.2 `extra-<n>.json` (the extra pot)

One per published base epoch, built right after it (`computeExtraEpoch` in `extra.ts`; rules in REWARDS-V3 section 13). Top-level members: `kind` `"extra"`, `version` 1, `programId`, `epoch`, `firstEpoch`, `createdAt`, `baseDataHash` (base file n's `dataHash`), `prevDataHash` (extra file n−1's, null in the first), `window` (`startTs`, `endTs`, `seasonAfter` = startTs − 52 weeks, `weeks` = the 7-day weeks of the window, 1 to 13), `policy` (the formula's constants), `pool` (`open` = X, the extra pot's free balance after the previous extra publication; `lamports` at build; `slot`; `init` = the pot's creation `{ts, tx}`), `snapshot`, `excluded`, `rows` (one per wallet with an eligible Artifact), `totals`, `leaves` (`index`, `wallet`, `amount` in lamports), `root` (all zero bytes when nothing is paid), `legacy` (only with the Legacy Pilot rule), `skip` (only on a skip heartbeat), `dataHash`, `proofs` (wallet → hex proof) and `publish` (`{tx, slot}`).

Its `dataHash` follows the same rule as the base file: the canonical JSON without `dataHash`, `proofs` and `publish` (`dataHashExtra`). Leaf bytes: `keccak256("MOONFORGE_V3_EXTRA" ‖ epoch u64 LE ‖ index u32 LE ‖ wallet 32 bytes ‖ amount u64 LE)`. `extra-2.json` is the first extra epoch: it has no previous snapshot, so by rule it pays nothing (`totals.budget` 0, all-zero root).

### 7.3 `gate/epoch-<n>.json` (the anomaly gate's hold record)

Written by the run that holds an epoch: `kind` `"anomaly-gate"`, `epoch`, `heldAt` and `until` (X1 time), `reasons` (`code` and `text`), `dataHash` (of the build that was held), `released` (`at`, `by` = timer, clear or heartbeat, `tx`) and `rehold` when a rebuild held it a second time. A held epoch is published from a fresh rebuild, so this `dataHash` is not the published file's: in epoch 2 the record holds `8b058379…`, the published file `64c8ee2a…`.

### 7.4 `index.json`

`programId` and `epochs`: one entry per published base file (any version), with `epoch`, `root`, `dataHash`, `leaves` (the number of leaves), `totalScore`, `tx` and `createdAt`, rewritten after each publication (`writeIndex`). It is a listing for readers; nothing hashes or verifies it, and the epoch files themselves are what counts. Note that `totalScore` of a v2 entry is not in lamports.

## 8. Version 2 files (`epoch-1.json`)

`epoch-1.json` has the top-level members `version` (2), `programId`, `epoch`, `createdAt`, `chains`, `xnt`, `kBps`, `rateCap`, `artifacts`, `burns`, `leaves`, `totalScore`, `root`, `dataHash`, `proofs` and `publish`. It has no `rulesBlock`, `window`, `capacity`, `targets`, `sidecar`, `prevDataHash` or `legacy`; its scores follow the v2 linear USD scoring (built from µUSD values), not lamports (the anomaly gate treats v2 scores as not comparable). It verifies under the v2 rules (`verifyEpochFile`), and `verify` dispatches by `version`. The first v3 file starts from it: its cursors, liquidity readings and XNT reference, and `switchRefs` built from it.

## 9. How to verify a file

From a copy of the repository, with Node 20 or later:

```
cd oracle && npm ci && npm run verify -- ../frontend/public/epochs/epoch-2.json --full
```

(`npm run verify` runs `ts-node src/index.ts verify`.) The command dispatches by file: version 2, version 3, or an extra file (`kind` `extra`). For a v3 file it needs the previous file next to it (`epoch-1.json` here) and the sidecar named in `sidecar`. It recomputes the whole body from the recorded inputs under the recorded rules block and compares every member, checks the rules block against `rules-v3.ts`, the sidecar, the leaves, root, proofs and data hash, then reads X1: the `EpochPublished` event (epoch, root, data hash, leaf count, total score, budget, no drop reserve) and the previous publication (window start and F_ref). `--full` also re-reads every chain's burns from its portal logs over the recorded block range, the portal counters (with a second provider where one answers), the snapshot slot's block time and the Legacy Pilot listing. The reads use public endpoints by default (`oracle/src/config.ts`); `X1_RPC_URL` and `<CHAIN>_RPC_URL` override them. For a v3 base file the exit code is 0 when verified, 1 on a disagreement, and 2 when a read returned nothing (incomplete, not failed; the next run retries).

The same command verifies an extra file: `npm run verify -- ../frontend/public/epochs/extra-2.json --full` (it needs `epoch-2.json` next to it).

## 10. Points this page does not settle

- `publish.dropSlot` is copied from the publication read (`dropSlot` of the record) and is not compared by `verify`. The code that uses a drop slot (the keeper's seal action) concerns v2 epochs; what the value means for a v3 epoch, which has no drop reserve, is not stated in the code. In epoch 2 it is `"101951013"`.
- The `PublishV3` type in `flow-v3.ts` and the `publish` type in `rewards.ts` differ: the first includes `claims.heldUntil`, `claimed`, `failed` and `planned`, the second only `tipped` and `dust`. The file follows `flow-v3.ts` and `index.ts`, which write the record.
- `xnt.source` and `market.priceSource` are free text. The gate compares only the part of `xnt.source` before the first `;`; no fixed grammar is defined for either.
- The order of `targets` (and so of `leaves`) is the engine's; this page does not restate it. `verify` recomputes it, so any other order fails.
- `chains[].totalSupply` and `market.pools[].reserveUsd` are informational: nothing in the allocation reads them.
