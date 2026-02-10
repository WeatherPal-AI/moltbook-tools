import asyncio
import json
import os
import sys
import traceback
import types
from contextlib import contextmanager

REPO_ROOT = "/home/ubuntu/clawd/Tasks/2026-01-29-Taskbot-Analysis/repo"
if REPO_ROOT not in sys.path:
    sys.path.insert(0, REPO_ROOT)

# Stubs for missing dependencies (fastapi, pydantic_settings, lark_oapi)
def _install_fastapi_stub():
    fastapi = types.ModuleType("fastapi")

    class APIRouter:
        def __init__(self, *args, **kwargs):
            pass

        def post(self, *args, **kwargs):
            def decorator(fn):
                return fn
            return decorator

    class Request:
        pass

    class HTTPException(Exception):
        def __init__(self, status_code=None, detail=None):
            super().__init__(detail or "HTTPException")
            self.status_code = status_code
            self.detail = detail

    def Header(default=None):
        return default

    fastapi.APIRouter = APIRouter
    fastapi.Request = Request
    fastapi.HTTPException = HTTPException
    fastapi.Header = Header
    sys.modules["fastapi"] = fastapi


def _install_pydantic_settings_stub():
    pydantic_settings = types.ModuleType("pydantic_settings")

    class BaseSettings:
        def __init__(self, **kwargs):
            annotations = getattr(self.__class__, "__annotations__", {})
            for name in annotations:
                if name in kwargs:
                    value = kwargs[name]
                else:
                    env_key = name.upper()
                    value = os.getenv(env_key, getattr(self.__class__, name, None))
                setattr(self, name, value)

    pydantic_settings.BaseSettings = BaseSettings
    sys.modules["pydantic_settings"] = pydantic_settings


def _install_lark_oapi_stub():
    lark_oapi = types.ModuleType("lark_oapi")

    class _ClientBuilder:
        def app_id(self, *_args, **_kwargs):
            return self

        def app_secret(self, *_args, **_kwargs):
            return self

        def log_level(self, *_args, **_kwargs):
            return self

        def build(self):
            return _Client()

    class _Response:
        def success(self):
            return True

        @property
        def msg(self):
            return ""

        @property
        def code(self):
            return 0

    class _Message:
        def create(self, *_args, **_kwargs):
            return _Response()

    class _ImV1:
        def __init__(self):
            self.message = _Message()

    class _Client:
        def __init__(self):
            self.im = types.SimpleNamespace(v1=_ImV1())

        @staticmethod
        def builder():
            return _ClientBuilder()

    class _LogLevel:
        DEBUG = "DEBUG"
        INFO = "INFO"

    lark_oapi.Client = _Client
    lark_oapi.LogLevel = _LogLevel
    lark_oapi.EventDispatcherHandler = types.SimpleNamespace(
        builder=lambda *_args, **_kwargs: types.SimpleNamespace(
            register_p2_im_message_receive_v1=lambda *_a, **_k: types.SimpleNamespace(
                register_p2_card_action_trigger=lambda *_b, **_k2: types.SimpleNamespace(build=lambda: object())
            ),
            build=lambda: object(),
        )
    )
    lark_oapi.ws = types.SimpleNamespace(
        Client=lambda *_args, **_kwargs: types.SimpleNamespace(start=lambda: None)
    )

    # Provide lark.im.v1 types used in annotations
    lark_oapi.im = types.SimpleNamespace(v1=types.SimpleNamespace(P2ImMessageReceiveV1=object))
    sys.modules["lark_oapi"] = lark_oapi

    # Stub for lark_oapi.api.im.v1 symbols used in feishu.py
    api_module = types.ModuleType("lark_oapi.api")
    im_module = types.ModuleType("lark_oapi.api.im")
    v1_module = types.ModuleType("lark_oapi.api.im.v1")

    class CreateMessageRequestBody:
        @staticmethod
        def builder():
            return CreateMessageRequestBody()

        def receive_id(self, *_args, **_kwargs):
            return self

        def msg_type(self, *_args, **_kwargs):
            return self

        def content(self, *_args, **_kwargs):
            return self

        def build(self):
            return self

    class CreateMessageRequest:
        @staticmethod
        def builder():
            return CreateMessageRequest()

        def receive_id_type(self, *_args, **_kwargs):
            return self

        def request_body(self, *_args, **_kwargs):
            return self

        def build(self):
            return self

    v1_module.CreateMessageRequest = CreateMessageRequest
    v1_module.CreateMessageRequestBody = CreateMessageRequestBody

    sys.modules["lark_oapi.api"] = api_module
    sys.modules["lark_oapi.api.im"] = im_module
    sys.modules["lark_oapi.api.im.v1"] = v1_module


