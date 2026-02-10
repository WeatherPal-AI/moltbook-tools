# Taskbot 实现指南（中文）

本文档基于当前代码与 PRD（`docs/task_bot_mvp_产品PRD需求文档.md`）整理，覆盖三块必做：
- 当前代码状态（真实实现进度/差距）
- 如何完成：候选人匹配逻辑、简历解析、飞书卡片流程
- “Zero‑IT”零运维部署脚本的维护步骤

> 适用仓库：`/home/ubuntu/clawd/Tasks/2026-01-29-Taskbot-Analysis/repo`

---

## 1. 当前代码状态（基于现有实现）

### 1.1 架构与入口
- **入口**：`main.py` → FastAPI 应用；飞书事件采用长连接（websocket）处理。
- **核心模块**：
  - `app/webhooks.py`：消息、卡片交互、简历上传、任务创建/指派、候选人卡片等逻辑集中在此。
  - `app/services/`：
    - `match.py`：候选人匹配（LLM + 基础降级）。
    - `cv_parser.py`：PDF 简历解析（LLM + pdfplumber/PyPDF2）。
    - `feishu.py`：飞书 SDK 封装（消息、卡片、建群）。
    - `task_manager.py`：任务状态、提交、自动验收等。
    - `scheduler.py`：周期过半提醒 + 归档。
  - `app/bitable.py`：多维表读写、候选人数据结构转换。

### 1.2 与 PRD 的对齐状态（摘要）
- **候选人匹配（Top‑2）**：已有 LLM 匹配与 Top‑N 逻辑（`MatchService`），但：
  - PRD 要求 “候选人池 ≤ 15 且取最新更新”，当前 `get_available_candidates` 只做数量截断，未按更新时间排序。
  - PRD 要求 “仅返回 Top‑2 + 理由，不含分数”，当前 LLM 提示允许 `match_score`，并在排序/卡片中使用。
- **简历解析**：
  - 已支持 **PDF**（`cv_parser.py` + webhooks 上传处理），
  - **Word（doc/docx）未实现**，PRD 要求支持 PDF/Word。
  - `app/services/llm.py` 中有旧版简历解析函数，当前主流程未使用（存在“重复实现”）。
- **飞书卡片流程**：
  - 已实现候选人选择卡片（`_send_candidate_selection_card`）与卡片回调（`_handle_card_action_sync`）。
  - 指派流程：当前创建群名 `任务协作群-{task_id[:8]}`，PRD 要求 `T-<id>-<标题>`；
  - PRD 要求“选 TA → 状态 In‑Progress”，当前主要更新为 `assigned`。
- **提醒/归档**：`scheduler.py` 已实现“周期过半提醒”，符合 PRD。
- **Zero‑IT 脚本**：`setup_wizard.py`（新版）+ `setup.py`（旧版）；README 中定义“零运维”路径。

---

## 2. 完成候选人匹配逻辑（Top‑2）

### 2.1 目标（PRD 对齐）
- 候选人池：**最新 ≤15 人**（按更新时间），且可按技能过滤。
- LLM 输出：**Top‑2 + 理由**（不包含显式分数）。
- 卡片展示：只展示 Top‑2 与理由，避免对外暴露分数。

### 2.2 现有代码位置
- `app/services/match.py`
- `app/bitable.py`（`get_available_candidates`）
- `app/webhooks.py`（任务创建后触发推荐卡片）

### 2.3 需要补齐的关键点

#### A. 候选人池排序为“最新更新”
当前 `get_available_candidates()` 直接截断列表，没有“最近更新”。建议：
1. **使用 Feishu Bitable 的记录更新时间**：
   - Feishu records 返回 `record_id` 以及可能的 `record.created_time`、`record.updated_time`（若 API 返回）。
   - 在 `get_all_candidates()` 组装候选人结构时加上 `updated_time` 字段，并在 `get_available_candidates()` 中排序。
2. **或在候选人表中显式增加字段**：例如 `updated_at`，每次候选人信息更新时写入。

伪代码：
```python
# bitable.py
candidates = sorted(candidates, key=lambda c: c.get("updated_time", 0), reverse=True)
if limit:
    candidates = candidates[:limit]
```

#### B. LLM 输出结构与解析
当前 `MatchService._build_match_user_prompt()` 允许返回 `match_score`。
建议改为：
- **严格要求返回 Top‑2 JSON 列表**：
  ```json
  [
    {"user_id":"...","match_reason":"..."},
    {"user_id":"...","match_reason":"..."}
  ]
  ```
- `_parse_match_response()` 保留对旧结构的兼容，但默认以 “无 score 也可排序” 的策略直接按返回顺序取前 2。

#### C. Top‑2 结果进入卡片
`_send_candidate_selection_card()` 直接展示 `match_reason`；确保不要展示分数。

#### D. 任务自动分配逻辑校验
`TaskManager._auto_assign_task()` 调用签名错误：
```python
matches = await match_service.find_top_candidates(task_data, candidates)
```
`find_top_candidates` 的第二参数是 `limit`，这里传了 list。需要修正，避免运行时错误。

#### E. 测试对齐
- 覆盖：`tests/unit/test_match.py`、`test_match_properties.py`
- 添加用例：
  - 返回仅 2 人且有理由；
  - 候选人池截断为 15；
  - LLM 返回异常 → 基础匹配降级。

---

## 3. 完成简历解析（PDF + Word）

### 3.1 目标（PRD 对齐）
- 支持 **PDF + Word**（doc/docx）上传解析。
- LLM 输出结构包含：姓名、技能、职级、年限等。
- 解析失败需标记 `needs_review` 并提示 HR。

