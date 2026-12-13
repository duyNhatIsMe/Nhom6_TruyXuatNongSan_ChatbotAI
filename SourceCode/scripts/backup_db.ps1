<#
.SYNOPSIS
    Script sao lưu CSDL hằng ngày (hỗ trợ cả SQLite và MySQL) cho Windows PowerShell.
    Dự án: Website truy xuất nguồn gốc nông sản bằng mã QR tích hợp chatbot AI
    Nhóm 6 (D4T) — QL29-W — HUTECH (Đáp ứng yêu cầu phi chức năng PF05)

.EXAMPLE
    # Chạy sao lưu thủ công theo cấu hình trong backend\.env:
    pwsh -File .\scripts\backup_db.ps1

    # Chạy sao lưu chỉ định thư mục lưu và giữ lại 30 ngày:
    pwsh -File .\scripts\backup_db.ps1 -BackupDir "D:\Backups\d4t" -RetentionDays 30

    # Tạo lịch tự động hằng ngày lúc 02:00 bằng Task Scheduler (chạy PowerShell quyền Admin):
    $action = New-ScheduledTaskAction -Execute "pwsh.exe" -Argument "-NoProfile -ExecutionPolicy Bypass -File `"$PWD\scripts\backup_db.ps1`""
    $trigger = New-ScheduledTaskTrigger -Daily -At 2:00AM
    Register-ScheduledTask -TaskName "D4T-NongSan-DailyBackup" -Action $action -Trigger $trigger -Description "Sao luu CSDL hang ngay du an truy xuat nong san D4T"
#>

[CmdletBinding()]
param(
    [string]$BackupDir = "",
    [int]$RetentionDays = 14,
    [ValidateSet("", "sqlite", "mysql")]
    [string]$DbClientOverride = ""
)

$ErrorActionPreference = "Stop"

$ScriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$ProjectRoot = Resolve-Path (Join-Path $ScriptDir "..")
$BackendDir = Join-Path $ProjectRoot "backend"
$EnvFile = Join-Path $BackendDir ".env"

# Nạp biến môi trường từ backend/.env
$envVars = @{}
if (Test-Path $EnvFile) {
    foreach ($line in Get-Content -Path $EnvFile -Encoding UTF8) {
        $trimmed = $line.Trim()
        if ($trimmed -eq "" -or $trimmed.StartsWith("#")) { continue }
        $idx = $trimmed.IndexOf("=")
        if ($idx -gt 0) {
            $key = $trimmed.Substring(0, $idx).Trim()
            $val = $trimmed.Substring($idx + 1).Trim().Trim('"').Trim("'")
            $envVars[$key] = $val
        }
    }
}

function Get-ConfigValue([string]$Key, [string]$DefaultVal) {
    $fromProcess = [Environment]::GetEnvironmentVariable($Key)
    if (-not [string]::IsNullOrWhiteSpace($fromProcess)) { return $fromProcess }
    if ($envVars.ContainsKey($Key) -and -not [string]::IsNullOrWhiteSpace($envVars[$Key])) { return $envVars[$Key] }
    return $DefaultVal
}

$DbClient = if ($DbClientOverride) { $DbClientOverride } else { Get-ConfigValue "DB_CLIENT" "sqlite" }
if ([string]::IsNullOrWhiteSpace($BackupDir)) {
    $BackupDir = Join-Path $ProjectRoot "backups"
}
if (-not (Test-Path $BackupDir)) {
    New-Item -ItemType Directory -Path $BackupDir -Force | Out-Null
}

$Timestamp = Get-Date -Format "yyyyMMdd_HHmmss"
Write-Host "[$(Get-Date -Format 'yyyy-MM-dd HH:mm:ss')] Bắt đầu sao lưu CSDL (chế độ: $DbClient)..." -ForegroundColor Cyan

if ($DbClient -eq "mysql") {
    $MySqlHost = Get-ConfigValue "MYSQL_HOST" "127.0.0.1"
    $MySqlPort = Get-ConfigValue "MYSQL_PORT" "3306"
    $MySqlUser = Get-ConfigValue "MYSQL_USER" "root"
    $MySqlPass = Get-ConfigValue "MYSQL_PASSWORD" ""
    $MySqlDb   = Get-ConfigValue "MYSQL_DATABASE" "nongsan_trace_d4t"

    $mysqldump = Get-Command mysqldump -ErrorAction SilentlyContinue
    if (-not $mysqldump) {
        throw "Không tìm thấy mysqldump trong PATH. Hãy cài MySQL Client hoặc thêm thư mục bin của MySQL vào PATH."
    }

    $sqlFile = Join-Path $BackupDir "mysql_${MySqlDb}_${Timestamp}.sql"
    $zipFile = "${sqlFile}.zip"

    $env:MYSQL_PWD = $MySqlPass
    try {
        & $mysqldump.Source "--host=$MySqlHost" "--port=$MySqlPort" "--user=$MySqlUser" `
            "--single-transaction" "--routines" "--triggers" "--default-character-set=utf8mb4" `
            $MySqlDb | Out-File -FilePath $sqlFile -Encoding UTF8
    } finally {
        Remove-Item Env:\MYSQL_PWD -ErrorAction SilentlyContinue
    }

    Compress-Archive -Path $sqlFile -DestinationPath $zipFile -CompressionLevel Optimal -Force
    Remove-Item -Path $sqlFile -Force

    $sizeKB = [Math]::Round((Get-Item $zipFile).Length / 1KB, 2)
    Write-Host "Đã tạo bản sao lưu MySQL: $zipFile ($sizeKB KB)" -ForegroundColor Green
}
else {
    $RawSqlitePath = Get-ConfigValue "SQLITE_PATH" "../database/nongsan_trace.sqlite"
    if ([System.IO.Path]::IsPathRooted($RawSqlitePath)) {
        $DbFile = $RawSqlitePath
    } else {
        $DbFile = [System.IO.Path]::GetFullPath((Join-Path $BackendDir $RawSqlitePath))
    }

    if (-not (Test-Path $DbFile)) {
        throw "Không tìm thấy tệp CSDL SQLite tại: $DbFile. Hãy chạy 'npm run seed' trong thư mục backend trước."
    }

    $tempCopy = Join-Path $BackupDir "sqlite_nongsan_${Timestamp}.sqlite"
    $zipFile  = "${tempCopy}.zip"

    # Ưu tiên sao lưu nhất quán giao dịch (an toàn với chế độ WAL của node:sqlite) bằng VACUUM INTO
    $vacuumOk = $false
    if (Get-Command node -ErrorAction SilentlyContinue) {
        $jsCode = "const { DatabaseSync } = require('node:sqlite'); const db = new DatabaseSync(process.argv[1]); db.exec('VACUUM INTO ' + JSON.stringify(process.argv[2])); db.close();"
        try {
            & node -e $jsCode $DbFile $tempCopy 2>$null
            if ($LASTEXITCODE -eq 0 -and (Test-Path $tempCopy)) { $vacuumOk = $true }
        } catch {
            $vacuumOk = $false
        }
    }
    if (-not $vacuumOk) {
        Copy-Item -Path $DbFile -Destination $tempCopy -Force
    }

    Compress-Archive -Path $tempCopy -DestinationPath $zipFile -CompressionLevel Optimal -Force
    Remove-Item -Path $tempCopy -Force

    $sizeKB = [Math]::Round((Get-Item $zipFile).Length / 1KB, 2)
    Write-Host "Đã tạo bản sao lưu SQLite: $zipFile ($sizeKB KB)" -ForegroundColor Green
}

# Dọn dẹp các bản sao lưu cũ hơn RetentionDays ngày
$cutoff = (Get-Date).AddDays(-$RetentionDays)
$oldBackups = Get-ChildItem -Path $BackupDir -File | Where-Object {
    ($_.Name -like "sqlite_*.zip" -or $_.Name -like "mysql_*.zip") -and $_.LastWriteTime -lt $cutoff
}
$deletedCount = 0
foreach ($f in $oldBackups) {
    Remove-Item -Path $f.FullName -Force
    $deletedCount++
}

Write-Host "Đã dọn $deletedCount bản sao lưu cũ hơn $RetentionDays ngày." -ForegroundColor Gray
Write-Host "[$(Get-Date -Format 'yyyy-MM-dd HH:mm:ss')] Hoàn tất sao lưu thành công!" -ForegroundColor Green
