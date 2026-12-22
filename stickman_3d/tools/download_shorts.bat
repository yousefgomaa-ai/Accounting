@echo off
chcp 65001 >nul
setlocal
REM ===== Download all Shorts of a channel (360p, small) for personal study =====
REM Usage: double-click, or: download_shorts.bat https://www.youtube.com/@simplyanimatedvisuals/shorts
set "URL=%~1"
if "%URL%"=="" set "URL=https://www.youtube.com/@simplyanimatedvisuals/shorts"
cd /d "%~dp0"
if not exist yt-dlp.exe (
  echo Downloading yt-dlp.exe ...
  powershell -NoProfile -Command "Invoke-WebRequest https://github.com/yt-dlp/yt-dlp/releases/latest/download/yt-dlp.exe -OutFile yt-dlp.exe"
)
if not exist shorts mkdir shorts
REM cookies-from-browser avoids YouTube's "confirm you're not a bot" block. Change chrome to edge/firefox if needed.
yt-dlp.exe --cookies-from-browser chrome -f "bv*[height<=360][ext=mp4]/b[height<=360]/worst" --merge-output-format mp4 --download-archive shorts\done.txt --write-info-json --sleep-interval 2 -o "shorts\%%(upload_date)s_%%(id)s_%%(title).60B.%%(ext)s" "%URL%"
echo.
echo Making ZIP ...
powershell -NoProfile -Command "Compress-Archive -Path shorts\*.mp4,shorts\*.info.json -DestinationPath shorts_pack.zip -Force"
echo.
echo DONE. File: %~dp0shorts_pack.zip
echo Upload it to the repo: github.com/yousefgomaa-ai/accounting  ->  Add file -> Upload files  (limit 25 MB per file: if bigger, split by running the script again with a date filter)
echo Or, if git is installed:  git add stickman_3d/tools/shorts_pack.zip ^&^& git commit -m shorts ^&^& git push
pause
