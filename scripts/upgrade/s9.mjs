#!/usr/bin/env node
// S9, the freeze (SPEC-UPGRADE-v2 9.1 S9; signed by the DEPLOY_KEY): ONE transaction with
//   [0] anchor IDL SetAuthority(11111111111111111111111111111111)   = `anchor idl erase-authority`
//   [1] loader SetAuthority(none)                                   = `solana program set-upgrade-authority --final`
// so both powers end together or neither does. After it nothing can change the program or its IDL, ever.
// Checks before (all must be green; any red refuses before anything is signed):
//   the date is not before --not-before (S7 + 14 stable days; default 2027-01-05 00:00 UTC);
//   the program is the S6 deploy (--expect-deploy-slot) and its ELF is the pinned S2 build;
//   both authorities are the DEPLOY_KEY (= the key file);
//   the IDL on chain equals the final IDL file (if the docs changed, run `anchor idl upgrade` first: the command is printed);
//   the S7 accounts exist (OracleSeat, ExtraState) and Config.architect is the pinned payee. The HouseKeeper is only
//   reported: under F1-b it is not armed at S7, and the freeze does not change who can arm it later (arm_keeper needs
//   no upgrade authority; INITIAL_KEEPER is the only key that can create the seat until 2026-12-16 00:00 UTC, anyone with a bond of at least 20 XNT from then).
// DRY RUN by default (the freeze transaction is simulated without signatures). --send signs with the DEPLOY_KEY file;
// on X1 mainnet it also needs --mainnet. Then the health pins move to "none" / erased (--pins, written only after a
// verified freeze). On X1 mainnet --not-before earlier than its default and a non-default --proof / --idl / --pin-file /
// --elf / --elf-sha are refused unless --override-published-gates (then printed as PUBLISHED GATES OVERRIDDEN).
// Exit 0 = green / frozen, 1 = a check failed, 2 = usage error, 3 = refused before sending; after --send: 4 = the freeze
// transaction confirmed but its state not yet visible on this RPC (re-run to verify), 5 = after the freeze result line,
// the health pins file could not be written.
import fs from 'fs';
import path from 'path';
import {
  web3, P, MAINNET_RPC, ERASED, LIVE_DEPLOY_SLOT, IDL_V3_FILE, PINS_FILE, X1V3_FILE, readPin, LOADER_ID, parseArgs, pubkeyArg, loadKeyFile, matchKey, connectTo, sendMode, header,
  iso, b58, Gates, loadIdl, makeDecoder, readJson, sameJson, sha256, readProgram, deployedElfSha, readIdlAccount, fetchDecoded, readPinsFile,
  loaderSetAuthorityIx, idlSetAuthorityIx, cuLimit, printIxs, simulateIxs, printSimulation, sendIxs, elfExpectation, balance, xnt, refuse, run, anchor,
} from './lib.mjs';
import { applyPins } from './pins.mjs';
import { ROOT } from './lib.mjs';

/**
 * A cell that is "pending", starts with the token "pending", or has a part labelled with it ("localnet: pending",
 * "mainnet: done; localnet: pending"): the token right after the start, a ':' or a ';'. Not the word anywhere in the
 * text ("ok, no longer pending" is not pending).
 */
const isPending = (cell) => /(?:^|[:;]\s*)pending\b/i.test((cell ?? '').trim());
const DAY_MS = 86_400_000;
const dayMs = (d) => (/^\d{4}-\d{2}-\d{2}$/.test(d ?? '') ? Date.parse(`${d}T00:00:00Z`) : NaN);

/**
 * The freeze conditions as the proof plan records them: the rows of its "Rows" table whose transaction or result
 * cell is "pending" (a step that can only happen after the freeze is written "after the freeze", not "pending"), and
 * the current streak of its "Stable days" table (IMMUTABILITY.md: 14 CONSECUTIVE stable days, a FAIL restarts the
 * count): the trailing run of filled rows (health run and result written) with no FAIL and consecutive UTC dates,
 * ending with the last filled row.
 */
