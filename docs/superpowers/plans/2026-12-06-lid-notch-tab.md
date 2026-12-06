# Çentik dolgu dili (V2.12) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** IP'siz kutuda her üstten açık port çentiğinin açıklık üstündeki kısmını kapaktan inen bir dolgu dili
doldurur. Kutuda boşluk kalmaz; FDM, CNC ve enjeksiyonda katı model kurulur.

**Architecture:**
- `web/js/notchtab.js` (yeni, saf): dil planı (`planNotchTabs`) ve enjeksiyonda dilin arkasında kapak dilini
  kesme (`trimLipBehindTabs`).
- `web/js/design.js`: planı portlardan sonra çağırır; sonucu tasarıma, katı model geometrisine, kapak
  derinliğine, kapak INJ-DRAFT sınırına ve `LID-NOTCH-TAB` bulgusuna taşır.
- `web/js/cad-worker.js`: kapağa dili ekler (düz blok ya da enjeksiyonda açılı loft).
- `treat.js` / `review.js`: kapak derinliği ve dil çıkma açısı.
- `design-ui.js`: özet satırı ve rapor.

**Tech Stack:** Derleme adımı olmayan ES modülleri, replicad/OCCT WASM. Birim testleri `web/test/catalog.html`
içinde, `tools/testpage.ps1` ile koşar. Uygulama `tools/selftest.ps1` ile koşar. PowerShell 5.1 ve perl var;
Node ve Python yok.

**Spec:** `docs/superpowers/specs/2026-12-06-lid-notch-tab-design.md`

**Yürütme:** satır içi (superpowers:executing-plans), ajan yok. Görev başına commit yok; tek sürüm commit'i
kullanıcının "Evet, yayınla" onayından sonra main'e atılır. Defter:
`.superpowers/sdd/2026-12-06-lid-notch-tab/progress.md`.

## Global Constraints

- Dil yalnız `!seal` ve `pt.enabled && pt.cut !== false && pt.style === 'notch'` portlarda. IP tasarımının çıktısı
  V2.11 ile aynı kalır.
- Genişlik: `[pt.a0 + fit, pt.a1 − fit]` (duvar boyu ekseni `pt.along`). `fit` = `design.params.fit`.
- Normal yön: dış düzlem `pt.outerPlane` ile `pt.inner − pt.dir·(fit + TAB_EMBED)` arası. `TAB_EMBED = 0.3`.
- Düşey: alt `pt.pathTop`, üst `cavTop`. Aynı duvarda aralığı dile giren başka port alt kenarı yükseltir:
  - açık çentik: `q.pathTop`,
  - açık pencere: `q.zHi + (q.roof || 0)`,
  - kapalı port: `q.z1 + rules.cutout_clearance_z`.
- `TAB_MIN = 1` (V): yükseklik ya da genişlik bundan azsa dil yok; port `skipped` listesine girer.
- Enjeksiyon kapağı (`lr.process === 'injection'`):
  - Kapak dili her dilin arkasında `[t.min[al] + lipT, t.max[al] − lipT]` aralığında kesilir.
  - Kalan parça `LIP_MIN_LENGTH` (4 mm) altındaysa atılır.
- Örnek karta ya da tek karta özgü veri/mantık yok (bellek: tüm kartlarda doğrula).
- Satır sonları:
  - LF: `design.js`, `cad-worker.js`, `notchtab.js` (yeni), `catalog.html`.
  - CRLF: `catalog.js`, `main.js`, `design-ui.js`, `README.md`, `docs/TASARIM-ALGORITMASI.md`,
    `docs/KAYNAKLAR.md`.
  - `treat.js` ve `review.js`'e dokunmadan önce `file` ile bak, olanı koru.
- Kullanıcıya dönük metin Türkçe; sayılar `f()` ile (ondalık virgül).
- Sürüm `0.33.0 (V2.12)`.

## Review Focus

1. **Komşu açıklık:** RPi 4 +X duvarında yan yana USB yığınları ve Ethernet var. Aralıkları kesişen açıklıklarda
   dil komşu konnektörün üstüne inmez, altı komşunun üst kenarında biter. Test: Task 1 `r4`.
2. **Kullanıcı stil seçimi:**
   - Duvarı geçen konnektöre pencere seçilirse o porta dil yok.
   - Çentik seçilirse dil var.

   Test: Task 2, I1/I3.
