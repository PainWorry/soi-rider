// Loaded only when the player taps Save, Shop or Leaderboard, so first play stays fast.
import { createWalletClient, createPublicClient, custom, http, defineChain, formatEther, parseEther } from "https://esm.sh/viem@2.21.0";

const ABI = [
  { type: "function", name: "claimRun", stateMutability: "nonpayable", inputs: [
    { name: "runId", type: "bytes32" }, { name: "score", type: "uint256" }, { name: "coins", type: "uint256" },
    { name: "deadline", type: "uint256" }, { name: "signature", type: "bytes" }], outputs: [] },
  { type: "function", name: "buySkin", stateMutability: "nonpayable", inputs: [{ name: "skinId", type: "uint8" }], outputs: [] },
  { type: "function", name: "buySkinUSDT", stateMutability: "nonpayable", inputs: [{ name: "skinId", type: "uint8" }], outputs: [] },
  { type: "function", name: "usdt", stateMutability: "view", inputs: [], outputs: [{ type: "address" }] },
  { type: "function", name: "allowance", stateMutability: "view", inputs: [{ name: "o", type: "address" }, { name: "s", type: "address" }], outputs: [{ type: "uint256" }] },
  { type: "function", name: "transfer", stateMutability: "nonpayable", inputs: [{ name: "to", type: "address" }, { name: "a", type: "uint256" }], outputs: [] },
  { type: "function", name: "approve", stateMutability: "nonpayable", inputs: [{ name: "s", type: "address" }, { name: "a", type: "uint256" }], outputs: [] },
  { type: "function", name: "balanceOf", stateMutability: "view", inputs: [{ name: "a", type: "address" }], outputs: [{ type: "uint256" }] },
  { type: "function", name: "ownsSkin", stateMutability: "view", inputs: [{ name: "a", type: "address" }, { name: "id", type: "uint8" }], outputs: [{ type: "bool" }] },
  { type: "function", name: "leaderboard", stateMutability: "view", inputs: [], outputs: [{ type: "tuple[10]", components: [
    { name: "player", type: "address" }, { name: "score", type: "uint256" }] }] },
];

let cfg, chain, pub;
async function config() {
  if (cfg) return cfg;
  const r = await fetch("/api/config");
  if (!r.ok) throw new Error("Server not reachable");
  cfg = await r.json();
  if (!cfg.contract) throw new Error("Contract address not set on the server yet");
  chain = defineChain({
    id: cfg.chainId, name: cfg.chainId === 96 ? "KUB Mainnet" : "KUB Testnet",
    nativeCurrency: { name: "KUB", symbol: cfg.chainId === 96 ? "KUB" : "tKUB", decimals: 18 },
    rpcUrls: { default: { http: [cfg.rpc] } },
    blockExplorers: { default: { name: "KubScan", url: cfg.explorer } },
  });
  pub = createPublicClient({ chain, transport: http(cfg.rpc) });
  return cfg;
}

export function hasWallet() { return !!window.ethereum; }

async function wallet() {
  await config();
  if (!window.ethereum) throw Object.assign(new Error("nowallet"), { kind: "nowallet" });
  const [account] = await window.ethereum.request({ method: "eth_requestAccounts" });
  const hex = "0x" + chain.id.toString(16);
  const current = await window.ethereum.request({ method: "eth_chainId" });
  if (current.toLowerCase() !== hex) {
    try {
      await window.ethereum.request({ method: "wallet_switchEthereumChain", params: [{ chainId: hex }] });
    } catch (e) {
      if (e.code !== 4902 && !String(e.message).includes("Unrecognized")) throw e;
      await window.ethereum.request({ method: "wallet_addEthereumChain", params: [{
        chainId: hex, chainName: chain.name, nativeCurrency: chain.nativeCurrency,
        rpcUrls: [cfg.rpc], blockExplorerUrls: [cfg.explorer] }] });
    }
  }
  return createWalletClient({ account, chain, transport: custom(window.ethereum) });
}

