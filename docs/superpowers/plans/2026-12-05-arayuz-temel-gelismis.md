# Arayüz yenileme: üç adım, Temel ve Gelişmiş görünüm (V2.7) — uygulama planı

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Yedi aşamalı arayüzü üç adıma (Kart · Üretim ve sabitleme · Kutu) indirmek. Temel | Gelişmiş görünüm anahtarı, Temel'de kontrol listesi, kulaklı varsayılan kutu ve örnek karttan üç tıkla dosya.

**Architecture:** Görünüm ve adım mantığı DOM'suz saf modüllerde durur (`ui-mode.js`, `steps.js`, `checklist.js`, `zip.js`) ve catalog.html'de sınanır; main.js ve design-ui.js yalnızca çizer ve bağlar. Görünüm düzeyi yalnızca CSS ile gösterir ya da gizler (`<html data-mode>`, `.adv-only`, `.basic-only`); iki görünümün içeriği her güncellemede çizilir, anahtar hiçbir şeyi yeniden hesaplamaz. index.html'de kimlikler korunur, düğümler yeni yerlerine taşınır; eski `ui.selectStage` kimlikleri bir kapıyla adımlara çevrilir. Anında tasarım kulak sayısını ve montaj vidasını kulak duvarıyla aynı yöntemle ele alır: kök o anki seçimdir, `null` korumak demektir, değer yalnızca bir kural düzeltmesiyle değişir.

**Tech Stack:** Statik ES modülleri (derleme yok), three.js 0.170.0, replicad/OCCT çalışanı. Test: `web/test/catalog.html` (`tools/testpage.ps1`, başsız Edge). DOM davranışı tarayıcı önizlemesinde doğrulanır ("ikra-test", port 8081, uygulama `/web/index.html`).

**Spec:** `docs/superpowers/specs/2026-12-05-arayuz-temel-gelismis-design.md`

## Global Constraints

