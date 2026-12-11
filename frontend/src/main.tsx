import React, { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import "./style.css";
type Proposal = { id: string; label: string; status: number };
type Receipt = {
  hash?: string;
  block?: string;
  gas?: string;
  label: string;
  status: string;
};
type State = {
  csrf: string;
  chain: {
    name: string;
    id: number;
    block: string;
    timestamp: number;
    genesis: string;
  };
  deployment: { vault: string; asset: string; timelock: string };
  actors: Record<string, string>;
  totals: { assets: string; shares: string; cap: string; paused: boolean };
  people: {
    name: string;
    address: string;
    cash: string;
    shares: string;
    maxDeposit: string;
    approved: boolean;
  }[];
  proposals: Proposal[];
  receipts: Receipt[];
  scope: string;
};
type View =
  "Vault overview" | "Governance" | "Transaction evidence" | "Scope & roles";
const short = (s: string) => s.slice(0, 8) + "…" + s.slice(-5);
const num = (s: string) =>
  Number(s).toLocaleString("en-US", { maximumFractionDigits: 6 });
const status = ["Unset", "Waiting", "Ready", "Done"];
async function api(path: string, init?: RequestInit) {
  const response = await fetch(path, init);
  const result = await response.json();
  if (!response.ok) throw Error(result.detail ?? "Local request failed.");
  return result;
}
function App() {
  const [data, setData] = useState<State | null>(null),
    [view, setView] = useState<View>("Vault overview"),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [notice, setNotice] = useState(""),
    [person, setPerson] = useState("alice"),
    [amount, setAmount] = useState("25"),
    [cap, setCap] = useState("2000"),
    [last, setLast] = useState<Receipt | null>(null);
  async function refresh() {
    setData(await api("/api/state"));
  }
  useEffect(() => {
    refresh().catch((e) => setError(e.message));
  }, []);
  async function act(input: Record<string, unknown>) {
    if (!data) return;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const r = await api("/api/action", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-CSRF-Token": data.csrf,
          "Idempotency-Key": crypto.randomUUID(),
        },
        body: JSON.stringify(input),
      });
      setLast(r);
      setNotice(r.label);
      await refresh();
    } catch (e) {
      setError(
        e instanceof Error ? e.message : "The local operation was refused.",
      );
      await refresh().catch(() => {});
    } finally {
      setBusy(false);
    }
  }
  const actor = data?.people.find((p) => p.name === person);
  return (
    <div className="shell">
      <aside>
        <a href="/" className="brand">
          <span>▰</span>VaultRail<span className="brand-end">LAB</span>
        </a>
        <div className="workspace">
          <span className="workspace-icon">V</span>
          <div>
            ERC-4626 reference<small>Isolated contract laboratory</small>
          </div>
        </div>
        <p className="nav-label">WORKSPACE</p>
        <nav aria-label="Laboratory">
          {(
            [
              "Vault overview",
              "Governance",
              "Transaction evidence",
              "Scope & roles",
            ] as View[]
          ).map((v, i) => (
            <button
              key={v}
              aria-label={v}
              className={v === view ? "active" : ""}
              onClick={() => {
                setView(v);
                setError("");
                setNotice("");
              }}
            >
              <span aria-hidden="true">{["▤", "◷", "↗", "⊙"][i]}</span>
              {v}
            </button>
          ))}
        </nav>
        <div className="side-bottom">
          <span className="live-dot" />
          Local Anvil chain
          <p>
            Real EVM transactions.
            <br />
            Synthetic assets only.
          </p>
          <a
            href="https://github.com/SemmAlexx/vaultrail"
            target="_blank"
            rel="noreferrer"
          >
            Source & verification ↗
          </a>
        </div>
      </aside>
      <main>
        <header>
          <span>
            Laboratory <b>/</b> {view}
          </span>
          <span className="network">
            <i />
            {data ? "BLOCK " + data.chain.block : "CONNECTING"}
          </span>
        </header>
        <div className="content">
          <div className="title">
            <div>
              <p className="eyebrow">VAULTRAIL / CONTRACT EVIDENCE</p>
              <h1>
                {view === "Vault overview"
                  ? "A vault you can inspect."
                  : view === "Governance"
                    ? "A change takes time."
                    : view === "Transaction evidence"
                      ? "Receipts, from the chain."
                      : "Know the boundary."}
              </h1>
              <p className="subtitle">
                {view === "Vault overview"
                  ? "Trace mock assets, shares and control decisions through an actual local EVM."
                  : view === "Governance"
                    ? "The guardian can stop entry. The timelock controls changes and resumption."
                    : view === "Transaction evidence"
                      ? "Mined local transaction hashes, blocks and gas usage."
                      : "A focused engineering reference with explicit roles and limits."}
              </p>
            </div>
            <button
              className="secondary"
              disabled={busy}
              onClick={() => refresh().catch((e) => setError(e.message))}
            >
              ↻ Refresh chain
            </button>
          </div>
          <div className="scope-bar">
            <span className="test-tag">LOCAL TEST NETWORK</span>
            <p>
              Mock tokens have no monetary value. No strategy, yield or external
              network is connected.
            </p>
          </div>
          {error && (
            <div className="error" role="alert">
              <strong>Operation refused</strong>
              <p>{error}</p>
              <small>
                The request failed before a successful receipt was recorded. See
                the scope notes for the simulation boundary.
              </small>
              <button onClick={() => setError("")}>Dismiss</button>
            </div>
          )}
          {notice && (
            <div role="status" className="notice">
              ✓ {notice}
              {last?.hash && <code>{short(last.hash)}</code>}
            </div>
          )}
          {!data ? (
            <section className="panel">
              <h2>Connecting to the owned local chain…</h2>
              <p>
                Start the bundled laboratory stack to deploy fresh synthetic
                contracts.
              </p>
            </section>
          ) : (
            <>
              <div className="metrics">
                <Metric
                  label="Managed mock assets"
                  value={num(data.totals.assets)}
                  unit="MUSD"
                  note="ERC-20 balance held by this vault"
                />
                <Metric
                  label="Outstanding shares"
                  value={num(data.totals.shares)}
                  unit="vrMUSD"
                  note="12-decimal share representation"
                />
                <Metric
                  label="Deposit ceiling"
                  value={num(data.totals.cap)}
                  unit="MUSD"
                  note="Changed only through the timelock"
                />
                <section className="metric">
                  <p>Deposit status</p>
                  <strong className="mode">
                    {data.totals.paused ? "Paused" : "Open"}
                    <i
                      className={data.totals.paused ? "pause-dot" : "open-dot"}
                    />
                  </strong>
                  <small>Withdrawals remain available during pause</small>
                </section>
              </div>
              {view === "Vault overview" && (
                <>
                  <div className="overview-grid">
                    <section className="panel positions">
                      <div className="section-title">
                        <div>
                          <h2>Synthetic positions</h2>
                          <p>
                            Balances read together at block {data.chain.block}
                          </p>
                        </div>
                        <span className="count">3 ACTORS</span>
                      </div>
                      <div className="table-scroll">
                        <table>
                          <thead>
                            <tr>
                              <th>Actor</th>
                              <th>Mock balance</th>
                              <th>Vault shares</th>
                              <th>Entry permission</th>
                            </tr>
                          </thead>
                          <tbody>
                            {data.people.map((p) => (
                              <tr key={p.name}>
                                <td>
                                  <button
                                    className="actor"
                                    onClick={() => setPerson(p.name)}
                                  >
                                    <span className={"avatar " + p.name}>
                                      {p.name[0].toUpperCase()}
                                    </span>
                                    <span>
                                      <strong>
                                        {p.name[0].toUpperCase() +
                                          p.name.slice(1)}
                                      </strong>
                                      <small>{short(p.address)}</small>
                                    </span>
                                  </button>
                                </td>
                                <td>
                                  {num(p.cash)}
                                  <small className="unit">MUSD</small>
                                </td>
                                <td>
                                  {num(p.shares)}
                                  <small className="unit">vrMUSD</small>
                                </td>
                                <td>
                                  <span
                                    className={
                                      "permission " +
                                      (p.approved ? "approved" : "restricted")
                                    }
                                  >
                                    {p.approved ? "Approved" : "Not approved"}
                                  </span>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                      <div className="position-note">
                        <span>✓</span>
                        <p>
                          Underlying assets stay in the vault. Donations may
                          change the share conversion rate; they do not create
                          shares.
                        </p>
                      </div>
                    </section>
                    <section className="action-panel">
                      <p className="eyebrow">CONTROLLED LOCAL ACTION</p>
                      <h2>Move a mock position.</h2>
                      <p>
                        Uses this Anvil node's unlocked synthetic accounts. No
                        browser wallet or private key is requested.
                      </p>
                      <label>
                        Actor
                        <select
                          value={person}
                          onChange={(e) => setPerson(e.target.value)}
                        >
                          <option value="alice">Alice</option>
                          <option value="bob">Bob</option>
                          <option value="outsider">
                            Outsider · entry not approved
                          </option>
                        </select>
                      </label>
                      <label>
                        Mock assets (MUSD)
                        <input
                          value={amount}
                          onChange={(e) => setAmount(e.target.value)}
                          inputMode="decimal"
                        />
                      </label>
                      <div className="action-buttons">
                        <button
                          className="primary"
                          disabled={busy}
                          onClick={() =>
                            act({ kind: "deposit", person, amount })
                          }
                        >
                          {busy ? "Waiting for chain…" : "Deposit mock assets"}
                        </button>
                        <button
                          className="secondary"
                          disabled={busy}
                          onClick={() =>
                            act({ kind: "withdraw", person, amount })
                          }
                        >
                          Withdraw mock assets
                        </button>
                      </div>
                      <div className="available">
                        <span>Current entry limit</span>
                        <strong>
                          {actor ? num(actor.maxDeposit) : "—"} MUSD
                        </strong>
                      </div>
                      <details>
                        <summary>Donation experiment</summary>
                        <p>
                          A direct token donation changes assets without minting
                          shares. It is not earned yield.
                        </p>
                        <button
                          className="secondary"
                          disabled={busy}
                          onClick={() =>
                            act({ kind: "donate", person, amount })
                          }
                        >
                          Donate mock assets
                        </button>
                      </details>
                    </section>
                  </div>
                  <section className="control-strip">
                    <div>
                      <span className="control-icon">Ⅱ</span>
                      <div>
                        <h2>Pause entry. Preserve the exit.</h2>
                        <p>
                          The guardian can pause deposits immediately.
                          Resumption requires a delayed governance operation.
                        </p>
                      </div>
                    </div>
                    <button
                      className="danger-outline"
                      disabled={busy || data.totals.paused}
                      onClick={() => act({ kind: "pause" })}
                    >
                      Pause deposits
                    </button>
                  </section>
                  <section className="panel receipt-preview">
                    <div className="section-title">
                      <div>
                        <h2>Recent chain evidence</h2>
                        <p>
                          Successful local transactions, with actual mined
                          receipts
                        </p>
                      </div>
                      <button
                        className="text-button"
                        onClick={() => setView("Transaction evidence")}
                      >
                        View all receipts →
                      </button>
                    </div>
                    {data.receipts.slice(0, 3).map((r) => (
                      <div className="receipt-row" key={r.hash}>
                        <span className="receipt-check">✓</span>
                        <div>
                          <strong>{r.label}</strong>
                          <code>
                            {r.hash ? short(r.hash) : "Local chain operation"}
                          </code>
                        </div>
                        <span>Block {r.block}</span>
                        <span>{Number(r.gas).toLocaleString()} gas</span>
                      </div>
                    ))}
                  </section>
                </>
              )}
              {view === "Governance" && (
                <>
                  <div className="governance-grid">
                    <section className="panel">
                      <p className="eyebrow">SCHEDULE A CHANGE</p>
                      <h2>Deposit-cap proposal</h2>
                      <p className="muted">
                        The proposer schedules a specific call. The timelock
                        holds manager/admin roles; the proposer cannot call
                        those vault methods directly.
                      </p>
                      <label>
                        New mock-token ceiling
                        <input
                          value={cap}
                          onChange={(e) => setCap(e.target.value)}
                          inputMode="decimal"
                        />
                      </label>
                      <button
                        className="primary"
                        disabled={busy}
                        onClick={() =>
                          act({ kind: "schedule-cap", amount: cap })
                        }
                      >
                        Schedule cap change
                      </button>
                      <button
                        className="secondary resume"
                        disabled={busy || !data.totals.paused}
                        onClick={() => act({ kind: "schedule-resume" })}
                      >
                        Schedule deposit resumption
                      </button>
                    </section>
                    <section className="clock">
                      <p className="eyebrow">EXPLICIT LOCAL TEST CONTROL</p>
                      <h2>
                        60 seconds,
                        <br />
                        enforced by contract.
                      </h2>
                      <p>
                        The operation cannot execute until its chain timestamp
                        is ready. This control advances only this isolated test
                        chain.
                      </p>
                      <button
                        className="secondary"
                        disabled={busy}
                        onClick={() => act({ kind: "advance-clock" })}
                      >
                        Advance local clock +61s
                      </button>
                      <small>
                        No production chain or wall clock is changed.
                      </small>
                      <button
                        className="text-button"
                        disabled={busy}
                        onClick={() => act({ kind: "unauthorized-cap" })}
                      >
                        Try direct Alice cap change →
                      </button>
                    </section>
                  </div>
                  <section className="panel proposals">
                    <div className="section-title">
                      <div>
                        <h2>Operation queue</h2>
                        <p>
                          Ready, waiting and completed state is read from
                          TimelockController.
                        </p>
                      </div>
                      <span className="count">
                        {data.proposals.length} OPERATIONS
                      </span>
                    </div>
                    {!data.proposals.length ? (
                      <p className="muted">
                        No operations scheduled in this chain instance.
                      </p>
                    ) : (
                      data.proposals.map((p) => (
                        <article key={p.id}>
                          <span className={"proposal-state state-" + p.status}>
                            {status[p.status] ?? "Unknown"}
                          </span>
                          <div>
                            <h3>{p.label}</h3>
                            <code>{p.id}</code>
                          </div>
                          <div className="proposal-actions">
                            <button
                              className="primary"
                              disabled={
                                busy || p.status === 3 || p.status === 0
                              }
                              onClick={() => act({ kind: "execute", id: p.id })}
                            >
                              {p.status === 1
                                ? "Try execution before ready"
                                : "Execute operation"}
                            </button>
                            <button
                              className="secondary"
                              disabled={
                                busy || p.status === 3 || p.status === 0
                              }
                              onClick={() => act({ kind: "cancel", id: p.id })}
                            >
                              Cancel
                            </button>
                          </div>
                        </article>
                      ))
                    )}
                  </section>
                </>
              )}
              {view === "Transaction evidence" && (
                <section className="panel">
                  <div className="section-title">
                    <div>
                      <h2>Mined transaction receipts</h2>
                      <p>
                        The local API preflights contract calls; rejected
                        simulations are not presented as mined transactions.
                      </p>
                    </div>
                    <a className="secondary" href="/api/evidence" download>
                      Export chain evidence ↗
                    </a>
                  </div>
                  <div className="table-scroll">
                    <table>
                      <thead>
                        <tr>
                          <th>Action</th>
                          <th>Transaction hash</th>
                          <th>Block</th>
                          <th>Gas used</th>
                          <th>Status</th>
                        </tr>
                      </thead>
                      <tbody>
                        {data.receipts.map((r) => (
                          <tr key={r.hash}>
                            <td>
                              <strong>{r.label}</strong>
                            </td>
                            <td>
                              <code>{r.hash}</code>
                            </td>
                            <td>{r.block}</td>
                            <td>{Number(r.gas).toLocaleString()}</td>
                            <td>
                              <span className="permission approved">
                                {r.status}
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  <p className="muted">
                    Latest 40 receipts shown. The export excludes the local CSRF
                    value and contains no private keys.
                  </p>
                </section>
              )}
              {view === "Scope & roles" && (
                <div className="scope-grid">
                  <section className="panel">
                    <h2>Roles, with separate authority</h2>
                    {["governor", "guardian"].map((name) => (
                      <div className="role" key={name}>
                        <strong>
                          {name === "governor"
                            ? "Proposer / executor"
                            : "Deposit guardian"}
                        </strong>
                        <code>{data.actors[name]}</code>
                        <p>
                          {name === "governor"
                            ? "Schedules, cancels and executes through the timelock. No direct vault manager role."
                            : "May pause deposits. Cannot change the cap or resume deposits directly."}
                        </p>
                      </div>
                    ))}
                    <div className="role">
                      <strong>Vault manager / admin</strong>
                      <code>{data.deployment.timelock}</code>
                      <p>
                        TimelockController, with a 60-second laboratory delay.
                        This is a test governance setup, not a production
                        multisig.
                      </p>
                    </div>
                  </section>
                  <section className="panel">
                    <h2>Deployment evidence</h2>
                    {Object.entries(data.deployment).map(([name, address]) => (
                      <div className="role" key={name}>
                        <strong>{name}</strong>
                        <code>{address}</code>
                      </div>
                    ))}
                    <p className="muted">
                      Chain ID {data.chain.id} · block {data.chain.block}. The
                      application verifies the local node and genesis identity
                      before reading or acting.
                    </p>
                    <p className="muted">
                      Non-upgradeable contract. Standard, non-rebasing ERC-20
                      behavior assumed; fee-on-transfer deposits are rejected.
                      No investment strategy, external protocol adapter, yield
                      or real-money deployment was verified. Tests are not an
                      independent security audit.
                    </p>
                  </section>
                </div>
              )}
              <footer>
                <span>
                  VaultRail <b>·</b> Inspect the invariant. Keep the evidence.
                </span>
                <span>Solidity 0.8.35 / OpenZeppelin 5.6.1</span>
              </footer>
            </>
          )}
        </div>
      </main>
    </div>
  );
}
function Metric({
  label,
  value,
  unit,
  note,
}: {
  label: string;
  value: string;
  unit: string;
  note: string;
}) {
  return (
    <section className="metric">
      <p>{label}</p>
      <strong>
        {value} <span>{unit}</span>
      </strong>
      <small>{note}</small>
    </section>
  );
}
createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
