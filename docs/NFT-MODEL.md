# Artifacts: the two-pot model

*Status 2026-12-16. The program side (the forge split, the extra pot and its on-chain bound) is live since the final upgrade of 2026-12-16. The weekly rebate is computed by the v3 oracle, whose first epoch, epoch 2, was published on 2026-12-21; before it the extra pot only received. Nothing in this file is promised: the rebate is paid only while the pot holds XNT and only to Artifacts whose holders burn XEN.*

This page explains, with exact rules and numbers, how forging an Artifact funds two pots, who the second pot pays, and what a holder can and cannot expect. The Artifact itself, its prices and the market are in [NFT.md](NFT.md). The policy file of the oracle is `oracle/src/extra.ts`; every extra epoch publishes its inputs so anyone can recompute it.

## 1. Where the forge price goes

On-chain, compile-time constants (`programs/moon-forge/src/constants.rs`):

| Share | Goes to | Lunar Dust at 10 | Cosmic Shard at 25 | Solar Core at 60 | Void Anomaly at 200 |
|---|---|---|---|---|---|
| 50% | the Artifact's own floor, given back when it is recycled | 5 | 12.5 | 30 | 100 |
| 20% | the base pot (the reward pool every XEN burner is paid from) | 2 | 5 | 12 | 40 |
| 25% | the extra pot (`extra_vault`) | 2.5 | 6.25 | 15 | 50 |
| 5% | the architect | 0.5 | 1.25 | 3 | 10 |
| 0% | the Burn Lottery | 0 | 0 | 0 | 0 |

Prices move (see [NFT.md](NFT.md)); the split applies to the price actually paid.

**What feeds each pot:**

- **Extra pot:** only 25% of every forge, its own unclaimed leaves after 90 days, and its own unpaid weekly release. Never game edges, rakes, royalties, donations, penalties, orphan floors or base-pot money. XNT sent to the vault any other way is ignored by the program's counters.
- **Base pot:** 20% of every forge, 1% of house stakes (of which the keeper's settle tip takes at most half, at most 0.0005 XNT per bet), 1.5% of decided P2P pots, 2% of native market sales, early-exit penalties, unclaimed base leaves and drop reserves, void bonds, forfeited oracle-seat bonds, the keeper-bond penalty for a Jackpot round the keeper does not settle (a house-bet stall sends nothing to the pool), orphan floors, donations.
- **Architect:** 5% of every forge, 0.5% of house stakes, 0.5% of decided P2P pots, 5% of native market sales. Nothing from either pot.

The base pot never pays the extra pot and the extra pot never pays the base pot.

## 2. The weekly rebate (oracle policy)

One extra epoch is published per base epoch, right after it. For extra epoch *n*:

1. **Snapshot.** The owner of every live Artifact at the first X1 slot whose block time is at or after the end of base epoch *n*'s window, rebuilt from each asset's last create, transfer or burn transaction (recorded in the file).
2. **Eligible Artifacts:** origin *Forged* (never Genesis, never Forge Drop: price 0, they receive nothing), forged after the upgrade (an Artifact forged before it is excluded: its forge put nothing into the extra pot), alive in the previous snapshot and in this one, with the same owner in both, and forged less than 52 weeks before the start of the week. An Artifact bought, received or forged during a week counts from the next week. Nothing is eligible in the first extra epoch, which has no previous snapshot.
3. **Need.** Each eligible Artifact needs 1% of its forge price per week (Lunar Dust at 10 XNT: 0.10 XNT; Void Anomaly at 200: 2.00). A wallet's need is the sum over its eligible Artifacts, times the number of weeks in the base window.
4. **Use.** For every burn of that base epoch paid to the wallet, the part of its market value that the base pot did not pay. Games, P2P, Be the House, forging and transfers never count.
5. **Counted use** = the smaller of the wallet's use and its need. The week's total counted use is *W*. Use counts the burns of the week's base epoch, so a burn from a chain that the base epoch skipped counts one week later, against that later week's need.
6. **Release.** *R* = 8% of the extra pot's free balance recorded at the previous extra epoch, known at the start of the week. The budget *B* is the smallest of *R*, 2 × *W*, and the on-chain bound (section 3).
7. **Pay.** Each wallet receives its counted use × *B* / *W*. The rate *B* / *W* is at most 2 and is the same for every tier. A payment below 0.001 XNT is not paid and stays in the pot.
8. **Leaves and claims.** One leaf per wallet; anyone can submit the claim and the XNT always goes to the wallet in the leaf, after the 48-hour hold. Unclaimed leaves return to the extra pot after 90 days.
9. **Unpaid part.** *R* minus the budget stays in the extra pot.
10. **Heartbeat.** An extra epoch is published every week, with a budget of 0 when nothing is paid.

The policy numbers in this section (1% need, 2× rate, 0.001 XNT, 52 weeks) are oracle policy, not program constants. A change to them is a new, versioned rule set announced at least two epochs ahead; it can never exceed the on-chain bound.

## 3. What the program enforces

`publish_extra_epoch` refuses an extra epoch unless:

- its id is the next one and the base epoch with the same id exists;
- at least 6 days passed since the last extra epoch with a budget (a 0-budget heartbeat is exempt);
- it has at most 1,000 leaves (the total supply of Artifacts);
- its total is at most the smaller of 8% of the pot's free balance and, for each 7-day week of the base window (at most 13), 4% of the live backing of Artifacts forged after the upgrade plus the floors that left since the last publication.

The second term is twice the weekly need of every live Artifact forged after the upgrade, so the pot can never be released faster than the rule above allows, and it is 0 after every forged Artifact has been recycled. Claims can never take more than the epoch's published total. A wrong extra epoch can be voided during its 48-hour hold like a base epoch (bond 10% of the larger of its budget and the base epoch's, paid to the base pot).