- Derleme adımı ve yeni bağımlılık yok; three.js 0.170.0 kalır.
- Değişmeyenler: geometri, DFM kuralları ve kaynakları, inceleme döngüsü, katı model (cad-worker.js), STEP/STL/PDF/BOM içerikleri, proje dosyası biçimi. İstisna: mount.js'teki iki yeni düzeltme ve Anında tasarımın `mountCount`/`mountSize` kararları.
- Görünüm seçimi yalnızca `localStorage['ikra.uiMode']` içinde tutulur (`'basic'` | `'advanced'`, varsayılan `'basic'`); projeye yazılmaz. Görünüm değişimi tasarım durumunu, geri alma geçmişini ve seçili adımı değiştirmez.
- Satır sonu dosyanın bugünkü biçiminde kalır.
  - CRLF: main.js, viewer.js, mount.js, dfm/catalog.js, index.html, style.css, catalog.html, README.md, docs/*.md.
  - LF: design-ui.js, dfm/instant.js, rules/index.json ve yeni modüller.
  - Spec 5 viewer.js'i LF sayıyor; dosya CRLF'dir.
- Metinler spec 7.13 tablosundaki gibi birebir yazılır. Arayüz Türkçedir; terimler yardımdaki Sözlük'le tutarlıdır.
- Görsel ayrıntılar (aralıklar, simgeler, geçişler) için referans prototiptir: https://claude.ai/artifact/GEkd7eGYPmsnPk8tT2TZJ7#play-Main. Yalnızca web/css/style.css belirteçleri kullanılır.
- Bir adımın panelinde tek birincil (`.btn.primary`) düğme vardır ve alt çubuktadır; satır ve şerit düğmeleri ikincil biçimdedir (spec 4).
- Erişilebilirlik:
  - seçim grupları `role="radiogroup"`/`role="radio"` ve ok tuşlarıyla çalışır;
  - açılır bölümler başlık + düğme desenini korur;
  - duyurular `ui.announce` canlı bölgesinden yapılır;
  - dar ekranda çekmece inert desenini korur;
  - yeni renk eşleşmeleri açık ve koyu temada ≥ 4,5:1'dir.
- Kısayollar: H, F, 1–6, G, E, T, Ctrl+Z/Y/S/O aynı kalır. I (İçini göster) ve M (Montaj yerleri) eklenir. Kutuya ait I, M ve E 1. adımda çalışmaz.
- Yayın:
  - commit öncesi STEP ve kişisel bilgi denetimi;
  - commit mesajı Türkçe, sonunda `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`;
  - commit ve push yalnızca son görevde, main'e.

## Review Focus

1. **Proje dosyasıyla açılış** (`mount` alanı olmayan eski proje): 3. adım açılır, "varsayılan kararlar" şeridi görünmez, sabitleme `none` kalır ve kontrol listesinde "Sabitleme yok" satırı çıkar. Görünüm düzeyi değişmez. → Task 8 tarayıcı adımı.
2. **Görünüm değişiminin kenar durumları:** odak Gelişmiş'e özgü bir alandayken, Kontrol çekmecesi açıkken ya da "Tasarlanıyor…" sürerken Temel'e geçiş. Odak anahtara gider, çekmece kapanır, proje JSON'u ve geri alma durumu aynı kalır. → Task 5 ve Task 6 tarayıcı adımları.
3. **Yapışık alt çubuk odaklanan öğeyi örtmez** (WCAG 2.2, 2.4.11): panelin dibindeki alanlara Tab ile inilince alan alt çubuğun arkasında kalmaz; 1024 ve 390 px. → Task 5 tarayıcı adımı.
4. **İndirme kapısı ve ZIP:**
   - model hazırlanırken birincil düğme kapalıdır ve nedeni yazılıdır;
   - açık hatada onay penceresindeki "Hataları göster" Temel'de kontrol listesine, Gelişmiş'te Kontrol paneline götürür;
   - DIN klipsli FDM kutuda ZIP üç dosya içerir;
   - proje adındaki `/ \ : * ? " < > |` dosya adına geçmez.
   → Task 3 testi (`safeStem`) + Task 8 tarayıcı adımı.
5. **Montaj yerleri vurgusu:**
   - Serbest seçiliyken ya da tasarım yokken düğme kapalıdır ve M bir şey yapmaz;
   - tabandan vida ve DIN ray doğru çizilir;
   - başka kart yüklenince eski vurgu kalmaz;
   - 1. adımda kutu düğmeleri gizlenir, kullanıcının Gövde/Kapak/PCB tercihleri 2. adımda geri gelir.
   → Task 7 tarayıcı adımı.

Test komutu (her görevde): `powershell -NoProfile -ExecutionPolicy Bypass -File tools/testpage.ps1`. Bugün "Test: 401, basarisiz: 0, kural: 136" yazar. Yeni modülü içe aktaran test, modül yazılmadan sayfayı yükletmez; bu, beklenen kırmızıdır.

---

### Task 1: Görünüm düzeyi ve adım modeli (saf modüller)

**Files:**
- Create: `web/js/ui-mode.js`, `web/js/steps.js`
- Modify: `web/rules/index.json` (`"common": true`)
- Modify: `web/js/design-ui.js:131-136,142,2643` (`CONTROL_CAT`, `ctrlCat`, `DEFAULT_MATERIAL`, `worstOf` steps.js'e taşınır; design-ui içe aktarır, davranış aynı)
- Test: `web/test/catalog.html` (yeni blok "V2.7 Görünüm ve adımlar")

**Interfaces:**
- Produces (`ui-mode.js`):
  - `UI_MODE_KEY = 'ikra.uiMode'`, `UI_MODES = ['basic', 'advanced']`.
  - `readUiMode(storage) → 'basic'|'advanced'`. Depolama yoksa, `getItem` hata atarsa ya da değer tanınmazsa `'basic'`.
  - `writeUiMode(storage, mode) → boolean`. Geçersiz kipte ya da hatada `false` döner, hiçbir şey yazılmaz.
- Produces (`steps.js`):
  - `STEPS = ['kart', 'uretim', 'kutu']`.
  - `STEP_LABELS = { kart: 'Kart', uretim: 'Üretim ve sabitleme', kutu: 'Kutu' }`.
  - `REQ_CATS = ['surec', 'ip', 'montaj', 'rf']`.
  - `CONTROL_CAT`, `ctrlCat(fd)`, `worstOf(list)`, `DEFAULT_MATERIAL`: design-ui'deki tanımlar aynen.
  - `stepOfStage(id) → 'kart'|'uretim'|'kutu'|null`: kart → kart; req → uretim; design, loop, solid, final, output → kutu.
  - `stepStatus(stepId, { findings = [], phase = 'idle', analysis = null }) → 'done'|'warn'|'error'|'run'|'pending'`:
    - **kart:** analysis yok → pending; `board` yok → error; `warnings` içinde `level: 'warn'` → warn; değilse done (main.js:528'deki kural; `warnings` yoksa boş sayılır).
    - **uretim:** phase `idle` → pending. Değilse `ctrlCat ∈ REQ_CATS` bulgularının worstOf'u: error → error, warn → warn, ok ya da null → done.
    - **kutu:** phase `invalid` ya da `build-error` → error; kalan kategorilerde error → error; phase `building` ya da `designing` → run; kalanlarda warn → warn; phase `built` → done; değilse pending.
  - `PROCESS_CARDS`:
    - `{ id: 'fdm', name: '3B baskı', hint: 'Hızlı ve ucuz; tek adetten küçük seriye.' }`
    - `{ id: 'cnc', name: 'CNC işleme', hint: 'Metal ya da plastik; dayanıklı ve hassas.' }`
    - `{ id: 'injection', name: 'Enjeksiyon', hint: 'Kalıp pahalı; binlerce adette parça ucuz.' }`
  - `envCards(sealing) → [{ id, ip, name, hint, checked }]`:
    - `ic`: ip `none`, "İç mekân", "Kuru ortam; conta gerekmez.";
    - `dis`: ip `IP65`, "Dış mekân · IP65", "Kapağa conta eklenir; toz ve su jetine karşı.";
    - `su`: ip `IP67`, "Su geçirmez · IP67", "Conta ve sızdırmaz geçişler; kısa süre suya batabilir.";
    - IP66 seçiliyse `dis` seçilidir ve adı "Dış mekân · IP66" olur; `none` ya da boş değer → `ic`.
  - `defaultMaterialId(proc) → id`: `DEFAULT_MATERIAL[proc.id]` listede varsa o, yoksa ilk malzeme.
  - `materialChoices(proc, selectedId) → { common: [m], more: [m] }`:
    - common, `common: true` olanlardır: önce varsayılan, sonra index.json sırası;
    - seçili malzeme yaygın değilse common'ın sonuna eklenir ve more'dan çıkar.
  - `materialSummary(title) → string`: " — " işaretinden sonrası; işaret yoksa `''`.
  - `summaryChips({ process, materialLabel, mount, mountCount, sealing }) → string[]`. Sırasıyla:
    - sürecin kısa adı;
    - malzeme etiketi;
    - sabitleme: ears → `${n} kulak, ${size}`, floor → `tabandan ${n} × ${size}`, din → `DIN ray`, none → `Serbest`;
    - seçili ortam kartının adı.
  - `boardFacts(analysis) → [label, value][]`, sayılar tr-TR biçiminde:
    - Kart: `80 × 50 mm, 1,6 mm`;
    - Montaj delikleri: `4 × Ø3,2`; çaplar farklıysa `4 delik`; yoksa `yok`;
    - En yüksek parça: `üstte 10 mm, altta 2 mm`;
    - Kenar bağlantıları: kart dışı parçalardan `overhang` kenarı olanlar ile `near` kenarı olup `isConnectorName` (ports.js) tutanlar, virgülle; yoksa `yok`.

- [ ] **Step 1: Write the failing tests** (içe aktarmalara ui-mode.js ve steps.js eklenir)

```js
// st: Map'li sahte depolama { getItem, setItem }; bozuk: iki yöntem de hata atar; m: st'nin Map'i
check('v27: ui-mode: okuma ve yazma; geçersiz değer, depolama yokluğu ve hatası Temel',
  readUiMode(null) === 'basic' && readUiMode(bozuk) === 'basic' && readUiMode(st) === 'basic' &&
  writeUiMode(st, 'advanced') && m.get('ikra.uiMode') === 'advanced' && readUiMode(st) === 'advanced' &&
  !writeUiMode(st, 'uzman') && m.get('ikra.uiMode') === 'advanced' && !writeUiMode(bozuk, 'basic') &&
  (m.set('ikra.uiMode', 'x'), readUiMode(st) === 'basic'));
check('v27: eski aşama → adım',
  ['kart', 'req', 'design', 'loop', 'solid', 'final', 'output', 'x'].map(stepOfStage).join() === 'kart,uretim,kutu,kutu,kutu,kutu,kutu,');
check('v27: adım durumu',
  stepStatus('kart', {}) === 'pending' && stepStatus('kart', { analysis }) === 'done' &&
  stepStatus('kart', { analysis: { ...analysis, warnings: [{ level: 'warn' }] } }) === 'warn' &&
  stepStatus('kart', { analysis: { ...analysis, board: null } }) === 'error' &&
  stepStatus('uretim', { phase: 'built', findings: [{ cat: 'montaj', level: 'warn' }] }) === 'warn' &&
  stepStatus('uretim', { phase: 'built', findings: [{ cat: 'montaj', level: 'warn', waived: { reason: 'abc' } }] }) === 'done' &&
  stepStatus('uretim', { phase: 'built', findings: [{ cat: 'genel', level: 'error' }] }) === 'done' &&
  stepStatus('uretim', { phase: 'built', findings: [{ rule: 'CNC-NUT-POCKET-TOOL', cat: 'surec', level: 'error' }] }) === 'done' &&
  stepStatus('kutu', { phase: 'build-error' }) === 'error' && stepStatus('kutu', { phase: 'invalid' }) === 'error' &&
  stepStatus('kutu', { phase: 'building', findings: [{ cat: 'kapak', level: 'warn' }] }) === 'run' &&
  stepStatus('kutu', { phase: 'built', findings: [{ cat: 'kapak', level: 'warn' }] }) === 'warn' &&
  stepStatus('kutu', { phase: 'built' }) === 'done' && stepStatus('kutu', { phase: 'idle' }) === 'pending');
// idx = index.json; P(id): süreç; ids(list): kimlikler virgülle
check('v27: index.json: süreç başına 1–4 yaygın malzeme, varsayılan yaygın, her title " — " içerir',
  idx.processes.every((p) => { const n = p.materials.filter((x) => x.common).length;
    return n >= 1 && n <= 4 && p.materials.find((x) => x.id === defaultMaterialId(p)).common && p.materials.every((x) => x.title.includes(' — ')); }));
check('v27: malzeme seçimleri',
  ids(materialChoices(P('fdm'), 'petg').common) === 'petg,pla,abs,asa' && materialChoices(P('fdm'), 'petg').more.length === 4 &&
  ids(materialChoices(P('fdm'), 'pacf').common) === 'petg,pla,abs,asa,pacf' && materialChoices(P('fdm'), 'pacf').more.length === 3 &&
  ids(materialChoices(P('cnc'), 'pom').common) === 'pom,pc,abs,al6061' &&
  ids(materialChoices(P('injection'), 'abs').common) === 'abs,pcabs' && materialChoices(P('injection'), 'abs').more.length === 0);
check('v27: malzeme özeti, ortam kartları, özet çipleri, kart özeti',
  materialSummary('PETG — darbe ve nem dayanımlı, genel amaçlı') === 'darbe ve nem dayanımlı, genel amaçlı' && materialSummary('PETG') === '' &&
  envCards('IP66').find((c) => c.checked)?.name === 'Dış mekân · IP66' && envCards('none').find((c) => c.checked)?.id === 'ic' &&
  envCards('IP67').find((c) => c.checked)?.id === 'su' &&
  summaryChips({ process: 'fdm', materialLabel: 'PETG', mount: { type: 'ears', size: 'M4' }, mountCount: 4, sealing: 'none' }).join(' · ') === '3B baskı · PETG · 4 kulak, M4 · İç mekân' &&
  summaryChips({ process: 'cnc', materialLabel: 'ABS', mount: { type: 'floor', size: 'M3' }, mountCount: 4, sealing: 'IP65' }).join(' | ') === 'CNC işleme | ABS | tabandan 4 × M3 | Dış mekân · IP65' &&
  JSON.stringify(boardFacts(analysis)) === JSON.stringify([['Kart', '80 × 50 mm, 1,6 mm'], ['Montaj delikleri', '4 × Ø3,2'],
    ['En yüksek parça', 'üstte 10 mm, altta 2 mm'], ['Kenar bağlantıları', 'Module_PCB_Antenna']]));
```

- [ ] **Step 2: Run** test komutu. Expected: FAIL (modüller yok, sayfa yüklenmez).
- [ ] **Step 3: Implement** ui-mode.js ve steps.js (LF).
  - index.json'da `"common": true` alanını alacaklar: fdm pla, petg, abs, asa; cnc pom, pc, abs, al6061; injection abs, pcabs.
  - design-ui.js taşınan tanımları steps.js'ten içe aktarır.
- [ ] **Step 4: Run** test komutu. Expected: `basarisiz: 0`, test sayısı 401'den büyük.

### Task 2: Kontrol listesi ve kutu durumu (checklist.js)

**Files:**
- Create: `web/js/checklist.js`
- Modify: `web/js/design-ui.js:127` (`fixList` checklist.js'e taşınır, design-ui içe aktarır), `:2220` (`canShow` → `canShowFinding(fd, !!state.result)`)
- Test: `web/test/catalog.html` ("V2.7 Kontrol listesi")

**Interfaces:**
- Consumes: `ctrlCat`, `worstOf` (Task 1); `RULES` (dfm/catalog.js).
- Produces:
  - `FIT_RULES`: dondurulmuş dizi; her kimliğin yanında tek satırlık gerekçe yorumu.
    - Spec 7.7'nin sekiz kuralı: GEN-CORNER-CLEARANCE, GEN-STANDOFF-BELOW, GEN-STANDOFF-GAP, FAS-COLLIDE, FAS-HEAD-CLEAR, EDGE-SUPPORT, EDGE-PRESSER, EDGE-LATERAL.
    - Katalogdan eklenen iki kural:
      - FAS-SCREW-FIT: vida kart deliğinden geçmezse kart vidalanamaz;
      - PORT-ENCLOSED: kutunun içine alınan taşan parça kartla birlikte sığmalıdır.
  - `fixList(fd) → fix[]`: design-ui'deki tanım aynen (`fixes` ya da `fix`, `key`'i olanlar).
  - `canShowFinding(fd, hasResult) → boolean`: `fd.focus.partId` sayıysa ya da `fd.part ∈ {base, lid, clip}` ve `hasResult` ise true.
  - `plainText(s) → string`: metinde geçen katalog kimliklerini atar; kimlik parantez içindeyse parantezle ve önündeki boşlukla birlikte.
  - `boxStatus({ design, phase, review }) → { key, tone, title, sub, chip, retry }`. Satırlar öncelik sırasıyla denenir; ilk uyan geçerlidir:

    | key | koşul | title | sub | chip | tone |
    |---|---|---|---|---|---|
    | design-error | `design?.error` | Kutu tasarlanamadı | `String(design.error)` | Kutu tasarlanamadı | error |
    | building | phase: building, designing ya da idle | Kutu hazırlanıyor… | Son kontrol model bitince yapılır. | Kutu hazırlanıyor… | run |
    | build-error | phase `build-error` | Kutu oluşturulamadı | `''`, `retry: true` | Kutu oluşturulamadı | error |
    | errors | `counts.error > 0` | Kutu üretime hazır değil | `Kontrol: N hata` | `Kontrol: N hata` | error |
    | ready | review.phase `post` ve `counts.warn === 0` | Kutun hazır | Kontrol: sorun yok | Kontrol: sorun yok | ok |
    | advisories | review.phase `post` | Kutun hazır | `Kontrol: N uyarı` | `Kontrol: N uyarı` | warn |
    | (hiçbiri) | | building satırı | | | |

  - `buildChecklist({ review, phase, design, mount, materialLabel, hasResult }) → { head, items }`:
    - `head = { ...boxStatus(...), errors: counts.error, warns: counts.warn }`.
    - **Sorun satırları** (`kind: 'problem'`):
      - muaf tutulmamış hatalar, sonra uyarılar;
      - aynı `rule` + `level` tek satırdır; satırların sırası, ilk bulgunun incelemedeki sırasıdır;
      - satır: `{ kind, level, rule, title: plainText(ilk.title), text: plainText(ilk.text), fids, more: fids.length − 1, hasFix, show: canShowFinding(ilk, hasResult), cat: ctrlCat(ilk) }`;
      - `fids` tüm kimliklerdir, ilki eyleme konu olandır;
      - `hasFix = fixList(ilk).length > 0`.
    - **Cevap satırları** (`kind: 'answer'`). Tasarım yoksa ya da `design.error` varsa hiç yoktur. Sırasıyla:
      - **kart:**
        - düzey: FIT_RULES'taki açık bulguların worstOf'u (null ya da ok → ok);
        - başlık: "Kart sığıyor" / "Kart sığıyor, uyarıya bak" / "Kart sığmıyor";
        - metin: `Her yanda ${f(params.pcbClearanceEff)} mm boşluk; en yüksek parça ile kapak arası ${f(params.topClearance)} mm.`;
        - `action: 'show-board'`.
      - **tol:**
        - düzey ok; başlık `Toleranslar ${materialLabel} için ayarlandı`;
        - metin `Kapak boşluğu ${f(tolerance.lidGap)} mm`, `hole_comp > 0` ise ardından `, delik telafisi +${f(hole_comp)} mm`, sonra nokta; `tolerance.overridden` ise sona ` (elle değiştirildi)`;
        - CNC ve enjeksiyonda `hole_comp` 0'dır (fits.js), o kısım yazılmaz;
        - `action: null`.
      - **montaj:**
        - `design.mount.type` none ise: düzey info, başlık "Sabitleme yok", metin "Kutu masada serbest durur; istersen 2. adımda montaj seç.", `action: 'goto-uretim'`;
        - değilse düzey, ctrlCat'i `montaj` olan açık bulguların worstOf'udur;
        - başlık (n = `design.mount.holes.length`): ears → `Montaj yerleri: ${n} kulak, ${mount.size}`; floor → `Montaj yerleri: tabandan ${n} × ${mount.size}`; din → `Montaj yeri: DIN ray klipsi`;
        - metin: ears'ta `Kulaklarla taban izi ${f(L)} × ${f(W)} mm.` (`design.mount.footprint`), diğerlerinde boş;
        - `action: 'show-mount'`.
    - `f`: tr-TR, en çok 2 ondalık.

- [ ] **Step 1: Write the failing tests**

```js
// EARS = { type: 'ears', size: 'M4', count: 4, axis: 'auto', hole: 'round' }
// loop(rules, mount) = runDesignLoop(analysis, rules, { userParams: {} }, opts({ mount }))
// rv(fs, phase = 'pre') = { findings: fs, ...summarize(fs), phase }
// open(fs) = muaf olmayan error/warn; probs(c) = c.items.filter((i) => i.kind === 'problem'); ans(c, id) = cevap satırı
// cl(L, rules, fs, extra) = buildChecklist({ review: rv(fs), phase: 'built', design: L.design, mount: EARS, materialLabel: rules.label, hasResult: false, ...extra })
check('v27: FIT_RULES katalogda', FIT_RULES.every((id) => RULES[id]));
// petg, pom ve injection/abs için ayrı ayrı; fs = L.findings, fs2 = fs'de ilk açık bulgu muaf tutulmuş (waived: { reason: 'test', date: null })
check(`v27: kontrol listesi değişmezleri (${rid})`,
  sorted(probs(cl(L, r, fs)).flatMap((p) => p.fids)) === sorted(open(fs).map((fd) => fd.id)) &&   // her açık bulgu tam bir satırda
  !probs(cl(L, r, fs2)).some((p) => p.fids.includes(waivedId)) &&                                 // muaf görünmez
  cl(L, r, fs).items.every((i) => !Object.keys(RULES).some((id) => `${i.title} ${i.text}`.includes(id))) &&
  cl(L, r, fs).head.errors === rv(fs).counts.error && cl(L, r, fs).head.warns === rv(fs).counts.warn);
// yapay bulgular: aynı kural ve düzeyde iki uyarı (a, b), metni "y (GEN-STANDOFF-GAP)." olan bir uyarı, bir bilgi
check('v27: aynı kural ve düzey tek satır, kimlik metinden atılır, bilgi gösterilmez',
  probs(c).length === 2 && probs(c)[0].fids.join() === 'a,b' && probs(c)[0].more === 1 && probs(c)[1].text === 'y.');
// sahteUyarı(rule) / sahteHata(rule) = { id: 'sahte-' + rule, rule, level: 'warn' | 'error', cat: RULES[rule].cat, title: 't', text: 'x' }
// fsNoFit = fs'den FIT kuralları atılmış; uyarı/hata eklenince başlık değişir
check('v27: kart cevabı',
  ans(cl(L, petg, fsNoFit), 'kart').title === 'Kart sığıyor' &&
  /^Her yanda [\d,]+ mm boşluk; en yüksek parça ile kapak arası [\d,]+ mm\.$/.test(ans(cl(L, petg, fsNoFit), 'kart').text) &&
  ans(cl(L, petg, [...fsNoFit, sahteUyarı('EDGE-PRESSER')]), 'kart').title === 'Kart sığıyor, uyarıya bak' &&
  ans(cl(L, petg, [...fsNoFit, sahteHata('FAS-COLLIDE')]), 'kart').title === 'Kart sığmıyor');
check('v27: tolerans cevabı',
  ans(clPetg, 'tol').title === 'Toleranslar PETG için ayarlandı' &&
  /^Kapak boşluğu [\d,]+ mm, delik telafisi \+[\d,]+ mm\.$/.test(ans(clPetg, 'tol').text) &&
  /^Kapak boşluğu [\d,]+ mm\.$/.test(ans(clPom, 'tol').text) &&
  ans(clPetgOverride, 'tol').text.endsWith(' (elle değiştirildi)'));   // design.tolerance.overridden = true kopyası
// montaj: ears (EARS), floor ({ type: 'floor', size: 'M4', count: 4 }), din ({ type: 'din' }), none
check('v27: montaj cevabı',
  ans(clEars, 'montaj').title === 'Montaj yerleri: 4 kulak, M4' && ans(clFloor, 'montaj').title === 'Montaj yerleri: tabandan 4 × M4' &&
  ans(clDin, 'montaj').title === 'Montaj yeri: DIN ray klipsi' && ans(clNone, 'montaj').title === 'Sabitleme yok' &&
  ans(clNone, 'montaj').level === 'info' && ans(clNone, 'montaj').action === 'goto-uretim');
check('v27: kutu durumu öncelik sırası', /* tablodaki her satır için yapay girdi:
  { design: { error: 'x' }, phase: 'build-error' } → design-error; { phase: 'building', review: 2 hata } → building;
  'build-error' → retry true; { phase: 'invalid', counts { error: 2, warn: 1 } } → 'Kutu üretime hazır değil' / 'Kontrol: 2 hata';
  { phase: 'built', review.phase 'post', 0/0 } → 'Kutun hazır' / 'Kontrol: sorun yok'; 0/3 → 'Kontrol: 3 uyarı'; built + 'pre' → building */);
