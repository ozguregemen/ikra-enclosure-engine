<#
.SYNOPSIS
  Ikra icin ornek PCB montajlari uretir (STEP AP214): kart + turune gore cizilmis bilesenler.
  Kartlar: ornek-kart (60 x 40), arduino-uno-r3, raspberry-pi-4b, esp32-devkitc, nucleo-64; korpus dogrulamasi icin
  gorulmemis kartlar: pico-w, beaglebone-black, olimex-esp32-evb, jetson-nano.
  Kart dis olculeri, montaj delikleri ve konnektor konumlari ureticilerin mekanik cizimlerinden alinmistir
  (her kartin aciklamasinda kaynak); yuksekliklerin bir kismi yaklasiktir.
  V2.15'ten beri bilesenler taninir bicimdedir (tools/sample-shapes.ps1): konnektor agzi ve dili, tek tek pinler,
  yuvarlak kose, malzemeye gore renk. Her bilesen kutusu tek kati govdedir ve sinir kutusu V2.14'teki kutuyla birebir
  aynidir; analiz degismez (web/test/samples.html sinar). Ic olculer tipik parca cizimlerinden yaklasiktir.
  Cikti her kosuda aynidir. Gercek bir ECAD ciktisi yerine gecmez; analiz ve demo icindir.

.EXAMPLE
  powershell -NoProfile -ExecutionPolicy Bypass -File tools/make-sample-step.ps1
  powershell -NoProfile -ExecutionPolicy Bypass -File tools/make-sample-step.ps1 -Board arduino-uno-r3
  powershell -NoProfile -ExecutionPolicy Bypass -File tools/testpage.ps1 -Page test/samples.html
#>
param(
    [string]$Board = 'all',
    [string]$OutDir = (Join-Path $PSScriptRoot '..\web\samples')
)

$ErrorActionPreference = 'Stop'
$inv = [Globalization.CultureInfo]::InvariantCulture
$script:nextId = 0
$script:lines = New-Object 'System.Collections.Generic.List[string]'
$script:styled = New-Object 'System.Collections.Generic.List[int]'

function F([double]$v) { return $v.ToString('0.0#####', $inv) }

function Add-Entity([string]$text) {
    $script:nextId++
    $script:lines.Add("#$($script:nextId)=$text;")
    return $script:nextId
}

# Ayni nokta ve yon bir kez yazilir (onbellek Write-Board'da sifirlanir)
function Add-Point([double[]]$p) {
    $k = "$(F $p[0]),$(F $p[1]),$(F $p[2])"
    if (-not $script:ptCache.ContainsKey($k)) { $script:ptCache[$k] = Add-Entity "CARTESIAN_POINT('',($k))" }
    return $script:ptCache[$k]
}
function Add-Direction([double[]]$d) {
    $k = "$(F $d[0]),$(F $d[1]),$(F $d[2])"
    if (-not $script:dirCache.ContainsKey($k)) { $script:dirCache[$k] = Add-Entity "DIRECTION('',($k))" }
    return $script:dirCache[$k]
}

# Bilesen bicimleri (konnektor agizlari, tek tek pinler, yuvarlak govdeler) ve onbellekli geometri yazimi
. (Join-Path $PSScriptRoot 'sample-shapes.ps1')

# Dik silindirik delik: ust/alt yuz icin ic sinirlar + silindirik yan yuz.
# Yonler: ust yuzde delik saat yonunde (malzeme solda), alt yuzde tersi; silindir yuzunun
# normali eksene bakar (same_sense .F.), dikis (seam) kenari dongude iki kez, iki yonde kullanilir.
function Add-Hole([double]$hx, [double]$hy, [double]$r, [double]$z0, [double]$z1) {
    $zDir = Add-Direction @(0, 0, 1)
    $xDir = Add-Direction @(1, 0, 0)
    $vTop = Add-Entity "VERTEX_POINT('',#$(Add-Point @(($hx + $r), $hy, $z1)))"
    $vBot = Add-Entity "VERTEX_POINT('',#$(Add-Point @(($hx + $r), $hy, $z0)))"
    $axTop = Add-Entity "AXIS2_PLACEMENT_3D('',#$(Add-Point @($hx, $hy, $z1)),#$zDir,#$xDir)"
    $axBot = Add-Entity "AXIS2_PLACEMENT_3D('',#$(Add-Point @($hx, $hy, $z0)),#$zDir,#$xDir)"
    $circTop = Add-Entity "CIRCLE('',#$axTop,$(F $r))"
    $circBot = Add-Entity "CIRCLE('',#$axBot,$(F $r))"
    $eTop = Add-Entity "EDGE_CURVE('',#$vTop,#$vTop,#$circTop,.T.)"
    $eBot = Add-Entity "EDGE_CURVE('',#$vBot,#$vBot,#$circBot,.T.)"
    $seamVec = Add-Vec $zDir
    $seamLine = Add-Entity "LINE('',#$(Add-Point @(($hx + $r), $hy, $z0)),#$seamVec)"
    $eSeam = Add-Entity "EDGE_CURVE('',#$vBot,#$vTop,#$seamLine,.T.)"
    $cyl = Add-Entity "CYLINDRICAL_SURFACE('',#$axBot,$(F $r))"

    $o1 = Add-Entity "ORIENTED_EDGE('',*,*,#$eTop,.T.)"
    $o2 = Add-Entity "ORIENTED_EDGE('',*,*,#$eSeam,.F.)"
    $o3 = Add-Entity "ORIENTED_EDGE('',*,*,#$eBot,.F.)"
    $o4 = Add-Entity "ORIENTED_EDGE('',*,*,#$eSeam,.T.)"
    $cylLoop = Add-Entity "EDGE_LOOP('',(#$o1,#$o2,#$o3,#$o4))"
    $cylBound = Add-Entity "FACE_OUTER_BOUND('',#$cylLoop,.T.)"
    $cylFace = Add-Entity "ADVANCED_FACE('',(#$cylBound),#$cyl,.F.)"

    $oTop = Add-Entity "ORIENTED_EDGE('',*,*,#$eTop,.F.)"
    $topLoop = Add-Entity "EDGE_LOOP('',(#$oTop))"
    $topBound = Add-Entity "FACE_BOUND('',#$topLoop,.T.)"
    $oBot = Add-Entity "ORIENTED_EDGE('',*,*,#$eBot,.T.)"
    $botLoop = Add-Entity "EDGE_LOOP('',(#$oBot))"
    $botBound = Add-Entity "FACE_BOUND('',#$botLoop,.T.)"
    return @{ face = $cylFace; top = $topBound; bottom = $botBound }
}

