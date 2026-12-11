// SPDX-License-Identifier: MIT
pragma solidity 0.8.35;

import {GuardedVault} from "../contracts/GuardedVault.sol";
import {MockDollar} from "../contracts/MockDollar.sol";
import {ERC20} from "@openzeppelin/contracts/token/ERC20/ERC20.sol";
import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {TimelockController} from "@openzeppelin/contracts/governance/TimelockController.sol";

interface Vm {
    function prank(address) external;
    function startPrank(address) external;
    function stopPrank() external;
    function warp(uint256) external;
    function expectRevert() external;
}

contract VaultTest {
    Vm constant vm = Vm(address(uint160(uint256(keccak256("hevm cheat code")))));
    MockDollar token;
    GuardedVault vault;
    address constant ALICE = address(0xA11CE);
    address constant BOB = address(0xB0B);
    address constant GUARDIAN = address(0xCAFE);

    function setUp() public {
        token = new MockDollar();
        address[] memory approved = new address[](2);
        approved[0] = ALICE;
        approved[1] = BOB;
        vault = new GuardedVault(token, address(this), GUARDIAN, 1000e6, approved);
        token.mint(ALICE, 10000e6);
        token.mint(BOB, 10000e6);
        vm.prank(ALICE);
        token.approve(address(vault), type(uint256).max);
        vm.prank(BOB);
        token.approve(address(vault), type(uint256).max);
    }

    function eq(uint256 a, uint256 b) internal pure {
        require(a == b, "values differ");
    }

    function deposit(uint256 amount) internal {
        vm.prank(ALICE);
        vault.deposit(amount, ALICE);
    }

    function testDepositAndRedeemConserveMockAssets() public {
        deposit(100e6);
        eq(vault.totalAssets(), 100e6);
        eq(vault.balanceOf(ALICE), 100e12);
        uint256 balance = vault.balanceOf(ALICE);
        vm.prank(ALICE);
        vault.redeem(balance, ALICE, ALICE);
        eq(token.balanceOf(ALICE), 10000e6);
        eq(vault.totalSupply(), 0);
    }

    function testMintPreviewAndDecimals() public {
        eq(vault.decimals(), 12);
        uint256 cost = vault.previewMint(73e12);
        vm.prank(ALICE);
        uint256 paid = vault.mint(73e12, ALICE);
        eq(paid, cost);
        eq(paid, 73e6);
        eq(vault.balanceOf(ALICE), 73e12);
    }

    function testCapAppliesToDepositAndMint() public {
        deposit(1000e6);
        eq(vault.maxDeposit(ALICE), 0);
        eq(vault.maxMint(ALICE), 0);
        vm.expectRevert();
        vm.prank(ALICE);
        vault.deposit(1, ALICE);
        vm.expectRevert();
        vm.prank(ALICE);
        vault.mint(1, ALICE);
    }

    function testReceiverApprovalBlocksNewDepositAndMint() public {
        eq(vault.maxDeposit(address(0xBAD)), 0);
        vm.expectRevert();
        vm.prank(ALICE);
        vault.deposit(1e6, address(0xBAD));
        vm.expectRevert();
        vm.prank(ALICE);
        vault.mint(1e12, address(0xBAD));
    }

    function testPauseBlocksEntryButNotWithdrawal() public {
        deposit(100e6);
        vm.prank(GUARDIAN);
        vault.pauseDeposits();
        eq(vault.maxDeposit(ALICE), 0);
        vm.expectRevert();
        vm.prank(ALICE);
        vault.deposit(1e6, ALICE);
        vm.prank(ALICE);
        vault.withdraw(40e6, ALICE, ALICE);
        eq(vault.totalAssets(), 60e6);
    }

    function testRemovedReceiverCanStillExit() public {
        deposit(30e6);
        vault.setApprovedReceiver(ALICE, false);
        uint256 balance = vault.balanceOf(ALICE);
        vm.prank(ALICE);
        vault.redeem(balance, ALICE, ALICE);
        eq(token.balanceOf(ALICE), 10000e6);
    }

    function testGuardianCannotResumeOrChangeCap() public {
        vm.prank(GUARDIAN);
        vault.pauseDeposits();
        vm.expectRevert();
        vm.prank(GUARDIAN);
        vault.resumeDeposits();
        vm.expectRevert();
        vm.prank(GUARDIAN);
        vault.setDepositCap(2000e6);
        vault.resumeDeposits();
        require(!vault.paused());
    }

    function testUnauthorizedCannotPauseOrChangeApproval() public {
        vm.expectRevert();
        vm.prank(ALICE);
        vault.pauseDeposits();
        vm.expectRevert();
        vm.prank(ALICE);
        vault.setApprovedReceiver(ALICE, false);
    }

    function testWithdrawRequiresOwnerOrShareAllowance() public {
        deposit(20e6);
        vm.expectRevert();
        vm.prank(BOB);
        vault.withdraw(1e6, BOB, ALICE);
        vm.prank(ALICE);
        vault.approve(BOB, 5e12);
        vm.prank(BOB);
        vault.withdraw(5e6, BOB, ALICE);
        eq(vault.allowance(ALICE, BOB), 0);
    }

    function testDonationAboveCapDoesNotUnderflow() public {
        deposit(1e6);
        vm.prank(BOB);
        token.transfer(address(vault), 2000e6);
        eq(vault.maxDeposit(ALICE), 0);
        eq(vault.maxMint(ALICE), 0);
    }

    function testDonationChangesPriceWithoutMintingShares() public {
        deposit(10e6);
        uint256 supply = vault.totalSupply();
        vm.prank(BOB);
        token.transfer(address(vault), 10e6);
        eq(vault.totalSupply(), supply);
        require(vault.convertToAssets(supply) > 10e6);
    }

    function testSmallDepositAfterDonationIsNotRoundedToZeroInThisFixture() public {
        vm.prank(BOB);
        vault.deposit(1, BOB);
        vm.prank(BOB);
        token.transfer(address(vault), 100e6);
        vm.prank(ALICE);
        uint256 shares = vault.deposit(1e6, ALICE);
        require(shares > 0);
    }

    function testManagerMayLowerCapBelowAssetsWithoutBlockingExit() public {
        deposit(100e6);
        vault.setDepositCap(1e6);
        eq(vault.maxDeposit(ALICE), 0);
        vm.prank(ALICE);
        vault.withdraw(50e6, ALICE, ALICE);
        eq(vault.totalAssets(), 50e6);
    }

    function testFuzzDepositRedeemRoundTrip(uint96 raw) public {
        uint256 amount = uint256(raw) % 1000e6 + 1;
        deposit(amount);
        uint256 balance = vault.balanceOf(ALICE);
        vm.prank(ALICE);
        uint256 received = vault.redeem(balance, ALICE, ALICE);
        eq(received, amount);
    }

    function testFuzzPreviewWithdrawRoundsUp(uint96 raw, uint64 donation) public {
        deposit(100e6);
        vm.prank(BOB);
        token.transfer(address(vault), uint256(donation) % 100e6);
        uint256 amount = uint256(raw) % 100e6 + 1;
        uint256 shares = vault.previewWithdraw(amount);
        require(vault.convertToAssets(shares) >= amount);
    }

    function testFuzzMaxMintRespectsRemainingCapacity(uint96 raw) public {
        deposit(uint256(raw) % 999e6 + 1);
        uint256 maxShares = vault.maxMint(BOB);
        vm.prank(BOB);
        vault.mint(maxShares, BOB);
        require(vault.totalAssets() <= vault.depositCap());
    }
}

