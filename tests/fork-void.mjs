// Driver of tests/fork-void.sh: a REAL void_epoch (and void_extra_epoch) on a local validator that runs the LIVE binary
// over a read-only copy of X1 mainnet's current state (docs/PROOF-2026-11.md rows 25 and 36, "fork" part).
// Nothing is ever sent to mainnet: mainnet is only READ (getProgramAccounts / getAccountInfo).
// Commands:
//   census <mainnetRpc> <dir>   READ-ONLY: every account the program owns + the vault PDAs -> <dir>/accounts/*.json,
//                               the live binary -> <dir>/live.so, the Core binary -> <dir>/core.so, hold.json
//   hold <dir> [--allow-skip]   is the newest epoch inside its CLAIM_HOLD now (wall clock)? exit 0 = yes;
//                               exit 3 = skipped and --allow-skip given; exit 1 = skipped without the flag
//   shift-hold <dir>            REHEARSAL ONLY (never a proof row): rewrites the cloned newest Epoch / ExtraEpoch so
//                               they look published one hour ago with nothing claimed, to exercise this script outside
//                               the real 48-h window; every later line is marked REHEARSAL
//   void <localRpc> <dir> [--allow-skip]  on the local validator: clock check, BondTooSmall at minimum - 1 (sent), the
//                               void at the exact minimum (sent), every effect asserted; the same for the newest extra
import { createRequire } from 'module';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
const here = path.dirname(fileURLToPath(import.meta.url));
const require = createRequire(path.join(here, 'package.json'));
const anchor = require('@coral-xyz/anchor');
const { Connection, Keypair, LAMPORTS_PER_SOL, PublicKey, SystemProgram, SYSVAR_CLOCK_PUBKEY, TransactionMessage, VersionedTransaction } = require('@solana/web3.js');

const PROGRAM = new PublicKey('57UE1U1t23ztg2noLp8pcpGW1B1Xw25rLH6ra9Mchea9');
const CORE = new PublicKey('CoREENxT6tW1HoK8ypY1SxRMZTcVPm7R94rH4PZNhX7d');
// the IDL of the build commit (tag program-2026-11-25), sha256 9617cd5e...2a9f, the binary live since the v3 upgrade
const IDL = JSON.parse(fs.readFileSync(process.env.FORK_IDL || path.join(here, '../frontend/src/idl/moon_forge.v3.json'), 'utf8'));
// published sha256 of that binary (docs/UPGRADE-2026-11.md section 2); the live dump is compared with it (informational)
const S2_SHA256 = '4be7e34db410c416a3f97f97896e331c6eabf9ed2ccbbc195fc61fbcce6199b5';
// programs/moon-forge/src/constants.rs: CLAIM_HOLD = 2 * DAY; VOID_BOND_BPS = 1_000 of BPS = 10_000;
// VOID_BOND_MIN = 50_000_000; SEAT_BOND_MIN = XNT. The sends below prove the minimum exactly: minimum - 1 is refused,
// the minimum is accepted, so a wrong constant here shows up as a FAIL, never as a silent pass.
const CLAIM_HOLD = 2 * 86_400;
const VOID_BOND_BPS = 1_000n, BPS = 10_000n, VOID_BOND_MIN = 50_000_000n, SEAT_BOND_MIN = 1_000_000_000n;
const DROP_PENDING = 1, DROP_SEALED = 2, DROP_CANCELLED = 3;

// the Program's coder works on the camelCase IDL (field names as the TS client sees them); no RPC is made through it
const coder = new anchor.Program(IDL, new anchor.AnchorProvider(new Connection('http://127.0.0.1:1'), new anchor.Wallet(Keypair.generate()), {})).coder;
const acct = (name) => name[0].toLowerCase() + name.slice(1);
const pda = (...seeds) => PublicKey.findProgramAddressSync(seeds.map((s) => (typeof s === 'string' ? Buffer.from(s) : s)), PROGRAM)[0];
const le64 = (v) => { const b = Buffer.alloc(8); b.writeBigUInt64LE(BigInt(v)); return b; };
const big = (v) => BigInt(v.toString());
const utc = (t) => new Date(Number(t) * 1000).toISOString().replace('.000Z', 'Z');
const xnt = (l) => `${(Number(l) / 1e9).toFixed(9).replace(/\.?0+$/, '')} XNT`;
const P = {
  config: pda('config'), seat: pda('oracle_seat'), reward: pda('reward_vault'), extraState: pda('extra_state'), extraVault: pda('extra_vault'),
  epoch: (n) => pda('epoch', le64(n)), extraEpoch: (n) => pda('extra_epoch', le64(n)),
};
const [cmd, ...rest] = process.argv.slice(2);
const allowSkip = rest.includes('--allow-skip') || process.env.FORK_VOID_ALLOW_SKIP === '1';
const args = rest.filter((a) => !a.startsWith('--'));
let failures = 0, passes = 0;
const ok = (m) => { passes++; console.log(`  ok   ${m}`); };
const bad = (m) => { failures++; console.log(`  FAIL ${m}`); };
const check = (cond, m, detail = '') => (cond ? ok(m) : bad(detail ? `${m} (${detail})` : m));

