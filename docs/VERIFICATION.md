# Verification record

Recorded 11 December 2026 on Apple Silicon macOS, with native Foundry 1.10.1,
Solidity 0.8.35, Node.js 26.7.0 and Chromium through Playwright 1.64.1.
GitHub Actions also runs the pinned Linux x64 toolchain on Ubuntu 24.04.

## Contracts

**22 unit/fuzz tests passed**: 19 deterministic tests and three fuzz tests with
512 cases each (1,536 fuzz cases). Foundry additionally passed **three stateful
invariant predicates** in one grouped campaign of 128 runs / 8,192 handler calls,
with zero unexpected reverts. These are 8,192 calls shared by the three predicates,
not three separate campaigns or 24,576 distinct transactions.

Coverage includes deposit/redeem conservation, mint preview and decimals, cap
limits, receiver approval, exit during pause/removal, unauthorized role changes,
share allowances, donations/rounding fixtures, reduced caps, early/ready timelock
execution, cancellation, replay, atomic fee-on-transfer rejection, and reentrant
transfer callbacks on deposit and withdrawal.

The stateful handler selects three funded synthetic actors and randomly deposits,
redeems and donates. It checks total underlying asset conservation, share
conservation and aggregate redeemable claims against vault assets. It does not
exercise arbitrary token implementations, external strategies, public mempool
ordering or governance changes in that campaign. Those limits matter when
interpreting the results.

Foundry 1.10.1 groups the three predicates under one JSON result entry. Its optional
invariant-target metadata probing may warn that extra getter methods are absent;
the implemented contract/selector targets and the campaign results are recorded in
[the compact contract results](evidence/contract-results.json).

## Browser, HTTP and real EVM

**17 Chromium/HTTP workflows passed**, with retries disabled and one worker:

- Actual seed balances and deployed contract addresses.
- Browser deposit/withdraw with transaction status, block and gas independently
  checked against the local node's `eth_getTransactionReceipt` result.
- Unapproved entry and invalid quantities leave the chain unchanged.
- Retried successful action returns the same receipt; changed payload is refused.
- Paused entry is refused while an existing position exits.
- Actual TimelockController early refusal, delayed resumption and cap change.
- Completed operation replay, cancellation and direct actor role violation.
- Direct donation changes assets without minting shares.
- CSRF/origin guards, request type/identifier/size bounds and HTTP headers.
- Real browser JSON download matching on-chain state, excluding the CSRF value.
- All four views at widths 1440, 768, 390 and 320 pixels without page overflow.

The suite starts its own fresh loopback chain and stops the owned processes.
Screenshots are browser captures from that run, not mockups. The exported
[chain evidence](evidence/chain-evidence.json) contains local synthetic transaction
receipts. Hashes belong to that ephemeral chain instance and are not available in
a public blockchain explorer. The export records the latest 40 receipts, not a
complete transaction index. A later fresh run will have a different genesis/time.

## Build and dependencies

TypeScript checking, production frontend build, Node syntax checks and full npm
audit passed. The recorded lockfile audit reported zero known vulnerabilities;
this is a dated advisory check, not a claim that dependencies are flaw-free.
Pinned third-party licenses are inventoried separately. Source-tree and full Git
history secret scans precede publication; generated artifacts and dependencies
are excluded from the public source tree.

No real funds, public-chain transaction, remote wallet, client system, external
DeFi adapter, load test, formal verification or independent audit was performed.

## Current 1.2 release

**Exit Window 1.2.0** uses a distinct working interface: Local vault terminal: actual mock assets, mined receipts, paused exits and delayed cap changes. Current captures come from the actual local application. [Paired design QA](../design-qa.md) and [implementation CI](https://github.com/SemmAlexx/exit-window/actions/runs/48809580950) record the observations; the original verification below remains historical evidence. The retained 1.0 video shows the earlier name/interface.

25 domain/contract checks and 17 browser scenarios passed on the implementation commit. Synthetic assets on local chain 31337 only. No real funds, yield strategy, public-chain deployment, remote wallet or independent contract audit. Each stack start creates a fresh chain; transaction hashes do not resolve on public explorers.