contract GovernanceTest {
    Vm constant vm = Vm(address(uint160(uint256(keccak256("hevm cheat code")))));
    TimelockController timelock;
    GuardedVault vault;
    address constant PROPOSER = address(0xB0B);
    address constant GUARDIAN = address(0xCAFE);
    bytes32 constant SALT = keccak256("local reference proposal");

    function setUp() public {
        address[] memory actors = new address[](1);
        actors[0] = PROPOSER;
        timelock = new TimelockController(60, actors, actors, address(0));
        address[] memory approved = new address[](0);
        vault = new GuardedVault(new MockDollar(), address(timelock), GUARDIAN, 1000e6, approved);
    }

    function data() internal pure returns (bytes memory) {
        return abi.encodeCall(GuardedVault.setDepositCap, (2000e6));
    }

    function schedule() internal {
        vm.prank(PROPOSER);
        timelock.schedule(address(vault), 0, data(), bytes32(0), SALT, 60);
    }

    function testNoDirectAdminBypass() public {
        vm.expectRevert();
        vm.prank(PROPOSER);
        vault.setDepositCap(2000e6);
        require(vault.hasRole(vault.DEFAULT_ADMIN_ROLE(), address(timelock)));
        require(!vault.hasRole(vault.DEFAULT_ADMIN_ROLE(), PROPOSER));
    }

    function testTimelockRejectsEarlyAndAllowsReadyExecution() public {
        schedule();
        vm.expectRevert();
        vm.prank(PROPOSER);
        timelock.execute(address(vault), 0, data(), bytes32(0), SALT);
        vm.warp(block.timestamp + 60);
        vm.prank(PROPOSER);
        timelock.execute(address(vault), 0, data(), bytes32(0), SALT);
        require(vault.depositCap() == 2000e6);
    }

    function testCompletedOperationCannotReplay() public {
        schedule();
        vm.warp(block.timestamp + 60);
        vm.prank(PROPOSER);
        timelock.execute(address(vault), 0, data(), bytes32(0), SALT);
        vm.expectRevert();
        vm.prank(PROPOSER);
        timelock.execute(address(vault), 0, data(), bytes32(0), SALT);
    }

    function testCancellationPreventsExecution() public {
        schedule();
        bytes32 id = timelock.hashOperation(address(vault), 0, data(), bytes32(0), SALT);
        vm.prank(PROPOSER);
        timelock.cancel(id);
        vm.warp(block.timestamp + 60);
        vm.expectRevert();
        vm.prank(PROPOSER);
        timelock.execute(address(vault), 0, data(), bytes32(0), SALT);
    }
}

