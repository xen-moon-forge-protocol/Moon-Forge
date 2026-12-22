# Weekly metrics

The metrics computed for each published epoch from the public epoch files, and the conditions under which they can lead to a proposal to change the oracle policy. This is the metrics page named in [POLICY-CHANGES.md](../POLICY-CHANGES.md) (commitment 7). The field names are those of the v3 file format ([EPOCH-FILES.md](EPOCH-FILES.md)); the rules behind the numbers are in [docs/spec/REWARDS-V3.md](spec/REWARDS-V3.md).

**What the metrics are for.** They describe how the week's capacity was used. They never change a rule. A condition in section 3 can only lead to a proposal under commitment 1 of POLICY-CHANGES.md: published at least two epochs before the first epoch it applies to, never retroactive, never above the program's bounds. A condition being met does not oblige anyone to propose anything, and a proposal is not a change until it applies under that rule.

**Where they come from.** Every metric is computed from files in `frontend/public/epochs/`: the base file `epoch-<n>.json` and the extra file `extra-<n>.json`, with one exception (completed claims, M11), which needs reads on X1. The oracle code does not compute these metrics today: a search of `oracle/src` and `scripts` finds no weekly metric. Two definitions are taken from the code as they are: the largest wallet share (M6) and the fallback share (M8) are the anomaly gate's own measures (`anomalyGateV3` in `oracle/src/rewards.ts`, thresholds in the rules block's `priceRules.gate`), and the dust count of M11 uses the health check's threshold (`DUST_CLAIMS_WARN` = 200 in `oracle/src/health-rules.ts`). Anyone can compute every metric from the files with the formulas below.

**"Weekly".** One set of metrics per published base epoch. A window can be longer than 7 days (the switch window of epoch 2 is about 64.5 days); its capacity is still one C (REWARDS-V3 section 6), so the metrics are per epoch, not per calendar week. A week in which nothing is published has no metrics; an empty base epoch (`heartbeat: true`) has no burns, and its ratios are reported as "no burns".

## 1. Notation

All amounts are lamports (1 XNT = 10^9 lamports) unless stated. `C` = `capacity.cash`. Sums run over `burns[]` of the base file unless stated. Ratios are shown as percentages with two decimals, rounded down.

## 2. The metrics

