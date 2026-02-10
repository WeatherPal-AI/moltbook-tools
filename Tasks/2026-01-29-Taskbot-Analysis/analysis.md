# Task Bot — Deep Codebase Analysis (Actual Implementation)

This analysis is based on the Python code in `main.py` and the `app/` package, plus supporting configuration and requirements. It describes **what is actually implemented**, not what docs claim.

## 1) Actual Tech Stack (from code + requirements)

**Runtime & framework**
- Python 3 (implicit)
- FastAPI `0.104.1`
- Uvicorn `0.24.0` (direct `uvicorn.run` in `main.py`)
- Gunicorn `21.2.0` listed for production

**Validation & settings**
- Pydantic v2 (`pydantic>=2.10.0`)
- `pydantic-settings` for `.env` configuration

**Feishu/Lark integration**
- `lark-oapi` SDK `1.4.18` (used for messages and websocket event handling)
- Feishu Open APIs accessed directly via `httpx` for chat creation and token retrieval

**Storage / data layer**
- Feishu Bitable (multi-dimensional table) via REST (sync `requests`), wrapped by async-style helpers
- Local JSON files used for reports and audit logs (`daily_stats.json`, `db_audit.json`)

**LLM & HTTP**
- LLM backends: DeepSeek, Gemini, OpenAI (HTTP via `httpx`)
- `requests` for Feishu Bitable API

**Files / PDF**
- `pdfplumber` and `PyPDF2` for PDF text extraction
- `python-multipart` for file upload handling

**Testing**
- `pytest`, `pytest-asyncio`, `hypothesis`, `pytest-cov`

---

## 2) Architecture & Runtime Behavior

**App entrypoint**: `main.py`
- Initializes FastAPI with lifespan hooks.
- Starts background tasks:
  - hourly reminders (`task_manager.send_daily_reminders`)
  - Feishu websocket client (optional, controlled by `enable_websocket`)
  - task monitor loop (`task_monitor.start_monitoring`)
  - scheduler (`task_scheduler.start`) for reminders & archiving
- Adds global exception handler and CORS middleware.
- Exposes:
  - `GET /`
  - `GET /health`
  - `API router` under `/api/v1`
  - `Feishu webhook` under `/webhooks/feishu`
  - `GitHub webhook` under `/webhook/github` (note mismatch with root response string)

**Concurrency model**
- FastAPI async endpoints.
- Background tasks via `asyncio.create_task`.
- Feishu websocket client runs in a daemon thread.

**Logging**
- Logs to `app.log` and stdout.

---

## 3) Storage & Data Model (Actual)

**Primary storage: Feishu Bitable**
- `app/bitable.py` implements a **sync** Feishu Bitable client (`FeishuBitableClient`).
- `BitableClient` wraps it with async-style methods.
- Field mapping supports Chinese/English keys:
  - `taskid`, `title`, `description`, `creator`, `create_time`, `status`, `skilltags`, `deadline`, `urgency`, etc.

**Local files**
- `daily_stats.json`: aggregate stats, used for daily report output.
- `db_audit.json`: audit trail for DB operations (not fully wired into Bitable calls).

**In-memory caches**
- `_processed_messages` for Feishu message dedup
- `_processed_deliveries` for GitHub webhook dedup

---

## 4) Core Services & What They Actually Do

### `app/services/task_manager.py`
Implements the **task lifecycle** using Bitable and LLM tools.

**Implemented**
- Create task record (`create_task`) with generated task ID.
- Accept tasks (`accept_task`) — checks status, candidate list, updates assignee, notifies others.
- Submit tasks (`submit_task`) — updates status, records submission URL, triggers quality check.
- Auto quality check (`_auto_quality_check`) using `CIService.evaluate_submission`.
- Complete/reject flows with notifications and stats updates.
- Daily report generation (`generate_daily_report`) combining `daily_stats.json` + Bitable summary.

**Partially implemented / stubs**
- `get_user_tasks` returns empty list.
- `send_daily_reminders` logs only (no actual queries).

**Note**: `_auto_assign_task` exists but **is not called** from `create_task` or webhook flows.

---

### `app/services/llm.py`
Provides **LLM backends** and higher-level utilities.

**Implemented backends**
- DeepSeek (`https://api.deepseek.com/v1/chat/completions`, model `deepseek-chat`)
- Gemini (`generativelanguage.googleapis.com`, default `gemini-1.5-flash`)
- OpenAI (`https://api.openai.com/v1/chat/completions`, model `gpt-3.5-turbo`)

**Implemented utilities**
- Multi-backend fallback logic (tries preferred model, then others).
- Candidate matching (LLM + fallback heuristic).
- Submission evaluation (LLM scoring, JSON parse, fallback to 60 + manual review message).
- Resume PDF analysis with LLM (extracts name/skills/experience, etc.).

---

### `app/services/cv_parser.py`
- Extracts PDF text using `pdfplumber` (preferred) or `PyPDF2` fallback.
- Calls LLM to parse resume into `{name, skills, job_level, experience_years}`.
- Validates and fills default values.

---

### `app/services/match.py`
- LLM-based candidate matching, with fallback heuristic.
- Uses up to 15 candidates from Bitable.
- Returns top-N by match score.

