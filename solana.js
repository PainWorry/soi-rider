// Solana bonus: stamp the run's score (and its KUB tx) as a Memo on Solana devnet.
// Uses the Wallet Standard, so MetaMask (Solana account), Phantom and others work.
import { getWallets } from "https://esm.sh/@wallet-standard/app@1.1.0";
import { Connection, PublicKey, Transaction, TransactionInstruction } from "https://esm.sh/@solana/web3.js@1.95.3";
import bs58 from "https://esm.sh/bs58@6.0.0";

const RPC = "https://api.devnet.solana.com";
const CHAIN = "solana:devnet";
const MEMO = new PublicKey("MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr");

function pickWallet() {
  const ws = getWallets().get().filter(w => w.features["solana:signAndSendTransaction"] || w.features["solana:signTransaction"]);
  return ws[0];
}

export async function stamp(text, onStep) {
  let w = pickWallet();
  if (!w) { await new Promise(r => setTimeout(r, 600)); w = pickWallet(); }
  if (!w) throw new Error("No Solana wallet found. Open in MetaMask (with a Solana account) or Phantom.");
  onStep(`Connect ${w.name} (Solana)…`);
  const { accounts } = await w.features["standard:connect"].connect();
  const acc = accounts[0];
  if (!acc) throw new Error("No Solana account connected.");
  const conn = new Connection(RPC, "confirmed");
  const payer = new PublicKey(acc.address);
  const bal = await conn.getBalance(payer);
  if (bal < 10000) throw new Error(`Your Solana devnet balance is 0. Get free devnet SOL at faucet.solana.com for ${acc.address}`);
  const { blockhash, lastValidBlockHeight } = await conn.getLatestBlockhash();
  const tx = new Transaction({ feePayer: payer, blockhash, lastValidBlockHeight })
    .add(new TransactionInstruction({ programId: MEMO, keys: [{ pubkey: payer, isSigner: true, isWritable: false }], data: new TextEncoder().encode(text) }));
  const bytes = tx.serialize({ requireAllSignatures: false, verifySignatures: false });
  onStep("Confirm on Solana in your wallet…");
  let sig;
  const sas = w.features["solana:signAndSendTransaction"];
  if (sas) {
    const [r] = await sas.signAndSendTransaction({ account: acc, transaction: bytes, chain: CHAIN });
    sig = bs58.encode(r.signature);
  } else {
    const [r] = await w.features["solana:signTransaction"].signTransaction({ account: acc, transaction: bytes, chain: CHAIN });
    sig = await conn.sendRawTransaction(r.signedTransaction);
  }
  onStep("Waiting for Solana…");
  await conn.confirmTransaction({ signature: sig, blockhash, lastValidBlockHeight }, "confirmed");
  return { sig, url: `https://explorer.solana.com/tx/${sig}?cluster=devnet` };
}
