# Exit Window

**Current release: [Exit Window 1.2.0](https://github.com/SemmAlexx/exit-window/releases/tag/v1.2.0).** Local vault terminal: actual mock assets, mined receipts, paused exits and delayed cap changes. [Current product captures](https://semmalexx.github.io/exit-window/) · [Design checks](design-qa.md) · [Name and compatibility](docs/NAME_CHANGE.md).

The full application runs locally. Public pages contain actual captures and a clearly labelled historical 1.0 recording. Synthetic assets on local chain 31337 only. No real funds, yield strategy, public-chain deployment, remote wallet or independent contract audit. Each stack start creates a fresh chain; transaction hashes do not resolve on public explorers.


**Local product release 1.2** · [Watch the real product](https://semmalexx.github.io/exit-window/) · [Download release](https://github.com/SemmAlexx/exit-window/releases/tag/v1.2.0) · [User guide](docs/USER_GUIDE.md) · [Released scope](docs/RELEASE_SCOPE.md)

The public walkthrough contains actual screens and a real local recording. Install the full application on your own machine with the prerequisite check, installer and launcher in the user guide.

### ERC-4626 contract evidence laboratory

An original Solidity, Node.js and React reference for inspecting a token vault on
an **actual local Anvil EVM**. Deposit and withdraw synthetic tokens, pause entry,
schedule delayed governance changes, and inspect real transaction receipts.

![Actual local vault, synthetic positions and deposit controls](docs/images/overview.png)

**This is an engineering laboratory. Mock tokens have no monetary value. No
investment strategy, earned yield, external protocol integration, mainnet
deployment or independent security audit is claimed.**

## What works

- Non-upgradeable ERC-4626 vault using pinned OpenZeppelin Contracts 5.6.1.
  Six-decimal mock assets, a six-digit virtual offset and 12-decimal shares.
- Deposit ceiling and approved entry receivers, with conservative `maxDeposit`
  and `maxMint` values. Direct donations can take assets above the ceiling.
- Separate guardian and manager permissions. The guardian pauses new entry;
  withdrawal and redemption remain available during pause or receiver removal.
- Actual OpenZeppelin TimelockController owns the vault's manager/admin roles.
  Its proposer/executor schedules cap changes and resumption with a 60-second
  **laboratory** delay. Early execution, canceled operations and replay are refused.
- Preflighted local transactions, mined block/hash/gas evidence, same-block
  position reads and a JSON export that excludes the local CSRF value.
- A loopback application with bounded requests, write serialization and a bounded
  process-local idempotency cache. No wallet extension or private key is requested.

Approval applies to the **receiver of new deposits/mints**, not the sender or
subsequent ERC-20 share transfers. This is not a transfer-restricted or compliance
token. A direct donation is not earned yield.

## Run locally

Requirements: Node.js 26+, npm 11+, Python 3.12+, Apple Silicon macOS or Linux x64.
The bootstrap downloads checksum-pinned official Foundry 1.10.1 and Solidity
0.8.35 binaries into this repository's ignored `.artifacts` directory.

```sh
npm ci
python3 scripts/bootstrap.py
.artifacts/bin/forge test
npm run build
python3 scripts/stack.py
```

Open **http://127.0.0.1:8799**. The launcher refuses occupied ports rather than
modifying other services. It owns a fresh Anvil node on 127.0.0.1:8999, deploys three
contracts and seeds synthetic Alice/Bob positions. Stop with Ctrl-C to stop its
children. A new launch creates a fresh chain; browser/application history is not
restored. The private runtime JSON is evidence from that instance, not a recovery
mechanism. Do not run the Node server against an independently managed chain.

## Try the evidence path

1. Deposit 25 mock assets as Alice, then withdraw 25. Inspect the mined receipts.
2. Pause deposits. Attempting entry is refused; an existing position can exit.
3. In Governance, schedule deposit resumption and try executing before ready.
4. Advance the **local test clock** by 61 seconds, then execute the ready operation.
5. Schedule/cancel a cap change or attempt a direct Alice cap change.
6. Export the chain evidence, including actual hashes, blocks and gas usage.

The API simulates a contract write before submission. A refused simulation has
**no mined failed transaction**. Advancing local test time is an EVM test control,
not a transaction or a change to the computer's clock.

![Actual local timelock refusing early execution](docs/images/timelock.png)

## Verify

```sh
.artifacts/bin/forge test
npm run check
npm run build
npx playwright install chromium
npm run test:e2e
npm audit
```

The browser suite starts/stops its own chain and app; stop a manually running
laboratory first. No external blockchain RPC, account or paid API is needed.
Linux CI installs Chromium system dependencies with `--with-deps`.

Recorded checks, the contract threat model and upstream dependencies:

- [Verification and actual evidence](docs/VERIFICATION.md)
- [Architecture and limits](docs/ARCHITECTURE.md)
- [Security assumptions](SECURITY.md)
- [Third-party notices](THIRD_PARTY_NOTICES.md)

## Portfolio context

This is newly authored reference work, not a past client deployment or a security
certification. It demonstrates a focused Solidity/testing capability rather than
claiming to implement a client's MPC platform, production vault strategy or DEX.
The market research supporting the niche is a small dated sample; proposal tiers
do not establish the supply of qualified developers or guarantee contract value.

Original repository code is MIT licensed. OpenZeppelin and tool licenses are
attributed separately. No credentials, databases, real customer data, native
binaries, generated builds or existing private projects are included.
