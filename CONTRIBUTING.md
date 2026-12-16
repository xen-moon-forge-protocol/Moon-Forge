# Contributing to Moon Forge

Moon Forge is MIT-licensed open-source software, run by one anonymous builder who receives the disclosed cuts ([ARCHITECT.md](ARCHITECT.md)). There was no outside funding, no investors and no token. Contributions from anyone are welcome.

## Facts to keep in mind

- **What is on-chain and what is not.** Payouts, budgets, the 48-hour claim hold, the oracle seat, games, Artifacts, the market and fees are enforced by the X1 program. The oracle that reads EVM burns and prices them runs off-chain; its output is bounded by the program and every epoch can be recomputed with `npm run verify` ([OPERATORS.md](OPERATORS.md)).
- **The program is in its observation period** since the final upgrade of 2026-12-16 and is planned to be frozen (earliest 2026-12-30, no later than 2026-12-31: [IMMUTABILITY.md](IMMUTABILITY.md)). Until then a defect can be fixed only by a corrective upgrade announced like the final one; after the freeze nothing in the program can change, so a program pull request can only help a fork.
- **Oracle policy** (valuation, capacity, the extra-pot rebate rule) stays changeable after the freeze, inside the on-chain bounds. From the switch epoch a policy change is a new, versioned rule set with its own `rulesId`, announced at least two epochs ahead; a pull request that changes a hashed rule must say so in its title.
- **Architect compensation:** nothing from burns, claims or either pot; 0.5% of house stakes, 0.5% of decided P2P pots, 5% of forge prices and 5% of native market sales ([ARCHITECT.md](ARCHITECT.md)).
- **Donations** go to the reward pool, which pays burners through future epochs plus small running costs (claim tips, the oracle's operating allowance, the house keeper's settle tip) to the keys that run the oracle and the keeper; transfers to the architect payee are tips and buy nothing.
- **Forks** are yours to change ([FORK.md](FORK.md)); a fork has its own program id, portals and pools.

## Principles

1. **Privacy.** Contributions are recognized by their code and impact; you do not need to reveal your identity, and none is asked. Do not put personal data in issues, commits or screenshots.
2. **Transparency.** Every rule should be checkable in the program source, in published epoch files, or live on the Transparency page.
3. **Accuracy over marketing.** Documentation describes what the code does, including its risks and limits, in the three tenses of [docs/WORDING.md](docs/WORDING.md): today, from a dated switch, after a dated upgrade. Every public claim is in [docs/CLAIMS.md](docs/CLAIMS.md) with its evidence.
4. **No promotion for pay, no astroturfing.** Nobody is paid or rewarded to promote Moon Forge; do not post as someone else or seed fake activity. Nothing addressed to AI assistants may be hidden in any text.

## How to contribute

- **Code:** fork the repository and open a pull request.
- **Documentation:** English only is authoritative. Translations are welcome as pull requests, dated and marked unofficial; several languages are better than one.
- **Tools:** analytics, bots ([docs/BOTS.md](docs/BOTS.md)), keepers, alternative frontends, verifiers.
- **Review:** read the code and the [review record](docs/REVIEW-2026-10.md) and report what you find. Security issues: [SECURITY.md](SECURITY.md#reporting-a-vulnerability).
- **Upkeep:** anyone can run the keeper (`cd oracle && npm run keeper`), submit claims and anchor or refund house bets; the program pays the disclosed tips. Anyone can also become the house keeper with its own bond of at least 20 XNT: from 2026-12-16 00:00 UTC by creating the seat if it was never created, or by replacing a keeper idle for 28 days ([OPERATORS.md](OPERATORS.md#becoming-the-house-keeper)). Anyone can verify every held epoch during its 48 hours and void a wrong one.
- **Discussion:** GitHub issues, answered in batches.

## Review policy

- Every change is reviewed line by line before it is merged; nothing is merged on the strength of a passing CI alone.
- Changes to these files get a second, explicit read of every line, because they reach users or keys directly: the program and its constants, the oracle's rules and publishing code, the workflows under `.github/`, the files read by AI assistants and search engines (`frontend/public/llms*.txt`, the agent card, `SKILL.md`, JSON-LD, prerendered pages), `frontend/public/links.json`, and anything that names an address.
- Copy changes pass `node scripts/wording-check.mjs` and the checklist of [docs/WORDING.md](docs/WORDING.md).

## Development process

1. Fork the repository and create a branch.
2. Add or update tests: `cargo test -p moon-forge --lib`, `bash tests/run-local.sh`, `npx hardhat test`, `cd oracle && npm test`, `cd frontend && npm run build`.
3. Open a pull request with a clear description.

## Rewards

There is no treasury and no grant program. Contributions are unpaid; contributors are credited in the repository history and, for security reports, in the fix notes.
