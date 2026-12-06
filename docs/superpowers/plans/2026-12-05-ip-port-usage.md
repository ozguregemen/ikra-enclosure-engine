# IP'de kullanım odaklı port kararı ve korpus doğrulaması (V2.11) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** IP seviyesi seçiliyken her port için bir kullanım seçilir. Kullanım bilinmiyorsa en az penetrasyonlu varsayılan
geçerli olur. Her kullanım veriyle ve geri düşmeyle gerçekleşir; kapak vida aralığı fizikten hesaplanır ve kenar
boss'larıyla yapıcı olarak sağlanır; ısı kontrol edilir. Kabul 5 kart × 16 hücrelik korpusla ve 4 görülmemiş kartla
yapılır.

**Architecture:**
- `web/js/ipport.js`: kullanım modeli (aile tespiti, varsayılan, eski `seal` çevirisi, seçenek listesi), aile
  tablosundan fiş zarfı, rakor ölçüsü, kapak yerleşim hatasının ölçüsü.
- `web/js/ipcalc.js` (yeni): saf hesaplar. Gent ve Lindley sıkıştırma yükü, `p_max`, kenar boss'unun 1-B yerleşimi,
  ısı artışı.
- `web/js/design.js`: kullanımdan yol, fiş bölgesi ve kenar boss'u için kavite büyümesi, kenar boss'ları
  (`cornerBosses` dizisinde `edge: true`), yeni ve güncellenen kurallar.
- `web/js/dfm/instant.js`: `portUsage` ve `sideRoom` anahtarları. Kullanıcının seçtiği kullanım korunur.
- `web/js/design-ui.js` + `web/index.html` + `web/js/checklist.js`: kullanım seçimi, ısı yükü girdisi, yeni
  düzeltmeler, `usageAll` proje alanı.
- `tools/corpus.ps1` (yeni): matris koşusu ve `docs/KORPUS.md`.

**Tech Stack:** Derleme adımı olmayan ES modülleri, three.js, replicad/OCCT WASM. Birim testleri
`web/test/catalog.html` içindedir ve `tools/testpage.ps1` ile görünmez Edge'de koşar. Uygulamanın tamamı
`tools/selftest.ps1` ile koşar. PowerShell 5.1 ve perl var; Node ve Python yok.

**Spec:** `docs/superpowers/specs/2026-12-05-ip-port-usage-design.md` (literatür: `docs/IP65-LITERATUR.md`)

## Global Constraints

- Kullanım → yol (spec §4.1): `none` → yok, `service` → `lid`, `cable` → `gland`, `field` → `panel`, `access` →
  `cover`, `open` → `open`. Saklama `portOverrides[key].usage`.
- Eski alan çevirisi: `seal` panel → field, gland → cable, cover → access, open → open; `enabled === false` → none.
- Kullanım yalnız `options.sealing` varken geçerlidir. IP'siz tasarım V2.10 ile birebir aynı kalır.
- Varsayılan sırası (spec §4.2):
  1. rf → field.
  2. Kablo ucu → cable.
  3. Güç portu: DC jak → cable. DC jak ve kablo ucu yoksa ilk USB cihaz portu (USB-C > mikro-B > mini-B > USB-B) →
     cable. En çok bir güç portu seçilir.
  4. Diğerleri → none.
- Fiş tablosu değerleri spec §4.3 tablosundan aynen alınır.
  - Genel yedek: kesit + kenar başına 2 mm, `len` 30, `cable_d` 5 (hepsi V).
  - Kavrama derinliği `reach = len − 10` (V).
- Rakor sıkma aralıkları `toolbox/panel-parts.json`'dan okunur: M12 3,5–7, M16 4,5–10, M20 7–13, M25 9–17.
  - Komşu rakor eşiği `e + 3` mm (V). `e = af·2/√3`, `panel.js` `panelData().e` ile aynıdır.
  - Eksenden kayabilecek rakorun fiş bölgesine 10 mm (V) bükme payı eklenir.
- Sıkıştırma:
  - `E_s = 0,0981·(56 + 7,62336·S)/(0,137505·(254 − 2,54·S))`.
  - `q = E_s·d·(1,25·ε^1,5 + 50·ε^6)`.
  - `I = b·t³/12`.
  - `p_max = ⌊(384·E·I·d·(ε_nom − ε_min)/q)^(1/4)⌋`.
  - `squeeze_min` 0,10, Al 6061 modülü 68 900 MPa. Modülsüz malzemede 1500 MPa kullanılır ve bildirilir. O-ring
    malzemelerinde `shore: 70`.
  - Beklenen değerler: PETG 37 mm, Al 97 mm (IP65, b = t = 4 mm).
- Isı: `ΔT = 0,21·Q/A + 0,6`. A, dış yüzey alanıdır (m²). `T_iç = tempMax + ΔT`; sınır `max_service_temp_c`.
- RF uzak durma mesafesi 15 mm (`RF_KEEPOUT`).
- Anlık DFM kullanım değiştiren düzeltmeyi yalnız varsayılan kullanımdaki portta uygular. Kullanıcı seçimi şunlardan
  biridir: `usage`, `seal`, `enabled === false`, `add` ya da `usageAll`.
- Her hata kuralının uygulanabilir bir düzeltmesi vardır. Hiçbir eşik bir karta göre ayarlanmaz.
- Sürüm `0.32.0 (V2.11)`.
- Metinler Türkçedir; ondalık ayırıcı virgüldür (`f()`). Kaynaksız değerler (V) ile işaretlenir. Katalogda her
  kuralın en az bir kaynağı vardır.
- **Kullanıcı süreci:**
  - Görev başına commit yok. Tek sürüm commit'i kullanıcı "Evet, yayınla" deyince `main` üzerinde yapılır.
  - Alt ajan çalıştırılmaz. Son inceleme öz-incelemedir.
  - Commit öncesinde dört tarama yapılır: STEP, kişisel bilgi deseni (yalnız komut satırında), eklenen satırlarda ad,
    yerel yol. Commit e-postası noreply olmalıdır.
- **Satır sonları:** çalışma ağacı CRLF'dir (`core.autocrlf=true`). Düzenlenen ya da yeni oluşturulan her kaynak ve
  belge dosyasından sonra `perl "<SP>/crlf.pl" <dosya>` çalıştırılır. Plan ve spec dosyaları LF kalır.
- **Test komutu:** `powershell -NoProfile -ExecutionPolicy Bypass -File tools/testpage.ps1`.
  - Başlangıç durumu 579/0/145'tir.
  - Geçti sayılması için çıktıda `"fail":0` görülmelidir.

## Review Focus

1. DC jak + USB-C + klemensli kartta yalnız DC jak güç portu olur; klemens cable, USB-C none kalır. Sonuç aynı girdide
   hep aynıdır (aile önceliği, sonra en küçük parça kimliği). Test Task 1'de.
2. Kenar boss'u şeridi bir bileşenle tamamen kapanırsa IP-CLAMP-PITCH, `wall` düzeltmeli bir uyarı verir. Boss
   açıklığın, bileşenin ya da fiş bölgesinin içine konmaz. Test Task 7'de.
3. Eski projedeki `seal` ve `enabled:false` alanları, eşdeğer `usage` ile aynı geometriyi verir. Test Task 2'de.
4. Kullanıcının seçtiği kullanımı ya da `usageAll` senaryosunu anlık DFM hiç değiştirmez; geometrik düzeltmeleri yine
   uygular. Test Task 5'te.
5. IP'siz tasarımda kullanım, fiş bölgesi, kenar boss'u ve ısı kuralı devreye girmez; çıktı V2.10 ile aynıdır. Test
   Task 2'de ve Task 7'de.