### 3.2 现有代码位置
- `app/services/cv_parser.py`（PDF 解析主实现）
- `app/webhooks.py`（文件上传触发解析）
- `app/services/llm.py`（旧版解析实现，未在主流程使用）

### 3.3 补齐步骤

#### A. Word 文档支持
1. **新增依赖**：`python-docx` 或 `docx2txt`。
2. **扩展解析入口**：在 `CVParser.parse_resume()` 中根据 `file_name` 或 MIME 类型区分 PDF vs DOCX。
3. **实现 Word 文本提取**：
   ```python
   if file_name.endswith('.docx'):
       text = extract_docx_text(file_content)
   ```
4. **在 `webhooks.py` 中放开文件类型限制**：
   - 当前仅允许 PDF；需要允许 `.doc` / `.docx` 并提示“支持 Word”。

#### B. 去重旧实现
- `app/services/llm.py` 中的 `analyze_resume_pdf` 为旧版本，建议：
  - 要么迁移到 `cv_parser.py`，
  - 要么彻底移除并统一使用 `CVParser`。

#### C. 字段映射一致性
`CVParser` 输出字段：
- `name`, `skills`, `job_level`, `experience_years` …
而 `bitable.create_candidate_record()` 期望：
- `userid`, `name`, `skilltags`, `job_level`, `experience`

建议在 `_prepare_candidate_data()` 保持统一：
- `skilltags = ','.join(skills)`
- `experience = experience_years`

#### D. 失败策略与提示
- PDF/Word 提取失败 → `needs_review=True`，写入占位技能 “待补充”。
- 同时在飞书提示 HR “需人工审核”。

---

## 4. 完成飞书卡片流程（指派/交互）

### 4.1 目标（PRD 对齐）
- 任务创建 → **Top‑2 推荐卡片**
- HR 点击 **✅ 选 TA** → **创建子群 `T-<id>-<标题>`** 并邀请承接人
- 状态：指派后更新为 **In‑Progress**

### 4.2 现有代码位置
- 卡片发送：`_send_candidate_selection_card`（`app/webhooks.py`）
- 卡片回调入口：`handle_card_action_event` → `_handle_card_action_sync`
- 指派执行：`handle_candidate_selection`
- 飞书 SDK：`app/services/feishu.py`

### 4.3 需要补齐的关键点

#### A. 卡片按钮语义与数据
当前卡片按钮 `value`：
```json
{"action":"select_candidate","task_id":"...","candidate_id":"..."}
```
建议追加：
- `chat_id`（如果需要在群聊内回传）
- `task_title`（便于创建群名）

#### B. 群聊命名与状态
- PRD 群名：`T-<id>-<标题>`
- 当前群名：`任务协作群-{task_id[:8]}`

建议修改：
```python
chat_name = f"T-{task_id}-{task_title[:12]}"
```
并将任务状态直接更新为 `in_progress`。

#### C. 指派成功后的消息流
应包含三条：
1. HR 收到确认消息
2. 承接人收到任务通知
3. 子群自动发布任务说明（含 `/done` 指令）

#### D. 卡片回调幂等
- 在 `handle_candidate_selection` 中加入“重复点击”保护：
  - 若任务状态已非 `pending/assigned`，提示已被分配。

#### E. 长连接与 webhook 统一
代码已统一为 **长连接事件**（`setup_websocket_client`），
如要切换回 HTTP webhook：
- 需恢复 `handle_card_action` / `_handle_feishu_*` 处理入口。

---

## 5. Zero‑IT（零运维）部署脚本维护指南

### 5.1 脚本现状
- **新版**：`setup_wizard.py`（支持交互/非交互）
- **旧版**：`setup.py`（交互式）
- README 将它们定义为“零运维快速配置入口”

### 5.2 必须同步的配置源
任何新增配置都要 **同步更新**：
1. `app/config.py`（环境变量读取）
2. `.env.example`
3. `config.yaml.example`
4. `setup_wizard.py`（REQUIRED/OPTIONAL/DEFAULTS）
5. `setup.py`（旧版提示）
6. README（零运维配置说明）

### 5.3 维护流程（建议执行顺序）
1. **新增配置项时**：
   - 先改 `app/config.py`
   - 再改 `.env.example` / `config.yaml.example`
2. **更新脚本提示**：
   - `setup_wizard.py` 的 REQUIRED/OPTIONAL/DEFAULTS
   - `setup.py` 的提示字段（若仍保留）
3. **验证脚本输出**：
   - 生成 `.env` 和 `config.yaml`，确保字段齐全且类型正确
4. **文档同步**：
   - README + docs/ 里的部署说明

### 5.4 常见维护风险
- **字段名不一致**：例如 `feishu_task_table_id` vs `FEISHU_TASK_TABLE_ID`。
- **默认值不一致**：`DEFAULT_LLM_MODEL`、`SERVER_HOST/PORT`。
- **多余/缺失字段**：`setup_wizard.py` 中包含但 `config.py` 未消费。

### 5.5 推荐检查清单
- `setup_wizard.py --non-interactive` 能在无 TTY 环境生成配置
- `.env` 与 `config.yaml` 字段与 `config.py` 一致
- README 的“零运维”步骤不含已废弃脚本

---

## 6. 交付建议（下一步实施顺序）
1. 先修匹配逻辑（Top‑2 + 候选人池排序 + signature bug 修复）
2. 完成 Word 简历解析与 webhook 入口放开
3. 对齐飞书卡片流（群名、状态、幂等、消息流）
4. 最后维护 Zero‑IT 脚本与文档同步

如需我直接提交具体修改，请告知是否允许在 `/home/ubuntu/clawd/Tasks/2026-01-29-Taskbot-Analysis/repo` 里改代码并运行测试。
