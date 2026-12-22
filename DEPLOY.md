# Deploying Moon Forge

*Status 2026-12-16. Sections 1–6 are the record of the v2 deploy (2026-10-07 and 2026-10-12, tag `program-2026-10-12`) and of how the automation was set up. Section 7 is the final program upgrade, done on 2026-12-16 after its first step, the extension of the program account, on 2026-12-02 (the window of 2026-12-09 was not used; [docs/UPGRADE-2026-11.md](docs/UPGRADE-2026-11.md)). Section 8 is the freeze that follows it.*

Order: **(1) upgrade the X1 program → (2) initialize → (3) deploy EVM portals → (4) start the oracle → (5) seed pools → (6) airdrop list → (7) the final upgrade → (8) burn the upgrade authority after the mainnet proof plan and 14 stable days.**

Tooling: Agave solana-cli / `cargo build-sbf` 3.1.11, anchor-cli 0.32.1, Rust stable (1.94.0 in CI), Node 20+. Build on Linux or WSL in a path without non-ASCII characters (a rustc diagnostics bug crashes on accented paths).

## 1. Upgrade the X1 program to v2 (record, 2026-10-07 and 2026-10-12)

```bash
cargo test -p moon-forge --lib                      # unit tests
bash tests/run-local.sh                             # integration tests (local validator + real Metaplex Core)
cargo build-sbf --manifest-path programs/moon-forge/Cargo.toml   # MAINNET build: never pass --features localnet
sha256sum target/deploy/moon_forge.so               # publish this hash
anchor idl build -p moon_forge -o target/idl/moon_forge.json
```

Costs computed from X1 mainnet rent (2026-10-07) for the v2 binary (845,904 bytes; v1 ProgramData held 375,752 bytes and 2.616 XNT of rent):

| Step | XNT | Refunded? |
|---|---|---|
| Extend ProgramData to the new size (rent 5.889 − 2.616 already deposited) | **3.272** | stays as the program's rent deposit |
| Temporary write buffer | 5.889 | **yes**, automatically, at the end of the same deploy |
| ~850 write transactions × 1,500 lamports | ~0.002 | no |
| On-chain IDL upgrade (optional, ~20 KB compressed) | ~0.14 | no |
| `npm run init` (config, lottery vault, Core collection) | ~0.01 | no |

```bash
URL=https://rpc.mainnet.x1.xyz
KEY=<deploy wallet key file>                        # the upgrade authority at the time
solana program deploy target/deploy/moon_forge.so --program-id 57UE1U1t23ztg2noLp8pcpGW1B1Xw25rLH6ra9Mchea9 \
  --upgrade-authority $KEY -k $KEY -u $URL --with-compute-unit-price 0
anchor idl upgrade --filepath target/idl/moon_forge.json 57UE1U1t23ztg2noLp8pcpGW1B1Xw25rLH6ra9Mchea9 \
  --provider.cluster $URL --provider.wallet $KEY
solana program show 57UE1U1t23ztg2noLp8pcpGW1B1Xw25rLH6ra9Mchea9 -u $URL
```

If a buffer is left behind after a failed attempt: `solana program show --buffers -u $URL` and `solana program close <BUFFER> -u $URL`.

## 2. Initialize (permissionless, values are constants)

```bash
cd oracle && npm install
ORACLE_PRIVATE_KEY="$(cat <deploy wallet key file>)" npm run init   # initialize_v2 + init_artifacts + sweep_legacy
```

## 3. EVM portals

```bash
npm install && npx hardhat test
cp .env.example .env                                 # PRIVATE_KEY of a gas-only deployer
npx hardhat run scripts/deploy_portal.ts --network bsc   # done on exactly five chains: bsc, polygon, avalanche, optimism, base (2026-10-07)
```