---

### Task 1: Kullanım modeli ve aile tespiti (`ipport.js`)

**Files:**
- Modify: `web/js/ipport.js` (sabitler 9–32, `defaultSealPath`, `sealPathOf`)
- Test: `web/test/catalog.html`. Yeni blok `// ---------- V2.11 ...`, satır 2847'de biten bloğun ardına eklenir.
  Bloğun kendi yardımcıları V2.9 bloğundaki gibi tanımlanır: `boxMesh`, `anOf`, `run`, `portOf`, `fdOf`, `ovOf`.

**Interfaces:**
- Produces:
  - `USAGES = ['none','service','cable','field','access','open']` (dondurulmuş dizi).
  - `USAGE_LABEL = { none: 'Kullanılmıyor', service: 'Servis (kapak açılarak)', cable: 'Kalıcı kablo', field: 'Sahada tak-çıkar', access: 'Dışarıdan servis', open: 'Açık (IP yok)' }`.
  - `USAGE_PATH = { none: null, service: 'lid', cable: 'gland', field: 'panel', access: 'cover', open: 'open' }`.
  - `SEAL_PATHS = ['lid','panel','gland','cover','open']`. `SEAL_PATH_LABEL` dizisine `lid: 'Kapak açılarak'` eklenir.
  - `connectorFamily(name: string): string|null`. Dönüş `'rf'|'terminal'|'dc'|'usb-c'|'micro-b'|'mini-b'|'usb-a'|'usb-b'|'rj45'|'micro-hdmi'|'hdmi'|'audio'|'sd'|null` olur.
  - `powerPartId(parts: {id,name,isBoard}[]): id|null`
  - `defaultUsage(name: string, partId, powerId): string`
  - `usageOf(port: {key,name,partId}, overrides: Map|null, ctx: {powerId, usageAll}): { usage: string, auto: boolean }`
  - `isUserUsage(ov: object|undefined, usageAll: string|null): boolean`. Şu durumlarda true döner: `usageAll`
    verilmiş, `ov.usage` geçerli, `ov.seal` eski yollardan biri, `ov.enabled === false` ya da `ov.add`.
  - `usageChoices({ name, partId, powerId }): { id, label, isDefault, note }[]`. `field` seçeneğinin notu, aile rf
    değilse "bu aile için IP67 panel parçası yok; panel deliğini girin" olur.
- `defaultSealPath` ve `sealPathOf` Task 10'a kadar eski arayüz için kalır, böylece uygulama her adımda yüklenir.
  `design.js` Task 2'de bunları bırakır. Task 10'da çağıran kalmayınca ikisi de silinir.

Aile düzenli ifadeleri büyük-küçük harfe duyarsızdır ve sırayla denenir; ilk eşleşen kazanır:

| Aile | Düzenli ifade |
|---|---|
| null (SMx diyot) | mevcut `DIODE_RE` |
| `rf` | mevcut `RF_RE` |
| `terminal` | mevcut `CABLE_RE` |
| `dc` | `dc[_-]?(barrel\|jack\|power)\|barrel[_-]?jack\|power[_-]?jack` |
| `usb-c` | `type[_-]?c([^a-z]\|$)\|usb[_-]?c([^a-z]\|$)` |
| `micro-b` | `micro[_-]?usb\|usb[_-]?micro` |
| `mini-b` | `mini[_-]?usb\|usb[_-]?mini` |
| `usb-a` | `usb[_-]?a([^a-z]\|$)\|type[_-]?a([^a-z]\|$)` |
| `usb-b` | `usb[_-]?b([^a-z]\|$)\|type[_-]?b([^a-z]\|$)` |
| `rj45` | `rj-?45\|8p8c\|ethernet` |
| `micro-hdmi` | `micro[_-]?hdmi\|hdmi[_-]?(micro\|d)([^a-z]\|$)` |
| `hdmi` | `hdmi` |
| `audio` | `audio\|3[._]5[_-]?mm\|trrs\|phone[_-]?jack` |
| `sd` | `micro[_-]?sd\|sd[_-]?card\|tf[_-]?card` |

`usageOf` önceliği:
1. Geçerli `ov.usage`.
2. Eski `ov.seal` çevirisi.
3. `ov.enabled === false` → none.
4. `ov.add` → access. Kullanıcı açıklık istemiştir, bu yüzden `auto: false` olur (B).
5. `usageAll`.
6. Varsayılan (`auto: true`).

Geçersiz bir `usage` değeri yok sayılır.

- [ ] **Step 1: Testleri yaz.** Fonksiyonlara `ipMod.<ad>` ile erişilir.

```js
const FAM = [['USB_C_Receptacle','usb-c'],['USB_C_Power','usb-c'],['Micro_USB_B','micro-b'],['Mini_USB_B_STLINK','mini-b'],
  ['USB_B_Receptacle','usb-b'],['USB_A_Dual_Stack_1','usb-a'],['RJ45_Ethernet','rj45'],['Micro_HDMI_0','micro-hdmi'],
  ['HDMI_A_Receptacle','hdmi'],['Audio_Jack_3.5mm','audio'],['DC_Barrel_Jack_2.1x5.5','dc'],['TerminalBlock_2P_5.08','terminal'],
  ['SMA_Edge_Mount','rf'],['microSD_Card_Socket','sd'],['D_SMA','null'],['LED_0603','null'],['PinHeader_2x20_GPIO','null'],['ESP32_WiFi_PCB_Antenna','null']];
check('v211: connectorFamily örnek adları', FAM.every(([n, f]) => String(ipMod.connectorFamily?.(n)) === f), J(FAM.map(([n]) => ipMod.connectorFamily?.(n))));
const P = (...a) => a.map(([id, name]) => ({ id, name }));
check('v211: güç portu: klemens varsa yok; DC jak USB\'den önce; USB-C > mikro-B; en küçük kimlik; USB-A asla',
  ipMod.powerPartId?.(P([3,'USB_C_Receptacle'],[4,'TerminalBlock_2P'])) === null &&
  ipMod.powerPartId(P([3,'USB_B_Receptacle'],[5,'DC_Barrel_Jack'])) === 5 &&
  ipMod.powerPartId(P([3,'USB_C_Power'],[4,'TerminalBlock_2P'],[5,'DC_Barrel_Jack'],[6,'DC_Jack_2'])) === 5 &&
  ipMod.powerPartId(P([7,'Micro_USB_B'],[3,'USB_C_Power'],[4,'USB_A_Dual'])) === 3 &&
  ipMod.powerPartId(P([2,'USB_A_x'])) === null);
```

Ek test `v211: usageOf`: aşağıdaki girdilerin `usage` ve `auto` değerleri tek tek beklenen değerle eşleşmelidir.

| Girdi | Beklenen `usage` | Beklenen `auto` |
|---|---|---|
| SMA | field | true |
| klemens | cable | true |
| güç portu | cable | true |
| USB-A | none | true |
| LED | none | true |
| `{usage:'service'}` | service | false |
| `{seal:'cover'}` | access | — |
| `{seal:'gland'}` | cable | — |
| `{seal:'panel'}` | field | — |
| `{seal:'open'}` | open | — |
| `{enabled:false}` | none | — |
| `{usage:'none', seal:'cover'}` | none | — |
| `{add:true}` | access | false |
| `usageAll:'service'`, override yok | service | false |
| `usageAll:'service'`, `{usage:'cable'}` | cable | — |
| `{usage:'xyz'}` | varsayılan | — |

