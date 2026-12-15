import { put, list } from "@vercel/blob";
import { verifyMessage } from "viem";
import { json, readBody } from "./_lib.js";

// GET  /api/names -> { names: { "0xabc…": "Name" } }
// POST /api/names { address, name, signature } -> wallet signs "Soi Rider name: <name>", so only the owner can set it.
// Storage: one public JSON blob. Needs a Vercel Blob store connected to the project (BLOB_READ_WRITE_TOKEN).
const FILE = "soi-names.json";
const clean = s => String(s || "").normalize("NFC").replace(/[^\p{L}\p{N}\p{M} _.-]/gu, "").trim().slice(0, 16);
export const nameMessage = n => `Soi Rider name: ${n}`;

async function load() {
  const { blobs } = await list({ prefix: FILE, limit: 1 });
  if (!blobs.length) return {};
  const r = await fetch(blobs[0].url + "?t=" + Date.now(), { cache: "no-store" });
  return r.ok ? await r.json() : {};
}

export default async function handler(req, res) {
  if (!process.env.BLOB_READ_WRITE_TOKEN) return json(res, 503, { error: "names store not set up" });
  try {
    if (req.method === "GET") return json(res, 200, { names: await load() });
    if (req.method !== "POST") return json(res, 405, { error: "method" });
    const b = await readBody(req);
    const address = String(b.address || "").toLowerCase();
    const name = clean(b.name);
    if (!/^0x[0-9a-f]{40}$/.test(address)) return json(res, 400, { error: "bad address" });
    if (b.name !== name) return json(res, 400, { error: "bad name" });
    const ok = await verifyMessage({ address, message: nameMessage(name), signature: b.signature }).catch(() => false);
    if (!ok) return json(res, 401, { error: "bad signature" });
    const names = await load();
    if (name) names[address] = name; else delete names[address];
    await put(FILE, JSON.stringify(names), { access: "public", addRandomSuffix: false, allowOverwrite: true, contentType: "application/json", cacheControlMaxAge: 60 });
    return json(res, 200, { ok: true, name });
  } catch (e) {
    return json(res, 500, { error: String(e.message || e).slice(0, 200) });
  }
}
