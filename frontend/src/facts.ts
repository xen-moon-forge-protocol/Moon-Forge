/**
 * Moon Forge — machine-readable facts (single source for the discoverability surfaces).
 *
 * scripts/prerender.mjs bundles this file and generates, at build time:
 *   dist/<route>/index.html (static HTML for readers without JavaScript), dist/llms.txt, dist/llms-full.txt,
 *   dist/sitemap.xml and the per-route JSON-LD / canonical / social tags.
 *
 * RULES MARKER: everything below describes the rules LIVE since 2026-12-16 (program tag program-2026-11-25, the upgraded
 * program, rules 3; oracle v3, whose first epoch is epoch 2, published 2026-12-21, with the Legacy Pilot). Future items stay
 * dated: the freeze (earliest 2027-01-05, no later than 2027-01-15); KEEPER_OPEN_TS
 * (2026-12-16 00:00 UTC) came 16 hours before the upgrade. Values known only on the day of the upgrade (slot, transactions, the init_extra time, the
 * seat bond) are double-brace placeholders in the statusDates and notices texts, filled before the release is published. Numbers mirror
 * src/v3/constants.ts (itself checked against programs/moon-forge/src/constants.rs); a drift check compares the generated
 * files against this module (T15-15).
 *
 * Pure data: no React, no web3 imports (it must load in plain Node; src/v3/facts-s7.ts and src/v3/constants.ts are pure data too).
 * Wording: follow the forbidden-word list in docs/WORDING.md (the prerender lint enforces it, and scripts/wording-check.mjs once it is published).
 *
 * public/links.json (T9-30) is the single source for the official URLs, the "never" list and the "verify you are on
 * the real site" facts; src/content/interim.ts carries the dated pause flags. Both are imported here, and the
 * assertions at the end of this file refuse to build when the identity facts below and links.json disagree.
 */
import linksJson from '../public/links.json';
import { INTERIM } from './content/interim';
import { FORGE_SPLIT_PCT } from './v3/constants';
import { artifactRulesS7, gamesS7 } from './v3/facts-s7';

export { INTERIM, DATED, NEUTRAL } from './content/interim';

const officialUrl = (id: string): string => {
    const l = linksJson.official.find((o) => o.id === id);
    if (!l) throw new Error(`public/links.json: no official link "${id}"`);
    return l.url;
};
export const SITE_URL: string = linksJson.site;
export const GITHUB_URL: string = officialUrl('github');
export const X_URL: string = officialUrl('x');

export const rules = {
    /** Git tag of the program source that is deployed on X1 mainnet. */
    program: 'program-2026-11-25',
    /**
     * Oracle generation that seals the epochs described here. 'v3': no epoch is built under the v2 rules after the
     * publication of 2026-10-18 01:38 UTC, and every epoch text below says that the first v3 epoch is epoch 2, published 2026-12-21.
     */
    oracle: 'v3',
    /** First day these rules were live on X1. */
    validFrom: '2026-12-16',
    /** Date the texts below were last checked against the live program. */
    describedAsOf: '2026-12-16',
} as const;

export const identity = {
    name: 'Moon Forge',
    legalName: 'Moon Forge Protocol',
    /** Five chains only (Base, Optimism, Polygon, BSC, Avalanche): never "any XEN, any chain" (docs/WORDING.md, Chains). */
    tagline: 'Side-chain XEN → XNT on X1',
    description:
        'Burn XEN on Base, Optimism, Polygon, BSC or Avalanche through XEN’s own burn() and receive XNT on X1 from a public reward pool: '
        + 'one more path for XEN holders. Each chain’s XEN is valued at its own market; zero protocol fee on the burn path; every weekly '
        + 'epoch can be recomputed by anyone. Independent open-source project, no token.',
    programId: '57UE1U1t23ztg2noLp8pcpGW1B1Xw25rLH6ra9Mchea9',
    /** MoonForgePortal v2, the same address on every supported EVM chain. */
    portal: '0x7b00f314aB48D223bee567181CA89c65126Bf6E9',
    /** PDA ["collection"] of the program: the Metaplex Core collection "Moon Forge Artifacts". */
    collectionPda: '7Re1n5DsnvyJnDTiaaZZ1f9G9REPRwb2Br7SYVYCfpzK',
    rewardVaultPda: 'CScsBfpj63Mppem9Bmddmfi87bkcAfeLevdSauYMDsHR',
    /** The architect payee since set_architect at the upgrade (2026-12-16): receives the disclosed cuts; no upgrade power. */
    architectWallet: 'HLuvdSgg4Y5xb3GdG2MpK973kE8q7viM1PuXDnNFqwxc',
    /** The deploy key: upgrade authority and IDL authority until the freeze (kept offline, never in GitHub). */
    deployKey: 'DGeGqSjsdWK385DmFYmy2ZKpoebEur3ZQrSiVPn6Ah7X',
    /** Upgrade authority and architect payee until 2026-12-16; since the upgrade it holds no upgrade or IDL power and is not the payee. */
    previousArchitectWallet: '7PuG8ELKXzvZqVLawFnmjDJqq4KEyRhssKQEq7aQM6Qd',
    x1Rpc: 'https://rpc.mainnet.x1.xyz',
    x1Explorer: 'https://explorer.mainnet.x1.xyz',
    license: 'MIT',
    licenseUrl: `${GITHUB_URL}/blob/main/LICENSE`,
    languages: ['Rust', 'TypeScript', 'Solidity'],
} as const;

/** Official places. Nothing else is official; nobody from Moon Forge messages, e-mails or calls anyone first. */
export const officialLinks = {
    site: SITE_URL,
    github: GITHUB_URL,
    x: X_URL,
    whitepaperMd: `${GITHUB_URL}/blob/main/docs/WHITEPAPER.md`,
    securityMd: `${GITHUB_URL}/blob/main/SECURITY.md`,
    reviewMd: `${GITHUB_URL}/blob/main/docs/REVIEW-2026-10.md`,
    knownIssuesMd: `${GITHUB_URL}/blob/main/docs/KNOWN-ISSUES.md`,
    linksJson: `${SITE_URL}links.json`,
    programSource: `${GITHUB_URL}/tree/main/programs/moon-forge/src`,
    programConstants: `${GITHUB_URL}/blob/main/programs/moon-forge/src/constants.rs`,
    portalSource: `${GITHUB_URL}/blob/main/contracts/MoonForgePortal.sol`,
    oracleSource: `${GITHUB_URL}/tree/main/oracle`,
    agentKit: `${GITHUB_URL}/tree/main/agents/kit`,
    skillFile: 'https://raw.githubusercontent.com/xen-moon-forge-protocol/Moon-Forge/main/agents/moon-forge-arena/SKILL.md',
    agentCard: `${SITE_URL}agent-card.json`,
    llms: `${SITE_URL}llms.txt`,
    llmsFull: `${SITE_URL}llms-full.txt`,
    epochIndex: `${SITE_URL}epochs/index.json`,
    /** written by the prerender at every build from the published epoch files (src/lib/counter.ts) */
    counter: `${SITE_URL}counter.json`,
    /** the plain guide (burns, the pool, Artifacts, games, chains, control, checks, risks) */
    howItWorks: `${GITHUB_URL}/blob/main/docs/HOW-IT-WORKS.md`,
    /** the final upgrade's announcement and changelog (dated) */
    upgradeMd: `${GITHUB_URL}/blob/main/docs/UPGRADE-2026-11.md`,
    /** the hourly week-so-far feed (served with the site, rewritten every hour since the first window under the v3 rules) */
    weekFeed: `${SITE_URL}feed/week-so-far.json`,
    /** the agent kit's quote (quoteBurn) and the feed contract */
    kitBurn: `${GITHUB_URL}/blob/main/agents/kit/burn.mjs`,
    /** Moon Forge Bot: forkable community software for users (bots/moon-forge-bot) */
    botSource: `${GITHUB_URL}/tree/main/bots/moon-forge-bot`,
    /** the /bot/ page of the site */
    botPage: `${SITE_URL}bot/`,
    /** runbooks: oracle, keeper, community takeover, "Add a chain", what to do when something breaks */
    operatorsMd: `${GITHUB_URL}/blob/main/OPERATORS.md`,
    /** a separate instance (own program, portals and pool) */
    forkMd: `${GITHUB_URL}/blob/main/FORK.md`,
    /** what is fixed, what is not, and the freeze plan */
    immutabilityMd: `${GITHUB_URL}/blob/main/IMMUTABILITY.md`,
    /** portal addresses and start blocks per chain (read by the verifier, the oracle and the kit) */
    portalsJson: `${GITHUB_URL}/blob/main/deployments/portals.json`,
    /** how to rebuild the final binary and compare its hash (UPGRADE-2026-11.md §2) */
    buildHashMd: `${GITHUB_URL}/blob/main/docs/UPGRADE-2026-11.md#2-source-binary-and-how-to-check-the-hash`,
} as const;

export interface ChainFact {
    key: string;
    name: string;
    chainId: number;
    xenToken: string;
    /** false = no portal, and none is planned by this project. */
    live: boolean;
    explorer: string;
    /** gas coin of the chain (live chains only) */
    gas?: string;
    /** blocks the oracle waits before a burn counts (oracle/src/config.ts confirmations; live chains only) */
    finalityBlocks?: number;
}

/** Five live chains (owner decision 2026-10-20). Ethereum and PulseChain: no portal; left to the community. */
export const chains: readonly ChainFact[] = [
    { key: 'base', name: 'Base', chainId: 8453, xenToken: '0xffcbF84650cE02DaFE96926B37a0ac5E34932fa5', live: true, explorer: 'https://basescan.org', gas: 'ETH', finalityBlocks: 120 },
    { key: 'optimism', name: 'Optimism', chainId: 10, xenToken: '0xeB585163DEbB1E637c6D617de3bEF99347cd75c8', live: true, explorer: 'https://optimistic.etherscan.io', gas: 'ETH', finalityBlocks: 120 },
    { key: 'polygon', name: 'Polygon', chainId: 137, xenToken: '0x2AB0e9e4eE70FFf1fB9D67031E44F6410170d00e', live: true, explorer: 'https://polygonscan.com', gas: 'POL', finalityBlocks: 256 },
    { key: 'bsc', name: 'BNB Chain', chainId: 56, xenToken: '0x2AB0e9e4eE70FFf1fB9D67031E44F6410170d00e', live: true, explorer: 'https://bscscan.com', gas: 'BNB', finalityBlocks: 30 },
    { key: 'avalanche', name: 'Avalanche', chainId: 43114, xenToken: '0xC0C5AA69Dbe4d6DDdfBc89c0957686ec60F24389', live: true, explorer: 'https://snowtrace.io', gas: 'AVAX', finalityBlocks: 30 },
    { key: 'ethereum', name: 'Ethereum', chainId: 1, xenToken: '0x06450dEe7FD2Fb8E39061434BAbCFC05599a6Fb8', live: false, explorer: 'https://etherscan.io' },
    { key: 'pulsechain', name: 'PulseChain', chainId: 369, xenToken: '0x8a7FDcA264e87b6da72D000f22186B4403081A2a', live: false, explorer: 'https://scan.pulsechain.com' },
];

export const liveChains = chains.filter((c) => c.live);
export const liveChainNames = liveChains.map((c) => c.name);

/**
 * Epoch and payout rules: the bounds enforced by the upgraded program (live since 2026-12-16) and the v3 oracle rules
 * (docs/HOW-IT-WORKS.md section 3, docs/spec/REWARDS-V3.md), whose first epoch is epoch 2, published 2026-12-21.
 * budgetPctOfFreePool is the program's bound (unchanged by the upgrade); weeklyCapacityPct is the v3 oracle policy.
 */
export const epochRules = {
    cadence: 'weekly, scheduled Sunday 00:00 UTC and often later; a week without burns pays nothing',
    minIntervalDays: 6,
    budgetPctOfFreePool: 10,
    weeklyCapacityPct: 8,
    rateCapK: 1.25,
    claimWindowDays: 90,
    claimHoldHours: 48,
    scoring:
        'Under the v3 rules (since epoch 2, published 2026-12-21) each burn is counted on its own chain in its own hour: counted = spot × L² / ((L + S) × (L + S + V)), '
        + 'where spot = XEN amount × that chain’s XEN price in the burn’s hour, L = the chain’s XEN-side liquidity for the week, S = the chain’s memory of earlier burns '
        + '(halved every 14 days) and V = everything burned on that chain in that hour. A small burn counts at almost its market value and a huge one at much less. '
        + 'Splitting a burn across wallets gains nothing: burns on the same chain in the same hour share that hour’s value at the same rate. An Artifact changes nothing in this calculation.',
    budgetLine: 'Weekly capacity (v3 rules): at most 8% of the free reward pool measured right after the previous publication, never more than seven times 2% of the XNT reserve of the XDEX WXNT/USDC.X pool, '
        + 'opened in seven daily slices, first come, first served; what does not fit is paid only from the week’s leftover (Launchpad part only), which is not promised. '
        + 'The program bound: budget = min(10% of the FREE reward pool, total_score × rate_cap), the oracle’s allowance included, computed on-chain.',
    dustRule: 'A vesting burn whose whole entitlement, or whose covered piece, is below 0.02 XNT is paid as Launchpad. A claim under 0.2 XNT carries no keeper tip; the project’s keeper still claims every payout for its burner, and anyone can claim their own.',
    priceClamp: 'The XEN price of a burn is the lowest of the chain’s 24-hour median, its last hourly close and 1.25× its reference price; the XNT price of that hour is the highest of its two readings and the published floor (v3 rules).',
} as const;

export interface TierFact { id: number; name: string; multiplier: number; vestingDays: number; penaltyPct: number }

export const tiers: readonly TierFact[] = [
    { id: 0, name: 'Launchpad', multiplier: 1, vestingDays: 0, penaltyPct: 0 },
    { id: 1, name: 'Orbit', multiplier: 2, vestingDays: 45, penaltyPct: 60 },
    { id: 2, name: 'Moon Landing', multiplier: 3, vestingDays: 180, penaltyPct: 75 },
];

