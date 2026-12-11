# Teknik Resim: ISO Paftası, Birinci Açı Yerleşimi, Dışarıda Balonlar (V2.21) — Uygulama Planı

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Teknik resim paftaları A3 yatay ISO paftasına geçer. Görünüşler birinci açıya göre hizalı dizilir. Balonlar
görünüşlerin dışında durur ve hiçbir şeye binmez. Bunu dokuz örnek kartta otomatik bir çakışma denetimi kanıtlar.

**Architecture:** `drawing.js` paftaları iki yeni saf modülle kurar. SVG yazımı, pafta ve antet `drawing.js`'te kalır.

- `web/js/drawing-layout.js`: birinci açı dizilişi, hiza, ok yöntemi, ölçek seçimi.
- `web/js/drawing-label.js`: balon yuvaları, en kısa toplam uzunluklu eşleme (Macar algoritması), öncü ucu.
- `web/js/drawing-audit.js`: çakışma denetimi; yalnız testler kullanır. `drawing.js` her öğeye rol etiketi koyar,
  denetim bu etiketleri okur.
- `web/test/drawing.html`: 18 gerçek durumu (9 kart × 2 yapılandırma) uygulamanın kendisinde çalıştırır ve denetler.

**Tech Stack:** düz ES modülleri; PowerShell ve görünmez Edge test aracı (`tools/testpage.ps1`); önizleme sunucusu
`ikra-test` (`.claude/launch.json`, port 8081).

**Spec:** `docs/superpowers/specs/2026-12-11-teknik-resim-iso-yerlesim-design.md` (onaylandı 2026-12-11). § işaretleri bu
belgenin bölümleridir.

**Yürütme:** satır içi (executing-plans), alt ajan yok, ara commit yok. İş sonunda tek sürüm commit'i vardır; o da
kullanıcı "Evet, yayınla" derse.

## Global Constraints

- **Sürüm:** V2.21, `APP_VERSION = '0.42.0 (V2.21)'`. `web/index.html` içindeki `css/style.css?v=0.42.0` aynı anda
  değişir; `test/brand.html` bunu denetler.
