@echo off
chcp 65001 >nul
cd /d "%~dp0.."

if exist ".git\HEAD" (
  echo Репозиторий уже инициализирован ^(.git найден^).
  git status
  exit /b 0
)

where git >nul 2>&1
if errorlevel 1 (
  echo Установите Git: https://git-scm.com/download/win
  exit /b 1
)

git init -b main
git add .
git commit -m "Initial commit: Encar parser and catalog UI"
echo.
echo Дальше создайте пустой репозиторий на GitHub и выполните:
echo   git remote add origin https://github.com/ЛОГИН/РЕПО.git
echo   git push -u origin main
echo.
echo Подробности — в README.md, раздел «Публикация на GitHub».