check('v27: canShowFinding', canShowFinding({ focus: { partId: 3 } }, false) && !canShowFinding({ part: 'lid' }, false) &&
  canShowFinding({ part: 'lid' }, true) && !canShowFinding({}, true));
```

- [ ] **Step 2: Run** test komutu. Expected: FAIL (checklist.js yok).
- [ ] **Step 3: Implement** checklist.js (LF); design-ui'deki `canShow` artık `canShowFinding`'i çağırır.
- [ ] **Step 4: Run** test komutu. Expected: `basarisiz: 0`.

### Task 3: Sıkıştırmasız ZIP (zip.js)

**Files:**
- Create: `web/js/zip.js`
- Test: `web/test/catalog.html` ("V2.7 ZIP")

**Interfaces:**
- Produces:
  - `crc32(bytes: Uint8Array) → number`: işaretsiz; tablo bir kez kurulur.
  - `zipStore(files: { name: string, data: Uint8Array|ArrayBuffer }[], date: Date) → Uint8Array`:
    - yöntem 0 (store); adlar UTF-8 (genel amaçlı bayrağın 11. biti);
    - DOS saat ve tarihi `date`'in yerel saatinden; 1980 öncesi 1980-01-01 00:00 yazılır;
    - ek alan ve yorum yok;
    - sırasıyla yerel başlıklar ve veri, merkez dizin, dizin sonu kaydı;
    - 65 535 dosya ya da 4 GiB aşılırsa hata atar (ZIP64 yok).
  - `safeStem(name) → string`: `\ / : * ? " < > |` ve denetim karakterleri `_` olur; baştaki ve sondaki boşluk ve nokta atılır; boş kalırsa `ikra`.

