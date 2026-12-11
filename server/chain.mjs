import {
  createPublicClient,
  createWalletClient,
  defineChain,
  http,
  formatUnits,
  parseUnits,
  encodeFunctionData,
  keccak256,
  toHex,
  zeroHash,
} from "viem";
import { readFile, writeFile, mkdir } from "node:fs/promises";
const local = defineChain({
  id: 31337,
  name: "Exit Window isolated Anvil",
  nativeCurrency: { name: "Test Ether", symbol: "TEST", decimals: 18 },
  rpcUrls: { default: { http: ["http://127.0.0.1:8999"] } },
});
export const client = createPublicClient({
  chain: local,
  transport: http("http://127.0.0.1:8999"),
});
const artifact = async (name) =>
  JSON.parse(
    await readFile(
      new URL("../out/" + name + ".sol/" + name + ".json", import.meta.url),
      "utf8",
    ),
  );
const timelockArtifact = async () =>
  JSON.parse(
    await readFile(
      new URL(
        "../out/TimelockController.sol/TimelockController.json",
        import.meta.url,
      ),
      "utf8",
    ),
  );
const runtime = new URL("../.artifacts/runtime/", import.meta.url);
let deployment,
  actors,
  genesis,
  proposals = [],
  receipts = [];
const wallet = (account) =>
  createWalletClient({
    account,
    chain: local,
    transport: http("http://127.0.0.1:8999"),
  });
const serialize = (value) =>
  JSON.stringify(
    value,
    (_, v) => (typeof v === "bigint" ? v.toString() : v),
    2,
  );
