# Teknik resim: ISO paftası, birinci açı yerleşimi, dışarıda balonlar (V2.21) — tasarım

**Durum:** uygulandı (V2.21, 0.42.0; 2026-12-11). Onay: "Evet, onaylıyorum", 2026-12-11. Pafta boyutu kullanıcının
seçimi: "A3 yatay". Yaklaşım B (yöntemi kullanıcı bana bıraktı: "literatür taraması yapıp ona göre geliştir").

**Sonuç.**
- 18 durumun (9 kart × varsayılan ve IP67) rapor dışındaki 63 paftasında denetimin bütün sayıları 0'dır (`test/drawing.html`, 100 test).
- IP67 gövdede şu sayılar 0'a indi: şekle binen balon 85, görünüş içindeki balon 104, başlığa binen 14, balona binen 19, kesişen öncü 5. Kapakta da aynı: 33, 53, 13, 6 ve 2.
- Gövde balonu 163'ten 154'e indi. Fark, IP67'de duvara açıklık açmayan portlardır; bu portlar artık balon almaz.
- Gövde ve Kapak ölçeği 36 karşılaştırmanın 16'sında büyüdü, hiçbirinde küçülmedi.
- İki yerel gerçek kartta (varsayılan ve IP67) rapor dışındaki 14 paftanın hepsinde de denetim sayıları 0'dır.
- Testler: catalog 874, mating 141, samples 63, viewcube 43, brand 17.
- Eski–yeni tablolar `docs/TASARIM-ALGORITMASI.md` §13'tedir (V2.21). Bölüm numarası §6.10 değil §6.11'dir, çünkü §6.10 "Anında tasarım"dır.

Uygulama planı: `docs/superpowers/plans/2026-12-11-teknik-resim-iso-yerlesim.md`. Planda beş nokta netleşti; bkz. planın
"Spec'e göre netleşen kararlar" bölümü.

"(karar)" ile işaretli maddeler benim çağrımdır; "(V)" kaynakta tam metniyle doğrulanamamış varsayımdır.

## Amaç

Kullanıcı canlı sürümdeki (0.41.0) IP67 Gövde paftasına bakarak şunları söyledi: balonlar şeklin içinde kalıp şekli
örtüyor, oysa sayfada boş alan var; ön, arka, sağ ve sol görünüşler hizalı değil; resim hangi ISO standardına dayanıyor ve
o standart güncel mi; resimler daha temiz, açıklayıcı ve üst üste binmeyen olmalı.

Bugünkü durum ölçüldü. Ölçüm 9 örnek kartta, IP67 yapılandırmasıyla yapıldı: FDM PETG, 2 × M4 kulak, +X'te IP67 SMA,
+Y'de M12 rakor. Sayım SVG çıktısı üstünde yapıldı:

| Pafta  | Balon | Şekle binen | Görünüş kutusu içinde | Başlığa binen | Başka balona binen | Kesişen öncü çifti |
|--------|------:|------------:|----------------------:|--------------:|-------------------:|-------------------:|
| Gövde  |   163 |          85 |                   104 |            14 |                 19 |                  5 |
| Kapak  |    84 |          33 |                    53 |            13 |                  6 |                  2 |
| Montaj |    88 |           0 |                     0 |             0 |                  0 |                  0 |

Ayrıca 9 kartın 5'inde kulak yayı "ÜST GÖRÜNÜŞ" başlığına biniyor.

Kökler koddan (`web/js/drawing.js`) bulundu:

1. Balon yeri sabit. `baseSheet` ve `lidSheet` balonu öğenin 6–7 mm yanına koyuyor, yani görünüşün içine. Çakışma
   denetimi yok.
2. İzdüşüm yöntemi karışık.
   - ÜST, ÖN'ün altında: birinci açı.
   - SAĞ (+X), ÖN'ün sağında: üçüncü açı.
   - ARKA ve SOL, ÜST'ün yanına üst üste konuyor ve hiçbir izdüşüm çizgisine hizalı değil.
   - Paftada izdüşüm simgesi yok.
3. Görünüş kutusu eksik. `segsBox` kutuyu yalnız yol parçalarının uç noktalarından hesaplıyor, yay ve eğri tepeleri kutuya
   girmiyor. 1:2'de kulak yayı kutudan 3 mm taşıyor ve başlık `oy − 3`'e konduğu için yayın üstüne düşüyor.
4. A4 yatayda yer yok. Pafta 297 × 210, tablolar 92 mm'lik sağ sütunda. Görünüşlere 168 × 172 mm kalıyor; balonları
   dışarı alacak yer yok.
5. Gizli çizgiler her görünüşte çiziliyor. Yükseltilerde kesik çizgi kalabalığı oluşuyor.
6. Montaj paftası zaten doğru yöntemi kullanıyor: balonlar görünüşün 8 mm dışındaki bir dikdörtgende, çevre sırasıyla.
   9 kartta sıfır sorun veriyor. Bu yöntem öteki paftalara genelleştirilmeli.

