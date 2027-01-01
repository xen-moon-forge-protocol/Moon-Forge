# Moon Forge Protocol: Whitepaper v3.0

> **Side-chain XEN → XNT on X1. One more path, one public rule, no new token.** Zero protocol fees on the burn path. Recomputable by anyone.

*2026-12-22. This version describes the program after its final upgrade of 2026-12-16 (transaction `2eyNvxorCMAtoc52YhcDk95b1Exbh3L2V5fdDybszSziGevxmZgiqbWZdfBNcgMYmGf6txAC272FdouErMZ2moAM`, [UPGRADE-2026-11.md](UPGRADE-2026-11.md)). The program stays upgradeable until the freeze, earliest 2027-01-05, no later than 2027-01-15. The reward rules the oracle applies are described in section 3: the v2 rules until the first v3 epoch, the v3 rules from the epoch published on or after 2026-12-20 ([POLICY-CHANGES.md](../POLICY-CHANGES.md), [HOW-IT-WORKS.md](HOW-IT-WORKS.md)). The dated table of every change: [README, Interim notice](../README.md#interim-notice-2026-10-22). Earlier versions and the internal reviews: [REVIEW-2026-10](REVIEW-2026-10.md) (internal, not independent; method and scope at its top). The October 2026 version replaced whitepaper v12.0, which described mechanisms that were never implemented and contained claims (immutability, NFT boosts, game fairness) that were not true of the code.*

---

## 1. Why

XEN exists on many EVM chains. X1 (an SVM chain whose token is XNT) grew out of the XEN community. Everyone working around XEN and X1 is after the same goal, a real use for XEN holders; not everyone takes the same path. Market facts as of 2026-10-07:

- **Reaching XNT through the market** means selling XEN, moving USD to X1 and buying XNT through thin pools.
- **Ethereum XEN has its own path** in the XEN ecosystem; Moon Forge adds one for XEN on Base, Optimism, Polygon, BSC and Avalanche. (Moonbeam XEN is not supported: it has no XEN market to value burns against.)
- **Buying XNT is hard.** The main XNT/USDC.X pool holds ~$10–14k. A holder with less than ~$11 of XEN cannot practically reach XNT through the market (the USDC bridge needs $10 minimum plus a $1 fee and has a $10k daily cap); larger holders get roughly 40–90% of spot after fees and slippage.
- **Side-chain XEN is hard to sell even when its price rises.** Its pools are thin: a holder who sells a real amount moves the price against themselves, then still has to bridge to reach X1.

Moon Forge offers another path: **burn XEN where it lives, receive XNT on X1**, with rules enforced by code and data anyone can re-check. It is one more option alongside the other paths in the XEN and X1 ecosystem; holders can use several with different parts of their XEN. Portals are live on Base, Optimism, Polygon, BSC and Avalanche (`0x7b00f314aB48D223bee567181CA89c65126Bf6E9`, the same address on every chain). Ethereum and PulseChain have no portal, and none is planned by this project.

## 2. Flow

```
EVM chain                       Oracle (public code, public data)            X1 (Anchor program 57UE1U…)
─────────                       ─────────────────────────────────            ───────────────────────────
XEN.approve(portal)
portal.enterForge(amount,       reads MissionStarted after finality   ──►   publish_epoch(root, data_hash,
  tier, x1Pubkey)                values burns, builds Merkle tree,           total_score, rate_cap)
 └─ XEN.burn(you) ✔ supply ↓     writes epoch-N.json (GitHub Pages)          budget = min(…) computed ON-CHAIN
 └─ MissionStarted event                                                    claim (permissionless) → XNT
```

1. **Burn.** `MoonForgePortal` calls XEN's own `burn()` through the official `IBurnRedeemable` callback (XEN's standard burn callback): XEN's total supply decreases and the burn is recorded in XEN's own `userBurns` ledger. The portal has no owner, admin, fee, pause, upgrade or trusted forwarder. The X1 destination is the raw 32-byte public key, so an EVM address can never be used by mistake.
2. **Epoch.** Weekly (scheduled Sundays 00:00 UTC, a run can start late; the program requires at least 6 days between epochs) the oracle reads every `MissionStarted` event after finality, values each burn, and publishes one Merkle root per epoch together with the epoch `rate_cap`. Every input (block ranges, events, prices, liquidity, Artifact snapshot) is saved in `epochs/epoch-N.json`, whose SHA-256 is stored on-chain.
3. **Claim.** Every epoch waits 48 hours after publication before anyone can claim from it; during that time anyone can recompute it and void a wrong one (section 9). Claims are permissionless: a keeper or anyone submits them and the XNT always goes to the X1 key inside the Merkle leaf. For Orbit / Moon Landing the claim starts the vesting; vested XNT is withdrawn with "Withdraw vested" (anyone can push it).

