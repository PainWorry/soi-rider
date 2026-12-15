const assert = require("assert");
const hre = require("hardhat");
const { createWalletClient, createPublicClient, custom, parseEther, keccak256, toHex } = require("viem");
const { privateKeyToAccount, generatePrivateKey } = require("viem/accounts");

describe("SoiRider", function () {
  let usdt, mabi, pub, owner, player, signer, address, abi, chainId;

  before(async () => {
    const art = await hre.artifacts.readArtifact("SoiRider");
    abi = art.abi;
    const transport = custom(hre.network.provider);
    pub = createPublicClient({ transport });
    chainId = await pub.getChainId();
    const [a0, a1] = await hre.network.provider.request({ method: "eth_accounts" });
    owner = createWalletClient({ account: a0, transport });
    player = createWalletClient({ account: a1, transport });
    signer = privateKeyToAccount(generatePrivateKey());
    const m = await hre.artifacts.readArtifact("MockTetherUSDT");
    mabi = m.abi;
    const mh = await owner.deployContract({ abi: m.abi, bytecode: m.bytecode, chain: null, type: "legacy" });
    usdt = (await pub.waitForTransactionReceipt({ hash: mh })).contractAddress;
    const hash = await owner.deployContract({ abi, bytecode: art.bytecode, args: [signer.address, usdt], chain: null, type: "legacy" });
    address = (await pub.waitForTransactionReceipt({ hash })).contractAddress;
  });

  const sign = (who, runId, score, coins, deadline, acct = signer) =>
    acct.signTypedData({
      domain: { name: "SoiRider", version: "1", chainId, verifyingContract: address },
      types: { Claim: [
        { name: "player", type: "address" }, { name: "runId", type: "bytes32" },
        { name: "score", type: "uint256" }, { name: "coins", type: "uint256" }, { name: "deadline", type: "uint256" }] },
      primaryType: "Claim",
      message: { player: who, runId, score, coins, deadline },
    });
  const now = async () => (await pub.getBlock()).timestamp;
  const claim = (w, args) => w.writeContract({ address, abi, functionName: "claimRun", args, chain: null, type: "legacy" });
  const read = (fn, args = []) => pub.readContract({ address, abi, functionName: fn, args });
  const rejects = async (p, msg) => { await assert.rejects(p, e => String(e.message).includes(msg)); };

  it("valid claim mints coins and sets the board", async () => {
    const runId = keccak256(toHex("run1")), dl = (await now()) + 600n;
    const sig = await sign(player.account.address, runId, 1234n, 60n, dl);
    await claim(player, [runId, 1234n, 60n, dl, sig]);
    assert.equal(await read("balanceOf", [player.account.address]), parseEther("60"));
    const board = await read("leaderboard");
    assert.equal(board[0].player.toLowerCase(), player.account.address.toLowerCase());
    assert.equal(board[0].score, 1234n);
  });

  it("repeated claim fails", async () => {
    const runId = keccak256(toHex("run1")), dl = (await now()) + 600n;
    const sig = await sign(player.account.address, runId, 1234n, 60n, dl);
    await rejects(claim(player, [runId, 1234n, 60n, dl, sig]), "run already claimed");
  });

  it("wrong signer fails", async () => {
    const runId = keccak256(toHex("run2")), dl = (await now()) + 600n;
    const sig = await sign(player.account.address, runId, 10n, 5n, dl, privateKeyToAccount(generatePrivateKey()));
    await rejects(claim(player, [runId, 10n, 5n, dl, sig]), "bad signature");
  });

  it("someone else cannot use my signature", async () => {
    const runId = keccak256(toHex("run3")), dl = (await now()) + 600n;
    const sig = await sign(player.account.address, runId, 10n, 5n, dl);
    await rejects(claim(owner, [runId, 10n, 5n, dl, sig]), "bad signature");
  });

  it("buys a skin by burning 50 SOI", async () => {
    await player.writeContract({ address, abi, functionName: "buySkin", args: [1], chain: null, type: "legacy" });
    assert.equal(await read("ownsSkin", [player.account.address, 1]), true);
    assert.equal(await read("balanceOf", [player.account.address]), parseEther("10"));
    await rejects(player.writeContract({ address, abi, functionName: "buySkin", args: [2], chain: null, type: "legacy" }), "ERC20InsufficientBalance");
  });

  it("buys a skin with 0.01 USDT paid to owner", async () => {
    const w = (fn, args, who = player, to = usdt, a = mabi) => who.writeContract({ address: to, abi: a, functionName: fn, args, chain: null, type: "legacy" });
    await w("mint", [player.account.address, 1_000_000n]);
    await rejects(w("buySkinUSDT", [2], player, address, abi), "allowance");
    await w("approve", [address, 10_000n]);
    await w("buySkinUSDT", [2], player, address, abi);
    assert.equal(await read("ownsSkin", [player.account.address, 2]), true);
    const bal = a => pub.readContract({ address: usdt, abi: mabi, functionName: "balanceOf", args: [a] });
    assert.equal(await bal(owner.account.address), 10_000n);
    assert.equal(await bal(player.account.address), 990_000n);
  });

  it("bytecode has no PUSH0 (istanbul)", async () => {
    const code = await pub.getCode({ address });
    assert.ok(code.length > 100);
    const cfg = hre.config.solidity.compilers[0].settings.evmVersion;
    assert.equal(cfg, "istanbul");
  });
});
