# Takma Yönü ve Kapak Açıklığı (V2.18) — Uygulama Planı

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Her konnektör, kart yuvası ve düğmeye bir takma yönü vermek; erişim açıklığını o yöndeki yüze (yan duvar,
kapak, taban) açmak; kapak ve taban açıklığını üç süreçte üretilebilir kılmak.

**Architecture:** Yön bulma yeni saf modül `web/js/mating.js`'tedir. Sırasıyla ad kurallarına, aile tablosuna
(`web/rules/mating.json`), derinlik haritalı geometriye ve biçim yedeğine bakar; sonucu analiz başına önbelleğe alır.
`design.js` yönü üç yerde kullanır:

- yan duvar portlarını yöne göre süzer;
- kapak ve taban portlarını ayrı bir listede (`facePorts`) kurar: ölçü, birleşme, kenara açma, çakışma, üst fiş bölgesi;
- yeni kuralları denetler.

`cad-worker.js` kesimleri (`geometry.faceCuts`) dört kesim yolunda uygular. `design-ui.js` listeyi öbekler ve yönün
düzeltilmesini sağlar.

**Tech Stack:** düz ES modülleri; replicad/OCCT-WASM işçisi; PowerShell ve görünmez Edge test araçları
(`tools/testpage.ps1`, `tools/selftest.ps1`, `tools/corpus.ps1`).

**Spec:** `docs/superpowers/specs/2026-12-07-port-mating-direction-design.md` (onaylandı 2026-12-07). § işaretleri bu
belgenin bölümleridir.

Yürütme: satır içi (executing-plans), alt ajan yok, ara commit yok. Plan adımlarındaki "commit" yerine iş sonunda tek
sürüm commit'i vardır (Task 10).

## Global Constraints

- **Sürüm:** V2.18, `APP_VERSION = '0.39.0 (V2.18)'`. `web/index.html` içindeki `css/style.css?v=0.39.0` aynı anda değişir;
  `test/brand.html` bunu denetler.
