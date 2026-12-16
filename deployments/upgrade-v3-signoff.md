# Moon Forge v3 upgrade: sign-off sheet for S6

Status: **DRAFT, 2026-10-23; dates and the IDL order revised 2026-10-24 to the order of 2026-10-23; revised 2026-10-25
for the round-4 defaults; re-synced 2026-10-25 (round 5) with the r4-fix program, its IDL and the upgrade-day tools in
`scripts/upgrade/`; revised 2026-10-26 (round 6) for F1-b, the owner answer of 2026-10-25: the house keeper is not
armed at S7 and no keeper bond is posted**; revised 2026-11-02, 2026-11-14, 2026-11-26, 2026-12-02 and 2026-12-10 for the schedule changes (`docs/UPGRADE-2026-11.md`)
(S6 earliest Wednesday 2026-12-16, 16:00-20:00 UTC, moved from 2026-11-11 on 2026-11-02, from 2026-11-18 on 2026-11-14, from 2026-11-25 on 2026-11-26, from 2026-12-02 (that window not completed) and from 2026-12-09 (that window not used); S7 the same day; the
first v3 epoch is the first Sunday after a green S6; `docs/UPGRADE-2026-11.md` published at least 7 days before S6 and
the binary hash at least 48 hours before it; house games and the Jackpot stay hidden on the site from S7 until a
continuous keeper has met the published service levels for a week, D-39).
Revised 2026-10-31 (round 7): the S0 decisions are recorded on the public decision sheet (no signature), and no token
is revoked at S9. S0 filled in on 2026-11-09: the public keys of section 1, the funding of section 3 and the S0 rows of
sections 4 and 7 (`docs/decisions/2026-11-OD-SHEET.md`). S2 filled in on 2026-11-20: section 2, the S2 size in
section 3, the S2 evidence of section 4 and the S2 rows of section 8. Nothing on this sheet is signed yet. Every `____` is filled in at the stage named beside it.
The binding text is `SPEC-UPGRADE-v2` revision v2.2 (sections 6.3, 8.5-8.7, 9 and 10). This sheet is the operator's checklist
for S6: what is deployed, what it costs, the exact commands, the checks before each step, when to abort, and what is
signed. It holds no secret: keypair files are named by path, and only public keys are written here.

## 1. Program and authorities

