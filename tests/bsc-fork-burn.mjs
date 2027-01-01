// docs/PROOF-2026-11.md row 4 on a fork: a Launchpad burn through the LIVE BSC portal, on a local node that serves a
// read-only copy of BSC's current state (tests/bsc-fork-burn.sh starts it). Nothing is sent to BSC.
//
// The calldata is the agent kit's (encodeApprove, encodeEnterForge) and the event is read with the kit's
// parseMissionStarted. The kit's burnXen itself is not used: it needs a binding quote from the week-so-far feed, and
// the feed gives none for a chain it skips (that refusal is the reason this row is proven on a fork).
//
// The burner is the local node's first test account. A fork has no key of a real XEN holder, so its XEN balance is
// written into the fork's storage (the XEN token's balance mapping); everything after that is the live code: XEN's
// approve and burn(), the portal's enterForge and its onTokenBurned callback.
//
// Checked: the portal and XEN addresses of deployments/portals.json hold code and the portal's xen() is BSC's XEN;
// enterForge is refused with amount 0 (InvalidAmount), with tier 3 (InvalidTier) and without an allowance; after the
// approval of the exact amount the burn goes through; MissionStarted carries the next mission id, the burner, the
// amount, tier 0, the X1 destination, chain id 56; totalMissions + 1, totalBurned + amount, XEN's totalSupply − amount,
// XEN's userBurns(burner) + amount, the burner's balance and allowance back to 0; eth_getLogs on the portal with the
// MissionStarted topic (the oracle's read) returns the same event.
//
// Usage: node tests/bsc-fork-burn.mjs [--rpc http://127.0.0.1:8545] [--out summary.json]
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ethers } from 'ethers';
import { PORTAL, portalFor, encodeApprove, encodeEnterForge, parseMissionStarted, MISSION_STARTED_TOPIC, x1ToBytes32 } from '../agents/kit/burn.mjs';

const arg = (name, dflt) => { const i = process.argv.indexOf(name); return i > 0 && process.argv[i + 1] ? process.argv[i + 1] : dflt; };
const RPC = arg('--rpc', 'http://127.0.0.1:8545');
const OUT = arg('--out', '');
const CHAIN_ID = 56;
// the proof wallet P1 on X1 (the destination of rows 1, 2, 3 and 5)
const X1_DESTINATION = '9tifTpWYqb3vPajHxxEVLgzZHGnXCq7gyK3aVv7bLBFZ';
const AMOUNT = 1_000_000n * 10n ** 18n; // 1,000,000 XEN

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const deployed = JSON.parse(fs.readFileSync(path.join(root, 'deployments', 'portals.json'), 'utf8')).portals.find((p) => p.chainId === CHAIN_ID);

let failed = 0;
const ok = (cond, label, detail = '') => {
  if (cond) console.log(`  ok   ${label}${detail ? `: ${detail}` : ''}`);
  else { failed++; console.log(`  FAIL ${label}${detail ? `: ${detail}` : ''}`); }
  return !!cond;
};
const must = (cond, label, detail = '') => { if (!ok(cond, label, detail)) { console.log(`bsc fork burn: stopped (${failed} failed)`); process.exit(1); } };

const xenAbi = new ethers.Interface([
  'function balanceOf(address) view returns (uint256)',
  'function allowance(address,address) view returns (uint256)',
  'function totalSupply() view returns (uint256)',
  'function userBurns(address) view returns (uint256)',
]);
const portalAbi = new ethers.Interface([
  'function xen() view returns (address)',
  'function totalMissions() view returns (uint256)',
  'function totalBurned() view returns (uint256)',
  'error InvalidAmount()',
  'error InvalidTier()',
]);

const provider = new ethers.JsonRpcProvider(RPC, undefined, { batchMaxCount: 1 });
const view = async (iface, to, fn, args = []) => iface.decodeFunctionResult(fn, await provider.call({ to, data: iface.encodeFunctionData(fn, args) }))[0];
/** The revert data of a simulated call, '' when it did not revert, null when the node gave no data. */
const revertOf = async (tx) => {
  try {
    await provider.call(tx);
    return '';
  } catch (e) {
    const d = e?.data ?? e?.info?.error?.data ?? e?.error?.data ?? null;
    return typeof d === 'string' ? d : d?.data ?? null;
  }
};
const slotKey = (holder, slot) => ethers.keccak256(ethers.AbiCoder.defaultAbiCoder().encode(['address', 'uint256'], [holder, slot]));
const quantity = (hex) => '0x' + BigInt(hex).toString(16);
const word = (n) => ethers.zeroPadValue(ethers.toBeHex(n), 32);

