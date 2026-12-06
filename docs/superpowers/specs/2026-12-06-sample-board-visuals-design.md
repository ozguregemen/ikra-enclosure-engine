# Örnek kartların gerçekçi çizimi (V2.15) — kısa tasarım

**Durum:** onaylandı ("Evet, onaylıyorum", 2026-12-06). Seçilen düzey: UNO denemesindeki "tanınır biçim" (kullanıcı:
"şimdilik bu düzey iyi. bütün örnek kartları bu düzeye çıkart").

"(karar)" ile işaretli maddeler uygulayıcının çağrısıdır; "(V)" kaynakta sayısal karşılığı olmayan varsayımdır.

## Amaç

Sitedeki dokuz örnek kartta bütün bileşenler düz kutudur. Kullanıcı çizimlerin "daha güzel ve detaylı" görünmesini istedi.
GrabCAD gibi üçüncü taraf modeller lisans (kişisel kullanım) ve boyut (UNO 64,6 MB) yüzünden siteye konamaz. Bu yüzden
örnekleri üreten `tools/make-sample-step.ps1` güzelleştirilir.

UNO üzerinde atılabilir bir deneme yapıldı: konnektör ağızları, tek tek pinler ve malzemeye göre renkler. Denemede Kart
paneli aynı değerleri gösterdi. FDM, CNC ve enjeksiyonda Anında tasarım kararları, kontrol listesi ve inceleme bulguları
bugünkü UNO ile birebir aynı çıktı. Dosya 119 KB'tan 674 KB'a çıktı, okuma 0,9 sn sürdü.

## Hedefler

- Dokuz örnek kartın bütün bileşenleri türüne göre tanınır biçimde çizilir.
- Analiz değişmez. Okunan dosyada parça adları, sırası, parça başına ağ sayısı ve her ağın sınır kutusu bugünküyle aynı
  kalır. Dokuz kart × üç süreçte Anında tasarım kararları, kontrol listesi, inceleme ve son durum V2.14 ile birebir aynıdır.
- Dosyalar küçük kalır: her örnek en çok 1 MB (karar).

## Kapsam dışı

- Daha ince ayrıntı: küçük SMD parçalar (direnç, LED, kondansatör), kart üstü yazı ve logolar. Bunlar yeni parça demektir ve
  analiz değişir. Kullanıcı "şimdilik" dedi; ayrı iş.
- Kart dış hattının gerçek biçimi: UNO'nun basamaklı kenarı, Nucleo'nun çıkıntısı, Olimex'in anten oyuğu, Pico W'nin yarım
  delikleri. Dış hat değişirse delik, çentik ve kalınlık analizi değişir.
- Uygulama kodu (`web/js`) değişmez. Değişen: üreteç, örnek dosyalar, yeni test sayfası ve belgeler.
- Üçüncü taraf CAD depoya girmez.

## Yaklaşımlar

1. **A: Üreteçte tanınır biçim (seçilen).** Her parça bugünkü kutusunu korur, ayrıntı o kutunun içine işlenir. Analizin
   okuduğu her şey aynı kalır; görünüş UNO denemesindeki gibi olur.
2. B: Üretici ya da GrabCAD modellerini koymak. Lisans ve boyut izin vermez. Geometri farklı olduğundan analiz de değişir.
   Reddedildi.
3. C: Görüntüleyicide süsleme: dosyalar kutu kalır, uygulama parça adına bakıp ayrıntı çizer. İndirilen örnek yine kutudur.
   Kullanıcının kendi kartında yanlış süs çıkabilir ve uygulama kodu değişir. Reddedildi.
4. D: Daha ayrıntılı düzey (bkz. Kapsam dışı). Sonraya bırakıldı.

## Kararlar

### Değişmezler (analiz aynı kalsın diye)

- Parça adları, sırası ve sayısı aynı kalır.
- Bugünkü her kutu yine **tek katı gövdedir** ve sınır kutusu aynıdır; ek gövde eklenmez. Böylece parça kutuları ve ağ
  kutuları (engeller, delik çevresi, duvar boşluğu) birebir aynı kalır. Denemede ayrı gövde olan DIP bacakları gövdeye
  bağlanır (karar).
- Ayrıntı kutunun içinde kalır: yüze oyulan ağız ve delikler (cep), tabandan yükselen pin ve gövdeler (çıkıntı). Hiçbir cep
  ya da çıkıntı kutunun dışına taşmaz. En yüksek çıkıntı kutunun üstüne, taban kutunun öbür yüzlerine dayanır.
- **Kenar konnektörleri:** port analizi duvar düzleminin ötesinde kalan üçgenlerin sınır kutusunu okur. Bu yüzden ön yüzün
  dış hattı tam kalır, ağız ön yüze oyulur. Kart kenarının dışında kalan kesit aynı dikdörtgeni doldurur.
