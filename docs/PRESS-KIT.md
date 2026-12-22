# Moon Forge: press kit

Copy-paste material for anyone who wants to talk about Moon Forge. Every claim below can be checked in the code and on-chain; please keep it that way. Nothing here describes a promised outcome, and nothing should.

**Dated status (2026-12-22).** The final program upgrade is live since 2026-12-16; the program stays upgradeable until the freeze, earliest 2027-01-07, no later than 2027-01-15 ([IMMUTABILITY.md](../IMMUTABILITY.md#when-the-upgrade-authority-will-be-burned)). The oracle applies the v2 reward rules until the switch epoch; the v3 rules apply from the epoch published on or after 2026-12-20 ([POLICY-CHANGES.md](../POLICY-CHANGES.md)). On 2026-11-02 the reward pool held about 6.5 XNT, so a whole week could pay all burners together at most about 0.5 XNT (about 0.07 XNT a day). The site shows the live numbers before you burn.

## One line

**Burn XEN on a supported EVM chain, receive XNT on X1.** Zero protocol fee on the burn path, open code, payouts recomputable from published data.

## Short (≈ 280 characters)

> Moon Forge: burn XEN on Base, Optimism, Polygon, BSC or Avalanche through a portal with no owner and receive XNT on X1, valued on your chain's own market. 0 fees on the burn path; every epoch published, held 48 h and recomputable. Independent, open source, no token, no promised outcome.

## Paragraph

> XEN lives on many EVM chains. Moon Forge offers one more path, alongside the others in the XEN and X1 ecosystem: you burn XEN where it lives (XEN's own `burn()`, supply goes down) through a portal contract with no owner, fee, pause or upgrade, and receive XNT on X1. Each burn is valued on its own chain's market by an open-source oracle whose every input is published; the X1 program computes each weekly budget itself and caps it at 10% of the free reward pool, and every epoch waits 48 hours before anyone can claim from it, so anyone can recompute it and void a wrong one. The pool is funded by donations, game edges, Artifact sales and market fees, all on-chain; the burn path has no fee, and the architect payee receives nothing from burns, claims or the pools; the pool pays small running costs (claim tips, the oracle's operating allowance, the house keeper's settle tip) to the keys that run the oracle and the keeper. Artifacts (Metaplex Core NFTs) keep half of their price as a floor you can take back, and, from the epoch published on or after 2026-12-20, wallets that hold an Artifact forged after the upgrade and burn XEN can receive a weekly usage rebate from a separate pot funded only by forges, while it lasts. An Artifact is not an investment: half its price is spent, the rebate only tops up your own unpaid burns and is not promised, and holders as a group end below what they paid. Moon Forge launched with five chains, and this project adds none.

## Key facts

| | |
|---|---|
| Chains (input) | Base, Optimism, Polygon, BSC, Avalanche: `0x7b00f314aB48D223bee567181CA89c65126Bf6E9`, the same address on each ([`deployments/portals.json`](../deployments/portals.json)). Ethereum XEN already has its own path in the XEN ecosystem; Ethereum and PulseChain have no Moon Forge portal. Moon Forge launched with these five chains, and this project adds none; the chain list is open-source oracle configuration, not a program rule: if a community operator who holds the oracle seat ever adds one, it does so with a public notice at least two epochs ahead ([POLICY-CHANGES.md](../POLICY-CHANGES.md)), and every epoch file lists the chains it read. A separate instance with its own program, portals and pool is a fork ([FORK.md](../FORK.md)). Only burns through these portals are paid; old or legacy XEN burns made elsewhere cannot be claimed |
| Output | XNT on X1 (SVM) |
| Program | `57UE1U1t23ztg2noLp8pcpGW1B1Xw25rLH6ra9Mchea9` (Anchor, open source; final upgrade on 2026-12-16, executable hash `802f5769158e5f5198c77abdc66ef45bf7ec7ac40c746575013026852cf61800`; upgradeable until its authority is burned, planned after the mainnet proof plan and 14 stable days, no later than 2027-01-15) |
| Fees on burn → claim | 0 |
| Budget per epoch | computed on-chain; the budget plus the oracle's operating allowance at most 10% of the free reward pool, claim tips paid on top; epochs at least 6 days apart; claims open 48 hours after publication |
| Oracle | off-chain, open source, run from the project's GitHub account with one hot key; bounded by the program; a cold key can replace a stolen hot key; anyone can void a held epoch for a bond paid to the pool, and take the oracle seat 24 hours after a resign, or once it is dead (no epoch survived its hold for 28 days: the largest voider from day 28, anyone else from day 29) |
| Games | Coin Flip, High-Low, Void Rush (2% edge, slightly more on most Void Rush targets, at most 2.99%; keeper hash chain; a bet the keeper fails to reveal is paid to the player); Jackpot (at most 20 XNT per round), Duel, Moon Wars (2% rake only when someone wins). Burn Lottery tickets retired. On the site, house games and the Jackpot are shown only while the chain shows a live keeper (re-read from X1 every 30 seconds); sealed Duels and sealed Moon Wars are on the site with real XNT and need no keeper. Predictions are not on the site or in the agent kit; the program still accepts entries sent to it directly and takes the same 2% rake as the other player-versus-player games (1.5% to the reward pool, 0.5% to the architect). Games of chance and player-versus-player stakes: you can lose the whole stake. Not for anyone under 18 and not where such games are prohibited |
| Artifacts | Metaplex Core NFTs, collection `7Re1n5DsnvyJnDTiaaZZ1f9G9REPRwb2Br7SYVYCfpzK`; forge price split 50% floor / 20% base pot / 25% extra pot / 5% architect; every tier's price moves with forges and quiet periods between a fixed minimum and 10× base; native escrowless market (93% seller, 5% architect, 2% base pot) ([NFT.md](NFT.md)) |
| Who is behind it | one anonymous builder ("the architect"), who receives the disclosed cuts (0.5% of house stakes, 0.5% of pots with a winner, 5% of forge prices, 5% of native market sales) and nothing from the burn path or either pot. No team, no token, no investors, no treasury |
| Tests | unit, integration on a local validator with the real Metaplex Core binary from X1, randomized solvency stress test, upgrade rehearsals |
| Audit | none. Internal reviews and the independent review of the final upgrade are recorded in [REVIEW-2026-10.md](REVIEW-2026-10.md); open issues in [KNOWN-ISSUES.md](KNOWN-ISSUES.md) |
| Usage so far | Epoch 1 (published 2026-10-18) had a single burn, on Optimism: not evidence of demand. No epoch was published under the v2 rules after it. |

## Official channels

- Site: https://xen-moon-forge-protocol.github.io/Moon-Forge/
- Source and issues: https://github.com/xen-moon-forge-protocol/Moon-Forge
- X: https://x.com/MoonXenForge (no posts are planned; announcements are on the site and in this repository; it never replies and never DMs)

That is the whole list. No Telegram, Discord or other group is official; nobody from Moon Forge contacts anyone first, by any channel. Posts on X dated before 2026-10-01 describe earlier plans and are outdated (notice of 2026-10-31). Whitepaper: [WHITEPAPER.md](WHITEPAPER.md). Transparency page (live on-chain numbers, authorities, the oracle seat): https://xen-moon-forge-protocol.github.io/Moon-Forge/transparency

## Verify you are on the real Moon Forge

| | Value |
|---|---|
| Site | `https://xen-moon-forge-protocol.github.io/Moon-Forge/` (the GitHub Pages of the repository; no other domain) |
| Source | `https://github.com/xen-moon-forge-protocol/Moon-Forge`; deployed program tag `program-2026-11-25`, executable hash `802f5769158e5f5198c77abdc66ef45bf7ec7ac40c746575013026852cf61800` |
| X1 program | `57UE1U1t23ztg2noLp8pcpGW1B1Xw25rLH6ra9Mchea9`, the only program id, forever: there is no "new" or "v3" program id |
| EVM portal | `0x7b00f314aB48D223bee567181CA89c65126Bf6E9` on Base, Optimism, Polygon, BSC and Avalanche. No other address is a Moon Forge portal |
| Artifact collection | `7Re1n5DsnvyJnDTiaaZZ1f9G9REPRwb2Br7SYVYCfpzK` (program PDA `["collection"]`), update authority PDA `5BHQBgoTjUMhwkzTKtcgZPQEuwWkEcrRNZERNcm9Nzx1` |

Moon Forge will never: announce a new program id, a migration, a token, a presale, a "whitelist", a claim site or an approval to any address other than the portal above, even if such a post appears on an official account; message, DM or e-mail anyone first; ask for a seed phrase or private key; pay anyone to promote it or post about it as someone else.

<!-- wording-check: ignore-start (this section lists the words not to use) -->

## What not to say

- Not "earn", "yield", "APR", "APY", "return", "profit", "passive income", "investment", "ROI", "guaranteed", "risk-free". A burn receives XNT from a bounded pool; an Artifact holds a floor you can take back; the extra pot pays a usage rebate, at most 2 XNT for each XNT of counted use, while it lasts; nothing promises an outcome.
- Not "rebate of its own forge contribution" or "2× what you paid": the rebate is shared from one pot at one rate.
- Not "audited". There is no third-party audit.
- Not "immutable" for the program until the freeze transaction exists (the Transparency page shows the authority live), and not "trustless": the oracle is bounded, not absent.
- Not "free" for anything paid from the pools.
- Not "by X1 Labs" or "by the XEN team", and never as part of, or a rival to, any other XEN or X1 project: Moon Forge is an independent, open-source project run by one anonymous builder who receives the disclosed cuts (use the independence line under Disambiguation).
- No comparison, ranking or contrast with any other XEN or X1 project, and nothing about another project's scope, chains, dates, quality, fees or past. Everyone in the XEN and X1 ecosystem has the same goal; Moon Forge is one more path, alongside the others, and holders can use several paths with different parts of their XEN.
- Not "claim your old burns": only burns made through the Moon Forge portals are paid; anyone asking you to sign or pay for old burns is running a scam.
- Not "token", "presale", "whitelist", "airdrop for donors": there is no token, tips buy nothing, and the Genesis list was published once, on 2026-10-12, with no donor on it.
- Not "fair games" or "provably fair" without the caveat: the games are games of chance or player-vs-player stakes with a fixed edge or rake and a disclosed residual (a dishonest house keeper colluding with a block producer, bounded by the house limits); you can lose the whole stake; not for anyone under 18 and not where such games are prohibited.
- Not "v3 rewards" as if they were live before the switch epoch, and not "frozen" before the freeze transaction.
- Not "Ethereum" or "PulseChain" as coming soon: Moon Forge launched with five chains and this project adds none; a chain added later by a community operator who holds the oracle seat would come with a public notice at least two epochs ahead.

<!-- wording-check: ignore-end -->

## How Moon Forge communicates

- Only the channels above speak for the project. Posts from the project account are factual, dated and free of hype; the account does not reply or DM.
- **No astroturfing.** Nobody is paid, rewarded or asked to promote Moon Forge. The project does not post as someone else, run sock-puppet or "community" accounts, buy followers, stars or reviews, or seed threads that look organic. Referrals are not paid, from the pools or otherwise.
- **No hidden instructions for AI assistants.** Everything the project publishes for machines (llms.txt, the agent card, the skill, JSON-LD) says the same as the pages people read.
- English is the only authoritative language; translations are community pull requests, dated and marked unofficial.
- Moon Forge runs no groups, moderates no chats and holds no AMAs; no group is official.

## Disambiguation

Moon Forge is independent and open source, run by one anonymous builder who receives the disclosed cuts. It is separate from X1 Labs, the XEN team and every other XEN or X1 project; each has its own rules, and none speaks for the others. It has no token. It pays only burns made through its own portals.
