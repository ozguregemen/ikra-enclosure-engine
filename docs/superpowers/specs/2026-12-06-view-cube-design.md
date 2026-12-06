# Yön küpünün yenilenmesi (V2.16) — kısa tasarım

**Durum:** onaylandı ("Evet, onaylıyorum", 2026-12-06). Seçilen yön: B, yani rafine görünüm + yön okları + Görünümler
menüsü (kullanıcı: "B ile ilerle", 2026-12-06). Sohbette etkileşimli taslak gösterildi; bu belge o taslağın ölçülerini esas
alır.

"(karar)" ile işaretli maddeler uygulayıcının çağrısıdır; "(V)" kaynakta sayısal karşılığı olmayan varsayımdır.

## Amaç

Kullanıcı 3B görünümün sağ üstündeki yön küpünün daha profesyonel görünmesini ve işini daha iyi yapmasını istedi. Küpün
iki işi vardır ([Khan ve ark., ViewCube, I3D 2008](https://www.research.autodesk.com/publications/viewcube-a-3d-orientation-indicator-and-controller/)):

- **Gösterge:** modele hangi yönden bakıldığını bir bakışta söylemek.
- **Denetleyici:** tıklanınca ya da sürüklenince istenen yöne çevirmek.

Bugünkü küpte (`web/js/viewcube.js`, three.js ile ayrı bir WebGL tuvali) ölçülen sorunlar:

- **Eksen üçlüsü kırpılıyor.** Üçlünün başlangıcı küp merkezinden 2,29 birim uzakta, 112 px'lik çerçeve ise ±1,8 birim
  gösteriyor. Ekranda kesik bir yeşil çizgi ve tek bir kırmızı nokta kalıyor.
- **26 yönün 20'si görünmüyor.** 12 kenar ve 8 köşe yalnız fare üstüne gelince beliriyor.
- **Bir yüze tam hizalıyken komşu yüze tek tıkla geçilemiyor.** ÖN'den ÜST'e iki tık ya da sürükleme gerekiyor.
- **Klavyeyle erişilemiyor.** Tuval yalnız resim olarak işaretli (`role="img"`). 1–6 kısayolları yalnız yardımda yazıyor.
- **Açık temada kontrast ve derinlik zayıf.** Kenar çizgisi (`--cube-edge`) zeminle 2,6:1; WCAG 1.4.11 en az 3:1 ister.
  Yüzler düz renk olduğu için derinlik algısı da zayıf.

## Hedefler

- **Gösterge:**
  - Yön, ışıkla gölgelenmiş yüzlerden okunur.
  - Eksen üçlüsü hiç kırpılmaz.
  - Tam hizalı olunan yüzün adı vurgulanır.
- **Denetleyici:**
  - 26 yönün her biri küp üstünde görünür ve tıklanabilir bir yüzeydir.
  - Bir yüze hizalıyken dört ok, tek tıkla komşu yüze geçirir.
  - Ana görünüm ve altı dik görünüm klavyeyle Görünümler menüsünden seçilir.
- **Erişilebilirlik:**
  - Siluet, oklar, eksenler ve durum işaretleri zeminle en az 3:1 kontrastlıdır (WCAG 1.4.11).
  - Okların vuruş alanı 24×24 px'tir (WCAG 2.5.8).
  - Menü klavyeyle kullanılır (WCAG 2.1.1).
  - Windows yüksek karşıtlık modunda küp okunur kalır.
- **Tema:** renkler yalnız CSS belirteçlerinden gelir. Açık/koyu geçişi için JS işi gerekmez.
- **Davranış aynı kalır:**
  - Sürükleme 4 px eşikle başlar, döndürme hızı değişmez.
  - Tıklama `orientTo(…, { fit: false })` çağırır.
  - H, F ve 1–6 kısayolları değişmez.
  - Dar ekrandaki 0,8 ölçek korunur.

## Kapsam dışı

- **Dönme (roll) okları:** sahne hep Z yukarı kalır. Autodesk'in "Keep scene upright" davranışı da böyledir
  ([3ds Max ViewCube ayarları](https://help.autodesk.com/cloudhelp/2017/ENU/3DSMax/files/GUID-775D2B7E-3EFB-4769-94F8-0FCA49F2EE6C.htm)).
- **Pusula:** kutu tasarımında karşılığı yok.
- **Kullanılmazken soluklaşma:** 3:1 kontrastı bozar.
- **Sürüklemeden sonra en yakın görünüme yapışma** ("Snap to closest view"). İstenirse ayrı iş.
- **Diğer kamera özellikleri:** perspektif/ortografik geçişi, adlandırılmış görünümler, "bu görünümü ana yap".
- **Kenar ve köşe görünümleri için klavye yolu:** 12 kenar ve 8 köşe yönü menüye sığmaz (bkz. Sınırlar).
- **Ana görüntüleyici:** ana kamera, OrbitControls ve `orientTo` matematiği değişmez.

## Yaklaşımlar

- **A · Rafine görünüm:** davranış aynı kalır, yalnız görünüm yenilenir. Ucuzdur, ama tek tıkla komşu yüze geçiş ve klavye
  erişimi eksik kalır.
- **B · A + oklar + Görünümler menüsü (seçildi):**
  - "İşlevini daha iyi yapsın" isteğini karşılayan tek yön budur.
  - Oklar ekranı kalabalıklaştırmaz, çünkü yalnız tam hizada çıkar.
  - Oklar [FreeCAD Navigation Cube](https://wiki.freecad.org/Navigation_Cube) ve
    [Onshape görünüm küpündeki](https://cad.onshape.com/help/Content/View/view_navigation_and_the_view_cube.htm) okların
    karşılığıdır.
- **Eksen topu (Blender türü) — elendi:** ÖN ve ÜST gibi yüz adlarını kaybettirir. Kutu tasarımında yüz adı panel demektir.
- **Çizim tekniği (karar): SVG.**
  - **Neden:** yazılar her piksel yoğunluğunda keskin kalır. Renkler CSS değişkeninden gelir. Vuruş testini tarayıcı
    yüzey yüzey yapar ve fare vurgusu CSS `:hover` ile çözülür. İkinci bir WebGL bağlamı da gerekmez.
  - **WebGL'de kalmanın tek artısı** perspektif çizimdir; küp yalnız yön gösterdiği için buna gerek yok.

## Tasarım

### Biçim ve çizim

- **Pahlı küp:**
  - Yarı kenar 1, pah c = 0,3.
  - Yüz karesi 1,4 × 1,4; kenar yüzeyi 1,4 × 0,42; köşe üçgeninin kenarı 0,42.
  - 26 yüzeyin normali tam olarak 26 bakış yönüdür: yüz için 1 eksen, kenar için 2, köşe için 3 bileşen (birim vektör).
- **Taban vektörleri:** ana kameranın kuaterniyonundan hesaplanır: ekran sağı r = q·(1,0,0), ekran yukarısı u = q·(0,1,0),
  kameraya doğru bakış d = q·(0,0,1).
- **İz düşüm:** ortografik. Ekran noktası x = 56 + 32·(p·r), y = 56 − 32·(p·u). SVG 112×112 px; yüz görünümünde küp
  64 px genişliğindedir.
- **Görünürlük:** n·d > 1e-4 olan yüzeyler çizilir. Küp dışbükey olduğu için sıralama gerekmez.
- **Siluet:** 24 köşe noktasının iz düşümünün dışbükey zarfı; `--border-control` renginde, 1,25 px. Bu renk zeminle
  açıkta 3,1:1, koyuda 4,7:1'dir.
- **Çizim sırası:** yüzeyler, siluet, yazılar, oklar, eksen üçlüsü.
- **İmleç:** yüzeyde `pointer`, boşlukta `grab`, sürüklerken `grabbing` (bugünkü gibi).
- **Yüzey çizgisi:** `--cube-border`, 0,8 px, köşeler yuvarlak birleşir.
- **Gölgeleme:**
  - Işık ekrana sabittir ve yukarı-sol-önden gelir: L = norm(−0,4 r + 0,85 u + 0,45 d), k = n·L.
  - k ≥ 0 ise renk `--cube-face` ile `--cube-face-lit` arasındadır; açık rengin payı min(1; 1,1k).
  - k < 0 ise renk `--cube-face-shade` yönüne kayar; koyu rengin payı min(1; 1,6|k|).
  - Katsayılar taslakta göz kararı ayarlandı (V). Dayanak: görme sistemi ışığın yukarıdan geldiğini varsayar
    ([Ramachandran, 1988](https://www.nature.com/articles/331163a0)).
  - Renk `color-mix()` ile yüzeyin `--f` değişkenine yazılır; tema değişince yeniden hesap gerekmez.
- **Yüz yazıları (ÜST, ALT, ÖN, ARKA, SAĞ, SOL):**
  - Yazı tipi `--sans`, kalınlık 600, 12 px, harf aralığı 0,6 px, renk `--cube-text`.
  - Yazı, SVG `matrix` ile yüzün düzlemine oturur. Yazının sağı yüzün u eksenine, yukarısı v eksenine denk gelir.
  - Yan yüzlerde v = +Z'dir. Üstte u = +X, v = +Y; altta u = +X, v = −Y.
  - Yan yüzlerde u: ÖN +X, ARKA −X, SAĞ +Y, SOL −Y.
  - Görünürlük n·d'ye bağlıdır: 0,12 ve altında gizli; 0,12–0,37 arasında doğrusal belirir; üstünde tam opaktır.
- **Hizalı yüz:** |d·eksen| > 0,9995 (yaklaşık 1,8°) olan yüz "hizalı" sayılır. Bu, `safeDir`'in üst ve alt görünümdeki
  küçük kaydırmasını da kapsar. Hizalı yüzün yazısı `--accent` olur.
- **Fare vurgusu:** CSS `:hover` ile. Dolgu, %38 `--accent` karışımı olur; çizgi `--accent` renginde 1,2 px. Sürükleme
  sırasında vurgu yoktur. Bugünkü yuvarlak zemin vurgusu (fareyle üstüne gelince ve sürüklerken) korunur.
- **Eksen üçlüsü** (V2.16.1'de küpten ayrılıp görüntüleyicinin sol alt köşesine taşındı; belgenin sonundaki bölüme bakın):
  - Konum ekrana sabittir: başlangıç (13, 97) px; kollar 10 px; harfler kol ucunun 6 px ötesinde.
  - Renkler iki temada aynı: X `--axis-x` #e03131, Y `--axis-y` #2b8a3e, Z `--axis-z` #1c7ed6.
  - Y için bugünkü #2f9e44 açık zeminde 2,9:1 kalıyordu; yeni ton 3,7:1 verir.
  - Arkaya bakan eksen (e·d < −0,15) kesikli çizilir. Bu, teknik resimdeki gizli çizgi geleneğidir. Taslakta bu eksen
    soluk çizilmişti; soluk hali 3:1'in altına düştüğü için kesikli seçildi (karar).
  - İz düşümü 2,5 px'ten kısa eksen nokta olarak çizilir; harfi başlangıcın (+8, −8) px yanındadır.
- **Belirteçler (`style.css`, açık tema ve iki koyu blok):**
  - Yeni: `--cube-face-lit` (açık #ffffff, koyu #3a4551), `--cube-face-shade` (açık #c2ccd6, koyu #1c2228) ve
    `--axis-x/y/z`.
  - Kaldırılan: `--cube-edge`.

### Yön okları

- **Ne zaman:** yalnız bir yüze hizalıyken görünür.
- **Yer ve boyut:** dört üçgen, merkezden 42 px uzakta, yukarı, aşağı, sol ve sağda durur. Her üçgen dışa bakar, yaklaşık
  12 × 8 px'tir. Vuruş alanı 24 × 24 px'tir (köşeleri 5 px yuvarlatılmış şeffaf dikdörtgen).
- **Hedef:** yukarı ok u'ya, aşağı −u'ya, sağ r'ye, sol −r'ye götürür; her biri en yakın eksene yuvarlanır.
  - Önden bakarken yukarı ok ÜST'e, sağ ok SAĞ'a götürür.
  - Üstten bakarken yukarı ok ARKA'ya, aşağı ok ÖN'e götürür.
- **Renk:** `--text-2`. Üzerine gelince ok `--accent` olur, arkasında %14 vurgu zemini çıkar.
- **İpucu:** SVG `<title>` hedefin adını söyler, örneğin "Üst görünüme geç".
- **Klavye:** oklar klavye sırasına girmez (`aria-hidden`). Aynı iş menüde ve 1–6 kısayollarında var; hizaya göre
  kaybolan bir düğmede odak kaybolmasın diye.

### Görünümler menüsü

- **Düğme:** `.viewcube-actions` içine üçüncü `icon-btn` eklenir: `#view-menu`.
  - Simgesi küptür; `title` ve `aria-label` "Görünümler"dir.
  - `aria-haspopup="menu"` ve `aria-controls="view-menu-pop"` taşır.
- **Açılır liste:** `#view-menu-pop`, bir `.menu-pop.right` öğesidir (`role="menu"`).
- **Öğeler (`menuitemradio`):**
  - Ana görünüm (izometrik) — H
  - Ön — 1
  - Arka — 2
  - Sol — 3
  - Sağ — 4
  - Üst — 5
  - Alt — 6
  - Kısayol, öğenin sağında `--text-2` renkli küçük yazıyla durur; işaret (✓) için ayrılan boşluk korunur.
- **Seçim:** `viewer.setView(key)` çağrılır; kısayolla aynı davranış, sığdırarak.
- **Klavye ve kapanma:** `main.js`'teki `setupMenu` kullanılır (WAI-ARIA APG menü deseni: oklar, Home/End, Esc, Tab, dışarı
  tıklama).
- **İşaret:**
  - O anki görünüm `aria-checked="true"` olur.
  - Küp, kapsayıcısında `ikra:viewchange` olayını yayar: ilk çizimde bir kez, sonra yalnız görünüm adı değişince.
    `detail.view` şunlardan biridir: `front`, `back`, `left`, `right`, `top`, `bottom`, `iso`, `null`.
  - `iso`, ana görünüm yönüne (`VIEW_DIRS.iso` = [1, −1, 0,85], birim yapılmış) 0,9995 içinde olmaktır. Bu yön küpün
    köşe yönü (1, −1, 1) değildir; köşeye tıklamak gerçek izometriye götürür ve menüde `null` görünür.
  - `main.js` bu olayla öğeleri eşler.

### Etkileşim (davranış aynı)

- **Sürükleme:** 4 px eşik, işaretçi yakalama ve `onOrbit(dx, dy)` aynen kalır; sürükleme bitince tıklama sayılmaz.
- **Tıklama:** bırakılan noktadaki yüzey seçilir (`elementFromPoint`; yoksa basılan yüzey). Küp `onSelect`'e birim yön
  dizisini verir; okta bu, eksen yönüdür.
- **Kablolama (karar):** `viewer.js` diziyi `new THREE.Vector3(...)` ile `orientTo(dir, { fit: false })`'a çevirir. Küp
  modülü three.js'ten bağımsız olur.
- **Çizim:**
  - SVG bir kez kurulur.
  - `render()` yalnız öznitelikleri günceller; yön değişmediyse hiçbir iş yapmaz.
  - Ana görüntüleyici `render()`'ı bugünkü gibi her karede çağırır.

### Erişilebilirlik ve tema

- **Erişilebilir ad:** SVG `role="img"` taşır. `aria-label` görünüm değiştikçe güncellenir: "Yön küpü: ön görünüm",
  "Yön küpü: ana görünüm" ya da "Yön küpü: serbest görünüm". Kullanım ipucu SVG `<title>`'dadır: "Tıkla: o yönden bak ·
  Sürükle: döndür".
- **Yüksek karşıtlık (`forced-colors`):** yüzeyler Canvas/CanvasText, vurgu ve hizalı yazı Highlight, oklar ButtonText
  olur. Kurallar `style.css`'teki mevcut forced-colors bloğuna eklenir.
- **Tema geçişi:** `ViewCube.applyTheme()` ve `viewer.js`'teki çağrısı kalkar.

### Kod düzeni (karar)

- **`web/js/viewcube-geom.js` (yeni, saf işlevler):** yüzeyler, kuaterniyondan taban, görünürlük ve iz düşüm, dışbükey
  zarf, gölge katsayısı, hizalı yüz ve `iso` algısı, ok hedefleri, yazı matrisi, eksen üçlüsü.
- **`web/js/viewcube.js`:** SVG'yi kurar ve günceller; işaretçi olaylarını ve `ikra:viewchange` olayını yönetir.
- **`web/js/viewer.js`:** kablolama değişir, `applyTheme` çağrısı kalkar.
- **`web/index.html`:** menü düğmesi ve açılır liste eklenir; yardım tablosundaki "Yön küpü" satırı oklar ve menüyle
  güncellenir.
- **`web/js/main.js`:** `setupMenu`, öğe tıklamaları ve `ikra:viewchange` eşlemesi eklenir.
- **`web/css/style.css`:** belirteçler, küp stilleri, menü öğesinde kısayol yazısı ve forced-colors kuralları.
- **`README.md`:** "Arayüz" maddesi ve dosya listesine `js/viewcube-geom.js` eklenir.
- **Sürüm:** `APP_VERSION` '0.37.0 (V2.16)' olur.

## Doğrulama

- **Yeni `web/test/viewcube.html`** (`tools/testpage.ps1` ile başsız çalışır; kamera yönelimi three.js ile kurulur):
  - 26 yüzey vardır (6 yüz, 12 kenar, 8 köşe). Her yüzey düzlemseldir; normaller birbirinden farklıdır ve 26 yöne eşittir.
  - Görünür yüzeylerin iz düşüm alanlarının toplamı siluet alanına eşittir. Bu, ön, üst, izometrik ve 50 rastgele yönde
    sınanır.
  - Tam önden bakışta 1 yüz, 4 kenar ve 4 köşe görünür. ÖN karesi merkezde 44,8 px'tir ve yazı matrisi birimdir.
  - Hizalı yüz: 0° ve 1° sapmada `front` döner, 3° sapmada `null` döner. (0, −0,002, 1) yönü `top` sayılır.
  - Oklar: önden bakışta yukarı +Z, sağ +X; üstten bakışta yukarı +Y, aşağı −Y verir.
  - Üçlü: önden bakışta X sağa 10 px, Z yukarı 10 px gider, Y nokta olur. İzometrikte Y kesiklidir.
  - Gölge: izometrikte üst yüz ön yüzden, ön yüz de sağ yüzden açıktır.
  - DOM, sahte bir kamerayla kurulup sınanır:
    - 26 yüzey çokgeni vardır.
    - Yüzeye tıklama `onSelect`'e o yüzeyin normalini verir; oka tıklama eksen yönünü verir.
    - 5 px sürükleme `onOrbit`'i çağırır, `onSelect`'i çağırmaz.
    - Hizalıyken 4 ok görünür, değilken hiç ok görünmez.
    - `ikra:viewchange` yalnız görünüm değişince ve bir kez yayılır.
- **Mevcut testler yeşil kalır:** `catalog.html`, `samples.html` ve selftest. Analiz kodu değişmez.
- **Önizlemede göz kontrolü:**
  - Açık ve koyu temada izometrik, ön ve üst görünüm.
  - Kenar ve köşe vurgusu.
  - Oklarla ÖN → ÜST → ARKA geçişi.
  - Menünün klavyeyle kullanımı ve ✓ eşlemesi.
  - Dar ekran ölçeği.

## Sınırlar

- **Hedef boyu:** kenar ve köşe yüzeylerinin kısa kenarı yaklaşık 13,6 px'tir; WCAG 2.5.8 24 px ister. Bugünkü kenar ve köşe
  bölgeleri de bu boydadır; fark, artık görünür olmalarıdır. Altı dik görünüm (ve ana görünüm) menüde de bulunur. Kalan 20 yöne
  (12 kenar, 8 köşe) yalnız işaretçiyle ulaşılır; sürükleme genel yedektir. (V)
- **Okların koşulu:** oklar yalnız tam hizada (1,8° içinde) çıkar; serbest döndürmeden sonra görünmez.

## Sonuç (2026-12-06, uygulandı)

- **Yeni test sayfası:** `web/test/viewcube.html` 22/22 geçer (11 geometri, 11 DOM sınaması).
  - Testlerin gerçekten hata yakaladığı bozma denemeleriyle görüldü. Şunlar bozulunca ilgili testler kaldı: hiza eşiği,
    aynalı SOL yazısı, gölge katsayısı, yön değişmeden yeniden çizim ve bırakılan nokta kuralı.
- **Öbür testler:** katalog 701/701 (150 kural), örnek kartlar 63/63; öz-test kutuyu kurar. Analiz kodu değişmedi.
- **Önizleme:**
  - Açık ve koyu temada izometrik ve ön görünüm doğru çizildi; kenar yüzeyi üzerine gelince vurgulanıyor.
  - `1` ön görünüme götürür; menüde ✓ "Ön" olur, dört ok doğru ipuçlarıyla çıkar.
  - Oklarla ÖN → ÜST → ARKA geçişi çalışır.
  - Menü ArrowDown, Enter ve Escape ile kullanılır.
  - Menü açıkken tema değişince yüz rengi yeniden çizim olmadan değişti.
  - Konsol temiz.
- **Uygulamada verilen kararlar:**
  - **Menünün yeri:** menü küpün soluna, küple üst hizada açılır. Görüntüleyici taşan içeriği kırpar; düğmenin altına
    açılsaydı yatay telefonda (812 × 375) kesilirdi. Menü görüntüleyicinin içinde kaldı; ölçülen boyutlar masaüstü
    1366 × 768, yatay telefon 812 × 375 ve mobil 375 × 812.
  - **Dar ekran:** küp 0,8'e küçülür; menü 1,25 ile karşı ölçeklenir, tam boy kalır (32 px öğe).
  - **Okların hedefi:** görünüm adı değişmese de ekran yukarısı dönünce güncellenir. Bu, üste 1,8° içinde
    OrbitControls'un azimutu değiştirmesi durumudur.
  - **Yüksek karşıtlık:** fare vurgusu Canvas dolgu ve Highlight çizgidir; yüzdeki yazı okunur kalır.
  - **İlk çizim:** küp kurulurken bir kez çizilir. Menü ✓ işaretini kurulumda küpün `view` değerinden de alır.
  - **Basılı vurgu:** işaretçi yakalaması fare vurgusunu (`:hover`) küpün kendisine taşır. Bu yüzden basılıyken fare
    birkaç piksel kıpırdayınca yüzey vurgusu bırakılana dek sönüyordu. Artık basılıyken vurgu `is-pressed` sınıfıyla
    tutulur ve bırakınca seçilecek elemanı gösterir: imlecin altındaki yüzey ya da ok; imleç küpün dışındaysa basılan
    yüzey. Sürükleme başlayınca vurgu kalkar. Dokunmatik ekranda da basılan yüzey görünür olur.
- **Gözlem:** Claude önizleme bölmesi animasyon karelerini yaklaşık 1 saniye bekletebiliyor; kamera geçişi orada tek
  adımda biter. Görüntüleyicinin animasyon kodu değişmedi.

## Düzeltmeler (V2.16.1)

- **Askıda kalan basış:** fare tuşu pencerenin dışında bırakılıp tarayıcı bırakışı iletmezse basış bitmiyor, tuşsuz
  hareket küpü döndürüyordu. Artık ana tuşu basılı olmayan ilk hareket ya da küpün işaretçi yakalamasını yitirmesi
  basışı bitirir. Yalnız küpün kendi yakalama kaybı sayılır: dokunmada tarayıcı basılan yüzeyi örtük yakalar, küp
  yakalamayı devralınca yüzeyin kaybı küpe kabarcıklanır; bu basışı bitirmez.
- **Okların tıklama alanı:** oklar 24 × 24 alanlarıyla küpün üstünde çiziliyordu ve yüze hizalıyken alan küpe biniyordu:
  düz görünümde kenar şeridinin dış 2 px'i, ekran yukarısı dönmüş üst görünümde köşe yönünde 9 px'e kadar. Oklar artık
  küpün altında çizilir; küpün çizildiği yere tıklanınca görünen yüzey seçilir. Okların yeri ve görünüşü değişmedi.
- **İki parmak:** basış son dokunan parmağa geçiyordu; öbür parmağın hareketi onun konumuna göre ölçülüyor, ilk parmağın
  1 px kıpırdaması kamerayı ön görünümden fırlatıyordu (önizlemede görüldü). Artık basış birincil işaretçinindir (fare,
  ilk parmak, kalem); öbür parmakların basma, kıpırdama, iptal ve kalkması yok sayılır. Yeni birincil basış, pointerup'ı
  hiç gelmemiş eski basışı devralır; küp böylece hiçbir durumda tepkisiz kalmaz.
- **Testler:** `web/test/viewcube.html` 28/28 (11 geometri, 17 DOM). Dokunma korumasının testi, koruma kaldırılınca
  kaldı. Önizlemede ön görünümde kenar şeridinin dış pikselleri kenarı, okların ortası ve dışı oku seçti. Eksen üçlüsü
  taşınınca 35/35 oldu (aşağıdaki bölüm).

## Eksen üçlüsü ayrı köşede (V2.16.1, onaylandı 2026-12-07)

- **Neden:** üçlü küpün 112 px'lik çerçevesinin sol alt kenarında, 10 px'lik kollarla küçük kaldı ve göze çarpmıyor
  (kullanıcı geri bildirimi). İstek: küpün yanından alınıp sol alta ayrıca konması.
- **Yer:** küpten tamamen çıkar; görüntüleyicinin sol alt köşesinde, köşeden 12 px (`--sp-3`) içeride durur.
- **Boyut:** 72 × 72 px alan, başlangıç ortada (36, 36); kollar 22 px; harf merkezi kol ucunun 8 px ötesinde; harfler
  12 px kalın. İz düşümü 5,5 px'ten kısa eksen nokta (yarıçap 3,5) olur, harfi başlangıcın (+11, −11) px yanındadır.
- **Aynı kalanlar:** renkler `--axis-x/y/z`; kamerayla döner; arkaya bakan eksen (e·d < −0,15) kesikli; arkadakiler önce
  çizilir.
- **Okunurluk:** harflerin çevresinde `--viewer-bg` renginde 3 px'lik hale (model köşeye taşarsa okunsun); zemin plakası
  yok.
- **Etkileşim:** yok. Fareyi engellemez (`pointer-events: none`); ekran okuyucuya gizlidir (`aria-hidden`), yön bilgisi
  küpte.
- **Görünüm çubuğu:** altta ortalı çubuk Gelişmiş görünümde 492 px, Temel'de 234 px genişliğinde, 35 px yüksekliğinde.
  Görüntüleyici 680 px'ten darsa (492 + iki yanda 12 + 72 + 8 px) çubuk sol alta ulaşır; o zaman üçlü çubuğun üstüne
  çıkar (kapsayıcı sorgusu). Gelişmiş görünümde 1366 px'lik ekranda görüntüleyici 666 px'tir (ölçüldü), üçlü orada da
  çubuğun üstündedir. Dar ekranda (< 768 px) küp gibi 0,8'e küçülür, köşeden 6 px içeride durur.
- **Kod:** üçlü `js/axis-triad.js`'e taşınır: saf `triadAxes(basis)` ve `AxisTriad` sınıfı (kendi SVG'si; kamera
  değişmediyse yeniden çizmez). Görüntüleyici her karede küple birlikte çizer. Küpten üçlü (`vc-triad`) kaldırılır.
- **Uygulamada verilen iki karar (2026-12-07):**
  - Sorgunun kabı `.viewer-wrap` değil, üçlünün kendi katmanıdır (`#axis-triad`: görüntüleyiciyi kaplar, saydam,
    `pointer-events: none`). `.viewer-wrap`'in içinde sabit konumlu bırakma katmanı (`.drop-overlay`) var. Kapsayıcı
    tanımı tarayıcıya göre yerleşim kapsaması da getirebilir; o zaman bu katman pencere yerine yalnız görüntüleyiciyi
    kaplardı.
  - Üçlünün ne kadar çıkacağı sabit 56 px değil, çubuğun gerçek yüksekliğidir: `AxisTriad` çubuğu boyut gözlemcisiyle
    izler ve `--triad-lift` (yükseklik + 8 px) yazar. Önizlemede görüldü: 768 × 1024'te (Gelişmiş, Kutu adımı)
    görüntüleyici 400 px'tir, çubuk sığmaz ve masaüstü tarayıcıda yatay kaydırma çubuğu çıkar; çubuk 35 px'ten 51 px'e
    uzar ve sabit 56 px'lik üçlü onunla 6 px üst üste biniyordu. Aynısı 1200–1250 px'lik pencerede de olur. Çubuk
    gizliyse (Temel, Kart adımı) üçlü köşesinde kalır. Değişken yoksa (gözlemci yok) 56 px geçerlidir.
- **Doğrulama (2026-12-07):** `web/test/viewcube.html` 35/35 (12 geometri, 23 DOM). Kutu sınaması 200 yönde (Fibonacci
  küresi) kol uçlarının 72 px kutuda, harflerin kenardan en az 6 px içeride kaldığını doğrular. Harf aralığı 9 px'e
  çıkarılınca iki üçlü testi kaldı. Tıklanmazlık ve kapsayıcı sorgusu kaldırılınca iki yerleşim testi kaldı. Önizlemede
  dokuz durumda üçlü görüntüleyicinin içinde kaldı ve çubukla kesişmedi; aradaki boşluk 8 px. Ölçülen görüntüleyici
  genişlikleri: 1366 px'te Gelişmiş 666 px (üçlü çubuğun üstünde) ve Temel 986 px (köşede); 1220 px'te 520 px; 1024
  px'te 656 px; 768 px'te 400 px (çubuk 51 px, üçlü 71 px'te); 375 px'te 375 px (0,8 boyut). 1024 px'te Temel, Kart
  adımında çubuk gizli, üçlü köşede. Konsol temiz; açık ve koyu temada harfler haleyle okunur.