export function proofPlanState(file) {
  let text;
  try { text = fs.readFileSync(file, 'utf8'); } catch { return { error: `cannot read the proof plan ${file}`, pendingRows: [], stableDays: 0, runFrom: null, runTo: null, lastDate: null }; }
  const section = (title) => (text.split(/^## /m).find((p) => p.startsWith(title)) ?? '');
  const cells = (line) => line.split('|').slice(1, -1).map((c) => c.trim());
  const rows = section('Rows').split('\n').filter((l) => /^\| *\d+ *\|/.test(l)).map(cells);
  const pendingRows = rows.filter((r) => isPending(r[3]) || isPending(r[4])).map((r) => r[0]);
  const days = section('Stable days').split('\n').filter((l) => /^\| *\d+ *\| *\d{4}-/.test(l)).map(cells);
  const filled = days.filter((d) => d[2] && !isPending(d[2]) && d[3]);
  let stableDays = 0;
  for (let i = filled.length - 1; i >= 0; i--) {
    const d = filled[i];
    if (/fail/i.test(d[3]) || !Number.isFinite(dayMs(d[1]))) break;
    if (i < filled.length - 1 && dayMs(filled[i + 1][1]) - dayMs(d[1]) !== DAY_MS) break;
    stableDays++;
  }
  const run = filled.slice(filled.length - stableDays);
  const state = { pendingRows, stableDays, runFrom: run[0]?.[1] ?? null, runTo: run.at(-1)?.[1] ?? null, lastDate: filled.at(-1)?.[1] ?? null };
  if (!rows.length || !days.length) return { error: `${file} has no Rows or Stable days table`, ...state };
  return { error: null, ...state };
}

const USAGE = `usage: node scripts/upgrade/s9.mjs --deploy-key <pubkey> --expect-deploy-slot <n> [options]   (dry run unless --send)
  --rpc <url>                default ${MAINNET_RPC}
  --deploy-key <pubkey>      OD-32 DEPLOY_KEY (the upgrade + IDL authority since S6)
  --deploy-key-file <file>   its key file, from its encrypted folder (needed to send)
  --expect-deploy-slot <n>   the S6 deploy slot (sign-off sheet "S6 completed")
  --elf <file> | --elf-sha <hex> --elf-bytes <n>   the S2 build (default: the UPGRADED_ELF pin of oracle/src/x1-v3.ts)
  --pin-file <file>          where to read the UPGRADED_ELF pin (default oracle/src/x1-v3.ts)
  --idl <file>               the final IDL that must be on chain (default oracle/src/idl/moon_forge.v3.json)
  --not-before <ISO time>    earliest freeze (default 2027-01-05T00:00:00Z: the published earliest freeze date)
  --not-after <ISO time>     the "no later than" date (default 2027-01-15T23:59:59Z): later only warns
  --pins <file>              default oracle/src/health-pins.json (written only after a verified freeze)
  --proof <file>             default docs/PROOF-2026-11.md (on mainnet every row done + 14 stable days, else refused)
  --send                     sign and send the freeze (else dry run)
  --mainnet                  required together with --send on X1 mainnet
  --override-published-gates on X1 mainnet, allow --not-before earlier than its default and a non-default --proof, --idl,
                             --pin-file, --elf / --elf-sha (printed as "PUBLISHED GATES OVERRIDDEN: ...")
exit: 0 green / frozen, 1 a check failed, 2 usage error, 3 refused before sending, 4 (after --send) confirmed but not
      yet visible on this RPC, 5 (after the freeze result line) the pins file not written`;
const args = parseArgs(process.argv.slice(2), {
  rpc: 'string', 'deploy-key': 'string', 'deploy-key-file': 'string', 'expect-deploy-slot': 'string', elf: 'string', 'elf-sha': 'string',
  'elf-bytes': 'string', 'pin-file': 'string', idl: 'string', 'not-before': 'string', 'not-after': 'string', pins: 'string', proof: 'string', send: 'bool', mainnet: 'bool',
  'override-published-gates': 'bool',
}, USAGE);
const DEFAULT_NOT_BEFORE = '2027-01-05T00:00:00Z';
const DEFAULT_PROOF = path.join(ROOT, 'docs', 'PROOF-2026-11.md');

/** The flags that differ from the published defaults (only refused on X1 mainnet, without --override-published-gates). */
function publishedGateOverrides(notBefore) {
  const out = [];
  const differs = (v, def) => v !== undefined && path.resolve(v) !== path.resolve(def);
  if (notBefore < Date.parse(DEFAULT_NOT_BEFORE)) out.push(`--not-before ${new Date(notBefore).toISOString()} (default ${DEFAULT_NOT_BEFORE})`);
  if (differs(args.proof, DEFAULT_PROOF)) out.push(`--proof ${args.proof}`);
  if (differs(args.idl, IDL_V3_FILE)) out.push(`--idl ${args.idl}`);
  if (differs(args['pin-file'], X1V3_FILE)) out.push(`--pin-file ${args['pin-file']}`);
  if (args.elf || args['elf-sha'] || args['elf-bytes']) {
    let pin = null;
    try { pin = readPin(X1V3_FILE); } catch { pin = null; }
    const exp = elfExpectation(args);
    if (!pin || !exp || exp.sha256 !== pin.sha256 || exp.bytes !== pin.bytes) out.push(`${args.elf ? `--elf ${args.elf}` : `--elf-sha ${args['elf-sha']} --elf-bytes ${args['elf-bytes']}`} (not the UPGRADED_ELF pin)`);
  }
  return out;
}

/** After the freeze result line: the health pins; a failure to write them is exit 5, the freeze itself stands. */
async function writeFreezePins(c) {
  const file = args.pins || PINS_FILE;
  let n;
  try { n = await applyPins(c.conn, 's9', {}, { file, write: true }); } catch (e) { n = String(e.message || e).slice(0, 160); }
  if (!n) return 0;
  console.log(`\nS9: the program is frozen, but the health pins file ${file} was NOT written (${typeof n === 'number' ? `${n} error(s) above` : n}): fix it, then run \`node scripts/upgrade/pins.mjs --stage s9 --rpc ${c.rpc} --pins ${file} --write\``);
  return 3;
}

async function main() {
  const c = await connectTo(args.rpc || MAINNET_RPC);
  const { conn } = c;
  const send = sendMode(args, c);
  header('Moon Forge S9: the freeze (IDL authority erased + upgrade authority none, one transaction)', c, send);
  const deployKey = pubkeyArg(args['deploy-key'], '--deploy-key');
  if (!deployKey) refuse('--deploy-key <pubkey> is required (OD-32, sign-off section 1)');
  const kp = matchKey(loadKeyFile(args['deploy-key-file'], '--deploy-key-file'), deployKey, '--deploy-key-file');
  if (send && !kp) refuse('--send needs --deploy-key-file (the DEPLOY_KEY file, from its encrypted folder)');
  const G = new Gates();
  console.log('\nchecks before the freeze (read-only)');

  // date
  const notBefore = Date.parse(args['not-before'] || DEFAULT_NOT_BEFORE);
  const notAfter = Date.parse(args['not-after'] || '2027-01-15T23:59:59Z');
  if (!Number.isFinite(notBefore) || !Number.isFinite(notAfter)) refuse('--not-before / --not-after must be ISO times');
  // the published gates (IMMUTABILITY.md): on X1 mainnet the defaults hold unless overridden, loudly
  const overrides = publishedGateOverrides(notBefore);
  if (c.mainnet && overrides.length && !args['override-published-gates']) refuse(`on X1 mainnet these flags differ from the published gates: ${overrides.join('; ')} (only with --override-published-gates)`);
  if (args['override-published-gates']) console.log(`\n  PUBLISHED GATES OVERRIDDEN: ${overrides.length ? overrides.join('; ') : 'none (every flag is at its published default)'}`);
  const slot = await conn.getSlot('confirmed');
  const chainNow = (await conn.getBlockTime(slot).catch(() => null)) ?? Math.floor(Date.now() / 1000);
  G.check(chainNow * 1000 >= notBefore, 'date', `chain time ${iso(chainNow)} >= ${new Date(notBefore).toISOString()}`, `chain time ${iso(chainNow)} is before ${new Date(notBefore).toISOString()} (S7 + 14 stable days)`);
  if (chainNow * 1000 > notAfter) G.warn('no-later-than date', `${iso(chainNow)} is after ${new Date(notAfter).toISOString()}: burned as is, or once a later published date no later than 2027-01-29 (IMMUTABILITY.md)`);

  // program + ELF
  const prog = await readProgram(conn, { full: true });
  if (prog.error) refuse(`program: ${prog.error}`);
  const frozen = prog.authority === null;
  const idl = await readIdlAccount(conn);
  const erased = idl.exists && idl.authority.toBase58() === ERASED;
  if (frozen && erased) {
    console.log(`  the program is already frozen: upgrade authority none, IDL authority ${ERASED}; nothing to send`);
    if (send) return writeFreezePins(c);
    return 0;
  }
  if (frozen !== erased) G.fail('half-frozen', `upgrade authority ${b58(prog.authority)}, IDL authority ${idl.exists ? idl.authority.toBase58() : '-'}: only one power is gone (this tool always sends both together); finish with the CLI for the other one`);
  const expSlot = args['expect-deploy-slot'] ? Number(args['expect-deploy-slot']) : null;
  if (expSlot === null) G.fail('S6 deploy slot', `${prog.deploySlot}; --expect-deploy-slot (the sign-off "S6 completed" slot) is required`);
  else G.check(prog.deploySlot === expSlot, 'S6 deploy slot', `last-deploy slot ${prog.deploySlot} = the S6 deploy`, `last-deploy slot ${prog.deploySlot}, expected ${expSlot}: the program was deployed again since S6`);
  if (prog.deploySlot <= LIVE_DEPLOY_SLOT && c.mainnet) G.fail('upgraded binary', `last-deploy slot ${prog.deploySlot}: the live binary is still the v2 one`);
  const exp = elfExpectation(args);
  if (!exp) G.fail('deployed ELF', 'no S2 build to compare with (pin UPGRADED_ELF or give --elf)');
  else { const got = deployedElfSha(prog.body, exp.bytes); G.check(got === exp.sha256, 'deployed ELF = the S2 build', `sha256 ${got} (${exp.from})`, `${got ?? `not ${exp.bytes} B + zeros`}, expected ${exp.sha256} (${exp.from})`); }
  G.check(!!prog.authority && prog.authority.equals(deployKey), 'upgrade authority', `${b58(prog.authority)} = the DEPLOY_KEY`, `${b58(prog.authority)}, expected the DEPLOY_KEY ${deployKey.toBase58()}`);

  // IDL
  const idlFile = args.idl || IDL_V3_FILE;
  if (!idl.exists) G.fail('IDL account', `${idl.address.toBase58()} missing`);
  else {
    G.check(idl.authority.equals(deployKey), 'IDL authority', `${idl.authority.toBase58()} = the DEPLOY_KEY`, `${idl.authority.toBase58()}, expected the DEPLOY_KEY ${deployKey.toBase58()}`);
    const same = !idl.error && sameJson(idl.json, readJson(idlFile));
    G.check(same, 'on-chain IDL = the final IDL', `${path.basename(idlFile)} (sha256 ${sha256(fs.readFileSync(idlFile))})`, `differs from ${path.basename(idlFile)}: upgrade it first, then re-run:\n         anchor idl upgrade --filepath ${idlFile} 57UE1U1t23ztg2noLp8pcpGW1B1Xw25rLH6ra9Mchea9 --provider.cluster ${c.rpc} --provider.wallet <DEPLOY_KEY file>`);
  }

  // S7 state
  const dec = makeDecoder(loadIdl(IDL_V3_FILE));
  const [seat, extra, keeper] = await conn.getMultipleAccountsInfo([P.oracleSeat, P.extraState, P.houseKeeper], 'confirmed');
  G.check(!!seat && !!extra, 'S7 accounts', 'OracleSeat and ExtraState exist', `missing: ${[!seat && 'OracleSeat', !extra && 'ExtraState'].filter(Boolean).join(', ')}`);
  G.info('HouseKeeper', keeper ? 'exists (armed by INITIAL_KEEPER after S7)' : 'absent: not armed (F1-b); INITIAL_KEEPER can create it until 2026-12-16 00:00 UTC and anyone with a bond of at least 20 XNT from then (KEEPER_OPEN_TS; arm_keeper needs no upgrade authority)');
  const cfg = (await fetchDecoded(conn, dec, P.config))?.value;
  const pins = readPinsFile(args.pins || PINS_FILE).json;
  if (cfg && pins.architect) G.check(cfg.architect.toBase58() === pins.architect, 'Config.architect = the pinned payee', cfg.architect.toBase58(), `${cfg.architect.toBase58()}, pinned ${pins.architect}`);
  else G.warn('Config.architect', `${cfg ? cfg.architect.toBase58() : 'unreadable'} (no architect pin to compare)`);
  // leftover deploy buffers keep their rent; they stay closable by their own authority after the freeze
  try {
    const bufs = await conn.getProgramAccounts(LOADER_ID, { commitment: 'confirmed', dataSlice: { offset: 0, length: 0 }, filters: [{ memcmp: { offset: 0, bytes: anchor.utils.bytes.bs58.encode(Buffer.from([1, 0, 0, 0, 1])) } }, { memcmp: { offset: 5, bytes: deployKey.toBase58() } }] });
    if (bufs.length) G.warn('buffers of the DEPLOY_KEY', `${bufs.length} left (${bufs.map((b) => b.pubkey.toBase58()).join(', ')}): \`solana program close <BUF>\` returns their rent`); else G.ok('buffers of the DEPLOY_KEY', 'none left');
  } catch (e) { G.info('buffers of the DEPLOY_KEY', `not listed by this RPC (${String(e.message || e).slice(0, 80)})`); }
  // the published freeze conditions (IMMUTABILITY.md): every proof-plan row done and 14 stable days recorded, read from
  // the plan itself; on mainnet a missing one refuses the freeze, on a rehearsal cluster it is only reported
  const plan = proofPlanState(args.proof || DEFAULT_PROOF);
  // on the no-later-than day the published rule burns as is (the missing fronts delisted, the gap stated in the record)
  const lastDay = chainNow * 1000 >= Date.parse(new Date(notAfter).toISOString().slice(0, 10));
  const planGate = (cond, name, okD, failD) => {
    if (cond) return G.ok(name, okD);
    if (!c.mainnet) return G.info(name, `${failD} (rehearsal: not enforced)`);
    if (lastDay) return G.warn(name, `${failD}: the no-later-than day, burned as is; delist those fronts and state the gap in the freeze record`);
    return G.fail(name, failD);
  };
  planGate(!plan.error && plan.pendingRows.length === 0, 'proof plan', 'every row done (steps written "after the freeze" excepted)', plan.error ?? `rows still pending: ${plan.pendingRows.join(', ')}`);
  // the streak must still be unbroken on the day of the freeze: its last filled day is today or yesterday (chain time, UTC)
  const today = new Date(chainNow * 1000).toISOString().slice(0, 10);
  const yesterday = new Date((chainNow - 86_400) * 1000).toISOString().slice(0, 10);
  const fresh = plan.lastDate === today || plan.lastDate === yesterday;
  const range = plan.stableDays ? ` (${plan.runFrom} .. ${plan.runTo})` : '';
  planGate(!plan.error && plan.stableDays >= 14 && fresh, 'stable days', `${plan.stableDays} consecutive health days with no FAIL${range}`,
    plan.error ?? `${plan.stableDays} of 14 consecutive stable days${range}${fresh ? '' : `; the last filled day ${plan.lastDate ?? '-'} is not today (${today}) or yesterday by chain time`}`);
  G.info('manual', 'the owner signs the S9 sheet; SECURITY.md / IMMUTABILITY.md get the hashes after');

  // the freeze transaction
  console.log('\nthe freeze transaction (fee payer: the DEPLOY_KEY)');
  const bal = await balance(conn, deployKey);
  console.log(`  DEPLOY_KEY ${deployKey.toBase58()} balance ${xnt(bal)}`);
  const ixs = [cuLimit(40_000), await idlSetAuthorityIx(deployKey, ERASED), loaderSetAuthorityIx(deployKey, null)];
  const roles = { [deployKey.toBase58()]: 'DEPLOY_KEY', [prog.programData.toBase58()]: 'ProgramData', [idl.address.toBase58()]: 'IDL account' };
  printIxs(ixs, roles);
  const sim = await simulateIxs(conn, ixs, deployKey);
  printSimulation(sim, roles);
  G.check(!sim.err, 'freeze simulation', `ok (${sim.units} compute units)`, sim.code);
  if (G.failed.length) { console.log(`\nS9: ${G.failed.length} check(s) red: nothing ${send ? 'sent' : 'would be sent'}`); for (const r of G.failed) console.log(`  FAIL ${r.name}: ${r.detail}`); return send ? refuse('checks red') : 1; }
  if (!send) { console.log('\nS9 dry run green: nothing was signed or sent (add --send, and --mainnet on X1 mainnet)'); return 0; }

  const r = await sendIxs(conn, ixs, [kp]);
  console.log(`  landed: slot ${r.slot}, block time ${iso(r.blockTime)}, fee ${r.fee} lamports`);
  // the RPC may lag the confirmation: poll at `confirmed` (10 x 1 s), then once at `finalized`
  const readFrozen = async (commitment) => {
    try {
      const p = await readProgram(conn, { commitment });
      const i = await readIdlAccount(conn, commitment);
      const up = p.error ? `unreadable (${p.error})` : b58(p.authority);
      const ia = i.exists ? i.authority.toBase58() : '-';
      return { ok: !p.error && p.authority === null && i.exists && ia === ERASED, line: `upgrade authority ${up}, IDL authority ${ia} (${commitment})` };
    } catch (e) { return { ok: false, line: `not readable at ${commitment} (${String(e.message || e).slice(0, 120)})` }; }
  };
  let v = { ok: false, line: '' };
  for (let k = 0; k < 10 && !v.ok; k++) { if (k) await new Promise((res) => setTimeout(res, 1000)); v = await readFrozen('confirmed'); }
  if (!v.ok) v = await readFrozen('finalized');
  console.log(`  ${v.ok ? 'ok  ' : 'WAIT'} ${v.line}`);
  if (!v.ok) { console.log(`\ntransaction ${r.sig} confirmed; state not yet visible on this RPC: re-run the tool to verify`); return 4; }
  console.log(`  independent checks: solana program show 57UE1U1t23ztg2noLp8pcpGW1B1Xw25rLH6ra9Mchea9 -u ${c.rpc}   (Authority: none)`);
  console.log(`                      anchor idl authority 57UE1U1t23ztg2noLp8pcpGW1B1Xw25rLH6ra9Mchea9 --provider.cluster ${c.rpc}   (${ERASED})`);
  console.log(`  for SECURITY.md / IMMUTABILITY.md: frozen in transaction ${r.sig} (slot ${r.slot}, ${iso(r.blockTime)}); deployed ELF sha256 ${exp.sha256} (${exp.bytes} B), last-deploy slot ${prog.deploySlot}`);
  return writeFreezePins(c);
}

run(main);
