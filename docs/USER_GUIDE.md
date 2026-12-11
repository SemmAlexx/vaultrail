# Exit Window 1.0 — user guide

An isolated local ERC-4626 contract laboratory with actual mined receipts, access controls, timelock operations and inspectable transaction evidence.

## Install and start

Requirements: Node.js 26.7+ and npm 11+, Python 3.13. Use the source ZIP from the release, or clone the repository. Open a terminal in that project directory.

```sh
node scripts/product.mjs check
node scripts/product.mjs install
node scripts/product.mjs start
```

Open **http://127.0.0.1:8799**. The installer restores the committed dependency locks and builds the original frontend/backend; it does not replace the backend with a browser simulation. First installation needs internet access. No paid provider account or runtime API key is required for the included synthetic examples. The launcher does not install or modify system-wide PostgreSQL/.NET services. Existing occupied ports are refused by the owned stack.

Use PRODUCT_PYTHON to select an installed Python 3.13 executable. The original detailed setup route remains in the root README. Supported/verified operating-system conditions are described in [VERIFICATION.md](VERIFICATION.md).

## Access

The laboratory controls only its isolated mock-token chain. It must remain on loopback.

## Complete the workflow

1. Start the private local Anvil chain and inspect the seeded synthetic positions.
2. Deposit mock assets or redeem shares and inspect the actual mined receipt.
3. Pause entry while preserving exits, then inspect the real timelock delay.
4. Download the local chain evidence; restart for a fresh independent chain.

## Stop, keep and recover work

Use Ctrl-C in the terminal that owns the app. The chain is intentionally ephemeral. Download JSON evidence before stopping if you want to retain the observations. Never supply a real wallet seed or public-chain endpoint.

Retain private state outside Git and public releases. Do not delete or replace it to fix a startup error. Read the visible error, confirm required versions and free ports, then retry. The launcher never automatically resets a working database. After a crash, follow the existing recovery semantics in the root README and architecture record.

## Release boundary

Synthetic assets on local chain 31337 only. No real funds, yield strategy, public-chain deployment, remote wallet or independent contract audit. Each stack start creates a fresh chain; transaction hashes do not resolve on public explorers.

This is an original self-initiated product developed with AI assistance. Public examples are synthetic. No customer deployment, paid contract, customer usage or commercial outcome is claimed.

## Evidence and handover

[22 unit/fuzz tests, three stateful invariant predicates in a shared campaign, and 17 browser/HTTP scenarios](VERIFICATION.md) are described with their actual conditions and limits. The public release walkthrough presents actual captures and a real local recording. It is separate from the locally installed application.

Read [release scope](RELEASE_SCOPE.md), [architecture](ARCHITECTURE.md), the root README and SECURITY.md before adapting the product to other environments. Application code and original synthetic examples use MIT; third-party packages keep their upstream licenses and notices.

## Current 1.2 release

**Exit Window 1.2.0** uses a distinct working interface: Local vault terminal: actual mock assets, mined receipts, paused exits and delayed cap changes. Current captures come from the actual local application. [Paired design QA](../design-qa.md) and [implementation CI](https://github.com/SemmAlexx/exit-window/actions/runs/48809580950) record the observations; the original verification below remains historical evidence. The retained 1.0 video shows the earlier name/interface.

25 domain/contract checks and 17 browser scenarios passed on the implementation commit. Synthetic assets on local chain 31337 only. No real funds, yield strategy, public-chain deployment, remote wallet or independent contract audit. Each stack start creates a fresh chain; transaction hashes do not resolve on public explorers.