| Item | Value | Filled at |
|---|---|---|
| Program id | `57UE1U1t23ztg2noLp8pcpGW1B1Xw25rLH6ra9Mchea9` | fixed |
| ProgramData last-deploy slot before S6 | 97,511,331 since the extension of 2026-12-02 (S6 step 1; it was 85,429,880, the v2 deploy of 2026-10-12, until then; the code did not change) (re-read at S5, `--expect-deploy-slot 97511331`; any other value = STOP) | S5 |
| ProgramData data length before S6 | 1,402,408 B since the extension of 2026-12-02 (992,168 B until then) (re-read at S5, `--expect-data-len 1402408`) | S5 |
| Live executable hash (zero padding stripped) | `7a990932739954802d4df9bc9b284a71e6ab430b123b94d4135f542c71f86a1d` (equal to a fresh build of tag program-2026-10-12 / be03ad8) | measured 2026-10-23 |
| Upgrade authority and IDL authority before S6 | `7PuG8ELKXzvZqVLawFnmjDJqq4KEyRhssKQEq7aQM6Qd` (the deploy wallet, also today's architect payee) | S5 |
| On-chain IDL account | `CCt3yKzEbfZ1tV9cBVqsryGGSXGojMCtJZhYKHRfxszP`, 16,258 B (16,214 B usable) | measured 2026-10-23 |
| OD-32 DEPLOY_KEY (new upgrade + IDL authority from S6 to S9; kept offline, never in GitHub), public key | `DGeGqSjsdWK385DmFYmy2ZKpoebEur3ZQrSiVPn6Ah7X` | S0, 2026-11-08 |
| OD-25 INITIAL_KEEPER, public key (K-4 default of 2026-10-25: today's keeper key, the one in the `KEEPER_PRIVATE_KEY` repository secret; never the oracle, deploy, cold or payee key; a new key only if the S0 decision sheet records one). It is compiled into the S2 binary and is the only key that can create the keeper seat until 2026-12-16 00:00 UTC (from then anyone with a bond of at least 20 XNT may create a never-armed seat), so it is named at S0 even though it is **not armed at S7** (F1-b, owner answer of 2026-10-25): no keeper bond is posted, because while no keeper runs anyone could place house bets that nobody anchors, have each refunded in full and make the bond pay the edge and forfeit the stake, so a posted bond could be drained at no cost. The seat is armed later, by `s7.mjs --arm-keeper` (section 5, "Later"), only once a keeper has run continuously with this key for at least 24 hours, as an always-on loop outside GitHub Actions (SPEC 9.5); house games and the Jackpot stay hidden on the site until that keeper has met the published service levels for a week (D-39). keeper.yml keeps running with this key without a seat (role "no-seat"), so the R-1 hand-over risk of a seat held by keeper.yml does not arise | `XjMMmtbDN1zFiVoihyRjwdFXiyxXX5wegNWeeSQ2YFN` (today's keeper key, K-4 default) | S0, 2026-11-08 |
| OD-16 SEAT_COLD_INITIAL (cold key, kept offline, never in GitHub), public key | `2jYC9zxXL8zPXi5J3Yfu3irVEHK3PpBwJGc8FtfCDXq1` | S0, 2026-11-08 |
| OD-20 SEAT_REFUND_INITIAL, public key | `2jYC9zxXL8zPXi5J3Yfu3irVEHK3PpBwJGc8FtfCDXq1` (the cold key, OD-20 default) | S0, 2026-11-08 |
| OD-22 architect payee (kept offline, never in GitHub), public key | `HLuvdSgg4Y5xb3GdG2MpK973kE8q7viM1PuXDnNFqwxc` | S0, 2026-11-08 |

## 2. The binary and the IDL

| Item | Value | Filled at |
|---|---|---|
| Source commit (tag) | the commit tagged `program-2026-11-25` (the S2 build commit: it adds only the build-time values of `docs/UPGRADE-2026-11.md` section 2 to the source tagged `upgrade-review-2026-11-amended`) | S2 |
| `METADATA_BASE_URI` | `https://turbo-gateway.com/MiZZ0Y4GM4YLtuYLPLfT8zGYJCyUQEKuBhWfm2eR6FU/` (D-32; the other set was `https://ar-io.dev/<its manifest>/`): the URI on the READY line of `scripts/nft-metadata/check-gateways.mjs`, that is 7 consecutive passing UTC days with 27/27 files served with a matching sha256 on that set's own gateway and on Arweave L1 (rule of 2026-11-19; the other gateway is reported as a warning, never a failure; until 2026-11-18 both gateways were required); if both sets are READY, turbo-gateway.com; decided 2026-11-19: the turbo-gateway.com set (27/27 on turbo-gateway.com and Arweave L1 on 11 consecutive days, 2026-11-09 to 2026-11-19); it must equal that set's `metadataBaseUri` in `deployments/nft-arweave-final.json`. arweave.net cannot be chosen (no set uses it) | S2 |
| `PRICE_LAUNCH_TS` | 1,796,169,600 = 2026-12-02 00:00 UTC, with every mirror listed here (= planned S7 + 7 days: 1,796,169,600 = 2026-12-02 00:00 UTC for S7 on 2026-11-25, the schedule of 2026-11-14; the amended review source holds 1,795,564,800 = 2026-11-25, set for S7 on 2026-11-18, so change it at S2 together with its mirrors: the unit tests in `programs/moon-forge/src/constants.rs` and `programs/moon-forge/src/instructions/keeper.rs`, the comment in `programs/moon-forge/src/vectors.rs`, `frontend/src/v3/constants.ts`, `agents/kit/rules-v3.mjs` and `tests/spec-vectors-v2.cjs`; earlier values: 1,794,960,000 = 2026-11-18 for S7 on 2026-11-11, 1,795,478,400 = 2026-11-24 for the 11-17 window. `KEEPER_OPEN_TS` is not a build-time value and stays 1,797,379,200 = 2026-12-16 00:00 UTC). Schedule change of 2026-11-26: S6/S7 move to 2026-12-02 with no new build, so neither value moves: the price start is now the day of S7 (Lunar Dust at its base price until 2026-12-03 00:00 UTC, then ÷1.02 per full day; Cosmic Shard until 2026-12-05, Solar Core until 2026-12-09, Void Anomaly until 2026-12-16), and `KEEPER_OPEN_TS` comes 14 days after S7. Schedule change of 2026-12-02: S6/S7 move to 2026-12-09 with no new build, so neither value moves: the price start is now 7 days before S7 (a never-forged tier at S7: Lunar Dust 8.705601783 XNT after 7 full days, Cosmic Shard 22.675736960 XNT after 2 full periods, Solar Core 57.142857142 XNT after 1, Void Anomaly 200 XNT, at base until 2026-12-16), and `KEEPER_OPEN_TS` comes 7 days after S7. Schedule change of 2026-12-10: S6/S7 move to 2026-12-16 with no new build, so neither value moves: the price start is now 14 days before S7 (a never-forged tier at S7: Lunar Dust 7.578750240 XNT after 14 full days, Cosmic Shard 20.567561867 XNT after 4 full periods, Solar Core 54.421768706 XNT after 2, Void Anomaly 190.476190476 XNT after 1), and `KEEPER_OPEN_TS` comes 16 hours before S7 (from S7 any signer may create a never-created keeper seat with a bond of at least 20 XNT; no keeper is armed at S7). No program behaviour, unit test or price vector depends on the deploy date | S2 |
| `bash tests/check-mainnet-guards.sh --final` | "S2 gate OK: mainnet build green, no TRANSITIONAL aliases" (2026-11-19, Agave 3.1.11: no guard fired, 0 error lines) | S2 |
| Binary size NEW (bytes) | **1,402,408** (the throwaway-value builds of the amended source measured 1,402,400 B on 2026-11-02; earlier measure: 1,401,200 B on 2026-10-25 with throwaway values, on the round-4 program with the r4-fix, two byte-identical builds by `tests/repro-build.sh`; 1,396,712 B before round 4; real keys and a 43-character Arweave id do not change it, any later program change does) | S2 |
| sha256 of `target/deploy/moon_forge.so`, clean clone 1 | `4be7e34db410c416a3f97f97896e331c6eabf9ed2ccbbc195fc61fbcce6199b5` (the in-place build of `check-mainnet-guards.sh --final`) | S2 |
| sha256, clean clone 2 at another path (`bash tests/repro-build.sh`) | `4be7e34db410c416a3f97f97896e331c6eabf9ed2ccbbc195fc61fbcce6199b5`, equal to clone 1: a second copy at another path built by `SOURCE_DATE_EPOCH=0 cargo build-sbf`, and both copies of `tests/repro-build.sh` ("REPRODUCIBLE"); no build rewrote `Cargo.lock` | S2 |
| Executable hash (`solana-verify get-executable-hash`, or the zero-stripped sha256 that `tests/repro-build.sh` prints) | `802f5769158e5f5198c77abdc66ef45bf7ec7ac40c746575013026852cf61800` (the zero-stripped sha256, equal in every build) | S2 |
| Same hash recorded in SECURITY.md before the deploy (8.7 item 7) | the build commit (tag `program-2026-11-25`), SECURITY.md "Upgrade authority" | S2 |
| IDL file `target/idl/moon_forge.json` (`anchor idl build --no-docs`), sha256 | `9617cd5eaf80168026957ae77396fc72497e9c154de2f55432b0f571e793a72f`, unchanged: the build commit's IDL (271,925 B) is byte-identical to both `moon_forge.v3.json` copies (candidate: `9617cd5eaf80168026957ae77396fc72497e9c154de2f55432b0f571e793a72f`, the round-4 IDL with the r4-fix, 2026-10-25, byte-identical to both `moon_forge.v3.json` copies and to the s7 spec tables; before round 4 it was `d94c087d…5228349`; an ABI change before the review commit of 2026-10-30 changes it again, and then the kit's `idl.mjs` pin and the spec tables move with it) | S2 |
| IDL compressed size (zlib level 6, what anchor-cli writes) | 11,887 B (candidate `9617cd5e…`: 11,887 B; 11,870 B before round 4; the account holds 16,214 B, so no resize is needed) | S2 |
| `UPGRADED_ELF` pin (R-7): sha256 and byte length of the S2 build in `oracle/src/x1-v3.ts`, in a reviewed commit between the published hash and S7, written by `node scripts/upgrade/pin-elf.mjs --elf target/deploy/moon_forge.so --expect-sha <S2 sha256>` (then the same with `--write`; it refuses a `--features localnet` build); until then a rollback reads as "upgraded" | commit 3c18c50 (2026-11-20 07:02 UTC) | after S2, before S7 |

## 3. Funding (SPEC 9.3 formulas at the measured size)

The figures use NEW = 1,401,200 B, the mainnet-feature size measured on 2026-10-25 with throwaway values (the round-4
program with the r4-fix) and measured again on 2026-10-26 on the current source (1,401,200 B; the localnet twin
1,401,160 B), and the rent of 6,960 lamports per byte (rent-exempt minimum = (data length + 128) × 6,960 lamports;
1 XNT = 10^9 lamports). Re-compute them with the S2 size. Δ = NEW − 992,168 = 409,032 B.
Re-computed at S2 with NEW = 1,402,408 B: Δ = 410,240 B; extension 410,240 × 6,960 = 2,855,270,400 lamports
(2.8553 XNT; paid on 2026-12-02, S6 step 1); deploy buffer (1,402,408 + 37 + 128) × 6,960 = 9,761,908,080 lamports (9.7619 XNT); deploy wallet peak
2.8553 + 9.7619 + 0.2 + 1.0020 + 0.0025 + 0.01 ≈ 13.83 XNT (≈ 12.82 for the deploy alone). The 15 XNT minimum stands.

**F1-b (owner answer of 2026-10-25): no keeper bond at S7.** The `arm_keeper` line of SPEC 9.3 (bond 20 XNT +
HouseKeeper rent 0.0024, from the INITIAL_KEEPER wallet) is not part of the upgrade any more, and neither is the
20.1 XNT that funded it. It is funded only on the later day of `s7.mjs --arm-keeper` (section 5, "Later").

