# Changelog

## Slice 6 – Cat buddy (2026-12-15)
- **Pick one voice clip:** each clip is a chip (🔊 1 · 100%). Tap a chip to highlight it and hear it; Volume, ▶ Listen and 🗑 Delete act only on that clip. Volume is now per clip (new save field `list[].vols[]`, 0.5–4; old `vol` stays as fallback).
- **Fix: new cat played Kuromi's meows.** Saving while the voice cutter was open (no ✂ Add tapped) saved 0 clips. Save now keeps the selected part. Save note says when no voice is set.
- **Cat voice volume:** 🔊 slider 50–400% per cat (new save field `list[].vol`, default 1, clamped 0.5–4). Used in game and in ▶ Play preview.
- **Cat editor fits a phone:** cat grid hides while editing, photo sits next to Round crop/Reset, Start/End sliders side by side, short cutter buttons, card scrolls inside the screen.
- **Share page fits a phone:** buttons no longer run off the right edge (`.btn` min-width 220 px removed there); darker, blurred background.
- Kuromi rename uses the same in-game name box (no browser `prompt()`).
- **Name for Top 10 is now an in-game box** (`#nameAsk`: Save name / Skip, Enter and Esc work) instead of the browser's plain `prompt()`. Empty or Skip keeps the old name. Pause and end screens checked in Apple UI: no change needed.
- Apple UI polish (`ui-apple.css?v=6`): Top 10 title stays on one line; skin buttons no longer wrap (Buy Rainbow fits); gray buttons have brighter blue text.
- **Apple-style UI is now the default** (`ui-apple.css?v=5`; `?ui=old` shows the old look). Endless button is purple. Fixed: `label.btn` (Upload sound) had no box.
- **Edit a saved cat:** tap ✏️ on a custom cat to change photo, crop/erase, name and voices; "🗑 Clear voices" button. Kuromi (built-in) still only renames.
- **Voice cutter:** an uploaded sound opens a waveform with Start/End sliders (0.3–2 s), ▶ Play, ✂ Add clip; ✨ Auto split finds the loud parts and adds up to 4 clips (saved as WAV).
- **Cat photo:** JPG or PNG accepted; ⭕ Round crop; tap the background on the preview to erase it (flood fill); ↺ Reset.
- Default cat renamed **Mok → Kuromi** (saves that still have "Mok" are renamed; custom names kept).
- Pitch: removed "(coins capped)" from the Endless line.
- Pitch: Endless mode on slide 2; Solana line reworded as an optional cross-chain score receipt.
- New **Endless · ∞** mode (mode id `endless`): no timer, ride until you crash. HUD shows ∞. Coins still capped at 100 per run (contract also caps 100/run, 500/day). Server claim window widened: `RUN_SECONDS` 1800, `MAX_AGE_MS` 35 min, so long runs can be saved; score limits still scale with real time played.
- Kept the old UI as default (Apple style stays opt-in). Pitch slides updated, still 5: share card, Top 10 names + medals, Rainbow shirt 1 USDT, KUB cat slots.
- Shared Top 10 names: new `/api/names` (GET map, POST with a free wallet signature "Soi Rider name: <name>"). Stored in a Vercel Blob file `soi-names.json`. Needs a Blob store connected (env `BLOB_READ_WRITE_TOKEN`); until then the API returns 503 and only your own name shows. New dep `@vercel/blob`.
- Apple-style UI proposal: `ui-apple.css`, only active with `?ui=apple` (system font, glass cards, blue primary / red Rush / gray tinted buttons). Compare shots: `artifacts/ui_compare.png`, local page `scripts/ui-compare.html`.
- Skin shop and Top 10 lists: max 52% of screen height, scroll inside with the themed yellow→pink scrollbar; smaller shirt previews.
- Top 10: 🎉 title, rank chips (🥇🥈🥉 then [4]…[10]), gold/silver/bronze rows. Save score now asks for a name (max 16). New save fields `name`, `nameAddr`. Name shows only on this device for your own wallet (no shared name store yet).
- Shop: shirt preview image next to each option. New **Blue** shirt (id 4, normal, free). New premium **Rainbow** shirt (id 3) for 1 USDT: plain USDT transfer to the treasury (`payUSDT` in wallet.js), confirm before paying. New save field `premium` (owned premium ids).
- A cat face rides on the rider's shoulder and bobs. The default cat is **Mok** (`assets/cat-face.webp`); its white background is cleared at load.
- Meows: a quiet meow on a lane switch (max 1 per 400 ms), a loud meow on a crash. The mute button mutes them too.
- Title **Cats** button → grid to pick a cat; **+ Add cat**: PNG face only (no crop, no eraser), a name, and up to 4 voice clips (record or upload, ≥0.3 s, plays the first 2 s). No clips → Mok's meows.
- New `cats.js`. New localStorage key `soiRider.cats.v1` `{pick, list:[{id,name,face}]}` (face = 256 px PNG dataURL). IndexedDB `soiRiderCats` / `voices`, keyed by cat id.
- Free cat names: any text (Thai, emoji), up to 40 chars. Tap any cat's name (✏️) to rename it, the default cat included (new save field `mokName` in `soiRider.cats.v1`).
- Cat catalog scrollbar styled: thin yellow-to-pink bar on a dark track.
- Cat catalog scrolls left/right. 3 free cat slots (Mok included); extra slots cost KUB: slot 4 = 0.1, 5 = 0.2, 6 = 0.4, 7 = 0.8, then 1 KUB each, no cap (phone storage only). Paid by a plain KUB transfer to the treasury wallet (`payKub` in `wallet.js`).
- New save fields in `soiRider.cats.v1`: `paid` (slots bought), `txs` (payment tx hashes). The old 12-cat cap is removed.
- New env var `CAT_TREASURY` (wallet that gets the KUB, returned by `/api/config` as `treasury`). Unset = slot shop closed. Set on prod to the deployer wallet 0xBd73a0dD0636c5C1fE72db8a2819D9961B33bbbb (value is trimmed).
- Share card also shows the rider with the shoulder cat (`window.soiRiderSprite`) and a small game QR bottom-right (`assets/qr.png`).
- 📸 Share score: button on the result screen makes a 1080×1350 card with a big cat face, the score, coins, near misses and a random style + cat line (🎲 New style re-rolls). Share / Instagram uses the phone share sheet; Save image downloads it (fallback when sharing isn't supported). New file `share.js` (`window.SoiShare`); `SoiCats.face()` / `SoiCats.name()` added.
- Pitch slides: `pitch/index.html` (5 slides, ← → keys, F full screen, QR to the game bottom-right; QR image `pitch/qr.png`).
- In-game ⏸ pause button (next to mute; also Esc/P, and auto-pause when the app goes to the background). Pause panel: Resume, or Stop run · Main menu (a stopped run is not saved).
- `?shot=ride` / `?shot=cats` URL opens that screen, for store screenshots. 3 screenshots in `deliverable/` (`soi-rider_shot1_title/2_ride/3_cats.png`, 1920×1080).
- Cover image 1920×1080: `deliverable/soi-rider_cover_1920x1080.png` (rendered from `scripts/cover.html`). KUB Store answers: `docs/kubstore.md`.
- Repo made **public**: https://github.com/PainWorry/soi-rider (secret scan clean first).
- Added `docs/submission.md`: copy/paste answers for the AI Arcade form (all within the character limits).
- Shoulder cat is 3× the first size (54 px).
- Title menu moved to the top of the screen and made smaller, so it no longer covers the rider and cat.
- Taxis now come in 4 paints: pink, green, blue, and yellow top / green bottom (`TAXI_COLORS` table; each hazard gets `col`).
- Tested live at 375×812: the grid, adding a PNG cat, the pick surviving a reload, the shoulder face in a run, no console errors. Not tested: the mic recording or hearing the meows.

## Slice 5 – Rush Hour mode (2026-12-15)
- Title: **Quick Soi · 60 s** and **Rush Hour · 3 min**. Play again keeps the mode.
- Rush Hour: speed capped at 660 px/s, up to 300 coins on the road, saved as coins ÷ 3 (max 100 SOI, contract unchanged).
- Server: `/api/claim` now allows rides up to 180 s (same plausibility formula).

## Slice 4 – Solana bonus: score stamp (2026-12-15)
- Result screen: **Stamp score on Solana** writes `Soi Rider score X coins Y KUB tx 0x…` as a Memo on Solana devnet (Wallet Standard: MetaMask Solana account or Phantom). New file `solana.js`. No new save fields.
- First stamp: `3ruSUvWsVSKdP2wopLb34i1Eo8ppA2wbqZJqzi81ja2pTyrPNfkfUPCkzesckz34wS2MoM9uNiRN8egzHMCitM4g` (devnet) from `8Td1WUFD…AErZZ`.
- Setup: MetaMask Solana account → Devnet, free SOL from faucet.solana.com.

## Slice 3 – KUB Mainnet + USDT skin (2026-12-15)
- Contract adds `buySkinUSDT(skinId)`: pays 0.01 USDT (6 decimals) to the owner. Constructor is now `(signer, usdt)`; zero usdt = shop off (testnet). 7 tests pass (Tether-style mock).
- Shop shows a second button "Buy X (0.01 USDT)". wallet.js resets an old allowance to 0 before approve (classic Tether rule).
- **Mainnet contract:** `0x82871eb00b1c1bd5291cb02401be91c6b47c2eb0` (chain 96). Signer `0x5300…AF65`, owner Deployer `0xBd73…bbbb`, USDT `0x21Cd…350B`. Deploy cost ~0.055 KUB.
  Note: same address as the old first testnet contract, because the Deployer's nonce was 0 on both chains.
- **First mainnet txs:** save `0xd51f4e773d5041dc930e2f146f23f56a94f56b5d73e0b028f3bc7b3c4ade97ee`, USDT skin buy `0x04d7dbf58e42ca9a2166fcdcccab411be91a83617626e2a429def66de237a9be`.
- Fix: tx link now shows as soon as the wallet sends (before the block), so a slow receipt or refresh error can no longer hide it.
- **Wallet note:** MetaMask error "method and/or account has not been authorized" = the site was still connected for the old testnet/account. Fix: disconnect the site in MetaMask, reconnect with the Deployer, switch to KUB Mainnet (96), reload.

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

