# Exit Window 1.0 — released scope

## Delivered product

An isolated local ERC-4626 contract laboratory with actual mined receipts, access controls, timelock operations and inspectable transaction evidence.

This release completes the documented local workflow below. Version 1.0 identifies this declared scope, not unlimited features or production certification.

- Start the private local Anvil chain and inspect the seeded synthetic positions.
- Deposit mock assets or redeem shares and inspect the actual mined receipt.
- Pause entry while preserving exits, then inspect the real timelock delay.
- Download the local chain evidence; restart for a fresh independent chain.

## Installation and delivery

- Original application and backend, committed dependency locks, readable source and MIT application license.
- Prerequisite check, explicit installation/production build and local launch through `node scripts/product.mjs`.
- [User guide](USER_GUIDE.md), persistence/recovery notes, security boundary and architecture.
- Public release walkthrough using actual screenshots and a real local recording. No hosted backend is implied by that page.
- Source release archive with generated credentials, private workspaces, models, SDKs, node_modules, database files and build caches excluded.

## Acceptance and limits

The verification record documents 22 unit/fuzz tests, three stateful invariant predicates in a shared campaign, and 17 browser/HTTP scenarios. Read [the actual record](VERIFICATION.md) for native/CI differences, bounded fixtures and retained limitations. Automated checks are not an independent audit or a guarantee for all possible inputs.

Synthetic assets on local chain 31337 only. No real funds, yield strategy, public-chain deployment, remote wallet or independent contract audit. Each stack start creates a fresh chain; transaction hashes do not resolve on public explorers.

Original self-initiated portfolio work developed with AI assistance. All public example data is synthetic; customer contracts, revenue and external deployment are not fabricated.