export async function assertLocal() {
  const [id, version, block] = await Promise.all([
    client.getChainId(),
    client.request({ method: "web3_clientVersion" }),
    client.getBlock({ blockNumber: 0n }),
  ]);
  if (
    id !== 31337 ||
    !version.toLowerCase().includes("anvil") ||
    (genesis && block.hash !== genesis)
  )
    throw Error("The owned local Anvil chain is not available.");
  genesis ??= block.hash;
}
async function persist() {
  await writeFile(
    new URL("deployment.json", runtime),
    serialize({ deployment, actors, genesis, proposals, receipts }),
    { mode: 0o600 },
  );
}
async function receipt(hash, label) {
  const r = await client.waitForTransactionReceipt({ hash });
  if (r.status !== "success") throw Error("The local transaction failed.");
  const item = {
    hash,
    block: r.blockNumber.toString(),
    gas: r.gasUsed.toString(),
    label,
    status: r.status,
  };
  receipts.unshift(item);
  await persist();
  return item;
}
async function write(address, abi, functionName, args, who, label) {
  const { request } = await client.simulateContract({
    address,
    abi,
    functionName,
    args,
    account: who,
  });
  return receipt(
    await wallet(who).writeContract(request),
    label ?? functionName,
  );
}
export async function initialize() {
  await mkdir(runtime, { recursive: true, mode: 0o700 });
  await assertLocal();
  const accounts = await client.request({ method: "eth_accounts" });
  if (accounts.length < 5)
    throw Error("Use the bundled isolated Anvil launcher.");
  actors = {
    governor: accounts[0],
    guardian: accounts[1],
    alice: accounts[2],
    bob: accounts[3],
    outsider: accounts[4],
  };
  const asset = await artifact("MockDollar"),
    vault = await artifact("GuardedVault"),
    timelock = await timelockArtifact();
  const deploy = async (a, args = []) => {
    const hash = await wallet(actors.governor).deployContract({
      abi: a.abi,
      bytecode: a.bytecode.object,
      args,
    });
    const r = await client.waitForTransactionReceipt({ hash });
    if (!r.contractAddress || r.status !== "success")
      throw Error("Local deployment failed.");
    return r.contractAddress;
  };
  const assetAddress = await deploy(asset);
  const timelockAddress = await deploy(timelock, [
    60n,
    [actors.governor],
    [actors.governor],
    "0x0000000000000000000000000000000000000000",
  ]);
  const vaultAddress = await deploy(vault, [
    assetAddress,
    timelockAddress,
    actors.guardian,
    parseUnits("1000", 6),
    [actors.alice, actors.bob],
  ]);
  deployment = {
    asset: assetAddress,
    vault: vaultAddress,
    timelock: timelockAddress,
  };
  for (const who of ["alice", "bob", "outsider"]) {
    await write(
      assetAddress,
      asset.abi,
      "mint",
      [actors[who], parseUnits("10000", 6)],
      actors.governor,
      "Mint synthetic MUSD to " + who,
    );
    await write(
      assetAddress,
      asset.abi,
      "approve",
      [vaultAddress, parseUnits("10000", 6)],
      actors[who],
      "Approve mock asset · " + who,
    );
  }
  await write(
    vaultAddress,
    vault.abi,
    "deposit",
    [parseUnits("125", 6), actors.alice],
    actors.alice,
    "Seed deposit · Alice",
  );
  await write(
    vaultAddress,
    vault.abi,
    "deposit",
    [parseUnits("75", 6), actors.bob],
    actors.bob,
    "Seed deposit · Bob",
  );
  await persist();
}
export async function state() {
  await assertLocal();
  const { abi } = await artifact("GuardedVault");
  const asset = (await artifact("MockDollar")).abi;
  const time = (await timelockArtifact()).abi;
  const block = await client.getBlock();
  const read = (address, abi, functionName, args = []) =>
    client.readContract({
      address,
      abi,
      functionName,
      args,
      blockNumber: block.number,
    });
  const [assets, shares, cap, paused] = await Promise.all(
    ["totalAssets", "totalSupply", "depositCap", "paused"].map((f) =>
      read(deployment.vault, abi, f),
    ),
  );
  const people = await Promise.all(
    ["alice", "bob", "outsider"].map(async (name) => {
      const address = actors[name];
      const [cash, balance, limit, approved] = await Promise.all([
        read(deployment.asset, asset, "balanceOf", [address]),
        read(deployment.vault, abi, "balanceOf", [address]),
        read(deployment.vault, abi, "maxDeposit", [address]),
        read(deployment.vault, abi, "approvedReceiver", [address]),
      ]);
      return {
        name,
        address,
        cash: formatUnits(cash, 6),
        shares: formatUnits(balance, 12),
        maxDeposit: formatUnits(limit, 6),
        approved,
      };
    }),
  );
  const controls = await Promise.all(
    proposals.map(async (p) => ({
      ...p,
      status: Number(
        await read(deployment.timelock, time, "getOperationState", [p.id]),
      ),
    })),
  );
  return {
    chain: {
      id: 31337,
      name: "Isolated Anvil",
      block: block.number.toString(),
      timestamp: Number(block.timestamp),
      genesis,
    },
    deployment,
    actors,
    totals: {
      assets: formatUnits(assets, 6),
      shares: formatUnits(shares, 12),
      cap: formatUnits(cap, 6),
      paused,
    },
    people,
    proposals: controls,
    receipts: receipts.slice(0, 40),
    scope:
      "Synthetic local tokens. No external network, strategy, yield or real-money deployment.",
  };
}
function amount(value) {
  if (typeof value !== "string" || !/^\d{1,6}(\.\d{1,6})?$/.test(value))
    throw Error("Use a positive mock-token amount with up to six decimals.");
  const n = parseUnits(value, 6);
  if (n <= 0n || n > parseUnits("100000", 6))
    throw Error("Amount is outside the laboratory limit.");
  return n;
}
export async function action(input) {
  await assertLocal();
  if (!input || typeof input !== "object" || Array.isArray(input))
    throw Error("Expected an action object.");
  const kind = input.kind;
  const v = await artifact("GuardedVault"),
    asset = await artifact("MockDollar"),
    t = await timelockArtifact();
  if (["deposit", "withdraw", "donate"].includes(kind)) {
    if (!["alice", "bob", "outsider"].includes(input.person))
      throw Error("Select a synthetic actor.");
    const who = actors[input.person],
      n = amount(input.amount);
    if (kind === "donate")
      return write(
        deployment.asset,
        asset.abi,
        "transfer",
        [deployment.vault, n],
        who,
        "Direct mock-token donation · " + input.person,
      );
    return write(
      deployment.vault,
      v.abi,
      kind,
      kind === "deposit" ? [n, who] : [n, who, who],
      who,
      kind + " · " + input.person,
    );
  }
  if (kind === "pause")
    return write(
      deployment.vault,
      v.abi,
      "pauseDeposits",
      [],
      actors.guardian,
      "Guardian paused deposits",
    );
  if (kind === "unauthorized-cap")
    return write(
      deployment.vault,
      v.abi,
      "setDepositCap",
      [parseUnits("2000", 6)],
      actors.alice,
      "Unauthorized cap attempt",
    );
  if (kind === "schedule-cap" || kind === "schedule-resume") {
    const data = encodeFunctionData({
      abi: v.abi,
      functionName:
        kind === "schedule-cap" ? "setDepositCap" : "resumeDeposits",
      args: kind === "schedule-cap" ? [amount(input.amount)] : [],
    });
    const salt = keccak256(
      toHex("vaultrail local proposal " + proposals.length),
    );
    const id = await client.readContract({
      address: deployment.timelock,
      abi: t.abi,
      functionName: "hashOperation",
      args: [deployment.vault, 0n, data, zeroHash, salt],
    });
    const r = await write(
      deployment.timelock,
      t.abi,
      "schedule",
      [deployment.vault, 0n, data, zeroHash, salt, 60n],
      actors.governor,
      "Schedule " +
        (kind === "schedule-cap"
          ? "cap " + input.amount + " MUSD"
          : "deposit resume"),
    );
    proposals.unshift({
      id,
      data,
      salt,
      label:
        kind === "schedule-cap"
          ? "Set deposit cap to " + input.amount + " MUSD"
          : "Resume deposits",
      createdBlock: r.block,
    });
    await persist();
    return r;
  }
  if (kind === "execute" || kind === "cancel") {
    const p = proposals.find((p) => p.id === input.id);
    if (!p) throw Error("Select an existing local proposal.");
    return write(
      deployment.timelock,
      t.abi,
      kind,
      kind === "cancel"
        ? [p.id]
        : [deployment.vault, 0n, p.data, zeroHash, p.salt],
      actors.governor,
      kind + " · " + p.label,
    );
  }
  if (kind === "advance-clock") {
    await client.request({ method: "evm_increaseTime", params: [61] });
    await client.request({ method: "evm_mine", params: [] });
    return {
      label: "Advanced this isolated test chain by 61 seconds",
      status: "local test clock",
    };
  }
  throw Error("Unsupported laboratory action.");
}
