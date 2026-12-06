# Eksen Üçlüsü Ayrı Köşede — Uygulama Planı

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Eksen üçlüsünü yön küpünden çıkarıp görüntüleyicinin sol alt köşesine, daha büyük ve kendi başına taşımak.

**Architecture:** Yeni `web/js/axis-triad.js`: saf `triadAxes(basis)` (geometri) ve `AxisTriad` sınıfı (kendi SVG'si).
Görüntüleyici `render()` içinde küple birlikte `triad.render()` çağırır; küpten üçlü kalkar. Yerleşim CSS'tedir:
`.axis-triad` sol altta; `.viewer-wrap` kapsayıcı sorgusuyla dar görüntüleyicide görünüm çubuğunun üstüne çıkar.

**Tech Stack:** düz ES modülleri, SVG, CSS kapsayıcı sorguları; three.js yalnız kamera dördeyi için.

**Spec:** `docs/superpowers/specs/2026-12-06-view-cube-design.md`, "Eksen üçlüsü ayrı köşede (V2.16.1)" bölümü.

## Global Constraints

- SVG 72 × 72, viewBox `0 0 72 72`; başlangıç (36, 36); kol 22 px; harf merkezi kol ucunun 8 px ötesinde; nokta eşiği
  5,5 px; nokta harfi başlangıcın (+11, −11) yanında; nokta yarıçapı 3,5; arkada sayılma e·d < −0,15.
- Adlar: kap `div.axis-triad#axis-triad`, SVG `svg.axis-triad-svg`, eksen `g.at-axis[data-axis]` (içinde line, circle,
  text); durum sınıfları `.behind`, `.dot`.
- Konum: left ve bottom `--sp-3`; görüntüleyici 680 px'ten darsa bottom `calc(var(--sp-3) + var(--h-sm) + 8px + var(--sp-2))`;
  768 px'ten dar ekranda `scale(.8)` (köken sol alt), left 6 px.
- Çizgi 2,5 px yuvarlak uçlu; arkadaki kesikli `3.5 2.5`; harf `700 12px var(--sans)`, hale `--viewer-bg` 3 px
  (`paint-order: stroke`); renkler `--axis-x/y/z`.
- Etkileşim yok: `pointer-events: none`, `aria-hidden="true"`.
- Sürüm 0.37.1 (V2.16.1) kalır. Commit yalnız kullanıcının onayıyla, tek sürüm commit'i olarak main'e.

## Review Focus

1. Görünüm çubuğu en geniş hâlinde (Gelişmiş, kutu adımı) dar görüntüleyicide üçlüyle kesişmemeli.
2. Tema değişince üçlü yeniden çizim olmadan renk değiştirmeli (renkler belirteçlerden).
3. Üçlünün bulunduğu köşede fare ve dokunma modeli döndürmeye devam etmeli.
4. Telefonda (375 px) üçlü küçülmeli, çubuğun üstünde kalmalı; harfler kesilmemeli.
5. Yüksek karşıtlık modunda üçlü görünür kalmalı.

---

### Task 1: Üçlü modülü ve geometrisi

**Files:**
- Create: `web/js/axis-triad.js`
- Modify: `web/test/viewcube.html` (geometri bölümü 7: `G.triadAxes` yerine yeni modül)

**Interfaces:**
- Produces: `triadAxes({ r, u, d }) → [{ axis, x1, y1, x2, y2, lx, ly, behind, dot }]` (arkadan öne, e·d artan);
  `TRIAD_SIZE = 72`.

- [ ] **Step 1: Failing tests.** "üçlü: önden X sağa 22 px, Z yukarı 22 px, Y nokta ve arkada; harfler 8 px ötede; iso'da
  yalnız Y arkada ve önce çizilir": önden x1 = 36, y1 = 36; X (x2 − x1, y2 − y1) = (22, 0), harf (66, 36); Z (0, −22),
  harf (36, 6); Y nokta, arkada, harf (47, 25). "üçlü: 200 rastgele yönde uçlar ve harfler 72 px kutuda, harfler kenardan
  en az 6 px içeride".
- [ ] **Step 2: Run** `powershell -NoProfile -ExecutionPolicy Bypass -File tools/testpage.ps1 -Page test/viewcube.html`.
  Expected: FAIL (modül yok).
- [ ] **Step 3: Implement** `triadAxes` ve sabitleri `web/js/axis-triad.js`'te (`basisFromQuaternion` `viewcube-geom.js`'ten).
- [ ] **Step 4: Run** aynı komut. Expected: PASS.

### Task 2: Küpten çıkar, görüntüleyiciye bağla, biçimle

**Files:**
- Modify: `web/js/axis-triad.js`, `web/js/viewcube.js`, `web/js/viewer.js`, `web/js/main.js`, `web/index.html`,
  `web/css/style.css`, `web/test/viewcube.html`

**Interfaces:**
- Consumes: `triadAxes` (Task 1).
- Produces: `class AxisTriad { constructor(container, camera); render() }`; `Viewer` seçeneği `triadContainer`.

- [ ] **Step 1: Failing tests (DOM).** "dom: küpte eksen üçlüsü yok" (`.vc-triad`, `.vc-axis` yok). "dom: üçlü kendi kabında:
  72 px SVG, aria-hidden, fareyi engellemez, üç eksen; önden X sağa 22, Z yukarı 22, Y nokta; X rengi --axis-x". "dom:
  üçlü aynı kamerada özniteliklere dokunmaz, kamera dönünce güncellenir".
- [ ] **Step 2: Run** test sayfası. Expected: FAIL.
- [ ] **Step 3: Implement.** `AxisTriad` (yapıcıda bir kez çizer); `viewcube.js`'ten `triadG`, `axisEls`, `renderTriad`,
  `triadOrder` silinir; `viewer.js` `render()` içinde `this.triad?.render()`; `main.js` `triadContainer: $('#axis-triad')`;
  `index.html` küpten sonra `#axis-triad`; CSS: `.vc-axis` kuralları `.at-axis` olur, yerleşim, kapsayıcı sorgusu, dar
  ekran, zorlanmış renk.
- [ ] **Step 4: Run** test sayfası. Expected: PASS.

### Task 3: Belgeler ve doğrulama

- [ ] README: V2.16.1 satırı, Arayüz maddesi, dosya ve test listesi.
- [ ] Bütün test sayfaları (viewcube, catalog, samples) ve öz-test. Expected: hepsi geçer.
- [ ] Önizleme: 1366 × 768 (Gelişmiş ve Temel), 1024 × 768, 768 × 1024, 375 × 812'de üçlü ile en geniş çubuğun
  dikdörtgenleri kesişmez, üçlü görüntüleyicinin içindedir; ekran görüntüsü.
- [ ] Commit öncesi taramalar; yayın önerisi.
