# Transparency notes

A short note per calendar month, written only from public data: the program's accounts and events on X1, the published epoch files, and the public runs of the repository's workflows. No analytics, no private data. Each note can be recomputed by anyone from the sources it names; if a number here and the chain disagree, the chain is right and the note gets an erratum.

Notes are added at the start of each month, newest first. The first note covers November 2026, the month of the final program upgrade.

## Template

```markdown
## <YYYY-MM> (published <YYYY-MM-DD> UTC)

Sources: program events from slot <first> to slot <last>; epoch files <list>; workflow runs <link to the Actions list filtered by date>.

### Pools (UTC month end vs month start)
| | Start | End | In | Out |
|---|---|---|---|---|
| Base pot (`reward_vault`, free balance) | | | | |
| Extra pot (`extra_vault`, free balance from `ExtraState`) | | | | |
| Bankroll (`bankroll_vault`) | | | | |
| Keeper bond (`HouseKeeper`) | | | | |

### Epochs
| Epoch | Published (UTC) | Base budget | Extra budget | Leaves | Claimed by month end | Voided? |
|---|---|---|---|---|---|---|

Operator burns (wallets the project controls, under the operator policy in POLICY-CHANGES.md): <the count, the amount and the epochs of the burns flagged as operator burns or as the proof-plan exception, and what they were paid>.

### Coverage
- Capacity offered vs counted value burned, per week: <table or "no burns">.
- Claims submitted by the keeper within 24 h of the hold ending: <n of m>.

### Missed upkeep (ledger)
| When (UTC) | What was due | What happened | Impact on users | Fixed by |
|---|---|---|---|---|

### The architect's share received
| Source | XNT |
|---|---|
| House games (0.5% of stakes) | |
| P2P rakes (0.5%) | |
| Forges (5%) | |
| Native market (5%) | |
| Total (`stats.to_architect` delta) | |

### Running costs paid by the reward pool (to the keys that run the oracle and the keeper)
| Item | XNT |
|---|---|
| Claim tips (0.002 XNT per claim of at least 0.2 XNT submitted for someone else) and legacy drop tips | |
| The oracle's operating allowance (`EpochPublished.oracle_allowance`) | |
| The house keeper's settle tips (`BetSettled.keeper_tip`) | |
| Total (`stats.keeper_tips` delta) | |

### Running costs paid by the project
| Item | XNT |
|---|---|
| Oracle key: epoch rents, fees (net of rents returned) | |
| Keeper keys: fees | |
| Other (upgrade, bonds posted or returned) | |

### Role changes and incidents
Oracle seat, house keeper, architect payee, authorities: <events seen, or "none">. Health check: <days green, days red, and why>. Incidents: <link to each write-up, or "none">.
```

## Notes

*None yet. The first note (November 2026) is published in the first days of December 2026.*
