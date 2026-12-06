# Örnek kartların gerçekçi çizimi (V2.15) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Dokuz örnek kartın bütün bileşenleri tanınır biçimde çizilir; analizin okuduğu her şey (parça adları, ağ sayıları, ağ sınır kutuları, kenar konnektörlerinin ön kesiti) aynı kalır.

**Architecture:** Biçim yapıcı `tools/sample-shapes.ps1` (UNO denemesinin `spike-add.ps1` kodundan): yerel çerçeve, döngü, prizma, çıkıntı/cep ağacı, tek katı gövde, yüz rengi ve bileşen biçimleri. `tools/make-sample-step.ps1` yazıcıyı ve kart tanımlarını tutar, yapıcıyı nokta-kaynaklar; her `Add-Part` satırı aynı kutu sayılarıyla `Add-PartOf 'AD' @(Shape-...)` olur. Yeni test sayfası örnekleri uygulamanın STEP işçisiyle okur ve V2.14'ten kaydedilmiş kutularla karşılaştırır.

**Tech Stack:** Windows PowerShell 5.1 (üreteç), STEP AP214, tarayıcı ES modülleri ve `web/js/step-worker.js` (occt-import-js 0.0.23), `tools/testpage.ps1`, `tools/selftest.ps1`.

**Spec:** `docs/superpowers/specs/2026-12-06-sample-board-visuals-design.md`

## Global Constraints

