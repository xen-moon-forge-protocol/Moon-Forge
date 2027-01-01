/**
 * Health-check rules (no network): weekly epoch timing, wallet runway, vault solvency and 24 h drops,
 * reserved accounting, price divergence, RPC probes, keeper freshness, Pages consistency, privileged state.
 *   npx ts-node test/health.test.ts
 */
import assert from "assert";
import bs58 from "bs58";
import {
  authorityVerdict, automationVerdict, backlogVerdict, bankrollDayVerdict, divergence, EpochAccount, epochJobVerdict, epochOverdue, epochVerdict, expectedReserved, freshCandleClose,
  EXPIRED_BET_RED_H, keeperFreshnessVerdict, keeperWalletVerdict, LAMPORTS, lpExitExplained, oracleRoleVerdict, oracleWalletVerdict, pagesVerdict,
  parseProgramData, patVerdict, priceVerdict, reservedVerdict, rpcVerdict, runway, slotAgeH, slotStart, solvencyVerdict, statsDelta, vaultDropVerdict,
  chainHeadOf, detectionVerdict, dispatchVerdict, EpochFileRef, EpochOnChain, escrowVerdict, ExtraEpochView, extraPotVerdicts, ExtraStateView,
  K5History, k5Verdict, KEEPER_DEAD_DELAY_S, KEEPER_STALL_SLOTS, keeperBondVerdict, keeperSeatVerdict, keeperSlaVerdict, LIVE_PROGRAM_TAG,
  naUntilUpgrade, oracleSeatVerdict, parseIdlAuthority, parseRulesMarker, pinVerdict, reconcileVerdict, SITE_GRACE_S, siteRulesVerdict,
  streakVerdict, utcDay, VerificationFile, verificationVerdict, x1RpcVerdict, keeperRevealVerdict, REVEAL_STALL_RED_SLOTS, REVEAL_STALL_WARN_SLOTS,
  epochCostsOf, gatewayHistoryNext, gatewayVerdict, GATEWAY_LOSS_HOURS, GATEWAY_LOSS_RUNS, lostPaths,
  FEATURE_PROGRAM, simd0500Verdict,
} from "../src/health-rules";
import { keccak } from "../src/merkle";

const X = LAMPORTS;
const X_ = 1_000_000_000n;
const SUNDAY = Date.UTC(2026, 9, 18) / 1000; // 2026-10-18 00:00 UTC, a Sunday
let n = 0;
const t = (name: string, fn: () => void) => { fn(); n++; console.log(`  ok  ${name}`); };

// ── weekly epoch ─────────────────────────────────────────────────────────────
t("slotStart is the Sunday 00:00 UTC that contains now", () => {
  assert.equal(slotStart(SUNDAY), SUNDAY);
  assert.equal(slotStart(SUNDAY + 3 * 86_400 + 5), SUNDAY);
  assert.equal(slotStart(SUNDAY + 7 * 86_400), SUNDAY + 7 * 86_400);
});
t("overdue only after 48 h into a slot with nothing published since it opened", () => {
  assert.equal(epochOverdue(SUNDAY - 1, SUNDAY + 47 * 3600), false, "inside the grace window");
  assert.equal(epochOverdue(SUNDAY - 1, SUNDAY + 49 * 3600), true, "past the grace window");
  assert.equal(epochOverdue(SUNDAY + 5000, SUNDAY + 49 * 3600), false, "published in this slot");
  assert.equal(epochOverdue(0, SUNDAY + 49 * 3600), true, "never published");
});
t("late epoch with burns waiting is red; a quiet week only warns; unknown warns", () => {
  const late = SUNDAY + 60 * 3600;
  assert.equal(epochVerdict(1, SUNDAY - 1, late, 3, "Optimism (3)").state, "fail");
  assert.match(epochVerdict(1, SUNDAY - 1, late, 3, "Optimism (3)").detail, /3 burn\(s\) waiting on Optimism.*no oracle run finished in this slot/);
  assert.equal(epochVerdict(1, SUNDAY - 1, late, 0).state, "warn");
  assert.equal(epochVerdict(1, SUNDAY - 1, late, null).state, "warn");
  assert.equal(epochVerdict(1, SUNDAY - 1, SUNDAY + 10 * 3600, 5).state, "ok", "burns waiting but the slot is young");
});
t("burns waiting that a successful oracle run of this slot left unpaid (dust, no market) only warn", () => {
  const late = SUNDAY + 60 * 3600;
  const ok = { ok: true, at: SUNDAY + 2 * 3600 }, failed = { ok: false, at: SUNDAY + 2 * 3600 }, lastWeek = { ok: true, at: SUNDAY - 3 * 86_400 };
  assert.equal(epochVerdict(1, SUNDAY - 1, late, 1, "Base (1)", ok).state, "warn", "the oracle saw them and published nothing");
  assert.match(epochVerdict(1, SUNDAY - 1, late, 1, "Base (1)", ok).detail, /published nothing/);
  assert.equal(epochVerdict(1, SUNDAY - 1, late, 1, "Base (1)", failed).state, "fail", "the run in this slot failed");
  assert.match(epochVerdict(1, SUNDAY - 1, late, 1, "Base (1)", failed).detail, /run in this slot failed/);
  assert.equal(epochVerdict(1, SUNDAY - 1, late, 1, "Base (1)", lastWeek).state, "fail", "last week's run does not count");
  assert.equal(epochVerdict(1, SUNDAY - 1, late, 0, "", ok).state, "warn", "quiet week");
});

// ── wallets ──────────────────────────────────────────────────────────────────
t("runway uses the mean of the measured costs, else the fallback", () => {
  assert.deepEqual(runway(1 * X, [0.01 * X, 0.03 * X], 0.1 * X), { epochs: 50, cost: 0.02 * X });
  assert.deepEqual(runway(1 * X, [0, 0], 0.1 * X), { epochs: 10, cost: 0.1 * X });
});
t("oracle wallet: red below 4 epochs or the 0.05 XNT floor, warn below 12", () => {
  assert.equal(oracleWalletVerdict(0.49 * X, [0.008 * X], 0.05 * X).state, "ok");
  assert.equal(oracleWalletVerdict(0.08 * X, [0.008 * X], 0.05 * X).state, "warn", "10 epochs of runway");
  assert.equal(oracleWalletVerdict(0.03 * X, [0.001 * X], 0.05 * X).state, "fail", "below the floor");
  assert.equal(oracleWalletVerdict(0.3 * X, [0.1 * X], 0.05 * X).state, "fail", "3 epochs of runway");
  assert.match(oracleWalletVerdict(0.3 * X, [], 0.05 * X).detail, /estimated/);
});
t("epoch costs: weekly publications keep the fixed [−1 h, +6 h] window; plain transfers never count", () => {
  const W = 7 * 86_400, T0 = SUNDAY + 3600;
  const pubs = [{ epoch: 1, at: T0 }, { epoch: 2, at: T0 + W }, { epoch: 3, at: T0 + 2 * W }];
  const tx = (dt: number, spent: number, program = true) => ({ blockTime: T0 + W + dt, spent, program });
  const costs = epochCostsOf(pubs, [
    tx(-3600, 10), tx(-3601, 1_000), // 1 h before epoch 2: counted; a second earlier: no publication run
    tx(0, 2_331_600), tx(60, 5_000), tx(6 * 3600, 7), tx(6 * 3600 + 1, 100_000), // the run, its last second, then nothing
    tx(120, 49_000_000_000, false), tx(130, -230_000_000, false), // a withdrawal and a top-up: the balance, not the cost
  ], [2, 3]);
  assert.deepEqual(costs, [10 + 2_331_600 + 5_000 + 7, 0]);
  // the same transactions under the old rule (every transaction inside [createdAt − 1 h, createdAt + 6 h]) minus the transfers
  const old = (at: number, list: { blockTime: number; spent: number; program: boolean }[]) =>
    list.filter((x) => x.program && x.blockTime >= at - 3600 && x.blockTime <= at + 6 * 3600).reduce((s, x) => s + x.spent, 0);
  const list = [tx(-3600, 10), tx(0, 2_331_600), tx(60, 5_000), tx(6 * 3600, 7)];
  assert.equal(epochCostsOf(pubs, list, [2])[0], old(T0 + W, list), "identical to the fixed window when publications are a week apart");
});
t("epoch costs on a local validator (epochs seconds apart): each run keeps only its own transactions, once", () => {
  // e2e-oracle-v3.sh: epochs 2-5 published within ~6 minutes; the harness sweeps and refills the wallet with plain transfers
  const pubs = [{ epoch: 1, at: 1000 }, { epoch: 2, at: 1240 }, { epoch: 3, at: 1300 }, { epoch: 4, at: 1500 }, { epoch: 5, at: 1600 }];
  const txs = [
    { blockTime: 1100, spent: 5_000, program: true }, // a keeper helper after epoch 1: epoch 1's run, not counted below
    { blockTime: 1230, spent: 49_745_000_000, program: false }, // the harness sweep before epoch 2
    { blockTime: 1240, spent: -49_995_000, program: true }, // epoch 2's publish with the D-47 allowance
    { blockTime: 1301, spent: -49_995_000, program: true }, { blockTime: 1310, spent: 2_000_000, program: true }, // epoch 3 + extra
    { blockTime: 1490, spent: -225_000_000, program: false }, // the harness top-up before epoch 4
    { blockTime: 1500, spent: -19_995_000, program: true }, { blockTime: 1601, spent: -19_995_000, program: true },
  ];
  const costs = epochCostsOf(pubs, txs, [2, 3, 4, 5]);
  assert.deepEqual(costs, [-49_995_000, -47_995_000, -19_995_000, -19_995_000]);
  // no positive sample: the runway falls back to the estimate (self-funded by D-47), never to a sweep of 49.7 XNT
  assert.equal(oracleWalletVerdict(0.2556 * X, costs, 0.02 * X).state, "ok");
  assert.match(oracleWalletVerdict(0.2556 * X, costs, 0.02 * X).detail, /estimated/);
  // a real cost still turns it red: a run that spends 0.1 XNT on a 0.2556 XNT wallet is under 4 epochs of runway
  assert.equal(oracleWalletVerdict(0.2556 * X, epochCostsOf(pubs, [{ blockTime: 1601, spent: 100_000_000, program: true }], [5]), 0.02 * X).state, "fail");
});
t("keeper wallet thresholds", () => {
  assert.equal(keeperWalletVerdict(0.04 * X).state, "fail");
  assert.equal(keeperWalletVerdict(0.1 * X).state, "warn");
  assert.equal(keeperWalletVerdict(0.5 * X).state, "ok");
});
t("SIMD-0500 gate", () => {
  const dk = "DGeGqSjsdWK385DmFYmy2ZKpoebEur3ZQrSiVPn6Ah7X";
  const active = Buffer.alloc(9); active[0] = 1; active.writeBigUInt64LE(123n, 1);
  assert.equal(simd0500Verdict(null, dk).state, "ok");
  assert.equal(simd0500Verdict({ owner: FEATURE_PROGRAM, data: Uint8Array.from([0]) }, dk).state, "warn");
  const on = simd0500Verdict({ owner: FEATURE_PROGRAM, data: active }, dk);
  assert.equal(on.state, "fail");
  assert.match(on.detail, /slot 123/);
  assert.equal(simd0500Verdict({ owner: dk, data: active }, dk).state, "warn");
  // after the freeze the gate no longer matters
  assert.equal(simd0500Verdict({ owner: FEATURE_PROGRAM, data: active }, null).state, "ok");
});

