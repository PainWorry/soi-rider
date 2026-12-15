// Hub rules: solc 0.8.24, evmVersion istanbul (KUB rejects PUSH0), optimizer 200, OZ 5.0.2.
module.exports = {
  solidity: {
    version: "0.8.24",
    settings: { evmVersion: "istanbul", optimizer: { enabled: true, runs: 200 } },
  },
  networks: {
    hardhat: { hardfork: "istanbul" },
  },
};
