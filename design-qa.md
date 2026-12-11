# Exit Window · contract terminal design QA

final result: passed

## Selected target and paired comparison

The autonomous reference is `docs/design/selected-concept.png` (1487 × 1058). `comparison-final.jpg` and `comparison-focused.jpg` contain the reference and actual rendered application together at the same desktop width, fresh seeded positions and block 11. Actual hashes differ from the concept because they come from the deployed local contracts. The balance strip retains the actual deposit ceiling instead of repeating the block number shown immediately above. The local-only scope remains visible beside the footer.

## Visual gate

Dark ink surfaces, acid-lime controls, thin rectangular rules, horizontal navigation and a two-column positions/action workspace replace the former generic dashboard. Native comparison corrected vertical rhythm: the positions ledger starts at y223 versus target y226; the action inspector starts at y143 versus y146. The pause control and recent mined receipts follow the ledger. No invented wallet connection, public explorer link, yield figure or decorative artwork is used. Remaining small typography differences are P3. No P0, P1 or P2 issue remains in the checked flows.

## Native behavior

Deposited 25 synthetic MUSD: actual assets and shares became 225. Guardian pause succeeded. Withdrawal of 25 succeeded during the pause, returning assets and shares to 200; a new deposit was refused by the contract. A scheduled 2000-MUSD cap change could not execute early. Advancing only the owned local test-chain clock by 61 seconds made the operation ready; execution changed the actual ceiling to 2000 and produced a mined receipt. Full hashes, block and gas were shown in the evidence ledger. Synthetic evidence from that run was retained privately before starting a fresh chain for the baseline capture.

All four application views were checked at 320, 390, 768 and 1440 CSS pixels. Native testing caught an intrinsic-width positions panel and a horizontally clipped mobile navigation action. The panel now contains table scrolling and all mobile navigation controls are visible in two columns. All sixteen final combinations passed without document overflow; fresh browser console error/warning logs were empty.

## Contract and build checks

22 unit/fuzz tests passed. The shared stateful campaign passed all three invariant predicates over 128 runs and 8192 calls, with zero reverts. Solidity compilation, TypeScript and the production build passed. Dependency audit: zero vulnerabilities. Foundry emitted optional harness-discovery/cache warnings without test failures. The browser/HTTP regression suite runs in GitHub CI before release.

## Public materials

The distinct public field-notes page uses five actual application captures. Native checks passed 320, 390, 768 and 1440 layouts, image loading, evidence navigation and copied-command confirmation, with no browser warnings or errors. Historical 1.0 video is explicitly labelled with the previous VaultRail name and interface. Current screenshots are factual; the generated concept is labelled as a design reference and is not presented as a running product.

## Scope

Owned loopback Anvil chain 31337, mock assets only. No real funds, external deployment, financial return or independent contract audit. Each stack start is intentionally a fresh test chain.
