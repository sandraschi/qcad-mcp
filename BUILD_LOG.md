# Build Log

## Build Failure - 2026-08-26 15:10:44

### Smoke FAILED
Port: 10966
timeout: port 10966 never opened after 30s


## 0.5.1 - 2026-12-22

First installer since 0.4.0 (0.5.0 shipped only the bundle).

- **Backend did not start:** the spec's skip list matched substrings, so 'scipy' removed numpy's
  `libscipy_openblas64_*.dll`. Now it compares the top-level package (TAURI_PRODUCTION_PITFALLS 16 #16).
- **SVG, PDF and PNG export failed in the packaged backend:** matplotlib was on the skip list, and its backends are
  loaded by name at run time. They are hidden imports now. Checked in the frozen exe without QCAD Pro: `to_svg`,
  `export` (svg, pdf, png), `drawings`, `obj`, `stack`, `extrude`, `analyse`.
- **The old smoke test proved nothing:** it only saw the process alive after 5 seconds. The build now needs HTTP 200
  with tools on a free port and an MCP handshake over stdio.
- **The server opens the QCAD GUI at startup** when QCAD is installed, also during `just mcpb-pack`. The installer
  build sets `QCAD_TAURI=1` to avoid it.
- Bundle: `STDIO OK`, 12 tools, from a clean unpack.
- **First smoke run passed 12/12, but its screenshots showed two bugs:** the dashboard kept its empty first answer
  because it loads before the backend is up, and Settings reported "Not found" for a running Ollama (HTTP 403 for the
  origin `http://tauri.localhost`). Both fixed, then rebuilt and tested again.
