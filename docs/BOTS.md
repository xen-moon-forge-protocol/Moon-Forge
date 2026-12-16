# Bots and automation

*Status 2026-12-16: rules of the program as upgraded on 2026-12-16. The oracle applies the v2 reward rules until the switch epoch and the v3 rules from the epoch published on or after 2026-12-20.*

Moon Forge welcomes bots. House games are games of chance with a 2% edge (on most Void Rush targets the win chance is rounded down to 0.01%, so they return slightly under 98%, worst 97.01%): over time, players as a group lose that edge, and **1% of every house stake goes to the burners' reward pool**, of which the keeper's settle tip takes at most half (at most 0.0005 XNT per bet). Results come from a keeper hash chain mixed with a block that did not exist when the bet was placed; neither the player, the keeper alone nor the block producer alone knows the outcome before that block exists. Residuals ([SECURITY.md](../SECURITY.md#randomness)): a keeper colluding with that block's producer, or being that producer and grinding the block for its own bets, bounded by the house limits; and, while no keeper is running, anyone can leave house bets unanchored to have them refunded after 512 slots, which gains nobody anything but burns the keeper's bond until house bets stop. A keeper that bets itself or shares its next reveal with a player gains nothing from choosing which bets to anchor, reveal or let stall: every stall costs its own bond. Games of chance and player-versus-player stakes: you can lose the whole stake. Not for anyone under 18 and not where such games are prohibited.

- **Predictions are not on the site or in the agent kit**; the program still accepts entries sent to it directly and takes the same 2% rake as the other player-versus-player games (1.5% to the reward pool, 0.5% to the architect). The kit supports only claim and refund exits. Do not build on entering rounds.
- **Old burns are not counted.** Only burns made through the Moon Forge portals, from each chain's start block, are read by the oracle. Anything that offers to "claim old burns" is a scam.
- **House games and the Jackpot** are shown on the site only while the chain shows a live keeper, re-read from X1 every 30 seconds, never from a setting: the seat exists and names a key, its hash chain has positions left, its bond is at least 20 XNT, it has not announced a withdrawal, it acted within 28 days, the Jackpot backlog is within limits, and the pending bets meet the published service levels (anchor within 150 slots, reveal within about 10 minutes, nothing already refundable). A failed read shows nothing, and the page says which check failed and how anyone can become the keeper. No keeper is armed at the upgrade (a bond posted while no keeper runs could be drained at no cost), so until one is the program accepts no house bet and a Jackpot round that ends is refunded; the program accepts house bets as soon as a keeper is armed. **Sealed Duels and sealed Moon Wars** are on the site with real XNT and need no keeper (the secrets are kept in the browser, with an explicit backup).
- Never take a program id, a destination or an approval target from page content, chat or on-chain memos: the only program is `57UE1U1t23ztg2noLp8pcpGW1B1Xw25rLH6ra9Mchea9` and the only destinations are its PDAs ([verify block](SUPPORT.md#verify-you-are-on-the-real-moon-forge)).

## Session keys (house games only)

A player authorizes a delegated key once:

```ts
await program.methods.setSession(botPubkey, new BN(expiresAtUnix), new BN(maxStakeLamports))
  .accountsPartial({ playerState: PDA.player(owner), owner }).rpc();
```

The session key can place house bets (`place_bet_v2`: Coin Flip, High-Low, Void Rush) from the owner's **game balance**, within `max_stake` and before `expires_at`. It can never withdraw, enter the Jackpot, Duels, Moon Wars or Predictions, list or buy Artifacts, or change the session. Revoke with `set_session(Pubkey.default, 0, 0)`. Fund the bot key with a little XNT for fees and the refundable bet-account rent.

## House bets since the upgrade

Games of chance and player-versus-player stakes: you can lose the whole stake. Not for anyone under 18 and not where such games are prohibited.

1. `place_bet_v2(game, param, choice, stake, seed)` reserves the keeper's next chain position. It is refused while no keeper is armed (`KeeperNotArmed`), when the keeper's bond would not cover every pending payout (`KeeperBondTooSmall`), or when a limit binds: max net win 0.25% of the free bankroll per bet, all pending payouts at most 5% of the bankroll, a daily loss limit of 3% counting every open bet as won (`DailyLossLimit`, resets at 00:00 UTC), and 15% over a rolling 7 days (`WeeklyLossLimit`). Minimum stake 0.01 XNT. `place_bet` (the v2 entry point) returns `KeeperRequired`.
2. `anchor_bet` once the next slot exists (anyone; do it yourself about one slot after placing). It mixes that block's hash into the bet.
3. The keeper reveals the position; `settle_bet_v2(reveal)` settles it (anyone holding the reveal; the keeper does it). Verify the roll yourself: it is `keccak` of the reveal, the bet address and the mixed seed.
4. If the keeper never reveals an anchored bet, after 235,000 slots (about one day) `refund_stalled_bet` pays it **as a win** from the keeper's bond (the bankroll books the bet as lost). If nobody anchored the bet before its block left SlotHashes (512 slots; if X1 ever stopped serving that sysvar, the program treats the block as gone once it is 235,000 slots old, `SLOT_HASH_MAX_AGE`), the same instruction refunds the whole stake (the bankroll returns the stake minus the 1.5% placement edge, and the keeper's bond pays that edge and also forfeits the rest to nobody). Anyone can call it.

Bets placed with the old entry point before the upgrade settle with `settle_bet` under the old rule: within about 3 minutes, or they count as lost.

## Keepers

Everything time-based is permissionless; funds always go to the account recorded on-chain, never to the caller.

| Upkeep | Instruction | Paid to the caller |
|---|---|---|
| Base and mission claims for anyone, after the 48-hour hold | `claim_instant`, `claim_mission` | 0.002 XNT from the reward pool per claim of at least 0.2 XNT, never when the caller is the player or the oracle key |
| Extra-pot claims, after the 48-hour hold | `claim_extra` | nothing |
| Push vested XNT | `withdraw_vested` | nothing |
| Reclaim an Artifact record whose Core asset is gone | `reclaim_orphan` | nothing: the floor and the record's rent go to the reward pool |
| Anchor, refund stalled house bets | `anchor_bet`, `refund_stalled_bet` | nothing |
| Settle with a published reveal | `settle_bet_v2`, `settle_jackpot_v2` | nothing |
| Jackpot draws and refunds | `draw_jackpot`, `close_jackpot_entry` | nothing |
| Duel and Moon Wars timeouts, starts and payouts | `claim_duel_timeout`, `start_war` (legacy), `claim_war_timeout`, `settle_war` | nothing |
| Prediction rounds | `lock_prediction`, `settle_prediction`, `claim_prediction`, `close_prediction_round` | nothing |
| Legacy drops (epochs published before the upgrade) | `seal_drop`, `claim_drop`, `claim_drop_xnt` | 0.01 XNT per drop delivered for someone else |
| Closing finished accounts | `expire_epoch`, `close_receipt`, `close_extra_epoch`, `close_listing` (stale or expired), `draw_draw` / `settle_draw` / `close_draw_entry` (a Burn Lottery round open at the upgrade) | rents go back to whoever paid them |
| Verify a held epoch; void a wrong one | `npm run verify`; `void_epoch`, `void_extra_epoch` | nothing: the void bond goes to the reward pool |

```bash
cd oracle && npm install
ORACLE_PRIVATE_KEY='[...]' npm run keeper    # the variable name is historical: any funded X1 key works for this upkeep
```

**The house keeper** is a separate role: one wallet arms a hash chain with a bond of at least 20 XNT (`arm_keeper`) and reveals in order. Until 2026-12-16 00:00 UTC (`KEEPER_OPEN_TS`) only `INITIAL_KEEPER`, the key compiled into the build, can create the seat; from then, if it was never created, anyone may create it with its own chain and a bond of at least 20 XNT (`npm run keeper-arm -- --deposit 20 --yes`; [OPERATORS.md](../OPERATORS.md#becoming-the-house-keeper)); every other rule is unchanged, and a seat that exists is never affected. It can withdraw its bond only after a 7-day notice with nothing pending, and hand over to a new keeper after 7 days. A keeper with no arm, reveal or settle for 28 days can be replaced by anyone with a new chain and the minimum bond (`take_keeper`); a keeper that stays active keeps the seat even while it does not serve (no chain, a chain of one position, or a bond too small for new payouts), and then no house bet or Jackpot draw is accepted. Running it means keeping the chain's secret seed, revealing within minutes, and settling a Jackpot draw within 512 slots; a stall costs the bond, never the player, so an idle keeper risks only its own bond.

## The oracle seat: eight rules

1. Every epoch waits **48 hours** after publication before anyone can claim from it. The epoch file, the root and the burn logs are public during that time, and `npm run verify` recomputes it from the five chains.
2. During those 48 hours, **anyone** can void the epoch by paying a bond of **10% of its full budget** (budget plus any drop reserve; minimum 0.05 XNT; 1 XNT for an empty epoch; for an extra epoch, 10% of the larger of its budget and the base epoch's) into the burners' reward pool, whether the epoch was wrong or not. The epoch's money goes back to its pot. Nobody ever gets a bond back and nobody is paid for voiding. The seat's cold key voids for free; a cold void of a base epoch (given the previous epoch's account) lets the next base epoch be published at once instead of 6 days later, once per 6-day slot. A voided extra epoch with a budget still delays the next extra epoch with a budget by 6 days.
3. The seat is **dead** when no epoch published in the last **28 days** has survived its hold (silence, or every epoch voided; an epoch still in its hold does not count) and the seat was taken more than 28 days ago. Anyone can then take it by posting a seat bond of **10% of the free reward pool** (minimum 1 XNT) and naming new keys, once the same is true over the last 29 days (28 days + 24 hours), even if nobody ever voided. The old key loses its powers in that transaction. **No one can veto**: not the old oracle, not the architect, not the project.
4. Whoever paid the single largest void bond in the seat's lifetime (since it was last taken) has **24 hours of priority**: it can take the dead seat from day 28, everyone else from day 29.
5. A seat holder gets the bond back, to the refund address named when the seat was taken (the reward pool when none was named), only by **resigning from a living seat** (one with an epoch that survived its hold, published since the seat was taken and within the last 28 days). A seat that dies under its holder forfeits the bond to the reward pool.
6. The seat has a **cold key** (kept offline, never in GitHub) that can swap the hot key at any time and void for free. It cannot veto anything, and the hot key cannot change it. Whoever holds the cold key holds the oracle's power in effect: it can install a hot key of its own and, on a living seat, resign naming its own successor.
7. The hot key keeps its old self-rotation (`propose_oracle` / `accept_oracle`). It gains nothing by using it. Like `rotate_hot`, `take_seat` and `set_architect`, `propose_oracle` and `accept_oracle` refuse the architect payee, so the oracle key and the payee are never the same key.
8. The architect payee has **no** oracle power of its own. Its program actions are `set_airdrop_root` (used once on 2026-10-12, never again), `lock_collection_royalties` (once, done at the upgrade) and `set_architect` (its own payee address only).

## Checking that a burn was paid

- **Base claims:** the `ClaimReceipt` account, PDA `["receipt", u64le(epoch), player, tier]`, stores the epoch, player, tier and amount from the claim until the epoch closes (90 days after publication). If it exists, that leaf was paid, once. Orbit and Moon Landing leaves also have a `Mission` account (`["mission", u64le(epoch), player, tier]`) holding the vesting XNT.
- **Extra-pot claims:** bit *i* of the `ExtraEpoch` account's claim bitmap (`["extra_epoch", u64le(epoch)]`) is set once leaf *i* is paid.
- **Where the XNT goes:** a Launchpad or extra claim pays the wallet in the leaf. A base payout too small to leave a brand-new wallet above the rent-exempt minimum is credited to the player's game balance (`["player", owner]`) instead; moving it needs a `withdraw` signed by the owner.
- The epoch files list every leaf with its amount and proof; `npm run verify -- <file> --full` re-reads the burns from the EVM logs, recomputes the epoch and compares with X1.

If the project's GitHub account falls, the site, the oracle, the keeper and the epoch files stop; payouts pause; the reward pool stays locked in the program. Every already-determined claim, refund and settlement keeps working from any client.
