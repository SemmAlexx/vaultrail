import { test, expect, APIRequestContext } from "@playwright/test";
import { mkdir, writeFile } from "node:fs/promises";
import { randomUUID } from "node:crypto";
const base = "http://127.0.0.1:8799";
async function state(request: APIRequestContext) {
  return (await request.get("/api/state")).json();
}
async function send(
  request: APIRequestContext,
  input: unknown,
  key = randomUUID(),
  extra: Record<string, string> = {},
) {
  const s = await state(request);
  return request.post("/api/action", {
    headers: {
      Origin: base,
      "X-CSRF-Token": s.csrf,
      "Idempotency-Key": key,
      ...extra,
    },
    data: input,
  });
}
test.describe.configure({ mode: "serial" });
test("fresh deployment reads actual seeded positions and contracts", async ({
  page,
  request,
}) => {
  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: "Synthetic positions" }),
  ).toBeVisible();
  const s = await state(request);
  expect(s.chain.id).toBe(31337);
  expect(s.totals).toEqual({
    assets: "200",
    shares: "200",
    cap: "1000",
    paused: false,
  });
  expect(s.people.map((p: any) => p.shares)).toEqual(["125", "75", "0"]);
  expect(s.deployment.vault).toMatch(/^0x[0-9a-fA-F]{40}$/);
  await mkdir(".artifacts/screenshots", { recursive: true });
  await page.screenshot({
    path: ".artifacts/screenshots/overview.png",
    fullPage: true,
  });
});
test("browser deposit and withdrawal have mined EVM receipts", async ({
  page,
  request,
}) => {
  await page.goto("/");
  await page
    .getByRole("button", { name: "Deposit mock assets", exact: true })
    .click();
  await expect(page.getByRole("status")).toContainText("deposit · alice");
  let s = await state(request);
  expect(s.totals.assets).toBe("225");
  const receipt = s.receipts[0];
  const rpc = await request.post("http://127.0.0.1:8999", {
    data: {
      jsonrpc: "2.0",
      id: 1,
      method: "eth_getTransactionReceipt",
      params: [receipt.hash],
    },
  });
  const mined = (await rpc.json()).result;
  expect(mined.status).toBe("0x1");
  expect(BigInt(mined.blockNumber).toString()).toBe(receipt.block);
  expect(BigInt(mined.gasUsed).toString()).toBe(receipt.gas);
  await page
    .getByRole("button", { name: "Withdraw mock assets", exact: true })
    .click();
  await expect(page.getByRole("status")).toContainText("withdraw · alice");
  s = await state(request);
  expect(s.totals.assets).toBe("200");
});
test("unapproved entry and malformed amount do not change the chain", async ({
  request,
}) => {
  const before = await state(request);
  for (const input of [
    { kind: "deposit", person: "outsider", amount: "1" },
    { kind: "deposit", person: "alice", amount: "-1" },
    { kind: "deposit", person: "alice", amount: "1.0000001" },
  ])
    expect((await send(request, input)).status()).toBe(422);
  const after = await state(request);
  expect(after.chain.block).toBe(before.chain.block);
  expect(after.totals).toEqual(before.totals);
});
test("idempotent retry returns one receipt and rejects changed payload", async ({
  request,
}) => {
  const key = randomUUID(),
    input = { kind: "deposit", person: "alice", amount: "5" };
  const first = await send(request, input, key);
  expect(first.status()).toBe(200);
  const receipt = await first.json();
  const second = await send(request, input, key);
  expect(await second.json()).toEqual(receipt);
  expect((await send(request, { ...input, amount: "6" }, key)).status()).toBe(
    409,
  );
  expect((await state(request)).totals.assets).toBe("205");
  expect(
    (
      await send(request, { kind: "withdraw", person: "alice", amount: "5" })
    ).status(),
  ).toBe(200);
});
test("guardian pause blocks entry and leaves browser withdrawal available", async ({
  page,
  request,
}) => {
  await page.goto("/");
  await page
    .getByRole("button", { name: "Pause deposits", exact: true })
    .click();
  await expect(page.getByRole("status")).toContainText("Guardian paused");
  await page
    .getByRole("button", { name: "Deposit mock assets", exact: true })
    .click();
  await expect(page.getByRole("alert")).toContainText("Operation refused");
  await page
    .getByRole("button", { name: "Withdraw mock assets", exact: true })
    .click();
  await expect(page.getByRole("status")).toContainText("withdraw · alice");
  const s = await state(request);
  expect(s.totals.paused).toBe(true);
  expect(s.totals.assets).toBe("175");
  await page.screenshot({
    path: ".artifacts/screenshots/paused-exit.png",
    fullPage: true,
  });
});
test("real timelock refuses early execution then resumes entry after clock advance", async ({
  page,
  request,
}) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Governance", exact: true }).click();
  await page
    .getByRole("button", { name: "Schedule deposit resumption", exact: true })
    .click();
  await expect(page.getByRole("status")).toContainText(
    "Schedule deposit resume",
  );
  await page
    .getByRole("button", { name: "Try execution before ready", exact: true })
    .click();
  await expect(page.getByRole("alert")).toContainText("Operation refused");
  await page.screenshot({
    path: ".artifacts/screenshots/timelock.png",
    fullPage: true,
  });
  await page
    .getByRole("button", { name: "Advance local clock +61s", exact: true })
    .click();
  await expect(page.getByRole("status")).toContainText("Advanced");
  await page
    .getByRole("button", { name: "Execute operation", exact: true })
    .click();
  await expect(page.getByRole("status")).toContainText(
    "execute · Resume deposits",
  );
  expect((await state(request)).totals.paused).toBe(false);
  expect(
    (
      await send(request, { kind: "deposit", person: "alice", amount: "25" })
    ).status(),
  ).toBe(200);
});
test("cap operation executes only after its actual chain delay and cannot replay", async ({
  request,
}) => {
  expect(
    (await send(request, { kind: "schedule-cap", amount: "2000" })).status(),
  ).toBe(200);
  const id = (await state(request)).proposals[0].id;
  expect((await send(request, { kind: "execute", id })).status()).toBe(422);
  await send(request, { kind: "advance-clock" });
  expect((await send(request, { kind: "execute", id })).status()).toBe(200);
  expect((await state(request)).totals.cap).toBe("2000");
  expect((await send(request, { kind: "execute", id })).status()).toBe(422);
});
test("canceled operation cannot execute after its timestamp is ready", async ({
  request,
}) => {
  await send(request, { kind: "schedule-cap", amount: "3000" });
  const id = (await state(request)).proposals[0].id;
  expect((await send(request, { kind: "cancel", id })).status()).toBe(200);
  await send(request, { kind: "advance-clock" });
  expect((await send(request, { kind: "execute", id })).status()).toBe(422);
  expect((await state(request)).totals.cap).toBe("2000");
});
test("direct actor role violation is refused without a mined receipt", async ({
  page,
  request,
}) => {
  const before = await state(request);
  await page.goto("/");
  await page.getByRole("button", { name: "Governance", exact: true }).click();
  await page
    .getByRole("button", { name: "Try direct Alice cap change", exact: false })
    .click();
  await expect(page.getByRole("alert")).toContainText("Operation refused");
  const after = await state(request);
  expect(after.chain.block).toBe(before.chain.block);
  expect(after.receipts).toEqual(before.receipts);
});
test("donation changes underlying assets without minting any share", async ({
  page,
  request,
}) => {
  const before = await state(request);
  await page.goto("/");
  await page.getByText("Donation experiment", { exact: true }).click();
  await page
    .getByRole("button", { name: "Donate mock assets", exact: true })
    .click();
  await expect(page.getByRole("status")).toContainText(
    "Direct mock-token donation",
  );
  const after = await state(request);
  expect(Number(after.totals.assets)).toBe(Number(before.totals.assets) + 25);
  expect(after.totals.shares).toBe(before.totals.shares);
});
test("cross-origin and missing CSRF writes are refused", async ({
  request,
}) => {
  const s = await state(request);
  expect(
    (await request.post("/api/action", { data: { kind: "pause" } })).status(),
  ).toBe(403);
  expect(
    (
      await send(request, { kind: "pause" }, randomUUID(), {
        Origin: "https://untrusted.invalid",
      })
    ).status(),
  ).toBe(403);
  expect(
    (
      await send(request, { kind: "pause" }, randomUUID(), {
        "Sec-Fetch-Site": "cross-site",
      })
    ).status(),
  ).toBe(403);
  expect((await state(request)).chain.block).toBe(s.chain.block);
});
test("API bounds content, request identifiers, methods and body size", async ({
  request,
}) => {
  const s = await state(request),
    headers = {
      "X-CSRF-Token": s.csrf,
      Origin: base,
      "Idempotency-Key": randomUUID(),
    };
  expect(
    (
      await request.post("/api/action", {
        headers: { ...headers, "Content-Type": "text/plain" },
        data: "{}",
      })
    ).status(),
  ).toBe(415);
  expect(
    (
      await request.post("/api/action", {
        headers: { ...headers, "Idempotency-Key": "bad" },
        data: {},
      })
    ).status(),
  ).toBe(400);
  expect(
    (
      await request.post("/api/action", {
        headers: { ...headers, "Content-Type": "application/json" },
        data: Buffer.from("{"),
      })
    ).status(),
  ).toBe(400);
  expect(
    (
      await request.post("/api/action", {
        headers,
        data: { padding: "x".repeat(8300) },
      })
    ).status(),
  ).toBe(413);
  expect((await request.delete("/api/action")).status()).toBe(405);
  const r = await request.get("/");
  expect(r.headers()["content-security-policy"]).toContain(
    "frame-ancestors 'none'",
  );
  expect(r.headers()["x-content-type-options"]).toBe("nosniff");
});
test("portable export matches on-chain state and excludes local CSRF", async ({
  page,
  request,
}) => {
  await page.goto("/");
  await page
    .getByRole("button", { name: "Transaction evidence", exact: true })
    .click();
  const wait = page.waitForEvent("download");
  await page.getByRole("link", { name: "Export chain evidence" }).click();
  const download = await wait;
  expect(download.suggestedFilename()).toBe("vaultrail-evidence.json");
  const evidence = await (await request.get("/api/evidence")).json();
  expect(evidence.csrf).toBeUndefined();
  expect(evidence.totals).toEqual((await state(request)).totals);
  expect(
    evidence.receipts.every(
      (r: any) => /^0x[0-9a-f]{64}$/i.test(r.hash) && r.status === "success",
    ),
  ).toBe(true);
  await writeFile(
    ".artifacts/chain-evidence.json",
    JSON.stringify(evidence, null, 2) + "\n",
  );
  await page.screenshot({
    path: ".artifacts/screenshots/receipts.png",
    fullPage: true,
  });
});
for (const width of [1440, 768, 390, 320])
  test("all views remain usable at " + width + "px", async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/");
    await expect(
      page.getByRole("heading", { name: "Synthetic positions" }),
    ).toBeVisible();
    for (const view of [
      "Vault overview",
      "Governance",
      "Transaction evidence",
      "Scope & roles",
    ]) {
      await page.getByRole("button", { name: view, exact: true }).click();
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      ).toBe(true);
      const invalid = await page
        .locator("img")
        .evaluateAll((imgs) =>
          imgs.some((img) => !img.complete || !img.naturalWidth),
        );
      expect(invalid).toBe(false);
    }
    if (width === 390) {
      await page
        .getByRole("button", { name: "Vault overview", exact: true })
        .click();
      await page.screenshot({
        path: ".artifacts/screenshots/mobile.png",
        fullPage: true,
      });
    }
  });
