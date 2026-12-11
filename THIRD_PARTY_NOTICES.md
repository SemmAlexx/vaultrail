# Third-party notices

The vault, application, small Foundry test interface, fixtures and repository
documentation are independently authored reference work. They depend on upstream
software. This repository does not claim authorship of OpenZeppelin's ERC-20,
ERC-4626, access control, pausing, reentrancy guard or timelock implementations.

| Dependency             | Version | License           | Use                                              |
| ---------------------- | ------- | ----------------- | ------------------------------------------------ |
| OpenZeppelin Contracts | 5.6.1   | MIT               | Imported Solidity building blocks                |
| viem                   | 2.58.13 | MIT               | Local EVM RPC, ABI encoding and receipt handling |
| React / React DOM      | 19.3.1  | MIT               | Browser interface                                |
| Vite                   | 8.4.2   | MIT               | Local frontend build                             |
| TypeScript             | 5.9.3   | Apache-2.0        | Type checking                                    |
| Playwright             | 1.64.1  | Apache-2.0        | Chromium workflow checks                         |
| Foundry                | 1.10.1  | MIT OR Apache-2.0 | Ignored official local tools                     |
| Solidity compiler      | 0.8.35  | GPL-3.0           | Ignored official compiler binary                 |

The Solidity compiler is an external build tool, not included in the source
archive. Foundry, Anvil, Chromium and all other native executables are also excluded.
No vendor source tree or node_modules is published. Installed npm packages retain
their upstream licenses in node_modules; see the lockfile and the complete
[locked-package license inventory](docs/DEPENDENCY_LICENSES.json). Binary-platform
packages in that inventory include optional packages not installed on this Mac.

Upstream repositories: [OpenZeppelin](https://github.com/OpenZeppelin/openzeppelin-contracts),
[viem](https://github.com/wevm/viem), [React](https://github.com/facebook/react),
[Vite](https://github.com/vitejs/vite), [TypeScript](https://github.com/microsoft/TypeScript),
[Playwright](https://github.com/microsoft/playwright), [Foundry](https://github.com/foundry-rs/foundry),
[Solidity](https://github.com/argotorg/solidity).

Screenshots depict the actual local application and synthetic data. No paid fonts,
stock photos, customer assets or third-party illustrations are used.

## Current 1.2 presentation

Current product screenshots are actual captures of original synthetic local workflows. Generated images under docs/design are labelled visual targets and are not product screenshots or browser evidence. System fonts are not redistributed. Locked dependency versions remain unchanged relative to the previous main release. Original dependency licenses and notices remain applicable.