- **Commit:** kullanıcı "Evet, yayınla" derse main'e tek sürüm commit'i; push yalnız "Evet, gönder" ile.
  - E-posta GitHub noreply adresidir.
  - Mesaj Türkçe; sonda `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.
  - Yollar tek tek sahnelenir.
- **Commit öncesi taramalar:** yalnız komut satırında yapılır; desenler dosyaya yazılmaz. Git Bash'te
  `LC_ALL=en_US.UTF-8` kullanılır. Dört tarama: STEP dosyası (yalnız `web/samples/*.step`), kişisel bilgi (bilinen yanlış
  eşleşme `P3449_CARRIER_BOARD_PCB`), eklenen satırlarda ad, yerel yol.
- **Ortam:** Node ve Python yok.
- **Satır sonları:** `drawing.js`, `design-ui.js`, `main.js`, `index.html`, `style.css`, `catalog.html`, README, TASARIM
  ve KAYNAKLAR CRLF'dir. Bunlar yalnız Edit ile değişir, `sed -i` kullanılmaz; her düzenlemeden sonra CR ve LF sayısı eşit
  olmalıdır. Yeni dosyalar LF'dir.
- **Çalışma biçimi:** alt ajan ya da iş akışı yok.
- **Gizlilik:** `yerel-testler/` kartları önizlemede açılmaz ve hiçbir yere yazılmaz.
- **Pafta (A3, spec §1–§2):**
  - kâğıt 420 × 297; çerçeve x 20–410, y 10–287, çizgi 0,7;
  - ortalama işaretleri x 210 ve y 148,5'te, 0,7, kâğıt kenarından çerçevenin 10 mm içine;
  - ızgara: ortalama işaretlerinden başlayan 50 mm'lik alanlar, 8 × 6. Rakamlar 1–8 üstte ve altta soldan sağa, harfler
    A–F solda ve sağda yukarıdan aşağıya; yazı h 3,5, çizgi 0,35;
  - ölçek çubuğu çerçeve içinde sol altta, x 26–126, y 276–284: 0–100 mm, 10 mm aralıklı, yazılar h 1,8;
  - antet x 230–410, y 251–287 (180 × 36); açıklama satırı antetin üstünde, y 247–251, 410'da biter;
  - pafta öğeleri `<g data-role="frame">` içindedir.
- **Bölgeler:**
  - görünüş bölgesi `REGION = { x0: 26, y0: 16, x1: 286, y1: 274, notch: { x0: 226, y0: 243 } }`. Çentik, x ≥ 226 ve
    y ≥ 243 olan yasak köşedir;
  - sağ sütun `COL = { x: 292, y: 16, w: 113, yMax: 243 }`;
  - devam paftası: `CONT_HEAD_Y = 20`,
    `CONT_FRAMES = [{ x: 26, y: 24, w: 185, yMax: 274 }, { x: 220, y: 24, w: 185, yMax: 243 }]`.
- **Yazı (spec §3):** `text(x, y, str, h, opts)` boyu büyük harf yüksekliği h ile alır; `font-size = r3(fsOf(h))`,
  `fsOf(h) = h / 0.729`. Yazı genişliği işlevlerine (`textWidth`, `wrapToWidth`, `fitLine`) `fsOf(h)` verilir.
  - Boylar:
    - ölçü değeri h 2,5 (fs 3,429);
    - balon yazısı h 2,5 kalın;
    - görünüş başlığı h 3,5 kalın (fs 4,801);
    - tablo, not ve antet alan adı h 1,8 (fs 2,469);
    - antet değeri h 2,5;
    - parça başlığı ve tanıtım no h 5 kalın (fs 6,859).
  - `CELL = { h: 1.8, padL: 1, padR: 0.6, first: 4.9, lh: 3.1, base: 1.4 }`.
  - `NOTE_SIZES = [1.8]`: notlar h 1,8'in altına küçülmez; sığmayan not devam paftasına geçer.
  - `<text>` öğesinin öznitelik sırası değişmez: x, y, font-family, font-size, font-weight, text-anchor, [transform].
    catalog'daki `textsOf` düzenli ifadesi buna bağlıdır.
- **Çizgiler:** geniş 0,35, dar 0,18. Gizli çizgi hiçbir paftada çizilmez.
- **Balon (spec §7):**
  - çap `D = max(7, en geniş etiket + 1,6)`, paftada tek değer;
  - yuva aralığı `D + 1,5`; merkezler kutudan `5 + D/2` uzakta;
  - satırlar köşelerin ötesine 3 yuva uzar; gerekirse ikinci sıra açılır;
  - öncü ucu 0,6 mm malzeme tarafında, Ø 0,9 nokta;
  - düzeltme turu en çok 20.
- **Bantlar (kâğıt mm, karar):**
  - başlık 7,5; taşınan görünüşte iki satır olduğu için 11;
  - ölçü 12 (ölçü çizgisi kutudan 8 mm);
  - balon `5 + D + 1,5`, iki sırada `5 + 2D + 3`;
  - ok 9.
  - Görünüşler arası boşluk = karşılıklı bantlar + 4.
- **Ölçekler:** `SCALES = [2, 1, 0.5, 0.2, 0.1]` (ISO 5455).
- **Rapor:** DFM rapor sayfaları A4 yatay kalır. Bugünkü `titleBlock` ve A4 çerçevesi yalnız orada kullanılır.
- **Test komutları:** arka planda çalıştırılır.
  - `powershell -NoProfile -ExecutionPolicy Bypass -File tools/testpage.ps1 -Page test/catalog.html -TimeoutSec 900 -OutFile <scratch>/catalog.json`
  - aynısı `-Page test/drawing.html` ile.
  - Sonuç JSON'unda `failed: 0` aranır.

## Review Focus

1. **Port kapaklı tasarım.** Port kapağı paftası A3'e geçince iç düzeni sıkışmamalı. Yazı yazıya binmemeli, her şey
   çerçevede kalmalı. → Task 8, `v221 balon 4`.
2. **Karışık PDF.** A3 resim sayfalarıyla A4 rapor sayfaları aynı PDF'te kendi boyutlarında çıkmalı. → Task 6,
   `v221 pafta 6`; Task 10, PDF denetimi.
3. **Türkçe ve uzun proje adı.** Tanıtım numarasında "i" harfi "İ" olmalı. Ad 24 karakterde kesilmeli, sonda "-"
   kalmamalı, noktalama düşmeli. → Task 6, `v221 pafta 4`.
4. **Zor balon durumları.** Aynı noktadaki iki öğe, dar kutuda çok öğe ve yuvaları kapatan engel durumunda işlev
   takılmamalı. Yerleşen balonlar binmemeli; yerleşemeyen balon raporlanmalı. → Task 4, `v221 etiket 4–6`.
5. **Hiçbir ölçeğe sığmayan büyük kutu.** Kullanıcının kendi büyük kartında çizim çökmemeli. Yerleşim boş dönmeli ve
   pafta en küçük ölçekle çizilmeli. → Task 5, `v221 yerleşim 7`; Task 7, `v221 görünüş 9`.

## Spec'e göre netleşen kararlar

Plan yazılırken kodla karşılaştırınca beş nokta netleşti. Spec onaylandığı haliyle kalır; bu kararlar uygulamayla
birlikte TASARIM §6.10'a yazılır.

1. **Ölçek çubuğu çerçeve içinde, sol altta.** Spec §1 onu alt kenar boşluğuna, ortalama işaretine simetrik koyuyordu.
   Orada ızgara rakamlarıyla çakışır: rakamlar x 35, 85, …, 385'te, 185 ve 235 çubuğun üstüne düşer.
2. **Eksen işareti gövdenin bütün görünüşlerinde, kapakta yalnız ÜST'te.** Spec §6 her görünüş diyordu.
   - Kapak tabloları yalnız X ve Y verir.
   - Kapak ÖN'ünde Z başlangıcı, yani gövde tabanı, parçanın dışında kalır.
   - ALT'ta başlangıç üst köşededir; X harfi görünüş başlığıyla çakışır.
3. **Eksen okları dış çizgi üstünde.** Oklar başlangıçtan artı yönlerde dış çizgi boyunca çizilir. Harfler ok ucunun
   yanında, dış çizginin 1 mm dışındadır. Bu, CAD delik tablolarındaki datum işaretinin biçimidir. Kenara paralel dış
   oklar L ve H ölçülerinin uzatma çizgilerini keserdi.
4. **2:1'de ok yöntemi denenmez.** Spec §8 her ölçekte dört düzeni deniyordu. 2:1'de yalnız tam birinci açı denenir; ok
   yöntemi 1:1 ve altındadır. Büyütmek için standart düzeni bozmak okunurluğu azaltır. Bugün hiçbir durum 2:1 olmadığından
   Hedef 7 (ölçek düşmez) etkilenmez.
5. **Rol adları.**
   - Spec'teki adlar kullanılır: `geo`, `title`, `dim`, `balloon`, `leader`, `axis`, `table`, `tb`.
   - Eklenenler: pafta öğeleri için `frame`, ok yöntemi için `viewarrow`, izdüşüm simgesi için `projection`.
   - Antet `<g class="title-block" data-role="tb">` olur. V2.20 testlerinin `tbSplit`'i `'<g class="title-block"'`
     önekini arar.

## Dosya yapısı

| Dosya | Sorumluluk |
|---|---|
| `web/js/drawing-label.js` (yeni) | Saf: yuvalar, Macar eşlemesi, öncü ucu, `placeLabels`, doğru parçası kesişimi |
| `web/js/drawing-layout.js` (yeni) | Saf: birinci açı dizilişi, hiza, ok yöntemi, ölçek seçimi |
| `web/js/drawing-audit.js` (yeni) | Çakışma denetimi (DOM); yalnız testlerde kullanılır |
| `web/js/drawing.js` | `pathBox`, `pathSamples`; A3 pafta, ISO anteti, rol etiketleri; gövde, kapak, montaj ve port kapağı paftaları; tolerans notları; PDF sayfa biçimi |
| `web/test/drawing.html` (yeni) | 18 gerçek durum; yakınlaştırma testi |
| `web/test/catalog.html` | `v221` birim ve sentetik pafta testleri; V2.20 testlerindeki A4 sabitleri |
| `web/js/design-ui.js`, `web/index.html`, `web/css/style.css` | Çizim penceresinde yakınlaştırma |
| `web/js/main.js` | `APP_VERSION` |
| README, TASARIM, KAYNAKLAR, spec | V2.21 belgeleri |

**Rol etiketleri.** `drawing.js` bunları üretir, denetim okur. Roller `<g>` sarmalayıcıyla verilir, `<text>` biçimi
değişmez.

- `<g data-role="geo" data-view="<key>" data-box="x0 y0 x1 y1" data-map="ox oy s u0 v0">` yalnız görünür geometriyi
  sarar.
  - `data-box`, eğriler dahil kâğıt kutusudur.
  - `data-map`, görünüş noktası (u, v)'yi kâğıda `(ox + s·(u − u0), oy + s·(v − v0))` ile çevirir.
- `<g data-role="title" data-view="<key>">`: görünüş başlığı.
- `<g data-role="dim" data-dim="L|W|H|T">`: ölçü (T: kapak kalınlığı).
- `<g data-role="balloon" data-label="H1" data-view="top">` içinde sırayla:
  - `<line data-role="leader">`;
  - uç noktası (`<circle r="0.45">`);
  - halka (`<circle>`, r = D/2);
  - yazı.
- `<g data-role="axis" data-view="<key>">`: koordinat başlangıcı, eksen okları ve harfleri.
- `<g data-role="viewarrow" data-letter="A">`: ok yöntemindeki ok ve harf.
- `<g data-role="table">`: sağ sütundaki tablolar ve notlar.
- `<g data-role="frame">`: çerçeve, ortalama işaretleri, ızgara, ölçek çubuğu.
- `<g data-role="projection">`: antetteki birinci açı simgesi.

Eski çizim testleri (v28, v29, V2.18) yazı ve desen sayar (`>A1<`, merkez çizgisi deseni `2 0.6 0.4 0.6`); bunlar
korunur.

---

### Task 1: Çakışma denetimi (`web/js/drawing-audit.js`)

**Files:**
- Create: `web/js/drawing-audit.js`.
- Test: `web/test/catalog.html`, yeni blok `// ---------- V2.21 teknik resim: denetim, kutu, etiket, yerleşim ----------`.
  Blok `// ---------- Sonuç ----------`'tan hemen önce yer alır, kendi `J`'sini tanımlar ve `drawing.js`, `textwidth.js`
  modüllerini dinamik içe aktarır.

**Interfaces — Produces:**
- `auditSheet(svg: string, { frame = { x0: 20, y0: 10, x1: 410, y1: 287 } } = {}) → { counts, issues: string[], metrics }`.
  - `counts` alanları, hepsi tam sayı: `balloonOnGeo`, `balloonInView`, `balloonOnText`, `balloonOnBalloon`,
    `leaderCross`, `leaderThrough`, `titleOnGeo`, `textOnText`, `outOfFrame`, `onTitleBlock`, `anchorOffGeo`, `alignment`,
    `missingRoles`.
  - `metrics = { balloons, leaderTotal, leaderMax }`.
- `textBox(t) → { x0, y0, x1, y1 }`.
  - `t`, catalog'daki `textsOf` biçimidir: `{ x, y, size, bold, anchor, rot, cx, cy, str }`.
  - Üstte 0,928 em, altta 0,236 em; −90° döndürme dahil (catalog'daki `boxOf` ile aynı).

**Tanımlar:**
- **Geometri.** `data-role="geo"` gruplarındaki yolların 0,35 mm aralıklı örnekleridir (`getTotalLength`,
  `getPointAtLength`). SVG ekran dışı bir kaba eklenerek ölçülür. Görünüş kutusu grubun `data-box`'ıdır.
- **Yazılar.** Bütün `<text>` öğeleridir. `data-role="frame"` içindekiler yalnız çerçeve denetiminden muaftır.
- **Sayılar:**
  - `balloonOnGeo`: halka merkezinin r + 0,15 yakınında geometri örneği var.
  - `balloonInView`: halka merkezi bir `data-box` içinde.
  - `balloonOnText`: halka bir yazı kutusuna değiyor (kendi yazısı hariç).
  - `balloonOnBalloon`: iki halka merkezi arası < D + 0,5.
  - `leaderCross`: iki öncü gerçekten kesişiyor (ortak uç sayılmaz).
  - `leaderThrough`: öncünün iki ucundan 0,3 mm içeride kalan kısmı şunlardan birini kesiyor: başka bir halka, bir ölçü
    çizgisi, bir yazı kutusu, kendi görünüşü dışında bir `data-box`.
  - `titleOnGeo`: görünüş başlığının ya da eksen harfinin kutusunda geometri örneği var.
  - `textOnText`: iki yazı kutusu 0,1 mm'den çok örtüşüyor.
  - `outOfFrame`: yazı ya da halka çerçeve dışında. `frame` grubundaki yazılar muaftır.
  - `onTitleBlock`: antet (`data-role="tb"`) dışındaki bir yazı ya da halka antet grubunun dikdörtgenine değiyor.
  - `anchorOffGeo`: öncü ucu kendi görünüşünün geometrisine 1,5 mm'den uzak.
  - `alignment`: `data-map`'ten bulunan iki hiza sabiti arasındaki fark 0,05 mm'yi aşıyor.
    - `ox − s·u0` ÖN ile ÜST arasında eşit olmalı; kapakta ALT, ÖN ve ÜST arasında.
    - `oy − s·v0`, ok yöntemine alınmamış yükseltiler arasında eşit olmalı. Ok yöntemindeki görünüşün başlığı tek harfle
      ("A", "B", "C") başlar ve hizaya katılmaz.
  - `missingRoles`: pafta `<path` içeriyor ama hiç `data-role="geo"` yok.

- [ ] **Step 1: Başarısız testleri yaz.**

```js
const au = await import('../js/drawing-audit.js').catch(() => ({}));
const A = (svg) => (typeof au.auditSheet === 'function' ? au.auditSheet(svg) : { counts: { missingRoles: -1 }, metrics: {} });
```

  - Fikstür yardımcısı `fx(extra = '')`: 420 × 297 SVG.
    - Tek görünüş `top`: `data-box="100 100 120 110"`, `data-map="100 100 1 0 -10"`.
    - Geometri: dış çizgi `M100 100H120V110H100Z` ve (115, 105) merkezli Ø 2 delik.
    - Balon H1: uç (116,6, 105), halka merkezi (131, 105), D 7, öncü uçtan halka kenarına.
    - `extra`, `</svg>`'den önce eklenir.
  - `v221 denetim 1`: `fx()`'te bütün sayılar 0, `metrics.balloons === 1`.
  - `v221 denetim 2`: her sayı alanı için `fx(<tek ihlal>)`. O alan 1, öteki alanlar 0 olmalı. Fikstür koordinatları
    yalnız o ihlali doğuracak biçimde seçilir. Test, alanları döngüyle denetler ve ayrıntıda kalanların sayılarını yazar.

    | Alan | Eklenen tek ihlal |
    |---|---|
    | `balloonOnGeo` | merkezi kutu dışında, halkası dış çizgiye değen balon |
    | `balloonInView` | merkezi kutu içinde, geometriden ve yazıdan uzak balon |
    | `balloonOnText` | halkası kutu dışındaki bir not yazısına değen balon |
    | `balloonOnBalloon` | merkezi H1'inkinden 5 mm uzak ikinci balon |
    | `leaderCross` | öncüleri birbirini kesen iki balon (kutu dışında) |
    | `leaderThrough` | öncüsü bir not yazısının kutusundan geçen balon |
    | `titleOnGeo` | dış çizgiye binen `data-role="title"` yazısı |
    | `textOnText` | birbirine binen iki not yazısı |
    | `outOfFrame` | x 415'te bir not yazısı |
    | `onTitleBlock` | boş bir antet dikdörtgeninin (`data-role="tb"`) içinde not yazısı |
    | `anchorOffGeo` | ucu geometriden 5 mm uzak balon |
    | `alignment` | ikinci görünüş `front`; `ox − s·u0` sabitleri 0,2 mm farklı |
    | `missingRoles` | yalnız `<path d="M10 10L50 10"/>` içeren rolsüz pafta |

  - `v221 denetim 3`: `fx()`'te `metrics.leaderTotal` ve `metrics.leaderMax` 10,9 ± 0,01. Bu, (116,6, 105)'ten halka
    kenarına (127,5, 105) olan uzunluktur.
- [ ] **Step 2: Çalıştır, kırmızı gör.** Catalog test komutunu çalıştır. Beklenen: üç `v221 denetim` testi kalır (modül
  yok).
- [ ] **Step 3: `auditSheet` ve `textBox`'ı yaz.**
- [ ] **Step 4: Çalıştır, yeşil gör.** Üç test geçer, öteki testler değişmez.

### Task 2: Gerçek kart test sayfası (`web/test/drawing.html`)

**Files:**
- Create: `web/test/drawing.html`. İskelet `catalog.html`'deki gibidir: `check()`, özet tablo, `IKRA-TEST-RESULT` ve
  `IKRA-TEST-DONE` satırları. Sonuç JSON'una `summary` dizisi eklenir.

**Interfaces — Consumes:** `auditSheet` (Task 1).

**Durumlar:**
- Kartlar: `arduino-uno-r3`, `beaglebone-black`, `esp32-devkitc`, `jetson-nano`, `nucleo-64`, `olimex-esp32-evb`,
  `ornek-kart`, `pico-w`, `raspberry-pi-4b`.
- Her kart iki yapılandırmayla çalışır:
  - varsayılan: `cfg` yok;
  - IP67 (Amaç'taki ölçümün yapılandırması), URL'ye `encodeURIComponent` ile konur:
    `{"process":"fdm","material":"petg","sealing":"IP67","mount":{"type":"ears","size":"M4","count":2,"axis":"auto","hole":"round"},"panelParts":[{"uid":"r1","type":"sma-bh-ip67","face":"+X"},{"uid":"g1","type":"gland","size":"M12","face":"+Y"}]}`.

**Akış (durum başına):**
1. Ekran dışında, 1280 × 900'lük bir iframe `../index.html?selftest=<id>&build=1&instant=1[&cfg=…]` adresini açar.
2. `#drawing-main` etkin olana ve geçit yazısı `/hazır|uygun değil|Son inceleme/` içerene kadar beklenir (en çok 40 s),
   sonra 2,5 s daha.
3. `#drawing-main` tıklanır. Açılan uyarı penceresinde "Yine de" düğmesi varsa o tıklanır.
4. `#sheet-tab-0` beklenir. Rapor dışındaki her sekme tıklanır, `#dd-body` SVG'si alınır.
5. Durumlar sırayla çalışır.

**Bugünkü ölçekler (alt sınır).** Gövde/Kapak; spec eki:

| Kart | Varsayılan | IP67 |
|---|---|---|
| arduino-uno-r3 | 1:1/1:2 | 1:2/1:2 |
| beaglebone-black | 1:1/1:2 | 1:2/1:5 |
| esp32-devkitc | 1:1/1:1 | 1:2/1:2 |
| jetson-nano | 1:2/1:2 | 1:2/1:2 |
| nucleo-64 | 1:2/1:2 | 1:2/1:2 |
| olimex-esp32-evb | 1:2/1:2 | 1:2/1:2 |
| ornek-kart | 1:1/1:1 | 1:2/1:2 |
| pico-w | 1:1/1:1 | 1:2/1:2 |
| raspberry-pi-4b | 1:1/1:2 | 1:2/1:2 |

- [ ] **Step 1: Sayfayı yaz.** Durum başına şu testler vardır:
  - `çizim <kart> <yapılandırma>: paftalar açıldı`: en az 3 çizim paftası.
  - Rapor dışındaki her pafta için `çizim <kart> <yapılandırma> <pafta>: çakışma yok`.
    - Bütün `counts` 0 olmalı.
    - Ayrıntıda sayılar ve ilk 5 `issues` yazılır.
  - `çizim <kart> <yapılandırma>: Gövde ve Kapak ölçeği bugünkünden küçük değil`.
    - Sekme adındaki "(1:2)" sayıya çevrilir.
    - Bu test kalırsa ayar yapılmaz, kullanıcıya sorulur (spec Doğrulama 3).
  - `summary` satırı (pafta başına):
    `{ board, cfg, sheet, scale, moved: [harfler], balloons, leaderTotal, leaderMax }`. `moved`,
    `data-role="viewarrow"` harflerinden okunur.
- [ ] **Step 2: Çalıştır, kırmızı gör.** drawing.html test komutunu çalıştır. Süre ≈ 3 dk. Beklenen:
  - "çakışma yok" testleri `missingRoles: 1` ile kalır;
  - "paftalar açıldı" ve ölçek testleri geçer.

### Task 3: Eğrileri kapsayan kutu ve yol örnekleri (`pathBox`, `pathSamples`)

**Files:**
- Modify: `web/js/drawing.js`. `segsBox` (≈ 65. satır) ve `prepView` (≈ 115. satır) değişir.
- Test: catalog'daki V2.21 bloğu.

**Interfaces — Produces:**
- `export function pathBox(d: string) → { x0, y0, x1, y1 }`.
  - M, L, H, V, C, S, Q, T, A ve Z komutlarını işler, büyük ve küçük harf; S ve T'de önceki denetim noktası yansıtılır.
  - Yay ve eğri tepeleri analitik bulunur ya da sık örneklenir; hata ≤ 0,05 mm.
- `export function pathSamples(d: string, step = 0.5) → [x, y][]`.
  - Her parça ardışık noktalar arası `step`'i aşmayacak sıklıkta örneklenir; parça uçları dahildir.
  - Task 8'deki öncü denetimi bunu kullanır.
- `prepView` kutuyu yalnız görünür yollardan hesaplar, eğriler dahil; gizli yollar okunmaz.

- [ ] **Step 1: Başarısız testleri yaz.**

```js
const box = (d) => (typeof dw.pathBox === 'function' ? dw.pathBox(d) : null);
const near = (b, e) => !!b && ['x0', 'y0', 'x1', 'y1'].every((k) => Math.abs(b[k] - e[k]) <= 0.05);
check('v221 kutu 1: pathBox yay tepesini katar (M0 0 A5 5 0 0 1 10 0 → y0 −5)', near(box('M0 0A5 5 0 0 1 10 0'), { x0: 0, y0: -5, x1: 10, y1: 0 }), J(box('M0 0A5 5 0 0 1 10 0')));
check('v221 kutu 2: pathBox kübik eğri tepesini katar (M0 0 C0 10 10 10 10 0 → y1 7,5)', near(box('M0 0C0 10 10 10 10 0'), { x0: 0, y0: 0, x1: 10, y1: 7.5 }), J(box('M0 0C0 10 10 10 10 0')));
check('v221 kutu 3: pathBox ikinci derece eğri (y1 5) ve doğrular (H, V, Z)',
  near(box('M0 0Q5 10 10 0'), { x0: 0, y0: 0, x1: 10, y1: 5 }) && near(box('M1 2L3 -4H7V9Z'), { x0: 1, y0: -4, x1: 7, y1: 9 }), '');
```

  - `v221 kutu 4`: `pathSamples`.
    - `'M0 0L10 0'`, adım 0,5: 21 nokta, ilki (0, 0), sonuncusu (10, 0).
    - `'M0 0A5 5 0 0 1 10 0'`: her nokta (5, 0)'a 5 ± 1e-6 uzakta; ardışık noktalar arası ≤ 0,5 + 1e-9; en küçük y
      −5 ± 0,05.
- [ ] **Step 2: Çalıştır, kırmızı gör.**
- [ ] **Step 3: `pathBox` ve `pathSamples`'ı yaz; `segsBox` ile `prepView` onları kullansın.**
- [ ] **Step 4: Çalıştır, yeşil gör.** V2.20 testleri de yeşil kalmalı.

### Task 4: Balon yerleştirme (`web/js/drawing-label.js`)

**Files:**
- Create: `web/js/drawing-label.js`.
- Test: catalog'daki V2.21 bloğu.

**Interfaces — Produces:**
- `Feature = { id: string, x, y, shape: { kind: 'circle', r } | { kind: 'rect', hw, hh }, body: 'void' | 'solid' }`.
  Değerler kâğıt mm'sidir.
- `Slot = { x, y, side: 'top' | 'right' | 'bottom' | 'left', row: 0 | 1 }`.
- `Obstacle = { kind: 'rect', x0, y0, x1, y1 } | { kind: 'seg', x1, y1, x2, y2 } | { kind: 'circle', x, y, r }`.
- `makeSlots(box, sides: string[], { D, gap = 5, ext = 3, rows = 1 }) → Slot[]`.
  - `step = D + 1,5`. Satır y'si kutunun üstünden ya da altından `gap + D/2` uzaktadır.
  - Satır merkezleri kutunun orta x'inden `k·step` uzaklıktadır (k tam sayı), `|k·step| ≤ w/2 + ext·step`.
  - Sütun x'i kutunun solundan ya da sağından `gap + D/2` uzaktadır. Sütun merkezleri kutunun orta y'sinden `k·step`
    uzaklıktadır ve iki satırın arasında kalır: `|k·step| ≤ h/2 + gap + D/2 − step`.
  - `rows = 2`, aynı kuralla dışta ikinci sırayı `step` daha uzağa ekler.
- `anchorOf(f: Feature, toward: [x, y]) → [x, y]`.
  - Merkezden `toward`'a giden ışının dış sınırı kestiği nokta alınır, ışın boyunca 0,6 mm kaydırılır: `void`'de dışarı,
    `solid`'de içeri.
- `assign(cost: number[][]) → number[]`: Macar algoritması; n ≤ m; satır i'ye sütun döner; toplam en küçüktür.
- `segmentsCross(a, b) → boolean`: gerçek kesişim; ortak uç sayılmaz.
- `placeLabels(features, slots, { D, obstacles = [], geometry = [], maxRounds = 20, force = false }) → { placed, unplaced }`.
  - `placed: { id, slot, anchor, leader: [x1, y1, x2, y2] }[]`; `unplaced: string[]`.
  - Halkası (D/2) bir engele düşen yuva atılır. Maliyet, öğe merkezi ile yuva arasındaki uzaklıktır. Öncü `anchor`'dan
    halkanın kenarına çizilir.
  - Düzeltme turu şu durumlarda öğe–yuva çiftini yasaklar ve eşlemeyi yeniden çözer:
    - öncü bir engeli kesiyor;
    - öncü başka bir halkanın D/2 + 0,3 yakınından geçiyor;
    - öncü başka bir öncüyü kesiyor;
    - öncü `geometry` örneklerinin 0,3 mm yakınında 2 mm'den uzun gidiyor.
  - `maxRounds` sonunda hâlâ kuralı bozan öğeler `unplaced`'e alınır; `placed` her zaman kurala uyar.
  - `force: true` ise kalanlar, denetimsiz olarak en yakın boş yuvalara konur. Yalnız en küçük ölçekte kullanılır;
    denetim bunları yakalar.

- [ ] **Step 1: Başarısız testleri yaz.** Rastgelelik tohumlu mulberry32'dir (tohum 7).
  - `v221 etiket 1`: `assign([[4,1,3,9],[2,0,5,9],[3,2,2,9]])` → `[1,0,2]` (toplam 5).
  - `v221 etiket 2`: 200 rastgele örnek; her örnekte 60 × 40 kutuda 3–16 `circle` öğe (r 0,5–2), dört yanda yuva, D 7,
    engel yok.
    - `assign` toplamı, açgözlü atamanın (her öğe sırayla en yakın boş yuvayı alır) toplamından büyük değil.
    - `placeLabels`'te `unplaced` boş ve hiçbir iki öncü kesişmiyor.
  - `v221 etiket 3`: `anchorOf`, ±1e-9.
    - `{x:0,y:0,shape:{kind:'circle',r:2},body:'void'}`, `[10,0]` yönünde → `[2.6, 0]`; `solid` → `[1.4, 0]`.
    - `{kind:'rect',hw:3,hh:1}`, `void`, `[0,10]` yönünde → `[0, 1.6]`.
  - `v221 etiket 4`: aynı noktadaki iki öğe iki ayrı yuvaya gider; iki halka merkezi arası ≥ D.
  - `v221 etiket 5`: 20 × 20 kutuda 40 öğe, `rows: 2`.
    - `placed.length + unplaced.length === 40`;
    - işlev 1000 ms'den kısa sürer;
    - yerleşenlerde kesişen öncü yok.
  - `v221 etiket 6`: üst yandaki bütün yuvaları örten dikdörtgen engel varken hiçbir halka engele değmez ve hiçbir öncü
    engeli kesmez.
  - `v221 etiket 7`: `makeSlots`, 40 × 20 kutu (0, 0, 40, 20), dört yan, D 7:
    - üst satırın y'si −8,5, sol sütunun x'i −8,5;
    - satırda komşu yuvalar arası 8,5;
    - üst satırda x < 0 olan tam 3 yuva var;
    - hiçbir iki yuva D'den yakın değil.
- [ ] **Step 2: Çalıştır, kırmızı gör.**
- [ ] **Step 3: Modülü yaz.**
- [ ] **Step 4: Çalıştır, yeşil gör.**

### Task 5: Birinci açı yerleşimi (`web/js/drawing-layout.js`)

**Files:**
- Create: `web/js/drawing-layout.js`.
- Test: catalog'daki V2.21 bloğu.

**Interfaces — Produces:**
- `layoutSheet({ part: 'base' | 'lid', views, region, scales = [2, 1, 0.5, 0.2, 0.1] }) → null | Layout`.
  - `views: { key, box: { x0, y0, x1, y1 }, bands: { top, right, bottom, left } }[]`.
    - `box` görünüş birimindedir (`VIEW_UV`).
    - `bands` kâğıt mm'sidir; ölçü ve balon bantlarıdır, başlık ve ok bantları hariç.
  - `region = { x0, y0, x1, y1, notch? }`.
  - `Layout = { s, moved: string[], letters: { [key]: 'A' | 'B' | 'C' }, pos: { [key]: { ox, oy } } }`. `pos`,
    `placeView`'in sol üst köşesidir. Kâğıt kutusu: `x0 = ox`, `x1 = ox + s·(box.x1 − box.x0)`, y için aynısı.

**Kurallar:**
- **Bantlar.** `layoutSheet` her görünüşün üst bandına başlığı ekler: 7,5, taşınan görünüşte 11. Taşınan her görünüş için
  ÜST'ün o yüze bakan kenarına 9 mm ok bandı ekler: ARKA → üst kenar, SOL → sol, SAĞ → sağ.
- **Diziliş (spec §4).**
  - Gövde: satır 1 soldan sağa `right, front, left, back`. Yalnız var olanlar ve taşınmayanlar girer. `top`, `front`'un
    altındadır.
  - Kapak: sütunda yukarıdan aşağıya `bottom, front, top`.
- **Hiza.**
  - `front` ile `top` için (kapakta üçü) `ox − s·box.x0` eşittir.
  - Satır 1'de `oy − s·box.y0` eşittir.
  - Boşluk = karşılıklı bantlar + 4.
- **Taşıma.**
  - Taşınan görünüşler sırayla önce `top`'un sağına dizilir, `top` ile aynı `oy`'den.
  - Sığmayan görünüş, en alttaki görünüşün altında `region.x0`'dan başlayan yeni bir sıraya geçer.
  - Harfler taşıma sırasıyla A, B, C'dir.
- **Sığma.**
  - Her görünüşün bantlı kutusu `region` içinde ve çentik dışında kalmalı.
  - Başka bir görünüşün bantlı kutusuyla çakışmamalı.
- **Sıra.**
  - Ölçekler büyükten küçüğe denenir.
  - 2:1'de yalnız taşımasız düzen denenir. 1:1 ve altında taşıma listeleri `[]`, `['back']`, `['back','left']`,
    `['back','left','right']` sırasıyla denenir; listede yalnız var olan görünüşler bulunur.
  - İlk sığan alınır.
- **Ortalama.** Düzen, sola ve yukarı yaslanarak kurulur. Sığınca bütün düzen, çentiğe ve bölge dışına taşmayacak en
  büyük miktarla kaydırılır. Kaydırma, boş genişliğin ve boş yüksekliğin yarısını geçmez.
- Hiçbir ölçek sığmazsa `null` döner.

- [ ] **Step 1: Başarısız testleri yaz.**
  - Sentetik kutular, görünüş biriminde:
    - `front {0,-20,60,0}`, `right {0,-20,40,0}`, `left {-40,-20,0,0}`, `back {-60,-20,0,0}`, `top {0,-40,60,0}`;
    - kapakta `bottom {0,0,60,40}`, `front {0,-5,60,0}`, `top {0,-40,60,0}`.
  - Bütün bantlar 10. Kâğıt kutuları `pos` ve `s`'ten hesaplanır.
  - `v221 yerleşim 1`: bölge `{0,0,300,200}`, gövde, beş görünüş.
    - `s === 1`, `moved` boş;
    - `right.x1 + 24 ≤ front.x0 + 1e-9`, `left.x0 ≥ front.x1 + 24 − 1e-9`, `back.x0 ≥ left.x1 + 24 − 1e-9`;
    - `top.y0 ≥ front.y1 + 31.5 − 1e-9`, çünkü alt bant 10, başlık 7,5 + bant 10, pay 4.
  - `v221 yerleşim 2`: aynı bölge; `right` kutusu `{0,-22,40,0}`.
    - Satır 1'de `oy − s·box.y0` farkları < 1e-9;
    - `front` ile `top` için `ox − s·box.x0` farkı < 1e-9.
  - `v221 yerleşim 3`: bölge `{0,0,240,400}`. `s === 1`, `moved` `['back']`, `letters.back === 'A'`.
  - `v221 yerleşim 4`: yalnız `front` ve `top`, bölge `{0,0,70,100}`. `s === 0.5`.
  - `v221 yerleşim 5`: kapak, bölge `{0,0,300,300}`.
    - `bottom.y1 < front.y0` ve `front.y1 < top.y0`;
    - üçünde `ox − s·box.x0` eşit.
  - `v221 yerleşim 6`: çentik. `front`, `top`, `right`; bölge `{0,0,300,200, notch: {x0:150, y0:100}}`.
    - `s === 1`. Çentik yoksayılsa 2:1 sığardı.
    - Hiçbir bantlı kutu çentiğe girmez.
  - `v221 yerleşim 7`: `front {0,-20,5000,0}` ve `top {0,-40,5000,0}`, bölge `{0,0,300,200}` → `null`.
- [ ] **Step 2: Çalıştır, kırmızı gör.**
- [ ] **Step 3: Modülü yaz.**
- [ ] **Step 4: Çalıştır, yeşil gör.**

### Task 6: A3 paftası, ISO anteti, yazı boyları, PDF sayfa biçimi

**Files:**
- Modify: `web/js/drawing.js`.
  - Sabitler (≈ 24–36), `COL`, `CONT_HEAD_Y`, `CONT_FRAMES`, `CELL`, `NOTE_SIZES`.
  - `text`'in h ile çalışması ve bütün çağrıların h'ye çevrilmesi; `dimH`, `dimV`, `balloon` boyları.
  - `titleBlock`'un yanına yeni `isoTitleBlock`; yeni `frameA3`.
  - `sheetSvg(body, size)`, `buildSheets`, `exportPdf`.
- Test: catalog'daki V2.20 teknik resim bloğunun sonu, kapanan `}`'dan önce. `sheetsOf`, `sh67`, `shIn`, `textsOf`,
  `tbSplit`, `boxOf` orada tanımlıdır.

**Interfaces — Produces:**
- `export const SHEET = { A3: { W: 420, H: 297 }, A4: { W: 297, H: 210 } }`.
- `export const fsOf = (h) => h / 0.729`.
- `export function docId(project: string, code: string) → string`.
  1. `toLocaleUpperCase('tr-TR')` uygulanır.
  2. Boşluklar "-" olur.
  3. `0-9 A-Z Ç Ğ İ Ö Ş Ü _ -` dışındaki karakterler atılır.
  4. Ardışık "-" teke iner.
  5. Baştaki ve sondaki "-" atılır.
  6. En çok 24 karakter alınır, sondaki "-" yine atılır.
  7. Sonuç `<ad>-<code>`, ad boşsa `<code>`.
  - Kodlar: `GVD`, `KPK`, `MNT`, `PKP<n>`.
- `export function pageFormat(sheet) → { format: 'a3' | 'a4', w, h }`: `sheet.size === 'A3'` ise A3, değilse A4.
- `buildSheets` her paftada `{ title, svg, scale, size: 'A3' | 'A4' }` döner. Rapor `'A4'`, öteki her pafta `'A3'`.
- `isoTitleBlock(out, { info, part, code, docType, sheetNo, sheetCount, scale })`.
  - Alanlar: YASAL SAHİP (boş), HAZIRLAYAN (`Ikra Enclosure Engine ${info.version}`), ONAYLAYAN (boş), BELGE TÜRÜ
    (`Parça resmi` / `Montaj resmi`), parça başlığı (h 5 kalın), ek başlık (proje), TANITIM NO (h 5 kalın), REV (`—`),
    DİL (`tr`), MALZEME, ÜRETİM, KORUMA, ÖLÇEK, BOYUT (`A3`), BİRİM (`mm`), TARİH, PAFTA (`n / N`).
  - Birinci açı simgesi `<g data-role="projection">` içindedir: solda yandan kesik koni, sağda iki eş merkezli daire.
    h 3,5 orantısıyla çizilir: H = 7, çizgi 0,35.
  - Hücre geometrisi uygulayıcının. Her değer `fitLine` ile hücresine sığar. Açıklama satırı bugünkü metniyle antetin
    üstünde durur.
  - Grup `<g class="title-block" data-role="tb">`'dir.
- `frameA3(out)`: çerçeve, ortalama işaretleri, ızgara ve ölçek çubuğu; `<g data-role="frame">`.
- Rapor sayfaları bugünkü `titleBlock` ve `sheetSvg(out, 'A4')` ile kalır.

- [ ] **Step 1: Başarısız testleri yaz; V2.20 A4 sabitlerini güncelle.**
  - `v221 pafta 1`:
    - `sh67` ve `shIn`'in çizim paftalarında `width="420mm" height="297mm" viewBox="0 0 420 297"` ve `size === 'A3'`;
    - `review` verilerek üretilen paftalarda rapor sayfası `297mm × 210mm` ve `'A4'`.
  - `v221 pafta 2`, her çizim paftasında:
    - çerçeve dikdörtgeni x 20, y 10, genişlik 390, yükseklik 277, çizgi 0,7;
    - `frame` grubunda dört ortalama işareti (0,7);
    - ızgara yazıları `1`–`8` ikişer kez, `A`–`F` ikişer kez;
    - ölçek çubuğu yazısı `100`.
  - `v221 pafta 3`:
    - antet grubunun yazıları yukarıdaki alan adlarının hepsini içerir;
    - `projection` grubunda en az 2 daire var;
    - açıklama satırı dışındaki antet yazılarının kutuları x 230–410, y 251–287 içinde;
    - açıklama satırı 410'da biter.
  - `v221 pafta 4`, `docId`:
    - `docId('ornek-kart','GVD') === 'ORNEK-KART-GVD'`;
    - `docId('içi ışıklı kutu','KPK') === 'İÇİ-IŞIKLI-KUTU-KPK'`;
    - `docId('kart - v2.1 (yeni)','GVD') === 'KART-V21-YENİ-GVD'`;
    - `docId('a'.repeat(23) + ' b','GVD') === 'A'.repeat(23) + '-GVD'`, yani kesimden sonra sondaki "-" atılır;
    - `docId('  ','MNT') === 'MNT'`.
  - `v221 pafta 5`, yazı boyları:
    - ölçü yazısı `font-size="3.429"`;
    - görünüş başlığı `4.801` kalın;
    - tablo hücresi `2.469`;
    - antet parça başlığı `6.859` kalın.
  - `v221 pafta 6`:
    - `pageFormat({ size: 'A3' })` → `{ format: 'a3', w: 420, h: 297 }`;
    - `pageFormat({ size: 'A4' })` ve `pageFormat({})` → `{ format: 'a4', w: 297, h: 210 }`;
    - `review`'lı paftalarda `size` dizisi rapordan önce hep `'A3'`, raporda `'A4'`.
  - V2.20 güncellemeleri; testlerin anlamı değişmez:
    - `tbSplit`, `'<g class="title-block"'` önekini arar;
    - `v220 çizim 1`:
      - `audit` gövde metninden `<g data-role="frame">…</g>` içeriğini çıkarır, çünkü ızgara yazıları kenar boşluğundadır;
      - çerçeve 20–410 × 10–287;
      - `TB = { x0: 230, y0: 247, x1: 410, y1: 287 }`;
      - sağ sütun süzgeci `b.x0 >= 290`;
    - `v220 çizim 5`: yazı boyu `2.1` → `2.469`; satır yüksekliği `4.2 + (n − 1)·2.6` → `4.9 + (n − 1)·3.1`;
    - `v220 çizim 8`: açıklama satırı 410'da biter.
- [ ] **Step 2: Çalıştır, kırmızı gör.** `v221 pafta 1–6` ve güncellenen V2.20 testleri kalır.
- [ ] **Step 3: Uygula.**
  - `exportPdf`: ilk sayfa `new jsPDF({ orientation: 'landscape', unit: 'mm', format: pageFormat(sheets[0]).format, compress: true })`.
    Sonraki sayfalar `addPage(pf.format, 'landscape')`. Görünmez kap `pf.w × pf.h` mm'dir.
    `svg2pdf(el, doc, { x: 0, y: 0, width: pf.w, height: pf.h })`.
  - Gövde ve kapak yerleşimi bu görevde henüz eski algoritmadır; bölge A3'e göre büyür.
- [ ] **Step 4: Çalıştır, yeşil gör.** Bütün catalog yeşildir.

### Task 7: Gövde ve kapak: birinci açı, gizli çizgisiz, ölçüler, koordinat başlangıcı, ok yöntemi

**Files:**
- Modify: `web/js/drawing.js`.
  - `placeView`: gizli yol çizmez, `geo` grubunu yazar, başlık ayrı yazılır.
  - `baseSheet`, `lidSheet`.
  - `dimH`, `dimV`: `tag` parametresi ve `dim` grubu.
  - Yeni `viewTitle`, `axisMark`, `viewArrow`.
- Test: catalog'daki V2.20 bloğunun sonu.

**Interfaces — Consumes:** `layoutSheet` (Task 5), `pathBox` (Task 3).

**Produces:**
- `viewTitle(out, x, y, lines: string[], key)`. İlk satır h 3,5 kalın, ikinci satır h 2,5.
- `axisMark(out, placed, key, origin)`. `origin`, gövde dış köşesidir: `[cx − L/2, cy − W/2, z0]`.
  - Başlangıcın izdüşümünde Ø 2,5 dar daire.
  - İki ok, başlangıçtan artı yönlerde, dış çizgi üstünde; boy `min(8, 0,6 × kenar)`.
  - Harfler h 2,5, ok ucunun yanında, dış çizginin 1 mm dışında. Harf geometriye değiyorsa dışarı doğru kaydırılır.
  - Yönler spec §6 tablosundaki gibidir.
  - Gövdenin bütün görünüşlerinde ve kapakta yalnız ÜST'te çizilir.
- `export function viewArrow(out, box, side: 'top' | 'right' | 'bottom' | 'left', letter)`.
  - Kutunun o kenarının ortasında, kenara 2 mm uzaklıkta, kenara dik ve parçaya bakan 7 mm'lik ok çizer.
  - Harf h 3,5 kalın, okun dış ucunun yanındadır.
  - Grup `<g data-role="viewarrow" data-letter>`'dir.

**Kurallar (spec §4, §6):**
- **Gövde görünüşleri.** `front` ve `top` her zaman çizilir. `right`, `left` ve `back` yalnız o yüzde etkin port ya da
  duvar panel öğesi varsa çizilir.
- **Gövde ölçüleri.** Ölçü çizgisi kutudan 8 mm uzaktadır.
  - H, satır 1'in en solundaki görünüşün solunda.
  - L, `front`'un altında.
  - W, taşınmamış `right`'ın altında; yoksa taşınmamış `left`'in altında; ikisi de yoksa `top`'un sağında.
- **Kapak ölçüleri.** L `front`'un altında, T (kalınlık) `front`'un solunda, W `top`'un solunda.
- **Bantlar.**
  - Ölçülü kenara ölçü bandı (12) verilir, balon bandı verilmez.
  - İlk geçişte öğesi olan görünüşün öteki yanlarına balon bandı ayrılır.
- **Ok yöntemi.** Taşınan görünüşün başlığı iki satırdır: `A` ve altında `(ARKA, +Y)`. ÜST'ün ilgili kenarına
  `viewArrow` çizilir.
- **Balonlar.** Bu görevde henüz bugünkü ofsetlerle çizilir; Task 8 değiştirir. Balonun rol grubu bu görevde eklenir.
- **Büyük kutu.** `layoutSheet` null dönerse pafta 1:10'da, bütün yükseltiler taşınmış ve sola yaslı düzenle çizilir.
  Denetim taşmayı yakalar, hata atılmaz.

- [ ] **Step 1: Başarısız testleri yaz.** `L67` ve `Lin` sentetik paftaları kullanılır. Kutular `data-box`'tan, taşınan
  görünüşler başlığın tek harfli ilk satırından okunur.
  - `v221 görünüş 1`: gövde, birinci açı.
    - `right` varsa `right.x1 < front.x0`; `left` varsa `left.x0 > front.x1`;
    - taşınmamış `back` en sağda;
    - `top.y0 > front.y1`.
  - `v221 görünüş 2`: `auditSheet(...).counts.alignment === 0`, gövde ve kapak paftalarında.
  - `v221 görünüş 3`: görünüşlerine gizli yol eklenmiş (`hidden: ['M0 0L5 5']`) paftaların hiçbirinde `1.2 0.8` deseni
    yok.
  - `v221 görünüş 4`: çizilen yükseltiler `{front}` ∪ etkin port tarafları ∪ duvar panel yüzleridir. `ctx.design`'dan
    hesaplanır, `SIDE_VIEW` ile eşlenir.
  - `v221 görünüş 5`: ölçüler kurallardaki yerlerde.
    - `data-dim="H"` en soldaki yükseltinin solunda;
    - `"L"` `front`'un altında ve `top`'un üstünde;
    - `"W"`, kurala göre seçilen görünüşün altında ya da `top`'un sağında.
  - `v221 görünüş 6`: başlangıç.
    - Gövdenin her görünüşünde `axis` grubu var; kapakta yalnız `top`'ta.
    - `top`'ta "X" harfi dairenin sağında, "Y" üstünde.
    - `left` varsa "Y" dairenin solunda; `back` varsa "X" solunda.
  - `v221 görünüş 7a`: `viewArrow(out, {x0:100,y0:100,x1:160,y1:140}, 'top', 'A')`.
    - Ok tümüyle y < 100'de;
    - ok ucu x 130'da ve aşağı bakıyor;
    - `A` yazısı var.
  - `v221 görünüş 7b`: ok yöntemi gerçek tasarımda.
    - Kartı X'te uzatılmış (`k` kat) bir `L67` türevinin Gövde paftası;
    - `k`, 1:2'de tam birinci açının sığmadığı ilk değer olarak uygulamada seçilir ve testte sabitlenir;
    - `viewarrow` `data-letter="A"` var, `back`'in başlığı `A` ile başlıyor, `alignment` 0.
  - `v221 görünüş 8`: kapak. `bottom` `front`'un üstünde, `top` altında; hiza 0.
  - `v221 görünüş 9`: `L67` görünüşleri 30 kat büyütülmüş kutularla (`boxView`) çizdirilir. `buildSheets` hata atmaz,
    Gövde ölçeği 1:10.
- [ ] **Step 2: Çalıştır, kırmızı gör.**
- [ ] **Step 3: Uygula.**
- [ ] **Step 4: Çalıştır, yeşil gör.** Bütün catalog yeşildir.

### Task 8: Dış balonlar (gövde, kapak), montaj biçimi, port kapağı paftaları

**Files:**
- Modify: `web/js/drawing.js`.
  - `baseSheet`, `lidSheet` ve `faceOpeningRows` balon çizmez, öğe döndürür.
  - `balloon(out, f, placedItem, D)`.
  - `assemblySheet`: A3 bölgesi, balon çapı D, aralık `D + 1,5`; algoritma aynı.
  - `CV_AREA` A3'e göre; port kapağı paftalarına roller.
- Test: catalog'daki V2.20 bloğunun sonu; `web/test/drawing.html`.

**Interfaces — Consumes:** `makeSlots`, `placeLabels`, `anchorOf` (Task 4); `layoutSheet` (Task 5); `pathSamples` (Task 3).

**Öğeler (spec §7.1):** her öğe bir `Feature`'a çevrilir.
- Gövde `top` görünüşü:
  - `H` standoff, `solid`, boss yarıçapı;
  - `C` köşe boss, `solid`, `od/2`;
  - `M` montaj deliği, `void`, `d/2`; oluk varsa dikdörtgen;
  - `A` taban açıklığı, `void`, dikdörtgen.
- Gövde yükseltileri, kendi yüzünde:
  - `P` port açıklığı, `void`, dikdörtgen;
  - `E` panel deliği, `void`, `hole.d/2`.
- Kapak `top` görünüşü:
  - `K` boru, `solid`, `od/2`;
  - `C` kapak vida deliği, `void`, `holeD/2`;
  - `L` ışık borusu deliği, `void`;
  - `E` panel deliği, `void`;
  - `A` kapak açıklığı, `void`, dikdörtgen.

**Yerleştirme:**
- **Engeller:** bütün bantsız görünüş kutuları, başlıklar, ölçüler, eksen işaretleri, oklar, sağ sütun, antet, ortalama
  işaretleri. Halkası çerçeveye 1 mm'den yakın yuva da atılır.
- **Geometri:** `geometry`, görünüşün `pathSamples` örnekleridir (kâğıt).
- **Sıra:** görünüşler öğesi çok olandan aza çözülür. Yerleşen halkalar ve öncüler sonraki görünüşlere engel olur.
- **İkinci sıra ve ölçek.**
  - `unplaced` doluysa o görünüşün balon bantları iki sıraya genişletilir ve yerleşim aynı ölçekte yinelenir.
  - Sığmazsa bir sonraki düzen ya da ölçek denenir.
  - En küçük ölçekte `force: true` kullanılır.
- **İkinci geçiş:** kullanılmayan balon bantları kaldırılır ve yerleşim yinelenir. Daha büyük bir ölçek sığıyorsa o alınır
  ve balonlar yeniden yerleştirilir.

- [ ] **Step 1: Başarısız testleri yaz.**
  - `v221 balon 1`: `sh67` ve `shIn`'in Gövde ve Kapak paftalarında `auditSheet` sayılarının hepsi 0. `anchorOffGeo`
    hariçtir: sentetik görünüşlerde öğe çizgisi yoktur, bunu drawing.html denetler.
  - `v221 balon 2`:
    - bir paftadaki bütün halkaların r'si aynı ve `max(7, en geniş etiket + 1,6)/2`'ye eşit;
    - balon yazısı `font-size="3.429"` kalın;
    - uç noktası r 0,45.
  - `v221 balon 3`: Montaj paftalarında `auditSheet` sayıları 0 (`anchorOffGeo` hariç); halka çapı aynı kural.
  - `v221 balon 4`: v29 bloğundaki port kapaklı tasarımın paftaları.
    - "Port kapakları" paftası A3;
    - `textOnText`, `outOfFrame`, `onTitleBlock` 0.
  - `v221 balon 5`: öğesiz görünüşte balon bandı yok.
    - `L67` Kapak paftasında ALT ile ÖN arasındaki boşluk ≤ 11,5 + 0,01: ALT'ın alt bandı 0, ÖN'ün başlığı 7,5, pay 4;
    - bu iki görünüşte balon yok.
- [ ] **Step 2: Çalıştır, kırmızı gör.**
- [ ] **Step 3: Uygula.**
- [ ] **Step 4: Çalıştır, yeşil gör.** Bütün catalog yeşildir.
- [ ] **Step 5: drawing.html'i çalıştır.** Beklenen: 18 durumun bütün testleri geçer.
  - Kalan test sayılarıyla okunur, kökü bulunur, düzeltilir ve sayfa yeniden çalıştırılır.
  - Ayar tek bir karta göre yapılmaz.
  - Ölçek testi kalırsa durulur ve kullanıcıya sorulur.

### Task 9: Çizim penceresinde yakınlaştırma

**Files:**
- Modify: `web/index.html`. `.dd-head` içinde `#dd-status`'tan sonra
  `<div class="dd-zoom" role="group" aria-label="Yakınlaştırma">` eklenir. İçinde üç düğme vardır:
  - `#dd-zoom-out` "−", `aria-label="Uzaklaştır"`;
  - `#dd-zoom-fit` "Sığdır";
  - `#dd-zoom-in` "+", `aria-label="Yakınlaştır"`.
  - Düğmeler uygulamanın küçük düğme sınıfını kullanır.
- Modify: `web/js/design-ui.js`.
  - Yakınlaştırma durumu 1'dir (sığdır); adım × 1,25; en az 1, en çok 4.
  - `#dd-body svg` genişliği `zoom × 100%` olur.
  - `renderSheet` yakınlaştırmayı korur.
  - `#dd-body` üstünde Ctrl + tekerlek yakınlaştırır (`preventDefault`).
- Modify: `web/css/style.css`. `.dd-zoom` düzeni eklenir; `.dd-body svg`'ye `max-width: none`.
- Test: `web/test/drawing.html`, ilk durumdan sonra.

- [ ] **Step 1: Başarısız testi yaz.** `çizim yakınlaştırma`:
  - `#dd-zoom-in` tıklanınca SVG genişliği 1,25 ± 0,02 katına çıkar;
  - `#dd-zoom-fit` ilk genişliğe döner (±1 px);
  - `ctrlKey` ve `deltaY: −100` ile gönderilen `WheelEvent` genişliği artırır.
- [ ] **Step 2: Çalıştır, kırmızı gör.**
- [ ] **Step 3: Uygula.**
- [ ] **Step 4: Çalıştır, yeşil gör.** Önizlemede (`ikra-test`) pencere açılır ve ekran görüntüsüne bakılır; düğmeler
  başlık satırında hizalı olmalı.

### Task 10: Tolerans notları, belgeler, sürüm, son doğrulama

**Files:**
- Modify: `web/js/drawing.js`, `toleranceNotes` (≈ 432, 438, 445, 447):
  - `Genel toleranslar ISO 2768-m;` → `Genel toleranslar ISO 2768-m (ISO 2768-1:1989);`
  - `'Genel toleranslar ISO 20457 TG6.'` → `'Genel toleranslar ISO 20457 TG6 (ISO 20457:2018).'`
- Modify:
  - `web/js/main.js`, `web/index.html` (sürüm);
  - `README.md`;
  - `docs/TASARIM-ALGORITMASI.md`: yeni §6.10 "Teknik resim düzeni", içinde bu plandaki beş karar; §13'te V2.21;
  - `docs/KAYNAKLAR.md`;
  - spec: Durum "uygulandı" ve sonuç.
- Test: catalog'daki V2.20 bloğu.

- [ ] **Step 1: Başarısız testi yaz.** `v221 tolerans`:
  - `rulesFor('cnc/al6061')` ile üretilen Gövde paftasında `ISO 2768-m (ISO 2768-1:1989)` var;
  - `rulesFor('injection/abs')` ile üretilen Gövde paftasında `ISO 20457 TG6 (ISO 20457:2018)` var;
  - iki paftada da eski yazımlar yok: ardından ";" gelen yalın "ISO 2768-m" ve ardından "." gelen yalın "TG6".
- [ ] **Step 2: Çalıştır, kırmızı gör; notları değiştir; yeşil gör.**
- [ ] **Step 3: Belgeleri yaz.** Spec'in "Belgeler ve sürüm" bölümü uygulanır.
  - KAYNAKLAR'a şunlar girer:
    - resim standartları, baskı ve durumuyla;
    - literatür: Bekos 2007, Bekos 2019, Christensen 1995, Hartmann 2005, Ruy ve Yang 2010;
    - ISO 2768:2026 ve ISO 20457:2026'nın durumu.
  - TASARIM §13'e eski–yeni tablo girer (spec Doğrulama 3):
    - eski sayılar spec Amaç tablosundan;
    - eski ölçekler spec ekinden;
    - yeni sayılar ve ölçekler drawing.html'in `summary`'sinden.
- [ ] **Step 4: Sürümü değiştir.** `APP_VERSION = '0.42.0 (V2.21)'`, `style.css?v=0.42.0`.
- [ ] **Step 5: Bütün testleri çalıştır.** catalog, drawing, mating, samples, viewcube ve brand. Hepsinde `failed: 0`
  olmalı.
- [ ] **Step 6: PDF ve göz denetimi.** Önizlemede (`ikra-test`) üç durum açılır: ornek-kart IP67, raspberry-pi-4b IP67,
  arduino-uno-r3 varsayılan.
  - "PDF indir" tıklanmadan önce `URL.createObjectURL` sarılarak PDF blob'u yakalanır; indirme bağlantısının tıklanması
    engellenir, yani dosya diske inmez.
  - Blob'daki `/MediaBox` değerleri okunur: çizim sayfaları `1190.55 841.89`, rapor sayfaları `841.89 595.28`.
  - Blob bir sekmede açılıp ekran görüntüsü alınır. Önizleme PDF gösteremiyorsa pafta önizlemesi büyütülerek görüntülenir.
  - Görüntüler kullanıcıya gösterilir.
- [ ] **Step 7: Satır sonlarını ve taramaları denetle.**
  - CRLF dosyalarda CR = LF;
  - dört commit öncesi tarama;
  - `git status`'ta yalnız bu planın dosyaları.
- [ ] **Step 8: Kullanıcıya sun.** Eski–yeni tablo ve görüntüler gösterilir. Commit yalnız "Evet, yayınla" ile yapılır.
