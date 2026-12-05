# Kaydırarak takma yolu (PORT-INSERT-SLIDE, V2.10) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Duvar düzlemini geçen konnektörlü kartın kaydırarak takma yolunu hesaplamak ve doğrulamak. Yol açıksa
PORT-INSERT uyarısı yerine bilgi verilir ve montaj notu düşer. Karşı duvar yetmiyorsa "Kaydırma payı aç" düzeltmesi
önerilir. Örnek kart IP65'te uyarı kalmaz.

**Architecture:**
- `web/js/insertpath.js` (yeni) saf geometri içerir: yuvarlak köşeli kavitede kutu yolu, engeller ve sınırlarla boş yol,
  montaj notu metni.
- `design.js` bunları PORT-INSERT bölümünde kullanır. Ayrıca `options.insertRoom` ile kaviteyi kenar başına uzatır.
- Anlık DFM (`instant.js`) ve arayüz (`design-ui.js`) yeni `insertRoom` düzeltmesini taşır.

**Tech Stack:** Derleme adımı olmayan ES modülleri. Testler `web/test/catalog.html` içinde, `tools/testpage.ps1` ile
görünmez Edge'de koşar.

**Spec:** `docs/superpowers/specs/2026-12-05-port-insert-slide-design.md`

## Global Constraints

