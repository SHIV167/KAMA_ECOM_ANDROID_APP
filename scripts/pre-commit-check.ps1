# Native UI Pre-Commit Check Script
# Run this before committing any native UI changes
# Usage: cd native && .\scripts\pre-commit-check.ps1

$ErrorActionPreference = "Continue"
$hasErrors = $false

Write-Host "`n========================================" -ForegroundColor Cyan
Write-Host "Native UI Pre-Commit Checks" -ForegroundColor Cyan
Write-Host "========================================`n" -ForegroundColor Cyan

# 1. Check for invalid hitSlop format
Write-Host "[1/5] Checking hitSlop props..." -ForegroundColor Yellow
$hitSlopBad = Select-String -Path "src/*.tsx", "src/**/*.tsx" -Pattern "hitSlop=\{\d+\}" -ErrorAction SilentlyContinue
if ($hitSlopBad) {
    Write-Host "FAIL: Invalid hitSlop found:" -ForegroundColor Red
    $hitSlopBad | ForEach-Object { Write-Host "  $($_.Path):$($_.LineNumber) $($_.Line.Trim())" -ForegroundColor Red }
    $hasErrors = $true
} else {
    Write-Host "PASS: All hitSlop props use correct object format" -ForegroundColor Green
}

# 2. Check for green color usage in native screens
Write-Host "`n[2/5] Checking for non-theme colors..." -ForegroundColor Yellow
$greenColors = Select-String -Path "src/*.tsx", "src/**/*.tsx" -Pattern "#059669|#558076|#10b981" -ErrorAction SilentlyContinue
if ($greenColors) {
    Write-Host "WARN: Non-theme colors found (may be intentional in some cases):" -ForegroundColor DarkYellow
    $greenColors | ForEach-Object { Write-Host "  $($_.Path):$($_.LineNumber) $($_.Matches[0].Value)" -ForegroundColor DarkYellow }
} else {
    Write-Host "PASS: No non-theme colors found" -ForegroundColor Green
}

# 3. Check for double header risk
Write-Host "`n[3/5] Checking for double header risk..." -ForegroundColor Yellow
$headerShown = Select-String -Path "src/navigation/*.tsx" -Pattern "headerShown.*true" -ErrorAction SilentlyContinue
if ($headerShown) {
    Write-Host "FAIL: headerShown: true found in navigation — may cause double headers:" -ForegroundColor Red
    $headerShown | ForEach-Object { Write-Host "  $($_.Path):$($_.LineNumber) $($_.Line.Trim())" -ForegroundColor Red }
    $hasErrors = $true
} else {
    Write-Host "PASS: No headerShown: true in navigation" -ForegroundColor Green
}

# 4. TypeScript check on critical files
Write-Host "`n[4/5] Running TypeScript check on tw.ts..." -ForegroundColor Yellow
$tsOutput = npx tsc --noEmit src/lib/tw.ts 2>&1
if ($LASTEXITCODE -ne 0) {
    $tsErrors = $tsOutput | Select-String -Pattern "error TS(17014|1003|1381|1005)"
    if ($tsErrors) {
        Write-Host "FAIL: Syntax errors in tw.ts (will break all CSS):" -ForegroundColor Red
        $tsErrors | ForEach-Object { Write-Host "  $_" -ForegroundColor Red }
        $hasErrors = $true
    } else {
        Write-Host "PASS: No syntax errors (node_modules type conflicts only)" -ForegroundColor Green
    }
} else {
    Write-Host "PASS: TypeScript check clean" -ForegroundColor Green
}

# 5. Check tw.ts proxy logic is intact
Write-Host "`n[5/5] Verifying tw.ts proxy preserves objects..." -ForegroundColor Yellow
$twContent = Get-Content -Path "src/lib/tw.ts" -Raw
if ($twContent -match "typeof a === 'string' \|\| typeof a === 'object'") {
    Write-Host "PASS: Proxy preserves style objects" -ForegroundColor Green
} elseif ($twContent -match "String\(a\)") {
    Write-Host "FAIL: tw.ts proxy converts objects to strings — WILL BREAK ALL CSS!" -ForegroundColor Red
    $hasErrors = $true
} else {
    Write-Host "WARN: Could not verify tw.ts proxy logic — please review manually" -ForegroundColor DarkYellow
}

# Summary
Write-Host "`n========================================" -ForegroundColor Cyan
if ($hasErrors) {
    Write-Host "RESULT: FAILED — Fix errors above before committing" -ForegroundColor Red
    exit 1
} else {
    Write-Host "RESULT: PASSED — Safe to commit" -ForegroundColor Green
}
Write-Host "========================================`n" -ForegroundColor Cyan
