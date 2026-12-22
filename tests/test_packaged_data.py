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