| Item | Arithmetic | Paid by | XNT | Comes back? |
|---|---|---|---|---|
| ProgramData extension | Δ × 6,960 = 409,032 × 6,960 = 2,846,862,720 lamports | deploy wallet | 2.8469 | no |
| Deploy buffer | (NEW + 37 + 128) × 6,960 = 1,401,365 × 6,960 = 9,753,500,400 lamports | deploy wallet | 9.7535 | yes, when the deploy succeeds (or on `solana program close`) |
| Fees and the IDL buffer (the IDL buffer rent is about 0.084) | SPEC 9.3 allowance | deploy wallet | 0.2 | partly |
| `init_seat` bond + OracleSeat rent | max(1 XNT, 10% of the free pool at S7) + (157 + 128) × 6,960 = 1 XNT + 1,983,600 lamports | deploy wallet (or the operator) | 1.0020 if the free pool is below 10 XNT (re-read at S5) | the bond, on a graceful resign to SEAT_REFUND_INITIAL |
| `init_extra` rents | ExtraState (90 + 128) × 6,960 = 1,517,280 + extra_vault (8 + 128) × 6,960 = 946,560 = 2,463,840 lamports | deploy wallet | 0.0025 | no |
| `refresh_collection_uri`, `set_architect`, `lock_collection_royalties` (with the payee top-up to 0.001 XNT) | fees + 1,000,000 lamports at most | deploy wallet | < 0.01 | no |
| **Deploy wallet peak = total peak** | 2.8469 + 9.7535 + 0.2 + 1.0020 + 0.0025 + 0.01 = 13.8149 (the deploy alone: 2.8469 + 9.7535 + 0.2 = 12.8004) | | **≈ 13.81** (≈ 12.80 for the deploy alone) | ≈ 10.75 (9.7535 + the 1-XNT seat bond) |
| `arm_keeper` bond + HouseKeeper rent | not at S7 (F1-b); later: ≥ 20 XNT + (213 + 128) × 6,960 = 2,373,360 lamports, from the INITIAL_KEEPER wallet | — | **0 at S7** (was 20.0024; the total peak was ≈ 33.82) | — |

Fund at least 15 XNT on the deploy wallet before S6 (the ≈ 13.81 peak plus a margin for fees and a retry). The
INITIAL_KEEPER wallet needs only its transaction fees, at least 0.1 XNT (the S5 census default): no keeper bond is
posted at S7. Re-read both balances at S5. Any bankroll seed is separate and never comes from either amount (OD-28): it is
funded only by outside LPs or by project income moved from role to role; until then the house games stay hidden.

The funding needed before S6, line by line, with the balances read on chain on 2026-10-26
(slot 88,705,396: deploy wallet 2.2127 XNT, oracle wallet 0.4904 XNT, INITIAL_KEEPER wallet 0.2000 XNT):

| Line | Arithmetic | XNT |
|---|---|---|
| Deploy wallet, up to ≥ 15 | 15 − 2.2127 | 12.79 |
| INITIAL_KEEPER wallet, fees only (no bond: F1-b) | + 0.1 | 0.10 |
| Proof-plan test wallets | about 18 (about 12 come back) | 18 |
| Oracle wallet | + 1 | 1 |
| Keeper bond (20.1 before F1-b) and bankroll seed (OD-28: only from outside LPs or project income moved from role to role, never from this transfer) | not sent | 0 |
| **Total** | 12.79 + 0.10 + 18 + 1 = 31.89 | **≈ 32** |

The EVM gas for the proof-plan burns is separate and not in this total. The operator re-computes the total the day
before, with the balances of that day and the S2 size. The earlier totals (≈ 55-60 XNT, ≈ 52 and
≈ 90 XNT in earlier plans) included the 20.1 XNT keeper line (52 − 20.1 ≈ 32) and no longer apply.

| Funding received (S0) | Value |
|---|---|
| The single funding transfer | arrived on 2026-11-08; the deploy wallet `7PuG8ELKXzvZqVLawFnmjDJqq4KEyRhssKQEq7aQM6Qd` then held about 34.21 XNT (finalized). The other lines of the table above are paid from it, role to role, in public. No outside money goes into the project after it (D-04) |

| Balance check at S5 | Value |
|---|---|
| Deploy wallet `7PuG8…` balance | 31.275651974 XNT (≥ 15), S5 census of 2026-12-16 |
| INITIAL_KEEPER wallet balance | 0.2 XNT (≥ 0.1, fees only: no keeper bond at S7, F1-b) |
| Free pool (reward vault − rent − `reward_reserved`), and the resulting seat bond | 6.430921842 XNT, bond 1 XNT |

## 4. Gates before S6 (every line must be "yes")