- [ ] **Step 1: Write the failing tests**

```js
const enc = (s) => new TextEncoder().encode(s);
check('v27: crc32', crc32(enc('123456789')) === 0xCBF43926 && crc32(new Uint8Array(0)) === 0);
const z = zipStore([{ name: 'a.stl', data: enc('hello') }, { name: 'gövde.stl', data: new Uint8Array([1, 2, 3]).buffer }], new Date(2026, 11, 5, 10, 30, 0));
// DataView ile geri okuma: dizin sonu (z.length − 22) → merkez dizin → her yerel başlık
check('v27: zipStore geri okunur',
  /* imzalar 0x06054b50 / 0x02014b50 / 0x04034b50; kayıt sayısı 2; adlar ['a.stl', 'gövde.stl'];
     boylar [5, 3] (sıkıştırılmış = sıkıştırılmamış); CRC = crc32(veri); yöntem 0; bayrak & 0x0800;
     DOS tarih ((2026 − 1980) << 9 | 12 << 5 | 5), saat (10 << 11 | 30 << 5); veri dilimleri girdiyle aynı */);
check('v27: safeStem', safeStem('Proje: v2/son?') === 'Proje_ v2_son_' && safeStem(' Kutu. ') === 'Kutu' &&
  safeStem('a\\b"c<d>e|f*') === 'a_b_c_d_e_f_' && safeStem('  ') === 'ikra');
```

- [ ] **Step 2: Run** test komutu. Expected: FAIL (zip.js yok).
- [ ] **Step 3: Implement** zip.js (LF).
- [ ] **Step 4: Run** test komutu. Expected: `basarisiz: 0`.

### Task 4: Kulaklı varsayılan; Anında tasarımda kulak sayısı ve montaj vidası

**Files:**
- Modify: `web/js/mount.js:76-123`: layout notlarına düzeltme eklenir ve `add`'e iletilir.
- Modify: `web/js/dfm/instant.js`: başlık açıklaması, INSTANT_KEYS, instantBase, specKey, instantOptions, instantCost, applyMove, etkinlik eşlemesi (~283).
- Modify: `web/js/design-ui.js`:
  - `:216` başlangıç durumu `mount.type: 'ears'`;
  - `:1121` applyFix'e `mountSize`;
  - `:1248-1262` applyInstant;
  - `:1279` describeMove.
- Test: `web/test/catalog.html` ("V2.7 Kulak sayısı ve montaj vidası"; içe aktarmaya `specKey` eklenir)

**Interfaces:**
- Consumes: `MOUNT_SIZES` (mount.js).
- Produces:
  - mount.js'te MNT-EARS uyarılarına düzeltme:
    - "Duvar dört kulak için kısa…" → `fix: { key: 'mountCount', value: 2, label: '2 kulak (duvar ortasında)' }`;
    - "Kulak genişliği … köşe radyüsüne biner." → vida MOUNT_SIZES'ta M3'ten büyükse `fix: { key: 'mountSize', value: <bir küçük>, label: '<bir küçük> montaj vidası' }`; M3'te düzeltme yoktur.
  - instant.js:
    - `INSTANT_KEYS`'e `'mountCount'` ve `'mountSize'` eklenir;
    - aday tasarımda `mountCount: null, mountSize: null` (`null` = o anki seçimi koru);
    - `applyMove`: mountCount yalnızca 2 ya da 4 olabilir (Number), mountSize yalnızca MOUNT_SIZES'tan; değilse null;
    - `instantCost`: her biri `other` (1);
    - `specKey` iki alanı içerir;
    - `instantOptions`: `null` olmayan axis, count ve size alanları `o.mount`'un üstüne yazılır; hiçbiri yoksa `o.mount` aynen döner;
    - etkinlik eşlemesi: `mountCount` → `s.mountCount === Number(v)`, `mountSize` → `s.mountSize === v`.
  - design-ui:
    - `applyFix`: mountSize → `setMount({ size: value })`;
    - `applyInstant`: `null` olmayan `mountCount` ve `mountSize`, `mountAxis` ile aynı yerde state.mount'a yazılır (tek geri alma adımı);
    - `describeMove`: `Kulak sayısı: 2`, `Montaj vidası: M3`.

- [ ] **Step 1: Write the failing tests**