// void_required(by_cold = false, full) of seat.rs
const voidRequired = (full) => (full === 0n ? SEAT_BOND_MIN : ((full * VOID_BOND_BPS) / BPS > VOID_BOND_MIN ? (full * VOID_BOND_BPS) / BPS : VOID_BOND_MIN));

const accFile = (dir, k) => path.join(dir, 'accounts', `${k.toBase58()}.json`);
const readSnap = (dir, k) => { const f = accFile(dir, k); return fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')).account : null; };
const snapData = (s) => Buffer.from(s.data[0], 'base64');
const decode = (name, data) => coder.accounts.decode(acct(name), Buffer.from(data));

// The newest base epoch (config.last_epoch) and the newest extra epoch (extra_state.last_epoch), from account data.
function targets(get) {
  const cfgA = get(P.config);
  if (!cfgA) throw new Error('no Config account');
  const cfg = decode('Config', cfgA.data);
  const out = { cfg, base: null, extra: null };
  const id = Number(cfg.lastEpoch);
  const eA = id ? get(P.epoch(id)) : null;
  if (eA) out.base = { id, e: decode('Epoch', eA.data) };
  const xsA = get(P.extraState);
  if (xsA) {
    const xs = decode('ExtraState', xsA.data);
    const xid = Number(xs.lastEpoch);
    const xA = xid ? get(P.extraEpoch(xid)) : null;
    if (xA) out.extra = { id: xid, x: decode('ExtraEpoch', xA.data), xs };
  }
  return out;
}
const fromDir = (dir) => (k) => { const s = readSnap(dir, k); return s ? { lamports: s.lamports, data: snapData(s) } : null; };
const holdOf = (publishedAt) => Number(publishedAt) + CLAIM_HOLD;
const rehearsal = (dir) => fs.existsSync(path.join(dir, 'REHEARSAL'));

// Skip line + exit code of the hold rule: 3 when the caller allowed a skip, 1 otherwise.
function skipExit(lines) {
  for (const l of lines) console.log(l);
  if (allowSkip) { console.log('skipped (allowed by --allow-skip): nothing was voided'); process.exit(3); }
  console.log('skipped without --allow-skip: exit 1 (dispatch within 48 h after a weekly epoch, or pass --allow-skip)');
  process.exit(1);
}
function baseSkip(base, now) {
  if (!base) return 'skipped: no base epoch published yet';
  if (base.e.closed) return `skipped: epoch ${base.id} is already closed on mainnet (voided or expired)`;
  if (now >= holdOf(base.e.publishedAt)) return `skipped: epoch ${base.id} hold ended at ${utc(holdOf(base.e.publishedAt))}`;
  return null;
}
function extraSkip(extra, now) {
  if (!extra) return 'skipped: no extra epoch published yet';
  if (extra.x.closed) return `skipped: extra epoch ${extra.id} is already closed on mainnet`;
  if (now >= holdOf(extra.x.publishedAt)) return `skipped: extra epoch ${extra.id} hold ended at ${utc(holdOf(extra.x.publishedAt))}`;
  return null;
}

// Programdata (loader v3): u32 tag, u64 slot, Option<Pubkey> = 45 bytes, then the ELF (as `solana program dump`).
async function dumpProgram(conn, id) {
  const p = await conn.getAccountInfo(id);
  if (!p || !p.executable) throw new Error(`${id.toBase58()} is not an executable account`);
  const pdAddr = new PublicKey(p.data.subarray(4, 36));
  const pd = await conn.getAccountInfo(pdAddr);
  return { programData: pdAddr, slot: Number(pd.data.readBigUInt64LE(4)), elf: Buffer.from(pd.data.subarray(45)) };
}

if (cmd === 'census') {
  const [rpc, dir] = args;
  const conn = new Connection(rpc, 'finalized');
  fs.mkdirSync(path.join(dir, 'accounts'), { recursive: true });
  const slot = await conn.getSlot();
  const accs = await conn.getProgramAccounts(PROGRAM, { encoding: 'base64' });
  const list = new Map(accs.map((a) => [a.pubkey.toBase58(), { pubkey: a.pubkey, account: a.account }]));
  // the vault PDAs may be system-owned (lamports only): fetched by address
  for (const k of [P.reward, P.extraVault, P.config, P.seat, P.extraState]) {
    if (list.has(k.toBase58())) continue;
    const a = await conn.getAccountInfo(k);
    if (a) list.set(k.toBase58(), { pubkey: k, account: a });
  }
  const census = {};
  for (const { pubkey, account } of list.values()) {
    const file = { pubkey: pubkey.toBase58(), account: { lamports: account.lamports, data: [Buffer.from(account.data).toString('base64'), 'base64'], owner: account.owner.toBase58(), executable: account.executable, rentEpoch: 0, space: account.data.length } };
    fs.writeFileSync(accFile(dir, pubkey), JSON.stringify(file));
    census[pubkey.toBase58()] = { owner: account.owner.toBase58(), len: account.data.length, lamports: account.lamports, disc: Buffer.from(account.data).subarray(0, 8).toString('hex') };
  }
  const live = await dumpProgram(conn, PROGRAM);
  fs.writeFileSync(path.join(dir, 'live.so'), live.elf);
  const core = await dumpProgram(conn, CORE);
  fs.writeFileSync(path.join(dir, 'core.so'), core.elf);
  const sha = (b) => require('crypto').createHash('sha256').update(b).digest('hex');
  const t = targets(fromDir(dir));
  const hold = {
    readAt: utc(Math.floor(Date.now() / 1000)), slot, rpc,
    live: { programData: live.programData.toBase58(), deploySlot: live.slot, bytes: live.elf.length, sha256: sha(live.elf) },
    core: { bytes: core.elf.length, sha256: sha(core.elf) },
    base: t.base && { id: t.base.id, publishedAt: Number(t.base.e.publishedAt), holdEnd: utc(holdOf(t.base.e.publishedAt)), closed: t.base.e.closed, budget: t.base.e.budget.toString(), claimed: t.base.e.claimed.toString(), dropReserve: t.base.e.dropReserve.toString() },
    extra: t.extra && { id: t.extra.id, publishedAt: Number(t.extra.x.publishedAt), holdEnd: utc(holdOf(t.extra.x.publishedAt)), closed: t.extra.x.closed, budget: t.extra.x.budget.toString(), claimed: t.extra.x.claimed.toString() },
  };
  fs.writeFileSync(path.join(dir, 'census.json'), JSON.stringify({ slot, census }, null, 1));
  fs.writeFileSync(path.join(dir, 'hold.json'), JSON.stringify(hold, null, 1));
  console.log(`census: ${list.size} accounts (${accs.length} program-owned) read at slot ${slot} from ${rpc} (read-only)`);
  console.log(`live binary: ${live.elf.length} B, sha256 ${hold.live.sha256} (${hold.live.sha256 === S2_SHA256 ? 'equal to the published S2 binary' : 'NOT the published S2 binary'}), deployed at slot ${live.slot}`);
  console.log(`Core binary: ${core.elf.length} B, sha256 ${hold.core.sha256}`);
  if (hold.base) console.log(`newest epoch ${hold.base.id}: published ${utc(hold.base.publishedAt)}, hold ends ${hold.base.holdEnd}, closed ${hold.base.closed}, budget ${xnt(hold.base.budget)}, claimed ${xnt(hold.base.claimed)}, drop reserve ${xnt(hold.base.dropReserve)}`);
  else console.log('no base epoch on mainnet');
  if (hold.extra) console.log(`newest extra epoch ${hold.extra.id}: published ${utc(hold.extra.publishedAt)}, hold ends ${hold.extra.holdEnd}, closed ${hold.extra.closed}, budget ${xnt(hold.extra.budget)}, claimed ${xnt(hold.extra.claimed)}`);
  else console.log('no extra epoch on mainnet');
} else if (cmd === 'hold') {
  const [dir] = args;
  const now = Math.floor(Date.now() / 1000);
  const t = targets(fromDir(dir));
  const s = baseSkip(t.base, now);
  if (s) skipExit([s, extraSkip(t.extra, now) || `extra epoch ${t.extra.id} is inside its hold, but the base epoch is not: the run is skipped as a whole`]);
  console.log(`epoch ${t.base.id} inside its hold until ${utc(holdOf(t.base.e.publishedAt))} (${((holdOf(t.base.e.publishedAt) - now) / 3600).toFixed(1)} h left)${rehearsal(dir) ? ' [REHEARSAL: published_at was moved]' : ''}`);
  const xs = extraSkip(t.extra, now);
  console.log(xs || `extra epoch ${t.extra.id} inside its hold until ${utc(holdOf(t.extra.x.publishedAt))}`);
} else if (cmd === 'shift-hold') {
  // REHEARSAL ONLY: the account files are edited, so the run proves the script, never the mainnet state
  const [dir] = args;
  const t = targets(fromDir(dir));
  const at = Math.floor(Date.now() / 1000) - 3600;
  const patch = (k, name, f) => {
    const file = accFile(dir, k);
    const j = JSON.parse(fs.readFileSync(file, 'utf8'));
    const data = Buffer.from(j.account.data[0], 'base64');
    const v = decode(name, data);
    f(v);
    const enc = coder.accounts.encode(acct(name), v);
    return enc.then ? enc.then((b) => write(b)) : write(enc);
    function write(b) { b.copy(data, 0); j.account.data[0] = data.toString('base64'); fs.writeFileSync(file, JSON.stringify(j)); }
  };
  if (t.base) {
    const e = t.base.e;
    await patch(P.epoch(t.base.id), 'Epoch', (v) => { v.publishedAt = new anchor.BN(at); v.closed = false; v.claimed = new anchor.BN(0); v.claims = new anchor.BN(0); v.dropPaid = new anchor.BN(0); v.drops = new anchor.BN(0); });
    console.log(`REHEARSAL: epoch ${t.base.id} published_at ${utc(e.publishedAt)} -> ${utc(at)}; claimed ${xnt(e.claimed)} -> 0, drop_paid ${xnt(e.dropPaid)} -> 0, closed ${e.closed} -> false`);
  }
  if (t.extra) {
    const x = t.extra.x;
    // extra_void_core subtracts the returned budget from extra_state.reserved: keep reserved >= budget
    const need = big(x.budget);
    await patch(P.extraEpoch(t.extra.id), 'ExtraEpoch', (v) => { v.publishedAt = new anchor.BN(at); v.closed = false; v.claimed = new anchor.BN(0); });
    if (big(t.extra.xs.reserved) < need) await patch(P.extraState, 'ExtraState', (v) => { v.reserved = new anchor.BN(need.toString()); });
    console.log(`REHEARSAL: extra epoch ${t.extra.id} published_at ${utc(x.publishedAt)} -> ${utc(at)}; claimed ${xnt(x.claimed)} -> 0, closed ${x.closed} -> false${big(t.extra.xs.reserved) < need ? `; extra_state.reserved ${xnt(t.extra.xs.reserved)} -> ${xnt(need)}` : ''}`);
  }
  fs.writeFileSync(path.join(dir, 'REHEARSAL'), `cloned accounts edited at ${utc(at + 3600)}: not a proof of the mainnet state\n`);
} else if (cmd === 'void') {
  const [rpc, dir] = args;
  if (!/^http:\/\/(127\.0\.0\.1|localhost):\d+\/?$/.test(rpc || '')) { console.error(`void sends transactions: local validator only, refused ${rpc}`); process.exit(2); }
  const R = rehearsal(dir) ? ' [REHEARSAL]' : '';
  if (R) console.log('REHEARSAL: the cloned newest epochs were edited (shift-hold): this run checks the script, it is NOT a proof row');
  const conn = new Connection(rpc, 'confirmed');
  const hold = JSON.parse(fs.readFileSync(path.join(dir, 'hold.json'), 'utf8'));
  const { census } = JSON.parse(fs.readFileSync(path.join(dir, 'census.json'), 'utf8'));
  console.log(`mainnet state read at ${hold.readAt}, slot ${hold.slot}; live binary sha256 ${hold.live.sha256}`);

  // 1. the local validator runs the cloned state: every cloned account byte-identical to the snapshot
  let same = 0;
  for (const k of Object.keys(census)) {
    const a = await conn.getAccountInfo(new PublicKey(k)); const s = readSnap(dir, new PublicKey(k));
    if (a && a.lamports === s.lamports && a.owner.toBase58() === s.owner && Buffer.from(a.data).equals(snapData(s))) same++;
    else bad(`cloned account ${k} differs on the local validator`);
  }
  check(same === Object.keys(census).length, `${same}/${Object.keys(census).length} cloned accounts byte-identical to the mainnet snapshot`);
  const prog = await conn.getAccountInfo(PROGRAM);
  check(prog && prog.executable, `program ${PROGRAM.toBase58()} is executable on the local validator`);
  const pd = prog && await conn.getAccountInfo(new PublicKey(prog.data.subarray(4, 36)));
  const liveElf = fs.readFileSync(path.join(dir, 'live.so'));
  check(pd && Buffer.from(pd.data.subarray(45, 45 + liveElf.length)).equals(liveElf), `the local program runs the live binary (${liveElf.length} B, sha256 ${hold.live.sha256.slice(0, 16)}...)`);

  // 2. the hold is read from the Clock sysvar (seat.rs: Clock::get()?.unix_timestamp); the local clock starts at wall time
  const clock = async () => Number((await conn.getAccountInfo(SYSVAR_CLOCK_PUBKEY)).data.readBigInt64LE(32));
  const now0 = await clock();
  const wall = Math.floor(Date.now() / 1000);
  check(Math.abs(now0 - wall) < 300, `local Clock unix_timestamp ${utc(now0)} is wall time (${now0 - wall >= 0 ? '+' : ''}${now0 - wall} s)`);
  const get = async (k) => { const a = await conn.getAccountInfo(k); return a ? { lamports: a.lamports, data: Buffer.from(a.data) } : null; };
  const snapGet = fromDir(dir);
  const t0 = targets(snapGet);
  const bs = baseSkip(t0.base, now0);
  if (bs) skipExit([bs + R, (extraSkip(t0.extra, now0) || `extra epoch ${t0.extra.id} is inside its hold, but the base epoch is not: the run is skipped as a whole`) + R]);
  if (failures) { console.log(`${failures} FAILED before any void${R}`); process.exit(1); }

  // a throwaway voider: a fresh key, funded by the local faucet only
  const voider = Keypair.generate();
  const provider = new anchor.AnchorProvider(conn, new anchor.Wallet(voider), { commitment: 'confirmed' });
  const program = new anchor.Program(IDL, provider);
  const events = new anchor.EventParser(PROGRAM, coder);
  async function send(ix) {
    const { blockhash, lastValidBlockHeight } = await conn.getLatestBlockhash('confirmed');
    const msg = new TransactionMessage({ payerKey: voider.publicKey, recentBlockhash: blockhash, instructions: [ix] }).compileToV0Message();
    const tx = new VersionedTransaction(msg); tx.sign([voider]);
    const sig = await conn.sendRawTransaction(tx.serialize(), { skipPreflight: true });
    await conn.confirmTransaction({ signature: sig, blockhash, lastValidBlockHeight }, 'confirmed');
    let info = null;
    for (let i = 0; i < 20 && !info; i++) { info = await conn.getTransaction(sig, { commitment: 'confirmed', maxSupportedTransactionVersion: 0 }); if (!info) await new Promise((r) => setTimeout(r, 500)); }
    const logs = info?.meta?.logMessages || [];
    const code = logs.map((l) => l.match(/Error Code: (\w+)/)).find(Boolean)?.[1] ?? (info?.meta?.err ? JSON.stringify(info.meta.err) : 'ok');
    return { sig, err: info?.meta?.err ?? null, code, logs, fee: info?.meta?.fee ?? 0, slot: info?.slot, evs: [...events.parseLogs(logs)] };
  }
  const expectCode = (what, r, want) => check(r.code === want, `${what}: ${r.code}${R}`, r.code === want ? '' : `want ${want}\n${r.logs.slice(-8).join('\n')}`);

  async function fund(lamports) {
    const sig = await conn.requestAirdrop(voider.publicKey, Number(lamports));
    await conn.confirmTransaction({ signature: sig, ...(await conn.getLatestBlockhash('confirmed')) }, 'confirmed');
  }
  // every account a void may write, and the full list of cloned accounts: any other change is a FAIL
  const changed = async (allowed) => {
    const out = [];
    for (const k of Object.keys(census)) {
      if (allowed.has(k)) continue;
      const a = await conn.getAccountInfo(new PublicKey(k)); const s = readSnap(dir, new PublicKey(k));
      if (!(a && a.lamports === s.lamports && Buffer.from(a.data).equals(snapData(s)))) out.push(k);
    }
    return out;
  };

  // 3. void_epoch on the newest base epoch
  const id = t0.base.id;
  {
    const e0 = t0.base.e;
    const full = big(e0.budget) + big(e0.dropReserve);
    const need = voidRequired(full);
    let returned = big(e0.budget) - big(e0.claimed);
    if (e0.dropState === DROP_PENDING || e0.dropState === DROP_SEALED) returned += big(e0.dropReserve) - big(e0.dropPaid);
    console.log(`void_epoch(${id}): published ${utc(e0.publishedAt)}, hold ends ${utc(holdOf(e0.publishedAt))}; full budget ${xnt(full)} -> minimum bond ${xnt(need)}; expected back to the pool ${xnt(returned)}${R}`);
    await fund(need + 2n * BigInt(LAMPORTS_PER_SOL));
    const ix = (bond) => program.methods.voidEpoch(new anchor.BN(id), new anchor.BN(bond.toString())).accountsPartial({
      config: P.config, epoch: P.epoch(id), seat: P.seat, rewardVault: P.reward, voider: voider.publicKey, systemProgram: SystemProgram.programId,
    }).instruction();
    const before = { cfgA: await get(P.config), seatA: await get(P.seat), pool: (await get(P.reward))?.lamports ?? 0, voider: (await get(voider.publicKey)).lamports };
    const cfg0 = decode('Config', before.cfgA.data), seat0 = decode('OracleSeat', before.seatA.data);
    const low = await send(await ix(need - 1n));
    expectCode(`void_epoch(${id}) with minimum - 1 lamport (${xnt(need - 1n)}), sent ${low.sig}`, low, 'BondTooSmall');
    const afterLow = (await get(P.reward))?.lamports ?? 0;
    check(afterLow === before.pool, `refused void moved nothing to the reward pool${R}`);
    if (now0 >= holdOf(e0.publishedAt) - 5) console.log(`  note the hold ends within seconds: a HoldOver below means the window closed during the run`);
    const v = await send(await ix(need));
    expectCode(`void_epoch(${id}) with the minimum bond ${xnt(need)}, sent ${v.sig} at slot ${v.slot}`, v, 'ok');
    if (v.code === 'ok') {
      const ev = v.evs.find((x) => x.name === 'EpochVoided' || x.name === 'epochVoided')?.data;
      check(ev && Number(ev.epoch) === id && ev.voider.equals(voider.publicKey) && big(ev.bond) === need && big(ev.returnedToPool) === returned && ev.byCold === false,
        `EpochVoided { epoch ${id}, bond ${xnt(need)}, returned_to_pool ${xnt(returned)}, by_cold false }${R}`, ev ? JSON.stringify({ epoch: ev.epoch.toString(), bond: ev.bond.toString(), returned: ev.returnedToPool.toString(), byCold: ev.byCold }) : 'no event');
      const e1 = decode('Epoch', (await get(P.epoch(id))).data);
      check(e1.closed === true, `epoch ${id} closed${R}`);
      if (e0.dropState === DROP_PENDING) check(e1.dropState === DROP_CANCELLED, `epoch ${id} drop PENDING -> CANCELLED${R}`);
      else check(e1.dropState === e0.dropState, `epoch ${id} drop state unchanged (${e0.dropState})${R}`);
      check(big(e1.budget) === big(e0.budget) && big(e1.claimed) === big(e0.claimed), `epoch ${id} budget and claimed unchanged${R}`);
      const pool1 = (await get(P.reward)).lamports;
      check(BigInt(pool1 - before.pool) === need, `reward pool +${xnt(need)} (the bond)${R}`, `got +${xnt(pool1 - before.pool)}`);
      const v1 = (await get(voider.publicKey)).lamports;
      check(BigInt(before.voider - v1) === need + BigInt(low.fee) + BigInt(v.fee), `voider paid the bond + two fees (${xnt(need)} + ${low.fee + v.fee} lamports)${R}`, `paid ${before.voider - v1}`);
      const cfg1 = decode('Config', (await get(P.config)).data);
      const wantRes = big(cfg0.rewardReserved) > returned ? big(cfg0.rewardReserved) - returned : 0n;
      check(big(cfg1.rewardReserved) === wantRes, `config.reward_reserved ${xnt(cfg0.rewardReserved)} -> ${xnt(wantRes)} (returned to the free pool)${R}`, `got ${xnt(cfg1.rewardReserved)}`);
      check(big(cfg1.stats.penaltiesToPool) - big(cfg0.stats.penaltiesToPool) === need, `config.stats.penalties_to_pool +${xnt(need)}${R}`);
      check(big(cfg1.lastPublishTs) === big(cfg0.lastPublishTs), `config.last_publish_ts unchanged (a non-cold void keeps the 6-day interval)${R}`);
      check(Number(cfg1.lastEpoch) === Number(cfg0.lastEpoch) && cfg1.oracle.equals(cfg0.oracle), `config.last_epoch and the oracle key unchanged${R}`);
      const seat1 = decode('OracleSeat', (await get(P.seat)).data);
      check(Number(seat1.voids) === Number(seat0.voids) + 1 && big(seat1.toPool) - big(seat0.toPool) === need, `seat.voids ${seat0.voids} -> ${seat1.voids}, seat.to_pool +${xnt(need)}${R}`);
      const takesPriority = Number(seat0.openSince) === 0 && full > 0n && need > big(seat0.priorityBond);
      if (takesPriority) check(seat1.priority.equals(voider.publicKey) && big(seat1.priorityBond) === need, `seat.priority = the voider, priority_bond ${xnt(need)}${R}`);
      else check(seat1.priority.equals(seat0.priority) && big(seat1.priorityBond) === big(seat0.priorityBond), `seat.priority unchanged (open seat, heartbeat epoch or a larger earlier bond)${R}`);
      check(seat1.cold.equals(seat0.cold) && big(seat1.bond) === big(seat0.bond) && Number(seat1.generation) === Number(seat0.generation), `seat keys, bond and generation unchanged${R}`);
      const again = await send(await ix(need));
      expectCode(`void_epoch(${id}) a second time`, again, 'EpochClosed');
    }
  }

  // 4. void_extra_epoch on the newest extra epoch, when inside its hold
  const now1 = await clock();
  const xs = extraSkip(t0.extra, now1);
  let extraDone = false;
  if (xs) console.log(`${xs}${R}`);
  else {
    const xid = t0.extra.id;
    const x0 = t0.extra.x;
    const be = decode('Epoch', (await get(P.epoch(xid))).data); // the base epoch of the same id (S-1 pricing)
    const full = big(x0.budget) > big(be.budget) + big(be.dropReserve) ? big(x0.budget) : big(be.budget) + big(be.dropReserve);
    const need = voidRequired(full);
    const returned = big(x0.budget) - big(x0.claimed);
    console.log(`void_extra_epoch(${xid}): published ${utc(x0.publishedAt)}, hold ends ${utc(holdOf(x0.publishedAt))}; bond priced on max(extra ${xnt(x0.budget)}, base ${xnt(big(be.budget) + big(be.dropReserve))}) -> minimum ${xnt(need)}; expected back to the pot ${xnt(returned)}${R}`);
    await fund(need + BigInt(LAMPORTS_PER_SOL));
    const ix = (bond) => program.methods.voidExtraEpoch(new anchor.BN(xid), new anchor.BN(bond.toString())).accountsPartial({
      config: P.config, extraState: P.extraState, extraEpoch: P.extraEpoch(xid), epoch: P.epoch(xid), seat: P.seat, rewardVault: P.reward, voider: voider.publicKey, systemProgram: SystemProgram.programId,
    }).instruction();
    const cfg0 = decode('Config', (await get(P.config)).data), seat0 = decode('OracleSeat', (await get(P.seat)).data);
    const xs0 = decode('ExtraState', (await get(P.extraState)).data);
    const pool0 = (await get(P.reward)).lamports, xv0 = (await get(P.extraVault))?.lamports ?? 0, vo0 = (await get(voider.publicKey)).lamports;
    const low = await send(await ix(need - 1n));
    expectCode(`void_extra_epoch(${xid}) with minimum - 1 lamport (${xnt(need - 1n)}), sent ${low.sig}`, low, 'BondTooSmall');
    const v = await send(await ix(need));
    expectCode(`void_extra_epoch(${xid}) with the minimum bond ${xnt(need)}, sent ${v.sig} at slot ${v.slot}`, v, 'ok');
    if (v.code === 'ok') {
      extraDone = true;
      const ev = v.evs.find((x) => x.name === 'ExtraEpochVoided' || x.name === 'extraEpochVoided')?.data;
      check(ev && Number(ev.epoch) === xid && ev.voider.equals(voider.publicKey) && big(ev.bond) === need && big(ev.returnedToPot) === returned && ev.byCold === false,
        `ExtraEpochVoided { epoch ${xid}, bond ${xnt(need)}, returned_to_pot ${xnt(returned)}, by_cold false }${R}`, ev ? JSON.stringify({ epoch: ev.epoch.toString(), bond: ev.bond.toString(), returned: ev.returnedToPot.toString(), byCold: ev.byCold }) : 'no event');
      const x1 = decode('ExtraEpoch', (await get(P.extraEpoch(xid))).data);
      check(x1.closed === true && big(x1.budget) === big(x0.budget), `extra epoch ${xid} closed, budget unchanged${R}`);
      const xs1 = decode('ExtraState', (await get(P.extraState)).data);
      check(big(xs0.reserved) - big(xs1.reserved) === returned, `extra_state.reserved ${xnt(xs0.reserved)} -> ${xnt(xs1.reserved)} (returned to the pot)${R}`);
      check(big(xs1.totalReturned) - big(xs0.totalReturned) === returned, `extra_state.total_returned +${xnt(returned)}${R}`);
      check(big(xs1.lastPublishTs) === big(xs0.lastPublishTs) && Number(xs1.lastEpoch) === Number(xs0.lastEpoch), `extra_state.last_publish_ts and last_epoch unchanged${R}`);
      const pool1 = (await get(P.reward)).lamports, xv1 = (await get(P.extraVault))?.lamports ?? 0, vo1 = (await get(voider.publicKey)).lamports;
      check(BigInt(pool1 - pool0) === need, `reward pool +${xnt(need)} (the bond goes to reward_vault, not to the extra pot)${R}`);
      check(xv1 === xv0, `extra_vault lamports unchanged (the pots never exchange money)${R}`);
      check(BigInt(vo0 - vo1) === need + BigInt(low.fee) + BigInt(v.fee), `voider paid the bond + two fees${R}`);
      const cfg1 = decode('Config', (await get(P.config)).data);
      check(big(cfg1.stats.penaltiesToPool) - big(cfg0.stats.penaltiesToPool) === need, `config.stats.penalties_to_pool +${xnt(need)}${R}`);
      check(big(cfg1.rewardReserved) === big(cfg0.rewardReserved), `config.reward_reserved unchanged by the extra void${R}`);
      const seat1 = decode('OracleSeat', (await get(P.seat)).data);
      check(Number(seat1.voids) === Number(seat0.voids) + 1 && big(seat1.toPool) - big(seat0.toPool) === need, `seat.voids ${seat0.voids} -> ${seat1.voids}, seat.to_pool +${xnt(need)}${R}`);
      const takesPriority = Number(seat0.openSince) === 0 && full > 0n && need > big(seat0.priorityBond);
      if (takesPriority) check(seat1.priority.equals(voider.publicKey) && big(seat1.priorityBond) === need, `seat.priority = the voider, priority_bond ${xnt(need)}${R}`);
      else check(seat1.priority.equals(seat0.priority) && big(seat1.priorityBond) === big(seat0.priorityBond), `seat.priority unchanged (bond not larger than priority_bond ${xnt(seat0.priorityBond)}, open seat or heartbeat)${R}`);
      const again = await send(await ix(need));
      expectCode(`void_extra_epoch(${xid}) a second time`, again, 'EpochClosed');
    }
  }

  // 5. nothing else moved: only the accounts a void writes differ from the snapshot
  const allowed = new Set([P.config, P.seat, P.reward, P.epoch(id), ...(extraDone ? [P.extraState, P.extraEpoch(t0.extra.id)] : [])].map((k) => k.toBase58()));
  const other = await changed(allowed);
  check(other.length === 0, `no other cloned account changed (${Object.keys(census).length - allowed.size} checked)${R}`, other.join(', '));
  console.log(`summary${R}: ${passes} ok, ${failures} FAIL; base void ${failures ? 'see above' : 'proven'} on epoch ${id}; extra void ${extraDone ? `proven on extra epoch ${t0.extra.id}` : 'skipped (see above)'}`);
  console.log(failures ? `fork void: ${failures} FAILED${R}` : `fork void: all checks passed${R}`);
  process.exit(failures ? 1 : 0);
} else {
  console.error('usage: census <rpc> <dir> | hold <dir> [--allow-skip] | shift-hold <dir> | void <localRpc> <dir> [--allow-skip]');
  process.exit(2);
}
