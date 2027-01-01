/**
 * Dated interim notices (2026-10-22): what still applies under the live program and the current
 * oracle rules, what is scheduled to change, and when.
 *
 * The flags started at the v2 behaviour; the post-S7 release (2026-12-16) flipped the pause flags and
 * `programUpgraded` once the final upgrade was live. A flag flips only at the moment the change is
 * live on chain (the v3 batch flips `oracleRulesChanged` when the first epoch under the new rules
 * is published; the upgrade batch flips `programUpgraded` when rules detection reads 3), never at
 * merge. Nothing here describes the new rules themselves: the notices only say that the current
 * rule still applies, that it is scheduled to be replaced, and when that is announced.
 * scripts/prerender.mjs (RULES3_LEAK) fails the build when a page or a generated file states a rules-3
 * fact (chips 0, ticket removal, the end date of a current rule) before rules detection reads 3.
 */
export const INTERIM = {
    /** Date of the notice shown with every interim text. */
    noticeDate: '2026-10-22',
    /**
     * Forging and the Genesis claim were paused on this site from 2026-10-22 until the final program upgrade (T3-21). The
     * upgrade is live since 2026-12-16, so both are open again (the post-S7 release sets these to false). Recycling stayed open.
     */
    forgePaused: false,
    genesisClaimPaused: false,
    /** true since the first epoch under the new oracle rules was published (epoch 2, 2026-12-21; planned Sunday 2026-12-20). */
    oracleRulesChanged: true,
    /** true since the final program upgrade went live (2026-12-16, program tag program-2026-11-25). */
    programUpgraded: true,
    /** When the oracle rules changed: announced ahead, then done with the first v3 epoch. */
    rulesChangeWhen: 'done with the first epoch under the v3 rules (epoch 2, published 2026-12-21 13:20 UTC; planned for Sunday 2026-12-20, held 24 hours by the anomaly gate), announced on this site and in the GitHub repository at least one full epoch ahead, with the date and the last publish transaction under the v2 rules',
    /**
     * When the final program upgrade happens (round 4, option B of 2026-10-25: the source and changelog at least 7 days
     * ahead, the binary hash at least 48 hours ahead; this notice said 7 days for the hash until then).
     */
    upgradeWhen: 'live since 2026-12-16 (last-deploy slot 100797580)',
    /** When the upgrade key is burned (IMMUTABILITY.md: a separate, conditional step after the final upgrade). */
    freezeWhen: 'between 2027-01-05 and 2027-01-15, on the published freeze conditions',
} as const;

/**
 * Neutral dated forms (R2/R6c): one disclosure policy for every surface (React pages and src/facts.ts). They say
 * which current rule still applies and when its replacement is published, never what replaces it.
 */
export const NEUTRAL = {
    /** Oracle rules (Artifact boost, Forge Drops). */
    oracleRules: `Forge Drops and the Artifact boost were rules of the v2 oracle and applied to every epoch it built. They were replaced at the oracle rules change (${INTERIM.rulesChangeWhen}); the rules that replace them are published (docs/HOW-IT-WORKS.md, docs/UPGRADE-2026-11.md).`,
    /** Program rules (chips, weekly Artifact chips, arena ticket). */
    programRules: `Chips, the weekly Artifact chips and the arena ticket are rules of the live program and keep working as described until the final upgrade (${INTERIM.upgradeWhen}); what changes is already published in the upgrade changelog (docs/UPGRADE-2026-11.md).`,
    /** Genesis claim deadline while the claim is paused. */
    genesisDeadline: 'Claims close on 31 December 2026 (00:00 UTC on 1 January 2027) under the live program; the published changelog of the final upgrade (2026-12-16) extends it to 31 March 2027 (00:00 UTC on 1 April 2027).',
} as const;

/** Prefix for every interim notice. */
export const DATED = `Notice dated ${INTERIM.noticeDate}`;