// KUB has no EIP-1559: legacy tx, gas price read from the node, staticCall (simulate) first.
async function send(w, functionName, args, address = cfg.contract) {
  const { request } = await pub.simulateContract({ account: w.account, address, abi: ABI, functionName, args });
  const gasPrice = await pub.getGasPrice();
  const hash = await w.writeContract({ ...request, type: "legacy", gasPrice });
  return hash;
}

export function explain(e) {
  const m = String((e && (e.shortMessage || e.message)) || e);
  if (e && e.kind === "nowallet") return "No wallet found. On a phone, open this page inside your wallet app's browser (for example MetaMask → Browser).";
  if (e && (e.code === 4001 || /reject|denied/i.test(m))) return "You cancelled the request in your wallet.";
  if (/insufficient funds|exceeds the balance/i.test(m)) return "Not enough KUB for gas. Add a little KUB to this wallet and try again.";
  if (/daily limit/i.test(m)) return "You reached today's limit of 500 SOI. Come back tomorrow.";
  if (/claim expired/i.test(m)) return "This save expired. Tap Retry to get a fresh one.";
  if (/already claimed/i.test(m)) return "This run is already saved.";
  if (/ERC20InsufficientBalance/i.test(m)) return "You need 50 SOI for a skin. Play and save more runs.";
  if (/usdt shop off/i.test(m)) return "USDT shop is only on mainnet.";
  if (/allowance|transfer amount exceeds|balance/i.test(m) && /usdt|transferFrom/i.test(m)) return "You need 0.01 USDT (on KUB) for this skin.";
  if (/already owned/i.test(m)) return "You already own this skin.";
  return m.length > 160 ? m.slice(0, 160) + "…" : m;
}

// onStep(text) reports progress for the UI.
export async function saveRun(ticket, score, coins, onStep) {
  onStep("Connect your wallet…");
  const w = await wallet();
  onStep("Checking your run…");
  const r = await fetch("/api/claim", { method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ player: w.account.address, runId: ticket.runId, startedAt: ticket.startedAt, mac: ticket.mac, score, coins }) });
  const s = await r.json();
  if (!r.ok) throw new Error(s.error || "Server refused the run");
  onStep("Confirm in your wallet…");
  const hash = await send(w, "claimRun", [s.runId, BigInt(s.score), BigInt(s.coins), BigInt(s.deadline), s.signature]);
  onStep(`Saving on KUB… <a href="${cfg.explorer}/tx/${hash}" target="_blank" rel="noopener">View tx</a>`);
  const rc = await pub.waitForTransactionReceipt({ hash });
  if (rc.status !== "success") throw new Error("Transaction failed on chain");
  return { hash, url: `${cfg.explorer}/tx/${hash}` };
}

export async function shopState() {
  const w = await wallet();
  const a = w.account.address;
  const [bal, ...owned] = await Promise.all([
    pub.readContract({ address: cfg.contract, abi: ABI, functionName: "balanceOf", args: [a] }),
    ...[0, 1, 2].map(id => pub.readContract({ address: cfg.contract, abi: ABI, functionName: "ownsSkin", args: [a, id] })),
  ]);
  return { address: a, soi: Number(formatEther(bal)), owned };
}

export async function buySkin(id, onStep) {
  const w = await wallet();
  onStep("Confirm in your wallet…");
  const hash = await send(w, "buySkin", [id]);
  onStep(`Buying… <a href="${cfg.explorer}/tx/${hash}" target="_blank" rel="noopener">View tx</a>`);
  const rc = await pub.waitForTransactionReceipt({ hash });
  if (rc.status !== "success") throw new Error("Transaction failed on chain");
  return { hash, url: `${cfg.explorer}/tx/${hash}` };
}

