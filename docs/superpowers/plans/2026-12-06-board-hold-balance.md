# Kartın dengeli tutulması (V2.14) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Kullanılan vidalar ve kenar destekleri kartı dengeli tutmuyorsa uyaran FAS-HOLE-SPREAD kuralı; FAS-COLLIDE'da en yakın engel ve sığan hazır aralayıcı önerisi.

**Architecture:** Saf geometri yardımcısı `holdSpread` edgehold.js'te (EDGE-SUPPORT de onu kullanır). Kural design.js'in bağlantı
kontrollerinde, kenar tutucu planından sonra hesaplanır. FAS-COLLIDE düzeltmesi "yalnız kullanıcıya" (`manual: true`)
işaretlenir; Anında tasarımın hamle toplayıcısı (`movesOf`) bunları atlar.

**Tech Stack:** Tarayıcı ES modülleri, test sayfası `web/test/catalog.html` (`tools/testpage.ps1`), korpus `tools/selftest.ps1`.

**Spec:** `docs/superpowers/specs/2026-12-06-board-hold-balance-design.md`

## Global Constraints

- Satır sonu: LF — edgehold.js, design.js, catalog.js, instant.js, checklist.js, catalog.html, inserts.json, spec/plan; CRLF — design-ui.js, main.js, README.md, docs/TASARIM-ALGORITMASI.md. Düzenlemeden sonra `tr -cd '\r' < f | wc -c` ile `wc -l` karşılaştırılır.
- Eşikler: en az 3 nokta; yayılım ≥ 0,25 (V); en dar genişlik ≥ kartın kısa kenarının %25'i (V). Değerler `HOLD_MIN_POINTS = 3`, `HOLD_MIN_SPREAD = 0.25`, `HOLD_MIN_WIDTH = 0.25`.
- Kural kimliği `FAS-HOLE-SPREAD`, başlık "Kartın dengeli tutulması (delik dağılımı)", kategori `baglanti`, ALL, `warn`, kaynak `[S.moko, S.macrofab]`, güven `medium`, öncelik 50.
- Düzeltme etiketi "Kart kenarı tutucu" (FAS-NO-HOLES ile aynı); aralayıcı etiketi `Hazır aralayıcı (<boyut>, anahtar ağzı <sw> mm)`.
- Anında tasarımın karar bedelleri değişmez. Commit yok; sürüm commit'i kullanıcı "Evet, yayınla" deyince.
- Depoya STEP, kişisel bilgi ya da yerel yol girmez.

## Review Focus

1. Kart başlangıç noktası 0,0 değil (gerçek STEP): ölçüler kutu farklarıyla hesaplanmalı — Task 1 testi kaydırılmış noktalarla.
2. Üst üste binen noktalar (aynı yerde delik ve destek): genişlik hesabı sıfıra bölmemeli — Task 1 testi.
3. Kısa kenarı Y değil X olan kart: oran kısa kenarla — Task 1 testi (dik kart).
4. Kenar tutucu delikle açık ama destek yeri yok: EDGE-SUPPORT hata değil uyarı — Task 1 testi.
5. Gövde tarafı zaten aralayıcı ya da kütüphanede o boyut yok: öneri çıkmaz, hata atılmaz — Task 2 testi.

---

### Task 1: FAS-HOLE-SPREAD ve kenar tutucu delikle birlikte

**Files:**
- Modify: `web/js/edgehold.js` (yeni export `holdSpread`, EDGE-SUPPORT/EDGE-PRESSER delikli durum)
- Modify: `web/js/design.js` (bağlantı kontrolleri, FAS-NO-HOLES dalından sonra)
- Modify: `web/js/dfm/catalog.js` (kural + `S.moko`)
- Modify: `web/js/checklist.js` (FIT_RULES)
- Test: `web/test/catalog.html` (yeni blok "V2.14: kartın dengeli tutulması"; 2070. ve 2770. satırdaki sayılar 12→13, 149→150)

**Interfaces:**
- Produces: `export function holdSpread(points: [x,y][], box: {min,max}) -> { n, spread, width, widthRatio, extent }`. `spread` = noktaların sınır kutusu alanı / kutu alanı (n < 2 → 0); `width` = dışbükey zarfın en dar genişliği (n < 3 ya da hepsi aynı doğruda → 0); `widthRatio = width / min(kutu X, kutu Y)`; `extent` = en uzak iki nokta arası.
- Metin seçimi (yalnız ifade, geçme/kalma değil): n < 3 → sayı metni; sınamalardan biri kalırsa `width < 0.25 * extent` ise "tek bir doğruya yakın" (ölçü widthRatio), değilse "kartın bir bölgesinde toplanmış" (ölçü kalan ölçü: önce spread).
- Produces: design.js bulgusu `{ rule: 'FAS-HOLE-SPREAD', level: 'ok'|'warn', fix: {key:'edgeHold',value:'on',label:'Kart kenarı tutucu'}|null, measured, limit, op: '>=', unit }`.