```js
// boardOf(L, W): analysis'in kopyası; yalnız kart parçası (L × W × 1,6), köşelerden 3,5 mm'de Ø3,2 delikler, maxAbove ve maxBelow 0
// earWarns(an, mount) = runDesignLoop(an, petg, { userParams: {} }, opts({ mount })).findings.filter((fd) => fd.rule === 'MNT-EARS' && fd.level === 'warn')
check('v27: kısa duvar uyarısı 2 kulak düzeltmesi taşır', earWarns(boardOf(80, 20), EARS).some((fd) =>
  fd.text.startsWith('Duvar dört kulak için kısa') && fd.fix?.key === 'mountCount' && fd.fix.value === 2 && fd.fix.label === '2 kulak (duvar ortasında)'));
// W: M4'te "Kulak genişliği" uyarısı çıkan, M3'te çıkmayan kart genişliği (uygulayıcı seçer; ön koşul aynı denetimde)
check('v27: köşeye binen kulak bir küçük vida düzeltmesi taşır; M3\'te düzeltme yok',
  earWarns(boardOf(80, W), EARS).some((fd) => fd.text.startsWith('Kulak genişliği') && fd.fix?.key === 'mountSize' && fd.fix.value === 'M3' && fd.fix.label === 'M3 montaj vidası') &&
  earWarns(boardOf(80, W), { ...EARS, size: 'M3' }).every((fd) => !fd.text.startsWith('Kulak genişliği') || !fd.fix));
// cE(an) = ctxOf(an, petg, { ctx: { options: opts({ mount: EARS }) } }); c = cE(analysis); bE = instantBase(c)
check('v27: kulak sayısı ve vida: anahtarlar, hamle, bedel, specKey, seçenekler',
  INSTANT_KEYS.includes('mountCount') && INSTANT_KEYS.includes('mountSize') && bE.mountCount === null && bE.mountSize === null &&
  applyMove(c, bE, { key: 'mountCount', value: 2 })?.mountCount === 2 && applyMove(c, bE, { key: 'mountCount', value: 3 }) === null &&
  applyMove(c, bE, { key: 'mountSize', value: 'M3' })?.mountSize === 'M3' && applyMove(c, bE, { key: 'mountSize', value: 'M7' }) === null &&
  instantCost({ ...bE, mountCount: 2 }, bE) === 1 && instantCost({ ...bE, mountSize: 'M3' }, bE) === 1 &&
  specKey({ ...bE, mountCount: 2 }) !== specKey(bE) &&
  JSON.stringify(instantOptions(c, { ...bE, mountCount: 2, mountSize: 'M3' }).mount) === JSON.stringify({ ...EARS, size: 'M3', count: 2 }) &&
  instantOptions(c, bE).mount === c.options.mount);
const rS = await runInstant(cE(boardOf(80, 20)));
check('v27: kısa duvarda Anında tasarım 2 kulak seçer ve MNT-EARS uyarısı kalmaz', rS.spec.mountCount === 2 &&
  !rS.remaining.some((fd) => fd.rule === 'MNT-EARS' && fd.level === 'warn') && mv(rS).some((x) => x.key === 'mountCount' && x.value === 2), desc(rS));
const cN = cE(analysis);
const rN = await runInstant(cN);
check('v27: çakışmasız kutuda 4 × M4 korunur', rN.spec.mountCount === null && rN.spec.mountSize === null &&
  runDesignLoop(analysis, petg, { userParams: {} }, instantOptions(cN, rN.spec)).design.mount.info.count === 4, desc(rN));
```

- [ ] **Step 2: Run** test komutu. Expected: FAIL (düzeltmeler ve anahtarlar yok).
- [ ] **Step 3: Implement** Interfaces'taki değişiklikler.
  - instant.js başlık açıklamasında kararlar listesine "kulak sayısı ve montaj vidası" eklenir.
  - "kullanıcıya kalır" listesinden `mountCount` çıkar.
- [ ] **Step 4: Run** test komutu. Expected: `basarisiz: 0`. V2.5 Anında tasarım testleri de geçer; onların seçenekleri `mount: none`'dır.
- [ ] **Step 5: Tarayıcı, bugünkü arayüzle:**
  - örnek kart yüklenince 3B'de 4 kulak görünür, sabitleme kartında "Kulakçıkla, M4, 4" seçilidir;
  - ESP32-DevKitC'de "Duvar dört kulak için kısa" uyarısı varsa, mevcut Anında tasarım düğmesinden sonra uyarı kalmaz ve raporda "Kulak sayısı: 2" yazar; uyarı yoksa 4 kulak korunur;
  - `?selftest=ornek-kart&cfg={}` (proje yolu) ile açılışta sabitleme "Yok" kalır.

### Task 5: Üç adımlı yerleşim, adım çubuğu, görünüm anahtarı

**Files:**
- Modify: `web/index.html`:
  - üst çubuk 29–102;
  - #rail 104–131 kalkar;
  - yan panel 133–450;
  - inceleme paneli 505;
  - durum çubuğu 519.
- Modify: `web/js/main.js`:
  - 147–247 aşama çubuğu ve çekmece;
  - 251 ve 628 menüler;
  - 416–435 kısayollar;
  - 505–557 yükleme.
- Modify: `web/js/design-ui.js:2675-2697` (renderStages adım durumlarına geçer), `:2724` (işlem hattı tıklaması kapıdan geçer).
- Modify: `web/css/style.css`.
- Test: test komutu (regresyon), kimlik denetimi betiği, tarayıcı.

