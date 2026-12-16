# Every exit without the site

*Status 2026-12-16, program as upgraded on 2026-12-16.* The site is a convenience. Every way to get your XNT or your Artifact out of Moon Forge is a program instruction that any client can send with an X1 RPC and the program's IDL, with no GitHub, no site and no permission from anyone. This page lists them.

**What you need:** an X1 RPC (`https://rpc.mainnet.x1.xyz` or any other), the wallet that owns the position, and the IDL: `anchor idl fetch 57UE1U1t23ztg2noLp8pcpGW1B1Xw25rLH6ra9Mchea9 --provider.cluster <rpc>` (sha256 of the published file `9617cd5eaf80168026957ae77396fc72497e9c154de2f55432b0f571e793a72f`), or the copy bundled in the agent kit (`agents/kit`, which wraps the common calls; its README lists the method names). For a claim you also need the leaf's proof, which is in the epoch file: `frontend/public/epochs/epoch-<n>.json` and `extra-<n>.json` in any clone of the repository, or a mirror ([MIRRORS.md](MIRRORS.md)).

| Position | Instruction | Who signs | When |
|---|---|---|---|
| Unclaimed base leaf, Launchpad | `claim_instant(epoch_id, tier, score, proof)` | anyone (XNT goes to the player in the leaf) | from publication + 48 h until publication + 90 days |
| Unclaimed base leaf, Orbit / Moon Landing | `claim_mission(epoch_id, tier, score, proof)`, then `withdraw_vested` | anyone; `withdraw_vested` pays the mission owner | same window; vesting 45 / 180 days from the claim |
| Leave a mission early | `eject` | the mission owner | any time (60% / 75% of the unvested part goes to the reward pool) |
| Unclaimed extra leaf | `claim_extra(epoch_id, index, amount, proof)` | anyone (XNT goes to the wallet in the leaf) | from publication + 48 h until publication + 90 days |
| Legacy Forge Drop (epochs published before the upgrade) | `seal_drop`, then `claim_drop(…)` or `claim_drop_xnt(…)` | anyone (the Artifact or XNT goes to the player in the leaf) | within the epoch's 90-day window |
| Game balance | `withdraw(amount)` | the owner (never a session key) | any time |
| Session key | `set_session(Pubkey.default, 0, 0)` | the owner | any time |
| House bet placed since the upgrade | `anchor_bet`, then `settle_bet_v2(reveal)` once the keeper revealed; or `refund_stalled_bet` (paid as a win if anchored and not revealed for 235,000 slots; stake back if never anchored within 512 slots, or once the anchor is 235,000 slots old if X1 ever stopped serving the SlotHashes sysvar) | anyone | as stated |
| House bet placed before the upgrade | `settle_bet` | anyone | within about 3 minutes (after that it counts as lost) |
| Be the House share | `house_request_withdraw(shares)`, then `house_withdraw(min_lamports)` | the depositor | withdraw within the 24 hours that follow the 24-hour cooldown |
| Jackpot entry | `settle_jackpot_v2(reveal)` or `settle_jackpot` (rounds drawn before the upgrade); `close_jackpot_entry` pays back a refunded entry | anyone | after the draw |
| Duel | `cancel_duel` (before anyone joins), `reveal_duel` / `reveal_duel_join`, `claim_duel_timeout` | creator / joiner / anyone | per the reveal windows |
| Moon Wars | `cancel_war` (open offer), `claim_war_timeout`, `settle_war` | creator / anyone | per the clocks |
| Prediction entry (claim and refund only; not on the site or in the kit) | `lock_prediction`, `settle_prediction`, `claim_prediction` | anyone; the payout goes to the entrant | after the round's times |
| Burn Lottery entry of a round open at the upgrade | `draw_draw`, `settle_draw`, `close_draw_entry` | anyone | after the round ends |
| Artifact | `recycle_artifact` (floor back); if Metaplex Core is closed (its program account still under the upgradeable loader and its ProgramData account gone), pass Core's ProgramData account `9ZC25KLUrfgSoFVgjE1rrydZBbZns58UXi8A8ZhTdGfr` as the one extra account at the end and the floor is paid without Core (the agent kit adds it by itself) | the holder | any time |
| Listing | `delist_artifact` (seller), `close_listing` (anyone, once stale or expired) | as stated | any time |
| Genesis Lunar Dust | `claim_airdrop(serial, proof)` with the proof from `frontend/public/airdrop/airdrop.json` | the listed wallet | until 2027-03-31 |
| An epoch you believe is wrong | recompute it (`cd oracle && npm run verify -- <file> --full`), then `void_epoch(epoch_id, bond)` or `void_extra_epoch(epoch_id, bond)` | anyone (bond to the reward pool) | during its 48-hour hold |
| A dead or resigned oracle seat, or a dead keeper seat | `take_seat(new_hot, new_cold, new_refund)`; for a dead seat, remaining accounts = the (Epoch, ExtraEpoch) pairs, newest first (the ExtraEpoch address even where none was published), from the last epoch down to the first one published more than 28 days ago (28 days + 24 hours unless you are the priority taker); none for a resigned seat. `take_keeper(tip, length, deposit)` | the oracle seat: the largest voider from day 28, anyone else from day 29, or, after a resign, the named successor at once and anyone 24 hours later; the keeper seat: anyone; each with the bond | a dead oracle seat: no epoch published in that window survived its hold, and the seat was taken longer ago than that; the keeper seat: after 28 days without a keeper arm, reveal or settle |
| A keeper seat that was never created | `arm_keeper(tip, length, deposit)` (with the oracle: `npm run keeper-arm -- --deposit 20 --yes`, [OPERATORS.md](../OPERATORS.md#becoming-the-house-keeper)) | anyone, with its own chain and a bond of at least 20 XNT | from 2026-12-16 00:00 UTC (before that, only `INITIAL_KEEPER`) |

A minimal script (Node, `@coral-xyz/anchor` 0.32 and `@solana/web3.js`), here withdrawing the game balance; every other row has the same shape with its own instruction and accounts (the IDL names them, and the PDAs are listed in [SECURITY.md](../SECURITY.md#role-registry)):

```js
import { AnchorProvider, Program, Wallet, BN } from "@coral-xyz/anchor";
import { Connection, Keypair, PublicKey } from "@solana/web3.js";
import fs from "node:fs";
const idl = JSON.parse(fs.readFileSync("moon_forge.json", "utf8"));         // the fetched or bundled IDL
const owner = Keypair.fromSecretKey(Uint8Array.from(JSON.parse(fs.readFileSync(process.argv[2], "utf8"))));
const provider = new AnchorProvider(new Connection("https://rpc.mainnet.x1.xyz", "confirmed"), new Wallet(owner), {});
const program = new Program(idl, provider);
const [playerState] = PublicKey.findProgramAddressSync([Buffer.from("player"), owner.publicKey.toBuffer()], program.programId);
const lamports = new BN(process.argv[3]);
console.log(await program.methods.withdraw(lamports).accountsPartial({ playerState, owner: owner.publicKey }).rpc());
```

Check the program id in any IDL you use: `57UE1U1t23ztg2noLp8pcpGW1B1Xw25rLH6ra9Mchea9`. Never sign a transaction whose destination you did not derive yourself from the program's seeds.