/**
 * Every fee and split (compile-time constants of the upgraded program, src/v3/constants.ts). Retired v2 items are kept as
 * fields with the value 0 (rakeToDrawPct: no lottery share; dropKeeperTipXnt: no Forge Drops) and are not printed.
 */
export const fees = {
    burnPathPct: 0,
    houseEdgePct: 2,
    edgeToPoolPct: 1,
    edgeToArchitectPct: 0.5,
    edgeToBankrollPct: 0.5,
    /** the registered house keeper's settle tip, out of the 1% pool share, at most this much per settled bet */
    keeperSettleTipMaxXnt: 0.0005,
    p2pRakePct: 2,
    rakeToPoolPct: 1.5,
    rakeToArchitectPct: 0.5,
    rakeToDrawPct: 0,
    /** royalty to the architect payee on every native-market sale (and declared on the collection for other marketplaces) */
    secondaryRoyaltyPct: 5,
    /** share of every native-market sale that goes to the reward pool */
    marketPoolPct: 2,
    keeperTipXnt: 0.002,
    keeperTipMinClaimXnt: 0.2,
    dropKeeperTipXnt: 0,
    maxExposurePct: 0.25,
    maxTotalExposurePct: 5,
    maxDailyLossPct: 3,
    maxWeeklyLossPct: 15,
    houseWithdrawHours: 24,
    /** after the 24-hour wait, the withdrawal must be made within this window or requested again */
    houseWithdrawWindowHours: 24,
} as const;

/**
 * Artifact (Metaplex Core NFT) tiers of the upgraded program. Artifacts give no burn boost and no weekly chips since
 * 2026-12-16: boostPct and weeklyChips are kept as fields with the value 0 and are not printed.
 */
export interface ArtifactFact { tier: number; name: string; element: string; supply: number; basePriceXnt: number; boostPct: number; weeklyChips: number; minPriceXnt: number; maxPriceXnt: number }

export const artifacts: readonly ArtifactFact[] = [
    { tier: 0, name: 'Lunar Dust', element: 'Lunar', supply: 600, basePriceXnt: 10, boostPct: 0, weeklyChips: 0, minPriceXnt: 3, maxPriceXnt: 100 },
    { tier: 1, name: 'Cosmic Shard', element: 'Cosmic', supply: 300, basePriceXnt: 25, boostPct: 0, weeklyChips: 0, minPriceXnt: 12.5, maxPriceXnt: 250 },
    { tier: 2, name: 'Solar Core', element: 'Solar', supply: 90, basePriceXnt: 60, boostPct: 0, weeklyChips: 0, minPriceXnt: 30, maxPriceXnt: 600 },
    { tier: 3, name: 'Void Anomaly', element: 'Void', supply: 10, basePriceXnt: 200, boostPct: 0, weeklyChips: 0, minPriceXnt: 100, maxPriceXnt: 2000 },
];

/** Split of the forge price actually paid (upgraded program; src/v3/constants.ts FORGE_SPLIT_PCT). poolPct = the base pot (the reward pool). */
export const forgeSplit = {
    floorPct: FORGE_SPLIT_PCT.floorPct,
    poolPct: FORGE_SPLIT_PCT.basePotPct,
    extraPotPct: FORGE_SPLIT_PCT.extraPotPct,
    lotteryPct: FORGE_SPLIT_PCT.lotteryPct,
    architectPct: FORGE_SPLIT_PCT.architectPct,
} as const;

/** The Genesis claim deadline of the upgraded program. */
const GENESIS_DEADLINE = 'Claims close on 31 March 2027 (00:00 UTC on 1 April 2027).';

/** The launch of Artifact prices (fixed in the build commit; src/v3/constants.ts PRICE_LAUNCH_TS = 2026-12-02 00:00 UTC). */
const PRICE_LAUNCH =
    'A never-forged tier is priced from 2026-12-02 00:00 UTC, 14 days before the upgrade: with no forge before it, at the upgrade Lunar Dust asked about 7.58 XNT (base 10), then about 2% less per full day without a forge; '
    + 'Cosmic Shard asked about 20.57 XNT (base 25), Solar Core about 54.42 XNT (base 60) and Void Anomaly about 190.48 XNT (base 200); each falls one step per full period without a forge. A forge raises the price at once.';

export const artifactRules = {
    split: artifactRulesS7.split,
    pricing: `${artifactRulesS7.pricing} ${PRICE_LAUNCH}`,
    floors: artifactRulesS7.floors,
    /** No boost since the upgrade: the key keeps its name; the text says what an Artifact gives instead. */
    boost: `${artifactRulesS7.noTicket} ${artifactRulesS7.extraPot}`,
    extraPot: artifactRulesS7.extraPot,
    trading: `${artifactRulesS7.trading} ${artifactRulesS7.marketLimits}`,
    walletBurn: artifactRulesS7.walletBurn,
    genesis: `Genesis airdrop: up to 120 Lunar Dust with no floor for the 444 X1 validator withdraw authorities published on-chain on 2026-10-12 (one time, final). ${GENESIS_DEADLINE} ${artifactRulesS7.genesis}`,
} as const;

export interface GameFact { name: string; kind: 'house' | 'p2p' | 'lottery' | 'house-backing'; summary: string; status: string }

/** House games and the Jackpot since the upgrade: the live-keeper gate (gamesS7; src/v3/keeper.ts). */
const HOUSE_STATUS = 'in the upgraded program, drawn on the house keeper’s hash chain; shown on this site only while the chain shows a live house keeper. No keeper was armed at the upgrade (2026-12-16), so it is hidden, and without a keeper seat the program takes no house bet. From 2026-12-16 00:00 UTC anyone may create the never-created keeper seat with a bond of at least 20 XNT; this may never happen. Bets placed before the upgrade keep their exits';

export const games: readonly GameFact[] = [
    { name: 'Coin Flip', kind: 'house', summary: 'Pays 1.96×. Fixed 2% house edge: negative expected value.', status: HOUSE_STATUS },
    { name: 'High-Low', kind: 'house', summary: '1–95% chance, pays 0.98 / chance. Fixed 2% house edge.', status: HOUSE_STATUS },
    { name: 'Void Rush', kind: 'house', summary: '1.05×–100× targets; the chance is 98% / target rounded down to 0.01%, so most targets pay back slightly under 98% (the worst 97.01%). A house edge of 2% or a little more.', status: HOUSE_STATUS },
    { name: 'Jackpot', kind: 'p2p', summary: 'The winner is drawn on the house keeper’s hash chain in proportion to what each entered; the pot is at most 20 XNT a round; a single-player round is fully refunded; 2% rake only when someone wins.', status: 'shown on this site only while the chain shows a live house keeper; no keeper was armed at the upgrade (2026-12-16), so it is hidden; without a keeper seat a round that ends refunds every entry, and refunds and rounds already entered stay available' },
    { name: 'Artifact Duel', kind: 'p2p', summary: 'Sealed choices: both players lock a hidden element (same or opposite element = draw with a full refund); the joiner opens it within 10 minutes and the creator reveals within about an hour; equal stakes of at least 0.1 XNT; 2% rake only when someone wins. No Artifact and no keeper needed.', status: 'live on this site since the final upgrade (2026-12-16)' },
    { name: 'Moon Wars', kind: 'p2p', summary: 'Player-vs-player card matches, perfect information, every move checked by the program. Real-XNT matches start sealed (each player locks half of the seed before seeing the other half) and run under a chess clock (30 free seconds per turn plus a 300-second bank); 2% rake only when someone wins. No Artifact and no keeper needed.', status: 'live on this site since the final upgrade (2026-12-16); the free practice uses the same rules' },
    { name: 'Burn Lottery', kind: 'lottery', summary: 'A round lasted 7 days from its first entry; the winner gets 50% of the vault; an unsettled round pays its prize to the burners’ pool.', status: 'no new entries since the final upgrade (2026-12-16); a round open at the upgrade still closes, draws and pays under its own rules' },
    { name: 'Be the House', kind: 'house-backing', summary: 'Deposit at least 1 XNT into the game bankroll and share its result; 0.5% of every house stake stays in it and it pays the winners. Withdraw by request: wait 24 h, then withdraw within the next 24 h. You can lose part of your deposit; nothing is promised.', status: 'live; while no house keeper is live, a deposit sees no new house bets, and you can withdraw it at any time' },
    { name: 'Predictions', kind: 'p2p', summary: 'XNT up/down rounds settled by on-chain price reads.', status: 'in the program, not offered by this site or the agent kit: only the exits of rounds entered before remain (lock, settle, claim, refund); the program still accepts entries sent to it directly and takes the same 2% rake when someone wins (1.5% reward pool, 0.5% architect)' },
];

export const gameRules = {
    randomness: `House bets and the Jackpot are drawn from the house keeper’s hash chain (values the keeper committed to before the bet) mixed with the hash of a later block: neither the player, nor the keeper, nor the block producer alone knows the result when the stake is locked. A keeper that colludes with (or is) that block’s producer can influence a result, bounded by the limits and borne by the bankroll. ${gamesS7.duel} ${gamesS7.wars}`,
    settlement: 'A house bet nobody anchored within about 3 minutes is refunded in full; an anchored bet the keeper does not reveal within about one day is paid to the player as a win from the keeper’s bond; a Jackpot round the keeper does not draw in time is refunded and the keeper’s bond can be penalized. Without a keeper seat the program takes no house bet, and a Jackpot round that ends refunds every entry. Bets placed before the upgrade settle under their own rules.',
    circuitBreaker: gamesS7.limits,
    sessionKeys: 'Session keys (bots) play house games only and can never withdraw; the Jackpot, Duels and Moon Wars are entered by the wallet owner only.',
    expectedLoss: 'Expected loss (18+, where legal): house games lose on average 2 to 3 XNT per 100 XNT staked, depending on the game and the target (Coin Flip and High-Low give back 98 per 100 on average, most Void Rush targets a little less, the worst 97.01). Short-run luck is real: after 100 one-XNT coin flips the expected result is −2 XNT with a typical swing of about ±9.8 XNT. Duel with random choices: about −1% of the stake on average (half are draws, refunded). Jackpot: −2% of what you entered. Moon Wars is a game of skill between two players, minus 2% of decided pots and move fees. Network fees matter on small stakes. No strategy, setting or bot changes the house edge.',
} as const;

/**
 * The build of the final upgrade (S2, published 2026-11-20 with its tag; deployed 2026-12-16; docs/UPGRADE-2026-11.md
 * section 2, SECURITY.md, README). The same sha256 and length as oracle/src/x1-v3.ts UPGRADED_ELF.
 */
export const finalUpgradeBuild = {
    tag: 'program-2026-11-25',
    published: '2026-11-20',
    bytes: 1_402_408,
    sha256: '4be7e34db410c416a3f97f97896e331c6eabf9ed2ccbbc195fc61fbcce6199b5',
    executableHash: '802f5769158e5f5198c77abdc66ef45bf7ec7ac40c746575013026852cf61800',
    toolchain: 'Agave solana-cli / cargo-build-sbf 3.1.11 on Linux (or WSL), in a path without non-ASCII characters',
    rebuild: 'git checkout program-2026-11-25 && SOURCE_DATE_EPOCH=0 cargo build-sbf --manifest-path programs/moon-forge/Cargo.toml && sha256sum target/deploy/moon_forge.so && solana-verify get-executable-hash target/deploy/moon_forge.so',
    afterDeploy: 'solana-verify get-program-hash -u https://rpc.mainnet.x1.xyz 57UE1U1t23ztg2noLp8pcpGW1B1Xw25rLH6ra9Mchea9',
} as const;
export const finalUpgradeBuildLine = `Deployed 2026-12-16: the build commit of the final upgrade, tagged ${finalUpgradeBuild.tag} and published ${finalUpgradeBuild.published}; its binary target/deploy/moon_forge.so is ${finalUpgradeBuild.bytes.toLocaleString('en-US')} bytes, sha256 ${finalUpgradeBuild.sha256}, executable hash ${finalUpgradeBuild.executableHash}. Rebuild it with ${finalUpgradeBuild.toolchain}: ${finalUpgradeBuild.rebuild}. On the live program, ${finalUpgradeBuild.afterDeploy} must print the same executable hash.`;

/**
 * The boundary notice (announced 2026-11-20; src/v3/facts-v3.ts V3_BOUNDARY, oracle/src/flow-v3.ts V2_BOUNDARY_TS_DEFAULT,
 * src/v3/detect.ts boundaryHold, src/v3/ui/QuotePanel.tsx UPGRADE_PENDING): the same text in the dated notices, llms.txt,
 * llms-full.txt and the agent cards.
 */
/**
 * The notice of 2026-12-10 (docs/UPGRADE-2026-11.md "Schedule change (2026-12-10)"): the window of 2026-12-09 was not used.
 * History: kept as an export, no longer listed in `notices` since the upgrade went live on 2026-12-16 (statusDates keeps one
 * past-tense line about it).
 */
