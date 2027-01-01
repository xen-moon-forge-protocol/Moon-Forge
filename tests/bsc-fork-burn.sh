#!/usr/bin/env bash
# docs/PROOF-2026-11.md row 4 on a fork: a Launchpad burn through the LIVE BSC portal on a local node that serves a
# read-only copy of BSC's current state. BSC is only READ (the node fetches the state it needs from a public RPC); both
# transactions go to the local node, signed by its first test account. tests/bsc-fork-burn.mjs makes every check.
#   1. a local Hardhat node forking BSC (tests/bsc-fork/hardhat.config.cjs), chain id 56;
#   2. node tests/bsc-fork-burn.mjs against it.
# Each public RPC of the list is tried in order until one run passes (a public node may prune the fork block's state
# within minutes; the next one is then tried from a fresh fork).
# Usage: bash tests/bsc-fork-burn.sh
# Needs: `npm ci` at the repository root (Hardhat, ethers) and in agents/kit (the kit's own dependencies).
# Environment:
#   BSC_FORK_RPCS   comma-separated public BSC RPCs (keyless only)
#   BSC_FORK_DIR    work directory (default /tmp/moonforge-bsc-fork)
#   BSC_FORK_PORT   local RPC port (default 8545)
set -euo pipefail
cd "$(dirname "$0")/.."
RPCS="${BSC_FORK_RPCS:-https://bsc-rpc.publicnode.com,https://bsc.publicnode.com,https://bsc.api.pocket.network,https://bsc-dataseed.bnbchain.org}"
WORK="${BSC_FORK_DIR:-/tmp/moonforge-bsc-fork}"
PORT="${BSC_FORK_PORT:-8545}"
mkdir -p "$WORK"
NODE_PID=""
stop_node() { if [ -n "$NODE_PID" ]; then kill "$NODE_PID" 2>/dev/null || true; wait "$NODE_PID" 2>/dev/null || true; NODE_PID=""; fi; }
trap stop_node EXIT

IFS=',' read -r -a LIST <<< "$RPCS"
n=0
for rpc in "${LIST[@]}"; do
  rpc="${rpc// /}"
  [ -n "$rpc" ] || continue
  n=$((n + 1))
  host="${rpc#*://}"; host="${host%%/*}"
  echo "== attempt $n: fork of BSC through $host"
  BSC_FORK_RPC="$rpc" npx hardhat --config tests/bsc-fork/hardhat.config.cjs node --hostname 127.0.0.1 --port "$PORT" > "$WORK/node-$n.log" 2>&1 &
  NODE_PID=$!
  up=no
  for _ in $(seq 1 60); do
    if ! kill -0 "$NODE_PID" 2>/dev/null; then break; fi
    if curl -s -m 5 -H 'content-type: application/json' -d '{"jsonrpc":"2.0","id":1,"method":"eth_chainId","params":[]}' "http://127.0.0.1:$PORT" 2>/dev/null | grep -q '"result"'; then up=yes; break; fi
    sleep 2
  done
  if [ "$up" != yes ]; then
    echo "   the local node did not start through $host:"
    tail -n 15 "$WORK/node-$n.log" | sed 's/^/   | /'
    stop_node
    continue
  fi
  if node tests/bsc-fork-burn.mjs --rpc "http://127.0.0.1:$PORT" --out "$WORK/summary.json" | tee "$WORK/burn-$n.log"; then
    echo "state read through: $host" | tee -a "$WORK/burn-$n.log"
    cp "$WORK/burn-$n.log" "$WORK/summary.txt"
    stop_node
    exit 0
  fi
  echo "   attempt $n failed; the local node's last lines:"
  tail -n 15 "$WORK/node-$n.log" | sed 's/^/   | /'
  stop_node
done
echo "bsc fork burn: no public RPC of the list carried a full run ($n tried)"
exit 1