Ek test `v211: isUserUsage`: üç durum kontrol edilir.
- `isUserUsage({enabled:true}, null) === false`
- `isUserUsage({plug:'table'}, 'access') === true`
- `isUserUsage({seal:'open'}, null) === true`

Ek test `v211: usageChoices`: altı seçenek döner. Varsayılan tam olarak biridir. HDMI için `field` notu boş değildir,
SMA için boştur.

- [ ] **Step 2: Koş, kırmızı olduğunu gör.**
  - Komut: test komutu.
  - Beklenen: v211 testleri FAIL (fonksiyonlar yok).
- [ ] **Step 3: `ipport.js`'te yukarıdaki imzaları uygula.**
  - `powerPartId` önce DC jak ailesinde en küçük kimliği döner.
  - DC jak yoksa ve `terminal` varsa null döner.
  - İkisi de yoksa `['usb-c','micro-b','mini-b','usb-b']` sırasıyla ailede en küçük kimliği döner. `isBoard` parçalar
    atlanır.
- [ ] **Step 4: Koş.** Beklenen: `"fail":0`.
  - `SEAL_PATHS` dizisini sayan eski bir test varsa, beklentisi `'lid'` ile güncellenir.
  - Diğer bütün testler yeşil kalır.

### Task 2: Kullanımı tasarıma bağla, eski testleri taşı

**Files:**
- Modify: `web/js/design.js`
  - Import satırı 31.
  - `portPath` (623–625).
  - İçeri alma (630–646).
  - `cornerPad` doluluk sayımı (657–668).
  - İçeri alınan port kaydı (~818–830).
  - Port döngüsü (`enabled`, `sealPath`, `cut`; 833–862).
  - PORT-CROSS-CLOSED (2602–2606).
  - IP-PORT-SEAL ve IP-PORT-PANEL (3025–3050).
  - Rapor (3175).
- Modify: `web/js/checklist.js:6,121-142` (başlıkta `USAGE_LABEL[pt.usage]`; `lid` ve `none` metinleri)
- Modify: `web/js/dfm/catalog.js` (yeni kural `IP-PORT-USAGE`, bilgi)
- Test: `web/test/catalog.html`

**Interfaces:**
- Consumes: Task 1 (`usageOf`, `USAGE_PATH`, `USAGE_LABEL`, `powerPartId`, `connectorFamily`, `defaultUsage`).
- Produces:
  - `design.ports[i].usage` (IP yoksa null) ve `.usageAuto`.
  - `.seal = USAGE_PATH[usage]`. none ve IP'siz tasarımda null.
  - İçeri alınan kayıt: `auto: 'usage'`, `usage`.
  - `design.sealing.ports[i]`: `{ key, partId, name, path, usage, auto }`.
  - `design.js` içinde: `usageCtx = { powerId: seal ? powerPartId(analysis.parts) : null, usageAll: options.usageAll ?? null }`.
  - `portUsage(key, name, partId)` IP'de `usageOf` sonucunu, değilse null döner.
- Kurallar:
  - IP'de `enabled = usage !== 'none'`.
  - `cut = !seal || path === 'cover' || path === 'open'`.
  - Taşan parça, taşan kenarlarının hiçbirinde `cut` kullanımı yoksa IP'de içeri alınır.
  - `cornerPad` doluluğunda IP'de yalnız `cut` kullanımlı kenarlar sayılır.
  - İçeri alınan parçanın port kaydı, none dışındaki her kullanımda eklenir.
- Düzeltmeler:
  - IP-PORT-SEAL: `[{key:'portUsage', value:`${k}|access`, label: USAGE_LABEL.access}]`. Varsayılan kullanım open ve
    access dışındaysa o da eklenir.
  - IP-PORT-PANEL (field, parça yok): `[{key:'portEdit', label:'Veri gir'}, {key:'portUsage', value:`${k}|cable`, label:'Kalıcı kabloya çevir'}]`.
  - IP'deki PORT-CROSS-CLOSED: `portUsage` → access.
- `IP-PORT-USAGE` (info) tek bulgudur. İçinde her IP portu için `<ad> (<kenar>): <etiket>[ · varsayılan]` yazar.
  Porta dönüşmemiş konnektör ailesi parçaları `portCandidates` kenarıyla eklenir.
  - Kaynaklar: `S.element` ve yeni `S.wevolver`.
  - `S.wevolver`: URL `docs/IP65-LITERATUR.md` §9'daki [Wevolver] girdisinden.

- [ ] **Step 1: Yeni testleri yaz.** Test kartı 80 × 50'dir. Klemens tanımı:
  `{ name:'TerminalBlock_2P_5.08', box:{min:[72,20,1.6],max:[80,30,11.6]}, edges:[{side:'+X',kind:'near',value:0}] }`.
  - `v211: tek USB-C güç portu → cable`: `portOf(L).usage==='cable'` ve `usageAuto`. Kesim (`cutouts`) yoktur. Panelde
    `portKey===K` olan bir `gland` vardır.
  - `v211: klemens varken USB-C none`: `-X`'te kesim yoktur ve USB'nin `enabled===false`'tur. `IP-PORT-USAGE` metni
    `USB_C_Receptacle (-X): Kullanılmıyor · varsayılan` içerir.
  - `v211: usage access = V2.9 kapak`: `seal==='cover'`, kesim 1 adet, `design.sealing.covers.length===1`.
  - `v211: eski seal:'cover' ile usage:'access' aynı geometri`:
    `J(La.design.geometry.cutouts)===J(Lb.design.geometry.cutouts)`. Aynısı `{enabled:false}` ile `{usage:'none'}`
    için de geçerlidir (Review Focus 3).
  - `v211: taşan USB-C none → içeri alınır`: `usbOver` ve klemens kullanılır. `enclosed`'da `partId 3` ve
    `auto==='usage'` vardır. `PORT-CROSS-CLOSED` yoktur.
  - `v211: IP'siz tasarımda usage yok sayılır`: `sealing:null` ve `ovOf(K,{usage:'none'})` ile kesim, override'sız
    tasarımla aynıdır. Portun `usage===null` olur (Review Focus 5).
- [ ] **Step 2: Koş.** Beklenen: yeni testler FAIL.
- [ ] **Step 3: `design.js` ve `checklist.js`'yi yukarıdaki kurallarla değiştir.** Katalogda `IP-PORT-USAGE` ve
  `S.wevolver` tanımlanır.
- [ ] **Step 4: Eski testleri taşı.**
  - Yeni testler geçtikten sonra suite koşulur.
  - Kırmızı kalan v29/v210 ve IP kontrol listesi testlerinden (2348–2850, 3241–3255) eski varsayılana dayananlar
    taşınır. Bunlar USB-C/LED → cover varsayılanına dayanan testlerdir.
    - İlgili porta `usage: 'access'` eklenir: `ovOf(K, { usage: 'access', ...önceki })`.
    - `fix.key === 'portSeal'` beklentisi `'portUsage'` olur. `|cover` değerleri `|access` olur.
    - Kontrol listesi başlığı beklentisi `Dışarıdan servis` olur.
  - Başka beklenti değişmez. Bunun dışındaki her kırmızı test bir regresyondur; systematic-debugging ile çözülür.
- [ ] **Step 5: Koş.** Beklenen: `"fail":0`. Toplam, 579 artı yeni test sayısıdır.

### Task 3: Fiş zarfı aile tablosu, PORT-PLUG uyarısı, `reach = len − 10`

**Files:**
- Modify: `web/rules/plugs.json` (yeniden yazılır)
- Modify: `web/js/ipport.js` (`plugEnvelope`)
- Modify: `web/js/design.js`
  - `plugEnv` hesabı (~851).
  - PORT-RECESS, PORT-PLUG, PORT-PLUG-REACH (2758–2790).