export const notUsedNotice = 'Final upgrade window not used (notice of 2026-12-10): the upgrade window of Wednesday 2026-12-09 was not used; nothing was signed or sent. The chain is exactly as after 2026-12-02: the program code (still v2), the IDL, both authorities (still the deploy wallet 7PuG8ELKXzvZqVLawFnmjDJqq4KEyRhssKQEq7aQM6Qd) and every account are unchanged; the program data length stays 1,402,408 bytes and the ProgramData last deploy slot 97,511,331 (the extension of 2026-12-02, not a deploy). Under the published rule the upgrade moves to Wednesday 2026-12-16, 16:00–20:00 UTC (the deploy step starts no later than 19:15 UTC), and every later date moves by one week: the first weekly epoch under the v3 reward rules to Sunday 2026-12-20 and the earliest freeze to 2026-12-30 (no later than 2026-12-31, unchanged). There is no new build: the build commit (tag program-2026-11-25) and its hashes stay valid. The paced buffer write was rehearsed on mainnet on 2026-12-07, on throwaway buffers that were then closed, and stays well inside the public RPC rate limit. Burns made after the last publication under the current rules (2026-10-18 01:38 UTC) keep their place and their own time and wait for the first v3 epoch; the oracle publishes no epoch under the current rules meanwhile, so Sunday 2026-12-13 publishes nothing. Until the deploy lands, the agent kit still reads the program as "unknown" and, by design, refuses every transaction; the site is not affected. Two dates compiled into the build do not move. The price of a never-forged Artifact tier counts from 2026-12-02 00:00 UTC, now 14 days before the upgrade, so a tier with no forge before the window asks less than its base price there (Lunar Dust about 7.58 XNT instead of 10, Cosmic Shard about 20.57 instead of 25, Solar Core about 54.42 instead of 60, Void Anomaly about 190.48 instead of 200). The dated opening of the house-keeper seat, 2026-12-16 00:00 UTC, now comes 16 hours before the window: from the moment the upgraded program is live, anyone may create a house-keeper seat that was never created, with its own chain and a bond of at least 20 XNT, not only the key compiled into the build. The project arms no keeper at the upgrade, and the site shows house games and the Jackpot only while the chain shows a live keeper.';

/**
 * The notice of 2026-12-02 (docs/UPGRADE-2026-11.md "Schedule change (2026-12-02)"): the window of 2026-12-02 was used but not
 * completed. History: kept as an export, no longer listed in `notices` since the upgrade went live on 2026-12-16 (statusDates
 * keeps one past-tense line about it).
 */
export const notCompletedNotice = 'Final upgrade window not completed (notice of 2026-12-02): the upgrade window of Wednesday 2026-12-02 was used but not completed. The first step landed: the program data account was extended by 410,240 bytes (its data length is now 1,402,408 bytes; about 2.855 XNT of rent paid by the deploy wallet, permanent and harmless: an extension does not change the code). On X1 the extension also moved the ProgramData last deploy slot from 85,429,880 to 97,511,331; that is the extension, not a deploy. The second step, writing the new binary into a buffer account, did not finish: the public X1 RPC endpoint rate-limited most of the write transactions (HTTP 429). At 19:15 UTC, the cutoff for starting the deploy step so that S6 and S7 end inside the window, the buffer was incomplete, so the deploy was not attempted; the buffer was closed and its rent returned to the deploy wallet. The program code, the IDL, both authorities (still the deploy wallet 7PuG8ELKXzvZqVLawFnmjDJqq4KEyRhssKQEq7aQM6Qd) and every account are unchanged: the live binary is still v2. Until the deploy lands, the agent kit reads the program as "unknown" (the extension moved the slot it checks) and, by design, refuses every transaction; the site is not affected. Under the published rule the upgrade moves to Wednesday 2026-12-09, 16:00–20:00 UTC, and every later date moves by one week: the first weekly epoch under the v3 reward rules to Sunday 2026-12-13 and the earliest freeze to 2026-12-23 (no later than 2026-12-31, unchanged). There is no new build: the build commit (tag program-2026-11-25) and its hashes stay valid; the buffer write will be paced to stay within the public RPC rate limit. Burns made after the last publication under the current rules (2026-10-18 01:38 UTC) keep their place and their own time and wait for the first v3 epoch; the oracle publishes no epoch under the current rules meanwhile, so Sunday 2026-12-06 publishes nothing. Two dates compiled into the build do not move: the price of a never-forged Artifact tier counts from 2026-12-02 00:00 UTC, now 7 days before the upgrade, so a tier with no forge before the window asks less than its base price there (Lunar Dust about 8.71 XNT instead of 10, Cosmic Shard about 22.68 instead of 25, Solar Core about 57.14 instead of 60; Void Anomaly keeps its base 200 XNT until 2026-12-16 00:00 UTC), and from 2026-12-16 00:00 UTC, 7 days after the upgrade, anyone may create a house-keeper seat that was never created, with a bond of at least 20 XNT.';

/**
 * The postponement notice of 2026-11-26 (docs/UPGRADE-2026-11.md "Schedule change (2026-11-26)"). History: kept as an export,
 * no longer listed in `notices` since the upgrade went live on 2026-12-16 (statusDates keeps one past-tense line about it).
 */
export const postponementNotice = 'Final upgrade postponed (notice of 2026-11-26): the upgrade window of Wednesday 2026-11-25 was not used. Nothing was signed or sent, and the program, its authorities and its IDL are unchanged. The reason: one check required before the deploy, a last read of the project mailbox for review findings, could not be completed in time. Under the published rule the upgrade moves to Wednesday 2026-12-02, 16:00–20:00 UTC, and every later date moves by one week: the first weekly epoch under the v3 reward rules to Sunday 2026-12-06 and the earliest freeze to 2026-12-16 (no later than 2026-12-31, unchanged). The build commit (tag program-2026-11-25) and its hashes stay valid, because the program source does not change. Burns made after the last publication under the current rules (2026-10-18 01:38 UTC) keep their place and their own time and wait for the first v3 epoch; the oracle publishes no epoch under the current rules meanwhile, so Sunday 2026-11-29 publishes nothing. Two dates compiled into the build do not move: the price of a never-forged Artifact tier counts from 2026-12-02 00:00 UTC (Lunar Dust forges at its base price of 10 XNT until 2026-12-03 00:00 UTC, then its price falls about 2% a day while nobody forges), and from 2026-12-16 00:00 UTC anyone may create a house-keeper seat that was never created, with a bond of at least 20 XNT.';

export const boundaryNotice = 'Rules boundary (announced 2026-11-20; transaction named 2026-11-23): the last epoch under the v2 reward rules is the publication of 2026-10-18 01:38 UTC, X1 transaction 4XyLDEHiP4upPW7SEiMCDQrNrRjHGAiPjw6cKv7wN4we9uFGrByEmXtDGto5edJniVT16rQ8SprwXQRVNVCWSDrY; the oracle has built no epoch under the v2 rules since Monday 2026-11-23 06:00 UTC, and Sundays 2026-11-22 and 2026-11-29 published nothing. A burn made after that transaction is never paid under the v2 rules: it keeps its own time and is paid under the v3 rules by the first epoch built under them (epoch 2, published 2026-12-21). The Forge page of this site offered no new burns from 00:00 UTC on 2026-11-22; it offers them again, with a quote, now that the upgraded program (live since 2026-12-16) and its hourly week-so-far file are live. The v3 rules are published in full (POLICY-CHANGES.md and docs/spec/REWARDS-V3.md in the repository).';

/** Dated notices: facts that are true today but expected to change, or recent changes; they are removed or rewritten once no longer true. */
export interface NoticeFact { date: string; id: string; text: string }

export const notices: readonly NoticeFact[] = [
    {
        date: '2026-12-21', id: 'first-v3-epoch',
        text: 'The first weekly epoch under the v3 reward rules is published: epoch 2, on 2026-12-21 at 13:20 UTC, X1 transaction 4W8KmM5hheGRDnqLcLqWkg1UNJYa3WzLrLDzS7Kjj7AUcdMHTpkLVTdiqvgTTiy36DyESpw84iu7XDLxcLqWZhwU. It was planned for Sunday 2026-12-20; the oracle’s anomaly gate held it 24 hours. It covers the burns made since 2026-10-18 01:38 UTC, and its rules block carries the pinned Legacy Pilot list (sha256 2aea1f8243fe5fbd207483180dca6306b7e9d88bd6b8bda715cadcaa21fae047), so the Legacy Pilot applies from epoch 2. The hourly week-so-far feed is written every hour since the first window under the v3 rules (a run can be late). Weekly epochs continue, scheduled Sunday 00:00 UTC and often later (next: 2026-12-27, then 2027-01-03). No payout is promised.',
    },
    {
        date: '2026-12-16', id: 'upgrade-live',
        text: `The final program upgrade is live: the build commit tagged ${finalUpgradeBuild.tag} (published ${finalUpgradeBuild.published}) was deployed on Wednesday 2026-12-16 at slot 100797580, transaction 2eyNvxorCMAtoc52YhcDk95b1Exbh3L2V5fdDybszSziGevxmZgiqbWZdfBNcgMYmGf6txAC272FdouErMZ2moAM. The follow-up steps ran the same day: the collection metadata address was refreshed (refresh_collection_uri), the architect payee was set to ${identity.architectWallet} (set_architect), the collection’s 5% royalty was locked (lock_collection_royalties), the oracle seat was created and bonded with 1 XNT (init_seat), and the extra pot was created at 2026-12-16 16:09:02 UTC, transaction 2CaJVihCYzKXGNEsQdcq12B87zhVcd1Bc9wqyFJ8mncFbkBx84Rw45rvewDmnrBHWYMErrDTvdQftMUbJn4P9B2f (init_extra): forging, recycling and orphan reclaims are accepted from that moment. The upgrade and IDL authority is the deploy key ${identity.deployKey} until the freeze. No house keeper is armed, so house games and the Jackpot are hidden on this site. The first weekly epoch under the v3 reward rules (epoch 2, published 2026-12-21; notice first-v3-epoch) covers the burns made since 2026-10-18 01:38 UTC; the freeze (the upgrade key is burned) is planned for 2027-01-05 at the earliest and 2027-01-15 at the latest, on the published freeze conditions. Changelog: docs/UPGRADE-2026-11.md.`,
    },
    { date: '2026-11-23', id: 'rules-boundary', text: boundaryNotice },
    {
        date: '2026-12-16', id: 'house-keeper',
        text: 'House games and the Jackpot (18+ and only where legal): this site reads the house keeper seat from X1 on every visit and shows them only while it is live: armed, bonded with at least 20 XNT, active within 28 days, no bond withdrawal announced, at most 32 draws waiting, and its service levels kept on the bets pending now. No keeper was armed at the upgrade, so they are hidden; without a keeper seat the program takes no house bet, and a Jackpot round that ends refunds every entry. From 2026-12-16 00:00 UTC anyone may create the never-created keeper seat with a bond of at least 20 XNT, at the risk of that bond; this may never happen. Bets and rounds from before the upgrade keep their exits on the Games page.',
    },
    { date: '2026-12-16', id: 'burn-lottery', text: gamesS7.lottery },
    {
        date: '2026-12-16', id: 'forge-drops',
        text: 'Forge Drops are retired: the upgraded program draws no new drop. Lunar Dust won in an earlier drop keeps its floor (the drop value), and a drop already won stays claimable for its 90-day window.',
    },
    {
        date: '2026-10-22', id: 'predictions-off',
        text: `${gamesS7.predictions} (18+, where legal.)`,
    },
    {
        // T3-23: the one Genesis-specific notice; "no chips, no ticket" is scoped to Genesis Lunar Dust only.
        date: '2026-12-16', id: 'genesis',
        text: `Genesis Lunar Dust: ${GENESIS_DEADLINE} The only official Genesis claim page is this site’s Artifacts page (/artifacts/). A Genesis Lunar Dust is a collectible with a cosmetic badge: no floor, no rebate, no burn boost, no chips, no ticket, and it is not needed to play any game; recycling it gives back only the record’s rent. Moon Forge never messages anyone about Genesis.`,
    },
    {
        date: '2026-12-16', id: 'freeze-planned',
        text: `The program can still be upgraded until the freeze: the upgrade and IDL authority is the deploy key ${identity.deployKey}; the wallet ${identity.previousArchitectWallet} holds no upgrade or IDL power since 2026-12-16 and is no longer the architect payee. The upgrade key is to be burned on the published freeze conditions, at the earliest 2027-01-05 and no later than 2027-01-15; the Start page reads the live value from X1.`,
    },
];

/**
 * Other projects (docs/WORDING.md §3 "Other projects", owner rule 2026-11-02): one neutral sentence to prevent confusion,
 * never a comparison, a ranking or a description of another project's scope, chains, dates or past.
 */
export const disambiguation: readonly string[] = [
    'Moon Forge is independent and open source. It is separate from X1 Labs, the XEN team and every other XEN or X1 project; each project has its own rules, and none speaks for the others. Moon Forge is not the "Moon Party". Moon Forge and X1 Forge are separate projects with similar names.',
    'Moon Forge is not run by the XEN team, X1 Labs or the X1 team. It is an independent, open-source project run by one anonymous builder who receives only the disclosed cuts.',
    'Moon Forge has no token, no token airdrop, no presale and no team allocation. The only airdrop is the Genesis airdrop: up to 120 Lunar Dust NFTs with no floor for the X1 validator withdraw authorities published on 2026-10-12, claimed only on this site’s /artifacts/ page. Any "Moon Forge" token, presale, whitelist or other airdrop claim page is not ours.',
];

/** The position (docs/WORDING.md §3 "Other projects"): one more path, alongside the others. */
export const position =
    'Everyone around XEN and X1 wants the same thing: a real use for XEN. Not everyone takes the same path. Moon Forge is one more way, alongside the others: '
    + 'it works with XEN on Base, Optimism, Polygon, BSC and Avalanche, burn by burn, under one public rule. '
    + 'Holders can use several ways with different parts of their XEN (each XEN can be burned only once).';

/**
 * The real scale (owner request 2026-11-02): read on X1 on 2026-11-02, reward pool 6,475,019,443 lamports. The v3 rules pay at most
 * 8% of the free pool a week (the program bound stays 10%). Shown first wherever a payout could be quoted; the live number is on the Start page.
 */
export const SCALE_DATE = '2026-11-02';
const SCALE_SHORT = 'The pool is small: on 2026-11-02 it held about 6.5 XNT, so one week can pay at most about 0.5 XNT to all burners together. No payout is promised.';
const SCALE_WEEK = 'on 2026-11-02 the reward pool held about 6.5 XNT, so one week can pay at most about 0.5 XNT to all burners together under the v3 rules (8% of the free pool).';
export const scale =
    'Real scale (2026-11-02): the reward pool held about 6.5 XNT, so one week can pay at most about 0.5 XNT to all burners together under the v3 rules (8% of the free pool), '
    + 'however much is burned. No payout is promised. Every worked example in these texts is illustrative and assumes a pool '
    + 'hundreds of times larger. The live figure is on the Start page ("Most this epoch can pay, to everyone together") and the Transparency page.';

