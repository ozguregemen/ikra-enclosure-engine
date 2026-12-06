<#
.SYNOPSIS
  Ornek kart bicim yapicisi (V2.15). tools/make-sample-step.ps1 bu dosyayi nokta-kaynaklar (dot-source); yazici
  (F, Add-Entity, Add-Point, Add-Direction, Write-Board) oradadir.

  Her bilesen kutusu tek kati govde olarak yazilir ve sinir kutusu eski kutuyla birebir aynidir: kok prizma kutunun
  ayak izini doldurur; cikintilar (stud) ve cepler (pocket) kutunun icinde kalir, ebeveyn dis hattina en az 0,05 mm pay
  birakir. Kenar konnektorlerinin on yuz dis hatti tam kalir, agiz yuze oyulur. Analizin okudugu parca adi, ag sayisi ve
  ag kutulari bu yuzden degismez (web/test/samples.html bunu V2.14 kutulariyla sinar).
  Ic olculer (agiz, dil, kanatcik, pin) tipik parca cizimlerinden YAKLASIKTIR; analize girmez.
  Spec: docs/superpowers/specs/2026-12-06-sample-board-visuals-design.md
#>

# --- Onbellekler: ayni nokta, yon, vektor, duzlem ve renk kaydi bir kez yazilir (dosya kucuk kalir) ---
function Reset-ShapeCaches {
    $script:ptCache = @{}; $script:dirCache = @{}; $script:vecCache = @{}; $script:planeCache = @{}; $script:psaCache = @{}
}

function Add-Vec([int]$dir) {
    if (-not $script:vecCache.ContainsKey($dir)) { $script:vecCache[$dir] = Add-Entity "VECTOR('',#$dir,1.)" }
    return $script:vecCache[$dir]
}

# Duzlem: ayni normal ve ayni uzaklikta (n . p) olan yuzler tek PLANE kaydini paylasir (yer: ilk yuzun noktasi)
function Add-Plane([double[]]$n, [double[]]$p, [double[]]$ref) {
    $d = $n[0] * $p[0] + $n[1] * $p[1] + $n[2] * $p[2]
    $k = "$(F $n[0]),$(F $n[1]),$(F $n[2])|$(F $d)"
    if (-not $script:planeCache.ContainsKey($k)) {
        $ax = Add-Entity "AXIS2_PLACEMENT_3D('',#$(Add-Point $p),#$(Add-Direction $n),#$(Add-Direction $ref))"
        $script:planeCache[$k] = Add-Entity "PLANE('',#$ax)"
    }
    return $script:planeCache[$k]
}

function Color-Key([double[]]$rgb) { return (($rgb | ForEach-Object { F $_ }) -join ',') }

function Add-Style([int]$item, [double[]]$rgb) {
    $k = Color-Key $rgb
    if (-not $script:psaCache.ContainsKey($k)) {
        $col = Add-Entity "COLOUR_RGB('',$(F $rgb[0]),$(F $rgb[1]),$(F $rgb[2]))"
        $fasc = Add-Entity "FILL_AREA_STYLE_COLOUR('',#$col)"
        $fas = Add-Entity "FILL_AREA_STYLE('',(#$fasc))"
        $ssfa = Add-Entity "SURFACE_STYLE_FILL_AREA(#$fas)"
        $sss = Add-Entity "SURFACE_SIDE_STYLE('',(#$ssfa))"
        $ssu = Add-Entity "SURFACE_STYLE_USAGE(.BOTH.,#$sss)"
        $script:psaCache[$k] = Add-Entity "PRESENTATION_STYLE_ASSIGNMENT((#$ssu))"
    }
    $si = Add-Entity "STYLED_ITEM('color',(#$($script:psaCache[$k])),#$item)"
    $script:styled.Add($si)
}

# --- Yerel cerceve: o (dunya), ex, ey, ez sag elli. Yerel (x, y, z) -> o + x ex + y ey + z ez ---
function To-World($fr, [double]$x, [double]$y, [double]$z) {
    return @(
        ($fr.o[0] + $x * $fr.ex[0] + $y * $fr.ey[0] + $z * $fr.ez[0]),
        ($fr.o[1] + $x * $fr.ex[1] + $y * $fr.ey[1] + $z * $fr.ez[1]),
        ($fr.o[2] + $x * $fr.ex[2] + $y * $fr.ey[2] + $z * $fr.ez[2]))
}
function To-WorldVec($fr, [double]$x, [double]$y, [double]$z) {
    return @(
        ($x * $fr.ex[0] + $y * $fr.ey[0] + $z * $fr.ez[0]),
        ($x * $fr.ex[1] + $y * $fr.ey[1] + $z * $fr.ez[1]),
        ($x * $fr.ex[2] + $y * $fr.ey[2] + $z * $fr.ez[2]))
}
function Local-Of($fr, [double]$wx, [double]$wy, [double]$wz) {
    $dv = @(($wx - $fr.o[0]), ($wy - $fr.o[1]), ($wz - $fr.o[2]))
    return @(
        ($dv[0] * $fr.ex[0] + $dv[1] * $fr.ex[1] + $dv[2] * $fr.ex[2]),
        ($dv[0] * $fr.ey[0] + $dv[1] * $fr.ey[1] + $dv[2] * $fr.ey[2]),
        ($dv[0] * $fr.ez[0] + $dv[1] * $fr.ez[1] + $dv[2] * $fr.ez[2]))
}

# Kutu (mn, mx) ve on yuz: yerel z arka yuzden (0) on yuze (dep); yerel x-y on yuz merkezine gore, disaridan bakista
# x saga, y yukari (yan yuzlerde y = dunya +Z; -Under ile kartin altindaki konnektorlerde y = dunya -Z).
function Frame-Of([double[]]$mn, [double[]]$mx, [string]$front, [switch]$Under) {
    $c = @((($mn[0] + $mx[0]) / 2), (($mn[1] + $mx[1]) / 2), (($mn[2] + $mx[2]) / 2))
    switch ($front) {
        '+Z' { $ez = @(0, 0, 1);  $ey = @(0, 1, 0); $o = @($c[0], $c[1], $mn[2]); $dep = $mx[2] - $mn[2]; $wid = $mx[0] - $mn[0]; $hei = $mx[1] - $mn[1] }
        '-Z' { $ez = @(0, 0, -1); $ey = @(0, 1, 0); $o = @($c[0], $c[1], $mx[2]); $dep = $mx[2] - $mn[2]; $wid = $mx[0] - $mn[0]; $hei = $mx[1] - $mn[1] }
        '-X' { $ez = @(-1, 0, 0); $ey = @(0, 0, 1); $o = @($mx[0], $c[1], $c[2]); $dep = $mx[0] - $mn[0]; $wid = $mx[1] - $mn[1]; $hei = $mx[2] - $mn[2] }
        '+X' { $ez = @(1, 0, 0);  $ey = @(0, 0, 1); $o = @($mn[0], $c[1], $c[2]); $dep = $mx[0] - $mn[0]; $wid = $mx[1] - $mn[1]; $hei = $mx[2] - $mn[2] }
        '-Y' { $ez = @(0, -1, 0); $ey = @(0, 0, 1); $o = @($c[0], $mx[1], $c[2]); $dep = $mx[1] - $mn[1]; $wid = $mx[0] - $mn[0]; $hei = $mx[2] - $mn[2] }
        '+Y' { $ez = @(0, 1, 0);  $ey = @(0, 0, 1); $o = @($c[0], $mn[1], $c[2]); $dep = $mx[1] - $mn[1]; $wid = $mx[0] - $mn[0]; $hei = $mx[2] - $mn[2] }
        default { throw "Bilinmeyen on yuz: $front" }
    }
    if ($Under -and $front -notmatch 'Z') { $ey = @(0, 0, -1) }
    $ex = @(($ey[1] * $ez[2] - $ey[2] * $ez[1]), ($ey[2] * $ez[0] - $ey[0] * $ez[2]), ($ey[0] * $ez[1] - $ey[1] * $ez[0]))
    return @{ o = $o; ex = $ex; ey = $ey; ez = $ez; dep = $dep; wid = $wid; hei = $hei }
}

# --- Donguler: kenar listesi. L: dogru, A: yay (merkez c, r, ccw), C: tam daire (tek kenar, dikis noktasi s = e) ---
function Loop-Poly([object[]]$pts) {
    $lst = New-Object System.Collections.ArrayList
    for ($i = 0; $i -lt $pts.Count; $i++) {
        $a = $pts[$i]; $b = $pts[($i + 1) % $pts.Count]
        [void]$lst.Add(@{ t = 'L'; s = @([double]$a[0], [double]$a[1]); e = @([double]$b[0], [double]$b[1]) })
    }
    return ,($lst.ToArray())
}
function Loop-Rect([double]$cx, [double]$cy, [double]$w, [double]$h) {
    $x0 = $cx - $w / 2; $x1 = $cx + $w / 2; $y0 = $cy - $h / 2; $y1 = $cy + $h / 2
    $lp = Loop-Poly @(@($x0, $y0), @($x1, $y0), @($x1, $y1), @($x0, $y1))
    return ,$lp
}
function Loop-Circle([double]$cx, [double]$cy, [double]$r) {
    $seg = @{ t = 'C'; s = @(($cx + $r), $cy); e = @(($cx + $r), $cy); c = @($cx, $cy); r = $r; ccw = $true }
    return ,@($seg)
}
function Loop-RoundRect([double]$cx, [double]$cy, [double]$w, [double]$h, [double]$r) {
    $x0 = $cx - $w / 2; $x1 = $cx + $w / 2; $y0 = $cy - $h / 2; $y1 = $cy + $h / 2
    $segs = @(
        @{ t = 'L'; s = @(($x0 + $r), $y0); e = @(($x1 - $r), $y0) },
        @{ t = 'A'; s = @(($x1 - $r), $y0); e = @($x1, ($y0 + $r)); c = @(($x1 - $r), ($y0 + $r)); r = $r; ccw = $true },
        @{ t = 'L'; s = @($x1, ($y0 + $r)); e = @($x1, ($y1 - $r)) },
        @{ t = 'A'; s = @($x1, ($y1 - $r)); e = @(($x1 - $r), $y1); c = @(($x1 - $r), ($y1 - $r)); r = $r; ccw = $true },
        @{ t = 'L'; s = @(($x1 - $r), $y1); e = @(($x0 + $r), $y1) },
        @{ t = 'A'; s = @(($x0 + $r), $y1); e = @($x0, ($y1 - $r)); c = @(($x0 + $r), ($y1 - $r)); r = $r; ccw = $true },
        @{ t = 'L'; s = @($x0, ($y1 - $r)); e = @($x0, ($y0 + $r)) },
        @{ t = 'A'; s = @($x0, ($y0 + $r)); e = @(($x0 + $r), $y0); c = @(($x0 + $r), ($y0 + $r)); r = $r; ccw = $true }
    )
    $lst = New-Object System.Collections.ArrayList
    foreach ($sg in $segs) {
        if ($sg.t -eq 'L' -and ([Math]::Abs($sg.s[0] - $sg.e[0]) + [Math]::Abs($sg.s[1] - $sg.e[1])) -lt 1e-6) { continue }
        [void]$lst.Add($sg)
    }
    return ,($lst.ToArray())
}
# Yuvarlak gorunen bicim: uclarda 0,1 mm duzluk birakan yuvarlatilmis dikdortgen (en uc noktalar duzlemde kalir)
function Loop-Round([double]$cx, [double]$cy, [double]$w, [double]$h) {
    $lp = Loop-RoundRect $cx $cy $w $h ([Math]::Min($w, $h) / 2 - 0.05)
    return ,$lp
}
function Loop-Reverse([object[]]$loop) {
    $lst = New-Object System.Collections.ArrayList
    for ($i = $loop.Count - 1; $i -ge 0; $i--) {
        $sg = $loop[$i]
        $n = @{ t = $sg.t; s = $sg.e; e = $sg.s }
        if ($sg.t -ne 'L') { $n.c = $sg.c; $n.r = $sg.r; $n.ccw = (-not $sg.ccw) }
        [void]$lst.Add($n)
    }
    return ,($lst.ToArray())
}

