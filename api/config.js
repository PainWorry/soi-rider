import { CHAIN_ID, CONTRACT, RPC_URL, EXPLORER, json } from "./_lib.js";

// GET /api/config -> public network settings, so moving to mainnet is an env change only.
// CAT_TREASURY: wallet that receives KUB for extra cat slots (public address, set in Vercel env).
const TREASURY = /^0x[0-9a-fA-F]{40}$/.test(process.env.CAT_TREASURY || "") ? process.env.CAT_TREASURY : "";
export default function handler(req, res) {
  return json(res, 200, { chainId: CHAIN_ID, contract: CONTRACT, rpc: RPC_URL, explorer: EXPLORER, treasury: TREASURY });
}
