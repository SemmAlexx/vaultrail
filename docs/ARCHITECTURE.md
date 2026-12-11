# Architecture

```mermaid
flowchart LR
  Browser[React laboratory] -->|loopback HTTP / CSRF| API[Node request boundary]
  API -->|simulate then submit| Anvil[Owned local Anvil EVM]
  Anvil --> Mock[MockDollar faucet]
  Anvil --> Vault[GuardedVault ERC-4626]
  Governor[Synthetic proposer / executor] --> Timelock[TimelockController]
  Timelock -->|manager and admin| Vault
  Guardian[Synthetic guardian] -->|pause only| Vault
  API --> Evidence[Actual receipts / JSON evidence]
```

`contracts/GuardedVault.sol` extends installed OpenZeppelin components; it does not
copy their implementation into this repository. The manager address is chosen at
construction. The app/test governance fixture makes it a real TimelockController,
with proposer/executor restrictions and no bootstrap external admin. The bare
vault can be constructed with another manager: the delay is a deployment choice,
not an intrinsic property of every GuardedVault instance.

`MockDollar` is an unrestricted six-decimal mintable test ERC-20 with no monetary
value or issuer guarantee. No real stablecoin is connected. On fresh launch the
app deploys the mock, timelock and vault, approves synthetic receivers and deposits
125/75 tokens for Alice/Bob. Anvil development accounts are used through unlocked
JSON-RPC calls. No account private keys are read or stored by the application.

The API reads one block and pins balances, cap, pause and operation-state reads
to that block. Receipt history and proposal metadata are held in one Node process,
with a private ignored evidence snapshot. This is not an indexed historical
database. Failed simulations leave no receipt; successful writes await a real
transaction receipt and check its status.

The browser displays decimal-formatted values for readability; the contract and
Node transaction code use integer units/BigInt. The UI is not a settlement ledger.
There are no external strategies, protocol adapters, oracles, fees, accrued yield,
upgrades, live wallets or financial forecasting components.

Relevant primary references:

- [EIP-4626](https://eips.ethereum.org/EIPS/eip-4626)
- [OpenZeppelin ERC-4626 and virtual offsets](https://docs.openzeppelin.com/contracts/5.x/erc4626)
- [TimelockController](https://docs.openzeppelin.com/contracts/5.x/api/governance#TimelockController)
- [Foundry invariant testing](https://www.getfoundry.sh/guides/invariant-testing)