contract FeeAsset is ERC20 {
    constructor() ERC20("Fee mock", "FEE") {}

    function mint(address who, uint256 amount) external {
        _mint(who, amount);
    }

    function _update(address from, address to, uint256 value) internal override {
        if (from != address(0) && to != address(0) && value > 0) {
            super._update(from, address(0), 1);
            value -= 1;
        }
        super._update(from, to, value);
    }
}

contract TokenBehaviorTest {
    Vm constant vm = Vm(address(uint160(uint256(keccak256("hevm cheat code")))));

    function testFeeOnTransferDepositIsAtomicRevert() public {
        FeeAsset token = new FeeAsset();
        address[] memory approved = new address[](1);
        approved[0] = address(this);
        GuardedVault vault = new GuardedVault(token, address(this), address(this), 10000, approved);
        token.mint(address(this), 1000);
        token.approve(address(vault), 1000);
        vm.expectRevert();
        vault.deposit(100, address(this));
        require(token.balanceOf(address(this)) == 1000 && vault.totalSupply() == 0 && vault.totalAssets() == 0);
    }

    function testTransferCallbacksCannotReenterDepositOrWithdrawal() public {
        CallbackAsset token = new CallbackAsset();
        address[] memory approved = new address[](2);
        approved[0] = address(this);
        approved[1] = address(token);
        GuardedVault vault = new GuardedVault(token, address(this), address(this), 10000, approved);
        token.mint(address(this), 1000);
        token.approve(address(vault), 1000);
        token.arm(address(vault));
        vault.deposit(100, address(this));
        require(token.blockedCalls() == 1, "deposit callback must be blocked");
        token.arm(address(vault));
        vault.withdraw(100, address(this), address(this));
        require(token.blockedCalls() == 2, "withdraw callback must be blocked");
        require(vault.totalSupply() == 0 && token.balanceOf(address(this)) == 1000);
    }
}