**ISO sorusunun cevabı.** Çizim üreteci yazılırken teknik resim standartlarına açıkça dayandırılmadı:
`docs/KAYNAKLAR.md`'de ISO 128, 129, 3098, 5455, 5456, 5457, 6433 ve 7200 yok.

- ISO'ya denk gelen seçimler:
  - 0,35/0,18 çizgi grubu, ISO 128-2'nin 2:1 oranında.
  - Ölçekler ISO 5455 dizisinden.
  - Öncü ucundaki nokta.
- ISO'ya uymayan seçimler:
  - A4 yatay pafta.
  - Karışık izdüşüm ve eksik simge.
  - Balon düzeni.
  - Eksik antet alanları.
  - 1,8 mm'nin altındaki tablo yazısı. Bugünkü yazı boyları yazı tipi boyudur; büyük harf yüksekliği bunun 0,729 katıdır.
- Tolerans notlarındaki iki standardın yeni baskısı bu yıl çıktı:
  - ISO 2768-1:1989, 2026-11'de geri çekildi.
  - ISO 20457:2018'in yerine 2026-08'de 2. baskı çıktı.

## Hedefler

1. Bütün teknik resim paftaları A3 yatay olur. ISO 5457 kenar ve çerçevesi, ISO 7200 anteti ve ISO 5456-2 birinci açı
   simgesi bulunur.
2. Görünüşler birinci açı yöntemiyle dizilir ve izdüşüm çizgilerine tam hizalanır (ISO 128-3:2022, ISO 5456-2).
   Sığmayan görünüş ISO 128-3'ün ok yöntemiyle başka yere konur.
3. Balonlar görünüşlerin dışında, satır ve sütunlarda durur. Öncüler kesişmez ve toplam uzunlukları en kısadır. Balonlar
   ölçüye, yazıya, başka görünüşe ve birbirine binmez (ISO 6433:2012, ISO 128-2:2022).
4. Gizli çizgi çizilmez (ISO 128-3: gerekmedikçe gizli çizgiden kaçınılır).
5. Tabloların X/Y/Z başlangıcı ve eksen yönleri her görünüşte görünür (ISO 129-1: koordinatla ölçülendirme).
6. Çakışma denetimi test kâhini olur. 9 örnek kart × 2 yapılandırmada bütün sayılar sıfırdır.
7. Hiçbir durumda ölçek bugünkünden küçük olmaz.
8. Tolerans notları standardın baskı yılını yazar. Yeni baskılar KAYNAKLAR'a girer.

## Kapsam dışı

- Delik konumları için yeni ölçü çizgileri. Konumlar bugünkü gibi tablolarla verilir; toplam ölçüler kalır.
- Yeni kesit ya da ayrıntı görünüşü.
- Port kapağı paftalarının iç düzeni. Bu paftalarda yalnız pafta, antet ve denetim değişir.
- DFM rapor sayfaları. Bunlar teknik resim değildir ve A4 yatay kalır; PDF karışık boyutlu olur.
- Yazı tipi. DejaVu Sans kalır; ISO 3098 harf biçimi birebir uygulanmaz.
- Üçüncü açı seçeneği ve pafta boyutu seçeneği (YAGNI).
- Montaj paftasının balon algoritması. Bugün sıfır sorun verdiği için yalnız pafta, çizgi ve yazı boyları değişir.

## Karşı hedefler

- Yalnız ornek-kart'a ayar yapmak. Kabul 18 durumda (9 kart × 2 yapılandırma) yapılır.
- Ölçeği büyütmek için balonu görünüşün içine geri koymak.
- Sığdırmak için hizayı bozmak. Tek istisna ok yöntemidir.
- Mevcut testlerde gerileme.

## Standart dayanağı

Baskılar 2026-12-11'de iso.org'dan doğrulandı.