# Eksene hizali kutu katisi: 8 kose, 12 kenar, 6 duzlemsel yuz (normaller disari bakar).
# $holes: @(@{x; y; r}, ...) verilirse Z yonunde boydan boya delikler acilir.
function Add-BoxSolid([double[]]$a, [double[]]$b, [string]$name, [object[]]$holes = @()) {
    $holeParts = @(foreach ($hole in $holes) { Add-Hole $hole.x $hole.y $hole.r $a[2] $b[2] })
    # Not: PowerShell degisken adlari buyuk/kucuk harf duyarsizdir; dongu degiskenleri farkli adlandirildi.
    $verts = @(
        @($a[0], $a[1], $a[2]), @($b[0], $a[1], $a[2]), @($b[0], $b[1], $a[2]), @($a[0], $b[1], $a[2]),
        @($a[0], $a[1], $b[2]), @($b[0], $a[1], $b[2]), @($b[0], $b[1], $b[2]), @($a[0], $b[1], $b[2])
    )
    $vp = foreach ($vert in $verts) { $p = Add-Point $vert; Add-Entity "VERTEX_POINT('',#$p)" }

    $edgeDefs = @(@(0, 1), @(1, 2), @(2, 3), @(3, 0), @(4, 5), @(5, 6), @(6, 7), @(7, 4), @(0, 4), @(1, 5), @(2, 6), @(3, 7))
    $ec = foreach ($edge in $edgeDefs) {
        $s = $verts[$edge[0]]; $t = $verts[$edge[1]]
        $d = @(($t[0] - $s[0]), ($t[1] - $s[1]), ($t[2] - $s[2]))
        $len = [Math]::Sqrt($d[0] * $d[0] + $d[1] * $d[1] + $d[2] * $d[2])
        $dir = Add-Direction @(($d[0] / $len), ($d[1] / $len), ($d[2] / $len))
        $vec = Add-Vec $dir
        $pt = Add-Point $s
        $line = Add-Entity "LINE('',#$pt,#$vec)"
        Add-Entity "EDGE_CURVE('',#$($vp[$edge[0]]),#$($vp[$edge[1]]),#$line,.T.)"
    }

    $faceDefs = @(
        @{ n = @(0, 0, -1); r = @(1, 0, 0); p = $verts[0]; loop = @(@(3, '.F.'), @(2, '.F.'), @(1, '.F.'), @(0, '.F.')) },
        @{ n = @(0, 0, 1);  r = @(1, 0, 0); p = $verts[4]; loop = @(@(4, '.T.'), @(5, '.T.'), @(6, '.T.'), @(7, '.T.')) },
        @{ n = @(0, -1, 0); r = @(1, 0, 0); p = $verts[0]; loop = @(@(0, '.T.'), @(9, '.T.'), @(4, '.F.'), @(8, '.F.')) },
        @{ n = @(0, 1, 0);  r = @(1, 0, 0); p = $verts[2]; loop = @(@(2, '.T.'), @(11, '.T.'), @(6, '.F.'), @(10, '.F.')) },
        @{ n = @(1, 0, 0);  r = @(0, 1, 0); p = $verts[1]; loop = @(@(1, '.T.'), @(10, '.T.'), @(5, '.F.'), @(9, '.F.')) },
        @{ n = @(-1, 0, 0); r = @(0, 1, 0); p = $verts[0]; loop = @(@(3, '.T.'), @(8, '.T.'), @(7, '.F.'), @(11, '.F.')) }
    )
    $faceIds = for ($fi = 0; $fi -lt $faceDefs.Count; $fi++) {
        $f = $faceDefs[$fi]
        $pl = Add-Plane $f.n $f.p $f.r
        $oe = foreach ($le in $f.loop) { Add-Entity "ORIENTED_EDGE('',*,*,#$($ec[$le[0]]),$($le[1]))" }
        $loopRefs = ($oe | ForEach-Object { "#$_" }) -join ','
        $el = Add-Entity "EDGE_LOOP('',($loopRefs))"
        $fb = Add-Entity "FACE_OUTER_BOUND('',#$el,.T.)"
        $bounds = @("#$fb")
        if ($fi -eq 0) { $bounds += @($holeParts | ForEach-Object { "#$($_.bottom)" }) }
        if ($fi -eq 1) { $bounds += @($holeParts | ForEach-Object { "#$($_.top)" }) }
        Add-Entity "ADVANCED_FACE('',($($bounds -join ',')),#$pl,.T.)"
    }
    $faceIds = @($faceIds) + @($holeParts | ForEach-Object { $_.face })
    $faceRefs = ($faceIds | ForEach-Object { "#$_" }) -join ','
    $shell = Add-Entity "CLOSED_SHELL('',($faceRefs))"
    return Add-Entity "MANIFOLD_SOLID_BREP('$name',#$shell)"
}

# Her parca ayri bir urun (serbest sekil) olarak yazilir; kutu katilari (kart) icin
function Add-Part([string]$name, [object[]]$boxes) {
    $solids = foreach ($bx in $boxes) {
        $boxHoles = if ($bx.ContainsKey('holes')) { $bx.holes } else { @() }
        $s = Add-BoxSolid $bx.min $bx.max $name $boxHoles
        Add-Style $s $bx.rgb
        $s
    }
    $o = Add-Point @(0, 0, 0)
    $dz = Add-Direction @(0, 0, 1)
    $dx = Add-Direction @(1, 0, 0)
    $ax = Add-Entity "AXIS2_PLACEMENT_3D('',#$o,#$dz,#$dx)"
    $items = (@("#$ax") + @($solids | ForEach-Object { "#$_" })) -join ','
    $absr = Add-Entity "ADVANCED_BREP_SHAPE_REPRESENTATION('',($items),#$($script:ctx))"
    $p = Add-Entity "PRODUCT('$name','$name','',(#$($script:prodCtx)))"
    $null = Add-Entity "PRODUCT_RELATED_PRODUCT_CATEGORY('part',`$,(#$p))"
    $pdf = Add-Entity "PRODUCT_DEFINITION_FORMATION('','',#$p)"
    $pd = Add-Entity "PRODUCT_DEFINITION('design','',#$pdf,#$($script:pdCtx))"
    $pds = Add-Entity "PRODUCT_DEFINITION_SHAPE('','',#$pd)"
    $null = Add-Entity "SHAPE_DEFINITION_REPRESENTATION(#$pds,#$absr)"
}

function B([double[]]$min, [double[]]$max, [double[]]$rgb) { return @{ min = $min; max = $max; rgb = $rgb } }

$green = @(0.12, 0.48, 0.28)
$teal2 = @(0.05, 0.38, 0.42)
$black = @(0.10, 0.10, 0.11)
$metal = @(0.74, 0.75, 0.78)
$gold = @(0.83, 0.68, 0.30)
$blue = @(0.16, 0.24, 0.48)
$tan = @(0.72, 0.60, 0.42)
$teal = @(0.10, 0.55, 0.55)
$red = @(0.85, 0.15, 0.12)
$gray = @(0.35, 0.36, 0.38)
$white = @(0.90, 0.90, 0.88)

