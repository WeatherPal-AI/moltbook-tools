# Taskbot MVP Status Report (Code vs PRD/Test Plan)

Date: 2026-01-29
Scope: Python implementation in `app/` and `app/services/` compared to:
- `docs/task_bot_mvp_产品PRD需求文档.md`
- `docs/task_bot_mvp_测试用例及验收文档.md`

Status legend:
- [WORKING] Implemented and aligned with PRD/test intent
- [BUGGY/PARTIAL] Implemented but incomplete, inconsistent, or diverges from spec
- [SHELVED/NOT STARTED] No implementation found in app/services

## PRD Core Features (MoSCoW MUST)

| PRD ID | Feature (Expected) | Implementation Evidence | Status | Notes / Gaps |
|---|---|---|---|---|
| F-01 | Task creation via `@bot 新任务` with **follow-up questions** for 描述/验收/技能/DDL; draft saved to task table | `app/webhooks.py` (handle_new_task_command), `app/bitable.py` (create_task_in_table) | [BUGGY/PARTIAL] | Command triggers and saves a task record, but **no interactive follow-up**. LLM infers/auto-fills fields and defaults (no explicit acceptance criteria field). Draft vs final state not represented. |
| F-02 | LLM match **Top-2** from latest ≤15 candidates; card shows reason **without score** | `app/services/match.py` (limit=15, Top-2), `app/webhooks.py` (LLM top_candidates) | [BUGGY/PARTIAL] | MatchService supports Top-2/≤15 but **unused** in new-task flow. Actual flow uses all candidates, returns **Top-3**, includes match_score. No “latest 15” ordering (only truncation). |
| F-03 | One-click assignment (HR click) → create subgroup `T-<id>-<title>` + invite assignee | `app/webhooks.py` (handle_candidate_selection, handle_assign_confirm), `app/services/feishu.py` (create_chat) | [BUGGY/PARTIAL] | Button assignment exists and creates a chat, but **name format differs** (`任务协作群-<id>`). Task record does **not store assignee** (field missing), and chat_id not persisted for later use. |
| F-04 | Progress reminder when **elapsed ≥ 50%** and still In-Progress; notify assignee + HR once | `app/services/scheduler.py` (check_deadline_reminders) | [BUGGY/PARTIAL] | Logic exists (half-deadline + reminded flag) and scheduler starts in `main.py`. But depends on `create_time`/`deadline` fields that may not be stored in task table, and tasks may never reach `in_progress` via current flow. |
| F-05 | Auto-acceptance (code: GitHub CI green; non-code: LLM score ≥80; fail reasons; **2 retries**) | `app/webhooks.py` (_trigger_auto_review), `app/services/ci.py`, `app/router/github_hook.py` | [BUGGY/PARTIAL] | Non-code LLM scoring exists. Code path **simulates CI randomly** in webhooks. GitHub webhook handler exists but not integrated with `/done` flow. Retry limit is **not tracked/enforced** (only text mentions “2次机会”). |
| F-06 | Daily report/KPI via `#report` (today stats + avg assignment time) | `app/webhooks.py` (handle_report_command), `app/services/task_manager.py` (generate_daily_report) | [WORKING] | Report command produces KPI text; uses JSON stats + table-derived averages. Accuracy depends on data quality. |
| F-07 | Candidate maintenance: upload resume → LLM parse JSON (name/email/skills/hours/raw_text…) → write candidate table; search/modify via commands | `app/webhooks.py` (handle_resume_upload), `app/services/cv_parser.py`, `app/bitable.py` (create_candidate_record), `app/webhooks.py` (/candidates) | [BUGGY/PARTIAL] | PDF parsing + save exists, but fields are **limited** (no email/hours/raw_text). Search/list commands exist, **no modify/edit command** in chat. |
| F-08 | Task info maintenance: HR can CRUD tasks via table/commands; Bot syncs status | `app/webhooks.py` (/tasks list/delete, new task), `app/bitable.py` (update_task/delete_task_record) | [BUGGY/PARTIAL] | Create/list/delete supported. **No chat-based update/edit** flow; status sync depends on mixed field names and partial updates. |

### SHOULD Feature

| PRD ID | Feature (Expected) | Implementation Evidence | Status | Notes / Gaps |
|---|---|---|---|---|
| S-01 | Archive group 7 days after Done: rename `[ARCHIVED]`, bot exits | `app/services/scheduler.py` (archive_completed_tasks) | [BUGGY/PARTIAL] | Archiving logic exists, but **task records don’t store chat_id**, so rename/remove bot likely won’t run for real tasks. |

## Test Plan Alignment (docs/task_bot_mvp_测试用例及验收文档.md)

| Test Plan Item | Expected | Repo Reality | Status | Notes |
|---|---|---|---|---|
| Unit tests + YAML metadata | `tests/unit/*.py` + same-name YAML metadata | Unit tests exist; **no YAML metadata** files | [BUGGY/PARTIAL] | YAML metadata files absent (e.g., `test_match.yaml`). |
| Integration tests | `tests/integration/test_feishu_hook.py` etc. | Present | [WORKING] | Integration tests exist for API/webhook. |
| E2E (Playwright + Feishu sandbox) | `tests/e2e/` with 2 flows | **Missing** | [SHELVED/NOT STARTED] | No E2E folder or Playwright tests. |
| AI patch loop | `run_with_ai.sh`, `prompts/patch_prompt.tmpl`, scripts | **Missing** | [SHELVED/NOT STARTED] | No AI-loop script or prompt templates. |
| Coverage thresholds | ≥60% lines / ≥75% functions | Not wired | [BUGGY/PARTIAL] | No evidence of coverage gate in repo/test config. |

## Key Divergences From PRD (Quick List)
- Task creation lacks **interactive follow-up** and dedicated acceptance criteria field.
- Candidate matching flow uses **Top-3** and all candidates, not Top-2/≤15.
- Assignment group naming differs from `T-<id>-<title>` and chat_id isn’t persisted.
- Reminder/archiving logic exists but may not trigger due to missing fields.
- Auto-acceptance for code tasks is **simulated**, not CI-driven; retry limit not enforced.

