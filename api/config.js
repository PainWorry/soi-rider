import { CHAIN_ID, CONTRACT, RPC_URL, EXPLORER, json } from "./_lib.js";

// GET /api/config -> public network settings, so moving to mainnet is an env change only.
export default function handler(req, res) {
  return json(res, 200, { chainId: CHAIN_ID, contract: CONTRACT, rpc: RPC_URL, explorer: EXPLORER });
}
