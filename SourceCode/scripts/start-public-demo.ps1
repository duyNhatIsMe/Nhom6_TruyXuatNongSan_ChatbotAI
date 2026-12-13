<#
.SYNOPSIS
  Khởi chạy nhanh D4T AgriTrace kèm HTTPS Tunnel công khai miễn phí (Cloudflare Quick Tunnel).
  Dùng khi đổi Wi-Fi, demo tại trường hoặc quét mã QR bằng điện thoại 4G bất kỳ.
#>

$ErrorActionPreference = 'Stop'
$ProjectRoot = Split-Path -Parent $PSScriptRoot
$BackendDir = Join-Path $ProjectRoot 'backend'
$FrontendDir = Join-Path $ProjectRoot 'frontend'
$EnvFile = Join-Path $BackendDir '.env'
$CloudflaredExe = Join-Path $env:LOCALAPPDATA 'cloudflared\cloudflared.exe'
$TunnelLog = Join-Path $env:TEMP 'd4t-cloudflared.log'

if (-not (Test-Path $CloudflaredExe)) {
  Write-Host 'Đang tải cloudflared miễn phí (chỉ tải 1 lần đầu)...' -ForegroundColor Cyan
  New-Item -ItemType Directory -Force -Path (Split-Path -Parent $CloudflaredExe) | Out-Null
  Invoke-WebRequest -Uri 'https://github.com/cloudflare/cloudflared/releases/latest/download/cloudflared-windows-amd64.exe' -OutFile $CloudflaredExe -UseBasicParsing
}

if (Test-Path $TunnelLog) { Remove-Item $TunnelLog -Force }

Write-Host '1/3 Đang mở đường hầm HTTPS công khai (Cloudflare Quick Tunnel)...' -ForegroundColor Cyan
$tunnelProc = Start-Process -FilePath $CloudflaredExe `
  -ArgumentList 'tunnel', '--url', 'http://127.0.0.1:5173', '--logfile', $TunnelLog `
  -PassThru -WindowStyle Hidden

$publicUrl = $null
for ($i = 0; $i -lt 30; $i++) {
  Start-Sleep -Seconds 1
  if (Test-Path $TunnelLog) {
    $content = Get-Content $TunnelLog -Raw -ErrorAction SilentlyContinue
    if ($content -match '(https://[a-z0-9-]+\.trycloudflare\.com)') {
      $publicUrl = $Matches[1]
      break
    }
  }
}

if (-not $publicUrl) {
  Write-Host 'Không lấy được link HTTPS từ Cloudflare Tunnel. Kiểm tra kết nối Internet và thử lại.' -ForegroundColor Red
  if ($tunnelProc -and -not $tunnelProc.HasExited) { Stop-Process -Id $tunnelProc.Id -Force }
  exit 1
}

Write-Host "   -> Link HTTPS công khai: $publicUrl" -ForegroundColor Green

# Cập nhật PUBLIC_BASE_URL và CORS_ORIGINS trong backend/.env
if (Test-Path $EnvFile) {
  $envText = Get-Content $EnvFile -Raw
  $envText = [regex]::Replace($envText, '(?m)^PUBLIC_BASE_URL=.*$', "PUBLIC_BASE_URL=$publicUrl")
  $corsLine = "CORS_ORIGINS=http://localhost:5173,http://127.0.0.1:5173,http://localhost:4173,$publicUrl"
  $envText = [regex]::Replace($envText, '(?m)^CORS_ORIGINS=.*$', $corsLine)
  Set-Content -Path $EnvFile -Value $envText -NoNewline
}

Write-Host '2/3 Đang khởi động Backend (port 4000)...' -ForegroundColor Cyan
$backendProc = Start-Process -FilePath 'cmd.exe' -ArgumentList '/c', 'npm start' -WorkingDirectory $BackendDir -PassThru -WindowStyle Minimized

Write-Host '3/3 Đang khởi động Frontend (port 5173)...' -ForegroundColor Cyan
$frontendProc = Start-Process -FilePath 'cmd.exe' -ArgumentList '/c', 'npm run dev -- --port 5173' -WorkingDirectory $FrontendDir -PassThru -WindowStyle Minimized

Write-Host ''
Write-Host '====================================================================' -ForegroundColor Green
Write-Host '  D4T AGRITRACE ĐANG CHẠY CÔNG KHAI (QUÉT QR ĐƯỢC BẰNG 4G & MỌI WIFI)' -ForegroundColor Green
Write-Host "  Website công khai : $publicUrl" -ForegroundColor Yellow
Write-Host "  Trang truy xuất   : $publicUrl/trace/D4T-XHL-8F3K9M2P" -ForegroundColor Yellow
Write-Host '  Local máy tính    : http://localhost:5173' -ForegroundColor White
Write-Host '  Swagger API       : http://localhost:4000/api-docs' -ForegroundColor White
Write-Host '====================================================================' -ForegroundColor Green
Write-Host 'Nhấn phím bất kỳ trong cửa sổ này để dừng toàn bộ dịch vụ...' -ForegroundColor Gray
$null = $Host.UI.RawUI.ReadKey('NoEcho,IncludeKeyDown')

foreach ($p in @($tunnelProc, $backendProc, $frontendProc)) {
  if ($p -and -not $p.HasExited) {
    Stop-Process -Id $p.Id -Force -ErrorAction SilentlyContinue
  }
}
Write-Host 'Đã dừng toàn bộ dịch vụ.' -ForegroundColor Yellow
