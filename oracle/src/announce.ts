/**
 * Automatic announcements for the project's own channel (X @MoonXenForge). Moon Forge has no Telegram channel, group or bot.
 *
 *   npm run announce -- weekly [--dry]     state of the forge: pool, this epoch's budget, fair burn capacity
 *   npm run announce -- epoch [--dry]      receipt of the epoch just published (burns, wallets, drops, how to verify)
 *
 * Rules, by design: original posts only (never replies, mentions or DMs), facts read from chain and public
 * price sources, no price predictions, no promises of returns. Posting needs the account's own keys as
 * environment variables; without them the text is only printed, so the job never fails for lack of keys.
 *   X:        X_API_KEY, X_API_SECRET, X_ACCESS_TOKEN, X_ACCESS_SECRET  (OAuth 1.0a user context, read+write app)
 */
import * as crypto from "crypto";
import * as fs from "fs";
import * as path from "path";
import { ethers } from "ethers";
import { CHAINS, EPOCHS_DIR } from "./config";
import { withFailover } from "./evm";
import { xenMarket, xntUsd } from "./pricing";
import { connect, fetchConfig, PDA } from "./x1";
import { claimsLineV3, dailyReleaseV3 } from "./flow-v3";
import { guardRun } from "./run-guard";

const SITE = "https://xen-moon-forge-protocol.github.io/Moon-Forge/";
const XNT = 1e9;

// ─── facts ─────────────────────────────────────────────────────────────────

function publishedEpochs(): any[] {
  if (!fs.existsSync(EPOCHS_DIR)) return [];
  return fs.readdirSync(EPOCHS_DIR).filter((f) => /^epoch-\d+\.json$/.test(f))
    .map((f) => JSON.parse(fs.readFileSync(path.join(EPOCHS_DIR, f), "utf8")))
    .sort((a, b) => a.epoch - b.epoch);
}

async function poolFacts() {
  const { connection, program } = connect();
  const cfg = await fetchConfig(program);
  const info = await connection.getAccountInfo(PDA.rewardVault());
  const rent = info ? await connection.getMinimumBalanceForRentExemption(info.data.length) : 0;
  const free = Math.max(0, (info?.lamports ?? 0) - rent - Number(cfg.rewardReserved));
  return { cfg, poolXnt: free / XNT, budgetXnt: Math.floor(free * 0.1) / XNT, genesisClaimed: Number(cfg.airdropClaimed) };
}

/** Counted (liquidity-adjusted) USD value burned this week on the live portals, as the site computes it. */
async function weekCounted(): Promise<{ countedUsd: number; liveChains: string[] }> {
  const already = new Map<number, bigint>();
  for (const e of publishedEpochs()) for (const b of e.burns ?? []) already.set(b.chainId, (already.get(b.chainId) ?? 0n) + BigInt(b.amountWei));
  let countedUsd = 0;
  const liveChains: string[] = [];
  for (const c of CHAINS.filter((c) => c.portal)) {
    liveChains.push(c.name);
    const total: bigint = await withFailover(c, "totalBurned", (p) => new ethers.Contract(c.portal, ["function totalBurned() view returns (uint256)"], p).totalBurned());
    const week = total - (already.get(c.chainId) ?? 0n);
    if (week <= 0n) continue;
    const m = await xenMarket(c);
    const v = Number(ethers.formatUnits(week, 18)) * m.spotUsd;
    countedUsd += (v * m.liquidityUsd) / (m.liquidityUsd + v);
  }
  return { countedUsd, liveChains };
}

const usd = (v: number) => (v >= 100 ? `$${v.toFixed(0)}` : v >= 1 ? `$${v.toFixed(2)}` : `$${v.toFixed(3)}`);
const short = (name: string) => (name === "Optimism" ? "OP" : name);
const xnt = (v: number) => (v >= 100 ? v.toFixed(0) : v >= 1 ? v.toFixed(2) : v.toFixed(3));

// ─── messages ──────────────────────────────────────────────────────────────

/** v3 (A11): the last published file's rewards version decides which numbers the posts quote. */
const isV3 = (f: any): boolean => !!f && f.version === 3;

