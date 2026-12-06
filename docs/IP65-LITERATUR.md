# IP65 muhafaza tasarımı: literatür taraması

Tarih: 2026-12-05 · Ikra V2.10 (0.31.0) sonrası · Tasarım belgesi:
[2026-12-05-ip-port-usage-design.md](superpowers/specs/2026-12-05-ip-port-usage-design.md)

İşaret: **(V)** yayımlanmış kaynağı bulunamayan ya da kaynakla doğrulanamayan değer. Köşeli parantezli anahtarlar §9'daki
kaynaklardır.

## 1. Soru ve yöntem

Kullanıcının gözlemi: örnek kart dışındaki 4 örnek kartın hiçbirinde IP65 kutu tasarlanamadı; sistem örnek karta göre
ayarlanmış gibi davranıyor (aşırı öğrenme). İstek: standartları, tasarım kılavuzlarını, makaleleri, örnek IP65 kutuları ve
bu kartlar için yapılmış çalışmaları taramak; mekanik tasarım mühendislerinin IP65 muhafazada nelere dikkat ettiğini
çıkarmak; port sorusunun ("kullanıma göre mi, her zaman kapaklı mı?") en doğru cevabına kaynakla karar vermek.

Yöntem: web araması ve sayfa okuması. Kaynak türleri: standartlar ve standart kuruluşlarının özetleri (IEC, NEMA, UL, ISO),
conta, O-ring, kablo rakoru, havalandırma ve konnektör üreticilerinin tasarım kılavuzları, hakemli makaleler (conta sonlu
eleman analizi, FDM su geçirmezliği), ticari IP65 kutular, 5 örnek kart için yayımlanmış dış mekân çalışmaları. Ücretli
standart metinleri okunamadı; test parametreleri standardın kamuya açık kopyasından ve özet kaynaklardan alındı.

### 1.1 Tanı: 4 kart neden takıldı (V2.10, IP65, FDM PETG)

| Kart | Engelleyen ya da kalan bulgu | Kök neden |
|---|---|---|
| Arduino UNO R3 | PORT-PLUG (USB-B), IP-COVER-FIT (kapak tabana taşıyor), IP-CLAMP-PITCH 88 mm (uyarı) | Fiş tablosunda yalnız USB-C var; kapak tabana taşınca düzeltme yok; kenar vidası hamlesi yok |
| ESP32-DevKitC V4 | PORT-PLUG (mikro-USB); RF-KEEPOUT-METAL (uyarı) | Fiş tablosu; antene 9,3 mm'deki köşe insert'i için düzeltme yok |
| Nucleo-64 | PORT-PLUG (mini-USB); IP-CLAMP-PITCH 324 mm (uyarı) | Fiş tablosu; kenar vidası yok |
| Raspberry Pi 4 | PORT-PLUG × 4 (RJ45, USB-A × 2, ses); IP-COVER-FIT (dikey kenar); IP-CLAMP-PITCH 189 mm | Fiş tablosu; kapak kenara taşınca düzeltme yok; kenar vidası yok |

Ortak kök nedenler:

1. **Yanlış varsayılan.** Her konnektöre "dışarıdan erişilen, O-ring'li kapakla kapanan pencere" yolu verildi.
2. **Veri boşluğu.** Bu yolun gerektirdiği karşı fiş gövdesi ölçüsü yalnız USB-C için vardı. Diğer her ailede hata
   çıktı (IP duvarı 4 mm olduğu için soket ağzı dış yüzden 4–5,1 mm içeride kalıyor).
3. **Çıkmaz kurallar.** Kapak tabana ya da dikey kenara taşınca, vida aralığı aşılınca kuralın uygulanabilir bir
   düzeltmesi yoktu; anlık DFM araması yalnızca bulguların önerdiği düzeltmeleri dener.
4. **Doğrulama tek karta bağlıydı.** Kabul ölçütü örnek karttı; diğer kartlar ve diğer kullanım seçenekleri hiç
   denenmedi.

## 2. Standartlar

- **IEC 60529 (IP kodu)** [IEC60529]. İlk rakam 6: toz geçirmez (talk tozu odası; kategori 1 kutuda iç basınç
  düşürülerek). İkinci rakam 5: su jeti; Ø6,3 mm nozul, 12,5 L/dk, 2,5–3 m, yüzeyin m²'si başına 1 dk, en az 3 dk.
  6: güçlü jet, Ø12,5 mm, 100 L/dk. 7: 1 m daldırma, 30 dk. Her rakam yalnız kendi test koşulunu kanıtlar; IP65
  IP67'yi kapsamaz, ikisi gerekiyorsa ikisi ayrı test edilir ("IP65/IP67"). IP iddiası tasarımla değil testle kanıtlanır
  [DesignElec].