- [ ] **Step 1: Testleri yaz** (`boardOf(80, 50)`, `opts({ selectedHoles })`, fdm/petg, `computeDesign`; `sp = (d) => d.checks.find((c) => c.rule === 'FAS-HOLE-SPREAD')`):
  - `holdSpread`: dört köşe (3,5 mm içeride, 80×50) → n 4, spread `73*43/4000`, widthRatio `43/50`; kaydırılmış kutu (+100, +100) aynı sonuç; iki aynı nokta + bir nokta → width 0, NaN yok; köşegen üç nokta → spread > 0,25, widthRatio < 0,25; 50×80 dik kartta oran 50'ye göre.
  - 4 delik → `ok`; delik 0 ve 1 (aynı kenar) → `warn`, `measured 2`, `fix.key 'edgeHold'`; köşegen üç delik (analysis.holes elle: (5,5), (40,25), (75,45)) → `warn`, metinde "doğru"; alt kenar boyunca üç delik ((3,5;3,5), (40;3,5), (76,5;6)) → `warn`, "doğru"; bir köşede üç delik ((3,5;3,5), (15;3,5), (3,5;12)) → `warn`, metinde "bölgesinde".
  - Delik 0 ve 1 + `edgeHold: 'on'` → FAS-HOLE-SPREAD `ok` ya da düzeltmesiz; EDGE-SUPPORT hiçbir bulgusu `error` değil; deliksiz kartta EDGE-SUPPORT bugünkü gibi (pads < 3 → error, mevcut testler).
  - Kenar tutucu açık, iki delik, kenar bandı tamamen dolu (kart altında dört kenar boyunca 3 mm bant bileşeni) → EDGE-SUPPORT `warn` (error değil), EDGE-PRESSER `warn` değil.
  - Delik seçilmemiş (`selectedHoles: new Set()`) → FAS-HOLE-SPREAD bulgusu yok.
  - `FIT_RULES.includes('FAS-HOLE-SPREAD')`, `RULES['FAS-HOLE-SPREAD'].level === 'warn'`, `ids.length === 150`.
- [ ] **Step 2: Koş, kaldığını gör.** `powershell -NoProfile -ExecutionPolicy Bypass -File tools/testpage.ps1` → yeni testler KALDI (holdSpread yok / kural yok).
- [ ] **Step 3: Uygula.** `holdSpread` (zarf genişliği: her nokta çifti doğrusu için diğer noktaların işaretli uzaklıkları tek yandaysa genişlik aday; en küçüğü). EDGE-SUPPORT `spread()` bunu kullanır (değer aynı). `ctx.hasHoles` iken: destek yoksa `warn` ("Kart kenarı tutucu açık ama ... destek için boş yer yok; kart yalnız vidalarla tutuluyor."), varsa `ok`; baskı yoksa `info`. design.js: `usedHoles.length ≥ 1` dalında noktalar = delik merkezleri + `edge.active` ise destek merkezleri; sıra: sayı → doğrusallık → yayılım; `ok` metni sayı, yayılım ve genişliği yazar. catalog.js'e kural ve `moko` kaynağı (MOKO Technology, "Guide to PCB Mounting Holes", https://www.mokotechnology.com/guide-to-pcb-mounting-holes/).
- [ ] **Step 4: Koş, geçtiğini gör.** Beklenen: `Test: <N>, basarisiz: 0, kural: 150`.

### Task 2: FAS-COLLIDE en yakın engel ve hazır aralayıcı önerisi

**Files:**
- Modify: `web/js/design.js:1583-1591`
- Modify: `web/rules/toolbox/inserts.json` (hex-ff'e M2: sw 4, doğrulanan boylar; `aciklama`'ya kaynak)
- Test: `web/test/catalog.html` (aynı V2.14 bloğu)

