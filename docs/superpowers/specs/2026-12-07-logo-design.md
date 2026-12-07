# Logo: patlatılmış muhafaza (tasarım, 2026-12-07)

Durum: onaylandı (2026-12-07, "Evet, onaylıyorum"). Çizim sohbette onaylandı ("Delik düzeldi, bu logoyla ilerleyelim.", 2026-12-07). Bu belge onaylanan
çizimin uygulamaya nasıl gireceğini yazar.

## Neden

Kullanıcı: "Şimdi logoyu güncelleyelim. şimdiki logo çok basit duruyor." Bugünkü işaret, karo üstünde düz çizgili bir
izometrik küptür (üst çubukta 24 px, sekmede aynı çizim) ve uygulamanın ne yaptığını anlatmaz. Yeni logo, Ikra'nın ürettiği
şeyi gösterir: kartı, vidası ve insert'üyle patlatılmış bir muhafaza.

## Yaklaşımlar

**Çizim** üç turda seçildi. Her tur açık ve koyu temada, gerçek boyutlarda gösterildi:

- 1. tur: A kesitli kutu, B kapalı kutu, C patlatılmış görünüm. Kullanıcı: "A'yı kesin ele ... C'ye daha sıcağım."
- 2. tur: D karo üstünde patlatılmış, E sade patlatılmış, F vidalı patlatılmış, G aralık kapak. Kullanıcı: "d mantığını
  sevdim. sadece gerçek hayattaki kutuya biraz daha benzese ... f'deki gibi vida da olabilir. insert de olsun".
- **H · D'nin sentezi (seçildi).** Gerçekçi gövde, F'nin vidaları ve pirinç insert'ler. Kullanıcının isteğiyle kartta
  USB-C soket ve gövdede ona hizalı delik eklendi. Son olarak deliğin üstündeki kesik giderildi.

**Uygulamaya giriş** için üç yol düşünüldü. Seçim benim kararım; kullanıcı yöntemi bana bıraktı.

- **Durağan işaretleme, üreteç modülü ve eşleşme testi (seçildi).** Çizimi `js/brand-logo.js` üretir; çıktısı
  `index.html`'e olduğu gibi yazılır.
  - Logo ilk boyamada, JS olmadan görünür ve çalışma anında maliyeti yoktur.
  - Karonun rengi CSS ile temaya uyar.
  - Test, `index.html`'deki işaretlemenin üreteçle birebir aynı olduğunu sınar.
- **Çalışma anında üretip yerleştirmek.** Tek kaynak ve küçük HTML sağlar. Ama logo JS'den sonra belirir; JS ya da CDN
  düşerse hiç belirmez. Sekme simgesi için de yine durağan bir kopya gerekir.
- **Ayrı SVG dosyaları (`<img>`).** HTML temiz kalır. Ama `<img>` temayı göremez: koyu temada karo rengi değişir ve elle
  seçilen tema, görüntünün medya sorgusuna ulaşmaz. Sekme simgesi dosya olursa tarayıcının simge önbelleği eskisini
  tutabilir.

## Tasarım

- **Model (32 birimlik karoda birim):**
  - Gövde 14 × 11 × 4,4; köşe yarıçapı 1,8, duvar 1,1.
  - Köşelerde boss, üstlerinde havada pirinç insert'ler. Arka köşedekiler çizilmez: kartın altında kalıp küçük bir leke
    gibi görünüyordu.
  - Dört deliği altın halkalı kart. Kartın ön kenarında USB-C soket (kesit 3,4 × 1,25).
  - Gövdenin sağ ön yüzünde sokete hizalı delik: aynı x merkezi, her yanda 0,15 pay (3,7 × 1,55).
  - Havşa delikli kapak ve kesikli eksenlerde dört yıldız başlı vida.
- **İz düşümü ve gölge:**
  - 2:1 dimetrik iz düşümü: S(x, y, z) = (16 + k(x − y − vc), 16 + k(uc − (x + y)/2 − z)). Ölçek ve merkez, çizimin
    kutusuna göre hesaplanır.
  - Yüzeyler dilim dilim gölgelenir. Dış yüzde β = −cos θ − 0,55 sin θ, iç yüzde işareti terstir; renk iki ton
    arasındadır.
  - Dilimler arasında dikiş kalmasın diye her dolgu, kendi renginde 0,25 birim kalınlığında bir çizgiyle çizilir.
- **Boyama sırası:** zemin ve iç duvarlar → bosslar → deliğin iki ağzı → dış duvar (delik oyulmuş) → üst kenar →
  insert'ler → kart ve halkalar → soket → kapak → havşalar → eksenler → vidalar.
  - Üst kenar, delikten ve dış duvardan sonra çizilir. Deliğin arka ağzı kenarın altına taşar ve kenar onu örter. Bu,
    onaylanan düzeltmedir.
