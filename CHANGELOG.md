# Changelog

All notable changes to the QCAD MCP server and webapp.

## [0.5.1] - 2026-12-22 Windows installer and corrected registry entry

### Added
- Windows installer (`qcad-mcp-0.5.1-setup.exe`), the first one since 0.4.0.
- `GET /api/v1/request-log`: the most recent requests the backend received (used by the installer smoke test).

### Fixed
- The desktop app closed itself at startup.
- The desktop app uses its own backend port 11278, so it runs next to a copy started from source (11966).
- Starting the desktop app no longer stops a `qcad-mcp-backend.exe` that an AI client is using; a leftover
  backend is stopped only when the port is taken.
- Download links on the AI Agent, Batch, Blocks and Depot pages work in the desktop app.
- The desktop app finds Ollama, LM Studio and vLLM, so Chat, AI Demo and plan generation work there. Ollama refused
  the app's own requests; the backend asks now. LM Studio and vLLM are asked at the address they really use.
- The dashboard loads its data once the backend is up, instead of staying on "Not installed" and 0 files.
- The bundle and the installer now contain the CAD skill and the furniture block library.
- The bundle declares `psutil`, so diagnostics report CPU, memory and disk there too.
- Both manifests list the 12 tools the server has, not the 42 from before 0.5.0.
- The MCP Registry entry for 0.5.0 has a checksum that does not match its download; 0.5.1 replaces it.

## [0.5.0] — 2026-10-22 deferred sweep + demo overhaul

BREAKING: 42 discrete MCP tools consolidated into 8 portmanteau tools
(`plan`, `plan_edit`, `plan_annotate`, `plan_pro`, `plan_library`, `plan_ai`,
`plan_bim`, `qcad`) + 4 Prefab cards = 12 total. Old names survive only as
webapp-internal aliases. Update saved tool calls: `plan_info(f)` →
`plan(op="info", f)`, etc. Full map in `docs/TOOLS.md`.

### Added
- 4 catch-them-all pages: Chat (streaming SSE, skill-first, 6 personalities,
  localStorage history), Skills (skill browser), Tools (portmanteau catalog
  with op chips + Playground deep-links), Inbox (new-file review queue).
- `POST /api/llm/chat/stream` (SSE, OpenAI-style chunks) + `GET /api/tools`
  (tool catalog) + `modified` timestamps on `GET /api/v1/files`.
- Zustand global LLM store (`webapp/src/store/llm.ts`): providers, models,
  VRAM residents, GPU detection shared by Settings/Chat/FloatingChat.
- `psutil` declared dependency (diagnostics CPU/mem/disk are real numbers now).
- `src/qcad_mcp/ezdxf_compat.py`: typed bindings for ezdxf lazy exports.

### Fixed
- Pyright gate green: 100 → 0 errors (prefab_ui constructor composition,
  ezdxf compat shim, lisp value narrowing, httpx QueryParams→urllib,
  `qcad_pro.parse_marker`, genuinely unbound vars). CI pyright now blocking.
- Webapp migrated npm → bun (`bun.lock`, CI `bun install --frozen-lockfile`).
- Font/contrast sweep: no `text-xs` outside `<pre>`, no slate-400/500 body text.
- Demo overhaul: hero with LLM chip, preset cards with blurbs/dims, pipeline
  stepper, tabbed results (2D/3D/Drawings/Storeys). Pipeline presets match.
- `just bootstrap` installs the pre-commit hook; `start.bat` forwards `%*`.

## [Unreleased] — 2026-10-09 assfix

### Added
- `qcad_help` + `qcad_shutdown` MCP tools (42 tools total); `POST /api/shutdown`
  orderly-exit endpoint for the fleet launcher.
- `GET /api/skills` (serves `skills/*/SKILL.md`), `GET /api/llm/discover`
  (Ollama/LM Studio/vLLM probe), `GET /api/llm/onboarding` (starter facts).
- `skills/qcad-cad/SKILL.md` domain skill; session-context files for
  Cursor/Windsurf/Copilot/OpenCode/Antigravity/Claude Code.