- Gereken kayma `need = max(protrude) + p.pcbClearance` (PETG'de 0,5). Boş yol `free`. Yol `free ≥ need − 1e-6` ise
  açıktır.
- Engeller:
  - kavite duvarı ve iç köşe yayı (`rIn`);
  - `cornerBosses` (tabandan `z1`'e);
  - `standoffs` (tabandan `b.bottom`'a);
  - `edge.pads`.
- Sayılmayanlar: kapak, kapak boruları, dudak, presler, panel parçaları, rakorlar, havalandırma tıpası ve port
  kapakları.
- Yeni kural PORT-INSERT-SLIDE (bilgi). Katalog 145 kural.
- Sürüm `0.31.0 (V2.10)`.
- Arayüz metni Türkçe. Ondalık ayırıcı virgül: `design.js` içinde `f()`, `insertpath.js` içinde `fmtMm()`.
- **Kullanıcı süreci:**
  - Görev başına commit yok. Tek sürüm commit'i, kullanıcı "Evet, yayınla" deyince `main` üzerinde yapılır.
  - Alt ajan çalıştırılmaz. Son inceleme öz-incelemedir.
  - Commit öncesinde STEP, kişisel bilgi ve yerel yol taramaları yapılır.
- **Satır sonları:**
  - CRLF dosyalar: `design.js`, `dfm/catalog.js`, `test/catalog.html`, `drawing.js`, `main.js`, `README.md`,
    `docs/*.md`. Edit'ten sonra `perl "<SP>/crlf.pl" <dosya>` çalıştırılır.
  - LF dosyalar: `insertpath.js` (yeni), `instant.js`, `design-ui.js`, bu plan ve spec.
- **Test komutu:** `powershell -NoProfile -ExecutionPolicy Bypass -File tools/testpage.ps1`. Beklenen çıktı:
  `Test: N, basarisiz: 0, kural: 145` (başlangıç: 552 / 0 / 144).

## Review Focus

1. **Yan duvarı geçen, açıklığı çentik olan parça (IP'siz):** kart kayarken o parça çentiğin yan kenarına çarpar.
   Yol, açıklık kenar payıyla sınırlanmalıdır (`by.kind === 'opening'`). Test: Görev 2, D5.
2. **Kenar destekli kart:** `edge.pads` kart altı parçalar için engel sayılmalıdır. Test: Görev 1, S8 (`kind: 'pad'`).
   `design.js` bağlantısı incelemede kontrol edilir.
3. **Aynı duvarda iki geçen konnektör:** `need` en büyük geçmeden hesaplanır, iki portta da aynı sonuç görünür.
   Test: Görev 2, D4.
4. **Kart köşesi iç köşe yayına yakın:** yolu yay keser. Önerilen uzatma uygulanınca yol tam açılır. Testler: Görev 1,
   T2 ve T3; Görev 2, D2.
5. **Yolda olmayan engeller yok sayılmalı:** arkada kalan, dik eksende örtüşmeyen ya da tepesi hareket eden kutunun
   altında kalan engeller (ör. kart plakasının altındaki standoff). Testler: Görev 1, S3–S5.

---

### Task 1: `insertpath.js` — boş yol geometrisi ve montaj notu

**Files:**
- Create: `web/js/insertpath.js` (LF)
- Test: `web/test/catalog.html`. Import satırı eklenir. Testler V2.9 IP port bloğunun kapanışından hemen önce, `//
  ---------- V2.10 Kaydırarak takma ----------` başlığıyla yazılır (bloğun `}` satırı şu an 2600'de).

**Interfaces:**
- Produces:
  - `OPPOSITE_SIDE`: dondurulmuş nesne, `{'-X':'+X','+X':'-X','-Y':'+Y','+Y':'-Y'}`.
  - `fmtMm(v) → string`: en çok 2 ondalık, sondaki sıfırlar atılır, virgül.
  - `cavityTravel(box2, cav, rIn, axis, dir) → number` (≥ 0). `box2` için `{min, max}`, `[0]` ve `[1]` kullanılır.
  - `slideFree({ moving, obstacles = [], limits = [], cav, rIn, axis, dir }) → { free, by }`. Parametreler:
    - `moving`: `[{ name, min:[x,y,z], max:[x,y,z], through? }]`;
    - `obstacles`: `[{ name, kind, min, max }]`;
    - `limits`: `[{ name, kind, free }]`;
    - `by` = `{ name, kind, part }`. Kavitede `kind` `'wall'`, `name` `''` ve `part` hareket edenin adıdır.
  - `insertNote(ports) → string | null`.

**Algoritma kararları:**
- `cavityTravel`:
  1. `perp = 1 − axis`. Kutunun `perp` aralığı `[cav.min[perp], cav.max[perp]]`'e kırpılır.
  2. Ön kenar: `front = dir > 0 ? max[axis] : min[axis]`. Düz duvar yolu:
     `dir > 0 ? cav.max[axis] − front : front − cav.min[axis]`.
  3. İki `perp` ucunun (`q`) her biri köşe bölgesindeyse yay sınırı uygulanır:
     - `q < cav.min[perp] + rIn` ise `cp = cav.min[perp] + rIn`; `q > cav.max[perp] − rIn` ise `cp = cav.max[perp] − rIn`.
     - `d = |q − cp|`, `ca = dir > 0 ? cav.max[axis] − rIn : cav.min[axis] + rIn`.
     - `reach = d ≥ rIn ? 0 : √(rIn² − d²)`, `allowed = ca + dir·reach`.
     - Yol `dir > 0 ? allowed − front : front − allowed`.
  4. Sonuç en küçük değerin `max(0, ·)`'ıdır.
- `slideFree` (`EPS = 1e-6`). Her hareket eden `m` için:
  - `m.through` değilse kavite yolu hesaplanır.
  - Bir engel `o` şu üç koşulla sayılır:
    1. `o.max[2] > m.min[2] + EPS`;
    2. dik eksende örtüşme (`o.min[perp] < m.max[perp] − EPS` ve `o.max[perp] > m.min[perp] + EPS`);
    3. önde olma: `gap = dir > 0 ? o.min[axis] − m.max[axis] : m.min[axis] − o.max[axis]`.
  - `gap < −EPS` iken eksende örtüşüyorsa yol 0'dır, tamamen arkadaysa engel atlanır.
  - Ardından `limits`'in `free` değerleri katılır.
  - En küçük değer kazanır. Eşitlikte ilk bulunan kalır: önce hareket edenlerin sırasıyla duvar, sonra engeller, en son
    sınırlar.
- `insertNote`: `insert?.ok && insert.mode === 'slide'` olan portları alır. Hiç yoksa `null` döner. Metin:
  `Takma sırası: kart ${side} yönüne en az ${fmtMm(need)} mm kaydırılmış olarak indirilir, sonra ${pt.side} yönüne itilerek ${adlar} pencereye oturtulur; vidalar bundan sonra takılır.`
  Birden çok adda `pencerelerine` yazılır ve adlar `, ` ile birleştirilir.

- [ ] **Step 1: Failing testleri yaz.** Hepsi `check('v210: …', koşul, ayrıntı)` biçiminde.
  - **fmtMm:** `0.563 → '0,56'`, `1 → '1'`, `0.3 → '0,3'`.
  - **T1 (düz duvar):** `{min:[10,10],max:[20,20]}`, kavite `[0,0]–[30,30]`, `rIn 3`, eksen 0 ve +1 → `10`; eksen 1 ve
    +1 → `10`.
  - **T2 (yay):** `{min:[20,20],max:[28,28]}`, `rIn 5`, eksen 0 ve +1 → `1` (merkez 25, `d 3`, `25 + 4 − 28`).
  - **T3 (ayna):** `{min:[2,2],max:[10,10]}`, `rIn 5`, eksen 0 ve −1 → `1`.
  - **T4 (dik eksende kırpma):** `{min:[10,−2],max:[20,5]}`, `rIn 5`, eksen 0 ve +1 → `5`.
  - **slideFree.** Ortak kavite `[−1,−1]–[22,11]`, `rIn 0`, eksen 0 ve +1. Plaka
    `{name:'PCB', min:[0,0,0], max:[20,10,1.6]}`:
    - **S1:** yalnız plaka → `free 2`, `by.kind 'wall'`.
    - **S2:** kart altı parça `{min:[15,2,−3],max:[17,4,0]}` ve standoff
      `{name:'standoff',kind:'standoff',min:[17.3,2.5,−4],max:[18.3,3.5,0]}` → `free 0.3`, `by.kind 'standoff'`.
    - **S3:** aynı standoff, yalnız plaka (standoff tepesi 0, plaka tabanı 0) → `free 2`.
    - **S4:** parçanın arkasındaki engel `{min:[10,2,−4],max:[11,4,0]}` → yok sayılır.
    - **S5:** dik eksende örtüşmeyen engel `y 5–6` → yok sayılır.
    - **S6:** `limits [{name:'USB',kind:'opening',free:0.45}]` → `free 0.45`, `by.name 'USB'`.
    - **S7:** `through:true` olan ve `x 20–23` ile kavitenin dışına uzanan parça yok sayılır (`free 2`). Bayrak
      yoksa → `0`.
    - **S8:** kart altı parçanın önünde `kind 'pad'` engeli 0,2 mm'de → `by.kind 'pad'`, `free 0.2`.
  - **insertNote.**
    - **N1:** `[{name:'USB_C_Receptacle', side:'-X', insert:{mode:'slide', ok:true, side:'+X', need:0.563, free:1.137}}]`
      → tam metin, `0,56` ile.
    - **N2:** insert yok ya da `ok:false` → `null`.
    - **N3:** aynı yönde iki port → `A, B pencerelerine`.
- [ ] **Step 2: Testi koş, başarısız olduğunu gör.** Beklenen: modül bulunamadığı için sayfa yüklenmez ya da
  `basarisiz > 0`.
- [ ] **Step 3: `web/js/insertpath.js`'i yaz.** Yukarıdaki imzalarla. Dosya başına modülün görevini anlatan kısa bir
  Türkçe açıklama konur.
- [ ] **Step 4: Testi koş.** Beklenen: `basarisiz: 0`. Kural sayısı 144 kalır.

### Task 2: `design.js` — kaydırma doğrulaması, kavite uzatma, mesajlar, rapor, katalog, montaj notu

**Files:**
- Modify:
  - `web/js/design.js`:
    - kavite uzatma: köşe vidası bloğundan hemen sonra, `const cavL` satırından önce (~679);
    - `portGrow` (~752);
    - PORT-INSERT bölümü (~2598–2645);
    - rapor `cavity` (~3065).
  - `web/js/dfm/catalog.js`: `S` haritasına `hammondSlide`, PORT-INSERT açıklaması güncellenir, `PORT-INSERT-SLIDE`
    eklenir.
  - `web/js/drawing.js`: `assemblySheet` notları (~850) ve import.
- Test: `web/test/catalog.html`.
  - Güncellenen testler: v272 I1 (~1722) ve v29 L9 (~2566).
  - Yeni testler D1–D5 ve uzatma testi, V2.10 başlığının altında.

**Interfaces:**
- Consumes: Görev 1'deki `slideFree`, `OPPOSITE_SIDE` ve `insertNote`.
- Produces:
  - `options.insertRoom: { [side]: mm }`. Kavite o kenarda uzar; değer 0,1'e yuvarlanır.
  - Rapor `cavity.insertRoom`: uygulanan uzatmalar.
  - Geçen pencere portunda
    `pt.insert = { mode: 'slide', side: slideSide, need, free, by, ok, room }`.
  - Düzeltme `{ key: 'insertRoom', value: '${slideSide}|${toplam}', label: 'Kaydırma payı aç' }`.
    `toplam = ceil01(room + need − free)`.

**Kararlar:**
- **Ne zaman:** yalnızca `insertSides.length === 1`. İki duvar hatası ve `insertNotch` bilgisi değişmez.
- **Kayma ekseni ve yönü:**
  - `side = insertSides[0]`, `axis = win.axis`, `dir = −win.dir`, `slideSide = OPPOSITE_SIDE[side]`.
  - `need = max(protrude, geçen pencerelerin hepsi) + p.pcbClearance`.
- **Hareket edenler:**
  - Plaka: `{name:'PCB', min:[b.box.min[0], b.box.min[1], b.bottom], max:[b.box.max[0], b.box.max[1], b.top]}`.
  - `analysis.parts` (kart dışı, kutusu olan). `slideSide` duvarında açıklığı çentik olan geçen parçalar
    `through: true` alır.
- **Engeller:**
  - `cornerBosses` → silindirin sınır kutusu, `kind 'boss'`, ad `köşe boss'u`;
  - `standoffs` → `z0`'dan `b.bottom`'a, `kind 'standoff'`, ad `standoff`;
  - `edge.pads` → `kind 'pad'`, ad `kenar desteği`.
- **Sınırlar:** `openPorts` içinde `pt.crossing && pt.along === axis` olanlar. `free = dir > 0 ? pt.a1 − pt.sec.a1 :
  pt.sec.a0 − pt.a0`, `kind 'opening'`, ad `pt.name`.
- **Bağlayan engelin metni (`byText`):**
  - `wall` → `${slideSide} duvarı`;
  - `opening` → `${by.name} açıklığının kenarı`;
  - diğerleri → `by.name`.
- **Metinler** (meta `{ measured: num(free), limit: num(need), op: '>=', unit: 'mm' }`):
  - Açık yol, `info` ve kural `PORT-INSERT-SLIDE`:
    `${pt.name} ${pt.side} duvarını ${f(pt.protrude)} mm geçiyor: kart ${slideSide} yönüne en az ${f(need)} mm kaydırılmış olarak indirilir, sonra ${pt.side} yönüne itilerek konnektör pencereye oturtulur; yol ${f(free)} mm açık.`
    Uzatma uygulandıysa sonuna ` Kaydırma payı için ${slideSide} duvarı ${f(room)} mm uzatıldı.` eklenir.
  - Kapalı yol, `warn` ve kural `PORT-INSERT`:
    `${pt.name} ${pt.side} duvarını ${f(pt.protrude)} mm geçiyor ama açıklığı kapalı pencere: kart yukarıdan dik indirilemez. Kaydırarak takmak için ${slideSide} yönünde ${f(need)} mm yol gerekiyor, ${byText} ${f(free)} mm sonra yolu kesiyor.`
    Sonuna konan cümle ve önerilen düzeltme:
    - IP'de, yolu `wall` ya da `boss` kesiyorsa:
      ` ${slideSide} duvarı ${f(need − free)} mm uzatılırsa kart kaydırılarak takılır.` Düzeltme `insertRoom`.
    - IP'de, başka engel kesiyorsa: bugünkü `sealWhy`. Düzeltme bugünkü `enclFix`.
    - IP dışında: ` Çentik açıklıkta kart dik iner.` Düzeltme "Çentik yap".
- **Katalog:**
  - `S.hammondSlide = { title: 'Hammond 1455 extruded aluminum enclosures (PCB slides into internal slots; end panels)', url: 'https://www.hammfg.com/1455' }`.
  - `'PORT-INSERT-SLIDE': R('Kaydırarak takma yolu', 'port', ALL, 'info', 'Duvar düzlemini geçen konnektörlü kart, karşı duvara kaydırılmış olarak indirilip konnektör ekseni boyunca pencereye itilir. Gereken kayma geçme + PCB–duvar boşluğudur; yol kavite duvarı ve iç köşe yayı, köşe boss\'ları, standoff, kenar destekleri ve yan duvar açıklıklarına karşı sınanır.', [S.mitDfa, S.pcbway, S.hammondSlide], 'medium', 32)`.
  - PORT-INSERT açıklamasının sonuna şu cümle eklenir: "Tek duvarda kaydırarak takma yolu hesaplanır; yol kapalıysa
    uyarı verilir."

- [ ] **Step 1: Failing testleri yaz.** Hepsi V2.9 bloğunun yardımcılarıyla: `anOf`, `usbX`, `run`, `portOf`, `fdOf`,
  `ovOf`, `near`. Ortak tanımlar:
  - `usb12 = { name:'USB_C_Receptacle', box: usbX(-1.2), edges:[{side:'-X',kind:'overhang',value:1.2}] }`;
  - `ant = partsDef[3]` (Module_PCB_Antenna; +X'te 8 mm taşar, kendiliğinden içeri alınır).
  - **D1, yol açık (IP65):** `run(anOf([usb12, ant]), {sealing: ip65})`. Beklenen:
    - `portOf(L).insert` için `ok`, `side '+X'`, `need ≈ protrude + 0.5`, `free ≥ need`;
    - `fdOf(L,'PORT-INSERT-SLIDE')[0].level === 'info'`, metinde `/kaydırılmış olarak indirilir/`;
    - `fdOf(L,'PORT-INSERT').length === 0`;
    - `recess ≈ 4 − protrude` (1e-6).
  - **D2, yolu köşe yayı kesiyor (IP65):** `run(anOf([usb12]), {sealing: ip65})`. Beklenen:
    - PORT-INSERT `warn`, `fix.key 'insertRoom'`, `fix.value` `/^\+X\|\d+(\.\d)?$/` ile eşleşir;
    - `by.kind 'wall'`, `measured < limit`.
    - Düzeltme uygulanır: `run(…, {sealing: ip65, insertRoom: {'+X': Number(değer)}})`. Beklenen:
      - PORT-INSERT-SLIDE `info`, metinde `/uzatıldı/`;
      - PORT-INSERT yok;
      - `cavity.L` farkı = değer (1e-6), `cavity.insertRoom['+X']` = değer.
  - **D3, yolu standoff kesiyor (IP65):** D2'nin raporundan `standoffs.find(s => s.x > 70 && s.y < 10)` alınır. Ona
    0,2 mm kala kart altı parça eklenir:
    `{name:'Bottom_Block', box:{min:[st.x−st.od/2−2.2, st.y−1, −1.5], max:[st.x−st.od/2−0.2, st.y+1, 0]}}`.
    Beklenen: `warn`, `insert.by.kind 'standoff'`, `free ≈ 0.2`, düzeltme `portEnclose` (değer 3, "İçeri al").
  - **D4, aynı duvarda iki port (IP65):** `usb12` ve `usbX(-1.5)` (y 5–13,94; ad `USB_C_Receptacle_2`, overhang 1,5)
    ile `ant`. Beklenen: iki portun `insert.need` değeri eşit ve `max(protrude) + 0.5`. İkisinde de PORT-INSERT-SLIDE
    `info`.
  - **D5, yan duvar açıklığı (IP'siz, `pcbClearance` 1,5 kilitli).** Parçalar:
    - `SMA_Edge_Mount_2` (−X, `x −6…6`, `y 21,8–28,2`), kullanıcı `style: 'window'` seçmiş;
    - `USB_C_Side` (`x 30–38,94`, `y −3…4,35`, −Y'de 3 mm taşar, kendiliğinden çentik);
    - `ant`.
    Beklenen: SMA'da `warn`, `by.kind 'opening'`, `by.name 'USB_C_Side'`, düzeltme "Çentik yap"
    (`${smaKey}|notch`).
  - **Güncellenen v272 I1:** metin denetimi `/eğik/` yerine `/Kaydırarak takmak için/`. Ayrıca
    `measured < limit` aranır.
  - **Güncellenen v29 L9** (`pcbClearance` 1,5; `usbX(-2.5)`): düzeltme `insertRoom` olur, değeri `+X|` ile başlar.
    Check adı buna göre değişir. L10 değişmez.
  - **Katalog:** `RULES['PORT-INSERT-SLIDE']?.level === 'info'` ve `ids.length === 145`.
- [ ] **Step 2: Testi koş, başarısız olduğunu gör.** Beklenen: D1–D5, I1, L9 ve katalog testleri başarısız.
- [ ] **Step 3: `design.js`'i uygula.**
  - Kararlardaki uzatma, `portGrow`, PORT-INSERT ve `cavity.insertRoom` değişiklikleri.
  - `insertSides.length === 1` iken PORT-INSERT döngüsünden önce `slide` sonucu bir kez hesaplanır ve o kenardaki her
    pencere portuna `pt.insert` olarak yazılır.
  - Sonra `perl crlf.pl web/js/design.js`.
- [ ] **Step 4: `catalog.js` ve `drawing.js`'i uygula.**
  - `catalog.js`: kararlardaki girişler.
  - `drawing.js`: `assemblySheet`'te `n` dizisine `explodeNote`'tan hemen sonra `insertNote(d.ports || [])` eklenir
    (null değilse). Import `./insertpath.js`'ten.
  - İki dosyada da `crlf.pl` çalıştırılır.
- [ ] **Step 5: Testi koş.** Beklenen: `basarisiz: 0`, `kural: 145`.

### Task 3: Anlık DFM ve arayüz — `insertRoom` düzeltmesi

**Files:**
- Modify: `web/js/dfm/instant.js`:
  - `INSTANT_KEYS`;
  - temel karar kümesi (`room: {}`), `cloneSpec`, `specKey`;
  - `instantOptions` (`insertRoom: { ...(o.insertRoom || {}), ...(s.room || {}) }`);
  - bedel (`C.other` × kenar sayısı);
  - hamle anahtarı `room:${side}`, `applyMove` ve uygulandı denetimi.
- Modify: `web/js/design-ui.js`:
  - `state.insertRoom = {}` (~243);
  - tasarım seçeneği (~804);
  - düzeltme uygula (~1260): yanlış kenar ya da sayı `false` döner;
  - Anlık'tan duruma aktarım (~1392): `{ ...state.insertRoom, ...(s.room || {}) }`;
  - etiket (~1461): `${side} duvarı kaydırma payı için ${fx(mm)} mm uzatıldı`;
  - yeni kartta sıfırlama (~4068);
  - proje kaydet ve aç (~4168, ~4221). Açarken nesne değilse `{}` alınır.
- Test: `web/test/catalog.html` (V2.10 başlığı).

**Interfaces:**
- Consumes: Görev 2'deki düzeltme biçimi `'+X|0.3'` ve `options.insertRoom`.
- Produces: karar kümesinde `room: { [side]: mm }`. Kenar `-X`, `+X`, `-Y` ya da `+Y` olmalı; `mm > 0`, 0,1'e
  yuvarlanır. Aksi hâlde `applyMove` → `null`.

- [ ] **Step 1: Failing testleri yaz.**
  - `INSTANT_KEYS.includes('insertRoom')`.
  - `applyMove(ctx, base, {key:'insertRoom', value:'+X|0.3'}).room['+X'] === 0.3`.
  - Değer `'Z|1'` ya da `'+X|0'` → `null`.
  - `specKey` iki farklı `room` için farklıdır.
  - `instantOptions(ctx, {…base, room:{'+X':0.3}}).insertRoom['+X'] === 0.3`. `ctx.options.insertRoom` ile birleşir.
  - `instantCost` bir `room` girdisi için 1 artar.
  - D2 senaryosunda `runInstant(ctx)`: kararlarda `insertRoom` hamlesi var, `r.remaining` içinde PORT-INSERT yok,
    `r.after.warns < r.before.warns`. Bağlam, `ctxOf`'un aynısı olarak blokta yerel tanımlanır: `rules: petg`,
    `options: opts({ sealing: ip65 })`.
- [ ] **Step 2: Testi koş, başarısız olduğunu gör.**
- [ ] **Step 3: `instant.js` ve `design-ui.js`'i uygula** (LF dosyalar, `crlf.pl` gerekmez).
- [ ] **Step 4: Testi koş.** Beklenen: `basarisiz: 0`, `kural: 145`.

### Task 4: Belgeler, sürüm, örnek kart ve tarayıcı doğrulaması

**Files:**
- Modify (hepsi CRLF):
  - `docs/TASARIM-ALGORITMASI.md`:
    - ~123 takma yolu paragrafı;
    - ~344 düzeltme tablosu (`insertRoom`);
    - ~558 §9.2 örnek sonuç;
    - ~665 §11 IP portları satırı: eğik sokma modellenmez; panel parçası karttan sonra (V);
    - V2.9'un üstüne V2.10 sürüm maddesi.
  - `docs/KAYNAKLAR.md`:
    - yeni anahtarlar, "Durum" alanıyla: N9 NEMA IEC 60529 kapsamı, N10 BEAMA, M38 count-fidget #4,
      M39 crimpdeq-case PR #7, M40 GCT USB4725, M41 Assmann, M42 Bulgin PX0845, M43 anakart takma kılavuzları,
      M44 Hammond 1455/1457, M45 TE DEUTSCH, A32 Wikipedia DFA;
    - Katalog anahtarları tablosunun Muhafaza satırına `M44 hammondSlide`;
    - sürüm geçmişi.
  - `README.md`: durum başlığı, ~136 PORT-INSERT tanımı, sürüm tablosu.
  - `web/js/main.js`: `APP_VERSION = '0.31.0 (V2.10)'`.
- Doğrulama: `tools/selftest.ps1` ve tarayıcı önizlemesi.

- [ ] **Step 1: Örnek kartı IP65'te koş.**
  `tools/selftest.ps1 -Sample ornek-kart -Build 1 -Instant 1 -CfgFile "<SP>\cfg-ip65.json" -OutFile "<SP>\st-v210.json"`.
  Perl ile doğrulanır. Beklenen:
  - Anlık sonrası hata 0, uyarı 0;
  - USB_C_Receptacle için `insert.ok`, `need ≈ 0.563`, `free ≥ need`;
  - `recess ≈ 3.937`;
  - `cavity.L` V2.9 ile aynı (68,27), çünkü uzatma gerekmez.
  Gerçek değerler §9.2'ye yazılır.
- [ ] **Step 2: Belgeleri ve sürümü güncelle**, sonra `crlf.pl`.
- [ ] **Step 3: Tarayıcıda doğrula.** Önizlemede örnek kart IP65 ve Anında tasarım. Beklenen:
  - Kontrol'de uyarı yok, PORT-INSERT-SLIDE bilgisi var;
  - Teknik resim montaj paftasının NOTLAR bölümünde "Takma sırası" satırı;
  - konsolda hata yok;
  - sürüm etiketi `0.31.0 (V2.10)`.
- [ ] **Step 4: Tüm testleri koş.** Beklenen: `basarisiz: 0`, `kural: 145`.
- [ ] **Step 5: Öz-inceleme ve yayın onayı.** Değişikliklerin tamamı Review Focus satırlarıyla okunur. Commit
  yapılmaz; kullanıcıya yayın sorulur.