- **Ayrıntı düzeyleri:**
  - 0, tam (96 px ve üstü): her şey; eksenler, vida yıldızları ve insert tırtılı dahil.
  - 1, üst çubuk (28 px): eksen, yıldız ve tırtıl yok; daha az dilim.
  - 2, sekme simgesi (16 px): yalnız gövde, kart ve kapak.
- **Üst çubuk:**
  - `.brand-mark` 24 px'ten 28 px'e çıkar ve düzey 1'i gösterir.
  - Karo, `.brand-tile` sınıfıyla `--brand-tile`'dan boyanır: açık temada #0b7285, koyu temada #0c8599 (onaylanan
    önizlemedeki gibi).
  - Eski `.brand-mark rect` ve `.brand-mark path` kuralları silinir. Kalırlarsa yeni çizimin dolgularını ezerler.
- **Sekme simgesi:**
  - Düzey 2; karo sabit #0b7285.
  - Bugünkü gibi `index.html`'de data-URI olarak durur, dosya olmaz. Böylece simge değişince tarayıcının simge önbelleği
    eskisini tutmaz.
- **Erişilebilirlik:**
  - Logo süs işlevindedir (`aria-hidden`). Uygulamanın adı, `h1`'deki "Ikra Enclosure Engine" yazısıdır (bugünkü gibi).
  - Zorlanmış renklerde (yüksek karşıtlık) `forced-color-adjust: none` uygulanır. Logo kendi karosunu taşıdığı için
    renklerini korur; tek renge zorlanırsa okunmaz bir lekeye döner.
- **Kaynak ve yeniden üretim:**
  - `web/js/brand-logo.js`, DOM'suz saf bir modüldür. Dışa açtıkları:
    - `logoParts(level)`: sıralı parçalar (`{ part, svg }`).
    - `logoSvg(level, seçenekler)`: işaretleme.
    - `svgDataUri(svg)`: sekme simgesinin adresi.
    - Model ölçüleri ve düzeyin iz düşümü.
  - Uygulama bu modülü çalışma anında yüklemez.
  - `tools/brand.ps1`, `test/brand.html`'i `tools/testpage.ps1` ile görünmez Edge'de çalıştırır. Sonuçtaki üretilmiş
    işaretlemeyi `index.html`'e yazar (UTF-8, BOM'suz). Node ya da Python gerekmez.

## Kapsam dışı

- README'de logo, sosyal önizleme görseli (og:image), PWA ve Apple simgeleri, PNG ya da ICO yedekleri.
- Ad ve yazı değişikliği.
- Düzey 0 bugün uygulamada kullanılmaz. Testler ve ileride büyük gösterimler için üreteçte kalır.

## Testler (test/brand.html)

- **Model:** soket ve delik aynı x merkezindedir; delik her yanda soketten 0,15 büyüktür. Delik yüzün düz kısmında ve
  üst kenarın en az 0,5 altında kalır.
- **Sıra:** düzey 0 ve 1'de üst kenar, deliğin iki ağzından ve dış duvardan sonra gelir.
- **Piksel:** düzey 0 ve 1 on kat büyük çizilince deliğin üstündeki kenar şeridinde koyu piksel yoktur. Bu test, kesik
  hatasının geri dönmesini önler.
- **Düzeyler:** düzey 2'de soket, delik, boss, insert ve vida yoktur. Düzey 1'de eksen ve yıldız yoktur; düzey 0'da
  vardır.
- **Sığma:** üç düzeyde de çizim karoya en az 1 birim payla sığar ve ortadan en çok 1 birim kayar.
- **index.html:** üst çubuktaki SVG ve sekme simgesi, üreteç çıktısıyla birebir aynıdır.
- **CSS:**
  - İşaret 28 px'tir.
  - Karo açık temada #0b7285, koyu temada #0c8599'dur.
  - `forced-color-adjust` değeri `none`'dır.
- **Diğer testler:** `test/catalog.html`, `test/samples.html`, `test/viewcube.html` ve `tools/selftest.ps1` bozulmadan
  geçer.

## Sürüm

V2.17 (0.38.0). README'de durum satırı, sürüm tablosu ve dosya listesi güncellenir.

## Doğrulama (V2.17, 2026-12-07)

- **Testler:** `test/brand.html` 16 / 16 (yeni; 10 üreteç ve 6 uygulama sınaması), `test/viewcube.html` 43 / 43,
  `test/catalog.html` 701 / 701 (kural 150), `test/samples.html` 63 / 63, `tools/selftest.ps1` `"why":"built"`.
- **Üreteç önizlemeyle aynı:** düzey 1 ve 2 onaylanan önizlemeyle bayt bayt aynı. Düzey 0'da insert oluğu deliğin ardından
  yazılıyor; 96 ve 288 px'te piksel farkı 0.
