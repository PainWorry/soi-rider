// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

import "@openzeppelin/contracts/token/ERC20/ERC20.sol";
import "@openzeppelin/contracts/access/Ownable.sol";
import "@openzeppelin/contracts/utils/cryptography/EIP712.sol";
import "@openzeppelin/contracts/utils/cryptography/ECDSA.sol";
import "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";

/// Game coin, score board and skin shop in one contract.
contract SoiRider is ERC20, Ownable, EIP712 {
    struct Entry { address player; uint256 score; }

    bytes32 private constant CLAIM_TYPEHASH = keccak256(
        "Claim(address player,bytes32 runId,uint256 score,uint256 coins,uint256 deadline)"
    );
    uint256 public constant MAX_COINS_PER_RUN = 100;
    uint256 public constant MAX_COINS_PER_DAY = 500;
    uint256 public constant SKIN_PRICE = 50 ether; // 50 coins, 18 decimals
    uint8 public constant SKIN_COUNT = 3;          // skin ids 0, 1, 2

    /// Bridged USDT on KUB (6 decimals). Zero address = USDT shop off (testnet).
    IERC20 public immutable usdt;
    uint256 public constant USDT_SKIN_PRICE = 10_000; // 0.01 USDT

    address public signer;
    Entry[10] private board;
    mapping(bytes32 => bool) public usedRun;
    mapping(address => uint256) public bestScore;
    mapping(address => mapping(uint256 => uint256)) public coinsOnDay;
    mapping(address => mapping(uint8 => bool)) public ownsSkin;

    event RunClaimed(address indexed player, bytes32 indexed runId, uint256 score, uint256 coins);
    event SkinBought(address indexed player, uint8 skinId);
    event SignerChanged(address signer);
    event SkinBoughtUSDT(address indexed player, uint8 skinId, uint256 amount);

    constructor(address signer_, address usdt_)
        ERC20("Soi Coin", "SOI") Ownable(msg.sender) EIP712("SoiRider", "1")
    {
        _setSigner(signer_);
        usdt = IERC20(usdt_);
    }

    function setSigner(address signer_) external onlyOwner { _setSigner(signer_); }

    function _setSigner(address signer_) private {
        require(signer_ != address(0), "zero signer");
        signer = signer_;
        emit SignerChanged(signer_);
    }

    /// `coins` is a whole number, for example 25.
    function claimRun(
        bytes32 runId, uint256 score, uint256 coins, uint256 deadline, bytes calldata signature
    ) external {
        require(block.timestamp <= deadline, "claim expired");
        require(!usedRun[runId], "run already claimed");
        require(coins <= MAX_COINS_PER_RUN, "too many coins");
        uint256 day = block.timestamp / 1 days;
        require(coinsOnDay[msg.sender][day] + coins <= MAX_COINS_PER_DAY, "daily limit reached");
        bytes32 digest = _hashTypedDataV4(
            keccak256(abi.encode(CLAIM_TYPEHASH, msg.sender, runId, score, coins, deadline))
        );
        require(ECDSA.recover(digest, signature) == signer, "bad signature");

        usedRun[runId] = true;
        coinsOnDay[msg.sender][day] += coins;
        if (score > bestScore[msg.sender]) {
            bestScore[msg.sender] = score;
            _rank(msg.sender, score);
        }
        _mint(msg.sender, coins * 1 ether);
        emit RunClaimed(msg.sender, runId, score, coins);
    }

    /// Burns the buyer's own coins, so no approve step is needed.
    function buySkin(uint8 skinId) external {
        require(skinId < SKIN_COUNT, "unknown skin");
        require(!ownsSkin[msg.sender][skinId], "already owned");
        ownsSkin[msg.sender][skinId] = true;
        _burn(msg.sender, SKIN_PRICE);
        emit SkinBought(msg.sender, skinId);
    }

    /// Pays 0.01 USDT to the owner. Player must approve this contract first.
    function buySkinUSDT(uint8 skinId) external {
        require(address(usdt) != address(0), "usdt shop off");
        require(skinId < SKIN_COUNT, "unknown skin");
        require(!ownsSkin[msg.sender][skinId], "already owned");
        ownsSkin[msg.sender][skinId] = true;
        SafeERC20.safeTransferFrom(usdt, msg.sender, owner(), USDT_SKIN_PRICE);
        emit SkinBoughtUSDT(msg.sender, skinId, USDT_SKIN_PRICE);
    }

    function leaderboard() external view returns (Entry[10] memory) { return board; }

    function _rank(address player, uint256 score) private {
        uint256 i = 9;
        for (uint256 j = 0; j < 10; j++) {
            if (board[j].player == player) { i = j; break; }
        }
        if (board[i].player != player && score <= board[i].score) return;
        while (i > 0 && board[i - 1].score < score) {
            board[i] = board[i - 1];
            i--;
        }
        board[i] = Entry(player, score);
    }
}