async function weeklyText(): Promise<string> {
  const [pool, price, week] = await Promise.all([poolFacts(), xntUsd(), weekCounted()]);
  const last = publishedEpochs().pop();
  const head = `Moon Forge · week of ${new Date().toISOString().slice(0, 10)}`;
  let core: string[];
  if (isV3(last)) {
    // v3: the week's cash capacity is fixed by the pool at the last publication (A2): C = 8% × F_ref (A13.1: no earmark, no drop reserve)
    const cashXnt = Number(BigInt(last.capacity.cash)) / XNT;
    const cashUsd = cashXnt * price.usd;
    const left = Math.max(0, cashUsd - week.countedUsd);
    core = [
      `• Pool ${xnt(pool.poolXnt)} XNT; this week's burn capacity ${xnt(cashXnt)} XNT (${usd(cashUsd)}), first come first served, ${xnt(dailyReleaseV3(last.capacity) / XNT)} XNT released per day`,
      left >= 1 ? `• Capacity left this week: ${usd(left)}` : `• Small pool: games, Artifacts and donations grow it`,
    ];
  } else {
    const budgetUsd = pool.budgetXnt * price.usd;
    const left = Math.max(0, budgetUsd - week.countedUsd);
    core = [
      `• Pool ${xnt(pool.poolXnt)} XNT; this epoch pays at most ${xnt(pool.budgetXnt)} XNT (${usd(budgetUsd)}) in total`,
      left >= 1 ? `• Fair burn capacity left: ${usd(left)}` : `• Small pool: games, Artifacts and donations grow it`,
    ];
  }
  // optional lines, dropped from the end if the post would exceed X's limit
  const optional = [`• Live on ${week.liveChains.map(short).join(", ")}`, `• Genesis claims: ${pool.genesisClaimed}/120`];
  const tail = `On-chain numbers: ${SITE}start`;
  let lines = [head, ...core, ...optional, tail];
  while (xLength(lines.join("\n")) > 280 && optional.length) { optional.pop(); lines = [head, ...core, ...optional, tail]; }
  return lines.join("\n");
}

/**
 * Round 4: the receipt of a heartbeat base epoch (a window that valued no burn, published with no entry and budget 0 on
 * the upgraded program so the oracle seat survives a quiet week). Facts only: nothing was paid, nothing changed hands.
 * The heartbeat of 2026-12-27 (epoch 3) named one skipped chain, came to 298 characters and was refused: like the paying
 * post below, the text tries shorter forms in turn and returns the first that fits X's limit.
 */
export function heartbeatText(last: { epoch: number; chains?: { skipped?: boolean; name?: string }[] }): string {
  const skipped = (last.chains ?? []).filter((c) => c.skipped).map((c) => short(String(c.name)));
  const head = `Epoch ${last.epoch} published on X1 (rewards v3): a heartbeat.`;
  const facts = "• No burn to value in this window: 0 entries, budget 0 XNT, nothing paid";
  const next = skipped.length ? `; ${skipped.join(", ")} read next week` : "";
  const nextShort = skipped.length ? `; ${skipped.length} chain${skipped.length === 1 ? "" : "s"} read next week` : "";
  const why = "• A weekly publication keeps the oracle seat alive; root and data hash on-chain, anyone can recompute the public file";
  const whyShort = "• A weekly publication keeps the oracle seat alive; root and data hash on-chain";
  const tail = `Burn status: ${SITE}missions`;
  const forms = [
    [head, facts + next, why, tail],
    [head, facts + next, whyShort, tail],
    [head, facts + nextShort, whyShort, tail],
  ].map((l) => l.join("\n"));
  return forms.find((t) => xLength(t) <= 280) ?? forms[forms.length - 1];
}

/**
 * The post for a paying v3 epoch. The first v3 epoch (2026-12-21) came to 400 characters and was refused, so the text
 * tries shorter forms in turn and posts the first that fits X's limit: without the missions line, without a budget equal
 * to what was paid, with the short claims line, and with the short burns line.
 */
export function epochTextV3(last: any): string {
  const chains = [...new Set((last.burns ?? []).map((b: any) => CHAINS.find((c) => c.chainId === b.chainId)?.name).filter(Boolean))];
  const budget = last.publish?.budget ? Number(BigInt(last.publish.budget)) / XNT : null;
  // v3 fields: paid from the cash capacity, missions locked on their own tier, skipped chains (their burns wait)
  const paid = Number(BigInt(last.capacity.base) + BigInt(last.capacity.bandPaid)) / XNT;
  const skipped = (last.chains ?? []).filter((c: any) => c.skipped).map((c: any) => short(String(c.name)));
  const counts = `${(last.burns ?? []).length} burns on ${chains.map((n) => short(String(n))).join(", ") || "-"}, ${(last.leaves ?? []).length} entries`;
  const claims = claimsLineV3(last.publish as { claims?: { claimed?: number; failed?: number } } | undefined, (last.leaves ?? []).length);
  const held = last.publish?.claims?.heldUntil;
  const shortClaims = typeof held === "number" && last.publish?.claims?.claimed === undefined
    ? `• Claims open ${new Date(held * 1000).toISOString().slice(0, 16).replace("T", " ")} UTC (48-h hold), then the keeper claims for each burner`
    : claims.replace(/[;.] [Rr]oot and data hash on-chain.*$/, "").replace(/ for their burners so far \((\d+) failed, the keeper retries them\)/, " so far ($1 failed, retried)");
  const budgetNote = budget !== null && xnt(budget) !== xnt(paid) ? ` (budget ${xnt(budget)} XNT)` : "";
  const missions = `• ${last.capacity.lockedMissions} missions locked (${last.capacity.splitMissions ?? 0} in part), ${last.capacity.convertedMissions} paid as Launchpad${skipped.length ? `; ${skipped.join(", ")} read next week` : ""}`;
  const head = `Epoch ${last.epoch} published on X1 (rewards v3).`;
  const tail = `Check your claim: ${SITE}missions`;
  const forms = [
    [head, `• ${counts}, ${xnt(paid)} XNT paid from this week's capacity${budget !== null ? ` (budget ${xnt(budget)} XNT)` : ""}`, missions, claims, tail],
    [head, `• ${counts}, ${xnt(paid)} XNT paid from this week's capacity${budgetNote}`, claims, tail],
    [head, `• ${counts}, ${xnt(paid)} XNT paid from this week's capacity${budgetNote}`, shortClaims, tail],
    [head, `• ${counts}, ${xnt(paid)} XNT paid${budgetNote}${skipped.length ? `; ${skipped.join(", ")} next week` : ""}`, shortClaims, tail],
  ].map((l) => l.join("\n"));
  return forms.find((t) => xLength(t) <= 280) ?? forms[forms.length - 1];
}

