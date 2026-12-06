# IP'de kullanım odaklı port kararı, çıkmazsız kurallar ve korpus doğrulaması (V2.11) — tasarım

Tarih: 2026-12-05 · Durum: onaylandı ("Onayla, plana geç"). Plan: `docs/superpowers/plans/2026-12-05-ip-port-usage.md`.
Literatür: [docs/IP65-LITERATUR.md](../../IP65-LITERATUR.md).

İşaretler: **(K)** kullanıcının kararı. **(B)** benim kararım; değiştirilebilir. **(V)** varsayım: yayımlanmış kaynak
yok. İşaretsiz satırlar bunlardan ya da literatür belgesinden doğrudan çıkar.

## 1. Amaç ve gerekçe

Kullanıcı: "örnek kart hariç diğer 4 kartın hiçbirinde IP65 seviyesi kutu tasarlanamadı ... yaptığın güncellemeler
sisteme yüklenecek her türlü kartı kapsayan geliştirilmiş bir karar sistemine olanak sağlamalıydı ... Bu tıpkı yapay
zekalarda görülen overfitting problemine benziyor." **(K)**

Kullanıcı: "Sorunun cevabı kullanıma göre. Ama bu sonuç en doğru sonuç mu bunu sen araştırıp kararı sen vermelisin."
**(K)** Görülmemiş kartlarla doğrulama önerisi kabul edildi; kartlar mevcut 5 kartla aynı olmamalı. **(K)**

Tanı (literatür §1.1): her konnektöre kapaklı pencere varsayılanı, yalnız USB-C'de olan fiş verisi, düzeltmesi olmayan
kurallar ve tek karta bağlı doğrulama.

Amaç: sisteme yüklenen her kart için IP sınıfında geçerli bir kutu tasarlayan, kararlarını kaynağa dayandıran ve çıkmaz
bırakmayan bir karar sistemi. Kabul, örnek kartla değil kart korpusu ve görülmemiş kartlarla yapılır.

## 2. Hedefler, hedef dışı, anti-hedefler

Hedefler:

1. Port başına **kullanım** seçimi; sızdırmazlık yolu kullanımdan çıkar (§4.1).
2. Kullanım bilinmediğinde en az penetrasyonlu varsayılan (§4.2).
3. Her yolun verisi var: fiş zarfı aile tablosu ve genel yedek; fişin içeride takılacağı **fiş bölgesi** (§4.3).
4. Çıkmaz yok: her hata kuralının uygulanabilir bir düzeltmesi var (§4.5).
5. Kapak sıkıştırması fiziğe dayanır; gereken kenar vidaları yapıcı olarak eklenir (§4.6).
6. Anten yakınındaki duvara bağlı metal için düzeltme (§4.7).
7. Kapalı kutuda ısı kontrolü, isteğe bağlı ısı yükü girdisiyle (§4.8).
8. Korpus kapısı: bütün kartlar × süreç × IP × kullanım senaryosu; 4 görülmemiş kart (§4.9).

Hedef dışı:

- IP67 RJ45 ve USB kuplörlerinin kütüphane parçası. Kesim verisi ürün çiziminden doğrulanınca eklenir. Bu sürümde
  kullanıcı panel deliğini kendisi girebilir (bugünkü `panelHole`).
- Kapak üstüne takviye nervürü ve conta dışında dış kulaklı kapak vidaları.
- Dik açılı fiş, çok delikli rakor contası.
- Basınç dengeleme elemanının otomatik yerleşimi (IP-VENT bilgi kuralı kalır).
- Kartın kutu içinde döndürülmesi.
- IP'siz tasarımlarda port davranışı değişmez.

Anti-hedefler:

- Bir karta ya da bir senaryoya göre eşik ayarlamak.
- Varsayılanı "hepsi kapalı" yapıp IP'yi bedavaya geçmek. Varsayılan yalnız kullanım bilinmediğinde geçerlidir; korpus
  her kullanım senaryosunu da doğrular.
- Kullanıcının açıkça seçtiği kullanımı anlık DFM'nin sessizce değiştirmesi.

## 3. Yaklaşımlar

