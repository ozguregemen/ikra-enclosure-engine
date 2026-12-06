# Kartın dengeli tutulması (V2.14) — kısa tasarım

**Durum:** onaylandı ("Evet, onaylıyorum", 2026-12-06). Seçilen yaklaşım: "A: üç nokta, yayılım".

"(karar)" ile işaretli maddeler uygulayıcının çağrısıdır; "(V)" kaynakta sayısal karşılığı olmayan varsayımdır.

## Amaç

GrabCAD'deki Arduino UNO'da Anında tasarım DC jakının arkasındaki delikte durur: Ø6,4 boss sığmaz, en çok Ø5,56 sığar
(FAS-COLLIDE). "Bu deliği kullanma" denince kalan iki vida kartın aynı kenarında kalır ve hiçbir kural uyarmaz. Kart, iki
vidayı birleştiren eksen çevresinde eğilebilir ve titreşimde yorulur.

Ayrıca FAS-COLLIDE yalnız deliği bırakmayı önerir. Oraya sığan hazır bir aralayıcı varsa onu önermez. Sığabilecek en büyük
çapı da en yakın engelden değil, ilk bulunan engelden hesaplar.

## Hedefler

- Kullanılan montaj delikleri ve kenar destekleri kartı en az üç noktadan, tek bir doğru üzerinde olmadan ve karta yayılarak
  tutmalı; tutmuyorsa uyarı ve "Kart kenarı tutucu" düzeltmesi.
- FAS-COLLIDE'da sığabilecek en büyük çap en yakın engelden hesaplanır.
- FAS-COLLIDE, sığan bir hazır aralayıcı varsa onu ikinci düzeltme olarak önerir.

## Kapsam dışı

- Boşta kalan köşe için mesafe sınırı (B yaklaşımı). Kaynaklarda sayısal sınır yok; titreşim analiziyle birlikte ele alınır.
- Titreşim, doğal frekans ya da sehim hesabı.
- Anında tasarımın karar bedelleri değişmez.

## Yaklaşımlar

1. **A: üç nokta ve yayılım (seçilen).** En az üç nokta (MOKO), tek doğru üzerinde olmama ve kenar tutucudaki %25 yayılım
   ölçüsü. Kaynakların desteklediği kısım bu. Örnek kartların bugünkü sonuçları bu ölçülerden geçer.
2. B: A'ya ek olarak köşe mesafesi sınırı. Eşik varsayım olurdu; UNO örneğinde USB köşesi yaklaşık 50 mm boşta kaldığı için
   uyarı çıkar ve Anında tasarım kenar desteği ekler, yani varsayılan tasarımlar değişir. Reddedildi.
3. Yayılımı dışbükey zarfın alanıyla ölçmek: üç delikte zarf üçgendir, alanı sınır kutusunun en çok yarısıdır. UNO örneğinin
   iyi dağılmış üç deliği 0,20 verir; ayrı bir eşik gerekirdi. Reddedildi; zarf yalnız doğrusallık için kullanılır.

## Kararlar

### Yeni kural FAS-HOLE-SPREAD (uyarı)

- **Başlık:** "Kartın dengeli tutulması (delik dağılımı)". Kategori bağlantı, bütün süreçler, güven orta. Kaynaklar MOKO
  Technology montaj deliği rehberi (yeni kaynak) ve MacroFab.
- **Ne zaman:** en az bir montaj deliği kullanılıyorsa. Hiç delik yoksa ya da hiçbiri seçilmediyse bugünkü gibi
  FAS-NO-HOLES ve EDGE-SUPPORT geçerlidir.
- **Tutma noktaları:** kullanılan montaj deliklerinin merkezleri ve kenar tutucu açıksa alt desteklerin merkezleri. Kapak
  baskıları sayılmaz: kartı taşımaz, yalnız üstten sıkıştırır.
