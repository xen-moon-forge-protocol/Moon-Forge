// A local node over a read-only copy of BSC's current state, for tests/bsc-fork-burn.sh (docs/PROOF-2026-11.md row 4).
// Nothing is compiled or deployed here: the node only serves the live contracts' state at the fork block.
//   BSC_FORK_RPC    a public BSC RPC (required)
//   BSC_FORK_BLOCK  the fork block (optional: the node picks a recent one)
const url = process.env.BSC_FORK_RPC;
if (!url) throw new Error("BSC_FORK_RPC is not set");
const block = process.env.BSC_FORK_BLOCK ? Number(process.env.BSC_FORK_BLOCK) : undefined;

module.exports = {
    solidity: "0.8.20",
    networks: {
        hardhat: {
            // the portal records block.chainid in MissionStarted: the fork keeps BSC's
            chainId: 56,
            forking: { url, ...(block ? { blockNumber: block } : {}) },
            chains: { 56: { hardforkHistory: { cancun: 0 } } },
        },
    },
};
