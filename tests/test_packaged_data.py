"""Files and routes the installer and the .mcpb bundle depend on."""

from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from qcad_mcp.config import LIBRARIES_DIR, SKILLS_DIR
from qcad_mcp.server import app

ROOT = Path(__file__).resolve().parents[1]


@pytest.mark.parametrize(("packaged", "source"), [(SKILLS_DIR, ROOT / "skills"), (LIBRARIES_DIR, ROOT / "libraries")])
def test_packaged_copy_matches_repo_root(packaged, source):
    def files(base):
        # Line endings may differ between checkouts.
        return {
            p.relative_to(base).as_posix(): p.read_bytes().replace(b"\r\n", b"\n")
            for p in base.rglob("*")
            if p.is_file() and p.suffix != ".bak"
        }

    assert files(source)
    assert files(packaged) == files(source)


def test_skills_endpoint_reads_the_packaged_skills():
    skills = TestClient(app).get("/api/skills").json()["skills"]
    assert [s["name"] for s in skills] == ["qcad-cad"]


def test_request_log_counts_requests_but_not_itself():
    client = TestClient(app)
    before = client.get("/api/v1/request-log").json()["count"]
    client.get("/api/tools", headers={"Origin": "http://tauri.localhost"})
    after = client.get("/api/v1/request-log").json()
    assert after["count"] == before + 1
    last = after["requests"][-1]
    assert (last["path"], last["origin"], last["status"]) == ("/api/tools", "http://tauri.localhost", 200)


def test_diagnostics_reports_the_configured_port(monkeypatch):
    monkeypatch.setenv("MCP_PORT", "11278")
    assert TestClient(app).get("/api/v1/diagnostics").json()["backend"]["port"] == 11278


def test_llm_discover_asks_each_engine_for_its_own_model_list(monkeypatch):
    import httpx

    from qcad_mcp import server

    replies = {
        "http://127.0.0.1:11434/api/tags": {"models": [{"name": "qwen3:8b"}]},
        "http://127.0.0.1:1234/v1/models": {"data": [{"id": "local-model"}]},
    }

    class FakeClient:
        def __init__(self, **_):
            pass

        async def __aenter__(self):
            return self

        async def __aexit__(self, *_):
            return None

        async def get(self, url):
            return httpx.Response(200, json=replies[url]) if url in replies else httpx.Response(404)

    monkeypatch.setitem(server._llm_settings, "ollama_url", "http://127.0.0.1:11434")
    monkeypatch.setattr(server.httpx, "AsyncClient", FakeClient)
    found = {
        p["name"]: (p["detected"], p["models"]) for p in TestClient(app).get("/api/llm/discover").json()["providers"]
    }
    assert found == {"ollama": (True, ["qwen3:8b"]), "lmstudio": (True, ["local-model"]), "vllm": (False, [])}
