import crypto from "node:crypto";

export const CHAIN_ID = Number(process.env.CHAIN_ID || 25925);
export const CONTRACT = process.env.CONTRACT_ADDRESS || "";
export const RPC_URL = process.env.RPC_URL || (CHAIN_ID === 96 ? "https://rpc.bitkubchain.io" : "https://rpc-testnet.bitkubchain.io");
export const EXPLORER = CHAIN_ID === 96 ? "https://www.kubscan.com" : "https://testnet.kubscan.com";

export function hmac(runId, startedAt) {
  const s = process.env.RUN_SECRET;
  if (!s) throw new Error("RUN_SECRET missing");
  return crypto.createHmac("sha256", s).update(`${runId}|${startedAt}`).digest("hex");
}

export function json(res, code, body) {
  res.statusCode = code;
  res.setHeader("Content-Type", "application/json");
  res.setHeader("Cache-Control", "no-store");
  res.end(JSON.stringify(body));
}

export async function readBody(req) {
  if (req.body && typeof req.body === "object") return req.body;
  let raw = "";
  for await (const c of req) raw += c;
  try { return JSON.parse(raw || "{}"); } catch { return {}; }
}
