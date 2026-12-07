<#
.SYNOPSIS
  Logoyu index.html'e yazar. test/brand.html'i gorunmez Edge'de calistirir (tools/testpage.ps1), sonuctaki uretilmis
  ust cubuk SVG'sini ve sekme simgesini web/index.html'deki yerlerine koyar, sonra testleri yeniden calistirir.
  Node/Python gerektirmez.

.DESCRIPTION
  Logonun kaynagi web/js/brand-logo.js'tir. index.html onun ciktisini duragan tasir (logo ilk boyamada, JS'siz
  gorunsun diye). Uretec degisince bu betik calistirilir; test/brand.html eslesmeyi denetler.

.EXAMPLE
  powershell -NoProfile -ExecutionPolicy Bypass -File tools/brand.ps1
  # Cikis kodu: 0 = index.html guncel ve testler gecti, 1 = basarisiz test ya da hata
#>
param(
    [string]$Root = (Join-Path $PSScriptRoot '..')
)

$ErrorActionPreference = 'Stop'
$Root = (Resolve-Path $Root).Path
$index = Join-Path $Root 'web\index.html'
$testpage = Join-Path $PSScriptRoot 'testpage.ps1'
$tmp = Join-Path $env:TEMP ('ikra-brand-' + [guid]::NewGuid().ToString('N') + '.json')

# Kalibin metinde tam bir kez gectigini denetler ve o yeri degerle degistirir (degerdeki $ isaretleri yorumlanmaz)
function Set-Once([string]$Text, [string]$Pattern, [string]$Value, [string]$Name) {
    $found = [regex]::Matches($Text, $Pattern)
    if ($found.Count -ne 1) { throw ("{0}: index.html'de {1} kez bulundu (1 bekleniyordu)." -f $Name, $found.Count) }
    $m = $found[0]
    return $Text.Substring(0, $m.Index) + $Value + $Text.Substring($m.Index + $m.Length)
}

try {
    # Eslesme testi henuz kalabilir (cikis kodu 1); sonuc yoksa (2) durulur
    & powershell -NoProfile -ExecutionPolicy Bypass -File $testpage -Page 'test/brand.html' -Root $Root -OutFile $tmp | Out-Host
    if ($LASTEXITCODE -ge 2 -or -not (Test-Path $tmp)) { throw 'test/brand.html sonuc vermedi.' }
    $res = [System.IO.File]::ReadAllText($tmp, [System.Text.Encoding]::UTF8) | ConvertFrom-Json
    if (-not $res.emit -or -not $res.emit.header -or -not $res.emit.favicon) { throw 'Sonucta uretilmis logo yok (emit).' }

    $text = [System.IO.File]::ReadAllText($index, [System.Text.Encoding]::UTF8)
    $new = Set-Once $text '<svg class="brand-mark"[\s\S]*?</svg>' $res.emit.header 'Ust cubuk logosu'
    $new = Set-Once $new '<link rel="icon" href="[^"]*">' ('<link rel="icon" href="' + $res.emit.favicon + '">') 'Sekme simgesi'
    if ($new -ceq $text) {
        Write-Output 'index.html zaten guncel.'
    } else {
        [System.IO.File]::WriteAllText($index, $new, (New-Object System.Text.UTF8Encoding $false))
        Write-Output 'index.html guncellendi.'
    }

    & powershell -NoProfile -ExecutionPolicy Bypass -File $testpage -Page 'test/brand.html' -Root $Root | Out-Host
    exit $LASTEXITCODE
}
finally {
    Remove-Item $tmp -ErrorAction SilentlyContinue
}
