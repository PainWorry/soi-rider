// Local check of /api/start + /api/claim with a throwaway key (never stored).
import { generatePrivateKey, privateKeyToAccount } from "viem/accounts";
import { recoverTypedDataAddress } from "viem";

const key = generatePrivateKey();
process.env.SCORE_SIGNER_KEY = key;
process.env.RUN_SECRET = "test-only-" + Math.random();
process.env.CONTRACT_ADDRESS = "0x000000000000000000000000000000000000dEaD";
const start = (await import("../api/start.js")).default;
const claim = (await import("../api/claim.js")).default;

const call = (fn, body) => new Promise(res => {
  const r = { statusCode: 0, headers: {}, setHeader() {}, end(s) { res({ code: this.statusCode, body: JSON.parse(s) }); } };
  fn({ method: "POST", body }, r);
});
const player = privateKeyToAccount(generatePrivateKey()).address;
let ok = 0, bad = 0;
const check = (name, cond) => { console.log((cond ? "PASS " : "FAIL ") + name); cond ? ok++ : bad++; };

const t = (await call(start)).body;
check("start returns runId", /^0x[0-9a-f]{64}$/.test(t.runId));

// pretend the run took 60 s
const old = { ...t, startedAt: t.startedAt - 60000 };
old.mac = (await import("../api/_lib.js")).hmac(old.runId, old.startedAt);
const good = await call(claim, { player, ...old, score: 3049, coins: 89 });
check("valid claim signed", good.code === 200);
const signer = await recoverTypedDataAddress({
  domain: { name: "SoiRider", version: "1", chainId: 25925, verifyingContract: process.env.CONTRACT_ADDRESS },
  types: { Claim: [{ name: "player", type: "address" }, { name: "runId", type: "bytes32" }, { name: "score", type: "uint256" }, { name: "coins", type: "uint256" }, { name: "deadline", type: "uint256" }] },
  primaryType: "Claim", message: { player, runId: old.runId, score: 3049n, coins: 89n, deadline: BigInt(good.body.deadline) }, signature: good.body.signature,
});
check("signature recovers to signer", signer === privateKeyToAccount(key).address);
check("bad mac refused", (await call(claim, { player, ...old, mac: "00", score: 10, coins: 1 })).code === 403);
check("100+ coins refused", (await call(claim, { player, ...old, score: 3000, coins: 101 })).code === 400);
check("instant huge score refused", (await call(claim, { player, ...t, score: 9000, coins: 5 })).code === 400);
console.log(`${ok} pass, ${bad} fail`);
process.exit(bad ? 1 : 0);
