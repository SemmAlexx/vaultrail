# Security assumptions

This laboratory is not audited for production funds. Please report reproducible
issues using this repository's GitHub issues without including secrets or live
customer information.

## Contract boundary

The vault assumes a standard non-rebasing ERC-20 underlying. Deposits reject an
observed transfer delta different from the requested asset amount, atomically;
this detects the tested fee-on-transfer fixture. That check is not a universal
validation of arbitrary or malicious tokens. Rebases, ERC-777 hooks, outbound
transfer fees and real asset contracts are not supported integrations.

OpenZeppelin's ERC-4626 conversion and virtual offset are reused. Rounding and
donations affect share value; a passing donation fixture does not prove every
possible economic attack impossible. There is no per-call minimum-shares or
maximum-assets slippage parameter. The seeded UI is a serial local experiment,
not a public mempool execution interface.

Entry approval covers deposit/mint receivers. Shares remain transferable, and
approved receiver removal does not confiscate shares or block exits. A ceiling
limits new entry; it cannot prevent direct token donations. Zero-value standard
ERC-4626 calls may succeed without moving assets, including when a maximum is zero.

The guardian can pause entry. The timelock manager/admin can change entry policy,
ceiling and roles through scheduled calls; governance is trusted. Sixty seconds
is a demonstration delay, not a recommended production configuration. There is
one synthetic proposer/executor, no multisig, emergency governance or key custody.
ReentrancyGuard protects deposit/withdraw internals; callback fixtures test both
paths. The test suite is engineering evidence, not an independent audit or formal
verification.

## Local application boundary

Both listeners bind to IPv4 loopback. The launcher refuses occupied ports and
owns its child processes. Node checks chain ID, Anvil client name and a captured
genesis hash before operations; these are consistency checks, not authentication
or proof that another local process is trustworthy. Anvil exposes unlocked,
publicly known synthetic development accounts. Never expose its RPC, attach a
real wallet, import keys or reuse it with valuable assets.

The HTTP API has no user authentication. Exact Host checks, CSRF value, Origin /
Sec-Fetch-Site checks, CSP and bounded inputs reduce accidental browser writes;
they do not defend against another local user/process, a compromised machine or
a hostile same-origin script. Secrets are not accepted by the app. Runtime files
are ignored and private to the local account.

Writes are serialized within one Node process. The 500-result idempotency cache
stores successful requests in memory; it is not durable across restart or eviction.
Only the latest 40 receipts are exported. Exported addresses, hashes and mock
balances are public test evidence. Preflight failures are not mined transactions.
Restart discards application memory and the owned ephemeral chain. No public
hosting, uptime, fork simulation, external RPC, protocol adapter, real money or
production monitoring is included.
