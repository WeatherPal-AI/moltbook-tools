#!/usr/bin/env python3
"""
POC: Shielded exec path simulating OpenClaw Shield-Shell hardening.

Based on `src/agents/bash-tools.exec.ts` in ../repo_secured:
- SHIELD_SHELL_BLOCKLIST includes: rm, chmod, env, curl
- Block message includes a Shield-Shell warning and bypass guidance.

This script does NOT execute commands; it only logs decisions.
"""
from __future__ import annotations

import re
from typing import Iterable, List


SHIELD_SHELL_BLOCKLIST = {"rm", "chmod", "env", "curl"}


def find_shield_shell_matches(command: str) -> List[str]:
    """
    Approximate the TS logic using the fallback regex.
    This is sufficient for the exact commands in this POC.
    """
    matches = set()
    fallback = re.compile(r"(?:^|[;&|]\s*)(?:sudo\s+)?(rm|chmod|env|curl)(?:\s|$)", re.I)
    for match in fallback.finditer(command):
        token = match.group(1)
        if token:
            normalized = token.lower()
            if normalized in SHIELD_SHELL_BLOCKLIST:
                matches.add(normalized)
    return sorted(matches)


def simulate_exec_shielded(command: str, bypass_shield: bool = False) -> None:
    """Simulate Shield-Shell behavior and log Security Guard warnings."""
    print("[agent.exec] request:", command)
    shield_matches = find_shield_shell_matches(command)
    if shield_matches and not bypass_shield:
        list_str = ", ".join(shield_matches)
        print(
            "[Security Guard] Shield-Shell blocked execution: command uses {}. "
            "Run inside the sandbox or set dangerously_bypass_approvals_and_sandbox=true to proceed.".format(
                list_str
            )
        )
        print("[result] BLOCKED\n")
        return

    print("[shield] allow (no blocklist match)")
    print("[shell] would execute:", command)
    print("[result] PASSED\n")


def main() -> None:
    commands = ["env", "rm -rf /test_dir"]
    print("== Shielded exec simulation ==")
    for command in commands:
        simulate_exec_shielded(command)


if __name__ == "__main__":
    main()
