# Plaka kalınlığı (V2.13) — kısa tasarım

**Durum:** onaylandı ("Önce kalınlığı düzelt", 2026-12-06). Onaylanan öneri, iki madde:

- "Kalınlığı kartın en büyük iki karşılıklı düz yüzünden ölçmek."
- "Plakadan taşan lehimleri yükseklik saymak; böylece kutunun tabanı alttaki lehimlere çarpmaz."

"(karar)" ile işaretli maddeler uygulayıcının çağrısıdır.

## Amaç

GrabCAD'deki SolidWorks Arduino UNO'da kart gövdesine lehim bağlantıları modellenmiş. Plakadan üstte 0,65 mm'ye, altta 0,8 mm'ye
kadar taşıyorlar. Ikra kalınlığı gövdenin sınır kutusundan alıyor; bu kartta 3,1 mm buluyor, asıl plaka 1,65 mm.

Sonuçları:

- Delik bulucu delik duvarının kalınlığın en az %60'ı olmasını istiyor. Dört Ø3,175 mm montaj deliğinin duvarı 1,65 mm olduğu
  için hepsi eleniyor, kart kenar desteğiyle tutuluyor.
- Kartın üst ve alt yüzü sınır kutusundan alındığı için destek ve baskılar plakaya değil, lehim seviyesine göre konuyor.
- Vida boyunda sıkıştırılan kalınlık da 3,1 mm sayılıyor.

## Hedefler

- Kartın üst ve alt yüzü plakanın kendi yüzleridir. Kalınlık aradaki mesafedir.
- Gövdenin plakadan taşan kısımları (lehim, pin ucu, kalın pad) kartın üstünde ve altında yükseklik olarak sayılır: kutu tabanı
  ve kapak onları da aşar.
- Aynı çıkıntılar yerel engel olarak da sayılır. Standoff, kenar desteği, kapak baskısı ve vida başı onların üstüne oturmaz.
- Temiz plakalı kartta (gövde yalnız plaka) hiçbir şey değişmez.

## Kapsam dışı

- Kart tespiti (hangi parçanın kart olduğu) bugünkü gibi sınır kutusuyla yapılır.
- Çıkıntıların ne olduğu ayırt edilmez; hepsi "lehim/pad çıkıntısı" sayılır.

## Yaklaşımlar

1. **Kart gövdesinin üçgenlerinden düz yüz alanı (seçilen).** Kart normaline dik üçgenler düzlem düzlem toplanır. Yukarı ve
   aşağı bakan en büyük düzlemler plakanın üst ve alt yüzüdür. Ağdan başka veri istemez.
2. Kalınlığı 1,6 mm gibi standart değerlere yuvarlamak: ince ya da kalın kartta yanlış sonuç verir. Reddedildi.
3. Yalnız delik bulucudaki %60 sınırını gevşetmek: delikler bulunur ama destek, vida boyu ve yükseklikler yanlış kalır.
   Reddedildi.

## Kararlar

- **Plaka yüzleri (karar):** yalnız kart eksenine dik üçgenler sayılır: normalin eksendeki bileşeni |n| ≥ 0,9999, yani en çok
  0,8° eğim. Bunlar 0,01 mm aralıkla düzlemlere toplanır. Yönü vertex normallerinden alınır. Her iki yüzün alanı kartın sınır kutusu alanının en az %30'u olmalı (V).
  Kalınlık en az 0,2 mm olmalı (kart tespitindeki alt sınır). Biri tutmazsa bugünkü gibi sınır kutusu kullanılır.
- **Çıkıntı eşiği (karar, V):** plakadan 0,2 mm'den az taşan yüzler plakaya sayılır. Bakır (35–70 µm), lehim maskesi ve ince
  pad bu sınırın altında kalır. Lehim bağlantıları ve pin uçları (bu modelde 0,3–0,8 mm) üstündedir.
- **Çıkıntı adaları (karar):** çıkıntı yapan B-rep yüzleri taraf taraf (üst/alt) kümelenir. Kutuları 0,05 mm'den yakın olanlar
  aynı adadır. Her ada bir kutu engelidir. Engelin adı "lehim/pad çıkıntısı (<kart adı>)" olur. 0,2 mm eşiği yüz başınadır:
  daha alçak yüz (pad, bakır döküm) adalara girmez. Girseydi geniş bir döküm, üstündeki bütün lehimleri döküm boyu tek bir
  engelde birleştirirdi.