- `docs/`: CONFIGURATION, DEVELOPMENT, TOOLS, TROUBLESHOOTING, ONBOARDING,
  live-bridge-proposal (issue #1 evaluation: deferred, macOS-only, no PR).
- Dashboard under-hero onboarding cue (`data-testid="onboarding-cue"`) shown
  until QCAD Pro is detected. `renovate.json`, `.gitattributes`.
- CI: uv-pinned ruff, Biome gate, Pyright gate, Node 22.
- `just fmt` + `just gates-green`; fleet `mcpb-pack`/`cua-*` via fleet.just.

### Fixed
- MCPB manifests: `${PWD}` → `${__dirname}` (bundle would not start).
- Pack scripts replaced with fleet shim (was vendored).
- CORS `allow_origin_regex` unconditional (Tauri + Tailscale + LAN).
- Webapp `API_BASE`: same-origin default, absolute only under Tauri.
- Removed `S110`/`S112` from ruff ignore; all 18 silent swallows now log.
- `glama.json`: 28 → 42 tools + version field.
- `ruff format` clean (prefab_cards.py, apps_routes.py); T20 print-ban on.
- `uv.lock` no longer gitignored (it is committed).
- Font contrast: `text-xs`/`slate-400|500` UI hints → `text-sm`/`slate-300`.

## [0.4.0] — 2026-07-24

### Added
- **SOTA annotations**: All 26 tools now have `@mcp.tool(annotations=READ_ONLY/MUTATING)`. Using proper imports from `fastmcp.tool.annotations` instead of legacy dict.
- **llms-full.txt**: Fleet-standard full LLM documentation covering all 26 tools, 3 prompts, 2 resources, architecture, fleet integration, error handling.
- **glama.json**: Glama registry entry with all 26 tools, 3 prompts, 2 resources.
- **`/api/v1/health` endpoint**: Returns QCAD Pro status, ezdxf version, Docker/OpenFOAM/FluidX3D availability, compiler detection, tool count, uptime.
- **PipelinePage**: New 5-step webapp wizard (Describe → View → Analyse → Extrude → FreeCAD pipeline).
- **`STATUS.md`**: Updated to reflect 26 tools, added quality metrics, fleet standards checklist, cross-repo pipeline diagram, short/medium-term roadmap.

### Fixed
- `ctx: None = None` → `ctx: Context = None` in `plan_agentic` and `plan_transpile` (SOTA type hint compliance).
- Duplicate `## Examples` section in `plan_modify` docstring merged.
- `plan_beam_analysis` and `cad_sampling` now correctly annotated `READ_ONLY` (were missing annotations entirely).

### Changed
- `_READ_ONLY = {"readonly": True}` removed from all 5 tool files — replaced with proper `from fastmcp.tool.annotations import READ_ONLY, MUTATING`.
- Total MCP tools: 22 → 26 documented in STATUS.md.

### Added
- **Versailles palace preset** (Demo page): 200m x 150m palace with Hall of Mirrors, King's/Queen's wings, royal chapel, grand staircase, 10 state apartments, Grand Trianon, Orangerie, formal gardens with fountains.
- **Floorplan sources doc** (`docs/floorplan-sources.md`): free, paid, and historic floorplan sources with raster→DXF pipeline description.
- **SOTA LLM provider detection** (Settings page): probes Ollama/LM Studio/vLLL on mount, provider status indicators (green/red/spinner), switchable provider dropdown, model list fetched from detected provider, localStorage persistence.
- **Tool Playground** (`/playground`): API tester page with tool selector, JSON arg editor with templates per tool, depot file-name injector, raw response viewer with copy.
- **Elaborate floorplan presets**: Baroque church (45m nave, apse, transept, 12 columns, 6 chapels), mob compound (walls, towers, villa, pool), art museum (atrium + 4 gallery wings). Plus parametric fallback that parses dimensions/rooms from any text.
- **QCAD Pro panel** on Dashboard: live status, version, install path, quick links to Demo/Playground/Help.
- **Batch STL** on BatchPage: run `plan_extrude` across all depot DXF files, STL gallery with download links.
- **Live FreeCAD panel** on PipelinePage step 5: calls `plan_wall_data`, renders wall segment table, copy-button generates `bim_create_wall(...)` calls.
- **Full REST tool bridge**: All 28 MCP tools now exposed via `/api/v1/control/tool` (previously only 9). Added `plan_blocks`, `plan_blocks_download`, `qcad_status`, `plan_scripts_search`, `plan_scripts_download`, `plan_beam_analysis`, `plan_measure`, `plan_wall_data`, `plan_dimension`, `plan_text`, `plan_hatch`, `plan_block_insert`, `plan_array`, `plan_script`, `plan_render`, `plan_exec`.
- **QCAD Pro auto-start**: Backend launches QCAD Pro GUI on startup via `_ensure_qcad_running()`.
- **Dashboard hero section**: Welcome banner with QCAD Pro status dot, live ezdxf version.
- **Topbar redesign**: Page title, Pop Out and Companion Mode buttons, connection status.
- **Demo page fallback**: AI CAD Demo falls back to `plan_create` geometry when QCAD Pro is unavailable.
- **`[project.scripts]` entry point**: `qcad-mcp = qcad_mcp.server:main`

### Fixed
- **color-scheme:dark** in index.css — white scrollbars and light native form controls fixed.
- **PipelinePage indigo theme** → amber (was a different app colour).
- **FloatingChat cyan theme** → amber, inline SVGs → Lucide icons, "Go" → Send icon.
- **White SVG preview backgrounds** in PipelinePage and DemoPage.
- **Redundant backend status indicators** on Dashboard (removed duplicate dot).
- **Sidebar collapse animation** — text now fades with the width instead of popping.
- **useZoom** CSS fallback: `transform:scale()` → `document.documentElement.style.zoom`.
- **Dashboard QCAD Pro status** now correctly reads nested `qcad_pro.running` from API.
- **Dead imports** removed across 7 pages (8 unused Lucide icons).

## [0.3.0] - 2026-05-13

### Added
- **`plan_measure`**: precise distance/angle/area/perimeter measurement via QCAD Pro geometry engine.
- **`plan_text`**: add text annotations (RTextEntity) with height, alignment, rotation, bold/italic.
- **`plan_hatch`**: add hatch/fill patterns (ANSI31-38, AR-CONC, SOLID, EARTH, etc.) to closed polygon regions.
- **`plan_dimension`**: add aligned, radial, diametric, angular, rotated dimensions.
- **`plan_agentic`**: natural language CAD goal → ECMAScript code generation + execution. Template fallback when no AI sampling.

### Changed
- **Lint zeroed**: biome 141→0 (formatting, `any`→typed interfaces, a11y keyboard handlers, label associations, import ordering). tsc 32→0 (proper interfaces for all API responses).
- `plan_exec` uses headless autostart instead of non-functional `-exec` flag.
- `exec_in_live` returns raw `stdout` for custom marker extraction.

### Fixed
- `plan_measure` entity type detection: `instanceof` checks instead of string comparison.
- `plan_hatch` uses constructor-based `RHatchData()` — setter methods unavailable in QCAD 3.32.9.
- Total MCP tools: 11 → 17 → 20.

## [0.2.0] - 2026-05-12

### Added
- **QCAD Pro ECMAScript bridge** (`plan_script`): execute arbitrary ECMAScript against DXF documents via QCAD Pro headless mode.
- **High-fidelity rendering** (`plan_render`): SVG/PDF/BMP via QCAD Pro's native engine.
- **QCAD Pro status** (`qcad_status`): detect installation, running state, version.
- **Live instance control** (`plan_exec`): execute ECMAScript in temporary QCAD Pro session.
- **Service layer**: `src/qcad_mcp/services/qcad_pro.py`.
- `plan_export` now tries QCAD Pro first for SVG/PDF, falling back to ezdxf+matplotlib.
- REST endpoint `GET /api/v1/status`.

## [0.1.0] - 2026-05-12

### Added
- Initial release: FastMCP 3.2 server, Vite/React dashboard, 7 core MCP tools, depot CRUD, SSE log stream.