async function epochText(): Promise<string | null> {
  const last = publishedEpochs().pop();
  if (!last?.publish?.tx) return null;
  const ageH = (Date.now() - Date.parse(last.createdAt)) / 3_600_000;
  if (ageH > 36) return null; // only right after publication
  const chains = [...new Set((last.burns ?? []).map((b: any) => CHAINS.find((c) => c.chainId === b.chainId)?.name).filter(Boolean))];
  const budget = last.publish.budget ? Number(BigInt(last.publish.budget)) / XNT : null;
  if (isV3(last) && last.heartbeat === true) return heartbeatText(last);
  if (isV3(last)) return epochTextV3(last);
  return [
    `Epoch ${last.epoch} published on X1.`,
    `• ${(last.burns ?? []).length} burns on ${chains.map((n) => short(String(n))).join(", ") || "-"}, ${(last.leaves ?? []).length} entries${budget !== null ? `, budget ${xnt(budget)} XNT` : ""}`,
    `• Root and data hash on-chain; anyone can recompute the public file`,
    `Check your claim: ${SITE}missions`,
  ].join("\n");
}

// ─── channels ──────────────────────────────────────────────────────────────

const enc = (s: string) => encodeURIComponent(s).replace(/[!'()*]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`);

async function postX(text: string): Promise<string> {
  const { X_API_KEY, X_API_SECRET, X_ACCESS_TOKEN, X_ACCESS_SECRET } = process.env;
  if (!X_API_KEY || !X_API_SECRET || !X_ACCESS_TOKEN || !X_ACCESS_SECRET) return "X: no keys, skipped";
  const url = "https://api.x.com/2/tweets";
  const oauth: Record<string, string> = {
    oauth_consumer_key: X_API_KEY, oauth_nonce: crypto.randomBytes(16).toString("hex"), oauth_signature_method: "HMAC-SHA1",
    oauth_timestamp: String(Math.floor(Date.now() / 1000)), oauth_token: X_ACCESS_TOKEN, oauth_version: "1.0",
  };
  // JSON bodies are not part of the OAuth 1.0a signature base string
  const params = Object.keys(oauth).sort().map((k) => `${enc(k)}=${enc(oauth[k])}`).join("&");
  const base = `POST&${enc(url)}&${enc(params)}`;
  oauth.oauth_signature = crypto.createHmac("sha1", `${enc(X_API_SECRET)}&${enc(X_ACCESS_SECRET)}`).update(base).digest("base64");
  const header = "OAuth " + Object.keys(oauth).sort().map((k) => `${enc(k)}="${enc(oauth[k])}"`).join(", ");
  const r = await fetch(url, { method: "POST", headers: { Authorization: header, "Content-Type": "application/json" }, body: JSON.stringify({ text }) });
  const body = await r.text();
  if (!r.ok) throw new Error(`X: HTTP ${r.status} ${body.slice(0, 300)}`);
  return `X: posted ${JSON.parse(body)?.data?.id ?? ""}`;
}

/** X counts every link as 23 characters. */
const xLength = (t: string) => t.replace(/https?:\/\/\S+/g, "x".repeat(23)).length;

async function main() {
  const [kind] = process.argv.slice(2).filter((a) => !a.startsWith("--"));
  const dry = process.argv.includes("--dry");
  const text = kind === "weekly" ? await weeklyText() : kind === "epoch" ? await epochText() : null;
  if (kind !== "weekly" && kind !== "epoch") throw new Error("usage: announce weekly|epoch [--dry]");
  if (!text) { console.log("nothing to announce"); return; }
  console.log(`--- ${kind} (${xLength(text)}/280) ---\n${text}\n---`);
  if (xLength(text) > 280) throw new Error("post longer than 280 characters");
  if (dry) return;
  for (const send of [postX]) {
    try { console.log(await send(text)); } catch (e) { console.error(String(e)); process.exitCode = 1; }
  }
}

/** the X length of a post (exported for the tests) */
export { xLength };

// run as a script only (the tests import heartbeatText without posting anything)
// run-guard.ts: an event loop that empties before main() settles exits non-zero instead of a silent exit code 0
if (require.main === module) guardRun("announce", main);