## 3. Scoring and payout

> **Which rules this section describes.** The scoring below is the **v2 reward rule**: it applied to epoch 1 only, including the Artifact boost (epoch 1 was built under it; the drop reserve, a program rule, ended with the upgrade of 2026-12-16, and the oracle builds no v2 epoch since 2026-11-23). Since the first v3 epoch (epoch 2, published 2026-12-21; planned for Sunday 2026-12-20, the anomaly gate held it 24 hours) the oracle applies the v3 rules (weekly capacity opened in daily tranches, a per-chain curve with memory, two pots, no Artifact boost in the base pot, no drop reserve); they are in [HOW-IT-WORKS.md](HOW-IT-WORKS.md) and are announced with the switch notice in [POLICY-CHANGES.md](../POLICY-CHANGES.md). Policy numbers (K, tier multipliers, capacity, curve) are oracle policy, changeable with notice.

Every chain has its own XEN contract with its own supply, price and liquidity, so **each burn is valued on its own chain's market, at the hour it happened**:

```
spot_value(burn)   = XEN amount × burn-hour price of THAT chain's XEN
                     (median of the hourly closes over the 24 h ending at the burn hour,
                      in that chain's eligible pool with the largest XEN-side liquidity)
V_chain            = Σ spot_value of all burns on that chain in the epoch
L_chain            = XEN-side USD liquidity of that chain's eligible pools
real_value(burn)   = spot_value × L_chain / (L_chain + V_chain)        (liquidity-adjusted value)
score(player,tier) = Σ real_value × tier_multiplier × (1 + best eligible Artifact boost of the player)
base_score         = Σ real_value × tier_multiplier                    (the same, without boosts)
rate_cap           = K × (XNT per USD) × base_score / total_score,  K = 1.25
                     (supplied by the oracle, must be > 0, recomputed by the verifier from the epoch file)
budget(epoch)      = min( 10% of the FREE reward pool , total_score × rate_cap )   ← computed on-chain
drop_reserve       = min( 10% of budget , 100 XNT )                    (Forge Drops, section 3.1 — part of the budget)
payout(leaf)       = score × (budget − drop_reserve) / total_score
```

