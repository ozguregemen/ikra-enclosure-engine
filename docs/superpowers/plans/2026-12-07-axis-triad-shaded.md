# Eksen Üçlüsü: Gölgeli Oklar — Uygulama Planı

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Eksen üçlüsünün düz çizgilerini, küpün ışığıyla gölgelenen 3B oklara (silindir gövde, koni uç, ortada küre) çevirmek.

**Architecture:** `web/js/axis-triad.js` içinde saf `triadArrows(basis)` her eksenin ekran geometrisini ve ışık katsayılarını
(k) verir; `axisTone(k)` k'yı beyaz/siyah karışımına çevirir. `AxisTriad` SVG'yi bir kez kurar (katmanlar: arka eksenler,
küre, ön eksenler, harfler) ve her karede yalnız yolları, geçiş eksenlerini ve durak renklerini günceller. Renkler CSS
belirteçlerinden `color-mix` ile gelir.

**Tech Stack:** düz ES modülleri, SVG doğrusal ve dairesel geçişler, CSS `color-mix`; three.js yalnız testte kamera için.

**Spec:** `docs/superpowers/specs/2026-12-07-axis-triad-shaded-design.md` (onaylandı 2026-12-07).

## Global Constraints

- SVG 96 × 96, viewBox `0 0 96 96`; başlangıç (48, 48); ok ucu 32 px; koni boyu 11, taban yarıçapı 4,8; gövde yarıçapı
  2,1; küre yarıçapı 5,4; harf ok ucunun 10 px ötesinde; uçtan görünüm eşiği ekranda 0,2 × 32 = 6,4 px; uçtan harf
  (+14, −14); halka yarıçapı 8, çizgi 1,8; solma e·d < −0,15 için %30; geçişte 9 durak; uç dilimi 12.
- Işık yalnız `shadeK` üzerinden (`viewcube-geom.js`); ışık vektörü kopyalanmaz.
- Ton: k ≥ 0,55 → `lit`, yüzde round(30·min(1; (k − 0,55)/0,45)); değilse `shade`, yüzde round(50·min(1; 0,55 − k)).
- JS'te renk sabiti yok: eksen rengi `currentColor`, beyaz/siyah `--axis-lit`/`--axis-shade`, solma `--viewer-bg` ile
  `--at-fade`, küre `--cube-face-lit/--cube-face/--cube-face-shade/--cube-border`.
- Etkileşim yok (`pointer-events: none`, `aria-hidden="true"`); ölçülen çubuk yüksekliğiyle yukarı çıkma aynen kalır;
  kapsayıcı sorgusu eşiği 728 px (`max-width: 727px`).
- Sürüm 0.37.2 (V2.16.2). Commit yalnız kullanıcının onayıyla, tek sürüm commit'i olarak main'e.

## Review Focus

