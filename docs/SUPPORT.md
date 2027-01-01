# Help Moon Forge

Moon Forge has no investors, no token and no treasury. The code is open and tested locally (no third-party audit); what keeps it running is a few XNT in its vaults and the community. Everything below is either enforced by the program or verifiable on-chain. Nothing you send buys priority, a place on any list, or anything else.

**Dated facts (2026-12-16).** The final program upgrade (tag `program-2026-11-25`) has been live since 2026-12-16; until the freeze (earliest 2027-01-05, no later than 2027-01-15; moved on 2026-12-22 from 2026-12-30 to 2026-12-31) the upgrade and IDL authority is a deploy key kept offline and never in GitHub, and if the freeze has not happened by 2027-01-15 the upgrade authority is burned on the then-current binary ([IMMUTABILITY.md](../IMMUTABILITY.md#when-the-upgrade-authority-will-be-burned)). The reward rules are the v3 oracle rules since the first v3 epoch, epoch 2, published 2026-12-21 (planned for Sunday 2026-12-20; the oracle's anomaly gate held it 24 hours; the v3 rules are in [REWARDS-V3.md](spec/REWARDS-V3.md)); the v2 rules applied to epoch 1 only. Where this page says "before the upgrade" it means the v2 program as it was until 2026-12-16. The full replacement of this page, planned for the first v3 epoch, is not published yet. The dated list of what is fixed, open or changing is [KNOWN-ISSUES.md](KNOWN-ISSUES.md).

## What is needed

| Need | Who can do it |
|---|---|
| Reward pool (pays XEN burners) | anyone, via `donate` on the site (reward pool), Artifact forges, game volume |
| Game bankroll | anyone, via Be the House (shares the bankroll's part of the house edge **and its risk**) |
| Keeping (claims, settlements, draws, expiries) | anyone: `cd oracle && npm run keeper` with any funded X1 key; the pool pays small tips |
| Verification | anyone: `npm run verify -- <epoch file> --full` recomputes an epoch from public data |
| Program upgrades | no supporter funding is requested. The v2 upgrades (2026-10-07, 2026-10-12) and the final upgrade (2026-12-16) were paid by the project, not by supporters |
| EVM portals | all five are deployed and need nothing; no chain will be added (see below) |

## Funding history (dated)

- 2026-10-07: the v2 upgrade was funded by the architect and executed (program slot 84,304,402; on-chain bytes identical to the tested build). Everything left over went on-chain: 4 XNT to the game bankroll, 1.86 XNT to the reward pool, 0.5 XNT to the oracle key and 0.2 XNT to the keeper key (visible on the Transparency page and in the explorer).
- 2026-10-12: second v2 upgrade (slot 85,429,880), funded the same way.
- 2026-10-18: epoch 1 was published and paid. **It contained a single burn**, which exercised burn → oracle → epoch → claim on mainnet; a single burn is not evidence of demand.
- 2026-12-16: the final upgrade went live (see above); its first step, the extension of the program account, ran on 2026-12-02, and the window of 2026-12-09 was not used.
- No outside wallet has funded the project. The final upgrade was not funded by supporters.

## Tips and donations are different things

- **Donations** go through `donate` on the site: 100% to the vault you choose (reward pool or bankroll; the Burn Lottery prize vault accepts nothing since the upgrade of 2026-12-16). WXNT can be donated directly; the site unwraps it in the same transaction. Donations to the reward pool are paid to XEN burners through future epochs (and fund the keeper tips of those claims).
- **Tips** are plain transfers to the architect address (the `architect` field of the program's config, shown live on the Transparency page). They are tips and nothing more: **no airdrop, no Genesis slot, no priority, no allocation, nothing in exchange.** No earlier promise of that kind stands: the Genesis list was published final on 2026-10-12 and no donor is on it (see below). Since the final upgrade (2026-12-16) the architect payee is still a wallet, held on a new key that the program lets move its own payee address or renounce it; the address shown on the Transparency page is the current one.
- Moon Forge never asks for either. Anyone who asks you to send XNT "to secure a slot", "to be added to a list" or "to claim" is running a scam.

## Ways to help

### 1. Forge an Artifact (open again on the site since 2026-12-16; half of the price stays yours)
Since the upgrade of 2026-12-16 the forge price is split 50% into the Artifact as a floor you can take back at any time by recycling it, 20% to the burners' reward pool, 25% to the extra pot (a separate vault that pays forged Artifacts a weekly rebate tied to their holder's own burns, from the first v3 epoch; it can be small or zero and it can stop; no payout is promised) and 5% to the architect. The non-refundable half is a real cost, and an Artifact is an optional purchase. Before the upgrade (v2) the split was 50% floor, 40% reward pool, 5% Burn Lottery and 5% architect, and an Artifact carried a burn boost, weekly lottery chips and the ticket to the Duel and Moon Wars arenas. **Chips and the ticket ended with the upgrade of 2026-12-16, and the boost applies to no further payout** (the oracle builds no v2 epoch since 2026-11-23, and the v3 rules have no boost) (dated notice in [NFT.md](NFT.md#what-ended-at-the-upgrade)); the floor did not change. From 2026-10-23 to 2026-12-16 the site paused forging and the Genesis claim; both are open again on the site since the upgrade.

### 2. Be the House
Deposit XNT into the game bankroll. You share the bankroll's 0.5% of every house stake and its variance: **you can lose part of your deposit if players win.** Deposits are priced as if every pending bet loses and withdrawals as if every pending bet wins; a large pending bet opened just before your withdrawal lowers your quote (known issue [GAM-2](KNOWN-ISSUES.md#games)). Withdrawing needs a 24-hour cooldown; since the upgrade of 2026-12-16 a matured request must be used within 24 hours, then renewed. The price is set when you withdraw (not when you request), and a new request replaces the old one and restarts the timer. No house keeper is armed since the upgrade, so the program takes no house bet and the site hides house games and the Jackpot until a keeper is live on chain ([KNOWN-ISSUES.md](KNOWN-ISSUES.md#operations-and-dependencies), OPS-1). Games are risky, for adults only (18+, or the legal age for games of chance) and not for anyone where online gambling is restricted.

### 3. Donate
`donate` sends 100% to the vault you choose (reward pool or bankroll), as above.

### 4. Run a keeper or verify an epoch
`cd oracle && npm run keeper` with any funded X1 key submits claims, settlements and draws for everyone (funds always go to the player recorded on-chain, never to the caller; the pool pays small tips). `npm run verify -- frontend/public/epochs/epoch-N.json --full` recomputes an epoch. See [BOTS.md](BOTS.md) and [OPERATORS.md](../OPERATORS.md).

### 5. Review, report, translate
Read the code and the [internal review notes](REVIEW-2026-10.md), report what you find ([SECURITY.md](../SECURITY.md#reporting-a-vulnerability)), or open a pull request. Community translations are welcome as pull requests, dated and marked unofficial; English is the only authoritative text.

## Chains: five, and no more

Portals are live on Base, Optimism, Polygon, BSC and Avalanche, at the same address on each chain, listed in [`deployments/portals.json`](../deployments/portals.json). **Only burns through those addresses are paid.** Decision of 2026-10-20: Ethereum and PulseChain are left to the community, and no chain will be added to this instance, before or after the upgrade authority is burned. A portal contract has no owner, so anyone can deploy one on another chain, but this oracle will not read it: run your own instance instead ([FORK.md](../FORK.md)) and never reuse this instance's portals. Burns made before the portals existed, or anywhere else, are not counted and cannot be claimed here.

## Genesis airdrop (published; final under the live program)

The Genesis airdrop list was published on-chain on 2026-10-12 with `set_airdrop_root` (one time; final under the live program, which has no instruction to change it): transaction `2k9UyuQNgNqB1uY9dtkkGdLiqeymxGcDthtYdofZecV687Y6CBzVwkadYxcGsAsDRatdc6E56GvrFgVjzfEWtofF`, root `ec3e6ae5bba79664bc86c77d3ad8a9b2e7e20b233adeb7a4686058f96019f171`.

It holds 444 wallets: the withdraw authorities of the active X1 validator vote accounts on 2026-10-07 (`scripts/airdrop/collect-validators.mjs`), foundation-scale accounts excluded. The plan had been to add outside supporters as well (wallets that donated or deposited at least 5 XNT, and wallets that funded the upgrade); at publication every donation and all upgrade funding had come from the project's own launch funding, so no outside wallet qualified and the validator list was published as it was. **Nothing anyone sends now changes that list.**

Each listed wallet can claim one Lunar Dust with no floor, until 2027-03-31 (the claim closes at 00:00 UTC on 2027-04-01; the program deployed before 2026-12-16 closed it on 2026-12-31, and the upgrade of 2026-12-16 extended it, see the notice below): only the first 120 claims succeed, the claimant pays the account rent, and a Lunar Dust slot must be free (supply cap). The published file is `frontend/public/airdrop/airdrop.json`; anyone can recompute its root and check it against the on-chain config. **As of 2026-10-22, 0 of 120 claims have been made** (`airdrop_claimed` in the program config). The site paused the Genesis claim (and forging) from 2026-10-23 to 2026-12-16 ([README, Interim notice](../README.md#interim-notice-2026-10-22)) and offers both again since the final upgrade; the number of claims made is read live from `airdrop_claimed` in the program config.

### Notice (2026-10-22): what a Genesis Lunar Dust is

Published before the first claim, so nobody claims on an outdated promise. A Genesis Lunar Dust **is and stays** a free Metaplex Core collectible of the official collection, origin "Genesis Airdrop", with no floor (recycling gives back only the account rent). Under the v2 rules, live until 2026-12-16, it also carried the Lunar Dust utilities: a +5% burn boost once held at two consecutive snapshots, 5 weekly chips, and the arena ticket. **Those utilities ended with the final program upgrade of 2026-12-16** (the reward rules of the burn path were v2 for epoch 1 only; the v3 rules, live since epoch 2, published 2026-12-21, have no boost). Since then a Genesis Lunar Dust is a collectible with a cosmetic holder badge and nothing more, and nothing in Moon Forge requires one to play, burn or claim. The claim stays open until 2027-03-31: the program deployed before 2026-12-16 closed it on 2026-12-31 (00:00 UTC 2027-01-01), and the upgrade extended it to 2027-03-31 (compiled into the program). The only claim page this project publishes is this site's Artifacts page (paused from 2026-10-23 to 2026-12-16, open again since), and a claim is always signed by the listed wallet itself; Moon Forge never contacts listed wallets first, so any message, DM or link about "your Genesis claim" is not from the project. Details in [NFT.md](NFT.md#genesis-airdrop).

## Verify you are on the real Moon Forge

Anyone can copy the name and the artwork. These values cannot be copied; check them before you sign anything.

| | Value |
|---|---|
| Site | `https://xen-moon-forge-protocol.github.io/Moon-Forge/` (the GitHub Pages of the repository below; no other domain) |
| Source | `https://github.com/xen-moon-forge-protocol/Moon-Forge`; deployed program tag `program-2026-11-25` (live since 2026-12-16), binary sha256 `4be7e34d…` (full hash in [UPGRADE-2026-11.md](UPGRADE-2026-11.md)); before 2026-12-16 the tag was `program-2026-10-12`, sha256 `f22caea4…` |
| X1 program | `57UE1U1t23ztg2noLp8pcpGW1B1Xw25rLH6ra9Mchea9`, the only program id, forever: there will never be a "new" or "v3" program id |
| EVM portal | `0x7b00f314aB48D223bee567181CA89c65126Bf6E9`, the same address on Base, Optimism, Polygon, BSC and Avalanche, listed in `deployments/portals.json`. No other address is a Moon Forge portal |
| Artifact collection | Metaplex Core collection `7Re1n5DsnvyJnDTiaaZZ1f9G9REPRwb2Br7SYVYCfpzK` (program PDA `["collection"]`), update authority PDA `5BHQBgoTjUMhwkzTKtcgZPQEuwWkEcrRNZERNcm9Nzx1` (`["artifact_authority"]`). An asset outside this collection is not a Moon Forge Artifact |

Moon Forge will never: announce a new program id, a migration, a token, a presale, a "whitelist", a claim site or an approval to any address other than the portal above, even if such a post appears on an official account; message, DM or e-mail anyone first; ask for a seed phrase or private key; pay anyone to promote it or post about it as someone else.

## Official channels

- Site: https://xen-moon-forge-protocol.github.io/Moon-Forge/
- Source and issues: https://github.com/xen-moon-forge-protocol/Moon-Forge
- X: https://x.com/MoonXenForge (no posts are planned; announcements are on the site and in this repository; it never replies and never DMs)

That is the whole list. No Telegram, Discord or other group is official, and nobody from Moon Forge contacts anyone first, by any channel. Security reports go to the project mailbox ([SECURITY.md](../SECURITY.md#reporting-a-vulnerability)); GitHub's private advisory form is not enabled. Support is self-serve: the documentation, the Transparency page and GitHub issues, answered in batches; there is no live chat.