- **Bozma denemesi:**
  - Üst kenar deliğin önüne alınıp `forced-color-adjust` satırı silinince altı test kaldı: sıra, piksel (kenar şeridinin
    150 noktasından 66'sı koyu), düzey 2'nin parça sırası, üst çubuk ve sekme simgesi eşleşmesi, CSS.
  - Üreteçte kartın üst rengi değiştirilip `tools/brand.ps1` çalıştırılmayınca yalnız iki eşleşme testi kaldı (ilk fark
    üst çubukta 8720., sekme simgesinde 3567. karakterde).
  - Hepsi geri alındı (dosyalar bayt bayt aynı); 16 / 16.
- **Önizleme:**
  - 1366, 768 ve 375 px'te açık, elle seçilmiş koyu ve sistem koyu tema.
  - İşaret 28 × 28, sol üstte (8, 8); 375 px'te yatay taşma yok. Karo açıkta rgb(11, 114, 133), koyuda rgb(12, 133, 153).
  - 1,5 ve 2 kat piksel görünümünde dilimler arasında dikiş yok; sekme simgesi 1, 1,5 ve 2 katta okunur. Konsolda hata
    yok.
- **Zorlanmış renkler:** görünmez Edge'de `--force-high-contrast` ile 2 kat ölçekte alınan ekran görüntüsünde arayüz
  sistem renklerinde, logo kendi renkleriyle (karo, gövde, yeşil kart) duruyor.
- **Uygulamada verilen kararlar:**
  - `tools/brand.ps1`, `index.html`'i yazdıktan sonra test sayfasını yeniden çalıştırır ve çıkış kodunu ondan alır:
    başarı, "güncel ve testler geçti" demektir. Betik yaklaşık 20 sn uzar.
  - Boyutlar: üst çubuk SVG'si 17 361, sekme simgesi adresi 4 905 karakter; `index.html` 73 KB'tan 95 KB'a çıktı.

## V2.17.1: CSS adresinde sürüm (2026-12-07)

- **Neden:** V2.17 canlıya geçtikten yaklaşık 3 dakika sonra kullanıcı: "sitenin kendi içindeki logoda sorun mu var?
  farklı sanki". Koyu temada parlak camgöbeği karoda koyu bir leke, açık temada beyaz bir leke görünüyordu.
  - Sitedeki dosyalar yereldekilerle aynıydı; taze sekmede logo doğruydu.
  - Normal yenilemede tarayıcı yalnız sayfanın kendisini yeniden ister. Pages dosyaları 10 dakika önbellekte tuttuğu
    için (`max-age=600`) yeni sayfa eski CSS'le açıldı.
  - Eski `.brand-mark rect` kuralı karoyu eski vurgu rengine boyuyor, `.brand-mark path` kuralı çizimin her parçasını
    içi boş, kalın, tek renkli bir çizgiye çeviriyordu. Eski kurallar yeni sayfaya eklenince iki ekran görüntüsünün
    aynısı çıktı; kaldırılınca logo düzeldi.
- **Tasarım** (kullanıcı onayı: "Evet, ekle"):
  - `index.html` CSS'i `css/style.css?v=<sürüm>` adresinden ister. Sürüm, `js/main.js`'teki `APP_VERSION`'ın sayı
    kısmıdır; her yayında değiştiği için yeni sayfa yeni CSS'i indirir.
  - Sunucular (`tools/serve.ps1`, Pages) sorgu dizgisini dosya yolunda yok sayar.
  - JS adresleri sürümsüz kalır. Yalnız `main.js`'i sürümlemek onu önbellekteki eski modüllerle buluşturabilir; bütün
    modülleri sürümlemek bir derleme adımı ya da import map ister (kapsam dışı).
- **Test:** `test/brand.html`'e "index.html: CSS bağlantısı uygulama sürümünü taşır" sınaması (17 sınama). Sayfada
  tek stil bağlantısı vardır ve `css/style.css?v=APP_VERSION`'dır.
- **Doğrulama:**
  - Önce sınama kaldı (bağlantı sürümsüz), `?v=0.38.0` ile geçti. Sürüm 0.38.1'e çıkıp bağlantı güncellenmeyince yine
    kaldı (`?v=0.38.0`, APP_VERSION 0.38.1); bağlantı güncellenince geçti.
  - `test/brand.html` 17 / 17, `test/viewcube.html` 43 / 43, `test/catalog.html` 701 / 701 (kural 150),
    `test/samples.html` 63 / 63, `tools/selftest.ps1` `"why":"built"`.
  - Önizlemede sayfanın tek stil sayfası `css/style.css?v=0.38.1` (200); logo 28 px, sürüm etiketi v0.38.1 (V2.17.1).
