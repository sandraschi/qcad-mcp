; Installer hooks for qcad-mcp (Tauri NSIS).
; Stops the app and its backend before install/uninstall: a running backend locks resources\*.exe.
; mcp-clients.nsh ("Register in AI tools") is not included: without the patched Tauri template its
; consent page never shows, and a silent install would edit AI client configs unasked.
!macro KillFleetSidecars
  DetailPrint "Stopping QCAD MCP processes..."
  ExecWait 'taskkill /F /IM qcad-mcp-backend.exe /T' $0
  ExecWait 'taskkill /F /IM qcad-mcp-native.exe /T' $0
  !if "${INSTALLMODE}" == "currentUser"
    nsis_tauri_utils::KillProcessCurrentUser "qcad-mcp-backend.exe"
    Pop $0
    nsis_tauri_utils::KillProcessCurrentUser "qcad-mcp-native.exe"
    Pop $0
  !else
    nsis_tauri_utils::KillProcess "qcad-mcp-backend.exe"
    Pop $0
    nsis_tauri_utils::KillProcess "qcad-mcp-native.exe"
    Pop $0
  !endif
  Sleep 2000
!macroend

!macro NSIS_HOOK_PREINSTALL
  !insertmacro KillFleetSidecars
!macroend

!macro NSIS_HOOK_PREUNINSTALL
  !insertmacro KillFleetSidecars
!macroend