contract CallbackAsset is ERC20 {
    address private target;
    bool private armed;
    uint256 public blockedCalls;
    constructor() ERC20("Callback mock", "CALL") {}

    function mint(address who, uint256 value) external {
        _mint(who, value);
    }

    function arm(address vault) external {
        target = vault;
        armed = true;
    }

    function _update(address from, address to, uint256 value) internal override {
        super._update(from, to, value);
        if (armed && (from == target || to == target)) {
            armed = false;
            (bool ok, bytes memory result) =
                target.call(abi.encodeWithSignature("deposit(uint256,address)", 0, address(this)));
            require(
                !ok && result.length >= 4 && bytes4(result) == bytes4(keccak256("ReentrancyGuardReentrantCall()")),
                "expected reentrancy guard"
            );
            blockedCalls++;
        }
    }
}

contract VaultHandler {
    Vm constant vm = Vm(address(uint160(uint256(keccak256("hevm cheat code")))));
    MockDollar public token;
    GuardedVault public vault;
    address[3] public actors = [address(0xA11CE), address(0xB0B), address(0xC0C0)];
    uint256 public actions;

    constructor() {
        token = new MockDollar();
        address[] memory approved = new address[](3);
        for (uint256 i; i < 3; ++i) approved[i] = actors[i];
        vault = new GuardedVault(token, address(this), address(this), 1000e6, approved);
        for (uint256 i; i < 3; ++i) {
            token.mint(actors[i], 1000e6);
            vm.prank(actors[i]);
            token.approve(address(vault), type(uint256).max);
        }
    }

    function enter(uint256 actorSeed, uint256 raw) external {
        address who = actors[actorSeed % 3];
        uint256 limit = vault.maxDeposit(who);
        uint256 balance = token.balanceOf(who);
        if (balance < limit) limit = balance;
        if (limit == 0) return;
        vm.prank(who);
        vault.deposit(raw % limit + 1, who);
        actions++;
    }

    function exit(uint256 actorSeed, uint256 raw) external {
        address who = actors[actorSeed % 3];
        uint256 shares = vault.balanceOf(who);
        if (shares == 0) return;
        vm.prank(who);
        vault.redeem(raw % shares + 1, who, who);
        actions++;
    }

    function donate(uint256 actorSeed, uint256 raw) external {
        address who = actors[actorSeed % 3];
        uint256 balance = token.balanceOf(who);
        if (balance == 0) return;
        vm.prank(who);
        token.transfer(address(vault), raw % balance + 1);
        actions++;
    }
}

contract VaultInvariantTest {
    struct FuzzSelector {
        address addr;
        bytes4[] selectors;
    }
    VaultHandler public handler;

    function setUp() public {
        handler = new VaultHandler();
    }

    function targetContracts() public view returns (address[] memory a) {
        a = new address[](1);
        a[0] = address(handler);
    }

    function targetSelectors() public view returns (FuzzSelector[] memory a) {
        a = new FuzzSelector[](1);
        bytes4[] memory s = new bytes4[](3);
        s[0] = VaultHandler.enter.selector;
        s[1] = VaultHandler.exit.selector;
        s[2] = VaultHandler.donate.selector;
        a[0] = FuzzSelector(address(handler), s);
    }

    function invariant_AssetConservation() public view {
        MockDollar t = handler.token();
        GuardedVault v = handler.vault();
        uint256 amount = t.balanceOf(address(v));
        for (uint256 i; i < 3; ++i) amount += t.balanceOf(handler.actors(i));
        require(amount == 3000e6, "asset conservation");
    }

    function invariant_ShareConservation() public view {
        GuardedVault v = handler.vault();
        uint256 sum;
        for (uint256 i; i < 3; ++i) sum += v.balanceOf(handler.actors(i));
        require(sum == v.totalSupply(), "share conservation");
    }

    function invariant_RedeemableClaimsDoNotExceedAssets() public view {
        GuardedVault v = handler.vault();
        uint256 claims;
        for (uint256 i; i < 3; ++i) claims += v.convertToAssets(v.balanceOf(handler.actors(i)));
        require(claims <= v.totalAssets(), "claims exceed assets");
    }
}