const USDT_PRICE = 10_000n; // 0.01 USDT, 6 decimals
const ZERO = "0x0000000000000000000000000000000000000000";
// Classic Tether: approve only from 0, so reset first if an old allowance is left.
export async function buySkinUSDT(id, onStep) {
  const w = await wallet();
  const usdt = await pub.readContract({ address: cfg.contract, abi: ABI, functionName: "usdt" });
  if (usdt === ZERO) throw new Error("usdt shop off");
  const a = w.account.address;
  const bal = await pub.readContract({ address: usdt, abi: ABI, functionName: "balanceOf", args: [a] });
  if (bal < USDT_PRICE) throw new Error("You need 0.01 USDT (on KUB) for this skin.");
  let allow = await pub.readContract({ address: usdt, abi: ABI, functionName: "allowance", args: [a, cfg.contract] });
  if (allow > 0n && allow < USDT_PRICE) {
    onStep("Step 1/3: reset USDT approval in your wallet…");
    await pub.waitForTransactionReceipt({ hash: await send(w, "approve", [cfg.contract, 0n], usdt) });
    allow = 0n;
  }
  if (allow < USDT_PRICE) {
    onStep("Approve 0.01 USDT in your wallet…");
    await pub.waitForTransactionReceipt({ hash: await send(w, "approve", [cfg.contract, USDT_PRICE], usdt) });
  }
  onStep("Confirm the USDT purchase in your wallet…");
  const hash = await send(w, "buySkinUSDT", [id]);
  onStep(`Buying with USDT… <a href="${cfg.explorer}/tx/${hash}" target="_blank" rel="noopener">View tx</a>`);
  const rc = await pub.waitForTransactionReceipt({ hash });
  if (rc.status !== "success") throw new Error("Transaction failed on chain");
  return { hash, url: `${cfg.explorer}/tx/${hash}` };
}

export async function leaderboard() {
  await config();
  const rows = await pub.readContract({ address: cfg.contract, abi: ABI, functionName: "leaderboard" });
  return { rows: rows.filter(r => r.score > 0n).map(r => ({ player: r.player, score: Number(r.score) })), explorer: cfg.explorer, contract: cfg.contract };
}

// Extra cat slot: plain KUB transfer to the treasury wallet (no contract call).
export async function payKub(amount, onStep) {
  const w = await wallet();
  if (!/^0x[0-9a-fA-F]{40}$/.test(cfg.treasury || "")) throw new Error("The cat slot shop is not open yet.");
  onStep && onStep("Confirm " + amount + " KUB in your wallet…");
  const gasPrice = await pub.getGasPrice();
  const hash = await w.sendTransaction({ to: cfg.treasury, value: parseEther(amount), type: "legacy", gasPrice });
  onStep && onStep("Waiting for KUB Chain…");
  const r = await pub.waitForTransactionReceipt({ hash });
  if (r.status !== "success") throw new Error("Payment failed.");
  return hash;
}

// Premium shirt: plain USDT transfer to the treasury wallet (6 decimals).
export async function payUSDT(amount, onStep) {
  const w = await wallet();
  if (!/^0x[0-9a-fA-F]{40}$/.test(cfg.treasury || "")) throw new Error("The premium shop is not open yet.");
  const usdt = await pub.readContract({ address: cfg.contract, abi: ABI, functionName: "usdt" });
  if (usdt === ZERO) throw new Error("usdt shop off");
  const value = BigInt(Math.round(Number(amount) * 1e6));
  const bal = await pub.readContract({ address: usdt, abi: ABI, functionName: "balanceOf", args: [w.account.address] });
  if (bal < value) throw new Error("You need " + amount + " USDT (on KUB) for this shirt.");
  onStep("Confirm " + amount + " USDT in your wallet…");
  const hash = await send(w, "transfer", [cfg.treasury, value], usdt);
  onStep("Paying… <a href=\"" + cfg.explorer + "/tx/" + hash + "\" target=\"_blank\" rel=\"noopener\">View tx</a>");
  const rc = await pub.waitForTransactionReceipt({ hash });
  if (rc.status !== "success") throw new Error("Transaction failed on chain");
  return { hash, url: cfg.explorer + "/tx/" + hash };
}

// Shared Top 10 names: wallet signs a free message (no gas), server checks the signature.
export async function setName(name) {
  const w = await wallet();
  const signature = await w.signMessage({ account: w.account, message: `Soi Rider name: ${name}` });
  const r = await fetch("/api/names", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ address: w.account.address, name, signature }) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error || "name not saved");
  return { address: w.account.address.toLowerCase(), name: j.name };
}
export async function names() {
  const r = await fetch("/api/names", { cache: "no-store" });
  return r.ok ? (await r.json()).names || {} : {};
}