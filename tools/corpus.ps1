<#
.SYNOPSIS
  Korpus kosusu (V2.11, spec 2026-12-05-ip-port-usage 4.9): her ornek kart x surec x IP x senaryo hucresi icin
  selftest.ps1'i (-Build 0 -Instant 1) calistirir ve sonucu docs/KORPUS.md tablosuna yazar. Varsayilan IP65 FDM hucresi
  ayrica kati modelle (-Build 1) kosar. Ham JSON'lar -OutDir'e yazilir (git disi). Node/Python gerektirmez.

  Matris: surec fdm/petg ve cnc/al6061; IP65 ve IP67; senaryo default (port basina varsayilan kullanim), service, access,
  cable (cfg'de usageAll: arayuz turu adli ya da aileli butun portlara ayni kullanim; ic ara baglantilar haric). Hucre basina sayilar Aninda tasarimdan sonraki on
  incelemedir (instant.after); kalanlar instant.remaining, kararlar instant.decisions[].moves[].key.

.EXAMPLE
  powershell -NoProfile -ExecutionPolicy Bypass -File tools/corpus.ps1 -Boards ornek-kart
  powershell -NoProfile -ExecutionPolicy Bypass -File tools/corpus.ps1 -Parallel 4
  # Yalniz bazi hucreleri yeniden kosmak icin (rapor yine butun hucrelerin JSON'undan yazilir):
  powershell -NoProfile -ExecutionPolicy Bypass -File tools/corpus.ps1 -Only 'esp32-devkitc__cnc-al6061__IP67__access'
#>
param(
    [string]$Boards = '',
    [int]$Build = 1,
    [string]$OutMd = '',
    [string]$OutDir = '',
    [int]$Parallel = 3,
    [int]$TimeoutSec = 200,
    # Virgulle ayrilmis hucre adlari: yalniz bunlar kosar, digerlerinin JSON'u -OutDir'de varsa rapora alinir
    [string]$Only = '',
    # 1: hic kosmadan -OutDir'deki JSON'lardan rapor yaz
    [int]$ReportOnly = 0
)

$ErrorActionPreference = 'Stop'
$Root = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
if (-not $OutMd) { $OutMd = Join-Path $Root 'docs\KORPUS.md' }
if (-not $OutDir) { $OutDir = Join-Path $env:TEMP 'ikra-korpus' }
New-Item -ItemType Directory -Force $OutDir | Out-Null
# Betik ASCII kalir; Turkce metin \u kacislariyla yazilir (Windows PowerShell 5.1 BOM'suz dosyayi ANSI okur)
function U([string]$s) { [regex]::Unescape($s) }

$boardList = if ($Boards) { $Boards.Split(',') | ForEach-Object { $_.Trim() } | Where-Object { $_ } }
else { Get-ChildItem (Join-Path $Root 'web\samples') -Filter *.step | Sort-Object Name | ForEach-Object { $_.BaseName } }
$procs = @(
    [pscustomobject]@{ id = 'fdm/petg'; process = 'fdm'; material = 'petg' },
    [pscustomobject]@{ id = 'cnc/al6061'; process = 'cnc'; material = 'al6061' }
)
$ips = @('IP65', 'IP67')
$scens = @('default', 'service', 'access', 'cable')

$cells = New-Object System.Collections.ArrayList
foreach ($b in $boardList) {
    foreach ($p in $procs) {
        foreach ($ip in $ips) {
            foreach ($s in $scens) {
                $cfg = [ordered]@{ process = $p.process; material = $p.material; sealing = $ip }
                if ($s -ne 'default') { $cfg.usageAll = $s }
                $name = '{0}__{1}-{2}__{3}__{4}' -f $b, $p.process, $p.material, $ip, $s
                [void]$cells.Add([pscustomobject]@{ board = $b; proc = $p.id; ip = $ip; scen = $s; cfg = $cfg; name = $name; build = 0 })
            }
        }
    }
    if ($Build) {
        $cfg = [ordered]@{ process = 'fdm'; material = 'petg'; sealing = 'IP65' }
        [void]$cells.Add([pscustomobject]@{ board = $b; proc = 'fdm/petg'; ip = 'IP65'; scen = 'default'; cfg = $cfg; name = "$b`__build"; build = 1 })
    }
}

# --- Kosu: en cok -Parallel selftest ayni anda (her biri kendi portu, kendi Edge profili) ---
$selftest = Join-Path $PSScriptRoot 'selftest.ps1'
$onlySet = @{}
if ($Only) { $Only.Split(',') | ForEach-Object { $onlySet[$_.Trim()] = $true } }
$todo = @($cells | Where-Object { -not $ReportOnly -and (-not $Only -or $onlySet.ContainsKey($_.name)) })
$queue = New-Object System.Collections.Queue
$todo | ForEach-Object { $queue.Enqueue($_) }
$running = @()
$port = 8200
$t0 = Get-Date
$doneN = 0
$retried = @{}
while ($queue.Count -gt 0 -or $running.Count -gt 0) {
    while ($queue.Count -gt 0 -and $running.Count -lt $Parallel) {
        $c = $queue.Dequeue()
        $cfgPath = Join-Path $OutDir "$($c.name).cfg.json"
        [System.IO.File]::WriteAllText($cfgPath, ($c.cfg | ConvertTo-Json -Compress), (New-Object System.Text.UTF8Encoding $false))
        $outPath = Join-Path $OutDir "$($c.name).json"
        $logPath = Join-Path $OutDir "$($c.name).log"
        $errPath = Join-Path $OutDir "$($c.name).err"
        if (Test-Path $outPath) { Remove-Item $outPath -Force }
        $port++
        if ($port -gt 8890) { $port = 8201 }
        $argList = @('-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', "`"$selftest`"", '-Sample', $c.board, '-Build', "$($c.build)", '-Instant', '1',
            '-CfgFile', "`"$cfgPath`"", '-OutFile', "`"$outPath`"", '-Port', "$port", '-TimeoutSec', "$TimeoutSec")
        $pr = Start-Process powershell -ArgumentList $argList -PassThru -WindowStyle Hidden -RedirectStandardOutput $logPath -RedirectStandardError $errPath
        $running += [pscustomobject]@{ cell = $c; proc = $pr }
    }
    Start-Sleep -Milliseconds 500
    $still = @()
    foreach ($r in $running) {
        if ($r.proc.HasExited) {
            $ok = Test-Path (Join-Path $OutDir "$($r.cell.name).json")
            # Sonucsuz hucre (sunucu portu acilmadi, tarayici erken kapandi) bir kez yeniden kosar; nedeni .err dosyasindadir
            if (-not $ok -and -not $retried.ContainsKey($r.cell.name)) {
                $retried[$r.cell.name] = $true
                $queue.Enqueue($r.cell)
                Write-Output ('[yeniden] {0}' -f $r.cell.name)
                continue
            }
            $doneN++
            Write-Output ('[{0}/{1}] {2} {3} ({4:n0} s)' -f $doneN, $todo.Count, $r.cell.name, $(if ($ok) { 'tamam' } else { 'SONUC YOK' }), ((Get-Date) - $t0).TotalSeconds)
        }
        else { $still += $r }
    }
    $running = $still
}

# --- Rapor ---
Add-Type -AssemblyName System.Web.Extensions
$ser = New-Object System.Web.Script.Serialization.JavaScriptSerializer
$ser.MaxJsonLength = [int]::MaxValue
$ser.RecursionLimit = 1000
function Read-Cell($c) {
    $p = Join-Path $OutDir "$($c.name).json"
    if (-not (Test-Path $p)) { return $null }
    try { return $ser.DeserializeObject([System.IO.File]::ReadAllText($p, [System.Text.Encoding]::UTF8)) } catch { return $null }
}
function Get-Key($o, [string[]]$path) {
    $cur = $o
    foreach ($k in $path) {
        if ($null -eq $cur) { return $null }
        if ($cur -is [System.Collections.IDictionary]) { if ($cur.ContainsKey($k)) { $cur = $cur[$k] } else { return $null } }
        else { return $null }
    }
    return $cur
}
function Esc([string]$s) { if ($null -eq $s) { return '' } return ($s -replace '\|', '\|' -replace '[\r\n]+', ' ') }

$rows = New-Object System.Collections.ArrayList
$builds = New-Object System.Collections.ArrayList
foreach ($c in $cells) {
    $j = Read-Cell $c
    if ($c.build) { [void]$builds.Add([pscustomobject]@{ cell = $c; j = $j }); continue }
    $after = Get-Key $j @('instant', 'after')
    $rem = @(Get-Key $j @('instant', 'remaining'))
    $dec = @(Get-Key $j @('instant', 'decisions'))
    $moves = @{}
    foreach ($d in $dec) { foreach ($m in @(Get-Key $d @('moves'))) { if ($m) { $k = $m['key']; $moves[$k] = 1 + [int]$moves[$k] } } }
    [void]$rows.Add([pscustomobject]@{
            cell     = $c
            ran      = @($todo | Where-Object { $_.name -eq $c.name }).Count -gt 0
            ok       = $null -ne $after
            errors   = if ($after) { [int]$after['errors'] } else { $null }
            warns    = if ($after) { [int]$after['warns'] } else { $null }
            remain   = @($rem | Where-Object { $_ } | ForEach-Object { [pscustomobject]@{ rule = $_['rule']; level = $_['level']; why = $_['why'] } })
            moves    = $moves
            why      = Get-Key $j @('why')
        })
}

$sb = New-Object System.Text.StringBuilder
$nCells = $rows.Count
$dash = U '\u2014'
$buildTxt = if ($Build) { (U ' (+ {0} kat\u0131 model)') -f $builds.Count } else { '' }
[void]$sb.AppendLine((U '# Korpus: \u00f6rnek kartlarda IP kutusu'))
[void]$sb.AppendLine('')
[void]$sb.AppendLine(((U '\u00dcretildi: {0} \u00b7 `tools/corpus.ps1` \u00b7 {1} kart \u00d7 2 s\u00fcre\u00e7 \u00d7 2 IP \u00d7 4 senaryo = {2} h\u00fccre{3}.') -f (Get-Date -Format 'yyyy-MM-dd'), $boardList.Count, $nCells, $buildTxt))
[void]$sb.AppendLine('')
[void]$sb.AppendLine((U 'Her h\u00fccre \u00f6rnek kartla `selftest.ps1 -Build 0 -Instant 1` ko\u015far; say\u0131lar An\u0131nda tasar\u0131mdan sonraki \u00f6n incelemedir. Senaryo `default`: port ba\u015f\u0131na varsay\u0131lan kullan\u0131m; `service`, `access`, `cable`: aray\u00fcz t\u00fcr\u00fc adl\u0131 ya da aileli b\u00fct\u00fcn portlara ayn\u0131 kullan\u0131m (`usageAll`; pin ba\u015fl\u0131\u011f\u0131, k\u00f6pr\u00fc gibi i\u00e7 ara ba\u011flant\u0131lar hari\u00e7). Karta \u00f6zel ayar yoktur.'))
[void]$sb.AppendLine('')
[void]$sb.AppendLine((U '| Kart | S\u00fcre\u00e7 | IP | Senaryo | Hata | Uyar\u0131 | Kalan (kural:d\u00fczey) | Kararlar |'))
[void]$sb.AppendLine('|---|---|---|---|---|---|---|---|')
$times = U '\u00d7'
foreach ($r in $rows) {
    $c = $r.cell
    # Sonucsuz hucre: bu kosuda kostuysa neden (yoksa zaman asimi); -Only/-ReportOnly ile kosmayan ve JSON'u olmayan: kosulmadi
    $remTxt = if (-not $r.ok -and -not $r.ran) { U 'sonu\u00e7 yok (ko\u015fulmad\u0131)' }
    elseif (-not $r.ok) { (U 'sonu\u00e7 yok ({0})') -f $(if ($r.why) { $r.why } else { U 'zaman a\u015f\u0131m\u0131' }) }
    elseif ($r.remain.Count) { ($r.remain | ForEach-Object { '{0}:{1}' -f $_.rule, $_.level }) -join ', ' } else { $dash }
    $decTxt = if ($r.moves.Count) { ($r.moves.GetEnumerator() | Sort-Object Name | ForEach-Object { if ($_.Value -gt 1) { '{0}{1}{2}' -f $_.Name, $times, $_.Value } else { $_.Name } }) -join ', ' } else { $dash }
    $e = if ($r.ok) { $r.errors } else { $dash }
    $w = if ($r.ok) { $r.warns } else { $dash }
    [void]$sb.AppendLine(('| {0} | {1} | {2} | {3} | {4} | {5} | {6} | {7} |' -f $c.board, $c.proc, $c.ip, $c.scen, $e, $w, (Esc $remTxt), (Esc $decTxt)))
}
[void]$sb.AppendLine('')
[void]$sb.AppendLine((U '## \u00d6zet'))
[void]$sb.AppendLine('')
$zero = @($rows | Where-Object { $_.ok -and $_.errors -eq 0 }).Count
$noRes = @($rows | Where-Object { -not $_.ok }).Count
$noResTxt = if ($noRes) { (U ' ({0} h\u00fccrede sonu\u00e7 yok)') -f $noRes } else { '' }
[void]$sb.AppendLine(((U '- Hatas\u0131z h\u00fccre: **{0} / {1}**{2}.') -f $zero, $nCells, $noResTxt))
$errCells = @($rows | Where-Object { $_.ok -and $_.errors -gt 0 })
if ($errCells.Count) {
    [void]$sb.AppendLine((U '- Hatal\u0131 h\u00fccreler:'))
    foreach ($r in $errCells) {
        $errs = @($r.remain | Where-Object { $_.level -eq 'error' })
        [void]$sb.AppendLine(('  - {0} {1} {2} {3}: {4}' -f $r.cell.board, $r.cell.proc, $r.cell.ip, $r.cell.scen, (Esc (($errs | ForEach-Object { '{0} ({1})' -f $_.rule, $_.why }) -join '; '))))
    }
}
$warnRem = @($rows | ForEach-Object { $row = $_; $row.remain | Where-Object { $_.level -eq 'warn' } | ForEach-Object { [pscustomobject]@{ rule = $_.rule; why = $_.why; cell = $row.cell } } })
if ($warnRem.Count) {
    # Neden (instant.remaining[].why): duzeltmesi denenip toplamda secilmeyen, kullanici girdisi bekleyen ya da duzeltmesi olmayan
    # ("giderilemiyor"); kabul olcutu (spec 5): her kalan uyarinin duzeltmesi var ya da bilgi duzeyinde
    $noFix = @($warnRem | Where-Object { "$($_.why)" -match 'giderilemiyor' }).Count
    [void]$sb.AppendLine(((U '- Kalan uyar\u0131lar (kural, h\u00fccre say\u0131s\u0131, ilk nedeni); d\u00fczeltmesi olmayan: **{0}**:') -f $noFix))
    foreach ($g in ($warnRem | Group-Object rule | Sort-Object Name)) {
        $where = @($g.Group | ForEach-Object { '{0} {1} {2} {3}' -f $_.cell.board, $_.cell.proc, $_.cell.ip, $_.cell.scen } | Select-Object -Unique)
        [void]$sb.AppendLine(((U '  - {0} ({1} h\u00fccre): {2} \u2014 {3}') -f $g.Name, $where.Count, (Esc $g.Group[0].why), (Esc ($where -join '; '))))
    }
}
else { [void]$sb.AppendLine((U '- Kalan uyar\u0131: yok.')) }
if ($Build) {
    [void]$sb.AppendLine((U '- Kat\u0131 model (FDM PETG, IP65, varsay\u0131lan kullan\u0131m, An\u0131nda tasar\u0131mdan sonra):'))
    foreach ($bl in $builds) {
        $j = $bl.j
        $why = Get-Key $j @('why')
        $be = Get-Key $j @('buildError')
        $built = Get-Key $j @('built')
        $post = @(Get-Key $j @('review', 'post') | Where-Object { $_ -and ($_['level'] -eq 'error' -or $_['level'] -eq 'warn') })
        $res = if (-not $j) { U 'sonu\u00e7 yok (zaman a\u015f\u0131m\u0131)' }
        elseif ($built -and -not $be) {
            $postTxt = if ($post.Count) { (U '; son incelemede {0}') -f (($post | ForEach-Object { '{0}:{1}' -f $_['rule'], $_['level'] }) -join ', ') } else { U '; son inceleme temiz' }
            (U '\u00fcretildi{0}') -f $postTxt
        }
        else { (U '\u00fcretilmedi ({0}{1})') -f $why, $(if ($be) { ': ' + $be } else { '' }) }
        [void]$sb.AppendLine(('  - {0}: {1}' -f $bl.cell.board, (Esc $res)))
    }
}
# Elle yazilan bolum: mevcut raporda isaret satiri varsa ondan sonrasi yeni raporun sonuna aynen eklenir (gorulmemis
# kartlarin ilk kosusu, nedenler, genel duzeltmeler; rapor yeniden uretilince kaybolmasin)
$marker = '<!-- korpus-notlar -->'
if (Test-Path $OutMd) {
    $old = [System.IO.File]::ReadAllText($OutMd, (New-Object System.Text.UTF8Encoding $false))
    $at = $old.IndexOf($marker)
    if ($at -ge 0) { [void]$sb.AppendLine(); [void]$sb.Append($old.Substring($at)) }
}
[System.IO.File]::WriteAllText($OutMd, $sb.ToString(), (New-Object System.Text.UTF8Encoding $false))
Write-Output "Rapor yazildi: $OutMd ($zero / $nCells hatasiz)"
