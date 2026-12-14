@echo off
setlocal
cd /d "%~dp0"
if exist "E:\nodejs\npm.cmd" set "PATH=E:\nodejs;%PATH%"
where npm.cmd >nul 2>&1 || goto missing
if not exist "backend\node_modules\express\package.json" (
  call npm.cmd --prefix backend ci --no-fund --no-audit
  if errorlevel 1 goto failed
)
if not exist "frontend\node_modules\.bin\vite.cmd" (
  call npm.cmd --prefix frontend ci --no-fund --no-audit
  if errorlevel 1 goto failed
)
if /i "%~1"=="check" (
  node -v
  call npm.cmd -v
  exit /b
)
call npm.cmd --prefix frontend run build
if errorlevel 1 goto failed
netstat -ano | findstr /R /C:":5174 .*LISTENING" >nul || start "D4T Demo" /D "%~dp0backend" cmd.exe /k "node src/demo.js"
node scripts\check-home.cjs 5174
if errorlevel 1 goto failed
start "" "http://127.0.0.1:5174/"
exit /b 0
:missing
echo Khong tim thay npm.cmd. Kiem tra Node.js va PATH.
:failed
pause
exit /b 1
