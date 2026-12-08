// Phase 17 privacy residuals — fake DB only, no production data.
// Characterizes current residuals, proves the proposed account-deletion
// cascade order/ownership/rollback on an in-memory SQLite DB, and
// verifies new audit details redact email addresses before signing.
// Run: node tests-phase17/privacy-residuals.test.mjs (from beyond-ai/)
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import worker from "../backend/worker.js";

function makeDb() {
  const raw = new DatabaseSync(":memory:");
  const stmt = (sql, params) => ({
    bind: (...p) => stmt(sql, p),
    async first() {
      const row = raw.prepare(sql).get(...params);
      return row === undefined ? null : { ...row };
    },
    async all() {
      return { results: raw.prepare(sql).all(...params).map((r) => ({ ...r })) };
    },
    async run() {
      const r = raw.prepare(sql).run(...params);
      return { meta: { changes: Number(r.changes), last_row_id: Number(r.lastInsertRowid) } };
    },
    _sql: sql, _params: params,
  });
  return {
    raw,
    prepare: (sql) => stmt(sql, []),
    async batch(stmts) {
      raw.exec("BEGIN");
      try {
        const out = [];
        for (const s of stmts) out.push(await s.run());
        raw.exec("COMMIT");
        return out;
      } catch (e) {
        raw.exec("ROLLBACK");
        throw e;
      }
    },
  };
}
function makeEnv() {
  return {
    DB: makeDb(),
    SESSION_SIGNING_KEY: crypto.randomUUID() + crypto.randomUUID(),
    AUDIT_SIGNING_KEY: crypto.randomUUID() + crypto.randomUUID(),
  };
}
let passed = 0;
function check(name, fn) {
  try { fn(); passed++; console.log("  ok -", name); }
  catch (e) { console.error("  FAIL -", name, "\n   ", e.message); process.exitCode = 1; throw e; }
}
async function call(env, method, path, { token, body } = {}) {
  const req = new Request("http://test" + path, {
    method,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: "Bearer " + token } : {}),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const res = await worker.fetch(req, env, {});
  return { status: res.status, json: await res.json() };
}
async function mintToken(env, userId, version = 0) {
  const expiry = Math.floor(Date.now() / 1000) + 900;
  const key = await crypto.subtle.importKey(
    "raw", new TextEncoder().encode(env.SESSION_SIGNING_KEY),
    { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = await crypto.subtle.sign(
    "HMAC", key, new TextEncoder().encode(`${userId}.${version}.${expiry}`));
  const hex = [...new Uint8Array(sig)].map((b) => b.toString(16).padStart(2, "0")).join("");
  return `${userId}.${version}.${expiry}.${hex}`;
}
async function hmacHex(keyText, text) {
  const key = await crypto.subtle.importKey(
    "raw", new TextEncoder().encode(keyText),
    { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(text));
  return [...new Uint8Array(sig)].map((b) => b.toString(16).padStart(2, "0")).join("");
}
function seedUser(env, id, email, role = "user") {
  env.DB.raw.prepare(
    "INSERT INTO users (id, email, password_hash, name, role, created_at) VALUES (?, ?, 'x', 'T', ?, ?)"
  ).run(id, email, role, Date.now());
}
function seedProject(env, projectId, ownerId, deletedAt = null) {
  const now = Date.now();
  env.DB.raw.prepare(
    "INSERT INTO projects (id, owner_user_id, name, status, created_at, updated_at, deleted_at) VALUES (?, ?, 'P', ?, ?, ?, ?)"
  ).run(projectId, ownerId, deletedAt ? "deleted" : "active", now, now, deletedAt);
  env.DB.raw.prepare(
    "INSERT INTO project_files (project_id, path, content, hash, updated_at) VALUES (?, 'a.txt', 'secret-content', 'h', ?)"
  ).run(projectId, now);
  env.DB.raw.prepare(
    "INSERT INTO messages (project_id, user_id, role, content, created_at) VALUES (?, ?, 'user', 'hello', ?)"
  ).run(projectId, ownerId, now);
}
const count = (env, sql, ...p) => env.DB.raw.prepare(sql).get(...p).n;

// ---- Current behaviour: deletion orphans project data -----------------
{
  const env = makeEnv();
  await call(env, "GET", "/health");
  const ADM = crypto.randomUUID(), T = crypto.randomUUID(), O = crypto.randomUUID();
  seedUser(env, ADM, "admin@test.invalid", "admin");
  seedUser(env, T, "target@test.invalid");
  seedUser(env, O, "other@test.invalid");
  seedProject(env, "p-target", T);
  seedProject(env, "p-target-soft", T, Date.now());
  seedProject(env, "p-other", O);
  const now = Date.now();
  env.DB.raw.prepare("INSERT INTO sessions (id,user_id,refresh_hash,created_at,expires_at,last_used_at) VALUES ('s1',?,'h',?,?,?)").run(T, now, now + 1000, now);
  env.DB.raw.prepare("INSERT INTO guest_sessions (guest_session_id,user_id,migrated_at) VALUES ('g1',?,?)").run(T, now);
  env.DB.raw.prepare("INSERT INTO password_resets (id,user_id,token_hash,created_at,expires_at) VALUES ('r1',?,'h',?,?)").run(T, now, now + 1000);
  env.DB.raw.prepare("INSERT INTO notifications (user_id,type,title,created_at,read) VALUES (?,'system','own',?,0)").run(T, now);
  const bc = Number(env.DB.raw.prepare(
    "INSERT INTO notifications (user_id,type,title,created_at,read) VALUES (NULL,'updates','all',?,0)").run(now).lastInsertRowid);
  env.DB.raw.prepare("INSERT INTO notification_reads (notification_id,user_id,read_at) VALUES (?,?,?)").run(bc, T, now);
  env.DB.raw.prepare(
    "INSERT INTO admin_actions (ts,actor_id,action,target,detail,sig) VALUES (?,?,'legacy',?,'old person@test.invalid','sig')"
  ).run(now, ADM, T);

  const tokADM = await mintToken(env, ADM);
  const r = await call(env, "DELETE", "/admin/users/" + T, { token: tokADM });
  check("current admin delete succeeds", () => assert.equal(r.status, 200));
  check("current delete removes account-owned auth rows", () => {
    assert.equal(count(env, "SELECT COUNT(*) n FROM users WHERE id=?", T), 0);
    assert.equal(count(env, "SELECT COUNT(*) n FROM sessions WHERE user_id=?", T), 0);
    assert.equal(count(env, "SELECT COUNT(*) n FROM guest_sessions WHERE user_id=?", T), 0);
    assert.equal(count(env, "SELECT COUNT(*) n FROM password_resets WHERE user_id=?", T), 0);
    assert.equal(count(env, "SELECT COUNT(*) n FROM notifications WHERE user_id=?", T), 0);
    assert.equal(count(env, "SELECT COUNT(*) n FROM notification_reads WHERE user_id=?", T), 0);
  });
  check("RESIDUAL: projects/files/messages orphaned (incl. soft-deleted)", () => {
    assert.equal(count(env, "SELECT COUNT(*) n FROM projects WHERE owner_user_id=?", T), 2);
    assert.equal(count(env, "SELECT COUNT(*) n FROM project_files WHERE project_id IN ('p-target','p-target-soft')"), 2);
    assert.equal(count(env, "SELECT COUNT(*) n FROM messages WHERE user_id=?", T), 2);
    assert.equal(count(env, "SELECT COUNT(*) n FROM projects WHERE owner_user_id=?", O), 1);
  });
  check("broadcast + audit rows remain by current design", () => {
    assert.equal(count(env, "SELECT COUNT(*) n FROM notifications WHERE id=? AND user_id IS NULL", bc), 1);
    assert.ok(count(env, "SELECT COUNT(*) n FROM admin_actions WHERE target=?", T) >= 1);
  });
}

// ---- Proposed cascade: exact order, ownership, rollback ---------------
// Design-only SQL (not wired into worker): one D1 batch/transaction.
// Children before parents; owned projects incl. soft-deleted; authored
// messages anywhere; then existing account rows; users last.
const CASCADE = [
  "DELETE FROM project_files WHERE project_id IN (SELECT id FROM projects WHERE owner_user_id = ?)",
  "DELETE FROM messages WHERE project_id IN (SELECT id FROM projects WHERE owner_user_id = ?)",
  "DELETE FROM messages WHERE user_id = ?",
  "DELETE FROM projects WHERE owner_user_id = ?",
  "DELETE FROM sessions WHERE user_id = ?",
  "DELETE FROM guest_sessions WHERE user_id = ?",
  "DELETE FROM notifications WHERE user_id = ?",
  "DELETE FROM notification_reads WHERE user_id = ?",
  "DELETE FROM password_resets WHERE user_id = ?",
  "DELETE FROM users WHERE id = ?",
];
async function seedCascade(env) {
  await call(env, "GET", "/health");
  const T = crypto.randomUUID(), O = crypto.randomUUID();
  seedUser(env, T, "target@test.invalid");
  seedUser(env, O, "other@test.invalid");
  seedProject(env, "p-target", T);
  seedProject(env, "p-target-soft", T, Date.now());
  seedProject(env, "p-other", O);
  // Anomalous authored message inside another owner's project.
  env.DB.raw.prepare(
    "INSERT INTO messages (project_id,user_id,role,content,created_at) VALUES ('p-other',?,'user','authored',?)"
  ).run(T, Date.now());
  return { T, O };
}
{
  const env = makeEnv();
  const { T, O } = await seedCascade(env);
  await env.DB.batch(CASCADE.map((sql) => env.DB.prepare(sql).bind(T)));
  check("proposed cascade removes target projects/files/messages/user", () => {
    assert.equal(count(env, "SELECT COUNT(*) n FROM projects WHERE owner_user_id=?", T), 0);
    assert.equal(count(env, "SELECT COUNT(*) n FROM project_files WHERE project_id LIKE 'p-target%'"), 0);
    assert.equal(count(env, "SELECT COUNT(*) n FROM messages WHERE user_id=?", T), 0);
    assert.equal(count(env, "SELECT COUNT(*) n FROM users WHERE id=?", T), 0);
  });
  check("proposed cascade leaves other owner project/file/message intact", () => {
    assert.equal(count(env, "SELECT COUNT(*) n FROM projects WHERE owner_user_id=?", O), 1);
    assert.equal(count(env, "SELECT COUNT(*) n FROM project_files WHERE project_id='p-other'"), 1);
    assert.equal(count(env, "SELECT COUNT(*) n FROM messages WHERE project_id='p-other' AND user_id=?", O), 1);
  });
}
{
  const env = makeEnv();
  const { T } = await seedCascade(env);
  let threw = false;
  try {
    await env.DB.batch([
      ...CASCADE.map((sql) => env.DB.prepare(sql).bind(T)),
      env.DB.prepare("INSERT INTO missing_table VALUES (?)").bind(T),
    ]);
  } catch (e) { threw = true; }
  check("forced failure rolls back whole proposed cascade (fake DB)", () => {
    assert.equal(threw, true);
    assert.equal(count(env, "SELECT COUNT(*) n FROM users WHERE id=?", T), 1);
    assert.equal(count(env, "SELECT COUNT(*) n FROM projects WHERE owner_user_id=?", T), 2);
    assert.equal(count(env, "SELECT COUNT(*) n FROM project_files WHERE project_id LIKE 'p-target%'"), 2);
  });
}

// ---- Audit redaction for NEW rows; old rows untouched -----------------
{
  const env = makeEnv();
  await call(env, "GET", "/health");
  const ADM = crypto.randomUUID();
  seedUser(env, ADM, "admin@test.invalid", "admin");
  const now = Date.now();
  env.DB.raw.prepare(
    "INSERT INTO admin_actions (ts,actor_id,action,target,detail,sig) VALUES (?,?,'legacy','','old person@test.invalid','oldsig')"
  ).run(now, ADM);
  const tokADM = await mintToken(env, ADM);
  const r = await call(env, "POST", "/admin/notifications", {
    token: tokADM,
    body: { type: "updates", title: "Contact person@test.invalid now" },
  });
  check("broadcast with email in title still succeeds", () => assert.equal(r.status, 200));
  const row = env.DB.raw.prepare(
    "SELECT * FROM admin_actions WHERE action='admin.broadcast' ORDER BY id DESC LIMIT 1").get();
  check("new audit detail redacts email", () => {
    assert.equal(row.detail, "updates: Contact [email redacted] now");
    assert.ok(!row.detail.includes("@"));
  });
  const expectedSig = await hmacHex(
    env.AUDIT_SIGNING_KEY,
    `${row.actor_id}|${row.action}|${row.target}|${row.ts}|${row.detail}`);
  check("audit signature covers redacted stored detail", () =>
    assert.equal(row.sig, expectedSig));
  check("old audit row is not rewritten by redaction code", () => {
    const old = env.DB.raw.prepare(
      "SELECT detail,sig FROM admin_actions WHERE action='legacy'").get();
    assert.equal(old.detail, "old person@test.invalid");
    assert.equal(old.sig, "oldsig");
  });
}

// ---- Legacy broadcast characterization --------------------------------
{
  const env = makeEnv();
  await call(env, "GET", "/health");
  const A = crypto.randomUUID(), B = crypto.randomUUID();
  seedUser(env, A, "a@test.invalid");
  seedUser(env, B, "b@test.invalid");
  const now = Date.now();
  const legacy = Number(env.DB.raw.prepare(
    "INSERT INTO notifications (user_id,type,title,created_at,read) VALUES (NULL,'updates','legacy',?,1)").run(now).lastInsertRowid);
  const fresh = Number(env.DB.raw.prepare(
    "INSERT INTO notifications (user_id,type,title,created_at,read) VALUES (NULL,'updates','fresh',?,0)").run(now).lastInsertRowid);
  const tokA = await mintToken(env, A), tokB = await mintToken(env, B);
  const list = async (tok) => (await call(env, "GET", "/auth/notifications", { token: tok })).json.notifications;
  let a = await list(tokA), b = await list(tokB);
  check("legacy read=1 broadcast is read for everyone", () => {
    assert.equal(a.find((n) => n.id === legacy).read, 1);
    assert.equal(b.find((n) => n.id === legacy).read, 1);
  });
  await call(env, "POST", `/auth/notifications/${fresh}/read`, { token: tokA, body: {} });
  a = await list(tokA); b = await list(tokB);
  check("new broadcast remains per-user", () => {
    assert.equal(a.find((n) => n.id === fresh).read, 1);
    assert.equal(b.find((n) => n.id === fresh).read, 0);
  });
}

// ---- Privacy text declares residuals truthfully -----------------------
{
  const env = makeEnv();
  const priv = await call(env, "GET", "/auth/privacy");
  const text = JSON.stringify(priv.json);
  check("privacy text declares orphan/audit/broadcast residuals", () => {
    assert.ok(text.includes("does NOT currently delete"));
    assert.ok(text.includes("projects, project_files or messages"));
    assert.ok(text.includes("may contain an email address"));
    assert.ok(text.includes("broadcast notifications"));
    assert.ok(text.includes("admin_actions audit rows"));
  });
}

console.log(`\nALL PASS (${passed} checks)`);