- **Commit:** kullanıcı "Evet, yayınla" derse main'e tek sürüm commit'i; push yalnız "Evet, gönder" ile.
  - E-posta GitHub noreply adresidir (önceki commit'lerdeki gibi).
  - Mesaj Türkçe, sonda `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.
  - Yollar tek tek sahnelenir.
- **Commit öncesi taramalar:** yalnız komut satırında yapılır, desenler dosyaya yazılmaz. Git Bash'te
  `LC_ALL=en_US.UTF-8`. Dört tarama: STEP yalnız `web/samples/*.step`; kişisel bilgi (bilinen yanlış eşleşme
  `P3449_CARRIER_BOARD_PCB`); eklenen satırlarda ad; yerel yol.
- **Yerel kartlar:** `yerel-testler/` git dışıdır. Oradaki kartların adları, parça adları ve içerikleri izlenen hiçbir
  dosyaya, belgeye, commit'e ya da dış isteğe yazılmaz. Yerel sonuçlar yalnız sayı olarak raporlanır.
- **Ortam:** Node ve Python yok. `.ps1` dosyaları ASCII ve LF; `web/index.html` CRLF.
- **Kaynak:** kurallar kaynaklıdır. Kaynağı doğrulanmamış değer kodda, JSON'da ve katalogda (V) ile işaretlenir.
- **Çalışma biçimi:** alt ajan ya da iş akışı yok.
- **Arayüz:** metinler Türkçe. Etiket, `aria-*` ve odak dönüşü bugünkü port listesindeki gibi korunur.
- **Değer kümeleri:**
  - yön `'+X' | '-X' | '+Y' | '-Y' | '+Z' | '-Z' | null`;
  - rol `connector | card | button | internal`;
  - kaynak `user | name | geom | family | shape`;
  - güven `high | mid | low`.
- **Sabitler (V):** biçim oranı 1,5; tel payı 5 mm; şerit bükme 10 × kalınlık; kavrama 10 mm (`grip_min`); düğme
  derinliği 1 mm; Jetson'da geometri ek süresi en çok 300 ms.
- **Dil parçası (karar, §8.6'dan sapma):** kalan kapak dili parçası bugünkü `LIP_MIN_LENGTH` (4 mm) eşiğiyle elenir;
  §8.6'daki 3 mm yerine aynı yol ve tek eşik.

## Review Focus

1. **Eski proje:** üstten takılan parçanın yan duvar anahtarıyla kaydedilmiş açık portu (`enabled: true`) korunur ve
   PORT-MATE-DIR uyarısı çıkar. `mateOverrides` alanı olmayan proje sorunsuz yüklenir. → Task 3 testi, Task 7 adımı.
2. **Yüz kısıtı:** alt yüzdeki yandan takılan konnektör (BBB P4, P6, P10) `-Z` sayılmaz. Üst yüzdeki parçaya `-Z`,
   alt yüzdekine `+Z` seçimi yok sayılır. → Task 1 ve Task 2 testleri.
3. **Belirsiz yön:** yönü belirsiz parçada port listesi bugünküyle birebir aynıdır. → Task 3 testi, Task 9 karşılaştırması.
4. **Kalabalık kart (Jetson):** kapak öbeği kapalı başlar ve sayıyı gösterir; geometri ek süresi en çok 300 ms.
   → Task 2 süre testi, Task 7 önizleme adımı.
5. **Kaçamayan özellik:** köşe vidası, yastık, boss, kapak borusu ya da dolgu diliyle çakışan kapak açıklığı açılmaz,
   PORT-LID-WEB hatası verir; diğer açıklıklar etkilenmez. → Task 4 testi.

## Dosya yapısı

| Dosya | Sorumluluk |
|---|---|
| `web/js/mating.js` (yeni) | Yön bulma: ad, aile, geometri, biçim, birleştirme, önbellek, etiket |
| `web/rules/mating.json` (yeni) | Aile tablosu, satır başına kaynak ve `v` |
| `web/test/mating.html` (yeni) | Birim testleri, örnek kart doğruluk tablosu, isteğe bağlı yerel kartlar |
| `web/test/mating-truth.json` (yeni) | Dokuz örnek kartın doğru yön tablosu |
| `web/js/ipport.js`, `web/rules/plugs.json` | `FACE_USAGES`, `faceEnvelope`; plugs sürüm 3 |
| `web/js/design.js` | Yan duvar süzgeci, `facePorts`, üst fiş bölgesi, çakışma, kurallar, çıktı |
| `web/js/panel.js` | Kapaktaki panel elemanları açıklıktan kaçar |
| `web/js/dfm/catalog.js` | Yedi kural ve kaynaklar |
| `web/js/cad-worker.js` | `faceCuts` kesimleri |
| `web/js/design-ui.js`, `web/css/style.css` | Öbekli liste, yön, ekleme, durum, saklama, rapor |
| `web/js/drawing.js` | Kapak/gövde paftasında açıklık satırları |
| `web/test/catalog.html` | Tasarım bütünleşme testleri |

---

### Task 0: Karşılaştırma tabanı (kod değişmeden önce)

**Files:** yalnız oturumun geçici klasörü (scratchpad), git dışı: `mate-base/`

- [ ] **Step 1:** Scratchpad'e `run-cells.ps1` (ASCII) yaz. `-Tag` parametresi alır. Dokuz örnek kartı üç süreçte koşar:
  - süreçler `{"process":"fdm","material":"petg"}`, `{"process":"cnc","material":"al6061"}`,
    `{"process":"injection","material":"abs"}`;
  - her hücre için `tools/selftest.ps1 -Build 0 -OutFile <Tag>\<kart>__<süreç>.json`;
  - üç hücre aynı anda.
- [ ] **Step 2:** `-Tag base` ile arka planda çalıştır.
  Beklenen: 27 JSON; her birinde `why: "no-build"` ve `report.ports`.
- [ ] **Step 3:** Scratchpad'e `diff-cells.ps1` yaz. İki etiketin aynı hücrelerini karşılaştırır ve farkları hücre ve
  port anahtarıyla listeler. Karşılaştırılan alanlar:
  - `report.ports[]`: `key`, `enabled`, `style`, `crossing`, `openWidth`, `openHeight`;
  - `report.cavity`, `report.z`, `report.lipBars`, `report.notchTabs`.

  Base'i kendisiyle karşılaştır; beklenen: "fark yok".

### Task 1: `mating.js` — ad, aile, biçim, birleştirme

**Files:**
- Create: `web/js/mating.js`, `web/rules/mating.json`, `web/test/mating.html` (1. bölüm). Sayfanın kabuğu
  (`check`, tablo, `IKRA-TEST-RESULT` ve `IKRA-TEST-DONE` çıktısı) `samples.html` ile aynıdır.

**Interfaces — Produces:**
- `MATE_DIRS`, `MATE_ROLES` (dondurulmuş diziler).
- `nameHints(name) → { role, orient: 'side'|'vertical'|null, why, designator }`
- `compileFamilies(json) → Family[]`: önbellek WeakMap'tir.
  `Family = { id, re, orient: 'side'|'vertical'|null, role, alt, plug, v, source }`.
- `familyOf(name, families) → Family | null`: ilk eşleşen satır.
- `partSide(part, board) → 'top' | 'bottom'`: `part.side` yoksa kutu ortasından.
- `shapeMate(part, board) → { dir, conf, why } | null`
- `mergeMate({ part, board, name, family, geom, shape }) → Mate`
- `applyUserMate(mate, dir, part, board) → Mate`: geçersiz yön yok sayılır.
- `dirLabel(dir)` ve `mateLabel(mate)`.
- `Mate = { dir, role, family, source, conf, why, alt, conflict, evidence, two }`

**Kurallar:**
- **Ad (§8.2):** büyük/küçük harf ayrılmaz, sözcük sınırları `_`, `-`, boşluk ve `/`'dir.
  - `vertical`, `top entry` (iki yazımıyla), `upright` → dik. `horizontal` → yan.
  - `right angle`, ayrı sözcük olarak `RA` ve `R/A`, `angled`, `side entry`, `edge mount` → yan.
  - `straight` → dik; yalnız aile `header`, `socket` ya da `rf` iken.
  - JST: `(s|sm)\d{1,2}b-` → yan; `(b|bm)\d{1,2}b-` → dik.
  - `TopMnt` / `Top Mount` hiçbir ifadeyle eşleşmez.
- **Rol sırası:** `internal` → `card` → `connector` → `button`.
  - `connector`: başlık, soket, IDC, FFC/FPC, `jumper` ya da `ports.js` konnektör sınıfı.
  - `button`: `button`, `switch`, `sw_push`, `tact`.
  - Bu sıra yüzünden `J40_Button_Header` connector olur.
  - Rol yoksa tanımlayıcıdan gelir. `^(J|P|X|TB|CN|CON)\d` → connector; `^(S|SW|BTN)\d` → button.
- **Aile tablosu `mating.json` (sürüm 1).** Satırlar bu sırayla denenir:

  | Aile | Yön |
  |---|---|
  | `internal` | — |
  | `header` (`header`, `jumper`) | dik |
  | `socket` | dik |
  | `idc` | dik |
  | `ffc` | belirsiz |
  | `tact` | dik |
  | `usb` | yan |
  | `hdmi` | yan |
  | `rj45` (`ethernet`, `8p8c`, `lan\d` (V)) | yan |
  | `dc` | yan |
  | `audio` | yan |
  | `card` | yan |
  | `dsub` | yan |
  | `terminal` (`terminal`, `phoenix`, `mkds`, `tb\d`, `dg\d{3}` (V), `kf\d{3}` (V)) | yan, `alt: '+Z'` |
  | `rf` | belirsiz |
  | `wtb` (`jst`, `molex`, `picoblade`) | belirsiz |

  - `plug` alanı: header ve socket `dupont`, idc `idc`, ffc `ffc`, wtb `wtb`; USB/HDMI/RJ45/DC satırlarında
    `null`, bunlar `connectorFamily` ile bulunur.
  - Her satırda `source` vardır; `v: true` olan satırın kaynağında "(V)" yazar.
- **Biçim (§8.2/5):**
  - Taşan kenar varsa en çok taşan kenar seçilir, güven `mid`.
  - Taşma yoksa en yakın kart kenarı alınır: `d` parçanın o kenara dik derinliği, `h` parçanın karttan yüksekliği.
    `h ≥ 1,5·d` → `+Z` (alt yüzde `-Z`); `d ≥ 1,5·h` → o kenar; ikisi de düşük güven. Arası `null`.
- **Birleştirme sırası (karar; §8.2'deki "ilk kesin kaynak" ilkesinin ayrıntısı):**
  1. ad yönü;
  2. geometri (`high`/`mid`);
  3. aile;
  4. biçim/taşma (`mid`);
  5. geometri (`low`);
  6. biçim/oran (`low`);
  7. `null`.

  Ek kurallar:
  - **Kullanıcı:** kullanıcının seçtiği yön bu sıranın üstündedir; `applyUserMate` ile eklenir.
  - **Duvar seçimi:** ad ya da aile "yan" deyip duvar söylemiyorsa duvar sırayla geometrinin en iyi yan yüzünden,
    taşmadan ya da en yakın kart kenarından gelir.
  - **Dik yön:** "dik" üst yüzde `+Z`, alt yüzde `-Z` olur.
  - **Çelişki:** ad yönü ile `high` geometri çelişirse ad kazanır, `conflict: true`.
  - **İki yön:** geometri iki yön verdi, ad ve aile de yön söylemiyorsa sonuç `null` olur; biçime düşülmez.
  - **Güven:** kaynağa göre: ad `high`; aile `mid`; geometri ve biçim kendi değerleriyle.
- **Etiket:** `dirLabel`: `+Z` → `üst`, `-Z` → `alt`, yan yönler `−X`, `+X`, `−Y`, `+Y` (eksi işareti U+2212).
  `mateLabel`: `"<yön> · <kaynak>"`.
  - Kaynak adları: `seçim`, `ad`, `geometri`, `aile`, `biçim`. Güven `low` ise kaynak yerine `tahmin` yazılır.
  - Yön `null` ise `belirsiz`.

- [ ] **Step 1: Failing tests** (`mating.html`, 1. bölüm). Assertions:

```js
eq(nameHints('PinHeader_1x04_P2.54mm_Vertical').orient, 'vertical');
eq(nameHints('JST_XH_S2B-XH-A_1x02_P2.50mm_Horizontal').orient, 'side');
for (const n of ['USB_A_Right_Angle', 'SMA_RA_Jack', 'Conn_R/A_2x5', 'Molex_Angled_4P', 'DC_Side_Entry', 'SMA_Edge_Mount']) eq(nameHints(n).orient, 'side', n);
for (const n of ['USB_A_Top_Entry', 'Conn_Upright_8P', 'RJ45_Vertical']) eq(nameHints(n).orient, 'vertical', n);
eq(nameHints('PinHeader_1x08_Straight').orient, 'vertical'); eq(nameHints('USB_C_Straight').orient, null);
for (const n of ['USB_C_Receptacle_TopMnt', 'Conn_Top_Mount_4P', 'TRAP_4P']) eq(nameHints(n).orient, null, n);
for (const n of ['B2B-XH-A', 'BM04B-SRSS-TB']) eq(nameHints(n).orient, 'vertical', n);
for (const n of ['S4B-PH-K-S', 'SM02B-SRSS-TB']) eq(nameHints(n).orient, 'side', n);
for (const [n, d] of [['J13_Camera_Connector', 'J'], ['P3_USB_Host', 'P'], ['X2_Socket', 'X'], ['S1_Reset_Button', 'S'], ['TB1_Power', 'TB'],
  ['CN8', 'CN'], ['CON1_DG306-5.0-3P', 'CON'], ['SW1_BOOTSEL_button', 'SW'], ['BTN2', 'BTN']]) eq(nameHints(n).designator, d, n);
for (const n of ['SH1_U19_CYW43439', 'U1_RP2040', 'PWR1_PWRJ-2mm', 'REL1_RAS-0515']) eq(nameHints(n).designator, null, n);
eq(nameHints('J2_SODIMM_Connector').role, 'internal'); eq(nameHints('MICRO_SD1_TFC-WXCP11').role, 'card');
eq(nameHints('Button_Reset').role, 'button'); eq(nameHints('J40_Button_Header').role, 'connector'); eq(nameHints('CP_Elec_10x10').role, null);
eq(familyOf('J48_Power_Jack_USB_Power_Select_Jumper', fam)?.id, 'header'); eq(familyOf('J40_Button_Header', fam)?.id, 'header');
eq(familyOf('S3_Power_Button', fam)?.id, 'tact'); eq(familyOf('CAN1_TB3-3.5MM_HD-351_3P', fam)?.id, 'terminal');
eq(familyOf('J2_SODIMM_Connector', fam)?.id, 'internal'); eq(familyOf('FFC_CSI_Camera', fam)?.orient, null);
eq(familyOf('USB_B_Receptacle', fam)?.orient, 'side'); eq(familyOf('TerminalBlock_2P_5.08', fam)?.alt, '+Z');
ok(fam.every((r) => r.source && (!r.v || r.source.includes('(V)'))), 'her satır kaynaklı');
// biçim: kart 50 × 40 × 1,6; pb(min, max, edges, side)
eq(shapeMate(pb([-2, 10, 1.6], [8, 20, 5], [{ side: '-X', kind: 'overhang', value: 2 }]), B)?.dir, '-X'); // conf 'mid'
eq(shapeMate(pb([20, 0.5, 1.6], [23, 3.5, 11.6]), B)?.dir, '+Z');   // h 10 ≥ 1,5 × d 3, conf 'low'
eq(shapeMate(pb([20, 0.2, 1.6], [28, 10.2, 4.6]), B)?.dir, '-Y');   // d 10 ≥ 1,5 × h 3
eq(shapeMate(pb([20, 0.2, 1.6], [26, 6.2, 7.6]), B), null);         // h 6, d 6
eq(shapeMate(pb([20, 0.5, -10], [23, 3.5, 0], [], 'bottom'), B)?.dir, '-Z');
// birleştirme
const mc = mergeMate({ part: top, board: B, name: { role: 'connector', orient: 'side' }, geom: { dir: '+Z', conf: 'high', scores: { '+Z': 9, '-X': 2 } } });
eq([mc.dir, mc.source, mc.conflict], ['-X', 'name', true]); // duvar geometrinin en iyi yan yüzünden
eq(mergeMate({ part: top, board: B, name: { role: 'connector' }, geom: { dir: null, two: ['+Z', '-X'] }, shape: { dir: '-X', conf: 'mid' } }).dir, null);
eq(mergeMate({ part: top, board: B, family: { orient: 'side' }, geom: { dir: null, scores: { '-Y': 3, '+Z': 0 } } }).dir, '-Y');
eq(mergeMate({ part: top, board: B, family: { orient: 'side' }, shape: { dir: '+X', conf: 'mid' } }).dir, '+X');
eq(mergeMate({ part: top, board: B, geom: { dir: '+Z', conf: 'low' }, shape: { dir: '-Y', conf: 'mid' } }).dir, '-Y');
eq(applyUserMate(m, '-Z', top, B), m); eq(applyUserMate(m, '+Z', bottomPart, B), m);
eq(applyUserMate(m, '+X', top, B), { ...m, dir: '+X', source: 'user', conf: 'high' });
eq(mateLabel({ dir: '-X', source: 'name', conf: 'high' }), '−X · ad'); eq(mateLabel({ dir: '+Z', source: 'geom', conf: 'low' }), 'üst · tahmin');
eq(mateLabel({ dir: null }), 'belirsiz');
```

- [ ] **Step 2:** `powershell -NoProfile -ExecutionPolicy Bypass -File tools/testpage.ps1 -Page test/mating.html`.
  Beklenen: `mating.js` olmadığı için IKRA-TEST-ERROR (modül yüklenmedi).
- [ ] **Step 3:** `mating.js` ve `mating.json`'u yukarıdaki kurallarla yaz.
- [ ] **Step 4:** Aynı komutla çalıştır. Beklenen: `failed: 0`.

### Task 2: Geometriyle yön, doğru yön tablosu ve doğruluk ölçümü

**Files:**
- Modify: `web/js/mating.js`.
- Create: `web/test/mating-truth.json`.
- Modify: `web/test/mating.html`; 2. bölüm (yapay ağlar), 3. bölüm (örnek kartlar), 4. bölüm (yerel, isteğe bağlı).

**Interfaces — Produces:**
- `depthMap(analysis, part, board, face, opts) → { face, nu, nv, h, depth: Float32Array, ext }`: boş hücrenin
  değeri `Infinity`.
- `mapEvidence(map) → { pockets: [{ area, step }], islands: [{ area, step }], score }`
- `geomMate(analysis, part, board) → { dir, conf, scores, two, evidence, why }`
- `needsMate(part, families) → boolean`: rol, tanımlayıcı ya da `part.edges.length > 0`.
- `mateFor(analysis, part, { families = null, blind = false }) → Mate`: önbellek WeakMap(analysis) → Map. Anahtarı
  `partId` ve `blind`; aile tablosu kimliği de önbellek anahtarına girer.
- `classifyBoard(analysis, opts) → Map(partId → Mate)`: `needsMate` parçaları için. `blind`: ad ve aile kapalı, rol
  yok. Ad gizli kipte sınıflandırılan küme tam kipteki kümeyle aynıdır.

**Algoritma (başlangıç değerleri (V); Step 6'da tüm kartlarda birlikte seçilir):**
- **Gövdeler:** parçanın kart yüzündeki ağları alınır (üst yüzde kutu üstü > kart üstü + 0,01). Tümü kart
  yüzünün öbür yanında kalan üçgenler atlanır. Kutu bu ağlardan çizilir; z alt sınırı kart yüzüdür.
- **Yüzler:** ±X, ±Y ve üst yüzde `+Z`, alt yüzde `-Z`.
- **Hücre:** h = sınırla(en kısa yüz kenarı / 24; 0,08; 0,3) mm. Hücre sayısı 40 000'i aşarsa h büyütülür.
- **Derinlik haritası:** z-tampon taraması yapılır. Her üçgen yüz düzlemine izdüşürülür. İçine düşen hücre
  merkezlerinde (barisentrik denetim) yüze uzaklık hesaplanır ve en küçüğü tutulur.
- **Düzeyler:**
  - Sonlu derinlikler sıralanır ve aralarında ≥ 0,25 mm boşluk olan düzeylere ayrılır.
  - Komşu iki düzey arasındaki her eşik t için iki tür bileşen aranır (4-komşuluk, ızgara kenarına değmeyen):
    - **cep:** `depth > t` (boş hücre dahil);
    - **ada:** `depth < t`.
  - Kabul: alan ≥ 0,15 mm² ve basamak ≥ 0,3 mm. Bir hücre her türde en çok bir kez sayılır.
  - Yüz başına en çok 12 eşik denenir: en büyük düzey boşlukları.
- **Puan:** yüz puanı = cep alanları + ada alanları (mm²).
- **Karar:**
  - En iyi yüz puanı < 0,5 ise kanıt yoktur.
  - İkinci ≥ 0,5 × en iyi ise `two: [en iyi, ikinci]`, yön `null`.
  - Değilse oran ≥ 4 → `high`, ≥ 2 → `mid`, aksi `low`.
- **Ölçme:** süre `performance.now()` ile ölçülür. Önbellek soğuk olsun diye her ölçümde yeni analiz nesnesi kullanılır.

**Doğru yön tablosu:**
- Biçim: `{ version: 1, aciklama, boards: { <id>: { <parça adı>: { dir, kaynak } } } }`. Yönler `analyzeOriented`
  çerçevesindedir.
- Kapsam: dokuz örnekte `needsMate`'in seçtiği her parça (konnektör, yuva, düğme, kenardaki parça).
- Kaynak: üretici çizimi ya da veri sayfası, KLC adı ya da V2.15 çizimimiz (V).
- Tablo sınıflandırıcı çalıştırılmadan yazılır; sonuca göre düzeltilmez.
- Yerel tablo `yerel-testler/mating-truth.local.json`'dadır ve git dışında kalır.

- [ ] **Step 1: Failing tests, yapay ağlar** (2. bölüm). Kutulardan kurulu parçalar `boxMesh`'lerin birleşimidir.
  - **USB benzeri:** 9 × 7,5 × 3,3 kabuk, `-X` yüzünde 8 × 2,4 × 6 cep. Beklenen yön `-X`, güven `high`.
  - **Dişi soket:** 25,4 × 2,54 × 8,5 gövde, üstte 10 adet 1 × 1 × 2 cep. Beklenen `+Z`, `high`.
  - **Erkek başlık:** 12,7 × 2,54 × 2,5 taban ve üstünde 5 adet 0,64 × 0,64 × 6 pin. Beklenen: `+Z`; `±X`/`±Y`
    puanı 0.
  - **Düz kutu:** kanıt yok, `dir: null`, `conf: null`.
  - **Klemens:** `-Y` yüzünde 3 kablo ağzı, üstte 3 vida kuyusu. Beklenen: `two` dolu, `dir: null`.
  - **Tek yanlı basamak:** bir uzun kenarında boydan boya yükselen 1 mm çubuk olan kutu. `+Z` puanı 0.
  - **Dik FFC:** üstte bir uzun kenarda çubuk, ortada 0,5 × 16 × 1,5 yarık. Beklenen `+Z`.
  - **Alt yüz:** alt yüzde ağzı `+X`'te olan parça `+X` alır; `-Z` için kanıt olsa da `+Z` hiç denenmez.
- [ ] **Step 2: Failing tests, örnek kartlar** (3. bölüm). Okuma `samples.html` gibidir: `step-worker` ve
  `analyzeOriented`. Her kart tam ve "ad gizli" kipte sınıflandırılır. Kart başına sayılar: doğru, tahmin-doğru,
  belirsiz, yanlış, tahmin-yanlış. Denetimler:
  - tam ve ad gizli kipte yüksek ya da orta güvenli yanlış yok;
  - doğru yön tablosundaki her parça `needsMate`;
  - BBB `P4`, `P6`, `P10` ne tam ne ad gizli kipte `-Z`;
  - Jetson'da `classifyBoard` süresi ≤ 300 ms.
- [ ] **Step 3: Doğru yön tablosunu yaz:** `mating-truth.json`'u yukarıdaki kurallarla doldur.
- [ ] **Step 4: Çalıştır** ve beklenen hataları gör:
  `tools/testpage.ps1 -Page test/mating.html`. Beklenen KALDI satırları: `geomMate` yok, örnek kart sayıları yok.
- [ ] **Step 5: Yaz:** `depthMap`, `mapEvidence`, `geomMate`, `needsMate`, `mateFor`, `classifyBoard`.
- [ ] **Step 6: Eşikleri birlikte seç.** 3. bölümü ve yerel kartları birlikte koş:
  `-Page "test/mating.html?local=1&files=<a>,<b>"`. Dosya adları yalnız komut satırında verilir.
  - Kart başına istisna yoktur.
  - Ölçüt sağlanamazsa geometrinin güveni `low` ile sınırlanır (§8.3 yedeği). Testler yine geçmelidir.
  - Son eşikler ve doğruluk tablosu Task 10'da spec'in Doğrulama bölümüne yazılır.
- [ ] **Step 7:** Önce `local` olmadan, sonra `local=1` ile çalıştır. Beklenen: ikisinde de `failed: 0`.

### Task 3: Yan duvar portlarında takma yönü

**Files:**
- Modify `web/js/design.js`:
  - içe aktarımlar;
  - port bloğu (yaklaşık 685–1128);
  - kurallar (PORT-RECESS'in yanı, yaklaşık 3196).
- Modify `web/js/dfm/catalog.js`: PORT-MATE-DIR ve PORT-MATE-GUESS; `S`'ye yeni kaynaklar: klcF36, jstXh, ipexMate,
  refDes, rpi4Case, prnPi, spyridi.
- Modify `web/test/catalog.html`: yeni bölüm "V2.18 takma yönü"; `opts()` içinde `mating` (rules/mating.json).

**Interfaces:**
- **Consumes:** `mateFor`, `applyUserMate`, `needsMate`, `mateLabel` (Task 1 ve 2).
- **Produces:**
  - `computeDesign` seçenekleri: `mating` (ham `mating.json`), `mateOverrides: Map(partId → yön)`.
  - Sonuçta `mates: [{ partId, name, dir, role, family, source, conf, why, alt, conflict }]`.
  - `ports[i].mate` ve `ports[i].mateMismatch`.
  - `portCandidates[i] = { partId, name, side, gap, face, mate }`:
    - kart (PCB) parçası hariç her parça;
    - `side` duvar yüksekliğinde değilse `null`;
    - `face` = takma yönü, belirsizse en yakın duvar.
  - Düzeltme anahtarları:
    - `portFace` değeri `"pid|kenar|yüz"`: kenar açıklığını kapatır, yüzü açar;
    - `faceAccess` değeri `"pid|yüz|durum"`.

**Kurallar:**
- **Kapalı kip (karar):** `options.mating` yoksa yön sistemi kapalıdır; `mates` boştur, portlar bugünkü gibidir.
  Bu kip testlerde karşılaştırma tabanıdır ve tablo yüklenemezse güvenli yedektir.
- **Yön aranan parçalar (§8.1):** `needsMate` parçaları, yan duvar adayları (`detected`) ve kullanıcının seçtiği
  parçalar (`add`, `mateOverrides`). Diğer parçalarda `mate` `null`'dır. `mates` çıktısı bu kümeyi listeler.
- **Yan duvar portu kalır:** yön `null`, yön o kenar, `crossing`, `enclosedPort`, ya da o anahtarda kullanıcı seçimi
  var (`add`, `enabled: true`, IP'de `usage` ≠ none). Kalmayan port listeden düşer.
  - `pulledIn` bu kural için yakın sayılır (karar).
  - Kullanıcı seçimiyle kalan uyumsuz porta `mateMismatch: true` yazılır.
- **IP:** takma yönü dışındaki kenarın kullanımı `none`'dır. Senaryo (`usageAll`) bu kenara uygulanmaz.
  Kullanıcının o anahtardaki seçimi (`usage`, `enabled`, `seal`, `add`) bunun dışındadır.
  - Böylece fiş bölgesi, `enclosedSides` ve köşe payı doluluğu da yönü izler.
- **PORT-MATE-DIR (warn):** her açık `mateMismatch` port için çıkar.
  - Metin: ad, yön ve "açıklık kablo çıkışı içinse İçeride fişli" önerisi.
  - Düzeltmeler, ±Z yönde: `portFace` ("Kapaktan aç" / "Tabandan aç"); üst yönde ve `connector` rolünde ayrıca
    `faceAccess` `plugged` ("İçeride fişli").
  - Düzeltme, yan yönde: `portFace` ile o duvara ("−X duvarına taşı").
- **PORT-MATE-GUESS (info, tek bulgu):** yan duvar ya da yüz listesinde olup güveni `low` olan ya da `conflict`
  taşıyan parçaları listeler. Düzeltme: `portEdit` ("Yönü doğrula").

- [ ] **Step 1: Failing tests** (`catalog.html`). Yapay analiz `boxMesh`'lerle kurulur; FDM PETG, IP'siz.
  1. **Başlık:** `PinHeader_2x05` +Y duvara 0,3 mm. Beklenen: `|+Y` portu yok; `mates` içinde `+Z`, kaynak `family`.
  2. **Düğme:** `Button_Tact_6x6` −X duvara yakın. Beklenen: `|-X` portu yok. Bugün açık olduğu, `mating: null`
     koşusuyla gösterilir.
  3. **USB-C:** `USB_C_Receptacle` −X'te taşan, −Y'ye yakın. Beklenen: `|-X` açık, `|-Y` yok, yön `-X`.
  4. **Belirsiz:** yalnız `Conn_Custom_8P` (ailesiz; duvar boyunca 8, derinlik 5, yükseklik 5 mm, biçim oranı 1)
     +X'e yakın. `ports` JSON'u `mating: null` koşusuyla birebir aynı.
  5. **Eski proje:** `portOverrides` `{ '<başlık>|+Y': { enabled: true } }`. Beklenen:
     - port açık, `mateMismatch`;
     - PORT-MATE-DIR uyarı;
     - düzeltmeler `portFace` = `"<pid>|+Y|+Z"` ve `faceAccess` = `"<pid>|+Z|plugged"`.
  6. **Kullanıcı yönü:** `mateOverrides` başlık → `+Y` ise `|+Y` portu listelenir. Üst yüzdeki parçaya `-Z` verilirse
     yön `+Z` kalır.
  7. **IP65 senaryosu** (`usageAll: 'access'`): 3'teki USB'de `|-Y` kullanımı `none` ya da port yok; `|-X` `access`.
  8. **Anında DFM:** `INSTANT_KEYS` `portFace`, `faceAccess`, `faceStyle`, `mateDir` içermez.
  9. **Katalog:** iki kural kaynaklı; kaynak kodundaki kural kimliklerinin hepsi katalogda.
- [ ] **Step 2:** `tools/testpage.ps1 -Page test/catalog.html`. `opts()` artık `mating`'i de geçirir, yani eski testler
  de uygulamadaki gibi yön sistemi açık koşar. Beklenen: yeni testler KALDI, eskiler geçer.
  - Eski bir test kalırsa fark Task 9'daki üç izinli sınıftan birine yazılır. Beklenti yorumla birlikte güncellenir.
  - İzinli sınıflara uymayan fark kodda düzeltilir.
- [ ] **Step 3:** Kuralları uygula.
  - Yön analiz başına önbellekten okunur. Kullanıcı seçimi her çağrıda `applyUserMate` ile eklenir.
  - `portUsage` sarmalayıcısı IP kuralını uygular.
- [ ] **Step 4:** Aynı komut. Beklenen: `failed: 0`.

### Task 4: Kapak ve taban açıklıkları

**Files:**
- Modify `web/js/ipport.js`, `web/rules/plugs.json` (sürüm 3).
- Modify `web/js/design.js`:
  - yan duvar portlarından sonra `facePorts`;
  - dil bloğunda bölme;
  - kapak delikleri ve borulardan sonra kapak çakışması;
  - panelden sonra taban çakışması;
  - planPanel, planEdgeHold ve planSnap bağlamları;
  - kurallar ve çıktı.
- Modify `web/js/panel.js`, `web/js/dfm/catalog.js` (PORT-LID-OPEN, PORT-LID-REACH, PORT-LID-WEB, PORT-LID-PRESS;
  kaynaklar pololuHousing, rpiCamCable, mil1472, yapp), `web/test/catalog.html`.

**Interfaces — Produces:**
- `ipport.js`:
  - `FACE_USAGES = ['none', 'service', 'open']`;
  - `faceEnvelope(familyId, secL, secS, plugs, ov) → { id, w, h, len, allow, v, source } | null`. `w` uzun kenara
    paraleldir; `allow` kablo payıdır (tel 5, şerit 10 × `t`). Kullanıcının `plugW`, `plugH` ve `plugLen` değerleri
    önceliklidir. Aile `connectorFamily` ile bulunursa mevcut satır kullanılır.
- `plugs.json` sürüm 3, yeni satırlar:
  - `dupont`: `pitch` 2,54, `len` 14 (V), `cable` `wire` [POLOLU-HOUSING].
  - `idc`: `pitch` 2,54, `pad` 1,5 (V), `len` 9,5 (V), `cable` `ribbon`, `t` 1,0 (V).
  - `ffc`: `w` 16,0 [RPI-CAM-CABLE], `t` 0,3 (V), `len` 0, `cable` `ribbon` [FLIR-BEND].
  - `wtb`: `pad` 1,0 (V), `len` 10 (V), `cable` `wire`.
  - Dupont ve IDC'de kesit: w = max(1, round(L / 2,54)) · 2,54, h = max(1, round(S / 2,54)) · 2,54 (+ `pad`).
- `design.js` çıktısı:
  - `facePorts[]` öğesi:
    `{ key: 'pid|±Z', partId, name, face, part: 'lid'|'base', mate, role, access: 'closed'|'plugged'|'open', usage, style: 'window'|'edge', autoEdge, edgeSide, sec, env, rect, r, group, cut, blocked, top, stickOut, pressDepth, covered }`
  - `geometry.faceCuts: [{ part, min: [x, y], max: [x, y], r, keys, edge }]`.
- Ayar: `portOverrides` anahtarı `'pid|+Z'` ya da `'pid|-Z'`. Değer:
  `{ access, style, pad, plugW, plugH, plugLen, usage, add }`.
- Düzeltme anahtarı: `faceStyle`, değeri `"pid|yüz|edge"`.
- `planPanel` bağlamı: `lidOpenings: [{ min, max, name }]`.

**Kurallar:**
- **Kim listelenir:** yönü ±Z olup rolü ya da geometri kanıtı olan parçalar. Ayrıca kullanıcının `add` ya da
  `mateOverrides` ile ±Z'ye aldığı parça.
  - Varsayılan `access: 'closed'`.
  - `plugged` yalnız `+Z` yüzde ve `connector` rolünde sunulur.
- **Ölçü:**
  - Önce parçanın kart yüzündeki XY kutusu ile `faceEnvelope` zarfının eksen başına büyüğü alınır. Zarf kutu
    ortasındadır, uzun kenarı kutunun uzun kenarına paraleldir.
  - Sonra her yana `cutout_clearance_xy` + `pad` eklenir.
  - `r` = min(cutR, kısa kenar / 2 − 0,05). cutR CNC'de kapakta `cncCutoutR(toolL)`, tabanda `cncCutoutR(toolD)`;
    diğer süreçlerde 0,5.
- **Birleşme:** aynı plakada aralarındaki uzaklık `minBridge`'den küçük olan açıklıklar birleşir. Birleşen
  açıklığın sınırı grubun dış kutusudur; `r` grubun en küçüğüdür.
- **Kenar eti:**
  - IP'siz: eti kapak dış kenarına göre ölçülür. Et `minBridge`'den küçükse ve stil kullanıcıdan gelmiyorsa açıklık
    o kenara açılır (`autoEdge`, `edge`); kesim dış kenarın 1 mm ötesine uzar.
  - "Kenara açık": en yakın kenara uzar.
  - IP'de (karar): et kavite iç düzlemine göre ölçülür; kenara açma yoktur.
  - Kullanıcının seçtiği stil ince et bırakırsa PORT-LID-WEB uyarı verir.
- **Kaçamayan özellikler:** açıklık + `minBridge` bunlarla XY'de kesişirse PORT-LID-WEB hata verir; açıklık
  açılmaz, `blocked` = `{ by, kind }`.
  - Kapakta: `lidHoles` ve yastıkları, `lidTubes`, köşe ve kenar boss'ları, çentik dolgu dilleri.
  - Tabanda: standoff, `mount.floorHoles`, DIN klipsi ve ayak.
  - §8.6'daki "kapak boruları ve kapaktaki panel parçaları (panel.js)" ışık boruları olarak okunur. Vida boruları
    (`lidTubes`) montaj deliğine bağlı olduğu için kaçamaz (karar).
- **Kaçabilen özellikler:**
  - Kapak dili: açıklık ± `LIP_COMPONENT_GAP` aralığında bölünür; `LIP_MIN_LENGTH`'ten kısa parça kalkar.
  - Geçme kolu: `planSnap` `hard` listesi.
  - Kenar baskısı: `lidItems`.
  - Kapaktaki panel elemanı ve ışık borusu: `lidOpenings`.
  - Taban açıklıkları `planEdgeHold` alt engellerine girer.
- **Örtülme:** parçanın üstünde başka bir parça varsa `covered` o parçanın adıdır; PORT-LID-OPEN metnine yazılır.
- **Kurallar:**
  - PORT-LID-OPEN (info, tek bulgu): açılanlar; birleşen ve kenara açılan açıklıklar.
  - PORT-LID-REACH (warn): açık `connector` için `stickOut` = parça üstü + `len` − `zTop`; `grip_min`'den küçükse.
  - PORT-LID-PRESS (info): açık `button` için `zTop` − parça üstü > 1 mm ise.
  - Enjeksiyonda bu açıklıklar INJ-SIDE-ACTION'a girmez.

- [ ] **Step 1: Failing tests** (`catalog.html`). `cx` = kuralın `cutout_clearance_xy` değeri.
  1. **Başlık ölçüsü:** açık `PinHeader_2x05` (12,7 × 5,08). `rect` kesit + 2·cx, `r` 0,5. FDM'de
     `faceCuts.length === 1`.
  2. **Zarf:** açık `USB_A_Vertical` (13,1 × 5,7). `rect` 16 × 8,5 + 2·cx (usb-a satırı).
  3. **Birleşme:** 1,52 mm arayla iki `PinSocket_1x10` tek kesimde birleşir, `keys` iki anahtarı içerir.
  4. **Kenar eti:** biri et < `minBridge`, biri et ≥ `minBridge` olan iki yerleşim. Değerler tasarımın kendi
     `cav`, `wall` ve `minBridge` değerlerinden hesaplanır. Beklenen: birinde `edge: '+Y'`, öbüründe `null`.
  5. **Kaçamayan çakışma:** `lidMode: 'corner'`, köşe vidasının üstüne düşen soket. Beklenen: PORT-LID-WEB hata,
     o anahtar için kesim yok, `blocked.kind` `'screw'`; aynı karttaki ikinci açıklık kesilir.
  6. **Dil bölme:** +Y duvarı yanındaki açık soket. +Y dil parçaları `[rect.min[0] − 0,3; rect.max[0] + 0,3]`
     aralığına girmez.
  7. **Geçme ve baskı:** `lidMode: 'snap'`'te hiçbir kol XY'de açıklığa değmez. `edgeHold: 'on'`'da hiçbir baskı dili
     açıklığa değmez.
  8. **Kurallar:** açık başlıkta PORT-LID-REACH uyarı; `measured` = `stickOut`. Açık `Button_Tact_6x6`'da
     PORT-LID-PRESS bilgi. PORT-LID-OPEN tek bulgu.
  9. **CNC (al6061):** `r` = `cncCutoutR(<kapak takım çapı>)`. Enjeksiyonda kesim var, INJ-SIDE-ACTION bulgusu yok.
  10. **Taban:** alt yüzdeki `PinHeader_1x08` `-Z` listesinde. Açınca `part: 'base'` kesim çıkar. Standoff üstüne
      gelirse PORT-LID-WEB hata.
- [ ] **Step 2:** Çalıştır. Beklenen: yeni testler KALDI.
- [ ] **Step 3:** Uygula. Hesaplama yerleri:
  - ölçü, birleşme ve kenar eti yan duvar portlarından sonra, dil planından önce;
  - kapak çakışması `lidHoles`, `lidTubes` ve boss'lardan sonra, `planPanel`'den önce;
  - taban çakışması `planPanel`'den sonra, `planEdgeHold`'dan önce.
- [ ] **Step 4:** Çalıştır. Beklenen: `failed: 0`.

### Task 5: İçeride fişli (üst fiş bölgesi) ve IP

**Files:** Modify `web/js/design.js` (`cavTop` hesabından önce `lidZones`; IP kuralları), `web/js/dfm/catalog.js`
(PORT-LID-ZONE; IP-PORT-SEAL `why` metnine damla notu; kaynak flirBend), `web/test/catalog.html`.

**Interfaces — Produces:**
- `lidZones: [{ key, partId, name, need, len, allow }]`.
- `cavTop` = max(`b.top + above + p.topClearance`, en büyük `need`), 0,1'e yukarı yuvarlanır (`ceil01`).

**Kurallar:**
- `need` = parça üstü + `env.len` + `env.allow`. Bölgeyi açanlar: IP'siz `access: 'plugged'`, IP'de
  `usage: 'service'`.
- PORT-LID-ZONE (info): `measured` `need`, `unit` mm.
- **IP:**
  - Kullanım `ov.usage` `FACE_USAGES` içindeyse odur, değilse `none`. `usageAll` yüz portlarına uygulanmaz.
  - `open` kesim açar ve IP-PORT-SEAL hatası verir. Metne "kapak ya da taban açıklığından düşey damla (IPX1)
    doğrudan kartın üstüne düşer" eklenir.
  - `service` fiş bölgesini açar.

- [ ] **Step 1: Failing tests:**
  1. IP'siz `plugged` başlık: `cavTop === ceil01(üst + 14 + 5)`, PORT-LID-ZONE bilgi.
  2. IP65 varsayılan: `faceCuts` yok, `lidZones` yok. `cavTop`, `mating: null` koşusuyla aynı.
  3. IP65 `open`: kesim var, IP-PORT-SEAL hata, metninde "damla".
  4. IP65 `service`: bölge var, kesim yok.
- [ ] **Step 2:** Çalıştır. Beklenen: KALDI.
- [ ] **Step 3:** Uygula.
- [ ] **Step 4:** Çalıştır. Beklenen: `failed: 0`.

### Task 6: CAD kesimi

**Files:** Modify `web/js/cad-worker.js`. Dört yerde aynı yardımcı kullanılır: `legacyLid`, `buildLidTreated` kesim
grubu, eski taban kesimleri (yaklaşık 351) ve işlemli taban kesimleri (yaklaşık 1597).

**Interfaces:**
- **Consumes:** `g.faceCuts` (Task 4).
- **Produces:** `faceCutShape(c, z0, z1)`: `drawRoundedRectangle(L, W, r).sketchOnPlane('XY', [cx, cy, z0]).extrude(z1 − z0)`;
  r < 0,01 ise köşesiz dikdörtgen.
- **Kesim aralığı:**
  - Kapakta z = `cavTop − 0,5` … `zTop + 0,5`; özellik adı "kapak açıklığı".
  - Tabanda z = `z0 − 0,5` … `floorTop + 0,5`; özellik adı "taban açıklığı".
- Açıklık yüzünde çıkma açısı yoktur; kapak delikleri gibi düz kesilir (karar §8.10).

- [ ] **Step 1:** Scratchpad'e UNO için `cfg` dosyası yaz. Beş üst konnektör `'pid|+Z': { access: 'open' }` olur: dört
  soket ve ICSP başlığı (parça kimlikleri 3–7, UNO sırasıyla).
- [ ] **Step 2:** Uygulamadan önce koş:
  `tools/selftest.ps1 -Sample arduino-uno-r3 -Build 1 -CfgFile <cfg>`. Beklenen: `built` ama kapak bütün
  (`report.facePorts` yok).
- [ ] **Step 3:** Uygula.
- [ ] **Step 4:** Üç süreçte (fdm/petg, cnc/al6061, injection/abs) koş. Beklenen:
  - `why: "built"`;
  - GEO-BUILD hatası yok;
  - `report.facePorts` içinde `cut: true` sayısı 5; düğme kapalı kalır;
  - D8–SCL ile D0–D7 her süreçte tek kesimde birleşir: aradaki et 1,52 − 2·cx, `minBridge`'den küçük;
  - Power ile A0–A5 arasındaki et 2,54 − 2·cx'tir; birleşip birleşmediği o sürecin `minBridge`'iyle karşılaştırılır;
  - `report.faceCuts` sayısı bu kurala göre hesaplanan sayıya eşittir.

### Task 7: Arayüz

**Files:** Modify `web/js/design-ui.js`, `web/css/style.css`.

**Interfaces:**
- **Consumes:** `facePorts`, `mates`, `lidZones`, `portCandidates[].face/mate`, düzeltme anahtarları (Task 3–5);
  `mateLabel`, `dirLabel` (Task 1).
- **Produces:**
  - `state.mateOverrides: Map`, `state.mating`.
  - `exportState().mateOverrides` (giriş dizisi).
  - `reportSection()` içinde `facePorts`, `faceCuts`, `mates`, `lidZones`.

- [ ] **Step 1: Durum.**
  - `state.mating` `plugIndex` gibi yüklenir.
  - `designOptions` `mating` ve `mateOverrides`'ı geçirir.
  - `exportState` ve `applySettings` saklar ve geri yükler; alan yoksa boş Map.
  - Sıfırlama temizler.
- [ ] **Step 2: Düzeltmeler.** `applyFix`'te `portFace`, `faceAccess`, `faceStyle` ve `mateDir` (`"pid|yön"`; boş
  yön seçimi siler). Geçmiş satırı etiketleri:
  - "<ad>: kapaktan açıldı";
  - "<ad>: içeride fişli";
  - "<ad>: kenara açık";
  - "<ad>: takma yönü <etiket>".
- [ ] **Step 3: `renderPorts` öbekleri.**
  - "Yan duvarlar" bugünkü satırlardır; her satırda yön etiketi bulunur (`pill mate`; `low` ise `guess`).
  - "Kapak" ve gerekirse "Taban" `<details>` ile çizilir; başlıkta sayı bulunur ("Kapak · 6, 2 açık"). Öbek, içinde
    açık ya da içeride fişli satır yoksa kapalı başlar.
  - Kapak satırı, IP'siz: Kapalı / İçeride fişli / Kapaktan aç (yalnız connector) ya da Kapalı / Kapaktan aç. Açıkken
    stil Pencere / Kenara açık ve ölçü görünür.
  - Taban satırı: Kapalı / Tabandan aç; açıkken stil ve ölçü kapaktaki gibi.
  - Kapak satırı, IP'de: `FACE_USAGES` seçimi; etiketler "Kullanılmıyor", "Servis (kapak açılarak)", "Açık (IP yok)".
- [ ] **Step 4: Ayarla düzenleyicisi.** Her iki satır türünde "Takma yönü" seçimi var: Bulunan / Üst / Alt / −X / +X /
  −Y / +Y. Montaj yüzüne düşen seçenek devre dışıdır. Bugünkü pay ve fiş alanları kapak satırında da çalışır.
- [ ] **Step 5: "Açıklık ekle".**
  - "Yüz" seçimi: Takma yönüne göre / Kapak / −X / +X / −Y / +Y / Taban.
  - Duvar yüzü bugünkü `add` yolunu kullanır. Kapak ve taban yüzünde `{ add: true, access: 'open' }` yazılır.
  - Aday listesinde bütün kart parçaları vardır.
- [ ] **Step 6: Özet ve stil.** Özet "x / y açık · Kapak açıklığı N" olur; N kesim sayısıdır. CSS: `.port-group`,
  `.pill.mate`, `.pill.mate.guess` (karşıtlık AA).
- [ ] **Step 7: Önizlemede doğrula.**
  - UNO: Kapak öbeğinde 5 soket/başlık ve düğme var. Açılınca özet ve 3B kesim görünür.
  - Pi 4: CSI ve DSI kapak listesinde, yan satırda değil.
  - Jetson: öbek kapalı ve sayılı.
  - Klavye: `details` özetine sekmeyle gelinir. Seçimlerin etiketi okunur; odak yeniden çizimde korunur.
  - Eski proje: `CSI|-Y` açık bir `.ikra` / dışa aktarım yüklenince satır yerinde kalır ve PORT-MATE-DIR görünür.

### Task 8: Teknik resim

**Files:** Modify `web/js/drawing.js` (kapak paftası delik tablosu; gövde paftasında taban açıklığı varsa aynı
biçim), `web/test/catalog.html` (mevcut `sheetsOf` yolu).

- [ ] **Step 1: Failing test:** açık kapak portlu tasarımın kapak paftası SVG'si `A1` balonunu ve
  `"<W>×<H>"` ölçüsünü içerir.
- [ ] **Step 2:** Çalıştır. Beklenen: KALDI.
- [ ] **Step 3:** Uygula. Satır biçimi: `A<i>`, merkez X ve Y (datum'a göre), `W×H` (+ `R<r>`), tip pencere ya da
  kenara açık, not parça adları. Balon ve merkez işareti diğer satırlar gibidir.
- [ ] **Step 4:** Çalıştır. Beklenen: `failed: 0`.

### Task 9: Doğrulama

- [ ] **Step 1: Test sayfaları.** `mating.html`, `catalog.html`, `samples.html`, `viewcube.html`, `brand.html`.
  Beklenen: hepsinde `failed: 0`.
- [ ] **Step 2: Taban karşılaştırması.** `run-cells.ps1 -Tag new` ve `diff-cells.ps1 base new`. Her fark üç izinli
  sınıftan birine yazılır (§10.3):
  - yakın üstten takılanın kapak listesine geçmesi;
  - üstten basılan düğmenin yan penceresinin kalkması;
  - yandan takılanın öbür yakın duvarındaki açıklığın kalkması.

  Açıklanamayan fark düzeltilir.
- [ ] **Step 3: IP korpusu.** `tools/corpus.ps1 -Parallel 4` arka planda koşar. `git diff docs/KORPUS.md` geometri
  sütunlarında fark göstermemeli; fark varsa Step 2'deki gibi sınıflanır.
- [ ] **Step 4: Kesim kurulumları** (`-Build 1`, üç süreç). Açılanlar:
  - UNO: Task 6'daki beş açıklık;
  - Pi 4: GPIO, PoE, CSI, DSI;
  - Jetson: J41, J44, J40, J15, J48;
  - Nucleo: CN7 ve CN10 morpho.

  Beklenen: `built`; PORT-LID-WEB hatası çıkarsa nedeni yazılır.
- [ ] **Step 5: Yerel kartlar.** `mating.html?local=1&files=…` koşulur; yalnız sayılar not edilir. Yüksek ya da orta
  güvenli yanlış olmamalı.
- [ ] **Step 6: Ekran görüntüleri.** Önizlemede iki görüntü alınır: başlık açıklıklı UNO kapağı; CSI/DSI yarıklı ve
  GPIO açıklıklı Pi kapağı.

### Task 10: Belgeler ve sürüm

- [ ] **Step 1: Sürüm.** `APP_VERSION = '0.39.0 (V2.18)'`; `index.html` `style.css?v=0.39.0` (CRLF korunur).
  Ardından `brand.html` koşulur.
- [ ] **Step 2: README.** Durum, sürüm tablosu, dosya listesi (`mating.js`, `rules/mating.json`, `test/mating.html`,
  `test/mating-truth.json`) ve test sayıları gerçek koşudan yazılır.
- [ ] **Step 3: Kaynak ve algoritma belgeleri.**
  - `docs/KAYNAKLAR.md`: §12'deki yeni kaynaklar, "Kullanım / Durum" satırlarıyla.
  - `docs/TASARIM-ALGORITMASI.md`: "Takma yönü ve kapak açıklığı" bölümü.
- [ ] **Step 4: Doğrulama bölümü.** Spec'e eklenir. İçerik:
  - son eşikler ve doğruluk tablosu (örnek kart başına; yerel kartlar yalnız sayı);
  - süre;
  - fark listesi;
  - kurulum sonuçları;
  - ekran görüntüsü notları.
- [ ] **Step 5: Son kontrol ve yayın teklifi.** Bütün test sayfaları ve tarama komutları bir kez daha koşulur.
  Kullanıcıya yayın teklif edilir; bu bir commit değildir.