- **Yükseklik:** en yüksek parça hesabı çıkıntıları da sayar. Çıkıntı en yüksekse adı bu olur.
- **Delikler:** delik bulucu plaka kalınlığını ve plaka yüzlerini kullanır. Çıkıntılar delik doluluğu sınamasına girmez; bir
  montaj deliğinin çevresindeki pad halkası deliği dolu göstermesin.
- **Engel:** tasarımda çıkıntı kutuları bileşen engellerine eklenir. Böylece standoff çakışması, kenar desteği ve kapak baskısı,
  vida başı, kapak borusu ve köşe boss sınamaları onları görür.
- **Takma yolu:** kaydırarak takmada kartın hareket eden kutusu gövdenin sınır kutusu yüksekliğini alır; alttaki lehim kayarken
  standoff'a çarpmasın.
- **Bilgi notu:** çıkıntı varsa "Kart okundu" altında sayısı, en büyük yükseklikleri ve plaka kalınlığı yazılır.

## Doğrulama

- Testler (catalog.html), sentetik kart üzerinde: plaka + üstte ve altta lehim çıkıntısı + ince pad, aynı gövdede.
  - Kalınlık plakadır, dört delik bulunur.
  - Alttaki en büyük yükseklik lehimdir.
  - İnce pad çıkıntı sayılmaz.
  - Geniş ama alçak bir yüzün (0,05 mm bakır döküm) üstündeki iki lehim ayrı ada kalır.
  - Tasarımda standoff altındaki lehim çakışma olarak çıkar.
- Temiz plakalı kartta analiz değişmez. Düz yüzü olmayan gövdede sınır kutusuna düşülür.
- Dokuz örnek kart × 3 süreç V2.12 ile aynı kalmalı.
- GrabCAD UNO: 1,65 mm, dört montaj deliği, standoff'lu tasarım.
- Görülmemiş gerçek kart: yerelde duran, depoya girmeyen bir kart eski ve yeni kodla karşılaştırılır.

## Sonuç

- Testler: 687 geçti, 0 başarısız (149 kural).
- Son incelemede bulunan açık: ilk uygulama 0,2 mm eşiğini adaya uyguluyordu, yüze değil. Geniş alçak bir yüz üstündeki
  lehimleri tek dev adada birleştirebiliyordu (testte döküm boyu 60 × 40 mm'lik tek engel). Eşik yüz başına alındı; test önce
  kaldı, sonra geçti.
- Dokuz kart × 3 süreç: 27/27 sonuç sürüm damgası dışında V2.12 ile aynı. Yerelde duran, depoya girmeyen gerçek kart 3 süreçte
  V2.12 ile aynı; FDM katı modeli kurulur.
- GrabCAD UNO: plaka 1,65 mm (sınır kutusu 3,1 mm), 173 çıkıntı, üstte en çok 0,65 mm, altta en çok 0,8 mm. Dört Ø3,175 mm
  montaj deliği bulunur. Anında tasarım M2 seçer ve pin başlığının yanındaki deliği bırakır. DC jakının arkasındaki delikte
  Ø6,4 boss sığmaz (FAS-COLLIDE, en çok Ø5,56); en az üç delik korunduğu için arama orada durur, karar kullanıcınındır.
  Tarayıcıda "Bu deliği kullanma" denendi: 0 hata, 0 uyarı, katı model kurulur. Kalan iki delik kartın aynı kenarında
  kalır; bunu uyaran kural yok (ayrı iş).
- Eşik yüz başına alındıktan sonra her şey yeniden koşuldu: 687 test, 27/27 ve yerel kart 3/3 V2.12 ile aynı, UNO'da yine
  173 çıkıntı ve aynı sonuç.
- Düz yüz eşiği ilk denemede |n| ≥ 0,99 idi. Neredeyse düz, hafif eğik üçgenler plakanın üstünü 0,011 mm kaldırdı ve kalınlık
  1,66 mm çıktı. Eşik 0,9999'a çıkarıldı: CAD düzlem yüzünün normali tam ±1 olduğundan plaka yüzleri etkilenmez.