// ── 1. the fork and the live contracts ──────────────────────────────────────────────────────────────────────────
const net = await provider.getNetwork();
must(Number(net.chainId) === CHAIN_ID, 'the local node reports BSC\'s chain id', String(net.chainId));
const forkBlock = await provider.getBlockNumber();
const forkTime = (await provider.getBlock(forkBlock)).timestamp;
console.log(`  fork at BSC block ${forkBlock} (${new Date(forkTime * 1000).toISOString()})`);
// one empty local block on top: every read and simulation below runs on the local node's own block (BSC's state at the
// fork block), under the local node's rules, not as a historical call at BSC's block
await provider.send('hardhat_mine', ['0x1']);

const kit = portalFor(CHAIN_ID);
must(!!deployed && !!kit, 'BSC is listed in deployments/portals.json and in the kit');
must(deployed.address.toLowerCase() === PORTAL.toLowerCase() && kit.portal.toLowerCase() === PORTAL.toLowerCase(), 'one portal address in the deployment record and the kit', PORTAL);
must(deployed.xen.toLowerCase() === kit.xen.toLowerCase(), 'one XEN address in the deployment record and the kit', kit.xen);
const XEN = ethers.getAddress(kit.xen);
const portalCode = await provider.getCode(PORTAL);
const xenCode = await provider.getCode(XEN);
must(portalCode.length > 2 && xenCode.length > 2, 'the portal and XEN hold code on the fork', `portal ${(portalCode.length - 2) / 2} bytes (keccak256 ${ethers.keccak256(portalCode)}), XEN ${(xenCode.length - 2) / 2} bytes`);
must(String(await view(portalAbi, PORTAL, 'xen')).toLowerCase() === XEN.toLowerCase(), 'the portal\'s xen() is BSC\'s XEN', XEN);

const signer = await provider.getSigner(0);
const burner = await signer.getAddress();
console.log(`  burner (the local node's first test account): ${burner}`);
must((await provider.getBalance(burner)) > 0n, 'the burner holds local gas');

const before = {
  missions: await view(portalAbi, PORTAL, 'totalMissions'),
  burned: await view(portalAbi, PORTAL, 'totalBurned'),
  supply: await view(xenAbi, XEN, 'totalSupply'),
  userBurns: await view(xenAbi, XEN, 'userBurns', [burner]),
  balance: await view(xenAbi, XEN, 'balanceOf', [burner]),
};
console.log(`  before: totalMissions ${before.missions}, totalBurned ${before.burned}, XEN totalSupply ${before.supply}, userBurns(burner) ${before.userBurns}`);
must(before.supply > AMOUNT, 'XEN\'s totalSupply is above the amount');

// ── 2. the burner's XEN: written into the fork's storage (no real holder's key exists here) ─────────────────────
let balanceSlot = -1;
for (let slot = 0; slot < 16 && balanceSlot < 0; slot++) {
  const key = quantity(slotKey(burner, slot));
  const old = await provider.send('eth_getStorageAt', [XEN, key, 'latest']);
  await provider.send('hardhat_setStorageAt', [XEN, key, word(before.balance + AMOUNT)]);
  if ((await view(xenAbi, XEN, 'balanceOf', [burner])) === before.balance + AMOUNT) balanceSlot = slot;
  else await provider.send('hardhat_setStorageAt', [XEN, key, ethers.zeroPadValue(old, 32)]);
}
must(balanceSlot >= 0, 'the burner\'s XEN balance written into the fork', `+ ${AMOUNT} wei (balance mapping at storage slot ${balanceSlot}); totalSupply left as on BSC`);

// ── 3. refusals (simulated) ─────────────────────────────────────────────────────────────────────────────────────
const burnData = encodeEnterForge(AMOUNT, 0, X1_DESTINATION);
ok(burnData.length === 2 + 8 + 64 * 3 && burnData.endsWith(x1ToBytes32(X1_DESTINATION).slice(2)), 'the kit\'s enterForge calldata ends with the X1 destination\'s 32 bytes');
const zeroAmount = burnData.slice(0, 10) + '0'.repeat(64) + burnData.slice(74);
const tierThree = burnData.slice(0, 74) + '0'.repeat(63) + '3' + burnData.slice(138);
const sel = (name) => portalAbi.getError(name).selector;
const r0 = await revertOf({ from: burner, to: PORTAL, data: zeroAmount });
ok(r0 === sel('InvalidAmount'), 'amount 0 refused with InvalidAmount', String(r0));
const r3 = await revertOf({ from: burner, to: PORTAL, data: tierThree });
ok(r3 === sel('InvalidTier'), 'tier 3 refused with InvalidTier', String(r3));
const rNoAllowance = await revertOf({ from: burner, to: PORTAL, data: burnData });
ok(rNoAllowance !== '', 'a burn without an allowance is refused', rNoAllowance === null ? 'reverted' : String(rNoAllowance).slice(0, 138));