| | Yaklaşım | Artı | Eksi |
|---|---|---|---|
| A | Her konnektöre kapaklı pencere (V2.9 varsayılanı) | Her port dışarıdan erişilir | Çok penetrasyon; her aile için fiş verisi gerekir; küçük kutuda kapak sığmaz; incelenen ticari örneklerin hiçbiri böyle değil |
| **B** | **Kullanım odaklı**: kullanım bilinmiyorsa en az penetrasyon, her kullanımın gerçekleşmesi otomatik, geri düşmeli | Literatürdeki örüntüyle aynı; delik az; her seçim geçerli bir kutuya varır | Kullanıcı kullanmak istediği portu seçmeli; fiş bölgesi kutuyu büyütür |
| C | Her portu rakor ya da panel konnektörüyle dışarı al | Her bağlantı korunur | Kullanılmayan port için anlamsız delik; kutu çok büyür |

Seçim: **B**. Kullanıma göre karar **(K)**; varsayılan, geri düşme ve doğrulama kuralları **(B)**.

## 4. Tasarım

### 4.1 Port kullanımı

| Kullanım | Etiket | Sızdırmazlık yolu | Geometri |
|---|---|---|---|
| `none` | Kullanılmıyor | — | Duvar tam; konnektör içeride (taşıyorsa kavite kapsar); fiş bölgesi yok |
| `service` | Servis (kapak açılarak) | `lid` (yeni) | Duvar tam; konnektörün önünde fiş bölgesi |
| `cable` | Kalıcı kablo | `gland` | Konnektör ekseninde kablo rakoru; fiş bölgesi + rakorun iç boyu |
| `field` | Sahada tak-çıkar | `panel` | IP67 panel parçası. Kütüphanede yalnız SMA ve RP-SMA var; diğer ailede kullanıcı panel deliği girer |
| `access` | Dışarıdan servis | `cover` | V2.9 O-ring'li port kapağı ve V2.10 kaydırarak takma |
| `open` | Açık (IP yok) | `open` | IP-PORT-SEAL hatası kalır; bilinçli seçim |

- Saklama: `portOverrides[key].usage`. Eski projelerde `seal` okunur ve çevrilir: panel → field, gland → cable,
  cover → access, open → open; `enabled === false` → none. **(B)**