| Gate | Evidence | Yes / no |
|---|---|---|
| Section 10 decisions recorded (S0) | the public decision sheet, `docs/decisions/2026-11-OD-SHEET.md` (published 2026-11-09) | yes |
| `cargo test -p moon-forge --lib` green, incl. the frozen errors 6000-6100 (8.7 item 1) | the S2 build commit's tree, 2026-11-19 (Rust 1.94.0): 158 passed, 0 failed | yes |
| Integration B-1 … B-14 green twice in a row (8.7 item 2) | program-tests runs 44731426572 (2026-11-20) and 45645207539 (2026-11-25, with the oracle e2e: 59 ok, 0 failed); the program source is unchanged since a318c7a | yes |
| Stress green for 3 seeds (8.7 item 3) | program-tests runs 45645207539 (seed 42), 45656235080 (seed 7) and 45663491513 (seed 1337), 2026-11-25, all green at commit 578a16f; the program source is unchanged since a318c7a | yes |
| Upgrade rehearsal 8.5 green with the merged binary, modes a and b (`REHEARSAL_MODE=a|b bash tests/run-upgrade.sh`) | 2026-11-25, the localnet twin of the S2 source (1,402,392 B, sha256 `4c8df3cc…68b8`, IDL `9617cd5e…a72f`): mode a all 65 checks, mode b all 62 checks; log sha256 `5325de23…b071` (a) and `d26cbb5d…6e27` (b) | yes |
| Mainnet-fork rehearsal 8.6 green with the S2 mainnet build (`MAINNET_SO=target/deploy/moon_forge.so bash tests/mainnet-fork.sh`) | 2026-11-20, the S2 binary (sha256 `4be7e34d…99b5`) on the Agave 3.1.11 test validator and on the Tachyon 4.0.3 test validator with X1 mainnet's feature set: green both times (section 8) | yes |
| Mainnet-fork rehearsal 8.6 repeated on Tachyon 4.1.3 (added 2026-12-10: X1 mainnet requires validator version 4.1.3 since epoch 471, about 2026-12-07, and activates the v4.1 feature gates about one per epoch): the S2 binary, unchanged, on the Tachyon 4.1.3 test validator with X1 mainnet's feature set, and again with every v4.1 gate on (SIMD-0458, SIMD-0406, SIMD-0431, SIMD-0291, SIMD-0337, SIMD-0186, SIMD-0286, SIMD-0437); the program reads rent from the runtime (`Rent::get()` in `programs/moon-forge/src/utils.rs`; the fixed rent values are in unit tests only), so the rent cuts of SIMD-0437 change no rule; the deploy goes ahead only if both runs are green | 2026-12-11, workflow `.github/workflows/x1-runtime-rehearsal.yml`, GitHub Actions run 48729441132 (https://github.com/xen-moon-forge-protocol/Moon-Forge/actions/runs/48729441132): Tachyon 4.1.3 built from the official repository at commit c9c029de; the S2 binary rebuilt from tag `program-2026-11-25` (1,402,408 B, sha256 4be7e34d…99b5, the published values); X1 mainnet feature set (237 active): PASS, log sha256 abad10f979fad0fb40869e4cb588e0c0bae9b32659fae259fcb278b3f3b69c89; with the announced v4.1 gates on (246 active; SIMD-0500 off, as on X1): PASS, log sha256 59e4b709f50a6f43ac38716e6c368fce4d24c95a2453ab0fafa394bd931aa8f8; both: 12/12 cloned accounts byte-identical before and after the deploy, the S7 first-run steps sent, no HouseKeeper | yes |
| Reproducible build: two clean clones, same sha256 (8.7 item 7) | section 2 | yes |
| 8.7 item 6 as changed by the order of 2026-10-23: no v3 epoch can be published before S6 (the oracle refuses a v3 publish on the old binary), so before S6 the dual-mode oracle publishes the 2026-11-22 epoch under v2 and `verify --full` passes on it, and a dry v3 build of the same week (base + extra heartbeat) runs without error. The real base + extra pair is checked at the first v3 epoch, the first Sunday after S6 (2026-12-20 for S6 on 2026-12-16; it was 2026-11-29 for S6 on 2026-11-25, 2026-12-06 for S6 on 2026-12-02 and 2026-12-13 for S6 on 2026-12-09). **accepted by the order of 2026-10-23** | no v2 epoch on 2026-11-22 (quiet week, no burn since epoch 1; both oracle runs green, nothing to publish); `verify --full` green on epoch 1 (the last v2 epoch), 2026-11-22, log sha256 `58dd5e729700e725b02c1dc7e6790268b8ed7495f8ab8a28e260c49650c8e778`; dry v3 build of the week green, 2026-11-22: base heartbeat epoch 2 (0 leaves, data hash `c5024621…b5dd`) and extra heartbeat (budget 0), both self-verified, Avalanche skipped by the A5-c quote-price guard (4.45% > 3%); run with the live verdict forced to "upgraded" in a scratch copy, since the shipped oracle builds only v2 on the live binary (R-3); log sha256 `b71af822f2a9a6c965857947156314ec1f6270c62a6c0921af42e008916557cf` | yes |
| New keeper ran ≥ 24 h on mainnet against the old program (S4) | NOT met as 24 continuous hours: the keeper runs in turns on GitHub Actions. Deferred on 2026-11-25 to the day the house keeper is armed (section 5, "Later"), where the 24 continuous hours are required; the upgrade arms no keeper (F1-b) | deferred |
| S5 census at S6 − 30 min: `node scripts/upgrade/census.mjs --stage s5 --keeper-wallet <OD-25> --deploy-at <planned start, ISO UTC> --out census-s5.json` (read-only, never sends; written and rehearsed on localnet on 2026-10-25 by `tests/run-upgrade-tooling.sh`, and run read-only on mainnet the same day, where every program gate was green and only the deploy-wallet balance was short before the funding; the S6, S7 and S9 stages of the same script follow those steps, `scripts/upgrade/README.md`): every in-flight account listed; last-deploy slot 85,429,880 (97,511,331 and data length 1,402,408 since the extension of 2026-12-02: pass `--expect-deploy-slot 97511331 --expect-data-len 1402408`); both authorities 7PuG8…; no jackpot round DRAWING; no v1 PredRound within 30 min of 12:00 / 14:00 UTC; any epoch published < 48 h ago noted (its remaining claims wait once); the window refused within 30 min of 12:00 / 14:00 UTC or 6 h of Sunday 00:00 UTC; both balances and the seat bond reported (the INITIAL_KEEPER balance only has to cover its fees, ≥ 0.1 XNT by default: no keeper bond at S7, F1-b) | census file and its sha256 (printed by `--out`): 2026-12-16 16:06 UTC, OK 15/0/0, sha256 `1b52baffba0d646ad36614f933bbc34d91ba758cdc7c673f6ae14a8b98ff2fbe` | yes |
| `docs/UPGRADE-2026-11.md` published with the review commit (tag `upgrade-review-2026-11`, 9d63e9f, 2026-11-02 08:35 UTC; a published tag is never moved) and the amended source (new tag `upgrade-review-2026-11-amended`) at least 7 days before S6 (by Wednesday 2026-11-11 16:00 UTC for 2026-11-18; published 2026-11-03, so also in time for 2026-11-25), and the S2 build commit with its hashes published in it at least 48 hours before S6 (by Monday 2026-11-23 16:00 UTC for 2026-11-25, so also in time for 2026-12-02, 2026-12-09 and 2026-12-16; 2026-11-16 before the schedule change of 2026-11-14); a later hash moves S6 by a week | commits 9d63e9f (tag `upgrade-review-2026-11`), 7046060 (tag `upgrade-review-2026-11-amended`) and a318c7a (tag `program-2026-11-25`, hashes published 2026-11-20) | yes |
| Boundary notice and the site release that names the last v2 publish transaction (`V3_BOUNDARY`): Monday 2026-11-23 06:00 UTC, right after the quiet period (2026-11-09 before the schedule change of 2026-11-02, 2026-11-16 before that of 2026-11-14). Burns made after the last v2 publish wait for the first v3 epoch; the site's Forge holds new burns from 00:00 UTC of the boundary date until that release, and the notice says so. If S6 slips, the oracle publishes no v2 epoch with those burns: they wait for the first v3 epoch (C-14) | notice commit 23530ac (pushed 2026-11-23 13:24 UTC; site deploy run 45183615982 green) | yes |
| Window (order of 2026-10-23, moved by the schedule changes of 2026-11-02 and 2026-11-14): Wednesday 2026-11-25 at the earliest, 16:00-20:00 UTC, once S1-S5 are green; if a gate is not green (for example the 7-day metadata gateway check is not READY by the S2 deadline, Monday 2026-11-23 16:00 UTC; this gate moved the window from 2026-11-18 on 2026-11-14), S2 and S6 move to the next Wednesday, 2026-12-02, same hours, and every later date moves by a week; never within ±6 h of Sunday 00:00 UTC, within 30 min of 12:00 / 14:00 UTC, or between an epoch build and its publish. Cutoff (published 2026-12-02): S6 step 4 (the deploy) starts no later than 19:15 UTC, so that S6 and S7 end inside the window; if the buffer is not written and checked (steps 2-3) by then, the deploy is not attempted, the buffer is closed and S6/S7 move under this row's rule | **2026-11-25: window not used.** Nothing was signed or sent; the program (last-deploy slot 85,429,880), both authorities (7PuG8…) and the IDL are unchanged; the S5 census of 15:46 UTC was read-only (OK: 14 ok, 1 warn, 0 fail). Reason: one pre-S6 gate, the check of the project mailbox for review findings, could not be completed in time. Under this row's rule S6/S7 move to **Wednesday 2026-12-02, 16:00-20:00 UTC** and every later date by a week (`docs/UPGRADE-2026-11.md`, schedule change of 2026-11-26); S2 is not repeated: the program is unchanged, so the hash published 2026-11-20 stays valid. **2026-12-02: window used, not completed.** S6 step 1 landed: the program account was extended by 410,240 bytes (data length 992,168 → 1,402,408 = NEW; about 2.855 XNT of rent paid by the deploy wallet; the extension does not change the code); on X1 it also moved the ProgramData last-deploy slot from 85,429,880 to 97,511,331 (the extension, not a deploy). Step 2 (write-buffer) did not finish: the public X1 RPC endpoint rate-limited most write transactions (HTTP 429); at 19:15 UTC, the cutoff for starting step 4 (rule above), the buffer was incomplete, so steps 3-4 were not attempted; the buffer was closed and its rent returned to the deploy wallet. The program code (still v2), the IDL, both authorities (7PuG8…) and every account are unchanged. Under this row's rule S6/S7 move to **Wednesday 2026-12-09, 16:00-20:00 UTC** and every later date by a week (`docs/UPGRADE-2026-11.md`, schedule change of 2026-12-02); S2 is not repeated (no new build: the hash published 2026-11-20 stays valid). On 2026-12-09 step 1's after-check already holds (data length = NEW), the S5 census is run with `--expect-deploy-slot 97511331 --expect-data-len 1402408`, and the buffer write is paced to stay within the public RPC rate limit. **2026-12-09: window not used.** Nothing was signed or sent; the program (code still v2, data length 1,402,408 B, last-deploy slot 97,511,331), both authorities (7PuG8…) and the IDL are unchanged, and the deploy wallet did not move. The paced buffer write was rehearsed on mainnet on 2026-12-07 on throwaway buffers: the whole binary was written well inside the public RPC rate limit, and the buffers were closed. Under this row's rule S6/S7 move to **Wednesday 2026-12-16, 16:00-20:00 UTC** (step 4 starts no later than 19:15 UTC) and every later date by a week (`docs/UPGRADE-2026-11.md`, schedule change of 2026-12-10); S2 is not repeated (no new build: the hash published 2026-11-20 stays valid). On 2026-12-16 the S5 census is run with `--expect-deploy-slot 97511331 --expect-data-len 1402408`, and the mainnet-fork gate on Tachyon 4.1.3 above must be yes. 2026-12-16: start time 16:00 UTC (buffer write 16:00-16:06, deploy 16:07:14) | moved (2026-11-25); not completed, moved (2026-12-02); not used, moved (2026-12-09); 2026-12-16: used, S6 and S7 completed by 16:09 UTC |

