[RFC] Security Hardening Roadmap: Phase 1 (Shield-Shell & Key-Mask) & Phase 2

Hi team! 👋

I'm opening this discussion to align on the security hardening roadmap I outlined in **Issue #4166**.
To make the changes manageable and reviewable, I'm proposing a **Phased Approach**.

### 🗺️ The Roadmap
My goal is to secure the agent runtime from both accidental damage (destructive commands) and data leaks (API keys), followed by deeper architectural isolation.

```mermaid
graph TD
    subgraph "Phase 1: Baseline Protection (Ready for Review)"
        A[Agent Input] --> B{Shield-Shell Guard}
        B -- "rm -rf" --> C[⛔ Blocked]
        B -- Safe Cmd --> D[Execution]
        D --> E{Key-Mask Output}
        E -- "sk-..." --> F["Logs: REDACTED"]
    end

    subgraph "Phase 2: Deep Isolation (Planned)"
        G[Subagent] -- "Read Session" --> H{Sandbox Guard}
        H -- Cross-Session --> I[⛔ Denied]
        J[Browser Tool] -- "Get File" --> K{Path Sanitizer}
        K -- Path ID --> L[Safe Access]
    end

    style B fill:#d4edda,stroke:#28a745,stroke-width:2px
    style E fill:#d4edda,stroke:#28a745,stroke-width:2px
```

---

### Phase 1: Baseline Protection (Current PRs)

I have implemented Phase 1 across two focused PRs which are **ready for review now**:

#### 1. Log Sanitization (Key-Mask) - PR #5143
*   **The Risk**: API keys (`sk-proj-...`, `gh-...`) often leak into `stdout` or logs during debugging or when agents echo their env.
*   **The Fix**: A zero-dependency stream transformer that regex-matches and redacts these patterns on the fly.
*   **Impact**: Zero runtime overhead, massive privacy improvement.

#### 2. Command Guard (Shield-Shell) - PR #4684
*   **The Risk**: Even with Docker, host-level agents (or misconfigured containers) can run destructive commands like `rm -rf /` or `mkfs`.
*   **The Fix**: A middleware layer that intercepts specific high-risk command patterns *before* execution.

```mermaid
sequenceDiagram
    participant User
    participant Agent
    participant ShieldShell as "🛡️ Shield-Shell"
    participant System

    User->>Agent: "Delete system files!"
    Agent->>ShieldShell: "exec(rm -rf /etc)"
    Note over ShieldShell: "1. Regex Match (High Risk)"
    Note over ShieldShell: "2. Check Bypass Flag (False)"
    ShieldShell--xAgent: "⛔ BLOCKED: Access Denied"
    Agent->>User: "I cannot execute destructive commands."
```

---

### Phase 2: Deep Isolation (Future Work)
Once Phase 1 is merged, I will proceed with the complex items originally listed in #4166:
*   **Sandbox Session Isolation**: Preventing subagents from reading cross-session data.
*   **Browser Path Sanitization**: Replacing raw file paths with opaque IDs.

### ❓ Request for Comments (RFC)
For **PR #4684 (Command Guard)**, I'd love community feedback on:
1.  **Defaults**: Should this guard be enabled by default for *all* local agents? (Currently: Yes)
2.  **Config**: Should users be able to add custom regex patterns to the blocklist via `config.yaml`?

Looking forward to your thoughts! 🦞
