import crypto from "node:crypto";
import { privateKeyToAccount } from "viem/accounts";
import { isAddress, getAddress } from "viem";
import { CHAIN_ID, CONTRACT, hmac, json, readBody } from "./_lib.js";

const MAX_AGE_MS = 35 * 60 * 1000; // Endless mode: runs up to ~30 min can still be saved
const RUN_SECONDS = 1800; // Endless mode has no timer; limits below still scale with real time played; speed is capped at 660 px/s in the game

// Upper bounds that match the game's tuning (speed tops out near 660 px/s -> ~66 points/s of distance).
export function plausible(score, coins, elapsedSec) {
  const ride = Math.min(elapsedSec, RUN_SECONDS + 2);
  const maxCoins = Math.min(100, Math.ceil(ride * 4) + 5);
  if (coins > maxCoins) return "too many coins for the time played";
  const maxScore = Math.ceil(ride * 70) + coins * 10 + Math.ceil(ride * 2) * 50 + 500;
  if (score > maxScore) return "score too high for the time played";
  return null;
}

// POST /api/claim { player, runId, startedAt, mac, score, coins } -> { runId, score, coins, deadline, signature }
export default async function handler(req, res) {
  if (req.method !== "POST") return json(res, 405, { error: "POST only" });
  const key = process.env.SCORE_SIGNER_KEY;
  if (!key || !CONTRACT) return json(res, 500, { error: "Server not configured" });
  const b = await readBody(req);
  const { player, runId, mac } = b;
  const startedAt = Number(b.startedAt), score = Number(b.score), coins = Number(b.coins);

  if (!isAddress(player || "")) return json(res, 400, { error: "bad player address" });
  if (!/^0x[0-9a-fA-F]{64}$/.test(runId || "")) return json(res, 400, { error: "bad runId" });
  if (![startedAt, score, coins].every(n => Number.isSafeInteger(n) && n >= 0)) return json(res, 400, { error: "bad numbers" });
  let good = false;
  try {
    const want = Buffer.from(hmac(runId, startedAt), "hex"), got = Buffer.from(String(mac || ""), "hex");
    good = want.length === got.length && crypto.timingSafeEqual(want, got);
  } catch { good = false; }
  if (!good) return json(res, 403, { error: "run not recognised" });

  const age = Date.now() - startedAt;
  if (age < 0 || age > MAX_AGE_MS) return json(res, 400, { error: "run too old, play again" });
  const why = plausible(score, coins, age / 1000);
  if (why) return json(res, 400, { error: why });

  const account = privateKeyToAccount(key.startsWith("0x") ? key : "0x" + key);
  const deadline = Math.floor(Date.now() / 1000) + 600;
  const signature = await account.signTypedData({
    domain: { name: "SoiRider", version: "1", chainId: CHAIN_ID, verifyingContract: getAddress(CONTRACT) },
    types: { Claim: [
      { name: "player", type: "address" }, { name: "runId", type: "bytes32" },
      { name: "score", type: "uint256" }, { name: "coins", type: "uint256" }, { name: "deadline", type: "uint256" }] },
    primaryType: "Claim",
    message: { player: getAddress(player), runId, score: BigInt(score), coins: BigInt(coins), deadline: BigInt(deadline) },
  });
  return json(res, 200, { runId, score, coins, deadline, signature });
}