# --- Topoloji ---
function New-EdgeCurve($fr, $sg, [double]$z, [int]$va, [int]$vb) {
    if ($sg.t -eq 'L') {
        $p0 = To-World $fr $sg.s[0] $sg.s[1] $z
        $p1 = To-World $fr $sg.e[0] $sg.e[1] $z
        $dv = @(($p1[0] - $p0[0]), ($p1[1] - $p0[1]), ($p1[2] - $p0[2]))
        $len = [Math]::Sqrt($dv[0] * $dv[0] + $dv[1] * $dv[1] + $dv[2] * $dv[2])
        $dir = Add-Direction @(($dv[0] / $len), ($dv[1] / $len), ($dv[2] / $len))
        $line = Add-Entity "LINE('',#$(Add-Point $p0),#$(Add-Vec $dir))"
        return Add-Entity "EDGE_CURVE('',#$va,#$vb,#$line,.T.)"
    }
    $ax = Add-Entity "AXIS2_PLACEMENT_3D('',#$(Add-Point (To-World $fr $sg.c[0] $sg.c[1] $z)),#$(Add-Direction $fr.ez),#$(Add-Direction $fr.ex))"
    $circ = Add-Entity "CIRCLE('',#$ax,$(F $sg.r))"
    $sense = if ($sg.ccw) { '.T.' } else { '.F.' }
    return Add-Entity "EDGE_CURVE('',#$va,#$vb,#$circ,$sense)"
}

# Dongunun zLo..zHi prizmasi: alt/ust koseler, alt/ust kenarlar, dikey kenarlar (alt -> ust)
function New-LoopPrism($fr, [object[]]$loop, [double]$zLo, [double]$zHi) {
    $n = $loop.Count
    $vB = @(); $vT = @()
    foreach ($sg in $loop) {
        $vB += (Add-Entity "VERTEX_POINT('',#$(Add-Point (To-World $fr $sg.s[0] $sg.s[1] $zLo)))")
        $vT += (Add-Entity "VERTEX_POINT('',#$(Add-Point (To-World $fr $sg.s[0] $sg.s[1] $zHi)))")
    }
    $eB = @(); $eT = @(); $eV = @()
    $up = Add-Vec (Add-Direction $fr.ez)
    for ($i = 0; $i -lt $n; $i++) {
        $j = ($i + 1) % $n
        $sg = $loop[$i]
        $eB += (New-EdgeCurve $fr $sg $zLo $vB[$i] $vB[$j])
        $eT += (New-EdgeCurve $fr $sg $zHi $vT[$i] $vT[$j])
        $line = Add-Entity "LINE('',#$(Add-Point (To-World $fr $sg.s[0] $sg.s[1] $zLo)),#$up)"
        $eV += (Add-Entity "EDGE_CURVE('',#$($vB[$i]),#$($vT[$i]),#$line,.T.)")
    }
    return @{ loop = $loop; fr = $fr; zLo = $zLo; zHi = $zHi; vB = $vB; vT = $vT; eB = $eB; eT = $eT; eV = $eV }
}