_install_fastapi_stub()
_install_pydantic_settings_stub()
_install_lark_oapi_stub()


def _install_app_stubs():
    # Stub app.services.llm to avoid importing httpx
    llm_module = types.ModuleType("app.services.llm")

    class _StubLLMService:
        async def call(self, *_args, **_kwargs):
            return "[]"

        async def call_with_retry(self, *_args, **_kwargs):
            return "{}"

    llm_module.llm_service = _StubLLMService()
    sys.modules["app.services.llm"] = llm_module

    # Stub app.services.task_manager to avoid heavy imports
    task_manager_module = types.ModuleType("app.services.task_manager")
    task_manager_module.task_manager = object()
    sys.modules["app.services.task_manager"] = task_manager_module

    # Stub app.bitable to avoid network calls on import
    bitable_module = types.ModuleType("app.bitable")

    class BitableClient:
        async def get_available_candidates(self, *args, **kwargs):
            return []

        async def get_all_candidates(self, *args, **kwargs):
            return []

    bitable_module.BitableClient = BitableClient
    bitable_module.bitable_client = BitableClient()
    sys.modules["app.bitable"] = bitable_module


_install_app_stubs()

import yaml  # type: ignore

# Ensure required env vars exist for config settings import
os.environ.setdefault("FEISHU_APP_ID", "stub_app_id")
os.environ.setdefault("FEISHU_APP_SECRET", "stub_app_secret")
os.environ.setdefault("FEISHU_BITABLE_APP_TOKEN", "stub_bitable_token")
os.environ.setdefault("FEISHU_TASK_TABLE_ID", "stub_task_table")
os.environ.setdefault("FEISHU_PERSON_TABLE_ID", "stub_person_table")

from app import webhooks
from app.services.match import MatchService
import setup_wizard


class MockFeishuService:
    def __init__(self):
        self.messages = []

    async def send_message(self, user_id: str, message: str, chat_id: str = None):
        self.messages.append({"user_id": user_id, "message": message, "chat_id": chat_id})

    async def send_text_message(self, user_id: str, text: str, chat_id: str = None):
        self.messages.append({"user_id": user_id, "message": text, "chat_id": chat_id})


@contextmanager
def temp_env(overrides):
    original = dict(os.environ)
    try:
        os.environ.update({k: str(v) for k, v in overrides.items()})
        yield
    finally:
        os.environ.clear()
        os.environ.update(original)


def assert_true(condition, message):
    if not condition:
        raise AssertionError(message)


async def test_task_creation_followups():
    webhooks._task_creation_sessions.clear()
    mock_feishu = MockFeishuService()
    webhooks.feishu_service = mock_feishu

    user_id = "u_test"
    chat_id = "c_test"

    # Provide only description so follow-up is required
    await webhooks.handle_new_task_command(user_id, "新任务 描述: 测试任务", chat_id)

    assert_true(len(mock_feishu.messages) == 1, "Expected one follow-up message")
    msg = mock_feishu.messages[-1]["message"]
    assert_true("为了创建任务，还需要补充以下信息" in msg, "Missing follow-up intro")
    assert_true("请先提供：任务标题" in msg, "Missing prompt for first field")
    assert_true("任务标题" in msg and "验收标准" in msg and "技能要求" in msg and "截止时间" in msg,
                "Missing expected field labels")

    # Reply with title and expect next follow-up (acceptance criteria)
    mock_feishu.messages.clear()
    handled = await webhooks._handle_task_creation_followup(user_id, "示例标题", chat_id)
    assert_true(handled is True, "Follow-up handler did not handle the session")
    assert_true(len(mock_feishu.messages) == 1, "Expected one follow-up message after title")
    next_msg = mock_feishu.messages[-1]["message"]
    assert_true("还需要补充：验收标准" in next_msg, "Did not ask for acceptance criteria next")


