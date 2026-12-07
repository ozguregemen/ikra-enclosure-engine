# Takma yönü ve kapak açıklığı (V2.18) — tasarım

**Durum:** onaylandı ("Onaylıyorum", 2026-12-07). Yaklaşım A sohbette seçildi ("A ile devam").
"(karar)" ile işaretli maddeler sohbette konuşulmadı; uygulayıcının çağrısıdır. "(V)" kaynağı doğrulanmamış varsayımdır.

## 1. Amaç ve neden

Kullanıcı (2026-12-07): "3D baskıda açıklığı sadece x ve y olarak ekliyor. oysaki o soketlere sağdan bir kablo
giremez. üstten girebilir." Sorunun yapısal olduğunu, kuralların literatür ve açık kaynak tasarımlarla genişletilmesini
ve algoritmanın kullanıcıların yükleyeceği kartlarda da "olabildiğince kapsayıcı" olmasını istedi.

Bugünkü durum (kod ve selftest, FDM PETG; IP'siz, Anında ve IP65):

- Açıklık modeli yalnız dört yan duvarı tanır: `ports.js` `SIDE_DEF`, `PORT_SIDES`. "Listede olmayan bir bileşene
  açıklık" menüsü de yalnız −X, +X, −Y, +Y sunar (`design-ui.js` `renderPorts`). Kapağa konnektör açıklığı açmanın
  yolu yoktur; oysa `panel.js` kapağa ışık borusu ve panel parçası koyar, `cad-worker.js` kapak ve tabanda panel
  deliği keser.
- Takma yönü kavramı yoktur. Duvarı geçen ya da duvara `NEAR_GAP` (1 mm) + kavite payı içinde kalan her gövde adaydır.
  Parça adı (`isPortName`) yalnız varsayılan açık/kapalıyı belirler, açıklığın hangi yüzde olacağını değil.
- UNO'nun pin soketleri hiç algılanmaz: ön yüzleri kart kenarından 1,27 mm içeride. Pi 4'ün `FFC_CSI_Camera`
  konnektörü duvara tam 1,0 mm uzakta olduğu için yan duvar satırı olarak listelenir (varsayılan kapalı). Kullanıcının
  gördüğü pencereler bu satır işaretlenerek ya da "Açıklık ekle" ile açılmış olmalı; araç ikisinde de yalnız yan duvar
  sundu.
- Aynı kusurun iki yüzü daha var:
  - Adında button/switch/tact geçen, duvara yakın bir düğme üstten basılsa da kendiliğinden yan pencere alır.
  - İçeride fişli kalacak üstten takılan konnektörün fişine yer ayrılmaz. UNO'da soket üstü ile kapak iç yüzü arası
    yaklaşık 3,4 mm'dir; jumper fişi bunun birkaç katı uzundur.
- Kullanıcı kartlarında parça adı çoğu zaman J1, CN2 ya da üretici kodudur. Yerel bir şirket kartında yön söyleyen tek
  ad, bir JST konnektörünün KiCad `_Horizontal` ekidir. Yalnız ada dayanan bir çözüm kapsayıcı olmaz; geometri gerekir.

## 2. Hedefler

1. Her konnektör, kart yuvası ve düğme bir **takma yönü** (düğmede basma yönü) alır: yan (dört duvardan biri), üst,
   alt ya da belirsiz. Yönün kaynağı ve güveni de tutulur.
2. Erişim açıklığı takma yönündeki yüzde açılır: yan duvar, kapak ya da taban. Üstten takılan parçaya yan duvarda
   erişim açıklığı varsayılan olarak hiç açılmaz.
3. Kapak (ve taban) açıklığı fiş ölçüsüne göre boyutlanır, kapak özellikleriyle çakışmaz, üç süreçte de üretilebilir.
4. İçeride fişli kalacak üstten takılan konnektörde fiş ve kablo payı kapağın altına sığar.
5. Yeni kurallar katalogdadır, kaynaklıdır ve sınanmıştır.
6. Dokuz örnek kart ve yerel gerçek kartlarda doğrulanır; yön tahmini adlar gizlenerek de ölçülür.
7. Kullanıcı bulunan yönü ve açıklığın yüzünü tek seçimle düzeltebilir.

## 3. Kapsam dışı

- Kapaktan basma pimi (YAPP `pushButtons` gibi ayrı basılan düğme): takip işi.
- IR alıcı ve LED için optik pencere (ışık borusu zaten var).
- Kalkan/HAT yığını (kartın üstüne takılan ikinci kart) yüksekliği.
- IP'de kapağa contalı servis kapağı ve üstten takılan konnektörün kalıcı kablosu için rakor: takip işi.
- Üstten takılan konnektörün kablosunu yan duvardan çıkaran yarığın kendiliğinden açılması. Kullanıcı "Açıklık ekle"
  ile duvar seçebilir (bkz. PORT-MATE-DIR).
- IEC 62368-1 üst açıklık sınırları (tehlikeli gerilim, yangın muhafazası): kaynaklara not düşülür, denetlenmez. Kartın
  gerilim sınıfını bilmiyoruz; örnek kartların hepsi düşük gerilimlidir.

## 4. Olmaması gerekenler

- Üstten takılan konnektöre varsayılan yan açıklık.
- Emin görünen yanlış yön: geometri ya da biçimden gelen tahmin kesin gibi gösterilmez.
- Yandan takılan konnektörlerin bugünkü açıklıklarında belgelenmemiş değişiklik.
- IP modunda varsayılan kapak açıklığı.
- Eşiklerin tek bir karta (örnek kart, UNO) göre ayarlanması.
- Jetson gibi kalabalık kartlarda port listesinin okunmaz hale gelmesi.

## 5. Kısıtlar

- Statik GitHub Pages uygulaması: tarayıcıda JS ve OCCT-WASM işçisi. Node ve Python yok.
- Yön bulma saf JS'dir ve three.js kullanmaz (`ports.js` gibi). Analiz başına bir kez çalışır, sonuç parça başına
  saklanır; tasarım her güncellendiğinde yeniden hesaplanmaz (karar).
- Testler: `test/*.html` sayfaları (`tools/testpage.ps1`), `tools/selftest.ps1`, `tools/corpus.ps1`.
- Kurallar kaynağa dayanır; varsayımlar (V) ile işaretlenir.
- Örnek kartların ağız, delik ve pinlerini V2.15'te biz çizdik (tipik çizimlerden, V). Geometrik yön bulma onlarda
  kısmen kendi varsayımımızı ölçer; asıl sınav gerçek modellerdir. Yerel gerçek kartlar (`yerel-testler/`) git'e
  girmez, belgelere adları ve içerikleri yazılmaz.
- Sürüm V2.18 (0.39.0).

## 6. Yaklaşımlar

1. **A — Takma yönü modeli ve kapak açıklığı (seçildi).** Yön sırasıyla kullanıcıdan, addan, geometriden, aile
   tablosundan ve biçimden gelir. Açıklık yönündeki yüze açılır; kapak ve taban açıklığı eklenir. En büyük iş budur:
   port algılama, tasarım, CAD, arayüz, katalog ve testler değişir. Geometrik tahmin yanılabilir; güven etiketi ve tek
   seçimle düzeltme bunu sınırlar.
2. **B — Aynı model, geometrisiz.** Yön yalnız ad, aile tablosu ve kutu oranından gelir. Kod daha az, davranış
   öngörülebilir. Ama J1, CN2 gibi adlı kartlarda konnektörlerin çoğu "belirsiz" kalır ve kullanıcıya sorulur;
   "kapsayıcı" isteğini yarım karşılar.
3. **C — Yalnız uyarı.** Üstten takılana yan açıklık açılınca uyarı verir, kapak açıklığı eklemez. En ucuzu; ama
   üstten girecek kablo için doğru açıklığı açamaz. Reddedildi.

## 7. Literatür ve açık kaynak tasarımlar

| Tasarım | Artı | Eksi |
|---|---|---|
| YAPP_Box [YAPP] | Altı yüzün hepsine kesik (kapak, taban, dört yan), kart koordinatında; kapaktan basılan düğme (`buttonSlack` 0,25, `buttonWall` 2,0, plaka 2,5) ve ışık borusu | Her şey elle girilir; takma yönü, fiş ölçüsü ve denetim yok |
| Ultimate Box Maker ve Advanced sürümü [UBM] | Ön ve arka panel ayrı basılır, düzeltmesi ucuz; kart ölçüsünden boyutlanır | Kesik yalnız ön/arka panelde ve tabanda; kapak ve yanlar yok; elle |
| Resmî Raspberry Pi 4 kutusu [RPI4-CASE] | Basit; yan portların kesikleri doğru | GPIO ve kameraya yalnız kapak çıkınca erişilir; kamera yarığı yok |
| Pibow Coupé 4 [PIBOW] | GPIO, kamera ve ekran hep erişilebilir | Üstü açık katmanlı kutu, koruma az |
| Printables Pi 4 kutuları [PRN-PI] | Kamera ve ekran şeridi için kapakta ya da arka kenarda yarık, GPIO açıklığı | Yarık o karta özel ve elle çizilmiş |
| UNO kutuları [UNO-CASES] | Kapakta başlık sıraları boyunca jumper açıklığı; açıklıksız kutularda yorumcular pin erişimi istiyor | Açıklıklar karta özel ve elle |

Ortak ders: üstten takılan konnektöre (pin başlığı, dik FFC) iyi tasarımlar ya kapaktan açıklık açar ya da onu kapalı
bırakıp "kapak çıkınca erişilir" der. Hiçbiri yan duvardan açmaz; yan açıklık yalnız yandan takılanlar içindir. Bu
kararı kendiliğinden veren bir araç bulunamadı; hepsinde karar elle verilmiş.

## 8. Tasarım

### 8.1 Model

Parça başına `mate` kaydı:

- `dir`: `'+X' | '-X' | '+Y' | '-Y' | '+Z' | '-Z' | null`. Fişin geldiği yön, yani takma yüzünün dış normali. Kartın
  üst yüzündeki parçada `+Z` kapağa, alt yüzündekinde `-Z` tabana bakar.
- `role`: `connector | card | button | internal`. Kart yuvası (microSD, SIM) fiş gibi davranır. `internal` (kart-kart,
  mezzanine, SO-DIMM) için erişim açıklığı varsayılan olarak hiç açılmaz.
- `source`: `user | name | geom | family | shape | null`.
- `conf`: `high | mid | low`. Arayüzde `low` "tahmin", `dir: null` "belirsiz" diye gösterilir.
- `why`: kısa Türkçe gerekçe, ör. "ad: _Vertical", "üst yüzde derin oyuklar".
- `alt` (karar): ikinci erişim yönü, yalnız bilgi. Örnek: klemensin vidası `+Z`, kablo girişi yan.

Yön aranan parçalar:

- Adı konnektör, iç ara bağlantı, kart yuvası ya da düğme sınıfında olan parçalar (`ports.js` ve `ipport.js`
  sınıfları).
- Adı bir referans tanımlayıcısı olan parçalar. IEEE 315 / ASME Y14.44 sınıf harfleri [RefDes]: J (sabit yarı), P
  (hareketli yarı), X (soket), S (anahtar ve düğme). Yaygın kullanım (V): CN, CON (konnektör), SW, BTN (düğme).
- Duvarı geçen ya da duvara yakın her parça (bugünkü adaylar).
- Kullanıcının "Açıklık ekle" ile seçtiği parça.

Diğer parçalarda (kondansatör, çip) yön aranmaz.

### 8.2 Yönün kaynağı (öncelik sırası)

1. **Kullanıcı.** Satırdan seçilen yön; projeyle saklanır.
2. **Ad.**
   - KLC F3.6 yön alanı [KLC-F3.6]. `_Vertical`: karta dik takılır; üst yüzde `+Z`, alt yüzde `-Z`. `_Horizontal`:
     yandan takılır. Hangi duvar olduğunu geometri, yoksa taşma, yoksa en yakın kart kenarı söyler.
   - Açılı ifadeler yan demektir: `Right Angle`, ayrı sözcük olarak `RA` ve `R/A`, `Angled`, `Side Entry`,
     `Edge Mount`.
   - Dik ifadeler: `Top Entry`, `Vertical`, `Upright`. `Straight` yalnız pin başlığı, soket ve RF'de dik sayılır (V).
   - Montaj yüzü yön değildir: `TopMnt` / `Top Mount` dikkate alınmaz.
   - JST: `B<n>B-` ve `BM<nn>B-` üstten, `S<n>B-` ve `SM<nn>B-` yandan girer [JST-XH]. XH dışındaki serilerin aynı
     kuralı izlediği varsayımdır (V).
   - Ad yön söylemiyorsa yalnız rolü ve aileyi verir.
3. **Geometri** (8.3).
4. **Aile tablosu** (yeni `web/rules/mating.json`, satır başına kaynak ve `v` işareti):
   - Yan: USB (A, B, C, mikro, mini), HDMI, mikro-HDMI, RJ45, DC jak, ses, microSD, SIM, D-sub, klemens (kablo girişi
     yan, vida `alt: +Z`).
   - Dik: pin başlığı, pin soketi, kutulu başlık (IDC), dokunsal düğme.
   - Belirsiz (iki tür de yaygın): FFC/FPC, RF (kenar ya da dik SMA), adı yön söylemeyen tel-kart konnektörü.
   - İç: kart-kart, mezzanine, SO-DIMM.
5. **Biçim.**
   - Kart kenarından taşan parça taşan kenara bakar (orta güven).
   - Taşma yoksa, h parçanın karttan yüksekliği, d en yakın kart kenarına dik derinliği olsun. h ≥ 1,5·d ise dik,
     d ≥ 1,5·h ise o kenar (düşük güven, V). Arası belirsizdir.

Birleştirme (karar):

- İlk kesin kaynak kazanır: kullanıcı > ad > geometri (yüksek ya da orta güven) > aile > biçim.
- Ad ile yüksek güvenli geometri çelişirse ad kazanır ve PORT-MATE-GUESS "çelişki" notu çıkar; ad yanlış olabilir.
- Aile "yan" diyor ama duvarı söylemiyorsa duvarı geometri, taşma ya da en yakın kart kenarı seçer.
- Geometri "iki yön" diyorsa (ör. klemens: yanda kablo ağzı, üstte vida) ve ad ya da aile karar vermiyorsa yön
  belirsizdir; kullanıcıya sorulur.

### 8.3 Geometriyle yön bulma

Erişilebilirlik analizi fikrine dayanır [SPYRIDI90]: bir yüze hangi yönlerden ulaşılabildiği. Fiş, konnektörün ağzına
(oyuk, delik, yarık) ya da pin alanına takma yönünden ulaşır.

- Parçanın kart yüzündeki gövdeleri alınır; kartın öbür yüzüne inen uçlar sayılmaz. Bunların sınır kutusu çizilir.
- Montaj yüzü dışındaki beş yüzün her birinden kutunun içine dik bakılır. Her yüz için bir **derinlik haritası**
  çıkar: ızgara hücresi başına ilk çarpılan üçgenin yüzden uzaklığı ya da "boş" (ışın kutuyu çarpmadan geçti).
- Hücreler üç sınıfa ayrılır:
  - **yüz:** çok sığ çarpma;
  - **oyuk:** içeride bir şeye çarpma (ağız dibi, pin arası taban, yarık dibi);
  - **boş:** hiçbir şeye çarpmadan geçiş (pin sırasının yanından bakış).
- Yüz puanı oyuk payından ve derinliğinden çıkar. Kapalı ağız (çevresi yüz olan oyuk) ile pin alanı (sık, ince
  çıkıntılar arası oyuk) takma izi sayılır. Tek yanda yükselen bir çubuğun yanında kalan basamak takma izi sayılmaz.
- En yüksek puanlı yüz takma yüzüdür. İkinci yüze göre fark güveni verir; fark küçükse sonuç "iki yön"dür.
- Izgara çözünürlüğü, eşikler ve puan biçimi uygulayıcıya bırakılır (V). Koşullar:
  - Eşikler dokuz örnek kartta ve yerel kartlarda **birlikte** seçilir; tek karta ayar yapılmaz.
  - Kabul ölçütü: yüksek ya da orta güvenle verilen hiçbir yön yanlış olmamalıdır ("emin yanlış yok"). Düşük güvenli
    ve belirsiz sonuçlar sayılıp raporlanır.
  - Bu ölçüt sağlanamazsa geometri yalnız düşük güvenle (tahmin) kullanılır; ad ve aile önceliği değişmez.
  - Ek süre en kalabalık örnek kartta (Jetson) 300 ms'yi geçmemeli (V).
- Kod: saf fonksiyonlar, yeni `web/js/mating.js` (karar). Doğrulama için "ad gizli" çalışma kipi olur: ad ve aile
  kaynakları kapatılır, yalnız geometri ve biçim kalır.

Örnek kartlardaki beklenen davranış (V2.15 biçimlerinden):

- Dişi sokette üst yüzdeki 1,0 mm kare delikler üst yönü verir.
- Erkek başlıkta üstten bakışta pinler arası taban oyuk görünür; yandan bakışta pin sırasının yanı boştur. Sonuç dik.
- USB, HDMI, RJ45, DC ve ses jakında ön yüzdeki ağız o yanı verir.
- Dik FPC'de üstteki kablo yarığı üst yönü verir.

### 8.4 Açıklığın yeri

| Takma yönü | Varsayılan | Kullanıcı seçenekleri |
|---|---|---|
| Yan, duvar W | Bugünkü kural, ama yalnız W duvarında: duvarı geçen açık; duvara dayalı ve konnektör adlı açık | Pencere / Çentik / İçeri al (bugünkü) |
| Yan, ama yakın olduğu duvar W' ≠ W | W' duvarında erişim açıklığı yok. Parça W' duvarını geçiyorsa geçiş kesimi bugünkü gibi kalır | "Açıklık ekle" ile W' (PORT-MATE-DIR uyarısıyla) |
| Üst (`+Z`) | Kapak listesinde, kapalı | Kapalı / İçeride fişli / Kapaktan aç |
| Alt (`-Z`) | Taban listesinde, kapalı | Kapalı / Tabandan aç |
| Belirsiz | Bugünkü davranış (duvara yakınsa duvar satırı; varsayılan ada göre) | Yönü seç |

- **Varsayılan kapalı:** üstten takılanlar resmî Pi kutusundaki gibi kapalı başlar. Sohbette A'nın parçası olarak
  önerildi, itiraz gelmedi.
- **Kapak ve taban listesine girenler (karar):** rolü olan parçalar ve takma izi geometriyle bulunan parçalar. Rolü
  olmayıp yalnız biçimden "dik" çıkan parça (ör. duvara yakın bir soğutucu) listelenmez; yine de "Açıklık ekle" ile
  seçilebilir.
- Üstten takılan parça duvarı da geçiyorsa duvardaki geçiş kesimi ayrıca kalır: parça fiziksel olarak duvara girer.
- Rolü `internal` olan parçaya erişim açıklığı varsayılan olarak açılmaz (bugünkü gibi).
- Kartın üst yüzündeki parça `-Z`, alt yüzündeki parça `+Z` olamaz: o yön montaj yüzüdür.

### 8.5 Kapak ve taban açıklığının geometrisi

- **Ölçü:** parçanın kart yüzündeki gövdelerinin XY kutusu ile fiş ölçüsünden (8.12) büyük olanı, artı her yanda
  `cutout_clearance_xy`.
  - FFC/FPC (karar, doğrulamada eklendi): uzun kenarda gövde ile şerit eninin küçüğü, kısa kenarda gövde. Kilit kapak
    açıkken kapanır, kapaktan yalnız şerit geçer [PRN-PI]. Pi 4'te CSI konnektörü kart kenarına kadar uzanır; gövde
    kutusu kadar açıklık Micro HDMI dolgu diline 1 mm yaklaşıyor ve açılamıyordu (§13).
- **Köşe yarıçapı:** duvar açıklıklarıyla aynı `cutR`. CNC'de 1,3 × takım yarıçapı (CNC-03), diğer süreçlerde 0,5 mm.
- **Stil:**
  - Pencere: kapalı kontur, varsayılan.
  - Kenara açık: en yakın kapak kenarına uzanan yarık. İki ucu bağlı kalan şerit kablo için; kapak, kablo sökülmeden
    kalkar.
- **Birleşme (karar):** iki açıklık arasında `minBridge`'den (max(`min_wall`; 1,5 mm)) ince et kalırsa açıklıklar tek
  açıklıkta birleşir. Örnek: UNO'da D8–SCL ve D0–D7 soketleri arasında yaklaşık 1,5 mm var, açıklıklar birleşir.
- **Kenar eti (karar):** açıklık ile kapak dış kenarı arasında `minBridge`'den ince et kalırsa açıklık kenara açık olur
  (duvardaki PORT-AUTO-NOTCH gibi).
- **Kesim:** kapak plakası boydan boya kesilir; o bölgede kapaktan inen özellikler 8.6'ya göre kesilir ya da kaçar.
- **Taban:** aynı kurallar taban plakası için geçerlidir. Açıklık destekten (standoff), taban montaj deliğinden, DIN
  klipsinden ve ayaktan kaçar.

### 8.6 Kapak özellikleriyle çakışma

- **Kapak dili (lip bar):** açıklığın kestiği aralıkta bölünür. Kalan parça 3 mm'den (V) kısaysa kaldırılır; bugünkü
  "yüksek bileşen altında kısaltma" yolu kullanılır. Dil çubukları zaten port açıklıklarından sonra planlanır.
- **Kaçabilen özellikler:** geçmeli kapak kolu (`snap.js`), kenar baskısı (`edgehold.js`), kapak boruları ve kapaktaki
  panel parçaları (`panel.js`). Açıklık bunların engel listesine girer, onlar açıklıktan kaçar.
- **Kaçamayan özellikler:** köşe vidası deliği, yastığı, boss ve çentik dolgu dili. Çakışırsa PORT-LID-WEB hatası
  verilir ve açıklık açılmaz; kullanıcı açıklığı küçültür ya da kenara açık yapar.

### 8.7 İçeride fişli: üst fiş bölgesi

- "İçeride fişli" (IP'de "Servis (kapak açılarak)") seçilen üstten takılan portta kavite üstü şu değere yükselir:
  max(bugünkü, parça üstü + fiş boyu + kablo payı).
  - Fiş boyu `plugs.json`'dan gelir (8.12).
  - Kablo payı: telde 5 mm (V), şerit kabloda bükme yarıçapı (10 × kalınlık, [FLIR-BEND]).
- Kavite kendiliğinden yükselir ve PORT-LID-ZONE bilgisi verilir. Bu, V2.11 IP fiş bölgesinin üstteki karşılığıdır;
  orada da kavite kendiliğinden büyür.

### 8.8 Düğmeler

- Basma yönü aynı modelle bulunur. Üstten basılan düğmeye varsayılan yan pencere açılmaz; bugünkü hata böylece kalkar.
  Yandan basılan düğme bugünkü gibi duvar satırıdır.
- "Kapaktan aç" düğmenin üstü artı pay kadar delik açar.
- Düğme üstü kapak dış yüzünden 1 mm'den (V) derindeyse PORT-LID-PRESS bilgisi çıkar: parmakla basılamaz. İnce bir
  çubukla basılır (sıfırlama deliği gibi) ya da kapaktan basma pimi gerekir (takip işi).

### 8.9 IP

- Kapakta ya da tabanda açık delik IP ile bağdaşmaz: IPX1 düşey damladır ve doğrudan kartın üstüne düşer; IP5X/6X toz
  korumasını da bozar [IEC60529].
- Üstten takılan port kullanımları:
  - Kullanılmıyor (varsayılan);
  - Servis (kapak açılarak; 8.7 üst fiş bölgesi);
  - Açık (IP yok). IP-PORT-SEAL hatası verir; metne düşey damla notu eklenir.
- Kalıcı kablo ve dışarıdan servis kapağı bu sürümde yok (takip).
- Kullanıcı değiştirmedikçe IP çıktısının geometrisi değişmez: üstten takılanlar varsayılan "Kullanılmıyor"dur.

### 8.10 Süreçler

- **FDM:** kapaktaki dik delik desteksiz basılır. Et `minBridge`.
- **CNC:** köşe yarıçapı ≥ 1,3 × takım yarıçapı (CNC-03); açıklık kapak plakasından boydan boya işlenir.
- **Enjeksiyon:** açıklık kalıp açılma yönündedir, yan maça gerekmez (INJ-SIDE-ACTION'a girmez). Delik duvarının çıkma
  açısı diğer kapak deliklerinin yolunu izler (karar). İnce et var olan et kalınlığı kurallarıyla (K1) denetlenir.

### 8.11 Arayüz

- **Port listesi:** iki öbek var: "Yan duvarlar" (bugünkü satırlar) ve "Kapak" (gerekirse "Taban").
  - Kapak öbeği kapalı başlar ve başlığında sayısını gösterir (Jetson gibi kalabalık kartlar için) (karar). İçinde açık
    ya da içeride fişli satır varsa açık başlar.
  - Her satırda yön etiketi: ör. "−X · ad", "üst · geometri", "üst · tahmin", "belirsiz". Etiket ekran okuyucuya metin
    olarak okunur.
- **Ayarla bölümü:** "Takma yönü" seçimi var: Bulunan (otomatik) / Üst / Alt / −X / +X / −Y / +Y. Seçim parçayı ilgili
  öbeğe taşır.
- **Kapak satırları:**
  - IP'siz: Kapalı / İçeride fişli / Kapaktan aç. Açıkken stil Pencere / Kenara açık; ölçü düzeltmesi bugünkü alanlarla
    yapılır (ek pay, fiş ölçüsü).
  - IP'de: 8.9'daki kullanım seçimi.
- **"Açıklık ekle":** "Yüz" seçimi var: Takma yönüne göre (varsayılan) / Kapak / −X / +X / −Y / +Y / Taban. Yön
  belirsizse "Takma yönüne göre" bugünkü gibi en yakın duvarı seçer. Aday listesine kart üstündeki her parça girer;
  bugün yalnız duvar yüksekliğindekiler girer.
- **Özet ve dışa aktarım:** özet satırında "Kapak açıklığı N".
- **Teknik resim:** kapak görünüşünde açıklıklar ölçüleriyle çizilir (karar).
- Erişilebilirlik desenleri (etiket, `aria-*`, odak dönüşü) bugünkü port listesindeki gibi korunur.

### 8.12 Kurallar (katalog)

| Kimlik | Düzey | Kural | Kaynak |
|---|---|---|---|
| PORT-MATE-DIR | warn | Erişim açıklığı takma yönündeki yüzde olmalı; üstten takılan konnektöre yan duvardaki açıklıktan fiş girmez. Açıklık kablo çıkışı içinse fiş ve kablo payı kapak altında yer bulmalı ("İçeride fişli"). Düzeltme: "Kapaktan aç" (duvar açıklığı kaldırılır, kapak açıklığı açılır) | [KLC-F3.6], [JST-XH], [IPEX-MATE], [RPI4-CASE], [PRN-PI] |
| PORT-MATE-GUESS | info | Yön adla değil geometri, aile ya da biçimle bulundu (tahmin) ya da ad ile geometri çelişiyor; satırdan doğrulanmalı | [SPYRIDI90]; eşikler (V) |
| PORT-LID-OPEN | info | Kapak/taban açıklıkları fiş ölçüsü ve boşlukla açıldı; birleşen ve kenara açılanlar listelenir | PORT-OPEN kaynakları, [POLOLU-HOUSING], [RPI-CAM-CABLE] |
| PORT-LID-REACH | warn | Fiş gövdesi kapak dış yüzünün üstüne en az kavrama payı kadar çıkmalı (10 mm, `grip_min`, V); çıkmazsa fiş parmakla çekilemez | `plugs.json` `grip_min` (V), [MIL1472] (ikincil) |
| PORT-LID-WEB | warn / error | Açıklık ile kapak kenarı ya da başka açıklık arasında en az `minBridge` et kalmalı. Kendiliğinden birleşme ve kenara açma bunu sağlar; kullanıcının seçtiği stil ince et bırakırsa uyarı. Kaçamayan özellikle (vida, yastık, boss, dolgu dili) çakışma hatadır | PORT-WEB kaynakları |
| PORT-LID-ZONE | info | İçeride fişli üst konnektör için kavite fiş ve kablo payı kadar yükseldi | [FLIR-BEND] (ikincil), [POLOLU-HOUSING], V |
| PORT-LID-PRESS | info | Kapak deliğinin altındaki düğme parmakla basılamayacak derinde | [YAPP] (tasarım örneği), V |

- IP-PORT-SEAL metnine kapak açıklığında düşey damla notu eklenir [IEC60529].
- Katalog testindeki beklenen sayılar yeni yedi kurala göre güncellenir.

### 8.13 Fiş ölçüsü tablosu (`plugs.json` sürüm 3)

Yeni satırlar. Aile, `connectorFamily` dış fiş ailesi vermediğinde rolden ve iç sınıftan bulunur (karar):

- `dupont`: 2,54 mm jumper gövdesi. Kesit n × 2,54 mm (satır sayısı × 2,54) [POLOLU-HOUSING]; boy ≈ 14 mm (V).
- `idc`: 2,54 mm şerit kablo IDC soketi. Kesit ve boy (V); bir üretici çiziminden doğrulanacak.
- `ffc`: FFC. En: Pi kamera kablosunda 16,0 mm [RPI-CAM-CABLE]; genelde adım × (n + 1) (V). Kalınlık 0,3 mm (V), bükme
  yarıçapı 10 × kalınlık [FLIR-BEND].
- `wtb`: adı yön söylemeyen tel-kart konnektörü (JST, Molex). Kesit + pad, boy (V).

Pin başlığı ve soket `dupont`, kutulu başlık `idc`, FFC/FPC `ffc` satırını kullanır.

### 8.14 Saklama ve eski projeler

- `portOverrides`: kapak ve taban portlarının anahtarı `partId|+Z` ve `partId|-Z` (yan duvarlarla aynı biçim).
- `mateOverrides`: `Map(partId → yön)`; projeyle saklanır ve paylaşılır.
- Eski projede yan duvarda açılmış üstten takılan port (ör. `CSI|-Y`, `enabled: true`) korunur. PORT-MATE-DIR uyarısı
  "Kapaktan aç" düzeltmesiyle çıkar.

## 9. Uygulayıcıya kalanlar

- Izgara çözünürlüğü, sınıf eşikleri ve puan biçimi (8.3); koşul: "emin yanlış yok" ve tüm kartlarda birlikte seçim.
- Veri yapısı. Öneri: kapak ve taban portları ayrı listede tutulur, böylece yan duvar portunu okuyan kod (kesimler,
  çentik dolgu dili, IP listeleri, panel, geçme kolu) değişmez. Arayüz iki listeyi birlikte gösterir.
- Anında DFM yeni kuralların düzeltmelerini kendiliğinden uygulamaz (karar). Bu düzeltmeler yalnız kullanıcı
  seçimleriyle ilgilidir.
- Arayüz metinlerinin son hali; `treat.js` ve `drawing.js` bağlantıları.

## 10. Doğrulama planı

1. **Birim testleri** (yeni test sayfası ya da `samples.html`):
   - yapay ağlarla yön bulma: ön yüzde ağız, üstte delikler, taban üstünde pinler, düz kutu, iki yönlü klemens;
   - ad kuralları: KLC ekleri, açılı ifadeler, JST B/S, montaj yüzü ifadeleri;
   - kapak açıklığı: ölçü, birleşme, kenara açık, çakışma;
   - IP kullanımları ve üst fiş bölgesi.
2. **Doğru yön tablosu** (`web/test/mating-truth.json`): dokuz örnek karttaki her konnektör ve düğmenin gerçek yönü,
   üretici çiziminden ya da KLC adından.
   - Ad gizli kipte kart başına sonuç tablosu: doğru / tahmin-doğru / belirsiz / yanlış.
   - Kabul: yüksek ya da orta güvenli yanlış yok.
3. **Varsayılan çıktı:** V2.17.1 (fa08654) ile karşılaştırılır.
   - Dokuz kart × FDM, CNC, enjeksiyon (IP'siz). Yan duvar açıklıkları aynı kalmalı; farklar yalnız şunlar olabilir ve
     tek tek listelenir:
     - duvara yakın üstten takılanların yan satırdan kapak listesine geçmesi;
     - üstten basılan düğmelerin varsayılan yan penceresinin kalkması;
     - yandan takılanın takma yönü dışındaki yakın duvarda açıklığın kalkması.
   - IP korpusu (`corpus.ps1`) yeniden üretilir; geometri aynı kalmalı.
4. **Kapak açıklığı kurulumu** (`selftest -Build 1`, "built"), üç süreçte (FDM, CNC, enjeksiyon):
   - UNO: beş üst konnektör açık;
   - Pi 4: GPIO, PoE, CSI, DSI;
   - Jetson: başlıklar;
   - Nucleo: morpho.
5. **Gerçek kartlar:** GrabCAD UNO ve yerel şirket kartı için yön tablosu. Belgeye ad ve içerik yazılmaz; yalnız sayılar.
6. **Önizleme ekran görüntüleri:** başlık açıklıklı UNO kapağı; CSI/DSI yarıklı ve GPIO açıklıklı Pi kapağı.
7. **Tüm testler geçer:** test sayfaları (catalog, samples, viewcube, brand; catalog sayısı güncellenir) ve selftest.

## 11. Belgeler ve sürüm

- V2.18 (0.39.0). `web/js/main.js` `APP_VERSION` ve `web/index.html` içindeki `css/style.css?v=` birlikte değişir
  (`test/brand.html` denetler).
- README: durum satırı, sürüm tablosu, dosya listesi (`mating.js`, `rules/mating.json`, yeni test dosyaları).
- `docs/KAYNAKLAR.md`: §12'deki yeni kaynaklar, "Kullanım / Durum" satırlarıyla.
- `docs/TASARIM-ALGORITMASI.md`: "Takma yönü ve kapak açıklığı" bölümü.
- `docs/KORPUS.md`: değiştiyse yeniden üretilir.
- Bu belgeye "Doğrulama" bölümü eklenir.

## 12. Kaynaklar

Durum: okundu = sayfa açılıp okundu; arama özeti = sayfa açılamadı (bot denetimi ya da izin), bilgi arama sonucundan;
ikincil = birincil kaynağı aktaran başka kaynak.

- **[KLC-F3.6]** KiCad Library Convention, F3.6 konnektör ayak izi adlandırması, yön alanı (Horizontal/Vertical).
  <https://klc.kicad.org/footprint/f3/f3.6.html>. Arama özeti.
- **[JST-XH]** JST XH serisi veri sayfası (kopya) <https://pcb.mit.edu/labs/lab_01_KiCAD/eXH.pdf> ve Future
  Electronics S2B-XH-A satırı ("Side Entry")
  <https://www.futureelectronics.com/p/interconnect--connectors-pcb--header-plug-board-mount/s2b-xh-a-lf-sn-jst-2832053>.
  Arama özeti ve dağıtıcı.
- **[IPEX-MATE]** I-PEX, *Mating Direction of Connectors*.
  <https://i-pex.com/library/article/mating-direction-of-connectors>. Arama özeti.
- **[RefDes]** *Reference designator* (IEEE 315-1975, ASME Y14.44-2008 sınıf harfleri).
  <https://en.wikipedia.org/wiki/Reference_designator>. İkincil.
- **[YAPP]** mrWheel, YAPP_Box <https://github.com/mrWheel/YAPP_Box>; belgeler
  <https://mrwheel-docs.gitbook.io/yappgenerator_en/>. Okundu.
- **[UBM]** Ultimate Box Maker <https://github.com/jbebel/Ultimate-Box-Maker>; Advanced Ultimate Box Maker
  <https://github.com/M-oster/Advanced-Ultimate-Box-Maker>. Okundu.
- **[RPI4-CASE]** Raspberry Pi 4 resmî kutusu (Pimoroni satış sayfası).
  <https://shop.pimoroni.com/products/raspberry-pi-4-official-case>. Okundu.
- **[PIBOW]** Pimoroni Pibow Coupé 4. <https://shop.pimoroni.com/products/pibow-coupe-4>. Okundu.
- **[PRN-PI]** Printables Pi 4 kutuları: 95600
  <https://printables.com/model/95600-raspberry-pi4-case-with-camera-ribbon-slot-and-arm>, 161101
  <https://printables.com/model/161101-raspberry-pi-4-case-remix>, 60956
  <https://printables.com/model/60956-argon-neo-top-with-raspberry-pi-camera-ribbon-cabl>. Arama özeti.
- **[UNO-CASES]** MakerWorld 2310203 <https://makerworld.com/models/2310203>; KKSB UNO R4
  <https://thepihut.com/products/kksb-arduino-uno-r4-case>; Printables 238672 yorumları
  <https://printables.com/model/238672-arduino-case/comments>. Arama özeti ve okundu.
- **[POLOLU-HOUSING]** Pololu, 0,1" (2,54 mm) kıvırma konnektör gövdesi. <https://pololu.com/product/1901>. Okundu.
- **[RPI-CAM-CABLE]** Raspberry Pi, RP-008146-DS-1 standart kamera kablosu çizimi.
  <https://pip-assets.raspberrypi.com/categories/652-raspberry-pi-camera-module-2/documents/RP-008146-DS-1-standard-camera-cable-200mm-reference-drawing.pdf>.
  Arama özeti.
- **[FLIR-BEND]** Teledyne FLIR, *What is the bend radius of my flex cable*.
  <https://flir.com/support-center/iis/machine-vision/knowledge-base/what-is-the-bend-radius-of-my-flex-cable>. İkincil.
- **[MIL1472]** MIL-STD-1472 konnektör aralığı (çıplak parmak 25 mm, eldivenli 32 mm), eng-tips alıntısı.
  <https://www.eng-tips.com/threads/circular-connector-spacing.466588>. İkincil; revizyon belirsiz.
- **[IEC60529]** Var olan kaynak (KAYNAKLAR.md).
- **[UL-62368]** UL, *Treatment of enclosure openings* (IEC 62368-1 üst açıklık sınırları; kapsam dışı notu).
  <https://japan.ul.com/wp-content/uploads/sites/27/2014/06/1_techbrief_treatment_of_enclosure_openings.pdf>.
- **[SPYRIDI90]** A. J. Spyridi, A. A. G. Requicha, *Accessibility analysis for the automatic inspection of
  mechanical parts by coordinate measuring machines*, IEEE ICRA 1990, s. 1284–1289. Kavram kaynağı.

## 13. Doğrulama (V2.18)

Koşular 2026-12-08'de, `fa08654` (V2.17.1) tabanına karşı yapıldı.

### 13.1 Son eşikler

Geometri eşikleri `web/js/mating.js` `GEOM` sabitlerindedir. Hepsi varsayımdır (V); dokuz örnek kartta ve iki yerel
kartta birlikte seçildi.

| Eşik | Değer |
|---|---|
| Hücre | en kısa yüz kenarı / 24; 0,08–0,3 mm; yüz başına en çok 40 000 hücre |
| Derinlik düzeyi aralığı | 0,25 mm; yüz başına en çok 12 eşik |
| En küçük cep ya da ada | 0,15 mm²; çevresinden en az 0,3 mm derinlik farkı |
| Kanıt yok | en iyi yüz puanı 0,5 mm²'den küçük |
| İki yön | ikinci yüz ≥ 0,5 × en iyi |
| Güven | en iyi / ikinci ≥ 4 yüksek, ≥ 2 orta; puanda cep payı 0,5'ten azsa en çok düşük |

### 13.2 Doğru yön tablosu

`web/test/mating.html` (141 sınama, 0 kalan) `web/test/mating-truth.json` ile sayar. Hücreler: doğru (yüksek ya da
orta güvenle doğru) / tahmin-doğru (düşük güvenle doğru) / belirsiz / yanlış (yüksek ya da orta güvenle yanlış).
Tahmin-yanlış her satırda 0'dır.

| Kart | Konnektör ve düğme | Tam kip | Ad gizli kip | Arayüz olmayan (yön verilen) |
|---|---|---|---|---|
| Örnek kart | 4 | 4 / 0 / 0 / 0 | 2 / 1 / 1 / 0 | 1 (1) |
| Arduino UNO R3 | 8 | 8 / 0 / 0 / 0 | 6 / 2 / 0 / 0 | 0 |
| Raspberry Pi 4 B | 11 | 11 / 0 / 0 / 0 | 9 / 2 / 0 / 0 | 0 |
| ESP32-DevKitC | 5 | 5 / 0 / 0 / 0 | 1 / 4 / 0 / 0 | 2 (2) |
| Nucleo-64 | 9 | 9 / 0 / 0 / 0 | 5 / 4 / 0 / 0 | 0 |
| Pico W | 2 | 2 / 0 / 0 / 0 | 1 / 1 / 0 / 0 | 0 |
| BeagleBone Black | 12 | 10 / 2 / 0 / 0 | 8 / 4 / 0 / 0 | 0 |
| Olimex ESP32-EVB | 8 | 8 / 0 / 0 / 0 | 5 / 0 / 3 / 0 | 2 (1) |
| Jetson Nano | 15 | 14 / 1 / 0 / 0 | 10 / 5 / 0 / 0 | 1 (1) |
| **Toplam** | **74** | **71 / 3 / 0 / 0** | **47 / 23 / 4 / 0** | **6 (5)** |

- Kabul ölçütü (emin yanlış yok) iki kipte de sağlandı.
- Yön verilen beş arayüz olmayan parça:
  - örnek kart LED_0603, ESP32-DevKitC modülü ve Olimex U3: geometriden +Z, düşük güven;
  - Jetson modülü ve soğutucusu: biçimden +Y, düşük güven;
  - ESP32-DevKitC PCB anteni: kart kenarından taşar; biçimden +X, orta güven.

  Hepsi kapalı aday satırıdır; çıktı V2.17.1 ile aynıdır (13.4).
- Gerçek kartlar (`?local=1`, yalnız yerelde; ad ve içerik yazılmaz):
  - GrabCAD UNO: tam kipte doğru 9; ad gizli kipte doğru 6, tahmin-doğru 3.
  - Yerel şirket kartı: iki kipte de doğru 2.
  - İkisinde de yanlış ve tahmin-yanlış 0. Şirket kartında arayüz olmayan bir parçaya düşük güvenli yön verildi.

### 13.3 Süre

Yön bulma (`classifyBoard`, görünmez Edge): Jetson Nano 18 ms (sınır 300 ms), GrabCAD UNO 15 ms, yerel şirket kartı
11 ms.

### 13.4 Varsayılan çıktıdaki farklar

9 kart × FDM, CNC, enjeksiyon, IP'siz, `fa08654` ile karşılaştırıldı. 25 fark var, hepsi birinci izinli sınıftan:
yakındaki, yüzden takılan parça yan satırdan kapak ya da taban listesine geçti; yeni çıktıda aynı parça kapalıdır.
Açık açıklık, kavite, yükseklik, kapak dili ve dolgu dili farkı yok.

| Kart | Parça | Eski yan satır | Süreç | Fark |
|---|---|---|---|---|
| BeagleBone Black | P8, P9 | +Y, −Y | CNC | 2 |
| ESP32-DevKitC | J2, J3 (1×19, alttan takılan) | −X, −Y, +Y | üçü | 12 |
| Jetson Nano | J40 | −X | CNC, enjeksiyon | 2 |
| Raspberry Pi 4 B | FFC_CSI_Camera | −Y | üçü | 3 |
| Olimex ESP32-EVB | U3 (ESP32 modülü, rolsüz) | +Y | üçü | 3 |
| Örnek kart | LED_0603 (rolsüz) | −Y | üçü | 3 |

- İkinci ve üçüncü sınıf örnek kartlarda çıkmadı; birim testleriyle sınanır. Bu sınıflar: üstten basılan düğmenin yan
  penceresinin kalkması, yandan takılanın öbür yakın duvarındaki açıklığın kalkması.
- IP korpusu (`tools/corpus.ps1`, 153 hücre) aynı kaldı: 138/144 hatasız. `docs/KORPUS.md`'de yalnız tarih değişti.

### 13.5 Kapak açıklığı kurulumları

`selftest -Build 1` ile koşuldu; açıklıklar `access: open`.

| Kart | Açık | FDM PETG | CNC Al 6061 | Enjeksiyon ABS |
|---|---|---|---|---|
| Arduino UNO R3 | 5 (dört soket, ICSP) | built, 4 kesim | built | built |
| Raspberry Pi 4 B | 4 (GPIO, PoE, CSI, DSI) | built, 3 kesim | built (PC kapak) | built |
| Jetson Nano | 5 (J41, J44, J40, J15, J48) | built, 5 kesim | built (Ø4 freze) | built |
| Nucleo-64 | 2 (CN7, CN10) | built, 2 kesim | built | built |

- **Birleşmeler:**
  - UNO'da D8–SCL ile D0–D7 soketleri arasında 1,5 mm'den az et kalır; açıklıkları birleşir (48 × 3,3 mm).
  - Pi'de GPIO ve PoE birleşir (57,74 × 12,02 mm).
- **CNC'deki eski hatalar:** iki hata V2.17.1'de de açıklıksız tasarımda vardır:
  - Pi CNC'de RF-METAL-BODY: Al gövde WiFi antenini perdeler.
  - Jetson CNC'de CNC-POCKET-DEPTH: 32,7 mm cep, Ø3 frezeyle 10,9×D.

  İki hücre bulgunun kendi düzeltmesiyle kuruldu (PC kapak, Ø4 freze). Jetson'da dar kapak açıklıkları Ø4 freze için
  CNC-CUTOUT-TOOL uyarısı verir (J44 2,84 × 15,54 mm, J48 5,38 × 2,84 mm); bu beklenen bir sonuçtur.
- **Pi CSI, ilk koşu:** açıklık üç süreçte de açılmadı.
  - Gövde kutusu kadar açıklık (4,3 × 22,8 mm) kart kenarına kadar uzanıyor, Micro_HDMI_1 dolgu diline 1 mm
    yaklaşıyordu (PORT-LID-WEB hata).
  - Hata küçültmeyi öneriyordu ama küçültme yolu yoktu: kullanıcı payı yalnız büyütür. Kullanıcı Pi'de kamera yarığı
    açamazdı.
  - Karar: FFC açıklığı şerit yarığıdır (8.5).
  - Kararın ardından CSI yarığı 4,30 × 16,80 mm oldu ve dolgu dilinden 3 mm uzakta kaldı. DSI yarığı 3,80 × 16,80 mm.

### 13.6 Ekran görüntüleri

Görüntüler önizlemede, FDM PETG ile alındı.

- **UNO kapağı:**
  - arkada D8–SCL ve D0–D7 için birleşik uzun yarık;
  - önde güç ve analog soket yarıkları;
  - sağda ICSP penceresi.

  Teknik resimde kapak paftasında AÇIKLIK TABLOSU (KAPAK) yer alır:

  | No | Boyut | Tip |
  |---|---|---|
  | A1 | 48 × 3,3 | Pencere R0,5 |
  | A2 | 21,1 × 3,3 | Pencere R0,5 |
  | A3 | 16 × 3,3 | Pencere R0,5 |
  | A4 | 5,9 × 8,4 | Pencere R0,5 |
- **Pi 4 kapağı:**
  - arka kenar boyunca GPIO ve PoE birleşik açıklığı;
  - HDMI tarafında kamera (CSI) yarığı;
  - sol uçta ekran (DSI) yarığı;
  - ön duvarda Micro HDMI çentiklerinin dolgu dilleri yerinde.

  Katı model 1,0 s'de kuruldu.

### 13.7 Testler

Bütün test sayfaları 0 kalanla geçer:

| Sayfa | Sınama |
|---|---|
| catalog | 740 |
| mating | 141 |
| samples | 63 |
| viewcube | 43 |
| brand | 17 |
