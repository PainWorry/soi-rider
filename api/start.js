import crypto from "node:crypto";
import { hmac, json } from "./_lib.js";

// POST /api/start -> { runId, startedAt, mac }
export default function handler(req, res) {
  if (req.method !== "POST") return json(res, 405, { error: "POST only" });
  try {
    const runId = "0x" + crypto.randomBytes(32).toString("hex");
    const startedAt = Date.now();
    return json(res, 200, { runId, startedAt, mac: hmac(runId, startedAt) });
  } catch (e) {
    return json(res, 500, { error: "Server not configured" });
  }
}