3. **IP tasarımı:** IP67'de çentik yok, dil ve `LID-NOTCH-TAB` çıkmaz. Test: Task 2, I4. Ayrıca Task 6 korpusu.
4. **Kalan boşluk 1 mm'den az:** en yüksek parça duvarı geçen konnektör olduğunda dil eklenmez ve bulgu bunu
   söyler. Test: Task 1 `r3`, Task 2 I5.
5. **Farklı süreçte kapak:** FDM gövde + enjeksiyon kapakta gövde açısızdır.
   - Dil kapağın kendi açısını alır (`tabDraftDeg`).
   - Kök anma ölçüsünde kalır, böylece çentiğe sürtmez.

   Test: Task 3 M0; Task 4 kökten uca loft formülü.

---

### Task 1: `notchtab.js` saf yardımcılar

**Files:**
- Create: `web/js/notchtab.js` (LF)
- Test: `web/test/catalog.html` (import satırı ~38'in yanına; yeni blok v272 bloğundan sonra, ~1750)

**Interfaces:**
- Produces:
  - `export const TAB_MIN = 1`, `export const TAB_EMBED = 0.3`.
  - `export function planNotchTabs(ports, { fit, cavTop, cutoutClearanceZ, seal = false })` →
    `{ tabs, skipped }`.
    - `tabs`: `{ key, name, partId, side, axis, along, dir, min: [x, y, z], max: [x, y, z], w, h, zNotch, raisedBy }`.
      Burada `axis = pt.axis` (normal), `along = pt.along`, `zNotch = pt.zLo`, `raisedBy` komşu adı ya da `null`.
    - `skipped`: `{ key, name, side, w, h }`.
  - `export function trimLipBehindTabs(lipBars, tabs, { overlap, minLen })` → yeni `lipBars` dizisi. Biçim
    `{ side, min, max, depth }`. Çubuğun duvar boyu ekseni `side` ±X ise 1, ±Y ise 0.

- [ ] **Step 1: Testi yaz** (yeni blok; `near` yerel tanımlı)

```js
// ---------- V2.12 Çentik dolgu dili (notchtab.js) ----------
{
  const near = (a, b, e = 1e-6) => Math.abs(a - b) <= e;
  const P = (o) => ({ enabled: true, cut: true, style: 'notch', side: '+X', axis: 0, along: 1, dir: 1, inner: 90, outerPlane: 92,
    a0: 20, a1: 30, zLo: 2, pathTop: 9, zHi: 21, roof: 0, z1: 8, name: 'J1', key: '1|+X', partId: 1, ...o });
  const base = { fit: 0.2, cavTop: 20, cutoutClearanceZ: 0.5 };
  const t1 = planNotchTabs([P()], base).tabs[0];
  check('v212: dolgu dili çentik − 2·boşluk genişlikte, açıklık üstünden kapağa, dış yüz dış duvarda, içte boşluk + 0,3 mm',
    !!t1 && near(t1.min[1], 20.2) && near(t1.max[1], 29.8) && near(t1.min[2], 9) && near(t1.max[2], 20) && near(t1.h, 11) && near(t1.w, 9.6) &&
    near(t1.max[0], 92) && near(t1.min[0], 89.5) && t1.zNotch === 2 && t1.raisedBy === null, JSON.stringify(t1));
  const t2 = planNotchTabs([P({ side: '-X', dir: -1, inner: 10, outerPlane: 8 })], base).tabs[0];
  check('v212: −X duvarında dil dış düzlemden iç düzlemin 0,5 mm içine', near(t2.min[0], 8) && near(t2.max[0], 10.5), JSON.stringify(t2));
  check('v212: pencere, kapalı port, açıklıksız port ve IP tasarımı dil almaz',
    [P({ style: 'window' }), P({ enabled: false }), P({ cut: false })].every((q) => planNotchTabs([q], base).tabs.length === 0) &&
    planNotchTabs([P()], { ...base, seal: true }).tabs.length === 0);
  const r3 = planNotchTabs([P({ pathTop: 19.2 }), P({ name: 'J9', key: '9|-Y', side: '-Y', a0: 50, a1: 51.2 })], base);
  check('v212: kalan boşluk ya da dil genişliği 1 mm\'den azsa dil yok, atlananlarda listelenir',
    r3.tabs.length === 0 && r3.skipped.length === 2 && near(r3.skipped.find((s) => s.name === 'J1').h, 0.8) && near(r3.skipped.find((s) => s.name === 'J9').w, 0.8), JSON.stringify(r3));
  const r4 = planNotchTabs([P(), P({ name: 'J2', key: '2|+X', a0: 29, a1: 40, pathTop: 13 }),
    P({ name: 'W', key: '3|+X', style: 'window', a0: 21, a1: 24, zHi: 10, roof: 1.5 }), P({ name: 'Y', key: '4|-Y', side: '-Y', pathTop: 18 })], base);
  const j1 = r4.tabs.find((t) => t.name === 'J1');
  const j2 = r4.tabs.find((t) => t.name === 'J2');
  check('v212: aynı duvarda aralığı dile giren açıklık dilin altını yükseltir (çentik pathTop, pencere zHi + roof); başka duvar etkilemez',
    near(j1.min[2], 13) && j1.raisedBy === 'J2' && near(j2.min[2], 13) && j2.raisedBy === null, JSON.stringify(r4.tabs));
  const bar = { side: '+X', min: [89.3, 5, 17], max: [89.8, 45, 20], depth: 3 };
  const tab = { side: '+X', along: 1, min: [89.5, 20.2, 9], max: [92, 29.8, 20] };
  const tr = trimLipBehindTabs([bar], [tab], { overlap: 1.2, minLen: 4 });
  check('v212: kapak dili dolgu dilinin arkasında kesilir, uçlarda 1,2 mm bindirme kalır',
    tr.length === 2 && near(tr[0].min[1], 5) && near(tr[0].max[1], 21.4) && near(tr[1].min[1], 28.6) && near(tr[1].max[1], 45) &&
    tr.every((b) => b.depth === 3 && b.side === '+X' && near(b.min[0], 89.3) && near(b.max[2], 20)), JSON.stringify(tr));
  check('v212: kesimden kalan 4 mm\'den kısa parça atılır; başka kenardaki dil değişmez',
    trimLipBehindTabs([{ ...bar, min: [89.3, 18, 17], max: [89.8, 24, 20] }], [tab], { overlap: 1.2, minLen: 4 }).length === 0 &&
    trimLipBehindTabs([{ ...bar, side: '-X' }], [tab], { overlap: 1.2, minLen: 4 }).length === 1);
}
```

- [ ] **Step 2: Koş, düştüğünü gör**

Run: `powershell -NoProfile -ExecutionPolicy Bypass -File tools/testpage.ps1`
Expected: sayfa modül hatasıyla yüklenmez (notchtab.js yok) ya da v212 satırları başarısız.

- [ ] **Step 3: `web/js/notchtab.js`'i yaz.** Global Constraints'teki kurallar.
  - Komşu taramasında `q !== pt` ve `q.side === pt.side` koşulu; kesişme `q.a0 < tabA1 − 1e-6 && q.a1 > tabA0 + 1e-6`.
  - `a0/a1`'i sonlu olmayan portu atla.
  - `trimLipBehindTabs` her çubuktan aynı kenardaki dillerin kesim aralıklarını çıkarır; z ve normal ölçüleri korur.

- [ ] **Step 4: Koş, geçtiğini gör**

Run: `powershell -NoProfile -ExecutionPolicy Bypass -File tools/testpage.ps1`
Expected: `basarisiz 0`.

---

### Task 2: Tasarıma bağla (FDM/CNC/IP), kural ve metinler

**Files:**
- Modify: `web/js/design.js`
  - import
  - ~1109 `openPorts` sonrası plan
  - 1031 yorum
  - 3085 PORT-INSERT
  - 3122 PORT-AUTO-NOTCH
  - ~3283 `cat = 'kapak'` bloğu (yeni bulgu)
  - 2623 `lidFeatH`
  - ~3736 geometri
  - ~3792 sonuç
- Modify: `web/js/dfm/catalog.js:259-261` (PORT-AUTO-NOTCH gerekçesi), `:285` yanına `LID-NOTCH-TAB`
- Modify: `web/js/design-ui.js:4304` (`reportSection`: selftest raporu dilleri görsün)
- Test: `web/test/catalog.html` v272 bloğunun sonu (~1748, kapanan `}` öncesi; `I0…I4`, `portBy`, `insOf`
  burada tanımlı)

**Interfaces:**
- Consumes: Task 1 `planNotchTabs`, `TAB_MIN`.
- Produces:
  - `design.notchTabs` (Task 1 `tabs`).
  - `design.geometry.notchTabs`: `{ min, max, axis, along, dir, zNotch }[]`.
  - Bulgu `LID-NOTCH-TAB` (`cat 'kapak'`, `{ part: 'lid', measured: en büyük h, unit: 'mm' }`).
  - `reportSection().notchTabs`: `{ name, side, h, w }[]`.

- [ ] **Step 1: Testi yaz** (v272 bloğunun sonuna)

```js
  // ---------- V2.12 Çentik dolgu dili: tasarım ----------
  const tabOf = (L, n) => (L.design.notchTabs || []).find((t) => t.name === n);
  const ntOf = (L) => L.findings.filter((fd) => fd.rule === 'LID-NOTCH-TAB');
  const tabsOk = (L) => (L.design.notchTabs || []).every((t) => {
    const pt = portBy(L, t.name); const fit = L.design.params.fit;
    return pt && pt.style === 'notch' && Math.abs(t.min[t.along] - (pt.a0 + fit)) < 1e-6 && Math.abs(t.max[t.along] - (pt.a1 - fit)) < 1e-6 &&
      t.min[2] >= pt.pathTop - 1e-6 && Math.abs(t.max[2] - L.design.z.cavTop) < 1e-6 && Math.abs(t.zNotch - pt.zLo) < 1e-6;
  });
  check('v212: FDM\'de iki takma çentiği (SMA +X, USB-C −Y) kapaktan inen dolgu diliyle kapanır; duvara ulaşmayan pencere dil almaz',
    I0.design.notchTabs.length === 2 && !!tabOf(I0, SMA.name) && !!tabOf(I0, USBC.name) && !tabOf(I0, NEAR.name) && tabsOk(I0) &&
    Math.abs(tabOf(I0, SMA.name).min[2] - sma0.pathTop) < 1e-6 && I0.design.geometry.notchTabs.length === 2, JSON.stringify(I0.design.notchTabs));
  check('v212: LID-NOTCH-TAB dilleri adlarıyla sayar; PORT-INSERT metni dolgu dilini anar',
    ntOf(I0).length === 1 && ntOf(I0)[0].level === 'info' && ntOf(I0)[0].text.includes(SMA.name) && ntOf(I0)[0].text.includes(USBC.name) &&
    insOf(I0).every((fd) => /dolgu dili/.test(fd.text)), ntOf(I0).map((fd) => fd.text).join(' | '));
  check('v212: kullanıcı pencere seçerse o porta dil yok; çentik seçerse var',
    !tabOf(I1, SMA.name) && !!tabOf(I1, USBC.name) && !!tabOf(I3, SMA.name) && !!tabOf(I3, USBC.name) && tabsOk(I1) && tabsOk(I3), JSON.stringify(I1.design.notchTabs));
  check('v212: IP67\'de çentik yok, dolgu dili ve LID-NOTCH-TAB çıkmaz', I4.design.notchTabs.length === 0 && ntOf(I4).length === 0);
  const TALLJ = { name: 'Tall_Jack_Edge', box: { min: [20, -3, 1.6], max: [28, 6, 14.2] } };
  const I5 = runDesignLoop({ ...withPorts([CAP, TALLJ]), maxAbove: { value: 12.6, partId: 2, name: TALLJ.name } }, petg, { userParams: { topClearance: 1 } }, opts());
  const tj = portBy(I5, TALLJ.name);
  check('v212: kalan boşluk 1 mm\'den azsa dil yok, LID-NOTCH-TAB bunu söyler',
    tj?.style === 'notch' && I5.design.z.cavTop - tj.pathTop < 1 && !tabOf(I5, TALLJ.name) && ntOf(I5).some((fd) => fd.text.includes(TALLJ.name) && /1 mm'den az/.test(fd.text)),
    `${tj?.style} ${I5.design.z.cavTop} ${tj?.pathTop} || ${ntOf(I5).map((fd) => fd.text).join(' | ')}`);
  const C0 = runDesignLoop(anI, await rulesFor('cnc/al6061'), { userParams: {} }, opts());
  const cMax = Math.max(...C0.design.notchTabs.map((t) => t.h));
  const cTool = C0.design.geometry.lidToolDiameter ?? C0.design.geometry.toolDiameter;
  const cDepth = C0.design.checks.find((c) => c.rule === 'CNC-POCKET-DEPTH' && c.part === 'lid');
  check('v212: CNC kapak işleme derinliği dolgu dilini sayar', C0.design.notchTabs.length > 0 && cMax > 3 && !!cDepth && Math.abs(cDepth.measured - cMax / cTool) < 0.01,
    `${cMax} / Ø${cTool}: ${cDepth?.text}`);
```

- [ ] **Step 2: Koş, düştüğünü gör**

Run: `powershell -NoProfile -ExecutionPolicy Bypass -File tools/testpage.ps1`
Expected: v212 tasarım satırları başarısız (`notchTabs` yok).

- [ ] **Step 3: design.js'e bağla**
  - **Plan:** `openPorts`'tan hemen sonra:
    `const { tabs: notchTabs, skipped: notchTabSkipped } = planNotchTabs(ports, { fit, cavTop, cutoutClearanceZ: rules.cutout_clearance_z, seal: !!seal });`
  - **Derinlik:** `lidFeatH` listesine `...notchTabs.map((t) => t.h)`.
  - **Dışa aktarım:**
    - Sonuç nesnesine `notchTabs`.
    - `geometry`'ye `notchTabs: notchTabs.map((t) => ({ min: t.min, max: t.max, axis: t.axis, along: t.along, dir: t.dir, zNotch: t.zNotch }))`.
    - `reportSection`'a `notchTabs: (d.notchTabs || []).map((t) => ({ name: t.name, side: t.side, h: t.h, w: t.w }))`.
  - **Metinler:** `const tabbed = new Set(notchTabs.map((t) => t.key));` ile PORT-INSERT ve PORT-AUTO-NOTCH
    sonundaki "kapak üstünü kapatır." şöyle olur:
    `${tabbed.has(pt.key) ? 'açıklığın üstünü kapaktan inen dolgu dili kapatır' : 'kapak üstünü kapatır'}.`
    1031 yorumu da "(kapaktan inen dolgu dili kapatır, V2.12)" olur.
  - **Bulgu:** `cat = 'kapak'` bloğuna `LID-NOTCH-TAB` info. Metin:
    - Dil varsa:

      ``${n} port çentiği kapaktan inen dolgu diliyle kapanır: ${t.name} (${t.side}, ${f(t.h)} mm[, ${t.raisedBy} açıklığının üstünde])… Dil çentik yanlarında ${f(fit)} mm pay bırakır.``

      Enjeksiyon kapağında şu cümle eklenir: `Kapak dili dolgu dillerinin arkasında kesildi (kalın kesit olmasın).`
    - Atlanan varsa şu cümle eklenir:

      ``${adlar}: çentikte kalan boşluk ya da dil genişliği ${f(TAB_MIN)} mm'den az, dil eklenmedi.``

      Dil yoksa yalnız bu cümle yazılır.
- [ ] **Step 4: catalog.js**
  - `LID-NOTCH-TAB`:
    ```
    R('Çentik dolgu dili', 'kapak', ALL, 'info', 'Üstten açık port çentiğinin açıklık üstünde kalan kısmını kapaktan inen dolgu dili doldurur; kutuda boşluk kalmaz. Dil çentik yanlarında kapak boşluğu kadar pay bırakır, dış yüzü duvarla aynı düzlemdedir; kalan boşluk ya da dil genişliği 1 mm\'den azsa eklenmez (V). Enjeksiyonda kapak dili dolgu dilinin arkasında kesilir: birleşim, komşu etin %40–60\'ı sınırını aşan kalın kesit olur.', [S.protolabsWall], 'medium', 85)
    ```
  - PORT-AUTO-NOTCH gerekçesinin sonu: `…uzatılır; üstünü kapaktan inen dolgu dili (LID-NOTCH-TAB) ya da kapak kapatır.`

- [ ] **Step 5: Koş, geçtiğini gör**

Run: `powershell -NoProfile -ExecutionPolicy Bypass -File tools/testpage.ps1`
Expected: `basarisiz 0`, `kural 149`. I5 sınırı tutmazsa fikstürün en yüksek parçasını değiştir, kuralı değil;
defterde ruling olarak yaz.

---

### Task 3: Enjeksiyon: kapak dili kesimi, çıkma açısı sınırı, derinlik tüketicileri

**Files:**
- Modify: `web/js/design.js`
  - kapak dili planlayıcısının sonu (~1292, son `lipBars.push` döngüsünden sonra)
  - `lidDraftCheck` (~2796–2817)
- Modify: `web/js/treat.js`
  - :299 `presserDraftDeg: 0` yanına `tabDraftDeg: 0`
  - :358 kural eşlemesi `tabDraftDeg: 'INJ-DRAFT'`
  - :425 `tubeLen`
  - :434 yanı
  - :438 ve :465 sıfırlamaları
- Modify: `web/js/dfm/review.js:213-214` (`LID_DRAFT_KEYS`), `:287` (`depthOf`), `:412-415` (`limitOf`)
- Test: `web/test/catalog.html` (Task 2 satırlarının ardına)

**Interfaces:**
- Consumes: Task 1 `trimLipBehindTabs`, Task 2 `notchTabs`, `design.geometry.notchTabs`.
- Produces:
  - `INJ-DRAFT` kapak denetiminde `limits.tab`, değeri `lidTubeDraft(lidT, tabH, draft_angle_min)`.
  - `treatmentFor(...).lid.tabDraftDeg` (yalnız enjeksiyon kapağı; diğerlerinde 0).
  - Katı model rapor anahtarı `'tab.draft'` (Task 4 yazar, review.js okur).

- [ ] **Step 1: Testi yaz**

```js
  const absR = await rulesFor('injection/abs');
  const J0 = runDesignLoop(anI, absR, { userParams: {} }, opts());
  const behind = (L) => L.design.notchTabs.filter((t) => L.design.lipBars.some((b) => b.side === t.side &&
    b.min[t.along] < t.max[t.along] - L.design.params.lipT - 1e-6 && b.max[t.along] > t.min[t.along] + L.design.params.lipT + 1e-6));
  const lidDraftOf = (L) => L.design.checks.find((c) => c.rule === 'INJ-DRAFT' && c.part === 'lid');
  const jMax = Math.max(...J0.design.notchTabs.map((t) => t.h));
  check('v212: enjeksiyonda her port çentik ve dolgu dili alır; kapak dili dillerin arkasında kesilir; FDM\'de kesilmez',
    J0.design.notchTabs.length === 3 && behind(J0).length === 0 && behind(I0).some((t) => t.name === SMA.name),
    JSON.stringify({ tabs: J0.design.notchTabs.map((t) => [t.name, t.min[t.along], t.max[t.along]]), lips: J0.design.lipBars.map((b) => [b.side, b.min, b.max]) }));
  check('v212: kapak INJ-DRAFT dolgu dili sınırını taşır (limits.tab = lidTubeDraft)',
    Math.abs(lidDraftOf(J0)?.limits?.tab - lidTubeDraft(J0.design.params.lidT, jMax, absR.draft_angle_min)) < 1e-9, JSON.stringify(lidDraftOf(J0)?.limits));
  const lrowT = (key, size) => ({ part: 'lid', key, feature: key, kind: 'draft', size, applied: size, unit: '°', ok: true, limited: false, count: 1, rule: 'INJ-DRAFT', note: '' });
  const jTr = treatmentFor(J0.design, absR);
  const tabLim = lidDraftOf(J0).limits.tab;
  const post = (deg) => reviewBuild(J0.design, [lrowT('draft.plate', jTr.lid.draftDeg), lrowT('lip.draft', jTr.lid.lipDraftDeg), lrowT('tab.draft', deg)]).filter((fd) => fd.rule === 'INJ-DRAFT');
  check('v212: katı model sonrası kapak INJ-DRAFT dolgu dili satırını kendi sınırıyla değerlendirir',
    post(tabLim)[0]?.level === 'ok' && post(tabLim - 0.5)[0]?.level !== 'ok' && /çentik dolgu dilleri/.test(post(tabLim - 0.5)[0]?.text || ''), post(tabLim - 0.5)[0]?.text);
  const M0 = runDesignLoop(anI, petg, { userParams: {} }, opts({ lidRules: absR }));
  const mTr = treatmentFor(M0.design, petg, absR);
  check('v212: FDM gövde + enjeksiyon kapakta dil kapağın kendi açısını alır; gövde politikasında 0',
    M0.design.notchTabs.length === 2 && mTr.lid.tabDraftDeg === lidTubeDraft(M0.design.params.lidT, Math.max(...M0.design.notchTabs.map((t) => t.h)), absR.draft_angle_min) &&
    mTr.base.tabDraftDeg === 0 && treatmentFor(I0.design, petg).lid.tabDraftDeg === 0, JSON.stringify({ lid: mTr.lid.tabDraftDeg, base: mTr.base.tabDraftDeg }));
```

- [ ] **Step 2: Koş, düştüğünü gör**

Run: `powershell -NoProfile -ExecutionPolicy Bypass -File tools/testpage.ps1`
Expected: bu dört satır başarısız.

- [ ] **Step 3: Uygula**
  - **design.js:** planlayıcıdan sonra şu satır gelir:
    `if (lr.process === 'injection' && notchTabs.length) lipBars.splice(0, lipBars.length, ...trimLipBehindTabs(lipBars, notchTabs, { overlap: lipT, minLen: LIP_MIN_LENGTH }));`
  - **lidDraftCheck:**
    - `tabH = max(t.h)`, `tabLimit = tabH > 0 ? lidTubeDraft(lidT, tabH, lrules.draft_angle_min) : null`.
    - `parts` metni: `${f(tabH)} mm boyundaki çentik dolgu dillerine en az ${f(tabLimit)}°`.
    - `limit` hesabına girer.
    - `limits`'e `...(tabLimit !== null ? { tab: tabLimit } : {})`.
  - **treat.js:**
    - `tubeLen` listesine `...(g.notchTabs || []).map((b) => b.max[2] - b.min[2])` eklenir.
    - Enjeksiyon kapağında `presserH` satırının yanına:
      `const tabH = …; if (tabH > 0) lid.tabDraftDeg = lidTubeDraft(lidT, tabH, lr.draft_angle_min);`
    - `base.tabDraftDeg = 0` ve `clip.tabDraftDeg = 0`.
  - **review.js:**
    - `'tab.draft': 'çentik dolgu dilleri'`.
    - `const tabLim = optL ?? numOrNull(lc?.limits?.tab) ?? tubeLim;` ve `limitOf`'a `t.key === 'tab.draft' ? tabLim`.
    - `depthOf('lid')` listesine `...(g.notchTabs || []).map((b) => (b.max?.[2] ?? 0) - (b.min?.[2] ?? 0))`.

- [ ] **Step 4: Koş, geçtiğini gör**

Run: `powershell -NoProfile -ExecutionPolicy Bypass -File tools/testpage.ps1`
Expected: `basarisiz 0`.

---

### Task 4: Katı model (cad-worker.js)

**Files:**
- Modify: `web/js/cad-worker.js`
  - `legacyLid` :370 sonrası
  - `buildLidTreated` kapak dili döngüsünden (:1665–1714) sonra, geçme kolundan önce
  - `presserSolid` yanına yardımcı

**Interfaces:**
- Consumes: `g.notchTabs` (Task 2), `L.tabDraftDeg` (Task 3), `st.baseDraft`, `st.pocketGrow`, `st.rim`,
  `presserSolid(pr, deg)`.
- Produces: kapakta dil katısı; enjeksiyonda rapor satırı `{ key: 'tab.draft', kind: 'draft', size: tabDeg, rule: 'INJ-DRAFT' }`.

- [ ] **Step 1:** `legacyLid`: `for (const t of g.notchTabs || []) lid = lid.fuse(makeBox(t.min, t.max));`.

- [ ] **Step 2:** `buildLidTreated`'da `tabDeg = L.process === 'injection' ? Math.max(st.baseDraft || 0, L.tabDraftDeg || 0) : 0`.
  - `tabDeg` 0 ise `adds`'e `{ key: 'tab', feature: 'çentik dolgu dili', shape: null, plain: () => makeBox(t.min, t.max), treats: [] }`.
  - Değilse `presserSolid(tabTip(t, g, st, tabDeg), tabDeg)` eklenir; not: `kökte gövde çentiği eksi kapak boşluğu, uca doğru incelir`.
  - `tabTip` kökü gövdenin ağızdaki ölçüsünden kurar, ucu her yüzde `h·tan(tabDeg)` içeri alır:

```js
function tabTip(t, g, st, deg) {
  const tb = st.baseDraft ? tanD(st.baseDraft) : 0;
  const s = (t.max[2] - t.min[2]) * tanD(deg);
  const outerGrow = (st.rim.L - g.outer.L) / 2;
  const min = [...t.min];
  const max = [...t.max];
  const w = (g.cavTop - t.zNotch) * tb; // açılı çentik ağızda bu kadar geniş
  min[t.along] -= w; max[t.along] += w;
  if (t.dir > 0) { max[t.axis] += outerGrow; min[t.axis] += st.pocketGrow; } else { min[t.axis] -= outerGrow; max[t.axis] -= st.pocketGrow; }
  for (const k of [t.along, t.axis]) { min[k] += s; max[k] -= s; }
  return { min, max };
}
```

- [ ] **Step 3: Kur ve karşılaştır.**
  - Sunucuyu her koşu kendisi açar: `tools/selftest.ps1` ve `-Root` ağacı.
  - `S=<scratchpad>`, `git archive 2aa6735 | tar -x -C $S/v211tree`.
  - `raspberry-pi-4b` ve `ornek-kart` için, `{"process":"fdm","material":"petg"}`,
    `{"process":"cnc","material":"al6061"}` ve `{"process":"injection","material":"abs"}` ayarlarıyla koş:
    `tools/selftest.ps1 -Sample <id> -Build 1 -Instant 1 -CfgFile <cfg> -OutFile $S/v212/<id>-<p>.json`.
  - Aynısını V2.11 ağacıyla `-Root $S/v211tree` ile koş.

Expected:
- `why` her koşuda `built`; `buildError` null.
- `report.notchTabs` dolu.
- Kapak hacmi V2.11'e göre artar. Artış Σ w·h·(duvar + fit) değerinin ±%20'si içinde olmalı (dil–kapak dili
  bindirmesi düşer).
- Enjeksiyonda `treatReport`'ta `tab.draft` satırı uygulanmış (`applied > 0`) ve hata notu yok.

---

### Task 5: Arayüz, belgeler, sürüm

**Files:**
- Modify: `web/js/design-ui.js:3636` (özet satırı, CRLF)
- Modify: `web/js/main.js:15` → `'0.33.0 (V2.12)'`
- Modify: `README.md`
  - durum başlığı :88
  - özellik listesi
  - sürüm tablosu :468
- Modify: `docs/TASARIM-ALGORITMASI.md`
  - :123 portlar paragrafı
  - :763 sürüm notları
- Modify: `docs/KAYNAKLAR.md:122-123` (K1 kullanımına V2.12 kapak dili kesimi)

- [ ] **Step 1:** Özet: `Kapak dili` satırından sonra `d.notchTabs?.length` varsa
  `['Çentik dolgu dili', `${n} dil`, d.notchTabs.map((t) => `${t.name} ${f2(t.h)} mm`).join(' · ')]`.
- [ ] **Step 2:** Belgeler. Yazılacaklar:
  - Kullanıcının bulduğu eksik ve çözüm.
  - Ölçü kuralları: genişlik, kalınlık, alt kenar, 1 mm (V).
  - Süreç farkları:
    - FDM/CNC'de kapak diliyle kaynaşır.
    - Enjeksiyonda dil arkası kesilir (K1) ve dil açılıdır.
    - CNC kapak plakası `lidT + dil boyu`'ndan işlenir.
  - IP etkilenmez.
  - Doğrulama tablosu (Task 6'dan).
- [ ] **Step 3:** Koş: `tools/testpage.ps1` → `basarisiz 0`.

---

### Task 6: Tüm kartlarda doğrulama ve yayın hazırlığı

- [ ] **Step 1: IP'siz kurulum matrisi.** 9 kart için Task 4 Step 3'teki üç ayarla `-Build 1 -Instant 1` koş.
  - Kartlar: ornek-kart, arduino-uno-r3, raspberry-pi-4b, esp32-devkitc, nucleo-64, pico-w, olimex-esp32-evb,
    beaglebone-black, jetson-nano.
  - Arka planda, sürece göre üç ayrı `-Port`.
  - Tablo sütunları: kart, süreç, `why`, çentik sayısı, dil sayısı, dil boyları, atlanan, hata sayısı.
  - Expected: 27/27 `built`; hata sayısı V2.11 ile aynı ya da az.
- [ ] **Step 2: IP'siz karşılaştırma.**
  - Aynı 27 koşu `-Build 0 -Instant 1` ile, V2.12 ağacında ve `-Root $S/v211tree`'de.
  - `$S/noip/cmp.pl` ile karşılaştır.
  - Expected:
    - Dış ölçü ve açıklıklar aynı.
    - Farklar yalnızca şunlar: `LID-NOTCH-TAB:info`; CNC kapağında `CNC-POCKET-DEPTH`; Anında'nın bunlardan
      doğan kararları.
    - Başka fark varsa nedenini bul ve ruling yaz.
- [ ] **Step 3: IP korpusu.** `docs/KORPUS.md` başındaki komutla koş.
  - Expected: tablo satırları değişmez (`git diff docs/KORPUS.md` yalnız tarih/sürüm satırı).
- [ ] **Step 4: Ekran görüntüsü.** `preview_start` ile (`.claude/launch.json`) Raspberry Pi 4 + FDM PETG + IP yok.
  - Kurulum bitince kapalı kutuyu +X yanından gösteren ekran görüntüsünü al.
- [ ] **Step 5: Son inceleme.**
  - Öz inceleme (ajan yok); her `Ruling:` ve ertelenen küçük not listelenir.
  - Commit öncesi taramalar: STEP, kişisel bilgi, yerel yol, noreply e-posta.
  - Kullanıcıya "Evet, yayınla" sorusu.
