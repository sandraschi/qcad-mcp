import sys, os
site_pkgs = os.path.abspath('.venv/Lib/site-packages')
if site_pkgs not in sys.path:
    sys.path.insert(0, site_pkgs)
# -*- mode: python ; coding: utf-8 -*-
from PyInstaller.utils.hooks import copy_metadata

datas = [("src/qcad_mcp", "qcad_mcp")]
for pkg in ("fastmcp", "fastapi", "uvicorn", "pydantic", "starlette", "httpx", "ezdxf"):
    datas += copy_metadata(pkg)

a = Analysis(
    ["run_server.py"],
    pathex=["src"],
    binaries=[],

    datas=datas,
    hiddenimports=[
        "_datetime",
        "uvicorn.logging",
        "uvicorn.loops",
        "uvicorn.loops.asyncio",
        "uvicorn.protocols",
        "uvicorn.protocols.http",
        "uvicorn.protocols.http.httptools_impl",
        "uvicorn.protocols.http.h11_impl",
        "uvicorn.lifespan",
        "uvicorn.lifespan.on",
        "opentelemetry.context",
        "opentelemetry.context.contextvars_context",
        "opentelemetry.trace",
        "opentelemetry.trace.propagation",
        "qcad_mcp.tools",
        "qcad_mcp.services.qcad_pro",
        "_strptime",
        # matplotlib picks the backend by file format at runtime, so PyInstaller does not see these.
        "matplotlib.backends.backend_agg",
        "matplotlib.backends.backend_pdf",
        "matplotlib.backends.backend_svg",
    ],
    hookspath=[],
    hooksconfig={},
    runtime_hooks=[],
    excludes=[],
    noarchive=True,
    optimize=0,
)

# Strip .dist-info but preserve metadata for packages that need it at runtime
_keep_dist = ['fastmcp-', 'mcp-', 'prefab_ui-', 'opentelemetry-', 'opentelemetry_api-', 'opentelemetry_api', 'email_validator-', 'pydantic-', 'fastapi-', 'starlette-', 'uvicorn-', 'httpx-', 'ezdxf-']
_saved = [e for e in a.datas if isinstance(e, tuple) and any(k in str(e[0]) for k in _keep_dist) and '.dist-info' in str(e[0])]
for _list in [a.datas, a.binaries, a.zipfiles, a.scripts]:
    _list[:] = [e for e in _list if not (isinstance(e, tuple) and '.dist-info' in str(e[0]))]
a.datas.extend(_saved)

# Match the top-level package, not any substring: 'scipy' also hit numpy's own libscipy_openblas64_*.dll,
# and matplotlib is a real dependency (SVG, PDF and PNG export).
SKIP = {'torch', 'playwright', 'bitsandbytes', 'llvmlite', 'pyarrow', 'pymupdf', 'grpc', 'numba', 'cython', 'google', 'azure', 'boto3', 'botocore', 'pandas', 'scipy', 'sklearn', 'onnxruntime'}
a.binaries = [b for b in a.binaries if b[0].replace('\\', '/').split('/')[0].lower() not in SKIP]

pyz = PYZ(a.pure)

exe = EXE(
    pyz,
    a.scripts,
    a.binaries,
    a.datas,
    [],
    name="qcad-mcp-backend",
    debug=False,
    bootloader_ignore_signals=False,
    strip=False,
    upx=False,
    upx_exclude=[],
    runtime_tmpdir=None,
    console=True,
    disable_windowed_traceback=False,
    argv_emulation=False,
    target_arch=None,
    codesign_identity=None,
    entitlements_file=None,
)


