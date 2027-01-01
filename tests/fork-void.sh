#!/usr/bin/env bash
# Fork part of docs/PROOF-2026-11.md rows 25 and 36: a REAL void_epoch (and void_extra_epoch) on a local validator that
# runs the LIVE binary over a read-only copy of X1 mainnet's current state. Mainnet is only READ (getProgramAccounts /
# getAccountInfo); every transaction goes to the local validator, signed by a throwaway key funded by its faucet.
#   1. census (tests/fork-void.mjs census): every program account + the vault PDAs, the live binary and the Core binary;
#   2. hold check: the newest epoch must be inside its 48-h CLAIM_HOLD now (dispatch within 48 h after a weekly epoch);
#   3. a local validator with the live binary (upgradeable, throwaway authority), the Core binary and the cloned accounts;
#   4. tests/fork-void.mjs void: BondTooSmall at minimum - 1, the void at the minimum bond, every effect asserted; the
#      same for the newest extra epoch when it is inside its own hold (else reported as skipped).
# Usage: bash tests/fork-void.sh [--allow-skip] [--rehearse-hold]
#   --allow-skip     outside the hold: print "skipped: epoch N hold ended at <UTC>" and exit 0 (default: exit 1)
#   --rehearse-hold  REHEARSAL ONLY, never a proof row: the cloned newest epochs are edited to look published one hour
#                    ago, so the whole flow can be exercised outside the window; every line is then marked REHEARSAL
# Environment:
#   MAINNET_RPC        read-only RPC (default https://rpc.mainnet.x1.xyz)
#   FORK_DIR           work directory (default /tmp/moonforge-fork-void)
#   FORK_CENSUS_DIR    use a census made earlier by `node tests/fork-void.mjs census <rpc> <dir>` (no RPC needed here)
#   FORK_VALIDATOR     validator binary (default solana-test-validator; e.g. Tachyon's tachyon-test-validator)
#   FORK_VALIDATOR_ARGS  extra validator arguments, split on spaces (e.g. "--url <rpc> --clone-feature-set")
#   FORK_RPC_PORT      local RPC port (default 8899); another value also moves the faucet (+1001), gossip (+2000) and
#                      dynamic ports (+2001..+2100), so the run can sit next to another local validator
set -euo pipefail
cd "$(dirname "$0")/.."
RPC="${MAINNET_RPC:-https://rpc.mainnet.x1.xyz}"
PROGRAM=57UE1U1t23ztg2noLp8pcpGW1B1Xw25rLH6ra9Mchea9
CORE=CoREENxT6tW1HoK8ypY1SxRMZTcVPm7R94rH4PZNhX7d
WORK="${FORK_DIR:-/tmp/moonforge-fork-void}"
VALIDATOR_BIN="${FORK_VALIDATOR:-solana-test-validator}"
read -r -a VALIDATOR_ARGS <<< "${FORK_VALIDATOR_ARGS:-}"
PORT="${FORK_RPC_PORT:-8899}"
LOCAL="http://127.0.0.1:$PORT"
PORT_ARGS=()
[ "$PORT" = 8899 ] || PORT_ARGS=(--rpc-port "$PORT" --faucet-port $((PORT + 1001)) --gossip-port $((PORT + 2000)) --dynamic-port-range "$((PORT + 2001))-$((PORT + 2100))")
SKIP=()
REHEARSE=no
for a in "$@"; do
  case "$a" in
    --allow-skip) SKIP=(--allow-skip) ;;
    --rehearse-hold) REHEARSE=yes ;;
    *) echo "unknown argument $a (--allow-skip | --rehearse-hold)" >&2; exit 2 ;;
  esac
done

if (ss -ltn 2>/dev/null || netstat -ltn 2>/dev/null) | grep -qE ":($PORT|$((PORT + 1001))) "; then
  echo "a validator is already listening on $PORT/$((PORT + 1001)): stop it first or set FORK_RPC_PORT" >&2; exit 1
fi
(cd tests && [ -d node_modules ] || npm install --no-audit --no-fund)

rm -rf "$WORK"; mkdir -p "$WORK"
if [ -n "${FORK_CENSUS_DIR:-}" ]; then
  cp -r "$FORK_CENSUS_DIR"/. "$WORK"/
  rm -f "$WORK/REHEARSAL"
  echo "census: copied from $FORK_CENSUS_DIR ($(ls "$WORK/accounts" | wc -l) accounts)"
else
  node tests/fork-void.mjs census "$RPC" "$WORK"
fi
[ -f tests/fixtures/mpl_core.so ] && CORE_SO=tests/fixtures/mpl_core.so || CORE_SO="$WORK/core.so"
[ "$REHEARSE" = yes ] && node tests/fork-void.mjs shift-hold "$WORK"

# outside the hold: exit 1, or exit 0 with --allow-skip (fork-void.mjs answers 3 for an allowed skip)
set +e
node tests/fork-void.mjs hold "$WORK" "${SKIP[@]}"
rc=$?
set -e
[ "$rc" -eq 3 ] && { echo "fork void: skipped"; exit 0; }
[ "$rc" -eq 0 ] || exit "$rc"

# a throwaway upgrade authority (never used: nothing is upgraded)
node -e 'const {Keypair}=require(require("path").resolve("tests/node_modules/@solana/web3.js"));require("fs").writeFileSync(process.argv[1],JSON.stringify([...Keypair.generate().secretKey]))' "$WORK/upgrade-authority.json"
echo "validator: $("$VALIDATOR_BIN" --version 2>&1 | head -n 1)${VALIDATOR_ARGS[*]:+ (extra args: ${VALIDATOR_ARGS[*]})}"
"$VALIDATOR_BIN" "${VALIDATOR_ARGS[@]}" "${PORT_ARGS[@]}" --reset --quiet --ledger "$WORK/ledger" \
  --upgradeable-program "$PROGRAM" "$WORK/live.so" "$WORK/upgrade-authority.json" \
  --bpf-program "$CORE" "$CORE_SO" --account-dir "$WORK/accounts" &
VALIDATOR=$!
trap 'kill $VALIDATOR 2>/dev/null || true' EXIT
for _ in $(seq 1 300); do
  curl -s -X POST -H 'Content-Type: application/json' -d '{"jsonrpc":"2.0","id":1,"method":"getHealth"}' "$LOCAL" 2>/dev/null | grep -q '"ok"' && break
  kill -0 "$VALIDATOR" 2>/dev/null || { echo "the validator exited; see $WORK/ledger/validator.log" >&2; exit 1; }
  sleep 1
done
sleep 2 # the first slots after genesis

node tests/fork-void.mjs void "$LOCAL" "$WORK" "${SKIP[@]}" && rc=0 || rc=$?
[ "$rc" -eq 3 ] && { echo "fork void: skipped (the hold ended during the run)"; exit 0; }
exit "$rc"