- **Üç sınama**, biri tutmazsa uyarı:
  - En az 3 nokta (MOKO: en az üç delik).
  - Yayılım: noktaların sınır kutusu alanı / kartın sınır kutusu alanı ≥ 0,25. EDGE-SUPPORT'taki ölçünün aynısı (V).
  - Doğrusallık: noktaların dışbükey zarfının en dar genişliği ≥ kartın kısa kenarının %25'i (V). Köşegen üzerinde dizilmiş
    üç delik yayılımdan geçer ama bu sınamadan geçmez.
- **Geçerse:** "tamam" bulgusu; ölçülen nokta sayısı, yayılım ve genişlik raporda görünür.
- **Düzeltme:** kenar tutucu kapalıysa "Kart kenarı tutucu" (açık). Anında tasarım da bu düzeltmeyi dener; karar bedeli
  bugünkü gibi 1.
- **Metin (karar):** neden tutmadığı tek cümlede. Örnek: "Kart yalnız 2 noktadan tutuluyor (2 montaj deliği); en az 3 nokta
  gerekir, kart iki vidayı birleştiren eksen çevresinde eğilebilir."
- **Kontrol listesi:** "Kart sığıyor mu" cevabının kurallarına eklenir (EDGE-SUPPORT gibi).

### Kenar tutucu delikle birlikte açıkken (karar)

Yeni uyarının düzeltmesi kenar tutucuyu delikler dururken açar. Bugün EDGE-SUPPORT bu durumda yalnız desteklere bakar: 3'ten
az destek bulursa hata verir, oysa vidalar da kartı taşır. Önerilen düzeltme yeni bir hata doğurmasın diye:

- Delik kullanılırken EDGE-SUPPORT destek sayısı ve yayılım için hata ya da uyarı vermez. Dağılımı vidalarla birlikte
  FAS-HOLE-SPREAD sınar. Hiç destek yeri bulunamazsa uyarı verir.
- Delik kullanılırken kapak baskısı bulunamazsa EDGE-PRESSER uyarı değil bilgi verir: vidalar kartı sıkıştırır.
- Deliksiz kartta ikisi de bugünkü gibi kalır.

### FAS-COLLIDE

- **En yakın engel:** kart altındaki engellerden deliğe en yakın olanı mesajdaki ad, "Göster" ve en büyük çap için kullanılır.
  Çakışma olup olmadığı kararı değişmez.
- **Hazır aralayıcı önerisi:**
  - Koşul: gövde tarafı bugün aralayıcı değil, vida boyutunda kütüphanede aralayıcı var ve altıgenin köşeden köşeye genişliği
    (anahtar ağzı × 1,155) en büyük çapa sığıyor.
  - Bulgunun ikinci düzeltmesi olur, örneğin "Hazır aralayıcı (M2, anahtar ağzı 4 mm)". Bütün deliklere uygulanır.
  - Tip seçimi: seçili aralayıcı tipi o boyutta varsa o, yoksa o boyutu olan ilk tip.
- **Anında tasarım bu öneriyi kendiliğinden uygulamaz (karar):** aralayıcıya geçmek bütün deliklere uygulanır, her deliğe
  aralayıcı ve alttan vida ekler, vida başları tabanın altında kalır. Karar bedeli 1 olduğundan arama onu her çakışmada delik
  bırakmaya (bedel 3) tercih ederdi. Düzeltme "yalnız kullanıcıya" diye işaretlenir; "Kalan sorun" açıklaması bunu söyler.

### Kütüphane: M2 aralayıcı

Kütüphanede yalnız M2,5 (anahtar ağzı 5) ve M3 (5,5) aralayıcı var. UNO'da Anında tasarım M2 seçer; M2,5'in köşe genişliği
5,78 mm, sığan en büyük çap 5,56 mm. M2 olmadan öneri UNO'da hiç çıkmaz. Dişi-dişi tipe M2 eklenir: anahtar ağzı 4 mm
(köşeden köşeye 4,62 mm). Değerler Würth WA-SBRII serisinden alınır, ölçü ve boylar üretici ya da dağıtıcı sayfasından
okunarak KAYNAKLAR'a yazılır. Arama sonucunda yalnız dağıtıcı sayfaları göründü; üretici sayfası okunamazsa bu "Durum"
alanında belirtilir.