# Bir karti STEP dosyasina yazar: baglam ve birimler, parcalar ($parts betigi), stil ve dosya
function Write-Board([string]$file, [string]$title, [scriptblock]$parts) {
    $script:nextId = 0
    $script:lines = New-Object 'System.Collections.Generic.List[string]'
    $script:styled = New-Object 'System.Collections.Generic.List[int]'
    Reset-ShapeCaches
    $appCtx = Add-Entity "APPLICATION_CONTEXT('core data for automotive mechanical design processes')"
    $null = Add-Entity "APPLICATION_PROTOCOL_DEFINITION('international standard','automotive_design',2000,#$appCtx)"
    $script:prodCtx = Add-Entity "PRODUCT_CONTEXT('',#$appCtx,'mechanical')"
    $script:pdCtx = Add-Entity "PRODUCT_DEFINITION_CONTEXT('part definition',#$appCtx,'design')"
    $mm = Add-Entity "( LENGTH_UNIT() NAMED_UNIT(*) SI_UNIT(.MILLI.,.METRE.) )"
    $rad = Add-Entity "( NAMED_UNIT(*) PLANE_ANGLE_UNIT() SI_UNIT(`$,.RADIAN.) )"
    $sr = Add-Entity "( NAMED_UNIT(*) SI_UNIT(`$,.STERADIAN.) SOLID_ANGLE_UNIT() )"
    $unc = Add-Entity "UNCERTAINTY_MEASURE_WITH_UNIT(LENGTH_MEASURE(1.E-07),#$mm,'distance_accuracy_value','confusion accuracy')"
    $script:ctx = Add-Entity "( GEOMETRIC_REPRESENTATION_CONTEXT(3) GLOBAL_UNCERTAINTY_ASSIGNED_CONTEXT((#$unc)) GLOBAL_UNIT_ASSIGNED_CONTEXT((#$mm,#$rad,#$sr)) REPRESENTATION_CONTEXT('Context #1','3D Context with UNIT and UNCERTAINTY') )"

    & $parts

    $styledRefs = ($script:styled | ForEach-Object { "#$_" }) -join ','
    $null = Add-Entity "MECHANICAL_DESIGN_GEOMETRIC_PRESENTATION_REPRESENTATION('',($styledRefs),#$($script:ctx))"
    $name = Split-Path -Leaf $file
    $header = @(
        'ISO-10303-21;',
        'HEADER;',
        "FILE_DESCRIPTION(('Ikra Enclosure Engine - $title (ornek model, taninir bicim)'),'2;1');",
        "FILE_NAME('$name','2026-12-06T00:00:00',('Ikra'),('Ikra'),'tools/make-sample-step.ps1','Ikra','');",
        "FILE_SCHEMA(('AUTOMOTIVE_DESIGN { 1 0 10303 214 1 1 1 1 }'));",
        'ENDSEC;',
        'DATA;'
    )
    $footer = @('ENDSEC;', 'END-ISO-10303-21;')
    $dir = Split-Path -Parent $file
    if (-not (Test-Path $dir)) { New-Item -ItemType Directory -Path $dir | Out-Null }
    $all = $header + $script:lines.ToArray() + $footer
    [IO.File]::WriteAllLines([IO.Path]::GetFullPath($file), $all, (New-Object Text.UTF8Encoding $false))
    Write-Host "Yazildi: $file ($($script:nextId) varlik)"
}

# Yardimci: pin baslik govdesi (pin merkezleri x0..x1 / y0..y1, yarim adim 1.27 pay)
function Header([string]$name, [double]$x0, [double]$x1, [double]$y0, [double]$y1, [double]$zTop, [double]$zBot, [double[]]$rgb) {
    return (B @(($x0 - 1.27), ($y0 - 1.27), $zBot) @(($x1 + 1.27), ($y1 + 1.27), $zTop) $rgb)
}

$boards = [ordered]@{}

# ---------------------------------------------------------------------------
# Ikra ornek kart: X 0..60, Y 0..40, Z 0..1.6 (ust yuzey Z = 1.6), koselerde 4 x M3 montaj deligi (O3,2)
$boards['ornek-kart'] = @{ title = 'ornek PCB montaji'; parts = {
    $pcb = B @(0, 0, 0) @(60, 40, 1.6) $green
    $pcb.holes = @(
        @{ x = 3.5; y = 3.5; r = 1.6 }, @{ x = 56.5; y = 3.5; r = 1.6 },
        @{ x = 3.5; y = 36.5; r = 1.6 }, @{ x = 56.5; y = 36.5; r = 1.6 }
    )
    Add-Part 'ORNEK_KART_PCB' @($pcb)
    Add-PartOf 'USB_C_Receptacle' @(Shape-UsbC @(-1.2, 15.5, 1.6) @(6.3, 24.5, 4.86) '-X')
    Add-PartOf 'SMA_Edge_Mount' @(Shape-Sma @(55, 16.8, 1.6) @(66, 23.2, 7.95) '+X' 6.0)
    Add-PartOf 'CP_Elec_8x10' @(Shape-CapTht @(30, 26, 1.6) @(38, 34, 11.6))
    Add-PartOf 'TO-252_Regulator' @(Shape-Dpak @(15, 4, 1.6) @(21.5, 14, 3.9) '+Y' $green)
    Add-PartOf 'QFN-48_7x7_MCU' @(Shape-Qfn @(26, 10, 1.6) @(33, 17, 2.5))
    $pins = Pins-Grid 48.27 29.27 1 4
    Add-PartOf 'PinHeader_1x04' @(
        (Shape-Header @(47, 28, 1.6) @(49.54, 38.16, 10.1) $pins),
        (Shape-Under @(47.95, 28.6, -3.0) @(48.59, 37.6, 1.6) $pins 0.3 $green $cGold)
    )
    Add-PartOf 'TerminalBlock_2P_5.08' @(Shape-Terminal @(8, 34, 1.6) @(18.16, 41.5, 10.6) '+Y' 2)
    Add-PartOf 'Crystal_HC49' @(Shape-Crystal @(36, 4, 1.6) @(47, 8.6, 5.1) $true)
    Add-PartOf 'L_Power_6x6' @(Shape-Inductor @(15, 20, 1.6) @(21, 26, 6.1))
    Add-PartOf 'LED_0603' @(Shape-Led @(50, 0.3, 1.6) @(51.6, 1.1, 2.2) '0603')
    Add-PartOf 'R_0805_alt' @(Shape-Resistor @(10, 30, -0.6) @(12, 31.25, 0) $green)
} }