# Yan yuzler: dongu yonunun sagi disari (CCW dis dongu: disa; CW cep: bosluga). $sides: kok dongunun dogru kenarlarina
# @{ <kenar sirasi> = dugum } ile cep/cikinti; yan yuz cercevesinde x kenar boyunca (disaridan bakista saga), y kok
# ez yonunde (kok tabanindan), z disa.
function Add-SideFaces($ls, $faces, $colors, [double[]]$rgb, $sides) {
    $fr = $ls.fr; $loop = $ls.loop; $n = $loop.Count
    for ($i = 0; $i -lt $n; $i++) {
        $j = ($i + 1) % $n
        $sg = $loop[$i]
        $o1 = Add-Entity "ORIENTED_EDGE('',*,*,#$($ls.eB[$i]),.T.)"
        $o2 = Add-Entity "ORIENTED_EDGE('',*,*,#$($ls.eV[$j]),.T.)"
        $o3 = Add-Entity "ORIENTED_EDGE('',*,*,#$($ls.eT[$i]),.F.)"
        $o4 = Add-Entity "ORIENTED_EDGE('',*,*,#$($ls.eV[$i]),.F.)"
        $el = Add-Entity "EDGE_LOOP('',(#$o1,#$o2,#$o3,#$o4))"
        $fb = Add-Entity "FACE_OUTER_BOUND('',#$el,.T.)"
        if ($sg.t -eq 'L') {
            $dx = $sg.e[0] - $sg.s[0]; $dy = $sg.e[1] - $sg.s[1]; $len = [Math]::Sqrt($dx * $dx + $dy * $dy)
            $nW = To-WorldVec $fr ($dy / $len) (-$dx / $len) 0
            $tW = To-WorldVec $fr ($dx / $len) ($dy / $len) 0
            $p0 = To-World $fr $sg.s[0] $sg.s[1] $ls.zLo
            $pl = Add-Plane $nW $p0 $tW
            $bounds = @("#$fb")
            if ($null -ne $sides -and $sides.ContainsKey($i)) {
                $sf = @{ o = $p0; ex = $tW; ey = $fr.ez; ez = $nW }
                foreach ($il in (Build-Children $sf $sides[$i] 0 $faces $colors)) { $bounds += "#$(Add-Entity "FACE_BOUND('',#$il,.T.)")" }
            }
            [void]$faces.Add((Add-Entity "ADVANCED_FACE('',($($bounds -join ',')),#$pl,.T.)")); [void]$colors.Add($rgb)
        }
        else {
            $ax = Add-Entity "AXIS2_PLACEMENT_3D('',#$(Add-Point (To-World $fr $sg.c[0] $sg.c[1] $ls.zLo)),#$(Add-Direction $fr.ez),#$(Add-Direction $fr.ex))"
            $cyl = Add-Entity "CYLINDRICAL_SURFACE('',#$ax,$(F $sg.r))"
            $sense = if ($sg.ccw) { '.T.' } else { '.F.' }
            [void]$faces.Add((Add-Entity "ADVANCED_FACE('',(#$fb),#$cyl,$sense)")); [void]$colors.Add($rgb)
        }
    }
}

function Bound-Top($ls) {
    $oe = foreach ($id in $ls.eT) { Add-Entity "ORIENTED_EDGE('',*,*,#$id,.T.)" }
    $refs = (@($oe) | ForEach-Object { "#$_" }) -join ','
    return Add-Entity "EDGE_LOOP('',($refs))"
}
function Bound-BotRev($ls) {
    $eb = @($ls.eB)
    $oe = for ($i = $eb.Count - 1; $i -ge 0; $i--) { Add-Entity "ORIENTED_EDGE('',*,*,#$($eb[$i]),.F.)" }
    $refs = (@($oe) | ForEach-Object { "#$_" }) -join ','
    return Add-Entity "EDGE_LOOP('',($refs))"
}
function Add-PlaneFace($fr, [double]$z, [bool]$up, [int]$outerLoop, [object[]]$innerLoops) {
    $nrm = if ($up) { $fr.ez } else { @((-$fr.ez[0]), (-$fr.ez[1]), (-$fr.ez[2])) }
    $pl = Add-Plane $nrm (To-World $fr 0 0 $z) $fr.ex
    $b = @("#$(Add-Entity "FACE_OUTER_BOUND('',#$outerLoop,.T.)")")
    foreach ($il in @($innerLoops)) { if ($null -ne $il) { $b += "#$(Add-Entity "FACE_BOUND('',#$il,.T.)")" } }
    return Add-Entity "ADVANCED_FACE('',($($b -join ',')),#$pl,.T.)"
}

# Ozellik agaci: dugum @{ loop (CCW); h; rgb; top; wall; studs; pockets }. Cikintinin yanlari rgb, ustu top (yoksa rgb);
# cebin tabani rgb, duvarlari wall (yoksa rgb). zSurf: dugumun ust yuzu (ya da cep tabani). Doner: o yuzun ic donguleri.
function Build-Children($fr, $node, [double]$zSurf, $faces, $colors) {
    $inner = New-Object System.Collections.ArrayList
    foreach ($s in @($node.studs)) {
        if ($null -eq $s) { continue }
        $ls = New-LoopPrism $fr $s.loop $zSurf ($zSurf + $s.h)
        [void]$inner.Add((Bound-BotRev $ls))
        Add-SideFaces $ls $faces $colors $s.rgb $null
        $sub = Build-Children $fr $s ($zSurf + $s.h) $faces $colors
        $topRgb = if ($null -ne $s.top) { $s.top } else { $s.rgb }
        [void]$faces.Add((Add-PlaneFace $fr ($zSurf + $s.h) $true (Bound-Top $ls) $sub)); [void]$colors.Add($topRgb)
    }
    foreach ($p in @($node.pockets)) {
        if ($null -eq $p) { continue }
        $cw = Loop-Reverse $p.loop
        $ls = New-LoopPrism $fr $cw ($zSurf - $p.h) $zSurf
        [void]$inner.Add((Bound-Top $ls))
        $wallRgb = if ($null -ne $p.wall) { $p.wall } else { $p.rgb }
        Add-SideFaces $ls $faces $colors $wallRgb $null
        $sub = Build-Children $fr $p ($zSurf - $p.h) $faces $colors
        [void]$faces.Add((Add-PlaneFace $fr ($zSurf - $p.h) $true (Bound-BotRev $ls) $sub)); [void]$colors.Add($p.rgb)
    }
    return ,($inner.ToArray())
}

# Kok govde: yerel z 0..dep prizma ve agaci. Govde rengi kati govdeye, farkli renkli yuzlere ayrica yazilir.
# $name gecicidir; Add-PartOf govdeyi parca adiyla yeniden adlandirir.
function Add-Body([string]$name, $fr, $node, [double]$dep) {
    $faces = New-Object System.Collections.ArrayList
    $colors = New-Object System.Collections.ArrayList
    $ls = New-LoopPrism $fr $node.loop 0 $dep
    Add-SideFaces $ls $faces $colors $node.rgb $node.sides
    $topInner = Build-Children $fr $node $dep $faces $colors
    $topRgb = if ($null -ne $node.top) { $node.top } else { $node.rgb }
    [void]$faces.Add((Add-PlaneFace $fr $dep $true (Bound-Top $ls) $topInner)); [void]$colors.Add($topRgb)
    [void]$faces.Add((Add-PlaneFace $fr 0 $false (Bound-BotRev $ls) @())); [void]$colors.Add($node.rgb)
    return Close-Solid $name $faces $colors $node.rgb
}

# Kabuk ve kati; govde rengi katiya, farkli renkli yuzlere ayrica
function Close-Solid([string]$name, $faces, $colors, [double[]]$baseRgb) {
    $refs = ($faces | ForEach-Object { "#$_" }) -join ','
    $shell = Add-Entity "CLOSED_SHELL('',($refs))"
    $solid = Add-Entity "MANIFOLD_SOLID_BREP('$name',#$shell)"
    Add-Style $solid $baseRgb
    $base = Color-Key $baseRgb
    for ($k = 0; $k -lt $faces.Count; $k++) {
        if ((Color-Key $colors[$k]) -ne $base) { Add-Style $faces[$k] $colors[$k] }
    }
    return $solid
}

# Boyunlu govde (SMA, ses jaki): arkada tam dikdortgen govde (yerel z 0..za), onde ayni uclara uzanan yuvarlak boyun
# (Loop-Round, za..dep). Boynun uc duzlukleri govdenin yan yuzleriyle ayni duzlemde ve ayni kenarlari paylasir; boylece
# kart kenarinin otesindeki her kesit kutunun tam dikdortgenidir (port analizi). Govdenin on yuzu boynun disinda dort
# kose yuzune ayrilir. $front: boyun on yuzunun cep ve cikintilari (dugum: studs, pockets).
function Add-NeckBody([string]$name, $fr, [double[]]$bodyRgb, [double[]]$neckRgb, [double]$za, $front) {
    $W = $fr.wid; $H = $fr.hei; $dep = $fr.dep
    $r = [Math]::Min($W, $H) / 2 - 0.05
    $x0 = -$W / 2; $x1 = $W / 2; $y0 = -$H / 2; $y1 = $H / 2
    # Govde dongusu: dikdortgen, kenarlar boyun duzluklerinin uclarinda bolunur (12 kenar, sol alt koseden CCW)
    $pts = @(@($x0, $y0), @(($x0 + $r), $y0), @(($x1 - $r), $y0), @($x1, $y0), @($x1, ($y0 + $r)), @($x1, ($y1 - $r)),
        @($x1, $y1), @(($x1 - $r), $y1), @(($x0 + $r), $y1), @($x0, $y1), @($x0, ($y1 - $r)), @($x0, ($y0 + $r)))
    $la = New-LoopPrism $fr (Loop-Poly $pts) 0 $za
    $nb = Loop-RoundRect 0 0 $W $H $r
    if ($nb.Count -ne 8) { throw "Boyun dongusu 8 kenar olmali ($($nb.Count))" }
    $startIdx = @(1, 2, 4, 5, 7, 8, 10, 11)
    $flatEdge = @{ 0 = 1; 2 = 4; 4 = 7; 6 = 10 }
    $vT = @(); $eB = @(); $eT = @(); $eV = @()
    foreach ($sg in $nb) { $vT += (Add-Entity "VERTEX_POINT('',#$(Add-Point (To-World $fr $sg.s[0] $sg.s[1] $dep)))") }
    $up = Add-Vec (Add-Direction $fr.ez)
    for ($i = 0; $i -lt 8; $i++) {
        $j = ($i + 1) % 8
        $sg = $nb[$i]
        $va = $la.vT[$startIdx[$i]]; $vb = $la.vT[$startIdx[$j]]
        if ($flatEdge.ContainsKey($i)) { $eB += $la.eT[$flatEdge[$i]] } else { $eB += (New-EdgeCurve $fr $sg $za $va $vb) }
        $eT += (New-EdgeCurve $fr $sg $dep $vT[$i] $vT[$j])
        $line = Add-Entity "LINE('',#$(Add-Point (To-World $fr $sg.s[0] $sg.s[1] $za)),#$up)"
        $eV += (Add-Entity "EDGE_CURVE('',#$va,#$($vT[$i]),#$line,.T.)")
    }
    $lb = @{ loop = $nb; fr = $fr; zLo = $za; zHi = $dep; eB = $eB; eT = $eT; eV = $eV }
    $faces = New-Object System.Collections.ArrayList
    $colors = New-Object System.Collections.ArrayList
    Add-SideFaces $la $faces $colors $bodyRgb $null
    Add-SideFaces $lb $faces $colors $neckRgb $null
    for ($c = 0; $c -lt 4; $c++) {
        $a1 = 3 * $c + 2; $a2 = (3 * $c + 3) % 12; $arc = 2 * $c + 1
        $o1 = Add-Entity "ORIENTED_EDGE('',*,*,#$($la.eT[$a1]),.T.)"
        $o2 = Add-Entity "ORIENTED_EDGE('',*,*,#$($la.eT[$a2]),.T.)"
        $o3 = Add-Entity "ORIENTED_EDGE('',*,*,#$($eB[$arc]),.F.)"
        $el = Add-Entity "EDGE_LOOP('',(#$o1,#$o2,#$o3))"
        [void]$faces.Add((Add-PlaneFace $fr $za $true $el @())); [void]$colors.Add($bodyRgb)
    }
    $topInner = Build-Children $fr $front $dep $faces $colors
    [void]$faces.Add((Add-PlaneFace $fr $dep $true (Bound-Top $lb) $topInner)); [void]$colors.Add($neckRgb)
    [void]$faces.Add((Add-PlaneFace $fr 0 $false (Bound-BotRev $la) @())); [void]$colors.Add($bodyRgb)
    return Close-Solid $name $faces $colors $bodyRgb
}

# Hazir katilardan parca (urun); katilar parca adini alir (eski uretecteki gibi)
function Add-PartOf([string]$name, [object[]]$solids) {
    foreach ($s in $solids) {
        $script:lines[$s - 1] = $script:lines[$s - 1] -replace "MANIFOLD_SOLID_BREP\('[^']*'", "MANIFOLD_SOLID_BREP('$name'"
    }
    $ax = Add-Entity "AXIS2_PLACEMENT_3D('',#$(Add-Point @(0, 0, 0)),#$(Add-Direction @(0, 0, 1)),#$(Add-Direction @(1, 0, 0)))"
    $items = (@("#$ax") + @($solids | ForEach-Object { "#$_" })) -join ','
    $absr = Add-Entity "ADVANCED_BREP_SHAPE_REPRESENTATION('',($items),#$($script:ctx))"
    $p = Add-Entity "PRODUCT('$name','$name','',(#$($script:prodCtx)))"
    $null = Add-Entity "PRODUCT_RELATED_PRODUCT_CATEGORY('part',`$,(#$p))"
    $pdf = Add-Entity "PRODUCT_DEFINITION_FORMATION('','',#$p)"
    $pd = Add-Entity "PRODUCT_DEFINITION('design','',#$pdf,#$($script:pdCtx))"
    $pds = Add-Entity "PRODUCT_DEFINITION_SHAPE('','',#$pd)"
    $null = Add-Entity "SHAPE_DEFINITION_REPRESENTATION(#$pds,#$absr)"
}

# --- Pin konumlari (dunya x, y) ---
function Pins-Grid([double]$x0, [double]$y0, [int]$nx, [int]$ny, [double]$dx = 2.54, [double]$dy = 2.54) {
    $r = New-Object System.Collections.ArrayList
    for ($j = 0; $j -lt $ny; $j++) { for ($i = 0; $i -lt $nx; $i++) { [void]$r.Add(@(($x0 + $dx * $i), ($y0 + $dy * $j))) } }
    return ,($r.ToArray())
}
# nl pin kutunun uzun kenari boyunca, ns kisa kenar boyunca; izgara kutunun ortasinda
function Pins-Centered([double[]]$mn, [double[]]$mx, [int]$nl, [int]$ns, [double]$pitch = 2.54) {
    $cx = ($mn[0] + $mx[0]) / 2; $cy = ($mn[1] + $mx[1]) / 2
    if (($mx[0] - $mn[0]) -ge ($mx[1] - $mn[1])) { $nx = $nl; $ny = $ns } else { $nx = $ns; $ny = $nl }
    $g = Pins-Grid ($cx - ($nx - 1) * $pitch / 2) ($cy - ($ny - 1) * $pitch / 2) $nx $ny $pitch $pitch
    return ,$g
}
# Pinin (kare, kenar size) kutunun icinde 0,05 payla kalmasi icin merkezi iceri kaydirilir
function Clamp-Pins([object[]]$pins, [double[]]$mn, [double[]]$mx, [double]$size) {
    $m = 0.05 + $size / 2
    $r = New-Object System.Collections.ArrayList
    foreach ($p in $pins) {
        $x = [Math]::Min([Math]::Max($p[0], ($mn[0] + $m)), ($mx[0] - $m))
        $y = [Math]::Min([Math]::Max($p[1], ($mn[1] + $m)), ($mx[1] - $m))
        [void]$r.Add(@($x, $y))
    }
    return ,($r.ToArray())
}

# --- Renkler (malzemeye gore; kart renkleri make-sample-step.ps1'de) ---
$cMetal = @(0.74, 0.75, 0.78); $cMetalIn = @(0.36, 0.37, 0.40); $cWhite = @(0.93, 0.93, 0.91)
$cBlack = @(0.10, 0.10, 0.11); $cHole = @(0.03, 0.03, 0.035); $cGold = @(0.85, 0.70, 0.32)
$cChip = @(0.17, 0.17, 0.18); $cAlu = @(0.82, 0.83, 0.86); $cSolder = @(0.78, 0.79, 0.81)
$cMark = @(0.26, 0.26, 0.27); $cShieldMark = @(0.62, 0.63, 0.66); $cModule = @(0.05, 0.38, 0.42)
$cSleeve = @(0.16, 0.24, 0.48); $cTerminal = @(0.10, 0.55, 0.55); $cFerrite = @(0.22, 0.22, 0.24)
$cCopper = @(0.70, 0.42, 0.20); $cLedRed = @(0.85, 0.15, 0.12); $cLedYellow = @(0.95, 0.78, 0.20)
$cLedGreen = @(0.25, 0.80, 0.35); $cSubstrate = @(0.14, 0.20, 0.14); $cUsb3 = @(0.10, 0.30, 0.75)
$cCapBlue = @(0.15, 0.35, 0.80); $cRelay = @(0.16, 0.30, 0.62); $cLens = @(0.22, 0.22, 0.26)
$cHeatsink = @(0.12, 0.12, 0.13); $cLedIr = @(0.30, 0.38, 0.62)

# =====================================================================================================================
# Bilesen bicimleri: her biri tek kati dondurur; kutusu verilen (mn, mx) kutusudur.
# =====================================================================================================================

# Disi soket: siyah govde, her pin icin 1,0 mm kare delik
function Shape-Socket([double[]]$mn, [double[]]$mx, [object[]]$pins) {
    $fr = Frame-Of $mn $mx '+Z'
    $depth = [Math]::Min(6.0, $fr.dep - 1.0)
    $pk = foreach ($p in $pins) {
        $lc = Local-Of $fr $p[0] $p[1] $mn[2]
        @{ loop = (Loop-Rect $lc[0] $lc[1] 1.0 1.0); h = $depth; rgb = $cHole; wall = $cBlack }
    }
    $node = @{ loop = (Loop-Rect 0 0 $fr.wid $fr.hei); rgb = $cBlack; pockets = @($pk) }
    return Add-Body 'socket' $fr $node $fr.dep
}

# Erkek pin basligi: plastik taban (baseH), tek tek 0,64 mm kare altin pin kutu ustune kadar. jumper (dunya x0, y0, x1,
# y1): o dikdortgendeki pinlerin yerine kutu ustune kadar siyah kopru (kutunun icinde 0,05 payla)
function Shape-Header([double[]]$mn, [double[]]$mx, [object[]]$pins, [double]$baseH = 2.5, [double[]]$jumper = $null) {
    $fr = Frame-Of $mn $mx '+Z'
    $st = New-Object System.Collections.ArrayList
    foreach ($p in $pins) {
        if ($null -ne $jumper -and $p[0] -gt $jumper[0] -and $p[0] -lt $jumper[2] -and $p[1] -gt $jumper[1] -and $p[1] -lt $jumper[3]) { continue }
        $lc = Local-Of $fr $p[0] $p[1] $mn[2]
        [void]$st.Add(@{ loop = (Loop-Rect $lc[0] $lc[1] 0.64 0.64); h = ($fr.dep - $baseH); rgb = $cGold })
    }
    if ($null -ne $jumper) {
        $j0 = Local-Of $fr ([Math]::Max($jumper[0], ($mn[0] + 0.05))) ([Math]::Max($jumper[1], ($mn[1] + 0.05))) $mn[2]
        $j1 = Local-Of $fr ([Math]::Min($jumper[2], ($mx[0] - 0.05))) ([Math]::Min($jumper[3], ($mx[1] - 0.05))) $mn[2]
        [void]$st.Add(@{ loop = (Loop-Rect (($j0[0] + $j1[0]) / 2) (($j0[1] + $j1[1]) / 2) ($j1[0] - $j0[0]) ($j1[1] - $j0[1])); h = ($fr.dep - $baseH); rgb = $cBlack })
    }
    $node = @{ loop = (Loop-Rect 0 0 $fr.wid $fr.hei); rgb = $cBlack; studs = $st.ToArray() }
    return Add-Body 'header' $fr $node $baseH
}

# Kart alti uclar (ikinci kutular): ust yuzden asagi ince kok serit (kart renginde; kart icindeyse gorunmez) ve
# tek tek pin. Pin kenari kutuya sigacak kadar kuculur, merkezler kutunun icine kaydirilir.
function Shape-Under([double[]]$mn, [double[]]$mx, [object[]]$pins, [double]$rootT, [double[]]$rootRgb, [double[]]$pinRgb = $cSolder, [double]$pinSize = 0.64) {
    $fr = Frame-Of $mn $mx '-Z'
    $sz = [Math]::Min($pinSize, ([Math]::Min($fr.wid, $fr.hei) - 0.1))
    $st = foreach ($p in (Clamp-Pins $pins $mn $mx $sz)) {
        $lc = Local-Of $fr $p[0] $p[1] $mx[2]
        @{ loop = (Loop-Rect $lc[0] $lc[1] $sz $sz); h = ($fr.dep - $rootT); rgb = $pinRgb }
    }
    $node = @{ loop = (Loop-Rect 0 0 $fr.wid $fr.hei); rgb = $rootRgb; studs = @($st) }
    return Add-Body 'under' $fr $node $rootT
}

# USB-B: metal kabuk, pahli agiz, icinde beyaz dil
function Shape-UsbB([double[]]$mn, [double[]]$mx, [string]$front) {
    $fr = Frame-Of $mn $mx $front
    $mw = 8.6; $mh = 7.9; $ch = 1.4; $my = 0.4
    $mouth = Loop-Poly @(@((-$mw / 2), ($my - $mh / 2)), @(($mw / 2), ($my - $mh / 2)), @(($mw / 2), ($my + $mh / 2 - $ch)), @(($mw / 2 - $ch), ($my + $mh / 2)), @((-$mw / 2 + $ch), ($my + $mh / 2)), @((-$mw / 2), ($my + $mh / 2 - $ch)))
    $tongue = @{ loop = (Loop-Rect 0 ($my - 0.9) 5.4 2.6); h = 7.6; rgb = $cWhite }
    $pocket = @{ loop = $mouth; h = 9.0; rgb = $cMetalIn; studs = @($tongue) }
    $node = @{ loop = (Loop-Rect 0 0 $fr.wid $fr.hei); rgb = $cMetal; pockets = @($pocket) }
    return Add-Body 'usb-b' $fr $node $fr.dep
}

# DC jak: siyah govde, yuvarlak agiz (ekseni on yuz merkezinden axisUp yukarida), ortada metal pim
function Shape-DcJack([double[]]$mn, [double[]]$mx, [string]$front, [double]$axisUp, [switch]$Under) {
    $fr = Frame-Of $mn $mx $front -Under:$Under
    $r = [Math]::Min(3.2, ([Math]::Min($fr.wid, $fr.hei) / 2 - 0.4))
    $pin = @{ loop = (Loop-Circle 0 $axisUp ($r * 0.32)); h = ([Math]::Min(9.5, $fr.dep - 1.0) - 2.0); rgb = $cMetal }
    $pocket = @{ loop = (Loop-Circle 0 $axisUp $r); h = [Math]::Min(9.5, $fr.dep - 1.0); rgb = $cHole; wall = $cHole; studs = @($pin) }
    $node = @{ loop = (Loop-Rect 0 0 $fr.wid $fr.hei); rgb = $cBlack; pockets = @($pocket) }
    return Add-Body 'dc-jack' $fr $node $fr.dep
}

# Soketli DIP: soket tabani (baseH), ustunde cip (1. pin isareti) ve iki yanda tabandan yukselen bacaklar
# (cipe 0,1, dis hatta 0,05 pay)
function Shape-Dip([double[]]$mn, [double[]]$mx, [double]$baseH, [int]$legsPerSide) {
    $fr = Frame-Of $mn $mx '+Z'
    $cw = $fr.wid - 1.2; $chh = $fr.hei - 0.8
    $dimple = @{ loop = (Loop-Circle (-$cw / 2 + 1.4) 0 0.55); h = 0.3; rgb = $cMark }
    $studs = New-Object System.Collections.ArrayList
    [void]$studs.Add(@{ loop = (Loop-Rect 0 0 $cw $chh); h = ($fr.dep - $baseH); rgb = $cChip; pockets = @($dimple) })
    $g0 = $chh / 2 + 0.1; $g1 = $fr.hei / 2 - 0.05
    $legT = $g1 - $g0; $legY = ($g0 + $g1) / 2
    for ($k = 0; $k -lt $legsPerSide; $k++) {
        $x = ($k - ($legsPerSide - 1) / 2) * 2.54
        foreach ($sy in @(-1, 1)) { [void]$studs.Add(@{ loop = (Loop-Rect $x ($sy * $legY) 0.5 $legT); h = 1.6; rgb = $cMetal }) }
    }
    $node = @{ loop = (Loop-Rect 0 0 $fr.wid $fr.hei); rgb = $cBlack; studs = $studs.ToArray() }
    return Add-Body 'dip' $fr $node $baseH
}

# Buton. tact-metal: metal govde ve siyah yuvarlak dugme (UNO reset). smd / tht: plastik govde (bodyRgb), ustte metal
# kapak ve yuvarlak dugme (capRgb; verilmezse govde renginde); tht 6 x 6 dokunmatik anahtar, dugmesi daha yuksek
function Shape-Button([double[]]$mn, [double[]]$mx, [string]$kind = 'tact-metal', [double[]]$bodyRgb = $cBlack, [double[]]$capRgb = $null) {
    $fr = Frame-Of $mn $mx '+Z'
    if ($kind -eq 'tact-metal') {
        $act = @{ loop = (Loop-Circle 0 0 1.3); h = 1.2; rgb = $cBlack }
        $node = @{ loop = (Loop-Rect 0 0 $fr.wid $fr.hei); rgb = $cMetal; studs = @($act) }
        return Add-Body 'button' $fr $node ($fr.dep - 1.2)
    }
    switch ($kind) {
        'smd' { $actH = [Math]::Min(0.6, $fr.dep * 0.3); $plateH = 0.15; $ar = 0.28 }
        'tht' { $actH = [Math]::Min(1.5, $fr.dep * 0.3); $plateH = 0.3; $ar = 0.27 }
        default { throw "Bilinmeyen buton: $kind" }
    }
    $actRgb = if ($null -ne $capRgb) { $capRgb } else { $bodyRgb }
    $act = @{ loop = (Loop-Circle 0 0 ([Math]::Min($fr.wid, $fr.hei) * $ar)); h = $actH; rgb = $actRgb }
    $plate = @{ loop = (Loop-Rect 0 0 ($fr.wid - 0.3) ($fr.hei - 0.3)); h = $plateH; rgb = $cMetal; studs = @($act) }
    $node = @{ loop = (Loop-Rect 0 0 $fr.wid $fr.hei); rgb = $bodyRgb; studs = @($plate) }
    return Add-Body 'button' $fr $node ($fr.dep - $actH - $plateH)
}

# Duz kutu: ayrinti gerekmeyen ikinci kutular (ornegin kartin altindaki baslik tabani)
function Shape-Box([double[]]$mn, [double[]]$mx, [double[]]$rgb) {
    $fr = Frame-Of $mn $mx '+Z'
    return Add-Body 'box' $fr @{ loop = (Loop-Rect 0 0 $fr.wid $fr.hei); rgb = $rgb } $fr.dep
}

# USB-C: uclari yuvarlak metal kabuk (kesit tam uca uzanir), ayni bicimde agiz (8,34 x 2,56) ve siyah dil (6,6 x 0,7,
# agizdan 0,6 geride)
function Shape-UsbC([double[]]$mn, [double[]]$mx, [string]$front, [switch]$Under) {
    $fr = Frame-Of $mn $mx $front -Under:$Under
    $mw = [Math]::Min(8.34, $fr.wid - 0.4); $mh = [Math]::Min(2.56, $fr.hei - 0.4)
    $depth = $fr.dep - 1.0
    $tongue = @{ loop = (Loop-Rect 0 0 ([Math]::Min(6.6, $mw - 1.2)) 0.7); h = ($depth - 0.6); rgb = $cBlack }
    $mouth = @{ loop = (Loop-Round 0 0 $mw $mh); h = $depth; rgb = $cHole; wall = $cMetalIn; studs = @($tongue) }
    $node = @{ loop = (Loop-Round 0 0 $fr.wid $fr.hei); rgb = $cMetal; pockets = @($mouth) }
    return Add-Body 'usb-c' $fr $node $fr.dep
}

# Mikro / mini USB: metal kabuk (tam dikdortgen), alt koseleri pahli agiz, ustte siyah dil.
# micro: agiz 6,9 x 1,85 (pah 0,75); mini: 6,8 x 3,0 (pah 1,0)
function Shape-SmallUsb([double[]]$mn, [double[]]$mx, [string]$front, [string]$kind = 'micro', [switch]$Under) {
    $fr = Frame-Of $mn $mx $front -Under:$Under
    switch ($kind) {
        'micro' { $mw = 6.9; $mh = 1.85; $ch = 0.75; $tw = 4.6; $tt = 0.6 }
        'mini' { $mw = 6.8; $mh = 3.0; $ch = 1.0; $tw = 4.0; $tt = 0.8 }
        default { throw "Bilinmeyen USB: $kind" }
    }
    $mw = [Math]::Min($mw, $fr.wid - 0.5); $mh = [Math]::Min($mh, $fr.hei - 0.5)
    $x0 = -$mw / 2; $x1 = $mw / 2; $y0 = -$mh / 2; $y1 = $mh / 2
    $mouth = Loop-Poly @(@(($x0 + $ch), $y0), @(($x1 - $ch), $y0), @($x1, ($y0 + $ch)), @($x1, $y1), @($x0, $y1), @($x0, ($y0 + $ch)))
    $depth = [Math]::Min(5.0, $fr.dep - 1.0)
    $tongue = @{ loop = (Loop-Rect 0 ($y1 - 0.25 - $tt / 2) $tw $tt); h = ($depth - 0.5); rgb = $cBlack }
    $pocket = @{ loop = $mouth; h = $depth; rgb = $cHole; wall = $cMetalIn; studs = @($tongue) }
    $node = @{ loop = (Loop-Rect 0 0 $fr.wid $fr.hei); rgb = $cMetal; pockets = @($pocket) }
    return Add-Body 'usb-small' $fr $node $fr.dep
}

# Kenar SMA (disi): arkada kare flans (flangeDep), onde yuvarlak govde; on yuzde beyaz yalitkan (O4,1) ve ortasi delik
# altin pim (O1,3). Kesit kart kenarinin otesinde her derinlikte tam (Add-NeckBody).
function Shape-Sma([double[]]$mn, [double[]]$mx, [string]$front, [double]$flangeDep) {
    $fr = Frame-Of $mn $mx $front
    if ($flangeDep -le 0 -or $flangeDep -ge $fr.dep - 1.0) { throw "SMA flans derinligi gecersiz: $flangeDep" }
    $rd = [Math]::Min(2.05, ([Math]::Min($fr.wid, $fr.hei) / 2 - 0.6))
    $socket = @{ loop = (Loop-Circle 0 0 0.35); h = 0.25; rgb = $cHole }
    $pin = @{ loop = (Loop-Circle 0 0 0.65); h = 0.3; rgb = $cGold; pockets = @($socket) }
    $diel = @{ loop = (Loop-Circle 0 0 $rd); h = 0.4; rgb = $cWhite; wall = $cGold; studs = @($pin) }
    return Add-NeckBody 'sma' $fr $cGold $cGold $flangeDep @{ pockets = @($diel) }
}

# Radyal elektrolitik kondansator: yuvarlak kilif (uclari duz), ustte kilifin icinde aluminyum kapak ve havalandirma artisi
function Shape-CapTht([double[]]$mn, [double[]]$mx, [double[]]$sleeveRgb = $cSleeve) {
    $fr = Frame-Of $mn $mx '+Z'
    $vr = [Math]::Min($fr.wid, $fr.hei) / 2 - 0.6
    $arm = $vr * 0.75; $aw = 0.35
    $cross = Loop-Poly @(@((-$aw / 2), (-$arm)), @(($aw / 2), (-$arm)), @(($aw / 2), (-$aw / 2)), @($arm, (-$aw / 2)),
        @($arm, ($aw / 2)), @(($aw / 2), ($aw / 2)), @(($aw / 2), $arm), @((-$aw / 2), $arm), @((-$aw / 2), ($aw / 2)),
        @((-$arm), ($aw / 2)), @((-$arm), (-$aw / 2)), @((-$aw / 2), (-$aw / 2)))
    $vent = @{ loop = $cross; h = 0.15; rgb = $cMetalIn }
    $top = @{ loop = (Loop-Circle 0 0 $vr); h = 0.3; rgb = $cAlu; wall = $sleeveRgb; pockets = @($vent) }
    $node = @{ loop = (Loop-Round 0 0 $fr.wid $fr.hei); rgb = $sleeveRgb; pockets = @($top) }
    return Add-Body 'cap' $fr $node $fr.dep
}

# DPAK (TO-252): kart renginde ince taban (lehim yuzeyi; gorunmez), metal sekme, siyah govde ve iki metal bacak.
# tabSide: sekmenin baktigi yon ('+X','-X','+Y','-Y'); uzun kenar o eksende, en az 9 mm.
function Shape-Dpak([double[]]$mn, [double[]]$mx, [string]$tabSide, [double[]]$plateRgb) {
    $fr = Frame-Of $mn $mx '+Z'
    $alongY = $tabSide -match 'Y'
    $sgn = if ($tabSide.StartsWith('+')) { 1.0 } else { -1.0 }
    $W = if ($alongY) { $fr.wid } else { $fr.hei }
    $L = if ($alongY) { $fr.hei } else { $fr.wid }
    if ($L -lt 9.0) { throw "DPAK icin kutu kisa: $L" }
    $plateT = 0.1
    $tabEnd = $L / 2 - 0.05; $bodyEnd = $tabEnd - 1.1; $leadEnd = $bodyEnd - 6.2
    $pieces = @(
        @{ u = 0; v0 = ($tabEnd - 1.0); v1 = $tabEnd; su = [Math]::Min(5.3, $W - 0.3); h = 0.5; rgb = $cMetal },
        @{ u = 0; v0 = ($bodyEnd - 6.1); v1 = $bodyEnd; su = ($W - 0.1); h = ($fr.dep - $plateT); rgb = $cChip },
        @{ u = -2.28; v0 = (-$L / 2 + 0.05); v1 = $leadEnd; su = 0.8; h = 0.5; rgb = $cMetal },
        @{ u = 2.28; v0 = (-$L / 2 + 0.05); v1 = $leadEnd; su = 0.8; h = 0.5; rgb = $cMetal }
    )
    $st = foreach ($q in $pieces) {
        $cv = $sgn * ($q.v0 + $q.v1) / 2; $sv = $q.v1 - $q.v0
        $lp = if ($alongY) { Loop-Rect $q.u $cv $q.su $sv } else { Loop-Rect $cv $q.u $sv $q.su }
        @{ loop = $lp; h = $q.h; rgb = $q.rgb }
    }
    $node = @{ loop = (Loop-Rect 0 0 $fr.wid $fr.hei); rgb = $plateRgb; studs = @($st) }
    return Add-Body 'dpak' $fr $node $plateT
}

# QFN / kucuk cip: siyah govde, kosede 1. pin isareti
function Shape-Qfn([double[]]$mn, [double[]]$mx) {
    $fr = Frame-Of $mn $mx '+Z'
    $r = [Math]::Min(0.4, [Math]::Min($fr.wid, $fr.hei) * 0.06)
    $dot = @{ loop = (Loop-Circle (-$fr.wid / 2 + 3 * $r) ($fr.hei / 2 - 3 * $r) $r); h = [Math]::Min(0.1, $fr.dep / 4); rgb = $cMark }
    $node = @{ loop = (Loop-Rect 0 0 $fr.wid $fr.hei); rgb = $cChip; pockets = @($dot) }
    return Add-Body 'qfn' $fr $node $fr.dep
}

# Vidali klemens (n kutup, adim = en / n): govde tam dikdortgen (kenar kesiti); on yuzde kutup basina tel agzi (icinde
# metal kiskac), ust yuzde (yan yuz) yarikli vida basi
function Shape-Terminal([double[]]$mn, [double[]]$mx, [string]$front, [int]$n, [double[]]$bodyRgb = $cTerminal) {
    $fr = Frame-Of $mn $mx $front
    $W = $fr.wid; $H = $fr.hei; $D = $fr.dep
    $p = $W / $n
    $ew = [Math]::Min(3.4, $p - 1.4); $eh = [Math]::Min(3.0, $H * 0.33)
    $ey = -$H / 2 + 0.6 + $eh / 2
    $sr = [Math]::Min(1.5, $p * 0.3)
    $entries = @(); $screws = @()
    for ($i = 0; $i -lt $n; $i++) {
        $cx = ($i - ($n - 1) / 2) * $p
        $entries += @{ loop = (Loop-Rect $cx $ey $ew $eh); h = [Math]::Min(5.0, $D - 1.5); rgb = $cMetalIn; wall = $cHole }
        $slot = @{ loop = (Loop-Rect ($W / 2 - $cx) ($D * 0.55) (2 * $sr - 0.6) 0.45); h = 0.3; rgb = $cMetalIn }
        $screws += @{ loop = (Loop-Circle ($W / 2 - $cx) ($D * 0.55) $sr); h = 1.2; rgb = $cMetal; wall = $bodyRgb; pockets = @($slot) }
    }
    $node = @{ loop = (Loop-Rect 0 0 $W $H); rgb = $bodyRgb; pockets = $entries; sides = @{ 2 = @{ pockets = $screws } } }
    return Add-Body 'terminal' $fr $node $D
}

# SMD guc bobini: koseleri yuvarlak koyu govde, ustte bakir sargisi gorunen yuvarlak oyuk
function Shape-Inductor([double[]]$mn, [double[]]$mx) {
    $fr = Frame-Of $mn $mx '+Z'
    $d = [Math]::Min($fr.wid, $fr.hei)
    $wind = @{ loop = (Loop-Circle 0 0 ($d * 0.38)); h = 0.3; rgb = $cCopper; wall = $cFerrite }
    $node = @{ loop = (Loop-RoundRect 0 0 $fr.wid $fr.hei ($d * 0.12)); rgb = $cFerrite; pockets = @($wind) }
    return Add-Body 'inductor' $fr $node $fr.dep
}

# LED. 0603: metal uclu taban, ustte renkli mercek (yanlardan 0,05 iceride). 5mm: flans, govde ve ust kubbe (uclari duz
# yuvarlak)
function Shape-Led([double[]]$mn, [double[]]$mx, [string]$kind = '0603', [double[]]$rgb = $cLedRed) {
    $fr = Frame-Of $mn $mx '+Z'
    switch ($kind) {
        '0603' {
            $baseH = $fr.dep * 0.4
            $long = $fr.wid -ge $fr.hei
            $lw = if ($long) { $fr.wid - 0.6 } else { $fr.wid - 0.1 }
            $lh = if ($long) { $fr.hei - 0.1 } else { $fr.hei - 0.6 }
            $lens = @{ loop = (Loop-Rect 0 0 $lw $lh); h = ($fr.dep - $baseH); rgb = $rgb }
            $node = @{ loop = (Loop-Rect 0 0 $fr.wid $fr.hei); rgb = $cSolder; studs = @($lens) }
            return Add-Body 'led' $fr $node $baseH
        }
        '5mm' {
            $flH = 1.0; $tipH = [Math]::Min(1.5, $fr.dep * 0.2)
            $tip = @{ loop = (Loop-Round 0 0 ($fr.wid - 1.4) ($fr.hei - 1.4)); h = $tipH; rgb = $rgb }
            $body = @{ loop = (Loop-Round 0 0 ($fr.wid - 0.5) ($fr.hei - 0.5)); h = ($fr.dep - $flH - $tipH); rgb = $rgb; studs = @($tip) }
            $node = @{ loop = (Loop-Round 0 0 $fr.wid $fr.hei); rgb = $rgb; studs = @($body) }
            return Add-Body 'led' $fr $node $flH
        }
        default { throw "Bilinmeyen LED: $kind" }
    }
}

# SMD direnc: kart renginde ince taban, iki metal uc ve siyah govde. Varsayilan on yuz -Z (kartin altindaki direnc)
function Shape-Resistor([double[]]$mn, [double[]]$mx, [double[]]$plateRgb, [string]$front = '-Z') {
    $fr = Frame-Of $mn $mx $front
    $plateT = 0.1; $h = $fr.dep - $plateT
    $alongX = $fr.wid -ge $fr.hei
    $L = if ($alongX) { $fr.wid } else { $fr.hei }; $S = if ($alongX) { $fr.hei } else { $fr.wid }
    $capL = [Math]::Min(0.4, $L * 0.2)
    $pieces = @(
        @{ c = (-$L / 2 + 0.05 + $capL / 2); s = $capL; h = $h; rgb = $cSolder },
        @{ c = 0; s = ($L - 2 * ($capL + 0.1)); h = ($h - 0.05); rgb = $cChip },
        @{ c = ($L / 2 - 0.05 - $capL / 2); s = $capL; h = $h; rgb = $cSolder }
    )
    $st = foreach ($q in $pieces) {
        $lp = if ($alongX) { Loop-Rect $q.c 0 $q.s ($S - 0.1) } else { Loop-Rect 0 $q.c ($S - 0.1) $q.s }
        @{ loop = $lp; h = $q.h; rgb = $q.rgb }
    }
    $node = @{ loop = (Loop-Rect 0 0 $fr.wid $fr.hei); rgb = $plateRgb; studs = @($st) }
    return Add-Body 'resistor' $fr $node $plateT
}

# Modul (ESP32-WROOM): modul karti (pcbH) ve ustunde metal kalkan (kenarlardan 0,3 iceride; ustte etiket yeri)
function Shape-Module([double[]]$mn, [double[]]$mx, [double]$pcbH = 0.8) {
    $fr = Frame-Of $mn $mx '+Z'
    $sw = $fr.wid - 0.6; $sh = $fr.hei - 0.6
    $label = @{ loop = (Loop-Rect 0 0 ($sw * 0.6) ($sh * 0.45)); h = 0.05; rgb = $cShieldMark }
    $shield = @{ loop = (Loop-Rect 0 0 $sw $sh); h = ($fr.dep - $pcbH); rgb = $cMetal; pockets = @($label) }
    $node = @{ loop = (Loop-Rect 0 0 $fr.wid $fr.hei); rgb = $cModule; studs = @($shield) }
    return Add-Body 'module' $fr $node $pcbH
}

# PCB anteni: modul karti (tam kutu) ve ustune 0,05 oyulmus altin kivrimli iz. Seritler uzun eksen boyunca, uclarda
# donusler (seritle donus arasinda 0,05 aralik).
function Shape-Antenna([double[]]$mn, [double[]]$mx) {
    $fr = Frame-Of $mn $mx '+Z'
    $longX = $fr.wid -ge $fr.hei
    $L = if ($longX) { $fr.wid } else { $fr.hei }; $S = if ($longX) { $fr.hei } else { $fr.wid }
    $tw = 0.5; $gap = 0.05; $m = 0.5
    $nStrip = [Math]::Max(2, [int][Math]::Floor(($S - 2 * $m + 0.7) / 1.2))
    $pitch = ($S - 2 * $m - $tw) / ($nStrip - 1)
    $a0 = -$L / 2 + $m; $a1 = $L / 2 - $m
    $rects = New-Object System.Collections.ArrayList
    for ($k = 0; $k -lt $nStrip; $k++) {
        $c = -$S / 2 + $m + $tw / 2 + $k * $pitch
        [void]$rects.Add(@(0.0, $c, ($a1 - $a0 - 2 * ($tw + $gap)), $tw))
        if ($k -lt $nStrip - 1) {
            $ea = if ($k % 2 -eq 0) { $a1 - $tw / 2 } else { $a0 + $tw / 2 }
            [void]$rects.Add(@($ea, ($c + $pitch / 2), $tw, ($pitch + $tw)))
        }
    }
    $pk = foreach ($q in $rects) {
        $lp = if ($longX) { Loop-Rect $q[0] $q[1] $q[2] $q[3] } else { Loop-Rect $q[1] $q[0] $q[3] $q[2] }
        @{ loop = $lp; h = 0.05; rgb = $cGold }
    }
    $node = @{ loop = (Loop-Rect 0 0 $fr.wid $fr.hei); rgb = $cModule; pockets = @($pk) }
    return Add-Body 'antenna' $fr $node $fr.dep
}

# RF kalkani: metal kutu (tam), ustte cerceve ve hafif cukur kapak
function Shape-Shield([double[]]$mn, [double[]]$mx) {
    $fr = Frame-Of $mn $mx '+Z'
    $lid = @{ loop = (Loop-Rect 0 0 ($fr.wid - 0.8) ($fr.hei - 0.8)); h = [Math]::Min(0.1, $fr.dep / 4); rgb = $cShieldMark; wall = $cMetal }
    $node = @{ loop = (Loop-Rect 0 0 $fr.wid $fr.hei); rgb = $cMetal; pockets = @($lid) }
    return Add-Body 'shield' $fr $node $fr.dep
}

# Kart: koseleri r yaricapli plaka ve boydan delikler (Add-Hole sinirlari, eski kartla ayni delik yuzleri). Yuvarlak
# koseler disbukeydir; delik sayimina girmez.
function Shape-Pcb([double[]]$mn, [double[]]$mx, [double]$r, [object[]]$holes, [double[]]$rgb) {
    $fr = Frame-Of $mn $mx '+Z'
    $faces = New-Object System.Collections.ArrayList
    $colors = New-Object System.Collections.ArrayList
    $ls = New-LoopPrism $fr (Loop-RoundRect 0 0 $fr.wid $fr.hei $r) 0 $fr.dep
    Add-SideFaces $ls $faces $colors $rgb $null
    $hp = @(foreach ($hole in $holes) { Add-Hole $hole.x $hole.y $hole.r $mn[2] $mx[2] })
    $top = @("#$(Add-Entity "FACE_OUTER_BOUND('',#$(Bound-Top $ls),.T.)")") + @($hp | ForEach-Object { "#$($_.top)" })
    [void]$faces.Add((Add-Entity "ADVANCED_FACE('',($($top -join ',')),#$(Add-Plane @(0, 0, 1) $mx @(1, 0, 0)),.T.)")); [void]$colors.Add($rgb)
    $bot = @("#$(Add-Entity "FACE_OUTER_BOUND('',#$(Bound-BotRev $ls),.T.)")") + @($hp | ForEach-Object { "#$($_.bottom)" })
    [void]$faces.Add((Add-Entity "ADVANCED_FACE('',($($bot -join ',')),#$(Add-Plane @(0, 0, -1) $mn @(1, 0, 0)),.T.)")); [void]$colors.Add($rgb)
    foreach ($hf in $hp) { [void]$faces.Add($hf.face); [void]$colors.Add($rgb) }
    return Close-Solid 'pcb' $faces $colors $rgb
}

# Alt koseleri pahli agiz dongusu (ust kenar tam genislik); chL / chR sol ve sag alt kose pahi (0: keskin)
function Loop-Chamfer([double]$cx, [double]$cy, [double]$w, [double]$h, [double]$chL, [double]$chR) {
    $x0 = $cx - $w / 2; $x1 = $cx + $w / 2; $y0 = $cy - $h / 2; $y1 = $cy + $h / 2
    $pts = New-Object System.Collections.ArrayList
    [void]$pts.Add(@(($x0 + $chL), $y0)); [void]$pts.Add(@(($x1 - $chR), $y0))
    if ($chR -gt 0) { [void]$pts.Add(@($x1, ($y0 + $chR))) }
    [void]$pts.Add(@($x1, $y1)); [void]$pts.Add(@($x0, $y1))
    if ($chL -gt 0) { [void]$pts.Add(@($x0, ($y0 + $chL))) }
    $lp = Loop-Poly $pts.ToArray()
    return ,$lp
}

# USB-A (tek ya da ust uste): metal kabuk (tam dikdortgen); port basina agiz (12,5 x 5,1) ve agzin ust yarisinda dil
# (11,0 x 1,8; tongueRgb: USB 3.0 mavi, 2.0 siyah). Olculer tipik (V).
function Shape-UsbA([double[]]$mn, [double[]]$mx, [string]$front, [int]$ports, [double[]]$tongueRgb) {
    $fr = Frame-Of $mn $mx $front
    $pitch = $fr.hei / $ports
    $mw = [Math]::Min(12.5, $fr.wid - 0.6); $mh = [Math]::Min(5.1, $pitch - 1.4)
    $depth = [Math]::Min(13.0, $fr.dep - 2.0)
    $tw = [Math]::Min(11.0, $mw - 1.0); $tt = [Math]::Min(1.8, $mh * 0.35)
    $pk = for ($i = 0; $i -lt $ports; $i++) {
        $cy = ($i - ($ports - 1) / 2) * $pitch
        $tongue = @{ loop = (Loop-Rect 0 ($cy + $mh / 2 - 0.6 - $tt / 2) $tw $tt); h = ($depth - 1.0); rgb = $tongueRgb }
        @{ loop = (Loop-Rect 0 $cy $mw $mh); h = $depth; rgb = $cHole; wall = $cMetalIn; studs = @($tongue) }
    }
    $node = @{ loop = (Loop-Rect 0 0 $fr.wid $fr.hei); rgb = $cMetal; pockets = @($pk) }
    return Add-Body 'usb-a' $fr $node $fr.dep
}

# RJ45: metal kabuk (tam dikdortgen), agiz 11,7 x 8,4 ve altinda kilit yuvasi (6,0 x 1,5), agzin ustunde iki LED
# penceresi (disaridan bakista sol sari, sag yesil). Olculer tipik (V).
function Shape-Rj45([double[]]$mn, [double[]]$mx, [string]$front) {
    $fr = Frame-Of $mn $mx $front
    $W = $fr.wid; $H = $fr.hei
    $mw = [Math]::Min(11.7, $W - 1.2); $mh = 8.4; $lw = 6.0; $lh = 1.5
    $yb = -$H / 2 + 0.75 + $lh; $yt = $yb + $mh
    if ($yt + 2.4 -gt $H / 2) { throw "RJ45 icin on yuz alcak: $H" }
    $mouth = Loop-Poly @(@((-$lw / 2), ($yb - $lh)), @(($lw / 2), ($yb - $lh)), @(($lw / 2), $yb), @(($mw / 2), $yb),
        @(($mw / 2), $yt), @((-$mw / 2), $yt), @((-$mw / 2), $yb), @((-$lw / 2), $yb))
    $ledW = [Math]::Min(2.4, ($W - $mw) / 2 + 1.0); $ledX = $W / 2 - 0.75 - $ledW / 2; $ledY = $yt + 1.2
    $pk = @(
        @{ loop = $mouth; h = [Math]::Min(15.0, $fr.dep - 3.0); rgb = $cHole; wall = $cBlack },
        @{ loop = (Loop-Rect (-$ledX) $ledY $ledW 1.2); h = 0.3; rgb = $cLedYellow },
        @{ loop = (Loop-Rect $ledX $ledY $ledW 1.2); h = 0.3; rgb = $cLedGreen }
    )
    $node = @{ loop = (Loop-Rect 0 0 $W $H); rgb = $cMetal; pockets = $pk }
    return Add-Body 'rj45' $fr $node $fr.dep
}

# HDMI. micro (D): metal kabuk, alt koseleri pahli agiz (6,0 x 2,3), ortada dil. a-dp: yigin; ustte DisplayPort (16,1 x
# 4,8, tek kose pahli), altta HDMI-A (14,0 x 4,5, iki kose pahli). Olculer tipik (V).
function Shape-Hdmi([double[]]$mn, [double[]]$mx, [string]$front, [string]$kind = 'micro', [switch]$Under) {
    $fr = Frame-Of $mn $mx $front -Under:$Under
    $W = $fr.wid; $H = $fr.hei
    switch ($kind) {
        'micro' {
            $ports = @(@{ w = 6.0; h = 2.3; cy = 0.0; chL = 0.6; chR = 0.6; tw = 4.6; tt = 0.5 })
            $depth = [Math]::Min(6.0, $fr.dep - 1.0)
        }
        'a-dp' {
            $ports = @(@{ w = 16.1; h = 4.8; cy = ($H / 4); chL = 0.0; chR = 1.6; tw = 12.0; tt = 1.1 },
                @{ w = 14.0; h = 4.5; cy = (-$H / 4); chL = 1.4; chR = 1.4; tw = 10.0; tt = 1.0 })
            $depth = [Math]::Min(9.0, $fr.dep - 1.5)
        }
        default { throw "Bilinmeyen HDMI: $kind" }
    }
    $pk = foreach ($q in $ports) {
        $mw = [Math]::Min($q.w, $W - 0.6); $mh = [Math]::Min($q.h, $H / $ports.Count - 0.6)
        $tongue = @{ loop = (Loop-Rect 0 ($q.cy + 0.1) ([Math]::Min($q.tw, $mw - 1.6)) $q.tt); h = ($depth - 0.6); rgb = $cBlack }
        @{ loop = (Loop-Chamfer 0 $q.cy $mw $mh $q.chL $q.chR); h = $depth; rgb = $cHole; wall = $cMetalIn; studs = @($tongue) }
    }
    $node = @{ loop = (Loop-Rect 0 0 $W $H); rgb = $cMetal; pockets = @($pk) }
    return Add-Body 'hdmi' $fr $node $fr.dep
}

# 3,5 mm ses jaki: siyah govde, onde kart kenarini asan yuvarlak boyun (neckLen); boyun yuzunde metal halka ve fis deligi
function Shape-AudioJack([double[]]$mn, [double[]]$mx, [string]$front, [double]$neckLen) {
    $fr = Frame-Of $mn $mx $front
    $hole = @{ loop = (Loop-Circle 0 0 1.8); h = [Math]::Min(12.0, $fr.dep - 1.5); rgb = $cHole }
    $ring = @{ loop = (Loop-Circle 0 0 ([Math]::Min(2.4, [Math]::Min($fr.wid, $fr.hei) / 2 - 0.5))); h = 0.2; rgb = $cMetal; wall = $cBlack; pockets = @($hole) }
    return Add-NeckBody 'audio' $fr $cBlack $cBlack ($fr.dep - $neckLen) @{ pockets = @($ring) }
}

# Dik FPC/FFC konnektoru: beyaz govde, ustte uzun kenar boyunca siyah kilit cubugu (bir yanda), yaninda kablo yarigi
function Shape-Fpc([double[]]$mn, [double[]]$mx) {
    $fr = Frame-Of $mn $mx '+Z'
    $longY = $fr.hei -ge $fr.wid
    $L = if ($longY) { $fr.hei } else { $fr.wid }; $S = if ($longY) { $fr.wid } else { $fr.hei }
    $latchH = [Math]::Min(1.2, $fr.dep * 0.25)
    $lw = $S * 0.45; $lc = -$S / 2 + 0.05 + $lw / 2
    $sw = 0.5; $sc = $lc + $lw / 2 + 0.35 + $sw / 2; $sl = $L - 3.0
    $latch = if ($longY) { Loop-Rect $lc 0 $lw ($L - 0.1) } else { Loop-Rect 0 $lc ($L - 0.1) $lw }
    $slot = if ($longY) { Loop-Rect $sc 0 $sw $sl } else { Loop-Rect 0 $sc $sl $sw }
    $node = @{ loop = (Loop-Rect 0 0 $fr.wid $fr.hei); rgb = $cWhite
        studs = @(@{ loop = $latch; h = $latchH; rgb = $cBlack })
        pockets = @(@{ loop = $slot; h = [Math]::Min(2.0, $fr.dep - $latchH - 0.5); rgb = $cHole })
    }
    return Add-Body 'fpc' $fr $node ($fr.dep - $latchH)
}

# Kapakli islemci (FCBGA): koyu substrat ve ustte metal isi dagitici kapak (kenarlardan 1,0 iceride), kapakta isaret
function Shape-LidChip([double[]]$mn, [double[]]$mx) {
    $fr = Frame-Of $mn $mx '+Z'
    $baseH = [Math]::Min(0.9, $fr.dep * 0.4)
    $inset = [Math]::Min(1.0, [Math]::Min($fr.wid, $fr.hei) * 0.08)
    $lw = $fr.wid - 2 * $inset; $lh = $fr.hei - 2 * $inset
    $mark = @{ loop = (Loop-Circle (-$lw / 2 + 1.0) ($lh / 2 - 1.0) 0.4); h = 0.05; rgb = $cShieldMark }
    $lid = @{ loop = (Loop-RoundRect 0 0 $lw $lh 0.6); h = ($fr.dep - $baseH); rgb = $cAlu; pockets = @($mark) }
    $node = @{ loop = (Loop-Rect 0 0 $fr.wid $fr.hei); rgb = $cSubstrate; studs = @($lid) }
    return Add-Body 'soc' $fr $node $baseH
}

# LQFP: bacak halkasi (koseleri bos ince metal cerceve) ve ustunde siyah govde (her yanda bacak boyu iceride), kosede
# 1. pin isareti
function Shape-Qfp([double[]]$mn, [double[]]$mx) {
    $fr = Frame-Of $mn $mx '+Z'
    $W = $fr.wid; $H = $fr.hei
    $leg = [Math]::Min(1.0, [Math]::Min($W, $H) * 0.1); $c = $leg - 0.05
    $x0 = -$W / 2; $x1 = $W / 2; $y0 = -$H / 2; $y1 = $H / 2
    $ring = Loop-Poly @(@(($x0 + $c), $y0), @(($x1 - $c), $y0), @(($x1 - $c), ($y0 + $c)), @($x1, ($y0 + $c)),
        @($x1, ($y1 - $c)), @(($x1 - $c), ($y1 - $c)), @(($x1 - $c), $y1), @(($x0 + $c), $y1), @(($x0 + $c), ($y1 - $c)),
        @($x0, ($y1 - $c)), @($x0, ($y0 + $c)), @(($x0 + $c), ($y0 + $c)))
    $legH = [Math]::Min(0.25, $fr.dep * 0.15)
    $bw = $W - 2 * $leg; $bh = $H - 2 * $leg
    $r = [Math]::Min(0.5, [Math]::Min($bw, $bh) * 0.05)
    $dot = @{ loop = (Loop-Circle (-$bw / 2 + 3 * $r) ($bh / 2 - 3 * $r) $r); h = 0.1; rgb = $cMark }
    $body = @{ loop = (Loop-Rect 0 0 $bw $bh); h = ($fr.dep - $legH); rgb = $cChip; pockets = @($dot) }
    $node = @{ loop = $ring; rgb = $cSolder; studs = @($body) }
    return Add-Body 'qfp' $fr $node $legH
}

# microSD yuvasi: ince metal kabuk (tam dikdortgen), on yuzde kart agzi (11,4 x 1,1), ust yuzde iki sig kabartma izi.
# -Under: kartin (ya da modulun) altindaki yuva, ust yuzu asagi bakar. Olculer tipik (V).
function Shape-SdSlot([double[]]$mn, [double[]]$mx, [string]$front, [switch]$Under) {
    $fr = Frame-Of $mn $mx $front -Under:$Under
    $W = $fr.wid; $H = $fr.hei; $D = $fr.dep
    $mouth = @{ loop = (Loop-Rect 0 0 ([Math]::Min(11.4, $W - 1.0)) ([Math]::Min(1.1, $H - 0.5))); h = [Math]::Min(12.0, $D - 2.0); rgb = $cHole; wall = $cBlack }
    $ribs = @(
        @{ loop = (Loop-Rect ($W * 0.5) ($D * 0.35) ($W * 0.6) 0.8); h = 0.1; rgb = $cMetalIn },
        @{ loop = (Loop-Rect ($W * 0.5) ($D * 0.65) ($W * 0.6) 0.8); h = 0.1; rgb = $cMetalIn }
    )
    $node = @{ loop = (Loop-Rect 0 0 $W $H); rgb = $cMetal; pockets = @($mouth); sides = @{ 2 = @{ pockets = $ribs } } }
    return Add-Body 'sd' $fr $node $D
}

# Kutulu (cevreli) baslik: siyah cerceve, ic oyuk (-y duvarinda anahtar centigi) ve oyuk tabanindan yukselen altin pinler
function Shape-BoxHeader([double[]]$mn, [double[]]$mx, [object[]]$pins) {
    $fr = Frame-Of $mn $mx '+Z'
    $cw = $fr.wid - 2.0; $ch = $fr.hei - 2.0
    $kw = [Math]::Min(4.5, $cw * 0.3); $kd = 0.6
    $x0 = -$cw / 2; $x1 = $cw / 2; $y0 = -$ch / 2; $y1 = $ch / 2
    $cav = Loop-Poly @(@($x0, $y0), @((-$kw / 2), $y0), @((-$kw / 2), ($y0 - $kd)), @(($kw / 2), ($y0 - $kd)), @(($kw / 2), $y0),
        @($x1, $y0), @($x1, $y1), @($x0, $y1))
    $depth = $fr.dep - 2.0
    $st = foreach ($p in $pins) {
        $lc = Local-Of $fr $p[0] $p[1] $mn[2]
        @{ loop = (Loop-Rect $lc[0] $lc[1] 0.64 0.64); h = ($depth - 0.5); rgb = $cGold }
    }
    $pocket = @{ loop = $cav; h = $depth; rgb = $cBlack; studs = @($st) }
    $node = @{ loop = (Loop-Rect 0 0 $fr.wid $fr.hei); rgb = $cBlack; pockets = @($pocket) }
    return Add-Body 'box-header' $fr $node $fr.dep
}

# Tel-kart konnektoru (JST PH benzeri): beyaz govde, open yonunde agiz ve agiz tabanindan yukselen n pin (pitch adim)
function Shape-Wire2Board([double[]]$mn, [double[]]$mx, [int]$n, [double]$pitch, [string]$open) {
    $fr = Frame-Of $mn $mx $open
    $mw = [Math]::Min($fr.wid - 1.2, $n * $pitch + 0.9); $mh = [Math]::Min($fr.hei - 1.6, 3.2)
    $depth = [Math]::Min(4.5, $fr.dep - 1.5)
    $st = for ($i = 0; $i -lt $n; $i++) {
        @{ loop = (Loop-Rect (($i - ($n - 1) / 2) * $pitch) 0 0.5 0.5); h = ($depth - 0.8); rgb = $cGold }
    }
    $pocket = @{ loop = (Loop-Rect 0 0 $mw $mh); h = $depth; rgb = $cHole; wall = $cWhite; studs = @($st) }
    $node = @{ loop = (Loop-Rect 0 0 $fr.wid $fr.hei); rgb = $cWhite; pockets = @($pocket) }
    return Add-Body 'w2b' $fr $node $fr.dep
}

# Role: mavi kilif (tam), ustte beyaz etiket yeri ve uzerinde uc yazi cizgisi
function Shape-Relay([double[]]$mn, [double[]]$mx) {
    $fr = Frame-Of $mn $mx '+Z'
    $lw = $fr.wid * 0.7; $lh = $fr.hei * 0.55
    $lines = for ($k = 0; $k -lt 3; $k++) { @{ loop = (Loop-Rect 0 ($lh * (0.25 - 0.25 * $k)) ($lw * 0.7) 0.5); h = 0.03; rgb = $cMark } }
    $label = @{ loop = (Loop-Rect 0 0 $lw $lh); h = 0.05; rgb = $cWhite; wall = $cRelay; pockets = @($lines) }
    $node = @{ loop = (Loop-Rect 0 0 $fr.wid $fr.hei); rgb = $cRelay; pockets = @($label) }
    return Add-Body 'relay' $fr $node $fr.dep
}

# IR alici (VS1838B): siyah govde, on yuzde kademeli kubbe mercek (kutunun on yuzune kadar)
function Shape-IrReceiver([double[]]$mn, [double[]]$mx, [string]$front) {
    $fr = Frame-Of $mn $mx $front
    $lensH = [Math]::Min(1.6, $fr.dep * 0.25)
    $d = [Math]::Min($fr.wid, $fr.hei); $cy = [Math]::Min(0.6, $fr.hei * 0.1)
    $tip = @{ loop = (Loop-Circle 0 $cy ($d * 0.22)); h = ($lensH / 2); rgb = $cLens }
    $dome = @{ loop = (Loop-Circle 0 $cy ($d * 0.32)); h = ($lensH / 2); rgb = $cLens; studs = @($tip) }
    $node = @{ loop = (Loop-Rect 0 0 $fr.wid $fr.hei); rgb = $cBlack; studs = @($dome) }
    return Add-Body 'ir' $fr $node ($fr.dep - $lensH)
}

# SODIMM soketi: uzun siyah govde, on yuzde (modul tarafi) anahtar cikintisiyla ikiye bolunmus kart yuvasi
function Shape-Sodimm([double[]]$mn, [double[]]$mx, [string]$front) {
    $fr = Frame-Of $mn $mx $front
    $sl = $fr.wid - 6.0; $sh = [Math]::Min(1.3, $fr.hei * 0.2)
    $a0 = -$sl / 2; $a1 = $sl / 2; $key = $a0 + $sl * 0.38
    $depth = [Math]::Min(4.5, $fr.dep - 1.5)
    $pk = @(
        @{ loop = (Loop-Rect (($a0 + $key - 0.6) / 2) 0.5 ($key - 0.6 - $a0) $sh); h = $depth; rgb = $cHole },
        @{ loop = (Loop-Rect (($key + 0.6 + $a1) / 2) 0.5 ($a1 - $key - 0.6) $sh); h = $depth; rgb = $cHole }
    )
    $node = @{ loop = (Loop-Rect 0 0 $fr.wid $fr.hei); rgb = $cBlack; pockets = $pk }
    return Add-Body 'sodimm' $fr $node $fr.dep
}

# Sogutuculu modul: modul karti (1,0), ustunde siyah sogutucu tabani ve kutu ustune kadar y boyunca kanatciklar
function Shape-Heatsink([double[]]$mn, [double[]]$mx, [int]$fins) {
    $fr = Frame-Of $mn $mx '+Z'
    $pcbH = 1.0; $baseH = [Math]::Min(3.0, ($fr.dep - $pcbH) * 0.2)
    $bw = $fr.wid - 0.1; $bh = $fr.hei - 0.1
    $ft = 1.2; $pitch = ($bw - 0.1 - $ft) / ($fins - 1)
    $finStuds = for ($k = 0; $k -lt $fins; $k++) {
        @{ loop = (Loop-Rect (-$bw / 2 + 0.05 + $ft / 2 + $pitch * $k) 0 $ft ($bh - 0.1)); h = ($fr.dep - $pcbH - $baseH); rgb = $cHeatsink }
    }
    $base = @{ loop = (Loop-Rect 0 0 $bw $bh); h = $baseH; rgb = $cHeatsink; studs = @($finStuds) }
    $node = @{ loop = (Loop-Rect 0 0 $fr.wid $fr.hei); rgb = $cModule; studs = @($base) }
    return Add-Body 'heatsink' $fr $node $pcbH
}

# Kristal: metal kapsul (yari daire uclu). withBase: siyah plastik taban ustunde kapsul (HC49 SMD)
function Shape-Crystal([double[]]$mn, [double[]]$mx, [bool]$withBase = $false) {
    $fr = Frame-Of $mn $mx '+Z'
    if (-not $withBase) {
        $node = @{ loop = (Loop-RoundRect 0 0 $fr.wid $fr.hei ([Math]::Min($fr.wid, $fr.hei) / 2)); rgb = $cMetal }
        return Add-Body 'xtal' $fr $node $fr.dep
    }
    $baseH = 0.6
    $w = $fr.wid - 0.6; $hh = $fr.hei - 0.6
    $can = @{ loop = (Loop-RoundRect 0 0 $w $hh ([Math]::Min($w, $hh) / 2)); h = ($fr.dep - $baseH); rgb = $cMetal }
    $node = @{ loop = (Loop-Rect 0 0 $fr.wid $fr.hei); rgb = $cBlack; studs = @($can) }
    return Add-Body 'xtal' $fr $node $baseH
}

# SMD elektrolitik kondansator: siyah taban (+ kutup tarafinda iki pahli kose), aluminyum kap
function Shape-CapSmd([double[]]$mn, [double[]]$mx, [double]$baseH, [double]$canR) {
    $fr = Frame-Of $mn $mx '+Z'
    $w = $fr.wid; $hh = $fr.hei; $ch = 1.0
    $base = Loop-Poly @(@((-$w / 2), (-$hh / 2)), @(($w / 2 - $ch), (-$hh / 2)), @(($w / 2), (-$hh / 2 + $ch)), @(($w / 2), ($hh / 2 - $ch)), @(($w / 2 - $ch), ($hh / 2)), @((-$w / 2), ($hh / 2)))
    $can = @{ loop = (Loop-Circle 0 0 $canR); h = ($fr.dep - $baseH); rgb = $cAlu }
    $node = @{ loop = $base; rgb = $cBlack; studs = @($can) }
    return Add-Body 'cap' $fr $node $baseH
}