## 5. S6 commands (one session)

Shell variables for the session (the paths are examples; no key material is written into any file of the repo). Run every
command from the repository root: `anchor` refuses anywhere else ("Not in anchor workspace.", found in the dry run of
2026-11-20 on a local fork of the mainnet accounts):

```bash
RPC=https://rpc.mainnet.x1.xyz
PROGRAM=57UE1U1t23ztg2noLp8pcpGW1B1Xw25rLH6ra9Mchea9
WALLET=~/.config/solana/deploy-wallet.json   # 7PuG8…, the current upgrade + IDL authority
SO=target/deploy/moon_forge.so               # the S2 binary, built from the S2 tag
IDL=target/idl/moon_forge.json               # the S2 IDL as built (LF line ends); never a Windows checkout copy, whose CRLF line ends change the sha256
S2_SHA=4be7e34db410c416a3f97f97896e331c6eabf9ed2ccbbc195fc61fbcce6199b5   # section 2
NEW=$(stat -c %s "$SO")                      # must equal section 2
DEPLOY_KEY=DGeGqSjsdWK385DmFYmy2ZKpoebEur3ZQrSiVPn6Ah7X  # OD-32 public key (section 1)
DEPLOY_KEY_FILE=____                         # a copy of the deploy key file in RAM only (/dev/shm), made from its offline copy for steps 9-10; never on a disk
```

