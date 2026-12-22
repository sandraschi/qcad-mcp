# Installation

## Windows app or Claude Desktop (recommended)

- **Windows desktop app:** download `qcad-mcp-0.5.1-setup.exe` from
  [Releases](https://github.com/sandraschi/qcad-mcp/releases/latest) and run it. The installer is unsigned: if
  Windows SmartScreen warns you, click **More info**, then **Run anyway**. Start **QCAD MCP** from the Start menu.
- **Claude Desktop only:** download `qcad-mcp-0.5.1.mcpb` from the same page and drag it onto Claude.

## From source

```powershell
# Install just if you don't have it
winget install Casey.Just    # Windows
# scoop install just          # Windows (alternative)
# brew install just           # macOS
# sudo apt install just       # Debian/Ubuntu
# cargo install just          # Linux (Rust)

git clone https://github.com/sandraschi/qcad-mcp
cd qcad-mcp
just
```

The interactive recipe dashboard opens in your browser. From there:

```powershell
just bootstrap   # install all dependencies
just serve       # start the server
just web         # start the frontend (if applicable)
```

> **Why not `pip install`?** MCP servers bundle webapps, configs, project scaffolding, and tooling that a flat Python package can't deliver. PyPI offers no safety advantage — it doesn't audit packages either. `just` gives you the complete, ready-to-run stack.

---

## 🐌 Traditional Setup

If you prefer not to use `just`:

1. Install [Python 3.13+](https://python.org) and [uv](https://docs.astral.sh/uv/)
2. Clone and enter the repo:
   ```powershell
   git clone https://github.com/sandraschi/qcad-mcp
   cd qcad-mcp
   ```
3. Install dependencies:
   ```powershell
   uv sync --all-extras
   ```
4. Start the server:
   ```powershell
   # stdio mode (for MCP clients like Claude Desktop)
   uv run python -m qcad_mcp.server

   # HTTP mode (for web dashboard)
   uv run uvicorn qcad_mcp.server:app --port 11966
   ```

4. (optional) Start the frontend:
   ```powershell
   cd webapp
   bun install
   bun run dev
   ```

5. Open `http://localhost:11966` or the frontend URL.

---

## ❓ Troubleshooting

| Issue | Fix |
|---|---|
| `just` not found | Install via `winget install Casey.Just`, `scoop install just`, or `brew install just` |
| Port conflict | Run `just kill-all` to clear fleet ports (10700–11000) |
| Dependencies out of sync | `uv sync --all-extras` |
| Something else | [Open a GitHub issue](https://github.com/sandraschi/qcad-mcp/issues) |

---

*See the main [README](README.md) for feature overview and documentation.*