## Doğrulama

- Testler (catalog.html):
  - Dört köşe deliği: tamam.
  - Aynı kenarda iki delik: uyarı, düzeltme kenar tutucu.
  - Köşegen üzerinde üç delik: doğrusallık uyarısı.
  - Bir köşede toplanmış üç delik: yayılım uyarısı.
  - İki delik ve açık kenar tutucu: destekler noktalara girer; EDGE-SUPPORT hata vermez.
  - FAS-COLLIDE: ilk sıradaki değil en yakın engel; aralayıcı sığınca öneri var, sığmayınca ya da zaten aralayıcıysa yok.
  - Anında tasarım "yalnız kullanıcıya" işaretli düzeltmeyi denemez.
- Dokuz örnek kart × 3 süreç: Anında tasarım kararları V2.13 ile aynı. Bulgularda yalnız yeni FAS-HOLE-SPREAD satırı ve en
  yakın engel farklıysa FAS-COLLIDE metni değişebilir. V2.13 çıktılarından ön hesap: delikli bütün kartlar geçer (yayılım en
  az 0,29, genişlik en az %30); ESP32-DevKitC'de delik yok, kural çalışmaz.
- Yerelde duran, depoya girmeyen gerçek kart: aynı karşılaştırma.
- GrabCAD UNO, tarayıcıda:
  - Anında tasarım yine DC jakı deliğinde durur; bulgu artık M2 aralayıcıyı da önerir.
  - "Bu deliği kullanma": FAS-HOLE-SPREAD uyarısı (2 nokta). "Kart kenarı tutucu" ile uyarı kalkar.
  - "Hazır aralayıcı" yolu: FAS-COLLIDE kalkar.

## Sonuç (2026-12-06)

- Uygulandı: FAS-HOLE-SPREAD (`edgehold.js` holdSpread ve holdSpreadCheck, `design.js` çağırır), delikli kartta kenar
  tutucu (vidalara ek alt destek), FAS-COLLIDE en yakın engel ve hazır aralayıcı seçeneği (`manual: true`), aramanın bu
  seçeneği denememesi (`dfm/instant.js` movesOf), kalan bulgunun gerekçesi (`design-ui.js` remainingWhy), Toolbox dişi-dişi
  M2 ve katalog kaynağı `moko`. 150 kural, 701 test, 0 başarısız.
- Korpus: 9 kart × 3 süreç, yerel gerçek kart × 3 ve GrabCAD UNO × 3; V2.13 karşılığı 877186a'dan. 33/33 sonuçta Anında
  tasarım kararları ve son durum aynı. ESP32-DevKitC birebir aynı (delik yok). Diğer 30 sonuçta tek fark yeni
  FAS-HOLE-SPREAD satırı; hepsi dengeli (en küçük yayılım 0,44, en küçük genişlik oranı 0,44). Ön hesaptaki 0,29 (Pico W,
  şişirilmiş genişlikle) gerçek ölçüyle 0,50 çıktı. GrabCAD UNO FDM'de FAS-COLLIDE metni M2 aralayıcıyı da anar.
- Tarayıcı, GrabCAD UNO FDM: beklenen akışın hepsi doğrulandı. "Hazır aralayıcı" yolunda inceleme döngüsü PCB altı
  yüksekliğini 8 mm'ye çıkarır (FAS-LENGTH) ve tabandan çıkan vida başı için var olan uyarı kalır; düzeltmesi havşa baş ya
  da lastik ayak. Bu, dişi-dişi aralayıcının bilinen sonucudur, yeni bir kusur değildir.
- Plandan sapma: holdSpreadCheck `design.js` içinde değil, `edgehold.js`'te saf işlev olarak duruyor (birim testi
  kolaylaşır, `design.js` küçülür); işlev farkı yok.
