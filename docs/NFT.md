# Moon Forge Artifacts

*Status 2026-12-22: rules of the program as upgraded on 2026-12-16 (transaction `2eyNvxorCMAtoc52YhcDk95b1Exbh3L2V5fdDybszSziGevxmZgiqbWZdfBNcgMYmGf6txAC272FdouErMZ2moAM`). The program is upgradeable until the freeze (earliest 2027-01-07, no later than 2027-01-15). The weekly rebate described below is paid by the v3 oracle, from the epoch published on or after 2026-12-20.*

Artifacts are Metaplex Core NFTs in the collection `7Re1n5DsnvyJnDTiaaZZ1f9G9REPRwb2Br7SYVYCfpzK` (PDA `["collection"]` of the program `57UE1U1t23ztg2noLp8pcpGW1B1Xw25rLH6ra9Mchea9`). Their update authority is the program PDA `["artifact_authority"]` (`5BHQBgoTjUMhwkzTKtcgZPQEuwWkEcrRNZERNcm9Nzx1`); no person holds it. An asset outside this collection is not a Moon Forge Artifact, whatever its name or image.

An Artifact holds a floor you can take back by recycling it. From the epoch published on or after 2026-12-20, while an Artifact forged after the upgrade is held by a wallet that burns XEN, that wallet can receive a weekly usage rebate from the extra pot, which only forges fund; until then the extra pot only receives. It is not needed to burn, claim or play anything.

## Tiers and prices

| Tier | Max alive | Base price | Each forge | Down one step after | Minimum | Maximum | Variants |
|---|---|---|---|---|---|---|---|
| 0 Lunar Dust | 600 | 10 XNT | +2% | 1 day without a forge | 3 XNT | 100 XNT | Frost Blue, Golden Dust, Lavender Mist, Rose Quartz, Sage Green, Silver Moon |
| 1 Cosmic Shard | 300 | 25 XNT | +5% | 3 days | 12.5 XNT | 250 XNT | Amethyst, Aquamarine, Magenta Pulse |
| 2 Solar Core | 90 | 60 XNT | +5% | 7 days | 30 XNT | 600 XNT | Flame, Red Giant |
| 3 Void Anomaly | 10 | 200 XNT | +5% | 14 days | 100 XNT | 2,000 XNT | Event Horizon |

- Every forge multiplies the tier's price by its step; every full period without a forge divides it by the same step, never below the minimum and never above 10× base. While a tier is full (all its slots alive) the price does not fall; a recycle or reclaim from a full tier restarts the clock. A tier with no forge yet starts at its base price on 2026-12-02 00:00 UTC and falls from then.
- The price is a pure function of the program's stored price and the clock; no oracle sets it. The buyer signs a maximum price, so a move can only make the transaction fail, never charge more.
- "Max alive" caps the Artifacts alive at the same time; recycling frees a slot. Asset addresses are PDAs `["asset", tier, serial]`; serials only grow. Artifacts do not exist until someone forges or claims them.

## Forge, floor, recycle

- **Forge** (`forge_artifact(tier, serial, max_price)`): of the price paid, **50%** stays inside the Artifact's record as its floor, **20%** goes to the base pot (the reward pool every XEN burner is paid from), **25%** to the extra pot, **5%** to the architect, **0%** to the Burn Lottery.
- **Floor:** half of the price actually paid, fixed at mint. A Lunar Dust forged at 3 XNT has a 1.5 XNT floor.
- **Recycle** (`recycle_artifact`): the holder burns the Artifact through Moon Forge and receives its floor plus the record's rent; the slot is freed. Forging it again pays the split again, at the price of that moment.
- **If Metaplex Core is closed:** recycling burns the Artifact through Metaplex Core (`CoREENxT6tW1HoK8ypY1SxRMZTcVPm7R94rH4PZNhX7d`, an upgradeable program Moon Forge does not control). If Metaplex Core is closed (its program account still under the upgradeable loader and its ProgramData account gone), `recycle_artifact` pays the floor to the holder without Core when the holder passes Core's ProgramData account (`9ZC25KLUrfgSoFVgjE1rrydZBbZns58UXi8A8ZhTdGfr`); the site and the agent kit add that account by themselves. The record closes, so a floor is paid once. Not covered: an upgrade of Core that breaks its burn or its asset layout while Core still runs; floors then cannot be recycled until Core works again, and after the freeze nothing in the program can change that ([DEPENDENCIES.md](DEPENDENCIES.md)).
- **The loop.** Recycling gives back the floor at once, so the cost of holding an Artifact is half its price; that half funds the two pots and the architect. Forging and recycling in a row always loses half the price, so repeating it never gains anything.