| # | Command | Check before the step | Check after the step |
|---|---|---|---|
| 0 | `sha256sum "$SO"`; `solana program show "$PROGRAM" -u "$RPC"`; `solana balance -k "$WALLET" -u "$RPC"` | the operator reads the repository variable `KEEPER_ENABLED` through the API with the project token (Variables read and write), so step 4 can switch it; no GitHub web step at S6 or S7 | sha256 = `$S2_SHA`; size = NEW; last-deploy slot 85,429,880; authority 7PuG8…; data length 992,168; balance ≥ 15 XNT |
| 1 | `solana program extend "$PROGRAM" $((NEW-992168)) -k "$WALLET" -u "$RPC"` | step 0 all yes | `solana program show` data length = NEW. The extension is permanent but harmless: the old code keeps running |
| 2 | `solana-keygen new --no-bip39-passphrase -o /tmp/buf.json` then `solana program write-buffer "$SO" --buffer /tmp/buf.json --buffer-authority "$WALLET" -k "$WALLET" -u "$RPC"` | step 1 done | the buffer address is printed: `BUF=<address>` |
| 3 | `solana program dump "$BUF" /tmp/buf.so -u "$RPC"`; `head -c "$NEW" /tmp/buf.so \| sha256sum`; `tail -c +$((NEW+1)) /tmp/buf.so \| tr -d '\0' \| wc -c` | | the sha256 = `$S2_SHA` and the remainder count is 0. Any mismatch: ABORT (section 6) |
| 4 | `solana program deploy --buffer "$BUF" --program-id "$PROGRAM" --upgrade-authority "$WALLET" -k "$WALLET" -u "$RPC"` | steps 0-3 all yes; the S5 census is < 30 min old; no jackpot round DRAWING right now; the repository variable `KEEPER_ENABLED` is off for the deploy minutes (set by the operator through the API with the project token, which has Variables write; no GitHub web session at S6) and no keeper run is in progress | a signature is printed; the buffer rent is back on the wallet |
| 5 | `solana program show "$PROGRAM" -u "$RPC"`; `solana program dump "$PROGRAM" /tmp/live.so -u "$RPC"`; `head -c "$NEW" /tmp/live.so \| sha256sum`; `solana-verify get-program-hash -u "$RPC" "$PROGRAM"` (or the zero-stripped sha256 of /tmp/live.so) | | a new last-deploy slot; sha256 = `$S2_SHA`; executable hash = section 2. A mismatch: STOP, nothing else runs (section 6) |
| 6 | Wait ≥ 1 slot. Simulations of SPEC 6.3 step 1: `init_seat` (not custom error 101), `create_war` (SealedJoinRequired), `place_bet` (KeeperRequired) | step 5 all yes | the three expected answers |
| 7 | From the repository root: `anchor idl upgrade --filepath "$IDL" "$PROGRAM" --provider.cluster "$RPC" --provider.wallet "$WALLET"` then `anchor idl fetch "$PROGRAM" --provider.cluster "$RPC" --provider.wallet "$WALLET" > /tmp/idl.json` | `sha256sum "$IDL"` = the IDL sha256 of section 2 (the LF file: a CRLF copy of the same JSON gives another hash) | `/tmp/idl.json` equals the file as JSON (the rehearsal compares them the same way) |
| 8 | From the repository root: `anchor idl set-authority --program-id "$PROGRAM" --new-authority "$DEPLOY_KEY" --provider.cluster "$RPC" --provider.wallet "$WALLET"`; `anchor idl authority "$PROGRAM" --provider.cluster "$RPC" --provider.wallet "$WALLET"` | step 7 green | the IDL authority = `$DEPLOY_KEY` |
| 9 | `solana program set-upgrade-authority "$PROGRAM" --upgrade-authority "$WALLET" --new-upgrade-authority "$DEPLOY_KEY_FILE" -k "$WALLET" -u "$RPC"` (the new key signs, so a typo cannot hand the program to an unknown key; never use `--skip-new-upgrade-authority-signer-check`; `-k "$WALLET"` makes the deploy wallet the fee payer: without it the CLI's default keypair pays, and an empty default keypair fails the step after the IDL authority has already moved) | steps 5-8 green | `solana program show`: authority = `$DEPLOY_KEY` |
| 10 | Delete the session copy of the deploy key file (`rm -f "$DEPLOY_KEY_FILE"`; it lived in /dev/shm, so it never reached a disk). `solana program show "$PROGRAM" -u "$RPC"`; from the repository root `anchor idl authority "$PROGRAM" --provider.cluster "$RPC" --provider.wallet "$WALLET"` | | both authorities = `$DEPLOY_KEY`; the hot wallet 7PuG8… holds no upgrade or IDL power from here to S9 (it stays the architect payee until `set_architect` runs at S7) |
| 11 | Update `health-pins.json` (the expected upgrade and IDL authority = `$DEPLOY_KEY`) with `node scripts/upgrade/pins.mjs --stage s6 --deploy-key "$DEPLOY_KEY"`, then the same with `--write`, in the same session and a reviewed commit; then `node scripts/upgrade/census.mjs --stage s6 --deploy-key "$DEPLOY_KEY" --keeper-wallet <OD-25> --seat-cold <OD-16> --expect-deploy-slot <new slot>` | step 10 green | the next health run shows the pin rows OK, so the stable-days streak does not restart |

Then S7 starts, the same day (operator; SPEC 6.3 steps 3-10 in that order except step 8, `arm_keeper`, which F1-b
moves to a later day; the IDL upgrade being already done at
step 7 above: `refresh_collection_uri`, `set_architect` with both
signatures, `lock_collection_royalties` by the OD-22 payee (the client refuses unless `config.architect` equals the
OD-22 key of section 1), `init_seat`, `init_extra` before any forge is announced, releases, announcement; **no
`arm_keeper` and no `take_keeper`: the house keeper is not armed at S7 and no keeper bond is posted**, F1-b, owner answer
of 2026-10-25). **S7 needs two signatures:** `set_architect` is signed by the deploy
wallet 7PuG8… and the new OD-22 payee together, and `lock_collection_royalties` by the OD-22 payee; the payee key file is
copied from its offline copy for these two transactions only. The S7 mainnet client is `scripts/upgrade/s7.mjs`:
SPEC 6.3 steps 3-7, one transaction each (`refresh_collection_uri`; `set_architect`; `lock_collection_royalties`, which
also tops the payee up to 0.001 XNT from the deploy wallet, because Metaplex Core charges the collection's rent
difference to the payee; `init_seat`; `init_extra`, whose transaction and block time it prints as the OD-9 boundary),
then the health pins. By default it sends no `arm_keeper` and no `take_keeper`: `--steps arm-keeper` and the keeper key
file are refused at S7, and `--keeper <OD-25>` is only checked against the key compiled into the deployed binary. With
it: `scripts/upgrade/census.mjs` (the S5, S6, S7 and S9 censuses; at S7 and S9 it expects NO HouseKeeper),
`scripts/upgrade/pins.mjs` (the health pins at S6 step 11, S7 and S9; the keeper pin stays unpinned),
`scripts/upgrade/pin-elf.mjs` (the `UPGRADED_ELF` pin, section 2) and `scripts/upgrade/s9.mjs` (the freeze: one
transaction that erases the IDL authority and removes the upgrade authority, so both go together or neither does).
Each is a dry run by default, sends only with `--send` (and `--mainnet` on X1 mainnet), refuses any key file whose
public key differs from section 1, and skips a step already done, so a re-run resumes. All of them were rehearsed on
localnet with the upgrade-day key layout (the DEPLOY_KEY and the payee as fresh keys apart from the deploy wallet, the payee at
0 XNT): `tests/run-upgrade-tooling.sh`, 64 checks green twice on 2026-10-25 with the arm at S7, and again in round 6
(2026-10-26) with the F1-b steps and the later arm after the freeze (section 8). The command of each stage is in
`scripts/upgrade/README.md`. S7 command: `node scripts/upgrade/s7.mjs --payee <OD-22> --keeper <OD-25> --seat-cold
<OD-16> --seat-refund <OD-20> --deploy-key <OD-32> --metadata-base <METADATA_BASE_URI>` (dry run), then the same with
`--deploy-wallet-key <file> --payee-key <file> --send --mainnet`.

S7 also, in this order after the transactions: `health-pins.json` moved to the new architect payee and the seat keys;
the keeper pin stays unpinned, because no HouseKeeper exists (reviewed commit, same session); `node
scripts/upgrade/census.mjs --stage s7 ...` green, with its "HouseKeeper not armed (F1-b)" row; `npm run keeper -- --once`
reports the role "no-seat"; `KEEPER_ENABLED` back on (set by the operator through the API with the project token, as at step 4); the site constants `S7_PROGRAM_TAG` and `S7_VALID_FROM` set, and
the prerendered pages, `llms.txt`, `llms-full.txt`, the JSON-LD and the agent card regenerated (`V3_BOUNDARY` was set at
the boundary release). **House games and the Jackpot stay hidden on the site from S7 (D-39, F1-b):** Coin Flip,
High-Low, Void Rush and the Jackpot are listed on the site only after a continuous keeper has met the published service
levels (anchors within 150 slots, reveals within 10 minutes, SPEC 9.5) for a week, in a site release
(`KEEPER_SLA_MET`). Why: until a keeper runs continuously, a posted bond could be drained at no cost (house bets that
nobody anchors are refunded in full, and the bond pays the edge and forfeits the stake), so no bond is posted, and
without a keeper seat the program takes no house bet and a Jackpot round that ends refunds every entry. The exits of
bets and entries already made stay available.

**Later (not part of the upgrade, and not before a keeper runs continuously): arming the house keeper.** On the day a
keeper has run continuously for at least 24 hours with the INITIAL_KEEPER key, as an always-on loop outside GitHub
Actions (SPEC 9.5; the S4 gate of a new keeper), and only then:
0. check first that the live site still gates the Jackpot on `KEEPER_SLA_MET` as well as on the bond (fixed in round 6:
   `frontend/src/v3/keeper.ts` `jackpotOffered` needs both, and `KEEPER_SLA_MET` is false until the release that ends
   the service-level week; at S7 it is hidden anyway, because no seat exists);
1. fund the INITIAL_KEEPER wallet with the bond (at least 20 XNT) + 0.1 XNT for the seat rent and fees, from project
   wallets only (the architect payee's income or the deploy wallet's O-10 reserve, moved from role to role in public):
   no outside money goes into the project after the single funding transfer before S6, and none is planned for this; if project
   wallets do not hold it, the keeper is not armed and house games and the Jackpot stay hidden on the site (BOND-GRIEF,
   disclosed);
2. `node scripts/upgrade/s7.mjs --arm-keeper --payee <OD-22> --keeper <OD-25> --continuous-keeper-since <its start, ISO UTC> --keeper-key <file>`
   (dry run; it refuses a start less than 24 hours before the chain time, any other key file, and the S7 steps), then
   the same with `--send --mainnet`: `arm_keeper` through the oracle's own `keeper-arm`, then the keeper pin
   (`pins.mjs --stage keeper`, reviewed commit). `arm_keeper` needs no upgrade authority, so this works before or after S9;
3. `node scripts/upgrade/census.mjs --stage s7|s9 ... --keeper-armed` green, and `npm run keeper -- --once` on that
   keeper reports the role "holder" (R-4);
4. the service-level week starts at the arm (the script prints its earliest end). The site lists house games and the
   Jackpot only after 7 days of the published service levels, by a release that sets `KEEPER_SLA_MET` and is announced.

Order of the IDL upgrade (order of 2026-10-23). SPEC 6.3 listed `anchor idl upgrade` as S7 step 2, signed by the
DEPLOY_KEY after the authority move, while SPEC 9.1 says the owner signs nothing at S7. The order of 2026-10-23
settles it: the IDL upgrade runs in the S6 session, at step 7, still under 7PuG8…, before the authorities move (steps
8-9). The DEPLOY_KEY is then needed only once at S6 (step 9) and once at S9. This is recorded on the S0 decision
sheet (row "OD-32 (order)").

## 6. Abort and rollback rules

- **Before step 4 (the deploy)**, any failed check means ABORT. Run `solana program show --buffers -k "$WALLET" -u "$RPC"`
  and then `solana program close "$BUF" -k "$WALLET" -u "$RPC"`, which returns about 9.75 XNT. The program is unchanged.
  The extension of step 1 stays and costs nothing more. Retry another day from step 0.
- **Step 4 fails** (the transaction errors or times out): the program is unchanged until the deploy succeeds. Check with
  `solana program show`: if the last-deploy slot is still 85,429,880, close the buffer as above. Never deploy twice
  without that check.
- **Step 5 hash mismatch** (the live bytes are not the S2 binary): STOP. Do not run steps 6-10 or S7. The authority is
  still 7PuG8…, so a corrected deploy from a fresh buffer is possible after diagnosis.
- **Steps 6-8 show a defect**: do not move the authorities yet. Keep the site paused (house games closed, no forge
  announced) and decide between a fix-forward (back to S1, a corrective upgrade with the full rehearsal) and an
  emergency rollback.
- **Step 7 refused with RequireGteViolated** (custom error 0x9ca: the compressed IDL is larger than the 16,214 B the
  account holds; the S2 IDL should be about 11.9 KB, so this is not expected): the on-chain IDL is unchanged. Run
  `anchor idl close "$PROGRAM"` and then `anchor idl init --filepath "$IDL" "$PROGRAM"`, both from the repository root with
  `--provider.cluster "$RPC" --provider.wallet "$WALLET"` and before step 8. The account is re-created at the same
  address with twice the compressed size (about 0.17 XNT rent for 12 KB). Then fetch and compare again. anchor-cli
  0.32.1 has no resize command, and the program's IdlInstruction::Resize only works on an empty IDL account.
- **Emergency rollback** (before S7 step 6): redeploy the dumped live ELF (zero-stripped sha256
  `7a990932…86a1d`) through a fresh buffer. This is possible because no account changed size or field order; v3-only
  PDAs created meanwhile are left unused. After `init_seat` / `init_extra`, fix-forward only (no `arm_keeper` runs at
  S7: F1-b).
- **Account state is never rolled back.** After S9 (`--final`, `erase-authority`) nothing can be changed.
- Any step not listed here, any unexpected prompt, or a balance below section 3: ABORT before step 4, and after step 4
  STOP before the next step.

## 7. What is signed

Each item is recorded with its date and UTC time:

1. **S0**: the section 10 decisions of SPEC-UPGRADE-v2 (the default or the chosen alternative for each OD), the public
   keys of section 1 and the funding of section 3 are recorded on the public decision sheet (no signature).
2. **S6**, before step 4: the sha256 and the executable hash of section 2 and the IDL sha256. The hashes are signed
   with the DEPLOY_KEY as an off-chain message, which proves that the signer holds that key:
   `solana sign-offchain-message -k "$DEPLOY_KEY_FILE" "Moon Forge v3 S6: binary sha256 <S2_SHA>, executable hash <HASH>, IDL sha256 <IDL_SHA>"`.
   The signature goes in the table below and in SECURITY.md. Done on 2026-11-20, ahead of S6 (the key file copied into RAM
   only, then shredded); at S6 before step 4 the operator only re-runs the check command of the table.
3. **S6**, after step 10: that both authorities are the DEPLOY_KEY and that the deploy matched the hashes.
4. **S9** (the third signature): the freeze, on its own sheet. The order after the freeze transaction: publish first (the
   signatures and the hashes in SECURITY.md, IMMUTABILITY.md, README.md, `llms.txt` / `llms-full.txt` and the agent
   card); then delete the repository variable `PAT_EXPIRES` through the API, so the health check shows no lasting warning
   about the token. No token is revoked at S9: the push token is no longer used and expires by itself 90 days after
   its creation; the sealed emergency token stays sealed.

| Signature | Text signed | Signature / commit | Date (UTC) |
|---|---|---|---|
| S0 decisions (public decision sheet) | section 10 table + sections 1 and 3 | recorded, not signed: the commit that adds `docs/decisions/2026-11-OD-SHEET.md` | 2026-11-09 |
| S6 hashes (DEPLOY_KEY off-chain message) | the line of item 2, exactly: `Moon Forge v3 S6: binary sha256 4be7e34db410c416a3f97f97896e331c6eabf9ed2ccbbc195fc61fbcce6199b5, executable hash 802f5769158e5f5198c77abdc66ef45bf7ec7ac40c746575013026852cf61800, IDL sha256 9617cd5eaf80168026957ae77396fc72497e9c154de2f55432b0f571e793a72f` | signature `3EcmkYhmDHeaAentUcfNV7TVH2U1DvNwknFEBxi6yG4Ghg2f7HqvuzsnDsbseorfP6XvYG4LsErgXfw33ThS9Kvf`; check: `solana verify-offchain-signature "Moon Forge v3 S6: binary sha256 4be7e34db410c416a3f97f97896e331c6eabf9ed2ccbbc195fc61fbcce6199b5, executable hash 802f5769158e5f5198c77abdc66ef45bf7ec7ac40c746575013026852cf61800, IDL sha256 9617cd5eaf80168026957ae77396fc72497e9c154de2f55432b0f571e793a72f" 3EcmkYhmDHeaAentUcfNV7TVH2U1DvNwknFEBxi6yG4Ghg2f7HqvuzsnDsbseorfP6XvYG4LsErgXfw33ThS9Kvf --signer DGeGqSjsdWK385DmFYmy2ZKpoebEur3ZQrSiVPn6Ah7X` → "Signature is valid" (signed early, before S6, so it is public before the upgrade; also in SECURITY.md and docs/UPGRADE-2026-11.md section 2) | 2026-11-20 |
| S6 completed | "deployed `<S2_SHA>`, last-deploy slot ____, authorities = DEPLOY_KEY": deployed `4be7e34db410c416a3f97f97896e331c6eabf9ed2ccbbc195fc61fbcce6199b5`, last-deploy slot 100,797,580, authorities = DEPLOY_KEY | deploy `2eyNvxorCMAtoc52YhcDk95b1Exbh3L2V5fdDybszSziGevxmZgiqbWZdfBNcgMYmGf6txAC272FdouErMZ2moAM`; upgrade authority `4DYxWCkmgRYkR5N1j28QwhF1CjcVbDfKrQenTcsSAAVqcDp4RStEQ7XU2rxxABdqhnXEkhbcfJHnMBhPrzjAFoba`; IDL authority `5GGo7Ybqtc5fLt4wMi29UmojXP3KEawJe1ge1TAJfVVPJFmE5pBMYtGTqx4dt83GJP4jS9ZgbdUqHmpTgGEXrYtq`; census S6 `5c059d99…1f93e`, S7 `1ff75856…660ca` | 2026-12-16 |

## 8. Rehearsal evidence available on 2026-10-23, with the S2 rows of 2026-11-20 (local only, nothing sent to mainnet)

| Rehearsal | Binary | Result |
|---|---|---|
| 8.6 mainnet fork (`tests/mainnet-fork.sh`) | throwaway-value MAINNET build, 1,395,600 B, sha256 `681a7ff9…1c5a` (fresh keys for that run, never deployable) | green: 12/12 cloned mainnet accounts byte-identical before and after; `init_seat` simulated (not 101); `create_war` SealedJoinRequired; `place_bet` KeeperRequired; `expire_epoch(1)` ClaimWindowOpen; `void_epoch(1)` HoldOver; S7 steps sent or simulated; four new PDAs present |
| 8.5 upgrade (`tests/run-upgrade.sh`), mode a | be03ad8 `--features localnet` twin (the be03ad8 mainnet build matches the live ELF, `7a990932…86a1d`), upgraded in place to the merged localnet build (1,395,560 B, sha256 `84d24682…ac06`) | green: 65 checks + deploy bytes + IDL steps, 355 s. Every Phase-A account kind exits as SPEC 6.1 says; the hold epoch is voided inside its hold in the first post-upgrade transaction |
| 8.5 upgrade, mode b | same | green: 62 checks + deploy bytes + IDL steps, 553 s. An old-style DRAWING jackpot settles through the legacy `settle_jackpot`; the hold epoch gets ClaimOnHold, then pays |
| IDL steps (both modes) | merged IDL `ffb85076…3789` (2026-10-23; mode a re-run green on 2026-10-25 with `d94c087d…`, 65 checks) | `anchor idl upgrade` + fetch = the file (compared as key-sorted JSON). An IDL larger than the account is REFUSED by `anchor idl upgrade` (RequireGteViolated); the working resize path is `anchor idl close` + `anchor idl init`. Mode a green again on 2026-10-25 with the round-4 IDL `9617cd5e…` (r4-confirm, 65 checks); mode b not yet re-run with it |
| Upgrade-day tools (`tests/run-upgrade-tooling.sh`, 2026-10-25, before F1-b: `arm_keeper` was still an S7 step) | the round-4 localnet build, 1,400,632 B, sha256 `2d17a98f…00aa`, IDL `9617cd5e…` | green twice, 64 ok and 0 failed: the S5 census on the old binary, S6 by this sheet's commands, `pin-elf`, `pins` and the S6 census, the S7 dry runs and send, a re-run that skips all six steps, the S7 census, the S9 dry run, send and census, and the DEPLOY_KEY refused after the freeze; every refused case and every dry run left the accounts byte-identical |
| Upgrade-day tools with F1-b (round 6, 2026-10-26: the F1-b version of `tests/run-upgrade-tooling.sh`) | the round-4 localnet build, 1,401,160 B, sha256 `bb3ef795…585d`, IDL `9617cd5e…` | green: 107 ok and 0 failed (481 s). S7 sends no `arm_keeper` (refused with `--steps arm-keeper` and with the keeper key file), the re-run skips all five steps, no HouseKeeper after S7, the keeper pin stays unpinned, the S7 and S9 censuses expect no HouseKeeper (`--keeper-armed` red); after the freeze the later `s7.mjs --arm-keeper` refuses a continuous keeper younger than 24 h, a non-UTC time, the deploy-wallet key file, another keeper key and a send without the key file, its dry runs change no account, its send arms the seat through the oracle's `keeper-arm` (bond 20 XNT), its re-run reports done, then the S9 census with `--keeper-armed` is green and without it red. An earlier run the same day (101 ok, 5 failed) lost only the oracle's own 30-s confirmation of the arm on a loaded host; the arm had landed, and the re-run reported it done and wrote the keeper pin |
| Reproducible build, round 4 + r4-fix (`tests/repro-build.sh`, 2026-10-25, r4-confirm) | two copies at different paths, mainnet feature set, throwaway values | byte-identical: 1,401,200 B, sha256 `4f5d6c2b…`; Cargo.lock unchanged. Not the S2 hash |
| Reproducible build (`tests/repro-build.sh`) | two copies at different paths, mainnet feature set, the same throwaway values in both | byte-identical: 1,395,600 B, sha256 `c2169723…4911`, executable hash `2b77217f…fa88` (equal to `solana-verify get-executable-hash`, v0.5.2). Not the S2 hash: re-run at S2 with the real values. `cargo build-sbf` rewrites Cargo.lock (one dependency edge): commit the rewritten lock before S2 |
| S2 builds (2026-11-19 and 2026-11-20, Agave 3.1.11 `cargo build-sbf`, platform-tools v1.52) | the S2 build commit's tree, mainnet feature set, real values | four clean builds byte-identical: 1,402,408 B, sha256 `4be7e34db410c416a3f97f97896e331c6eabf9ed2ccbbc195fc61fbcce6199b5`, executable hash `802f5769158e5f5198c77abdc66ef45bf7ec7ac40c746575013026852cf61800`: in place by `check-mainnet-guards.sh --final`, a second copy at another path, and both copies of `tests/repro-build.sh`; Cargo.lock unchanged (the lock already holds the rewritten edge). `check-mainnet-guards.sh` full mode green too (throwaway-key build green; the published test keys refused in both role orders) |
| S2 binary checks | the S2 binary | `pin-elf.mjs --expect-sha` ok (mainnet build, X1 mainnet still at slot 85,429,880: not deployed yet); INITIAL_KEEPER, SEAT_COLD_INITIAL = SEAT_REFUND_INITIAL, the mainnet oracle and the architect are each compiled in as 4 of 4 immediates; the published test keys and the localnet oracle key are absent; the turbo-gateway.com address is in the binary, the Arweave placeholder is not |
| 8.6 mainnet fork with the S2 binary (2026-11-20) | the S2 binary; Agave 3.1.11 validator, then Tachyon 4.0.3 with X1 mainnet's feature set | green both times: 12/12 cloned mainnet accounts byte-identical before and after the in-place deploy (extend by 410,240 B); `init_seat` simulated (not 101); `create_war` SealedJoinRequired; `place_bet` KeeperRequired; `expire_epoch(1)` ClaimWindowOpen; `set_architect` and `lock_collection_royalties` simulated; `refresh_collection_uri` sent (the cloned collection now holds the turbo-gateway.com address, 210 → 223 B); `init_seat` and `init_extra` sent; the seat's cold and refund keys are `2jYC9…`; `void_epoch(1)` HoldOver; no HouseKeeper (F1-b) |
| Upgrade-day tools with the S2 source (2026-11-20) | the `--features localnet` twin of the S2 build commit (1,402,392 B, sha256 `4c8df3cc…68b8`; it carries the turbo-gateway.com address, which is not a feature-gated value), IDL `9617cd5e…` | green: 107 ok and 0 failed, with `--metadata-base` read from `constants.rs`; the S7 census reads the collection URI `https://turbo-gateway.com/MiZZ…6FU/collection.json` |