- Modify: `web/js/dfm/catalog.js` (PORT-PLUG düzeyi `warn` olur, metin; PORT-PLUG-REACH metni)
- Test: `web/test/catalog.html`

**Interfaces:**
- Produces: `plugs.json` biçimi `{ version: 2, grip_min: 10, generic: { pad: 2, len: 30, cable_d: 5 }, types: [{ id, label, w, h, len, cable_d, v, source }] }`.
  - `id`, `connectorFamily` kimliğidir. `match` alanı kalkar; aile tek yerde, kodda tespit edilir (B: aynı bilginin iki
    kopyası olmasın).
  - `v: true` değeri, zarfın (w × h) varsayım olduğunu gösterir. `len` ve `cable_d` değerleri microSD dışında hep
    varsayımdır; bu, `note` alanında yazılır.
  - Satırlar spec §4.3 tablosundan aynen alınır:
    - usb-c ve sd: `v: false`, kaynaklı.
    - diğerleri: `v: true`.
    - sd: `cable_d: null`.
- Produces: `plugEnvelope(name, ov, plugs, secW, secH)` → `{ id, w, h, len, cable_d, reach, v, generic, source }` ya da null.
  - Kullanıcı ölçüsü (`plugW > 0 && plugH > 0`) kazanır: `id:'user'`. `ov.plugLen` ve `ov.cableD` alanları
    isteğe bağlıdır.
  - Sonra aile satırı gelir. Yoksa genel yedek kullanılır: `w = secW + 2·pad`, `h = secH + 2·pad`, `generic: true`,
    `v: true`.
  - `plugs` null ise genel yedek koddaki sabitlerle (2, 30, 5) hesaplanır.
  - `reach = len − (plugs?.grip_min ?? 10)`.
- `design.js` davranışı:
  - PORT-PLUG yalnız IP'de, `cover` yolunda, `plugOpen` iken ve zarf `v` ya da `generic` ise `warn` verir.
  - Düzeltmeler: `[{key:'portEdit', value:k, label:'Fiş ölçüsü gir'}, {key:'portUsage', value:`${k}|service`, label:'Servise çevir'}]`.
  - Eski "zarf bilinmiyor" hata dalı kalkar.
  - PORT-PLUG-REACH sınırı `plugEnv.reach` olur. Yol değiştirme düzeltmesi `portUsage` service olur.

- [ ] **Step 1: Testleri yaz.** `plugsTable` V2.9 bloğundaki gibi yüklenir.
  - `plugEnvelope('USB_C_Receptacle',{},plugsTable,8.94,3.26)` → `id 'usb-c'`, `w 12.35`, `h 6.5`, `len 25`, `reach 15`, `v false`.
  - `plugEnvelope('HDMI_A',{},plugsTable,15,6)` → `w 21`, `h 11`, `v true`.
  - `plugEnvelope('Weird_Conn',{},plugsTable,8,3)` → `generic true`, `w 12`, `h 7`, `len 30`, `reach 20`.
  - `plugEnvelope('X',{plugW:13,plugH:7,plugLen:20},plugsTable,8,3)` → `id 'user'`, `reach 10`.
  - Tasarım, gömük ve access kullanımlı HDMI: `PORT-PLUG` düzeyi `warn`. Düzeltme anahtarları `['portEdit','portUsage']`.
    Açıklık eni ≥ 21 mm.
  - Tasarım, gömük ve access kullanımlı USB-C: PORT-PLUG yok.
  - REACH, USB-C access: ön yüz 16 mm gömükse hata, sınır 15. 6 mm gömükse REACH yok.
  - Tablo yokken (`plugs:null`) aynı USB-C: PORT-PLUG `warn` (genel yedek).
- [ ] **Step 2: Koş.** Beklenen: yeni testler FAIL.
- [ ] **Step 3: `plugs.json`, `plugEnvelope` ve `design.js`'yi uygula.** `RULES['PORT-PLUG'].level` `'warn'` olur.
- [ ] **Step 4: Eski testleri taşı.** Eski v29 PORT-PLUG, REACH (sınır 5) ve "tablo yokken hata" testlerinin
  beklentileri yeni sınırlara çevrilir (uyarı, `len − 10`).
- [ ] **Step 5: Koş.** Beklenen: `"fail":0`.

### Task 4: Rakor ölçüsü, fiş bölgesi ve `service` yolu

**Files:**
- Modify: `web/js/ipport.js`: `glandSizeFor`, `glandNote`; `panelTypeFor` imzası.
- Modify: `web/js/design.js`
  - İçeri almadan sonra, `cornerPad`'den önce yeni blok (~646).
  - `autoPanel` (2126–2133).
  - BOM.
  - `cavity` raporu (3118).
- Modify: `web/js/drawing.js` (~852, montaj notları)
- Modify: `web/js/dfm/catalog.js` (yeni `IP-PLUG-ZONE`, bilgi)
- Test: `web/test/catalog.html`

