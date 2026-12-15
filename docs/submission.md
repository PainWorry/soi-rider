# AI Arcade submission – copy/paste

## Game name
Soi Rider

## One-line pitch
Weave a Bangkok motorbike through taxis and tuk-tuks with your cat on your shoulder, then save your score on KUB.

## About the game
Soi Rider is a top-down motorbike dash through a busy Bangkok soi. Tap or swipe left and right to switch between 3 lanes. Dodge colorful taxis, tuk-tuks and potholes, grab coins, and ride close to cars for near-miss bonus points. The speed keeps rising, so every run gets tense fast.

Two modes: Quick Soi (60 s) and Rush Hour (3 min). Your cat buddy rides on your shoulder and meows when you switch lanes or crash. Add your own cat: upload a PNG of its face, give it any name, and record its real meow.

After a run, save your score to the KUB Mainnet Top 10 and mint your coins as SOI tokens. Buy rider skins with SOI or with 0.01 USDT, and stamp your score on Solana for fun.

## Genre
Arcade / Racing (lane-dodge runner)

## App link
https://soi-rider.vercel.app

## GitHub link
https://github.com/PainWorry/soi-rider   (repo must be made public first)

## Present
Demo onsite

## Contract address
0x82871eb00b1c1bd5291cb02401be91c6b47c2eb0

## A game transaction (tx hash)
0xd51f4e773d5041dc930e2f146f23f56a94f56b5d73e0b028f3bc7b3c4ade97ee

## What's on-chain, and why
One contract on KUB Mainnet holds the Top 10 board (one row per wallet, best score), mints run coins as SOI tokens, and sells rider skins for SOI or 0.01 USDT. Scores are checked and signed by the server (EIP-712), so the browser can't mint coins by itself. On-chain means the board is public, can't be faked, and players truly own their coins and skins.

## AI tools you used
Claude Code, Claude

## What AI helped you build
Claude Code built almost everything from my brief: the canvas game (lanes, traffic, coins, near-miss, Rush Hour mode, cat buddy with custom photo and recorded meows), the Solidity contract with Hardhat tests (score board, SOI mint, skin shop, USDT payment), the EIP-712 claim server on Vercel, the viem wallet code, and the Solana memo feature. It also deployed to testnet and mainnet, debugged wallet errors, and tested each slice in a phone-size browser. I directed the design, tested on my phone, and supplied the cat photo and meow sounds.

## Solana – Yes
### Solana feature
After a run, tap "Stamp score on Solana". The game connects a Solana wallet (Wallet Standard, e.g. Phantom) and writes a memo with your score, coins and the KUB save tx onto Solana devnet. It is a cross-chain receipt of your run, with an explorer link in the game.

### Solana proof
https://explorer.solana.com/tx/3ruSUvWsVSKdP2wopLb34i1Eo8ppA2wbqZJqzi81ja2pTyrPNfkfUPCkzesckz34wS2MoM9uNiRN8egzHMCitM4g?cluster=devnet

## USDT on KUB – Yes
### How does USDT work in your app?
In the Skins shop, each skin can be bought for 0.01 USDT on KUB Mainnet (USDT 0x21Cd…350B). The game checks your USDT balance, asks for approval of exactly 0.01 USDT, then calls buySkinUSDT on our contract. The contract sends the USDT to the owner and unlocks the skin on-chain.

### USDT transaction on KUB (tx hash)
0x04d7dbf58e42ca9a2166fcdcccab411be91a83617626e2a429def66de237a9be
