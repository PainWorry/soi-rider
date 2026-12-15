# Changelog

## Slice 2 – KUB Testnet: save, skins, leaderboard (2026-12-15)
- Contract `contracts/contracts/SoiRider.sol` (kit source as-is). Hardhat 2, solc 0.8.24, evmVersion istanbul, OZ 5.0.2. 6 tests pass.
- `/api/start` gives a signed run ticket; `/api/claim` checks it (HMAC, age < 10 min, plausible score, coins ≤ 100) and signs the EIP-712 claim.
- Result screen: "Save to KUB" sends `claimRun` (legacy tx, simulate first) and shows a KubScan link. Plain-word errors, retry.
- Title screen: Skins shop (buy for 50 SOI on-chain) and Top 10 leaderboard read from the contract.
- `deploy.html`: deploy from your own wallet; no private key ever leaves the wallet.
- Env vars: `CHAIN_ID`, `RPC_URL`, `CONTRACT_ADDRESS` (public), `SCORE_SIGNER_KEY`, `RUN_SECRET` (secret).
- No new save fields.
- Testnet contract `0x2670afe7ab3606fba4e9597203b44db5dc367ac8`. First real claim: tx `0x41846d09…79c35` (score 2837, +89 SOI).
- Result screen: "Main menu" button; coin emoji (showed as a box) replaced with the word "coins".

## Slice 1 – Playable game, no blockchain (2026-12-15)
- 3-lane top-down soi ride for 60 s. Controls: swipe, tap the left or right half of the screen, or the arrow keys / A and D.
- Hazards: pink taxis, tuk-tuks and potholes. Coins come in lines, at most 100 per run. Speed goes up every 10 s.
- Score = distance + 10 per coin + 50 per near miss + 500 for finishing.
- Result screen: score, coins, near misses, Play again. The Save to KUB button is shown but turned off until Phase 2.
- Sound is made in code, with a mute button. All art is drawn in code.
- Save key `soiRider.save.v1`: `muted`, `best`, `skin` (0–2).