**Interfaces:**
- Consumes: `options.toolbox.standoffs` (her tip `{ id, sizes: { M2: { sw, lengths } } }`), `ispec.standoff`.
- Produces: FAS-COLLIDE bulgusu `fix` = holeOff (değişmez); aralayıcı sığarsa `fixes: [holeOff, { key: 'standoffType', value: <tip id>, label, manual: true }]`; `limit` = en yakın engelden dmax; `focus` en yakın engel.

- [ ] **Step 1: Testleri yaz** (analysis'e kart altında bileşen ekleyerek, `opts({ screwSpec: { ...M3 } })`):
  - İki engel: parça sırasında önce uzak (delik 0'a 3,3 mm), sonra yakın (2,9 mm) → bulgu yakın engelin adını taşır, `limit === 5.4`.
  - Engel 3,5 mm'de, M3 (köşe 6,35) → `limit 6.6`, `fixes[1]` `{ key: 'standoffType', value: 'hex-ff', manual: true }`, etiket "M3"; engel 3,2 mm'de (dmax 6,0) → aralayıcı önerisi yok.
  - M2 vida, engel 2,9 mm'de (dmax 5,4 ≥ 4,62) → öneri M2; `insertSpec.standoff: 'hex-mf'` iken değer `hex-ff` (hex-mf'de M2 yok).
  - `insertSpec.type: 'standoff'` iken çakışma → aralayıcı önerisi yok; M4 vida (kütüphanede yok) → öneri yok, hata yok.
  - `toolbox.standoffs.find((t) => t.id === 'hex-ff').sizes.M2.sw === 4`.
- [ ] **Step 2: Koş, kaldığını gör.**
- [ ] **Step 3: Uygula.** Engel seçimi: z aralığındaki engellerden `distToBoxXY` en küçüğü (eşitlikte ilk); çakışma koşulu aynı. Aralayıcı: `soGeo` yoksa, tip = seçili tip o boyutta varsa o, yoksa boyutu olan ilk tip; `sw * 1.155 <= dmax`. Metne ek: " Hazır <boyut> aralayıcı (köşeden köşeye Ø<e>) sığar." M2 değerleri Würth WA-SBRII sayfasından okunur.
- [ ] **Step 4: Koş, geçtiğini gör.**

### Task 3: Anında tasarım "yalnız kullanıcıya" düzeltmeyi denemez

**Files:**
- Modify: `web/js/dfm/instant.js` (`movesOf` export ve `fx.manual` atlama; üst açıklama)
- Modify: `web/js/design-ui.js` (`remainingWhy`: manual düzeltme notu)
- Test: `web/test/catalog.html`

**Interfaces:**
- Produces: `export function movesOf(ctx, node, base)` (imza değişmez).

- [ ] **Step 1: Test yaz:** sahte düğüm `{ open: [{ rule: 'FAS-COLLIDE', level: 'error', fix: off, fixes: [off, { ...so, manual: true }] }], spec: base, depth: 4 }` → hamleler `holeOff` içerir, `standoffType` içermez; `manual` olmayan aynı düzeltme hamle olur.
- [ ] **Step 2: Koş, kaldığını gör** (movesOf export değil).
- [ ] **Step 3: Uygula.** remainingWhy: manual düzeltme varsa açıklamaya " <etiket> önerisini arama denemez (bütün deliklere uygulanır); karar kullanıcınındır." eklenir.
- [ ] **Step 4: Koş, geçtiğini gör.**

### Task 4: Doğrulama

- [ ] Tüm testler: `Test: <N>, basarisiz: 0, kural: 150`.
- [ ] 9 kart × 3 süreç V2.13 çıktılarıyla (`$S/t7d/new`) karşılaştırma: Anında tasarım kararları aynı; fark yalnız FAS-HOLE-SPREAD satırı (ve en yakın engel farklıysa FAS-COLLIDE metni).
- [ ] Yerel kart 3 süreç aynı karşılaştırma; GrabCAD UNO tarayıcıda: M2 aralayıcı önerisi, "Bu deliği kullanma" → uyarı → "Kart kenarı tutucu" → uyarı kalkar; aralayıcı yolu → FAS-COLLIDE kalkar.

### Task 5: Belgeler ve sürüm

- [ ] README V2.14 satırı, TASARIM-ALGORITMASI §13, KAYNAKLAR (MOKO yeni kaynak, Würth WA-SBRII, katalog anahtarı `moko`, sürüm geçmişi), spec "Sonuç", `APP_VERSION = '0.35.0 (V2.14)'`.
- [ ] Ön-commit taramaları (STEP, kişisel bilgi, yerel yol) ve yayın sorusu.