Ethereum XEN already has its own path in the XEN ecosystem; Ethereum and PulseChain have no Moon Forge portal. Moon Forge launched with these five chains, and this project adds none. The chain list is open-source oracle configuration, not a program rule: if a community operator who holds the oracle seat ever adds one, it does so with a public notice at least two epochs ahead ([POLICY-CHANGES.md](POLICY-CHANGES.md)), and every epoch file lists the chains it read ([OPERATORS.md](OPERATORS.md#add-a-chain)). A separate instance with its own program, portals and pool is a fork ([FORK.md](FORK.md)). For each chain the portal address and its deployment block are recorded in `deployments/portals.json`, which the oracle reads by default (the repository variables `PORTAL_<CHAIN>` / `START_<CHAIN>` override it). Verify on the explorers: `npx hardhat verify --network <chain> <portal> <xen>`.

## 4. Oracle

- Oracle key `J5CU45Didfq7ng9JHXyxYqN7TwAGjMgEyhUcrV7Aixba`, funded with about 1 XNT; GitHub secret `ORACLE_PRIVATE_KEY`; variable `ORACLE_ENABLED=true`. First run: Actions → "Oracle epoch" → dry run.
- Keeper: GitHub Actions keeper (`KEEPER_ENABLED=true`, secret `KEEPER_PRIVATE_KEY`) and, because scheduled GitHub runs are delayed, an always-on `npm run keeper` elsewhere (any funded key; keeping is permissionless). Since the final upgrade the house keeper is a separate role with its own key and bond (section 7).
- Late or missed runs, the publish window and the operating detail: [OPERATORS.md](OPERATORS.md).

## 5. Seed the pools

- Bankroll: `house_deposit` from the site (Be the House). Max net win per bet = 0.25% of the free bankroll.
- Reward pool: Donate → Reward pool. Each epoch distributes at most 10% of the free pool (the budget plus the oracle's operating allowance, since the final upgrade); the pool also pays claim tips.

## 6. Genesis airdrop

The committed `airdrop.json` is the published list: 444 X1 validator withdraw authorities, set on-chain on 2026-10-12 (no outside supporter qualified, see [docs/SUPPORT.md](docs/SUPPORT.md)). `set_airdrop_root` can be called only once and no instruction can change the root. It was built with:

```bash
node scripts/airdrop/collect-validators.mjs > validators.txt
node scripts/airdrop/collect-donors.mjs > donors.txt
cat donors.txt validators.txt > wallets.txt
node scripts/airdrop/build-airdrop.mjs wallets.txt         # writes frontend/public/airdrop/airdrop.json
```

## 7. The final upgrade (record, 2026-12-16)

Announced on 2026-11-20 with the source, the changelog and the exit table ([docs/UPGRADE-2026-11.md](docs/UPGRADE-2026-11.md)); hashes published by 2026-11-30 16:00 UTC. Specification: [docs/spec/UPGRADE-2026-11.md](docs/spec/UPGRADE-2026-11.md).

### 7.1 Gates before the window

- The build commit `a318c7a` has `bash tests/check-mainnet-guards.sh --final` green (no placeholder value, no published test key), and two clean builds give the same hash (`bash tests/repro-build.sh`): sha256 `4be7e34db410c416a3f97f97896e331c6eabf9ed2ccbbc195fc61fbcce6199b5`, executable hash `802f5769158e5f5198c77abdc66ef45bf7ec7ac40c746575013026852cf61800`.
- The program test workflow is green on that commit; the upgrade rehearsals (`REHEARSAL_MODE=a|b bash tests/run-upgrade.sh`, `bash tests/mainnet-fork.sh` with the build binary) are green.
- The metadata files at `https://turbo-gateway.com/MiZZ0Y4GM4YLtuYLPLfT8zGYJCyUQEKuBhWfm2eR6FU/` answered on two gateways with matching hashes for 7 days.
- The deploy wallet holds at least 15 XNT; the house keeper wallet holds its fees (at least 0.1 XNT). No keeper bond is posted at the upgrade (section 7.4).
- The window is a weekday, 15:00–22:00 UTC, not within 6 hours of Sunday 00:00 UTC, not within 30 minutes of 12:00 or 14:00 UTC, not between an epoch's build and its publication, and not while a Jackpot round is being drawn.
- **Census** (read-only, about 30 minutes before): every open account of the program, the last-deploy slot still 97,511,331 and the program data 1,402,408 bytes (both set by the extension of 2026-12-02, step 1 below; the v2 binary was deployed at slot 85,429,880), both authorities still the architect wallet, the free reward pool (it sets the seat bond), no v1 Prediction round near 12:00 or 14:00 UTC, any epoch published less than 48 hours earlier noted. Published as `1b52baffba0d646ad36614f933bbc34d91ba758cdc7c673f6ae14a8b98ff2fbe`.
- The keeper workflow is paused for the deploy minutes: before step 4 the operator switches the repository variable `KEEPER_ENABLED` off through the GitHub API with the project token (which has Variables write), and sets it back to `true` the same way after the first run (section 7.3). No GitHub web session is needed at the upgrade.

### 7.2 Deploy session (the upgrade authority signs)

```bash
RPC=https://rpc.mainnet.x1.xyz
PROGRAM=57UE1U1t23ztg2noLp8pcpGW1B1Xw25rLH6ra9Mchea9
WALLET=<deploy wallet key file>                # the upgrade and IDL authority before the upgrade
SO=target/deploy/moon_forge.so                 # built from a318c7a
S2_SHA=4be7e34db410c416a3f97f97896e331c6eabf9ed2ccbbc195fc61fbcce6199b5
NEW=$(stat -c %s "$SO")                        # 1,402,408
DEPLOY_KEY=$(solana-keygen pubkey <deploy key file>)  # the address listed in SECURITY.md, Role registry: holds both authorities from the upgrade to the freeze
```

| # | Command | Check before | Check after |
|---|---|---|---|
| 0 | `sha256sum "$SO"`; `solana program show "$PROGRAM" -u "$RPC"`; `solana balance -k "$WALLET" -u "$RPC"` | | sha256 = `$S2_SHA`; last-deploy slot 85,429,880; authority = the architect wallet; data length 992,168; balance ≥ 15 XNT |
| 1 | `solana program extend "$PROGRAM" $((NEW-992168)) -k "$WALLET" -u "$RPC"` | step 0 | data length = `NEW` (permanent and harmless: the old code keeps running). Done on 2026-12-02; on X1 it also moved the last-deploy slot to 97,511,331, so on 2026-12-16 step 0 read that slot and the new length, and step 1 was not sent again |
| 2 | `solana-keygen new --no-bip39-passphrase -o /tmp/buf.json`; `solana program write-buffer "$SO" --buffer /tmp/buf.json --buffer-authority "$WALLET" -k "$WALLET" -u "$RPC"` | step 1 | the buffer address `BUF` |
| 3 | `solana program dump "$BUF" /tmp/buf.so -u "$RPC"`; `head -c "$NEW" /tmp/buf.so \| sha256sum`; `tail -c +$((NEW+1)) /tmp/buf.so \| tr -d '\0' \| wc -c` | | sha256 = `$S2_SHA` and 0 remaining bytes; otherwise abort |
| 4 | `solana program deploy --buffer "$BUF" --program-id "$PROGRAM" --upgrade-authority "$WALLET" -k "$WALLET" -u "$RPC"` | steps 0–3; census younger than 30 minutes; no Jackpot round drawing; `KEEPER_ENABLED` off and no keeper run in progress | a signature (`2eyNvxorCMAtoc52YhcDk95b1Exbh3L2V5fdDybszSziGevxmZgiqbWZdfBNcgMYmGf6txAC272FdouErMZ2moAM`); the buffer rent is back |
| 5 | `solana program show "$PROGRAM" -u "$RPC"`; `solana-verify get-program-hash -u "$RPC" "$PROGRAM"` | | a new last-deploy slot; hash = `802f5769158e5f5198c77abdc66ef45bf7ec7ac40c746575013026852cf61800`; otherwise stop |
| 6 | simulate `init_seat` (not error 101), `create_war` (`SealedJoinRequired`), `place_bet` (`KeeperRequired`) | step 5 | the three expected answers |
| 7 | `anchor idl upgrade --filepath target/idl/moon_forge.json "$PROGRAM" --provider.cluster "$RPC" --provider.wallet "$WALLET"`; `anchor idl fetch "$PROGRAM" --provider.cluster "$RPC" > /tmp/idl.json` | the IDL file sha256 = `9617cd5eaf80168026957ae77396fc72497e9c154de2f55432b0f571e793a72f` | the fetched IDL equals the file (compared as key-sorted JSON) |
| 8 | `anchor idl set-authority --program-id "$PROGRAM" --new-authority "$DEPLOY_KEY" --provider.cluster "$RPC" --provider.wallet "$WALLET"` | step 7 | `anchor idl authority` = `$DEPLOY_KEY` |
| 9 | `solana program set-upgrade-authority "$PROGRAM" --upgrade-authority "$WALLET" --new-upgrade-authority <deploy key file> -u "$RPC"` (the new key signs, so a typo cannot hand the program to an unknown key) | steps 5–8 | upgrade authority = `$DEPLOY_KEY` |
| 10 | `solana program show "$PROGRAM" -u "$RPC"`; `anchor idl authority "$PROGRAM" --provider.cluster "$RPC"` | | both = `$DEPLOY_KEY`; the session copy of the deploy key file is deleted (`shred -u`); the key stays offline, never in GitHub |

**Abort rules.** Before step 4 any failed check aborts: `solana program close "$BUF" -k "$WALLET" -u "$RPC"` returns the buffer rent and the program is unchanged; retry another day from step 0. If step 4 fails, check `solana program show`: with the last-deploy slot still the one read at step 0 (97,511,331 on 2026-12-16), close the buffer; never deploy twice without that check. If step 5 shows another hash, stop: steps 6–10 and the first run do not happen until the cause is published. If steps 6–8 show a defect, the authorities do not move and the site stays paused; the fix is a corrective upgrade with the full rehearsal, or, only before `init_seat`, redeploying the dumped v2 binary (zero-stripped sha256 `7a990932739954802d4df9bc9b284a71e6ab430b123b94d4135f542c71f86a1d`) from a fresh buffer. If step 7 is refused because the IDL is larger than the account (16,214 bytes usable; the build IDL is about 11.9 KB), run `anchor idl close` and then `anchor idl init` with the same file before step 8. Account state is never rolled back.

### 7.3 First run (permissionless, or signed by the architect wallet and the new payee for `set_architect`, and by the new payee for `lock_collection_royalties`)

Until `init_extra` exists, `recycle_artifact` and `reclaim_orphan` are refused (they read the new `ExtraState` account) and so is forging; the gap lasts from the deploy (step 4) to `init_extra` below, within about 2 hours ([docs/UPGRADE-2026-11.md](docs/UPGRADE-2026-11.md#4-what-happens-to-each-kind-of-account-exit-windows)). In this order: `refresh_collection_uri`; `set_architect(HLuvdSgg4Y5xb3GdG2MpK973kE8q7viM1PuXDnNFqwxc)` signed by the architect wallet and the new payee; `lock_collection_royalties` signed by the new payee (the client refuses unless `Config.architect` is that key); `init_seat` (bond max(1 XNT, 10% of the free reward pool)); `init_extra` (before any forge). The client is `node scripts/upgrade/s7.mjs` (dry run first, then `--send --mainnet`; commands in [scripts/upgrade/README.md](scripts/upgrade/README.md)). No `arm_keeper` and no `take_keeper` run in the first run (section 7.4). Then `KEEPER_ENABLED` is set back to `true` (section 7.1), the site, the kit (with the new IDL and its sha256), the oracle and the keeper are released, and the transactions are recorded in [docs/UPGRADE-2026-11.md](docs/UPGRADE-2026-11.md#8-execution-record). The keeper workflow keeps running with its key and no seat: `npm run keeper -- --once` reports the role "no-seat". The site shows house games (Coin Flip, High-Low, Void Rush) and the Jackpot only while the chain shows a live keeper (section 7.4), so they stay hidden while no keeper is armed; sealed Duels and sealed Moon Wars are on the site with real XNT and need no keeper; Predictions stay off the site and the kit.

### 7.4 The house keeper: not armed at the upgrade

The house keeper is not armed at the upgrade and no keeper bond is posted (project decision of 2026-10-25). The reason: while no keeper runs, anyone can place house bets that nobody anchors; each is refunded in full after about 3 minutes, and the bond pays the 1.5% placement edge and forfeits the rest of the stake, so a bond posted with no keeper running could be drained at no cost. With no `HouseKeeper` account the program accepts no house bet (`place_bet_v2` needs the seat), and a Jackpot round that ends refunds every entry with no penalty, so nothing can be drained.

Until 2026-12-16 00:00 UTC (`KEEPER_OPEN_TS`) only `INITIAL_KEEPER`, the key compiled into the build, can create the seat; from then, if the seat was never created, anyone may create it with its own hash chain and a bond of at least 20 XNT (`npm run keeper-arm -- --deposit 20 --yes`, [OPERATORS.md](OPERATORS.md#becoming-the-house-keeper)); every other rule is unchanged, and a seat that exists is never affected. The project arms it later, and only once a keeper has run continuously with that key for at least 24 hours (an always-on loop outside GitHub Actions; a GitHub cron fires too rarely to anchor every bet within 3 minutes): fund the keeper wallet with the bond (at least 20 XNT) plus 0.1 XNT (its bond can come only from project wallets: the architect payee's income or the deploy wallet's reserve, moved from role to role in public), then `node scripts/upgrade/s7.mjs --arm-keeper --payee <payee> --keeper <INITIAL_KEEPER> --continuous-keeper-since <ISO UTC> --keeper-key <file>` (dry run, then `--send --mainnet`; it refuses a start less than 24 hours old). `arm_keeper` needs no upgrade authority, so this also works after the freeze. Then `npm run keeper -- --once` on that keeper must report the role "holder", and the census with `--keeper-armed` must be green. The site then lists house games and the Jackpot while the chain shows a live keeper, re-read from X1 every 30 seconds, never from a setting: the seat exists and names a key, its hash chain has positions left, its bond is at least 20 XNT, it has not announced a withdrawal, it acted within 28 days, the Jackpot backlog is within limits, and the pending bets meet the published service levels (anchor within 150 slots, reveal within about 10 minutes, nothing already refundable). A failed read shows nothing, and the page says which check failed and how anyone can become the keeper. After any later `keeper-take`, `npm run keeper -- --once` must report the role "holder" again. No such keeper is scheduled: the project's own keeper runs on GitHub Actions, which is not continuous. If project wallets do not hold the bond, the project does not arm the keeper; from 2026-12-16 00:00 UTC anyone else may create the seat, at the risk of its own bond (every stall is paid to the player from it, and anyone can replace a keeper idle for 28 days with `take_keeper`). Either way the exits of bets and entries made before stay available.

## 8. The freeze (after the final upgrade)

Conditions and dates: [IMMUTABILITY.md](IMMUTABILITY.md#when-the-upgrade-authority-will-be-burned): the mainnet proof plan complete ([docs/PROOF-2026-11.md](docs/PROOF-2026-11.md)) and 14 consecutive stable days; earliest 2027-01-05, no later than 2027-01-15. One session, signed by the deploy key. The client is `node scripts/upgrade/s9.mjs --deploy-key <deploy key address> --expect-deploy-slot <slot of the upgrade>` (dry run first, then the same with `--deploy-key-file <deploy key file> --send --mainnet`): it checks that the program still runs the published binary and that the on-chain IDL is the final one, then sends one transaction that erases the IDL authority and sets the upgrade authority to none, so both go together or neither does ([scripts/upgrade/README.md](scripts/upgrade/README.md)). The same two changes with the command-line tools:

```bash
URL=https://rpc.mainnet.x1.xyz
PROGRAM=57UE1U1t23ztg2noLp8pcpGW1B1Xw25rLH6ra9Mchea9
solana-verify get-program-hash -u $URL $PROGRAM            # = the published executable hash; otherwise stop
# only if the IDL text changed since the upgrade:
# anchor idl upgrade --filepath target/idl/moon_forge.json $PROGRAM --provider.cluster $URL --provider.wallet <deploy key file>
node scripts/upgrade/s9.mjs --deploy-key <deploy key> --expect-deploy-slot <S6 slot>          # dry run: every check green
node scripts/upgrade/s9.mjs --deploy-key <deploy key> --expect-deploy-slot <S6 slot> --deploy-key-file <deploy key file> --send --mainnet
# one transaction: anchor IDL SetAuthority(11111111111111111111111111111111) + loader SetAuthority(none), the same effect as
# anchor idl erase-authority + solana program set-upgrade-authority --final, but both together or neither
solana program show $PROGRAM -u $URL                       # Authority: none
anchor idl authority $PROGRAM --provider.cluster $URL      # no authority
```

After this nothing in the program can change, including fees and every bound. In the same session, in this order: the freeze signature(s) and the executable hash are published in the freeze record (`docs/FREEZE-RECORD.md`), SECURITY.md, IMMUTABILITY.md, the README, `llms.txt`, `llms-full.txt` and the agent card; then the repository variable `PAT_EXPIRES` is deleted through the GitHub API (so the health check keeps no lasting warning about a token), and the API confirms that `GATE_BLOCK` is not set. No token is revoked at the freeze: the push token is no longer used and expires by itself, and the emergency token stays offline and unused. The health check then expects no authority and alerts if one ever reappears; the deploy key holds no power over the program any more.