export const oldBurns =
    'Fresh burns only: only burns made through the Moon Forge portals (from each chain’s start block) are paid, and each one is recorded in XEN’s own burn ledger '
    + '(userBurns, on the burning address) on its chain. Burns made before the portals existed, or anywhere else, are not counted and cannot be claimed here. '
    + 'Moon Forge never asks anyone to link a wallet, sign a message or pay anything to "claim old burns": that is a scam.';

/** Games and age (docs/WORDING.md §3 "Games"; the site's play notice). */
export const ageNotice =
    'Games are for adults only: 18 or older (or the legal age for games of chance where you live), and only where such games are legal. You can lose the whole stake; '
    + 'house games have a fixed 2% edge, so players as a group lose. The site’s age and jurisdiction check is self-attested and stored only in the browser.';

/**
 * Legacy Pilot (oracle/src/legacy.ts; disclosure in docs/HOW-IT-WORKS.md §6). Dated: armed by the snapshot's sha256, pinned in
 * the oracle (LEGACY_SNAPSHOT_SHA256) on 2026-11-23, before the first v3 epoch (epoch 2, published 2026-12-21) was built; it
 * applies from that epoch.
 */
export const legacyPilot =
    'Legacy Pilot (dated; applies since the first epoch under the v3 rules, epoch 2, published 2026-12-21): a one-time recognition for EVM addresses that burned XEN before 2026-11-01 00:00 UTC on Ethereum, Base, Optimism, Polygon, BSC or Avalanche '
    + '(recorded by XEN’s own contract as a transfer to the zero address). Its public address list (deployments/legacy-burners.json, 77,653 addresses) was published on 2026-11-23 and its sha256 '
    + '(2aea1f8243fe5fbd207483180dca6306b7e9d88bd6b8bda715cadcaa21fae047) pinned in the oracle before it, so the rule is part of the rules block of that first epoch; nothing applies before it. (1) The first new burn of a '
    + 'listed address through a Moon Forge portal (from the same EVM address, on one of the five chains), paid under the rule (burns paid under the v2 rules do not count), receives up to 50% more than the normal rules pay it, '
    + 'as Launchpad XNT, once per address; the top-ups come only from the week’s capacity left after every normal payout (together at most 25% of that leftover each week, none in '
    + 'a week the pool falls short; when that is short, earlier burns are served first). (2) An X1 wallet named in a burn of a '
    + 'listed address: the first new Artifact (forged after the final upgrade of 2026-12-16, in the week of such a burn or later) that it holds at a weekly snapshot receives 20% of its '
    + 'forge price from the extra pot, only from what that pot’s weekly release leaves after the normal holder rebates, paid over later weeks when one week is not enough; '
    + 'once per wallet and once per address. Disclosure across weeks: nobody receives less in the week a top-up is paid, but that leftover would otherwise stay in the pool, so the pool '
    + 'grows a little more slowly and some later weeks can have a slightly lower capacity; in the project’s 104-week simulation the rule paid 140.75 XNT (4.75 XNT of burn top-ups, about 136 XNT of Artifact rebates) '
    + 'and later burners received 4.27 XNT less in total. Old burns themselves are still not paid, nothing has to be claimed, signed or paid for it, and no payout is promised.';

/** The date the AI-facing status texts below were last checked (owner request 2026-11-14, after a chat bot quoted a 12-day-old state). */
export const STATUS_AS_OF = '2027-01-01';

/**
 * The answer an AI reader most often needs (a chat bot's answers, 2026-11-13): "I hold or burned XEN on a side chain: what now?".
 * Shown first in llms.txt and llms-full.txt. Neutral to every other project (docs/WORDING.md §3).
 */
export const sideChainAnswer: readonly string[] = [
    `New burns: liquid XEN on Base, Optimism, Polygon, BSC (BNB Chain) or Avalanche, burned through the Moon Forge portal ${identity.portal} on The Forge (${SITE_URL}forge/), is valued in the next weekly epoch and can receive XNT on X1. Zero protocol fee on this path: the only cost is gas.`,
    `It is paid from a small public reward pool: on ${SCALE_DATE} it held about 6.5 XNT, so one week can pay at most about 0.5 XNT to all burners together. The live balance is on the Start page (${SITE_URL}start/) and the Transparency page (reward pool account ${identity.rewardVaultPda} on X1). No payout is promised: what a week pays depends on the pool and on what others burn.`,
    'Old burns (made before the portals existed, or anywhere else) pay nothing by themselves. A one-time Legacy Pilot for addresses that burned XEN before 2026-11-01 00:00 UTC applies since the first epoch under the v3 rules (epoch 2, published 2026-12-21; its address list is published and pinned); it adds only to a new burn or a new Artifact, paid only from what normal payouts leave unused (see "Legacy Pilot" below).',
    'Staked XEN, XEN still unclaimed inside a XENFT or a mint, XEN on an exchange, and wrapped or bridged XEN do not count until they are liquid XEN in your own wallet on one of the five chains. A XENFT itself is not burned here.',
    'Ethereum XEN already has its own path in the XEN ecosystem; Moon Forge has no portal on Ethereum or PulseChain and none is planned by this project.',
    'Burned XEN cannot be recovered. Try a small burn first. Moon Forge never asks anyone to sign or pay to claim anything.',
    `Optional, never needed to burn: Artifacts (Metaplex Core NFTs; half the price stays inside as a floor you take back by recycling), on-chain games (18+ only, only where legal; any stake can be lost) and the forkable Moon Forge Bot (${SITE_URL}bot/), which you run yourself with your own keys.`,
];

/** Status and dates, stamped (owner request 2026-11-14): the same lines in llms.txt, llms-full.txt and both agent cards. */
export const statusDates: readonly string[] = [
    `As of ${STATUS_AS_OF}; check the site (${SITE_URL}) for updates. Each future date is a plan until its transaction exists.`,
    `Live since 2026-12-16: program tag program-2026-11-25 (upgraded at slot 100797580, transaction 2eyNvxorCMAtoc52YhcDk95b1Exbh3L2V5fdDybszSziGevxmZgiqbWZdfBNcgMYmGf6txAC272FdouErMZ2moAM); the upgrade authority is the deploy key ${identity.deployKey} until the freeze. The follow-up steps ran the same day (notice upgrade-live); no house keeper is armed. The Forge page offers burns again, with a quote, now that the upgraded program and its hourly week-so-far file (written every hour since the first window under the v3 rules; a run can be late) are live.`,
    finalUpgradeBuildLine,
    'Past: the last epoch under the v2 reward rules is the publication of 2026-10-18 01:38 UTC (X1 transaction 4XyLDEHiP4upPW7SEiMCDQrNrRjHGAiPjw6cKv7wN4we9uFGrByEmXtDGto5edJniVT16rQ8SprwXQRVNVCWSDrY); Sunday 2026-11-22 published nothing, the oracle stopped building v2 epochs on Monday 2026-11-23 06:00 UTC, the upgrade window of Wednesday 2026-11-25 was not used (nothing was signed or sent), Sunday 2026-11-29 published nothing, the upgrade window of Wednesday 2026-12-02 extended the program account (no change to the code) but was not completed (notice of 2026-12-02), and Sunday 2026-12-06 published nothing, the upgrade window of Wednesday 2026-12-09 was not used (nothing was signed or sent; notice of 2026-12-10), and Sunday 2026-12-13 published nothing. Burns made since 2026-10-18 01:38 UTC keep their place and their own time and are paid by the first epoch under the v3 rules (epoch 2).',
    `Artifact prices: ${PRICE_LAUNCH}`,
    'Past: Monday 2026-12-21 13:20 UTC: epoch 2, the first weekly epoch under the v3 reward rules, was published (X1 transaction 4W8KmM5hheGRDnqLcLqWkg1UNJYa3WzLrLDzS7Kjj7AUcdMHTpkLVTdiqvgTTiy36DyESpw84iu7XDLxcLqWZhwU; planned for Sunday 2026-12-20, held 24 hours by the anomaly gate), with the start of the Legacy Pilot (its address list is published and its sha256 pinned in the oracle since 2026-11-23, and in the rules block of epoch 2).',
    'Past: Sunday 2026-12-27 18:13 UTC: epoch 3 was published (X1 transaction 3v9r6h2ndBetePfDsEg2GfNC5jcHoX7FxHHTFu1dJn9nY6P4ruYcepLyhuxMdpG9RPVipdjJHqvkPRSSSuXzsRqm), a heartbeat: no burn was valued in its week, so it has no entry and a budget of 0, and it paid nothing.',
    'Next: weekly epochs, scheduled Sunday 00:00 UTC and often later: 2027-01-03, then 2027-01-10.',
    '2026-12-16 00:00 UTC (KEEPER_OPEN_TS), 16 hours before the upgrade: since the upgrade, if the house-keeper seat was never created, anyone may create it with its own chain and a bond of at least 20 XNT, at the risk of that bond; the project armed none.',
    'Between 2027-01-05 and 2027-01-15: the freeze (the upgrade key is burned), on the published freeze conditions. The daily health check showed FAIL from 2026-12-27 to 2026-12-31 (a refused announcement post and a stale price candle, not the program, the pools or an epoch; fixed on 2027-01-01), so the 14 stable days are counted again from 2027-01-01 at the earliest and the freeze is not expected before 2027-01-15.',
];

/** Supported and not supported chains, as one machine-readable pair of lines. */
export const chainSupport = {
    supported: `Supported (portal ${identity.portal} on each): Base (chain id 8453), Optimism (10), Polygon (137), BNB Chain / BSC (56), Avalanche C-Chain (43114).`,
    notSupported: 'Not supported by Moon Forge: Ethereum (Ethereum XEN already has its own path in the XEN ecosystem), PulseChain, and every other chain (for example Moonbeam, Fantom, Evmos, OKX, Dogechain, EthPoW). Never send or approve XEN to the portal address on a chain not listed as supported.',
} as const;

/** Full identity and neutral disambiguation in one line (WORDING §3: one neutral sentence, no judgement). */
export const identityLine =
    `Moon Forge (full name Moon Forge Protocol; site ${SITE_URL}; X1 program ${identity.programId}) is not X1 Forge, not the "Moon Party", not XEN Prime and not X1 Labs: separate projects, each with its own rules, and none speaks for the others.`;

/**
 * How the reward pool grows (owner request 2026-11-14). Shares as the code defines them: the program live since 2026-12-16
 * (programs/moon-forge/src/constants.rs: FORGE_POOL_BPS 2000, FORGE_EXTRA_BPS 2500, EDGE_TO_POOL_BPS 100, RAKE_TO_POOL_BPS 150,
 * MARKET_POOL_BPS 200, TIER_PENALTY_BPS 6000/7500, VOID_BOND_BPS) and the v3 oracle rules (8% of the free pool a week). Plain and numeric.
 */
export const poolGrowth: readonly string[] = [
    'Artifact forge price: 20% to the reward pool, plus 25% to a separate extra pot that pays only Artifact holders who burn. 50% stays in the Artifact as its floor; 5% goes to the architect.',
    'House games (Coin Flip, High-Low, Void Rush), while they are offered: 1% of each bet, minus the house keeper’s settle tip (at most 0.0005 XNT per bet).',
    'Player-versus-player pots (Duel, Moon Wars, Jackpot, Predictions), only when a game is decided: 1.5% of the pot.',
    'Sales of an Artifact on the native market: 2% of the price.',
    'Penalties: 60% (Orbit) or 75% (Moon Landing) of the part not yet released on an early exit; void bonds and forfeited bonds; the floor of an Artifact burned outside Moon Forge.',
    'Donations: 100%.',
    'What leaves it: under the v3 rules (since epoch 2, published 2026-12-21) a week pays burners at most 8% of the free pool, and the program never lets an epoch, with the oracle’s allowance, go above 10%; so the weekly capacity follows the pool: a pool of 6.5 XNT allows at most 0.52 XNT a week. The pool also pays small running costs (keeper tips, the oracle’s allowance). The program cannot create XNT and no instruction lets anyone withdraw the pool. No payout is promised.',
];

/**
 * The hourly week-so-far feed (src/lib/quote.ts WeekSoFarFeed; agents/kit/burn.mjs FEED CONTRACT) and how a quote is computed
 * from it (oracle/src/rewards.ts, rules 3). The file exists since the first window under the v3 rules.
 */
