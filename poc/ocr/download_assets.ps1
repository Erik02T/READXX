# One-time download of tessdata + font for PoC 0.2 (not committed).
$ErrorActionPreference = "Stop"
Set-Location $PSScriptRoot
New-Item -ItemType Directory -Force -Path models, fixtures | Out-Null

Write-Host "Downloading jpn.traineddata..."
curl.exe -L --fail -o "models\jpn.traineddata" "https://github.com/tesseract-ocr/tessdata_fast/raw/main/jpn.traineddata"
Write-Host "Downloading jpn_vert.traineddata..."
curl.exe -L --fail -o "models\jpn_vert.traineddata" "https://github.com/tesseract-ocr/tessdata_fast/raw/main/jpn_vert.traineddata"
Write-Host "Downloading Noto Sans CJK JP..."
curl.exe -L --fail -o "fixtures\NotoSansJP-Regular.otf" "https://github.com/googlefonts/noto-cjk/raw/main/Sans/OTF/Japanese/NotoSansCJKjp-Regular.otf"
Write-Host "Done."
Get-ChildItem models, fixtures | Format-Table Name, Length