// ── vaults ───────────────────────────────────────────────────────────────────
t("solvency: lamports − rent must cover the reserve; below rent is red", () => {
  assert.equal(solvencyVerdict("reward pool", 10 * X, 0.001 * X, 1 * X).state, "ok");
  assert.equal(solvencyVerdict("reward pool", 1 * X, 0.001 * X, 1 * X).state, "fail");
  assert.equal(solvencyVerdict("lottery vault", 0.0005 * X, 0.001 * X, 0).state, "fail");
});
t("reserved accounting: exact match ok, small drift warns, larger drift fails", () => {
  assert.equal(reservedVerdict(5n * 10n ** 9n, 5n * 10n ** 9n).state, "ok");
  assert.equal(reservedVerdict(5n * 10n ** 9n, 5n * 10n ** 9n + 10_000_000n).state, "warn", "0.2% off");
  assert.equal(reservedVerdict(5n * 10n ** 9n, 6n * 10n ** 9n).state, "fail");
  assert.equal(reservedVerdict(0n, 500_000n).state, "warn", "0.0005 XNT off at zero expected");
});
t("24 h drop: red above 20% unexplained, ok when claims/prizes explain it or no fresh snapshot", () => {
  const prev = { lamports: 10 * X, at: 1000 };
  const now = 1000 + 24 * 3600;
  assert.equal(vaultDropVerdict("reward pool 24h", 7 * X, prev, 0, now).state, "fail");
  assert.equal(vaultDropVerdict("reward pool 24h", 7 * X, prev, 2.5 * X, now).state, "ok", "claims explain 2.5 XNT");
  assert.equal(vaultDropVerdict("reward pool 24h", 8.5 * X, prev, 0, now).state, "ok", "15% drop");
  assert.equal(vaultDropVerdict("reward pool 24h", 1 * X, prev, 0, 1000 + 40 * 3600).state, "ok", "snapshot too old to compare");
  assert.equal(vaultDropVerdict("reward pool 24h", 1 * X, null, 0, now).state, "ok");
  assert.equal(vaultDropVerdict("reward pool 24h", 12 * X, prev, 0, now).state, "ok", "growth");
});
t("bankroll day reference: 10% = breaker (warn), 20% = red, other day = ok", () => {
  const now = 1_800_000_000;
  const today = Math.floor(now / 86_400);
  assert.equal(bankrollDayVerdict(0.95 * X, 1 * X, today, now).state, "ok");
  assert.equal(bankrollDayVerdict(0.85 * X, 1 * X, today, now).state, "warn");
  assert.equal(bankrollDayVerdict(0.7 * X, 1 * X, today, now).state, "fail");
  assert.equal(bankrollDayVerdict(0.7 * X, 1 * X, today - 1, now).state, "ok");
});

// ── prices ───────────────────────────────────────────────────────────────────
t("oracle epoch job: a failed announcement after a published epoch is amber, any other failure red", () => {
  const steps = (failed: string[]) => ["Build / publish epoch", "Commit epoch files", "Announce the epoch on the project's channels", "Publish the extra epoch (upgraded program only)"]
    .map((name) => ({ name, conclusion: failed.includes(name) ? "failure" : "success" }));
  assert.deepEqual(epochJobVerdict({ conclusion: "success", steps: steps([]) }), { state: "ok", note: "" });
  // the run of 2026-12-27: the job failed, its only failed step was the announcement
  const a = epochJobVerdict({ conclusion: "failure", steps: steps(["Announce the epoch on the project's channels"]) });
  assert.equal(a.state, "warn");
  assert.match(a.note, /published and committed; only the announcement step failed/);
  // the same with the step marked continue-on-error: the job succeeds, the failed step still shows
  assert.equal(epochJobVerdict({ conclusion: "success", steps: steps(["Announce the epoch on the project's channels"]) }).state, "warn");
  const b = epochJobVerdict({ conclusion: "failure", steps: steps(["Build / publish epoch"]) });
  assert.equal(b.state, "fail");
  assert.match(b.note, /failed step: Build \/ publish epoch/);
  assert.equal(epochJobVerdict({ conclusion: "failure", steps: steps(["Commit epoch files", "Announce the epoch on the project's channels"]) }).state, "fail", "a second failed step is red");
  assert.equal(epochJobVerdict({ conclusion: "failure" }).state, "fail", "a failed job with no step listed is red");
  assert.equal(epochJobVerdict({ conclusion: "timed_out", steps: steps([]) }).state, "fail");
});

t("XNT candle: only a recent hour candle is a price source", () => {
  const now = 1_800_000_000, hour = now - (now % 3_600);
  assert.equal(freshCandleClose([hour, 1, 1, 1, 0.1042, 5], now), 0.1042, "the running hour");
  assert.equal(freshCandleClose([hour - 3 * 3_600, 1, 1, 1, 0.11, 5], now), 0.11, "closed under 3 h ago");
  // 2026-12-31: the newest candle was of 2026-12-23 23:00 UTC at $0.1195 while the live sources read $0.1033..$0.1042
  assert.equal(freshCandleClose([now - 8 * 86_400, 1, 1, 1, 0.1195, 118], now), null, "a candle from 8 days ago");
  assert.equal(freshCandleClose(undefined, now), null);
  assert.equal(freshCandleClose([hour, 1, 1, 1, 0, 5], now), null);
  const v = priceVerdict({ "XDEX on-chain TWAP": 0.1042, x1report: 0.1033, "XDEX API": 0.1033, "GeckoTerminal candle (none for the last 3 h)": null }, 5);
  assert.equal(v.state, "ok");
  assert.match(v.detail, /unavailable: GeckoTerminal candle \(none for the last 3 h\)/);
});

t("divergence is the largest deviation from the median", () => {
  assert.ok(Math.abs(divergence([1, 1, 1.1]) - 0.1) < 1e-9, `${divergence([1, 1, 1.1])} should be 0.1`); // float: (1.1 - 1) / 1 is not exactly 0.1
  assert.equal(divergence([0.19]), 0);
  assert.equal(divergence([0.19, 0, 0.19]), 0, "zeros are ignored");
});
t("price sources: >5% apart is red, one source only warns, 4 agreeing sources ok", () => {
  assert.equal(priceVerdict({ a: 0.185, b: 0.186, c: 0.184, d: 0.1855 }).state, "ok");
  assert.equal(priceVerdict({ a: 0.185, b: 0.266, c: 0.184 }).state, "fail", "GeckoTerminal USD bug (+37%)");
  assert.equal(priceVerdict({ a: 0.185, b: null, c: null }).state, "warn");
  assert.match(priceVerdict({ a: 0.185, b: null, c: 0.186 }).detail, /unavailable: b/);
});

