# Soi Rider brief

- **Core loop:** swipe between 3 lanes of a Bangkok soi, dodge taxis, tuk-tuks and potholes, grab coins, survive 60 s.
- **Meta loop:** save the score on KUB Mainnet, claim SOI coins (max 100 per run, 500 per day), spend 50 SOI on a skin, top-10 on-chain leaderboard.
- **Platform:** phone first, portrait, fills tall screens. Mouse, touch and arrow keys.
- **Stack:** Phase 1 is one `index.html` (canvas, no build step, Node is not installed). Phase 2 adds the contract, viem and two serverless functions.
- **Art:** bright, top-down, thick shapes, Bangkok street. All art is drawn in code and original.
- **KUB rules (the hub wins over the build kit):** chain 96, RPC https://rpc.bitkubchain.io, legacy tx, solc 0.8.24 with `evmVersion: istanbul`, OpenZeppelin 5.0.2.
- **Deadline:** submit at 17:10, closes 17:40 on 15 Dec 2026.