- **NEMA 250** [NEMA-Types][NEMA-FAQ]. Type 4/4X (hortum suyu, buzlanma, 4X'te korozyon) IP66 ile yaklaşık karşılaştırılır.
  NEMA ek testler içerir (korozyon, buzlanma, conta yaşlanması). Bu yüzden dönüşüm tek yönlüdür: NEMA tipinden IP'ye
  gidilebilir, tersi gidilemez.
- **IEC 62368-1 Ek Y** [UL-62368][Force-AnnexY]. Dış mekân donanımı: UV dayanımı, korozyon, su ve toz girişi (IP),
  sıcaklık, conta malzemesinin yaşlanması.
- **UL 746C f1** [Epec-f1][Bopla]. Dış mekân polimerleri: UV (ksenon ark) ve su daldırma sonrası özelliklerin korunması.
  Dış mekân kutu malzemesinde f1 aranır.
- **IEC 62444** [IEC62444][CMP]. Kablo rakorları: IP, kablo tutma (çekme), darbe. Delik ve tork üretici tablosundan
  alınır [Lapp].
- **ISO 3601-2** [ISO3601-2]. O-ring yuvası (radyal ve eksenel) ölçüleri. Ikra'nın yüz contası kanalı Parker
  tablolarına dayanır.

## 3. Tasarım kılavuzları ve makaleler, konu konu

### 3.1 Sızdırmazlık hattı

- Tek ve kesintisiz bir conta halkası, köşelerde radyüs, düz ve temiz oturma yüzeyi [Rogers-Mech][Fictiv][Wevolver].
  Dil-kanal (tongue and groove) kapak yaygındır [DigiKey-Hammond].
- O-ring yüz contasında önerilen sıkıştırma %20–30 [Marco][Valve-Parker]. Apple Rubber eksenel statik contada %25'i
  önerir, statik contada izin verilen bandı ~%10–40 verir [AppleRubber]. Parker 0,070" kesitte statik conta için
  %22–32 verir [Parker-ORing].
- Köpük conta (PORON) %25–35 sıkıştırılır. Plastik kutuda sıkıştırma kuvveti düşük (düşük CFD) conta seçilir ki kapak
  eğilmesin: %25 sıkıştırmada < 10 psi (≈ 69 kPa) [Rogers-Mech][Rogers-Guide].
- Contanın sık bozulma nedenleri: düzensiz sıkıştırma, az sayıda bağlantı elemanı, aşırı sıkıştırma, yanlış malzeme
  [Rogers-Fail].
- Seri üretimde yerinde dökülen conta (FIPG), düşük adette kesilmiş conta [Hisco].
- Sonlu eleman çalışmaları: kontak basıncı conta boyunca düzgün değildir, bağlantı noktaları arasında düşer
  [MechSci2026][Polymers2023][Parker-FEA].

### 3.2 Sıkıştırmanın düzgünlüğü: vida aralığı ve kapak rijitliği

- Plastik el cihazında (IPX6K/IPX7) bağlantı elemanları arası en çok ~35 mm; vidalar arasında kapak şişmemeli
  [Wevolver].
- Rijit flanş-conta bağlantısında flanşın vidalar arasındaki sehimi contanın sıkıştırma payını tüketmemelidir; vida
  aralığı flanş kalınlığına ve rijitliğine bağlıdır [SAE830216][SAE810362][IMechE].
- Ikra'nın bugünkü sınırı sabittir (IP65 80 mm, IP66 60, IP67 50); malzemeden ve kapak kalınlığından bağımsızdır,
  güvenilirliği "düşük" işaretli.

**Fiziksel kontrol (Ikra hesabı).** O-ring'in birim boydaki tepkisi Lindley bağıntısıyla:
`q = E·d·(1,25·ε^1,5 + 50·ε^6)` [Lindley][XMB-Lindley]. Elastomerin modülü Shore A sertliğinden Gent bağıntısıyla
[Gent-Shore]: 70 Shore A → E ≈ 5,5 MPa. d = 1,5 mm, ε = 0,20 → q ≈ 0,95 N/mm. Bu, Parker'ın 0,070" kesit grafiğiyle
aynı mertebededir [Parker-Force].

Kapak kenarı iki vida arasında iki ucu ankastre bir kiriş gibi eğilir: `δ = q·p⁴ / (384·E·I)`. Ortadaki sıkıştırma
statik bandın altına inmemelidir: `δ ≤ d·(ε_nom − ε_min)`. Buradan:

`p_max = (384·E·I·d·(ε_nom − ε_min) / q)^(1/4)`

Örnek: 4 mm kapak, kenar şeridi et kalınlığı (4 mm) genişliğinde, ε_nom = 0,20, ε_min = 0,10.

| Kapak | E (MPa) | p_max |
|---|---|---|
| FDM PETG | 1500 [Prusament] | ≈ 37 mm |
| CNC Al 6061 | 68 900 | ≈ 97 mm |

Sonuç: sabit 80 mm sınırı plastik kapak için gevşek, alüminyum için sıkı. FDM hesabı Wevolver'ın ~35 mm pratiğiyle
örtüşüyor. Formül dördüncü kök olduğu için girdilerdeki 2 katlık belirsizlik sonucu yalnız ~%19 değiştirir. Kenar
şeridi modeli kapağın iç kısmının katkısını saymaz; bu yüzden ihtiyatlıdır.

### 3.3 Delikler ve kablo girişleri

- Her delik, vida, konnektör, rakor ya da havalandırma elemanı bir sızıntı yoludur; sayıları en aza indirilir
  [AIM][Rogers-Fail][Gore-Elec][Bud].
- **Kablo rakoru.** Kablo çapı rakorun sıkma aralığında olmalı; delik diş çapı + ~0,5 mm; içte kontra somun için anahtar
  payı; conta düz ve temiz yüzeye oturur [Lapp][IEC62444]. Rakor plakasında kenardan ~22 mm delme bölgesi
  (Weidmüller örneği) [Weidmuller].
- **Önceden fişlenmiş kablo.** Fiş rakordan geçmez. İki yol var: kablo rakordan geçirilip fiş sonra takılır (sahada
  takılan fiş) ya da bölünebilen kablo girişi kullanılır [icotek][Phoenix-CES].
- **Sahada sık takılıp çıkan bağlantı.** IP67 panel konnektörü ya da kuplörü: RJ45, USB, M12, SMA
  [Harting][Conec][LCom-WPRJ][Bulgin-USBC][RS-USBA]. IP67 RJ45 kuplörün panel kesimi ~25,7–27 mm, en kalın panel
  ~3,2 mm (L-com ve Conec çizimleri, bir satıcı listesi; (V)); küçük kutuda duvar yüksekliği yetmeyebilir.
- **Servis portu.** IP sınıflı kapak ya da tıpa [LCom-Cap][SameSky]. Yalnız kapalıyken IP; kullanım sırasında koruma yok.
- **Girişlerin yeri.** Kurulumda alta bakan yüzde ve kabloda damlama döngüsüyle; su kablo boyunca girişe akmaz
  [Extreme-Drip][IMD-Entry].

### 3.4 Basınç dengeleme ve yoğuşma

- Kapalı kutu ısınıp soğudukça iç basınç değişir. Bu contayı zorlar, nemi içeri pompalar, yoğuşma yapar
  [Gore-Guide][Gore-Cycle][Wevolver].
- Membranlı (ePTFE) basınç dengeleme elemanı yağmur almayan yan yüze, membran aşağı ya da yana bakacak şekilde konur
  [Gore-Guide]. Ikra'da IP-VENT bilgi kuralı ve M12 eleman parçası var.
- Yoğuşmaya karşı: basınç dengeleme, nem alıcı, ısıtıcı, drenaj [Spelsberg][OKW][Essentra].

### 3.5 Isı

Kapalı kutuda ısı yalnız duvarlardan çıkar. AutomationDirect: `ΔT(°F) = 4,08·Q/A(ft²) + 1,1`; metrik karşılığı
`ΔT(°C) ≈ 0,21·Q/A(m²) + 0,6` [AutomationDirect][Polycase]. Örnek: 5 W, ~100 × 100 × 35 mm kutu (A ≈ 0,034 m²) →
ΔT ≈ 31 K. Sonuç kartın çalışma aralığı ve gövde malzemesinin sürekli kullanım sıcaklığıyla karşılaştırılır.

### 3.6 Malzeme ve üretim

- Dış mekânda UV ve hidroliz dayanımı (ASA, PC, PC/ABS; UL 746C f1) [Bopla][Epec-f1]. NBR O-ring UV ve ozona
  dayanıksızdır; dış mekânda EPDM ya da VMQ (Ikra V2.8).
- FDM'de katmanlar ve çevreler arası boşluk sızıntı yoludur: en az 3–4 çevre, artırılmış akış, kuru filament, iç yüzey
  kaplaması [Springer-FDM][UDel-PETG][Taguchi2025]. PETG pratik temel, güneş altında ASA daha iyi [Qidi][Sovol].
- Plastik-plastik sıkı geçme conta değildir; conta kanalda konumlanmalıdır [Qidi].

### 3.7 Test

IEC 60529 testleri; seri üretimde basınç düşümü (sızdırmazlık) testi [DesignElec]. Ikra'da IP-TEST bilgi kuralı.

## 4. Ticari IP65 kutular ve bu 5 kart için yapılmış çalışmalar

| Kart ailesi | Örnekler | Port ve kablo çözümü |
|---|---|---|
| Raspberry Pi | Sixfab IP65 dış mekân kutusu [Sixfab][Sixfab-Asm], Altelix [Altelix], Corpshadow [Corpshadow], Phidgets kutu kılavuzu [Phidgets] | Kart montaj plakasında tamamen içeride; güç ve Ethernet kablo rakorundan; anten SMA panel konnektöründen |
| Arduino | Littlebird flanşlı kutu + PG7 rakor [Littlebird], qBox (SMA panel) [qBox], SparkFun [SparkFun] | Kart içeride; kablolar rakordan; anten panel konnektöründen |
| ESP32 / LoRa | RAK 3B baskı dış mekân kutuları [RAK], Meshtastic güneş panelli baz istasyonu [Meshtastic] | Kablolar rakordan; anten panel konnektöründen |
| Saha düğümü | UCSD ENTS (öğrenci projesi) [UCSD] | Kapalı kutu, kablo rakorları |
| Nucleo-64 | Yayımlanmış IP65 kutu çalışması bulunamadı | — |

**Ortak örüntü.** Kart kutunun içinde tamamen kapalıdır; kartın kendi konnektörleri duvara pencere olarak açılmaz.
Dışarı çıkanlar şunlardır: güç ve veri kabloları rakordan, anten SMA panel konnektöründen, sık takılıp çıkan bağlantılar
IP67 panel konnektöründen. Programlama ya da SD kart gibi servis işleri kapak açılarak yapılır. İncelenen örneklerin
hiçbiri kartın USB, HDMI ya da RJ45 portunu kapaklı bir pencereyle dışarı açmıyor.

## 5. Mekanik tasarım mühendislerinin IP65 muhafazada dikkat ettikleri

1. **IP hedefini test koşuluyla tanımlamak.** IP65 jet ile IP67 daldırma farklı iddialardır; ikisi gerekiyorsa ikisi ayrı
   test edilir.
2. **Önce sızdırmazlık hattını tasarlamak.** Tek ve sürekli conta halkası, köşe radyüsü, düz oturma yüzeyi.
3. **Conta seçimi ve sıkıştırma penceresi.** O-ring yüz contası %20–30 (nominal ~%25), köpük conta %25–35. Kanal
   doluluğu ve O-ring gerilmesi sınır içinde. Kanal derinliği toleransı pencereyi yer.
4. **Sıkıştırmanın düzgünlüğü.** Vida aralığı kapak rijitliğine ve contanın kuvvetine göre seçilir (plastikte ~35 mm).
   Vidalar arasında kapak şişmez. Vida conta halkasının içindeyse başının altına sızdırmazlık pulu konur.
5. **Delik sayısını en aza indirmek.** Her penetrasyon gerekçelendirilir; kullanılmayan port duvara açılmaz.
6. **Kablo girişi.** Rakorun sıkma aralığı kablo çapına uyar. Önceden fişlenmiş kablo için sahada takılan fiş ya da
   bölünebilen giriş seçilir. Kontra somuna anahtar payı bırakılır. Girişler alta bakan yüze konur, kabloya damlama
   döngüsü verilir.
7. **Sahada takılıp çıkan bağlantılar.** IP67 panel konnektörü kullanılır. Servis portları IP kapak ya da tıpayla kapanır
   ya da kapak açılarak erişilir.
8. **Basınç dengeleme ve yoğuşma.** Membranlı eleman, gerekirse nem alıcı.
9. **Isı.** Kapalı kutuda sıcaklık artışı güce ve yüzey alanına bağlıdır. Gerekirse metal gövde, ısı yolu ya da daha
   büyük kutu.
10. **Malzeme.** UV (f1), sıcaklık ve kimyasal dayanım; conta malzemesinin dış mekân dayanımı ve kalıcı sıkışması.
11. **Tolerans ve ısıl genleşme.** Farklı malzemelerin genleşme farkı ve kanal toleransı hesaba katılır.
12. **Montaj ve servis.** Kartın takılabildiği, fişin takılabildiği (fiş boyu ve kablo bükülme yarıçapı kadar yer) ve
    kapak yeniden kapanınca contanın yerinde kaldığı bir yerleşim.
13. **RF.** Dahili anten metal parçalardan uzak tutulur; metal kutuda anten panel konnektörüyle dışarı alınır.
14. **Üretim süreci.** FDM'de katman sızıntısı, enjeksiyonda eğim ve çökme, CNC'de yüzey kalitesi.
15. **Doğrulama.** IEC 60529 tip testi, seri üretimde sızdırmazlık testi.

## 6. Ikra'ya etkisi

| Konu | Ikra V2.10 | Literatür | Karar (tasarım belgesi) |
|---|---|---|---|
| Port yolu | Her konnektöre kapaklı pencere | Kart içeride; dışarıya yalnız gereken bağlantılar | Kullanım odaklı yol; kullanım bilinmiyorsa en az penetrasyon |
| Fiş verisi | Yalnız USB-C | USB-C dışında yayımlanmış zarf yok | Aile tablosu (kaynaklı + (V)), genel yedek; kural uyarıya iner |
| Kapak sığmazsa | Çıkmaz (taban, kenar) | — | Düzeltme merdiveni: kartı yükselt, kutuyu uzat, servise çevir |
| Vida aralığı | Sabit 80/60/50 mm | Kapak rijitliğine ve conta kuvvetine bağlı | Fiziksel sınır ve otomatik kenar vidaları |
| Anten yanında metal | Kısmi düzeltme | ≥ 15 mm | Anten tarafında kutuyu uzatma düzeltmesi |
| Isı | Kontrol yok | ΔT = f(Q, A) | İsteğe bağlı ısı yüküyle kontrol |
| Doğrulama | Tek kart | — | Tüm kartlar × tüm kullanım senaryoları + görülmemiş kartlar |

**Port sorusunun cevabı.** "Kullanıma göre" doğru, ama tek başına yetmez. Üç ek gerekir:

1. Kullanım bilinmediğinde varsayılan en az penetrasyondur: yalnız güç girişi, kablo uçları ve RF dışarı çıkar.
2. Her kullanımın gerçekleşmesi (rakor, panel konnektörü, kapak, kapak açılarak servis) otomatik ve çıkmazsız olmalı.
3. Doğrulama bütün kartlarda ve bütün kullanım seçeneklerinde yapılmalı, yalnız varsayılanda değil.

## 7. Doğrulanamayan ve açık konular

- Karşı fiş gövdesi (overmold) ölçüleri yalnız USB-C için yayımlanmış (USB-IF, 12,35 × 6,5 mm). Mikro-USB sınırı
  Micro-USB 1.01 belirtiminde var ama metne ulaşılamadı. RJ45, HDMI, DC jak ve ses fişinde standart sınır yok (V).
- Fiş boyu (gerilme gidericiyle) standart değil (V).
- IP67 RJ45 ve USB kuplörlerinin kesim ölçüleri ürün çizimlerinden doğrulanmalı.
- Lindley bağıntısının özgün makalesi okunamadı (ikincil kaynak). Değer Parker grafiğiyle mertebe olarak kontrol edildi.
- IEC 60529, IEC 62444 ve ISO 3601-2 tam metinleri ücretli.

## 8. Görülmemiş kartlar (doğrulama için)

Mevcut 5 kartla aynı olmayan, tasarım uzayını genişleten 4 kart önerildi:

| Kart | Neden farklı | Ölçü kaynağı |
|---|---|---|
| Raspberry Pi Pico W | Çok küçük (51 × 21 mm), tek mikro-USB, kart üstü anten | Pico W veri sayfası [PicoW] |
| BeagleBone Black | İki kısa kenarda konnektör (DC jak + RJ45 / USB-A), alt yüzde mini-USB, mikro-HDMI, microSD | BeagleBone Black SRM [BBB] |
| Olimex ESP32-EVB | Kare (75 × 75 mm), röle klemensleri (saha kablosu), RJ45, DC jak, microSD | Olimex açık donanım KiCad dosyaları ve kullanım kılavuzu [Olimex-EVB] |
| NVIDIA Jetson Nano Developer Kit | Büyük (100 × 79 mm), yüksek soğutucu (~30 mm), 5–10 W, arka kenarda yoğun port sırası | NVIDIA kullanıcı kılavuzu ve taşıyıcı kart belirtimi [Jetson][Farnell-Jetson] |

## 9. Kaynaklar

**Standartlar**

- [IEC60529] IEC 60529:2013 (kamuya açık kopya): <https://law.resource.org/pub/us/cfr/ibr/inc/iec/iec.60529.2013.pdf>;
  ANSI/IEC 60529-2020 kapsam: <https://www.nema.org/docs/default-source/about-us-document-library/ansi-iec_60529-2020-contents-and-scopef0908377-f8db-4395-8aaa-97331d276fef.pdf>
- [NEMA-Types] NEMA, Enclosure Types: <https://nema.org/docs/default-source/products-document-library/nema-enclosure-types.pdf>
- [NEMA-FAQ] NEMA, Enclosures FAQ: <https://www.nema.org/Standards/About-Standards/Documents/FAQ-Enclosures.pdf>
- [UL-62368] UL, IEC 62368-1 soru-cevap: <https://www.ul.com/resources/iec-62368-1-ask-engineers-question-and-answer-page>
- [Force-AnnexY] FORCE Technology, IEC 62368-1 Ek Y: <https://forcetechnology.com/-/media/force-technology-media/pdf-files/unnumbered/product-compliance-and-testing/product-compliance/it-av-udstyr-til-udendrs-brug-appendix-y.pdf>
- [Epec-f1] Epec, UL 746C f1: <https://blog.epectec.com/f1-rating-for-outdoor-plastic-hmi-enclosures-ul-746c>
- [Bopla] Bopla, dış mekân dayanımı: <https://www.bopla.de/en/technical-data/technical-information/plastic/outdoor-capabilities>
- [IEC62444] IEC 62444: <https://webstore.iec.ch/publication/7034>
- [CMP] CMP Products, IEC 62444 ve kurulum riski: <https://cmp-products.com/insights/mitigating-electrical-installation-risk-as-standard>
- [ISO3601-2] ISO 3601-2: <https://www.iso.org/standard/85921.html>
- [DesignElec] Designing Electronics, IP testi: <https://designing-electronics.com/ensuring-enclosure-quality-through-ip-testing>

**Conta, O-ring, sıkıştırma**

- [Rogers-Mech] Rogers, The Mechanics of Enclosure Seal Design: <https://rogerscorp.com/blog/2025/the-mechanics-of-enclosure-seal-design-gap-spacing-cfd-and-compressibility>
- [Rogers-Guide] Rogers, Sealing and Gasketing Design Guide: <https://tools.rogerscorp.com/documents/944/hpf/poron/industrial/Sealing-and-Gasketing-Design-Guide.aspx>
- [Rogers-Fail] Rogers, 6 Reasons Why Gaskets Fail: <https://rogerscorp.com/blog/2025/6-reasons-why-gaskets-fail-design-and-assembly>
- [Marco] Marco Rubber, O-Ring Gland General Design Considerations: <https://www.marcorubber.com/downloads/Marco-O-Ring-Gland-General-Design-Considerations.pdf>
- [Valve-Parker] Valve Magazine, Basics of Elastomeric Seal Design: <https://www.valvemagazine.com/articles/basics-of-elastomeric-seal-design>
- [AppleRubber] Apple Rubber, Seal Design Guide: <https://www.applerubber.com/seal-design-guide/operating-environment-factors/seal-compression-squeeze/>
- [Parker-ORing] Parker, O-Rings: <https://www.parker.com/us/en/divisions/o-ring-and-engineered-seals-division/resources/seal-solutions-guide/dynamic-sealing/o-ring.html>
- [Parker-Force] Parker eHandbook, O-Ring Compression Force: <https://parker.com/promotionsite/oring-ehandbook/us/ehome/ci.O–Ring-Compression-Force,EN.EN>
- [Lindley] P. B. Lindley, Compression Characteristics of Laterally Unrestrained Rubber O-Rings, J. IRI, 1967 (özgün metin okunamadı)
- [XMB-Lindley] Lindley bağıntısı ve örnek: <https://www.xmbestseal.com/info/how-to-calculate-rubber-seal-compression-force-103529791.html>
- [Gent-Shore] Shore durometer, Gent bağıntısı: <https://en.wikipedia.org/wiki/Shore_durometer>
- [Hisco] Hisco, FIPG ve kesilmiş conta: <https://www.hisco.com/blog/IP-6xGasket>
- [MechSci2026] Mechanical Sciences 17, 123 (2026): <https://ms.copernicus.org/articles/17/123/2026/>
- [Polymers2023] Polymers 15(14), 3073 (2023): <https://mdpi.com/2073-4360/15/14/3073>
- [Parker-FEA] Parker, FEA SSS: <https://parker.com/content/dam/Parker-com/Literature/Composite-Sealing-Systems-Division/CSS-FEA-FAQs.pdf>
- [SAE830216] SAE 830216, Design Considerations for Deflection of a Rigid Flange-Gasket Joint: <https://saemobilus.sae.org/papers/design-considerations-deflection-a-rigid-flange-gasket-joint-830216>
- [SAE810362] SAE 810362, Creating Gasket Seals on Rigid Flanges: <https://saemobilus.sae.org/papers/creating-gasket-seals-rigid-flanges-810362>
- [IMechE] IMarEST/IMechE flanş-conta bildirisi: <https://library.imarest.org/record/2081/files/2108.pdf>
- [Amorim] Amorim, Gasket design guidelines: <https://amorimcorksolutions.com/en-us/about-us/blog/gasket-design-guidelines/>

**Muhafaza tasarım kılavuzları**

- [Wevolver] Wevolver / Jiga, Designing a Waterproof Enclosure: <https://www.wevolver.com/article/designing-a-waterproof-enclosure-a-simple-guide>
- [Fictiv] Fictiv, su geçirmez muhafaza: <https://www.fictiv.com/?p=2118>
- [DigiKey-Hammond] DigiKey, Hammond dil-kanal kutular: <https://www.digikey.com/en/articles/keep-electronic-projects-secure-and-weatherproof-with-the-right-enclosures>
- [RJC] RJC Mold, IP muhafaza: <https://rjcmold.com/?p=17598>
- [AIM] AIM Processing, 4 Tips for Waterproofing: <https://www.aimprocessing.com/blog/4-tips-for-waterproofing-electronic-enclosures>
- [Bud] Bud Industries, IP67 kutu seçimi: <https://www.budind.com/blog/2026/04/selecting-an-ip67-enclosure-for-outdoor-electronics-applications/>
- [Gore-Elec] Gore, Electronics protection: <https://www.gore.com/sites/default/files/2016-04/article-electronics-protection_0.pdf>
- [Hammond-Mods] Hammond, Mods whitepaper: <https://assets.rs-online.com/image/upload/v1698878355/MKT/LP/Suppliers/hammond/watertight-plastic-enclosures/Hammond_Mods_Whitepaper.pdf>
- [DigiKey-Sealed] DigiKey, sealed connectors: <https://www.digikey.com/en/articles/how-to-design-for-rugged-environments-using-sealed-connectors>

**Kablo girişi, konnektör, servis kapağı**

- [Lapp] Lapp, rakor montaj ölçüleri ve anahtar ağızları: <https://contentmedia.lappcdn.com/e/lapp/M54SitxM8Gk9LnRHkhruMw~~>
- [Weidmuller] Weidmüller Klippon TB, delme bilgisi: <https://www.manualslib.de/manual/601741/Weidmuller-Klippon-Tb-Ql.html?page=7>
- [icotek] icotek KEL-FG-ER: <https://www.icotek.com/en/products/cable-entry-systems/kel-fg-er>
- [Phoenix-CES] Phoenix Contact CES: <https://www.mouser.in/new/phoenix-contact/PhoenixCES/>
- [Harting] Harting IP67 konnektörler: <https://b2b.harting.com/files/livebooks/en/PRD0200000100145/downloads/164.pdf>
- [Conec] Conec IP67 RJ45: <https://www.mouser.com/catalog/specsheets/conec_cnecs00245-1.pdf>
- [LCom-WPRJ] L-com WPRJ IP67 kuplör: <https://www.digikey.ca/en/product-highlight/l/l-com/wprj-series-ip67-cat5e-couplers>
- [LCom-Drawing] L-com WT67KC5RM çizimi: <https://l-com.com/Images/Downloadables/2D/WT67KC5RM_2D.pdf>
- [Bulgin-USBC] Bulgin Buccaneer USB-C: <https://www.mouser.in/new/bulgin/bulgin-400-c-type-usb-buccaneer-connectors>
- [RS-USBA] RS PRO IP67 USB-A: <https://uk.rs-online.com/web/p/usb-connectors/2317878>
- [LCom-Cap] L-com USB su geçirmez kapak: <https://l-com.com/usb-usb-cover-waterproof>
- [SameSky] Same Sky, IP sınıflı konnektörler: <https://sameskydevices.com/blog/the-basics-of-ip-ratings-and-ip-rated-connectors>
- [Extreme-Drip] Extreme Networks, damlama döngüsü: <https://documentation.extremenetworks.com/wireless/AP_Guides/AP460ie/GUID-5AF0F207-3773-4BE5-8958-ED7D6A55E748.shtml>
- [IMD-Entry] Kablo girişi yeri: <https://industrialmonitordirect.com/blogs/knowledgebase/how-do-cable-entry-locations-affect-panel-compliance>

**Fiş ölçüleri**

- [USB-C-Overmold] USB-IF Type-C uyum belgesi (Ikra plugs.json; DigiKey forum tartışması): <https://forum.digikey.com/t/overmold-size-of-the-usb-c-male-end/70874>
- [IEC62680] IEC 62680-2-2 (mikro-USB): <https://standards.iteh.ai/catalog/standards/iec/22d5dcb1-cc97-482f-9bc0-5f3cd0f848a9/iec-62680-2-2-2015>
- [ICT-RJ45] ICT Today, RJ45 ve TIA-1096-A: <https://online.flippingbook.com/view/819806489/14-15/>
- [TE-USB] TE 114-40059: <https://www.te.com/commerce/DocumentDelivery/DDEController?Action=showdoc&DocId=Specification+Or+Standard%7F114-40059%7FA%7Fpdf%7FEnglish%7FENG_SS_114-40059_A.pdf%7F3-5646547-0>

**Havalandırma, yoğuşma, ısı**

- [Gore-Guide] Gore, protective vents tasarım kılavuzu: <https://www.gore.com/resources/design-guide-gorer-protective-vents-building-enclosures-handle-real-world-environments>
- [Gore-Cycle] Gore, sıcaklık çevrimi: <https://www.gore.com/sites/default/files/resources/pdf/2025-07/ptv-techinfo-temperature-cycling-us.pdf>
- [Spelsberg] Spelsberg, yoğuşma: <https://envirotech-online.com/news/air-monitoring/6/spelsberg/combating-condensation-in-enclosure-installations/44474>
- [OKW] OKW, yoğuşma: <https://blog.okw.com/en/blog/how-to-prevent-condensation-in-sealed-enclosures>
- [Essentra] Essentra, yoğuşma: <https://www.essentracomponents.com/en-us/news/guides/how-to-prevent-condensation-in-enclosures>
- [AutomationDirect] AutomationDirect, Enclosure environment: <https://support.automationdirect.com/notes/enclosure_environment.html>
- [Polycase] Polycase, sıcaklık artışı: <https://www.polycase.com/techtalk/aluminum-enclosures/how-to-calculate-temperature-rise-inside-enclosures.html>

**FDM su geçirmezliği ve malzeme**

- [Springer-FDM] Springer, FDM parçalarda su geçirmezlik: <https://link.springer.com/chapter/10.1007/978-3-030-68024-4_19>
- [UDel-PETG] University of Delaware, PETG su geçirmezliği: <https://www.urp.udel.edu/summer-sym-pres/optimizing-fff-printing-parameters-for-watertightness-in-3d-printed-parts-made-of-petg/>
- [Taguchi2025] BIPCM 2025, Taguchi: <https://reference-global.com/article/10.2478/bipcm-2025-0023>
- [Qidi] QIDI, 3D baskı elektronik kutusu: <https://qidi3d.com/blogs/guides/3d-printed-electronics-enclosure>
- [Sovol] Sovol, dış mekân kutusu: <https://www.sovol3d.com/blogs/news/3d-printed-electronics-enclosure-for-smart-gardening-what-actually-matters-outdoors>
- [Prusament] Prusament PETG TDS (Ikra rules/fdm/petg.json, tensile_modulus_src)

**Ticari kutular ve kart çalışmaları**

- [Sixfab] <https://sixfab.com/product/raspberry-pi-ip65-outdoor-iot-project-enclosure/>
- [Sixfab-Asm] <https://docs.sixfab.com/page/raspberry-pi-ip54-outdoor-project-enclosure-assembly-instructions>
- [Corpshadow] <https://corpshadow.biz/raspberry-pi/raspberry-pi-ip65-weatherproof-iot-project-enclosure>
- [Altelix] <https://docs.altelix.com/datasheets/DS_NP120907WY-MCB.pdf>
- [Phidgets] <https://phidgets.com/docs/Enclosure_Guide>
- [Littlebird] <https://littlebirdelectronics.com.au/products/flanged-weatherproof-enclosure-with-pg-7-cable-glands>
- [qBox] <https://www.tindie.com/products/iotbotscom/qbox-diy-iot-enclosure-kit-one-sma/>
- [SparkFun] <https://sparkfun.com/news/3320>
- [RAK] <https://docs.rakwireless.com/product-categories/accessories/3d-printable-enclosures/outdoor/>
- [Meshtastic] <https://www.printables.com/model/297089-v2-meshtastic-3w-solar-enclosure-base-station-lora>
- [UCSD] <https://sites.google.com/eng.ucsd.edu/mae156b-2025winter-team11/final-design>

**Görülmemiş kartlar**

- [PicoW] Raspberry Pi Pico W veri sayfası: <https://pip-assets.raspberrypi.com/categories/686-raspberry-pi-pico-w/documents/RP-008312-DS-2-pico-w-datasheet.pdf>
- [BBB] BeagleBone Black, mekanik bölüm: <https://docs.beagleboard.io/boards/beaglebone/black/ch09.html>
- [Olimex-EVB] Olimex ESP32-EVB: <https://www.olimex.com/Products/IoT/ESP32/ESP32-EVB>
- [Jetson] NVIDIA Jetson Nano Developer Kit kullanıcı kılavuzu: <https://developer.download.nvidia.com/embedded/L4T/r32-3-1_Release_v1.0/Jetson_Nano_Developer_Kit_User_Guide.pdf>
- [Farnell-Jetson] Jetson Nano Developer Kit veri sayfası (100 × 79 × 30,21 mm): <https://www.farnell.com/datasheets/3799946.pdf>
