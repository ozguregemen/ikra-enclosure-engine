# Temel Görünümde Kapak Malzemesi ve Bağlantılar (V2.19) — Uygulama Planı

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Temel görünümde kapak için ayrı süreç ve malzeme seçilebilsin. Her bağlantının açıklığı 3. adımda, kutu
görünürken açılıp kapanabilsin.

**Architecture:** Bağlantı satırlarının modeli yeni saf işlev `connectionGroups` (`web/js/steps.js`). `design-ui.js`
bu modelden iki liste çizer:

- Gelişmiş'te 1. adımdaki "Açılacak bağlantılar";
- Temel'de 3. adımdaki yeni "Bağlantılar" bölümü.

İki liste de bugünkü geçersiz kılma yolunu kullanır (`setPortOverride`, `setPortUsage`, `setFaceAccess`). Kapak
malzemesi bloğu `.req-adv` dışına taşınır. Temel'de gövdedeki gibi yaygın çipler ve "Diğer malzemeler" gösterilir.
Tasarım, DFM ve CAD kodu değişmez.

**Tech Stack:** düz ES modülleri; PowerShell ve görünmez Edge test aracı (`tools/testpage.ps1`); önizleme sunucusu
`ikra-test` (`.claude/launch.json`, port 8081).

**Spec:** `docs/superpowers/specs/2026-12-08-temel-kapak-baglantilar-design.md` (onaylandı 2026-12-08). § işaretleri bu
belgenin bölümleridir.

**Yürütme:** satır içi (executing-plans), alt ajan yok, ara commit yok. İş sonunda tek sürüm commit'i vardır; o da
kullanıcı "Evet, yayınla" derse.

## Global Constraints

- **Sürüm:** V2.19, `APP_VERSION = '0.40.0 (V2.19)'`. `web/index.html` içindeki `css/style.css?v=0.40.0` aynı anda
  değişir; `test/brand.html` bunu denetler.