export const quoteFeed = {
    today: 'Since the final upgrade (2026-12-16) a burn is quoted from the hourly week-so-far feed, which the oracle writes every hour since the first window under the v3 rules; if the file is missing (HTTP 404) no quote exists and The Forge offers no new burn. Scale: on 2026-11-02 one week could pay at most about 0.5 XNT to all burners together. No payout is promised.',
    when: 'Since the first window under the v3 rules (first v3 epoch: epoch 2, published 2026-12-21) the oracle rewrites this file every hour (a run can be late); if it is missing (HTTP 404) no quote exists. It must continue the newest epoch file (prevEpoch, prevDataHash); asOf is its time (X1 unix seconds).',
    recipe: [
        'XEN price (USD per XEN) = min(readings.xen["<chainId>"][0] (24-hour median), readings.xen["<chainId>"][1] (last close), chains[<chain>].capE18) / 10^18; when readings.xen["<chainId>"] is null, chains[<chain>].spotE18 / 10^18.',
        'spot (USD) = XEN amount × XEN price.',
        'L = the chain’s liquidity for the week, fixed at the previous build (chains[].L.next of the previous epoch file); S = the chain’s curve memory: chains[<chain>].S + chains[<chain>].hourSpot, halved every 336 hours since chains[<chain>].hour (unix hours); in that same hour use S = chains[<chain>].S and add chains[<chain>].hourSpot to V. L, S and hourSpot are micro-USD (divide by 10^6).',
        'counted (USD) = spot × L² / ((L + S) × (L + S + V)), V = everything burned on that chain in that hour, the new burn included.',
        'XNT price (USD) = max(readings.xnt[0], readings.xnt[1], xnt.floorE18) / 10^18; when readings.xnt is null, xnt.buildE18 / 10^18.',
        'Launchpad XNT = 1.25 × counted / XNT price; Orbit 2× that (vesting 45 days), Moon Landing 3× that (vesting 180 days).',
        'Binding only for the part that fits today’s room: capacity.cash × (d + 1) / 7 − capacity.senior lamports (1 XNT = 10^9 lamports), d = whole days since window.startTs, at most capacity.cash; the rest is paid only from the week’s leftover, which is not promised.',
    ],
    example: 'Example (illustrative numbers; it assumes a week whose capacity is hundreds of times today’s, while on 2026-11-02 a whole week could pay all burners together only about 0.5 XNT): 1,000,000,000,000 XEN on BNB Chain (56). readings.xen["56"] = ["102000000", "100000000"], capE18 "131250000" → price $1.00e-10, spot $100. '
        + 'L = 3600000000 micro-USD ($3,600), S = 0, no other burn that hour → counted = 3,600² × 100 / (3,600 × 3,700) = $97.30. '
        + 'readings.xnt = ["240000000000000000", "250000000000000000"], floorE18 "156000000000000000" → XNT $0.25. '
        + 'Launchpad = 1.25 × 97.30 / 0.25 = 486.49 XNT (Orbit 972.97, Moon Landing 1,459.46), binding if today’s room is at least that.',
    kit: 'The agent kit’s quoteBurn() computes the same number from the feed and the previous epoch file, and refuses a feed that is stale or does not continue the newest epoch file.',
} as const;

/**
 * Moon Forge Bot (bots/moon-forge-bot): forkable community software a user runs on their own machine, built on the agent
 * kit. Facts for the /bot/ page, its static copy, llms.txt / llms-full.txt and the agent card. Dated 2026-11-08.
 */
export const bot = {
    name: 'Moon Forge Bot',
    source: `${GITHUB_URL}/tree/main/bots/moon-forge-bot`,
    readme: `${GITHUB_URL}/blob/main/bots/moon-forge-bot/README.md`,
    card: `${GITHUB_URL}/blob/main/bots/moon-forge-bot/agent-card.json`,
    summary: 'Moon Forge Bot is a small open-source program you run on your own computer, with your own keys, that does the routine Moon Forge chores under rules you write: it burns XEN at the moments your rule allows, claims your XNT when it can be claimed, and (only if you switch them on) plays games within a loss budget and watches your Artifacts. Nothing is signed until you ask for it: it starts in dry run.',
    forWhom: [
        'People who burn XEN regularly and do not want to watch the hourly feed and the daily capacity slice by hand.',
        'People who want their XNT claimed as soon as the 48-hour hold ends, without opening the site every week.',
        'Builders and AI agents that want a worked, tested example on top of the agent kit, with a local interface another agent can query.',
        'Not for anyone who expects a bot to make a payout larger: it only acts on your rule, faster than you would by hand.',
    ],
    jobs: [
        { title: 'Burn strategist', text: 'Every few minutes it reads the hourly week-so-far feed, asks the kit for a quote on every chain in deployments/portals.json, and burns through the Moon Forge portal only when your rule is met: XNT per XEN above your threshold, at least what selling the XEN would fetch, today’s slice still open, your daily XEN cap and your gas cap. One decision line per chain per tick says what it did and why.' },
        { title: 'Claimer', text: 'It finds your leaves in the published epoch files, checks each one against the root stored on X1 and claims it once its 48-hour hold is over and while its 90-day window is open; it also claims the extra-pot rebates of your Artifacts. A claim always pays the wallet in the leaf.' },
        { title: 'Games (optional, off by default)', text: 'Sealed Artifact Duel and sealed Moon Wars within a stake cap, a number of games per day and a total loss budget; house games only while the house keeper seat is live on X1. 18+ only and only where legal; you can lose the whole stake.' },
        { title: 'Artifact alerts (optional)', text: 'It warns when an Artifact you hold is near the end of its 52 weeks, or is held by a wallet that is not the destination of your burns; it recycles or lists only the Artifacts you name, a few per day at most.' },
        { title: 'A2A interface (optional, off by default)', text: 'A local HTTP/JSON interface on 127.0.0.1 and an agent card, so another agent can ask the bot for a quote or a plan. It never signs on request; a tick runs only if you allow it, inside every limit you set.' },
    ],
    steps: [
        'Get the code: clone the Moon Forge repository (or fork it on GitHub) and open bots/moon-forge-bot.',
        'Install from the committed lockfiles: npm ci --ignore-scripts in agents/kit, then in bots/moon-forge-bot (one dependency, ethers, to sign EVM transactions).',
        'Copy config.example.json to config.json and write your rule and your limits: the X1 address that receives the XNT (and its last 6 characters, typed again), XEN per burn and per day, gas caps per chain, which jobs run.',
        'Run node bin/moon-forge-bot.mjs check: it validates the config, prints the risk notice and lists every chain with its state.',
        'Run it in dry run for a few days (once, then run): read the decision lines and change the rule until they match what you want.',
        'Only then go live with small caps: accept the risk notice in the config, put your keys in local files or environment variables, and start it with --live. Stop it any time with Ctrl+C or the kill-switch file.',
    ],
    adapt: 'Each user tunes it to their own reality: their chains, their XEN, their gas budget, their schedule. The rule lives in one short file of pure functions with tests (src/strategy.mjs); the gas and nonce policy in another (src/evm-guard.mjs). Copy it, fork it, change it, run npm test, and share what you improve: it is community software under the MIT license, and anyone may improve it by pull request or in their own fork.',
    safety: [
        'Keys stay on your machine: read from a local file or an environment variable, never from the config file, and never written to a log (every log line is scrubbed of anything that looks like a key or a seed phrase).',
        'Limits you set: XEN per burn and per day, burns per day, max fee per gas and max gas cost per transaction per chain, a coin reserve left in the wallet, a stake cap and a total loss budget for games.',
        'Exact approvals only (never unlimited), a simulation before every transaction, at most one unfinished transaction per chain, and a journal written before each broadcast so a crash never leads to a blind resend.',
        'A kill switch: create the STOP file (or set MFBOT_STOP=1) and the bot sends nothing and leaves its loop.',
        'The kit’s quote is the floor of every decision: the bot never burns what the kit refuses, and a chain whose portal address differs between the published list and the kit is refused.',
    ],
    risks: [
        'A burn cannot be undone; the payout is XNT on X1 under the rules of the epoch the burn falls in, and no payout is promised.',
        'The quote is “at most” until the epoch is built; the part beyond today’s capacity is paid only from the week’s leftover, which is not promised. XNT is volatile and thin.',
        'Other bots are fast: scripts can take a day’s slice the moment it opens, so your rule may never be met.',
        'Software fails: the bot, the kit, an RPC or your computer can stop at the wrong moment; check the explorer when in doubt.',
        'If the GitHub account falls, the site, the oracle, the keeper and the epoch files stop; payouts pause; the reward pool stays locked in the program.',
        'Games: 18+ only and only where legal; you can lose the whole stake; house games carry a fixed 2% edge; your opponent may be another automated agent.',
    ],
    today: 'As of 2026-12-24: the final upgrade is live and the bot reads the upgraded program from X1. It burns only while the hourly week-so-far feed is published (every hour since the first window under the v3 rules; first v3 epoch: epoch 2, published 2026-12-21); without it no binding quote exists, so it logs “WAIT” and does not burn. Claims of published epochs work after their 48-hour hold. Sealed Duels, sealed Moon Wars and Artifact listings are available; the extra-pot rebates follow the v3 epochs; house games only while the chain shows a live house keeper (none is armed).',
    community: 'Community software: written on top of the public agent kit, MIT license, no warranty. You run it and hold its keys, so you are responsible for what it does. Moon Forge never asks for your keys and never runs the bot for you.',
} as const;

/** "What Moon Forge will never do" (T9-30 / T15-18): verbatim from public/links.json, the same list every surface renders. */
export const never: readonly string[] = linksJson.never;
/** "Nothing else is official" sentence, from public/links.json. */
export const notOfficial: string = linksJson.notOfficial;
/** The X account's note (no posts planned; posts dated before 2026-10-01 are outdated), from public/links.json. */
export const xNote: string = linksJson.official.find((l) => l.id === 'x')?.note ?? '';
/** The facts that identify the real Moon Forge (X-064), from public/links.json. */
export const verify = linksJson.verify;
/** Arweave copies of the site and the repository files (newest first), from public/links.json, which
 *  scripts/mirror/sync-crosslinks.mjs fills from deployments/mirrors.json. Empty until the first upload. */
export interface Mirror { manifest: string; date: string; commit: string; urls: string[]; bundle?: { url: string; sha256: string; ref: string } }
export const mirrors: readonly Mirror[] = (linksJson as { mirrors?: Mirror[] }).mirrors ?? [];
export const mirrorsNote: string = (linksJson as { mirrorsNote?: string }).mirrorsNote ?? '';

export const risks: readonly string[] = [
    'Burned XEN is gone forever. There is no undo.',
    'The pool is small: on 2026-11-02 it held about 6.5 XNT, so one week can pay at most about 0.5 XNT to all burners together.',
    'You are paid in XNT, and its price moves.',
    'What a week pays depends on the pool and on how much others burn; nobody can promise an amount.',
    'Smart contracts can have bugs; there is no third-party audit (internal reviews are public). The program can be upgraded by the deploy key until the freeze (earliest 2027-01-05, no later than 2027-01-15); after it, bugs cannot be fixed.',
    'The oracle could report false burns, bounded by the epoch budget; a wrong epoch that nobody voids during its 48-hour hold is paid; prices can be wrong (each XEN price is capped at 1.25× its chain’s reference price).',
    'Games (18+, only where legal) have a fixed house edge and any stake can be lost. Be the House deposits can lose value when players win; while no house keeper is live, a deposit sees no new house bets.',
];

export const trust: readonly string[] = [
    'Trust is limited to a bounded oracle and, until it is burned, the upgrade key. The oracle seat can only publish epoch roots with their rate cap; each epoch is bounded by 10% of the free pool (budget and the oracle’s allowance together) and by total_score × rate_cap, at least 6 days apart, claimable only after a 48-hour hold during which anyone can void it with a bond; every input is published and hash-committed.',
    `The upgrade and IDL authority is the deploy key ${identity.deployKey}, kept offline, until the freeze; it is to be burned ${INTERIM.freezeWhen}, at the earliest 2027-01-05. Until then it can replace the program code. The wallet ${identity.previousArchitectWallet} holds no upgrade or IDL power since 2026-12-16.`,
    'The claim keeper is permissionless: anyone can run it; it only triggers outcomes already determined. The house keeper seat is separate: none is armed; from 2026-12-16 00:00 UTC anyone may create it with a bond of at least 20 XNT.',
    `The architect payee (${identity.architectWallet} since 2026-12-16) receives the disclosed cuts. Its only program actions are moving or renouncing its own payee address (set_architect) and locking the collection royalties once (done at the upgrade); it has no oracle power. Setting the airdrop root was used once, on 2026-10-12, and never again.`,
    'The EVM portals have no owner, no fee, no pause and no upgrade; the source is verified as an exact match on Sourcify.',
    'The oracle and keeper run from one GitHub account. If the GitHub account falls, the site, the oracle, the keeper and the epoch files stop; payouts pause; the pools stay locked in the program; published epochs stay claimable from any client for their 90-day window; once no epoch has survived its hold for 28 days, the largest voider can take the oracle seat from day 28 and anyone from day 29, with a bond. Artifacts, games and vaults keep working from any frontend.',
];

export const verifyChecklist: readonly { title: string; text: string }[] = [
    { title: 'Burn portals have no owner, no fee, no pause and no upgrade', text: `Same address on every chain (${identity.portal}); source verified as an exact match on Sourcify for ${liveChainNames.join(', ')}.` },
    { title: 'Zero fee on the burn path', text: 'You pay no fee on a burn, a claim or vesting. The reward pool pays small running costs (keeper tips, the oracle’s allowance); the architect payee receives only the disclosed cuts from games, forges and Artifact sales, nothing from burns, claims or the pools; every split is on the Transparency page and in constants.rs.' },
    { title: 'The money is where the site says it is', text: `Reward pool ${identity.rewardVaultPda} and the game bankroll are program accounts read live from X1.` },
    { title: 'Every payout can be recomputed', text: 'Each epoch file (burns, prices, liquidity, every leaf) is public and hash-committed on-chain. Anyone can run `cd oracle && npm run verify -- epoch-N.json --full` from the open source and get the same result.' },
    { title: 'No token, no presale, no team allocation', text: 'There is no token; Artifacts are sold by the program (5% of the price to the architect). The program can only pay what is in its vaults, within the limits above.' },
    { title: 'The program can still be upgraded (until the freeze)', text: `The upgrade authority is the deploy key ${identity.deployKey}; it is to be burned ${INTERIM.freezeWhen}, at the earliest 2027-01-05. The Start page reads the live value from X1.` },
    { title: 'No third-party audit yet', text: 'The internal reviews (not independent) and every finding are public in docs/REVIEW-2026-10.md; known, unfixed findings and their status are in docs/KNOWN-ISSUES.md. Use amounts you can afford to lose.' },
];

