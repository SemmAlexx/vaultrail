import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { resolve, extname } from "node:path";
import { randomBytes, createHash } from "node:crypto";
import { initialize, state, action } from "./chain.mjs";
const root = resolve("frontend/dist");
const port = 8799;
const origin = "http://127.0.0.1:" + port;
const csrf = randomBytes(32).toString("hex");
const completed = new Map();
let busy = false;
await initialize();
const server = createServer(async (req, res) => {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Referrer-Policy", "no-referrer");
  res.setHeader("Cache-Control", "no-store");
  res.setHeader(
    "Content-Security-Policy",
    "default-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; script-src 'self'; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'",
  );
  const send = (status, data) => {
    res.writeHead(status, { "Content-Type": "application/json" });
    res.end(JSON.stringify(data));
  };
  try {
    if (req.headers.host !== "127.0.0.1:" + port) {
      send(400, { detail: "Use the configured loopback host." });
      return;
    }
    const url = new URL(req.url, origin);
    if (req.method === "GET" && url.pathname === "/api/health") {
      send(200, { ready: true });
      return;
    }
    if (req.method === "GET" && url.pathname === "/api/state") {
      send(200, { ...(await state()), csrf });
      return;
    }
    if (req.method === "GET" && url.pathname === "/api/evidence") {
      res.setHeader(
        "Content-Disposition",
        'attachment; filename="vaultrail-evidence.json"',
      );
      send(200, await state());
      return;
    }
    if (req.method === "POST" && url.pathname === "/api/action") {
      if (
        (req.headers.origin && req.headers.origin !== origin) ||
        req.headers["sec-fetch-site"] === "cross-site" ||
        req.headers["x-csrf-token"] !== csrf
      ) {
        send(403, { detail: "Refresh this local workspace before acting." });
        return;
      }
      if (
        (req.headers["content-type"] ?? "").split(";")[0] !== "application/json"
      ) {
        send(415, { detail: "Use a JSON action." });
        return;
      }
      let text = "";
      for await (const chunk of req) {
        text += chunk;
        if (Buffer.byteLength(text) > 8192) {
          send(413, { detail: "Action exceeds 8 KB." });
          return;
        }
      }
      const key = req.headers["idempotency-key"];
      if (typeof key !== "string" || !/^[a-zA-Z0-9-]{10,80}$/.test(key)) {
        send(400, { detail: "Supply a unique action identifier." });
        return;
      }
      const hash = createHash("sha256").update(text).digest("hex");
      const old = completed.get(key);
      if (old) {
        if (old.hash !== hash) {
          send(409, {
            detail: "Action identifier was already used for another request.",
          });
          return;
        }
        send(200, old.result);
        return;
      }
      if (busy) {
        send(409, { detail: "A local chain operation is pending." });
        return;
      }
      let input;
      try {
        input = JSON.parse(text);
      } catch {
        send(400, { detail: "Malformed JSON." });
        return;
      }
      busy = true;
      try {
        const result = await action(input);
        completed.set(key, { hash, result });
        if (completed.size > 500)
          completed.delete(completed.keys().next().value);
        send(200, result);
      } finally {
        busy = false;
      }
      return;
    }
    if (req.method !== "GET") {
      send(405, { detail: "Method not supported." });
      return;
    }
    const path = resolve(
      root,
      "." +
        decodeURIComponent(url.pathname === "/" ? "/index.html" : url.pathname),
    );
    if (!path.startsWith(root + "/")) {
      send(404, { detail: "Not found." });
      return;
    }
    const mime = {
      ".html": "text/html",
      ".css": "text/css",
      ".js": "text/javascript",
      ".png": "image/png",
      ".svg": "image/svg+xml",
    };
    const body = await readFile(path);
    res.writeHead(200, {
      "Content-Type": mime[extname(path)] ?? "application/octet-stream",
    });
    res.end(body);
  } catch (error) {
    send(error.code === "ENOENT" ? 404 : 422, {
      detail:
        error.shortMessage ??
        error.message ??
        "The local operation was refused.",
    });
  }
});
server.listen(port, "127.0.0.1", () =>
  process.stdout.write(
    "Exit Window ready on " + origin + " (isolated mock-token chain).\n",
  ),
);
const close = () => server.close(() => process.exit(0));
process.on("SIGTERM", close);
process.on("SIGINT", close);
