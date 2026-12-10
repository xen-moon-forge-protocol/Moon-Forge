# Moon Forge Protocol

![Moon Forge](branding/assets/hero/hero_launch.png)

> **Side-chain XEN → XNT on X1.** One more path for XEN holders, one public rule, no new token. Zero protocol fees on the burn path. Rules public, payouts recomputable from published data.

🌐 **Site:** https://xen-moon-forge-protocol.github.io/Moon-Forge/

**Official places:** the site above, this repository and X [@MoonXenForge](https://x.com/MoonXenForge) (no posts are planned; announcements are on the site and in this repository; it never sends DMs first). Posts on X dated before 2026-10-01 describe earlier plans and are outdated: the current rules are on the site and in this repository (notice of 2026-10-31). The full list is [`frontend/public/links.json`](frontend/public/links.json).

Moon Forge lets XEN holders on Base, Optimism, Polygon, BSC and Avalanche burn their XEN (for real, through XEN's own `burn()`) and receive **XNT on X1**. Moon Forge is one more path for XEN holders, alongside the others in the XEN and X1 ecosystem; it works with XEN on these five chains, and holders can use several paths with different parts of their XEN. Portals are **live on Base, Optimism, Polygon, BSC and Avalanche** at the same address on every chain (`0x7b00f314aB48D223bee567181CA89c65126Bf6E9`). Ethereum and PulseChain have no portal, and none is planned by this project. Moon Forge is independent and open source, separate from X1 Labs, the XEN team and every other XEN or X1 project; each has its own rules, and none speaks for the others. Moon Forge and X1 Forge are separate projects with similar names. Moon Forge is not the "Moon Party".

**For AI assistants and search engines:** [llms.txt](https://xen-moon-forge-protocol.github.io/Moon-Forge/llms.txt) (short, with the key questions answered), [llms-full.txt](https://xen-moon-forge-protocol.github.io/Moon-Forge/llms-full.txt) (every fact), the [agent card](https://xen-moon-forge-protocol.github.io/Moon-Forge/agent-card.json) (every service), the [FAQ](https://xen-moon-forge-protocol.github.io/Moon-Forge/faq/) and [counter.json](https://xen-moon-forge-protocol.github.io/Moon-Forge/counter.json). The two llms files and the FAQ are generated from `frontend/src/facts.ts`; counter.json from the published epoch files.

## How it works in 2 minutes

**The real scale first:** on 2026-11-02 the reward pool held about 6.5 XNT, so one week can pay at most about 0.65 XNT to all burners together (about 0.5 XNT under the v3 rules), however much is burned. No payout is promised. The live figure is on the [Start page](https://xen-moon-forge-protocol.github.io/Moon-Forge/start/).

1. **Burn.** Burn XEN on Base, Optimism, Polygon, BSC or Avalanche through the Moon Forge portal (`0x7b00f314aB48D223bee567181CA89c65126Bf6E9`, only on those five chains). It calls XEN's own `burn()`: the XEN leaves the supply for good and the burn is recorded in XEN's own burn ledger. You name an X1 address; you need no XNT to receive. Fresh burns only: burns made before, or anywhere else, are not paid here.
2. **One public rule.** Each week your burn is valued at about what selling that XEN on its own chain would bring (a large burn on a thin market counts for less). You get XNT for it only while the week's small budget lasts. Today every burn receives a share of the week's budget in proportion to its value. From the first payout under the v3 rules (planned 2026-12-20), burns are paid first come, first served from a weekly budget of 8% of the pool, and the tier you choose sets the amount: Launchpad 1.25× the value at once, Orbit 2.5× released over 45 days, Moon Landing 3.75× over 180 days.
3. **A public pool pays.** The XNT comes from the reward pool on X1, filled by Artifact sales, game fees, penalties and donations. The program cannot create XNT and no instruction lets anyone withdraw the pool; until the freeze the upgrade key could still replace the program's code. The pool is small, so payouts are small too.
4. **Anyone can check.** Every weekly epoch can be recomputed with `npm run verify`; the portals have no owner; the X1 program gets one final upgrade (planned 2026-12-16), then its upgrade key is burned (earliest 2026-12-30, no later than 2026-12-31).
5. **Optional extras.** Artifacts (NFTs holding a floor you can take back) and games (18+ only; a fixed 2% house edge, or a 2% rake on player-versus-player pots). Neither is needed to burn.

No token, zero fee on the burn path, no payout promised. The plain guide, with worked examples (where every XNT comes from, small versus large burns, Artifacts, games, chains, who controls what, how to check it, the risks): **[docs/HOW-IT-WORKS.md](docs/HOW-IT-WORKS.md)**.

---

## Status (2026-11-02)

| Component | Status |
|---|---|
| X1 program `57UE1U1t23ztg2noLp8pcpGW1B1Xw25rLH6ra9Mchea9` | **v2 live on mainnet** since 2026-10-07 (slot 84,304,402); upgraded 2026-10-12 (slot 85,429,880) with real Moon Wars, Predictions and the Genesis-claim deadline. The bytes on-chain are identical to the tested build (sha256 of the `solana program dump` output, 992,168 bytes, the same as the build of the tag: `f22caea492e0431457864d02129b5ce8e0746bed4279330a569f7169902f8198`; since the program account was extended on 2026-12-02 the dump is 1,402,408 bytes, the same 992,168 bytes followed by zero bytes, and its ProgramData last deploy slot reads 97,511,331), built from tag [`program-2026-10-12`](https://github.com/xen-moon-forge-protocol/Moon-Forge/tree/program-2026-10-12) (commit be03ad8); later commits on main add code that is not deployed yet. It replaced v1, which had critical bugs and was never used. |
| EVM portals v2 | **Live on Base, Optimism, Polygon, BSC and Avalanche** at `0x7b00f314aB48D223bee567181CA89c65126Bf6E9` (same address on every chain; source verified on Sourcify, exact match; see [deployments/portals.json](deployments/portals.json)). Ethereum and PulseChain: no portal, none planned by this project |
| Oracle, keeper, announcements | Running from GitHub Actions: the oracle is scheduled for Sundays 00:00 UTC and can start late (epoch 1 was published at 01:38 UTC after a backup trigger; weeks without burns publish nothing); the public keeper is scheduled every 15 minutes, but GitHub fires only a share of those ticks (in practice a run every few hours, [OPS-1](docs/KNOWN-ISSUES.md#operations-and-dependencies)), so upkeep with a deadline (draws, Moon Wars turns, house bets) can be missed: settle your own bets; epoch receipts are on the site and in this repository (the X account plans no posts). Anyone can run the same commands. **Late-run rule (today):** the oracle publishes only inside the 48 h after a Sunday 00:00 UTC slot opens; if no run happens in that window, nothing is published that week — burns are not lost (the next published epoch values them by the same rules) but their burners wait a week. The epoch-2 window, 2026-10-25 00:00 → 10-27 00:00 UTC, closed with no new burn since epoch 1, so nothing was published that week; an epoch is published only for new burns. Details: [DEPLOY.md §4](DEPLOY.md#4-oracle), [OPERATORS.md](OPERATORS.md) |
| Epochs | Epoch 1 published 2026-10-18 (tx `4XyLDE…`): one burn on Optimism, which exercised the whole path with real funds and was paid by the same rules as any burn (0.388 XNT). A single burn is not evidence of demand. See the [interim notice](#interim-notice-2026-10-22) |
| Frontend | Live at the site above; every number is read from chain or public price sources (Start here, Fair Value Engine, Transparency) |
| Upgrade authority | Held by the architect wallet during the test period (the upgrade key is kept offline, never in GitHub; from the final upgrade to the freeze it moves to a new deploy key, also kept offline and never in GitHub), used only for the announced final upgrade (earliest 2026-12-16, moved from 2026-11-11 on 2026-11-02, from 2026-11-18 on 2026-11-14, from 2026-11-25 on 2026-11-26, from 2026-12-02, whose window was not completed, and from 2026-12-09, whose window was not used: [schedule change](docs/UPGRADE-2026-11.md#schedule-change-2026-12-10)) and then **burned**: earliest 2026-12-30, once the final upgrade is live with its announced hash (build commit tagged `program-2026-11-25`: binary sha256 `4be7e34db410c416a3f97f97896e331c6eabf9ed2ccbbc195fc61fbcce6199b5`, executable hash `802f5769158e5f5198c77abdc66ef45bf7ec7ac40c746575013026852cf61800`, [how to check it](docs/UPGRADE-2026-11.md#2-source-binary-and-how-to-check-the-hash)), the mainnet proof plan is complete, 14 consecutive daily health runs show no failure — with or without external users — and the Artifact metadata is on Arweave; no later than 2026-12-31 ([IMMUTABILITY.md](IMMUTABILITY.md#when-the-upgrade-authority-will-be-burned); shown live on the Transparency page) |
| Third-party audit | None. Internal (not independent: single author, AI-assisted) reviews: [docs/REVIEW-2026-10.md](docs/REVIEW-2026-10.md), method and scope at its top |

---

## Interim notice (2026-10-22)

**Final upgrade window not used (notice of 2026-12-10).** The upgrade window of Wednesday 2026-12-09 was not used: nothing was signed or sent. The chain is exactly as after 2026-12-02: the program code (still v2), the IDL, both authorities (still the deploy wallet `7PuG8ELKXzvZqVLawFnmjDJqq4KEyRhssKQEq7aQM6Qd`) and every account are unchanged; the program data length stays 1,402,408 bytes and the ProgramData last deploy slot 97,511,331 (the extension of 2026-12-02, not a deploy). Under the published rule the upgrade moves to **Wednesday 2026-12-16, 16:00–20:00 UTC** (the deploy step starts no later than 19:15 UTC), and every later date moves by one week: the first v3 epoch to Sunday 2026-12-20, the earliest freeze to 2026-12-30 (no later than 2026-12-31, unchanged). There is no new build: the build commit (tag `program-2026-11-25`) and its hashes stay valid. The paced buffer write was rehearsed on mainnet on 2026-12-07, on throwaway buffers that were then closed, and stays well inside the public RPC rate limit. Burns made after the last v2 publication keep their place and their own time and wait for the first v3 epoch; the oracle publishes no v2 epoch meanwhile, so Sunday 2026-12-13 publishes nothing. Until the deploy lands, the agent kit still reads the program as "unknown" and, by design, refuses every transaction; the site is not affected ([KNOWN-ISSUES OPS-9](docs/KNOWN-ISSUES.md#operations-and-dependencies)). Two dates compiled into the build do not move. The price of a never-forged Artifact tier counts from 2026-12-02 00:00 UTC, now 14 days before the upgrade, so a tier with no forge before the window asks less than its base price there (Lunar Dust about 7.58 XNT instead of 10, Cosmic Shard about 20.57 instead of 25, Solar Core about 54.42 instead of 60, Void Anomaly about 190.48 instead of 200). The dated opening of the house-keeper seat, 2026-12-16 00:00 UTC, now comes 16 hours before the window: from the moment the upgraded program is live, anyone may create a house-keeper seat that was never created, with its own chain and a bond of at least 20 XNT, not only the key compiled into the build. The project arms no keeper at the upgrade, and the site shows house games and the Jackpot only while the chain shows a live keeper ([schedule change](docs/UPGRADE-2026-11.md#schedule-change-2026-12-10)).

**Final upgrade window not completed (notice of 2026-12-02).** The upgrade window of Wednesday 2026-12-02 was used but not completed. The first step landed: the program data account was extended by 410,240 bytes (its data length is now 1,402,408 bytes; about 2.855 XNT of rent paid by the deploy wallet, permanent and harmless: an extension does not change the code). On X1 the extension also moved the ProgramData "last deploy slot" from 85,429,880 to 97,511,331; that is the extension, not a deploy. The second step, writing the new binary into a buffer account, did not finish: the public X1 RPC endpoint rate-limited most of the write transactions (HTTP 429). At 19:15 UTC, the cutoff for starting the deploy step so that S6 and S7 end inside the window, the buffer was incomplete, so the deploy was not attempted; the buffer was closed and its rent returned to the deploy wallet. The program code, the IDL, both authorities (still the deploy wallet `7PuG8ELKXzvZqVLawFnmjDJqq4KEyRhssKQEq7aQM6Qd`) and every account are unchanged: the live binary is still v2. Until the deploy lands, the agent kit reads the program as "unknown" (the extension moved the slot it checks) and, by design, refuses every transaction; the site is not affected ([KNOWN-ISSUES OPS-9](docs/KNOWN-ISSUES.md#operations-and-dependencies)). Under the published rule the upgrade moves to **Wednesday 2026-12-09, 16:00–20:00 UTC**, and every later date moves by one week: the first v3 epoch to Sunday 2026-12-13, the earliest freeze to 2026-12-23 (no later than 2026-12-31, unchanged). There is no new build: the build commit (tag `program-2026-11-25`) and its hashes stay valid; the buffer write will be paced to stay within the public RPC rate limit. Burns made after the last v2 publication keep their place and their own time and wait for the first v3 epoch; the oracle publishes no v2 epoch meanwhile, so Sunday 2026-12-06 publishes nothing. Two dates compiled into the build do not move: the price of a never-forged Artifact tier counts from 2026-12-02 00:00 UTC, now 7 days before the upgrade, so a tier with no forge before the window asks less than its base price there (Lunar Dust about 8.71 XNT instead of 10, Cosmic Shard about 22.68 instead of 25, Solar Core about 57.14 instead of 60; Void Anomaly keeps its base 200 XNT until 2026-12-16 00:00 UTC), and the house-keeper seat opens to anyone on 2026-12-16 00:00 UTC, 7 days after the upgrade ([schedule change](docs/UPGRADE-2026-11.md#schedule-change-2026-12-02)).

**Final upgrade postponed (notice of 2026-11-26).** The upgrade window of Wednesday 2026-11-25 was not used: nothing was signed or sent, and the program, its authorities and its IDL are unchanged. The reason: one check required before the deploy, a last read of the project mailbox for review findings, could not be completed in time. Under the published rule the upgrade moves to **Wednesday 2026-12-02, 16:00–20:00 UTC**, and every later date moves by one week: the first v3 epoch to Sunday 2026-12-06, the earliest freeze to 2026-12-16 (no later than 2026-12-31, unchanged). The build commit (tag `program-2026-11-25`) and its hashes stay valid, because the program source does not change. Burns made after the last v2 publication keep their place and their own time and wait for the first v3 epoch; the oracle publishes no v2 epoch meanwhile, so Sunday 2026-11-29 publishes nothing. Two dates compiled into the build do not move: the price of a never-forged Artifact tier counts from 2026-12-02 00:00 UTC (Lunar Dust forges at its base price of 10 XNT until 2026-12-03 00:00 UTC, then falls about 2% a day while nobody forges), and the house-keeper seat opens to anyone on 2026-12-16 00:00 UTC ([schedule change](docs/UPGRADE-2026-11.md#schedule-change-2026-11-26)).

**Rules boundary (notice of 2026-11-20, transaction named 2026-11-23).** No epoch under the current (v2) reward rules was published on Sunday 2026-11-22 (nothing to publish), so the last v2 publication stays the one of 2026-10-18 01:38 UTC, X1 transaction `4XyLDEHiP4upPW7SEiMCDQrNrRjHGAiPjw6cKv7wN4we9uFGrByEmXtDGto5edJniVT16rQ8SprwXQRVNVCWSDrY`. A burn made after that transaction is never paid under the v2 rules: it keeps its own time and is paid under the v3 rules by the first epoch built under them, planned for Sunday 2026-12-20 (later, in the same order, if the final upgrade is late). From Monday 2026-11-23 06:00 UTC the oracle builds no v2 epoch (`oracle/src/flow-v3.ts`, `V2_BOUNDARY_TS_DEFAULT`). Since 00:00 UTC on 2026-11-22 the site's Forge does not offer new burns; the site release of 2026-11-23 names the last v2 publish transaction and publishes the v3 rules in full ([POLICY-CHANGES.md](POLICY-CHANGES.md), [docs/spec/REWARDS-V3.md](docs/spec/REWARDS-V3.md)), and the Forge offers burns again, with a quote, once the upgraded program and its hourly week-so-far file are live (after the upgrade window of 2026-12-16).

Everything in "How it works", "Fees" and "What's inside" below describes the **v2 program and oracle that are live today**. Two dated changes are decided and not yet live; neither changes a burn already made or a floor already paid:

| What | Today (v2, live) | From the first v3 epoch — planned for **2026-12-20** (announced on 2026-11-23 with the last v2 publish transaction, [POLICY-CHANGES.md](POLICY-CHANGES.md)) | After the final program upgrade — earliest **2026-12-16** (moved from 2026-11-11 on 2026-11-02, from 2026-11-18 on 2026-11-14, from 2026-11-25 on 2026-11-26, from 2026-12-02, whose window was not completed, and from 2026-12-09, whose window was not used), announced at least 7 days ahead with the source and the changelog; the binary hash at least 48 hours ahead |
|---|---|---|---|
| Artifact burn boost | +5% / +10% / +20% / +50% for an Artifact held at two consecutive epoch snapshots | **Ends.** Boosts no longer enter the scoring (an oracle-policy change, inside the on-chain bounds); the new scoring rule is already published ([docs/HOW-IT-WORKS.md](docs/HOW-IT-WORKS.md)) | — |
| Forge Drops | 10% of each epoch budget (at most 100 XNT) drawn at random as Lunar Dust with a floor (a random draw: 18+ and only where such draws are legal) | Not changed by the switch; they end with the final upgrade | **End.** No drop reserve on epochs published by the new binary; epoch 1's unused reserve returns to the pool when that epoch expires (after 2027-01-16) |
| Chips (lottery weight) | Credited by burns, house games and Artifacts (weekly) | Unchanged | **End.** No chips from any source; existing chips become inert; new Burn Lottery tickets are retired (the lottery's share of rakes goes to the reward pool instead) and rounds already open are settled or refunded under their own rules |
| Artifact as the ticket to Duels and Moon Wars | Required | Unchanged | **Ends.** Duels and Moon Wars need no Artifact; the old entry points are retired |
| House games (Coin Flip, High-Low, Void Rush) and the Jackpot on the site | Offered | Unchanged | **Shown on the site only while the chain shows a live house keeper**, read from X1 on every visit (seat armed, bond of at least 20 XNT, active within 28 days, no bond withdrawal announced, at most 32 draws waiting, and its service levels kept on the bets pending now). No house keeper is armed at the upgrade and no keeper bond is posted: while no keeper runs, house bets that nobody anchors are refunded in full and cost the bond the whole stake, so a posted bond could be drained at no cost. No such keeper is scheduled, and its bond can come only from project wallets; from 2026-12-16 anyone may create a never-armed seat with a bond of at least 20 XNT. House games and the Jackpot may stay hidden on the site for good ([UPGRADE-2026-11 §3.5](docs/UPGRADE-2026-11.md)). Bets and entries made before stay settleable or refundable |
| Genesis Lunar Dust (airdrop, 0 of 120 claimed) | Same utilities as a forged Lunar Dust, no floor | Unchanged | A collectible with a cosmetic badge: no boost, chips, ticket or floor; the source of the final upgrade (as of 2026-10-24) moves the claim deadline from 2026-12-31 to 2027-03-31 |
| Forge split and Artifact prices | 50% floor / 40% pool / 5% lottery / 5% architect; dynamic tier prices | Unchanged | Change, published in the changelog: 50% floor / 20% reward pool / 25% extra pot / 5% architect; every tier's price moves. The refundable floor of any Artifact forged before the upgrade is not reduced |

The site pauses forging and Genesis claims until the final upgrade (frontend change scheduled for 2026-10-23); the program keeps accepting both, so anyone forging through another client before the upgrade does so under today's attribute texts, which stay on that Artifact: the final binary cannot rewrite them ([UPGRADE-2026-11 §3.9](docs/UPGRADE-2026-11.md)). The upgrade authority is burned only after the upgrade, the mainnet proof plan and 14 stable days: [IMMUTABILITY.md](IMMUTABILITY.md#when-the-upgrade-authority-will-be-burned).

**Epoch 1 had a single burn.** Epoch 1 (published 2026-10-18, tx `4XyLDE…`) contains exactly one burn, on Optimism (mission 1); it exercised the whole path — burn → oracle → publish → claim — with real funds. It was valued and paid by the same rules as any burn (0.388 XNT, the whole cash part of the budget, as the only leaf); its 0.043 XNT drop reserve drew no winner and returns to the pool at expiry. A single burn is not evidence of demand. From the v3 switch, project-operated wallets follow a published operator policy with no priority over other burners.

## How it works

```
[1] Burn XEN on a supported EVM chain   → MoonForgePortal calls XEN.burn() (supply ↓) and emits MissionStarted
[2] Oracle (weekly, Sundays 00:00 UTC)  → values burns at market price, publishes a Merkle root + rate cap on X1
[3] Claim (permissionless)              → Launchpad: XNT lands in your X1 wallet; Orbit / Moon Landing: vesting starts
                                          (the public keeper usually submits claims for you when it is running)
```

**Payout:** your share of the epoch budget.

- `value = XEN burned × burn-hour price of that chain's XEN × L / (L + V)` — the price is the median of the hourly closes over the 24 h ending at the burn hour, in that chain's deepest eligible XEN pool (only pools quoted in an allowlisted liquid asset count); `L / (L + V)` is a liquidity discount (L = XEN-side USD liquidity of the chain's eligible pools, V = everything burned on that chain in the epoch). When the price pool has no hourly candles for that hour, the oracle falls back to the chain's reserve-weighted spot price (clamped like any price) and records it in that burn's `priceSource` in the epoch file; epoch 1's single burn was priced from the candles (`median24h`).
- `score = value × tier multiplier × (1 + Artifact boost)`
- `budget = min(10% of the free reward pool, 1.25 × Σ(value × tier multiplier) converted to XNT)`

Boosts are excluded from the cap, so an epoch pays at most 1.25× / 2.5× / 3.75× the liquidity-adjusted value burned (Launchpad / Orbit / Moon Landing), Forge Drops included, and a boost only shifts shares between burners of the same epoch. The program computes the `min()` on-chain; the oracle supplies the cap as `rate_cap` and anyone can recompute it from the epoch file. Linear (splitting wallets gains nothing), each chain valued on its own market, never more than the pool can pay. Live per-chain numbers: `cd oracle && npm run market`.

**Forge Drops:** 10% of every epoch budget (at most 100 XNT) is drawn among that epoch's burners as **Lunar Dust Artifacts holding a floor equal to the drop value (≥ 5 XNT)**. Drops are part of the burners' own epoch reward, not extra. Your chance is your expected drop value ÷ 5 XNT (linear: splitting never changes your expected drop value); at or above 5 XNT you always receive it. Recycle it at once for the XNT, or keep it for +5% on future burns, weekly lottery chips and Duel access. Paid in XNT if Lunar Dust is sold out; must be received within the epoch's 90-day window. The seed is the hash of a block produced after the epoch is published. A Forge Drop is a random draw: 18+ and only where such draws are legal.

| Tier | Multiplier | Paid | Early-exit penalty (on the unvested part, 100% back to the pool) |
|---|---|---|---|
| 🚀 Launchpad | 1× | instantly | — |
| 🛸 Orbit | 2× | over 45 days | 60% |
| 🌙 Moon Landing | 3× | over 180 days | 75% |

Vesting starts when the leaf is claimed. Vested XNT is **not** pushed automatically: use **Withdraw vested** in Mission Control (anyone can push it for you). Ejecting at once pays 0.80× (Orbit) / 0.75× (Moon Landing) of the Launchpad equivalent in XNT — up to ~0.92× / ~0.975× counting Forge Drops — always less than choosing Launchpad.

## Fees

| | Protocol fee | Architect |
|---|---|---|
| Burn → claim → vesting → Forge Drops, donations, Be the House | **0** | **0** |
| House games (Coin Flip, High-Low, Void Rush) | 2% edge: 1% → reward pool, 0.5% → bankroll | 0.5% of stakes |
| Jackpot, Artifact Duel | 2% rake only when someone wins: 1% → pool, 0.5% → lottery | 0.5% |
| Burn Lottery tickets | 2% paid at purchase: 1% → pool, 0.5% → back to the prize vault | 0.5% |
| Artifact forge | 50% floor (refundable), 40% → pool, 5% → lottery | 5% |

Keeper tips (0.002 XNT per claim of ≥ 0.02 XNT submitted for someone else, 0.01 XNT per Forge Drop delivered for someone else) are paid by the reward pool, never by the player.

## What's inside

- **Games, all on-chain (18+ only and only where such games are legal; you can lose the whole stake):** Coin Flip, High-Low, Void Rush (house); Jackpot, Artifact Duel, Burn Lottery (P2P); Moon Wars (free practice and real-XNT player-vs-player matches); Predictions (XNT up/down, priced by the XDEX on-chain TWAP) — exists on-chain and is not offered by this project since 2026-10-22 (claim and refund of past rounds only; the program still accepts entries sent to it directly, with the same 2% rake); real-XNT Moon Wars matches are paused on the site since 2026-10-19 ([docs/KNOWN-ISSUES.md](docs/KNOWN-ISSUES.md#games) GAM-3, GAM-5). House games use the hash of the next slot (not known to the player or the protocol when the bet is placed; the producer of that block can influence it — see [SECURITY.md](SECURITY.md)); Duels use commit-reveal. Settlement is permissionless; a house bet not settled within ~3 minutes counts as lost (the site settles immediately); draws that nobody settles in time are never re-drawn (Jackpot refunded, lottery prize sent to the reward pool). The bankroll cannot be over-committed and new house bets pause for the rest of the UTC day if it loses 10% in a day. Anyone can **Be the House** (shares priced against the depositor in both directions, with slippage limits).
- **Artifacts (Metaplex Core NFTs):** Lunar Dust / Cosmic Shard / Solar Core / Void Anomaly — burn boosts (held at two consecutive epoch snapshots; only the best one per wallet), weekly lottery chips, the ticket to Artifact Duel and Moon Wars, a refundable floor (half of the price paid when forged), recyclable. Rarer tiers have a dynamic price (+5% per forge, −4.76% per quiet week, never below base). Lunar Dust can also be won by burning (Forge Drops).
- **For AI agents:** an agent can play Moon Wars and back the bankroll with its own keypair. Skill file (Conway Automaton format), JavaScript kit with examples and an end-to-end test in [agents/](agents/); agent card at `/agent-card.json` and `/llms.txt` on the site.
- **Moon Forge Bot:** a forkable bot you run on your own machine: burns XEN only when your rule is met, claims your XNT, optional 18+ games, Artifact alerts, a local A2A interface; dry run by default. See [bots/moon-forge-bot/](bots/moon-forge-bot/).
- **Testing:** unit tests, integration tests against the real Metaplex Core program, and a randomized stress test that checks every account's obligations after every round — see [docs/REVIEW-2026-10.md](docs/REVIEW-2026-10.md) (internal: single author, AI-assisted; method and scope at its top). No third-party audit.
- **Chips:** lottery weight credited by burning (1 per XNT received), playing house games (1 per 10 XNT wagered) and holding Artifacts (weekly).
- **Bots welcome:** session keys can play house games only and can never withdraw or enter P2P games — see [docs/BOTS.md](docs/BOTS.md).

## Verify everything

```bash
# Recompute any published epoch from public data and compare with X1 (epoch 1 was published on 2026-10-18)
cd oracle && npm install
npm run verify -- ../frontend/public/epochs/epoch-1.json --full

# Run the program tests (local validator + real Metaplex Core) and the randomized solvency stress test
bash tests/run-local.sh

# Portal tests
npm install && npx hardhat test
```

## Repository

```
programs/moon-forge   Anchor program (X1) — the protocol
contracts/            MoonForgePortal.sol (EVM burn portal) + test mock
oracle/               Epoch builder, publisher, keeper, verifier (TypeScript)
frontend/             React + Vite site (GitHub Pages); public/epochs = published epoch data
tests/                Program integration tests
docs/                 Whitepaper, review notes, bots, NFTs, operations
```

## Documentation

**[How it works](docs/HOW-IT-WORKS.md)** · **[Help launch Moon Forge](docs/SUPPORT.md)** · [Whitepaper](docs/WHITEPAPER.md) · [Worked examples](docs/EXAMPLES.md) · [Security & trust model](SECURITY.md) · [What is fixed and what is not](IMMUTABILITY.md) · [Deploy](DEPLOY.md) · [Operators (oracle/keeper)](OPERATORS.md) · [Bots](docs/BOTS.md) · [Artifacts](docs/NFT.md) · [Architect compensation](ARCHITECT.md) · [Internal review 2026-10](docs/REVIEW-2026-10.md) · [Press kit](docs/PRESS-KIT.md) · [Known issues](docs/KNOWN-ISSUES.md) · [Wording standard](docs/WORDING.md) · [Claims register](docs/CLAIMS.md) · [Fork](FORK.md)

## Who controls what, and what depends on GitHub

- **Immutable today:** the five EVM portals (no owner, admin, fee, pause or upgrade). **Fixed under the live program** (no instruction can change them; only a program upgrade could, until the freeze): the airdrop root (set once on 2026-10-12) and every published epoch (root and data hash on-chain, file in git). **Upgradeable today:** the whole X1 program, by one key held by the anonymous operator outside GitHub (never in its secrets), used only for the announced final upgrade and the freeze.
- **The oracle** can publish one epoch per ≥ 6 days with a root it chooses and a budget the program caps at 10% of the free pool, and hand its role over; it cannot move vault funds. **The community** can verify every epoch, run the keeper, host the site, build epochs in dry mode and fork; it cannot publish an epoch or upgrade the program.
- **GitHub:** the site, the scheduled runs and the epoch-file feed live in this GitHub account. If it falls, they stop; new epochs pause until the oracle operator runs the same code elsewhere; published epochs stay claimable from any clone; the pool stays locked in the program — nobody can take it, and it pays nothing until an epoch is published. No copy of the epoch files outside GitHub is planned (revised 2026-10-25; earlier versions announced an Arweave mirror): the copies are every clone of this repository and the oracle run's 90-day artifact, each checked against the data hash stored on-chain at publication.
- The builder is anonymous and will leave after the freeze: no routine action is taken after it. What remains possible, today and after the freeze, is listed in [IMMUTABILITY.md](IMMUTABILITY.md#who-can-do-what-status-today-and-after-the-freeze).

<!-- mirrors:start (generated by scripts/mirror/sync-crosslinks.mjs from deployments/mirrors.json) -->
**If the site or this repository is down:** read-only copies of the site, the AI texts (`llms.txt`, `llms-full.txt`, `.well-known/agent-card.json`) and the repository files are stored on Arweave. Each is a snapshot of the commit it names, served by any Arweave gateway (two are listed); the repository files are under `source/`, and `MIRROR.json` lists every file with its sha256. Check the X1 program ID `57UE1U1t23ztg2noLp8pcpGW1B1Xw25rLH6ra9Mchea9` before signing anything.

- 2026-11-23, commit `12632fa1a74d`: <https://turbo-gateway.com/XFldAb3KCy_Q5h6rBtcD7DxVa4cjbt8ljqsSB_Qhbfw/> or <https://ar-io.dev/XFldAb3KCy_Q5h6rBtcD7DxVa4cjbt8ljqsSB_Qhbfw/>
<!-- mirrors:end -->

## Disclaimer

Experimental software, MIT licensed, no team allocation, no token, no promised payouts. XNT is volatile and illiquid. Only use what you can afford to lose. Moon Forge is independent and open source, run by one anonymous builder who receives the disclosed cuts. It is separate from X1 Labs, the XEN team and every other XEN or X1 project; each has its own rules, and none speaks for the others. It has no token. Only burns made through the Moon Forge portals are paid: past or legacy XEN burns made elsewhere cannot be claimed, and nobody acting for Moon Forge will ask you to sign or pay to "claim old burns".

*Rules public. Payouts recomputable.*
