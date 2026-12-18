@echo off
cd /d "%~dp0"
if not exist "dist\index.html" (
  echo The built application is missing. Run npm ci and npm run build.
  pause
  exit /b 1
)
where node >nul 2>&1
if %errorlevel%==0 (
  node scripts\serve.mjs --open
  goto done
)
where py >nul 2>&1
if %errorlevel%==0 (
  py -3 scripts\serve.py --open
  goto done
)
where python >nul 2>&1
if %errorlevel%==0 (
  python scripts\serve.py --open
  goto done
)
echo Install Node.js or Python 3, then launch again.
:done
pause