// ── 4. the approval of the exact amount, then the burn ──────────────────────────────────────────────────────────
const approveTx = await signer.sendTransaction({ to: XEN, data: encodeApprove(PORTAL, AMOUNT) });
const approveRcpt = await approveTx.wait();
must(approveRcpt.status === 1, 'approve(portal, amount) mined', approveTx.hash);
ok((await view(xenAbi, XEN, 'allowance', [burner, PORTAL])) === AMOUNT, 'the allowance is the exact amount');

const burnTx = await signer.sendTransaction({ to: PORTAL, data: burnData });
const rcpt = await burnTx.wait();
must(rcpt.status === 1, 'enterForge mined', `${burnTx.hash} in local block ${rcpt.blockNumber}, gas ${rcpt.gasUsed}`);
const ev = parseMissionStarted(rcpt, PORTAL);
must(!!ev, 'the receipt carries the portal\'s MissionStarted');
ok(ev.missionId === before.missions + 1n, 'mission id = totalMissions before + 1', String(ev.missionId));
ok(ev.pilot.toLowerCase() === burner.toLowerCase(), 'the event names the burner');
ok(ev.amount === AMOUNT, 'the event carries the amount', String(ev.amount));
ok(ev.tier === 0, 'the event carries tier 0 (Launchpad)');
ok(ev.x1 === X1_DESTINATION, 'the event carries the X1 destination', ev.x1);
ok(ev.chainId === CHAIN_ID, 'the event carries chain id 56');
const minedAt = (await provider.getBlock(rcpt.blockNumber)).timestamp;
ok(ev.timestamp === minedAt, 'the event carries the block time', String(ev.timestamp));

// ── 5. the effects ──────────────────────────────────────────────────────────────────────────────────────────────
const after = {
  missions: await view(portalAbi, PORTAL, 'totalMissions'),
  burned: await view(portalAbi, PORTAL, 'totalBurned'),
  supply: await view(xenAbi, XEN, 'totalSupply'),
  userBurns: await view(xenAbi, XEN, 'userBurns', [burner]),
  balance: await view(xenAbi, XEN, 'balanceOf', [burner]),
  allowance: await view(xenAbi, XEN, 'allowance', [burner, PORTAL]),
};
ok(after.missions === before.missions + 1n, 'totalMissions + 1', String(after.missions));
ok(after.burned === before.burned + AMOUNT, 'totalBurned + amount', String(after.burned));
ok(after.supply === before.supply - AMOUNT, 'XEN totalSupply − amount (the XEN left the supply)', String(after.supply));
ok(after.userBurns === before.userBurns + AMOUNT, 'XEN userBurns(burner) + amount (XEN\'s own burn ledger)', String(after.userBurns));
ok(after.balance === before.balance, 'the burner\'s XEN balance is back to what it was', String(after.balance));
ok(after.allowance === 0n, 'the allowance is spent');

// ── 6. the oracle's read: eth_getLogs on the portal with the MissionStarted topic ───────────────────────────────
const logs = await provider.getLogs({ address: PORTAL, topics: [MISSION_STARTED_TOPIC], fromBlock: rcpt.blockNumber, toBlock: rcpt.blockNumber });
const read = parseMissionStarted({ logs }, PORTAL);
ok(logs.length === 1 && !!read && read.missionId === ev.missionId && read.amount === AMOUNT && read.x1 === X1_DESTINATION, 'eth_getLogs returns the same MissionStarted', `${logs.length} log`);

const summary = {
  chainId: CHAIN_ID, forkBlock, forkTime, portal: PORTAL, xen: XEN, portalCodeKeccak256: ethers.keccak256(portalCode), burner, balanceSlot,
  amountWei: AMOUNT.toString(), x1: X1_DESTINATION, missionId: ev.missionId.toString(), localBurnTx: burnTx.hash, localApproveTx: approveTx.hash,
  before: Object.fromEntries(Object.entries(before).map(([k, v]) => [k, v.toString()])), after: Object.fromEntries(Object.entries(after).map(([k, v]) => [k, v.toString()])), failed,
};
if (OUT) fs.writeFileSync(OUT, JSON.stringify(summary, null, 2) + '\n');
console.log(failed ? `bsc fork burn: ${failed} FAILED` : `bsc fork burn: all checks passed (mission ${ev.missionId} on a fork of BSC block ${forkBlock}; nothing was sent to BSC)`);
process.exit(failed ? 1 : 0);