- **Yuvarlak görünen biçimler** (kondansatör, SMA gövdesi, ses jakı boynu, LED) uçlarında küçük düzlükler bırakan
  yuvarlatılmış dikdörtgendir: köşe yarıçapı kısa kenarın yarısından 0,05 mm azdır (karar). En uç noktalar böylece
  üçgenlemeye bağlı kalmaz.
- **Kart (PCB):** kalınlığı, delikleri ve üst/alt yüzü değişmez. Köşe yarıçapı yalnız üretici çiziminde verilen kartta
  yuvarlatılır: Raspberry Pi 4, R3 (resmi mekanik çizim). Diğer kartlar keskin köşeli kalır. Yuvarlak köşeler dışbükey
  olduğu için delik ve çentik sayımına girmez (`holes.js` yalnız içbükey silindirleri sayar). Yarım delik, ped ya da yazı
  eklenmez.
- **Renkler** malzemeye göredir: siyah ya da beyaz plastik, nikel kabuk, altın pin, alüminyum, çip siyahı. Kart renkleri
  bugünkü gibi kalır. Renk yalnız görünüşü etkiler; değerler üreteçte tek yerde durur (karar).
- **Ön yüz (karar):** kutunun kart kenarını aştığı yöndür; aşmıyorsa kart kenarına en yakın yön. Kartın altındaki
  konnektörler (BBB P4, P6, P10) ters yönde, aşağı bakar.

### Bileşen takımı (karar)

| Tür | Parçalar | Biçim |
|---|---|---|
| Dişi soket | UNO D0-D7, D8-SCL, Power, A0-A5; Nucleo CN5, CN6, CN8, CN9; BBB P8, P9 | Siyah gövde, her pin için 1,0 mm kare delik |
| Erkek pin başlığı | UNO ICSP; RPi GPIO, PoE; Nucleo morpho CN7, CN10; ESP32 J2, J3; BBB J1; Jetson J38, J40, J41, J44, J48; örnek kart PinHeader_1x04 | 2,5 mm plastik taban, tek tek 0,64 mm kare altın pin |
| Kart altı uçlar (ikinci kutular) | soket ve başlıkların alt kutuları | Kart renginde ince kök şerit (kart içindeyse görünmez), tek tek pin |
| Kutulu başlık | Olimex UEXT1 | Çerçeve, iç oyuk, pinler, anahtar çentiği |
| USB | UNO USB-B; BBB P3 USB-A; RPi ve Jetson çift USB-A; örnek kart ve RPi USB-C; ESP32, Pico W, Jetson J28, Olimex mikro-USB; Nucleo, BBB P4 mini-USB | Metal kabuk, ağız, içinde dil (USB 3.0 mavi, 2.0 siyah, B beyaz) |
| HDMI | RPi mikro-HDMI ×2, BBB P6; Jetson HDMI + DP yığını | Yamuk ağız, dil |
| RJ45 | RPi, BBB, Jetson, Olimex | Metal kabuk, ağız ve kilit yuvası, iki LED penceresi |
| DC jak | UNO, BBB, Jetson J25, Olimex PWR1 | Siyah gövde, yuvarlak ağız, ortada pim |
| Ses jakı | RPi | Siyah gövde, önde yuvarlak boyun ve delik |
| SMA | örnek kart | Flanş, yuvarlak gövde, beyaz yalıtkan, altın orta pin |
| microSD | BBB P10, Olimex, Jetson J501 | İnce metal kabuk, kart ağzı, üstte kabartma |
| FPC | RPi CSI, DSI; Jetson J13 | Beyaz gövde, siyah kilit, kablo yarığı |
| Klemens | örnek kart; Olimex CAN1, CON1, CON2 | Kablo ağızları, üstte yarıklı vida başları |
| Tel-kart konnektörü | Olimex BAT1; Jetson J15 fan | Beyaz gövde, ağız, pinler |
| SODIMM | Jetson J2 | Uzun siyah gövde, kart yuvası |
| Çip | UNO DIP-28 soketli; örnek kart QFN-48; Pico W RP2040; Nucleo LQFP-64; RPi SoC; örnek kart DPAK | DIP: soket, çip, tek tek bacak, 1. pin işareti. QFN: gövde, 1. pin işareti. LQFP: gövde ve bacak halkası. SoC: taban ve metal kapak. DPAK: metal sekme, gövde, bacaklar |
| Modül ve kalkan | ESP32 ve Olimex WROOM modülü; RPi WiFi, Pico W SH1 | Modül kartı, metal kalkan, antende altın iz; kalkan kutusunda çerçeve |
| Soğutuculu modül | Jetson modülü | Modül kartı, siyah taban, kanatçıklar |
| Diğer | kondansatörler, kristaller, güç bobini, LED'ler, direnç, röleler, IR alıcı, butonlar | Kondansatör: kutu ve alüminyum kapak. Kristal: metal kapsül. Röle: etiket yeri. IR alıcı: önde mercek. Buton: gövde, metal kapak, düğme |

