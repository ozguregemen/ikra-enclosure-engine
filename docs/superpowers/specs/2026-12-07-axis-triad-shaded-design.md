# Eksen üçlüsü: gölgeli oklar (tasarım, 2026-12-07)

Durum: onaylandı (2026-12-07, "Evet, onaylıyorum"). Önceki bölüm: [Yön küpü tasarımı](2026-12-06-view-cube-design.md), "Eksen üçlüsü ayrı köşede
(V2.16.1)". Yerleşim, tıklanmazlık ve çubuğun üstüne çıkma oradaki gibi kalır; bu belge yalnız çizimi ve boyutu değiştirir.

## Neden

Kullanıcı: "xyz'nin gösterimi biraz dandik sanki. çizgi çekip geçmişsin. onu da modernleştirelim küpte yaptığımız gibi".
Küp, ekrana sabit, sol üst önden gelen bir ışıkla (`shadeK`) yüzey yüzey gölgelenir. Üçlü bu ışığı hiç kullanmaz: 2,5 px düz
çizgi ve harf; arkaya bakan eksen kesik çizgi. Üçlü, küple aynı ışık ve malzeme dilini konuşmalı ve gerçek boyutta göze
çarpmalı.

## Yaklaşımlar

- **A · Gölgeli oklar (seçildi: "A ile ilerle", 2026-12-07).** Her eksen silindir gövde ve koni uçtan oluşur, ortada küpün
  malzemesinden küçük bir küre vardır; hepsi küpün ışığıyla gölgelenir. CAD programlarındaki eksen göstergelerinin dilidir;
  tıklanır izlenimi vermez.