| Standart     | Güncel baskı                                                     | Bu tasarımda kullanılan                                                     |
|--------------|------------------------------------------------------------------|-----------------------------------------------------------------------------|
| ISO 5457     | 1999 + Amd 1:2010                                                | A3 yatay; sol kenar 20 mm, öteki kenarlar 10 mm; çerçeve 0,7 mm; ortalama işaretleri; ızgara |
| ISO 7200     | 2004 (2025'te teyit)                                             | antet alanları; antet genişliği 180 mm                                      |
| ISO 128-1    | 2020                                                             | genel ilkeler                                                               |
| ISO 128-2    | 2022 (eski 128-22'nin öncü kuralları dahil)                      | çizgi grubu; öncü çizgisi ve uçları                                         |
| ISO 128-3    | 2022 (eski 128-30'un görünüş kuralları dahil)                    | birinci açı düzeni, ok yöntemi, en az görünüş, gizli çizgiden kaçınma       |
| ISO 5456-2   | 1996 (2025'te teyit)                                             | birinci açı yöntemi ve simgesi                                              |
| ISO 129-1    | 2018 + Amd 1:2020                                                | toplam ölçüler; tabloyla koordinat ölçülendirme ve başlangıç                 |
| ISO 5455     | 1979                                                             | ölçek dizisi: 2:1, 1:1, 1:2, 1:5, 1:10                                      |
| ISO 6433     | 2012 (2023'te teyit)                                             | balonlar satır/sütunda; öncüler kısa ve kesişmez; hepsi aynı boy            |
| ISO 3098-1   | 2015 (3098-0:1997'nin yerine)                                    | yazı boyu dizisi 1,8 / 2,5 / 3,5 / 5                                        |
| ISO 2768-1   | **2026-11'de geri çekildi** → ISO 2768:2026, 2. baskı            | not 1989 baskısını adıyla anar (bkz. §10)                                   |
| ISO 20457    | **2018 → 2026**, 2. baskı (2026-08)                              | not 2018 baskısını adıyla anar (bkz. §10)                                   |
| ISO 273      | 1979 (2024'te teyit)                                             | değişmez                                                                    |
| ISO 22081    | 2021 (2768-2'nin yerine)                                         | kullanılmıyor; bilgi için                                                   |

## Literatür

Etiket yerleştirme konusunda okunan çalışmalar:

- **Bekos, Kaufmann, Symvonis, Wolff (2007)**, "Boundary labeling: Models and efficient algorithms for rectangular maps",
  *Comput. Geom.* 36(3):215–236.
  - Etiketler bir dikdörtgenin çevresinde durur ve düz öncülerle öğelere bağlanır.
  - Toplam öncü uzunluğunu en aza indiren atama, ikili eşlemeyle (bipartite matching) bulunur.
  - Bu atamada öncüler kesişmez: iki öncü kesişseydi uçlarını takas etmek üçgen eşitsizliğiyle toplamı kısaltırdı.
  - §7'deki algoritmanın temeli budur.
- **Bekos, Niedermann, Nöllenburg (2019)**, "External Labeling Techniques: A Taxonomy and Survey", *Comput. Graph. Forum*
  38(3):833–860.
  - Dış etiketleme yöntemlerinin sınıflaması.
  - Kalite ölçütleri: öncü uzunluğu, kesişme, bükülme ve etiket düzeni.
- **Christensen, Marks, Shieber (1995)**, *ACM TOG* 14(3).
  - Noktaya etiket yerleştirme NP-zor bir problemdir.
  - Büyük problemlerde tavlama benzetimi en iyi sonucu verir.
  - Bizim görünüşlerdeki ≤ 25 balon için kesin eşleme yeterli olduğundan bu yönteme gerek yok.
- **Hartmann, Götzelmann, Ali, Strothotte (2005)**, "Metrics for Functional and Aesthetic Label Layouts", *Smart Graphics*,
  LNCS 3638:115–126.
  - İşlevsel ve estetik ölçütler: okunurluk, belirsizlik olmaması, öncü uzunluğu, çakışma.
  - Denetim ölçütlerimiz bunlardan alındı.
- **Ruy, Yang (2010)**, *J. Mar. Sci. Technol.* 15:386–394.
  - Gemi montaj resimlerinde balon çakışmasını genetik algoritma ve tavlamayla gideriyorlar.
  - Bu, sorunun üretim resimlerinde bilinen bir sorun olduğunu ve balonları sonradan düzeltmenin pahalı olduğunu gösteriyor.
- **Ticari CAD**
  - SOLIDWORKS Auto Balloon: kare, dairesel, üst, alt, sol ve sağ düzenler, mıknatıslı çizgiler. Bu, ISO 6433'teki satır
    ve sütun düzeninin karşılığıdır.
  - PTC Creo: balon ve ölçü "temizleme" işlevi ve çakışma denetimi düzeyleri.

## Yaklaşımlar

- **A. Bugünkü düzeni yamamak (A4 kalır).**
  - Balonlar çakışmaya göre itilir, başlık çakışması giderilir.
  - Ucuzdur.
  - Ama karışık izdüşüm ve ISO 5457/7200 eksikleri kalır. A4'te balonları dışarı alacak yer de yoktur (görünüş alanı
    168 × 172 mm).
- **B. ISO'ya göre yeniden yerleşim (seçilen).**
  - A3 ISO paftası ve birinci açı yerleşimi.
  - Montaj paftasındaki dış etiketleme, en kısa toplam uzunluk eşlemesiyle bütün görünüşlere genelleştirilir.
  - Çakışma denetimi test kâhini olur.
- **C. Küresel en iyileme (Christensen 1995).**
  - Görünüş yerleri, ölçüler ve balonlar tavlama benzetimiyle birlikte en iyilenir.
  - En esnek yaklaşımdır, ama rastgeledir, yavaştır ve test edilmesi zordur.
  - Bu boyutta B'nin eşlemesi zaten kesin en iyiyi veriyor.

Seçim B. Kullanıcının A3 seçimi A'yı zaten dışarıda bırakıyor.

## Tasarım

### 1. Pafta (ISO 5457)

- **Boyut ve çerçeve.** A3 yatay, 420 × 297. Sol kenar 20 mm (dosyalama payı), üst, sağ ve alt kenarlar 10 mm. Çizim
  çerçevesi x 20–410, y 10–287; çizgi kalınlığı 0,7.
- **Ortalama işaretleri.** Dört kenarın ortasında, 0,7 mm sürekli çizgi. Kâğıt kenarından başlar ve çerçevenin 10 mm
  içine girer (V: ölçü ikincil alıntıdan).
- **Izgara referans sistemi (karar).** Ortalama işaretlerinden başlayan 50 mm'lik alanlar; A3'te 8 × 6.
  - Rakamlar üst ve alt kenarda soldan sağa, harfler sol ve sağ kenarda yukarıdan aşağıya yazılır.
  - I ve O harfleri kullanılmaz.
  - Yazı 3,5, çizgi 0,35 (V: ayrıntılar ikincil alıntılardan).
  - Izgara kenar boşluğunda kalır, görünüşleri kalabalıklaştırmaz. "C4'teki balon" diye konuşmayı sağlar.
- **Ölçek çubuğu (V).** Alt kenar boşluğunda, ortalama işaretine simetrik, 0–100 mm, 10 mm aralıklı.
  - A3, A4'e küçültülerek basılırsa ölçeğin değiştiğini gösterir.
  - ISO 5457:1980'de tanımlıydı. 1999 baskısında olup olmadığı doğrulanamadı.
- **Kesme işaretleri.** Konmaz (karar). PDF çıktısında kesme yapılmaz.

### 2. Antet (ISO 7200) ve izdüşüm simgesi (ISO 5456-2)

Antet sağ altta, 180 × 36 mm (karar). Dış çizgisi 0,7, iç bölmeleri 0,35.

ISO 7200 alanları:

- yasal sahip: boş bırakılır, kullanıcı elle doldurur;
- tanıtım numarası;
- revizyon: "—";
- yayın tarihi: bugünkü TARİH;
- pafta numarası ve sayısı;
- başlık: parça adı, yazı 5, kalın;
- ek başlık: proje adı;
- belge türü: "Parça resmi" ya da "Montaj resmi";
- hazırlayan: "Ikra Enclosure Engine <sürüm>";
- onaylayan: boş;
- dil: "tr";
- pafta boyutu: "A3".

Bunlara bugünkü mühendislik alanları eklenir: malzeme, üretim yöntemi, koruma (IP), ölçek ve birim.

Tanıtım numarası proje adından türetilir: büyük harf, boşluklar "-" olur, en çok 24 karakter. Sonuna parça kodu gelir:
GVD, KPK, MNT ya da PKP<n>. Örnek: `ORNEK-KART-GVD` (karar).

Antetin bir hücresinde birinci açı simgesi durur: solda kesik koni yandan, sağda iki eş merkezli daire.

- Orantı: H = 2h, çizgi = h/10, h = 3,5 (V: ISO 5456-2:1996 Şekil 4 ve ISO 7083 metniyle doğrulanmadı; ders kitabı
  orantısı).

Bugün antetin üstünde duran açıklama satırı (caption) kalır.

Taslak (düşük çözünürlük; hücre geometrisi uygulayıcının):

```
┌──────────────────────────────┬────────────┬────────────┬──────────┐
│ yasal sahip: ............... │ MALZEME    │ ÜRETİM     │ KORUMA   │
│ IKRA ENCLOSURE ENGINE 0.42.0 │ PETG       │ FDM        │ IP67     │
├──────────────────────────────┼────────────┴──────┬─────┼──────────┤
│ GÖVDE                        │ TANITIM NO        │ REV │  ⊏◎      │
│ ornek-kart · Parça resmi     │ ORNEK-KART-GVD    │  —  │ (simge)  │
├─────────┬──────────┬─────────┼──────────┬────────┴─────┼──────────┤
│ ÖLÇEK   │ BOYUT A3 │ BİRİM mm│ TARİH    │ PAFTA 1/4    │ DİL tr   │
│ 1:2     │ onaylayan: ......  │          │              │          │
└─────────┴──────────┴─────────┴──────────┴──────────────┴──────────┘
```

### 3. Çizgi ve yazı (ISO 128-2, ISO 3098-1)

**Çizgiler.** Çizgi grubu 0,35 kalır: geniş 0,35, dar 0,18, oran 2:1 (karar).

- Görünür kenarlar geniş sürekli çizgiyle çizilir.
- Ölçü, uzatma, öncü ve balon çizgileri dar sürekli çizgidir.
- Eksen ve merkez çizgileri dar çizgi-noktadır.

**Yazı.** Yazı boyu ISO 3098'deki gibi büyük harf yüksekliği h'dir. DejaVu Sans'ta yazı tipi boyu fs = h / 0,729 (büyük
harf yüksekliği 1493/2048). `text()` boyu h ile alır (karar).

| Öğe                                      | h   | fs    | Bugün (fs)                 |
|------------------------------------------|-----|-------|----------------------------|
| ölçü değeri; balon yazısı (kalın)        | 2,5 | 3,43  | 2,5 / 2,2                  |
| görünüş başlığı (kalın)                  | 3,5 | 4,80  | 2,6                        |
| tablo ve not                             | 1,8 | 2,47  | 2,1 (h 1,53; ISO altında)  |
| antet başlığı ve tanıtım no (kalın)      | 5   | 6,86  | —                          |

A3, A4'e küçültülerek basılırsa ölçü yazısı h 1,77 olur, yani yine okunur kalır.

### 4. Görünüş seçimi ve birinci açı yerleşimi (ISO 128-3:2022, ISO 5456-2)

**Gövdede hangi görünüşler çizilir.**

- ÖN (−Y) ana görünüştür ve her zaman çizilir.
- ÜST (kapaksız) her zaman çizilir.
- SAĞ (+X), SOL (−X) ve ARKA (+Y) yalnız o yüzde açıklık, port, panel deliği ya da başka bir öğe varsa çizilir. ISO
  "gerekli ve yeterli en az görünüş" der.
- Bugün SAĞ her zaman çiziliyor; bu kalkar.

**Gövde yerleşimi (birinci açı).** ÖN'e göre:

- ÜST altında,
- SAĞ solunda,
- SOL sağında,
- ARKA en sağda: SOL varsa onun sağında, yoksa ÖN'ün sağında.

**Kapak yerleşimi.** ALT (iç yüz) ÖN'ün üstünde, ÜST altında; üçü aynı X ile hizalı.

**Mevcut eşlemeler doğru.** `VIEW_UV`'deki eşlemeler zaten birinci açıya uygun; yalnız görünüşlerin yeri değişir.
Örneğin SAĞ görünüşte +Y sağa doğru artar. SAĞ, ÖN'ün soluna konunca ÖN'e bakan kenarı arka yüz olur; birinci açıda da
böyle olmalıdır.

**Hiza.**

- ÖN ve ÜST (kapakta ALT, ÖN ve ÜST) aynı dünya X'inden aynı kâğıt x'ini üretir.
- Bir satırdaki yükseltiler aynı Z'den aynı kâğıt y'sini üretir.
- İki görünüş arasındaki boşluk, karşılıklı yanlardaki bantların (başlık, ölçü, ok, balon) toplamı artı 4 mm'dir.

**Ok yöntemi (sığmazsa).** ISO 128-3 bu durumda ok yöntemine izin verir:

1. ARKA izdüşüm yerinden alınır.
2. ÜST görünüşte +Y kenarının dışına parçaya bakan bir ok ve "A" harfi konur.
3. Görünüş "A" başlığıyla, altında "(ARKA, +Y)", boş bir yere konur: önce ÜST'ün sağına, sonra altına.
4. Gerekirse aynı yolla SOL "B" ve SAĞ "C" olur.

**Görünüş başlıkları.** Kalır (karar). ISO standart yerdeki görünüşte başlık istemez, ama uygulamanın yüz adlarıyla (−Y,
+X) okumayı kolaylaştırır. Başlık, görünüşün üst bandında balon satırının dışında durur; böylece öncüler başlığı kesmez.

### 5. Görünüş kutusu eğrileri kapsar (hata düzeltmesi)

`segsBox`, yay (A) ve eğri (C, Q, S, T) parçalarının tepelerini de kutuya katar. Yöntem uygulayıcının seçimidir:
analitik uçlar ya da her eğriyi en az 16 noktada örneklemek.

Bu kutu görünüş yerleşiminde, başlıkta, balon yuvalarında ve denetimde kullanılır.

### 6. Ölçüler ve koordinat başlangıcı (ISO 129-1)

**Toplam ölçüler (L, W, H).** Bugünkü anlamlarıyla kalır, yerleri değişir:

- H: satır 1'in en solundaki görünüşün solunda.
- L: ÖN ile ÜST arasında, ÖN'ün hemen altında.
- W: SAĞ'ın altında; SAĞ yoksa SOL'un altında; ikisi de yoksa ÜST'ün sağında.

Ölçülü kenara balon bandı konmaz: öncü ölçü çizgisini kesmez.

**Koordinat başlangıcı.** Tablolar X/Y/Z'yi kutunun bir köşesine göre veriyor (ornek-kart'ta M1 Y = −6), ama paftada bu
başlangıç gösterilmiyor. Yeni düzende her görünüşte şunlar çizilir:

- başlangıç noktasının izdüşümünde Ø 2,5 dar bir daire;
- görünüş düzlemindeki iki eksenin 8 mm'lik okları ve adları (h 2,5).

Eksen yönleri görünüşe göre değişir:

| Görünüş | Yatay eksen  | Dikey eksen |
|---------|--------------|-------------|
| ÖN      | X sağa       | Z yukarı    |
| ÜST     | X sağa       | Y yukarı    |
| ALT     | X sağa       | Y aşağı     |
| SAĞ     | Y sağa       | Z yukarı    |
| SOL     | Y sola       | Z yukarı    |
| ARKA    | X sola       | Z yukarı    |

Arka ve sol görünüşte eksen sola doğru artar. Ok olmadan bu görünüşlerdeki konumlar kolayca ters okunur.

Başlangıç noktası tabloların kullandığı noktadır; uygulayıcı bunu koddan alır. Simgenin biçimi (V).

### 7. Balonlar: dış etiketleme (ISO 6433, ISO 128-2; Bekos 2007)

1. **Öğeler.** Etiketlenecek öğeler bugünkü kurallarla aynıdır.
   - H, C, M → ÜST görünüşü.
   - E, P, A → kendi yüzünün görünüşü.
   - Kapakta K, C, L, E.

   Her öğe için şunlar bilinir:
   - kâğıttaki merkezi;
   - dış sınırı: daire ya da dikdörtgen; D biçimli delik büyük ölçüsüyle daire sayılır;
   - malzeme tarafı: delik ve açıklık boşluktur; boss, aralayıcı ve kulak doludur.
2. **Balon boyu.** Paftadaki bütün balonlar aynı boydadır (ISO 6433).
   - Daire çapı Ø = max(7, en geniş etiket + 1,6) mm; çizgi dar.
   - Yazı h 2,5, kalın.
3. **Aday yuvalar.** Görünüşün balona açık her yanında bir satır (üst/alt) ya da sütun (sol/sağ) açılır.
   - Balon merkezleri kutu kenarından 5 + Ø/2 mm uzakta durur.
   - Yuva aralığı Ø + 1,5'tir.
   - Satırlar köşelerin ötesine 3 yuva uzar. Sütunlar iki satırın arasında kalır, böylece adaylar üst üste binmez.
   - Şunlara düşen yuva atılır: başka görünüşün kutusu, ölçü, başlık, ok, eksen öğesi, tablo sütunu, antet, ortalama
     işaretleri ve çerçeve dışı.
   - Bir sıra yetmezse dışta ikinci bir sıra açılır. O da yetmezse bu ölçek reddedilir (karar).
4. **Atama.** Öğe × yuva matrisinde en küçük toplam uzunluklu eşleme bulunur (Macar algoritması). Maliyet, öğe merkeziyle
   balon merkezi arasındaki uzaklıktır. Düz öncülerde bu eşleme kesişmesizdir.

   Görünüşler sırayla çözülür; önce öğesi çok olan. Yerleşen balonlar sonraki görünüşlerin adaylarından düşülür.
5. **Düzeltme turu.** Bir öncü şu durumlardan birine düşerse o öğe–yuva çifti yasaklanır ve eşleme yeniden çözülür:
   - başka bir balondan geçiyor;
   - başka bir görünüşten geçiyor;
   - bir ölçü çizgisinden, yazıdan ya da oktan geçiyor;
   - bir geometri çizgisi boyunca 2 mm'den uzun gidiyor.

   En çok 20 tur yapılır. Kalan sorun denetimde hata olarak görünür.
6. **Öncü ucu.** Uç, öğenin dış sınırında yuvaya bakan noktadan 0,6 mm malzeme tarafına alınır: delikte dışarı, boss'ta
   içeri. Uçta Ø 0,9 nokta durur (5 × dar çizgi). ISO 128-2'ye göre öncü cismin içinde bitiyorsa ucu noktadır.

   Öncü, uç noktadan balon dairesinin kenarına kadar çizilir. Uç her zaman öğeyle balonu birleştiren doğru üstündedir;
   bu yüzden eşlemenin kesişmesizliği korunur.

### 8. Yerleşim döngüsü ve ölçek (ISO 5455)

**Görünüş alanı.** Yaklaşık x 26–286, y 16–282. Sağ altta antet ve 4 mm pay için bir çentik açılır.

**Sağ sütun.** Tablolar ve notlar sağ sütunda durur: x 292–405, y 16 ile antetin 4 mm üstü arası (karar). Taşarsa bugünkü
"(devam)" düzeni sürer.

**Döngü.** Ölçek s büyükten küçüğe 2, 1, 1:2, 1:5, 1:10 sırasıyla denenir. Her ölçekte düzenler şu sırayla denenir:

1. tam birinci açı;
2. ARKA ok yöntemiyle;
3. ARKA ve SOL ok yöntemiyle;
4. ARKA, SOL ve SAĞ ok yöntemiyle.

Bantlar hesaplanır, görünüşler hizayla dizilir ve alana sığması denenir. Sığarsa balonlar atanır. İlk başarılı ölçek ve
düzen alınır.

**Bantların daraltılması.** İlk geçişte balona açık her yanda bir sıralık bant ayrılır. Atamadan sonra boş kalan bantlar
kaldırılır ve yerleşim bir kez daha yapılır. Bu ikinci geçiş daha büyük bir ölçeğe sığdırıyorsa o ölçek de denenir.

**Bütçe.** 18 durumda kutu ölçüleri toplandı; ek tablo aşağıda. Aşağıdakiler bant kalınlıkları varsayılarak yapılmış
tahminlerdir; kesin sonucu uygulama verir.

- Gövde:
  - Varsayılan kutular jetson-nano dışında 1:1'e sığar. jetson-nano 1:2'de kalır. nucleo-64 ve olimex-esp32-evb 1:2'den
    1:1'e çıkabilir.
  - IP67'de bütün kutular 1:2'de kalır.
  - Satırı en geniş kutu beaglebone-black IP67: dört yükselti, 514 mm, 1:2'de 257 mm. Bu kutuda ve arduino-uno-r3,
    esp32-devkitc IP67'de ARKA ok yöntemine geçer.
- Kapak: beaglebone-black IP67'de 1:5'ten 1:2'ye çıkar.

### 9. Öteki paftalar

- **Kapak.** §4 ve §7 aynen uygulanır; gizli çizgi yoktur.
- **Montaj.** A3 pafta ve antet kullanılır, çizgi ve yazı boyları §3'e göre olur. Balon algoritması değişmez; bugün sıfır
  sorun veriyor ve denetim sürer.
- **Port kapağı paftaları.** A3 pafta ve antet kullanılır, `CV_AREA` büyür, iç düzen değişmez. Denetim burada da çalışır:
  yazı yazıya binmemeli ve her şey çerçeve içinde kalmalı.
- **DFM raporu.** A4 yatay kalır.

### 10. Tolerans notları

- CNC notu "Genel toleranslar ISO 2768-m" iken "Genel toleranslar ISO 2768-m (ISO 2768-1:1989)" olur.
- Enjeksiyon notu "ISO 20457 TG6" iken "ISO 20457 TG6 (ISO 20457:2018)" olur.
- ISO 2768:2026 ve ISO 20457:2026'nın sınıf adları ve resim üstü gösterimi doğrulanamadı. ISO'nun çevrimiçi önizlemesi
  kullanım koşullarını kabul etmeyi istiyor; bunu kullanıcının onayı olmadan yapmadım. Notlar bu yüzden şimdilik eski
  baskıyı adıyla anar.
- KAYNAKLAR durumu kaydeder: yeni baskıya geçiş, sınıf eşlemesi doğrulanınca yapılacak.
- ISO 273 aynen kalır.

### 11. Önizleme ve PDF

**PDF.**

- Her pafta kendi boyutunu taşır: `{ w, h, format }`.
- `exportPdf` sayfa sayfa biçim seçer: resimler A3 yatay, rapor A4 yatay.
- `svg2pdf` her sayfanın kendi ölçüsüyle çağrılır.

**Önizleme.** A3, pencerenin genişliğine sığdırılınca h 2,5'lik yazı yaklaşık 7 piksele düşer. Bu yüzden çizim penceresine
yakınlaştırma düğmeleri gelir (karar): [−] [Sığdır] [+] ve Ctrl + tekerlek.

- Varsayılan "Sığdır"dır.
- Büyütünce pafta oranını korur ve gövde kaydırılır.
- Düğmeler uygulamanın küçük düğme biçimini kullanır.

```
 1 · Gövde (1:2) │ 2 · Kapak (1:2) │ 3 · Montaj (1:1) │ …          [−] [Sığdır] [+]
 ┌───────────────────────────────────────────────────────────────────────────────┐
 │  A3 pafta (büyütülünce kaydırılır)                                            │
```

## Doğrulama

1. **Birim testleri (TDD).** Önce kırmızı yazılır. Yeni sayfa `web/test/drawing.html` ya da catalog'da bir bölüm.
   - Eğri kutusu: bilinen bir yayın ve Bézier'in kutusu doğru çıkar. Bugün kırmızı.
   - Birinci açı yerleşimi:
     - SAĞ.x1 < ÖN.x0;
     - SOL ÖN'ün sağında;
     - ARKA en sağda;
     - ÜST altta, ALT üstte.
   - Hiza: aynı dünya noktası ÖN'de ve ÜST'te aynı kâğıt x'ine düşer (±0,05). Satırda Z → y eşittir.
   - Eşleme:
     - tohumlu 200 rastgele örnekte kesişen öncü yoktur;
     - toplam uzunluk açgözlü atamadan uzun değildir.
   - Pafta:
     - 420 × 297;
     - çerçeve x 20–410, y 10–287, 0,7;
     - antet 180 genişliğinde, §2'deki alanlar ve simge var.
   - Ölçek ISO 5455 dizisindendir.
2. **Denetim modülü.** Yeni modül `web/js/drawing-audit.js` SVG çıktısının üstünde çalışır. Üreteç her öğeye etiket koyar:
   `data-role` (geo, title, dim, balloon, leader, axis, table, tb) ve `data-view`. `svg2pdf` bu etiketleri yok sayar.

   18 durumda (9 kart × varsayılan ve IP67) şu paftalar denetlenir: Gövde, Kapak, Montaj ve varsa port kapağı. Aşağıdaki
   sayıların hepsi 0 olmalı:
   - şekle binen balon;
   - görünüş kutusu içinde balon;
   - yazıya ya da başlığa binen balon;
   - başka balona binen balon;
   - kesişen öncü;
   - balondan, ölçüden, yazıdan ya da başka görünüşten geçen öncü;
   - geometriye binen başlık;
   - yazıya binen yazı;
   - çerçeve dışında öğe;
   - antete ya da ortalama işaretine binen öğe;
   - hiza hatası;
   - görünür çizgiye 1,5 mm'den uzak öncü ucu. Gizli çizgi kalkınca öğe görünmüyorsa bu sayı yakalar.

   Raporlanan ama koşul olmayan ölçütler (Hartmann 2005): toplam öncü uzunluğu, en uzun öncü, ölçek ve kullanılan düzen.
3. **Eski–yeni tablo.** Aynı 18 durumda bugünkü sayılar (Amaç'taki tablo) ile yeni sayılar ve ölçekler yan yana konur.
   Ölçek hiçbir durumda düşmemeli. Düşerse uygulayıcı durur ve sorar.
4. **Göz kontrolü.** Üç PDF açılıp bakılır: ornek-kart IP67, raspberry-pi-4b IP67 ve arduino-uno-r3 varsayılan. Ekran
   görüntüleri kullanıcıya gösterilir.
5. **Mevcut testler.** Yeşil kalır: catalog, mating, samples, viewcube, brand. Sürüm atlanacağı için brand da çalıştırılır.

## Belgeler ve sürüm

- `docs/TASARIM-ALGORITMASI.md`: yeni bölüm "Teknik resim düzeni" (§6.10) ve §13'te V2.21 girdisi.
- `docs/KAYNAKLAR.md`:
  - resim standartları (yukarıdaki tablo; baskı ve durumla);
  - Bekos 2007, Bekos 2019, Christensen 1995, Hartmann 2005, Ruy ve Yang 2010;
  - ISO 2768:2026 ve ISO 20457:2026'nın durumu.
- README sürüm satırı.
- Sürüm V2.21 / 0.42.0 (benim önerim).
- Commit yalnız "Evet, yayınla" ile, push yalnız "Evet, gönder" ile yapılır.

## Uygulayıcıya kalanlar

- Bant kalınlıkları, yuva uzatma sayısı, ölçü çizgisi uzaklıkları.
- Antet hücre geometrisi.
- Eğri kutusunun yöntemi.
- Görünüş sırası çözülürken eşitlik bozma kuralı.
- Port kapağı paftasında `CV_AREA`'nın yeni sınırları.

## Açık noktalar (V)

- ISO 2768:2026'nın sınıf adları ve gösterimi; ISO 20457:2026'da TG dereceleri (bkz. §10).
- ISO 7200:2004 çizelgelerinde hangi alanın zorunlu olduğu tam metinden doğrulanmadı. Tanıtıcı alanların (yasal sahip,
  tanıtım numarası, yayın tarihi, pafta numarası) zorunlu olduğu biliniyor.
- ISO 5456-2 simge orantıları.
- ISO 5457:1999'da ortalama işaretinin uzunluğu, ızgaranın ayrıntıları ve ölçek çubuğu; bunlar ikincil alıntılardan.

## Ek: 18 durumun kutuları (mm, kulaklar dahil) ve bugünkü ölçekler

ÖN = L × H, SAĞ = W. "+" çizilen öteki yükseltileri gösterir.

| Kart              | Varsayılan                          | Ölçek G/K | IP67                                   | Ölçek G/K |
|-------------------|-------------------------------------|-----------|----------------------------------------|-----------|
| arduino-uno-r3    | 74×19, W 58, +SOL                   | 1:1 / 1:2 | 133×28, W 104, +ARKA +SOL              | 1:2 / 1:2 |
| beaglebone-black  | 91×24, W 60, +SOL                   | 1:1 / 1:2 | 151×28, W 106, +ARKA +SOL              | 1:2 / 1:5 |
| esp32-devkitc     | 59×17, W 33, +SOL                   | 1:1 / 1:1 | 115×29, W 105, +ARKA +SOL              | 1:2 / 1:2 |
| jetson-nano       | 105×37, W 84, +ARKA                 | 1:2 / 1:2 | 151×38, W 142, +ARKA                   | 1:2 / 1:2 |
| nucleo-64         | 75×20, W 88, +ARKA                  | 1:2 / 1:2 | 121×28, W 141, +ARKA                   | 1:2 / 1:2 |
| olimex-esp32-evb  | 80×25, W 80                         | 1:2 / 1:2 | 136×31, W 103, +ARKA                   | 1:2 / 1:2 |
| ornek-kart        | 65×20, W 45, +ARKA +SOL             | 1:1 / 1:1 | 94×28, W 128, +ARKA                    | 1:2 / 1:2 |
| pico-w            | 56×11, W 42, +SOL                   | 1:1 / 1:1 | 112×29, W 74, +ARKA +SOL               | 1:2 / 1:2 |
| raspberry-pi-4b   | 90×26, W 61                         | 1:1 / 1:2 | 140×29, W 116, +ARKA                   | 1:2 / 1:2 |