## The Artifact Burn Rebate (extra pot)

From the epoch published on or after 2026-12-20, each week the oracle publishes an extra epoch next to the base epoch. A wallet that has held an Artifact forged after the upgrade since the previous weekly snapshot, in the first 52 weeks after its forge, and burns XEN that week can receive a rebate from the extra pot: the part of its burn that the base pot did not pay counts, up to 1% of the Artifact's forge price per week, and is paid at a rate of at most 2×, the same for every tier. A burn counts in the week whose base epoch pays it: a burn from a chain that the base epoch skipped is paid, and counted, one week later, within that later week's cap. The program bounds each extra epoch to the smaller of 8% of the pot's free balance and 4% of the live backing of Artifacts forged after the upgrade per week. Claims open 48 hours after publication, pay the wallet in the leaf and close after 90 days.

At most 2 XNT for each XNT of counted use, while the pot lasts: the rebate is shared from one pot funded only by 25% of each forge; it can be lower or zero in any week, and it stops if the pot is empty or the oracle stops publishing. A holder who does not burn receives nothing from it. Genesis and Forge Drop Artifacts (price 0) receive nothing, and Artifacts forged before the upgrade are excluded. An Artifact is not an investment: half its price is spent, the rebate only tops up your own unpaid burns and is not promised, and holders as a group end below what they paid. Exact rules, the on-chain bound, a worked week and what a holder can expect: [NFT-MODEL.md](NFT-MODEL.md).

## The native market

Escrowless sales inside the program (`list_artifact`, `update_listing`, `delist_artifact`, `buy_artifact`, `close_listing`):

- The Artifact stays in the seller's wallet; the listing account becomes its transfer delegate and can move it only inside a purchase.
- The buyer pays the listed price exactly: **93%** to the seller, **5%** to the architect (the collection royalty), **2%** to the base pot. Nothing goes to the extra pot.
- The seller's 93% may never be below the Artifact's floor (below that, recycling pays more), the price never below 0.1 XNT, and every listing expires within 90 days. A listing can be reserved for one buyer.
- A listing whose Artifact moved, was recycled or expired is stale: anyone can close it and the rent goes back to the seller.
- Recycling pays no royalty.

**Other marketplaces.** The collection declares a 5% Core royalty to the architect payee, locked so that nobody can change it through Moon Forge or Core's own instructions; an upgrade of Metaplex Core could ([DEPENDENCIES.md](DEPENDENCIES.md)). A marketplace outside Moon Forge may ignore royalties. A custodial venue that holds your Artifact can recycle it and keep the floor: keep Artifacts in a wallet you control.

## Genesis airdrop

Up to 120 Lunar Dust for the 444 X1 validator withdraw authorities listed on 2026-10-12 (`set_airdrop_root`, transaction `2k9UyuQNgNqB1uY9dtkkGdLiqeymxGcDthtYdofZecV687Y6CBzVwkadYxcGsAsDRatdc6E56GvrFgVjzfEWtofF`, root `ec3e6ae5bba79664bc86c77d3ad8a9b2e7e20b233adeb7a4686058f96019f171`; the root can never be set again). Only the first 120 claims succeed, the claimant pays the account rent, and a Lunar Dust slot must be free. Claims are open until 2027-03-31; unclaimed ones are never minted. 0 of 120 were claimed as of 2026-12-16.

A Genesis Lunar Dust is a collectible of the official collection: origin "Genesis Airdrop", Forge Price 0, no floor (recycling gives back only the account rent), not eligible for the rebate, not needed to play, burn or claim. The site shows holders a cosmetic badge. It can be listed on the native market (minimum 0.1 XNT).