- **Commit:** kullanıcı "Evet, yayınla" derse main'e tek sürüm commit'i; push yalnız "Evet, gönder" ile.
  - E-posta GitHub noreply adresidir.
  - Mesaj Türkçe; sonda `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.
  - Yollar tek tek sahnelenir.
- **Commit öncesi taramalar:** yalnız komut satırında yapılır; desenler dosyaya yazılmaz. Git Bash'te
  `LC_ALL=en_US.UTF-8` kullanılır. Dört tarama:
  - STEP dosyası yalnız `web/samples/*.step` olabilir;
  - kişisel bilgi (bilinen yanlış eşleşme `P3449_CARRIER_BOARD_PCB`);
  - eklenen satırlarda ad;
  - yerel yol.
- **Ortam:** Node ve Python yok. `web/index.html` CRLF kalır.
- **Çalışma biçimi:** alt ajan ya da iş akışı yok.
- **Arayüz:**
  - Metinler Türkçe ve spec §4'teki gibidir.
  - Temel metinleri "sen" diliyle yazılır (bugünkü Temel metinleri gibi).
  - Her seçimin erişilebilir adı vardır. Liste yeniden çizilince odak aynı denetime döner (`rerender`).
- **Değer kümeleri:**
  - öbek `'wall' | 'lid' | 'base'`;
  - erişim `'closed' | 'plugged' | 'open'`;
  - IP kullanımı (kapak/taban) `'none' | 'service' | 'open'`.

## Review Focus

1. **IP:** Temel listesinde yan duvar onay kutusu 1. adım listesindeki gibi kullanıma çevrilir. Kapak ve taban seçimi
   kullanım değerini yazar. Kontrol listesinin IP port satırları kalır. → Task 1 testi, Task 4 önizleme adımı.
2. **Gelişmiş'te seçilmiş yaygın olmayan kapak malzemesi** (ör. FDM PA-CF): Temel'de yaygın çiplerin sonunda seçili
   görünür (`materialChoices`). → Task 3 önizleme adımı.
3. **Bağlantısız kart ve hatalı tasarım:** bağlantı yoksa bölümde boş metin görünür; tasarım hatalıysa bölüm gizlenir.
   → Task 1 testi (boş model), Task 4 önizleme adımı.
4. **Klavye:** Temel listesinde bir seçim klavyeyle değişince liste yeniden çizilir; odak aynı seçimde kalır, gizli
   Gelişmiş listesine gitmez. → Task 4 önizleme adımı.
5. **Kalabalık kart (Jetson Nano):** öbekler kapanmadığı için liste uzar. 375 px'te satırlar taşmaz, seçimler
   okunur. → Task 4 önizleme adımı.

## Dosya yapısı

| Dosya | Sorumluluk |
|---|---|
| `web/js/steps.js` | `connectionGroups`; `summaryChips` kapak çipi |
| `web/js/checklist.js` | Tolerans satırının kapaklı başlığı (`lidMaterialLabel`) |
| `web/js/design-ui.js` | Kapak bloğunun Temel çipleri; iki bağlantı listesi, ortak işleyici, "Gelişmiş'te düzenle" |
| `web/index.html` | Kapak bloğunun yeri; Temel kapak çipleri; `#kutu-ports` bölümü; 1. adım notu; CSS sürümü |
| `web/css/style.css` | Öbek başlığı, kapak ve taban satırı, not, bölüm aralığı |
| `web/js/main.js` | `APP_VERSION` |
| `web/test/catalog.html` | Birim ve işaretleme testleri (`v219:` önekli) |
| `README.md`, `docs/TASARIM-ALGORITMASI.md`, spec | V2.19 belgeleri |

Test komutu, bütün görevlerde:
`powershell -NoProfile -ExecutionPolicy Bypass -File tools/testpage.ps1 -Page test/catalog.html -TimeoutSec 900`.
Son satırı `Test: N, basarisiz: M, kural: 157` olur.

---

### Task 1: `connectionGroups` (steps.js)

**Files:**
- Modify: `web/js/steps.js`. Yeni dışa aktarım; `USAGE_LABEL` ve `FACE_USAGES` `./ipport.js`'ten alınır.
- Test: `web/test/catalog.html`. Yeni `v219` bloğu, V2.7 özet çipi testinden hemen sonra (bugün ~2045. satır).

**Interfaces — Produces:**
- `connectionGroups(design) → Group[]`.
  - `Group = { id: 'wall'|'lid'|'base', title: string, count: string, rows: Row[] }`; boş öbek yoktur.
  - `design` null ise ya da hiç satır yoksa `[]` döner.
  - Duvar satırı: `{ key, partId, name, kind: 'wall', side, on: boolean, ip: boolean }`.
  - Kapak ve taban satırı:
    `{ key, partId, name, kind: 'face', part: 'lid'|'base', ip: boolean, value, options: [value, label][], note: string }`.

- [ ] **Step 1: Başarısız testi yaz.** Dışa aktarım yokken sayfa kırılmasın diye dinamik içe aktarılır
  (`instantButton` testindeki gibi):

```js
// ---------- V2.19: Temel görünümde bağlantılar (steps.js connectionGroups) ----------
{
  const stepsMod = await import('../js/steps.js');
  const cg = (d) => (typeof stepsMod.connectionGroups === 'function' ? stepsMod.connectionGroups(d) : []);
  check('v219: connectionGroups dışa aktarılır', typeof stepsMod.connectionGroups === 'function', typeof stepsMod.connectionGroups);
  const dW = {
    ports: [
      { key: '1|-Y', partId: 1, name: 'USB_B', side: '-Y', enabled: true },
      { key: '2|-Y', partId: 2, name: 'DC_Jack', side: '-Y', enabled: false },
    ],
    facePorts: [
      { key: '3|+Z', partId: 3, name: 'Header_D0', part: 'lid', face: '+Z', role: 'connector', access: 'open', blocked: null },
      { key: '4|+Z', partId: 4, name: 'SW_Reset', part: 'lid', face: '+Z', role: 'button', access: 'closed', blocked: null },
      { key: '5|+Z', partId: 5, name: 'Header_D8', part: 'lid', face: '+Z', role: 'connector', access: 'plugged', blocked: null },
      { key: '6|-Z', partId: 6, name: 'J_Alt', part: 'base', face: '-Z', role: 'connector', access: 'open', blocked: { by: 'standoff' } },
    ],
  };
  const g = cg(dW);
  const row = (G, gid, k) => G.find((x) => x.id === gid)?.rows.find((r) => r.key === k);
  const opts = (r) => (r?.options || []).map(([v, l]) => `${v}:${l}`).join(',');
  const heads = (G) => G.map((x) => `${x.id}:${x.title}:${x.count}`).join('|');
  check('v219: bağlantı öbekleri sırayla yan duvar, kapak, taban; başlık ve sayı Gelişmiş biçiminde',
    heads(g) === 'wall:Yan duvarlar:2|lid:Kapak:3, 1 açık, 1 içeride fişli|base:Taban:1, 1 açık', heads(g));
  check('v219: yan duvar satırı: onay durumu, duvar, IP yok',
    row(g, 'wall', '1|-Y')?.on === true && row(g, 'wall', '2|-Y')?.on === false && row(g, 'wall', '1|-Y')?.side === '-Y' &&
    row(g, 'wall', '1|-Y')?.kind === 'wall' && row(g, 'wall', '1|-Y')?.ip === false && row(g, 'wall', '1|-Y')?.partId === 1,
    JSON.stringify(g[0]?.rows));
  check('v219: kapak ve taban satırı: İçeride fişli yalnız kapaktaki konnektörde; tabanda Tabandan aç; çakışma notu',
    opts(row(g, 'lid', '3|+Z')) === 'closed:Kapalı,plugged:İçeride fişli,open:Kapaktan aç' && row(g, 'lid', '3|+Z')?.value === 'open' &&
    opts(row(g, 'lid', '4|+Z')) === 'closed:Kapalı,open:Kapaktan aç' && row(g, 'lid', '4|+Z')?.value === 'closed' &&
    row(g, 'lid', '5|+Z')?.value === 'plugged' && row(g, 'lid', '3|+Z')?.note === '' && row(g, 'lid', '3|+Z')?.part === 'lid' &&
    opts(row(g, 'base', '6|-Z')) === 'closed:Kapalı,open:Tabandan aç' && row(g, 'base', '6|-Z')?.note === 'Açılamadı: standoff ile çakışıyor.',
    JSON.stringify(g.slice(1)));
  const dI = {
    ports: [{ key: '1|-Y', partId: 1, name: 'USB_B', side: '-Y', enabled: true, usage: 'access', usageDefault: 'access' }],
    facePorts: [
      { key: '3|+Z', partId: 3, name: 'Header_D0', part: 'lid', face: '+Z', role: 'connector', access: 'closed', usage: 'service', blocked: null },
      { key: '6|-Z', partId: 6, name: 'J_Alt', part: 'base', face: '-Z', role: 'connector', access: 'closed', usage: 'none', blocked: null },
    ],
  };
  const gi = cg(dI);
  check('v219: IP: kapak ve tabanda kullanım seçimi, Servis yalnız kapaktaki konnektörde; yan duvarda IP işareti',
    opts(row(gi, 'lid', '3|+Z')) === 'none:Kullanılmıyor,service:Servis (kapak açılarak),open:Açık (IP yok)' &&
    row(gi, 'lid', '3|+Z')?.value === 'service' && row(gi, 'lid', '3|+Z')?.ip === true &&
    opts(row(gi, 'base', '6|-Z')) === 'none:Kullanılmıyor,open:Açık (IP yok)' && row(gi, 'base', '6|-Z')?.value === 'none' &&
    row(gi, 'wall', '1|-Y')?.ip === true && heads(gi) === 'wall:Yan duvarlar:1|lid:Kapak:1, 1 servis|base:Taban:1', heads(gi));
  check('v219: bağlantı yoksa öbek yok; yalnız yan duvar varsa tek öbek',
    cg({ ports: [], facePorts: [] }).length === 0 && cg(null).length === 0 && cg({ ports: dW.ports }).map((x) => x.id).join() === 'wall',
    heads(cg({ ports: dW.ports })));
}
```

- [ ] **Step 2: Testi çalıştır, kaldığını gör.**
  Beklenen: `basarisiz: 6`, hepsi `v219:` satırları; ilk satırda `undefined` yazar.
- [ ] **Step 3: `connectionGroups`'u `web/js/steps.js`'e ekle.**
  - Duvar satırları `design.ports` sırasıyla, kapak ve taban satırları `design.facePorts` sırasıyla gelir.
  - `ip` alanı `usage != null` ile belirlenir. Duvarda `on = !!enabled` olur (bugünkü 1. adım satırı).
  - Seçenekler `facePortRow`'daki kuralla aynıdır:
    - `plugOk = face === '+Z' && role === 'connector'`;
    - IP'siz: `[['closed','Kapalı'], ...(plugOk ? [['plugged','İçeride fişli']] : []), ['open', part === 'lid' ? 'Kapaktan aç' : 'Tabandan aç']]`;
    - IP'de: `FACE_USAGES.filter((u) => u !== 'service' || plugOk).map((u) => [u, USAGE_LABEL[u]])`.
  - `value` IP'de `usage`, IP'siz `access` olur.
  - `note` şudur: `blocked ? \`Açılamadı: ${blocked.by} ile çakışıyor.\` : ''`.
  - `count`:
    - duvar öbeğinde satır sayısıdır;
    - kapak ve taban öbeğinde `${n}${nOpen ? \`, ${nOpen} açık\` : ''}${nIn ? \`, ${nIn} ${ip ? 'servis' : 'içeride fişli'}\` : ''}`
      olur. `nOpen` değeri `open`, `nIn` değeri `plugged` ya da `service` olan satırların sayısıdır.
- [ ] **Step 4: Testi çalıştır.**
  Beklenen: `Test: 746, basarisiz: 0, kural: 157`.

### Task 2: Özet çipleri ve tolerans satırı (steps.js, checklist.js)

**Files:**
- Modify: `web/js/steps.js` (`summaryChips`), `web/js/checklist.js` (`buildChecklist` → `answerRows`).
- Test: `web/test/catalog.html`. Task 1 bloğunun sonuna ve V2.7 kontrol listesi bloğuna, `clPetg` testinin yanına.

**Interfaces — Produces:**
- `summaryChips({ process, materialLabel, mount, mountCount, sealing, lidLabel = null, lidProcess = null })`.
  - `lidLabel` yoksa çıktı bugünküyle aynıdır.
  - Varsa malzeme çipi `"<malzeme> gövde"` olur ve ardından kapak çipi gelir.
  - Kapak çipi `lidProcess === process` ise `"<kapak> kapak"`, değilse `"<kapak> kapak (<süreç kısa adı>)"` olur.
- `buildChecklist({ ..., lidMaterialLabel = null })`. Tolerans başlığı
  `Toleranslar ${materialLabel}${lidMaterialLabel ? ` gövde ve ${lidMaterialLabel} kapak` : ''} için ayarlandı` olur.

- [ ] **Step 1: Başarısız testleri yaz.**

```js
// (v219 bloğunun sonuna)
const chipsL = summaryChips({ process: 'fdm', materialLabel: 'PETG', lidLabel: 'PC', lidProcess: 'fdm', mount: { type: 'ears', size: 'M4' }, mountCount: 4, sealing: 'none' });
const chipsM = summaryChips({ process: 'fdm', materialLabel: 'PETG', lidLabel: 'PMMA', lidProcess: 'cnc', mount: { type: 'none' }, mountCount: 0, sealing: 'none' });
check('v219: özet çipleri: kapak farklıysa "<malzeme> gövde" ve "<kapak> kapak"; kapağın süreci farklıysa kısa adı ayraçta',
  chipsL.join(' · ') === '3B baskı · PETG gövde · PC kapak · 4 kulak, M4 · İç mekân' &&
  chipsM.join(' | ') === '3B baskı | PETG gövde | PMMA kapak (CNC işleme) | Serbest | İç mekân',
  `${chipsL.join(' · ')} | ${chipsM.join(' | ')}`);
```

```js
// (V2.7 kontrol listesi bloğunda, clPetg tanımından sonra)
const clLid = cl(Lp, petg, Lp.findings, { lidMaterialLabel: 'PC' });
check('v219: tolerans satırı: kapak farklıysa başlıkta gövde ve kapak; kapaksız başlık değişmez',
  ans(clLid, 'tol').title === 'Toleranslar PETG gövde ve PC kapak için ayarlandı' &&
  ans(clPetg, 'tol').title === 'Toleranslar PETG için ayarlandı', ans(clLid, 'tol').title);
```

- [ ] **Step 2: Testi çalıştır, kaldığını gör.**
  Beklenen: `basarisiz: 2` (iki `v219:` satırı). V2.7 çip testi geçmeye devam eder.
- [ ] **Step 3: İki işleve isteğe bağlı alanları ekle.** `answerRows` `lidMaterialLabel` alır.
- [ ] **Step 4: Testi çalıştır.**
  Beklenen: `Test: 748, basarisiz: 0, kural: 157`.

### Task 3: Kapak malzemesi iki görünümde (index.html, design-ui.js, style.css)

**Files:**
- Modify: `web/index.html` (Malzeme grubu, CRLF), `web/js/design-ui.js` (`renderSelectors`, kapak işleyicileri,
  `renderKutu`), `web/css/style.css`.
- Test: `web/test/catalog.html` (v219 bloğu, işaretleme testi).

**Interfaces — Consumes:** Task 2'nin `summaryChips` ve `buildChecklist` alanları.

- [ ] **Step 1: Başarısız işaretleme testini yaz.**

```js
const html219 = await (await fetch('../index.html', { cache: 'no-store' })).text();
const doc219 = new DOMParser().parseFromString(html219, 'text/html');
const inAdv = (sel) => !!doc219.querySelector(sel)?.closest('.adv-only');
const inBasic = (sel) => !!doc219.querySelector(sel)?.closest('.basic-only');
const after = (a, b) => !!(doc219.querySelector(a) && doc219.querySelector(b) &&
  (doc219.querySelector(a).compareDocumentPosition(doc219.querySelector(b)) & Node.DOCUMENT_POSITION_FOLLOWING));
check('v219: kapak malzemesi iki görünümde: başlık, seçim ve blok Gelişmiş dışında, Malzeme grubunda ayrıntılardan sonra; ' +
  'yaygın çipler ve "Diğer" Temel, tam liste ve özellikler Gelişmiş',
  !!doc219.querySelector('#lid-mat-mode') && !inAdv('#lid-mat-lbl') && !inAdv('#lid-mat-mode') && !inAdv('#lid-mat') &&
  doc219.querySelector('#lid-mat-mode').closest('section.req-group')?.getAttribute('aria-labelledby') === 'material-lbl' &&
  after('#mat-props', '#lid-mat-lbl') && inBasic('#lid-mat-common') && inBasic('#lid-mat-more') && !!doc219.querySelector('#lid-mat-more-body') &&
  inAdv('#lid-material-chips') && inAdv('#lid-mat-props'), '');
```

- [ ] **Step 2: Testi çalıştır, kaldığını gör.**
  Beklenen: `basarisiz: 1`.
- [ ] **Step 3: `index.html`'i değiştir.**
  - Başlık `#lid-mat-lbl`, `#lid-mat-mode` ve `#lid-mat` `.req-adv` bloğunun dışına alınır; yerleri aynı `req-group`
    içinde, bloğun hemen sonrasıdır.
  - `#lid-mat` içinde sırasıyla şunlar durur:
    - `#lid-process-seg`;
    - yeni `div.chips.basic-only#lid-mat-common` (`role="radiogroup"`, `aria-label="Kapak malzemesi"`);
    - yeni `div.mat-more.basic-only#lid-mat-more`. İçinde `button.disc-btn.mat-more-btn[data-disclosure]` ve
      `span#lid-mat-more-label` ile `div.chips#lid-mat-more-body[hidden]` vardır (gövdedeki `#mat-more`'un kopyası);
    - `#lid-material-chips` (`adv-only` sınıfı eklenir);
    - `#lid-mat-props` (`adv-only` sınıfı eklenir).
- [ ] **Step 4: `design-ui.js`'i değiştir.**
  - **Kapak süreç seçimi:** `lidProcessSeg(cur)`. Her düğmenin metni
    `<span class="basic-only">${kısa ad}</span><span class="adv-only">${p.label}</span>` olur. Kısa ad
    `PROCESS_CARDS`'tan gelir.
  - **`renderSelectors`:** Temel çipleri `materialChoices(lidProc, lidSel.material)` ile çizilir: `common` →
    `#lid-mat-common`, `more` → `#lid-mat-more-body`. `#lid-mat-more` `more` boşken gizlenir. Etiket
    "Diğer malzemeler (n)" olur. "Önerilen" rozeti `defaultMaterialId(lidProc)`'tadır.
  - **İşleyiciler:** `#lid-mat-common` ve `#lid-mat-more-body` tıklaması
    `setLidSel({ ...state.lidSel, material })` çağırır. "Diğer"den seçilince odak `#lid-mat-common`'daki çipe geçer
    (gövdedeki gibi).
  - **`renderKutu`:** `summaryChips`'e `lidLabel: state.lidSel ? state.lidRules?.label : null` ve
    `lidProcess: state.lidSel?.process` verilir. `buildChecklist`'e `lidMaterialLabel` aynı koşulla verilir.
- [ ] **Step 5: `style.css`'i gerekirse değiştir.** Kapak bloğu artık `.req-adv` içinde değil. Aralık
  `.req-group`'un aralığıyla gelmezse `.lid-mat` ve başlık için kural eklenir.
- [ ] **Step 6: Testi çalıştır.**
  Beklenen: `Test: 749, basarisiz: 0, kural: 157`.
- [ ] **Step 7: Önizlemede doğrula** (`ikra-test`, `/web/`, örnek kart Raspberry Pi 4).
  - **Temel, 2. adım:** "Kapak malzemesi" görünür.
    - "Farklı malzeme" seçilince kısa adlı süreç seçimi, yaygın çipler ve "Diğer malzemeler (n)" görünür.
    - Süreç CNC, gövde 6061 Al, kapak PC seçilince 3. adımın özet çiplerinde "6061 Alüminyum gövde · PC kapak" yazar.
      Kontrol listesinde RF hatası yoktur. Tolerans başlığı kapaklıdır.
  - **Gelişmiş:** aynı seçim, uzun adlar, tam liste ve özellikler görünür.
    - Gelişmiş'te FDM PA-CF kapak seçilip Temel'e geçilince PA-CF yaygın çiplerin sonunda seçili görünür (Review
      Focus 2).
  - **Geri alma:** "Gövdeyle aynı"ya dönüş tek adımda geri alınır.
  - **Konsol:** hata yok.

### Task 4: Bağlantılar bölümü (index.html, design-ui.js, style.css)

**Files:**
- Modify: `web/index.html` (`#checklist`'ten sonra yeni bölüm; `#kart-ports` notu), `web/js/design-ui.js`
  (`renderKartPorts` → iki liste, ortak işleyici, "Gelişmiş'te düzenle"), `web/css/style.css`.
- Test: `web/test/catalog.html` (v219 bloğu, işaretleme testi).

**Interfaces — Consumes:** Task 1'in `connectionGroups`'u.

- [ ] **Step 1: Başarısız işaretleme testini yaz** (Task 3'ün `doc219`, `after` yardımcılarıyla):

```js
const kp219 = doc219.querySelector('#kutu-ports');
check('v219: Bağlantılar bölümü 3. adımda, yalnız Temel, kontrol listesinden sonra; liste, not ve Gelişmiş bağlantısı; 1. adım listesi Gelişmiş',
  !!kp219 && kp219.classList.contains('basic-only') && !!kp219.closest('#panel-design') && after('#checklist', '#kutu-ports') &&
  !!kp219.querySelector('#kutu-ports-list') && !!kp219.querySelector('button#kutu-ports-adv') &&
  kp219.querySelector('h3')?.textContent.trim() === 'Bağlantılar' &&
  doc219.querySelector('#kart-ports')?.classList.contains('adv-only') &&
  doc219.querySelector('#kart-ports p')?.textContent.trim() ===
    'Kapatılan bağlantıya açıklık açılmaz. Açıklığın ölçüsü ve tipi Kutu adımındaki Port açıklıkları kartındadır.', '');
```

- [ ] **Step 2: Testi çalıştır, kaldığını gör.**
  Beklenen: `basarisiz: 1`.
- [ ] **Step 3: `index.html`'e bölümü ekle, `#checklist`'ten hemen sonra.** CRLF korunur.

```html
<section class="panel basic-only kutu-ports" id="kutu-ports" aria-labelledby="kutu-ports-title" hidden>
  <h3 class="panel-title" id="kutu-ports-title">Bağlantılar</h3>
  <div class="kp-list" id="kutu-ports-list"></div>
  <p class="muted small kp-foot">Açıklığın ölçüsü, tipi ve takma yönü Gelişmiş'te. <button type="button" class="link-btn" id="kutu-ports-adv">Gelişmiş'te düzenle</button></p>
</section>
```

  `#kart-ports`'un notu spec §4.3'teki metin olur.
- [ ] **Step 4: `design-ui.js`'i değiştir.**
  - **`connectionListHtml(d, idp)`:** öbek başına `div.kp-group[role=group][aria-labelledby]` çizer. Başlık
    `div.kp-group-h#${idp}-${id}`'dir: başlık ve `span.pg-count` (" · " + `count`). `idp` 1. adımda `kp`, 3. adımda
    `kb`'dir. Model boşsa şu yazar: `<div class="hole-empty">Duvara, kapağa ya da tabana açılacak bağlantı yok.</div>`.
  - **Duvar satırı:** bugünkü `label.kp-row` (onay kutusu `data-port`, ad, `pill side`).
  - **Kapak ve taban satırı:** `div.kp-row.face` (`off` sınıfı değer `closed` ya da `none` iken). İçinde ad ve
    `select[data-face-access]` (IP'siz) ya da `select[data-face-usage]` (IP) vardır. `aria-label` şudur:
    `${ad}: ${kapak|taban} ${erişimi|kullanımı}`. Not varsa `span.kp-note` olarak eklenir.
  - **`renderKartPorts(d)`:** iki listeyi de çizer (`rerender`). `#kutu-ports` şu koşulla gizlenir:
    `!d || d.error` (`hidden`).
  - **Ortak `change` işleyicisi** iki listeye bağlanır:
    - `input[data-port]` → bugünkü 1. adım mantığı;
    - `select[data-face-access]` → `setFaceAccess`;
    - `select[data-face-usage]` → `setPortOverride(key, ov.usage = v, faceMoveText('usage', …))`.

    Bugünkü `#kart-ports-list` işleyicisi buna taşınır.
  - **3B vurgu:** `hlRow` dinleyicileri `#kutu-ports-list`'e de bağlanır (`mouseover`, `focusin`, `mouseleave`,
    `focusout`).
  - **`#kutu-ports-adv` tıklaması:** `editPortsInAdvanced()`. Gelişmiş'e geçer, 3. adımı seçer, Port açıklıkları
    kartını (`[data-cat="port"]`) açar ve kartın açma düğmesine odaklanır (`editInAdvanced`'deki yol).
- [ ] **Step 5: `style.css`'i değiştir.**
  - `.kp-group` (grid, aralık 4 px) ve `.kp-group-h`: `.port-group-h` görünümü.
  - `.kp-row.face select`: `margin-left: auto`, dar ekranda kısalır.
  - `.kp-note`: küçük, uyarı rengi, satır altında.
  - `.kutu-ports`: kontrol listesinden aralık; `.kp-foot`.
  - Renkler belirteçlerden alınır; iki temada AA.
- [ ] **Step 6: Testi çalıştır.**
  Beklenen: `Test: 750, basarisiz: 0, kural: 157`.
- [ ] **Step 7: Önizlemede doğrula.**
  - **UNO, Temel, 3. adım:** "Bağlantılar" görünür.
    - Yan duvarlar ve Kapak öbekleri sayılarıyla çizilir.
    - Bir soket "Kapaktan aç" yapılınca öbek sayısında "1 açık" yazar ve 3B'de kapak yarığı görünür (ekran görüntüsü).
    - Kontrol listesi yenilenir.
    - Geri alma seçimi geri getirir.
  - **Klavye:** Sekme ile seçime gelinir, ok tuşuyla değer değişir; liste yeniden çizilince odak aynı seçimde kalır
    (Review Focus 4).
  - **Ortam IP65:** kapak satırında Kullanılmıyor / Servis / Açık görünür; yan duvar onay kutusu kullanıma çevrilir.
    Kontrol listesinin IP port satırları durur (Review Focus 1).
  - **Gelişmiş, 1. adım:** "Açılacak bağlantılar"da kapak öbeği görünür. Değer 3. adımın Port açıklıkları kartıyla
    aynıdır.
  - **"Gelişmiş'te düzenle":** Port açıklıkları kartı açılır ve odak oradadır.
  - **Jetson Nano, 375 px:** satırlar taşmaz (Review Focus 5). Koyu tema. Konsolda hata yok.
  - **Bağlantısız ya da hatalı tasarım:** bölüm gizlenir ya da boş metin görünür (Review Focus 3).

### Task 5: Bütün kartlar, belgeler ve sürüm

**Files:** `web/js/main.js`, `web/index.html` (CSS bağlantısı), `README.md`, `docs/TASARIM-ALGORITMASI.md`, spec.

- [ ] **Step 1: Dokuz örnek kartı önizlemede aç.** Her birinde Temel 3. adımdaki Bağlantılar listesi çizilir ve
  konsolda hata olmaz. Sonuç kart başına öbek sayılarıyla yazılır.
- [ ] **Step 2: Sürümü yükselt.** `APP_VERSION = '0.40.0 (V2.19)'`; `index.html`'de `css/style.css?v=0.40.0`.
- [ ] **Step 3: Belgeleri güncelle.**
  - `README.md`: durum satırı V2.19, özellik maddesi, sürüm tablosu satırı ve test sayıları.
  - `docs/TASARIM-ALGORITMASI.md` §13: V2.19 girdisi.
  - Spec: "7. Doğrulama (V2.19)" bölümü, sonuçlarla.
- [ ] **Step 4: Bütün test sayfalarını çalıştır.** Sayfalar: catalog, mating, samples, viewcube, brand.
  Beklenen: hepsi `basarisiz: 0`. Katalog 750 test, 157 kural.
- [ ] **Step 5: Yayın önerisi.**
  - Kullanıcıya özet, sonuçlar ve ekran görüntüleri gösterilir.
  - Commit yalnız "Evet, yayınla" ile yapılır. Önce Global Constraints'teki taramalar çalıştırılır.
