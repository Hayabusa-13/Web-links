@echo off
setlocal
set "APP_DIR=%~dp0"
if "%APP_DIR:~-1%"=="\" set "APP_DIR=%APP_DIR:~0,-1%"

powershell -NoProfile -ExecutionPolicy Bypass -Command ^
  "$desktop = [Environment]::GetFolderPath('Desktop');" ^
  "$shortcutPath = Join-Path $desktop 'Web Links.lnk';" ^
  "$ws = New-Object -ComObject WScript.Shell;" ^
  "$sc = $ws.CreateShortcut($shortcutPath);" ^
  "$sc.TargetPath = '%APP_DIR%\index.html';" ^
  "$sc.WorkingDirectory = '%APP_DIR%';" ^
  "$sc.IconLocation = '%APP_DIR%\weblinks.ico,0';" ^
  "$sc.Description = 'Open Web Links Directory';" ^
  "$sc.Save();" ^
  "Write-Host ('Created Desktop shortcut: ' + $shortcutPath)"

echo.
echo Done! You can now open Web Links from the icon on your Desktop.
pause
