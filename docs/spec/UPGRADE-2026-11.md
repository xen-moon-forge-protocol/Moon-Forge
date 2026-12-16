# Final program upgrade: technical specification

*Status 2026-12-16: deployed on 2026-12-16 (transaction `2eyNvxorCMAtoc52YhcDk95b1Exbh3L2V5fdDybszSziGevxmZgiqbWZdfBNcgMYmGf6txAC272FdouErMZ2moAM`, slot 100797580, executable hash `802f5769158e5f5198c77abdc66ef45bf7ec7ac40c746575013026852cf61800`, source `a318c7a`, tag `program-2026-11-25`; the program account was extended to the binary's size on 2026-12-02). The program is upgradeable until the freeze (earliest 2026-12-30, no later than 2026-12-31). This file describes the program as deployed; the announcement with the review procedure, the changelog and the exit table is [UPGRADE-2026-11.md](../UPGRADE-2026-11.md).*

Program `57UE1U1t23ztg2noLp8pcpGW1B1Xw25rLH6ra9Mchea9`, Anchor 0.32.1, X1 mainnet. The source of truth is the code: `programs/moon-forge/src/` at the commit above. Where this file and the code differ, the code wins and this file is wrong.

## 1. Design rules the upgrade keeps

- No existing account grows or moves a field: `Config` 458 bytes, `PlayerState` 129, `Epoch` 207, `ArtifactRecord` 71, and every other live layout are unchanged (compile-time size asserts). New state lives only in new accounts.
- Every live discriminator, PDA seed, Merkle leaf domain (`MOONFORGE_V2_CLAIM`, `MOONFORGE_V2_AIRDROP`) and error code 6000–6063 is unchanged; new codes are appended.
- `publish_epoch` keeps its 108-byte interface; the budget is still `min(10% of the free reward pool, total_score × rate_cap)`, at least 6 days apart, and the oracle allowance (D-47) is paid inside the same 10% bound. Round 4 (2026-10-25) lets it accept an empty base epoch, a heartbeat (`epoch_shape` in forge.rs: total score 0, no leaves, rate cap 0 and a zero root; any other zero is still `EmptyEpoch`), with budget 0 even from an empty pool; a heartbeat that survives its hold keeps the oracle seat alive in a week without burns. A void of a heartbeat by anyone but the cold key needs `SEAT_BOND_MIN` (1 XNT) and gives no takeover priority (seat.rs, r4-fix).
- Retired entry points keep their discriminator and account list and return a named error, so an old client fails readably.
- The mainnet build refuses, at compile time, a placeholder or published test key for `INITIAL_KEEPER` and `SEAT_COLD_INITIAL`, a cold key equal to the oracle, architect or keeper key, and a `METADATA_BASE_URI` that is not a final Arweave path.
- No migration and no realloc. First-run accounts are created by permissionless instructions (section 8).

## 2. Counts

<!-- gen:counts:start -->
- Instructions: **92** = 59 live + 33 new; 6 of the live ones keep their discriminator and accounts but only return an error.
- Accounts: **23** (18 live, none of them changes size; 5 new).
- Events: **39** (21 live, 18 new).
- Errors: **101**, codes 6000–6100 (codes 6000–6063 unchanged, new codes appended after them).
<!-- gen:counts:end -->

<!-- gen:idl:start -->
Generated from `frontend/src/idl/moon_forge.v3.json` (sha256 `9617cd5eaf80168026957ae77396fc72497e9c154de2f55432b0f571e793a72f`) and the instruction order of `programs/moon-forge/src/lib.rs`. The IDL published on-chain at the upgrade is the S2 build (`anchor idl build --no-docs`), sha256 9617cd5eaf80168026957ae77396fc72497e9c154de2f55432b0f571e793a72f; it is the file these tables are generated from (regenerated and checked on 2026-11-29).
<!-- gen:idl:end -->

## 3. Constants

Values of `programs/moon-forge/src/constants.rs` in the mainnet build. `DAY` = 86,400 s. "OD-n" refers to the dated project decision sheet ([decisions/2026-11-OD-SHEET.md](../decisions/2026-11-OD-SHEET.md)).

| Area | Constant | Before | After | Source |
|---|---|---|---|---|
| Claims | `EPOCH_BUDGET_BPS`, `MIN_EPOCH_INTERVAL`, `CLAIM_WINDOW` | 10%, 6 d, 90 d | unchanged | — |
| Claims | `CLAIM_HOLD` | — | 2 d (48 h); asserted < `MIN_EPOCH_INTERVAL` and < `CLAIM_WINDOW` | OD-17 |
| Claims | `KEEPER_TIP` | 0.002 XNT | unchanged | — |
| Claims | `KEEPER_TIP_MIN_CLAIM` | 0.02 XNT | 0.2 XNT; no tip when the payer is the player or `config.oracle` | spec S6 |
| Claims | `LEAF_DOMAIN_EXTRA` | — | `MOONFORGE_V3_EXTRA` | — |
| Oracle | `ORACLE_TOPUP_TARGET`, `ORACLE_TOPUP_MAX`, `ORACLE_ALLOWANCE_BOUND_BPS` | — | 0.25 XNT; 0.05 XNT; 1,000 bps of the 10% bound (1% of the free pool): the Epoch rent back + a top-up toward 0.25 XNT of at most 0.05 XNT, only from what the budget leaves of the bound, nothing while the oracle is the payee | D-47 |
| Drops | `DROP_*` | live | kept only to settle epochs published by the v2 program; `publish_epoch` writes a reserve of 0 | OD-18 |
| Chips | `CHIP_PER_CLAIMED`, `CHIP_PER_WAGERED` | 1 per XNT claimed, 1 per 10 XNT wagered | no consumer: no instruction grants chips | OD-27, ECO-3 |
| House | `HOUSE_EDGE_BPS` (pool / architect / bankroll) | 2% (1% / 0.5% / 0.5%) | unchanged | — |
| House | `MAX_EXPOSURE_BPS` | 0.25% of the free bankroll per bet | unchanged | — |
| House | `MAX_TOTAL_EXPOSURE_BPS` | 20% | 5% | OD-1 |
| House | `MAX_DAILY_LOSS_BPS` | 10%, checked before open bets | 3% per UTC day against the optimistic value, every open bet counted as won | OD-1 |
| House | `MAX_WEEKLY_LOSS_BPS`, `WEEK_WINDOW` | — | 15% over 7 days | OD-1 |
| Keeper | `KEEPER_BOND_MIN` | — | 20 XNT (≥ `JACKPOT_MAX_POT`, asserted) | OD-2, OD-25 |
| Keeper | `KEEPER_NOTICE` | — | 7 d (hand-over and bond withdrawal) | OD-25 |
| Keeper | `KEEPER_DEAD_DELAY` | — | 28 d | OD-25 |
| Keeper | `KEEPER_STALL_SLOTS` | — | 235,000 slots (≈ 1 day at 0.3678 s per slot) | OD-31 |
| Keeper | `KEEPER_SETTLE_TIP` | — | 0.0005 XNT per bet settled by `settle_bet_v2`, at most half of that bet's pool share (0.5% of the stake) and the free pool, to `keeper_seat.keeper`; never on a refund, a stall or a skipped position | G-2 (round 4) |
| Keeper | `KEEPER_MAX_CHAIN` | — | 2^24 − 1 positions | — |
| Keeper | `KEEPER_OPEN_TS` | — | 1,797,379,200 (2026-12-16 00:00 UTC: the window of 2026-11-18 + 28 days, kept unchanged for the windows of 2026-11-25, 2026-12-02, 2026-12-09 and 2026-12-16, 16 hours before the upgrade): before it only `INITIAL_KEEPER` can create the keeper seat; from it, if the seat was never created, the signer of the first `arm_keeper` becomes the keeper (own chain, bond ≥ `KEEPER_BOND_MIN`); an existing seat is never affected | amendment of 2026-11-02 ([UPGRADE-2026-11.md](../UPGRADE-2026-11.md#311-amendment-of-2026-11-02)) |
| Randomness | `SLOT_HASH_MAX_AGE` | — | 235,000 slots (= `KEEPER_STALL_SLOTS`; asserted ≥ 2 × 512): every SlotHashes read treats a target slot older than this as expired, whatever the sysvar holds | amendment of 2026-11-02 |
| P2P | `P2P_RAKE_BPS` (pool / architect / lottery) | 2% (1% / 0.5% / 0.5%) | 2% (1.5% / 0.5% / 0) | OD-27 |
| P2P | `JACKPOT_MAX_POT`, `JACKPOT_MAX_BACKLOG` | — | 20 XNT; 32 unrevealed positions | OD-2 |
| P2P | `DUEL_JOIN_REVEAL_WINDOW`, `P2P_OFFER_TTL` | — | 600 s; 24 h | OD-5 |
| Moon Wars | `WAR_SEED_WINDOW`, `WAR_REVEAL_WINDOW`, `WAR_FIRST_TURN_GRACE`, `WAR_TURN_FREE`, `WAR_TIME_BANK` | — | 600 s, 120 s, 600 s, 30 s, 300 s | OD-12 |
| Moon Wars | `WAR_TURN_TIMEOUT` | 120 s | 120 s for matches started before the upgrade | — |
| Predictions | v2 schedule: `PRED_PERIOD`, `PRED_LOCK_OFFSET`, `PRED_TWAP_WINDOW`, `PRED_MAX_GAP`, `PRED_HORIZON` | v1: 15-min TWAP, 24 h horizon | 1 d; lock 14:00 UTC; 1,200 s; 300 s; 79,200 s (end 12:00 UTC the next day) | OD-6 |
| Predictions | `PRED_MAX_POT`, `PRED_MAX_SIDE`, `PRED_MIN_MOVE_BPS` | 200 XNT pot | 200 XNT; 100 XNT per side; a move below 1% is a no contest | OD-6 |
| Be the House | `HOUSE_WITHDRAW_DELAY`, `HOUSE_WITHDRAW_WINDOW` | 24 h, — | 24 h, then usable for 24 h | OD-8 |
| Artifacts | `ARTIFACT_SUPPLY`, `ARTIFACT_PRICE` (base) | 600/300/90/10; 10/25/60/200 XNT | unchanged | — |
| Artifacts | `PRICE_UP_NUM/DEN` | +5% (Lunar Dust fixed) | +2% Lunar Dust, +5% the others | OD-23 |
| Artifacts | `PRICE_DECAY_PERIOD` | 7 d (Lunar Dust fixed) | 1 / 3 / 7 / 14 d | OD-23 |
| Artifacts | `MIN_PRICE_BPS` | 100% of base | 30% / 50% / 50% / 50% (3 / 12.5 / 30 / 100 XNT) | OD-23 |
| Artifacts | `MAX_PRICE_MULTIPLE` | 100× | 10× | OD-23 |
| Artifacts | `PRICE_MAX_STEPS`, `PRICE_LAUNCH_TS` | — | 180; 2026-12-02 00:00 UTC | OD-23 |
| Artifacts | `FORGE_BACKING / POOL / EXTRA / DRAW / ARCHITECT_BPS` | 50 / 40 / — / 5 / 5% | 50 / 20 / 25 / 0 / 5% (sum asserted) | OD-13 |
| Artifacts | `ARTIFACT_WEEKLY_CHIPS` | 5 / 15 / 40 / 150 | 0 / 0 / 0 / 0 | OD-27 |
| Artifacts | `SECONDARY_ROYALTY_BPS`, `AIRDROP_MAX`, `AIRDROP_DEADLINE` | 5%, 120, 2027-01-01 00:00 UTC | 5%, 120, 2027-03-31 | — |
| Extra pot | `EXTRA_RELEASE_BPS`, `EXTRA_BACKING_BOUND_BPS`, `EXTRA_MAX_LEAVES` | — | 8% of the free pot; 4% of the live forged floors (`live_forged_backing`, which counts only Artifacts forged after the upgrade, + floors out since the last publish) per week; 1,000 leaves (= Σ supply, asserted) | OD-13, OD-14 |
| Extra pot | `EXTRA_WEEK`, `EXTRA_WEEK_SLACK`, `EXTRA_MAX_WEEKS` | — | 7 d, 6 h, 13 | — |
| Oracle seat | `DEAD_SEAT_DELAY`, `SEAT_PRIORITY_WINDOW` | — | 28 d, 24 h | OD-17, OD-21 |
| Oracle seat | `VOID_BOND_BPS`, `VOID_BOND_MIN` | — | 10% of the epoch's budget + drop reserve (an extra epoch: of the larger of its own and the base epoch's), at least 0.05 XNT; `SEAT_BOND_MIN` (1 XNT) for an epoch whose full budget is 0; paid to the reward pool whether the epoch was wrong or not (the cold key voids for free) | OD-17 |
| Oracle seat | `SEAT_BOND_BPS`, `SEAT_BOND_MIN` | — | 10% of the free reward pool, at least 1 XNT | OD-17 |
| Market | `MARKET_ROYALTY_BPS`, `MARKET_POOL_BPS`, `MARKET_MIN_PRICE`, `MARKET_MAX_LISTING` | — | 5% to the architect, 2% to the base pot, 0.1 XNT, 90 d | OD-24 |
| Metadata | `METADATA_BASE_URI` | the site's `/nft/` folder | `https://turbo-gateway.com/MiZZ0Y4GM4YLtuYLPLfT8zGYJCyUQEKuBhWfm2eR6FU/` | OD-10 |
| Artifacts | `MPL_CORE_ID`, `MPL_CORE_PROGRAMDATA` | `CoREENxT6tW1HoK8ypY1SxRMZTcVPm7R94rH4PZNhX7d`; — | unchanged; `9ZC25KLUrfgSoFVgjE1rrydZBbZns58UXi8A8ZhTdGfr` (Core's ProgramData account under the upgradeable loader, read only by the Core-closed hatch of `recycle_artifact`) | amendment of 2026-11-02 |
| Identities | `INITIAL_KEEPER`, `SEAT_COLD_INITIAL`, `SEAT_REFUND_INITIAL` | — | `XjMMmtbDN1zFiVoihyRjwdFXiyxXX5wegNWeeSQ2YFN`, `2jYC9zxXL8zPXi5J3Yfu3irVEHK3PpBwJGc8FtfCDXq1`, `2jYC9zxXL8zPXi5J3Yfu3irVEHK3PpBwJGc8FtfCDXq1` | OD-25, OD-16, OD-20 |

## 4. New accounts and PDAs

| Account | Seeds | Address | Size | Created by |
|---|---|---|---|---|
| `OracleSeat` | `["oracle_seat"]` | `EQ5BTUsYou2ndMw8SXdJVwNSz4nLABSuX6WxwT2doVGq` | 157 B | `init_seat`, once, anyone |
| `ExtraState` | `["extra_state"]` | `FF4CHxw1XgCMYv9Q48yB8qX4W19oDcGK2wrqZhEEvYrE` | 90 B | `init_extra`, once, anyone |
| `extra_vault` (lamports, program-owned) | `["extra_vault"]` | `GRGxMQDjNg4DwoL69y2p1x14fSzeaKeCHVLkAb67Z9d2` | 8 B | `init_extra` |
| `ExtraEpoch` | `["extra_epoch", u64 LE id]` | one per extra epoch | 275 B (claim bitmap of 125 bytes) | `publish_extra_epoch` (oracle pays the rent; refunded at close) |
| `Listing` | `["listing", asset]` | one per listed Artifact | 130 B | `list_artifact` (seller pays the rent; refunded at delist, sale or close) |
| `HouseKeeper` | `["house_keeper"]` | `Hb8Er2uoJKEWDgkJPncFQa5sVidqr34NEatqEDqnhj85` | 213 B, plus the bond as lamports | `arm_keeper` |

<!-- gen:accounts:start -->
| Account | Discriminator | Size (bytes, with the 8-byte discriminator) | Status |
|---|---|---|---|
| `AirdropReceipt` | `6c4edd03400edb5f` | 73 | live, unchanged size |
| `ArtifactRecord` | `2d74f42ee467870e` | 71 | live, unchanged size |
| `Bet` | `9317233b0f4b9b20` | 179 | live, unchanged size |
| `ClaimReceipt` | `dfe90be57ca5cf1c` | 90 | live, unchanged size |
| `Config` | `9b0caae01efacc82` | 458 | live, unchanged size |
| `DrawEntry` | `9a67914db9e40fc7` | 101 | live, unchanged size |
| `DrawRound` | `6c472df8b8901d04` | 102 | live, unchanged size |
| `DropReceipt` | `5a63725239acc420` | 90 | live, unchanged size |
| `Duel` | `7ee5d23cb1877ce0` | 196 | live, unchanged size |
| `Epoch` | `5d537859978a986c` | 207 | live, unchanged size |
| `ExtraEpoch` | `22c8264cc3930863` | 275 | new |
| `ExtraState` | `ee1f1b1bec696daa` | 90 | new |
| `HouseKeeper` | `00b138e7b7a5538e` | 213 | new |
| `HouseShare` | `d3c0994e185d0453` | 65 | live, unchanged size |
| `JackpotEntry` | `73bfa34a0e0e6338` | 101 | live, unchanged size |
| `JackpotRound` | `1387628193288715` | 119 | live, unchanged size |
| `Listing` | `da2032492b861a3a` | 130 | new |
| `Mission` | `aa38744b180b6d0c` | 114 | live, unchanged size |
| `OracleSeat` | `23df920b26094fb8` | 157 | new |
| `PlayerState` | `38033c56ae10f4c3` | 129 | live, unchanged size |
| `PredEntry` | `727a63e976a6a888` | 90 | live, unchanged size |
| `PredRound` | `22d829fcda742a9d` | 131 | live, unchanged size |
| `War` | `361fe5721d1dd441` | 325 | live, unchanged size |
<!-- gen:accounts:end -->

## 5. Instructions, in `lib.rs` order

<!-- gen:instructions:start -->
| # | Instruction | Discriminator | Data (bytes) | Signers | Status |
|---|---|---|---|---|---|
| 1 | `initialize_v2` | `4399af27da102620` | 8 | `payer` | live |
| 2 | `init_artifacts` | `9f5adc0681078afe` | 8 | `payer` | live |
| 3 | `refresh_collection_uri` | `bda2678a027bd8ab` | 8 | `payer` | live |
| 4 | `sweep_legacy` | `8ada13c128a685a2` | 8 | none | live |
| 5 | `donate` | `79badad34946c4b4` | 17 | `donor` | live |
| 6 | `publish_epoch` | `de06885236f6f578` | 108 | `oracle` | live |
| 7 | `propose_oracle` | `5fbcb44907f8e84e` | 40 | `signer` | live |
| 8 | `accept_oracle` | `5ecd0591c7504e5f` | 8 | `signer` | live |
| 9 | `claim_instant` | `c1a755efd59364b0` | 29 + 32n | `payer` | live |
| 10 | `claim_mission` | `ed2f01c66986c994` | 29 + 32n | `payer` | live |
| 11 | `withdraw_vested` | `68bc34c223ea5f95` | 8 | none | live |
| 12 | `eject` | `dc79ea2dc2df4fe4` | 8 | `player` | live |
| 13 | `expire_epoch` | `3e005d6511d2a940` | 8 | none | live |
| 14 | `close_receipt` | `7efef4cb7ca48659` | 8 | none | live |
| 15 | `seal_drop` | `2fe8a655ca9cecac` | 8 | none | live |
| 16 | `claim_drop` | `9d1d590e51cb6b3a` | 33 + 32n | `payer` | live |
| 17 | `claim_drop_xnt` | `1ea147c3bd86321c` | 29 + 32n | `payer` | live |
| 18 | `open_player` | `52fc90bf50c5579d` | 8 | `owner` | live |
| 19 | `deposit` | `f223c68952e1f2b6` | 16 | `payer` | live |
| 20 | `withdraw` | `b712469c946da122` | 16 | `owner` | live |
| 21 | `set_session` | `9c877e6fb8cec28d` | 56 | `owner` | live |
| 22 | `place_bet` | `de3e43dc3fa67e21` | 58 | `signer` | retired: returns `KeeperRequired` |
| 23 | `settle_bet` | `7337eab1e3040a43` | 8 | none | live |
| 24 | `house_deposit` | `1f32a79706db5571` | 24 | `owner` | live |
| 25 | `house_request_withdraw` | `bebd4c2ebd4c5a94` | 16 | `owner` | live |
| 26 | `house_withdraw` | `5b5086d4e8bd8427` | 16 | `owner` | live |
| 27 | `enter_jackpot` | `4af16d06ca977779` | 28 | `signer` | live |
| 28 | `draw_jackpot` | `41174c9275e8ec88` | 8 | none | live, account list changed |
| 29 | `settle_jackpot` | `d481435843f9c7ef` | 8 | none | live |
| 30 | `close_jackpot_entry` | `1abaa004a096c23f` | 8 | none | live |
| 31 | `create_duel` | `311c5d0b4bf245a5` | 48 | `owner` | live |
| 32 | `join_duel` | `07f74c67658bfe3d` | 9 | `opponent` | retired: returns `SealedJoinRequired` |
| 33 | `reveal_duel` | `721f14a09761c101` | 41 | `creator` | live |
| 34 | `claim_duel_timeout` | `2b44f65298a25a3d` | 8 | none | live |
| 35 | `cancel_duel` | `537ce0edeb2c2639` | 8 | `creator` | live |
| 36 | `create_war` | `be71f1eade988b89` | 48 | `owner` | retired: returns `SealedJoinRequired` |
| 37 | `cancel_war` | `bb3c54498113dc9f` | 8 | `creator` | live |
| 38 | `join_war` | `d16e0f6604d1943b` | 40 | `opponent` | retired: returns `SealedJoinRequired` |
| 39 | `start_war` | `a8ae6ed4b22a7d95` | 8 | none | live |
| 40 | `war_summon` | `7e889ec11fe27489` | 9 | `signer` | live |
| 41 | `war_attack` | `ac346d2c0dc522b3` | 10 | `signer` | live |
| 42 | `war_end_turn` | `8a1f7ab5bd6aa452` | 8 | `signer` | live |
| 43 | `claim_war_timeout` | `8dd1d705ccc576b3` | 8 | none | live |
| 44 | `settle_war` | `a5cd15f5a473a028` | 8 | none | live |
| 45 | `enter_prediction` | `a9534895b9e1e7e8` | 25 | `owner` | live |
| 46 | `lock_prediction` | `3ba3d98162d9a856` | 8 | none | live |
| 47 | `settle_prediction` | `c981b19a109b3029` | 8 | none | live |
| 48 | `claim_prediction` | `8e649f7b1fb70071` | 8 | none | live |
| 49 | `close_prediction_round` | `c0aa6589af0be45c` | 8 | none | live |
| 50 | `enter_draw` | `e10055e9a2fbac5e` | 36 | `signer` | retired: returns `LotteryRetired` |
| 51 | `draw_draw` | `f202c9480b7f6ec4` | 8 | none | live |
| 52 | `settle_draw` | `af9a4b1e76756bc2` | 8 | none | live |
| 53 | `close_draw_entry` | `f311c22695ac27bd` | 8 | none | live |
| 54 | `forge_artifact` | `b0469e17dac95100` | 21 | `buyer` | live, account list changed |
| 55 | `recycle_artifact` | `000038368a4256b6` | 8 | `owner` | live, account list changed |
| 56 | `reclaim_orphan` | `e3857e160ca7a295` | 8 | none | live, account list changed |
| 57 | `claim_artifact_chips` | `afc1b6b15007010f` | 8 | `owner` | retired: returns `ChipsRetired` |
| 58 | `set_airdrop_root` | `cf9978983c493ad3` | 40 | `architect` | live |
| 59 | `claim_airdrop` | `89327a6f59fe0814` | 16 + 32n | `claimant` | live |
| 60 | `join_duel_sealed` | `025975b8a470e1e2` | 40 | `opponent` | new |
| 61 | `reveal_duel_join` | `1bd3e1ed0a5b3ce9` | 41 | `opponent` | new |
| 62 | `create_war_sealed` | `76b298377067f2c4` | 80 | `owner` | new |
| 63 | `join_war_sealed` | `2ad29dd88315ea44` | 40 | `opponent` | new |
| 64 | `seed_war` | `126d509384ac3ea6` | 40 | `signer` | new |
| 65 | `reveal_war` | `d17ab82e574d9278` | 72 | `signer` | new |
| 66 | `init_seat` | `ef1c535e14a2633c` | 8 | `payer` | new |
| 67 | `rotate_hot` | `c8a87d9a200cfe1c` | 40 | `cold` | new |
| 68 | `resign_seat` | `9219465c7d8ad04d` | 40 | `cold` | new |
| 69 | `take_seat` | `07a636e847a0797a` | 104 | `taker` | new |
| 70 | `void_epoch` | `5449e5c9e02429cb` | 24 | `voider` | new |
| 71 | `void_extra_epoch` | `7e2cf5011fe0375b` | 24 | `voider` | new |
| 72 | `init_extra` | `7f7b3a2de38cabed` | 8 | `payer` | new |
| 73 | `publish_extra_epoch` | `58472b582480adff` | 93 | `oracle` | new |
| 74 | `claim_extra` | `1decea4fbd98d1af` | 32 + 32n | `payer` | new |
| 75 | `close_extra_epoch` | `832d367ac4a91d07` | 8 | none | new |
| 76 | `list_artifact` | `cc5d207ecfb57934` | 57 | `seller` | new |
| 77 | `update_listing` | `c0aed2447428f2fd` | 56 | `seller` | new |
| 78 | `delist_artifact` | `4ec76a452810c72d` | 8 | `seller` | new |
| 79 | `buy_artifact` | `94a0a21e61febd83` | 16 | `buyer` | new |
| 80 | `close_listing` | `210fc0514eaf9f61` | 8 | none | new |
| 81 | `lock_collection_royalties` | `fd270f1e834f3147` | 8 | `architect` | new |
| 82 | `arm_keeper` | `43424a298fadee88` | 56 | `keeper` | new |
| 83 | `keeper_withdraw` | `bf528275c1d4bdc9` | 16 | `keeper` | new |
| 84 | `reveal_keeper` | `f806996ed273d14d` | 40 | `keeper` | new |
| 85 | `place_bet_v2` | `5e112d02a6ae9c05` | 58 | `signer` | new |
| 86 | `anchor_bet` | `90c7286d55f1403b` | 8 | none | new |
| 87 | `settle_bet_v2` | `c0a1061fe6c63d73` | 40 | none | new |
| 88 | `refund_stalled_bet` | `8717952ced8c5ac3` | 8 | none | new |
| 89 | `propose_keeper` | `23db58502456095d` | 40 | `keeper` | new |
| 90 | `take_keeper` | `fb0e202eefbef9e8` | 56 | `taker` | new |
| 91 | `settle_jackpot_v2` | `7e97dab74eb861d0` | 40 | none | new |
| 92 | `set_architect` | `029e1dfc22597559` | 40 | `architect` | new |
<!-- gen:instructions:end -->

## 6. New errors and events

The messages are quoted verbatim from the program (they are part of the IDL and permanent after the freeze).

<!-- wording-check: ignore-start (verbatim program error messages) -->
<!-- gen:errors:start -->
| Code | Name | Message |
|---|---|---|
| 6064 | `WithdrawExpired` | This withdrawal request has expired: request again |
| 6065 | `SealedJoinRequired` | This game now uses sealed instructions (create_war_sealed, join_war_sealed, join_duel_sealed): update your client |
| 6066 | `ClaimOnHold` | Claims open 48 h after the epoch is published |
| 6067 | `HoldOver` | The 48-h hold has ended: this epoch can no longer be voided |
| 6068 | `OnlyCold` | Only the oracle seat's cold key can do this |
| 6069 | `SeatAlive` | The oracle seat is alive: an epoch survived its hold in the last 28 days, or the seat changed hands less than 28 days ago |
| 6070 | `SeatDead` | The oracle seat is dead: it can only be taken, not resigned |
| 6071 | `BadEpochWindow` | Pass the Epoch and ExtraEpoch accounts of every epoch of the last 28 days, newest first, down to the first older one |
| 6072 | `SeatPriority` | Only the priority taker can take the seat during its 24-h window |
| 6073 | `SeatOpen` | The seat is already open |
| 6074 | `BondTooSmall` | Bond below the required minimum |
| 6075 | `ExtraBudgetExceeded` | Extra budget above 8% of the pot or 4% of the live forged floors |
| 6076 | `ExtraEpochOrder` | Extra epochs follow base epochs one by one, at least 6 days apart |
| 6077 | `ExtraBaseEpochMissing` | No base epoch with this id |
| 6078 | `ExtraClaimWindow` | This extra epoch is closed or its 90-day window ended |
| 6079 | `ExtraAlreadyClaimed` | This extra leaf was already claimed |
| 6080 | `ListingBelowFloor` | The seller would receive less than this Artifact's floor (or the price is below 0.1 XNT): recycle it instead |
| 6081 | `InvalidExpiry` | Expiry must be in the future and at most 90 days away |
| 6082 | `ListingExpired` | This listing has expired |
| 6083 | `ListingReserved` | This listing is reserved for another buyer |
| 6084 | `ListingStale` | The seller no longer holds this Artifact |
| 6085 | `ListingPriceChanged` | The listing price changed: review it again |
| 6086 | `ListingActive` | This listing is still valid: only the seller can close it |
| 6087 | `SelfPurchase` | Buyer and seller are the same wallet |
| 6088 | `KeeperRequired` | House bets use place_bet_v2 and the keeper chain since the final upgrade |
| 6089 | `KeeperNotArmed` | The house keeper has no chain positions left: wait for it to re-arm |
| 6090 | `BadReveal` | Reveal does not match the chain head, it is out of order, or the new tip repeats the current head |
| 6091 | `OnlyKeeper` | Only the house keeper can do this |
| 6092 | `BetNotStalled` | This bet is not stalled yet |
| 6093 | `KeeperBusy` | Bets or a Jackpot round are pending: settle or refund them first |
| 6094 | `KeeperBondTooSmall` | The keeper bond does not cover the pending payouts |
| 6095 | `WeeklyLossLimit` | The bankroll would lose more than 15% over 7 days: house games resume when the window rolls |
| 6096 | `KeeperNotice` | The 7-day keeper notice (hand-over or bond withdrawal) has not elapsed |
| 6097 | `KeeperAlive` | The keeper seat is alive: it was active in the last 28 days |
| 6098 | `ChipsRetired` | Weekly chips are retired since the final upgrade |
| 6099 | `BetStalled` | This bet is stalled (block gone, reveal overdue or position skipped): refund it with refund_stalled_bet |
| 6100 | `LotteryRetired` | Burn Lottery tickets are retired since the final upgrade |
<!-- gen:errors:end -->
<!-- wording-check: ignore-end -->

<!-- gen:events:start -->
| Event | Discriminator |
|---|---|
| `ArchitectChanged` | `10be608aa46370bb` |
| `ArtifactDelisted` | `37585908c6faf147` |
| `ArtifactListed` | `ccb664397f2825d0` |
| `ArtifactSold` | `5f649aa1efe70b60` |
| `BetRefunded` | `20eaad666a0402cb` |
| `CollectionRoyaltiesLocked` | `32f5bce49413b669` |
| `EpochVoided` | `c2b3b5b5c47eb646` |
| `ExtraClaimed` | `882a8d63646a698d` |
| `ExtraEpochClosed` | `7a64d50c92134e37` |
| `ExtraEpochPublished` | `efde5571084cc169` |
| `ExtraEpochVoided` | `f65ad0442706a807` |
| `KeeperArmed` | `2246631d2072f36a` |
| `KeeperChanged` | `c2aef864de68f36c` |
| `OracleChanged` | `97d4d56831833717` |
| `OracleHandoverProposed` | `f96632797324d2c0` |
| `SeatChanged` | `3a1d50a68cde3f4c` |
| `SeatResigned` | `e80559d29c237f3e` |
| `WarSeedOpened` | `292a20e9c5ccacdf` |
<!-- gen:events:end -->

## 7. Rules by area

**Claims.** `verify_leaf` refuses any claim before `published_at + CLAIM_HOLD`; this covers `claim_instant`, `claim_mission`, the legacy `claim_drop` / `claim_drop_xnt` and `claim_extra`. The keeper tip is paid by `reward_vault` only when the claim is at least `KEEPER_TIP_MIN_CLAIM` and the payer is neither the player nor `config.oracle`.

**Oracle allowance (D-47).** After the budget is computed (never lowered), `publish_epoch` pays `config.oracle` from `reward_vault` the smallest of: the new Epoch account's rent (207 B) plus a top-up toward `ORACLE_TOPUP_TARGET` of at most `ORACLE_TOPUP_MAX`; what the 10% bound leaves after the budget; and `ORACLE_ALLOWANCE_BOUND_BPS` of that bound. It is paid only when `reward_vault` is writable in the transaction and never while `config.oracle == config.architect`; it is booked in `stats.keeper_tips` and reported in the trailing `oracle_allowance` field of `EpochPublished`.

**Oracle seat.** `init_seat` writes generation 1, the cold and refund keys from constants, the hot key = `config.oracle`, and a bond of `max(1 XNT, 10% × free reward pool)` paid by the caller (a front-runner only pays the bond; it gets no role). `void_epoch` / `void_extra_epoch` are open to anyone during the hold for the bond, paid to `reward_vault` (never `extra_vault`); the cold key voids for free and, for a base epoch given the previous epoch's account, resets the 6-day interval (only when the voided epoch was itself published at least 6 days after its predecessor, so once per interval slot; a cold `void_extra_epoch` never resets the extra interval). A void releases the epoch's reserve (base: budget − claimed + drop reserve − drop paid; extra: budget − claimed) and closes it. `take_seat` succeeds on an open seat (the named successor at once, anyone 24 hours after the resign; no walk), or on a dead one: taken more than 28 days ago (28 days + 24 hours for anyone but the priority taker, the payer of the largest void bond since the seat was taken), with no epoch published in that window that survived its hold (the base epoch and, if one was published, its extra epoch neither voided nor still in their hold), proven by walking the (Epoch, ExtraEpoch) pairs passed newest first down to the first epoch published before the window; a dead seat's bond goes to `reward_vault`. `resign_seat` (cold) works only on a living seat (an epoch published since `max(now − 28 d, taken_at)` that survived its hold) and pays the bond to the refund key (the reward pool when that key is the default). `rotate_hot` (cold) sets `config.oracle` to any key except the default key, the cold key and `config.architect`, and clears any pending hand-over; `propose_oracle` and `accept_oracle` refuse `config.architect` as well (round 4); `resign_seat` names the successor that has the first 24 hours on the open seat. Nothing in the seat can move pool money anywhere but into the reward pool.

**Extra pot.** `forge_artifact` sends 25% of the price to `extra_vault` and adds the floor to `live_forged_backing`; `recycle_artifact` and `reclaim_orphan` move a forged floor out of it and into `out_since_publish`. `publish_extra_epoch(epoch_id, root, data_hash, total, leaves, weeks)` requires `epoch_id = last + 1 ≤ config.last_epoch` with the base Epoch present, the Epoch of `epoch_id − 1` (to bound `weeks` by the base publication gap, at most 13), at least 6 days since the last extra epoch with a budget (heartbeats with total 0 are exempt and do not move that clock), at most 1,000 leaves, and `total ≤ min(⌊free × 8%⌋, weeks × ⌊(live_forged_backing + out_since_publish) × 4%⌋)`, where free = accounted − reserved (counters; stray lamports are ignored). `claim_extra` checks the window, the hold, the index, the bitmap and the proof against `keccak("MOONFORGE_V3_EXTRA" ‖ epoch u64 LE ‖ index u32 LE ‖ wallet ‖ amount u64 LE)`, then refuses any claim that would take the epoch's claimed total above its budget. `close_extra_epoch` (anyone, after 90 days) returns the unclaimed rest to the free pot and the rent to the `rent_payer`. No instruction of the extra pot touches `reward_vault`.

**Artifacts.** `current_price(config, tier, now)` is a pure function of the stored price and its timestamp: a stored price of 0 (tier never forged) starts at base from `PRICE_LAUNCH_TS`; each full decay period divides by the tier's step, never below the minimum; no decay while the tier is full; a forge multiplies by the step, capped at 10× base, and the buyer's `max_price` bounds what is charged. The split is paid in order floor, base pot, extra pot, architect (to `reward_vault` if paying the architect would leave it below rent exemption). Attributes are written at mint: Tier, Element, Floor XNT, Forge Price XNT, Origin, Serial, Recyclable. Every asset is minted with the Core TransferDelegate plugin. `reclaim_orphan` requires proof the asset is gone (a 1-byte Core tombstone, a closed account, or an account not owned by Core). **Core-closed hatch** (amendment of 2026-11-02): `recycle_artifact` accepts one optional trailing account, not in the IDL; when it is `MPL_CORE_PROGRAMDATA`, the Core program account is still owned by the upgradeable loader and that ProgramData account is no longer owned by the loader (`core_is_closed`, artifacts.rs), the floor is paid to the holder without the Core burn; the asset, which a closed Core can never change, still proves the holder, and the record closes as always, so a floor is paid once. Without that account, or with Core alive, nothing changes. Not covered: a Core upgrade that breaks its burn or its asset layout while Core still runs; recycles then fail until Core works again.

**Donations.** `donate(target, amount)` accepts target 0 (`reward_vault`) and target 1 (the bankroll); target 2, the retired Burn Lottery prize vault, returns `LotteryRetired` (6100; amendment of 2026-11-02), and any other target `InvalidTarget`. The prize vault keeps what it holds; once a round open at the upgrade has settled, nothing can pay from it again.

**Market.** `list_artifact` checks the seller holds the live asset, the price ≥ 0.1 XNT, 93% of the price ≥ the asset's floor, and an expiry within 90 days, then approves the `Listing` PDA as transfer delegate (`add_plugin` only for an asset without the plugin). `update_listing` revokes and re-approves. `buy_artifact(price)` requires the buyer's price to equal the listing price, a buyer allowed by the optional reservation and different from the seller, an unexpired listing, a seller who still holds the asset; it pays 93% to the seller, 5% to `config.architect`, 2% to `reward_vault`, transfers the asset with the delegate and closes the listing. `close_listing` is permissionless for a stale or expired listing. `lock_collection_royalties` (signer `config.architect`) writes Royalties {500 bps, creators [config.architect 100%], RuleSet None} and then sets the plugin authority to None; a second call fails inside Core.

**House keeper.** `arm_keeper(tip, length, deposit)` stores the chain head, its length and the bond; the new tip must differ from the current head. The first `arm_keeper` creates the seat: before `KEEPER_OPEN_TS` (2026-12-16 00:00 UTC) only `INITIAL_KEEPER` can sign it; from then, if the seat was never created, its signer becomes the keeper (`first_keeper`, keeper.rs), with its own chain and a bond of at least `KEEPER_BOND_MIN`; every other check is unchanged and an existing seat is never affected. `place_bet_v2` reserves position `next_index`, packs `index << 40 | (slot + 1)` into `Bet.target_slot`, sets bit 7 of `Bet.game`, and requires the bond to cover every pending payout plus the reserved Jackpot pot, and the bankroll limits (0.25% per bet, 5% pending, 3% a day optimistic, 15% over 7 days). `anchor_bet` (anyone, once the anchor slot is in SlotHashes) mixes that block's hash into the seed and sets bit 6. `settle_bet_v2(reveal)` checks `keccak(reveal)` against the head in order, then settles with `keccak` of the reveal, the bet and the mixed seed, and pays `keeper_seat.keeper` the settle tip `min(KEEPER_SETTLE_TIP, half of the bet's pool share, the free pool)` from `reward_vault`, booked in `stats.keeper_tips` and reported in the trailing `keeper_tip` field of `BetSettled` (G-2, round 4). `refund_stalled_bet` (`stall_reason` / `stall_split` / `stall_moves`, keeper.rs): an anchored bet past `KEEPER_STALL_SLOTS`, or a skipped position (reason 1), is paid its full payout from the bond, and the bankroll keeps `stake_in` (the stake minus `bet_edge`, the 1% pool + 0.5% architect placement edge), booked as a lost bet; an unanchored bet whose anchor block left SlotHashes (reason 0; with the time fallback, also once the anchor is more than `SLOT_HASH_MAX_AGE` slots old, whatever the sysvar holds) gets its whole stake back: the bankroll returns `stake_in` (`week_net_loss` books 0), the bond pays the edge, and the bond also forfeits `stake_in` to nobody (the lamports stay in the keeper seat above `bond`; `take_keeper` and `keeper_withdraw` pay `bond` only). A stall sends nothing to the pool; `BetRefunded.penalty` and `HouseKeeper.penalties` carry the bankroll's kept stake (reason 1) or the forfeit (reason 0). `reveal_keeper` (keeper only) skips a position. `keeper_withdraw(0)` requests or cancels a withdrawal; a positive amount is paid after 7 days with nothing pending, leaving either 0 or at least the minimum bond. `propose_keeper` + `take_keeper` hand over after 7 days; `take_keeper` by anyone after 28 days without an arm, reveal or settle (`last_active_ts`; any `arm_keeper`, even of a 1-position chain, refreshes it). Residual ([SECURITY.md](../../SECURITY.md#randomness)): keeper and anchor-producer collusion, bounded by the bankroll limits. A keeper that bets itself or shares its next reveal gains nothing from choosing which bets to anchor, reveal or let stall: a unit test of `keeper.rs` (`self_betting_keeper_never_beats_minus_the_edge`) computes its expected value under every strategy and asserts it is at most minus `bet_edge` (1.5% of the stake, the largest settle tip counted), and `lp_attacker_gains_nothing_from_unanchored_bets` asserts that a bankroll depositor leaving bets unanchored while no keeper runs gains exactly 0. Not covered by either: a keeper that is also the anchor block's producer can grind that block for its own bets, and anyone can burn the bond at no cost with unanchored bets while no keeper runs (both disclosed, SECURITY residual 4; the second is why no keeper is armed on the upgrade day, section 8).

**Jackpot.** `enter_jackpot` refuses an entry that would take the pot above 20 XNT. `draw_jackpot` (with the `keeper_seat` account) marks the round DRAWING with `winning_ticket = u64::MAX`, reserves the next chain position and packs it with `slot + 1` into `target_slot`, or refunds at once without penalty if the keeper cannot cover the pot or more than 32 earlier positions are unrevealed. `settle_jackpot_v2(reveal)` draws the winner from the reveal and the anchored block; a round not settled before its anchor block leaves SlotHashes (512 slots; with the time fallback, at the latest once the anchor is more than `SLOT_HASH_MAX_AGE` slots old, even if the sysvar stopped serving it) refunds every entry, and `min(bond, pot)` moves from the keeper's bond to `reward_vault` as a penalty. A round drawn by the v2 program settles with `settle_jackpot`.

**Duel and Moon Wars.** `join_duel_sealed(commitment)` with `commitment = keccak("MOONFORGE_DUEL_JOIN" ‖ element ‖ salt ‖ duel ‖ opponent)`, opened by `reveal_duel_join` within 600 s. `create_war_sealed` commits `keccak("MOONFORGE_WAR_ENTROPY" ‖ entropy ‖ war)`; `join_war_sealed` commits `keccak("MOONFORGE_WAR_JOIN" ‖ secret ‖ war ‖ opponent ‖ move_key)`; `seed_war` (creator, 600 s) and `reveal_war` (joiner, 120 s) open them; the decks and first mover come from `keccak("MOONFORGE_WAR_V2" ‖ entropy ‖ secret ‖ war)`. Bit 63 of `War.target_slot` marks a sealed match; once active it carries both chess-clock banks. Offers expire 24 hours after creation.

**SlotHashes time fallback** (amendment of 2026-11-02). `slot_hash_at_or_after` (utils.rs) returns Expired for a target more than `SLOT_HASH_MAX_AGE` (235,000) slots before the current slot, whatever the sysvar answered (`age_limited`). Every caller gets it: `anchor_bet`, `refund_stalled_bet`, `settle_jackpot_v2` and the legacy `settle_bet`, `settle_jackpot`, `settle_draw`, `start_war` and `seal_drop`, so each takes its existing expiry path after about a day instead of never if X1 stopped serving the sysvar. On a working chain a slot leaves SlotHashes after 512 slots and no answer changes.

**Predictions.** A round's shape (lock − open) tells v1 from v2; v2 rounds follow the constants of section 3, refund on any unavailable price window or a move below 1%, and cap each side at 100 XNT.

**Architect payee.** `set_architect(new)` is signed by `config.architect` and by `new`, unless `new` is the reward vault PDA (renounce, irreversible); the oracle key is refused as payee. `set_airdrop_root` reads `config.architect` (already used; the root can never be set again).

**Feature detection.** Clients detect the upgraded program without the IDL: simulate `init_seat` with the real PDAs (custom error 101, instruction not found, means the v2 program; success or "already in use" means this one), and cross-check the ProgramData last-deploy slot (> 85,429,880; the extension of 2026-12-02 alone moved it to 97,511,331 with the v2 code, so the slot is only a cross-check) and the executable hash `802f5769158e5f5198c77abdc66ef45bf7ec7ac40c746575013026852cf61800`. A corrective upgrade before the freeze would be announced with a new rules number (4).

## 8. First-run transactions

In this order, on the upgrade day:

| # | Transaction | Signer | Record |
|---|---|---|---|
| 1 | Simulations: `init_seat` (not error 101), `create_war` (`SealedJoinRequired`), `place_bet` (`KeeperRequired`) | — | the S6 census, sha256 5c059d99440668c79b291a4fb419389204d32e5b317f24a29f3ada5806e1f93e |
| 2 | `anchor idl upgrade` with the published IDL, then fetch and compare (as key-sorted JSON); done in the deploy session, before the authorities move | upgrade authority | `2wCA7QM8mEEUgN3neaCLtK5EiNbBhNFZdRP8N21CoT3jCNTUhRR5Vg4YRmt3STgeWvuLaEiee5fZfnfQq3sj4mqZ` |
| 3 | `refresh_collection_uri` | anyone | `fJ6fkpCeGWxQQSVkBTpKuLxuFaNx85Ca9J6wGUKSwZVxjMJ55cDqqBHRr7VzjkfTDzVrE9vqjuWGTRScMpAbxM3` |
| 4 | `set_architect(HLuvdSgg4Y5xb3GdG2MpK973kE8q7viM1PuXDnNFqwxc)` | the architect wallet and the new payee | `PDPLCaKaCLivCk4hwLt6NVQWcxrxTwzE991odNCtmcBDDYPo9vbqLmjgdQhbXxUXSiHojiMnjW2NsXKdTjAeY7y` |
| 5 | `lock_collection_royalties` | the new payee | `4dUQ1kx9GbiPyrnjGRfTyyCQ7tMxcQjrDbKP1gmZ9BffMzefc4heWUwbyg3x1SkfuTENQGZ4ksJMvVAdqn7wgArt` |
| 6 | `init_seat` | anyone | `RXdsfkfMG65zpwveDrULLM5jPHd7fLSBx4EBMXqhBnpMKZQqg3RtXPLqscuV7in4KngA9VupkNJLg1QnutKkVJ5` |
| 7 | `init_extra` (before any forge) | anyone | `2CaJVihCYzKXGNEsQdcq12B87zhVcd1Bc9wqyFJ8mncFbkBx84Rw45rvewDmnrBHWYMErrDTvdQftMUbJn4P9B2f` |
| 8 | `arm_keeper(tip, 1,000,000, ≥ 20 XNT)`: **not sent on the upgrade day** | `INITIAL_KEEPER` | none |

No keeper is armed on the upgrade day and no keeper bond is posted (project decision of 2026-10-25): while no keeper runs, house bets that nobody anchors are refunded in full and cost the bond the whole stake, so a bond posted with no keeper running could be drained at no cost. With no `HouseKeeper` account, `place_bet_v2` fails (the seat account does not exist), and `draw_jackpot` of a multi-player round refunds every entry with no penalty. Until 2026-12-16 00:00 UTC (`KEEPER_OPEN_TS`) only `INITIAL_KEEPER` can create the seat, and the project does so only once a keeper has run continuously with that key (an always-on loop outside GitHub Actions) for at least 24 hours; that `arm_keeper` is announced with its transaction. From then, if the seat was never created, anyone may create it with its own chain and a bond of at least 20 XNT. The site shows house games and the Jackpot only while the chain shows a live keeper (the seat names a key, its chain has positions left, its bond is at least 20 XNT, it has announced no withdrawal, it acted within 28 days, the Jackpot backlog is within limits and pending bets meet the published service levels: anchor within 150 slots, reveal within about 10 minutes, nothing already refundable), re-read from X1 every 30 seconds; a failed read shows nothing.

The upgrade authority and the IDL authority moved to a key kept offline, never in GitHub (address: [SECURITY.md, Role registry](../../SECURITY.md#role-registry)) in the deploy session (`4DYxWCkmgRYkR5N1j28QwhF1CjcVbDfKrQenTcsSAAVqcDp4RStEQ7XU2rxxABdqhnXEkhbcfJHnMBhPrzjAFoba`, `5GGo7Ybqtc5fLt4wMi29UmojXP3KEawJe1ge1TAJfVVPJFmE5pBMYtGTqx4dt83GJP4jS9ZgbdUqHmpTgGEXrYtq`).

## 9. Compatibility

Accounts created by the v2 program keep working under the rules listed in [UPGRADE-2026-11.md, section 4](../UPGRADE-2026-11.md#4-what-happens-to-each-kind-of-account-exit-windows). Historical transactions decode with the new IDL. Old clients: `place_bet` gets `KeeperRequired`; `join_duel`, `create_war`, `join_war` get `SealedJoinRequired`; `enter_draw` and `donate` with target 2 get `LotteryRetired`; `claim_artifact_chips` gets `ChipsRetired`; `draw_jackpot` without the keeper account fails until the client is updated; the oracle's own claim pass gets `ClaimOnHold` for 48 hours.

## 10. Test evidence before the deploy

| Check | Result | Log |
|---|---|---|
| `cargo test -p moon-forge --lib` (mainnet constants, frozen error codes, golden layouts, vectors) | 158 passed, 0 failed (the S2 build commit, 2026-11-19, Rust 1.94.0) | sign-off sheet §4 |
| Integration suite on a local validator with the Metaplex Core binary dumped from X1, twice in a row | green twice in a row | program-tests runs 44731426572 (2026-11-20) and 45645207539 (2026-11-25, with the oracle end-to-end test: 59 ok, 0 failed) |
| Fallback suite `tests/run-fallbacks.sh` (amendment of 2026-11-02): a local validator warped past `SLOT_HASH_MAX_AGE` while SlotHashes still holds the slots, and a Core loaded as an upgradeable program then closed; both paths checked | green (tests/run-fallbacks.sh exit 0 inside the program-tests localnet job) | GitHub Actions run 45645207539 (2026-11-25, program-tests, same program source) |
| Randomized solvency stress test, 3 seeds | green for seeds 42, 7 and 1337 | program-tests runs 45645207539, 45656235080 and 45663491513 (2026-11-25) |
| Upgrade rehearsal: the v2 binary upgraded in place on a local validator, accounts of every kind before and after (two modes) | mode a 65 of 65 checks, mode b 62 of 62 (2026-11-25, the localnet twin of the S2 source) | log sha256 5325de23…b071 (a) and d26cbb5d…6e27 (b) |
| Mainnet-fork rehearsal: cloned mainnet accounts, the build binary deployed over the v2 one | green on the Agave 3.1.11 and the Tachyon 4.0.3 test validators (X1 mainnet feature set), 12 of 12 cloned accounts byte-identical (2026-11-20) | sign-off sheet §8 |
| Reproducible build: two clean copies, same sha256 | four clean builds byte-identical (sha256 4be7e34d…99b5), 2026-11-19 and 2026-11-20 | sign-off sheet §2 and §8 |
| IDL: additive only (plus the Duel field rename), compressed size | 11,845 bytes compressed, in an account of 16,214 bytes | fork log of 2026-11-20 |

These are tests, not proofs, and there is no third-party audit. Coverage limits of the suite are listed in [REVIEW-2026-10.md](../REVIEW-2026-10.md). Residual risks: [SECURITY.md](../../SECURITY.md#residual-risks).