## 4. What a holder can expect

Caps and amounts, not forecasts:

- The rebate is at most 2% of the forge price per eligible week, for at most 52 weeks, and only on burns the base pot did not pay.
- Recycling returns 50% of the price paid.
- The XEN burned has its own market value, which the rebate does not replace.
- A holder who never burns receives no rebate.

An Artifact is not an investment: half its price is spent, the rebate only tops up your own unpaid burns and is not promised, and holders as a group end below what they paid. The rate falls below 2 whenever the holders who burn need more than the release *R*: more burning holders means a lower rate for each. Taken together, holders can never receive more than the forges paid into the pot. Model results with demand scenarios were planned for publication with the first v3 epoch (2026-12-20) in `docs/RISKS.md` and are not published yet.

## 5. A worked week

On 2026-11-02 the reward pool held about 6.5 XNT, so a whole week could pay all burners together at most about 0.5 XNT (about 0.07 XNT a day). The site shows the live numbers before you burn.

Illustration (illustrative numbers: the pool is assumed hundreds of times larger than today's) with the v3 base rules (capacity = 8% of a 50 XNT base pot = 4.00 XNT for the week, and a day's slice is at most 2% of the XDEX pool's XNT reserve read at the previous build, at most 7 × 2% a week, assumed not binding here; opened at 4.00 / 7 per day and cumulative, the whole 4.00 from day 7; a burn inside capacity is paid 1.25× its liquidity-adjusted value) and an extra pot of 80 XNT, so *R* = 6.40. Amounts in XNT; "burned" is the market value of the XEN burned, with no liquidity discount in this illustration. Other wallets, not shown, also burned: by D's burn on day 2 they had claimed about 0.393 of the 1.143 open by then (A had 0.50), which left 0.25 for D; before B, C and E burned on day 7 they had claimed everything left of the week's 4.00, so B, C and E arrive after the capacity is used up, and nothing is left for the end-of-week top-up either.

| Wallet | Artifact (weekly need) | Burned | Base pot paid | Counted use | Rebate | Total | Per XNT burned |
|---|---|---|---|---|---|---|---|
| A | none | 0.40 on day 1 | 0.50 | — | — | 0.50 | 1.25 |
| B | Lunar Dust at 10 (0.10) | 0.10 on day 7 | 0 | 0.10 | 0.20 | 0.20 | 2.00 |
| C | Cosmic Shard at 25 (0.25) | 0.20 on day 7 | 0 | 0.20 | 0.40 | 0.40 | 2.00 |
| D | Solar Core at 60 (0.60) | 0.80 on day 2 | 0.25 | 0.60 | 1.20 | 1.45 | 1.81 |
| E | Void Anomaly at 200 (2.00) | 3.00 on day 7 | 0 | 2.00 (need reached) | 4.00 | 4.00 | 1.33 |

*W* = 2.90; 2 × *W* = 5.80 is below *R*, so the rate is 2 and 0.60 stays in the pot. The base pot paid 0.25 of D's burn, which covers 0.20 of its value, so only the other 0.60 counts: the same burn is never paid by both pots. E's burn above its need adds nothing. Holding an Artifact without burning that week (or burning less) receives proportionally less. In a fuller week with *R* = 3.20, the rate is 3.20 / 2.90 ≈ 1.10: B 0.11, C 0.22, D 0.66, E 2.21.

## 6. What does not work

Checked by the oracle's property tests and the 2026-10 simulations:

| Attempt | Result |
|---|---|
| Splitting Artifacts or burns across many wallets | no gain: the need, the use and the rate are linear; the 0.001 XNT minimum only hurts a splitter |
| Twenty Lunar Dust instead of one Void Anomaly | the same: the need is linear in the price |
| Forging and recycling repeatedly | each round trip loses half the price |
| Borrowing or flash-transferring an Artifact for the snapshot | nothing: it must have the same owner in two consecutive snapshots |
| Choosing the snapshot moment | not possible: the slot follows from the base window and is rebuilt from history |
| Burning more than the need | the excess pays nothing from the extra pot |
| Burning early to be paid by both pots | the part the base pot paid is removed from the use |
| Someone else burning XEN for your wallet | possible (the oracle cannot see who paid for a burn); it stays inside your need and costs that person the XEN |
| Buying XEN only to burn it | the same as any use; when many holders do it, the rate falls for all |
| A dishonest oracle | bounded on-chain per publication (section 3), visible in the published file, voidable during the hold; if nobody voids, it can misdirect up to that bound |

## 7. Limits and disclosures

- The rebate is shared from one pot funded only by 25% of each forge, at one rate for every tier, at most 2 XNT for each XNT of counted use, while the pot lasts. A wallet that burns a lot can receive more than its own Artifacts put into the pot, which then comes from what other forges paid in; a wallet that does not burn receives nothing. It is not interest, nothing is owed and nothing is promised: with no new forges the pot pays out what it holds and becomes small; after a mass exit it waits, unpaid, until new forged Artifacts exist.
- A forged Artifact's floor is half of what was paid, so recycling returns half the price; a rebate, if any, comes only with burns in eligible weeks and is capped as in section 4.
- Two pots make the base pot smaller than one pot would be: every forge sends 20% to the base pot instead of 40%. Burners without Artifacts receive less from forges than under the v2 split; the model results were planned for publication with the first v3 epoch (2026-12-20) in `docs/RISKS.md` and are not published yet.
- XNT is volatile. Prices, floors and rebates are in XNT; their value in dollars moves with it.
- A rebate may be taxable income where you live.
- The oracle publishes the extra epochs; if it stops, rebates stop (see [IMMUTABILITY.md](../IMMUTABILITY.md) for the oracle seat and what happens if the oracle disappears). If the project's GitHub account falls, the site, the oracle, the keeper and the epoch files stop and payouts pause; both pots stay locked in the program.
