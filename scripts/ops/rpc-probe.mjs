// Probes keyless public RPCs for one EVM chain the way the oracle reads it: chain id, latest block, then eth_getLogs over
// one oracle chunk on the portal and on the XEN token (the token range is the heavy one). Prints a table; never sends a
// key or a transaction. Used by .github/workflows/rpc-probe.yml to pick an endpoint that answers GitHub's runners.
//   node scripts/ops/rpc-probe.mjs --chain 56 [--rpc url1,url2] [--chunk 5000]
import { readFileSync, appendFileSync } from "node:fs";

// candidate keyless endpoints per chain (portal and XEN addresses come from deployments/portals.json)
const CANDIDATES = {
  56: [
      "https://bsc-rpc.publicnode.com",
      "https://bsc.rpc.blxrbdn.com",
      "https://bsc-dataseed.bnbchain.org",
      "https://bsc-dataseed1.defibit.io",
      "https://bsc-dataseed1.ninicoin.io",
      "https://bsc.drpc.org",
      "https://1rpc.io/bnb",
      "https://binance.llamarpc.com",
      "https://bsc.meowrpc.com",
      "https://bsc.blockpi.network/v1/rpc/public",
      "https://bsc-pokt.nodies.app",
      "https://bsc.publicnode.com",
      "https://rpc-bsc.48.club",
      "https://bsc.api.onfinality.io/public",
  ],
};

const arg = (k, d) => { const i = process.argv.indexOf(`--${k}`); return i > 0 ? process.argv[i + 1] : d; };
const chainId = Number(arg("chain", "56"));
const chunk = Number(arg("chunk", "5000"));
const extra = (arg("rpc", "") || "").split(",").map((u) => u.trim()).filter(Boolean);
const { portals } = JSON.parse(readFileSync(new URL("../../deployments/portals.json", import.meta.url), "utf8"));
const p0 = portals.find((p) => p.chainId === chainId);
if (!p0) { console.error(`no portal for chain ${chainId}`); process.exit(1); }
const c = { name: p0.chain, xen: p0.xen, rpcs: CANDIDATES[chainId] ?? [] };
const portalAddr = p0.address;

async function rpc(url, method, params, ms = 30000) {
  const t0 = Date.now();
  const r = await fetch(url, {
    method: "POST", headers: { "content-type": "application/json" },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }), signal: AbortSignal.timeout(ms),
  });
  const text = await r.text();
  let j; try { j = JSON.parse(text); } catch { throw new Error(`HTTP ${r.status} ${text.slice(0, 60).replace(/\s+/g, " ")}`); }
  if (j.error) throw new Error(`rpc ${j.error.code} ${String(j.error.message).slice(0, 60)}`);
  return { result: j.result, ms: Date.now() - t0 };
}

const rows = [];
for (const url of [...new Set([...extra, ...c.rpcs])]) {
  const row = { url, chain: "-", head: "-", portalLogs: "-", xenLogs: "-", ok: false };
  try {
    const id = await rpc(url, "eth_chainId", []);
    row.chain = String(Number(id.result));
    if (Number(id.result) !== chainId) throw new Error(`wrong chain ${row.chain}`);
    const head = Number((await rpc(url, "eth_blockNumber", [])).result);
    row.head = String(head);
    const from = "0x" + (head - chunk + 1).toString(16), to = "0x" + head.toString(16);
    const p = await rpc(url, "eth_getLogs", [{ address: portalAddr, fromBlock: from, toBlock: to }]);
    row.portalLogs = `${p.result.length} in ${p.ms} ms`;
    const x = await rpc(url, "eth_getLogs", [{ address: c.xen, fromBlock: from, toBlock: to }], 60000);
    row.xenLogs = `${x.result.length} in ${x.ms} ms`;
    row.ok = true;
  } catch (e) {
    row.err = String(e.message || e).slice(0, 90);
  }
  rows.push(row);
  console.log(`${row.ok ? "OK  " : "FAIL"} ${url} chain=${row.chain} head=${row.head} portal=${row.portalLogs} xen=${row.xenLogs}${row.err ? " err=" + row.err : ""}`);
}

const md = [`### ${c.name} RPC probe (chunk ${chunk} blocks, portal ${portalAddr})`, "",
  "| endpoint | result | head | portal logs | XEN logs | error |", "|---|---|---|---|---|---|",
  ...rows.map((r) => `| ${r.url} | ${r.ok ? "OK" : "FAIL"} | ${r.head} | ${r.portalLogs} | ${r.xenLogs} | ${r.err ?? ""} |`), ""];
if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, md.join("\n"));
const good = rows.filter((r) => r.ok).map((r) => r.url);
console.log(`working: ${good.length ? good.join(",") : "none"}`);
