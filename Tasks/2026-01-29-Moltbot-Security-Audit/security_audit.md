# Moltbot Security Audit (Focused)

## Scope
Focused review of tool execution (exec/browser), credential handling, and session isolation in `./repo`.

## Top 3 Critical Findings (Simple & Powerful Fixes)

### 1) Sandbox session isolation bypass for subagents
**Severity:** Critical (cross-session data exposure)

**What happens**
Sandboxed sessions are supposed to be restricted to their spawned children when `agents.defaults.sandbox.sessionToolsVisibility = "spawned"`. However, the restriction explicitly *skips subagent sessions*, so a sandboxed subagent can list/send/read **any** session (subject only to agent-to-agent policy). This defeats isolation and allows data leakage across unrelated sessions.

**Evidence**
- `repo/src/agents/tools/sessions-list-tool.ts:32-90` — `restrictToSpawned` explicitly disables the restriction when the session is a subagent.
- `repo/src/agents/tools/sessions-send-tool.ts:39-90` — same `restrictToSpawned` logic.
- `repo/src/agents/tools/sessions-history-tool.ts:47-103` — same bypass in history access.

**Impact**
A compromised or prompt-injected subagent can enumerate sessions, read history, or send messages into other sessions even when sandbox scoping is intended to prevent this.

**Simple & Powerful fix**
- **Remove the subagent exception**: apply `restrictToSpawned` to *all* sandboxed sessions (including subagents).
- **Enforce server-side**: add a gateway-level check to `sessions.list`, `sessions.resolve`, and `chat.history` to require a `requesterSessionKey` and enforce `spawnedBy` when the caller is sandboxed.

---

### 2) Browser proxy file exfiltration via unsanitized file paths
**Severity:** Critical (arbitrary file read/write within user permissions)

**What happens**
The browser proxy collects file paths from browser responses and blindly reads those files from disk to return them to the caller. Multiple browser routes accept a **user-provided `path`** and return that path in the response, which the proxy then reads without verifying that it resides in a safe directory.

**Evidence**
- `repo/src/node-host/runner.ts:283-309` — `collectBrowserProxyPaths` and `readBrowserProxyFile` read any path without a root/allowlist check.
- `repo/src/browser/routes/agent.act.ts:366-410` — `/wait/download` and `/download` accept `body.path` and return download data that includes the path.
- `repo/src/browser/routes/agent.debug.ts:104-127` — `/trace/stop` accepts `body.path` and returns the resolved path.

**Impact**
A tool caller can point `path` at arbitrary locations and cause the system to read and return those files (if readable), or overwrite them via download/trace operations and then exfiltrate their contents. This is a direct file exfiltration vector through the browser tool.

**Simple & Powerful fix**
- **Replace paths with opaque file IDs**: browser routes should return a short-lived file ID; proxy then resolves the ID to a safe file in a controlled directory.
- **Enforce root allowlist**: before reading, resolve realpath and require it to be under a dedicated browser media/download directory; reject symlinks and path traversal.

---

### 3) Browser control is unauthenticated and not session-scoped
**Severity:** Critical (cross-session browser control/data leakage)

**What happens**
The browser control server listens on `127.0.0.1` with no auth, and the gateway `browser.request` forwards arbitrary method/path calls without tying them to a session or profile. Any session with the browser tool can control the shared browser state (including Chrome extension relay profiles) and access tabs/cookies outside its session context.

**Evidence**
- `repo/src/browser/server.ts:16-60` — local server with no authentication or per-session authorization.
- `repo/src/gateway/server-methods/browser.ts:124-220` — generic proxy of arbitrary method/path with no session binding.

**Impact**
Cross-session data leakage: a low-trust session can read screenshots, downloads, or page content from another session’s browser activity, especially with `profile="chrome"` (user’s real tabs).

**Simple & Powerful fix**
- **Session-bound tokens**: require a per-session capability token on every browser request and enforce it in the browser routes.
- **Profile allowlist per agent/session**: explicit allowlist for `profile` values, defaulting to isolated profiles only; require explicit approval to use `profile="chrome"` or `act:evaluate`.

---

## Notes on Credential Handling
Credentials are generally stored with `0600` permissions (e.g., JSON caches). However, any fix that adds session-bound capabilities should avoid leaking tokens in logs, and should use existing redaction utilities.