# ---------------------------------------------------------------------------
# Arduino UNO R3. Kart, delikler ve bilesen ayak izleri: Arduino resmi CAD (UNO-TH_Rev3e.brd) ve veri sayfasi
# A000066 kart cizimi. Kart 68,58 x 53,34 (sagdaki basamakli kenar dikdortgenlestirildi), kalinlik 1,6 (varsayim).
# Yukseklikler: disi basliklar 8,5 (parca degeri "H8.5"); USB-B 10,9, DC jak 11, soketli DIP-28 7, kristal 3,5,
# (alt yuzdeki lehim uclari pin siralari boyunca 1 mm genis serit olarak modellendi)
# kondansator 5,5, buton 4,3 ve alt yuzde lehim uclari 1,5 YAKLASIK tipik degerlerdir (resmi cizimde yok).
$boards['arduino-uno-r3'] = @{ title = 'Arduino UNO R3'; parts = {
    $t = 1.6
    $pcb = B @(0, 0, 0) @(68.58, 53.34, $t) $teal2
    $pcb.holes = @(
        @{ x = 13.97; y = 2.54; r = 1.6 }, @{ x = 15.24; y = 50.80; r = 1.6 },
        @{ x = 66.04; y = 7.62; r = 1.6 }, @{ x = 66.04; y = 35.56; r = 1.6 }
    )
    Add-Part 'ARDUINO_UNO_R3_PCB' @($pcb)
    Add-PartOf 'USB_B_Receptacle' @(Shape-UsbB @(-6.34, 32.20, $t) @(9.41, 44.00, ($t + 10.9)) '-X')
    Add-PartOf 'DC_Barrel_Jack_2.1x5.5' @(Shape-DcJack @(-1.80, 3.30, $t) @(11.68, 12.29, ($t + 11.0)) '-X' 1.0)
    # Disi basliklar: pin merkezleri 2,54 adimla; alt yuzde kart renginde 0,3 serit ve tek tek lehim uclari
    $rows = @(
        @{ n = 'PinSocket_1x10_D8-SCL'; x = 18.80; y = 50.80; k = 10; mn = @(17.53, 49.53); mx = @(42.93, 52.07); umn = @(18.30, 50.30); umx = @(42.16, 51.30) },
        @{ n = 'PinSocket_1x08_D0-D7'; x = 45.72; y = 50.80; k = 8; mn = @(44.45, 49.53); mx = @(64.77, 52.07); umn = @(45.22, 50.30); umx = @(64.00, 51.30) },
        @{ n = 'PinSocket_1x08_Power'; x = 27.94; y = 2.54; k = 8; mn = @(26.67, 1.27); mx = @(46.99, 3.81); umn = @(27.44, 2.04); umx = @(46.22, 3.04) },
        @{ n = 'PinSocket_1x06_A0-A5'; x = 50.80; y = 2.54; k = 6; mn = @(49.53, 1.27); mx = @(64.77, 3.81); umn = @(50.30, 2.04); umx = @(64.00, 3.04) }
    )
    foreach ($rw in $rows) {
        $pins = Pins-Grid $rw.x $rw.y $rw.k 1
        $top = Shape-Socket @($rw.mn[0], $rw.mn[1], $t) @($rw.mx[0], $rw.mx[1], ($t + 8.5)) $pins
        $bot = Shape-Under @($rw.umn[0], $rw.umn[1], -1.5) @($rw.umx[0], $rw.umx[1], 0) $pins 0.3 $teal2
        Add-PartOf $rw.n @($top, $bot)
    }
    Add-PartOf 'PinHeader_2x03_ICSP' @(Shape-Header @(62.36, 24.13, $t) @(67.44, 31.75, ($t + 8.5)) (Pins-Grid 63.63 25.40 2 3))
    Add-PartOf 'ATmega328P_DIP-28_Socket' @(Shape-Dip @(27.81, 13.59, $t) @(64.90, 19.18, ($t + 7.0)) 3.0 14)
    Add-PartOf 'Button_Reset' @(Shape-Button @(3.25, 47.20, $t) @(9.20, 51.60, ($t + 4.3)) 'tact-metal')
    Add-PartOf 'Crystal_16MHz' @(Shape-Crystal @(15.49, 23.88, $t) @(22.35, 28.45, ($t + 3.5)))
    Add-PartOf 'CP_Elec_47uF_1' @(Shape-CapSmd @(15.17, 5.89, $t) @(21.67, 12.39, ($t + 5.5)) 0.6 3.15)
    Add-PartOf 'CP_Elec_47uF_2' @(Shape-CapSmd @(22.28, 5.89, $t) @(28.78, 12.39, ($t + 5.5)) 0.6 3.15)
} }

# ---------------------------------------------------------------------------
# Raspberry Pi 4 Model B. Resmi mekanik cizim (raspberry-pi-4-mechanical-drawing.pdf): kart 85 x 56 (kose R3
# dikdortgenlestirildi), 4 x O2,7 delik, bilesen merkezleri ve yukseklikler (Z) cizimden; ayak izleri cizimden olcekle
# (yaklasik +-0,3). PCB kalinligi 1,5 YAKLASIK (Pi 5 yan gorunusunden olcek). PoE basligi 8,5, kablosuz kalkan 1,5 ve
# alt yuzde GPIO lehim uclari 1,5 YAKLASIK; alt yuzdeki microSD yuvasi modellenmedi.
$boards['raspberry-pi-4b'] = @{ title = 'Raspberry Pi 4 Model B'; parts = {
    $t = 1.5
    $holes = @(
        @{ x = 3.5; y = 3.5; r = 1.35 }, @{ x = 61.5; y = 3.5; r = 1.35 },
        @{ x = 3.5; y = 52.5; r = 1.35 }, @{ x = 61.5; y = 52.5; r = 1.35 }
    )
    Add-PartOf 'RASPBERRY_PI_4B_PCB' @(Shape-Pcb @(0, 0, 0) @(85, 56, $t) 3.0 $holes $green)
    $pins = Pins-Centered @(7.1, 50.0) @(57.9, 55.0) 20 2
    Add-PartOf 'PinHeader_2x20_GPIO' @((Shape-Header @(7.1, 50.0, $t) @(57.9, 55.0, ($t + 8.5)) $pins),
        (Shape-Under @(7.87, 50.73, -1.5) @(57.13, 54.27, 0) $pins 0.3 $green))
    Add-PartOf 'RJ45_Ethernet' @(Shape-Rj45 @(66.6, 38.0, $t) @(87.9, 53.5, ($t + 13.5)) '+X')
    Add-PartOf 'USB_A_Dual_Stack_1' @(Shape-UsbA @(70.4, 20.4, $t) @(87.9, 33.6, ($t + 16.0)) '+X' 2 $cUsb3)
    Add-PartOf 'USB_A_Dual_Stack_2' @(Shape-UsbA @(70.2, 2.4, $t) @(87.9, 15.5, ($t + 16.0)) '+X' 2 $cBlack)
    Add-PartOf 'USB_C_Power' @(Shape-UsbC @(6.8, -1.3, $t) @(15.4, 6.1, ($t + 3.2)) '-Y')
    Add-PartOf 'Micro_HDMI_0' @(Shape-Hdmi @(22.35, -1.4, $t) @(29.65, 6.5, ($t + 3.0)) '-Y' 'micro')
    Add-PartOf 'Micro_HDMI_1' @(Shape-Hdmi @(35.85, -1.4, $t) @(43.15, 6.5, ($t + 3.0)) '-Y' 'micro')
    Add-PartOf 'Audio_Jack_3.5mm' @(Shape-AudioJack @(50.4, -2.5, $t) @(57.4, 12.4, ($t + 6.0)) '-Y' 2.5)
    Add-PartOf 'FFC_CSI_Camera' @(Shape-Fpc @(44.75, 0.5, $t) @(48.25, 22.5, ($t + 5.5)))
    Add-PartOf 'FFC_DSI_Display' @(Shape-Fpc @(2.5, 17.0, $t) @(5.5, 39.0, ($t + 5.5)))
    Add-PartOf 'SoC_BCM2711' @(Shape-LidChip @(21.75, 25.0, $t) @(36.75, 40.0, ($t + 2.4)))
    Add-PartOf 'PinHeader_2x02_PoE' @(Shape-Header @(59.1, 43.96, $t) @(63.9, 48.76, ($t + 8.5)) (Pins-Centered @(59.1, 43.96) @(63.9, 48.76) 2 2))
    Add-PartOf 'WiFi_Bluetooth_Shield' @(Shape-Shield @(6.6, 36.0, $t) @(17.3, 49.1, ($t + 1.5)))
} }

