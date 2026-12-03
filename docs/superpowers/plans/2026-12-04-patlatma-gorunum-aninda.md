# Katmanlı patlatma, malzeme görünümü, üst çubukta Anında tasarım (V2.6) — uygulama planı

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 3B önizlemede montajı katmanlara ayıran patlatma, malzemeye göre varsayılan görünüm ve üst çubukta Anında tasarım düğmesi.

**Architecture:** Patlatma ofsetleri three.js'siz saf modülde (`web/js/explode.js`) dinlenme sınır kutularından hesaplanır; görüntüleyici yalnızca uygular ve canlandırır. Görünüm tek tablodan (`web/rules/appearance.json`) saf çözücüyle (`web/js/appearance.js`) okunur; yüzey deseni `web/js/surface.js` içinde `onBeforeCompile` ile parça koordinatından üretilir. Düğme mevcut `data-instant` işleyicisini kullanır.

**Tech Stack:** Statik ES modülleri (derleme yok), three.js 0.170 (CDN), test: `web/test/catalog.html` + `tools/selftest.ps1` (başsız Edge).

**Spec:** `docs/superpowers/specs/2026-12-04-patlatma-gorunum-aninda-design.md`

## Global Constraints

- Derleme adımı ve yeni bağımlılık yok; three.js sürümü 0.170 kalır.
- Arayüz metinleri Türkçe; erişilebilir ad her düğmede korunur.
- Satır sonu dosyanın mevcut biçiminde kalır (CRLF: main.js, index.html, style.css, catalog.html, README.md, docs/*.md; LF: viewer.js, design-ui.js).
- Yalnızca görsel: katı model, BOM, hesaplar, inceleme ve PDF montaj paftası değişmez.
- `prefers-reduced-motion: reduce` iken animasyon yok.
- Commit öncesi STEP ve kişisel bilgi denetimi; commit mesajı Türkçe, sonunda `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

## Review Focus

1. Patlatılmışken yeniden oluşturma ya da `setFasteners` (vida tipi değişimi): parçalar animasyonsuz ve kaymadan patlatılmış yerine oturur (dinlenme konumu ofset uygulanmadan alınır). → Task 2 tarayıcı adımı.
2. Patlatılmışken kartta seçme, vurgulama ve "Göster": taşınan karta isabet eder (dünya matrisleri güncel). → Task 2 tarayıcı adımı.
3. Animasyon sürerken Patlat'a yeniden basmak: geçiş o anki konumdan geri döner, sıçramaz. → Task 2 tarayıcı adımı.
4. Kapaksız, burçsuz (doğrudan vida), geçmeli kapaklı ya da DIN klipsli kutu: eksik katman hata vermez. → Task 1 testi.
5. Tema ya da Şeffaf değişimi: malzeme rengi tema rengine dönmez; saydam malzeme Şeffaf kapalıyken kendi opaklığını korur. → Task 4 tarayıcı adımı.

---

### Task 1: Patlatma yerleşimi (saf modül)

**Files:**
- Create: `web/js/explode.js`
- Test: `web/test/catalog.html` (yeni "V2.6 Patlatma" bloğu)

**Interfaces:**
- Produces:
  - `explodeGap(height: number) → number` — `clamp(0.12·height, 2.5, 10)`.
  - `explodeLayout(items, { gap? }) → { gap, offsets: Map<id, [dx,dy,dz]>, bounds: {min,max} }`
    - `item = { id, layer, box: {min:[x,y,z], max:[x,y,z]}, core?: {min,max}, dir?: [x,y,z], travel?: number }`
    - `layer ∈ base, clip, below, side, insert, pcb, pcbWasher, pcbScrew, lid, lidWasher, lidScrew, panel, lidPanel`
    - `gap` verilmezse `explodeGap(base ∪ lid yüksekliği)`; ikisi de yoksa tüm kutuların yüksekliği.

Algoritma (spec tablosu):

```
base: 0
insert: dz = max(travel ?? kutu yüksekliği) + g
pcb, pcbWasher, pcbScrew, lid, lidWasher, lidScrew (bu sırayla, katman başına tek dz):
  dz = g · (pcb ? 2 : 1)
  yerleşmiş her p (base + önceki yukarı katmanlar) XY'de örtüşüyorsa:
    üst = (katman pul/vida ve p.core varsa p.core.max.z, yoksa p.box.max.z) + p.dz
    dz = max(dz, üst + g − i.box.min.z)
below: dz = −(max(travel ?? (i.box.max.z − base.box.min.z)) + g)
clip:  dz = −max(2g, örtüşen base/below için: c.box.max.z − (p.box.min.z + p.dz) + g)
side:  ofset = dir · ((travel ?? 1,6 · dir yönündeki genişlik) + g)
panel: ofset = dir · (dir yönündeki genişlik + g)
lidPanel: [0,0,dz_lid] + dir · (dir yönündeki genişlik + g)
XY örtüşme: aralıklar 0,01 mm'den fazla kesişir.
```

- [ ] **Step 1: Write the failing tests** (catalog.html, sentetik montaj; H = 32 → g = 3,84)

```js
// base [0,0,0]-[100,60,30]; insert (20,20) z 4..8; pcb [10,10,6]-[90,50,22], core z 8..9.6
// pcbWasher [17,17,9.6]-[23,23,10.1]; pcbScrew [18.5,18.5,3.6]-[21.5,21.5,12]
// lid [0,0,27]-[100,60,32]; lidScrew [1.5,1.5,14]-[4.5,4.5,34.5]
// below (alttan vida) [18,18,-6]-[22,22,5]; clip [30,20,-8]-[70,40,0]
// side (kare somun) [17,17,5]-[23,23,7] dir [1,0,0]; panel [100,25,10]-[108,35,20] dir [1,0,0]
// lidPanel [45,25,32]-[55,35,40] dir [0,0,1]
check('explodeGap 20/50/200', [explodeGap(20), explodeGap(50), explodeGap(200)] ≈ [2.5, 6, 10]);
check('taban sabit', dz(base) === 0 && dx,dy === 0);
check('burç: boy + g', dz(insert) ≈ 4 + g);
check('kart ağzın üstünde', 6 + dz(pcb) ≥ 30 + g − 1e-9);
check('eksen yığını sıralı ve boşluklu', insert < pcb.core < pcbWasher < pcbScrew, her geçişte aralık ≥ g − 1e-9);
check('vida ucu pulun g üstünde', 3.6 + dz(pcbScrew) ≈ 10.1 + dz(pcbWasher) + g);
check('kapak her şeyin üstünde', 27 + dz(lid) ≥ max(22 + dz(pcb), 12 + dz(pcbScrew)) + g − 1e-9);
check('kapak vidası kapağın üstünde', 14 + dz(lidScrew) ≥ 32 + dz(lid) + g − 1e-9);
check('katman sırası', dz: insert < pcb < pcbWasher < pcbScrew < lid < lidScrew);
check('alttan vida aşağı', dz(below) ≈ −(5 + g));
check('klips aşağı, en az 2g', dz(clip) ≈ −2g);
check('kare somun yana', offset(side) ≈ [1.6·6 + g, 0, 0]);
check('panel elemanı dışa', offset(panel) ≈ [8 + g, 0, 0]);
check('kapak panel elemanı kapakla', offset(lidPanel) ≈ [0, 0, dz(lid) + 8 + g]);
check('sınır kutusu', bounds.max.z ≈ 34.5 + dz(lidScrew) && bounds.min.z ≈ −8 + dz(clip));
check('eksik katman: yalnız taban+kapak', explodeLayout([base, lid]) hata vermez, dz(lid) ≈ 30 + g − 27);
check('boş liste', explodeLayout([]).offsets.size === 0);
check('kapaksız (geçmeli kapak yok, vida yok)', base+insert+pcb ile hata yok, dz(pcb) > dz(insert));
```

- [ ] **Step 2: Run** `powershell -File tools/selftest.ps1` → yeni denetimler FAIL (modül yok).
- [ ] **Step 3: Implement** `explodeGap`, `explodeLayout` in `web/js/explode.js` (yukarıdaki algoritma).
- [ ] **Step 4: Run** selftest → tümü PASS, önceki 367 PASS korunur.

### Task 2: Görüntüleyicide katmanlı patlatma

**Files:**
- Modify: `web/js/viewer.js` (`setEnclosure`, `setFasteners`, `addFasteners`, `clearEnclosure`, `setEnclosureOptions`, `applyEnclosureOptions`, `viewBox`, `rebuildHelpers`/`buildGrid`)
- Modify: `web/js/design-ui.js:3101` (`explodeOffset` kalkar)
- Modify: `web/js/main.js:418` (E kısayolu), `web/index.html` yardım tablosu (E satırı)

**Interfaces:**
- Consumes: `explodeLayout`, `explodeGap` (Task 1).
- Produces: `viewer.setEnclosure(meshes, { screws, inserts, panel })` (explodeOffset yok); `viewer.encOpts.exploded` aynı anlamda.

- [ ] **Step 1:** `addFasteners` her nesneye `userData.ex = { layer, dir?, travel? }` yazar: vida `s.lid ? lidScrew : pcbScrew`; pul `captive` ise vidanın katmanı, değilse `lidWasher|pcbWasher`; heatset/helicoil `insert`; aralayıcı `insert` (`travel = male || 0`); altıgen somun ve aralayıcının alt vidası/pulu/somunu `below`; kare somun `side` (`dir` = axis 0 → `[dir,0,0]`, 1 → `[0,dir,0]`); panel `v.part === 'lid' ? lidPanel : panel` (`dir = v.dir`).
- [ ] **Step 2:** `setFasteners` sonunda dinlenme konumunu (`userData.rest`) ve kutusunu alır, `explodeLayout`'u kurar (taban, kapak, klips ağları; kart `modelBox`, `core` = `analysis.board.box`); ofset `this.explodeT` ile uygulanır.
- [ ] **Step 3:** `applyExplode(t)`: kapak/klips tutucusu `t·ofset`; kapak çocukları `rest + t·(ofset − kapakOfseti)`; `modelGroup` ve `guideGroup` `t·ofset(pcb)`; ızgara `t·(patlatılmış alt − dinlenme alt)`; patlatma çizgileri (kesik, `--enclosure-edge`, opaklık 0,7) her elemanın dinlenme noktasından şimdiki noktasına; `scene.updateMatrixWorld()`.
- [ ] **Step 4:** `setEnclosureOptions({exploded})` 450 ms easeInOut canlandırır (o anki t'den), reduce-motion'da anında; açılırken patlatılmış `bounds` görünüşe sığmıyorsa `orientTo(..., {fit:true, box})`. `clearEnclosure` kart ve kılavuz ofsetini sıfırlar.
- [ ] **Step 5:** design-ui `setEnclosure` çağrısından `explodeOffset` kalkar; main.js'de `k === 'e'` → `[data-enc="exploded"]` görünürse tıklanır; yardım tablosuna `E — Patlatılmış görünüş`.
- [ ] **Step 6: Tarayıcı** (ornek-kart, FDM PETG): Patlat → taban, burç, kart, pul, vida, kapak, kapak vidası ayrı ve çakışmasız; ekran görüntüsü. Review Focus 1–3: patlatılmışken vida tipi değiştir (parçalar yerinde), kartta bileşen seç (vurgu doğru), animasyon ortasında ikinci basış (geri döner). Konsolda hata yok.

### Task 3: Görünüm tablosu ve çözücü (saf)

**Files:**
- Create: `web/rules/appearance.json`, `web/js/appearance.js`
- Test: `web/test/catalog.html` ("V2.6 Görünüm" bloğu)

**Interfaces:**
- Produces:
  - `appearanceFor(table, rules) → { id, color, roughness, metalness, opacity, surface, scale, label } | null` — `rules.id` (`fdm/petg`) ile kayıt; yüzey kayıtta yoksa `table.processes[rules.process]`; `layers` ölçeği `rules.process_params.layer_height`, yoksa `table.surfaces.layers.scale`.
  - `checkAppearanceTable(table, index) → string[]` — index.json'daki her süreç/malzeme için kayıt; `color` `#rrggbb`; `roughness, metalness, opacity` 0–1; `surface ∈ layers|plain|brushed|texture`.

Tablo değerleri (sRGB; doğal renk kuralı, spec):

| id | renk | pürüz. | metal | opak. | yüzey |
|---|---|---|---|---|---|
| fdm/pla | #eeece3 | 0.42 | 0 | 1 | layers |
| fdm/petg | #dce8ea | 0.30 | 0 | 0.82 | layers |
| fdm/abs | #ebe3cc | 0.50 | 0 | 1 | layers |
| fdm/asa | #e6e0cf | 0.55 | 0 | 1 | layers |
| fdm/pc | #e3ebee | 0.30 | 0 | 0.75 | layers |
| fdm/pa12 | #ece8dc | 0.60 | 0 | 1 | layers |
| fdm/pacf | #2a2c2f | 0.78 | 0 | 1 | layers |
| fdm/petgcf | #2e3033 | 0.72 | 0 | 1 | layers |
| cnc/pom | #f3f1ea | 0.35 | 0 | 1 | plain |
| cnc/pomh | #f1eee4 | 0.30 | 0 | 1 | plain |
| cnc/pa6 | #efe7d4 | 0.45 | 0 | 1 | plain |
| cnc/pa66 | #ede5d0 | 0.45 | 0 | 1 | plain |
| cnc/pet | #f4f3ee | 0.30 | 0 | 1 | plain |
| cnc/peek | #cdb58e | 0.38 | 0 | 1 | plain |
| cnc/pei | #c47f2a | 0.20 | 0 | 0.85 | plain |
| cnc/ptfe | #f5f4ef | 0.55 | 0 | 1 | plain |
| cnc/uhmw | #f1f1ec | 0.50 | 0 | 1 | plain |
| cnc/pp | #ebe8dd | 0.45 | 0 | 0.90 | plain |
| cnc/pc | #e6eef2 | 0.08 | 0 | 0.45 | plain |
| cnc/pmma | #e8f2f5 | 0.04 | 0 | 0.35 | plain |
| cnc/pvc | #5c6468 | 0.40 | 0 | 1 | plain |
| cnc/abs | #e9e1c9 | 0.45 | 0 | 1 | plain |
| cnc/al6061 | #cfd3d8 | 0.33 | 1 | 1 | brushed |
| injection/abs | #e8e0c8 | 0.60 | 0 | 1 | texture |
| injection/pcabs | #e4dfd2 | 0.60 | 0 | 1 | texture |

Yüzey ölçekleri: layers 0,2 mm (kural setinden), brushed 0,05 mm, texture 0,15 mm.

- [ ] **Step 1: Write the failing tests:** `checkAppearanceTable(table, index)` → `[]`; `appearanceFor(table, petgRules).surface === 'layers' && scale === 0.2`; `layer_height: 0.28` olan kural → `scale === 0.28`; `cnc/al6061` → `surface 'brushed'`, `metalness 1`; `injection/abs` → `'texture'`; `cnc/pom` → `'plain'`; bilinmeyen id → `null`; tablo `null` → `null`; bozuk tabloda (`color: 'kırmızı'`, `opacity: 2`) `checkAppearanceTable` iki sorun döndürür.
- [ ] **Step 2: Run** selftest → FAIL.
- [ ] **Step 3: Implement** tablo (yukarıdaki değerler, `aciklama` alanında renk kuralı ve temsilî notu) ve iki fonksiyon.
- [ ] **Step 4: Run** selftest → PASS.

### Task 4: Yüzey gölgelendiricisi ve görüntüleyicide görünüm

**Files:**
- Create: `web/js/surface.js`
- Modify: `web/js/viewer.js` (`setAppearance`, gövde/kapak/klips ağ malzemeleri, kenar rengi, `applyEnclosureOptions` saydamlık, `applyTheme`, `focus/clearFocus`, ortam haritası paylaşımı)
- Modify: `web/js/design-ui.js` (tablo yükleme ~250, `syncAppearance()` renderAll'da)

**Interfaces:**
- Consumes: `appearanceFor` (Task 3).
- Produces:
  - `createSurfaceMaterial(app, { envMap }) → THREE.MeshStandardMaterial` — `defines.IKRA_SURFACE` (0 plain, 1 layers, 2 brushed, 3 texture), `customProgramCacheKey` yüzeye göre; `userData.baseOpacity = app.opacity`.
  - `viewer.setAppearance({ base: app|null, lid: app|null })` — null ise tema rengi (bugünkü davranış).

Gölgelendirici (yalnızca bu kısım plana yazılır, gerisi standart):

```glsl
// vertex: varying vec3 vIkraP; ... vIkraP = transformed;   (parça koordinatı, mm)
// fragment, normal_fragment_maps sonrası:
// layers : u = vIkraP.z / scale; s = 2·fract(u) − 1; gObj = (0, 0, −k·s);  söndürme: 1 − smoothstep(0.3, 0.8, fwidth(u))
// brushed: q = (0.02·x, y, z) / scale; gürültü n(q); gObj = ileri fark ∇n · k; pürüzlülük ± 0,1·(n − 0,5)
// texture: q = vIkraP / scale; gürültü n(q); gObj = ileri fark ∇n · k
// gView = mat3(viewMatrix) · gObj   (tutucularda yalnızca öteleme var)
// normal = normalize(normal − söndürme · (gView − dot(gView, normal) · normal))
```

- [ ] **Step 1:** `surface.js`: değer gürültüsü (hash tabanlı), yukarıdaki üç desen; `k` (eğim): layers 0,6, brushed 0,25, texture 0,35. Ortam haritası yoğunluğu: metal 1,0, plastik 0,3.
- [ ] **Step 2:** Görüntüleyici: gövde ve klips `base`, kapak `lid` malzemesi; kenar rengi bağıl parlaklık > 0,45 ise `#3a434c`, değilse `#aab3bc` (opaklık 0,55); Şeffaf açık → opaklık `min(0,32, baseOpacity)`, kapalı → `baseOpacity` (<1 ise `transparent`, `depthWrite: false`); `applyTheme` görünüm varken rengi değiştirmez; `clearFocus` ağın kendi malzemesine döner.
- [ ] **Step 3:** design-ui: `state.appearance = await fetch('rules/appearance.json')` (hata → null, uyarı yok); `syncAppearance()` gövde = `state.rules`, kapak = `lidSel ? lidRules : rules`; anahtar değişince `viewer.setAppearance`.
- [ ] **Step 4: Tarayıcı:** FDM PETG (yarı saydam, yakında katman izi), FDM PA-CF (siyah, açık kenar), CNC POM (beyaz), CNC 6061 (metal, fırça izi), enjeksiyon ABS (mat doku), ayrı kapak malzemesi (kapak farklı); açık/koyu tema; Şeffaf aç/kapat (Review Focus 5); uzaklaşınca desende titreme yok. Ekran görüntüleri.

### Task 5: Üst çubukta Anında tasarım

**Files:**
- Modify: `web/index.html` (appbar: `#review-toggle` öncesine düğme; Gereksinimler'deki `.instant-box` → yönlendirme metni)
- Modify: `web/css/style.css` (üst çubuk birincil düğme; dar ekranda yalnızca simge zaten `.appbar .label` kuralıyla)

**Interfaces:**
- Consumes: `data-instant` işleyicisi ve `setInstantBusy` (design-ui, değişmez).

- [ ] **Step 1:** Düğme: `<button type="button" class="btn sm primary instant-top" id="instant-top" data-instant disabled title="Anında tasarım: kararları seçilen yöntem ve gereksinimlerle kendisi verir (tek adımda geri alınır)">` + şimşek simgesi + `<span class="label">Anında tasarım</span>`.
- [ ] **Step 2:** Gereksinimler'de büyük düğme kalkar; yerine: "Kararları kendisi vermesi için üst çubuktaki **Anında tasarım** düğmesi kullanılabilir: montaj delikleri, kapak bağlantısı, vida ve gövde tarafı, freze çapı, port açıklığı. Tek adımda geri alınır."
- [ ] **Step 3: Tarayıcı:** kart yokken devre dışı; ornek-kart yüklenince etkin; tıklayınca arama çalışır, Tasarım aşamasına geçer, rapor görünür; 1400 px ve dar (≤1199 px) genişlikte görünüm; klavyeyle erişim (Tab sırası).

### Task 6: Belgeler, sürüm, test, yayın

**Files:**
- Modify: `web/js/main.js:12` → `'0.27.0 (V2.6)'`; `README.md` (V2.6 paragrafı, sürüm satırı, klasör listesi: explode.js, appearance.js, surface.js, appearance.json); `docs/TASARIM-ALGORITMASI.md` (önizleme notu ve §13 V2.6); `docs/KAYNAKLAR.md` (doğal renkler ve yüzey yöntemi için okunan kaynaklar, "Durum: … okundu (V2.6)").

- [ ] **Step 1:** Belgeler ve sürüm.
- [ ] **Step 2: Run** selftest → tüm denetimler PASS (367 + yeni).
- [ ] **Step 3:** STEP ve kişisel bilgi denetimi; commit (Türkçe mesaj + Co-Authored-By); main'e push.
- [ ] **Step 4:** Canlı sitede sürüm 0.27.0 ve Patlat davranışı.