- **Price rules.** Only pools whose other token is a liquid quote asset on an explicit per-chain allowlist (the wrapped native token, USDC/USDT/DAI, WETH) count, both for price and for liquidity. The price pool is the eligible pool with the largest XEN-side liquidity (not the most traded). The burn price is the median of that pool's hourly closes over the 24 hours ending at the burn hour — current, but not movable by a one-block or one-hour pump. When the price pool has no hourly candles for that hour, the oracle falls back to the chain's reserve-weighted spot price (clamped like any price) and records it in that burn's `priceSource` in the epoch file; epoch 1's single burn was priced from the candles (`median24h`). Each chain's prices are clamped to ±50% of the median of that chain's reference price over the last 4 epochs (in a chain's first epoch: ±50% of the aggregator token price), and the XNT price is clamped to ±50% of the previous epoch's. Prices come from public DEX data (GeckoTerminal); each chain's total supply is recorded in the epoch file.
- **Real weight, not paper weight.** The liquidity factor is the constant-product AMM formula. With liquidity as of 2026-10-07: burning $100 of BSC-XEN (≈$3.6k of liquidity) counts ≈$97; burning $1,000 of Avalanche-XEN (≈$0.5k of liquidity) counts ≈$333. Deep markets (Ethereum) count ≈ spot. A chain with no eligible XEN market counts zero (the UI says so before you burn).
- **Linear and sybil-neutral.** The liquidity factor is the same for every burn of a chain in an epoch, so splitting a burn across wallets never increases the total. (v12 used √XEN, which paid ~10× more to anyone who split 1 burn into 100 wallets.)
- **Same scale on every chain.** $10 of liquidity-adjusted value scores the same on every chain.
- **Better than selling, but not farmable.** In total, an epoch pays at most **1.25× the liquidity-adjusted value** burned at Launchpad (instant), 2.5× at Orbit (45-day vesting) and 3.75× at Moon Landing (180-day vesting), Forge Drops included: at least 90% of it in XNT, the rest as expected Forge Drop value. XEN can be minted forever, so a larger premium would be captured by mint-and-burn farmers; whatever is not distributed stays in the pool for later epochs. Artifact boosts move share between burners of the same epoch but never raise its total (the cap is scaled by base_score / total_score), so a burner alone gains nothing from a boost and a farmer holding the best Artifact still cannot get more than K × value out of an epoch on their own.
- **Spending bounds.** Each epoch can reserve at most 10% of the free pool; epochs are at least 6 days apart; the program refuses any claim that would exceed the epoch budget; no leaf can weigh more than the whole epoch (`score ≤ total_score`). The only possible excess is Forge Drop luck, which is bounded (section 3.1).

Only the `min()` is computed by the program; `rate_cap` is an oracle input, which anyone can recompute with `npm run verify -- epoch-N.json --full`.

### Tiers

| Tier | Multiplier | Paid | Eject early | Eject immediately pays (of the Launchpad equivalent) |
|---|---|---|---|---|
| 🚀 Launchpad | 1× | instantly | — | — |
| 🛸 Orbit | 2× | linear over 45 days | 60% penalty on the **unvested** part | 0.80× in XNT (up to ~0.92× counting Forge Drops) |
| 🌙 Moon Landing | 3× | linear over 180 days | 75% penalty on the **unvested** part | 0.75× in XNT (up to ~0.975× counting Forge Drops) |

Vesting starts when the leaf is claimed (by the player or a keeper). Penalties go **100% back to the reward pool**, and ejecting at once always pays less than choosing Launchpad. (v12's 20%/50% penalties let anyone pick 3× and eject at once for 1.5×.)

### Claim windows

Claims and Forge Drops stay open for 90 days. After that `expire_epoch` (callable by anyone, run by the keeper) returns the unclaimed budget and the unpaid drop reserve to the pool.

### 3.1 Forge Drops (ended at the final upgrade)

Under the v2 program, 10% of each epoch budget was drawn among that epoch's burners as Lunar Dust. Epochs published by the upgraded program carry no drop reserve. Drops of epochs published before the upgrade can still be sealed and delivered within their epoch's 90-day window, under that epoch's published cap. Epoch 1's drop drew no winner; its reserve returns to the pool when the epoch expires after 2027-01-16 01:38 UTC.

### Fair weekly capacity (shown by the site, not a program rule)

The liquidity factor L / (L + V) is the same math as selling V dollars of XEN into an AMM pool of depth L: it is about what a sale would bring at best, before pool fees, bridge costs and buying XNT back. So a burn beats selling whenever the epoch pays at least one dollar of XNT per counted dollar (per score dollar for the vesting tiers). The week's **fair capacity** is therefore the epoch budget in dollars; what is left of it is that budget minus the counted value already burned that week. The site shows it live (The Forge, Start here, Transparency) and asks for an explicit confirmation before a burn that goes beyond it. Burns beyond it are still valid and paid pro-rata, but likely receive less than selling. The capacity grows with the reward pool, so every game stake, Artifact sale, early-exit penalty and donation lets more XEN be burned at a better-than-selling rate. It is an estimate before the epoch: other burners' tiers and the burn-hour prices are known only when the epoch is built.

## 4. Where the XNT comes from

The program holds two pots. The **base pot** (`reward_vault`, the "reward pool") pays every XEN burner. The **extra pot** (`extra_vault`) pays only the Artifact Burn Rebate. Neither pays the other; the architect takes nothing from either.

| Source | Base pot | Extra pot |
|---|---|---|
| Donations (`donate`, target reward pool; target 1 is the bankroll; the retired Burn Lottery prize vault refuses donations with `LotteryRetired`) | 100% | — |
| House games (Coin Flip, High-Low, Void Rush) | 1% of every stake, of which the keeper's settle tip takes at most half (at most 0.0005 XNT per bet) | — |
| Jackpot, Duel, Moon Wars, Predictions | 1.5% of the pot, when someone wins | — |
| Artifact forging | 20% of the price paid | 25% of the price paid |
| Native Artifact market | 2% of every sale | — |
| Early-exit penalties | 100% | — |
| Unclaimed base budgets after 90 days; unpaid legacy drop reserves | 100% | — |
| Unclaimed extra leaves after 90 days; the unpaid part of each weekly release | — | stays in the extra pot |
| Void bonds; forfeited oracle-seat bonds; the keeper-bond penalty for a Jackpot round the keeper does not settle (a house-bet stall sends nothing to the pool); a Duel joiner's stake when it never reveals | 100% | — |
| Artifacts burned outside Moon Forge (orphans) | their floor | — |
| The architect's cut when it cannot be paid, or after a renounce | 100% | — |
| A Burn Lottery round open at the upgrade that nobody settles | its would-be prize | — |

Outflows: base and mission claims; legacy drops; keeper tips from the base pot (0.002 XNT per claim of at least 0.2 XNT submitted for someone else, never to the player or the oracle; 0.01 XNT per legacy drop delivered); the oracle's operating allowance at each base publication (inside the 10% bound below: the new epoch account's rent plus a top-up of at most 0.05 XNT); the house keeper's settle tip (at most 0.0005 XNT per settled bet); extra claims from the extra pot. The architect payee receives nothing from burns, claims or the pools; the pool pays these small running costs to the keys that run the oracle and the keeper.

There is no token, no inflation and nothing is promised. If nobody funds the pools, burns receive nothing. On 2026-11-02 the reward pool held about 6.5 XNT, so a whole week could pay all burners together at most about 0.5 XNT (about 0.07 XNT a day). The site shows the live numbers before you burn. The program caps each base epoch's budget plus the oracle's operating allowance at 10% of the free base pot (claim tips are paid on top from the free pool); each extra epoch at 8% of the free extra pot and 4% of the live backing of Artifacts forged after the upgrade per week. These caps are program rules of the upgraded program; the first epoch they bound is the first v3 epoch, epoch 2, published 2026-12-21.

## 5. Games

All games are on-chain and settle in XNT. They are games of chance with a fixed house edge or player-versus-player stakes with a rake. **You can lose the whole stake.** Not for anyone under 18 and not where such games are prohibited.

**House-game randomness (keeper hash chain).** A keeper commits a chain of hashes with a bond of at least 20 XNT. A bet reserves the keeper's next position; the hash of the block after placement is then mixed into the bet's seed (`anchor_bet`, anyone, normally the player's page); then the keeper reveals that position and the bet settles with `keccak` of the reveal, the bet and the mixed seed. The block producer does not know the reveal and the keeper cannot choose the block. One residual remains: a keeper colluding with that block's producer, bounded by the bankroll limits below and borne by Be the House depositors. A keeper that bets itself (or shares its next reveal with a player) knows the outcome once the block exists, but gains nothing from choosing which bets to anchor, reveal or let stall: the program's unit tests check that such a keeper's expected value is at most minus 1.5% of the stake under every strategy (minus 2% before its own settle tip). That bound does not hold for a keeper that is also the producer of the anchor block, which can build several versions of the block and keep the one that makes its own bet win. Anyone can anchor any bet. A keeper that does not reveal an anchored bet within about one day pays that bet to the player **as a win** from its bond (the bankroll keeps the stake, as for a lost bet). A bet nobody anchored within 512 slots (about 3 minutes) is refunded in full and costs the keeper's bond the whole stake, which nobody receives: the bankroll returns the stake minus the 1.5% placement edge, and the bond pays that edge and forfeits the rest. While no keeper is running, anyone can burn the bond this way at no cost to themselves, until it no longer covers a bet and house bets stop. A keeper with no arm, reveal or settle for 28 days can be replaced by anyone; a keeper that stays active can stop house bets and Jackpot draws without losing the seat. Until 2026-12-16 00:00 UTC only `INITIAL_KEEPER`, the key compiled into the build, can create the keeper seat; from then, if it was never created, anyone may create it with its own chain and a bond of at least 20 XNT, every other rule unchanged. If X1 ever stopped serving the SlotHashes sysvar, every read of it treats a slot more than 235,000 slots old (about one day) as gone, so a bet nobody anchored still becomes refundable and a Jackpot round being drawn still expires, after about a day instead of never. Bets placed before the upgrade settle under the old single-block rule.

| Game | Type | Odds / rules |
|---|---|---|
| Coin Flip | house | 50%, pays 1.96× |
| High-Low | house | choose 1–95% win chance; pays 0.98 / chance |
| Void Rush | house | choose 1.05×–100×; win chance = 98% / target, rounded down to 0.01%, so most targets return slightly under 98% (worst 97.01%) |
| Jackpot | P2P | a round starts at the first entry and closes about 10 minutes later; the pot is capped at 20 XNT; the winner is drawn ∝ amount on the keeper chain; single-player rounds and rounds the keeper fails are refunded |
| Duel | P2P | no Artifact needed; each player picks one of the four elements; the creator commits, the joiner commits and then reveals within 10 minutes, the creator reveals within 1 hour; Lunar > Void > Solar > Cosmic > Lunar; same or opposite element = draw, full refund, no rake; offers expire after 24 hours; a creator cannot cancel after a join |
| Moon Wars | P2P + free practice | no Artifact needed; both stake the same amount; the same 10-card deck each (4 Lunar Dust, 3 Cosmic Shard, 2 Solar Core, 1 Void Anomaly), shuffled from both players' committed secrets, so the draw order is public to both once the match starts (perfect information); 20 HP, mana = min(10, ⌈round/2⌉ + 1), field limit 6, Solar Core burns 2 HP on entry, empty deck = 1 fatigue damage; every move validated by the program; chess clock: 30 s free per turn and a 300 s bank; 100 rounds max (then a draw, full refund); offers expire after 24 hours |
| Burn Lottery | P2P | new tickets retired at the upgrade; a round open then draws, settles and closes under its own rules; donations to its prize vault are refused |
| Predictions | P2P | in the program only (v2 schedule, each side capped at 100 XNT, a move below 1% refunds); **not on the site or in the agent kit**; the program still accepts entries sent to it directly and takes the same 2% rake as the other player-versus-player games (1.5% to the reward pool, 0.5% to the architect) |

**House edge: 2%, split 1% reward pool / 0.5% architect / 0.5% bankroll** (the keeper's settle tip takes at most half of the pool's 1%, at most 0.0005 XNT per bet; most Void Rush targets keep slightly more than 2%, at most 2.99%, rounded down as above). P2P rake: 2% of the pot only when someone wins (1.5% reward pool / 0.5% architect).

**Bankroll limits.** A bet is accepted only if the bankroll can pay it on top of every pending bet and the keeper's bond covers every pending payout. Max net win per bet: 0.25% of the free bankroll. All pending payouts: at most 5% of the bankroll. The bankroll may lose at most 3% per UTC day, counting every open bet as won, and at most 15% over a rolling 7 days; beyond that, new house bets are refused until the window moves.

**Be the House.** Anyone can deposit XNT into the bankroll, which keeps 0.5% of stakes: you share the bankroll's wins and losses; **you can lose part of your deposit**; nothing is promised. Deposits are priced as if every pending bet loses and withdrawals as if every pending bet wins. A withdrawal needs a 24-hour cooldown and must then be used within 24 hours.

**Only the wallet owner can enter P2P games.** Session keys (expiry and max stake set by the owner) play house games only, from the owner's game balance, and can never withdraw. See [BOTS.md](BOTS.md).

## 6. Artifacts (Metaplex Core NFTs)

| Tier | Max alive | Base price | Each forge | Down one step after | Minimum | Maximum |
|---|---|---|---|---|---|---|
| Lunar Dust | 600 | 10 XNT | +2% | 1 day without a forge | 3 XNT | 100 XNT |
| Cosmic Shard | 300 | 25 XNT | +5% | 3 days | 12.5 XNT | 250 XNT |
| Solar Core | 90 | 60 XNT | +5% | 7 days | 30 XNT | 600 XNT |
| Void Anomaly | 10 | 200 XNT | +5% | 14 days | 100 XNT | 2,000 XNT |

"Max alive" is a cap on Artifacts alive at the same time; Artifacts do not exist until minted (the collection was created on 2026-10-07 and refreshed on the upgrade day, transaction `fJ6fkpCeGWxQQSVkBTpKuLxuFaNx85Ca9J6wGUKSwZVxjMJ55cDqqBHRr7VzjkfTDzVrE9vqjuWGTRScMpAbxM3`).

- **Price start:** the price of a tier that was never forged starts counting its quiet periods on 2026-12-02 00:00 UTC (fixed in the build), 14 days before the upgrade. With no forge before it, at the upgrade Lunar Dust asked about 7.58 XNT (base 10), Cosmic Shard about 20.57 XNT (base 25), Solar Core about 54.42 XNT (base 60) and Void Anomaly about 190.48 XNT (base 200); each price keeps falling while nobody forges (Lunar Dust about 2% for every full day without a forge). The buyer signs a maximum price, so a price move can only make the transaction fail, never cost more.
- **Forge:** of the price paid, 50% stays inside the NFT as its floor, 20% goes to the base pot, 25% to the extra pot, 5% to the architect. The buyer signs a maximum price.
- **Recycle:** burn the NFT through Moon Forge and get its floor back; the slot is freed and can be forged again (each new forge pays the split again). Forging and recycling at once always loses half the price. If Metaplex Core (an upgradeable program Moon Forge does not control) is closed (its program account still under the upgradeable loader and its ProgramData account gone), `recycle_artifact` pays the floor without Core when the holder passes Core's ProgramData account (`9ZC25KLUrfgSoFVgjE1rrydZBbZns58UXi8A8ZhTdGfr`), which the site and the agent kit add by themselves; an upgrade of Core that breaks its burn or its asset layout while Core still runs is not covered: floors then cannot be recycled until Core works again.
- **Artifact Burn Rebate:** from the epoch published on or after 2026-12-20, each week the oracle publishes an extra epoch (before it the extra pot only received); a wallet that has held an Artifact forged after the upgrade since the previous weekly snapshot, in the first 52 weeks after its forge, and burns XEN can receive a rebate from the extra pot: the part of its burn the base pot did not pay counts, up to 1% of the Artifact's forge price per week, at the same rate for every tier: at most 2 XNT for each XNT of counted use, while the pot lasts. Genesis and Forge Drop Artifacts (price 0) receive nothing, and Artifacts forged before the upgrade are excluded. The pot is funded only by 25% of each forge and shared; a holder who does not burn receives nothing from it. An Artifact is not an investment: half its price is spent, the rebate only tops up your own unpaid burns and is not promised, and holders as a group end below what they paid. The program bounds every extra epoch (8% of the extra pot and 4% of the live backing of Artifacts forged after the upgrade per week). Rules, bound and a worked week: [NFT-MODEL.md](NFT-MODEL.md).
- **Native market:** escrowless listings; the buyer pays 93% to the seller (never below the floor), 5% to the architect, 2% to the base pot; minimum 0.1 XNT; listings expire within 90 days.
- **Other marketplaces:** the collection declares a 5% royalty (Core Royalties plugin), locked since the upgrade (transaction `4dUQ1kx9GbiPyrnjGRfTyyCQ7tMxcQjrDbKP1gmZ9BffMzefc4heWUwbyg3x1SkfuTENQGZ4ksJMvVAdqn7wgArt`), paid only where marketplaces honor it.
- **Genesis airdrop:** up to 120 Lunar Dust without floor for the listed X1 validator withdraw authorities (444 of them, published once on 2026-10-12, transaction `2k9UyuQNgNqB…`), open until 2027-03-31; a collectible, not eligible for the rebate. Only the first 120 claims succeed; the claimant pays the rent and needs a free Lunar Dust slot; unclaimed ones are never minted, so every Lunar Dust slot stays available.
- **Attributes:** Tier, Element, Floor XNT, Forge Price XNT, Origin, Serial, Recyclable; metadata on Arweave at `https://turbo-gateway.com/MiZZ0Y4GM4YLtuYLPLfT8zGYJCyUQEKuBhWfm2eR6FU/` (all 27 files are also on Arweave L1).
- **Ended at the upgrade:** weekly chips, the arena ticket, Forge Drops. The v2 reward rules' burn boost is not part of the v3 rules.

Details: [NFT.md](NFT.md).

## 7. Chips (ended at the final upgrade)

Under the v2 program, chips were a non-transferable Burn Lottery weight credited for claims, wagers and held Artifacts. Since the upgrade no instruction grants or spends them; chips already on an account are inert.

## 8. Fees and the architect

| Path | Protocol fee | Architect |
|---|---|---|
| Burn → claim → vesting | **0** | **0** |
| Base pot, extra pot | — | **0** |
| Donations, Be the House | 0 | 0 |
| House games | 2% edge in the odds (slightly more on most Void Rush targets): 1% base pot (of which the keeper's settle tip takes at most half), 0.5% bankroll | 0.5% of stakes |
| Jackpot, Duel, Moon Wars, Predictions | 2% rake only when someone wins: 1.5% base pot | 0.5% of the pot |
| Artifact forge | 50% floor (recoverable), 20% base pot, 25% extra pot | 5% of the price paid |
| Native market | 2% to the base pot | 5% of the sale price |
| Other marketplaces | — | the locked 5% Core royalty, where honored |
| Keeper tips, the settle tip, the oracle's operating allowance | paid by the base pot to the keys that run the keeper and the oracle, never by the player | 0 |

These numbers are compile-time constants (`programs/moon-forge/src/constants.rs`). If paying a cut would leave the architect payee below rent exemption, that cut goes to the base pot instead. The architect payee is `HLuvdSgg4Y5xb3GdG2MpK973kE8q7viM1PuXDnNFqwxc` (set on the upgrade day, transaction `PDPLCaKaCLivCk4hwLt6NVQWcxrxTwzE991odNCtmcBDDYPo9vbqLmjgdQhbXxUXSiHojiMnjW2NsXKdTjAeY7y`); the wallet that was the architect before the upgrade, `7PuG8ELKXzvZqVLawFnmjDJqq4KEyRhssKQEq7aQM6Qd`, has no program power since then.

## 9. Trust model (read this)

| Component | Power | Bound |
|---|---|---|
| **Oracle hot key** | publishes base epochs (root, data hash, total score, `rate_cap`) and extra epochs; can hand its role to a new key | base: the budget plus the oracle's operating allowance ≤ 10% of the free base pot per epoch (claim tips paid on top), ≥ 6 days apart; extra: ≤ 8% of the free extra pot and ≤ 4% of the live backing of Artifacts forged after the upgrade per week; every claim waits 48 hours; every epoch's data published and hash-committed; anyone can recompute it (`npm run verify`). A wrong epoch nobody voids pays out like a real one |
| **Anyone** | void an epoch during its 48 hours for a bond paid to the base pot, whether the epoch was wrong or not (a base epoch: 10% of its budget, at least 0.05 XNT; an extra epoch: 10% of the larger of its budget and the same-numbered base epoch's budget, at least 0.05 XNT; 1 XNT for an empty epoch); take the oracle seat 24 hours after a resign, or once it is dead (no epoch survived its hold for 28 days: the largest voider from day 28, anyone else from day 29), or the keeper seat after 28 days without a keeper arm, reveal or settle, with a bond; from 2026-12-16 00:00 UTC, create a keeper seat that was never created, with a bond of at least 20 XNT | a void returns the epoch's money to its pot and pays the voider nothing; no veto exists |
| **Oracle seat cold key** (kept offline, never in GitHub) | replace the hot key with any key it chooses; void for free during the hold; resign a living seat, naming the successor who has the first 24 hours | cannot publish itself, but can install any hot key, which then publishes within the oracle's bounds; cannot veto or move funds |
| **House keeper** | reveals its committed hash chain for house bets and Jackpot draws; can stop serving them (no chain, a chain of one position, or a bond too small for new payouts) and keep the seat by acting at least once every 28 days | cannot choose the outcome of a bet someone else anchored; can leave bets it placed or shared unanchored, refunded in full; it costs the keeper's bond the whole stake (section 5); a withheld reveal pays the player from the bond; withdrawal and hand-over after a 7-day notice |
| **Architect payee** | receives the disclosed cuts; can move or renounce its own address | no oracle, keeper or vault power |
| **Upgrade authority** (and IDL authority) | the deploy key `DGeGqSjsdWK385DmFYmy2ZKpoebEur3ZQrSiVPn6Ah7X`, kept offline, never in GitHub, since the upgrade (transaction `4DYxWCkmgRYkR5N1j28QwhF1CjcVbDfKrQenTcsSAAVqcDp4RStEQ7XU2rxxABdqhnXEkhbcfJHnMBhPrzjAFoba`; IDL authority `5GGo7Ybqtc5fLt4wMi29UmojXP3KEawJe1ge1TAJfVVPJFmE5pBMYtGTqx4dt83GJP4jS9ZgbdUqHmpTgGEXrYtq`); can replace the program until the freeze | burned (`anchor idl erase-authority` + `solana program set-upgrade-authority --final`) after the mainnet proof plan and 14 consecutive stable days, with or without external users: earliest 2027-01-05, no later than 2027-01-15 ([IMMUTABILITY.md](../IMMUTABILITY.md#when-the-upgrade-authority-will-be-burned)) |
| **Session keys** | play house games from the owner's game balance | cannot withdraw or enter P2P games; limited by expiry and max stake |
| **EVM portals** | none: no owner, admin, fee, pause or upgrade function | code fixed at deploy |

The eight rules of the oracle seat: [IMMUTABILITY.md](../IMMUTABILITY.md#the-oracle-seat-eight-rules). Residual risks, in full: [SECURITY.md](../SECURITY.md#residual-risks); the main ones are a wrong epoch that nobody voids, a dishonest house keeper (colluding with a block producer; bounded by the house limits), the upgrade authority until it is burned, outside dependencies such as Metaplex Core on X1 ([DEPENDENCIES.md](DEPENDENCIES.md)), and the dependence on GitHub: **if the GitHub account falls, the site, the oracle, the keeper and the epoch files stop; payouts pause; the reward pool stays locked in the program.** Published epochs stay claimable from any client, and under the seat rules anyone can resume publication once the seat is dead (day 29 without a surviving epoch; day 28 for the largest voider).

## 10. Status (2026-12-16)

- **Program:** live on X1 mainnet since 2026-10-07 (slot 84,304,402), upgraded on 2026-10-12 (slot 85,429,880, source tag `program-2026-10-12`); final upgrade deployed on 2026-12-16 (transaction `2eyNvxorCMAtoc52YhcDk95b1Exbh3L2V5fdDybszSziGevxmZgiqbWZdfBNcgMYmGf6txAC272FdouErMZ2moAM`, last-deploy slot `100797580`, source tag `program-2026-11-25`, commit `a318c7a`, published 2026-11-20 06:21 UTC; reproducible from the published source; the program account was extended to the binary's size on 2026-12-02). Binary sha256 `4be7e34db410c416a3f97f97896e331c6eabf9ed2ccbbc195fc61fbcce6199b5` (1,402,408 bytes), executable hash `802f5769158e5f5198c77abdc66ef45bf7ec7ac40c746575013026852cf61800`, IDL sha256 `9617cd5eaf80168026957ae77396fc72497e9c154de2f55432b0f571e793a72f` (IDL upgrade `2wCA7QM8mEEUgN3neaCLtK5EiNbBhNFZdRP8N21CoT3jCNTUhRR5Vg4YRmt3STgeWvuLaEiee5fZfnfQq3sj4mqZ`). The deploy key signed these three hashes on 2026-11-20 as an off-chain message, signature `3EcmkYhmDHeaAentUcfNV7TVH2U1DvNwknFEBxi6yG4Ghg2f7HqvuzsnDsbseorfP6XvYG4LsErgXfw33ThS9Kvf`; the message and the offline check: [SECURITY.md](../SECURITY.md). Tested with unit tests, integration tests against the Metaplex Core binary dumped from X1, a randomized solvency stress test (seeds 42, 7 and 1337), upgrade rehearsals on a local validator and on a fork of mainnet accounts (the final binary also on Agave 3.1.11 and Tachyon 4.0.3), and four clean builds that gave byte-identical binaries; internal reviews only, no third-party audit ([REVIEW-2026-10](REVIEW-2026-10.md)).
- **First-run steps of the upgrade day:** the oracle seat was created (transaction `RXdsfkfMG65zpwveDrULLM5jPHd7fLSBx4EBMXqhBnpMKZQqg3RtXPLqscuV7in4KngA9VupkNJLg1QnutKkVJ5`, bond `1`, cold key `2jYC9zxXL8zPXi5J3Yfu3irVEHK3PpBwJGc8FtfCDXq1`) and the extra pot was created (transaction `2CaJVihCYzKXGNEsQdcq12B87zhVcd1Bc9wqyFJ8mncFbkBx84Rw45rvewDmnrBHWYMErrDTvdQftMUbJn4P9B2f`, `2026-12-16 16:09:02` UTC); the architect payee was set and the royalties locked (section 8 and section 6).
- **Observation period:** the mainnet proof plan ([PROOF-2026-11.md](PROOF-2026-11.md)) and 14 consecutive stable days (counted again from 2027-01-01 at the earliest, after the health FAILs of 2026-12-27 to 2026-12-31) run before the freeze; any defect means a corrective upgrade and a new count.
- **Portals:** live at `0x7b00f314aB48D223bee567181CA89c65126Bf6E9` on Base (block 52,302,281), Optimism (157,898,892), Polygon (95,131,060), BSC (126,311,331) and Avalanche (96,979,937) since 2026-10-07, Sourcify exact match. Moon Forge launched with these five chains, and this project adds none; the chain list is open-source oracle configuration, not a program rule, so a community operator who holds the oracle seat could add one only with a public notice at least two epochs ahead ([POLICY-CHANGES.md](../POLICY-CHANGES.md)), and every epoch file lists the chains it read. Ethereum and PulseChain have no portal (none planned by this project); Moonbeam is not supported (no XEN market). A separate instance with its own program, portals and pool is a fork ([FORK.md](../FORK.md)).
- **Epochs:** About 6.9 XNT was free when epoch 1 was published (2026-10-18 01:38 UTC, transaction `4XyLDE…`); its single burn was capped at 1.25× its value (0.43 XNT, 0.388 XNT in cash). A single burn is not evidence of demand. The weekly runs of 2026-11-29, 2026-12-06 and 2026-12-13 published nothing; burns made after epoch 1 kept their place and are covered by the first v3 epoch, epoch 2, published 2026-12-21 13:20 UTC (transaction `4W8KmM…`; planned for Sunday 2026-12-20, the anomaly gate held it 24 hours). Project-operated wallets follow a published operator policy from 2026-11-22 00:00 UTC, with no priority over other burners ([POLICY-CHANGES.md](../POLICY-CHANGES.md)).
- **Games:** house games and the Jackpot are accepted by the program once the keeper is armed. No keeper is armed at the upgrade and no keeper bond is posted, because a bond posted while no keeper runs could be drained at no cost (unanchored bets are refunded in full from it); until a keeper is armed the program accepts no house bet and a Jackpot round that ends is refunded. Until 2026-12-16 00:00 UTC only `INITIAL_KEEPER` can create the keeper seat; from then, if it was never created, anyone may create it with its own chain and a bond of at least 20 XNT. The site shows house games (Coin Flip, High-Low, Void Rush) and the Jackpot only while the chain shows a live keeper (the seat names a key, its chain has positions left, its bond is at least 20 XNT, it has announced no withdrawal, it acted within 28 days, the Jackpot backlog is within limits and pending bets meet the published service levels), re-read from X1 every 30 seconds, never from a setting; a failed read shows nothing. Sealed Duels and sealed Moon Wars are on the site with real XNT and need no keeper. Predictions stay off the site and the kit (the program still accepts entries sent to it directly). Games of chance and player-versus-player stakes: you can lose the whole stake. Not for anyone under 18 and not where such games are prohibited.
- **Practical notes:** a payout to a brand-new wallet smaller than the rent-exempt minimum is credited to the player's game balance instead. Game wallet and Be-the-House share account rent is not refundable; claim receipt rent is refunded after the epoch closes, and mission rent when the mission ends.

Payouts are not promised. XNT is volatile. Use only what you can afford to lose.