- Her bugünkü kutu tek katı gövde, sınır kutusu aynı; ek gövde yok. Çıkıntı ve cepler kutunun içinde, ebeveyn dış hattına en az 0,05 mm pay bırakır (dokunan yüz geçersiz topoloji olur).
- Kenar konnektörünün ön yüz dış hattı tam; ağız yüze oyulur. Yuvarlak görünen biçim: yuvarlatılmış dikdörtgen, r = min(g, y)/2 − 0,05.
- PCB değişmez (eski `Add-BoxSolid` yolu); tek istisna Raspberry Pi 4: köşe R3, delikler ve kalınlık aynı.
- Dosya sınırı 1 048 576 bayt (yerel sunucudan okunan boy; uygulama KB'yi 1024'e böler).
- `.ps1` dosyaları yalnız ASCII ve LF (PowerShell 5.1 BOM'suz dosyayı ANSI okur). README.md ve docs/TASARIM-ALGORITMASI.md CRLF; diğer yeni dosyalar LF.
- Çıktı belirlenimci: aynı girdi, bayt bayt aynı dosya. Başlıkta tarih `2026-12-06T00:00:00`, açıklama `(ornek model, taninir bicim)`.
- Sürüm `APP_VERSION = '0.36.0 (V2.15)'`. Commit yok; sürüm commit'i "Evet, yayınla", gönderim "Evet, gönder" sonrası.
- Depoya `web/samples/*.step` dışında STEP, kişisel bilgi ya da yerel yol girmez.

## Review Focus

1. Geçersiz B-rep (ters yüz, dokunan çıkıntı) occt'de yüzün sessizce üçgenlenmemesine yol açar; kutu doğru kalsa da delik görünür. Task 1 testi: her B-rep yüzünün en az bir üçgeni var.
2. Kartın altındaki konnektörler (BBB P4, P6, P10) ters çerçevede: normaller dışa bakmalı. Task 5'te aynı yüz testi ve görsel kontrol.
3. Yüz renkleri: çok sayıda küçük yüzde stil kaybolursa pinler siyah görünür. Task 6 görsel kontrolü pin ve dil renklerini tek tek arar.
4. Okuma süresi yavaş makinede uzar. Task 6 her kartın `parseMs` değerini rapora yazar; 1 MB sınırı Task 1 testinde.
5. Üreteç iki kez koşunca aynı dosya: Task 6'da karma karşılaştırması.

---

### Task 1: Altın kutular ve kırmızı test

**Files:**
- Create: `web/test/samples.html`, `web/test/sample-boxes.json`

**Interfaces:**
- Produces: `samples.html?record=1` → sonuç JSON'unda `record: [{ id, bytes, parts: [{ name, meshes: [{ box: [x0,y0,z0,x1,y1,z1], faces }] }] }]` (kutu 4 ondalık). Kayıtsız kip `sample-boxes.json` ile karşılaştırır.

- [ ] **Step 1: Test sayfasını yaz.** Dokuz kimlik (`ornek-kart, arduino-uno-r3, raspberry-pi-4b, esp32-devkitc, nucleo-64, pico-w, beaglebone-black, olimex-esp32-evb, jetson-nano`). Her biri `fetch('../samples/<id>.step')` → `new Worker('../js/step-worker.js')` → `analyzeAssembly(root, meshes)` (`../js/analysis.js`). Sonuç biçimi catalog.html ile aynı (`IKRA-TEST-RESULT {total, failed, rules: 0, failures, table}`, `IKRA-TEST-DONE`); `table` kart başına `{ id, bytes, parseMs, triangles }`. Kart başına testler:
  - `<id>: parça adları ve sırası aynı`
  - `<id>: parça başına ağ sayısı aynı`
  - `<id>: ağ sınır kutuları aynı (±0,001 mm)`: ayrıntıda farklı ilk 5 ağ (parça, sıra, eski, yeni)
  - `<id>: her B-rep yüzü üçgenlenmiş`: her `faces[k]` için `last >= first`
  - `<id>: kart dışındaki her parçada ayrıntı`: kart olmayan (`!part.isBoard`) her parçanın en az bir ağında 6'dan çok yüz
  - `<id>: dosya en çok 1 MB`: `bytes <= 1048576`
- [ ] **Step 2: Altın kutuları kaydet.** Run: `powershell -NoProfile -ExecutionPolicy Bypass -File tools/testpage.ps1 -Page 'test/samples.html?record=1' -OutFile <scratch>/record.json`, sonra `record` alanını `web/test/sample-boxes.json`'a yaz (kart başına bir satır blok, LF). Expected: 9 kart, toplam parça 9 karttaki `Add-Part` sayısı (12+13+14+8+11+5+13+17+17 = 110).
- [ ] **Step 3: Kırmızıyı gör.** Run: `tools/testpage.ps1 -Page test/samples.html`. Expected: 54 test, 9 başarısız; hepsi `kart dışındaki her parçada ayrıntı`. Diğer 45 geçer.
- [ ] **Step 4: Taban korpusu arka planda başlat.** V2.14 çıktıları (dokunulmamış ağaç): 9 kart × `cfg-fdm/cnc/inj` (scratchpad `v212/cfg-*.json`), `selftest.ps1 -Build 0 -Instant 1` → `<scratch>/v215/old/<id>-<p>.json`; ayrıca 9 × FDM `-Build 1` → `<scratch>/v215/old-build/`. Üreteç değişmeden önce biter.

### Task 2: Yapıcı çekirdeği ve UNO

**Files:**
- Create: `tools/sample-shapes.ps1`
- Modify: `tools/make-sample-step.ps1` (yazıcı: `Add-Entity` boşluksuz `#n=...;`, `Add-Point`/`Add-Direction` önbellekli; `Write-Board` önbellekleri sıfırlar; UNO bloğu)

**Interfaces:**
- Produces (sample-shapes.ps1): `Reset-ShapeCaches`, `Add-Vec([int]$dir) -> id` (önbellek), `Add-Plane([double[]]$n, [double[]]$p, [double[]]$ref) -> id` (normal + n·p ile önbellek; yeniden kullanımda ilk noktanın yeri), `Add-Style`, `Frame-Of($mn, $mx, $front)` (`'+Z','-Z','-X','+X','-Y','+Y'`), `Loop-Rect`, `Loop-RoundRect`, `Loop-Poly`, `Loop-Circle`, `Loop-Round($cx, $cy, $w, $h)` (r = min/2 − 0,05), `Add-Body($name, $fr, $node, $dep) -> solid`, `Add-PartOf($name, $solids)`, düğüm `@{ loop; h; rgb; studs; pockets }`, `Pins-Grid($x0, $y0, $nx, $ny) -> @(@(x,y)...)` (2,54 adım), `Pins-Centered($mn, $mx, $nx, $ny)` (uzun eksen kutunun uzun kenarı), `Clamp-Pins($pins, $mn, $mx, $size)` (pin kutunun içine 0,05 payla kaydırılır).
- Produces (biçimler, hepsi `-> solid id`): `Shape-Socket($mn,$mx,$pins)`, `Shape-Header($mn,$mx,$pins,$baseH=2.5)`, `Shape-Under($mn,$mx,$pins,$rootT,$rootRgb)`, `Shape-UsbB($mn,$mx,$front)`, `Shape-DcJack($mn,$mx,$front,$axisUp)`, `Shape-Dip($mn,$mx,$baseH,$legsPerSide)` (bacaklar soket tabanından yükselen çıkıntı, çipe 0,1 mm), `Shape-Button($mn,$mx,$kind)` (`'tact-metal'`), `Shape-Crystal($mn,$mx,$withBase)`, `Shape-CapSmd($mn,$mx,$baseH,$canR)`.

- [ ] **Step 1:** Denemenin yapıcısını taşı, yazıcıyı küçült (nokta, yön, vektör, düzlem önbelleği; boşluksuz yazım). `Header` yardımcı işlevi yerinde kalır.
- [ ] **Step 2:** UNO bloğu denemedeki gibi, DIP bacakları gövdeye bağlı. Run: `powershell -NoProfile -ExecutionPolicy Bypass -File tools/make-sample-step.ps1 -Board arduino-uno-r3`.
- [ ] **Step 3:** Run: `tools/testpage.ps1 -Page test/samples.html`. Expected: `arduino-uno-r3` altı testi geçer, dosya denemeden küçük (< 674 KB); diğer 8 kartın ayrıntı testi hâlâ kırmızı.

### Task 3: Küçük kartlar — örnek kart, ESP32-DevKitC, Pico W

**Files:** Modify `tools/sample-shapes.ps1`, `tools/make-sample-step.ps1` (üç kart bloğu)

**Interfaces:**
- Produces: `Shape-UsbC`, `Shape-SmallUsb($mn,$mx,$front,$kind)` (`'micro'|'mini'`), `Shape-Sma($mn,$mx,$front,$flangeDep)`, `Shape-CapTht`, `Shape-Dpak($mn,$mx,$tabSide)`, `Shape-Qfn`, `Shape-Terminal($mn,$mx,$front,$n)`, `Shape-Inductor`, `Shape-Led($mn,$mx,$kind)` (`'0603'|'5mm'`), `Shape-Resistor($mn,$mx)` (alt yüz: çerçeve −Z), `Shape-Module($mn,$mx,$pcbH)`, `Shape-Antenna($mn,$mx)` (altın kıvrım çıkıntı, kök = kutu − 0,05), `Shape-Shield($mn,$mx)`, `Shape-Button` (`'smd'`).

- [ ] **Step 1:** Biçimler ve üç kart bloğu. Pinler: örnek kart 1×4; ESP32 J2/J3 1×19 (`Header` merkezleri 1,29..47,01); alt kutular `Clamp-Pins`. Ağız ölçüleri tipik (V): USB-C ağız 8,34 × 2,56, dil 6,6 × 0,7; mikro-B 6,9 × 1,85 yamuk; SMA dielektrik Ø4,1, pim Ø1,3.
- [ ] **Step 2:** Run: üç kart için üreteç, sonra `samples.html`. Expected: bu üç kartın altı testi geçer.

### Task 4: Raspberry Pi 4 ve Nucleo-64

**Files:** Modify `tools/sample-shapes.ps1`, `tools/make-sample-step.ps1`

**Interfaces:**
- Produces: `Shape-Pcb($mn,$mx,$r,$holes,$rgb)` (yuvarlak köşe + boydan delik; eski `Add-Hole` sınırlarını kullanır), `Shape-UsbA($mn,$mx,$front,$ports,$tongueRgb)`, `Shape-Rj45($mn,$mx,$front)`, `Shape-Hdmi($mn,$mx,$front,$kind)` (`'micro'|'a-dp'`), `Shape-AudioJack`, `Shape-Fpc($mn,$mx)`, `Shape-LidChip($mn,$mx)`, `Shape-Qfp($mn,$mx)`, `Shape-Button` (`'tht'`).

- [ ] **Step 1:** RPi: PCB R3; GPIO 2×20 ve alt uçlar; USB 3.0 yığını (`USB_A_Dual_Stack_1`) mavi dil, USB 2.0 (`_2`) siyah; PoE 2×2. Nucleo: CN5/6/8/9 dişi (Header merkezleri), morpho 2×19 üst ve alt, mini-USB, iki 6×6 buton (düğme rengi mavi/siyah), LQFP-64. Ağızlar (V): USB-A 12,5 × 5,1, dil 11,0 × 1,8; RJ45 11,7 × 8,4 + kilit yuvası; mikro-HDMI 6,0 × 2,3 yamuk.
- [ ] **Step 2:** Run: iki kart, sonra `samples.html`. Expected: iki kartın altı testi geçer; RPi PCB ağının kutusu aynı.

### Task 5: BeagleBone Black, Olimex ESP32-EVB, Jetson Nano

**Files:** Modify `tools/sample-shapes.ps1`, `tools/make-sample-step.ps1`

**Interfaces:**
- Produces: `Shape-SdSlot($mn,$mx,$front,$under)`, `Shape-BoxHeader($mn,$mx,$pins)`, `Shape-Wire2Board($mn,$mx,$n,$pitch,$open)`, `Shape-Relay`, `Shape-IrReceiver($mn,$mx,$front)`, `Shape-Sodimm`, `Shape-Heatsink($mn,$mx,$fins)`; kartın altındaki konnektörler `Shape-SmallUsb`/`Shape-Hdmi`/`Shape-SdSlot` çerçevesi aşağı bakar.

- [ ] **Step 1:** BBB: P8/P9 2×23 dişi ve alt uçlar (`Clamp-Pins`), J1 1×6, P3 tek USB-A, P4 mini-USB ve P6 mikro-HDMI ve P10 microSD kartın altında. Olimex: klemensler (CAN1 3 × 3,5; CON1/CON2 3 × 5,0), BAT1 2 × 2,0, röleler, IR LED 5 mm, IR alıcı, UEXT 2×5, WROOM (iki kutu: kalkan ve anten). Jetson: başlıklar (J38 2×2, J40 2×4, J41 2×20 + alt, J44 1×6, J48 1×2), J15 fan 1×4, HDMI+DP yığını, iki USB 3.0 yığını (mavi), RJ45, DC jak, mikro-USB, SODIMM, microSD (modül altında), soğutuculu modül (modül kartı, taban, kanatçıklar kutu üstüne kadar).
- [ ] **Step 2:** Run: üç kart, sonra `samples.html`. Expected: 54 test, 0 başarısız.

### Task 6: Doğrulama

**Files:** yok (çıktılar scratchpad'de)

- [ ] **Step 1:** `tools/testpage.ps1` (catalog.html). Expected: 701 test, 0 başarısız, 150 kural.
- [ ] **Step 2:** Yeni korpus: Task 1 Step 4 ile aynı komutlar → `<scratch>/v215/new/`, `new-build/`. Karşılaştırma `perl <scratch>/v214/cmp14.pl <scratch>/v215`. Expected: `same=27 diff=0 missing=0`. Build 1: dokuz kartta katı model kurulur, sonuçlar tabanla aynı.
- [ ] **Step 3:** Belirlenimcilik: üreteç iki kez, dokuz dosyanın karması aynı.
- [ ] **Step 4:** Görsel: dokuz kart `ikra-web` önizlemesinde; pin, dil, ağız renkleri ve kartın altındaki konnektörler ekran görüntüsüyle. Boy ve `parseMs` tablosu rapora.

### Task 7: Belgeler ve sürüm

**Files:** Modify `README.md` (örnek kartlar bölümü, sürüm tablosu V2.15 satırı, `samples/` ve `tools/` listeleri, test sayfası), `docs/TASARIM-ALGORITMASI.md` §13, `web/js/main.js:15`, `tools/make-sample-step.ps1` baş açıklaması, spec "Sonuç".

- [ ] **Step 1:** Belgeler ve `APP_VERSION = '0.36.0 (V2.15)'`.
- [ ] **Step 2:** Run: `tools/testpage.ps1` ve `-Page test/samples.html`. Expected: ikisi de 0 başarısız.
- [ ] **Step 3:** Sürüm önerisi: commit mesajı taslağı ve ön-commit taramaları; commit kullanıcı "Evet, yayınla" deyince.