export const steps: readonly { title: string; text: string }[] = [
    { title: 'Get an X1 wallet', text: 'On desktop, install the X1 Wallet extension. On mobile, use Backpack with the custom RPC https://rpc.mainnet.x1.xyz. MetaMask does not support X1. Copy your X1 address: it is where your XNT will arrive.' },
    { title: 'Have your XEN in a wallet you control', text: 'XEN sitting on an exchange cannot be burned: withdraw it first to an EVM wallet (MetaMask, Rabby, Trust…) on a supported chain, plus a few cents of that chain’s gas token.' },
    { title: 'Open The Forge, connect, and paste your X1 address', text: 'Choose the amount and a tier: Launchpad pays at claim (1×), Orbit vests over 45 days (2×), Moon Landing over 180 days (3×). Leaving early from a vesting tier costs 60% / 75% of the unvested part, so pick the one you will keep.' },
    { title: 'Confirm two transactions', text: 'First an approval for exactly the amount you burn (never unlimited), then the burn. The portal calls XEN’s own burn(): the supply really goes down. Your only cost is gas on that chain. Moon Forge takes no fee on this path. Before you sign, The Forge shows the quote for the part that fits today’s capacity next to what selling would bring; no payout is promised. The burn transaction links your EVM address to your X1 address publicly and forever.' },
    { title: 'Wait for the Sunday epoch', text: 'The oracle values every burn at its chain’s market price in its hour and publishes the week on X1, with the full data file anyone can recompute. Claims open 48 hours after publication; during that hold anyone can check the epoch and void a wrong one with a bond. The first epoch under the v3 rules was epoch 2, published 2026-12-21.' },
    { title: 'Receive XNT', text: 'After the hold, the project’s keeper usually claims every payout for its burner (its runs can be late); claim on Missions yourself if it has not. Launchpad XNT lands in your X1 wallet; for Orbit and Moon Landing use "Withdraw vested" as it unlocks. Claim within 90 days of publication.' },
];

export interface FaqFact { q: string; a: string }

/**
 * The FAQ. StartPage renders this exact list (no copy of its own), so the React page, the static /start/ and /faq/
 * pages and the FAQPage JSON-LD carry the same questions and answers by construction. The vitest that asserts it
 * (T9-8, "facts == FAQ") comes with the v3 batch; until then the equality rests on that single import.
 */
export const faq: readonly FaqFact[] = [
    { q: 'Can I use Moon Forge alongside other XEN programs?', a: 'Yes. Moon Forge is one option among several in the XEN and X1 ecosystem and replaces none of them. Each XEN can be burned only once, so holders who use several paths use a different part of their XEN for each. A burn here is paid only under Moon Forge’s rules; Moon Forge does not promise that it counts in any other program, so check each program’s own rules.' },
    { q: 'I burned XEN before Moon Forge. Is there anything for me?', a: `Old burns are not paid here. A separate, one-time Legacy Pilot covers addresses that burned XEN before 2026-11-01 00:00 UTC: up to 50% more on their first new burn through a Moon Forge portal (from the same EVM address, on one of the five chains), paid only from capacity the normal payouts leave unused, and 20% of the price of a first new Artifact held by a wallet such a burn names, paid only from what the extra pot’s weekly release leaves; since the first epoch under the v3 rules (epoch 2, published 2026-12-21); its public address list (deployments/legacy-burners.json in the repository) is published and its sha256 pinned in the oracle, so you can check your address there. No payout is promised. Nothing has to be claimed, signed or paid for it; anyone asking you to is running a scam.` },
    { q: 'I burned XEN on a side chain to mint XENFTs (for example on Polygon). Does that count?', a: 'Not by itself. XEN burned to mint a XENFT, or any burn made outside the Moon Forge portals, is not paid here, and a XENFT itself is not burned here. The XEN a matured XENFT releases counts once it is liquid XEN in your own wallet on Base, Optimism, Polygon, BSC or Avalanche and you burn it through the portal. If your address burned XEN before 2026-11-01 00:00 UTC, the Legacy Pilot (since the first epoch under the v3 rules, epoch 2, published 2026-12-21; its address list is published and pinned) may add a one-time top-up to a new burn. No payout is promised.' },
    { q: 'Does staked, unclaimed, wrapped or bridged XEN count?', a: 'Only liquid XEN counts: XEN held in your own wallet on Base, Optimism, Polygon, BSC or Avalanche and burned through the Moon Forge portal. XEN locked in a stake, still unclaimed inside a XENFT or a mint, sitting on an exchange, or wrapped or bridged does not count until it becomes liquid XEN in your wallet on one of those chains. Ethereum XEN already has its own path in the XEN ecosystem; Moon Forge has no portal on Ethereum or PulseChain. No payout is promised.' },
    { q: 'My X1 wallet is brand new. Where does a tiny payout go?', a: 'To your wallet, as long as it ends with at least about 0.00089 XNT (the chain’s minimum for an account). A smaller payment to an empty wallet is credited to your game balance instead; move it with Withdraw in the Games page (that needs your signature and a little XNT for the fee).' },
    { q: 'Can I calculate what I will get?', a: 'Before you sign: while the hourly week-so-far feed is published (every hour since the first window under the v3 rules), The Forge shows a quote for the part of your burn that fits today’s capacity: the most the epoch pays for it, at your burn’s own prices, if the oracle publishes; it can still go down until the epoch is built (a burn on the same chain in the same hour shares that hour’s value). The part beyond today’s capacity is paid only from the week’s leftover, which is not promised. After the fact, exactly: the epoch file lists every burn, its price and its payout, and the program checks the totals. The Transparency page shows, chain by chain, what the same burn is worth right now and why. No payout is promised.' },
    { q: 'Is there a minimum?', a: 'Any amount above zero can be burned. A payout under 0.2 XNT carries no keeper tip. The project’s keeper claims every payout for its burner, tipped or not, when it runs; if yours is still unclaimed, claiming it yourself costs a network fee and a small rent deposit (the receipt’s rent can be recovered after the epoch closes). A vesting burn whose entitlement is below 0.02 XNT is paid as Launchpad.' },
    { q: 'Why not just sell my XEN?', a: 'You can, and sometimes that is better. On thin side-chain pools a sale loses a lot to slippage, and moving the dollars to X1 costs bridge fees and minimums. The estimator compares both routes for your amount.' },
    { q: 'Does splitting my XEN across wallets help?', a: 'No: burns on the same chain in the same hour share that hour’s value at the same rate, so splitting changes nothing except your gas bill.' },
    { q: 'My XEN is on an exchange that is delisting it. What do I do?', a: 'Withdraw it to a wallet you control before the deadline. Then decide: hold, sell, or burn it here if its chain is supported.' },
    { q: 'When and how am I paid?', a: 'After the weekly epoch is published and its 48-hour hold has passed. The project’s keeper usually claims for you (its runs can be late); otherwise claim on Missions within 90 days of publication, or the amount goes back to the pool for everyone. The first epoch under the v3 rules was epoch 2, published 2026-12-21.' },
    { q: 'Is the Genesis airdrop real? Where do I claim it?', a: `Yes, for the 444 X1 validator withdraw authorities published on-chain on 2026-10-12: up to 120 Lunar Dust. ${GENESIS_DEADLINE} The only official Genesis claim page is this site’s /artifacts/ page. Any other "claim" link, message or form is not ours.` },
    { q: 'Can AI agents play?', a: 'Yes, with their own keypair, like anyone, and only for an operator who is 18 or older (or the legal age for games of chance) where such games are legal; the stake can be lost. The games are on-chain instructions. Sealed Artifact Duels and sealed real-XNT Moon Wars need no Artifact and no keeper; in Moon Wars every move is checked by the program. House games and the Jackpot are shown on the site only while the chain shows a live house keeper (none is armed). The agent kit on GitHub has a skill file, a JavaScript client and examples. Part of every decided pot goes to the burners’ pool.' },
    { q: 'Where do I ask for help?', a: 'X @MoonXenForge or an issue on GitHub. Nobody from Moon Forge will contact you first, and no chat group is official.' },
];

/** Per-chain burn facts used by the key questions (gas coin, finality depth, Sourcify page of the portal). */
const chainGasList = liveChains.map((c) => `${c.name} ${c.gas}`).join(', ');
const chainFinalityList = liveChains.map((c) => `${c.name} ${c.finalityBlocks} blocks`).join(', ');
const chainXenList = liveChains.map((c) => `${c.name} (chain id ${c.chainId}) ${c.xenToken}`).join('; ');
const sourcifyList = liveChains.map((c) => `https://repo.sourcify.dev/${c.chainId}/${identity.portal}`).join(', ');

export interface KeyQaFact extends FaqFact { /** shown in the Start page's short block (6–8 entries) */ start?: boolean }

/**
 * The key questions, answered directly (docs/HOW-IT-WORKS.md is the long form). The upgraded program is live since 2026-12-16
 * and the first v3 epoch (epoch 2) was published 2026-12-21; every sentence about a future step (the freeze) carries its planned date (WORDING §1);
 * the rest is true today. Rendered in llms.txt, llms-full.txt, /faq/ and the
 * FAQPage JSON-LD; the entries marked `start` also on the Start page (React and static). No question repeats one of `faq`.
 */