# ---------------------------------------------------------------------------
# ESP32-DevKitC V4. Espressif boyut cizimi (esp32_devkitc_v4_dimensions.pdf): kart 48,26 x 27,94, montaj deligi YOK,
# 2 x 19 pin (2,54), sira merkezleri y = 1,30 ve 26,70, pin x 1,29..47,01. Modul ESP32-WROOM-32E 18 x 25,5 x 3,1
# (veri sayfasi), sagdan 6,04 tasar; anten bolgesi modulun son 6,19 mm'si. Mikro-USB ve butonlar cizimden olcekle.
# Kalinlik 1,6, mikro-USB 2,8, butonlar 2,0 ve alttaki baslik govdesi 2,5 + pinler 6 YAKLASIK (pinler asagi bakar).
$boards['esp32-devkitc'] = @{ title = 'ESP32-DevKitC V4'; parts = {
    $t = 1.6
    Add-Part 'ESP32_DEVKITC_V4_PCB' @(B @(0, 0, 0) @(48.26, 27.94, $t) $black)
    Add-PartOf 'ESP32-WROOM-32E_Shield' @(Shape-Module @(28.80, 5.0, $t) @(48.11, 23.0, ($t + 3.1)) 0.8)
    Add-PartOf 'ESP32_WiFi_PCB_Antenna' @(Shape-Antenna @(48.11, 5.0, $t) @(54.30, 23.0, ($t + 0.8)))
    Add-PartOf 'Micro_USB_B' @(Shape-SmallUsb @(-1.1, 10.1, $t) @(5.7, 18.1, ($t + 2.8)) '-X' 'micro')
    Add-PartOf 'Button_EN' @(Shape-Button @(1.7, 20.4, $t) @(5.9, 23.5, ($t + 2.0)) 'smd' $cBlack)
    Add-PartOf 'Button_BOOT' @(Shape-Button @(1.7, 4.4, $t) @(5.9, 7.6, ($t + 2.0)) 'smd' $cBlack)
    $rows = @( @{ n = 'PinHeader_1x19_J2'; id = 'J2'; y = 1.30; pmn = @(1.0, 1.0, -8.5); pmx = @(47.3, 1.6, -2.5) },
        @{ n = 'PinHeader_1x19_J3'; id = 'J3'; y = 26.70; pmn = @(1.0, 26.4, -8.5); pmx = @(47.3, 27.0, -2.5) } )
    foreach ($rw in $rows) {
        $hb = Header $rw.id 1.29 47.01 $rw.y $rw.y 0 -2.5 $black
        $pins = Pins-Grid 1.29 $rw.y 19 1
        Add-PartOf $rw.n @((Shape-Box $hb.min $hb.max $black), (Shape-Under $rw.pmn $rw.pmx $pins 0.3 $black $cGold))
    }
} }

# ---------------------------------------------------------------------------
# STM32 Nucleo-64 (MB1136, ornegin NUCLEO-F401RE). ST UM1724 Sekil 5 mekanik olculer: 70 x 82,5 (alttaki 33 mm
# cikinti dikdortgenlestirildi), 3 delik (10,87; 54,57), (59,13; 53,30), (43,89; 2,50) - delik capi verilmemis, O3,2
# YAKLASIK. Arduino disi basliklari ve morpho 2 x 19 erkek pin konumlari olcu zincirlerinden. Mini-USB, butonlar ve
# LQFP64 cizimden olcekle. Kalinlik 1,6, basliklar 8,5, morpho alt pinler 6, mini-USB 4, butonlar 5 YAKLASIK.
$boards['nucleo-64'] = @{ title = 'STM32 Nucleo-64 (MB1136)'; parts = {
    $t = 1.6
    $pcb = B @(0, 0, 0) @(70, 82.5, $t) $white
    $pcb.holes = @(
        @{ x = 10.87; y = 54.57; r = 1.6 }, @{ x = 59.13; y = 53.30; r = 1.6 }, @{ x = 43.89; y = 2.50; r = 1.6 }
    )
    Add-Part 'NUCLEO_64_MB1136_PCB' @($pcb)
    $rows = @( @{ n = 'PinSocket_1x06_CN8'; id = 'CN8'; x = 10.87; y0 = 5.04; y1 = 17.74; k = 6 },
        @{ n = 'PinSocket_1x08_CN6'; id = 'CN6'; x = 10.87; y0 = 22.82; y1 = 40.60; k = 8 },
        @{ n = 'PinSocket_1x08_CN9'; id = 'CN9'; x = 59.13; y0 = 5.04; y1 = 22.82; k = 8 },
        @{ n = 'PinSocket_1x10_CN5'; id = 'CN5'; x = 59.13; y0 = 26.88; y1 = 49.74; k = 10 } )
    foreach ($rw in $rows) {
        $hb = Header $rw.id $rw.x $rw.x $rw.y0 $rw.y1 ($t + 8.5) $t $black
        Add-PartOf $rw.n @(Shape-Socket $hb.min $hb.max (Pins-Grid $rw.x $rw.y0 1 $rw.k))
    }
    $rows = @( @{ n = 'PinHeader_2x19_CN7_Morpho'; id = 'CN7'; x0 = 3.25; x1 = 5.79; umn = @(2.9, 4.7, -6.0); umx = @(6.1, 51.1, 0) },
        @{ n = 'PinHeader_2x19_CN10_Morpho'; id = 'CN10'; x0 = 64.21; x1 = 66.75; umn = @(63.9, 4.7, -6.0); umx = @(67.1, 51.1, 0) } )
    foreach ($rw in $rows) {
        $hb = Header $rw.id $rw.x0 $rw.x1 5.04 50.76 ($t + 8.5) $t $black
        $pins = Pins-Grid $rw.x0 5.04 2 19
        Add-PartOf $rw.n @((Shape-Header $hb.min $hb.max $pins), (Shape-Under $rw.umn $rw.umx $pins 0.3 $white $cGold))
    }
    Add-PartOf 'Mini_USB_B_STLINK' @(Shape-SmallUsb @(43.1, 73.5, $t) @(50.9, 83.9, ($t + 4.0)) '+Y' 'mini')
    Add-PartOf 'Button_USER_Blue' @(Shape-Button @(23.5, 50.1, $t) @(30.0, 56.5, ($t + 5.0)) 'tht' $cBlack $cCapBlue)
    Add-PartOf 'Button_RESET_Black' @(Shape-Button @(40.0, 50.1, $t) @(46.5, 56.5, ($t + 5.0)) 'tht' $cBlack)
    Add-PartOf 'STM32F401RE_LQFP64' @(Shape-Qfp @(26.5, 18.4, $t) @(38.5, 30.4, ($t + 1.6)))
} }

