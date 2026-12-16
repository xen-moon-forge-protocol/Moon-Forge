# Architect compensation

*Status 2026-12-16, after the final program upgrade of 2026-12-16.*

The person who designed and built Moon Forge (the "architect") is paid **only** from optional activities, never from the burn path and never from either pot. The payee is the `architect` field of the program's config, today `HLuvdSgg4Y5xb3GdG2MpK973kE8q7viM1PuXDnNFqwxc` ([SECURITY.md, Role registry](SECURITY.md#role-registry)), shown live on the Transparency page.

| Source | Architect share | Who pays |
|---|---|---|
| Burn → claim → vesting → eject | **0** | — |
| The base pot and the extra pot (claims, rebates) | **0** | — |
| Donations, Be the House | **0** | — |
| House games (Coin Flip, High-Low, Void Rush) | 0.5% of each stake, one quarter of the 2% house edge built into the odds | the house edge |
| Jackpot, Duel, Moon Wars, Predictions | 0.5% of the pot, only when someone wins | the 2% rake (the other 1.5% goes to the reward pool) |
| Artifact forging | 5% of the forge price, again on every new forge after a recycle | the NFT buyer |
| Native Artifact market | 5% of every sale price | the buyer (the seller receives 93%; 2% goes to the base pot, which is not architect income) |
| Sales on other marketplaces | the collection's 5% Core royalty, locked to this payee, paid only where a marketplace honors it | the buyer |
| Recycling | 0 | — |

All of these are compile-time constants in [`programs/moon-forge/src/constants.rs`](programs/moon-forge/src/constants.rs), shown on the Transparency page with live totals (`stats.to_architect`). If paying a cut would leave the payee below the rent-exempt minimum, that cut goes to the reward pool instead. Burn Lottery tickets, which also paid 0.5%, are retired. Games of chance and player-versus-player stakes: you can lose the whole stake. Not for anyone under 18 and not where such games are prohibited.

**Powers.** The architect payee has no oracle, keeper, seat or vault power. Its program actions are: `set_architect`, to move its own payee address (the current and the new key both sign) or to renounce the share for good by naming the reward pool; `lock_collection_royalties`, used once at the upgrade; and `set_airdrop_root`, used once on 2026-10-12 and never again. The program upgrade authority is a different key since the upgrade (kept offline, never in GitHub) and is burned at the freeze ([IMMUTABILITY.md](IMMUTABILITY.md#when-the-upgrade-authority-will-be-burned)).

**Transfers to the payee address** are tips to the architect and buy nothing: no allocation, no priority, no airdrop. To support burners, use **Donate → Reward pool** instead: a donation goes to the reward pool, which pays burners plus small running costs (claim tips, the oracle's operating allowance, the house keeper's settle tip) to the keys that run the oracle and the keeper. The final upgrade was paid by the architect, not by supporters or any pool.