| Id | Metric | How it is computed (file fields) |
|---|---|---|
| M1 | Capacity offered | `C` = `capacity.cash`. Also `C / freePool.ref` (at most 8% by the rules) and whether the XDEX cap bound: `capacity.trancheCap` is not null and below `capacity.planCash`. |
| M2 | Capacity used | `(capacity.base + capacity.bandPaid) / C`. The same total is Σ `alloc`. Legacy Pilot top-ups (`legacy.paid`) are reported apart, under M13. |
| M3 | Leftover | `capacity.left / C`: what the week left unused, which stays in the reward pool. |
| M4 | Demand and unmet demand | Demand = Σ `ent` / C (each burn's whole entitlement, Launchpad layer plus band). Unmet = Σ (`ent` − `alloc`), in lamports and as a share of Σ `ent`. |
| M5 | Share of capacity per chain | For each chain c: Σ `alloc` of the burns with `chainId` = c, divided by C. Reported with the number of burns per chain. |
| M6 | Largest wallet share | The largest Σ `targets[].target` of one `player`, less that wallet's Legacy Pilot top-ups (`legacy.topUps[].paid` by `x1`), divided by C. This is the gate's `wallet-share` measure; the gate's threshold is 60% (`priceRules.gate.walletShareBps` 6,000). |
| M7 | Burners | Distinct `pilot` (EVM addresses that burned), distinct `x1` (X1 wallets paid), number of burns, number of `leaves`. Burns with `operator: true` and burns with a non-null `exception` are counted apart. |
| M8 | Fallback share | Burns with `priceRule` cap or spot, or `xntRule` floor or build, divided by the number of burns. This is the gate's `fallback-share` measure; its threshold is 50% (`priceRules.gate.fallbackShareBps` 5,000). Burns with `priceRule` orphan are counted apart. |
| M9 | Chain reads | Chains with `skipped: true`; chain ids in `noMarket`; valued chains whose `L.nextRule` is `carried` (their hourly liquidity samples were missing or thin); burns with `backlog: true`. |
| M10 | Anomaly gate | Whether `publish.gate` is present; if so, the hold length `publish.gate.releasedAt − publish.gate.heldAt` and the reason codes. The full record is in `gate/epoch-<n>.json`. |
| M11 | Claims | Leaves; `publish.claims.tipped` and `publish.claims.dust` (the claim plan: leaves at or above `rulesBlock.tipMin`, and the others); `publish.claims.heldUntil` (end of the 48-hour hold). Completed claims are not written back to the file: they are counted on X1 (claim receipts, and the mission account of a vesting leaf) after `heldUntil`. |
| M12 | Extra-pot use | From `extra-<n>.json`: `totals.budget / totals.release` (the share of the week's release paid), `totals.counted` (W), `totals.eligibleArtifacts`, `totals.leaves`, and `pool.open` (X). "Not applicable" when `totals.release` is 0. |
| M13 | Legacy Pilot use | `legacy.paid` and `legacy.cap` (benefit 1, base file); `legacy.paid` of the extra file (benefit 2). Present only when the rules block carries `legacyPilot`. |

## 3. Conditions that can lead to a proposal

Each condition is counted over consecutive published paying epochs (empty base epochs are skipped, not counted as breaking a run). The switch epoch (epoch 2) is excluded from S6, because its liquidity rule is the switch rule. When a condition is met, a proposal can be prepared and, if it is made, it is published under commitment 1 of POLICY-CHANGES.md with at least two epochs of notice. None of these conditions changes anything by itself, and none can lead to a change of the program's own rules (the 10% epoch bound, the 6-day interval, the 48-hour hold, the extra pot's bounds), which are not oracle policy. A change to the chain list is an oracle policy change under the same rule; this project adds no chain.

| Id | Condition | Metric |
|---|---|---|
| S1 | One chain takes more than 50% of C in each of 4 consecutive epochs. | M5 |
| S2 | The largest wallet share is above 60% of C in 3 of the last 4 epochs. | M6 |
| S3 | Capacity used is at least 95% of C and unmet demand is above 0 in each of 4 consecutive epochs. | M2, M4 |
| S4 | The fallback share is above 50% in 2 consecutive epochs, or one chain is skipped (or listed in `noMarket`) in 2 consecutive epochs. | M8, M9 |
| S5 | The XDEX cap binds (`trancheCap` below `planCash`) in 4 consecutive epochs. | M1 |
| S6 | The same valued chain carries its L for missing or thin liquidity samples in 2 consecutive epochs. | M9 |
| S7 | The anomaly gate holds 3 of the last 4 epochs for the same reason code. | M10 |
| S8 | A leaf is still unclaimed on X1 7 days after its `heldUntil`, or more than 200 dust leaves are planned in 2 consecutive epochs. | M11 |
| S9 | The extra pot pays its whole weekly release (`totals.budget` = `totals.release` above 0) in 4 consecutive extra epochs. | M12 |

A proposal that follows a condition says which condition was met, with the epochs and the values, so that anyone can recompute them from the files.

## 4. Epoch 2 (the first v3 epoch)

From `frontend/public/epochs/epoch-2.json` (published 2026-12-21 13:19:59 UTC by transaction `4W8KmM5hheGRDnqLcLqWkg1UNJYa3WzLrLDzS7Kjj7AUcdMHTpkLVTdiqvgTTiy36DyESpw84iu7XDLxcLqWZhwU`) and `extra-2.json`. Epoch 2 is the switch epoch: its window runs from the last v2 publication (2026-10-18 01:38:04 UTC) to 2026-12-21 13:19:42 UTC, and its four burns come from one EVM address paying one X1 wallet. A single week with one burner is not evidence of demand, and these values are not presented as such.

| Id | Value | Source fields and arithmetic |
|---|---|---|
| M1 | C = 514,633,747 lamports (0.514633747 XNT); 8.00% of F_ref; XDEX cap not applied | `capacity.cash` 514633747 = ⌊`freePool.ref` 6432921842 × 800 / 10,000⌋; `capacity.trancheCap` null (the switch window has no XDEX cap; `xdex.capReserve` null) |
| M2 | 77.66% | (`capacity.base` 399658924 + `capacity.bandPaid` 0) / 514633747; Σ `alloc` = 4 × 99914731 = 399658924 |
| M3 | 22.34% (114,974,823 lamports) | `capacity.left` 114974823 = 514633747 − 399658924 |
| M4 | Demand 77.66% of C; unmet 0 | Σ `ent` = 4 × 99914731 = 399658924; Σ (`ent` − `alloc`) = 0 |
| M5 | BSC (56): 77.66% of C, 4 burns; Optimism (10), Polygon (137), Base (8453), Avalanche (43114): 0%, no burns | Σ `alloc` of `chainId` 56 = 399658924; no other chain has a burn |
| M6 | 77.66% (above the gate's 60%) | `targets`: one entry, `target` 399658924 for one `player`; no Legacy Pilot top-up (`legacy.topUps` empty); 399658924 / 514633747 |
| M7 | 1 EVM address, 1 X1 wallet, 4 burns, 1 leaf; 0 operator burns, 0 exception burns | distinct `burns[].pilot` and `burns[].x1`; `leaves` length 1; every burn has `operator: false`, `exception: null` |
| M8 | 0% (0 of 4) | every burn has `priceRule` median and `xntRule` median |
| M9 | 0 chains skipped; `noMarket` empty; 5 of 5 valued chains carried their L; 0 backlog burns | `chains[].skipped` all false; `chains[].L.nextRule` `carried` on all five (no recorded `liquiditySamples` in the switch window); `burns[].backlog` all false |
| M10 | Held about 27.6 hours; reasons `wallet-share` and five `liquidity-samples-missing` | `publish.gate.releasedAt` 1797859198 − `heldAt` 1797759777 = 99,421 seconds; `gate/epoch-2.json` |
| M11 | 1 leaf: 1 tipped, 0 dust; claims open after 2026-12-23 13:19:59 UTC | `publish.claims` {tipped 1, dust 0, heldUntil 1798031999}; completed claims are counted on X1 once the hold has ended |
| M12 | Not applicable (release 0): no eligible Artifact, nothing paid | `extra-2.json` `totals.release` 0, `totals.budget` 0, `totals.eligibleArtifacts` 0, `pool.open` 0; the first extra epoch has no previous snapshot and pays nothing by rule (REWARDS-V3 section 13) |
| M13 | Benefit 1: cap 28,743,705 lamports, paid 0; benefit 2: paid 0 | `legacy.cap` 28743705 = ⌊114974823 × 2,500 / 10,000⌋, `legacy.paid` 0, `legacy.listing.listed` empty; `extra-2.json` `legacy.paid` 0 |

**Conditions after epoch 2.** None is met: each condition needs several epochs, and epoch 2 is the first v3 epoch. Epoch 2 counts once toward S1 (BSC above 50% of C), once toward S2 (the largest wallet above 60%) and once toward S7 (held for `wallet-share`); S6 does not count the switch epoch.