1. Uçtan görünüme yakın yönler (ekrandaki kol 6,4 px'in hemen üstü, koni ucu taban elipsinin içinde): yollarda NaN ya da
   ters şekil olmamalı.
2. Tema değişince renkler yeniden çizim olmadan değişmeli.
3. 728 px eşiğinde ve Gelişmiş görünümün en geniş çubuğunda üçlü çubukla kesişmemeli.
4. Sayfada iki üçlü olsa da geçiş kimlikleri çakışmamalı.
5. Yüksek karşıtlık (zorlanmış renkler) modunda oklar ve küre görünür kalmalı.

---

### Task 1: Saf geometri ve ton

**Files:** Modify `web/js/axis-triad.js` (`triadAxes` yerine `triadArrows`), `web/test/viewcube.html` (bölüm 7).

**Interfaces:**
- Produces: `TRIAD_SIZE = 96`; `axisTone(k) → { tone: 'lit' | 'shade', pct }`;
  `triadArrows({ r, u, d }) → [{ axis, depth, behind, end: null | 'toward' | 'away', tip: [x, y], label: [x, y],
  shaft: null | { d, grad: [x1, y1, x2, y2], k: number[9] }, cone: null | { d, grad, k: number[9] },
  base: null | { d, k }, wedges: null | number[12] }]`, derinliğe göre artan (arkadan öne). Geçiş ekseni ekranda oka
  diktir; `k[0]` geçişin (x1, y1) ucudur.

- [ ] **Step 1: Failing tests** (bölüm 7'nin iki testinin yerine):
  - "üçlü: önden X ucu (80, 48), harfi (90, 48); Z ucu (48, 16), harfi (48, 6); Y içeri uçtan, arkada, harfi (62, 34), ilk sırada".
  - "üçlü: iso'da sıra y, z, x; yalnız Y arkada ve koni tabanı var; uçtan eksen yok".
  - "üçlü: üstten Z sana uçtan (12 dilim), harfi (62, 34); X ucu (80, 48)".
  - "üçlü: ışık sol üstten: önden Z gövdesinde geçiş soldan sağa, k[0] > k[8]; X gövdesinde yukarıdan aşağı, k[0] > k[8]".
  - "üçlü: ton: k = 1 → lit 30; 0,55 → lit 0; 0 → shade 28; −0,45 ve −1 → shade 50".
  - "üçlü: 200 yönde ve uçtan görünüm eşiğinin çevresindeki 72 yönde uçlar ve harfler 96 px kutuda, harfler kenardan en az
    6 px içeride, yollarda yalnız sonlu sayılar".
- [ ] **Step 2: Run** `powershell -NoProfile -ExecutionPolicy Bypass -File tools/testpage.ps1 -Page test/viewcube.html`.
  Expected: FAIL (`triadArrows` yok).
- [ ] **Step 3: Implement** `axisTone`, `triadArrows` (silindir normali √(1−t²)·N0 + t·P, koni normali yan yüzey açısıyla
  eksene eğik; koni silueti: uç elipsin dışındaysa teğet noktaları y = b²/h, x = a·√(1 − y²/b²), büyük yay; içindeyse elips).
- [ ] **Step 4: Run** aynı komut. Expected: bölüm 7 PASS; DOM üçlü testleri henüz eski yapıyı arar (Task 2'de değişir).

### Task 2: SVG yapısı, CSS ve yerleşim eşiği

**Files:** Modify `web/js/axis-triad.js` (`AxisTriad`), `web/css/style.css` (belirteçler, `.at-*` kuralları, eşik, zorlanmış
renkler), `web/test/viewcube.html` (DOM üçlü testleri).

**Interfaces:**
- Consumes: Task 1'in `triadArrows`, `axisTone`.
- Produces: SVG `svg.axis-triad-svg` içinde sırayla `g.at-back`, `circle.at-sphere`, `g.at-front`, `g.at-labels`;
  eksen `g.at-axis[data-axis]` (iki `linearGradient`, `path.at-shaft`, `path.at-cone`, `path.at-base`, `g.at-tip` 12 yol,
  `circle.at-ring`); harf `text.at-label[data-axis]`; arkadaki eksende `.behind`.

- [ ] **Step 1: Failing tests** (DOM üçlü testlerinin yerine):
  - "dom: üçlü kendi kabında: 96 px SVG, aria-hidden, fareyi engellemez; önden katmanlar arka (y), küre, ön (x z), harfler;
    harfler (90, 48), (48, 6), (62, 34); Y halkası görünür, gövdesi gizli; X rengi --axis-x".
  - "dom: geçiş durakları belirteçlere bağlı: --axis-x ve --viewer-bg değişince X ve arkadaki Y durak rengi yeniden çizim
    olmadan değişir; kimlikler tek".
  - "dom: üçlü sol altta 12 px boşlukla durur; kap 728 px'ten darsa görünüm çubuğunun üstüne çıkar (alt boşluk 56 px)".
  - Ölçülen yükseklik testi aynı kalır, dar kap 727 px olur.
  - "dom: aynı kamerada yollara dokunmaz; iso'ya dönünce güncellenir: Y arkada, solar, tabanı görünür".
- [ ] **Step 2: Run** aynı komut. Expected: FAIL (eski çizgi yapısı).
- [ ] **Step 3: Implement** `AxisTriad` (kimlik sayacı modül düzeyinde; durak rengi
  `color-mix(in srgb, color-mix(in srgb, var(--axis-<tone>) <pct>%, currentColor), var(--viewer-bg) var(--at-fade))`) ve
  CSS (eski `.at-axis line/circle/text` kuralları kalkar).
- [ ] **Step 4: Run** aynı komut. Expected: PASS, tümü.

### Task 3: Doğrulama, belgeler, sürüm

**Files:** Modify `web/js/main.js` (`APP_VERSION = '0.37.2 (V2.16.2)'`), `README.md` (sürüm satırı, arayüz maddesi, dosya
listesi, test sayıları), spec (Doğrulama bölümü).

- [ ] **Step 1:** Tüm test sayfaları: `test/viewcube.html`, `test/catalog.html`, `test/samples.html`, `tools/selftest.ps1`.
  Expected: başarısız 0; selftest `"why":"built"`.
- [ ] **Step 2:** Önizleme: V2.16.1'in dokuz durumu (1366 Gelişmiş/Temel, 1220, 1024 Gelişmiş/Temel, 768 Gelişmiş/Temel,
  375, 1024 Temel Kart); üçlü görüntüleyicide, çubukla kesişmez; açık ve koyu temada okunur; konsol temiz.
- [ ] **Step 3:** Belgeler ve sürüm; kişisel bilgi, STEP ve yerel yol taramaları; yayın önerisi.
