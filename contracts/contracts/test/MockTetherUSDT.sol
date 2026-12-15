// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

/// Test only. Acts like classic Tether: no bool return, approve needs a 0 reset.
contract MockTetherUSDT {
    mapping(address => uint256) public balanceOf;
    mapping(address => mapping(address => uint256)) public allowance;
    uint8 public constant decimals = 6;

    function mint(address to, uint256 a) external { balanceOf[to] += a; }
    function approve(address s, uint256 a) external {
        require(!(a != 0 && allowance[msg.sender][s] != 0), "reset to 0 first");
        allowance[msg.sender][s] = a;
    }
    function transferFrom(address f, address t, uint256 a) external {
        require(allowance[f][msg.sender] >= a, "allowance");
        require(balanceOf[f] >= a, "balance");
        allowance[f][msg.sender] -= a; balanceOf[f] -= a; balanceOf[t] += a;
    }
}