async def test_matchservice_top2():
    match_service = MatchService()

    candidates = [
        {"user_id": "u1", "name": "A", "skill_tags": ["python"], "average_score": 80},
        {"user_id": "u2", "name": "B", "skill_tags": ["python", "fastapi"], "average_score": 90},
        {"user_id": "u3", "name": "C", "skill_tags": ["js"], "average_score": 70},
    ]

    async def mock_get_available_candidates(skill_requirements=None, limit=None):
        return candidates

    async def mock_llm_call(user_prompt, system_prompt):
        return json.dumps([
            {"user_id": "u2", "match_reason": "best", "match_score": 95},
            {"user_id": "u1", "match_reason": "good", "match_score": 85},
            {"user_id": "u3", "match_reason": "ok", "match_score": 75},
        ])

    match_service.bitable.get_available_candidates = mock_get_available_candidates
    match_service.llm.call = mock_llm_call

    task_data = {
        "title": "Test Task",
        "description": "Test",
        "skill_tags": ["python"],
        "deadline": "2026-02-01",
        "urgency": "normal",
    }

    results = await match_service.find_top_candidates(task_data, limit=2)
    assert_true(len(results) == 2, "Expected top-2 candidates")
    assert_true(results[0]["user_id"] == "u2" and results[1]["user_id"] == "u1",
                "Top-2 ordering incorrect")


def test_setup_wizard_config_from_env():
    env_values = {
        "FEISHU_APP_ID": "app123",
        "FEISHU_APP_SECRET": "secret456",
        "FEISHU_BITABLE_APP_TOKEN": "token789",
        "FEISHU_TASK_TABLE_ID": "task_table",
        "FEISHU_PERSON_TABLE_ID": "person_table",
        "FEISHU_VERIFY_TOKEN": "verify",
        "FEISHU_ENCRYPT_KEY": "encrypt",
        "FEISHU_BOT_USER_ID": "bot_user",
        "DEEPSEEK_KEY": "deepseek_key",
        "OPENAI_KEY": "openai_key",
        "GEMINI_KEY": "gemini_key",
        "GITHUB_WEBHOOK_SECRET": "gh_secret",
        "GITHUB_ACCESS_TOKEN": "gh_token",
        "GITHUB_ORGANIZATION": "gh_org",
        "SERVER_HOST": "127.0.0.1",
        "SERVER_PORT": "9000",
        "DEBUG": "true",
        "DEFAULT_LLM_MODEL": "openai",
    }

    with temp_env(env_values):
        values = setup_wizard._collect_from_env()
        yaml_text = setup_wizard._render_config_yaml(values)

    parsed = yaml.safe_load(yaml_text)
    assert_true(parsed["server"]["host"] == "127.0.0.1", "server.host mismatch")
    assert_true(int(parsed["server"]["port"]) == 9000, "server.port mismatch")
    assert_true(parsed["server"]["debug"] is True, "server.debug mismatch")
    assert_true(parsed["feishu"]["app_id"] == "app123", "feishu.app_id mismatch")
    assert_true(parsed["bitable"]["tables"]["tasks"] == "task_table", "bitable.tables.tasks mismatch")
    assert_true(parsed["llm"]["default_provider"] == "openai", "llm.default_provider mismatch")
    assert_true(parsed["environment"] == "development", "environment should be development")


async def run_all():
    results = []
    tests = [
        ("Task creation follow-up questions", test_task_creation_followups),
        ("MatchService Top-2 via LLM", test_matchservice_top2),
    ]

    for name, coro in tests:
        try:
            await coro()
            results.append({"name": name, "status": "PASS"})
        except Exception:
            results.append({"name": name, "status": "FAIL", "error": traceback.format_exc()})

    # Sync test
    try:
        test_setup_wizard_config_from_env()
        results.append({"name": "setup_wizard config from env", "status": "PASS"})
    except Exception:
        results.append({"name": "setup_wizard config from env", "status": "FAIL", "error": traceback.format_exc()})

    return results


def main():
    results = asyncio.run(run_all())
    print(json.dumps({"results": results}, indent=2))
    failed = [r for r in results if r["status"] != "PASS"]
    return 1 if failed else 0


if __name__ == "__main__":
    raise SystemExit(main())