**Interfaces:**
- Consumes: `readUiMode`, `writeUiMode`, `STEPS`, `STEP_LABELS`, `stepOfStage`, `stepStatus` (Task 1).
- Produces: design-ui'nin kullandığı `ui` nesnesine eklenenler:
  - `ui.selectStep(id, { focus = false } = {})`:
    - `STEP_PANEL = { kart: '#panel-kart', uretim: '#panel-req', kutu: '#panel-design' }` panelini gösterir;
    - adım düğmesine `aria-current="step"`, `<html>`'e `data-step` yazar;
    - `#step-caption` metni `Adım n/3 · Etiket` olur;
    - `viewer.setBoardOnly?.(id === 'kart')` çağrılır (Task 7'ye kadar işlev yoktur, atlanır);
    - `focus` ise panelin `h2.step-title`'ına (tabindex −1) odaklanır ve `Adım n/3: Etiket` duyurulur;
    - kart yüklenmeden yapılan çağrı yok sayılır.
  - `ui.setStepStatus(id, status, sr)`: setStageStatus'un simge mantığı; `.step-sr`: tamam, uyarı var, hata var, çalışıyor, bekliyor.
  - `ui.selectStage(id)`: kapı. `selectStep(stepOfStage(id))`; Gelişmiş'te loop, solid ve final için ayrıca `openKontrol('#ctl-' + id)`.
  - `ui.openKontrol(sectionSel = null)`: bugünkü openReview; ardından verilen bölümü açar ve görünür kılar.
  - `ui.uiMode()` ve `ui.setUiMode(mode, { announce = true } = {})`:
    - `<html data-mode>`, writeUiMode ve anahtarın `aria-checked`'i güncellenir;
    - Temel'e geçişte Kontrol çekmecesi kapanır;
    - odak görünmeyen bir öğede kaldıysa anahtarın seçili düğmesine geçer;
    - duyuru: "Gelişmiş görünüm: tüm ayarlar gösteriliyor." / "Temel görünüm: yalnızca temel kararlar gösteriliyor.";
    - `document`'e `ikra:uimode` olayı gönderilir.
  - `ui.projectName()`: `#project-name` metni; boşsa `''`.
- Yeni işaretleme:
  - adım çubuğu: `<nav class="stepper" aria-label="Adımlar"><ol id="stepper">` içinde `button.step[data-step]` (`.step-ico`, `.step-label`, `.step-sr`); düğmeler sıradan sekme sırasındadır;
  - `#step-caption`;
  - `#ui-mode`: `role="radiogroup"`, `aria-label="Görünüm düzeyi"`, `data-mode` radyoları "Temel" ve "Gelişmiş";
  - `#file-chip` + `#file-menu`: `#open-step-btn` "Başka kart aç…", `#open-btn` "Proje aç…", ayraç, örnek kartlar grubu (`#sample-menu`);
  - dar ekran için `#app-more` + `#app-more-menu`: öğeler `data-proxy="#…"` ile gizli asıllarına tıklar;
  - her panelde `h2.step-title` ve `footer.step-foot`; 1. adımda bugünkü `data-goto="req"` düğmesi "Devam et" olur; 2. ve 3. adımın alt çubuğu Task 6 ve 8'dedir;
  - Kontrol paneli başlığı "Kontrol"; içinde açılır bölümler: `#ctl-loop` (#loop-timeline), `#ctl-solid` (#solid-state, #generate-btn, #force-build-btn), `#ctl-final` (#final-review, #treat-final);
  - `#review-toggle` etiketi "Kontrol" (rozet kalır); `#review-toggle`, `#toolbox-btn` ve `#pipeline` `.adv-only`'dir.
- Kalkan kimlikler (yalnızca bunlar): `rail`, `rail-caption`, `tab-*`, `panel-loop`, `panel-solid`, `panel-final`, `panel-output`, `sample-btn`, `instant-top`.

- [ ] **Step 1:** 0.27.0 index.html'deki tüm `id="…"` değerlerini perl betiğiyle plan çalışma alanına `ids-0.27.txt` olarak yaz (yalnızca okuma).
- [ ] **Step 2: index.html:**
  - Üst çubuk:
    - sol: marka, dosya etiketi ve menüsü, Kaydet, Geri al, Yinele;
    - orta: adım çubuğu;
    - sağ: #ui-mode, #review-toggle, #toolbox-btn, tema, yardım, sürüm;
    - dar ekranda #app-more.
  - #rail kalkar.
  - Paneller: `role="region"` + `aria-labelledby` başlığa; başlık ve alt çubuk eklenir.
  - #panel-loop, #panel-solid ve #panel-final içerikleri Kontrol'deki #ctl-* bölümlerine taşınır.
  - #panel-output içeriği #panel-design'ın sonuna geçici bir kapsayıcıya taşınır; Task 8 onu karta çevirir.
  - 1. adım:
    - `#kart-facts`: "Kart okundu" ve `#kart-warn` (analiz uyarıları yalnızca burada çizilir; renderSummary'deki uyarı bölümü buraya taşınır);
    - `#kart-drop`: "Başka bir kart mı?" küçük bırakma alanı; #replace-btn buraya taşınır;
    - `#kart-ports` (`.adv-only`): "Açılacak bağlantılar";
    - #summary-panel ve #parts-panel `.adv-only`.
  - Başlangıç panelindeki "Tasarım akışı" üç maddeye iner: Kart, Üretim ve sabitleme, Kutu.
- [ ] **Step 3: Kimlik denetimi:** betik ids-0.27.txt'deki her kimliği yeni index.html'de arar. Expected: eksik olanlar yalnızca kalkan kimliklerdir; her kimlik tek kez geçer.
- [ ] **Step 4: main.js:**
  - STAGES, stageTabs, selectStage, setStageStatus ve renderRailCaption yerine Interfaces'taki işlevler gelir.
  - Yükleme: `selectStep('kart')` ve `setStepStatus('kart', stepStatus('kart', { analysis }), …)`; proje açılışında `selectStep('kutu')`.
  - Kart yüklenmeden 2. ve 3. adım düğmeleri `disabled`'dır.
  - `renderSummary`, `#kart-facts`'ı `boardFacts` ile çizer.
  - `#kart-drop`, bugünkü bırakma işleyicisini kullanır.
  - Açılışta `ui.setUiMode(readUiMode(localStorage), { announce: false })` çağrılır.
  - `BEHIND_DRAWER`'dan `#workspace > .rail` çıkar.
  - `setupMenu`, `#file-chip`/`#file-menu` ve `#app-more`/`#app-more-menu` için kullanılır.
  - `data-proxy` tıklaması hedefin `click()`'ini çağırır; hedef `disabled` ise menü öğesi de `disabled`'dır.
- [ ] **Step 5: design-ui:**
  - renderStages yerine `ui.setStepStatus('uretim', stepStatus('uretim', { findings, phase }), …)` ve `kutu`; STAGE_CATS kalkar.
  - `#kart-ports`, port kartındaki `input[data-port]` biçimiyle çizilir; değişiklik aynı `setPortOverride` yolundan geçer.
  - İşlem hattı tıklaması `ui.selectStage(goto)` olur; Kontrol bölümünü kapı açar, bugünkü `openReview` çağrısı kalkar.
- [ ] **Step 6: style.css:**
  - adım çubuğu: numara dairesi; durum renkleri bugünkü `.stage-ico` kurallarından;
  - görünüm anahtarı: iki parçalı düğme;
  - `[data-mode="basic"] .adv-only, [data-mode="advanced"] .basic-only { display: none !important }` ve `[data-mode="basic"] #review { display: none }`;
  - `.step-foot`: `position: sticky; bottom: 0`, üst kenarlık, yüzey rengi;
  - `#side`: `scroll-padding-bottom` = alt çubuk yüksekliği + 8 px;
  - sol panel 368–400 px, Kontrol paneli 300–340 px;
  - < 768 px: üst çubukta marka, anahtar ve #app-more; adım çubuğu yalnızca numaralar ve #step-caption; `.step-foot` ekranın dibine yapışık.
- [ ] **Step 7: Run** test komutu. Expected: `basarisiz: 0` (Task 1–4 sonrasındaki sayı).
- [ ] **Step 8: Tarayıcı** (Review Focus 2 ve 3):
  - localStorage temizken Temel açılır.
  - Örnek kart yüklenince 1. adım `aria-current="step"` taşır; 2. ve 3. adım etkindir. "Devam et" 2. adımı açar; başlık odaktadır ve duyurulur.
  - 1. adımda "Kart okundu" satırları, analiz uyarıları ve bırakma alanı görünür. Gelişmiş'te "Açılacak bağlantılar" görünür; bir port kapatılınca port kartında da kapalıdır.
  - Gelişmiş'e geçip sayfa yenilenince Gelişmiş kalır.
  - Değişmezlik:
    - Kaydet çıktısı `URL.createObjectURL` sarmalanarak yakalanır; indirme `HTMLAnchorElement.prototype.click` geçici olarak durdurulur;
    - 10 geçişten önceki ve sonraki metin, tarih alanı dışında aynıdır;
    - Geri al ve Yinele düğmelerinin `disabled`'ı ve `title`'ı aynıdır.
  - Gelişmiş'te bir tolerans alanına odaklanılıp anahtar klavyeyle Temel'e çevrilince odak anahtardadır.
  - 1024 px'te Kontrol çekmecesi açıkken Temel'e geçilince çekmece kapanır, arka plan inert kalmaz.
  - 1024 ve 390 px'te 2. adımda Tab ile dibe inilir; her odaklanan öğede `getBoundingClientRect().bottom ≤` alt çubuğun `top`'u.
  - Gelişmiş'te işlem hattındaki "Son inceleme" Kontrol'ü açar; #ctl-final açıktır.
  - 1440, 1024 ve 390 px; açık ve koyu tema ekran görüntüleri. Konsolda hata yok.

### Task 6: 2. adım: resimli seçimler ve "Kutuyu tasarla"

**Files:**
- Modify: `web/index.html` (#panel-req)
- Modify: `web/js/design-ui.js`:
  - renderSelectors ~543: süreç kartları `#process-seg` içine;
  - malzeme çizimi ~600–700;
  - renderMount 1794: kartlar `#mount-type` içine;
  - ortam kartları;
  - süreç, malzeme ve IP işleyicileri `chooseProcess(id)`, `chooseMaterial(id)`, `chooseSealing(ip)` olarak ayrılır; eski ve yeni gruplar bunları çağırır;
  - setInstantBusy 1196; runInstantDesign 1243.
- Modify: `web/css/style.css`

**Interfaces:**
- Consumes: `PROCESS_CARDS`, `envCards`, `materialChoices`, `materialSummary`, `defaultMaterialId` (Task 1); `ui.selectStep` (Task 5).
- Produces (#panel-req):
  - başlık altı "Seçimler et kalınlığını ve toleransları belirler.";
  - grup adları "Üretim yöntemi", "Malzeme", "Sabitleme", "Ortam".
  - `#process-seg`: radyo kartları (`data-process`); ad, ipucu ve `.adv-only` index.json uzun adı.
  - Malzeme:
    - `#mat-common` (`.basic-only`): çipler (`data-material`); varsayılanda "önerilen" rozeti;
    - `#mat-more` (`.basic-only`): açılır bölüm "Diğer malzemeler (n)", içinde more listesi;
    - `#material-chips` (`.adv-only`): bugünkü gruplu tam liste;
    - `#mat-summary`: iki görünümde.
  - `#mount-type`: 2 × 2 kart (`data-mtype`): Kulakçıkla, Tabandan vida, DIN ray, Serbest. Adlar ve ipuçları spec 7.5'teki gibi; çizgi resimler `currentColor` kullanan satır içi SVG.
  - `#env-cards` (`data-env`).
  - `.adv-only`: #mat-props, #rule-notes, #req-temp, #lid-mat-mode, #lid-mat, #ip-level, #mount-opts, #mount-info; altında "Anında tasarım bu değerleri yalnızca bir uyarıyı gidermek için değiştirir."
  - Alt çubuk:
    - birincil `button.btn.primary[data-instant]` "Kutuyu tasarla";
    - altında `.basic-only` "Ayrıntılar otomatik seçilir; sonra değiştirebilirsin.";
    - ve `.adv-only` "Kararlar yeniden seçilir; kilitli ölçüler ve gereksinimler korunur. Tek adımda geri alınır."
  - Bugünkü `.instant-hint` paragrafı ve `data-goto="design"` düğmesi kalkar.
- setInstantBusy: meşgulken `[data-instant]` düğmelerinin etiketi "Tasarlanıyor…" olur; bitince eski etiket `data-label`'dan geri gelir.
- runInstantDesign: başarıda `if (!quiet) ui.selectStep('kutu', { focus: true })`. Hata yolu bugünkü gibidir: 2. adımda kalınır, uyarı gösterilir.

- [ ] **Step 1:** İşaretleme ve CSS: seçim kartı, çip, rozet ve "önerilen" etiketi mevcut belirteçlerle yazılır.
- [ ] **Step 2:** design-ui çizimi ve işleyicileri. Ok tuşları bugünkü radyo grubu işleyicisiyle çalışır.
- [ ] **Step 3: Run** test komutu. Expected: `basarisiz: 0`.
- [ ] **Step 4: Tarayıcı:**
  - Temel'de üç süreç kartı ve 3B baskıda dört çip görünür, ayrıca "Diğer malzemeler (4)".
  - Diğerlerinden PA-CF seçilince çipi yaygınların sonunda görünür.
  - Yeni kartta "Kulakçıkla" seçilidir.
  - Gelişmiş'te #ip-level'dan IP66 seçilince "Dış mekân · IP66" seçili görünür.
  - Ok tuşları seçimi değiştirir.
  - "Kutuyu tasarla":
    - sürerken düğmede "Tasarlanıyor…" yazar;
    - bitince 3. adım açılır, başlık odaktadır, bildirim çıkar;
    - Geri al tek adımda döner.
  - Sürerken görünüm değiştirilirse durum ve geri alma aynı kalır (Review Focus 2).

### Task 7: 3B görünüm: İçini göster, yalnız kart, montaj yerleri vurgusu

**Files:**
- Modify: `web/js/viewer.js`:
  - `:110` `encOpts.transparent = false`;
  - `:687-692` saydamlık;
  - yeni işlevler;
  - tema rengi;
  - setModel ve temizlikte katmanın atılması.
- Modify: `web/index.html` (dock 472–483)
- Modify: `web/js/main.js` (kısayollar 416–435)
- Modify: `web/js/design-ui.js`:
  - renderAll'da `syncMountMarks()`;
  - 3526'daki sıfırlamada `setMountMarks(null)`.
- Modify: `web/css/style.css` (`html[data-step="kart"] .box-only { display: none }`)

**Interfaces:**
- Consumes: `<html data-step>` ve `ui.selectStep` içindeki `viewer.setBoardOnly` çağrısı (Task 5).
- Produces:
  - `viewer.setBoardOnly(on)`:
    - açıkken gövde, kapak, klips, bağlantı elemanları, panel elemanları ve montaj vurgusu gizlenir; PCB ve kılavuzlar kalır;
    - `encOpts` değişmez; kapanınca görünürlük `encOpts`'a göre geri gelir.
  - `viewer.setMountMarks(m | null)`:
    - `m = { type, ears, holes, din, z0 }`; kaynakları `design.geometry.ears`, `design.mount.holes`, `design.geometry.din`, `design.geometry.z0`;
    - üst katmanı kurar; görünürlüğü vurguya bağlıdır; `null` ya da `type: 'none'` katmanı siler;
    - **kulak:** taban izinde duvardan uca dikdörtgen + yarım daire uç (`e`, `w`, `t`, `z0`, `axis`, `dir`); 0,3 mm şişirilmiş kabuk, `--accent` renginde %45 opak, `polygonOffset`;
    - **delik halkası:** her delik merkezinde iç Ø `d`, dış Ø `d + 2,4`; kulakta üst yüzeyde (`z0 + t + 0,05`), tabandan vidada tabanın altında; `depthTest: false`, yüksek renderOrder (gövdenin arkasından görünür);
    - **DIN:** klipsin izi (merkez `din.center`, `din.axis` boyunca `din.L`, dik yönde `din.width`, kalınlık `din.tp`, tabanın altında); yarı saydam kutu + kenar çizgileri.
  - `viewer.setMountHighlight(on, { frame = false } = {}) → boolean`: işaret yoksa false; `frame` ise kamera taban izini (kulaklar dahil) bugünkü sığdırma yöntemiyle çerçeveler.
  - Tema değişince üst katmanın rengi `--accent`'e güncellenir.
- Dock:
  - `[data-enc="transparent"]`: etiketi "İçini göster", varsayılan `aria-pressed="false"`, title "Kutunun içini göster (I)";
  - yeni `#mount-btn`: "Montaj yerleri", `aria-pressed`, title "Montaj yerlerini vurgula (M)";
  - Patlat title'ına "(E)";
  - `.box-only`: İçini göster, Montaj yerleri, Patlat, Gövde, Kapak;
  - `.adv-only`: #guides-btn, Gövde, Kapak, PCB.
- Kısayollar:
  - I → İçini göster;
  - M → #mount-btn;
  - I, M ve E, düğme kapalıysa ya da görünmüyorsa bir şey yapmaz;
  - G ve T düğmeleri görünmese de çalışır.
- `syncMountMarks()`:
  - tasarım varsa `viewer.setMountMarks(...)`;
  - #mount-btn, sabitleme `none` ya da tasarım yokken `disabled` olur ve title'ı "Sabitleme seçilmedi" olur.

- [ ] **Step 1:** viewer.js işlevleri.
- [ ] **Step 2:** Dock, kısayollar ve design-ui eşitlemesi.
- [ ] **Step 3: Run** test komutu. Expected: `basarisiz: 0`.
- [ ] **Step 4: Tarayıcı** (Review Focus 5):
  - Yeni kartta 1. adımda yalnızca PCB ve kılavuzlar görünür, dock'ta kutu düğmeleri gizlidir.
  - 2. adımda kutu opaktır (İçini göster kapalı).
  - 2. adımda Gövde kapatılıp 1. adıma gidilip dönülünce Gövde kapalı kalır.
  - Montaj yerleri açılınca kulak kabukları ve halkalar görünür; M aç/kapa yapar.
  - Tabandan vidada halkalar tabanın arkasından görünür; DIN'de klips vurgulanır.
  - Serbest seçiliyken düğme kapalıdır, title "Sabitleme seçilmedi"dir, M bir şey yapmaz.
  - Vurgu açıkken başka örnek kart yüklenince eski katman kalmaz.
  - Koyu temada katman rengi doğrudur. Ekran görüntüleri.

### Task 8: 3. adım: durum başlığı, kontrol listesi, alt çubuk, durum etiketi

**Files:**
- Modify: `web/index.html`:
  - #panel-design başlığı (bugünkü `.sp-head` ve içindeki `data-instant` düğmesi kalkar);
  - kart sırası, "Dosyalar ve rapor" kartı, alt çubuk;
  - görüntüleyicide #box-status.
- Modify: `web/js/design-ui.js`:
  - renderAll'a `renderKutu()`;
  - #review-body işleyicisi 2474;
  - setAnalysis ve importState bayrakları;
  - renderOutputs 2923;
  - confirmOpenErrors 2950;
  - indirme 3146.
- Modify: `web/css/style.css`

**Interfaces:**
- Consumes:
  - Task 1: `summaryChips`;
  - Task 2: `buildChecklist`, `boxStatus`, `canShowFinding`;
  - Task 3: `zipStore`, `safeStem`;
  - Task 5: `ui.selectStep`, `ui.uiMode`, `ui.setUiMode`, `ui.openKontrol`, `ui.projectName`;
  - Task 7: #mount-btn, `[data-enc="transparent"]`, `viewer.focus`, `viewer.setMountHighlight`.
- Produces (işaretleme):
  - **Başlık:**
    - `h2#kutu-title.step-title` (tabindex −1);
    - `#kutu-sub` ve yalnızca `retry`'da `#kutu-retry` "Yeniden dene";
    - `#kutu-chips`;
    - `#kutu-banner`: "Bu kutu varsayılan kararlarla. Ikra'nın kararları vermesi için:" + `button.btn.sm[data-instant]` "Kutuyu tasarla".
  - **Kontrol listesi:** `ul#checklist.basic-only` (`aria-label="Kontrol listesi"`).
  - **Gelişmiş** (`.adv-only`):
    - #instant-report;
    - kartlar bu sırayla, `data-cat` korunarak: Ölçüler ve et kalınlığı (bugünkü Parametreler), Kartın tutulması, Kapak bağlantısı, Port açıklıkları, Panel elemanları, Toleranslar ve geçmeler;
    - yeni kart "Dosyalar ve rapor": Task 5'teki geçici kapsayıcının içeriği (kapı, özet ölçüler, #dl-*, #drawing-btn, kenar işlemleri, BOM, tercihli parçalar, #report-btn).
  - **Alt çubuk** `footer.step-foot#kutu-foot`:
    - `#dl-main`: birincil; FDM'de "STL indir", diğerlerinde "STEP indir";
    - `#drawing-main`: "Teknik resim";
    - `#more-files` "Diğer dosyalar" + `#more-files-menu`. Öğeler `data-proxy` taşır: #dl-step "STEP gövde + kapak", #dl-step-asm "STEP montaj", #dl-stl-base "STL gövde", #dl-stl-lid "STL kapak", #dl-stl-clip "STL klips" (klips yoksa gizli), #dl-bom "BOM (CSV)", #report-btn "Analiz raporu (JSON)";
    - `#change-decisions`: bağlantı biçimli düğme, "Kararları değiştir";
    - `#kutu-foot-msg`: tek satırlık neden.
  - Görüntüleyicinin sağ üstünde `button#box-status` (`data-tone`; building'de dönen simge).
- Produces (design-ui):
  - Bayraklar:
    - `state.instantRan`: setAnalysis'te false, runInstantDesign başarısında true;
    - `state.fromProject`: setAnalysis'te false, importState'te true;
    - şerit `design && !design.error && !instantRan && !fromProject` iken görünür.
  - `renderKutu()`:
    - `boxStatus` başlığı, alt satırı ve #box-status'u çizer;
    - `summaryChips` çipleri çizer (`mountCount = design.mount.holes.length`);
    - `buildChecklist` #checklist'i çizer.
  - Sorun satırı:
    - düzey simgesi (bugünkü ICON_PATHS), başlık, metin; `more > 0` ise "ve N yerde daha";
    - `hasFix`: `button.btn.sm[data-act="fix"][data-fi="0"][data-fid]` (ikincil biçim), etiketi `fixLabel(fixList(fd)[0])`;
    - `show`: `[data-act="show"]` "Göster";
    - `hasFix` yoksa: `[data-act="edit-adv"]` "Gelişmiş'te düzenle".
  - Cevap satırı: düzey simgesi, başlık, metin; eylem show-board ya da show-mount ise "Göster", goto-uretim ise "Değiştir".
  - Her düğmede `aria-describedby` satır başlığının kimliğidir.
  - `handleFindingAction(btn)`:
    - #review-body işleyicisinden çıkarılır: fix, show, waive, unwaive, revert, unstale;
    - #review-body ve #checklist ikisi de çağırır;
    - ek eylemler:
      - `edit-adv` → `editInAdvanced(fd)`;
      - `show-board` → İçini göster kapalıysa dock düğmesine tıklanır, `viewer.focus` kart parçasına yapılır;
      - `show-mount` → #mount-btn kapalıysa tıklanır ve `setMountHighlight(true, { frame: true })`;
      - `goto-uretim` → `ui.selectStep('uretim', { focus: true })`.
  - `editInAdvanced(fd)`:
    - `ui.setUiMode('advanced')`;
    - hedef `[data-cat="${ctrlCat(fd)}"]`: önce #panel-design'da, sonra #panel-req'te aranır;
    - hedefin adımı seçilir, açılır bölümü açılır, başlık düğmesine odaklanılır.
  - `downloadStlZip()`, `gated(...)` içinde:
    - dosyalar `${fileStem()}_govde.stl`, `${fileStem()}_kapak.stl` ve varsa `${fileStem()}_din_klipsi.stl`;
    - ad `${safeStem(ui.projectName() || fileStem())}-stl.zip`;
    - `download(zipStore(files, new Date()), ad, 'application/zip')`.
  - renderOutputs:
    - #dl-main, #drawing-main ve menü öğeleri hedeflerinin `disabled` durumunu yansıtır;
    - düğmeler kapalıyken #kutu-foot-msg bugünkü kapı nedenini yazar, açıkken boştur.
  - confirmOpenErrors içindeki "Hataları göster": Temel'de `ui.selectStep('kutu', { focus: true })`, Gelişmiş'te `ui.openKontrol()`.
  - #box-status: düzey simgesi ve `chip` metni; tıklanınca aynı yönlendirmeyi yapar.
  - #change-decisions → `ui.selectStep('uretim', { focus: true })`.
  - #kutu-retry, #generate-btn'in yeniden deneme işlevini çağırır.

- [ ] **Step 1:** İşaretleme ve CSS: kontrol listesi satırı, başlık, çipler, şerit, alt çubuk, durum etiketi.
- [ ] **Step 2:** design-ui bağlantıları.
- [ ] **Step 3: Run** test komutu. Expected: `basarisiz: 0`.
- [ ] **Step 4: Tarayıcı** (Review Focus 1 ve 4). İndirmeler `URL.createObjectURL` sarmalayıcısıyla yakalanır.
  - **Ana akış:** ornek-kart (FDM), Temel: Devam et → Kutuyu tasarla → STL indir:
    - ad `ornek-kart-stl.zip`;
    - ilk dört bayt `50 4B 03 04`;
    - merkez dizinde iki ad.
  - **CNC:** birincil düğme "STEP indir"; menüde klipssiz kutuda altı öğe görünür.
  - **Kontrol listesi:**
    - sorun satırları ve üç cevap görünür;
    - durum etiketindeki sayı, Gelişmiş'teki #review-toggle rozetiyle aynıdır;
    - kart "Göster"i İçini göster'i açar ve kamerayı karta götürür; montaj "Göster"i vurguyu açar;
    - düzeltmesi olmayan bir bulguda "Gelişmiş'te düzenle" Gelişmiş'e geçer, ilgili kart açık ve odaktadır.
  - **Kapı:**
    - model hazırlanırken birincil düğme kapalıdır ve "Katı model hazırlanıyor…" yazar;
    - açık hatalı kutuda (ör. Gelişmiş'te et kalınlığı kuralın altında kilitlenip katı model zorla oluşturulur) onay penceresi çıkar; "Hataları göster" Temel'de başlığa, Gelişmiş'te Kontrol'e gider.
  - **ZIP adı ve içeriği:** DIN klipsli FDM kutuda ZIP üç dosya içerir. Proje adı `Kutu: v2/son?` iken ZIP adı `Kutu_ v2_son_-stl.zip` olur.
  - **Proje yolu:** `?selftest=ornek-kart&cfg={}` ile açılış (`mount` alanı yok): 3. adım açılır, şerit görünmez, "Sabitleme yok" satırı çıkar, görünüm düzeyi değişmez.
  - **Şerit:** kart yüklenip doğrudan 3. adıma gidilince görünür; "Kutuyu tasarla"dan sonra kalkar.

### Task 9: Yardım, belgeler, sürüm, doğrulama, yayın

**Files:**
- Modify: `web/index.html` (yardım):
  - "Tasarım akışı" üç adıma iner;
  - yeni "Temel ve Gelişmiş" bölümü;
  - Kısayollar tablosuna I ve M;
  - "aşama çubuğu" satırı "adım çubuğu" olur.
- Modify: `web/js/main.js:12` → `'0.28.0 (V2.7)'`.
- Modify: `README.md`: V2.7 paragrafı, durum satırı, sürüm tablosu; klasör listesine ui-mode.js, steps.js, checklist.js, zip.js.
- Modify: `docs/TASARIM-ALGORITMASI.md`: Anında tasarım bölümüne `mountCount` ve `mountSize`; §13'e V2.7.
- Modify: `docs/KAYNAKLAR.md`: okunan kaynaklar ve "Durum: okundu (V2.7)":
  - WAI-ARIA APG radio group ve menu button desenleri;
  - WCAG 2.2, 1.4.3 ve 2.4.11;
  - PKWARE APPNOTE (yerel başlık, merkez dizin, CRC-32).

- [ ] **Step 1:** Kaynakları oku ve KAYNAKLAR.md'ye yaz. Uygulamayla çelişen bir nokta çıkarsa önce düzelt.
- [ ] **Step 2:** Yardım penceresi, belgeler ve sürüm.
- [ ] **Step 3: Run** test komutu. Expected: `basarisiz: 0`, `kural: 136`.
- [ ] **Step 4: Tarayıcıda uçtan uca** (spec 9):
  - Beş örnek kartta Temel'de:
    - üç tıkla ZIP ya da STEP iner;
    - kutu kulaklıdır;
    - kontrol listesi üç cevabı gösterir;
    - durum etiketindeki sayı Kontrol paneliyle aynıdır.
  - Her adımın panelinde görünür `.btn.primary` sayısı 1'dir (iki görünümde).
  - Gelişmiş'te ids-0.27.txt'deki her ayar, düğme ve çıktı (kalkanlar hariç) bir adımda görünür ve etkindir ya da kapı nedeniyle kapalıdır.
  - Açık ve koyu tema; 1440, 1024 ve 390 px.
  - Yalnızca klavyeyle uçtan uca kullanım; `read_page` ile erişilebilirlik ağacındaki adlar.
  - Konsolda hata yok.
  - Yükleme akışında yeni bekleme yok: kart yüklemeden "Kutun hazır"a kadar geçen süre ölçülür ve rapora yazılır.
- [ ] **Step 5: Yayın:**
  - `git diff --cached --name-only | grep -iE '\.(step|stp)$' || echo "STEP yok"`;
  - kişisel bilgi taraması: `git diff --cached` yerel desenle (şirket ve kişi adları) taranır; desen depoya yazılmaz;
  - commit; spec ve plan dahil. Mesaj "Arayüz yenileme: üç adım, Temel ve Gelişmiş görünüm (V2.7, 0.28.0)" + Co-Authored-By;
  - main'e push.
- [ ] **Step 6:** Canlı sitede sürüm 0.28.0 ve üç adımlı akış.