**Interfaces:**
- Consumes: Task 1 (`usageOf`, `connectorFamily`). Task 3 (`plugEnvelope`).
- Produces:
  - `glandSizeFor(cableD: number, glandType): string|null`. Sıkma aralığı `cableD`'yi içeren en küçük ölçüyü döner.
    Hiçbiri içermiyorsa null döner.
  - `panelTypeFor(name, path, cableD?)`:
    - `gland` yolunda XT → M16 (bugünkü).
    - Diğerlerinde `glandSizeFor(cableD ?? 5)`.
    - Uymazsa en büyük ölçü.
  - `glandNote(ports): string|null`. Herhangi bir portta `glandThrough === false` ise şu metni döner: "Kablo önce
    rakordan geçirilir, fiş sonra takılır (sahada takılan fiş) ya da bölünebilen kablo girişi kullanılır."
  - `design.plugZones = [{ key, name, side, usage, depth, grow, a0, a1 }]`. `a0`–`a1`, zarf kesitinin duvar
    boyunca aralığıdır (Task 7 engel olarak kullanır).
  - Kalabalık kenarda rakorların `pref.u` değerleri eşit aralıkla dağıtılır. Merkez, konnektör orta noktalarının
    ortalamasıdır; aralık `e_max + 3` (V) olur. `planPanel` bu tercihlere en yakın geçerli yeri arar. Dikey kayma
    bugünkü aramadadır.
  - `design.cavity.plugZone = { kenar: mm }`.
  - `port.glandThrough` (cable yolunda): `hypot(env.w, env.h) <= clamp[1]`. Değer karşılaştırması rakorun açık
    deliğiyle (sıkma aralığının üstü) yapılır (B: spec'teki "rakor deliği", fişin geçtiği conta deliğidir).
- Fiş bölgesi algoritması: yalnız IP'de çalışır, kavite, kenar ve parça başına hesaplanır.

```
derinlik = env.len
         + (cable ? rakor.inner : 0)
         + (field ? panel parçası inner ?? 0 : 0)
         + (cable && kenarKalabalık ? 10 : 0)
gereken  = (ön yüz + yön·derinlik) − iç duvar düzlemi
kenar    → max(gereken)
```

  - Uygulanan kullanımlar: `service`, `cable` ve rf olmayan `field` (rf field bugünkü gibi kalır).
  - Ön yüz, parça kutusunun o kenardaki ucudur.
  - Kenar kalabalığı: o kenardaki cable portlarının konnektör orta noktaları arasında `< e_max + 3` olan bir çift
    varsa kenar kalabalıktır.
  - Kavite `insertRoom` gibi büyütülür. `IP-PLUG-ZONE` bilgisi kenar başına büyümeyi ve nedenini yazar.
  - Kaynaklar: yeni `S.phoenixCes` ve `S.icotek` (literatür §9).

- [ ] **Step 1: Testleri yaz.**
  - `glandSizeFor(4.5, glandType)==='M12'`, `glandSizeFor(8, glandType)==='M16'`, `glandSizeFor(12, glandType)==='M20'`, `glandSizeFor(20, glandType)===null`.
  - Tasarım, `ovOf(K,{usage:'service'})` ve kenara dayalı USB-C: kesim yok, `seal==='lid'`.
    `design.cavity.min[0] <= usb.box.min[0] − 25 + 1e-6`. Fiş bölgesi `{side:'-X', usage:'service', depth:25}`.
  - Tasarım, varsayılan cable USB-C: `cav.min[0] <= usb.box.min[0] − 32 + 1e-6` (25 + M12 `inner` 7). Port
    `glandThrough===false`. `glandNote(design.ports)` metni boş değil.
  - Aynı kenarda orta noktaları 10 mm aralıklı iki cable USB-C (ikinci kimlik `usage:'cable'` ile): derinlik
    25 + 7 + 10.
  - SMA field: fiş bölgesi yok, kavite bugünkü (V2.10) ölçüde.
- [ ] **Step 2: Koş.** Beklenen: FAIL.
- [ ] **Step 3: `ipport.js`, `design.js` (blok + `autoPanel` ölçüsü + BOM satırı) ve `drawing.js`'yi uygula.**
  `drawing.js`'de montaj notlarına `glandNote` eklenir. Bu, `insertNote` ile aynı listedir.
- [ ] **Step 4: Koş.** Beklenen: `"fail":0`.

### Task 5: Geri düşme merdiveni, `sideRoom` ve anlık DFM politikası

**Files:**
- Modify: `web/js/ipport.js` (`planCovers`: başarısız kayda `needFloor` ve `needEdge`)
- Modify: `web/js/design.js`
  - `options.sideRoom`: `insertRoom` bloğunun ardından.
  - IP-COVER-FIT (3051–3081).
  - Rapor `cavity.sideRoom`.
- Modify: `web/js/panel.js` (~470: `autoFail` olan `autoPort` öğesine `fixes`)
- Modify: `web/js/dfm/instant.js`
  - `INSTANT_KEYS`, `INSTANT_COST`.
  - `instantBase.sroom`, `cloneSpec`, `specKey`, `instantOptions`.
  - `moveSlot`, `applyMove`, uygulandı denetimi.
- Test: `web/test/catalog.html`

**Interfaces:**
- Produces: `planCovers` `fails[i]` iki alan kazanır.
  - `needFloor: number|null`: `lim.z0 − rect.z0`, yan düzenden.
  - `needEdge: {side, mm}|null`: taşan uç `a0`'da ise `along` ekseninin `-` kenarı, `a1`'de ise `+` kenarı.
    `mm = taşma`.
- Produces: `options.sideRoom: { kenar: mm }` (0,1'e yuvarlı). Kaviteyi `insertRoom` gibi uzatır.
  `design.cavity.sideRoom` raporlanır.
- Produces: düzeltme anahtarları.
  - `{key:'sideRoom', value:'<kenar>|<mm>'}`.
  - `{key:'portUsage', value:'<partId>|<kenar>|<kullanım>'}`.
- IP-COVER-FIT düzeltmeleri (spec §4.5):

| Neden | Düzeltme 1 | Düzeltme 2 |
|---|---|---|
| floor | `{key:'standoffHeight', value: ceil01(p.standoffHeight + needFloor)}` | `portUsage` service |
| edge | `sideRoom` `needEdge.side`, `ceil01(mm)` | `portUsage` service |
| top | `topClearance` (bugünkü) | `portUsage` service |
| overlap | çakışan `open` porta `portUsage` access ("Kapağa kat") | `portUsage` service |

- `panel.js`: `autoFail` olan `autoPort` öğesinde `fixes = [topClearance?, sideRoom, portGland?]`.
  - `portGland` yalnız kullanıcının seçtiği `glandSize`, kablo çapına uyan en küçük ölçüden büyükse eklenir:
    `{key:'portGland', value:'<partId>|<kenar>|<ölçü>', label:'<ölçü> rakor'}`.
  - `portGland` arayüz düğmesidir, `INSTANT_KEYS`'e girmez.
  - `sideRoom` kenarı: `pref.u ≥ 0` ise yüzün `along` ekseninin `+` kenarı, değilse `-` kenarı.
  - `sideRoom` değeri: `ceil01(E + 1)`.
  - `design.js` bu `fixes` listesini bulguya geçirir.
- `instant.js`:
  - `INSTANT_KEYS += ['portUsage','sideRoom']`.
  - `INSTANT_COST.usage = 3`.
  - `portUsage`: `isUserUsage(basePort, ctx.options?.usageAll)` ise null döner. Kullanıcının portu
    `ctx.basePorts`'tan okunur. Aksi halde `n.ports[k].usage = u` olur.
  - `sideRoom`: `n.sroom[side] = mm`. Kontrol `insertRoom` ile aynıdır.
  - `specKey` port demetine `v.usage ?? null` ve `sortedObj(s.sroom)` ekler.
  - `instantCost`: `usage` değişen her port için `INSTANT_COST.usage`, her `sroom` kenarı için `other`.

- [ ] **Step 1: Testleri yaz.**
  - `planCovers` (sentetik çerçeve): tabana taşan açıklık → `reason 'floor'` ve `needFloor` ≈ beklenen. `aMin`'e
    yakın açıklık → `reason 'edge'`, `needEdge.side` (`-X` yüzü için `-Y`) ve `mm` ≈ beklenen.
  - Tasarım, alçak access USB-C: IP-COVER-FIT `fixes[0].key==='standoffHeight'`, `fixes[1].key==='portUsage'`.
  - Tasarım: `options.sideRoom {'-Y':3}` → `design.cavity.min[1]` 3 mm küçülür ve `cavity.sideRoom['-Y']===3`.
  - `applyMove(ctx{basePorts:[[K,{usage:'access'}]]}, s, {key:'portUsage', value:`${K}|service`})===null`.
    `basePorts:[]` ile `n.ports[K].usage==='service'` olur. `ctx.options.usageAll='access'` ile null olur
    (Review Focus 4). `specKey` iki durumu ayırır. `instantCost` +3 olur.
  - `applyMove sideRoom '-Y|2.34'` → `n.sroom['-Y']===2.3`. `'Q|2'` → null. `instantOptions(...).sideRoom` birleşir.
  - Kalabalık rakor (kısa duvarda üç cable portu): PNL bulgusunun düzeltmelerinde `sideRoom` vardır.
- [ ] **Step 2: Koş.** Beklenen: FAIL.
- [ ] **Step 3: Uygula.**
- [ ] **Step 4: Koş.** Beklenen: `"fail":0`.

### Task 6: `runInstant` uçtan uca: kullanıcı kullanımı korunur

**Files:** Test: `web/test/catalog.html` (yalnız test; Task 5 kodunu doğrular)

- [ ] **Step 1: Test yaz.** `v211: Anında, kullanıcının access seçtiği alçak USB-C'de kullanımı değiştirmez, standoffHeight ile çözer`.
  - `runInstant` sonucu `decisions` içinde `portUsage` hamlesi yoktur.
  - `after.errors===0`.
  - Aynı kart varsayılan kullanımda (override yok) da `after.errors===0` olur.
- [ ] **Step 2: Koş.** Beklenen: PASS (Task 5 ile). FAIL olursa systematic-debugging uygulanır.

### Task 7: Kapak sıkıştırma fiziği ve kenar boss'ları

**Files:**
- Create: `web/js/ipcalc.js`
- Modify: `web/rules/sealing.json`: her seviyeye `squeeze_min: 0.10` eklenir, `max_clamp_pitch` kaldırılır.
- Modify: `web/rules/orings.json`: her malzemeye `shore: 70`.
- Modify: `web/rules/cnc/al6061.json`: `tensile_modulus_mpa: 68900`, kaynak notuyla.
- Modify: `web/js/design.js`
  - `p_max` erken hesaplanır (`lidT`'den sonra).
  - Kenar boss'u kavite büyümesi `sideRoom`'dan sonra yapılır.
  - Kenar noktaları port döngüsünden sonra, dil planından önce (~900) yerleştirilir.
  - Dil aralıklarından boss aralıkları çıkarılır (~922–990).
  - Boss bloğu (1615–1640).
  - BOM `where` alanı.
  - IP-CLAMP-PITCH (3000–3018).
  - Kapak `pitchMax` (2005, 3093–3096).
- Modify: `web/js/cad-worker.js` (282–290, 1296–1300): `c.block` kullanılır. `edge` boss tedavi yolunda `plain()` ile
  yapılır.
- Modify: `web/js/drawing.js:553`: `c.edge` için `kenar boss` etiketi.
- Modify: `web/js/dfm/catalog.js`: IP-CLAMP-PITCH metni ve kaynakları; güven `medium`.
  - Yeni kaynaklar: `S.lindley`, `S.gent`, `S.appleRubber`.
- `web/` altında `max_clamp_pitch` aranır (`grep -rn max_clamp_pitch web`). Kalan her kullanım `p_max`'a çevrilir.
- Test: `web/test/catalog.html`

**Interfaces:**
- Produces (`ipcalc.js`):
  - `gentModulus(shoreA): number`: MPa.
  - `lindleyLoad(Es, d, eps): number`: N/mm.
  - `clampPitchMax({ E, b, t, d, eps, epsMin, shore }): number`: mm, aşağı yuvarlanır.
  - `lidModulus(rules): { E, assumed }`.
  - `planEdgeSpots({ a0, a1, pMax, minSep, blocked }): { spots: number[], maxGap: number, ok: boolean }`.
  - `thermalRise(Q, A): number`.
  - `areaForRise(Q, dT): number`. Hesap `0,21·Q/(dT − 0,6)`; `dT ≤ 0,6` ise `Infinity`.
- Boss nesnesi:
  - `{ ..., edge?: true, side?, block: { min:[x,y], max:[x,y] } }`.
  - Köşe boss'unun `block` alanı bugünkü dikdörtgendir.
  - Kenar boss'unun `block` alanı duvar boyunca `od` eninde, duvar düzleminden boss merkezine uzanır.
  - Vidalar `role: 'corner'` ve `edge: true` taşır.
- `planEdgeSpots`:
  1. `a1 − a0 ≤ pMax` ise sonuç boştur.
  2. Değilse `n = ⌈(a1−a0)/pMax⌉ − 1` eşit nokta denenir. Hepsi serbestse onlar alınır.
  3. Değilse açgözlü yerleşim yapılır. Her adımda `(prev + minSep, prev + pMax]` içindeki en uzak serbest nokta
     seçilir. Engel aralıkları açıktır; aralığın alt ucu serbesttir.
  4. Yer yoksa sonraki serbest noktaya atlanır ve aralık ihlal olarak kalır.
  5. Dönüş: `maxGap` ve `ok = maxGap ≤ pMax`.
- `design.js` kenar boss'u (yalnız IP + `cplan`):
  - Sanal uçlar: `a0 = u0 − ek/2`, `a1 = u1 + ek/2`.
    - `u0`, `u1`: o duvardaki köşe boss'u konumları.
    - `ek`: conta yolundaki köşe izdüşümleri arası mesafe eksi `(u1 − u0)`. Yol, IP-CLAMP-PITCH'teki
      `roundedRectPath(cx, cy, cavL+wall, cavW+wall, rIn+wall/2)`'dir.
  - `minSep = 2·Rb + 1`.
  - Engeller duvar boyunca hesaplanır:
    - `(−∞, u0 + minSep)` ve `(u1 − minSep, ∞)`.
    - O duvardaki kesimler: `± Rb + 0,5`.
    - Rakor ve panel öngörüsü: konnektör ortası `± e/2 + Rb + 0,5`.
    - Fiş bölgesi kesiti: `± w/2 + Rb + 0,5`.
    - Boss şeridine (iç duvardan `2·Rb + 0,2`) ve `[floorTop, bossTop]` aralığına giren bileşen kutuları (PCB dahil):
      `± Rb + 0,2`.
    - İletken olmayan gövdede anten kutusu: `± √(15² − dn²)`.
  - Kavite büyümesi:
    - Köşe payı eksenine paralel duvarların yol aralığı `p_max`'ı aşarsa, öteki eksenin iki kenarı
      `cornerPad.extra` kadar uzatılır.
    - Yön toplamalıdır (bugünkü köşe payıyla aynı).
- IP-CLAMP-PITCH:
  - Ölçüm bugünkü yol tabanlı ölçümdür; sınır `p_max`'tır.
  - `ok` metni şunları yazar: `p_max`, E, t, vida sayısı, kenar vidası sayısı. Kenar boss'u için kavite uzadıysa
    hangi kenarların kaç mm uzadığı da yazılır (spec §6: büyümenin nedeni kenar kenar görünür).
  - `warn` (köşe modunda) düzeltmesi: 0,1 mm adımlarla en çok +6 mm, `clampPitchMax(b=w, t=lidT(w)) ≥ maxGap` olan
    en küçük et `{key:'wall', value}`.
  - Köşe modu dışında düzeltme bugünkü gibi `lidMode` corner kalır.
- Kapak (cover) `pitchMax`: `clampPitchMax({ E: lidModulus(lr).E, b: coverT, t: coverT, d: cs, eps, epsMin, shore })` (B: kapak şeridi kare kesit).

- [ ] **Step 1: Testleri yaz.** Modül `ipcMod = await import('../js/ipcalc.js').catch(() => ({}))` ile yüklenir.
  - Fizik:
    - `gentModulus(70)` 5,52 ± 0,01.
    - `lindleyLoad(5.5205,1.5,0.20)` 0,952 ± 0,002.
    - `clampPitchMax` PETG IP65 = 37, PETG IP67 (d 2, ε 0,25) = 37, Al (68 900) = 97, PC/ABS (2300) = 41.
  - `lidModulus({})` → `{E:1500, assumed:true}`.
  - `planEdgeSpots`. Ortak girdi `{a0:0, pMax:37, minSep:9}`; değişen alanlar:
    - `a1:60, blocked:[]` → `spots [30]`.
    - `a1:30, blocked:[]` → `spots []`.
    - `a1:120, blocked:[]` → `spots [30,60,90]`.
    - `a1:60, blocked:[[25,40]]` → `spots [25]`, `maxGap 35`, `ok`.
    - `a1:60, blocked:[[5,55]]` → `spots []`, `ok false`, `maxGap 60`.
  - Veri:
    - Hiçbir seviyede `max_clamp_pitch` yok; hepsinde `squeeze_min===0.1`.
    - Her O-ring malzemesinde `shore===70`.
    - `al6061.tensile_modulus_mpa===68900`.
  - Tasarım, test kartı, IP65 PETG, `lidMode:'corner'`:
    - `edge` boss'ları var.
    - `lidHoles.length === cornerBosses.length`.
    - Kapak vidası sayısı `cornerBosses.length`.
    - IP-CLAMP-PITCH `ok`, `limit===37`, `measured ≤ 37`.
  - Aynı kart CNC Al 6061: kenar boss'u sayısı PETG'dekinden azdır.
  - Access USB-C açıklığının `± Rb` aralığında boss merkezi yoktur.
  - Duvar şeridini boydan boya kapatan yüksek bileşen: IP-CLAMP-PITCH `warn` ve `fix.key==='wall'`. Boss o bileşenin
    içinde değildir (Review Focus 2).
  - IP'siz köşe modunda `edge` boss yoktur (Review Focus 5).
- [ ] **Step 2: Koş.** Beklenen: FAIL.
- [ ] **Step 3: `ipcalc.js`'i yaz, veri dosyalarını güncelle.** `design.js`, `cad-worker.js` ve `drawing.js`
  yukarıdaki arayüzle değiştirilir.
- [ ] **Step 4: Koş.** Beklenen: `"fail":0`. IP-CLAMP-PITCH ve `max_clamp_pitch`'e bağlı eski v29 testleri yeni
  sınıra taşınır.
- [ ] **Step 5: Katı model kontrolü.** Komut: `tools/selftest.ps1 -Sample ornek-kart -Build 1` ile
  `{"process":"fdm","material":"petg","sealing":"IP65","lidMode":"corner"}`. Beklenen: `why: built`. Kenar boss'ları
  modelde görünür, `buildError` null'dır.

### Task 8: RF — duvara bağlı metal için `sideRoom`

**Files:** Modify: `web/js/design.js` (2560–2592). Test: `web/test/catalog.html`

**Interfaces:**
- Consumes: Task 5 (`sideRoom`), Task 7 (boss `edge` ve `block`).
- Produces: `metals` kaydına `wall: true` eklenir (köşe ve kenar boss insert'i, rakor, panel parçası).
- En yakın metal duvara bağlıysa düzeltme
  `{key:'sideRoom', value:`${kenar}|${ceil01(√(15² − d⊥²) − d∥)}`, label:'Kutuyu antenden uzaklaştır'}` olur.
  - Kenar, anten kutusundan metale baskın eksen ve işaretle belirlenir.
  - `d∥` o eksendeki ayrıklıktır; `d⊥` geri kalanıdır. Metal tam karşıdaysa sonuç spec'teki `⌈15 − d⌉` olur.
  - Fazladan uzatmayı önlemek için mm ile 0,1'e yukarı yuvarlanır (B).
- Plastik vida ve "bu deliği kullanma" düzeltmeleri sırada önce kalır.

- [ ] **Step 1: Test yaz.**
  - Anten adlı parça köşe boss'una 10 mm yakın: RF-KEEPOUT-METAL `fixes` listesinde `sideRoom` vardır.
  - O düzeltme uygulanınca RF-KEEPOUT-METAL `ok` olur.
- [ ] **Step 2: Koş.** Beklenen: FAIL.
- [ ] **Step 3: Uygula.**
- [ ] **Step 4: Koş.** Beklenen: PASS.

### Task 9: IP-THERMAL ve ısı yükü girdisi

**Files:**
- Modify: `web/js/design.js` (dış ölçüden sonra, IP bölümü)
- Modify: `web/js/dfm/catalog.js` (yeni `IP-THERMAL`, `warn`, güven `medium`, kaynak yeni `S.automationDirect`)
- Modify: `web/index.html` (240–242 yanına `#req-heat`, "Isı yükü (isteğe bağlı)", birim W)
- Modify: `web/js/design-ui.js`: `state.req = { tempMax, heatW }`.
  - 253, 689, 698 ve 4243'teki üzerine yazmalar yayılarak (`{ ...state.req, ... }`) yapılır.
  - `designOptions.heatW` eklenir.
  - `exportState`/`applySettings` `requirements.heatW`'yi taşır.
- Test: `web/test/catalog.html`

**Interfaces:**
- Consumes: `thermalRise` ve `areaForRise` (Task 7, `ipcalc.js`).
- Produces: `options.heatW` (W ya da null).
  - `A = 2·(L·W + L·H + W·H)/1e6`, dış ölçüden.
  - `heatW` yoksa bilgi verilir: formül ve A.
  - `heatW` var, `tempMax` yoksa bilgi verilir: ΔT.
  - İkisi de varsa `T_iç > max_service_temp_c` olduğunda `warn` verilir. Metin şunları yazar: T_iç, sınır, gereken
    alan `areaForRise(Q, sınır − tempMax)`, seçenekler (daha büyük kutu, metal gövde, ısı yolu).
  - Değilse `ok`. Meta: `{measured: T_iç, limit, op:'<=', unit:'°C'}`.

- [ ] **Step 1: Test yaz.**
  - `thermalRise(5, 0.05)` ≈ 21,6.
  - `areaForRise(10, 20)` ≈ 0,108.
  - Tasarım, IP65 PETG, `heatW 10`, `tempMax 40`: IP-THERMAL `warn` ve `limit===60`.
  - `heatW` yokken `info`.
  - IP'siz tasarımda IP-THERMAL yok.
- [ ] **Step 2: Koş.** Beklenen: FAIL.
- [ ] **Step 3: Uygula.**
- [ ] **Step 4: Koş.** Beklenen: PASS.

### Task 10: Arayüz — kullanım seçimi ve yeni düzeltmeler

**Files:**
- Modify: `web/js/design-ui.js`
  - Import 36.
  - Düzeltme uygulayıcı (1239–1275): `portUsage` ve `sideRoom` eklenir.
  - Anında birleştirme (1404–1408): `state.sideRoom ← s.sroom`.
  - `describeMove` (1477).
  - Port düzenleyici (1678–1731, 1769–1773, 1841): kullanım seçimi.
  - `state.sideRoom` init, `export` ve `apply`.
- Modify: `web/index.html` (gerekirse stil yok; mevcut sınıflar)

**Interfaces:**
- Consumes: `usageChoices`, `USAGE_LABEL`, `isUserUsage`, `powerPartId`.
- Kurallar:
  - IP'de port satırı açık/kapalı düğmesi yerine `<select data-port-usage>` gösterir.
  - Seçenekler `usageChoices`'tan gelir; varsayılan "· varsayılan" etiketini taşır.
  - Seçilen kullanımın notu seçimin altına yazılır.
  - `field` seçiliyken panel deliği alanları, `cable` seçiliyken rakor ölçüsü seçimi görünür.
  - Fiş ölçüsü alanlarının (`plugW × plugH`) yanına fiş boyu (`plugLen`, mm) ve kablo çapı (`cableD`, mm) girdileri
    eklenir (spec §4.3).
  - Seçim `ov.usage = v` yazar; `seal` ve `enabled` silinir. Eylem etiketi "Port kullanımı" olur.
  - Düzeltme uygulayıcı `portUsage`, `sideRoom` ve `portGland` anahtarlarını işler. `portGland`, `ov.glandSize`
    alanına yazar.
  - Task 1'de eski arayüz için bırakılan `defaultSealPath` ve `sealPathOf` silinir.
  - `describeMove`:
    - `portUsage` → `<ad>: <etiket>`.
    - `sideRoom` → `<kenar> kenarı <mm> mm uzatıldı`.

- [ ] **Step 1: Test.** Arayüz için birim testi yoktur; mantık `usageChoices` ile Task 1'de test edildi. Tarayıcı
  doğrulaması yapılır:
  - `preview` ile örnek kart, IP65.
  - Port listesinde USB-C satırında "Kullanılmıyor · varsayılan" görünür.
  - "Servis (kapak açılarak)" seçilince kavite `-X` yönünde büyür ve IP-PLUG-ZONE görünür.
  - IP-COVER-FIT düğmesi (`sideRoom`) tıklanınca bulgu kalkar.
  - Konsolda hata yoktur.
- [ ] **Step 2: Uygula ve tarayıcıda doğrula.** Sonuç ekran görüntüsüyle kanıtlanır.
- [ ] **Step 3: Koş.** Test komutu, beklenen `"fail":0`.

### Task 11: Korpus betiği ve `usageAll` senaryosu

**Files:**
- Create: `tools/corpus.ps1`
- Create: `docs/KORPUS.md` (betik üretir)
- Modify: `web/js/design-ui.js`: `state.usageAll` (`null` | kullanım).
  - `applySettings` `s.usageAll`'u yalnız `USAGES` içindeyse alır.
  - `exportState`'e yazılır. `designOptions.usageAll` eklenir.

**Interfaces:**
- Consumes: `tools/selftest.ps1` (`-Sample -Build -Instant -CfgFile -OutFile -TimeoutSec`). Çıktı alanları:
  `instant.after.{errors,warns}`, `instant.remaining[{rule,level,why}]`, `instant.decisions[].moves[].key`, `why`,
  `buildError`.
- Produces: `corpus.ps1 -Boards <id,...> -Build 0|1 -OutMd docs/KORPUS.md -OutDir <klasör>`.
  - Kartlar varsayılan olarak `web/samples/*.step` adlarıdır.
  - Matris:
    - Süreç: `fdm/petg`, `cnc/al6061`.
    - IP: `IP65`, `IP67`.
    - Senaryo: `default`, `service`, `access`, `cable`. Senaryo cfg'de `usageAll` olarak verilir; varsayılan
      senaryoda alan yoktur.
  - Her hücre `-Build 0 -Instant 1` ile koşar. Varsayılan IP65 FDM hücresi ayrıca `-Build 1` ile koşar.
  - Çıktı tablosunun sütunları: kart | süreç | IP | senaryo | hata | uyarı | kalan (kural:düzey) | kararlar.
  - Tablonun altında özet yer alır:
    - 0 hatalı hücre sayısı.
    - Düzeltmesiz kalan uyarılar.
    - Katı model sonuçları.
  - Ham JSON'lar `-OutDir`'e yazılır (git dışı; varsayılan `$env:TEMP`).

- [ ] **Step 1: Tek hücre doğrulaması.** `selftest.ps1 -Sample ornek-kart -Build 0 -Instant 1` ile
  `{"process":"fdm","material":"petg","sealing":"IP65","usageAll":"service"}`. Beklenen:
  - `state.usageAll==='service'`.
  - `report` içindeki her IP portunda `usage==='service'`.
  - `instant` kararlarında `portUsage` yoktur.
- [ ] **Step 2: `corpus.ps1`'i yaz.** Önce `-Boards ornek-kart` ile koşulur (arka planda). Beklenen: 16 satır ve özet.
- [ ] **Step 3: Beş kartla tam korpusu arka planda koş** (80 hücre + 5 katı model). Kabul 1'e göre değerlendirilir.
  Kalan her hata ya da düzeltmesiz uyarı için:
  1. Kökü bulunur (systematic-debugging).
  2. Kural genel olarak düzeltilir; karta özel ayar yapılmaz.
  3. Bulguyu tetikleyen girdi için test eklenir (kırmızı → yeşil).
  4. Etkilenen hücreler, sonra bütün korpus yeniden koşulur.

  Her düzeltme ledger'a `Ruling:` olarak yazılır.
- [ ] **Step 4: Koş.** Test komutu, beklenen `"fail":0`.

### Task 12: Görülmemiş kartlar

**Files:**
- Modify: `tools/make-sample-step.ps1`: dört yeni `$boards[...]`. Ölçü kaynakları yorumda; kaynaksız ölçüler
  `YAKLASIK` olarak işaretlenir.
- Create: `web/samples/pico-w.step`, `beaglebone-black.step`, `olimex-esp32-evb.step`, `jetson-nano.step`.
  Jetson Nano için yedek `jetson-orin-nano.step`'tir.
- Modify: `web/js/main.js:716-722` (SAMPLES, dört satır)

- [ ] **Step 1: İzin iste.** `docs/IP65-LITERATUR.md` §8'deki üretici PDF çizimleri listelenir (dosya adı ve kaynak).
  Kullanıcıdan açma izni istenir. İzin verilmezse yalnız HTML sayfaları ve açık belirtimlerle modellenir; ölçüler
  `YAKLASIK` olarak işaretlenir.
- [ ] **Step 2: Kartları modelle.**
  - PCB dış ölçüsü, montaj delikleri, konnektörler (konum ve gövde kutusu) ve yüksek bileşenler modellenir.
  - Parça adları üreticinin BOM'undaki ya da açıklamasındaki adlardır. Tespit kurallarına göre ad seçilmez.
- [ ] **Step 3: STEP üret.** Komut: `powershell -NoProfile -ExecutionPolicy Bypass -File tools/make-sample-step.ps1 -Board <id>`.
  Beklenen: dosya yazılır; `selftest -Build 0` ile kart yüklenir, `why` `no-build` olur.
- [ ] **Step 4: Korpusu düzeltmesiz koş.** 4 kart × 16 hücre. Sonuç olduğu gibi `docs/KORPUS.md`'ye yazılır.
  - Hata varsa neden ve genel düzeltme rapora yazılır.
  - Düzeltme Task 11 Step 3'teki döngüyle yapılır, sonra 9 kartın hepsi yeniden koşulur.
  - Kabul 3: varsayılan IP65 FDM'de 9 kartın hepsi katı modele dönüşür.

### Task 13: Belgeler, sürüm ve öz-inceleme

**Files:**
- Modify: `docs/KAYNAKLAR.md`: yeni anahtarlar.
  - Lindley, Gent, Apple Rubber, Marco, Wevolver, AutomationDirect, icotek, Phoenix CES.
  - Literatür belgesinde kullanılan diğerleri.
- Modify: `docs/TASARIM-ALGORITMASI.md`: IP bölümü (kullanım, varsayılan, fiş bölgesi, vida aralığı fiziği, kenar
  boss'u, ısı, korpus kapısı) ve açık konular.
- Modify: `README.md`: V2.11 sürüm notu.
  - Örnek kartın varsayılan değişikliği açıkça yazılır: USB-C none, klemense rakor, kenar vidaları.
- Modify: `web/js/main.js:15`: `APP_VERSION = '0.32.0 (V2.11)'`.
- Modify: `web/js/dfm/catalog.js`: son metin gözden geçirmesi.

- [ ] **Step 1: Belgeleri yaz.** Katalog kaynak sayısı testi ve "her kuralın kaynağı var" testi yeşil olmalıdır.
- [ ] **Step 2: Tam doğrulama.** Test komutu (`"fail":0`) çalıştırılır. Korpus özeti kabul 1–3'ü karşılar.
  `docs/KORPUS.md` günceldir.
- [ ] **Step 3: Öz-inceleme.**
  - superpowers:requesting-code-review `code-reviewer.md` ölçütleriyle tüm diff incelenir.
  - Review Focus'taki beş madde tek tek kontrol edilir.
  - Bulgular ve `Ruling:` satırları son mesajda listelenir.
- [ ] **Step 4: Yayın onayı.** Kullanıcıya özet ve korpus sonucu sunulur. "Evet, yayınla" gelince dört tarama
  yapılır, sonra tek commit atılır ve `main`'e push edilir.
