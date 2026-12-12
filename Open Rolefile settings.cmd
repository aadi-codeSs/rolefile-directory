@echo off
setlocal
if not exist "%~dp0.env.local" (
  if not exist "%~dp0.env.example" (
    echo Extract the whole Rolefile folder before opening settings.
    pause
    exit /b 1
  )
  copy /-Y "%~dp0.env.example" "%~dp0.env.local" >nul || exit /b 1
)
"%SystemRoot%\System32\notepad.exe" "%~dp0.env.local"
endlocal