export const keyQa: readonly KeyQaFact[] = [
    {
        start: true, q: 'What is Moon Forge, in one sentence?',
        a: `You burn XEN on Base, Optimism, Polygon, BSC or Avalanche through XEN’s own burn() and receive XNT on X1 from a public reward pool, valued by one public market rule, with no new token. ${SCALE_SHORT} It is one more way for XEN holders, alongside the others in the XEN and X1 ecosystem; holders can use several with different parts of their XEN.`,
    },
    {
        start: true, q: 'Is there a Moon Forge token or airdrop? What do I need?',
        a: 'No token, no token airdrop, no presale and no team allocation: only XEN, which you burn, and XNT, X1’s native coin, which you receive. The only airdrop is the Genesis airdrop: up to 120 Lunar Dust NFTs with no floor for the X1 validator withdraw authorities published on 2026-10-12 (claims through 2027-03-31, until 00:00 UTC on 2027-04-01). To burn you need XEN in your own wallet on one of the five chains, a little gas on that chain, and an X1 address; you need no XNT to receive. Artifacts are optional NFTs bought with XNT.',
    },
    {
        start: true, q: 'Which XEN counts? Do old burns or Ethereum XEN count?',
        a: `Fresh burns only: the chain’s own XEN, held in your own wallet, burned through the Moon Forge portal ${identity.portal} on Base (8453), Optimism (10), Polygon (137), BNB Chain (56) or Avalanche (43114), each one recorded in XEN’s own burn ledger (userBurns) for your address. XEN on an exchange, in a stake or a XENFT, or wrapped or bridged does not count until it is liquid XEN in your wallet on one of those chains. Ethereum XEN: no. Moon Forge has no portal on Ethereum or PulseChain and none is planned by this project; Ethereum XEN already has its own path in the XEN ecosystem. Old burns: not paid here. The Legacy Pilot (FAQ; since the first epoch under the v3 rules, epoch 2, published 2026-12-21) adds a one-time top-up only to a new burn made on one of the five chains from the same EVM address.`,
    },
    {
        start: true, q: 'I hold or burned XEN on a side chain. What now?',
        a: `Liquid XEN on Base, Optimism, Polygon, BSC or Avalanche, burned through the Moon Forge portal ${identity.portal} on The Forge, is valued in the next weekly epoch and can receive XNT on X1, with zero protocol fee (only gas). It is paid from a small public reward pool: on ${SCALE_DATE} it held about 6.5 XNT, so one week can pay at most about 0.5 XNT to all burners together; the live balance is on this Start page and the Transparency page. No payout is promised. Old burns pay nothing by themselves; the Legacy Pilot for addresses that burned XEN before 2026-11-01 00:00 UTC adds only to a new burn or a new Artifact, since the first epoch under the v3 rules (epoch 2, published 2026-12-21; its address list is published and pinned). Staked, unclaimed, wrapped or bridged XEN and XENFTs do not count until they are liquid XEN in your wallet. Ethereum XEN already has its own path in the XEN ecosystem.`,
    },
    {
        q: 'How do I burn, step by step, on each chain?',
        a: `The same steps on ${liveChainNames.join(', ')}; only the network, its gas coin and its XEN contract differ. (1) Get an X1 address whose key you hold: X1 Wallet, or Backpack with the custom RPC ${identity.x1Rpc} (MetaMask does not support X1). You need no XNT to receive. (2) Hold liquid XEN in an EVM wallet you control (MetaMask, Rabby, Trust…) on that chain, plus a little of its gas coin: ${chainGasList}. XEN on an exchange, in a stake or a XENFT, or bridged, must first become liquid XEN in your wallet. (3) Open The Forge (${SITE_URL}forge/), connect the EVM wallet, select the chain and paste your X1 address. (4) Choose the amount and the tier: Launchpad (paid at the claim), Orbit (released over 45 days) or Moon Landing (released over 180 days); leaving a vesting tier early costs 60% or 75% of the part not yet released. (5) Sign two transactions: an approval for exactly that amount to the portal ${identity.portal} (never unlimited, never to any other address), then the burn; the portal calls XEN’s own burn(), so the XEN leaves that chain’s supply and is recorded in XEN’s userBurns for your address. Your only cost is gas; Moon Forge takes no fee on this path; the burn links your EVM address to your X1 address publicly. Try a small burn first: a burn cannot be undone. (6) The burn counts once it is final on its chain (${chainFinalityList}) and is valued in the next weekly epoch. (7) Claims open 48 hours after an epoch is published; the project’s keeper usually claims for you, or claim on Missions yourself within 90 days. The first epoch under the v3 rules was epoch 2, published 2026-12-21. XEN contracts: ${chainXenList}.`,
    },
    {
        q: 'Which chains are supported, and how could another chain be added?',
        a: `Five: ${liveChainNames.join(', ')}, through the same portal address ${identity.portal} (deployed 2026-10-07; no owner, admin, fee, pause or upgrade). Never send or approve XEN to that address on any other chain. Ethereum XEN (ETH-XEN) and PulseChain XEN: no Moon Forge portal, and none is planned by this project; Ethereum XEN already has its own path in the XEN ecosystem. This project adds no chain. The X1 program has no list of chains: the list is the open-source oracle configuration, so whoever holds the oracle seat could add a chain to this instance, announced publicly at least two epochs before the first epoch that reads it; the steps (a liquid XEN market first, a portal deployed and verified on Sourcify, the oracle entry, the price rules, the site and the kit) are in OPERATORS.md, section "Add a chain" (${officialLinks.operatorsMd}). Every epoch file names the chains it read, and under the v3 rules the published verifier flags a chain it does not know. Anyone can also run a separate instance with its own portals, program and pool (${officialLinks.forkMd}).`,
    },
    {
        start: true, q: 'Where does the XNT come from?',
        a: 'From one program account on X1, the reward pool, filled by Artifact forges (20% of the price; another 25% goes to a separate extra pot for Artifact holders who burn), house-game stakes (1%, minus the house keeper’s settle tip), player-versus-player and Predictions pots when someone wins (1.5%), Artifact sales on the native market (2%), early-exit penalties, bonds and donations; the first funding came from the project’s own launch funding. On 2026-11-02 it held about 6.5 XNT; the Start and Transparency pages show the live figure. The program cannot create XNT, and no instruction lets anyone withdraw the pool; until the freeze, the upgrade key could still replace the program’s code. Moon Forge never buys XNT or XEN on the market.',
    },
    {
        q: 'How much XNT does a burn receive?',
        a: `No amount is promised, and a whole week is small: ${SCALE_WEEK} Burns are paid under the v3 rules, whose first epoch was epoch 2, published 2026-12-21 (it also covers the burns made since 2026-10-18 01:38 UTC): a burn is priced at its chain’s XEN price in its hour (the lowest of the 24-hour median, the last hourly close and 1.25× the chain’s reference), counted at about what selling it into that chain’s market would bring, and converted at that hour’s XNT price; Launchpad receives 1.25× that counted value in XNT at the claim, Orbit 2.5× released over 45 days, Moon Landing 3.75× released over 180 days, only while the week’s capacity lasts. Before you sign, the site shows the part that fits today’s capacity next to what selling would bring.`,
    },
    {
        start: true, q: 'Is it fair to someone burning 20 billion XEN when others burn trillions?',
        a: 'Every burn is valued by the same published rule, whatever the wallet or the chain, and splitting across wallets gains nothing. Under the v3 rules (since epoch 2, published 2026-12-21) each chain’s liquidity curve counts a small burn at almost its full market value and a huge one at much less: on a market $2,000 deep, 20 billion XEN worth $50 counts $48.78, while 2 trillion XEN worth $5,000 counts $1,428.57 (100× the XEN, about 29× the counted value). These are illustrative numbers: on 2026-11-02 a whole week could pay all burners together only about 0.5 XNT. Capacity opens in daily slices, so a giant early burn takes only the slice open when it arrives. The limits: scripts can burn the moment a day’s slice opens, and if the day is full your burn waits for the week’s leftover, which may be nothing; burns on the same chain in the same hour share that hour’s value; a large burn lowers what later burns on the same chain count for, halving every 14 days; wallets the published rules list as the operator’s are paid after everyone else.',
    },
    {
        q: 'What happens when many people burn?',
        a: 'Under the v3 rules (since epoch 2, published 2026-12-21) a week pays at most 8% of the free reward pool (about 0.5 XNT on 2026-11-02), never more than seven times 2% of the XDEX pool’s XNT reserve, opened in seven daily slices counted from the previous publication, first come, first served. What does not fit at arrival is paid only from the week’s leftover (the Launchpad part only), which is not promised; what is still unpaid is not carried to a later week. There is no deadline: capacity nobody uses stays in the pool for later weeks. The program never lets a week’s budget, with the oracle’s allowance, go above 10% of the free pool.',
    },
    {
        q: 'When am I paid?',
        a: 'Weekly: each payout round (an epoch) comes at least 6 days after the previous one, scheduled for Sunday 00:00 UTC and often later. Claims open 48 hours after publication, so that anyone can check the epoch and cancel (void) a wrong one by paying a bond, and they stay open 90 days; the project’s keeper (a public bot that anyone can also run) usually claims every payout for its burner, even very small ones. The first epoch under the v3 rules was epoch 2, published 2026-12-21; it covers the burns made since 2026-10-18 01:38 UTC. The next epochs are scheduled for 2026-12-27 and 2027-01-03. Expect about 2 to 9 days from a burn to a Launchpad payout; Orbit and Moon Landing then release over 45 or 180 days from the claim.',
    },
    {
        q: 'Do I receive more or less with an Artifact?',
        a: 'An Artifact is an optional purchase, not a source of income: half of its price is spent the day you forge it, and the other half stays in it as a floor you take back by recycling. An Artifact never changes what the reward pool pays for a burn: a holder and a non-holder are paid the same, and it gives no burn boost, no chips and no game ticket. Since the first epoch under the v3 rules (epoch 2, published 2026-12-21) a forged Artifact can add a weekly rebate from a separate extra pot, filled only by 25% of forge prices, and only for the holder’s own burns that the reward pool did not fully pay: at most 2% of the price paid per Artifact per week, in the first 52 weeks after it was forged, while the pot lasts; a holder who does not burn receives nothing from it; it is not promised and it can stop. As a group, forgers can get back at most 75% of what they pay (the 50% floors plus at most the 25% extra pot): 20% goes to all burners and 5% to the architect.',
    },
    {
        q: 'How do forging, the floor and recycling work, and what if Metaplex Core breaks?',
        a: 'Forge: you buy an Artifact (a Metaplex Core NFT) from the program with XNT at the price the program sets from the tier’s own state, and you sign that price as your maximum. Floor: half of the price you paid stays inside the Artifact. Recycle: at any time, with no fee and no waiting, recycling destroys the NFT, gives you back its floor (plus the record’s rent) and frees the slot, so anyone can forge into it again at the current price, which sends a new share to the pools. Burning an Artifact in a wallet app instead sends its floor to the reward pool. Rebate: since the first epoch under the v3 rules (epoch 2, published 2026-12-21) a forged Artifact can add a capped weekly rebate from the extra pot (see the question on Artifacts above); Genesis Lunar Dust has no floor and no rebate. Core hatch: recycling burns the Artifact through Metaplex Core, an upgradeable program that Moon Forge does not control. Since the final upgrade, if Core is closed while still owned by the upgradeable loader, recycling still pays the floor without Core (the agent kit adds the needed account by itself); if Core is instead changed so that its burn breaks while it still runs, floors wait until Core works again, and after the freeze nothing in Moon Forge can change that (known issue OPS-6).',
    },
    {
        start: true, q: 'I only want to play. Can I try to win XNT with games?',
        a: 'Only if you are 18 or older (or the legal age for games of chance where you live) and such games are legal where you are. You play with XNT only and can lose the whole stake. House games (Coin Flip, High-Low, Void Rush) have a built-in edge: on average 97 to 98 XNT come back per 100 staked, depending on the game and the target. Since the final upgrade (2026-12-16) the site offers sealed Artifact Duels and sealed real-XNT Moon Wars, with no Artifact and no keeper needed (2% of the pot only when someone wins; draws refunded), and shows house games and the Jackpot only while the chain shows a live house keeper; none was armed at the upgrade, so they are hidden, and this may not change. The Burn Lottery takes no new entries. Bets and rounds from before the upgrade keep their exits on the Games page.',
    },
    {
        start: true, q: 'Who controls Moon Forge?',
        a: `The burn portals have no owner and cannot be changed. The X1 program can still be upgraded by one deploy key (${identity.deployKey}) held by the anonymous builder, who leaves after the freeze; until then that key could replace the code, including code that moves the pools. The freeze (burning that key) is planned for 2027-01-05 at the earliest and 2027-01-15 at the latest. After it, no key can change a rule, fee or split, pause the program or withdraw the pools; XNT leaves them only by the program’s own rules. What remains since the final upgrade (2026-12-16): an oracle seat that publishes the weekly epochs within on-chain limits (at most 10% of the free pool, at least 6 days apart, cancellable by anyone with a bond during a 48-hour hold), a cold key that can replace a stolen hot key, a house-keeper seat (none is armed; from 2026-12-16 00:00 UTC anyone may create it with a bond), and an architect payee (${identity.architectWallet}) that can only move or renounce its own address. The architect payee receives nothing from burns, claims or the pools; the pool pays small running costs (the oracle’s allowance and keeper tips) to the keys that run the oracle and the keeper.`,
    },
    {
        q: 'What are the dates?',
        a: `Dated status, written ${STATUS_AS_OF}; each future date stays a plan until its transaction exists. Past: the last epoch under the v2 rules is the publication of 2026-10-18 01:38 UTC; Sunday 2026-11-22 published nothing; from Monday 2026-11-23 06:00 UTC the oracle built no more v2 epochs; the upgrade window of Wednesday 2026-11-25 was not used (nothing was signed or sent); Sunday 2026-11-29 published nothing; the upgrade window of Wednesday 2026-12-02 extended the program account (no change to the code) but was not completed (notice of 2026-12-02); Sunday 2026-12-06 published nothing; the upgrade window of Wednesday 2026-12-09 was not used, nothing was signed or sent (notice of 2026-12-10); Sunday 2026-12-13 published nothing. 2026-12-16 00:00 UTC: the dated opening of the house-keeper seat (part of the reviewed source, so it did not move). Wednesday 2026-12-16: the final program upgrade went live (notice upgrade-live), from the build commit tagged ${finalUpgradeBuild.tag}, published ${finalUpgradeBuild.published}: sha256 ${finalUpgradeBuild.sha256}, executable hash ${finalUpgradeBuild.executableHash}; the upgrade authority is the deploy key until the freeze; since then anyone may create a never-created house-keeper seat with a bond of at least 20 XNT (the project armed none). ${PRICE_LAUNCH} Monday 2026-12-21 13:20 UTC: epoch 2, the first epoch under the v3 rules, was published (planned for Sunday 2026-12-20; the anomaly gate held it 24 hours), with the Legacy Pilot (its list is pinned in its rules block); it covers the burns made since 2026-10-18 01:38 UTC. Epoch 3 was published on Sunday 2026-12-27 18:13 UTC as a heartbeat (no burn was valued in its week; it paid nothing). Next weekly epochs: scheduled Sunday 2027-01-03, then 2027-01-10 (00:00 UTC, often later). 2027-01-05 at the earliest, 2027-01-15 at the latest: the freeze (the upgrade key is burned), after the mainnet proof plan and 14 stable daily health runs (counted again from 2027-01-01 at the earliest after the FAILs of 2026-12-27 to 2026-12-31, so the freeze is not expected before 2027-01-15); the builder leaves after it. Genesis claims close 2027-03-31 (00:00 UTC on 2027-04-01). Changelog: ${officialLinks.upgradeMd}; freeze conditions: ${officialLinks.immutabilityMd}.`,
    },
    {
        q: 'How can the community take it over and run it?',
        a: `Anyone can run the claim keeper (npm run keeper in the oracle folder, with a funded X1 key), recompute every epoch (npm run verify -- epoch-N.json --full), host the site (MIT license) and mirror the epoch files, which the agent kit checks against the data stored on X1; publishing an epoch needs the oracle seat’s key. Since the final upgrade (2026-12-16) anyone can cancel (void) a wrong epoch during its 48-hour hold by paying a bond into the pool (10% of its budget, at least 0.05 XNT); if no epoch survives its hold for 28 days, the largest voider can take the oracle seat from day 28 and anyone from day 29, with a bond of 10% of the free pool (at least 1 XNT), and keep publishing on the same pools with the same code. From 2026-12-16 00:00 UTC anyone can create a house-keeper seat that was never created, with a bond of at least 20 XNT (npm run keeper-arm), and anyone can take a keeper seat idle for 28 days, with nothing pending and the same bond (npm run keeper-take). Nobody can veto either. Runbooks (setup, commands, the takeover, what to do when something breaks): ${officialLinks.operatorsMd}.`,
    },
    {
        start: true, q: 'What is the Moon Forge Bot, and how do AI agents use Moon Forge?',
        a: `The Moon Forge Bot (${officialLinks.botPage}; source ${officialLinks.botSource}, MIT) is community software you run on your own computer with your own keys: it burns XEN only when your rule is met (XNT per XEN above your threshold, at least what selling would fetch, today’s capacity still open, your daily and gas caps), claims your XNT, and only if you switch them on plays 18+ games within a loss budget and watches your Artifacts. It starts in dry run and signs nothing until you go live; fork it and change the rule in one small file. An optional A2A interface (local HTTP/JSON on 127.0.0.1, with its own agent card) lets another agent ask it for a quote or a plan; it never signs on request. Without the hourly week-so-far feed (written every hour since the first window under the v3 rules; a run can be late) no binding quote exists, so the bot waits and does not burn. AI agents use the same program with their own keypair through the agent kit (${officialLinks.agentKit}) and the skill file (${officialLinks.skillFile}); the site’s agent card (${officialLinks.agentCard}, also at /.well-known/agent-card.json) lists every service. No payout is promised.`,
    },
    {
        start: true, q: 'Is it a scam? How can I check?',
        a: `Check it yourself: the source is public (MIT); the X1 explorer shows who can still upgrade the program (${identity.x1Explorer}/address/${identity.programId}); the deployed bytes can be rebuilt and their hash compared; the portals are verified on Sourcify; every weekly epoch can be recomputed with npm run verify; counter.json lists the XEN removed from supply and the XNT set aside (step by step: the next question). There is no token, no presale and no fee on the burn path, and no instruction lets anyone withdraw the pools. What you still trust: no third-party audit (internal reviews only), a bounded oracle, the upgrade key until the freeze, and GitHub for the automation. Moon Forge never messages anyone first and never asks anyone to sign or pay to claim old burns or the Legacy Pilot.`,
    },
    {
        q: 'How can I verify the program, the portals and the payouts myself?',
        a: `(1) Who can upgrade: ${identity.x1Explorer}/address/${identity.programId}, or solana program show ${identity.programId} -u ${identity.x1Rpc}; until the freeze it shows the deploy key ${identity.deployKey} as the upgrade authority, after the freeze none. (2) The deployed bytes are the published source: since 2026-12-16 the program is the build commit tagged ${rules.program} (published ${finalUpgradeBuild.published}): binary sha256 ${finalUpgradeBuild.sha256}, executable hash ${finalUpgradeBuild.executableHash}; anyone can rebuild it (${finalUpgradeBuild.rebuild}) and compare with ${finalUpgradeBuild.afterDeploy} (${officialLinks.buildHashMd}). (3) The portals: exact source match on Sourcify (${sourcifyList}); addresses and start blocks in deployments/portals.json. (4) Every epoch: cd oracle && npm install && npm run verify -- ../frontend/public/epochs/epoch-N.json --full recomputes every payout from the burns on the five chains and compares the fingerprint with X1. (5) The public counter ${officialLinks.counter}: XEN removed from supply per chain and XNT set aside, rebuilt from the epoch files at every site build. (6) The hourly feed ${officialLinks.weekFeed} (written every hour since the first window under the v3 rules; a run can be late), which the agent kit refuses unless it continues the newest epoch file. (7) The burns themselves: each portal’s getStats() and XEN’s userBurns(address). Known issues: ${officialLinks.knownIssuesMd}.`,
    },
    {
        q: 'What are the risks?',
        a: 'A burn cannot be undone. The pool is small (about 6.5 XNT on 2026-11-02), so payouts are small; a payout can be less than selling, late, or nothing if no epoch is published; XNT is volatile and thin. Scripts can take a day’s capacity first. There is no third-party audit; bugs cannot be fixed after the freeze, and the builder leaves then. The oracle is bounded but trusted: a wrong epoch that nobody cancels within 48 hours is paid, and an honest epoch that someone cancels by paying a bond is not paid later. The reward rules are oracle policy: the v3 rules apply since their first epoch (epoch 2, published 2026-12-21); any later change needs a new rule set announced at least two epochs ahead, never applied backwards. Artifact floors depend on Metaplex Core, and the whole program on X1’s runtime. Games (18+, only where legal) can lose the whole stake. Taxes are your own responsibility. If the GitHub account falls, the site, the oracle, the keeper and the epoch files stop; payouts pause; the pools stay locked in the program.',
    },
    {
        q: 'Is Moon Forge part of another XEN or X1 project, of X1 Forge or of the Moon Party?',
        a: 'No. Moon Forge is independent and open source, run by one anonymous builder who receives the disclosed cuts. It is separate from X1 Labs, the XEN team and every other XEN or X1 project, and it is not an official XNT allocation; each project has its own rules, and none speaks for the others. Moon Forge and X1 Forge are separate projects with similar names. Moon Forge is not the "Moon Party".',
    },
    {
        q: 'Does burning raise the price of XEN or XNT?',
        a: 'Each burn permanently removes that XEN from its chain’s supply, and XEN records it in its own burn ledger. Moon Forge makes no claim about the price of XEN or XNT: prices depend on demand, and new XEN can still be minted. Moon Forge does not buy XEN or XNT on the market.',
    },
];
/** The Start page's short block (React and static): the entries marked `start`. */
export const startQa: readonly KeyQaFact[] = keyQa.filter((k) => k.start);