# ---------------------------------------------------------------------------
# Gorulmemis kartlar (V2.11 korpus dogrulamasi). Parca adlari ureticinin belgesindeki etiket ya da BOM degeridir
# (referans + etiket); tespit kurallarina gore secilmedi. Parcalar referansa gore sirali yazilir.

# Raspberry Pi Pico W. "Raspberry Pi Pico W Datasheet" (RP-008312-DS-2): kart 51 x 21 x 1, 4 x O2,1 delik (2; 4,8),
# (2; 16,2), (49; 4,8), (49; 16,2) (Sekil 3); mikro-USB ust kenardan 1,3 tasar. Bilesen konumlari Ek C Sekil 14
# (bilesen yerlesimi) cizimden olcekle (+-0,2): J1 7,5 genis, SW1 BOOTSEL, U1 RP2040 7 x 7 x 0,9 (QFN-56), SH1 kablosuz
# kalkani (altinda U19 CYW43439). Anten kartin alt kenarinda bakir izdir, ayri parca yoktur (veri sayfasi: anten
# bolgesine malzeme girmemeli). Pin basliklari lehimli degil (Pico W). Yukseklikler YAKLASIK: J1 2,9, SW1 2,5, SH1 1,5.
$boards['pico-w'] = @{ title = 'Raspberry Pi Pico W'; parts = {
    $t = 1.0
    $pcb = B @(0, 0, 0) @(51, 21, $t) $green
    $pcb.holes = @(
        @{ x = 2; y = 4.8; r = 1.05 }, @{ x = 2; y = 16.2; r = 1.05 },
        @{ x = 49; y = 4.8; r = 1.05 }, @{ x = 49; y = 16.2; r = 1.05 }
    )
    Add-Part 'PICO_W_PCB' @($pcb)
    Add-PartOf 'J1_micro_USB_port' @(Shape-SmallUsb @(-1.3, 6.74, $t) @(4.64, 14.26, ($t + 2.9)) '-X' 'micro')
    Add-PartOf 'SH1_U19_CYW43439' @(Shape-Shield @(33.49, 4.42, $t) @(43.07, 16.64, ($t + 1.5)))
    Add-PartOf 'SW1_BOOTSEL_button' @(Shape-Button @(9.79, 5.27, $t) @(14.18, 8.72, ($t + 2.5)) 'smd' $cWhite)
    Add-PartOf 'U1_RP2040' @(Shape-Qfn @(20.52, 7.04, $t) @(27.52, 14.02, ($t + 0.9)))
} }

# BeagleBone Black (Rev C). BeagleBoard.org BeagleBone Black SRM (docs.beagleboard.io, mekanik bolum Sekil 486-488):
# kart 86,36 x 54,61 x 1,57 (kose yuvarlatmalari dikdortgenlestirildi), 4 delik (14,605; 3,175), (14,605; 51,435),
# (80,645; 6,35), (80,645; 48,26); delik capi O3,2 YAKLASIK. X RJ45 ucundan, Y P9 kenarindan. Konnektor govdeleri
# cizimdeki olculerden. Adlar SRM Sekil 430 ("Connectors, LEDs and Switches") aciklamasindaki etiketler; P8/P9 icin
# ozellik tablosundaki "Expansion Connectors". Yukseklikler YAKLASIK: DC 11, Ethernet 13,5, USB Host 7, basliklar 8,5
# (alt uclar 1,5), butonlar 3,5; alt yuzde USB Client (mini-USB) 4, microHDMI 3,2, microSD 1,9.
$boards['beaglebone-black'] = @{ title = 'BeagleBone Black'; parts = {
    $t = 1.57
    $pcb = B @(0, 0, 0) @(86.36, 54.61, $t) $black
    $pcb.holes = @(
        @{ x = 14.605; y = 3.175; r = 1.6 }, @{ x = 14.605; y = 51.435; r = 1.6 },
        @{ x = 80.645; y = 6.35; r = 1.6 }, @{ x = 80.645; y = 48.26; r = 1.6 }
    )
    Add-Part 'BEAGLEBONE_BLACK_PCB' @($pcb)
    Add-PartOf 'J1_Serial_Debug' @(Shape-Header @(41.3, 6.3, $t) @(56.6, 8.9, ($t + 8.5)) (Pins-Centered @(41.3, 6.3) @(56.6, 8.9) 6 1))
    Add-PartOf 'P1_DC_Power' @(Shape-DcJack @(-2.49, 4.92, $t) @(12.20, 14.09, ($t + 11.0)) '-X' 1.0)
    Add-PartOf 'P10_microSD_slot' @(Shape-SdSlot @(71.0, 30.36, -1.9) @(86.36, 45.05, 0) '+X' -Under)
    Add-PartOf 'P3_USB_Host' @(Shape-UsbA @(72.37, 10.26, $t) @(86.36, 23.38, ($t + 7.0)) '+X' 1 $cBlack)
    Add-PartOf 'P4_USB_Client' @(Shape-SmallUsb @(0, 40.26, -4.0) @(6.5, 47.97, 0) '-X' 'mini' -Under)
    Add-PartOf 'P5_10-100_Ethernet' @(Shape-Rj45 @(-2.61, 21.86, $t) @(19.25, 37.77, ($t + 13.5)) '-X')
    Add-PartOf 'P6_microHDMI_connector' @(Shape-Hdmi @(79.6, 21.86, -3.2) @(86.36, 28.35, 0) '+X' 'micro' -Under)
    $rows = @( @{ n = 'P8_Expansion_Connector'; mn = @(18.46, 48.88); mx = @(76.87, 53.98); umn = @(19.0, 50.2, -1.5); umx = @(76.3, 52.7, 0) },
        @{ n = 'P9_Expansion_Connector'; mn = @(18.46, 0.61); mx = @(76.87, 5.71); umn = @(19.0, 1.9, -1.5); umx = @(76.3, 4.4, 0) } )
    foreach ($rw in $rows) {
        $pins = Pins-Centered $rw.mn $rw.mx 23 2
        Add-PartOf $rw.n @((Shape-Socket @($rw.mn[0], $rw.mn[1], $t) @($rw.mx[0], $rw.mx[1], ($t + 8.5)) $pins),
            (Shape-Under $rw.umn $rw.umx $pins 0.3 $black))
    }
    Add-PartOf 'S1_Reset_Button' @(Shape-Button @(5.2, 49.9, $t) @(10.7, 52.9, ($t + 3.5)) 'smd' $cBlack)
    Add-PartOf 'S2_BOOT_switch' @(Shape-Button @(72.9, 41.65, $t) @(78.4, 44.7, ($t + 3.5)) 'smd' $cBlack)
    Add-PartOf 'S3_Power_Button' @(Shape-Button @(5.2, 40.4, $t) @(10.7, 43.4, ($t + 3.5)) 'smd' $cBlack)
} }