Ölçüler ve yükseklikler bugünkü kutulardandır. Pin aralığı 2,54 mm; pin ve delik konumları bugünkü kutu ve yorumlarındaki
pin merkezlerinden hesaplanır. İç ölçüler (ağız, dil, kanatçık) tipik parça çizimlerinden yaklaşıktır (V); analize girmez.

### Dosya boyutu (karar)

- Sınır: örnek başına en çok 1 MB. Bugün dokuz dosya toplam 0,9 MB.
- Denemede yer tutanlar: noktalar %22, kenar kayıtları %34, çizgi ve vektörler %13, yönler %4.
- Küçültme yolları:
  - Köşe noktası, çizgi ve düzlem için aynı nokta kaydı kullanılır.
  - Yön ve vektör kayıtları önbellekten gelir.
  - Aynı düzlemdeki yüzler tek düzlem kaydını paylaşır.
  - Yazımdaki boşluklar atılır.
- Bir kart sınırı aşarsa önce kart altı uçlar sadeleşir: tek tek pin yerine şerit.

### Kod düzeni (karar)

- Biçim yapıcı yeni `tools/sample-shapes.ps1` dosyasında durur (deneme kodundan). Kart tanımları
  `tools/make-sample-step.ps1`'de kalır; her `Add-Part` satırı aynı kutu sayılarıyla bir biçim çağrısına döner.
- Çıktı her koşuda aynıdır; tarih sabittir.
- Sürüm V2.15, 0.36.0. Belgeler: README (örnek kartlar), üretecin baş açıklaması, TASARIM-ALGORITMASI §13.

## Doğrulama

- **Yeni test sayfası** `web/test/samples.html` (`tools/testpage.ps1 -Page test/samples.html`). Her örnek uygulamanın STEP
  işçisiyle okunur ve V2.14 dosyalarından kaydedilen `web/test/sample-boxes.json` ile karşılaştırılır:
  - Parça adları, sırası ve parça başına ağ sayısı aynı.
  - Her ağın sınır kutusu aynı (±0,001 mm).
  - Kart dışındaki her parçada 6'dan çok yüz var. Bu sınama bugünkü dosyalarda başarısızdır (kırmızı adım).
  - Dosya en çok 1 MB.
- Birim testleri (`catalog.html`) yeşil kalır.
- **Korpus:** dokuz kart × FDM, CNC, enjeksiyon için selftest çıktıları V2.14 ile karşılaştırılır. Anında tasarım
  kararları, kontrol listesi, inceleme ve son durum birebir aynı olmalı: 27/27.
- Katı model (Build 1) dokuz kartta FDM'de kurulur.
- Yerel gerçek kart ve GrabCAD UNO bu işten etkilenmez (uygulama kodu değişmiyor); koşulmaz.
- **Görsel:** dokuz kart uygulamada açılır, ekran görüntüsü alınır. Okuma süreleri ölçülüp rapora yazılır.

## Sonuç (2026-12-06)

- Dokuz kartın bütün bileşenleri biçimli çizildi; kart dışı her parçada 6'dan çok yüz var. Dokuz kartın ekran görüntüsü
  uygulamada alındı; BeagleBone Black alttan da bakıldı (P8/P9 uçları, P10 microSD, P4 ve P6).
- Analiz aynı:
  - `samples.html` 63/63. Plan kart başına altı sınama (54) diyordu; yedinci sınama eklendi: kenara yakın ya da taşan
    gövdenin `ports.js` kesiti eski kutuyla aynı. Biçimler bu kesiti değiştirebiliyordu (UNO ICSP ve reset butonu, Jetson
    J40 böyle yakalandı); sınama olmadan bu yalnız korpusa kalırdı.
  - Korpus 27/27, karar farkı 0. Build 1 dokuz kartta V2.14 ile aynı hacim, sınır ve dosyalarla kurulur.
  - `catalog.html` 701 test, 0 başarısız, 150 kural. Üreteç belirlenimci (iki koşu, dokuz karma aynı).
- Boyut: 46.952 B (Pico W) ile 814.808 B (BeagleBone Black) arası; sınır aşılmadı, kart altı uçlar sadeleştirilmedi.
  Okuma 52–747 ms.
- Uygulamada verilen kararlar (plandan sapma ya da varsayım): LQFP bacak halkası (tek tek bacak değil); RJ45
  kilit yuvası altta, LED pencereleri üstte (V); SMA ve ses jakı boyunlu tek gövde; anten tam yükseklikte kök ve 0,05 mm
  altın cep; Jetson J40 üst pin çiftinde köprü (V); D-PAK ve direnç kart renginde 0,1 mm taban plakası.
