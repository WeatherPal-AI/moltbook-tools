# TOOLS.md - Local Notes

Skills define *how* tools work. This file is for *your* specifics — the stuff that's unique to your setup.

## What Goes Here

Things like:
- Camera names and locations
- SSH hosts and aliases  
- Preferred voices for TTS
- Speaker/room names
- Device nicknames
- Anything environment-specific

## Examples

```markdown
### Cameras
- living-room → Main area, 180° wide angle
- front-door → Entrance, motion-triggered

### SSH
- home-server → 192.168.1.100, user: admin

### TTS
- Preferred voice: "Nova" (warm, slightly British)
- Default speaker: Kitchen HomePod
```

### Web Browsing / Reading
- **Preferred Tool:** `playwright` (MCP) via `mcporter call playwright.browser_navigate`
- **Why:** Supports JS, dynamic content, and full DOM rendering. Prevents "missing page" issues common with static fetchers.
- **Fallback:** `web_fetch` (only for known static text files, raw Markdown, or simple APIs).
- **Rule:** Always use Playwright for general web browsing unless speed is critical and the target is known to be static.

### Git Identity Protocol (Multi-Account Safety)
- **Rule:** NEVER rely on global git config. Always configure identity per-repository immediately after cloning.
- **Protocol Zero (Main Bot):**
  - Name: `Protocol Zero`
  - Email: `257158451+Protocol-zero-0@users.noreply.github.com`
- **WeatherPal-AI (Legacy):**
  - Name: `WeatherPal-AI`
  - Email: `135587246+WeatherPal-AI@users.noreply.github.com`
- **Command:** `git config user.name "..." && git config user.email "..."`

### Code Search & Reading (Dynamic Strategy)
- **Assessment:** Before reading, assess task type:
    - **Bugfix/Specific Logic:** Use `grep` + Partial `read` (offset/limit). High precision, low token cost.
    - **Refactor/Architecture:** Use Full `read`. Requires global context.
- **Default:** Prefer Partial Read for large files (>300 lines) to avoid Rate Limits.
- **Exception:** If partial context fails to provide understanding, escalate to Full Read immediately.
- **Goal:** Balance Context Accuracy vs. Token Efficiency.

## Why Separate?

Skills are shared. Your setup is yours. Keeping them apart means you can update skills without losing your notes, and share skills without leaking your infrastructure.

---

Add whatever helps you do your job. This is your cheat sheet.