# Olimex ESP32-EVB (Rev L). Uretici KiCad tasarim dosyasi (GitHub OLIMEX/ESP32-EVB, ESP32-EVB_Rev_L): kart
# 75,184 x 74,676 (sol ustteki anten oyugu 19,56 x 6,10 ve alttaki mikro-USB centigi dikdortgenlestirildi), 3 x O3,3
# delik (MH1-MH3). Govdeler ayak izlerinin serigrafi/fab cercevelerinden (X = kx - 69,596, Y = 141,732 - ky). Adlar
# referans + BOM degeri; takilmayan EXT1 ve PWR2 (NA) modellenmedi. Kalinlik 1,6 ve yukseklikler YAKLASIK: role 15,3,
# LAN 13,5, klemens 10 (DG306) ve 8,5 (3,5 mm), DC jak 11, UEXT 9, IR LED 8,6, IR alici 7, pil konnektoru 6,
# microSD 1,9, mikro-USB 2,6; buton 2,5 (ayak izi adi T1107A 6x3,8x2,5). Modul ESP32-WROOM-32E 18 x 25,5 x 3,1
# (Espressif veri sayfasi); anten kismi (son 6,19 mm) yalniz modul PCB'si (0,8).
$boards['olimex-esp32-evb'] = @{ title = 'Olimex ESP32-EVB'; parts = {
    $t = 1.6
    $pcb = B @(0, 0, 0) @(75.184, 74.676, $t) $green
    $pcb.holes = @(
        @{ x = 71.374; y = 71.374; r = 1.65 }, @{ x = 71.374; y = 3.81; r = 1.65 }, @{ x = 3.81; y = 3.81; r = 1.65 }
    )
    Add-Part 'OLIMEX_ESP32_EVB_PCB' @($pcb)
    Add-PartOf 'BAT1_DW02R' @(Shape-Wire2Board @(68.444, 7.352, $t) @(74.754, 13.432, ($t + 6.0)) 2 2.0 '+X')
    Add-PartOf 'BUT1_T1107A_6x3.8x2.5MM' @(Shape-Button @(2.684, 42.472, $t) @(8.484, 46.672, ($t + 2.5)) 'smd' $cBlack)
    Add-PartOf 'CAN1_TB3-3.5MM_HD-351_3P' @(Shape-Terminal @(66.604, 25.662, $t) @(74.204, 36.162, ($t + 8.5)) '+X' 3)
    Add-PartOf 'CON1_DG306-5.0-3P' @(Shape-Terminal @(65.814, 37.432, $t) @(75.094, 52.432, ($t + 10.0)) '+X' 3)
    Add-PartOf 'CON2_DG306-5.0-3P' @(Shape-Terminal @(65.814, 52.432, $t) @(75.094, 67.432, ($t + 10.0)) '+X' 3)
    Add-PartOf 'LAN1_RJLBC-060TC1_LPJ4013EDNL' @(Shape-Rj45 @(23.004, 52.372, $t) @(41.004, 74.372, ($t + 13.5)) '+Y')
    Add-PartOf 'LED3_LED-IR333-A-5mm' @(Shape-Led @(7.114, 6.652, $t) @(10.864, 12.152, ($t + 8.6)) '5mm' $cLedIr)
    Add-PartOf 'MICRO_SD1_TFC-WXCP11-08-LF' @(Shape-SdSlot @(1.014, 23.792, $t) @(12.814, 36.142, ($t + 1.9)) '-X')
    Add-PartOf 'PWR1_PWRJ-2mm_YDJ-1134' @(Shape-DcJack @(61.344, 14.812, $t) @(74.844, 23.862, ($t + 11.0)) '+X' 1.0)
    Add-PartOf 'REL1_RAS-0515_SUNHOLD' @(Shape-Relay @(46.284, 41.472, $t) @(65.484, 57.072, ($t + 15.3)))
    Add-PartOf 'REL2_RAS-0515_SUNHOLD' @(Shape-Relay @(46.284, 58.752, $t) @(65.484, 74.352, ($t + 15.3)))
    Add-PartOf 'RST1_T1107A_6x3.8x2.5MM' @(Shape-Button @(2.684, 36.632, $t) @(8.484, 40.832, ($t + 2.5)) 'smd' $cBlack)
    Add-PartOf 'U3_ESP32-WROOM-32E-N4' @((Shape-Module @(1.414, 49.176, $t) @(19.414, 68.486, ($t + 3.1)) 0.8),
        (Shape-Antenna @(1.414, 68.486, $t) @(19.414, 74.676, ($t + 0.8))))
    Add-PartOf 'U7_VS1838B' @(Shape-IrReceiver @(3.664, 14.832, $t) @(12.414, 22.082, ($t + 7.0)) '-X')
    Add-PartOf 'UEXT1_BH10S_B-D-02x5-LF' @(Shape-BoxHeader @(21.664, 8.302, $t) @(41.934, 17.352, ($t + 9.0)) (Pins-Centered @(21.664, 8.302) @(41.934, 17.352) 5 2))
    Add-PartOf 'USB-UART1_MISB-SWMM-5B-LF' @(Shape-SmallUsb @(59.704, -0.068, $t) @(67.104, 7.052, ($t + 2.6)) '-Y' 'micro')
} }