---

### `app/services/ci.py`
- Processes GitHub webhook payloads or direct CI results.
- For code tasks: marks as complete when CI passes.
- For non-code tasks: triggers LLM review and scoring.

---

### `app/services/feishu.py`
- Sends text and interactive card messages using Lark SDK.
- Creates Feishu group chats via REST endpoint using tenant token.
- Websocket event handling configured elsewhere (`webhooks.py`).

---

### `app/services/task_monitor.py` + `app/services/scheduler.py`
- **Task monitor**: checks in-progress/assigned tasks every hour, sends reminders at 50% elapsed and 24h to deadline.
- **Scheduler**: periodic reminders + archiving completed tasks after 7 days.

---

### `app/services/db_audit.py`
- Local audit logger writing to `db_audit.json`.
- Can query recent operations and daily stats.
- **Not fully integrated** into Bitable calls (no automatic logging).

---

## 5) Webhooks & Bot Commands (Actual Behavior)

### Feishu Webhook (`/webhooks/feishu`)
Handles:
- URL verification challenge
- Message events (text & file)
- Card action callbacks

**Text command router**: `_process_text_command` supports:
- `/submit <task_id> <url> [note]`
- `/done <submission_url>` (shortcut)
- `/status [task_id]`
- `/mytasks` (calls `get_user_tasks` which returns empty list)
- `/help`
- `/bitable ...` (table list, record list, etc.)
- `/table` and `/task table`
- `/task list`, `/tasks` (paginated list with delete actions)
- `/assign` (manual assignment flow with cards)
- `/report` or `#report` (daily report + audit stats)
- `/audit` (audit log summaries)
- `/monitor` (start/stop/status/test monitoring)
- `/testgroup` (creates a test group chat)
- `/candidates` or `/coders` (pagination + sorting)
- `ping`
- `新任务` or `@bot 新任务 ...` (LLM-generated task creation flow)

**File upload (PDF resumes)**
- Accepts PDF upload, downloads file from Feishu, parses with CVParser + LLM, writes candidate info to Bitable.

**Card actions implemented**
- Accept/reject task
- Submit task prompt
- Candidate selection & manual assignment
- Tasks list pagination + delete confirm
- Candidates pagination/sorting

### GitHub Webhook (`/webhook/github`)
Handles:
- `workflow_run`, `check_run`, `push`, `pull_request`
- Dedupe via delivery ID
- Signature verification (if secret configured)
- Extracts task ID from webhook metadata or commit
- Updates task CI status, writes results into Bitable

---

## 6) Implemented Feature Flows (End-to-End)

### A) Create task via chat (`新任务`)
1. User sends `新任务` message in chat.
2. Bot collects candidates from Bitable.
3. LLM generates:
   - Structured task record for Bitable
   - Task analysis (difficulty, priority, deliverables)
   - Top candidates
4. Task is saved into Bitable.
5. Bot posts task summary and AI analysis in chat.
6. Bot sends candidate selection card for manual assignment.

### B) Manual assignment (`/assign`)
1. Bot lists pending tasks in a card.
2. User selects a task.
3. Bot shows candidate list for that task.
4. User selects candidate, bot updates Bitable and sends notifications.

### C) Task submission and quality review
1. User submits `/submit` or `/done`.
2. Task status → `submitted` then `reviewing`.
3. LLM evaluation via CIService:
   - Pass → task `completed` and notify assignee + creator
   - Fail → task `rejected` and send feedback

### D) Resume upload
1. User uploads PDF file.
2. Bot downloads file and parses text.
3. LLM extracts candidate data.
4. Candidate record is created in Bitable (if not already present).

### E) Monitoring & reminders
- Hourly monitoring: half-cycle reminders + 24h remaining reminders.
- Scheduler: daily archive check for completed tasks (>7 days).

---

## 7) Gaps / Inconsistencies Found in Code

These are **actual mismatches** between implemented code and expected behavior:

- `API /tasks` list endpoint returns empty list; `get_user_tasks` in TaskManager also returns empty list.
- `send_daily_reminders` is a stub (no query logic).
- `TaskResponse` schema requires many fields, but `create_task` returns only `task_id` and `status`. This will likely fail response model validation.
- `TaskCreateRequest.deadline` is a `str`, but code uses `request.deadline.isoformat()` (will raise if not already datetime).
- Root endpoint (`/`) advertises `/webhooks/github`, but the actual GitHub route prefix is `/webhook/github`.
- GitHub signature verification uses `settings.GITHUB_WEBHOOK_SECRET` while settings define `github_webhook_secret` (case mismatch).
- Audit logger exists, but no Bitable operations automatically record audit logs.
- Bitable client is synchronous (`requests`) but called from async contexts (potential blocking).

---

## 8) Summary: What This Codebase Actually Is

This is a **FastAPI-based Feishu task bot** that relies on Feishu Bitable as its database and integrates LLM backends for:
- task parsing
- candidate matching
- resume parsing
- submission quality review

The code implements **real webhook handlers, card actions, and LLM flows**, with partial stubs for some API endpoints and reminders. It supports both **webhook** and **websocket** event handling, manual task assignment, and automated task review scoring, but some advertised APIs and reporting pieces are incomplete or inconsistent.
