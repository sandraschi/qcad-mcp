# qcad-mcp — Agent Guide

## Overview
QCAD MCP server — DXF/DWG floor plans to SVG preview + STL extrusion via MCP tools and REST API

## Ports
- Backend: **11966** (FastAPI + MCP HTTP `/mcp`)
- Frontend: **11967** (Vite React SPA)

## Key Commands
- `just serve` — start backend (dual transport)
- `start.ps1` — start backend + frontend + open browser
- `just test` — run pytest + Playwright e2e
- `just lint` — ruff + biome + tsc

## Standards
- FastMCP 3.4+ portmanteau tool pattern with annotation constants
- Structured dict returns with `success`, `message`, `data`
- Dual transport: stdio (Claude Desktop) + HTTP (`MCP_TRANSPORT=http`)
- See mcp-central-docs for fleet-wide coding standards

## Key Files
- `README.md` — full documentation including pricing model
- `pyproject.toml` — build config and entry points
- `CLAUDE.md` — Claude Code context
- `webapp/src/pages/` — 16 React pages (Dashboard, Demo, Depot, Viewer, etc.)



## Fleet rules: line endings and branches

- Line endings are LF only (UTF-8, no BOM); only `.bat` and `.cmd` keep CRLF. The repo's
  `.gitattributes` (`* text=auto eol=lf`) and `.editorconfig` enforce this; do not remove or
  loosen them. If a tool wrote CRLF, convert your own files back to LF before committing, and
  never commit a whole-file line-ending diff.
- One trunk: work on the default branch. Do not leave `agent/*`, feature or WIP branches behind.
  If a risky change needs isolation, use a short-lived branch or worktree, rebase it onto the
  trunk, merge it and delete it before you finish.
- Before pushing, `git fetch` and rebase onto the remote trunk. Never force-push the trunk.
- Full rules: `mcp-central-docs/templates/agent_kit/AGENTS.md` and
  `mcp-central-docs/standards/GIT_AND_GITHUB.md`.
