// SPDX-License-Identifier: MIT
pragma solidity 0.8.35;

import {ERC20} from "@openzeppelin/contracts/token/ERC20/ERC20.sol";
import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {ERC4626} from "@openzeppelin/contracts/token/ERC20/extensions/ERC4626.sol";
import {AccessControl} from "@openzeppelin/contracts/access/AccessControl.sol";
import {Pausable} from "@openzeppelin/contracts/utils/Pausable.sol";
import {ReentrancyGuard} from "@openzeppelin/contracts/utils/ReentrancyGuard.sol";

/// @notice Non-upgradeable reference vault. No strategy, yield, fees or real asset deployment.
contract GuardedVault is ERC4626, AccessControl, Pausable, ReentrancyGuard {
    bytes32 public constant MANAGER_ROLE = keccak256("MANAGER_ROLE");
    bytes32 public constant GUARDIAN_ROLE = keccak256("GUARDIAN_ROLE");
    uint256 public depositCap;
    mapping(address => bool) public approvedReceiver;

    error InvalidConfiguration();
    error UnsupportedTransferBehavior();
    event DepositCapChanged(uint256 previousCap, uint256 nextCap);
    event ReceiverApprovalChanged(address indexed receiver, bool approved);

    constructor(IERC20 underlying, address manager, address guardian, uint256 cap, address[] memory receivers)
        ERC20("Exit Window Mock Dollar Shares", "vrMUSD")
        ERC4626(underlying)
    {
        if (address(underlying) == address(0) || manager == address(0) || guardian == address(0)) {
            revert InvalidConfiguration();
        }
        _grantRole(DEFAULT_ADMIN_ROLE, manager);
        _grantRole(MANAGER_ROLE, manager);
        _grantRole(GUARDIAN_ROLE, guardian);
        depositCap = cap;
        for (uint256 i; i < receivers.length; ++i) {
            if (receivers[i] == address(0)) revert InvalidConfiguration();
            approvedReceiver[receivers[i]] = true;
        }
    }

    function setDepositCap(uint256 cap) external onlyRole(MANAGER_ROLE) {
        emit DepositCapChanged(depositCap, cap);
        depositCap = cap;
    }

    function setApprovedReceiver(address receiver, bool approved) external onlyRole(MANAGER_ROLE) {
        if (receiver == address(0)) revert InvalidConfiguration();
        approvedReceiver[receiver] = approved;
        emit ReceiverApprovalChanged(receiver, approved);
    }

    function pauseDeposits() external onlyRole(GUARDIAN_ROLE) {
        _pause();
    }

    function resumeDeposits() external onlyRole(MANAGER_ROLE) {
        _unpause();
    }

    function maxDeposit(address receiver) public view override returns (uint256) {
        if (paused() || !approvedReceiver[receiver]) return 0;
        uint256 assets = totalAssets();
        return assets >= depositCap ? 0 : depositCap - assets;
    }

    function maxMint(address receiver) public view override returns (uint256) {
        return convertToShares(maxDeposit(receiver));
    }

    function _decimalsOffset() internal pure override returns (uint8) {
        return 6;
    }

    function _deposit(address caller, address receiver, uint256 assets, uint256 shares) internal override nonReentrant {
        uint256 beforeBalance = IERC20(asset()).balanceOf(address(this));
        super._deposit(caller, receiver, assets, shares);
        if (IERC20(asset()).balanceOf(address(this)) - beforeBalance != assets) revert UnsupportedTransferBehavior();
    }

    // Exits remain available during a deposit pause and after receiver approval is removed.
    function _withdraw(address caller, address receiver, address owner, uint256 assets, uint256 shares)
        internal
        override
        nonReentrant
    {
        super._withdraw(caller, receiver, owner, assets, shares);
    }
}