# NVIDIA Jetson Nano Developer Kit (B01: tasiyici P3449 + modul P3448). Kart 100 x 79 (Farnell veri sayfasi 3799946:
# kit 100 x 79 x 30,21). Delikler 4 x O2,75 NPTH, 86 x 58 desen; I/O kenarindan 17, sol kenardan 4 (NVIDIA Developer
# Forums "Jetson Nano Dev kit mounting holes?" 2023, P3449 PCB cizimi). Konnektor konumlari NVIDIA "Jetson Nano Developer
# Kit User Guide" (DA_09402_003) ust ve on gorunus cizimlerinden olcekle (+-2 mm, YAKLASIK); adlar kilavuzdaki etiketler.
# Govde olculeri tipik parcalardan YAKLASIK: DC jak 9 x 14 x 11, HDMI+DP yigini 17 x 16 x 14,5, USB 3.0 cift yigin
# 14,5 x 17,5 x 15,6, RJ45 16 x 21,3 x 13,5, mikro-USB 7,5 x 5 x 2,8, pin basliklari 8,5, SODIMM soketi 8. Kalinlik 1,6
# ve modul + sogutucu yigini (ust yuzey Z 28,7; alt uclarla kit yuksekligi 30,21'e yakin) YAKLASIK. J18 (M.2, modulun
# altinda) ve DS3 (LED) modellenmedi.
$boards['jetson-nano'] = @{ title = 'NVIDIA Jetson Nano Developer Kit'; parts = {
    $t = 1.6
    $pcb = B @(0, 0, 0) @(100, 79, $t) $green
    $pcb.holes = @(
        @{ x = 4; y = 17; r = 1.375 }, @{ x = 90; y = 17; r = 1.375 },
        @{ x = 4; y = 75; r = 1.375 }, @{ x = 90; y = 75; r = 1.375 }
    )
    Add-Part 'P3449_CARRIER_BOARD_PCB' @($pcb)
    Add-PartOf 'J13_Camera_Connector' @(Shape-Fpc @(2.0, 37.4, $t) @(7.5, 56.9, ($t + 5.5)))
    Add-PartOf 'J15_Fan_Header' @(Shape-Wire2Board @(72.7, 24.5, $t) @(82.1, 29.1, ($t + 7.0)) 4 2.0 '+Z')
    Add-PartOf 'J2_SODIMM_Connector' @(Shape-Sodimm @(12.1, 29.5, $t) @(84.3, 36.6, ($t + 8.0)) '+Y')
    Add-PartOf 'J25_Power_Jack' @(Shape-DcJack @(1.5, 0, $t) @(10.5, 14.0, ($t + 11.0)) '-Y' 1.0)
    Add-PartOf 'J28_Micro_B_USB' @(Shape-SmallUsb @(83.75, -1.0, $t) @(91.25, 4.0, ($t + 2.8)) '-Y' 'micro')
    Add-PartOf 'J32_USB_3.0_Type_A_stacked' @(Shape-UsbA @(32.95, -0.7, $t) @(47.45, 16.8, ($t + 15.6)) '-Y' 2 $cUsb3)
    Add-PartOf 'J33_USB_3.0_Type_A_stacked' @(Shape-UsbA @(50.35, -0.7, $t) @(64.85, 16.8, ($t + 15.6)) '-Y' 2 $cUsb3)
    Add-PartOf 'J38_POE_Power_over_Ethernet' @(Shape-Header @(93.3, 72.2, $t) @(98.4, 77.3, ($t + 8.5)) (Pins-Centered @(93.3, 72.2) @(98.4, 77.3) 2 2))
    # J40: ust siradaki pin ciftinde kopru (V); kart kenarina 0,58 mm yakin govdenin on kesiti boylece tam yukseklikte kalir
    Add-PartOf 'J40_Button_Header' @(Shape-Header @(0.58, 60.3, $t) @(5.66, 70.46, ($t + 8.5)) (Pins-Centered @(0.58, 60.3) @(5.66, 70.46) 4 2) 2.5 @(0.58, 67.92, 5.66, 70.46))
    $pins = Pins-Centered @(86.5, 20.8) @(91.58, 71.6) 20 2
    Add-PartOf 'J41_Expansion_Header' @((Shape-Header @(86.5, 20.8, $t) @(91.58, 71.6, ($t + 8.5)) $pins),
        (Shape-Under @(87.0, 21.3, -1.5) @(91.1, 71.1, 0) $pins 0.3 $green))
    Add-PartOf 'J43_Ethernet_Jack' @(Shape-Rj45 @(66.3, -0.7, $t) @(82.3, 20.6, ($t + 13.5)) '-Y')
    Add-PartOf 'J44_Serial_Port_Header' @(Shape-Header @(8.9, 62.8, $t) @(11.44, 78.04, ($t + 8.5)) (Pins-Centered @(8.9, 62.8) @(11.44, 78.04) 6 1))
    Add-PartOf 'J48_Power_Jack_USB_Power_Select_Jumper' @(Shape-Header @(1.3, 30.9, $t) @(6.38, 33.44, ($t + 8.5)) (Pins-Centered @(1.3, 30.9) @(6.38, 33.44) 2 1))
    Add-PartOf 'J501_microSD_card_slot' @(Shape-SdSlot @(47.0, 64.0, ($t + 6.1)) @(59.0, 78.5, ($t + 8.0)) '+Y' -Under)
    Add-PartOf 'J6_HDMI_Type_A_and_DP_stacked' @(Shape-Hdmi @(12.9, -0.7, $t) @(29.9, 15.3, ($t + 14.5)) '-Y' 'a-dp')
    Add-PartOf 'Jetson_Nano_module_P3448-0000_with_heatsink' @(Shape-Heatsink @(13.2, 33.5, ($t + 8.0)) @(82.8, 78.5, 28.7) 14)
} }

$targets = if ($Board -eq 'all') { @($boards.Keys) } else { @($Board) }
foreach ($id in $targets) {
    if (-not $boards.Contains($id)) { throw "Bilinmeyen kart: $id (secenekler: $($boards.Keys -join ', '))" }
    $out = Join-Path $OutDir "$id.step"
    Write-Board $out $boards[$id].title $boards[$id].parts
}