// ── EVM RPCs ─────────────────────────────────────────────────────────────────
t("rpc verdict: fresh primary ok, fallback in use warns, single survivor warns, none red, stale red", () => {
  const ok = (host: string, ageS = 10) => ({ host, ok: true, ageS, code: true });
  const down = (host: string) => ({ host, ok: false, error: "ECONNREFUSED" });
  assert.equal(rpcVerdict("Base", [ok("a"), ok("b")]).state, "ok");
  assert.equal(rpcVerdict("Base", [down("a"), ok("b")]).state, "warn");
  assert.match(rpcVerdict("Base", [down("a"), ok("b")]).detail, /fallback #2 b/);
  assert.equal(rpcVerdict("Base", [ok("a"), down("b")]).state, "warn", "only one answers");
  assert.equal(rpcVerdict("Base", [down("a"), down("b")]).state, "fail");
  assert.equal(rpcVerdict("Base", [ok("a", 3600), down("b")]).state, "fail", "stale head");
  assert.equal(rpcVerdict("Base", [{ host: "a", ok: true, ageS: 5, code: false }]).state, "fail", "no portal code");
  assert.equal(rpcVerdict("Avalanche", [ok("a")]).state, "ok", "single configured RPC that works");
});

// ── automation ───────────────────────────────────────────────────────────────
t("keeper freshness: ok under 12 h, warn to 24 h (cron gaps of hours are normal), red after", () => {
  assert.equal(keeperFreshnessVerdict(11).state, "ok");
  assert.equal(keeperFreshnessVerdict(13).state, "warn");
  assert.equal(keeperFreshnessVerdict(25).state, "fail");
});
t("expired house bets: hours since the target slot at 400 ms per slot; red only past the keeper's usual gap", () => {
  assert.equal(slotAgeH(9000, 0), 1);
  assert.equal(slotAgeH(100, 200), 0, "target in the future");
  assert.ok(slotAgeH(13 * 9000, 0) > EXPIRED_BET_RED_H);
  assert.ok(slotAgeH(2 * 9000, 0) < EXPIRED_BET_RED_H, "two hours: the keeper has simply not passed yet");
});
t("PAT expiry never fails", () => {
  assert.equal(patVerdict(undefined, 0), null);
  assert.equal(patVerdict("2026-11-06", Date.UTC(2026, 10, 1) / 1000)!.state, "warn");
  assert.equal(patVerdict("2026-11-06", Date.UTC(2026, 9, 1) / 1000)!.state, "ok");
  assert.equal(patVerdict("soon", 0)!.state, "warn");
});

// ── Pages vs chain ───────────────────────────────────────────────────────────
t("pages: every on-chain epoch indexed with the same root/dataHash and the newest file served", () => {
  const e1 = { epoch: 1, root: "aa", dataHash: "bb" }, e2 = { epoch: 2, root: "cc", dataHash: "dd" };
  assert.equal(pagesVerdict([e1, e2], [e1, e2], e2).state, "ok");
  assert.equal(pagesVerdict([e1, e2], [e1], e2).state, "fail", "epoch 2 missing from index");
  assert.equal(pagesVerdict([e1, e2], [e1, { ...e2, root: "xx" }], e2).state, "fail", "root differs");
  assert.equal(pagesVerdict([e1, e2], [e1, e2], null).state, "fail", "file not served");
  assert.equal(pagesVerdict([e1, e2], [e1, e2], { ...e2, dataHash: "zz" }).state, "fail", "served file differs");
  assert.equal(pagesVerdict([e1], null, e1).state, "fail", "no index");
  assert.equal(pagesVerdict([e1], [e1, e2], e1).state, "fail", "index lists an epoch not on-chain");
  assert.equal(pagesVerdict([], [], null).state, "ok", "nothing published yet");
});

// ── privileged state ─────────────────────────────────────────────────────────
t("oracle key and hand-over", () => {
  const D = "11111111111111111111111111111111";
  assert.equal(oracleRoleVerdict("J5", "J5", D, D).state, "ok");
  assert.equal(oracleRoleVerdict("Ev", "J5", D, D).state, "fail");
  assert.equal(oracleRoleVerdict("J5", "J5", "New", D).state, "fail");
});
t("program authority: architect or none ok; change red; redeploy warns", () => {
  const A = "7PuG";
  assert.equal(authorityVerdict({ authority: A, lastDeploySlot: 1 }, null, A).state, "ok");
  assert.equal(authorityVerdict({ authority: null, lastDeploySlot: 1 }, null, A).state, "ok", "burned");
  assert.equal(authorityVerdict({ authority: "Mallory", lastDeploySlot: 1 }, null, A).state, "fail");
  assert.equal(authorityVerdict({ authority: null, lastDeploySlot: 1 }, { authority: A, lastDeploySlot: 1 }, A).state, "fail", "changed since yesterday (even to none)");
  assert.equal(authorityVerdict({ authority: A, lastDeploySlot: 2 }, { authority: A, lastDeploySlot: 1 }, A).state, "warn", "redeployed");
});
t("keeper backlog: money-losing items red, late items warn", () => {
  assert.equal(backlogVerdict([], []).state, "ok");
  assert.equal(backlogVerdict([], ["war x waiting to start"]).state, "warn");
  assert.equal(backlogVerdict(["2 house bet(s) past their settle window"], []).state, "fail");
});

// ── automation switches ──────────────────────────────────────────────────────
t("schedule variables: not judged outside Actions, true ok, unset (deliberate stop) warns, anything else red", () => {
  assert.equal(automationVerdict("keeper schedule", undefined), null);
  assert.equal(automationVerdict("keeper schedule", "true")!.state, "ok");
  assert.equal(automationVerdict("keeper schedule", "")!.state, "warn");
  assert.equal(automationVerdict("oracle schedule", "false")!.state, "fail");
  assert.equal(automationVerdict("oracle schedule", "True")!.state, "fail", "a typo would silently stop everything");
});

// ── reserved accounting input ────────────────────────────────────────────────
t("expected reserve: unpaid budget of open epochs plus the unpaid drop reserve while pending or sealed", () => {
  const e = (o: Partial<EpochAccount>): EpochAccount => ({ closed: false, budget: 100n, claimed: 40n, dropReserve: 10n, dropPaid: 0n, dropState: 2, ...o });
  assert.equal(expectedReserved([e({})]), 70n);
  assert.equal(expectedReserved([e({ dropState: 1 })]), 70n, "pending");
  assert.equal(expectedReserved([e({ dropState: 3 })]), 60n, "cancelled drop: reserve already released");
  assert.equal(expectedReserved([e({ dropState: 0, dropReserve: 0n })]), 60n, "no drop");
  assert.equal(expectedReserved([e({ dropPaid: 15n })]), 60n, "luck paid beyond the reserve");
  assert.equal(expectedReserved([e({ claimed: 120n })]), 10n, "over-claimed budget counts 0");
  assert.equal(expectedReserved([e({ closed: true })]), 0n);
  assert.equal(expectedReserved([e({}), e({ claimed: 100n, dropState: 1 })]), 80n);
});

// ── explained outflows ───────────────────────────────────────────────────────
t("stats delta sums only growth; LP exits explain their share of the previous value", () => {
  assert.equal(statsDelta({ a: "10", b: 5 }, { a: "25", b: 3 }, ["a", "b"]), 15);
  assert.equal(statsDelta({ a: "10" }, { a: "10", c: "7" }, ["a", "c"]), 7, "counter new since the snapshot");
  assert.equal(statsDelta(undefined, { a: 1 }, ["a"]), 0);
  assert.equal(lpExitExplained(100, 75, 4 * X), 1 * X);
  assert.equal(lpExitExplained(100, 120, 4 * X), 0, "deposits explain nothing");
  assert.equal(lpExitExplained(0, 0, 4 * X), 0);
});

// ── programdata parsing ──────────────────────────────────────────────────────
t("programdata: tag, last deploy slot, optional upgrade authority", () => {
  const A = "7PuG8ELKXzvZqVLawFnmjDJqq4KEyRhssKQEq7aQM6Qd";
  const buf = Buffer.alloc(45 + 100);
  buf.writeUInt32LE(3, 0);
  buf.writeBigUInt64LE(85_429_880n, 4);
  buf[12] = 1;
  Buffer.from(bs58.decode(A)).copy(buf, 13);
  assert.deepEqual(parseProgramData(buf), { authority: A, lastDeploySlot: 85_429_880 });
  const none = Buffer.alloc(13);
  none.writeUInt32LE(3, 0);
  none.writeBigUInt64LE(7n, 4);
  assert.deepEqual(parseProgramData(none), { authority: null, lastDeploySlot: 7 }, "burned");
  assert.throws(() => parseProgramData(Buffer.alloc(45)), /not a ProgramData/);
  assert.throws(() => parseProgramData(Buffer.alloc(4)), /too short/);
});

// ═══ stable-count rows (IMMUTABILITY.md item 3) ═════════════════════════════════════════════════════════════════════
const NOW = Date.UTC(2026, 10, 20, 12) / 1000; // 2026-11-20 12:00 UTC
const D = "11111111111111111111111111111111";

t("rows that need the upgrade: n/a (ok) on the v2 binary, warn when unknown, null (checked) when upgraded", () => {
  assert.deepEqual(naUntilUpgrade("x", "legacy"), { check: "x", state: "ok", detail: "n/a until upgrade (the live v2 binary is detected)" });
  assert.equal(naUntilUpgrade("x", "unknown")!.state, "warn");
  assert.equal(naUntilUpgrade("x", "upgraded"), null);
  assert.equal(detectionVerdict("legacy", 85_429_880).state, "ok");
  assert.equal(detectionVerdict("upgraded", 90_000_000).state, "ok");
  assert.equal(detectionVerdict("unknown", null, ["half-done"]).state, "warn", "never red before detection");
  // every v3 row on the v2 binary: ok, never fail
  const legacy = [
    oracleSeatVerdict("legacy", null), keeperBondVerdict("legacy", null, 5n * 10n ** 9n), keeperSeatVerdict("legacy", null, NOW),
    k5Verdict("legacy", null, null, "2026-11-20").row, ...extraPotVerdicts("legacy", null, [], null),
  ];
  for (const r of legacy) assert.equal(r.state, "ok", `${r.check} on v2`);
  assert.deepEqual(extraPotVerdicts("legacy", null, [], null).map((r) => r.check), ["extra vault", "extra accounting", "extra bound"]);
});

t("X1 RPCs: all on mainnet ok; a listed one down or on another cluster warns; none usable red", () => {
  assert.equal(x1RpcVerdict([{ host: "a", ok: true, genesisOk: true }, { host: "rpc.mainnet.x1.xyz", ok: true, genesisOk: true }]).state, "ok");
  assert.equal(x1RpcVerdict([{ host: "a", ok: false }, { host: "rpc.mainnet.x1.xyz", ok: true, genesisOk: true }]).state, "warn");
  assert.match(x1RpcVerdict([{ host: "t", ok: true, genesisOk: false }, { host: "m", ok: true, genesisOk: true }]).detail, /t:other cluster/);
  assert.equal(x1RpcVerdict([{ host: "a", ok: false }, { host: "m", ok: false }]).state, "fail");
  // R-8: an entry with a path or a query (a key in a public run log) warns, even when every endpoint is fine
  const keyed = x1RpcVerdict([{ host: "a", ok: true, genesisOk: true }, { host: "m", ok: true, genesisOk: true }], 1);
  assert.equal(keyed.state, "warn");
  assert.match(keyed.detail, /public run logs.*keyless/);
});

t("R-4: an anchored bet waiting at the next keeper position: ok for minutes, amber after ~10 min, red after ~1 h; n/a on v2", () => {
  const seat = { revealed: 7, nextIndex: 9 };
  assert.equal(keeperRevealVerdict("legacy", null, null, 0).state, "ok");
  assert.equal(keeperRevealVerdict("upgraded", null, null, 100).detail, "no keeper seat yet");
  assert.equal(keeperRevealVerdict("upgraded", seat, null, 100).state, "ok");
  assert.equal(keeperRevealVerdict("upgraded", seat, { anchorSlot: 1_000 }, 1_000 + REVEAL_STALL_WARN_SLOTS).state, "ok");
  assert.equal(keeperRevealVerdict("upgraded", seat, { anchorSlot: 1_000 }, 1_001 + REVEAL_STALL_WARN_SLOTS).state, "warn");
  const red = keeperRevealVerdict("upgraded", seat, { anchorSlot: 1_000 }, 1_001 + REVEAL_STALL_RED_SLOTS);
  assert.equal(red.state, "fail");
  assert.match(red.detail, /position 7 .*cannot derive the seat's chain \(R-4\)/);
});

t("vault invariants: every escrow covers what it owes, a short one is red", () => {
  const ok = [{ name: "game wallet A", lamports: 2 * X, rent: 0.002 * X, owed: 1 * X }, { name: "jackpot round 4", lamports: 0.5 * X, rent: 0.002 * X, owed: 0.4 * X }];
  assert.equal(escrowVerdict("game escrows", ok).state, "ok");
  assert.equal(escrowVerdict("game escrows", []).state, "ok", "nothing open");
  const bad = escrowVerdict("game escrows", [...ok, { name: "game wallet B", lamports: 1 * X, rent: 0.002 * X, owed: 1 * X }]);
  assert.equal(bad.state, "fail");
  assert.match(bad.detail, /1 of 3 account\(s\) cannot cover.*game wallet B/);
});

t("epoch reconciliation: claimed + unclaimed + expired = budget, files match the chain, forge_paid = Σ claimed", () => {
  const e = (o: Partial<EpochOnChain> = {}): EpochOnChain => ({ id: 1, budget: 388_359_377n, claimed: 388_359_377n, claims: 1, leaves: 1, closed: false, root: "r1", dataHash: "h1", totalScore: 63_918n, ...o });
  const f = (o: Partial<EpochFileRef> = {}): EpochFileRef => ({ epoch: 1, root: "r1", dataHash: "h1", leaves: 1, totalScore: "63918", budget: "388359377", ...o });
  const good = reconcileVerdict([e()], [f()], 388_359_377n);
  assert.equal(good.state, "ok");
  assert.match(good.detail, /budget 0\.3884 XNT = claimed 0\.3884 XNT \+ unclaimed 0\.0000 XNT \+ expired 0\.0000 XNT/);
  const two = reconcileVerdict([e(), e({ id: 2, budget: 10n * X_, claimed: 4n * X_, closed: true, root: "r2", dataHash: "h2" })], [f(), f({ epoch: 2, root: "r2", dataHash: "h2", budget: "10000000000" })], 388_359_377n + 4n * X_);
  assert.equal(two.state, "ok");
  assert.match(two.detail, /expired 6\.0000 XNT/);
  assert.equal(reconcileVerdict([e({ claimed: 400_000_000n })], [f()], 400_000_000n).state, "fail", "claimed above budget");
  assert.equal(reconcileVerdict([e({ claims: 2 })], [f()], 388_359_377n).state, "fail", "more claims than leaves");
  assert.equal(reconcileVerdict([e()], [], 388_359_377n).state, "fail", "file missing from git");
  // 2026-12-27: a check that started before the oracle's commit read the tree from before it, 16 minutes after the publication
  const justNow = reconcileVerdict([e({ publishedAt: 1_000_000 })], [], 388_359_377n, 1_000_000 + 16 * 60);
  assert.equal(justNow.state, "warn", "published 16 min ago, file not committed yet");
  assert.match(justNow.detail, /epoch 1 was published 16 min ago and its file is not committed yet/);
  assert.equal(reconcileVerdict([e({ publishedAt: 1_000_000 })], [], 388_359_377n, 1_000_000 + 2 * 3_600).state, "fail", "still missing after the grace");
  assert.equal(reconcileVerdict([e({ publishedAt: 1_000_000, claims: 2 })], [], 388_359_377n, 1_000_000 + 60).state, "fail", "another problem stays red");
  assert.equal(reconcileVerdict([e({ publishedAt: 1_000_000 })], [f()], 388_359_377n, 1_000_000 + 60).state, "ok", "file present: nothing pending");
  assert.equal(reconcileVerdict([e()], [f({ dataHash: "zz" })], 388_359_377n).state, "fail", "file differs");
  assert.equal(reconcileVerdict([e()], [f({ budget: "1" })], 388_359_377n).state, "fail", "recorded budget differs");
  assert.equal(reconcileVerdict([e()], [f({ budget: null })], 388_359_377n).state, "ok", "a file without a recorded budget is compared on the rest");
  assert.equal(reconcileVerdict([e()], [f(), f({ epoch: 2 })], 388_359_377n).state, "fail", "file without an Epoch account");
  assert.match(reconcileVerdict([e()], [f()], 1n).detail, /forge_paid/, "the lifetime counter drifted");
  assert.equal(reconcileVerdict([], [], 0n).state, "ok", "nothing published");
});

t("oracle cadence: seat liveness maps ok / warn / critical / dead; a resigned seat warns", () => {
  const l = (state: "ok" | "warn" | "critical" | "dead") => ({ deadAt: NOW + 86_400, publishBy: NOW - 86_400, state, detail: `seat ${state}` });
  const s = (state: "ok" | "warn" | "critical" | "dead", openSince = 0) => ({ liveness: l(state), openSince, generation: 1 });
  assert.equal(oracleSeatVerdict("upgraded", s("ok")).state, "ok");
  assert.equal(oracleSeatVerdict("upgraded", s("warn")).state, "warn");
  assert.equal(oracleSeatVerdict("upgraded", s("critical")).state, "fail", "an epoch published now can no longer save it");
  assert.equal(oracleSeatVerdict("upgraded", s("dead")).state, "fail");
  assert.equal(oracleSeatVerdict("upgraded", s("ok", NOW - 3600)).state, "warn", "open (resigned)");
  assert.equal(oracleSeatVerdict("upgraded", null).state, "fail", "upgraded but no seat decodes");
  assert.equal(oracleSeatVerdict("unknown", null).state, "warn");
});

t("keeper service level: oldest unsettled bet vs KEEPER_STALL_SLOTS (235,000, the program's constant)", () => {
  // the mirror check needs the program source of the final upgrade (it has instructions/keeper.rs); a tree that still
  // carries the live v2 source (main before the review commit) skips that one line and says so
  const progDir = require("path").join(__dirname, "../../programs/moon-forge/src");
  if (require("fs").existsSync(require("path").join(progDir, "instructions/keeper.rs"))) {
    const src = require("fs").readFileSync(require("path").join(progDir, "constants.rs"), "utf8");
    assert.ok(src.includes(`pub const KEEPER_STALL_SLOTS: u64 = 235_000;`), "mirrors constants.rs (mainnet build)");
  } else console.log("  (the live v2 program source is in this tree: the KEEPER_STALL_SLOTS mirror line is skipped)");
  assert.equal(KEEPER_STALL_SLOTS, 235_000);
  assert.equal(keeperSlaVerdict(null, 0).state, "ok");
  assert.equal(keeperSlaVerdict({ ageSlots: 900, key: "Bet1" }, 1).state, "ok");
  assert.equal(keeperSlaVerdict({ ageSlots: 120_000, key: "Bet1" }, 1).state, "warn", "past half the limit");
  assert.equal(keeperSlaVerdict({ ageSlots: 235_001, key: "Bet1" }, 3).state, "fail", "past the stall limit");
  assert.match(keeperSlaVerdict({ ageSlots: 235_001, key: "Bet1" }, 3).detail, /3 unsettled bet\(s\); oldest Bet1 is 235,001 slots/);
});

t("keeper bond cover (K-3): bond >= bankroll_reserved + jackpot_reserved", () => {
  assert.equal(keeperBondVerdict("upgraded", { bond: 20n * X_, jackpotReserved: 5n * X_ }, 15n * X_).state, "ok", "exactly covered");
  assert.equal(keeperBondVerdict("upgraded", { bond: 20n * X_, jackpotReserved: 5n * X_ }, 15n * X_ + 1n).state, "fail");
  assert.equal(keeperBondVerdict("upgraded", null, 0n).state, "ok", "no seat yet, nothing reserved");
  assert.equal(keeperBondVerdict("upgraded", null, 1n).state, "fail", "payouts reserved without a seat");
});

t("keeper seat: alive ok; 10 days before death, or a withdrawal notice, warns; dead or a hand-over pending is red", () => {
  const seat = (o: Partial<{ keeper: string; pendingKeeper: string; lastActiveTs: number; withdrawTs: number }> = {}) => ({ keeper: "XjMMmtbD", pendingKeeper: D, lastActiveTs: NOW - 86_400, withdrawTs: 0, ...o });
  assert.equal(keeperSeatVerdict("upgraded", seat(), NOW).state, "ok");
  assert.equal(keeperSeatVerdict("upgraded", null, NOW).state, "ok", "no seat yet");
  assert.equal(keeperSeatVerdict("upgraded", seat({ lastActiveTs: NOW - KEEPER_DEAD_DELAY_S + 5 * 86_400 }), NOW).state, "warn");
  assert.equal(keeperSeatVerdict("upgraded", seat({ withdrawTs: NOW - 3600 }), NOW).state, "warn");
  assert.equal(keeperSeatVerdict("upgraded", seat({ lastActiveTs: NOW - KEEPER_DEAD_DELAY_S }), NOW).state, "fail", "dead");
  assert.equal(keeperSeatVerdict("upgraded", seat({ pendingKeeper: "Mallory" }), NOW).state, "fail");
});

t("site current: the served marker equals the detection", () => {
  const llms = "Moon Forge\nRules described: program tag program-2026-10-12, oracle v2, valid from 2026-10-12 (texts checked on 2026-10-22). Dated notices: x";
  assert.deepEqual(parseRulesMarker(llms), { program: LIVE_PROGRAM_TAG, oracle: "v2" });
  assert.equal(parseRulesMarker("nothing here"), null);
  const v2 = { program: LIVE_PROGRAM_TAG, oracle: "v2" }, v3 = { program: "program-2026-11-25", oracle: "v3" };
  const none = { program: null, oracle: null };
  assert.equal(siteRulesVerdict(v2, "legacy", 2, none, NOW).state, "ok", "today");
  assert.equal(siteRulesVerdict({ program: "program-2026-11-25", oracle: "v2" }, "legacy", 2, none, NOW).state, "fail", "future rules shown as live");
  assert.equal(siteRulesVerdict({ program: LIVE_PROGRAM_TAG, oracle: "v3" }, "legacy", 2, none, NOW).state, "fail", "v3 oracle rules cannot be live on the v2 binary");
  assert.equal(siteRulesVerdict(v2, "upgraded", 2, { program: NOW - 3600, oracle: null }, NOW).state, "warn", "upgrade an hour ago: grace");
  assert.equal(siteRulesVerdict(v2, "upgraded", 2, { program: NOW - SITE_GRACE_S - 1, oracle: null }, NOW).state, "fail", "stale after the grace");
  assert.equal(siteRulesVerdict({ program: "program-2026-11-25", oracle: "v2" }, "upgraded", 2, none, NOW).state, "ok", "switched site, v2 epochs");
  assert.equal(siteRulesVerdict({ program: "program-2026-11-25", oracle: "v3" }, "upgraded", 2, none, NOW).state, "warn", "boundary passed before the first v3 file");
  assert.equal(siteRulesVerdict(v3, "upgraded", 3, none, NOW).state, "ok");
  assert.equal(siteRulesVerdict({ program: "program-2026-11-25", oracle: "v2" }, "upgraded", 3, { program: null, oracle: NOW - SITE_GRACE_S - 1 }, NOW).state, "fail", "v3 file live, site still says v2");
  assert.equal(siteRulesVerdict(null, "legacy", 2, none, NOW).state, "warn", "marker unreadable");
  assert.equal(siteRulesVerdict(v2, "unknown", 2, none, NOW).state, "warn");
});

t("verification green: the newest on-chain epoch has a green --full verification of exactly its file", () => {
  const newest = { epoch: 2, dataHash: "h2", publishedAt: NOW - 3 * 86_400 };
  const entry = (o: Partial<VerificationFile["results"][0]> = {}) => ({ file: "epoch-2.json", kind: "epoch" as const, epoch: 2, dataHash: "h2", status: "ok" as const, detail: "", at: "2026-11-18T01:00:00Z", ...o });
  const vf = (...results: VerificationFile["results"]): VerificationFile => ({ at: "2026-11-20T01:00:00Z", results });
  assert.equal(verificationVerdict(vf(entry()), newest, NOW).state, "ok");
  assert.equal(verificationVerdict(vf(entry({ status: "failed", detail: "root differs" })), newest, NOW).state, "fail");
  assert.equal(verificationVerdict(vf(entry({ status: "error", detail: "RPC timeout" })), newest, NOW).state, "warn", "could not finish: retried");
  assert.equal(verificationVerdict(vf(entry({ epoch: 1, file: "epoch-1.json", dataHash: "h1" })), newest, NOW).state, "fail", "newest not verified 3 days after publication");
  assert.equal(verificationVerdict(vf(entry({ epoch: 1, file: "epoch-1.json", dataHash: "h1" })), { ...newest, publishedAt: NOW - 3600 }, NOW).state, "warn", "inside the grace");
  assert.equal(verificationVerdict(vf(entry({ dataHash: "other" })), newest, NOW).state, "fail", "a different file was verified");
  assert.equal(verificationVerdict(null, newest, NOW).state, "fail", "no verification.json 3 days after publication");
  assert.equal(verificationVerdict(null, null, NOW).state, "ok", "nothing published");
  assert.equal(verificationVerdict(vf(entry(), entry({ kind: "extra", file: "extra-2.json", status: "failed", detail: "x" })), newest, NOW).state, "fail", "a failed extra file is red too");
});

t("privileged-change pins: equal ok, changed red, none expected, not pinned warns; IDL authority parsing", () => {
  assert.equal(pinVerdict("pin: upgrade authority", "7PuG", "7PuG").state, "ok");
  assert.equal(pinVerdict("pin: upgrade authority", "Mallory", "7PuG").state, "fail");
  assert.equal(pinVerdict("pin: upgrade authority", null, null).state, "ok", "burned, as pinned after the freeze");
  assert.equal(pinVerdict("pin: upgrade authority", "7PuG", null).state, "fail", "an authority where none is expected");
  assert.equal(pinVerdict("pin: upgrade authority", null, "7PuG").state, "fail", "burned while the pin still expects it");
  assert.equal(pinVerdict("pin: seat cold key", "Cold", undefined).state, "warn");
  assert.equal(pinVerdict("pin: seat cold key", "Cold", "").state, "warn");
  const A = "7PuG8ELKXzvZqVLawFnmjDJqq4KEyRhssKQEq7aQM6Qd";
  const idl = Buffer.alloc(8 + 32 + 4 + 10);
  Buffer.from(bs58.decode(A)).copy(idl, 8);
  assert.equal(parseIdlAuthority(idl), A);
  assert.throws(() => parseIdlAuthority(Buffer.alloc(20)), /too short/);
});

t("K-5: a new chain overlapping an earlier one is red, wherever the overlap is; the tip must hash back to its head", () => {
  // a chain: x_L = seed, x_{k} = keccak(x_{k+1}), head x_0; the k-th reveal is x_k
  const chain = (seed: number, len: number) => { const xs: Buffer[] = [Buffer.alloc(32, seed)]; for (let i = 0; i < len; i++) xs.unshift(keccak(xs[0])); return xs; };
  const A = chain(1, 40), B = chain(2, 40);
  const hA = A[0].toString("hex");
  assert.equal(chainHeadOf(A[7], 7).toString("hex"), hA, "seven reveals: the tip hashes back to the head");
  const today = "2026-11-20";
  const first = k5Verdict("upgraded", { tip: A[3], revealed: 3, length: 40, armedSlot: 100 }, null, today);
  assert.equal(first.row.state, "warn", "history starts today");
  assert.deepEqual(first.history!.chains, [{ armedSlot: 100, head: hA, length: 40, revealedSeen: 3 }]);
  const same = k5Verdict("upgraded", { tip: A[9], revealed: 9, length: 40, armedSlot: 100 }, first.history, today);
  assert.equal(same.row.state, "ok");
  assert.equal(same.history!.chains[0].revealedSeen, 9);
  assert.equal(k5Verdict("upgraded", { tip: B[2], revealed: 9, length: 40, armedSlot: 100 }, first.history, today).row.state, "fail", "same armed slot, tip no longer on its chain");
  const fresh = k5Verdict("upgraded", { tip: B[1], revealed: 1, length: 40, armedSlot: 200 }, same.history, today);
  assert.equal(fresh.row.state, "ok", "an unrelated new chain");
  assert.equal(fresh.history!.chains.length, 2);
  // re-arm with an old revealed value of A (x_5): its next reveals x_6.. are already public
  const reuse = k5Verdict("upgraded", { tip: A[5], revealed: 0, length: 35, armedSlot: 300 }, fresh.history, today);
  assert.equal(reuse.row.state, "fail");
  assert.match(reuse.row.detail, /armed at slot 300 lies on the chain armed at slot 100 \(position 5/);
  // re-arm with A's old head itself
  assert.equal(k5Verdict("upgraded", { tip: A[0], revealed: 0, length: 40, armedSlot: 300 }, fresh.history, today).row.state, "fail");
  // a new chain that extends BELOW an old one: the old chain's revealed values are the new chain's future reveals
  const longer = [keccak(A[0]), ...A]; // head keccak(x_0 of A): A's head is position 1 of the new chain
  const below = k5Verdict("upgraded", { tip: longer[0], revealed: 0, length: 41, armedSlot: 300 }, fresh.history, today);
  assert.equal(below.row.state, "fail");
  assert.match(below.row.detail, /chain armed at slot 100 lies on the chain armed at slot 300 \(position 1\)/);
  assert.equal(k5Verdict("upgraded", null, fresh.history, today).row.state, "ok", "no seat");
});

t("extra pot: vault covers the pot, accounted = in − paid, reserved = Σ open, budget within 8% of X", () => {
  const x = (o: Partial<ExtraStateView> = {}): ExtraStateView => ({ accounted: 96n * X_, reserved: 4n * X_, totalIn: 100n * X_, totalPaid: 4n * X_, totalReturned: 0n, lastEpoch: 2, ...o });
  const ep = (o: Partial<ExtraEpochView> = {}): ExtraEpochView => ({ id: 2, budget: 8n * X_, claimed: 4n * X_, closed: false, freeBefore: 100n * X_, ...o });
  const vault = { lamports: 96 * X + 1_000_000, rent: 1_000_000 };
  const ok = extraPotVerdicts("upgraded", x(), [ep()], vault);
  assert.deepEqual(ok.map((r) => [r.check, r.state]), [["extra vault", "ok"], ["extra accounting", "ok"], ["extra bound", "ok"]]);
  assert.equal(extraPotVerdicts("upgraded", x(), [ep()], { lamports: 95 * X, rent: 1_000_000 })[0].state, "fail", "vault below the accounted pot");
  assert.equal(extraPotVerdicts("upgraded", x({ accounted: 97n * X_ }), [ep()], { lamports: 98 * X, rent: 0 })[1].state, "fail", "accounted ≠ in − paid");
  assert.equal(extraPotVerdicts("upgraded", x({ reserved: 5n * X_ }), [ep()], vault)[1].state, "fail", "reserved ≠ Σ open");
  assert.equal(extraPotVerdicts("upgraded", x({ reserved: 0n }), [ep({ closed: true })], vault)[1].state, "ok", "a closed epoch reserves nothing");
  assert.equal(extraPotVerdicts("upgraded", x(), [ep({ budget: 9n * X_, claimed: 5n * X_ })], vault)[2].state, "fail", "budget above 8% of X");
  assert.equal(extraPotVerdicts("upgraded", x({ reserved: 0n }), [ep({ claimed: 9n * X_ })], vault)[2].state, "fail", "claimed above budget");
  assert.equal(extraPotVerdicts("upgraded", null, [], null)[0].state, "fail", "upgraded but unreadable");
});

t("stable-days streak: consecutive UTC days of runs with no FAIL, from the day after the last deploy", () => {
  const runs = (spec: [string, boolean][]) => spec.map(([day, ok]) => ({ day, ok }));
  const today = "2026-11-20";
  const green = runs([["2026-11-19", true], ["2026-11-18", true], ["2026-11-18", true], ["2026-11-17", true]]);
  assert.match(streakVerdict(green, today, true, "2026-11-11").detail, /^4 consecutive day\(s\) with no FAIL \(since 2026-11-17\); 14 needed.*no health run on 2026-11-16/);
  assert.match(streakVerdict(runs([["2026-11-19", true], ["2026-11-18", false]]), today, true, null).detail, /^2 consecutive.*a FAIL on 2026-11-18/);
  assert.match(streakVerdict(runs([["2026-11-18", true], ["2026-11-18", false]]), "2026-11-19", true, null).detail, /^1 consecutive.*a FAIL on 2026-11-18/, "one red run spoils its day");
  assert.match(streakVerdict(green, today, false, null).detail, /^0 consecutive.*a FAIL today/);
  assert.match(streakVerdict(runs([["2026-11-20", false]]), today, true, null).detail, /^0 consecutive.*a FAIL today/, "an earlier red run today");
  assert.match(streakVerdict(green, today, true, "2026-11-18").detail, /^2 consecutive.*the day after the last program deploy \(2026-11-18\)/, "a redeploy restarts the count");
  assert.match(streakVerdict(green, today, true, today).detail, /^0 consecutive.*deployed today/);
  const fourteen = runs(Array.from({ length: 13 }, (_, i) => [utcDay(Date.parse(`${today}T00:00:00Z`) / 1000 - (i + 1) * 86_400), true] as [string, boolean]));
  assert.match(streakVerdict(fourteen, today, true, "2026-11-06").detail, /^14 consecutive day\(s\) with no FAIL \(since 2026-11-07\)/);
  assert.equal(streakVerdict(null, today, true, null).state, "warn", "run history unreadable");
  for (const r of [streakVerdict(green, today, false, null), streakVerdict(green, today, true, null)]) assert.equal(r.state, "ok", "the streak row itself never fails (a FAIL row already says why)");
});

t("dispatch token (DISPATCH_EXPIRES) is information only, like the publishing token", () => {
  assert.equal(dispatchVerdict(undefined, 0), null);
  assert.equal(dispatchVerdict("", 0), null);
  assert.equal(dispatchVerdict("2027-10-27", Date.UTC(2026, 9, 27) / 1000)!.state, "ok");
  assert.equal(dispatchVerdict("2026-11-06", Date.UTC(2026, 10, 1) / 1000)!.state, "warn");
  assert.equal(dispatchVerdict("2026-10-01", Date.UTC(2026, 10, 1) / 1000)!.state, "warn", "expired: still only a warning");
  assert.equal(dispatchVerdict("next year", 0)!.state, "warn");
  assert.equal(dispatchVerdict("2026-11-06", 0)!.check, "dispatch token");
});

t("health-verify: ok / failed / error from the verifier's exit and output; the newest published file and its extra file", () => {
  const { classify, newestFiles } = require("../src/health-verify");
  assert.equal(classify(0, "✅ epoch 1 verified: 1 leaves, root d277", false).status, "ok");
  const failed = classify(1, "loading\n❌ VERIFICATION FAILED\n - on-chain root differs\n", false);
  assert.deepEqual([failed.status, failed.detail], ["failed", "- on-chain root differs"]);
  assert.equal(classify(1, "Error: 503 Service Unavailable", false).status, "error", "an RPC outage is not a mismatch");
  assert.equal(classify(null, "", true).status, "error", "timeout");
  const fs = require("fs"), os = require("os"), path = require("path");
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "mf-hv-"));
  try {
    assert.deepEqual(newestFiles(dir), []);
    fs.writeFileSync(path.join(dir, "epoch-1.json"), JSON.stringify({ epoch: 1, dataHash: "h1", publish: { tx: "t1" } }));
    fs.writeFileSync(path.join(dir, "epoch-2.json"), JSON.stringify({ epoch: 2, dataHash: "h2", publish: { tx: "t2" } }));
    fs.writeFileSync(path.join(dir, "epoch-3.json"), JSON.stringify({ epoch: 3, dataHash: "h3" })); // built, never published
    fs.writeFileSync(path.join(dir, "extra-2.json"), JSON.stringify({ kind: "extra", epoch: 2, dataHash: "x2" }));
    assert.deepEqual(newestFiles(dir), [{ kind: "epoch", file: "epoch-2.json", epoch: 2, dataHash: "h2" }, { kind: "extra", file: "extra-2.json", epoch: 2, dataHash: "x2" }]);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

t("per chain: verify --full per chain: --chain parsing, the chains a file re-reads, the VERIFY-CHAINS line, the combined status and exit code", () => {
  const { chainsArg, chainsToVerify, chainLine, parseChainLine, combineChains, chainsExitCode } = require("../src/verify-chains");
  assert.equal(chainsArg(["node", "index.ts", "verify", "f.json", "--full"]), null, "absent: every chain");
  assert.deepEqual(chainsArg(["verify", "f.json", "--full", "--chain=56"]), [56]);
  assert.deepEqual(chainsArg(["--chain=10,56,10"]), [10, 56], "duplicates once");
  assert.throws(() => chainsArg(["--chain=bsc"]), /expected chain ids/);
  assert.throws(() => chainsArg(["--chain"]), /expected chain ids/);
  assert.throws(() => chainsArg(["--chain=10", "--chain=56"]), /more than once/);
  const f = { chains: [{ chainId: 10, toBlock: 5, fromBlockExclusive: 1 }, { chainId: 56, skipped: true, toBlock: 9, fromBlockExclusive: 1 }, { chainId: 137, toBlock: 3, fromBlockExclusive: 3 }, { chainId: 8453, toBlock: 8, fromBlockExclusive: 2 }] };
  assert.deepEqual(chainsToVerify(f), [10, 8453], "a skipped chain and an empty range are not re-read");
  const res = { 137: { status: "error", detail: "Polygon: 503" }, 10: { status: "ok", detail: "Optimism: logs and counters agree" }, 56: { status: "failed", detail: "BNB Chain: burns differ from chain logs" } };
  const line = chainLine(res);
  assert.ok(line.startsWith("VERIFY-CHAINS {\"10\":"), "keys in chain order");
  assert.deepEqual(parseChainLine(`loading\n${chainLine({ 10: res[10] })}\n${line}\n✅ done`), res, "the last line wins");
  assert.equal(parseChainLine("no line here"), null);
  assert.equal(parseChainLine("VERIFY-CHAINS {\"x\":{\"status\":\"ok\"}}"), null, "a malformed line is ignored");
  assert.equal(parseChainLine("VERIFY-CHAINS {\"10\":{\"status\":\"maybe\"}}"), null);
  assert.equal(combineChains(res).status, "failed", "a disagreement on one chain is red whatever the others say");
  assert.match(combineChains(res).detail, /failed on chain 56 .*could not finish on chain 137 .*verified on chain 10/);
  const okErr = { 10: res[10], 137: res[137] };
  assert.equal(combineChains(okErr).status, "error", "one chain's RPC failure: that chain only, the others stay verified");
  assert.equal(combineChains({ 10: res[10] }).status, "ok");
  assert.equal(combineChains({}).detail, "no chain to re-read");
  assert.deepEqual([chainsExitCode(0, { 10: res[10] }), chainsExitCode(0, okErr), chainsExitCode(0, res), chainsExitCode(1, { 10: res[10] }), chainsExitCode(0, {})], [0, 2, 1, 1, 0]);
});

const pendingR10: Promise<void>[] = [];
pendingR10.push((async () => {
  const { checkChains, chainsExitCode } = require("../src/verify-chains");
  const chains = [{ chainId: 10, name: "Optimism" }, { chainId: 56, name: "BNB Chain" }, { chainId: 137, name: "Polygon" }, { chainId: 8453, name: "Base" }];
  const seen: number[] = [];
  const errors: string[] = ["file-level: kept"];
  const check = async (c: { chainId: number; name: string }) => {
    seen.push(c.chainId);
    if (c.chainId === 56) throw new Error("getLogs: 503 Service Unavailable");
    if (c.chainId === 137) errors.push("Polygon: burns differ from chain logs");
    if (c.chainId === 8453) {
      errors.push("Base: missionsAt 7, but the RPC reads 8");
      throw new Error("timeout");
    }
  };
  const logs: string[] = [];
  const r = await checkChains(chains, [10, 56, 137, 8453], null, errors, check, (s: string) => logs.push(s));
  assert.deepEqual(seen, [10, 56, 137, 8453], "every chain is checked after BNB Chain's RPC failed");
  assert.deepEqual(Object.fromEntries(Object.entries(r).map(([k, v]: [string, any]) => [k, v.status])), { 10: "ok", 56: "error", 137: "failed", 8453: "failed" });
  assert.match((r as any)[8453].detail, /missionsAt 7.*then: timeout/, "a disagreement found before the failure stays a disagreement");
  assert.deepEqual(errors, ["file-level: kept", "Polygon: burns differ from chain logs", "Base: missionsAt 7, but the RPC reads 8"], "an RPC failure adds no error");
  assert.equal(logs.length, 2);
  const only = await checkChains(chains, [10, 56, 137, 8453], [56, 10], [], async () => undefined);
  assert.deepEqual(Object.keys(only), ["10", "56"], "--chain limits the re-read");
  const skip = await checkChains(chains, [10], null, [], async () => undefined);
  assert.deepEqual(Object.keys(skip), ["10"], "a chain the file does not re-read is never checked");
  assert.equal(chainsExitCode(0, { 10: { status: "ok", detail: "" }, 56: { status: "error", detail: "" } }), 2);
  n++;
  console.log("  ok  per chain: checkChains: one chain's RPC failure is that chain's error, every other chain is still checked");
})());

t("per chain: health-verify keeps the result per chain: a run's line, a file-level failure, an INCOMPLETE run; the verification row says which chain", () => {
  const { classify, chainOutcome, chainsEntry } = require("../src/health-verify");
  const { chainLine } = require("../src/verify-chains");
  assert.equal(classify(2, "⚠️ VERIFICATION INCOMPLETE (epoch 9): no disagreement found, but could not finish on chain 137 (Polygon: 503). The next run retries.", false).status, "error", "exit 2 is not a mismatch");
  assert.match(classify(2, "⚠️ VERIFICATION INCOMPLETE (epoch 9): x", false).detail, /INCOMPLETE/);
  const okLine = chainLine({ 56: { status: "ok", detail: "BNB Chain: logs and counters agree" } });
  assert.deepEqual(chainOutcome(56, { status: "ok", detail: "verified" }, okLine), { chain: { status: "ok", detail: "BNB Chain: logs and counters agree" }, fileFailure: null });
  const errLine = chainLine({ 137: { status: "error", detail: "Polygon: 503" } });
  assert.deepEqual(chainOutcome(137, { status: "error", detail: "INCOMPLETE" }, errLine).chain.status, "error");
  const badLine = chainLine({ 56: { status: "failed", detail: "BNB Chain: burns differ" } });
  assert.deepEqual(chainOutcome(56, { status: "failed", detail: "BNB Chain: burns differ" }, badLine), { chain: { status: "failed", detail: "BNB Chain: burns differ" }, fileFailure: null });
  const fileBad = chainOutcome(56, { status: "failed", detail: "on-chain root differs" }, okLine);
  assert.deepEqual([fileBad.chain.status, fileBad.fileFailure], ["ok", "on-chain root differs"], "the chain agreed, the file did not");
  assert.equal(chainOutcome(10, { status: "error", detail: "Error: 503" }, "").chain.status, "error", "a crash before the line: that chain could not finish");
  const at = "2026-11-16T12:00:00.000Z";
  const base = { file: "epoch-9.json", kind: "epoch", epoch: 9, dataHash: "h9", at };
  const e1 = chainsEntry(base, { 10: { status: "ok", detail: "a", at }, 137: { status: "error", detail: "Polygon: 503", at } }, null);
  assert.equal(e1.status, "error");
  // defence in depth: a file-level failure is red only on the second run in a row on the same data hash
  const once = chainsEntry(base, { 10: { status: "ok", detail: "a", at } }, "on-chain root differs");
  assert.deepEqual([once.status, once.fileFailure], ["error", "on-chain root differs"], "a first file-level failure warns and is remembered");
  const twice = chainsEntry(base, { 10: { status: "ok", detail: "a", at } }, "on-chain root differs", once.fileFailure);
  assert.deepEqual([twice.status, twice.fileFailure], ["failed", "on-chain root differs"], "the same file failing again is red");
  assert.match(twice.detail, /two runs in a row/);
  assert.equal(chainsEntry(base, { 10: { status: "failed", detail: "burns differ", at } }, null).status, "failed", "a chain that disagrees is red at once");
  assert.equal(chainsEntry(base, { 10: { status: "ok", detail: "a", at } }, null, "on-chain root differs").status, "ok", "a file that passes after a first failure is green");
  assert.equal(verificationVerdict({ at, results: [once] }, { epoch: 9, dataHash: "h9", publishedAt: Date.UTC(2026, 10, 15) / 1000 }, Date.UTC(2026, 10, 17) / 1000).state, "warn", "one file-level failure never turns the row red");
  assert.equal(chainsEntry(base, { 10: { status: "ok", detail: "a", at }, 56: { status: "ok", detail: "b", at } }, null).status, "ok");
  // the row: one chain could not finish -> warn, naming it and the green ones
  const newest = { epoch: 9, dataHash: "h9", publishedAt: Date.UTC(2026, 10, 15) / 1000 };
  const now = newest.publishedAt + 2 * 86_400;
  const row = verificationVerdict({ at, results: [e1] }, newest, now);
  assert.equal(row.state, "warn", "never red for an RPC failure");
  assert.match(row.detail, /chain 137 not finished; chain 10 verified green/);
  const ok = verificationVerdict({ at, results: [chainsEntry(base, { 10: { status: "ok", detail: "a", at }, 56: { status: "ok", detail: "b", at } }, null)] }, newest, now);
  assert.equal(ok.state, "ok");
  assert.match(ok.detail, /--full per chain \(10, 56\)/);
  assert.equal(verificationVerdict({ at, results: [chainsEntry(base, { 56: { status: "failed", detail: "burns differ", at } }, null)] }, newest, now).state, "fail");
});

t("verification: a file-level read that returns nothing is INCOMPLETE (warn); a publication that was read and disagrees is FAILED (red)", () => {
  const { verifyOutcomeV3 } = require("../src/verify-chains");
  const { verifyPublishedV3 } = require("../src/rewards");
  const { classify } = require("../src/health-verify");
  const line = (o: { exit: number; detail: string }) => (o.exit === 1 ? `❌ VERIFICATION FAILED
 - ${o.detail}` : o.exit === 2 ? `⚠️ VERIFICATION INCOMPLETE (epoch 9): no disagreement found, but ${o.detail}. The next run retries.` : "✅ epoch 9 (v3) verified");
  const ok = { 56: { status: "ok", detail: "BNB Chain: logs and counters agree" } };
  // a null publication read (an RPC node without the transaction), a null previous publication, a null block time
  for (const miss of ["the epoch publication could not be read (no EpochPublished transaction returned)", "epoch 8's publication could not be read: the window start and F_ref are unconfirmed", "no block time for snapshot slot 123: the window end 0 is unconfirmed"]) {
    const o = verifyOutcomeV3([], [miss], ok);
    assert.equal(o.exit, 2, miss);
    assert.equal(classify(o.exit, line(o), false).status, "error", "a passing miss is never red");
  }
  // a decoded publication whose root differs from the file's: a real disagreement
  const f = { epoch: 9, root: "aa".repeat(32), dataHash: "bb".repeat(32), leaves: [{}], totalScore: "5", freePool: { lamports: "100" }, window: { endTs: 1_000 } };
  const ev = { epoch: 9, root: "cc".repeat(32), dataHash: "bb".repeat(32), leaves: 1, totalScore: 5n, budget: 5n, dropReserve: 0n, freePoolBefore: 100n };
  const errs = verifyPublishedV3(f, ev);
  assert.equal(errs.length, 1);
  assert.match(errs[0], /on-chain root/);
  const bad = verifyOutcomeV3(errs, ["no block time for snapshot slot 123"], ok);
  assert.equal(bad.exit, 1, "a disagreement wins over a read miss");
  assert.equal(classify(bad.exit, line(bad), false).status, "failed");
  assert.deepEqual(verifyOutcomeV3([], [], ok), { exit: 0, detail: "" });
  assert.equal(verifyOutcomeV3([], [], { 56: { status: "error", detail: "BNB Chain: 503" } }).exit, 2, "a chain RPC failure stays INCOMPLETE");
  assert.equal(verifyOutcomeV3([], [], { 56: { status: "failed", detail: "burns differ" } }).exit, 1);
  // a timeout names the limit the run actually had
  assert.equal(classify(null, "", true, 20 * 60_000).detail, "timed out after 20 min");
  assert.equal(classify(null, "", true).detail, "timed out after 40 min", "the run's default budget");
});

t("verification fails closed: a per-chain run whose chain agreed but which missed a file-level read is never green, never carried over", () => {
  const { classify, chainOutcome, chainsEntry, runUnreadable, unreadableTrack, withUnreadable } = require("../src/health-verify");
  const { chainLine, unreadableLine, parseUnreadableLine, verifyOutcomeV3 } = require("../src/verify-chains");
  const miss = "the epoch publication could not be read (no EpochPublished transaction returned)";
  const ok = { 56: { status: "ok", detail: "BNB Chain: logs and counters agree" } };
  const o = verifyOutcomeV3([], [miss], ok);
  // the output of `verify epoch-9.json --full --chain=56` when the publication read returns nothing (index.ts verifyV3)
  const output = [chainLine(ok), unreadableLine([miss]), `⚠️ VERIFICATION INCOMPLETE (epoch 9): no disagreement found, but ${o.detail}. The next run retries.`].join("\n");
  const run = classify(o.exit, output, false);
  assert.equal(run.status, "error");
  assert.deepEqual(parseUnreadableLine(output), [miss]);
  const c = chainOutcome(56, run, output);
  assert.equal(c.chain.status, "error", "the chain line says ok, but the run was incomplete: not green");
  assert.match(c.chain.detail, /the chain agreed, but the run was incomplete/);
  assert.equal(c.fileFailure, null, "a read miss is not a disagreement");
  assert.equal(chainOutcome(56, { status: "error", detail: "timed out after 20 min" }, chainLine(ok)).chain.status, "error", "a timeout after the line: not green either");
  const at = "2026-11-16T12:00:00.000Z";
  const base = { file: "epoch-9.json", kind: "epoch", epoch: 9, dataHash: "h9", at };
  const e = chainsEntry(base, { 56: { ...c.chain, at } }, c.fileFailure);
  assert.equal(e.status, "error", "the entry is not green");
  assert.equal(e.chains["56"].status, "error", "so the chain is not carried over by the next run (only ok chains are)");
  const newest = { epoch: 9, dataHash: "h9", publishedAt: Date.UTC(2026, 10, 15) / 1000 };
  const row = verificationVerdict({ at, results: [withUnreadable(e, unreadableTrack(undefined, runUnreadable([{ ...run, output }]), true, at))] }, newest, newest.publishedAt + 2 * 86_400);
  assert.equal(row.state, "warn", "a first miss warns");
  // a run that reads the file and agrees is green, as before
  assert.equal(chainOutcome(56, { status: "ok", detail: "verified" }, chainLine(ok)).chain.status, "ok");
});

t("a publication that can never be read turns red after 3 runs in a row and 72 h; one run that reads it ends the streak", () => {
  const { runUnreadable, unreadableTrack, withUnreadable } = require("../src/health-verify");
  const { chainLine, unreadableLine } = require("../src/verify-chains");
  const { UNREADABLE_RED_S, UNREADABLE_RED_RUNS, unreadableSustained } = require("../src/health-rules");
  assert.equal(UNREADABLE_RED_RUNS, 3);
  assert.equal(UNREADABLE_RED_S, 72 * 3600);
  const miss = "the epoch publication could not be read (no EpochPublished transaction returned)";
  const missed = { status: "error", output: `${chainLine({ 56: { status: "ok", detail: "a" } })}\n${unreadableLine([miss])}\nVERIFICATION INCOMPLETE` };
  const read = { status: "error", output: chainLine({ 137: { status: "error", detail: "Polygon: 503" } }) };
  assert.equal(runUnreadable([missed]), miss);
  assert.equal(runUnreadable([missed, missed]), miss, "the same miss is named once");
  assert.equal(runUnreadable([missed, read]), null, "another process of the same run read the publication: not unreadable");
  assert.equal(runUnreadable([{ status: "ok", output: "✅ epoch 9 (v3) verified" }]), null);
  assert.equal(runUnreadable([]), null);
  assert.equal(runUnreadable([{ status: "error", output: "VERIFY-UNREADABLE {bad" }]) !== null, true, "a malformed line still counts as a miss (fail closed)");
  const base = { file: "epoch-9.json", kind: "epoch" as const, epoch: 9, dataHash: "h9", status: "error" as const, detail: "VERIFICATION INCOMPLETE" };
  const day = (n: number) => new Date(Date.UTC(2026, 10, 16 + n, 12)).toISOString();
  const newest = { epoch: 9, dataHash: "h9", publishedAt: Date.UTC(2026, 10, 16, 6) / 1000 };
  const nowAt = (iso: string) => Date.parse(iso) / 1000;
  // one entry per daily run, each built from the previous one (health-verify main)
  let prev: VerificationFile["results"][0] | undefined;
  const states: string[] = [];
  for (let n = 0; n <= 3; n++) {
    const at = day(n);
    prev = withUnreadable({ ...base, at }, unreadableTrack(prev, runUnreadable([missed]), true, at));
    states.push(verificationVerdict({ at, results: [prev!] }, newest, nowAt(at)).state);
  }
  assert.deepEqual(prev!.unreadableRuns, 4);
  assert.equal(prev!.unreadableSince, day(0), "the streak counts from the first miss");
  assert.deepEqual(states, ["warn", "warn", "warn", "fail"], "warn on runs 1-3 (3 runs but only 48 h at run 3), red at run 4 (72 h)");
  const red = verificationVerdict({ at: day(3), results: [prev!] }, newest, nowAt(day(3)));
  assert.match(red.detail, /could not read the publication data of epoch-9\.json in 4 runs in a row since/);
  assert.match(red.detail, /red after 3 runs and 72 h/);
  // three runs over 72 h but with only 2 recorded misses (a day without a run): still warn until the 3rd miss
  assert.equal(unreadableSustained({ ...base, at: day(3), unreadableSince: day(0), unreadableRuns: 2 }, nowAt(day(3))), false);
  // a day with no process started (the run's budget was spent) carries the streak unchanged
  const carried = unreadableTrack(prev, null, false, day(4));
  assert.deepEqual([carried.unreadableSince, carried.unreadableRuns], [day(0), 4]);
  // a process killed by its time limit (or crashed) before printing a verdict line read nothing: the run carries the
  // streak unchanged instead of ending it; next to a process that did read the data, only that one counts
  const { decisiveRuns } = require("../src/health-verify");
  const killed = { status: "error", output: "Building…\n(killed: timed out after 25 min)" };
  assert.deepEqual(decisiveRuns([killed]), []);
  assert.deepEqual(decisiveRuns([killed, missed]), [missed]);
  assert.deepEqual(decisiveRuns([{ status: "ok", output: "✅ epoch 9 (v3) verified" }]).length, 1);
  const quiet = decisiveRuns([killed]);
  const kept = unreadableTrack(prev, runUnreadable(quiet), quiet.length > 0, day(4));
  assert.deepEqual([kept.unreadableSince, kept.unreadableRuns], [day(0), 4], "a killed run neither ends nor extends the streak");
  // one run that reads the publication ends the streak: back to warn (a chain RPC failure), never red
  const after = withUnreadable({ ...base, at: day(4), detail: "could not finish on chain 137" }, unreadableTrack(prev, runUnreadable([read]), true, day(4)));
  assert.equal(after.unreadableSince, undefined);
  assert.equal(verificationVerdict({ at: day(4), results: [after] }, newest, nowAt(day(4))).state, "warn");
  // a green or failed entry never keeps a streak
  assert.equal(withUnreadable({ ...base, status: "ok", at: day(4) }, { unreadable: miss, unreadableSince: day(0), unreadableRuns: 5 }).unreadableSince, undefined);
  // the whole-file path (one process) counts the same way
  let w: VerificationFile["results"][0] | undefined;
  for (let n = 0; n <= 3; n++) w = withUnreadable({ ...base, at: day(n) }, unreadableTrack(w, runUnreadable([missed]), true, day(n)));
  assert.equal(verificationVerdict({ at: day(3), results: [w!] }, newest, nowAt(day(3))).state, "fail");
});

t("metadata gateway: the gateway row's sets: every set of the record before the build, the compiled set after it; 9 paths per set, two gateways", () => {
  const G = require("../src/health-gateway");
  const fs = require("fs"), path = require("path");
  const root = path.join(__dirname, "..", "..");
  const rec = G.recordOf(JSON.parse(fs.readFileSync(path.join(root, "deployments", "nft-arweave-final.json"), "utf8")));
  const src = fs.readFileSync(path.join(root, "programs", "moon-forge", "src", "constants.rs"), "utf8");
  // the source holds the placeholder until the S2 build (every set is checked), then one set of the record
  const compiledNow = G.compiledMetadataUri(src);
  if (compiledNow === null) assert.ok(src.includes(G.PLACEHOLDER));
  else assert.equal(G.gatewayTargets(rec, compiledNow).problem, null, "the compiled URI is a set of deployments/nft-arweave-final.json");
  const before = G.gatewayTargets(rec, null);
  assert.equal(before.phase, "candidates");
  assert.equal(before.targets.length, rec.sets.length);
  for (const t of before.targets) {
    assert.equal(t.items.length, 9, "collection.json + one metadata file and one image per tier");
    assert.deepEqual(t.items.filter((i: any) => i.path.endsWith(".json")).map((i: any) => i.path), ["collection.json", "lunar_dust/0.json", "cosmic_shard/0.json", "solar_core/0.json", "void_anomaly/0.json"]);
    assert.equal(t.items.filter((i: any) => i.manifest === rec.images.manifest).length, 4, "the images through the images manifest");
    assert.equal(t.gateways.length, 2, "the set's gateway and one alternative");
    assert.notEqual(t.gateways[0], t.gateways[1]);
  }
  // after the build: the compiled set only, through the compiled host
  const s1 = rec.sets[1];
  const built = src.replace(/pub const METADATA_BASE_URI: &str = "[^"]*";/, `pub const METADATA_BASE_URI: &str = "${s1.metadataBaseUri}";`);
  assert.equal(G.compiledMetadataUri(built), s1.metadataBaseUri);
  const after = G.gatewayTargets(rec, s1.metadataBaseUri);
  assert.deepEqual([after.phase, after.targets.length, after.targets[0].manifest, after.targets[0].gateways[0], after.problem], ["compiled", 1, s1.manifest, new URL(s1.metadataBaseUri).host, null]);
  // the same manifest through arweave.net is the same set; a URI of no set is a configuration fault
  assert.equal(G.gatewayTargets(rec, `https://arweave.net/${s1.manifest}/`).targets[0].gateways[0], "arweave.net");
  assert.match(G.gatewayTargets(rec, "https://arweave.net/" + "A".repeat(43) + "/").problem, /not a metadata set/);
  assert.throws(() => G.recordOf({ kind: "moon-forge-nft-arweave", version: 1 }), /version 2/);
});

const pendingT331: Promise<void>[] = [];
pendingT331.push((async () => {
  const G = require("../src/health-gateway");
  const { createHash } = require("crypto");
  const sha = (s: string) => createHash("sha256").update(Buffer.from(s)).digest("hex");
  const t = { manifest: "M".repeat(43), label: "set a", gateways: ["gw-a.example", "gw-b.example"], items: [{ manifest: "M".repeat(43), path: "collection.json", sha256: sha("c") }, { manifest: "I".repeat(43), path: "lunar_dust/x.webp", sha256: sha("img") }] };
  const bodies: Record<string, string> = { "collection.json": "c", "lunar_dust/x.webp": "img" };
  const urls: string[] = [];
  const fetcher = (down: string[], wrong: string[] = []) => async (url: string) => {
    urls.push(url);
    const [, , host, , ...rest] = url.split("/");
    const p = rest.join("/");
    if (down.includes(host) || down.includes(p)) throw new Error("HTTP 404");
    return new Uint8Array(Buffer.from(wrong.includes(host) ? "tampered" : bodies[p]));
  };
  const ok = await G.probeTarget(t, fetcher([]));
  assert.equal(ok.probes.length, 4);
  assert.ok(ok.probes.every((p: any) => p.ok));
  assert.ok(urls.includes(`https://gw-a.example/${"I".repeat(43)}/lunar_dust/x.webp`), "the image through the images manifest");
  const miss = await G.probeTarget(t, fetcher(["gw-b.example"]));
  assert.deepEqual(miss.probes.filter((p: any) => !p.ok).map((p: any) => [p.gateway, p.why]), [["gw-b.example", "HTTP 404"], ["gw-b.example", "HTTP 404"]]);
  const bad = await G.probeTarget(t, fetcher([], ["gw-a.example"]));
  assert.match(bad.probes.find((p: any) => !p.ok).why, /^sha256 /, "another body is a miss, never a pass");
  const lost = await G.probeTarget(t, fetcher(["collection.json"]));
  assert.deepEqual(lostPaths(lost), ["collection.json"]);
  n++;
  console.log("  ok  metadata gateway: probes: every path through every gateway, the body's sha256 against the record, a 404 and another body are misses");
})());

t("metadata gateway: the gateway row warns on a miss and on a short loss, turns red only on a loss sustained over 3 runs and 48 h", () => {
  const NOW = Date.UTC(2026, 10, 12) / 1000;
  const run = (manifest: string, label: string, probes: [string, string, boolean][]) => ({ manifest, label, gateways: ["a", "b"], probes: probes.map(([path, gateway, ok]) => ({ path, gateway, ok, ...(ok ? {} : { why: "HTTP 404" }) })) });
  const allOk = run("m1", "set a", [["c.json", "a", true], ["c.json", "b", true], ["x.webp", "a", true], ["x.webp", "b", true]]);
  const oneMiss = run("m1", "set a", [["c.json", "a", true], ["c.json", "b", false], ["x.webp", "a", true], ["x.webp", "b", true]]);
  const lost = run("m1", "set a", [["c.json", "a", false], ["c.json", "b", false], ["x.webp", "a", true], ["x.webp", "b", true]]);
  const otherOk = { ...allOk, manifest: "m2", label: "set b" };
  assert.equal(gatewayVerdict("compiled", [allOk], gatewayHistoryNext({}, [allOk], NOW), NOW).state, "ok");
  const r1 = gatewayVerdict("compiled", [oneMiss], gatewayHistoryNext({}, [oneMiss], NOW), NOW);
  assert.equal(r1.state, "warn", "a single gateway miss warns");
  assert.match(r1.detail, /2\/2 paths served .*misses: b 1 \(c\.json: HTTP 404\)/);
  // a loss on every gateway: warn while short, red once it has lasted 3 runs over 48 h, back to ok when served again
  let h = gatewayHistoryNext({}, [lost], NOW);
  assert.equal(gatewayVerdict("compiled", [lost], h, NOW).state, "warn");
  h = gatewayHistoryNext(h, [lost], NOW + 86_400);
  assert.equal(gatewayVerdict("compiled", [lost], h, NOW + 86_400).state, "warn", "2 runs");
  h = gatewayHistoryNext(h, [lost], NOW + 40 * 3_600);
  assert.equal(gatewayVerdict("compiled", [lost], h, NOW + 40 * 3_600).state, "warn", "3 runs, but only 40 h");
  h = gatewayHistoryNext(h, [lost], NOW + 48 * 3_600);
  const red = gatewayVerdict("compiled", [lost], h, NOW + 48 * 3_600);
  assert.equal(red.state, "fail");
  assert.match(red.detail, /LOST on every gateway: c\.json \(4 run\(s\) in a row\).*RED/);
  assert.deepEqual(gatewayHistoryNext(h, [oneMiss], NOW + 72 * 3_600).m1, { lostRuns: 0, lostSince: null }, "served again: the count restarts");
  // before the build: red only when every candidate set has a sustained loss
  let hc: any = {};
  for (const dt of [0, 24, 48]) hc = gatewayHistoryNext(hc, [lost, otherOk], NOW + dt * 3_600);
  assert.equal(gatewayVerdict("candidates", [lost, otherOk], hc, NOW + 48 * 3_600).state, "warn", "one set still serves: the build can pick it");
  const lostB = { ...lost, manifest: "m2", label: "set b" };
  let hb: any = {};
  for (const dt of [0, 24, 48]) hb = gatewayHistoryNext(hb, [lost, lostB], NOW + dt * 3_600);
  assert.equal(gatewayVerdict("candidates", [lost, lostB], hb, NOW + 48 * 3_600).state, "fail");
  // configuration faults
  assert.equal(gatewayVerdict("compiled", [], {}, NOW, "METADATA_BASE_URI x is not a metadata set").state, "fail");
  assert.equal(gatewayVerdict("candidates", [], {}, NOW, "deployments/nft-arweave-final.json unreadable").state, "warn");
  assert.equal(GATEWAY_LOSS_RUNS, 3);
  assert.equal(GATEWAY_LOSS_HOURS, 48);
});

t("no Telegram channel, ever: no Telegram code, secret or channel wording in the announcer or the workflows", () => {
  const fs = require("fs"), path = require("path");
  const root = path.join(__dirname, "..", "..");
  for (const rel of ["oracle/src/announce.ts", ".github/workflows/announce.yml", ".github/workflows/oracle.yml"]) {
    const src = fs.readFileSync(path.join(root, rel), "utf8");
    assert.ok(!/TELEGRAM_|api\.telegram\.org|postTelegram|optional Telegram/i.test(src), `${rel} still names Telegram`);
  }
});

t("r9 (e): the upgraded program's bankroll limits: −3% a UTC day counting open bets as won, −15% over the 7-day window; the v2 row is unchanged", () => {
  const R9 = require("../src/health-rules");
  const X = 1e9;
  const now = 1_800_000_000 + 3_600, day = Math.floor(now / 86_400);
  // 1,000 XNT at day start; 980 now with 5 XNT of open payouts: 975 counted, −2.5%: ok
  assert.equal(R9.bankrollDayVerdictV3(980 * X, 5 * X, 1_000 * X, day, now).state, "ok");
  const tripped = R9.bankrollDayVerdictV3(980 * X, 11 * X, 1_000 * X, day, now);
  assert.equal(tripped.state, "warn", "969 of 1,000: past −3% counting open bets as won");
  assert.match(tripped.detail, /daily limit \(−3%\) is reached: new house bets are refused until 00:00 UTC/);
  assert.equal(R9.bankrollDayVerdictV3(970 * X, 0, 1_000 * X, day, now).state, "ok", "exactly −3%: still allowed (OD-1)");
  assert.equal(R9.bankrollDayVerdictV3(790 * X, 0, 1_000 * X, day, now).state, "fail");
  assert.equal(R9.bankrollDayVerdictV3(500 * X, 0, 1_000 * X, day - 1, now).state, "ok", "no bet today");
  // the v2 row keeps its own 10% breaker wording
  assert.match(R9.bankrollDayVerdict(880 * X, 1_000 * X, day, now).detail, /circuit breaker tripped/);
  // 7 days: realized net loss + open payouts against 15% of week_base
  const w = (loss: number) => ({ weekStartTs: now - 2 * 86_400, weekStartBankroll: BigInt(1_000 * X), weekNetLoss: BigInt(loss * X) });
  assert.equal(R9.weekBaseV3(1_000n, 900n, 50n), 950n, "an LP exit lowers the base");
  assert.equal(R9.weekBaseV3(1_000n, 1_200n, 0n), 1_000n, "a deposit never raises it");
  assert.equal(R9.bankrollWeekVerdictV3(w(100), BigInt(900 * X), BigInt(40 * X), now).state, "ok", "140 of 1,000: 14%");
  const full = R9.bankrollWeekVerdictV3(w(100), BigInt(900 * X), BigInt(60 * X), now);
  assert.equal(full.state, "warn");
  assert.match(full.detail, /16\.00% of the window base .*weekly limit is reached/);
  assert.equal(R9.bankrollWeekVerdictV3({ ...w(500), weekStartTs: now - 8 * 86_400 }, BigInt(500 * X), 0n, now).state, "ok", "the window ended: the next bet opens a new one");
  assert.equal(R9.bankrollWeekVerdictV3(null, 0n, 0n, now).state, "ok", "no keeper seat");
});

t("r9 (d): the architect payee wallet: a warning under rent exemption + 0.01 XNT (its cuts would go to the pool), information otherwise", () => {
  const R9 = require("../src/health-rules");
  const rent = 890_880, vault = "V", payee = "P";
  assert.equal(R9.payeeWalletVerdict(payee, vault, rent + 10_000_000, rent).state, "ok");
  const low = R9.payeeWalletVerdict(payee, vault, rent + 9_999_999, rent);
  assert.equal(low.state, "warn");
  assert.match(low.detail, /goes to the reward pool/);
  assert.equal(R9.payeeWalletVerdict(payee, vault, 0, rent).state, "warn");
  assert.equal(R9.payeeWalletVerdict(payee, vault, null, rent).state, "warn");
  assert.match(R9.payeeWalletVerdict(vault, vault, 0, rent).detail, /renounced/);
  assert.equal(R9.payeeWalletVerdict(vault, vault, 0, rent).state, "ok");
});

Promise.all([...pendingR10, ...pendingT331]).then(() => console.log(`health rules: ${n} tests passed`), (e) => {
  console.error(e);
  process.exit(1);
});
