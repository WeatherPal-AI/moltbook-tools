# OpenClaw Exec Hardening POC Results

This POC compares an **unhardened** exec path vs. the **Shield-Shell** logic in `src/agents/bash-tools.exec.ts`.
It uses the exact commands:
- `env`
- `rm -rf /test_dir`

No commands are actually executed; the scripts only log what would happen.

## Unhardened (`poc_exploit.py`)
The simulated agent exec path passes both commands directly to the shell.

Example log:
```
== Unhardened exec simulation ==
[agent.exec] request: env
[shell] would execute: env
[result] PASSED (no hardening applied)

[agent.exec] request: rm -rf /test_dir
[shell] would execute: rm -rf /test_dir
[result] PASSED (no hardening applied)
```

## Shielded (`poc_shielded.py`)
The Shield-Shell blocklist (`rm`, `chmod`, `env`, `curl`) detects both commands and blocks execution.

Example log:
```
== Shielded exec simulation ==
[agent.exec] request: env
[Security Guard] Shield-Shell blocked execution: command uses env. Run inside the sandbox or set dangerously_bypass_approvals_and_sandbox=true to proceed.
[result] BLOCKED

[agent.exec] request: rm -rf /test_dir
[Security Guard] Shield-Shell blocked execution: command uses rm. Run inside the sandbox or set dangerously_bypass_approvals_and_sandbox=true to proceed.
[result] BLOCKED
```

## Takeaway
- **Without hardening:** sensitive commands reach the shell unimpeded.
- **With Shield-Shell hardening:** those same commands are intercepted and blocked with a Security Guard warning.