- B · Harfli toplar (Blender'ın gezinme göstergesi gibi). Harf topun içinde olduğu için her yönden okunur, eksi yönler soluk
  toplarla görünür. Ama küpün dilinden ayrılır ve toplar tıklanacakmış gibi durur (bizde tıklanınca model döner).
- Çizgileri kalınlaştırmak: "çizgi çekip geçmişsin" eleştirisini karşılamadığı için elendi.

Karşılaştırma prototipi sohbette gösterildi: açık ve koyu tema, dört kamera yönü (izometrik, ön, üst, arkadan), gerçek
boyut. Aşağıdaki ölçüler o prototipin ölçüleridir.

## Tasarım

- **Boyut:** 96 × 96 px alan (72 px'ten), başlangıç (48, 48). Ok ucu başlangıçtan 32 px uzakta. Koni 11 px boyunda, taban
  yarıçapı 4,8 px. Gövde yarıçapı 2,1 px, küre yarıçapı 5,4 px. Harf merkezi ok ucunun 10 px ötesinde, yani başlangıçtan
  en çok 42 px uzakta; harfler kutu kenarından en az 6 px içeride kalır. Telefonda (767 px ve altı) bugünkü gibi 0,8 ölçek
  ve 6 px sol boşluk uygulanır.
- **Işık:** küpün ışığı kullanılır (`shadeK`: L = norm(−0,4 r + 0,85 u + 0,45 d)).
  - Gövde ve koni, ekranda eksene dik yönde 9 duraklı doğrusal geçişle gölgelenir.
  - Genişlik boyunca t ∈ [−1, 1] noktasındaki yüzey normali √(1−t²)·N0 + t·P'dir. N0, bakış yönünün eksene dik
    bileşenidir; P, ekranda eksene dik yöndür. Koninin normali, yan yüzey açısı kadar eksene doğru eğilir.
  - Renk: k ≥ 0,55 ise eksen rengine beyaz %30·min(1; (k−0,55)/0,45) oranında, değilse siyah %50·min(1; 0,55−k) oranında
    karışır. (V: katsayılar prototipte göze göre seçildi.)
- **Küre:** küp yüzeyinin belirteçleriyle dairesel geçiş: `--cube-face-lit` → `--cube-face` → `--cube-face-shade`. Geçiş
  ışığa doğru kaymıştır; çerçeve `--cube-border`'dır. Işık ekrana sabit olduğundan kürenin görünüşü hiç değişmez.
- **Derinlik:**
  - Arkaya bakan eksenler (e·d < 0) küreden önce, öne bakanlar sonra çizilir. Harfler en üstte, arkadan öne çizilir.
  - Öne bakan gövde küre yüzeyinden (5,4 px) başlar.
  - e·d < −0,15 olan eksen, kesik çizgi yerine %30 oranında görüntüleyici zeminine solar. Bu bir renk karışımıdır,
    saydamlık değildir; böylece üst üste binen parçalar birbirinin içinden görünmez. (V: oran prototipte seçildi.)
  - Arkaya bakan koninin izleyiciye dönük tabanı düz gölge rengiyle çizilir.
- **Uçtan görünüm:** ekrandaki kol 0,2 × 32 = 6,4 px'ten kısaysa eksen uçtan görünür.
  - Sana bakan eksen, kürenin üstünde 12 dilimli bir koni ucu olarak çizilir.
  - İçeri bakan eksen, kürenin çevresinde bir halka olur (yarıçap 8 px, 1,8 px çizgi).
  - Her iki durumda harf, başlangıca göre (+14, −14) noktasındadır.
- **Renkler belirteçlerden gelir:**
  - Eksen rengi grubun `color` değerinden (`currentColor`), solma rengi `--viewer-bg`'den alınır.
  - Beyaz ve siyah, yeni `--axis-lit` ve `--axis-shade` belirteçlerinden gelir.
  - Geçiş durakları `color-mix` ile yazılır. Tema değişince yeniden çizim gerekmez (bugünkü gibi).
- **Çubukla yerleşim:** kapsayıcı sorgusunun eşiği yeni boyuta göre değişir: 492 + iki yanda (12 + 96 + 8) = 724 px, bugünkü
  4 px payla 728 px. Bu genişlikten dar görüntüleyicide üçlü çubuğun üstüne çıkar (bugün 680 px). Ne kadar çıkacağı yine
  çubuğun ölçülen yüksekliğidir.
- **Zorlanmış renkler:** oklar `CanvasText` tonlarında, küre `Canvas` dolgulu ve `CanvasText` çerçeveli çizilir; harfler
  bugünkü gibi kalır.

## Kapsam dışı

Tıklanır üçlü, eksi yönler, küpte değişiklik ve çubuk yerleşim mantığında eşik dışında değişiklik.

## Testler (test/viewcube.html)

- **Saf geometri:**
  - İzometrik: derinlik sırası; arkaya bakan Y'nin solması ve koni tabanı.
  - Ön: Y'nin uçtan, içeri doğru görünümü; X ve Z uçları (80, 48) ve (48, 16).
  - Üst: Z'nin uçtan, sana doğru görünümü.
  - Dört yönde harfler kutu kenarından en az 6 px içeride kalır.
  - Ön görünümde Z gövdesinin sol kenarı sağ kenarından aydınlıktır (ışık sol üstten).
- **DOM:**
  - 96 px SVG.
  - Katman sırası: arka eksenler, küre, ön eksenler, harfler.
  - Geçiş durakları belirteçlere bağlıdır: zemin değişince durak rengi yeniden çizim olmadan değişir.
  - Görünmeyen parçalar gizlidir; kamera değişmediyse hiçbir şey değişmez.
  - 728 px eşiği.
- **Önizleme:** V2.16.1'in dokuz durumu yeniden denenir. Üçlü çubukla kesişmez ve iki temada okunur.

## Doğrulama (V2.16.2, 2026-12-07)

- **Testler:** `test/viewcube.html` 43 / 43 (35'ten; üçlünün 7 saf geometri ve 8 DOM sınaması), `test/catalog.html`
  701 / 701 (kural 150), `test/samples.html` 63 / 63, `tools/selftest.ps1` `"why":"built"`.
- **Bozma denemesi:** solma kaldırılınca belirteç testi, arka / ön katman ayrımı kaldırılınca iki DOM testi, dilim tabanı
  merkeze alınınca eşik testi, dilim tepesi tabana alınınca üstten testi, geçiş kimliği sabitlenince (sayfada iki üçlü)
  kimlik testi kaldı.
- **Önizleme:** 1366, 1220, 1024, 768 ve 375 px'te Gelişmiş ve Temel, 1024 px Temel Kart adımı. Üçlü görüntüleyicinin
  içinde kalır ve çubukla kesişmez: dar kapta çubuğun üstünde (55 px; kaydırma çubuklu çubukta 71 px), gizli çubukta
  köşede (12 px). Telefonda 0,8 ölçekle 77 px. Açık ve koyu temada izometrik, üst (dilimler) ve ön (halka) görünümler
  prototiple aynı; tema değişince renkler yeniden çizim olmadan değişti. Konsolda hata yok.
- **Zorlanmış renkler:** doğrulamada bir hata bulundu. Eksen rengini veren `.at-axis[data-axis="x"]` kuralı zorlanmış
  renk kuralından (`.at-axis`) özgüldü; oklar ve harfler yüksek karşıtlıkta eksen renginde kalıyordu. Bu hata V2.16.1'de
  de vardı. Seçici `[data-axis]` ile eşitlendi; bunu bir DOM testi sınar. Görünmez Edge'de `--force-high-contrast` ile
  alınan ekran görüntüsünde oklar CanvasText tonlarında, küre Canvas dolgulu ve CanvasText çerçeveli.
- **Uygulamada verilen kararlar:**
  - Sana bakan uçtan eksenin dilimleri sabit merkezde değil, koninin iz düşümündedir: tepesi ok ucunda, tabanı koni
    tabanının iz düşümünde. Prototipte dilimler merkezdeydi; 6,4 px eşiğinde koni yaklaşık 4 px sıçrıyordu.
  - İçeri bakan uçtan eksenin halkası solmaz (prototipteki gibi tam renk); halka zaten "içeri" simgesidir.
  - Zorlanmış renklerde solma ve harf halesi `Canvas`'a gider (orada görüntüleyici zemini Canvas'a zorlanır).