- Arayüz: port satırındaki sızdırmazlık yolu seçimi kullanım seçimine dönüşür. Varsayılan seçenek "· varsayılan"
  etiketi taşır. Seçilemeyen kullanım nedeniyle gösterilir (ör. "Sahada tak-çıkar: bu aile için IP67 panel parçası
  yok; panel deliğini girin"). **(B)**
- Kullanım yalnız IP seviyesi seçiliyken geçerlidir.

### 4.2 Varsayılan kullanım

Kullanıcı seçmediyse, sırayla **(B)**:

1. RF koaksiyel (SMA, RP-SMA, BNC, M12 RF) → `field` (bugünkü gibi).
2. Kablo ucu (klemens, JST, Molex, XT) → `cable` (bugünkü gibi).
3. Güç girişi: DC jak → `cable`. Kartta DC jak ve kablo ucu yoksa ilk USB cihaz portu (USB-C, sonra mikro-B, mini-B,
   USB-B) → `cable`. Kartta en çok bir güç portu seçilir.
4. Diğer bütün konnektörler (USB-A, ikinci USB, RJ45, HDMI, ses, SD) → `none`.

Gerekçe: literatür §4 ve §5 madde 5 (kart içeride, dışarıya yalnız gereken bağlantılar). Aile tespiti bileşen adından,
`ipport.js` içinde tek bir `connectorFamily(name)` ile yapılır.

Bu, örnek kartın varsayılanını değiştirir. Klemens güç girişi sayılır; USB-C `none` olur. V2.9 kapağı ve V2.10 kaydırma
`access` seçildiğinde aynen çalışır.

### 4.3 Fiş zarfı ve fiş bölgesi

`rules/plugs.json` aile tablosuna dönüşür. Alanlar: `id`, `match`, `w × h` (gövde zarfı), `len` (fiş + gerilme
giderici), `cable_d` (kablo dış çapı), `source` ya da `v: true`.

| Aile | w × h (mm) | len | cable_d | Kaynak |
|---|---|---|---|---|
| USB-C | 12,35 × 6,5 | 25 (V) | 4,5 (V) | USB-IF (zarf) |
| Mikro-USB B | 10,6 × 8,5 (V) | 25 (V) | 4,0 (V) | Micro-USB 1.01'de sınır var, metin doğrulanmadı |
| Mini-USB B | 11 × 8,5 (V) | 25 (V) | 4,0 (V) | — |
| USB-A | 16 × 8,5 (V) | 35 (V) | 4,5 (V) | — |
| USB-B | 16 × 14 (V) | 35 (V) | 5,0 (V) | — |
| RJ45 | 14 × 15 (V) | 40 (V) | 6,0 (V) | Fiş gövdesi 11,7 × 7,9 (IEC 60603-7-1 uyumlu Phoenix veri sayfası); kilit dili ve kılıf (V) |
| HDMI A | 21 × 11 (V) | 40 (V) | 7,5 (V) | — |
| Mikro-HDMI | 11 × 7 (V) | 30 (V) | 5,0 (V) | — |
| DC jak fişi | 10 × 10 (V) | 30 (V) | 4,0 (V) | — |
| 3,5 mm ses | 9 × 9 (V) | 30 (V) | 4,0 (V) | — |
| microSD kart | 11 × 1 | 15 | — | Kart ölçüsü (SD Association) |

- **Genel yedek** (aile tanınmazsa): konnektör kesiti + kenar başına 2 mm (V; USB-C'de zarf ile soket ağzı farkı
  ≈ 1,7 mm), `len` 30 (V), `cable_d` 5 (V). **(B)**
- Kullanıcı satırda `plugW × plugH`, fiş boyu ve kablo çapı girebilir; girilen değer tabloyu ezer.
- **PORT-PLUG** (`access`): zarf (V) ise ya da genel yedekse **uyarı**; düzeltmeleri "fiş ölçüsü gir" ve varsayılan
  portta "servise çevir". Hata yalnız kullanıcının girdiği ölçüyle geometri imkânsızsa kalır.
- **Kavrama derinliği:** `reach = len − 10` (V, parmakla tutulacak en az 10 mm). Bugünkü sabit 5 mm (V) kalkar. **(B)**
- **Fiş bölgesi** (`service`, `cable`, `field`): konnektörün ön yüzünden içeriye doğru `len` (+ `cable`'da rakorun iç
  boyu, `field`'da panel parçasının iç boyu) derinliğinde, fiş zarfı kesitinde bir hacim. Kavite o kenarda bu hacmi
  kapsayacak kadar büyür (V2.10 kaydırma payıyla aynı mekanizma). Aynı kenarda birden çok port varsa en derini
  belirler. RF'nin bugünkü panel davranışı değişmez. **(B)**

### 4.4 Kalıcı kablo: rakor seçimi ve yeri

- Rakor ölçüsü: `cable_d`'yi sıkma aralığına alan en küçük ölçü (M12 3,5–7, M16 4,5–10, M20 7–13, M25 9–17).
- Fişli kablonun fişi rakordan geçmiyorsa (zarf köşegeni > rakor deliği) malzeme listesine ve montaj notuna yazılır:
  "Kablo önce rakordan geçirilir, fiş sonra takılır (sahada takılan fiş) ya da bölünebilen kablo girişi kullanılır."
- Yer: duvarda konnektör ekseninde. Komşu rakorlar çakışırsa (merkezler arası < anahtar ağzı köşe ölçüsü + 3 mm (V))
  duvar boyunca eşit aralıkla dağıtılır. Eksenden kayan rakorun fiş bölgesine 10 mm (V) bükme payı eklenir. **(B)**
- Rakor duvar yüksekliğine sığmazsa önce dikeyde kaydırılır, sonra düzeltme: üst boşluğu artır (`topClearance`) ya da
  kablo çapı izin veriyorsa küçük rakor.

### 4.5 Geri düşme merdiveni ve anlık DFM

| Bulgu | Düzeltmeler (sırayla) |
|---|---|
| IP-COVER-FIT taban | Kartı yükselt (`standoffHeight` +Δ) → varsayılan portta servise çevir |
| IP-COVER-FIT dikey kenar | O kenarda kaviteyi uzat (yeni `sideRoom`, kenar başına mm) → servise çevir |
| IP-COVER-FIT üst | Üst boşluk (`topClearance`, bugünkü) → servise çevir |
| IP-COVER-FIT çakışma | Kapakları birleştir (`planCovers` grubu) → servise çevir |
| PORT-PLUG | Fiş ölçüsü gir → servise çevir |
| `field` için panel parçası yok | Panel deliği gir → kalıcı kabloya çevir |
| Rakor sığmıyor | Rakoru dikeyde kaydır → üst boşluk → küçük rakor |

- `sideRoom` V2.10'daki `insertRoom` gibi uygulanır, ama anlamı ayrıdır (kenar payı). **(B)**
- Anlık DFM kullanım değiştiren düzeltmeyi yalnız **varsayılan kullanımdaki** portlarda uygular. Kullanıcının seçtiği
  kullanım için yalnız geometrik düzeltmeler denenir; kullanım değişikliği düğme olarak kalır. **(B)**
- Her hata kuralı en az bir uygulanabilir düzeltme taşır (corpus-validation kuralı).

### 4.6 Kapak sıkıştırması: fiziksel vida aralığı ve kenar vidaları

Sabit `max_clamp_pitch` (80/60/50) kaldırılır. Sınır hesaplanır (literatür §3.2):

```
E_s   = 0,0981·(56 + 7,62336·S) / (0,137505·(254 − 2,54·S))   MPa   (Gent; S = O-ring Shore A)
q     = E_s · d · (1,25·ε^1,5 + 50·ε^6)                         N/mm  (Lindley; ε = ε_nom)
I     = b · t³ / 12,  b = et kalınlığı, t = kapak kalınlığı      mm⁴   (kenar şeridi, ihtiyatlı)
p_max = ⌊(384 · E_kapak · I · d · (ε_nom − ε_min) / q)^(1/4)⌋   mm
```

- `ε_min = 0,10`: statik bandın alt sınırı (Apple Rubber ~%10–40). `sealing.json`'a `squeeze_min` olarak eklenir.
- `E_kapak`: kapak malzemesinin `tensile_modulus_mpa` değeri. Al 6061 için 68 900 MPa eklenir (kaynaklı). Modülü
  olmayan malzemede en esnek bilinen değer (1500 MPa) kullanılır ve bildirilir. **(B)**
- O-ring malzemelerine `shore: 70` alanı eklenir (bugünkü üç malzeme de 70 Shore A).
- Port kapağı da aynı formülü kapak kalınlığı ve malzemesiyle kullanır.

**Kenar vidaları (yapıcı).** IP'de köşe vidalı kapakta köşe boss'larından sonra conta çizgisi boyunca aralık
hesaplanır. `p_max`'tan uzun her kenar için `n = ⌈aralık / p_max⌉ − 1` kenar boss'u eşit aralıkla konur. Konumlar duvar
özelliklerinden (port açıklığı, rakor, panel parçası, kapak izi) ve taşan konnektörlerden kaçacak şekilde kenar boyunca
kaydırılır. Kenar boss'u olan kenarda kavite köşe payı kadar (`2·R_b + 0,5`) uzar ki boss karta çarpmasın. Boss
duvara bir blokla bağlanır; kapak deliği, insert, vida, sızdırmazlık pulu, malzeme listesi, paftalar ve montaj köşe
boss'larıyla aynıdır. **(B)**

IP-CLAMP-PITCH: yapıcı olarak sağlanınca `ok` (kaç vida, `p_max`). Kenar boss'u konamayan aralık kalırsa uyarı;
düzeltme kapak kalınlığı ya da kutuyu uzatmak.

Beklenen sonuç: FDM PETG'de `p_max` ≈ 37 mm, CNC alüminyumda ≈ 97 mm (4 mm kapak, IP65). Örnek kart FDM IP65'te
4 yerine 6–8 kapak vidası alır. Bu bilinçli bir değişikliktir.

### 4.7 Anten yakınında duvara bağlı metal

RF-KEEPOUT-METAL'e yeni düzeltme: en yakın metal duvara bağlıysa (köşe ya da kenar boss'unun insert'i, rakor, panel
parçası), antene bakan kenarda kutuyu `⌈15 − d⌉` mm uzat (`sideRoom`). Plastik vida ve "bu deliği kullanma"
düzeltmeleri kalır.

### 4.8 Isı (yeni kural IP-THERMAL)

- Proje girdisi: **Isı yükü (W)**, isteğe bağlı. **(B)**
- IP seviyesi seçiliyse: `ΔT = 0,21·Q/A + 0,6` °C (AutomationDirect, metriğe çevrildi). A kutunun dış yüzey alanı.
  `T_iç = T_ortam,max + ΔT`. T_ortam,max projedeki en yüksek çalışma sıcaklığıdır (`options.tempMax`).
- `T_iç` gövde malzemesinin sürekli kullanım sıcaklığını (`max_service_temp_c`) aşarsa uyarı. Metin gereken alanı ve
  seçenekleri yazar: daha büyük kutu, metal gövde, ısı yolu.
- Isı yükü girilmemişse bilgi: formül ve kutunun alanı.

### 4.9 Korpus kapısı ve görülmemiş kartlar

**Korpus betiği** `tools/corpus.ps1`. `tools/selftest.ps1`'i şu matrisle çalıştırır **(B)**:

- Kartlar: `web/samples` içindeki bütün kartlar.
- Süreç: FDM PETG, CNC Al 6061.
- IP: IP65, IP67.
- Kullanım senaryosu: varsayılan, hepsi `service`, hepsi `access`, hepsi `cable`. Senaryo kullanıcı seçimi gibi
  uygulanır, yani anlık DFM kullanımı değiştiremez.

Çıktı: matris tablosu (her hücre: anlık DFM sonrası hata ve uyarı sayısı, kararlar, kalan bulgular). Özeti
`docs/KORPUS.md` olarak sürümle birlikte işlenir. Varsayılan IP65 FDM her kart için katı modele de dönüştürülür
(Build 1).

**Görülmemiş kartlar.** Raspberry Pi Pico W, BeagleBone Black, Olimex ESP32-EVB, NVIDIA Jetson Nano Developer Kit.
Literatür §8'deki ölçü kaynaklarından `tools/make-sample-step.ps1` ile modellenir. Jetson Nano için bağlantı konumları
erişilebilir bir çizimde bulunamazsa yerine Jetson Orin Nano Developer Kit (taşıyıcı kart belirtimi açık) alınır.
**(B)**

Kurallar bitmeden bu kartlar korpusa katılmaz. Sonra düzeltmesiz koşulur ve sonuç olduğu gibi raporlanır. Bir
başarısızlık genel bir kural eksikliği gösteriyorsa kural genel olarak düzeltilir ve bütün korpus yeniden koşulur. Karta
özel ayar yapılmaz.

### 4.10 Belgeler

- `docs/IP65-LITERATUR.md` (yeni).
- `docs/KAYNAKLAR.md`'ye yeni anahtarlar: Lindley, Gent, Apple Rubber, Marco, Wevolver, AutomationDirect, icotek,
  Phoenix CES ve diğerleri.
- `docs/TASARIM-ALGORITMASI.md`: IP bölümü (kullanım, fiş bölgesi, vida aralığı fiziği, ısı) ve açık konular.
- Katalog: IP-CLAMP-PITCH metni, kaynakları ve güveni; PORT-PLUG seviyesi; yeni IP-THERMAL ve kullanım kuralı.
- README sürüm notu; `APP_VERSION` 0.32.0 (V2.11).

## 5. Kabul ölçütleri

1. Mevcut 5 kart × {FDM PETG, CNC Al} × {IP65, IP67} × 4 senaryo: anlık DFM sonrası **0 hata**. Kalan her uyarının bir
   düzeltmesi var ya da bilgi niteliğinde.
2. 4 görülmemiş kart aynı matriste koşulur ve sonuç olduğu gibi raporlanır. Hata varsa nedeni ve genel düzeltmesi
   raporda yer alır; düzeltmeden sonra bütün korpus yeniden koşulur.
3. Varsayılan IP65 FDM'de 9 kartın hepsi katı modele dönüşür.
4. `tools/testpage.ps1` yeşil; yeni birim testleri: aile tespiti, varsayılan kullanım, fiş bölgesi, `p_max`, kenar
   vidası yerleşimi, IP-THERMAL, eski `seal` alanının çevrilmesi.
5. Örnek kartın varsayılan çıktısındaki değişiklik (USB-C kapalı, kenar vidaları) raporda açıkça yazılır.

## 6. Riskler ve yapımcıya kalanlar

- Kenar boss'u yerleşiminde port, rakor ve taşan konnektörle çakışma; kenar boyunca kaydırma algoritması yapımcının.
- Fiş bölgesi ve kenar vidası payı kutuyu büyütür. Arayüz büyümenin nedenini kenar kenar gösterir.
- Korpus süresi (5 kart × 16 hücre = 80 koşu, sonra 9 kart × 16 = 144). Hücreler yalnız anlık DFM ile koşar (Build 0);
  katı model yalnız varsayılan IP65 FDM'de.
- Görülmemiş kartların ölçüleri üretici PDF çizimlerinden okunur. Bu çizimleri açmak için kullanıcı izni gerekir.
- Senaryo uygulaması (hepsi `service` vb.) seçmeli test hook'u ile mi tasarım seçeneğiyle mi yapılacak: yapımcının.