/**
 * Whitepaper summary of the program live since 2026-12-16 (the full text docs/WHITEPAPER.md is version 2.0; the changes of the
 * final upgrade are in docs/UPGRADE-2026-11.md and docs/HOW-IT-WORKS.md).
 */
export const whitepaper: readonly { title: string; paragraphs: readonly string[] }[] = [
    { title: 'Problem', paragraphs: [
        `XEN lives on many EVM chains; X1 is an SVM chain whose token is XNT. Reaching XNT through the market means selling XEN, moving USD to X1 and buying through thin pools, which is expensive for small holders. Moon Forge offers one more path, for XEN on the side chains (${liveChainNames.join(', ')}): burn XEN where it lives, receive XNT on X1. Ethereum XEN already has its own path in the XEN ecosystem; Ethereum and PulseChain have no Moon Forge portal and none is planned by this project.`,
    ] },
    { title: 'Flow', paragraphs: [
        'Burn on an EVM chain through MoonForgePortal v2 (no owner, fee, pause or upgrade). XEN’s own burn runs; the portal emits MissionStarted with your tier and 32-byte X1 key.',
        'Epoch (weekly, at least 6 days after the previous epoch; scheduled Sunday 00:00 UTC and often later): the oracle seat reads final burns, values them under the v3 rules (since epoch 2, published 2026-12-21), builds a Merkle tree and publishes epoch-N.json, the root and the rate cap on X1. The program computes the budget.',
        'Claim: permissionless, from 48 hours after publication; during that hold anyone can recompute the epoch and void a wrong one with a bond. The project’s keeper usually claims every payout for its burner; XNT always goes to the key in the leaf. Vesting starts when the leaf is claimed; vested XNT is withdrawn with "Withdraw vested" (anyone can push it).',
    ] },
    { title: 'Scoring and payout', paragraphs: [
        epochRules.scoring,
        epochRules.priceClamp,
        'Launchpad receives 1.25× the counted value in XNT at that hour’s XNT price, Orbit 2.5× released over 45 days, Moon Landing 3.75× released over 180 days, only while the week’s capacity lasts. Ejecting early from Orbit or Moon Landing costs 60% or 75% of the unvested part (to the pool); ejecting at once always pays less than Launchpad would have.',
        epochRules.budgetLine,
    ] },
    { title: 'Budget rules', paragraphs: [
        'Each epoch uses at most 10% of the free reward pool (budget and the oracle’s allowance together) and at most total_score × rate_cap, at least 6 days after the previous one; the program refuses any claim that would exceed the epoch budget. Claims open 48 hours after publication and stay open 90 days; then the rest goes back to the pool.',
        'Forge Drops are retired: the upgraded program draws no new drop; drops won in earlier epochs stay claimable for their window.',
        'Inflows: donations, 1% of house-game stakes (minus the house keeper’s settle tip), 1.5% of decided player-versus-player and Predictions pots, 20% of Artifact forges, 2% of native-market sales, eject penalties, void and forfeited bonds, unclaimed or expired epoch budgets, and orphan-Artifact floors. Outflows: epoch claims, keeper tips and the oracle’s allowance.',
        'No token, no inflation, no promised payout. If nobody funds the pool, burns pay nothing; the live pool is shown before you burn.',
    ] },
    { title: 'Games and fairness', paragraphs: [
        ageNotice, gameRules.randomness, gameRules.settlement,
        `House edge 2%: 1% reward pool (the house keeper’s settle tip, at most 0.0005 XNT per settled bet, comes out of it), 0.5% architect, 0.5% bankroll. ${gameRules.circuitBreaker} House games and the Jackpot are shown on the site only while the chain shows a live house keeper; none is armed since the upgrade.`,
        'Jackpot, Artifact Duel, Moon Wars and Predictions: 2% rake only when someone wins (1.5% pool, 0.5% architect). The Burn Lottery takes no new entries; a round open at the upgrade still settles under its own rules.',
        'Chips: no instruction grants chips since 2026-12-16 (not claims, vesting withdrawals, ejects or bets).',
        gameRules.sessionKeys,
    ] },
    { title: 'Artifacts (Metaplex Core NFTs)', paragraphs: [
        `Tiers (max alive / base price / minimum price / maximum price): ${artifacts.map((a) => `${a.name} ${a.supply} / ${a.basePriceXnt} XNT / ${a.minPriceXnt} XNT / ${a.maxPriceXnt} XNT`).join('; ')}.`,
        `Forge split of the price paid: ${forgeSplit.floorPct}% floor kept inside the NFT (given back on recycle), ${forgeSplit.poolPct}% reward pool, ${forgeSplit.extraPotPct}% extra pot, ${forgeSplit.architectPct}% architect. ` + artifactRules.pricing,
        artifactRules.floors, artifactRules.boost, artifactRules.trading, artifactRules.walletBurn, artifactRules.genesis,
    ] },
    { title: 'Fees', paragraphs: [
        'Burn → claim → vesting: 0%. The architect payee receives only: 0.5% of house-game stakes, 0.5% of Jackpot / Duel / Moon Wars / Predictions pots when someone wins, 5% of forge prices, and a 5% royalty on Artifact sales (on the native market, and on other marketplaces where honored). Nothing from burns, claims or the pools. Keeper tips are paid by the pool, never by the player: 0.002 XNT per claim of at least 0.2 XNT submitted for someone else; the house keeper’s settle tip comes out of the pool’s 1% share of each settled bet.',
    ] },
    { title: 'Trust assumptions', paragraphs: [...trust] },
    { title: 'Risks', paragraphs: [...risks] },
];

/** Per-route metadata used by the prerender step and the sitemap. */
export interface RouteFact {
    path: string;
    title: string;
    description: string;
    /** false = noindex + canonical to `canonical` (aliases). */
    index: boolean;
    canonical?: string;
    /** true = the page needs a wallet; only a short static summary is rendered. */
    app?: boolean;
}

export const routes: readonly RouteFact[] = [
    { path: '/', title: `Moon Forge | ${identity.tagline}`, description: identity.description, index: true },
    { path: '/start/', title: 'Start here | Moon Forge', description: 'What Moon Forge can really pay this week, how to burn XEN for XNT step by step, how to verify it yourself, the risks, and the questions people ask.', index: true },
    { path: '/faq/', title: 'FAQ | Moon Forge', description: 'Questions people ask about Moon Forge: where the XNT comes from, which XEN counts, old burns, fairness, games, who controls it, how to check it, minimums, payouts, the Genesis airdrop and AI agents.', index: true },
    { path: '/forge/', title: 'The Forge | Moon Forge', description: `Burn XEN on ${liveChainNames.join(', ')} through the Moon Forge portal and receive XNT on X1. Zero protocol fee on the burn path.`, index: true, app: true },
    { path: '/missions/', title: 'Missions | Moon Forge', description: 'Claim your weekly XNT after the 48-hour hold, follow vesting, withdraw vested XNT and claim Artifact rebates.', index: true, app: true },
    { path: '/artifacts/', title: 'Artifacts | Moon Forge', description: 'Metaplex Core NFTs forged by the Moon Forge program: half the price stays inside as a floor you take back by recycling, a capped weekly rebate tied to the holder’s own burns (not promised), and an escrow-free native market.', index: true },
    { path: '/nft/', title: 'Artifacts | Moon Forge', description: 'Moon Forge Artifacts (alias of /artifacts/).', index: false, canonical: '/artifacts/' },
    { path: '/marketplace/', title: 'Artifacts | Moon Forge', description: 'The native Artifact market of Moon Forge lives at /artifacts/ (alias).', index: false, canonical: '/artifacts/' },
    { path: '/games/', title: 'Games | Moon Forge', description: 'On-chain XNT games of the Moon Forge program, 18+ only and only where legal: sealed Artifact Duel and Moon Wars, house games with a fixed 2% edge and the Jackpot (shown only while a live house keeper exists), and Be the House. You can lose the whole stake.', index: true },
    { path: '/donate/', title: 'Donate | Moon Forge', description: 'A donation goes to the reward pool, which pays XEN burners through the weekly budget and small running costs (keeper tips). The architect receives nothing from it.', index: true, app: true },
    { path: '/transparency/', title: 'Transparency | Moon Forge', description: 'Program and upgrade authority, live configuration, vaults, lifetime counters, who can do what, every fee and split, key constants and epochs.', index: true },
    { path: '/bot/', title: 'Moon Forge Bot | Moon Forge', description: 'A forkable, open-source bot you run on your own computer: burns XEN only when your rule is met, claims your XNT after the 48-hour hold, optional 18+ games and Artifact alerts, a local A2A interface. Dry run first; your keys stay with you; no payout is promised.', index: true },
    { path: '/whitepaper/', title: 'Whitepaper | Moon Forge', description: 'Problem, flow, scoring and payout, budget rules, games and fairness, Artifacts, fees, trust assumptions and risks of Moon Forge since the final upgrade of 2026-12-16.', index: true },
];

/** Extra sitemap entries (files, not routes). Relative to SITE_URL. */
export const sitemapFiles: readonly string[] = ['llms.txt', 'llms-full.txt', 'agent-card.json', 'epochs/index.json', 'counter.json'];

export const facts = {
    INTERIM, rules, identity, officialLinks, chains, liveChains, epochRules, tiers, fees, artifacts, forgeSplit, artifactRules,
    games, gameRules, notices, disambiguation, position, scale, SCALE_DATE, oldBurns, ageNotice, legacyPilot, STATUS_AS_OF, finalUpgradeBuild, finalUpgradeBuildLine, boundaryNotice, sideChainAnswer, statusDates, chainSupport, identityLine, poolGrowth, quoteFeed, never, notOfficial, xNote, verify, mirrors, mirrorsNote, risks, trust, verifyChecklist, steps,
    faq, keyQa, startQa, whitepaper, routes, sitemapFiles, bot,
} as const;

// ── Drift guard: the identity facts above must equal public/links.json (one source for every surface, T9-30 / X-064) ──
{
    const V = linksJson.verify;
    const live = liveChains.map((c) => c.key).sort().join(',');
    const checks: [string, string, string][] = [
        ['programId', identity.programId, V.programId],
        ['portal', identity.portal, V.portal],
        ['collection', identity.collectionPda, V.collection],
        ['release tag', rules.program, V.release ?? ''],
        ['site', SITE_URL, V.site],
        ['github', GITHUB_URL, V.github],
        ['portal chains', live, [...V.portalChains].sort().join(',')],
    ];
    for (const [what, a, b] of checks) {
        if (a !== b) throw new Error(`src/facts.ts and public/links.json disagree on ${what}: "${a}" vs "${b}"`);
    }
}

export default facts;