**Claiming safely.** The only claim page this project publishes is this site's Artifacts page; the claim must be signed by the listed wallet itself (the program checks it against the leaf `keccak("MOONFORGE_V2_AIRDROP" ‖ wallet)`). A validator withdraw authority kept offline can claim from a keypair file instead of a browser extension, then transfer the Artifact. Moon Forge never contacts listed wallets first: any message, DM, memo or link about "your Genesis claim" is not from the project.

## Forge Drops (ended)

Forge Drops were Lunar Dust drawn among an epoch's burners under the v2 program. Epochs published since the upgrade carry no drop. Drops of epochs published before it can still be sealed and delivered within their epoch's 90-day window, under that epoch's published cap. A Forge Drop Artifact has origin "Forge Drop", its drawn floor, Forge Price 0, and is not eligible for the rebate.

## Orphans: never burn an Artifact in a wallet app

Burning an Artifact in a wallet app, outside Moon Forge, destroys the NFT but leaves its floor in the program: anyone can then send that floor to the base pot with `reclaim_orphan` and free the slot. The program accepts only proof that the asset is gone (burned, closed, or no longer a Core asset). Recycle through Moon Forge instead.

## On-chain attributes and how other projects can read them

Every Artifact minted since the upgrade carries a Core `Attributes` plugin with seven program facts: `Tier`, `Element` (thematic, tied to the tier), `Floor XNT`, `Forge Price XNT` (2 × the floor for a forged Artifact, 0 for Genesis and Forge Drops), `Origin` (Forged, Genesis Airdrop or Forge Drop), `Serial`, `Recyclable`. It also carries the TransferDelegate plugin the native market uses.

To check that an asset is a genuine Artifact: it belongs to the collection above, and its `ArtifactRecord` PDA (`["artifact", asset]` of the program) exists. The record holds the tier, serial, floor and origin and is the source of truth; the attributes are its copy. Other X1 projects may grant their own utility to holders by reading the asset owner and these facts; Moon Forge promises nothing about such uses.

## Metadata

Each Artifact's metadata lives at `<METADATA_BASE_URI><tier_slug>/<variant>.json` (variant = serial mod the tier's variant count), plus `collection.json`. Since the upgrade `METADATA_BASE_URI` is `https://turbo-gateway.com/MiZZ0Y4GM4YLtuYLPLfT8zGYJCyUQEKuBhWfm2eR6FU/`, an Arweave folder (pay-once storage with no account behind it) whose 13 files were checked for 7 days on two gateways before the build; `refresh_collection_uri` (anyone) can only point the collection at that compiled value. An earlier Arweave upload from October 2026 is not used. The GitHub Pages copy under `/nft/` stays online for the site. The JSON texts state program facts only.

Names and URIs are written on-chain at mint (`{Tier} #{serial+1}`), so the JSON describes the variant artwork and the attributes carry the per-asset facts.

The artwork and the branding images were made with an AI image tool from the project's own prompts and then edited; generator metadata was removed from the published files.

## Artifacts minted before the upgrade

No Artifact was forged or claimed before the upgrade (the census of 2026-12-16). Any Artifact minted before the upgrade would keep its floor and can be recycled at any time; it is not eligible for the rebate (its forge put nothing into the extra pot); it keeps the attributes it was minted with (the v2 texts `Burn Boost` and `Weekly Chips` describe rules that no longer apply; the program has no instruction to rewrite them); the first native listing adds the transfer-delegate plugin.

## What ended at the upgrade

- **Weekly chips:** none from any source; chips already on an account are inert.
- **Arena ticket:** Duels and Moon Wars do not require an Artifact.
- **Forge Drops:** no drop on new epochs (above).
- **Burn boost:** an oracle rule of the v2 reward rules; the v3 rules, from the epoch published on or after 2026-12-20, carry none, and no epoch under the v2 rules is planned after the upgrade.
- **Price rules:** Lunar Dust is no longer fixed, prices can fall below base down to the minimum, and the cap is 10× base instead of 100×.
