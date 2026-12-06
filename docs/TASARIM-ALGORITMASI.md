# Ikra Tasarım Algoritması

Muhafaza mühendisleri için tasarım ve inceleme el kitabı. Kapsam: alt gövde, kapak ve ayrı DIN ray klipsi; FDM, CNC ve enjeksiyon. İlgili kod: `web/js/design.js` (tasarım ve kontroller), `web/js/dfm/catalog.js` (kural kataloğu), `web/js/dfm/review.js` (inceleme), `web/js/dfm/loop.js` (düzeltme döngüsü), `web/js/dfm/instant.js` (anında tasarım), `web/js/treat.js` (kenar işlemi politikası), `web/js/cad-worker.js` (katı model), `web/js/design-ui.js` (arayüz), `web/js/explode.js` ve `web/js/surface.js` (3B önizleme), `web/js/drawing.js` (teknik resim ve DFM rapor paftası), `web/rules/` (kural dosyaları). Kaynakça: [KAYNAKLAR.md](KAYNAKLAR.md).

**Okuma notu.** [F8], [K5], [C4], [M1], [R1], [A3], [N2] gibi anahtarlar KAYNAKLAR.md'deki girdilerdir. Ondalık ayırıcı virgüldür; formüllerde bağımsız değişkenler noktalı virgülle ayrılır: max(0,5·d; 5·P). Durum işaretleri kuralın kaynağıyla karşılaştırılıp karşılaştırılmadığını gösterir: ✓ doğrulandı, ✎ düzeltilerek doğrulandı, ○ kontrol edilmedi. Eşiklerin bağlayıcı değeri `catalog.js`, `design.js`, `treat.js` ve `web/rules/` dosyalarındadır; bu belge gerekçeyi, dayanağı ve davranışı açıklar. Belge ile kod arasında ayrışma görülürse kod esastır.

## İçindekiler

1. Amaç ve kapsam · 2. Terimler · 3. Genel akış · 4. Karar sırası ve bağımlılık blokları · 5. Tasarım adımları · 6. İnceleme ve otomatik düzeltme döngüsü · 7. Kenar işlemleri politikası · 8. Süreç kuralları · 9. Elektronik muhafaza kuralları · 10. Anten ve RF kuralları · 11. Bilinen sınırlar ve sonraki aşamalar · 12. Sorumluluk notu · 13. Sürüm geçmişi

---

## 1. Amaç ve kapsam

Ikra, PCB'nin STEP montajından bir muhafaza tasarlar: alt gövde, kapak ve istenirse ayrı üretilen DIN ray klipsi. Gövde ve kapağın üretim yöntemi ve malzemesi ayrı seçilebilir; klips gövdenin süreciyle üretilir. Çıktılar PCB ile aynı koordinatlardaki STEP/STL modeller, teknik resim (DFM rapor paftasıyla), malzeme listesi ve inceleme raporudur. Bu belge kararların sırasını ve gerekçesini, kural kataloğunu ve dayanaklarını, hangi bulguların kendiliğinden düzeltildiğini, döngünün neden her zaman sonlandığını, katı modelin nasıl yeniden denetlendiğini ve süreç başına kenar işlemlerini tanımlar.

**Temel ilke: ilk hesap sonuç değildir.** Tasarım üretilir, kural kataloğuna göre incelenir, güvenli bulgular düzeltilir ve tasarım yeniden incelenir. Döngü durduğunda, döngü bulgularında açık hata yoksa katı model kurulur; katının işlem raporu ikinci kez incelenir (son inceleme) ve karar ancak bundan sonra verilir: **Hazır**, **Uyarılarla hazır** ya da **Üretime uygun değil**. Bu, bilgi tabanlı tasarımdaki "öner ve düzelt" (propose-and-revise) şemasının [A5] ve EDA araçlarındaki tasarım kuralı denetiminin [A1, A2] muhafaza tasarımına uyarlanmasıdır. Ürün maliyetinin %75–85'i tasarım ve planlamada belirlendiğinden [A23] DFM kuralları hem üreticiye gömülür hem de bağımsız bir incelemeyle ayrıca denetlenir.

Ikra bir sertifikasyon aracı değildir (§12). Sonlu elemanlar, kalıp dolum, RF benzetimi ve tolerans zinciri analizi bu sürümde yoktur.

## 2. Terimler

| Terim (İng.) | Anlamı |
|---|---|
| Et kalınlığı, t (wall) | Gövde yan duvarı; taban kalınlığı `floor_ratio` ile bundan türetilir. Kapak kalınlığı T aynı malzemede t'ye, farklı malzemede max(t; kapak `min_wall`) değerine eşittir. |
| Kavite, zarf | PCB'yi içine alan iç hacim; dış ölçü ve köşe radyüsleriyle tanımlı gövde kabuğu. |
| Standoff, boss | PCB'yi tabandan yükselten dikme; vida, insert ya da kılavuz deliği taşıyan kule. |
| İnsert, Helicoil | Isıyla plastiğe gömülen pirinç dişli burç; tel dişli burç. |
| Pah (chamfer) | Kenarın düzlemle kırılması; "0,5 × 45°" iki kenarı 0,5 mm olan pah. |
| Radyüs (fillet) | Kenarın yuvarlatılması; iç (içbükey) ve dış (dışbükey) ayrı ele alınır. |
| Kenar kırma (edge break) | Çapağı ve keskinliği gideren küçük pah ya da radyüs. |
| Giriş pahı (lead-in) | Birbirine geçen yüzlerde yerleşmeyi kolaylaştıran pah. |
| Köşe boşaltması (dogbone) | Döner takımın açamadığı keskin iç köşenin takım yarıçapıyla oyulması. |
| Kalıp çıkma açısı (draft) | Kalıp açılma yönüne paralel yüzlere verilen eğim. Paralel draft: iç ve dış yüze aynı yönde, et sabit kalır. |
| Ayırma çizgisi (parting line) | Kalıp yarımlarının birleştiği çizgi; Ikra'da gövde ağzının dış kenarı. |
| Kapak dili (lid lip) | Kapağın altından gövdeye girip kapağı konumlayan çıkıntı. |
| Yan maça (side action) | Açılma yönüne dik delik için kalıpta gereken hareketli parça. |
| Çöküntü (sink) | Kalın kesitin soğurken karşı yüzde bıraktığı çukur. |
| Fil ayağı, köprü | FDM'de ilk katmanların dışa taşması; altı boş yatay açıklık. |
| Kordon conta, kanal (gland) | Ağızdaki kanala oturan elastomer kordon; sıkıştırma ve doluluk kanalı boyutlandırır. |
| Yasak bölge (keep-out) | İçine belirli parçaların (ör. metal) giremeyeceği hacim. |
| Bulgu (finding) | Bir kuralın tasarıma uygulanmasının sonucu: hata, uyarı, bilgi ya da geçti. |
| Otomatik / Kilitli | Otomatik parametreyi kural dosyası ve döngü belirler; kullanıcının yazdığı değer kilitlidir, döngü onu değiştirmez. |
| Muafiyet (waiver) | Bir bulgunun gerekçe yazılarak kabul edilmesi. |
| Tabu | Döngünün aynı çalıştırmada yeniden denemediği reddedilmiş düzeltmeler. |

Arayüzde ve bu belgede **montaj** birleştirme anlamındadır (montaj STEP'i, montaj paftası). Kutunun duvara ya da raya bağlanması **kutunun sabitlenmesi**, PCB'nin gövdeye bağlanması **kart tutma** olarak adlandırılır. Katalogda sabitleme ailesinin kategori kimliği `montaj`, öneki MNT'dir; arayüz bu kategoriyi "Kutunun sabitlenmesi" diye gösterir. Bazı kural başlıkları ("Montaj kulakları", "Montaj vidası ölçü verisi") ve katı model satırları ("montaj kulağı") sözcüğü hâlâ sabitleme anlamında kullanır; PCB üzerindeki vida delikleri için yerleşik terim olan "(kart) montaj deliği" de korunur.

## 3. Genel akış

```mermaid
flowchart TD
  K["Kart: STEP analizi"] --> G["Gereksinimler: süreç, malzeme, IP, sabitleme, sıcaklık"]
  G --> P0["P = kural varsayılanları + kilitli değerler"]
  P0 --> U["Üret ve incele: bulgular ve skor S"]
  U --> C{"Otomatik aday var mı?"}
  C -- "yok" --> DUR["Durma: yakınsadı, kullanıcı kararı, ilerleme yok ya da salınım"]
  C -- "var" --> SN{"8 kabul ya da 24 geçiş doldu mu?"}
  SN -- "evet" --> TS["Durma: tur sınırı"]
  SN -- "hayır" --> TP["Toplu geçiş: anahtar başına en büyük artış, bağımlılık sırasıyla"]
  TP --> TK{"Yeni durum ve S kesin düştü mü?"}
  TK -- "evet" --> BA["Bedavacı ayıklama"] --> KB["Kabul: P ve S güncellenir"]
  TK -- "hayır" --> TT["Adaylar tek tek, geçiş başına en çok 6 hesap"]
  TT --> TQ{"S'yi kesin düşüren aday var mı?"}
  TQ -- "evet" --> KB
  TQ -- "hayır" --> TB["Reddedilenler tabuya"] --> C
  KB --> C
  DUR --> KM{"Döngü bulgularında açık hata var mı?"}
  TS --> KM
  KM -- "yok ya da bilerek oluştur" --> KS["Katı model ve kenar işlemleri"]
  KM -- "var" --> BK["Model kurulmaz; inceleme gösterilir"]
  KS --> SI["Son inceleme: işlem raporu, birleştirme"]
  SI --> KR["Karar, DFM rapor paftası, çıktı kapısı"]
  BK --> KR
```

Döngü yalnızca parametrik tasarımı kapsar (`runDesignLoop`); katı model (replicad 1.2.1 + OpenCascade, ayrı iş parçacığında) döngü durduktan sonra kurulur. Her alt problem kendi yöntemiyle çözülür: zarf ve et için kapalı formül, vida, insert ve geçme için tablo, ölçü zinciri için yayılım, port ve panel yerleşimi için arama [A8]. Parametrik denetimler her girdi değişikliğinde, katı model denetimleri yalnızca model kurulunca çalışır [A2].

## 4. Karar sırası ve bağımlılık blokları

Parametreler arasındaki bağımlılıklar çevrimlidir. Tasarım yapı matrisi (DSM) yaklaşımında karşılıklı bağımlı gruplar tek blokta toplanır ve blok içinde bir bağımlılık "yırtılır": parametre tahmini bir değerle başlar, girdisi belli olunca doğrulanır [A9].

| Blok | Parametreler | Döngüyü kuran bağımlılık |
|---|---|---|
| B1 Zarf | et, taban, kapak kalınlığı, kavite, dış ölçü, köşe radyüsleri | Dış ölçü = kavite + 2t; r_o = r_i + t. Büyük iç radyüs PCB köşesi için daha çok boşluk, dolayısıyla daha büyük kavite ister. IP kanalı ağızda et ister; kanal iç köşe radyüsü r_i + t/2 − kanal genişliği/2'dir. |
| B2 Kart tutma | standoff yüksekliği, boss çapları, kapak borusu boyu, vida boyu, insert | İnsert ya da diş derinliği standoff yüksekliğini; vida boyu sıkıştırılan kalınlığı (kapak, üst boşluk) izler; standart boy seçilince standoff yeniden ayarlanır. |
| B3 Kapak | kapak dili, geçme boşluğu, conta kanalı, kapak boruları | Geçme boşluğu iki parçanın toleransından ve kural dosyasındaki malzeme payından (karma kapakta genleşme farkından) gelir; kanal genişliği ağız etini, ağız eti dilin yerini sınırlar; duvara yakın kapak boruları kapak boşluğu kadar kırpılır. |

Yırtılan parametre kural dosyasındaki önerilen değerle başlar. Doğrulama başarısızsa bulgu bir artış önerir, döngü (§6) bunu uygular; çevrimli bağımlılıklar sonlu turda çözülen bir sabit nokta problemine dönüşür. Döngü içinde bağımlılık sırası açıkça kodlanmıştır: et kalınlığı değişirse aynı geçişte diğer dört parametre, köşe radyüsü değişirse PCB boşluğu, üst boşluk değişirse PCB altı yükseklik değişmez (§6.4).

**Sıranın gerekçesi.**

1. **Süreç ve malzeme önce:** tüm eşikler bunlara bağlıdır; her parça kendi sürecinin kural grubuyla değerlendirilir [A21]. Kapak başka malzemedense kapağın süreç denetimleri kapağın kural dosyasıyla yapılır (§5).
2. **Zarf özelliklerden önce:** zarf geçici bir tahmindir; özellikler onu beş sayısal kanalla büyütebilir: `wall`, `pcbClearance`, `topClearance`, `standoffHeight`, `cornerRadius`.
3. **Kart tutma kapaktan, kapak portlardan önce:** kapak boruları ve vida boyu standoff yüksekliğine bağlıdır; IP kanalı port penceresinin üstünde kalacak duvar payını belirler.
4. **Portlar, panel, sabitleme sonra:** zarf içindeki yerleşim problemleridir; sığmazlarsa üst boşluk artışı isterler.
5. **Kenar işlemleri en son:** nihai topolojiye ve radyüslere bağlıdır (iç taban radyüsü iç köşe radyüsünden küçük olmalı). Conta kanalı iç köşe radyüsü köşe radyüsünü etkilediğinden önce kesinleşir. Çıkma açısı OCCT'nin yüz eğme işlemiyle (DraftAngle) verilmez: bu işlem teğet yüz zincirleri boyunca yayıldığı için radyüslü komşu yüzlerde öngörülemez sonuç verir. Bunun yerine açılı ilkel katı, yuvarlatılmış dikdörtgen kesitler arasında düz yüzeyli (ruled) loft olarak kurulur; radyüsler ve Boole işlemleri bundan sonra gelir (§7).

**Kural aileleri arasındaki öncelik:** (1) sığma ve işlev (kart sığar, fiş takılır, anten yasak bölgesi, sızdırmazlık), (2) katı üretilebilirlik (en az et, takım erişimi, kalıptan çıkma), (3) yumuşak üretilebilirlik (önerilen et, düzgün et, cömert radyüs), (4) montaj ekonomisi, (5) boyut, kütle, görünüş. Bu sıra yayımlanmış bir kaynaktan değil, araştırma notlarındaki sentezden gelen bir tasarım tercihidir. Kodda doğrudan kodlanmaz: döngüde önce seviye (hata, uyarı, bilgi), sonra katalog öncelik numarası belirleyicidir ve öncelik numarası aile sırasını yalnızca kabaca izler (ör. RF-KEEPOUT-METAL 57, CNC-CORNER-TOOL 20). Katı kurallar her zaman, yumuşak kurallar mümkün olduğunca karşılanır; karşılanmayan yumuşak kural engelleyici olmaz [A12].

## 5. Tasarım adımları

**Gereksinimler.** Parça başına süreç ve malzeme, IP (yok, IP65, IP66, IP67), kutunun sabitlenmesi (yok, kulak, tabandan vida, DIN) ve isteğe bağlı en yüksek çalışma sıcaklığı. Sıcaklık girilirse **REQ-TEMP** gövde malzemesinin (kapak ayrı malzemedense kapağın da) kural dosyasındaki sürekli kullanım sıcaklığını (`max_service_temp_c`) istenen değerle karşılaştırır: yetersizse hata ve aynı süreçte gereksinimi karşılayan malzemelere geçiş önerisi (en çok üç seçenek: önce katkısız plastikler en düşük yeterli sıcaklıktan, sonra karbon katkılılar, sonra metaller), yeterliyse geçti. Kartta anten bölgesi varsa (RF kurallarıyla aynı ölçüt: anten adlı parça, yoksa RF modülü) metal önerilmez (RF-METAL-BODY), karbon katkılı malzeme yalnızca katkısız seçenek yoksa ve anteni zayıflatacağı notuyla önerilir (RF-LOSSY-MATERIAL). Bu bulgu döngüye girmez ve katı model kurulmasını engellemez, ama kararı "Üretime uygun değil" yapar ve muaf tutulabilir. Gerilim, güç, ortam, RF bandı ve kirlilik derecesi henüz girdi değildir (§11).

**Zarf.** Kavite = PCB sınır kutusu + her yanda kart–duvar boşluğu. İç köşe radyüsü PCB köşesine değecekse (köşede 0,2 mm'den az pay) boşluk tasarım içinde artırılır ve **GEN-CORNER-CLEARANCE** bilgisi olarak karar kaydına düşer [A27]. Karttan taşan ama dışarıdan erişim gerektirmeyen parçalar (ör. modülün PCB anteni) kaviteye alınır. Düşeyde taban üstü PCB'nin standoff yüksekliği kadar altında, kavite üstü en yüksek bileşenin üst boşluk kadar üstündedir. r_o = r_i + t eş merkezlidir; köşede et korunur [K9]. Başlangıç değerleri: `default_wall`, `pcb_clearance_xy`, `component_clearance_z`, max(`min_standoff_height`; alttan taşan + `under_board_clearance`), `corner_radius_min`.

**Kart tutma.** Vida boyutu PCB deliğinden seçilir (M2–M4). Gövde tarafı sürece ve seçime göre: ısıl insert, kılavuz, Helicoil, sac vidası ön deliği, somun cebi ya da hazır aralayıcı. İnsert boss'u için kaynağın alt sınırı delik çapı D3 + 2W'dir (M3: 4,0 + 2 × 1,6 = 7,2 mm) [F18], [F19]; Ikra daha tutucu olarak insert dış çapı D1 + 2W'yi (M3: 7,8 mm) kullanır, ayrıca boss çapı `boss_min_diameter` ve delik + 2 × `boss_outer_wall` değerinden küçük olmaz. Kör delik insert boyu + 1 mm'dir [F17]; kılavuzlu kör delikte diş boyuna matkap ucu payı eklenir (§8.2).

**Kapak birleşimi.** Kapak dili, altında yüksek bileşen varsa kısaltılır ya da kaldırılır (bileşenle 0,3 mm pay; 4 mm'den kısa dil parçası üretilmez). Duvara ulaşmayan (geri çekilmiş ya da duvara yakın) açık bir konnektörün ön yüzüyle iç duvar arasındaki koridor fişin ve kablonun yoludur: açıklık genişliği × konnektör ön yüzü → iç duvar × açıklığın üst kenarına kadar. Tam boy dil bu koridora sarkarsa açıklığı içeriden kapatır; bu yüzden iki seçenek karşılaştırılır: dil açıklığın önünde bölünür (açıklık ± 0,3 mm, CNC kapakta boşluk en az kapak frezesi çapı kadar; parçalar kenardaki diğer bileşenlere göre kısalır) ya da bölünmeden tüm kenar fiş yolunun 0,3 mm üstünde biter. Dil alanı (boy × derinlik) büyük olan seçilir ve **LID-LIP-SHORT** bilgisiyle ("açıklığının önünde kesildi") yazılır; ikisi de dil bırakmıyorsa dil **LID-LIP-REMOVED** ile kaldırılır. Duvardan geçen konnektörde fiş yolu konnektörün kendisidir, dil onun üstünde biter (bileşen kuralı). Dil–cep boşluğu her yanda `fits.js` `lidGap` ile hesaplanır: geçme sınıfı boşluğunun yarısı + yüzey sapması (`lid_extra`) + boy payı (`per_100mm` · L/400). Kural dosyasındaki `lid_fit_clearance`, malzeme varsayılanlarıyla normal geçmedeki en küçük boşluktur; bununla model boşluğu arasındaki fark **ek malzeme payı** olarak normal ve bol geçmeye eklenir, sıkı geçmeye eklenmez. Pay kural varsayılanlarından hesaplandığı için kullanıcının tolerans düzeltmesi boşluğu her zaman aynı yönde değiştirir; `lid_min` düzeltmesi payı ezer (0 = pay yok). Farklı malzemeli kapakta boşluk iki malzemenin ortalaması + ΔT = 40 K'deki genleşme farkının yarısıdır. IP'de kanal derinliği = kordon çapı × (1 − sıkıştırma), genişlik doluluk sınırından, ağız eti = genişlik + 2 × yan pay (FDM'de nozul katına yuvarlanır). Gövde duvarına kapak boşluğundan yakın inen kapak boruları ve köşe vidası yastıkları duvar tarafında kırpılır; kalan et **LID-TUBE-WALL** ile raporlanır. Kapak ayrı süreç ya da malzemedense kapağın süreç denetimleri kapağın kural dosyasıyla yapılır ve "Kapak" parçasıyla etiketlenir: FDM'de kalınlığın nozul katı ve çarpılma, CNC'de dil ve boruların takım derinliği, enjeksiyonda INJ-DRAFT (yüzey başına), INJ-LIP-RATIO, INJ-BOSS-WALL (kapak boruları), INJ-UNIFORM-WALL, INJ-SHRINK; RF denetimleri de kapağın iletkenliğine bakar.

**Geçmeli kapak (V2.3).** Kapak bağlantısında "Geçme kancası" seçilirse kapaktan inen konsol kanca kolları gövde duvarındaki pencerelere oturur; hesap `snap.js`'tedir, katı model `cad-worker.js`'te kurulur. Kol FDM ve enjeksiyonda kökten uca h → h/2 incelen dikdörtgen kesittir (Bayer tasarım tipi 2), CNC'de sabit kesittir. Takarken kökteki uzama incelen kolda ε = y·h/(1,09·l²), sabit kesitte ε = y·h/(0,67·l²)'dir; y kanca çıkıntısı, h kök kalınlığı, l kol boyudur [K19] ✓.

- *Kesit:* h FDM'de max(1,6; 4 × nozul) (uçta en az iki çizgi), CNC'de max(1,5; en az et), enjeksiyonda max(1,2; 0,7 × kapak kalınlığı) (çöküntü olmasın) mm. Genişlik 8 mm (≥ 5 mm [F22] ✓). Kök radyüsü iki yüzde max(0,5 h; 0,4 mm): Hubs ≥ 0,5 × kök kalınlığı [F22] ✓; Bayer R/h ≈ 0,6'dan sonra kazanç azdır, kalın kök çöküntü yapar, hiçbir yerde 0,38 mm'nin altında olmamalıdır [K19] ✓.
- *Kanca:* çıkıntı y FDM'de 0,8 mm hedef, en az 0,5 mm; diğer süreçlerde 0,6 / 0,4 mm; en çok et − 0,5 mm (diş duvarın dışına taşmaz). Giriş rampası 30° [K19] ✓. Tutma yüzü sökülebilir kancada 45°, kalıcı kancada 90°'dir. Kol dış yüzü ile duvar arasında kök radyüsü + kapak boşluğu + 0,1 mm aralık kalır; diş bu aralığı ve y'yi aşar.
- *İzin verilen uzama:* tek tablodan (`SNAP_STRAIN`) alınır. Tabloda ATI 1119 Tablo 1'deki bir kez takılan değerler vardır: PP, POM %6, PE %8, PA (kuru) %4, PVC %2, ABS %2,5, PC %4 [K21] ✓. PC/ABS için Bayer kılavuzunun Tablo 2 değeri %2,5'tir [K19] ✓. Tabloda olmayan malzemede değer veri sayfasındaki akma uzamasından hesaplanır: yarı kristalde ≈ εy, amorfta ≈ 0,7 εy [K21] ✓. Böylece PETG %3,5 [D1] ✓, PEI %4,2 [D2] ✓, PET %4 [D3] ✓, ASA %2,2 [D4] ○, PEEK %5 [D5] ○, PLA %2 [D6] ○ ([D7] ✓ %5 verir; düşük olan alınır). Lif takviyeli PA-CF ve PETG-CF için ATI 1119'un cam elyaflı değerleri vekil olarak %1,5 alınır. PMMA ve PTFE'de veri yoktur ve bu malzemeler önerilmez; tutucu %1 kullanılır. Alüminyumda σy/E ≈ %0,4 olduğundan esnek kanca yapılmaz.
- *Azaltmalar:* sık sökülüp takılan (45°) kancada × 0,6 uygulanır [K21] ✓. FDM'de kapak üst yüzü tablada basılır, kollar Z yönünde yükselir; bu yüzden ayrıca × 0,5 uygulanır [F23] ✓. Örnek: PETG FDM sökülebilir kanca %3,5 × 0,5 × 0,6 = %1,05. Ayrı basılan DIN klipsinin dili kendi düzleminde esner ve aynı tablonun bir kez takılan değerini kullanır.
- *Kol boyu ve yerleşim:* kol boyu, izin verilen uzamayı ve l/h ≥ 5'i sağlayan en kısa boydur; l/h < 5'te kayma şekil değiştirmesi ihmal edilemez [K21] ✓. Kol kartın, bileşenlerin ve kart desteklerinin üstünde biter. Kapak baskı dillerine, ışık borularına, port açıklıklarına ve panel deliklerine değmez. Kollar önce uzun kenar çiftine denenir (kenar ≥ 70 mm ise kenar başına iki, yoksa bir), sonra kısa çifte; daha çok uygun kol veren çift seçilir. Kenarda uygun kol varken uzaması ya da l/h oranı tutmayan kısa kol konmaz. İki hedeften yalnız biri uygunsa tek kol kenarın ortasına en yakın uygun yere alınır. Hiçbir kol uygun değilse LID-SNAP-STRAIN, LID-SNAP-LH ve LID-SNAP-PLACE uyarıları üst boşluk düzeltmesini taşır ve döngü uygular. Her kenarda kanca varsa eksik kanca yalnızca bilgidir; düzeltme öneri olarak kalır.
- *Pencere ve dil:* gövde penceresi kolu yanlarda geçme boşluğuyla kapsar: FDM'de 0,5 mm [F22] ✓, diğer süreçlerde 0,3 mm [F23] ✓. Pencerenin üst kenarı, tutma yüzünün duvar iç yüzünü kestiği yükseklik + tutma boşluğudur. Alt kenarı, rampanın duvara değdiği yükseklik − geçme boşluğudur; CNC'de pencere freze çapından alçak olamaz. Kapak dili kol yanlarında 1 mm açılır (CNC kapakta kapak frezesi çapı + 0,2 mm), çünkü dile bağlı kol esneyemez.
- *Süreç:* enjeksiyonda kolun duvar tarafı ve uç yüzleri vida borusuyla aynı formülle (`lidTubeDraft`, kol boyuyla) çıkma açılıdır; kapak INJ-DRAFT incelemesinde ayrı yüzeydir (`limits.snap`). Gövde cebi açılıysa kol, kanca yüksekliğindeki cep büyümesi kadar duvara kaydırılır. Gövde pencereleri kalıpta yan maça ister. Dişin tutma yüzü kapak kalıbında alt kesimdir; geçiş penceresi (pass-through maça) ya da eğik itici gerekir [K9] ✓, [F23] ✓ (LID-SNAP-PROCESS). CNC'de pencereler ve diş yan bağlamayla işlenir. FDM'de 90° kalıcı kanca yüzü yatay çıkıntıdır ve sarkabilir (LID-SNAP-FDM).
- *Takma ve sökme kuvveti (V2.4):* kolu y kadar eğen kuvvet dikdörtgen kesitte P = b·h²·E·ε/(6·l)'dir; b kol genişliği, h kök kalınlığı, ε takarken kökteki uzamadır (incelen kolda da kök gerilmesi belirleyicidir). Takma kuvveti W = P·(μ + tan α)/(1 − μ·tan α), α giriş açısı 30°'dir; sökme kuvveti aynı formülde α yerine tutma yüzü açısıyla (45°) bulunur. μ·tan α ≥ 1 olduğunda geçme kendiliğinden kilitlenir: 90° kalıcı kanca çekilerek sökülemez [K19] ✓. Toplam kuvvet kanca kuvvetlerinin toplamıdır. E, kapak malzemesinin kural dosyasındaki çekme modülüdür (`tensile_modulus_mpa`, kaynağı `tensile_modulus_src`). FDM filamentlerinde basılı numune değeri alınır: Z yönünde çekme değeri verilmişse o (kol Z yönünde yükselir), yoksa yatay basılı numune [D1] ✓, [D8]–[D21] ✓ ([D19] ○). PMMA'da çekme modülü verilmediği için eğilme modülü, FDM PA12'de levha değeri vekildir. μ, Bayer Tablo 3'ün plastik–çelik aralığıdır. Aynı plastik çiftinde tablodaki çarpanla büyütülür (PE sert × 2; PP, POM, PA × 1,5; PC, PMMA, ABS × 1,2; PVC × 1); çarpanı olmayan satırda (PTFE, PBT) sürtünmenin daha yüksek olabileceği yazılır. İki farklı plastikte iki satırın zarfı, metal gövdede tablo değeri alınır [K19] ✓. Tabloda olmayan plastikler yakın satırla vekildir: PETG, PET, PETG-CF ve PLA için PBT (poliester), ASA için ABS, PC/ABS için PC ve ABS zarfı, PEI için PC, PEEK ve PA-CF için PA. Bayer sekant modülünü kullanır; veri sayfasındaki çekme modülü ondan büyük olduğundan sonuç üst tahmindir ve ilk parçada denenmelidir. Kuvvet LID-SNAP-FORCE bilgisinde, kanca seçeneklerinde ve teknik resim notunda yazılır; modül ya da sürtünme verisi yoksa bilgi, kuvvetin hesaplanmadığını söyler. Örnek: ESP32-DevKitC, PETG FDM, iki sökülebilir kanca: P ≈ 6,1 N, takma ≈ 14,3–15,6 N, sökme ≈ 25,5–28,7 N.
- *Engeller:* conta (IP) seçiliyken geçme kancası hata verir, çünkü pencereler duvarı deler ve contayı sıkıştıracak vida yoktur (LID-SNAP-IP). Metal kapakta LID-SNAP-MATERIAL hatası verilir.

**Portlar, panel, sabitleme.** Açıklığı yalnızca duvar düzlemine taşan kesit belirler. *Takma yolu (V2.7.2):* kart kutuya yukarıdan indirilir; iç duvar düzlemini geçen bir parça kapalı pencereden geçemez, pencerenin üstündeki duvara çarpar [M24]. Bu yüzden duvardan geçen parçanın açıklığı, kullanıcı biçim seçmediyse üstten açık çentiktir; **PORT-INSERT** bilgisi geçme miktarını yazar (duvara ulaşmayan ya da dayalı konnektörlerde pencere kalır). *Çentik dolgu dili (V2.12, `web/js/notchtab.js`, **LID-NOTCH-TAB**):* düz kapak plakası çentiği kapatmaz, açıklığın üstünde duvar boyunca boşluk kalırdı. IP'siz kutuda her çentiğe kapaktan bir dil iner. Genişliği çentik − 2·kapak boşluğudur (yanlarda kapak boşluğu kadar pay), kalınlığı duvar kadardır: dış yüzü dış duvarla aynı düzlemde, iç yüzü kapak boşluğu + 0,3 mm içeri uzanır; FDM'de ve enjeksiyonda kapak diline gömülür (yoksa kapak boşluğu genişliğinde, kalıpta ince bıçak olacak bir yarık kalırdı). Dil açıklığın üst kenarından kapağa iner; aynı duvarda dilin altına giren başka bir açıklık varsa (açık çentik, açık pencere ya da kapalı portun parça + pay üstü) alt kenar onun üstüne çıkar. Kalan boşluk ya da dil genişliği 1 mm'den azsa dil eklenmez (V). FDM'de dil düz bloktur ve kapak diliyle kaynaşır. CNC'de de düz bloktur; kapak kalınlığı + dil boyu stoktan işlenir ve en uzun dil kapak işleme derinliğine (CNC-POCKET-DEPTH) girer. Ancak dil ile dolgu dili arasındaki dikey iç köşe keskin işlenemez: en az freze yarıçapı kadar malzeme kalır [C5] ✓ ve bu malzeme, kapak boşluğu 0,05 mm olan gövdedeki çentik kenarına çarpar. Bu yüzden CNC kapakta kapak dili dolgu dilinin iki yanında kapak frezesi çapı + 0,2 mm açılır (geçme kancası kolu gibi); dolgu dili yalnız plakaya bağlıdır, dikey kenarlarının hepsi dış köşedir. Enjeksiyonda dil kapak borusu formülüyle (`lidTubeDraft`, en uzun dilin boyuyla; kapak INJ-DRAFT `limits.tab`) ve en az gövde çentiğinin açısıyla çıkma açılıdır: kök gövdenin ağızdaki çentik ve dış hat ölçüsünden kurulur, uç her yanda h·tan(açı) incelir, böylece dil hiçbir yükseklikte çentik yanına ya da dış duvarın dışına taşmaz. Enjeksiyon kapağında kapak dili dolgu dilinin arkasında kesilir, uçlarda dil kalınlığı kadar bindirme kalır: birleşim, komşu etin %40–60'ı sınırını aşan kalın kesit olurdu [K1]. IP kutuda çentik yoktur (pencere), dil eklenmez. Kullanıcı böyle bir parçaya pencere seçerse ya da IP'de pencere zorunluysa takma yolu denetlenir. Kapalı pencereden geçen parçalar birden çok duvardaysa kart hiçbir yoldan yerleşmez, hata verilir. Tek duvardaysa *kaydırarak takma (V2.10)* sınanır (`web/js/insertpath.js`): kart karşı duvara kaydırılmış olarak indirilir, sonra konnektör ekseni boyunca pencereye itilir. IP standardı yapım kuralı vermez [N9], [N10]; bu, sızdırmaz konnektörün panel deliğine arkadan girmesi ve kartın kutuya kaydırılması uygulamasıdır [M40]–[M45], yukarıdan takmaya tek ek hareket ekler [A32], [M24]. Gereken kayma en büyük geçme + PCB–duvar boşluğudur. Yol kartla ve parçalarıyla birlikte sınanır: kavite duvarı ve iç köşe yayı (köşe bölgesindeki kart ucu yayda erken durur), köşe boss'ları, kart altı parçaların önündeki standoff'lar ve kenar destekleri, kayma ekseni boyunca uzanan yan duvar açıklıklarının kenarı (çentikten geçen konnektör çentiğin içinde kayar). Karşı duvardaki çentikten geçen parça duvara sayılmaz; kapak öğeleri, panel parçaları, rakor, havalandırma ve port kapakları karttan sonra takıldığından sayılmaz. Yol açıksa **PORT-INSERT-SLIDE** bilgisi takma sırasını yazar, montaj paftasının notlarına "Takma sırası" satırı eklenir. Yol kapalıysa PORT-INSERT uyarısı gereken yolu, yolu kesen engeli ve kalan yolu yazar. IP'de yolu kavite duvarı ya da köşe boss'u kesiyorsa **Kaydırma payı aç** (`insertRoom`) o duvarı eksik yol kadar uzatır (0,1 mm'ye yukarı yuvarlanmış; ikisi de duvarla birlikte kayar); başka engelde taşan kapaklı konnektöre İçeri al önerilir. IP dışında düzeltme çentiktir. Eğik sokma modellenmez. IP'de pencere zorunlu, enjeksiyonda yan maça gerekmesin diye çentik önerilir, CNC'de açıklık köşe radyüsü seçili freze çapına göredir (1,3 × takım yarıçapı; dar açıklıkta açıklığa sığan en büyük radyüs). Yuvarlak köşe konnektör kesitinin köşesine binmesin diye açıklık her yanda e = (r − c)·(1 − 1/√2) büyütülür (c: kesim boşluğu). Pay modelde gerçekten kullanılan radyüsle hesaplanır: r ile e birbirine bağlı olduğundan freze radyüsüyle başlanır ve açıklığa sığan radyüsle yeniden hesaplanır (sabit nokta, birkaç adımda yakınsar); radyüs her adımda küçüldüğünden pay o adımdaki radyüs için yeterlidir. Böylece dar açıklıklar ve büyük frezeler açıklığı gereksiz büyütmez (Ø12'de komşu açıklıklar birleşmez, Ø3'te küçük konnektörlerin üstündeki duvar inceltilmez). Konnektör ön yüzü dış yüzeyden 1,5 mm'den fazla içerideyse **PORT-RECESS** uyarısı nedeni ayrı ayrı yazar: iç köşe radyüsü payı (GEN-CORNER-CLEARANCE), köşe vidası payı (yalnız o eksende) ve et kalınlığı. Yalnız sınırı gerçekten sağlatan çözüm önerilir: köşe payı ekseni, daha küçük iç köşe radyüsü (CNC'de radyüs frezeden geliyorsa daha küçük freze) ya da fiş ölçüsüne göre büyütülmüş açıklık; kavite hiç büyümese de sınır aşılıyorsa neden et kalınlığıdır. Kavite iç köşe radyüsü ya da köşe vidası payı için büyüdüğünde kullanıcının PCB–duvar boşluğunda duvardan geçecek konnektör "geri çekilmiş" port sayılır ve açıklığı açılır; aynı büyüme payı kadar duvara yakın (konnektör olmayan) parçalar da port adayı olarak listelenir ama kapalı gelir (ör. LED, kamera FFC soketi). Bu iki kural ve köşe payı birlikte CNC tasarımlarını şöyle etkiler: Ø3'te 4 mm'den büyük açıklıklar her yanda ≈ 0,5 mm büyür (radyüs tam R1,95 olduğundan pay da tamdır); pencerenin üstünde kalan duvar bu yüzden 1,5 mm'nin altına inerse açıklık çentiğe döner (PORT-AUTO-NOTCH; duvarı geçen parçanın açıklığı zaten çentiktir); IP'li köşe kapaklı tasarımlarda açıklığın üstünde conta kanalı ve et payı kalsın diye (IP-PORT-BRIDGE) döngü bileşen üstü boşluğu artırabilir, kutu yükselir. Panel elemanları zarf içinde aranarak yerleşir. DIN klipsi EN 60715 TS35 rayına (35 mm, 7,5 mm, 1 mm sac [M21] ○, [N3]) göre boyutlanır; kilit dilinin gerinimi malzemenin izin verilen gerinimiyle karşılaştırılır.

**CNC freze takım çapı.** CNC'de iç köşe radyüsleri, cep derinliği oranı, port açıklığı köşeleri, köşe boss'u birleşim radyüsü, somun cebi köşe boşaltması ve CNC kapak (aynı malzemede de) aynı parmak freze çapıyla hesaplanır: değer kavite köşelerini ve cepleri bitiren frezedir, köşe radyüsü duvarın tüm yüksekliği boyunca bu frezeyle açıldığı için cep derinliği de bu çapla değerlendirilir (çok küçük freze derinlik uyarısı ya da hatası verir). İç köşe sınırı seçilen frezeden türetilir (`treat.js cncCornerLimits`): en az takım yarıçapı + kural dosyasının 0,1 mm payı, önerilen 1,3 × takım yarıçapı; freze seçilmediyse kural dosyasındaki `corner_radius_min` taban kalır. Port açıklığı köşeleri de 1,3 × takım yarıçapıdır; frezeden dar açıklık o frezeyle açılamaz ve **CNC-CUTOUT-TOOL** uyarısı ayrı ve daha küçük bir freze ister. Değer kullanıcı seçimidir (`toolDiameter`; arayüzde 0,5–12 mm, motor 0,5–20 mm aralığını kabul eder), boşsa kural dosyasının `process_params.tool_diameter` değeri (bugün tüm CNC dosyalarında Ø3) kullanılır. Değer geometriye (`geometry.toolDiameter`, `lidToolDiameter`) yazılır; `treat.js` ve `cad-worker.js` aynı çapı kullanır. Freze çapı döngü parametresi değildir: döngü onu hiç değiştirmez; kullanıcı alana yazarak ya da bir öneri düzeltmesini ("Ø2,5 mm freze seç") uygulayarak değiştirir, kilitler, geri alır ya da "Tüm kilitleri kaldır" ile kural değerine döndürür; değer proje dosyasında saklanır. Önerilen freze, cep derinliğini işleyebilen (CNC-POCKET-DEPTH hata sınırının altında kalan) çaplar arasından seçilir; gövde ve kapak ikisi de CNC ise freze çapını paylaştıkları için öneri iki parçanın en derin işlemesini karşılar (biri için yeterli çap diğerini hatada bırakmaz). İç köşe radyüsü önerilen frezenin 1,3 × yarıçap kuralının altındaysa düzeltme yeni radyüsü de taşır ("Ø2,5 mm freze ve R1,65 iç köşe seç"): radyüs kilitliyse arayüz onu da günceller, kilitli değilse döngü CNC-CORNER-TOOL ile yükseltir.

## 6. İnceleme ve otomatik düzeltme döngüsü

### 6.1 Kural kataloğu

Tasarım bilgisi koddan ayrı, bildirimsel bir katalogda tutulur; üretici ve inceleyici aynı kataloğu okur [A1]. Katalogda 150 kural vardır. Her kuralın kimliği, Türkçe başlığı, kategorisi, geçerli süreçleri, varsayılan seviyesi, **nedeni** (ihlal edilirse ne olur), kaynakları, güveni (yüksek/orta/düşük) ve önceliği (küçük sayı döngüde önce denenir) vardır. Önekler aileyi gösterir: GEN genel, REQ gereksinim, FDM, CNC, INJ süreç, PORT port açıklığı, LID kapak, FAS bağlantı elemanı, MNT kutunun sabitlenmesi, PNL panel elemanı, EDGE kart kenarı tutucu, IP sızdırmazlık, RF anten, GEO katı model. Kategoriler: genel, surec, port, kapak, baglanti, montaj, panel, ip, rf, geometri. Kataloğa bağlı olmayan bir bulgu `uncatalogued` işaretini alır. İlkeler:

- **En özgül kural kazanır:** kullanıcı kilidi > malzeme > süreç > genel varsayılan [A1, A2].
- **Düşük güvenli kural engelleyici değildir.** Katalogda düşük güvenli hiçbir kural hata seviyesinde tanımlı değildir; otomatik bir uyarı parçanın yapılamayacağının kanıtı değildir [A14]. Hata seviyesindeki kurallar doğrulanmış bir eşiğe, modelden ölçülen bir geometrik çakışmaya (ör. GEN-STANDOFF-BELOW, FAS-COLLIDE, PORT-CROSS-CLOSED), eksik ya da geçersiz veriye (GEN-INPUT, FAS-TYPE-SIZE, MNT-DATA) ya da kullanıcının açık gereksinimine (REQ-TEMP) dayanır; kontrol edilmemiş kaynaklar bu kurallarda yalnızca bağlam verir.
- **Düzeltme yalnızca ihlale katkı veren parametreye dokunur;** onarım yerel ve açıklanabilir kalır [A5].

Seçilmiş kurallar (tam liste `catalog.js`):

| Kimlik | Konu ve eşik | Kaynak | Düzeltme |
|---|---|---|---|
| GEN-WALL-MIN | Et ≥ `min_wall` (kural dosyası) | [K1], [C1], [F5] | otomatik: `wall` ↑ |
| GEN-STANDOFF-BELOW | PCB altı yükseklik ≥ alttan taşan + 0,2 mm; STEP'ten ölçülen geometrik çakışma denetimi | [M25] ○, [M20] ○ (bağlam) | otomatik: `standoffHeight` ↑ |
| GEN-STANDOFF-GAP | Kart altı hava boşluğu ~`under_board_clearance` (1 mm); bilgi, düşük güven | [M25] ○, [M20] ○ | otomatik: `standoffHeight` ↑ |
| FAS-HOLE-SPREAD | Kart en az 3 noktadan (kullanılan delikler + kenar desteği); yayılım (noktaların sınır dikdörtgeni / kart alanı) ≥ 0,25 ve dışbükey zarfın en dar genişliği / kısa kenar ≥ 0,25 (eşikler V; V2.14, §6.10) | [M57], [M28] ○ | öneri: Kart kenarı tutucu |
| REQ-TEMP | `max_service_temp_c` ≥ en yüksek çalışma sıcaklığı | [M29] ○, [M30] ○, [N8] | öneri: malzeme (anten bölgesi varsa metal önerilmez, karbon katkılı yalnızca başka seçenek yoksa) |
| FDM-WALL-NOZZLE | Et nozul çapının katı | [F1], [F2], [F5], [F9] | otomatik: `wall` bir üst kata |
| FDM-CORNER-NOZZLE | r_i ≥ nozul çapı | [F8] | otomatik: `cornerRadius` ↑ |
| FDM-BRIDGE | Pencere köprüsü ≤ 5 mm geçti, 5–10 mm bilgi, > 10 mm uyarı | [F8], [F16] | öneri: çentik |
| FDM-INSERT-DEPTH | Kör delik ≥ insert boyu + 1 mm | [F17], [F18] | otomatik: `standoffHeight` ↑ |
| CNC-CORNER-TOOL | r_i < Ø/2 + 0,1 (freze seçilmediyse `corner_radius_min`) hata; r_i < 1,3 × Ø/2 uyarı | [C5], [C4], [C8] | otomatik: `cornerRadius` ↑; seçenek: köşeye uyan ve cebi işleyebilen daha küçük freze |
| CNC-CORNER-DEPTH | r_i < derinlik/8 uyarı; r_i < derinlik/4 bilgi | [C4], [C1] | öneri: `cornerRadius` (döngü uygulamaz) |
| CNC-POCKET-DEPTH | Cep derinliği > `max_depth_ratio` × Ø (4 × Ø) uyarı; > 10 × Ø ya da Ø ≤ 1 mm iken > 9,52 mm hata (gövde ve CNC kapak) | [C1], [C18], [C19], [C12] | hatada öneri: gövde cebini ve CNC kapağı birlikte işleyebilen en küçük standart freze (gerekirse yeni iç köşe radyüsüyle); uyarıda öneri: oranı 4 × Ø'ye indiren en küçük standart freze |
| CNC-CUTOUT-TOOL | Port açıklığı (pencerede en ve boy, çentikte en) ≥ Ø; köşe radyüsü ≥ Ø/2 | [C1], [C5], [C12] | yok (ayrı freze ya da büyük açıklık) |
| CNC-TAP-DEPTH | Kör delik ≥ diş boyu + max(0,5·d; 5·P), ek en çok 5·P + 1,5 mm | [C4], [C20] | otomatik: `standoffHeight` ↑ |
| CNC-NUT-POCKET-TOOL | Freze yarıçapı ≤ s/4 − 0,02 mm; aşılırsa freze cebin anahtar ağzından genişse hata (cep yuvarlak, somun dönmeye karşı tutulmaz), değilse somun köşe yayına oturma sınaması: girişim hata, düz kısım < 0,5 mm uyarı, pay bilgi (§8.2) | [C5], [C1] (türetilmiş sınır) | öneri: Helicoil ya da sınırı aşmayan standart freze |
| INJ-DRAFT | `injectionDraft` (§8.3); ön incelemede bilgi, katı modelde doğrulanır | [K5], [K6] | geometride; yetersizse uyarı |
| INJ-CORNER-RADIUS | r_i ≥ max(0,5 t; 0,5 mm), o anki et kalınlığıyla | [K8], [K9], [K7] ○ | otomatik: `cornerRadius` ↑ |
| INJ-BOSS-WALL | Boss eti ≤ 0,6 t | [K4], [K10] | yok; metinde çöküntü önlemi (vida tablosu öncelikli) |
| IP-RIM | Et ≥ kanal genişliği + 2 × yan pay | [M1] | otomatik: `wall` ↑ |
| IP-GROOVE-RADIUS | Kanal iç köşe radyüsü r_i + t/2 − genişlik/2 ≥ 3 × kordon (ideal 6×); IP-RIM geçmeden değerlendirilmez | [M1] | otomatik: `cornerRadius` ↑ |
| IP-CLAMP-PITCH | Conta boyunca en büyük sıkıştırma aralığı ≤ p_max = (384·E·I·d·(ε − ε_min)/q)^¼: kapak kenarı iki vida arasında ankastre kiriş gibi esner, aralık ortasında sıkışma statik bandın altına (%10) inmemeli (V2.11, §9.2) | [M3], [M1], [M46], [M47], [M48] | otomatik: köşe vidalı kapakta kenar boss'ları; port kapağında ara vida, yer yoksa kalın plaka. Öneri: vidalı kapakta köşe vidaları, köşe vidalı kapakta et kalınlığı (`wall` ↑), port kapağında ortadaki port için servis kullanımı |
| IP-ORING | Standart metrik O-ring: iç duvara oturan halka, ISO 3601-1 B iç çap toleransının büyük ucunda bile gerilme ≥ 0, anma gerilmesi ≤ `max_stretch` (varsayılan %5; §9.2); uygun ölçü yoksa kordon yedek yolu, uyarı | [M1], [M31], [M33] | yok (ölçü tablosu ya da kutu ölçüsü) |
| IP-ORING-MAT | O-ring malzemesi: dış ortama dayanıklı ve en yüksek çalışma sıcaklığını karşılayan ilk malzeme; hiçbiri uymazsa uyarı | [M32] | yok |
| IP-PORT-SEAL | IP'de sızdırmazlık yolu "açık" olan port hata (§9.2, IP portları) | [N6], [M2] | öneri: vidalı kapak; varsayılan yol panel ya da rakorsa o |
| IP-PORT-PANEL | Panel ve rakor yolunda duvara eklenen parça ve iç bağlantısı (bilgi); kütüphanede karşılığı olmayan panel yolunda hata | [M35], [M22], [N6] | öneri: panel deliği verisi ("Veri gir"), vidalı kapak |
| PORT-PLUG | IP'de kapaklı portta ön yüz > 1,5 mm içeride ve karşı fiş zarfı bilinmiyor | [M36], [M20] | öneri: fiş ölçüsü (kullanıcı) |
| PORT-PLUG-REACH | Zarfa göre açılan açıklıkta ön yüz derinliği > fiş boyu − kavrama payı (`grip_min` 10 mm, V; ör. USB-C 25 − 10 = 15 mm, microSD kartı 15 − 10 = 5 mm); IP'de hata, değilse uyarı | [M36], [M56], [M20]; microSD dışında fiş boyları ve kavrama payı (V) | öneri: köşe payı ekseni; IP'de servis kullanımı (Anında tasarım kullanıcının seçtiği kullanımı değiştirmez) |
| IP-COVER-FIT | Port kapağı ve iki vidası duvar yüzüne, kanal etine, öteki açıklık ve parçalara çarpmadan yerleşmeli; vida bağlantısı ete sığmalı | [M31], [F17], [C21]; kanal–vida eti [M37] (V) | öneri: üst boşluk (uygulanabiliyorsa) |
| IP-COVER-ORING | Port kapağı kanalına uygun standart O-ring yoksa kordon kalır, uyarı | [M1], [M31], [M33] | yok |
| IP-PORT-USAGE | IP'de portların kullanımı ve sızdırmazlık yolu (bilgi; V2.11, §9.2) | [M2], [M50], [M54], [M55] | port başına kullanım seçimi |
| IP-PLUG-ZONE | Fiş bölgesi: fiş ve kablosu kutunun içinde kalsın diye kavitenin kenar başına uzaması (bilgi) | [M22], [M51], [M52] | yok |
| IP-THERMAL | Kapalı kutuda iç sıcaklık: en yüksek ortam + ΔT (0,21·Q/A + 0,6) ≤ gövde ve kapak malzemesinin sürekli kullanım sıcaklığı; ısı yükü girilmediyse bilgi | [M15], [M53] | yok; metinde gereken dış yüzey ve seçenekler |
| LID-TUBE-WALL | Duvara kapak boşluğundan yakın boru/yastık kırpılır; düzleşen yüzde kalan et < kapak `min_wall` uyarı | [K4], [K1], [F5] | öneri: deliği kullanmama |
| RF-KEEPOUT-METAL | Anten çevresinde 15 mm içinde metal vida, insert, aralayıcı, somun, tabandaki montaj vidası, DIN rayı | [R1], [R3], [R14] | öneri: plastik vida (en yakın metal parça vidaysa), en yakın metal parçanın deliğini kullanmama (ayrı seçenekler) |
| RF-METAL-BODY | İletken gövdede iç anten (hata); kapak RF geçirgense bilgi; adıyla tanınan RF parçası yoksa addan bağımsız bilgi (V2.11, §10.2) | [R8], [R14], [R4] ○ | öneri: RF geçirgen kapak (kullanıcı kapak malzemesi seçmediyse), panel SMA |
| RF-LOSSY-MATERIAL | Karbon elyaf dolgulu malzeme (PA-CF, PETG-CF) anten bölgesinde | [R16] ○, [R8] | yok; metinde öneri |
| GEO-* | Katı model sonrası kenar işlemi ve kurulum (§6.7) | §7 | geri düşüş ve raporlama |

### 6.2 Bulgu ve seviyeler

Her bulgu şunları taşır: kararlı kimlik (kural + odak parça + rakamları atılmış metnin özeti; yeniden üretimde aynı kalır, muafiyetler buna bağlanır), kural kimliği, seviye, kategori, parça (gövde, kapak, klips, tümü), başlık, mesaj, ölçülen değer, sınır, karşılaştırma işleci ve birim, katalogdan neden, kaynak ve güven, düzeltme (parametre, hedef, etiket; otomatik ya da öneri), varsa düzeltme seçenekleri (`fixes`, ilki düzeltmenin kendisi), odak (3B'de vurgulanacak bileşen), muafiyet ve otomatik düzeltildi işareti; kapak INJ-DRAFT bulgusu ayrıca yüzey başına sınırları (`limits`: plaka, dil, boru, kart baskı dili) taşır. Mesajın ilk cümlesi tek başına anlaşılır: ne, nerede, ne kadar [A14]. Örnek: "USB-C açıklığı yanındaki duvar 0,9 mm; ABS için alt sınır 1,2 mm." Sonraki cümleler nedeni ve çözümü verir; dil yansızdır ve yapıcı bir çözüm önerir [A24]. Seviye renkle birlikte simge ve metinle gösterilir.

| Seviye | Sabit anlamı | Tasarım durumuna etkisi | Dayanak |
|---|---|---|---|
| **Hata** | Parça tasarlandığı hâliyle yapılamaz ya da fiziksel çakışma vardır. | "Üretime uygun değil"; döngü bulgularında açık hata varken katı model kendiliğinden kurulmaz. | Protolabs gerekli değişiklik [A15]; Fictiv kırmızı [A18] |
| **Uyarı** | Yapılabilir; kalite, maliyet ya da montaj riski var. Mesaj, göz ardı edilirse ne olacağını söyler. | "Uyarılarla hazır". | Protolabs öneri niteliğinde [A15]; Fictiv turuncu [A18] |
| **Bilgi** | Süreç notu, karar kaydı, ölçü bilgisi. | Yok; otomatik düzeltmesi olan bilgi skora 1 puan katar. | — |
| **Geçti** | Denetim çalıştı, koşul sağlandı. | Neyin denetlendiğini gösterir. | NX DFM Advisor [A20]; SARIF [A13] |

### 6.3 Otomatik düzeltme, öneri, kilit, muafiyet

**Otomatik düzeltme**, işlevi, malzeme listesini ve görünüşü değiştirmeyen, yalnızca zarfı ya da boşlukları büyüten güvenli bir adımdır [A3]. Yalnızca beş parametrenin **artışı** otomatik uygulanır: `wall`, `pcbClearance`, `topClearance`, `standoffHeight`, `cornerRadius`. Bir düzeltmenin otomatik sayılması için sayısal olması, `auto: false` taşımaması, anahtarın kilitli olmaması ve değeri artırması gerekir; hedef 0,05 mm'ye yukarı yuvarlanır; hedefi üst sınırın (et 12, PCB boşluğu 10, üst boşluk 60, PCB altı 60, köşe radyüsü 30 mm) üstünde kalan düzeltme aday olmaz ve kullanıcı kararına kalır. Bir geçişte her parametreye tek düzeltme uygulanır; aynı parametre için birden çok istek varsa gerekli en büyük artış seçilir, çünkü en büyük değer tüm alt sınırları birlikte karşılar [A3].

**Öneri**, işlevi, uyumu ya da görünüşü değiştirebilecek her şeydir: vida boyutu, tipi ya da malzemesi, insert tipi (ör. Helicoil), freze çapı, kapak bağlantı yöntemi, port biçimi (çentik), panel elemanı eklemek, bir deliği kullanmamak, malzeme, `auto: false` işaretli sayısal düzeltmeler (ör. CNC-CORNER-DEPTH). Öneriler döngüde uygulanmaz; mühendis "Uygula" ile birini seçerse döngü baştan çalışır. Anında tasarım (§6.10) bu önerileri adaylar üzerinde kendisi dener. Birden çok seçeneği olan bulguda (ör. CNC-NUT-POCKET-TOOL: Helicoil ya da Ø2,5 mm freze) her seçenek ayrı düğmedir. Yanıtlar Protolabs'ın üç yönlü yapısına karşılık gelir [A16]: uygula, gerekçeyle muaf tut, açık bırak.

**Otomatik düzeltildi işareti.** Döngünün değiştirdiği bir kuralın yalnızca artık geçen bulguları "otomatik düzeltildi" işaretini alır; kuralın açık ya da geçen hiçbir bulgusu kalmadıysa "Otomatik düzeltildi: …" metinli bir geçti kaydı eklenir. Açık kalan bulgu hiçbir zaman otomatik düzeltilmiş sayılmaz.

**Kilit.** Kullanıcının elle yazdığı her parametre kilitlidir ve `.ikra.json` içinde saklanır. Döngü kural varsayılanlarının kilitli değerlerle güncellenmiş hâliyle başlar ve kilitli değeri hiç değiştirmez; kilitli parametreye dokunan düzeltme uygulanmaz ve bulgu açık kalır; bulgu hata ya da uyarıysa durma nedeni "kullanıcı kararı" olur. Böylece motorun bulduğu bir değer kalıcı bir "elle girilmiş" değere dönüşmez. Bir otomatik düzeltmenin "Geri al" düğmesi parametreyi önceki değerinde kilitler. Süreç ya da malzeme değişince kilitler korunur. Kilit bilgisi olmayan eski projelerde yalnızca döngünün değerinden büyük ya da kural varsayılanından küçük değerler elle girilmiş sayılır; eski projeler bu yüzden değişmeden açılır.

**Muafiyet.** Hata ve uyarılar gerekçe yazılarak muaf tutulabilir; gerekçe boşluklar dışında en az 3 karakter olmalıdır, daha kısa gerekçeli kayıt yok sayılır. Muaf bulgu skora ve duruma katılmaz, ayrı sayılır ve raporda, proje dosyasında ve teknik resimde gerekçesi ve tarihiyle "muaf" olarak kalır [A13]; kuralı kapatmaz, yalnızca o bulguyu kapsar [A1]. Muafiyet bulgunun kararlı kimliğine bağlıdır. Kimlik rakamları attığı için ölçülen değer değişince muafiyet aynı bulguya bağlı kalır; bu yüzden muafiyet verilirken ölçü ve sınır da kaydedilir (`measured`, `limit`, `op`, `unit`). Ölçü ya da sınır kuralın yönüne göre kötüleşirse (≥ kuralında ölçü küçülür ya da sınır büyürse, ≤ kuralında ölçü büyür ya da sınır küçülürse) ya da birimi değişirse muafiyet bulguyu örtmez: bulgu yeniden açılır, muafiyet eşleşmeyenlerde "ölçü kötüleşti" notuyla, sınır da değiştiyse "sapma kötüleşti" notuyla (ör. REQ-TEMP'te gereksinim 105 °C'den 120 °C'ye çıkınca `100 °C < 105 °C → 100 °C < 120 °C`), birim değiştiyse "ölçü birimi değişti" notuyla görünür (`review.js waiverWorsened`, `applyWaiver`). Parmak izi aynı kaldığı hâlde sınırı değişen bulgular gereksinim sıcaklığı (REQ-TEMP) ve derinliğe bağlı köşe radyüsü (CNC-CORNER-DEPTH) gibi kurallardır. Ölçü kaydı olmayan eski muafiyetlerde bu denetim yapılmaz, sınır kaydı olmayanlarda yalnızca ölçü denetlenir. Hiçbir bulguyla eşleşmeyen muafiyetler (sorun giderilmiş ya da bulgu metni değişmiş) "Eşleşmeyen muafiyetler" altında gerekçeleriyle listelenir ve yeni bir sorunu sessizce örtmesin diye başka bulguya aktarılmaz; yalnızca katı modelde üretilen bulguların muafiyetleri model güncel değilken listelenmez. Muaf bir hata katı modelin kendiliğinden kurulmasına izin verir. Engelleyici bir bulguyu muaf tutmak üretilebilirlik sorumluluğunu gerekçeyi yazan mühendise devreder; önerilmez.

### 6.4 Skor ve döngü

```
S = 1 000 000 · E + 1 000 · U + B
E: açık hata, U: açık uyarı, B: otomatik düzeltmesi olan açık bilgi (muaflar hariç)
```

Ağırlıklar skoru uygulamada sözlük sırasına çevirir: tek hata 999 uyarıdan ağırdır, bilgi yalnızca eşitliği bozar [A11]. Yeni bulgu doğuran her adım reddedilmez; toplam skor düşüyorsa daha hafif bir bulgu pahasına daha ağırını gideren adım kabul edilir.

```
P ← kural varsayılanları ⊕ kilitli değerler;  D ← incele(üret(P));  S ← skor(D)
T ← ∅ (tabu);  H ← {özet(P)};  kabul ← 0;  geçiş ← 0
sürekli:
  A ← D'deki muaf olmayan bulguların düzeltmeleri: beş parametreden biri, kilitsiz, auto ≠ false,
      hedef = yukarı 0,05 mm'ye yuvarlı değer, P[anahtar] < hedef ≤ SINIR[anahtar], (kural, anahtar, hedef) ∉ T
  A boşsa: çık
  kabul ≥ 8 ya da geçiş ≥ 24 ise: dur → max-iter
  geçiş ← geçiş + 1
  toplu ← her anahtar için en büyük hedef (eşitlikte küçük öncelik numarası, sonra ağır seviye);
          sıra et → köşe radyüsü → PCB boşluğu → üst boşluk → PCB altı; değişen anahtarın akış aşağısı
          (et: diğer dördü; köşe radyüsü: PCB boşluğu; üst boşluk: PCB altı) bu geçişe alınmaz
  özet(P ⊕ toplu) ∈ H ise: salınım işareti; değilse S' < S ise toplu kabul
  (tek üyeli toplu reddedilirse o aday T'ye girer)
  kabul yoksa: A'yı seviye, öncelik, parametre sırası, büyük hedef önce, kural kimliği sırasıyla dene;
               aynı (anahtar, hedef) bir kez, geçiş başına en çok 6 hesap;
               S'yi kesin düşüren ilk aday kabul; düşürmeyen ve salınım yapan adaylar T'ye
  kabul yoksa: sürdür (yeni aday kümesiyle)
  toplu kabulde bedavacı ayıklama: kendi bulgusu iyileşmeyen üye çıkarıldığında S artmıyorsa
               üye geri alınır ve T'ye girer ('etkisiz')
  P, D, S ← kabul edilen;  H ← H ∪ {özet(P)};  kabul ← kabul + 1
çıkışta: açık hata/uyarıların hiçbirinde düzeltme kalmadıysa → converged
         son geçiş reddedildi ve bekleyen düzeltmelerden biri T'deyse → stalled (salınım işaretliyse oscillation)
         aksi hâlde → needs-user
```

Adaylar tam belirlenimci sıradadır; rastgelelik ya da zamana bağlı adım yoktur ve aynı girdi aynı sonucu verir. Birleşik deneme skoru düşürmezse adayların tek tek, aynı anahtarın başka kurallardan gelen küçük hedefleri de dahil denenmesinin nedeni, saf açgözlü onarımın her girdide başarılı olmamasıdır: asansör tasarımı VT denemelerinde olası girdilerin yarısından fazlasında başarısız olmuştur [A6]. Her değişiklik kaydı tur numarasını, kuralı, parametreyi, önceki ve yeni değeri ve tetikleyen bulgunun ölçülen değerini, sınırını, işlecini ve birimini taşır; her ret kaydı ayrıca nedenini (`no-gain` bulguları azaltmadı, `oscillation` önceki duruma döndü, `no-effect` etkisi olmadı) ve doğuracağı yeni hata ve uyarı kurallarını taşır.

### 6.5 Sonlanma güvenceleri

1. **Tur sınırı.** En çok 8 kabul edilen geçiş ve 24 geçiş (kabul + ret); geçiş başına en çok 7 hesap (toplu deneme ve ardından ya en çok 6 tekli deneme ya da en çok 2 bedavacı denemesi; bağımlılık blokları nedeniyle toplu geçişte en çok iki anahtar bulunur). ESLint düzeltme turlarını 10 ile sınırlar [A3]; süreç araştırmaları 3–5 tur önerir. 8, tarayıcıda milisaniye mertebesinde süren turlar için düşük maliyetli bir üst sınırdır.
2. **Kesin azalan skor.** S negatif olmayan bir tam sayıdır ve kabul edilen her geçiş onu en az 1 azaltır.
3. **Tek yönlü, sınırlı düzeltmeler.** Yalnızca artış vardır, hedefler 0,05 mm ızgarasındadır ve her parametrenin üst sınırı vardır (§6.3); tek yönlü adımlar sonlu bir kümede sabit noktaya ulaşır [A10]. Sınırın üstündeki bir hedef aday olmaz ve kullanıcı kararına kalır.
4. **Tabu.** Reddedilen (kural, anahtar, hedef) üçlüsü aynı çalıştırmada yeniden denenmez; aynı kuraldan gelen daha büyük bir hedef yeniden aday olabilir.
5. **Durum özeti.** Daha önce görülen bir parametre durumu yeniden hesaplanmaz ve salınım olarak kaydedilir; artışlar tek yönlü olduğundan bu, kuramsal varsayımı bozabilecek bir uygulama hatasına karşı ikinci emniyettir [A4].
6. **Önbellek.** Son 8 sonuç girdinin anahtarıyla (kural dosyası, analiz, kilitler, muafiyetler, seçenekler, freze çapı) saklanır; dönen sonuç her zaman derin kopyadır, çağıranın sonuca yazdıkları önbelleği bozmaz.

Bu gerekçe veri akışı analizindeki sabit nokta sonucuna dayanan bir benzetmedir; yayımlanmış bir DFM sonucu değildir.

### 6.6 Durma nedenleri ve tasarım durumu

| Durma nedeni | Anlamı | Mühendise düşen |
|---|---|---|
| `converged` Yakınsadı | Otomatik aday kalmadı ve açık hata ya da uyarıların hiçbirinde uygulanmamış düzeltme yok. Düzeltmesi hiç olmayan açık bulgu kalabilir. | Kalan bulguları değerlendirmek. |
| `needs-user` Kullanıcı kararı | Açık bir hata ya da uyarının düzeltmesi var ama döngü uygulayamaz: anahtar kilitli, düzeltme yalnızca öneri, sayısal değil, üst sınırın üstünde ya da daha önce reddedilmiş. | Öneriyi uygulamak, kilidi kaldırmak ya da muaf tutmak. |
| `stalled` İlerleme yok | Son geçişte tüm adaylar reddedildi, aday kalmadı ve bekleyen düzeltmelerden en az biri reddedilmiş. | Birbirini engelleyen bulguları "Denendi, uygulanmadı" listesinden incelemek. |
| `oscillation` Salınım | Aynı durum, son geçişte önceki bir duruma dönen aday da vardı. | Çatışan kural çiftini incelemek; parametrelerden birini kilitlemek. |
| `max-iter` Tur sınırı | 8 kabul ya da 24 geçiş doldu. | Raporu incelemek; gerekirse değer kilitleyip yeniden çalıştırmak. |

| Durum | Arayüz / pafta | Koşul |
|---|---|---|
| `ready` | Hazır / ÜRETİME HAZIR | Açık (muaf olmayan) hata ve uyarı yok. |
| `advisories` | Uyarılarla hazır / UYARILARLA HAZIR | Açık hata yok, en az bir açık uyarı var. |
| `blocked` | Üretime uygun değil / ÜRETİME UYGUN DEĞİL | En az bir açık hata var. |

Durma nedeni ile durum ayrı bilgilerdir: döngü "kullanıcı kararı" ile durup tasarım "üretime uygun değil" kalabilir. Model her durumda gösterilir, ancak açık hata varken "nihai" ya da "üretime hazır" etiketi verilmez [A17].

### 6.7 Katı model ve son inceleme

Kenar işlemleri tasarımda hesaplanır (`treat.js treatmentFor`, sürüm 2), katı model kurulurken uygulanır ve her biri ayrı denenir. OCCT bir radyüs, pah ya da çıkma açısını uygulayamazsa işlem basamaklı olarak küçültülür (r, 0,6 r, 0,3 r, radyüste 0,5 r pah) ve sonunda atlanır; kenar düz geometride kalır. Bir özelliğin Boole işlemi başarısız olursa o özellik işlemsiz geometriyle denenir, o da olmazsa model özelliği olmadan kurulur. Bütün bir parça işlemli kurulamazsa yalnız o parça eski (işlemsiz) yöntemle yeniden kurulur. Politika hesaplanamazsa model işlemsiz kurulur ve GEO-TREAT bilgisi verilir. Gerçekleşen katı, sayısal plandan Boole kenar durumlarında ayrışabileceği için niyet edilen parametrelerden bağımsız denetlenir [A22].

**İşlem raporu (sözleşme A, sürüm 2).** İşçi her parça için satırlar yazar: `{ part, key, feature, kind, size, applied, unit, ok, limited, count, rule, note }`. Aynı parça + anahtar + sonuç birleştirilir (`count`); bir anahtarda farklı sonuçlar varsa ilk sonuç anahtarı korur, diğerleri `<anahtar>.limited` ya da `<anahtar>.failed` satırıdır. Satırın `rule` alanı sözleşme B'deki katalog kimliklerinden biridir: GEO-EDGE-BED, GEO-EDGE-BREAK, GEO-FILLET-INNER, GEO-FILLET-OUTER, GEO-LEADIN, GEO-HOLE-ENTRY, GEO-BOSS, GEO-DOGBONE, GEO-GROOVE, GEO-CORNER-CONCAVE, INJ-DRAFT, INJ-SIDE-ACTION, GEO-TREAT, GEO-BUILD. `review.js reviewBuild` satırları şöyle bulguya çevirir:

| Satır | Anlamı | Bulgu |
|---|---|---|
| `kind: 'info'` | ayırma çizgisi, ofset, gömme, kaydırma, kapalı pencere notları | yok sayılır, işlem sayılmaz |
| `kind: 'build'`, `ok: false` | parça işlemli kurulamadı, eski yöntemle kuruldu | GEO-BUILD hata |
| `kind: 'boolean'` | `size` istenen, `applied` kurulan öğe sayısı | `ok: false` → GEO-BUILD hata (eksik öğeler); `limited` → bilgi (bazı öğeler işlemsiz geometriyle) |
| `size = 0` | işlem istenmemiş | yok |
| `size > 0`, `applied ≤ 0` | uygulanmadı (`ok` bayrağından bağımsız) | uyarı, satırın kuralıyla |
| `ok`, `limited` (0 < applied < size) | küçültülmüş ölçüde uygulandı | bilgi: "istenen X yerine Y uygulandı (neden)" |
| `ok`, tam | tam ölçüde uygulandı | tek GEO-TREAT geçti özetinde sayılır |
| CNC dikey içbükey köşe (`corner.concave`, `pad.concave`, `ear.concave`), uygulanan < Ø/2 | bu köşe seçili frezeyle işlenemez | uyarı; mümkünse "Ø… mm freze seç" önerisi |
| Enjeksiyon çıkma açısı satırları | parça başına toplu değerlendirme | tek INJ-DRAFT bulgusu (geçti ya da uyarı) |

Sürüm 1 raporunda `ok: false` ve `applied > 0` olan satır sınırlı uygulama sayılır. Enjeksiyon gövdesinde `draft.outer`, `draft.pocket` ve kart kenarı desteklerinin `pad.draft` satırları ön incelemedeki gövde sınırıyla, enjeksiyon kapağında tüm çıkma açısı satırları kendi yüzey sınırıyla karşılaştırılır (plaka yan yüzü, dil ve dil uç yüzleri `lip.end.draft`, vida boruları, kart baskı dilleri `presser.draft`; §8.3). Kapak vida geçiş delikleri düz maça pimiyle açılır ve açı satırı yoktur. Sınır bulunamazsa 1° alınır ve metinde belirtilir, hiçbir zaman 0° alınmaz; işlem raporu yoksa INJ-DRAFT "doğrulanamadı" uyarısıdır. Enjeksiyon kulaklarına açı verilmez: rapor INJ-SIDE-ACTION satırını "uygulanamadı" yazar ve uyarı doğar (ters açı; yan maça ya da kademeli ayırma çizgisi gerekir).

**Birleştirme.** Son inceleme bulgularının kimlikleri ayrı önekle üretilir ve ön incelemeyle hiç çakışmaz. `mergeBuildFindings` döngü bulgularına son inceleme bulgularını ekler, katı modelde INJ-DRAFT sonucu olan parçanın (gövde ya da kapak) ön incelemedeki INJ-DRAFT bilgi satırını düşürür ve sayımları ile durumu yeniden hesaplar. Arayüzün birleşik incelemesi: gereksinim bulguları (REQ-TEMP) + döngü bulguları + model güncelse son inceleme. Model güncel değilse karar ön inceleme kararıdır ve öyle etiketlenir.

### 6.8 Arayüz akışı

Üst çubuktaki adım çubuğu üç adımı gösterir: **Kart → Üretim ve sabitleme → Kutu** (V2.7). Her adım simge ve gizli metinle durumunu bildirir: ✓ tamam, ! uyarı, × hata, çalışıyor, bekliyor. Eski yedi aşamanın işleri bu adımlara dağılır:

- İnceleme döngüsü, Katı model ve Son inceleme, Gelişmiş görünümün Kontrol panelinde açılır bölümlerdir.
- Çıktılar, 3. adımın alt çubuğu ile "Dosyalar ve rapor" kartıdır.

Görünüm düzeyi (Temel / Gelişmiş) yalnızca neyin gösterildiğini değiştirir (`web/js/ui-mode.js`, `<html data-mode>`); tasarım durumu, geri alma geçmişi ve seçili adım değişmez. Her düzenlemeden sonra döngü çalışır; döngü bulgularında açık hata yoksa katı model 500 ms sonra yeniden kurulur, aynı anda tek oluşturma çalışır ve en son değişiklik kazanır. Açık hata varken model kendiliğinden kurulmaz; "Hatalara rağmen oluştur" onay ister. Güncel olmayan model görünümde "Model güncel değil" etiketiyle gösterilir.

**Kontrol listesi (Temel, 3. adım).** 3. adımda üç öğe gösterilir:

- durum başlığı (`boxStatus`);
- karar çipleri (`summaryChips`);
- kontrol listesi (`buildChecklist`, `web/js/checklist.js`).

Listede iki tür satır vardır:

- **Sorun satırları:** açık hata ve uyarılar. Aynı kural ve düzeydekiler tek satırda toplanır ("ve N yerde daha").
- **Üç cevap satırı:**
  - kart sığıyor mu: her yandaki boşluk ve en yüksek parça ile kapak arası; düzeyi sığma ve takma kurallarının (`FIT_RULES`; V2.7.2'den beri duvardan geçen parçanın takma yolu PORT-INSERT ve PORT-CROSS-CLOSED da) açık bulgularının en kötüsüdür;
  - toleranslar: kapak boşluğu ve delik telafisi;
  - montaj yerleri: kulak sayısı ve vidası, tabandan vida, DIN klipsi ya da serbest.

Sorun satırında düzeltmenin ilk seçeneği ve "Göster" bulunur; düzeltmesi olmayan bulguda "Gelişmiş'te düzenle" bulunur. Bu düğme Gelişmiş'e geçer, ilgili kartı açar ve odaklar. 3B görünümün durum etiketindeki sayı en kötü düzeyin sayısıdır, Gelişmiş'teki Kontrol rozetiyle aynıdır.

**Kontrol paneli (Gelişmiş).** Karar bandı (Hazır / Uyarılarla hazır / Üretime uygun değil, sayımlar, ön ya da son inceleme), döngü günlüğü ve durma nedeninin açıklaması, "Otomatik düzeltmeler" (önceki → yeni değer, kural, tur ve tetikleyen ölçü; "Geri al" değeri önceki hâlinde kilitler), "Denendi, uygulanmadı" (ret nedeni ve doğuracağı bulgular). Bulgular seviyeye, sonra kategoriye göre gruplanır; aynı kural, seviye ve kategorideki tekrarlanan bulgular tek grup kartında toplanır. Her kartta seviye simgesi, başlık, kural kimliği, parça, ölçülen değer ile sınırın karşılaştırması, mesaj ve "Neden?" altında katalog gerekçesi, kaynak bağlantıları ve güven bulunur. Eylemler: **Uygula** (her düzeltme seçeneği ayrı düğme), **Göster** (PCB bileşenine ya da gövde, kapak, klipse odaklanır), **Muaf tut** (gerekçe penceresi, en az 3 karakter), **Muafiyeti kaldır**. Ayrıca "Muaf tutulanlar", "Eşleşmeyen muafiyetler" ("Kaldır", "Tümünü kaldır"), "N kontrol geçti" ve Son inceleme bölümü ile "Dosyalar ve rapor" kartında "Kenar işlemleri" tablosu (parça, özellik, istenen, uygulanan, Tam / Sınırlı / Uygulanamadı) bulunur. Döngünün durumu ve yaptığı değişiklikler görünür, her değişiklik geri alınabilir [A25]; ayrıntı en çok iki kademede açılır (kart, "Neden?") [A26]; bulgular için onay penceresi yalnızca engelleyici durumlarda (açık hatayla oluşturma ve indirme) açılır [A24].

**Otomatik ve Kilitli.** Her parametre alanı "Otomatik" ya da "Kilitli" rozeti ve kilit düğmesi taşır; alana değer yazmak kilitler (Esc yazmayı iptal eder, kilitlemez). Alanın altında döngünün değiştirdiği değer ya da kilit nedeniyle uygulanmayan kural önerisi yazılır. CNC'de "Freze takım çapı" alanı da kilit, geri alma ve "Tüm kilitleri kaldır" kapsamındadır.

**Anında tasarım.** 2. adımın birincil "Kutuyu tasarla" düğmesi kart yüklenince etkindir. Kartın kuralları henüz inerken de (ilk açılış) basılabilir: düğme "Tasarlanıyor…" gösterir ve kurallar inince çalışır; basış kaybolmaz. Kesikli kararları arar, uygular ve 3. adımı açar. Kullanıcı 3. adıma doğrudan gelirse ve kararlar varsayılandaysa, aynı düğme bir şeritte durur: "Bu kutu varsayılan kararlarla…". Şerit, proje dosyasından açılan tasarımda gösterilmez. Karar raporu Gelişmiş görünümde 3. adımın başındadır (§6.10).

**3B önizleme.** Önizleme yalnızca görseldir; katı modele, malzeme listesine, teknik resme ve hesaplara girmez. *Malzeme görünümü:* gövde ve DIN klipsi gövdenin, ayrı malzeme seçildiyse kapak kendi malzemesinin varsayılan görünümüyle çizilir (`web/rules/appearance.json`, `web/js/surface.js`). Renk polimerin katkısız (doğal) rengidir; karbon fiber katkılılar siyah, alüminyum metaldir; PC ve PMMA doğal hâlinde saydam, PETG, PP ve PEI yarı saydamdır (tabloda opaklık olarak kayıtlı). Doğal rengi kaynakta okunanlar POM-C, PEEK, PA 6, PA 66 ve PTFE [V1]–[V5], PC, PMMA ve PEI'dir [V6]; diğer renkler ile tüm opaklık ve parlaklık değerleri temsilîdir (filaman ve levha rengi tedarikçiye göre değişir). Üretim yönteminin yüzeyi gölgelendiricide parça koordinatından desen olarak eklenir: FDM'de kural setinin katman yüksekliğinde yuvarlak katman izi (yatay yüzlerde iz yoktur), alüminyumda parça ekseni boyunca fırça izi ve iri iz kümeleri, enjeksiyonda ince kalıp dokusu, CNC plastikte düz yüzey. Desen, periyodu beş pikselden kısalınca zayıflar ve iki pikselde tamamen söner; yakından görünür, uzaktan titremez ve hare yapmaz. Görünüm temadan bağımsızdır; tablo yüklenemezse ya da kayıt yoksa tema rengine dönülür. Kenar çizgisi açık malzemede koyu, koyu malzemede açıktır. *Şeffaflaştır* kapalıyken kutu her malzemede opaktır; açıkken opaklık en çok 0,32'dir, doğal hâli daha saydam bir malzeme kendi değerinde kalır (`web/js/view-rules.js`). *Kılavuzlar* (PCB ve zarf kutuları, montaj deliği işaretleri) yalnız kart gösterilirken (1. adımda ya da kutu henüz yokken) açık, kutu gösterilirken kapalı başlar; Gelişmiş'teki Kılavuzlar düğmesi (G) yalnızca o anki bağlamın ayarını değiştirir. *Patlatılmış görünüş* (`web/js/explode.js`): parçalar montaj sırasıyla katman katman ayrılır. Taban sabittir; burç ve aralayıcı, kart, kart pulu, kart vidası, O-ring (V2.8), kapak, kapak pulu ve kapak vidası yukarı; aralayıcının alttan vidası ve alttan cebe giren somun aşağı, DIN klipsi bunların ve tabanın altına; kare somun yuvasının açıldığı yöne, panel elemanları dış yöne ayrılır (kapaktakiler kapakla birlikte). Her katman tek ofsetle ayrılır; bir parça kendinden önce yerleşmiş ve XY'de örtüşen her parçanın bir boşluk üstünde durur, pul ve vida kartın levhasına göre dizilir. Boşluk gövde ve kapak yüksekliğinin %12'sidir (2,5–10 mm). Geçiş 450 ms sürer (hareket azaltma tercihinde anlık); patlatılmış hâl ekrana sığmazsa görünüm sığdırılır; bağlantı ve panel elemanlarının montaj yolu kesik çizgiyle gösterilir. Katı model patlatılmışken yenilenirse patlatılmış kalır.

**Geri alma.** 50 adımlık geri al / yinele (Ctrl+Z, Ctrl+Y, Ctrl+Shift+Z); düzeltme, muafiyet, geri alma ve silme işlemleri "Geri al" düğmeli bildirimle duyurulur.

**Çıktı kapısı.** Model güncel değilse (oluşturuluyor, oluşturma başarısız, tasarım geçersiz ya da açık hata var) STEP, STL, montaj STEP'i ve teknik resim indirilemez ve nedeni yazılır. Karar "Üretime uygun değil" ise indirmeden önce açık hatalar listelenir ve onay istenir ("Vazgeç", "Hataları göster", "Yine de indir"); malzeme listesi (CSV) güncel model gerektirmez ama aynı onaydan geçer.

### 6.9 DFM rapor paftası

İnceleme varsa teknik resim setine "DFM İnceleme Raporu" paftası (sözleşme C) eklenir; çizim paftalarıyla aynı çerçeve ve anteti taşır, ölçek "—" yazılır ve taşan tablolar başlığı yinelenerek yeni paftada sürer. İçerik: karar kutusu (ÜRETİME HAZIR / UYARILARLA HAZIR / ÜRETİME UYGUN DEĞİL), beş sayım hücresi (hata, uyarı, bilgi, uygun, muaf), döngü satırı (inceleme turu, otomatik düzeltme sayısı, durma nedeni), oluşturma zamanı ve sürüm, otomatik düzeltmeler (kural, parametre, değişim, açıklama ve "Neden: ölçülen …, gerekli …"), reddedilen düzeltmeler, açık bulgular (hata, uyarı, bilgi; kural kimliği, parça, ölçülen / sınır ve kaynak numaraları), muaf bulgular ve gerekçeleri, uygun kontrol sayısı, numaralı kaynak listesi ve her paftada sorumluluk notu. Sayımlar ve karar listelenen bulgulardan yeniden türetilir; verilen karar yalnızca ağırlaştırılabilir, tablo ile karar kutusu hiçbir zaman çelişmez.

### 6.10 Anında tasarım

Üretim yöntemi, malzeme ve gereksinimler girildikten sonra kalan kesikli kararları mühendis yerine verir (`web/js/dfm/instant.js`). Amaç ön incelemede açık hata ve uyarı bırakmayan tasarımdır; bulunamazsa en az hatalı, eşitlikte en az uyarılı olan seçilir. 2. adımın "Kutuyu tasarla" düğmesi (ve 3. adımdaki şeridin aynı düğmesi) çalıştırır. Ayrıntılı seçimler kaldırılmaz: sonuç tek adımda uygulanır, tek "Geri al" ile döner ve her karar sonradan kartlardan değiştirilebilir.

**Kararlar.** Arama yalnızca aşağıdaki kararları değiştirir. Başlangıç (kök) tasarımda hepsi varsayılandadır; kullanıcının bu kararlarda daha önce yaptığı seçimler de yeniden değerlendirilir. Sayısal ölçüleri her adayda döngü ayarlar (§6.4).

| Karar | Varsayılan | Düzeltme anahtarı |
|---|---|---|
| Montaj delikleri | hepsi | `holeOff` |
| Kapak bağlantısı, köşe vidası ekseni | vidalı, otomatik | `lidMode`, `cornerAxis` |
| Geçme kancası tipi ve sayısı | sökülebilir, otomatik | `snapRelease`, `snapCount` |
| Vida tipi, boyutu, boyu, malzemesi, pulu | ISO 7045, otomatik, otomatik, otomatik, yok | `screwType`, `screwSize`, `screwLength`, `screwMaterial`, `washer` |
| Gövde tarafı (burç, somun, aralayıcı) | süreç kuralı | `insertType`, `nutType`, `standoffType` |
| Kapak geçmesi, kart kenarı tutucu, kulak ekseni | normal, otomatik, otomatik | `fitLid`, `edgeHold`, `mountAxis` |
| Kulak sayısı, montaj vidası (V2.7) | o anki sabitleme seçimi (yeni kartta 4 kulak, M4) | `mountCount`, `mountSize`; yalnızca bir kural uyarısının düzeltmesi önerirse |
| Freze çapı (CNC) | kural dosyası değeri | `toolDiameter`; elle yazılmışsa değişmez |
| Port biçimi; kapalı bırakılmış ama duvardan geçen port | otomatik | `portStyle`; `portEnable` (PORT-CROSS-CLOSED hatası) |
| Açıklığın karşı fiş zarfına göre açılması; duvarı geçen kapaklı konnektörün kutunun içine alınması (V2.9) | konnektör kesiti; duvarı geçer | `portPlug` (PORT-RECESS önerisi, IP dışında); `portEnclose` (PORT-INSERT önerisi, IP'de) |
| Kaydırma payı: kaydırarak takma yolunu kesen duvarın uzatılması (V2.10) | uzatma yok | `insertRoom` (PORT-INSERT önerisi, IP'de yolu kavite duvarı ya da köşe boss'u kesiyorsa; değer kenar ve uzatma, ör. +X duvarı 0,3 mm) |
| Port kullanımı (V2.11, §9.2) | varsayılan kullanım | `portUsage`; yalnız kullanıcının kullanımını seçmediği portta |
| Kenar payı: kapak, rakor ya da panel parçası sığsın diye kavitenin bir kenarda uzaması (V2.11) | uzatma yok | `sideRoom` (IP-COVER-FIT, PNL-AUTO-FAIL önerisi; iki uçtan taşan kapakta iki kenar birlikte) |
| Kapak malzemesi: iletken gövdede iç anten için RF geçirgen kapak (V2.11) | gövdeyle aynı | `lidSel` (RF-METAL-BODY önerisi; kullanıcı kapak malzemesi seçtiyse değişmez) |
| Döngünün uygulamadığı sayısal öneri (`auto: false`, ör. CNC-CORNER-DEPTH radyüsü) | — | kilitli değer olarak; kullanıcının kilitlediği ölçüye dokunulmaz |

Korunanlar: süreç ve malzeme, kapak malzemesi, IP seviyesi, sıcaklık gereksinimi, kutunun sabitlenme tipi (kulak, tabandan vida, DIN ray, serbest), panel elemanları, toleranslar, kullanıcının kilitlediği ölçüler, elle yazılmış freze çapı, port girdileri (ek pay, fiş gövdesi ve kayması, elle açıklık, açık/kapalı), IP'de kullanıcının seçtiği port kullanımları ve senaryo (`usageAll`), panel/rakor ayarları ve muafiyetler; muaf bulgu açık sayılmaz. Ölçü ya da gereksinim isteyen düzeltmeler (fiş ölçüsü ve panel deliği verisi `portEdit`, panel elemanı `panelAdd`, malzeme, sabitleme tipi) kullanıcıya kalır. Kullanıcının seçtiği kullanıma dokunan `portUsage` düzeltmesi denenmez; kalan bulgunun nedeni "kullanıcı kararı gerekir (seçilen port kullanımı korunur)" olarak yazılır (V2.11). Aramanın seçtiği kullanım port girdisine yazılır; sonraki aramada kullanıcının seçimi gibi korunur.

Kulak sayısı (`mountCount`) ve montaj vidası (`mountSize`) o anki seçimden başlar; aday tasarımda `null`, seçimin korunması demektir. İkisi de ancak bir uyarının düzeltmesiyle değişir; yeni bir boyutlandırma sezgisi yoktur:

- **2 kulak (duvar ortasında):** MNT-EARS'teki "duvar dört kulak için kısa" uyarısı önerir. MNT-EAR-CONFLICT de aynı düzeltmeyi önerir: öbür duvar çakışmayı azaltmıyorsa ve 2 kulaklı yerleşim (aynı duvar seçimiyle) farklı çakışma sayısını azaltıyorsa. Aynı porta binen iki kulak tek çakışmadır; ortadaki kulak da bir portun altında kalıyorsa çakışma yalnızca yer değiştirir ve düzeltme önerilmez (V2.7.1).
- **Bir küçük montaj vidası:** MNT-EARS'teki "kulak genişliği köşe radyüsüne biner" uyarısı, vida M3'ten büyükse önerir.

Yeni kartta sabitleme 4 kulak, M4 ile başlar. Proje dosyasında sabitleme alanı yoksa eski projeler "serbest" açılır.

**Arama.** Belirlenimci en iyi önce aramasıdır [A29]: her düğüm bir karar kümesidir ve her adımda puanı en iyi açık düğüm genişletilir. Düğüm, kullanıcı kilitleri ve muafiyetlerle tasarım döngüsünden geçirilir; sayılan, muaf olmayan hata ve uyarılardır. Hamleler düğümün açık hata ve uyarı bulgularının düzeltme seçeneklerinden gelir (`fix`, `fixes`; önem, kural önceliği ve kimlik sırasıyla). Kapak hâlâ vidalıysa ve zincir 4 karardan kısaysa köşe vidası ve geçme kancası ayrıca önleyici olarak denenir; vidasız kapak önleyici denenmez. Bir düğümün hata ya da uyarı sayısını tek başına düşüren hamleler ayrıca birlikte denenir (en iyiden başlayarak, her karar alanında bir hamle). Aynı karar kümesi bir kez hesaplanır. Zincir en çok 6 karar, bütçe en çok 200 döngü hesabıdır; örnek kartlarda arama en çok 62 hesap ve yaklaşık 0,1 s sürdü. En iyi aday 200 hesaptan sonra hâlâ hata içeriyorsa arama en çok 800 hesap daha sürer (`INSTANT_EXTEND`, V2.11): her an o ana kadarki en iyi sonucu verebilen ve ek süreyle iyileşen "anytime" arama [A33]. Ek bütçede hata giderilirse arama bir taban bütçesi (200) daha uyarıları azaltmaya çalışır ve durur; yalnız uyarı için uzatılmaz. Raporun alt satırı uzatmayı yazar ("hata kaldığı için arama uzatıldı"). Saat ve rastgelelik kullanılmaz: aynı girdi aynı sonucu verir.

**Puan.** Adaylar sözlük sırasıyla karşılaştırılır [A31]: hata sayısı, uyarı sayısı, karar bedeli, bilgi sayısı, hesaplanma sırası. Bir hata, bedeli ne olursa olsun bir uyarıdan önce gelir; bedel yalnızca aynı sayıda hata ve uyarı bırakan adaylar arasında seçim yapar. Hatasız ve uyarısız bir aday bulunduktan sonra bedeli ondan küçük olmayan düğümler açılmaz (dal-sınır budaması [A30]). Varsayılana dönen bir hamle bedeli düşürebildiği için budama sezgiseldir.

**Karar bedeli** (`INSTANT_COST`) varsayılandan sapmanın göreli maliyetidir: kullanılmayan delik 3 (kartın bir tutma noktası kalkar), köşe vidası 2, geçme kancası 3, vidasız kapak 6, vida boyutu 2 ve vida malzemesi 2 (tüm deliklere uygulanır), kural değerinden küçük freze 2 (işleme süresi artar), port kullanımı 3 ve kapak malzemesi 3 (V2.11: ürünün kullanımını ya da tedariğini değiştirir), diğer her karar 1 (vida tipi, boyu, pulu, gövde tarafı, kapak geçmesi, kart kenarı tutucu, kulak ekseni, kulak sayısı, montaj vidası, büyük freze, port başına biçim, kenar başına kenar payı, kilitli öneri başına). Bedeller yayımlanmış bir kaynaktan değil, sağlamlık, parça sayısı ve işçilik farkına dayanan proje varsayımıdır.

**Kartın tutulması.** n montaj deliğinden n ≤ 3 ise hepsi, değilse en az max(3; ⌈n/2⌉ + 1) delik korunur: 4 delikte 3, 5–6 delikte 4, 8 delikte 5. Üç destek kartın düzlemini belirler, yarıdan fazlası yükü dağıtır. Bu da proje varsayımıdır; kartı daha az delikle tutmak isteyen mühendis delikleri elle seçer. Korunan noktaların dağılımı da sınanır (V2.14, FAS-HOLE-SPREAD): kart en az üç noktadan tutulmalı, noktalar tek bir doğru üzerinde olmamalı ve karta yayılmalıdır [M57]. Noktalar kullanılan delikler ve açıksa kenar tutucunun alt destekleridir. Yayılım, noktaları çevreleyen eksenlere paralel dikdörtgenin kart alanına oranıdır; en dar genişlik, noktaların dışbükey zarfının en dar genişliğinin kartın kısa kenarına oranıdır. İkisi de en az 0,25 olmalı (V). En dar genişlik, noktaların en uzak çiftinin uzaklığının 0,25'inden azsa noktalar "neredeyse bir doğru üzerinde" sayılır (yalnız metin seçimi). Uyarının düzeltmesi "Kart kenarı tutucu"dur: delikli kartta kenar tutucu vidalara ek alt destek koyar, en az üç destek istenmez, vida ve destekler birlikte sınanır; kapak baskısı için yer yoksa yalnız bilgi verilir (kartı vidalar sıkıştırır). Kenar tutucu zaten açıksa düzeltme önerilmez, metin başka bir deliğin kullanılmasını söyler. Hiç delik kullanılmıyorsa kural çalışmaz; kart kenar tutucu kurallarıyla (EDGE-SUPPORT) sınanır.

**Düzeltme seçenekleri.** Arama yalnızca bulguların önerdiği kararlara gidebildiği için üç kurala seçenek eklendi. FAS-HEAD-CLEAR (yalnızca kartı tutan vidanın başı ya da pulu bileşene değiyor): başı sığan, delikten geçen ve tipte tanımlı en büyük küçük boyut ile deliği kullanmamak; kombi vidada pulsuz karşılığı önceden de önerilirdi. CNC-POCKET-DEPTH uyarısı: oranı 4 × Ø'ye indiren en küçük standart freze (§8.2). RF-KEEPOUT-METAL: plastik vida ve en yakın metal parçanın deliğini kullanmamak, ayrı seçenekler olarak. FAS-COLLIDE (V2.14): sığacak en büyük boss çapı kartın altındaki en yakın engelden hesaplanır (dmax = 2 × (uzaklık − 0,2 mm)); seçili vida boyutunda hazır altıgen aralayıcı (köşeden köşeye = anahtar ağzı × 1,155) bu çapa sığıyorsa "Bu deliği kullanma"nın yanında ikinci seçenek olarak önerilir. Aralayıcı tipi bütün deliklere uygulandığı için bu seçenek "yalnız kullanıcıya" işaretlidir (`manual: true`): arama onu hamle saymaz, karar kullanıcınındır. Seçenekler inceleme panelinde "Uygula" düğmesi olarak da görünür.

**Rapor.** Gelişmiş görünümde 3. adımın başındaki "Anında tasarım" kutusu her kararı nedeniyle listeler: giderdiği bulgunun kuralı ve metninin ilk cümlesi, önleyici kararda giderdiği kurallar. Kalan hata ve uyarılar gerekçesiyle yazılır: katı modelde denetlenir; gereksinimden gelir (REQ-TEMP: malzeme kullanıcıya kalır); kullanıcı girdisi gerekir (ör. fiş ölçüsü); kullanıcı kararı gerekir (seçilen port kullanımı korunur, V2.11); kart için en az N delik korunur; önerilen çözüm denendi, toplamda daha iyi sonuç vermedi; yalnız kullanıcıya önerilen düzeltmeyi (ör. hazır aralayıcı) arama denemez, karar kullanıcınındır (V2.14, önceki iki gerekçeye eklenir); bu kararlarla giderilemiyor (gereksinim ya da kart geometrisi). Alt satırda varsayılan kararlarla ön incelemenin sayımları, değerlendirilen aday sayısı ve süre bulunur. Kutu yalnızca uygulandığı tasarım durumunda görünür: başka bir değişiklikte ya da geri almada gizlenir, yinelenince geri gelir.

**Sınırlar.** Yalnızca ön inceleme bulguları aranır; katı model sonrası (GEO) bulgular aramaya girmez. Uyarılar eşit sayılır: bir uyarıyı başka bir uyarıyla değiştiren karar yapılmaz. Örneğin FDM'de antene yakın iki delik varsa PA66 vida pirinç insertleri kaldırmaz, doğrudan diş FAS-INSERT-PROCESS uyarısı doğurur ve 4 delikten 3'ü korunduğu için RF-KEEPOUT-METAL kalır. Arama yereldir: hiçbir bulgunun önermediği bir karara (ör. naylon aralayıcı) gidemez. Sonuç kural kataloğu kadar iyidir ve mühendis incelemesinin yerini tutmaz (§12).

## 7. Kenar işlemleri politikası

Kenar işlemi açık bir tasarım aşamasıdır. CAD sırası: önce açılı ilkel katılar (çıkma açılı ruled loft), sonra ilkellerde büyük radyüs ve pahlar ve 2B profil radyüsleri, sonra toplu Boole işlemleri, en son geri düşüş merdiveniyle küçük yerel işlemler; OCCT radyüs işlemi Boole sonrası karmaşık topolojide başarısız olabildiği için bu sıra seçilmiştir [G1, G2]. Mümkünse radyüs 2B konturda verilir; 2B radyüs kesindir ve 3B radyüsün hata türlerine düşmez. Düzgün ölçekleme kare olmayan konturda eşit olmayan açı verdiği için açılı katı, kesit ölçüleri h · tan α kadar büyüyen yuvarlatılmış dikdörtgenler arasında kurulur. Uygulanamayan her işlem düz geometriye döner ve raporlanır (§6.7). Gövde gövdenin, kapak kapağın, DIN klipsi gövdenin süreciyle işlenir. Kaynakta sayı olmayan değerler tasarım tercihidir.

| Kenar sınıfı | FDM | CNC | Enjeksiyon |
|---|---|---|---|
| Gövde dış alt kenarı | 0,5 × 45° tabla pahı | 0,3 × 45° kenar kırma | radyüs = iç taban radyüsü + taban kalınlığı (r_o) |
| Kapak üst dış kenarı | 0,5 × 45° tabla pahı (dış yüz tablada) | 0,3 × 45° | kozmetik radyüs min(1 mm; T − 0,5) |
| Kulak kenarları | alt kenar 0,5 × 45° tabla pahı | alt ve üst kenar 0,3 × 45° | işlem yok; kulak yüzlerine açı verilmez (INJ-SIDE-ACTION uyarısı) |
| DIN klipsi üst yüz kenarı | 0,5 × 45° tabla pahı | 0,3 × 45° | yok; klipse açı verilmez |
| Dış dikey köşeler | r_o = r_i + t | r_o = r_i + t | r_o = r_i + t |
| Kavite iç dikey köşeleri | ≥ nozul çapı (FDM-CORNER-NOZZLE), ≥ `corner_radius_min` | ≥ 1,3 × takım yarıçapı; < takım yarıçapı hata; ideal ≥ derinlik/4 (öneri) | ≥ max(0,5 t; 0,5 mm), ≥ `corner_radius_min` |
| Köşe boss'u, kart desteği, kulak–duvar birleşimi (dikey içbükey) | ≥ max(0,5 mm; nozul) | 1,3 × takım yarıçapı; son incelemede < takım yarıçapı uyarı | ≥ max(0,5 t; 0,5 mm) |
| İç taban–duvar | radyüs min(1 mm; r_i − 0,05); 0,2 mm'den küçükse yok | yok (düz parmak freze) | radyüs min(max(0,5 t; 0,5 mm); r_i − 0,05) |
| Ağız iç kenarı | giriş pahı min(0,3; t/4) | giriş pahı min(0,3; t/4) | giriş pahı min(0,3; t/4) (maça tarafı) |
| Ağız dış kenarı | yok | 0,3 × 45° | keskin (ayırma çizgisi) |
| Kapak dili | uç 0,3 giriş pahı; kök radyüsü 0,5 | uç 0,3 pah | uç 0,3 pah; kök 0,25 × T; çıkma açısı ≥ 2° |
| Yan duvar ve cep | açı yok | açı yok | paralel çıkma açısı `injectionDraft(ağız − taban altı; t)`; dış duvar taban altında, cep taban üstünde anma ölçüsünde, yukarı büyür |
| Kapak yüzeyleri | — | — | plaka yan yüzü max(`draft_angle_min`; 1°); dil ≥ 2°; vida boruları `lidTubeDraft` |
| Standoff (boss) | kök radyüsü 0,5 | uç pahı 0,3 | dış açı max(1°; `draft_angle_min`); kök max(0,25 t; 0,13); uç pahı 0,3 |
| Kapak vida borusu | kök radyüsü 0,5 | uç pahı 0,3 | açı `lidTubeDraft`; kök max(0,25 T; 0,13); uç pahı 0,3 |
| Delik girişleri | insert deliği düz, pahsız; kılavuz 90° havşa, üst çap d + 0,2 | insert ve geçiş delikleri (somun cebi, aralayıcı, kapak, kulak) 0,3 kırma; kılavuz ve Helicoil 90° havşa, d + 0,2; diş açan vida Ø1,05·d boşaltma | insert düz; kılavuz 90° havşa, d + 0,2; diş açan vida Ø1,05·d boşaltma |
| Port açıklığı dış kenarı | yok | 0,3 × 45° | çentik yan yüzlerine gövde açısı; kapalı pencere yan maça ister |
| Geçme kancası kolu (V2.3) | kök radyüsü max(0,5 h; 0,4) iki yüzde | kök radyüsü max(0,5 h; 0,4); sabit kesit | kök radyüsü max(0,5 h; 0,4); duvar tarafı ve uç yüzleri `lidTubeDraft`; açılı cebe göre dışa kaydırma |
| Kanca penceresi dış kenarı | yok | 0,3 × 45° | yok; pencere yan maça ister |
| Altıgen somun cebi | — | köşe boşaltması R = min(takım yarıçapı; s/4 − 0,02) | — |

**Tüm süreçlerde ortak kurallar.** *Köşe boss'u:* teğet sivri uç bırakmayan, iç köşeleri radyüslü 2B kontur; birleşim radyüsü tasarımdan gelir (`cornerConcaveR`) ve kapak dili uçları ona yer bırakacak biçimde geri çekilir. *IP kanalı:* dip radyüsü kordon kesitine göre (kordon < 3 mm: 0,2; < 5 mm: 0,4; üstü: 0,6 mm; en çok genişlik/2 − 0,05 ve derinlik/2), üst kenarda 0,13 mm kırma; FDM'de üst kenar kırılmaz (nozul çözünürlüğünün altında); enjeksiyonda kanal yan yüzleri gövdenin açısını alır (Parker 0–5° içinde). *DIN kilit dili:* kök radyüsü max(0,5 t; 0,38 mm), yarık uçları yuvarlak; enjeksiyonda klips boss kökü ≥ 0,3 mm, uç pahı 0,3. *Sınırlar:* alt dış kenar pahı ≤ 0,45 × taban, radyüs ≤ max(1,45 × taban; iç taban radyüsü + taban); kulak varsa alt kenar işlemi kulak kökü gömmesi nedeniyle ≤ 0,7 mm; kulak pahları ≤ kulak kalınlığı/3; kapak üst kenarı ≤ 0,45 T (radyüste + 0,3 T); klips pahı ≤ 0,3 × klips kalınlığı. Kapak boruları ve kapak delikleri havşa ya da gömme oyuk taşıyorsa ayrıca giriş işlemi almaz.

**Dayanaklar.**

- *FDM tabla kenarı (GEO-EDGE-BED):* UltiMaker tablada radyüs yerine pah önerir [F1] ✓; Hubs tablaya değen kenarlarda 45° pah ya da radyüs önerir [F8] ✓; tablaya bakan radyüs neredeyse yatay bir sarkmayla biter [F2] ✓. Kaynaklar boyut vermez; 0,4 mm nozulda fil ayağı ~0,2 mm'dir [F3] ✓. 0,5 mm pay bırakan bir tasarım tercihidir (düşük güven). Baskı yönü: gövde tabanı, kapak dış yüzü ve klips üst yüzü tablada [F1] ○.
- *FDM iç taban radyüsü (GEO-FILLET-INNER):* zorunlu değil ama gerilme yığılmasını azaltır [F7] ✎; 0,5–1 mm aralığı tasarım tercihidir, r_i − 0,05 sınırı geometriktir (aşılırsa köşedeki tor yüzeyi bozulur). *Giriş pahı (GEO-LEADIN):* Prusa önerir, boyut vermez [F2] ○; 0,3 tercih. *Boss kökü:* ince pimlerde kök radyüsü [F8] ○. *İnsert deliği (GEO-HOLE-ENTRY):* düz, kenar pahı genellikle gereksiz, kör delik ~1 mm derin [F17] ✓. *Dikey iç köşe:* köşeler nozul çapı kadar yuvarlak basılır [F8] ✓; r ≥ nozul tutucu bir türetmedir.
- *CNC kenar kırma (GEO-EDGE-BREAK):* NASA belirtilmemiş dış kenarlarda 0,13–0,51 mm [C20] ○, Protolabs metalde 0,25 × 45° [C16] ○ önerir; Xometry dış kenarda pahı varsayılan sayar [C7] ○. 0,3 bu aralıktadır; resimde ISO 13715 genel notu kullanılabilir [C24] ○. *Düz taban:* taban radyüsü 0, 0,5 ya da 1 mm, gerekmedikçe yok [C1, C4] ✓. *İç köşe ve somun cebi:* §8.2.
- *CNC kılavuz deliği (GEO-HOLE-ENTRY):* kılavuzdan önce 80–120° havşa [C20] ✓; modelde 90°, üst çap diş dış çapı + 0,2 mm tasarım tercihidir. Geçiş deliğinde 60° giriş pahı [C16] ✓; modelde 0,3 kırma. Son tam dişin altında ≥ 0,5 d [C4] ✓ ve ≥ 5 P, en çok 5 P + 1,52 mm [C20] ✓. Hubs'ın M6 altı için 1,5 d değeri M3/M4'te (4,5 / 6,0 mm) NASA üst sınırını (4,0 / 5,0 mm) aştığı için kullanılmaz.
- *Diş açan vida ön deliği:* girişte Ø1,05·d boşaltma [K11] ✓; 90° havşa biçimi tasarım tercihidir.
- *Enjeksiyon çıkma açısı (INJ-DRAFT):* en az 0,5°, 1–2° çok iyi, derinlik ve ete göre tablo [K5] ✓; derin duvarda ilk 50 mm için 25 mm başına ~1°, 50–101 mm'de 3° ya da t ≥ 3 mm, çekirdek–kavitede ≥ 2° [K6] ✓. DuPont'un 0–0,5° değerleri yalnızca yarı kristal PA, POM, PBT içindir [K8] ✓; Ikra'nın enjeksiyon malzemeleri (ABS, PC/ABS) amorf olduğundan alt sınır 1°'dir. Paralel draft eti sabit tutar [K9] ○; cep nominalinin taban seviyesinde tanımlanması açının kart yüksekliğindeki boşluğu azaltmasını önler. Ayırma çizgisi keskin kenarda olmalıdır; ayırma çizgisindeki radyüs kalıp uyuşmazlığını çapak olarak gösterir [K17] ○.
- *Enjeksiyon radyüsleri:* iç 0,5 t, üstünde kazanç azdır [K8] ✓; yüklüde ≥ 0,5 mm, yüksüzde ≥ 0,13 mm; r/t = 0,5'te gerilme yığılma katsayısı ~1,5, r/t ≈ 0,1'de ~3,0; dış = iç + t [K9] ✓. *Kapak üst dış kenarı (GEO-FILLET-OUTER):* kozmetik kenar ayırma çizgisinden uzakta radyüslenir [K17] ○; min(1 mm; T − 0,5) tasarım tercihidir. *Boss (GEO-BOSS):* dış açı 1°, iç 0,5°, kök 0,25 t, 45° giriş pahı [K10] ✓. *Kapak dili* çıkıntı sayılır: açı ≥ 2° (tercihen 4°), kök 0,25–0,5 T [K12] ✓ (kapak diline uygulanması genişletmedir). *Kulak:* çekme yönüne ters açıdadır, yan maça ister [K6] ○.
- *Köşe boss'u (GEO-CORNER-CONCAVE):* duvarlara teğet silindir, birleşimde hiçbir takımın ya da kalıbın üretemeyeceği sıfır genişlikli aralık bırakır; radyüs sürecin en küçük iç köşesinden küçük olamaz [C5] ✓, [K8] ✓, [F8] ✓.
- *Somun cebi köşe boşaltması (GEO-DOGBONE):* döner takım iç köşede yarıçapı kadar radyüs bırakır [C5] ✓, [C1] ✓; s/4 − 0,02 sınırı geometriden türetilmiştir (§8.2).
- *Conta kanalı (GEO-GROOVE):* Parker 1,78 ve 2,62 mm kesitlerde taban radyüsü 0,13–0,38 mm, kenar kırma ~0,13 mm, yan yüzler 0–5° [M1] ✓; iç köşe ≥ 3 W, tercihen 6 W [M1] ✓. Kuralın gövde köşe radyüsüne taşınması türetilmiştir: kanal iç köşe radyüsü r_i ile büyüdüğü için IP-GROOVE-RADIUS `cornerRadius` artışı ister.
- *DIN kilit dili ve geçme kancası kolu:* kök ≥ 0,5 × kök kalınlığı [F22] ✓; Bayer R/h ≈ 0,6 en etkili, 0,38 mm alt sınır [K19] ✓. Kanca kolundaki max(0,5 h; 0,4 mm) bu iki sınırın uzlaşmasıdır, çünkü kalın kök çöküntü yapar. Kare yarık uçları çatlak başlatıcıdır.

## 8. Süreç kuralları

### 8.1 FDM

| Kural | Değer | Kaynak |
|---|---|---|
| Et mutlak alt sınırı | ≥ nozul çapı (varsayılan 0,4 mm) | [F1] ✓ |
| Et katı | nozul katı (0,4 nozulda 1,0 yerine 1,2 mm); Prusa çevre katı ~0,45 / 0,9 / 1,35 / 1,8 mm | [F5] ✓, [F2] ✓ |
| Muhafaza duvarı | ≥ 2 mm önerilir; taşıyıcı duvar 1,2–1,5 mm; ≈ 4 × katman | [F10] ✓, [F14] ✓, [F7] ✓ |
| Sarkma, köprü | düşeyden ≤ 45°; köprü ≤ 5 mm temiz, ~10 mm pratik sınır | [F8] ✓, [F16] ✓ |
| Destek | parça başına sıfır destek hedefi | [F2] ✓ |
| Delikler | boşluk d + 0,25; vida diş açacaksa d − 0,25; en küçük delik 2,0, pim 3,0 mm | [F10] ✓, [F15] ✓ |
| Isıl insert | M2: delik 3,2 / et 1,3; M2.5 ve M3: 4,0 / 1,6; M4: 5,6 / 2,1 mm; düz delik, kör delik L + ~1 mm; baskı sıcaklığı + 10–20 °C | [F18] ✓, [F17] ✓ |
| İnsert boss'u, kenar | Stratasys çevrede 2,03 mm; SPIROL ≥ 1,5 × (en iyi 2 ×) tırtıl çapı; kenardan ≥ 0,5 × insert çapı | [F7] ✓, [F20] ✓, [F21] ✓ |
| Kapak geçmesi, basılı diş | toplam 0,5 mm; M5 altında basılı diş yok | [F12] ○, [F11] ○ |

**Seçimler.** *Et:* Hubs 2,0, Formlabs ve UZH 1,0, Xometry 1,2–1,5 mm, Stratasys 4 × katman önerir. Ikra `default_wall`ı (ör. PETG 2 mm) varsayılan, `min_wall`ı (ör. PETG 1,2 mm) katı alt sınır, nozul çapını mutlak taban kabul eder. *Nozul katı:* Prusa çevre değerlerinin yaklaşık ve dilimleyiciye bağlı olduğunu belirttiği için Formlabs'ın nozul katı uygulanır. *İnsert boss'u:* üretici tablosunun en az eti taban alınır (§5), yer varsa daha büyük düzeyler hedeflenir. *Kapak geçmesi:* model boşluğu her yanda `lidGap` ile hesaplanır; PETG'de `lid_fit_clearance` 0,25 mm olduğundan varsayılanlarla normal geçme en az 0,25 mm/kenardır (§5).

### 8.2 CNC

| Kural | Değer | Kaynak |
|---|---|---|
| İç köşe | R ≈ 1,3 × takım yarıçapı, tam eşit değil (Protocase: %200 en iyi, %120 ideal değil); R ≥ d/3 tercih, d/4 ideal, d/8 mümkün ama pahalı | [C4] ✓, [C5] ✓, [C8] ✓, [C10] ✓, [C1] ✓ |
| Derinliğe göre en az R | 11,94 mm: R0,406 (önerilen R0,787); 19,05: R0,813 (R1,6); 50,8: R1,6 (R2,388) | [C9] ✓ |
| Takım ve cep | en küçük freze Ø1 mm, onunla cep ≤ 9,52 mm; derinlik ≤ 3–4 × D tercih, ≤ 10 × D uzun takımla; ≤ 4 × genişlik | [C12] ✓, [C1] ✓, [C18] ✓, [C4] ✓ |
| Tek taraftan derinlik | ≤ 50,8 mm | [C11] ✓ |
| Et | metal ≥ 0,8 önerilen / ≥ 0,5 yapılabilir; plastik ≥ 1,5 / ≥ 1,0 mm; ince eleman > 0,51 mm; yükseklik/kalınlık ≤ 10:1 | [C1] ✓, [C11] ✓, [C6] ✓ |
| Serbest çıkıntı | yükseklik ≤ 4 × en dar genişlik | [C2] ✓ |
| Delikler | standart matkap 0,1 mm adım (1–13 mm); derinlik ≤ 4 × D önerilen; kör delik + %25, uç 135°; kenardan metal ≥ 0,8, plastik ≥ 1,6 mm | [C4] ✓, [C1] ✓ |
| Diş | ≥ M2; boy ≥ 1,5 d, hedef 2 d, en çok tablo (M3 7,62; M4 10,16 mm); modelde ön delik çapı (M3 2,46–2,60 mm) | [C4] ✓, [C14] ✓ |
| Alüminyumda tutunma | AlMgSi1 F32, 8.8 vida: ≥ 1,4 d (M6–M16 denemeleri) | [C21] ✎ |
| Plastikte delme | 2 × D üstünde ısı birikir; delik delindikten sonra daralır | [C22] ✓ |
| Plastikte sac vidası | işlenmiş plastikte önerilmez; kılavuz ya da insert | [C25] ○, [C22] ○ |

**Seçimler.** *Freze çapı:* §5; standart freze önerileri Ø1; 1,5; 2; 2,5; 3; 4; 5; 6 mm'den aşağı yuvarlanır. *Köşe radyüsü* kademelidir: takım yarıçapı + 0,1 mm'nin altı hata, 1,3 × takım yarıçapının altı uyarı (CNC-CORNER-TOOL, otomatik `cornerRadius` artışı; köşe radyüsü kilitliyse seçenek olarak bu radyüse uyan ve cep derinliğini işleyebilen en büyük standart freze); derinlik/8 altı uyarı, derinlik/4 altı bilgi (CNC-CORNER-DEPTH, yalnızca öneri). Protocase tablosu yapılabilirlik tabanıdır. *Et:* önerilen ve yapılabilir değerler ayrıdır; Fictiv'in 0,25 mm metal sınırı muhafaza için kullanılmaz; kural dosyaları (ör. 6061'de `min_wall` 1 mm) daha tutucudur. *Kılavuz ek derinliği:* §7. *Diş boyu:* kural dosyasındaki `thread_engagement_d` × d (çoğu dosyada 2 d).

**Cep derinliği (CNC-POCKET-DEPTH).** Derinlik/Ø ≤ `max_depth_ratio` (4) uygun, üstü uyarı (parmak frezeler tipik 3–4 × Ø keser [C1] ✓); 10 × Ø üstü uzatılmış takımla da işlenemez, hata [C19] ✓ (CNC-06); pratikteki en küçük parmak freze Ø1 mm ve bu frezeyle en fazla 9,52 mm derinlik işlenebilir, Ø ≤ 1 mm iken daha derin cep hata [C12] ✓ (CNC-05). Gövdede kavite derinliği, CNC kapakta (aynı malzemede de) plakadan inen en uzun dil ya da boru değerlendirilir. Hata düzeltmesi bu derinliği işleyebilen en küçük standart frezedir (öneri). Uyarıda öneri, oranı 4 × Ø'ye indiren en küçük standart frezedir (Ø6 mm'ye kadar; gerekirse yeni iç köşe radyüsüyle); yoksa öneri verilmez.

**Altıgen somun cebi (CNC-NUT-POCKET-TOOL).** Cep anahtar ağzı s = somun SW + geçme payı (≥ 0,1 mm). Her köşedeki boşaltma dairesi kenardan 2/√3 · r yer, altıgenin kenarı s/√3 olduğundan komşu boşaltmalar ancak r ≤ s/4 − 0,02 mm iken çakışmaz; bunu sağlayan en büyük freze çapı `nutMaxTool(s)` = 2 · (s/4 − 0,02), 0,05 mm'ye aşağı yuvarlanır. Katı modeldeki boşaltma (`nutDogboneR`) aynı sınırla kurulur. Çok küçük frezede boşaltma modellenebilen en küçük R0,3 ile kurulur (daha büyük daire de aynı frezeyle işlenir; ön inceleme aynı ölçüyü yazar). Freze bundan büyükse köşelerde R = Ø/2 kalır: freze cebin anahtar ağzından genişse (Ø ≥ s) cepte düz kenar kalmaz, cep yuvarlak delik olur ve somun dönmeye karşı tutulmaz (hata); değilse somunun köşesi (e_min; veri yoksa ≈ 1,093 · s) bu yaya oturuyor mu geometriyle sınanır: girişim varsa hata, düzeltme seçenekleri Helicoil ya da sınırı aşmayan en büyük standart freze; cep kenarında 0,5 mm'den kısa düz kısım kalıyorsa uyarı (tasarım tercihi); pay varsa bilgi. Boşaltma işlenemeyen cep katı modelde frezenin bıraktığı R = Ø/2 köşelerle kurulur. Örnek: M3 somun (SW 5,5), cep s = 5,6 mm, Ø3 frezede köşe yayı somuna 0,021 mm girişim yapar (hata); `nutMaxTool` Ø2,75, öneri Ø2,5 mm. Kaynaklar döner takımın köşede yarıçapı kadar radyüs bıraktığını söyler [C5] ✓, [C1] ✓; s/4 − 0,02 sınırı bundan türetilmiştir (orta güven).

### 8.3 Enjeksiyon

| Kural | Değer | Kaynak |
|---|---|---|
| Nominal et | ABS 1,14–3,56; PC 1,02–3,81 mm; el boyu parça 2,0, kararlı 1,5–2,5, ≥ 3,8 mm çöküntü | [K1] ✓, [K2] ✓ |
| Et oranı, geçiş | ince et ≥ komşunun %40–60'ı; geçiş boyu ≥ 3 × kalınlık farkı | [K1] ✎, [K16] ✓ |
| Radyüs | iç 0,5 t (yüklüde ≥ 0,5 mm, mutlak ≥ 0,13 mm); dış = iç + t | [K8] ✓, [K9] ✓ |
| Çıkma açısı | ≥ 0,5°, 1–2° iyi, ~1°/25,4 mm; tablo örneği 25,4 mm derinlikte t 1,5 → 2°, t 2,0 → 1°; doku için her 0,025 mm'ye +1,5° | [K5] ✓, [K13] ✓ |
| Kapama yüzeyi | ≥ 3° (Protolabs), 5° (Ticona) | [K6] ✓, [K9] ✓ |
| Nervür | kalınlık 0,4–0,6 t; yükseklik uyarı > 3 t, hata > 5 t; aralık ≥ 3 t | [K3] ✓, [K9] ✎, [K10] ✎ |
| Boss | dış çap 2–3 × delik; et ≤ 0,6 t; duvara gömülmez, nervürle bağlanır | [K8] ✓, [K4] ✓, [K10] ✓ |
| Sac vidası boss'u | EJOT PT, ABS: ön delik 0,80 d, boss 2,00 d, dalma 2,00 d; PC (AMTEC): 0,85 d, 2,0–2,6 d, 2,0–2,4 d | [K11] ✓ |
| Ayırma çizgisi | keskin kenarda; açık kutuda ağız | [K17] ○ |

**Çıkma açısı formülü (tek kaynak, `treat.js injectionDraft`).** Ön inceleme (INJ-DRAFT) ve katı model aynı fonksiyonu kullanır:

```
injectionDraft(h; t; kural en azı) = 0,5°'ye yukarı yuvarla( max( kural en azı;
        Protolabs tablosu(h; t);  h > 50,8 mm ise 3°, değilse h/25,4 (0,5°'ye yukarı);  1° ) )
Protolabs tablosu: h'yi karşılayan ilk derinlik satırı (6,35 / 12,7 / 19,05 / 25,4 / 38,1 / 50,8 mm),
        o satırda t'ye uyan en kalın et sütunu; tabloda olmayan ince et ya da 50,8 mm'den derin cep → 3°
```

Tablo [K5] ✓, 25,4 mm başına ~1° [K5] ✓, 50,8 mm üstünde 3° [K6] ✓, en az 1° amorf malzeme seçimidir; ABS ve PC/ABS kural dosyalarında `draft_angle_min` 1°'dir. Gövdede h = ağız − taban altı (dış duvarın kalıp derinliği), t = et; ör. h = 30 mm, t = 2 mm için tablo 2°, 30/25,4 → 1,5°, sonuç 2°. Kapak kendi kalıbında −Z yönünde çıkar ve her yüzey kendi derinliğiyle değerlendirilir: plaka yan yüzü `injectionDraft(T; T)` (pratikte 1°), dil max(2°; `injectionDraft(T + dil boyu; T)`), vida boruları `lidTubeDraft` = max(1°; `injectionDraft(T + boru boyu; T)`). Katı modelde aynı açılar uygulanır; son inceleme her yüzeyi kendi sınırıyla doğrular (§6.7). Kapak aynı malzemedense kapak denetimleri gövdeyle birlikte, farklıysa kapağın kural dosyasıyla yapılır.

**Seçimler.** *Boss çapı ve eti:* vida tablosu (2 d boss) M2,5–M3'te 2 mm ette boss etini ~0,8–0,9 t'ye çıkarır. İşlev öncelikli olduğu için tablo kazanır; INJ-BOSS-WALL engelleyici değil uyarıdır ve çöküntü önlemi önerir (dıştan oyma, duvardan ayırma, kozmetik olmayan yüz). *İç radyüs:* 0,5 t varsayılan, o anki et kalınlığıyla; 1,0 t yalnızca çok yüklü köklerde. *Açı:* amorf malzemelerde varsayılan en az 1° (§7). *Yan duvar penceresi:* kapalı pencere yan maça ister (INJ-SIDE-ACTION); çentik önerilir.

## 9. Elektronik muhafaza kuralları

### 9.1 Boşluklar

| Kural | Değer | Kaynak | Ikra |
|---|---|---|---|
| PCB–iç duvar | ≥ 0,5 mm + süreç payı; kart yalnız duvarla konumlanıyorsa (FDM) 1,5–2,0 mm | [M20] ○, [F6] ○ | `pcb_clearance_xy` (PETG 0,5; ABS enj. 0,4; 6061 0,3 mm); köşe radyüsü için tasarım içinde artırılır (GEN-CORNER-CLEARANCE) |
| Port açıklığı | yuvarlakta çapa +0,2–0,3 mm; dikdörtgende yan başına ~1 mm, karşı fişe göre | [M20] ○, [F10] ○ | `cutout_clearance_xy`; ön yüz dış yüzeyden 1,5 mm'den derindeyse karşı fiş zarfına göre (V2.9, §9.2 IP portları) |
| Karşı fiş zarfı | USB Type-C fiş gövdesi (overmold) en çok 12,35 × 6,5 mm | [M36] ○ | `web/rules/plugs.json` (yalnızca kaynaklı tipler); kullanıcının fiş ölçüsü önce gelir; yoksa IP'de PORT-PLUG |
| Fişin yetişmesi | ön yüz derinliği ≤ fiş boyu − kavrama payı 10 mm (USB-C 15 mm, microSD 5 mm; V2.10'a kadar sabit 5 mm) | yok (V) | `grip_min`; PORT-PLUG-REACH |
| PCB altı | en uzun alt çıkıntı + ≥ 1 mm + tolerans | [M25] ○ | GEN-STANDOFF-BELOW: pay 0,2 mm'nin altında hata (STEP'ten ölçülen geometrik çakışma); GEN-STANDOFF-GAP: `under_board_clearance` 1 mm'ye kadar bilgi (düşük güven); ikisi de otomatik `standoffHeight` artışı |

### 9.2 IP ve conta

**IP birinci rakam:** IP1X 50 mm, IP2X 12,5 mm küre, IP3X 2,5 mm çubuk (3 N), IP4X 1,0 mm tel; IP5X/6X'te 2–8 saat talk testi [M2] ✓. IP5X ve üstünde açık havalandırma yerine membran kullanılması tutucu bir tercihtir (IEC 60529 IP5X sınırlı toz girişine izin verir). **İkinci rakam:** IPX3 düşeyden 60°'ye kadar püskürtme, nozul yönteminde ≥ 5 dk, boru yönteminde 10 dk (kaynaktaki "3 dk" düzeltildi); IPX5 6,3 mm nozul, 12,5 L/dk, 2,5–3 m, ≥ 3 dk; IPX7 0,15–1 m, 30 dk [M2] ✎. IPX5 ve üstü kesintisiz conta, sızdırmaz port ve yalnızca membranlı havalandırma ister; IPX7 ile IPX5/6 ayrı iddialardır.

| Conta kuralı | Değer | Kaynak |
|---|---|---|
| Sıkıştırma | hedef %20–30; kesit penceresi W1,78 %19–32, W2,62 ve W3,53 %20–30. %30 "en çok önerilen" değerdir (uyarı eşiği); kesit penceresinin üst sınırı katı sınırdır. En az 0,2 mm. Yüz contasında %20–30 önerisi ikinci bir üreticide de aynıdır [M49]. | [M1] ✎, [M49] ○ |
| Doluluk, uzama | %60–85, hedef %75, boşluk ≥ %10; kordon uzaması ≤ %5 | [M1] ✓ |
| Kanal (W2,62) | derinlik 1,88–2,03, genişlik (sıvı) 3,45–3,61, taban R 0,13–0,38 mm | [M1] ✓ |
| Kanal köşesi | ≥ 3 W, ideal 6 W (W = 2,0 → ≥ 6, ideal 12 mm) | [M1] ✓ |
| Köpük conta | %25–35 sıkıştırma; %25 sıkışmada basma kuvveti (CFD) < 10 psi (69 kPa) | [M3] ✓ |
| Vida aralığı | sabit tablo yerine kapak şeridinin sehim hesabı (V2.11: p_max, aşağıda "Kapak sıkıştırması") | [M3]; [M46] ikincil, [M47], [M48] ○ |

`sealing.json`: IP65 kordon 1,5 mm, %20, yan pay 1,0 mm; IP66 kordon 2,0 mm, %25, yan pay 1,0 mm; IP67 kordon 2,0 mm, %25, yan pay 1,2 mm; doluluk üst sınırı %85; statik bandın alt sınırı `squeeze_min` %10 (V2.11'e kadar sabit vida aralığı üst sınırı 80 / 60 / 50 mm vardı). Sıkıştırmalar Parker penceresindedir. 1,5 ve 2,0 mm kesitler Parker'ın inç tabanlı standart kesitleri (1,78 / 2,62 / 3,53) değildir; yaygın metrik O-ring kesitleridir ve kurum değeri olarak kaydedilmiştir (V2.8'den beri kanala standart metrik O-ring seçilir, aşağıda). IP-CLAMP-PITCH'in sınırı V2.11'de kapak malzemesinden ve kalınlığından hesaplanır (aşağıda); bağıntıların kaynakları ikincildir ve kural orta güvenlidir, katı kanıt sayılmaz.

**Hesap.** Kanal derinliği = kordon × (1 − sıkıştırma); genişlik = max(kordon kesit alanı / (doluluk üst sınırı × derinlik); 1,1 × kordon), 0,05 mm'ye yukarı; gereken et (IP-RIM) = genişlik + 2 × yan pay, 0,1 mm'ye yukarı (FDM'de nozul katına). Kanal iç köşe radyüsü = r_i + t/2 − genişlik/2 ≥ 3 × kordon (IP-GROOVE-RADIUS). Gerekli köşe radyüsü o anki et kalınlığıyla hesaplanır; IP-RIM sağlanmıyorsa IP-GROOVE-RADIUS değerlendirilmez ve düzeltmesiz bilgi verir, çünkü sığmayan bir kanal için köşe radyüsü büyütmek anlamsızdır ve köşe radyüsü hiç gelmeyecek bir duvar kalınlığına göre şişmez. Örnek IP67: genişlik 2,5 mm, et 4,9 mm; döngü önce eti 4,9 mm'ye, sonra köşe radyüsünü 4,8 mm'ye çıkarır ve kanal iç köşe radyüsü 6,0 mm olur. Kilitli 2 mm duvarda IP-RIM hatası açık kalır ve köşe radyüsü kanal için büyütülmez. IP-CLAMP-PITCH için vidalar conta orta çizgisine izdüşürülür; köşe vidaları ve çizgiye t/2 + 3 T'den yakın vidalar sayılır.

**O-ring (V2.8).** Kanala, uçları yapıştırılan kordon yerine standart metrik O-ring seçilir (`web/js/oring.js`, ölçü tablosu `web/rules/orings.json`). Yağmur, su jeti ve daldırmada basınç dışarıdan gelir; yüz contasında halka bu durumda kanalın iç duvarına oturur ve hafifçe gerilir: kanal iç çapı ≈ O-ring iç çapı + %1, gerilme en çok %5 [M1], [M31].

- *Çevre:* kanal orta çizgisi L × W, köşe radyüsü r, genişlik w olan yuvarlatılmış dikdörtgendir. İç duvar çevresi r ≥ w/2 ise P = 2(L + W) − 8r + 2πr − πw, değilse (iç köşe keskin) P = 2(L + W) − 4w; eşdeğer çap D = P/π.
- *Tolerans:* iç çap ISO 3601-1 B sınıfına göre ±(0,009 · ID^0,95 + 0,11) mm [M33]. Kaynağın formülünde üs 0,93 yazar, kendi tablosu 0,95'i verir; geniş olan 0,95 kullanılır.
- *Seçim:* kesit başına listeden, toleransın büyük ucunda bile gerilmesi ≥ 0 (D/(ID + t) − 1 ≥ 0) ve anma gerilmesi ≤ %5 olan en büyük iç çap. Halka iç duvarı sarar, gevşemez; gerilme genelde %1–2,5'te kalır. Gerilmenin kesiti inceltmesi hesaba katılmaz (gerilme küçük tutulur). Uygun ölçü yoksa kordon yolu kalır ve IP-ORING uyarı verir (ölçü tablosuna ölçü eklemek ya da kutu ölçüsünü değiştirmek önerilir).
- *Enjeksiyon:* kanal yan yüzleri gövdenin çıkma açısını aldığından katı modelde kanal orta çizgisi dışa kayar: kayma = (iç derinlik + dış yükseklik) · tan(açı) / 2, yani iç ve dış duvarın ağızdaki kaymalarının ortalaması. Seçim bu "oturma" kanalına göre yapılır (`sealing.seat`); yoksa derin kutuda halka %5'in üstünde gerilirdi.
- *Örnek kart, IP65:* P = 238,98 mm, D = 76,07 mm. 76 × 1,5 toleransın büyük ucunda −%0,8 ile gevşek kalacağından elenir; **75 × 1,5** seçilir (anma %1,4, toleransla %0,6–2,3). V2.9'da SMA ve klemens kutunun içine alındığından (aşağıda, IP portları) kavite büyür: P = 253,98 mm, D = 80,84 mm, **80 × 1,5** (anma %1,1, toleransla %0,2–1,9).
- *Malzeme* [M32], tercih sırasıyla: NBR 70 (−34…100 °C; ozona, UV'ye ve hava koşullarına dayanıksız), EPDM 70 (−57…150 °C; ozona ve hava koşullarına dayanıklı; madeni yağ ve yakıtla uyumsuz, montajda silikon gres), VMQ 70 (−54…204 °C; yalnız statik conta, yırtılma dayanımı düşük). Dış ortama dayanıksızlar elenir, en yüksek çalışma sıcaklığı üst sınırı aşmamalıdır, kalanlardan ilki seçilir; hiçbiri uymazsa üst sınırı en yüksek olan seçilir ve IP-ORING-MAT uyarı verir. Ortam kartlarında conta yalnız "Dış mekân" (IP65, IP66) ve "Su geçirmez" (IP67) ile geldiğinden contalı kutu dış ortam sayılır; varsayılan **EPDM 70**'tir.
- *Gösterim:* malzeme listesinde "1 × O-ring 75 × 1,5 EPDM 70 — duvar üstü kanalda, iç duvara %1,4 gerili"; gövde paftası notunda ölçü, malzeme, sıkışma ve gerilme. 3B'de kanal tabanına oturan halka (NBR ve EPDM siyah, VMQ kiremit kırmızısı), Patlat'ta kart vidalarından sonra ve kapaktan önce kendi katmanı. Montaj STEP'inde aynı halka kanalda, ölçüsü ve malzemesiyle adlı ayrı katıdır (kesit dairesi kanal orta çizgisi boyunca süpürülür). Montaj paftasının patlatılmış görünüşünde halka kapak kaydırmasının yarısı kadar kalkar ve gövdeyle kapağın arasında görünür; parça listesinde ayrı satırdır, balon halkayı gösterir, not kaydırmayı yazar.
- *Ölçü listesi* kurum varsayılanıdır (1,5 / 2 / 2,5 / 3 mm kesit; iç çap 50 mm'ye kadar 0,5, üstünde 1 mm adım) ve tedarikçi stoğuyla doğrulanmalıdır. Örneğin 75 × 1,5 NBR 70 bir dağıtıcıda listelidir [M34]; aynı ölçünün EPDM 70'i tedarikçiyle doğrulanmalıdır.

**IP portları (V2.9).** Duvardaki her açıklık contanın atlattığı bir su yoludur. V2.8'e kadar IP'de port açıklığı pencere olarak açılıyor ve IP-OPEN-PORT yalnızca "konnektörler IP sınıflı panel tipi olmalı ya da port contası / kablo rakoru kullanılmalı" uyarısını veriyordu. Örnek kartta konnektörler kanal etinin ve köşe payının arkasında, fişin yetişemeyeceği derinlikte (USB-C 11,1 mm) kalıyordu. V2.9'da her portun bir **sızdırmazlık yolu** vardır ve sistem o yolu tasarlar: geometri, parçalar, kontroller, çıktılar (`web/js/ipport.js`). V2.11'de yol porttan değil portun kullanımından türetilir (aşağıda "IP portlarının kullanımı"): aşağıdaki tablo ve "Seçim" maddesi V2.9–V2.10 davranışıdır; panel, rakor, kapak, vida ve çıktı ayrıntıları geçerlidir.

| Yol | Varsayılan (bileşen adından) | Duvarda | Eklenen |
|---|---|---|---|
| Panel parçası (IP67) | SMA, RP-SMA; BNC, M12 (kütüphanede parçası yok) | açıklık yok, konnektör kutunun içinde | IP67 panel parçası; kenar SMA'da hazır kablo takımı [M35] |
| Kablo rakoru | klemens, Phoenix, JST, Molex, XT30/XT60 | açıklık yok, konnektör kutunun içinde | M12 rakor (XT'de M16) [M22] |
| Vidalı kapak | diğer konnektörler (USB, Ethernet, HDMI, DC jak, SD/SIM, D-sub, buton) ve elle eklenen portlar | fiş zarfına göre açıklık | O-ring'li vidalı port kapağı |
| Açık | yalnızca kullanıcı seçerse | açıklık | yok; IP-PORT-SEAL hatası |

- *Seçim:* Gelişmiş görünümde port listesinin "Sızdırmazlık" seçimi (varsayılan işaretli), Temel görünümde kontrol listesinde port başına bir satır ("Değiştir"). Seçim portta saklanır (`portOverrides.seal`, proje dosyasında). Yol bir ürün kararıdır: Anında tasarım değiştirmez (§6.10). Kapatılmış port yol gerektirmez. Duvarı geçen konnektör açıklıksız yolda kalırsa PORT-CROSS-CLOSED hatası verilir.
- *Panel ve rakor:* Kart konnektörüne açıklık açılmaz. Konnektör iç duvar düzlemini geçiyorsa kavite onu içine alacak kadar büyür ("İçeri al" düzeni; kart dik iner). Parça kullanıcının panel listesine yazılmaz, her hesapta porttan türetilir ve listede "otomatik (port)" etiketiyle görünür. Tercih edilen yer konnektörün duvar boyunca orta noktası ve yüksekliğidir; orası doluysa en yakın boş yer seçilir (PNL-* denetimleri aynen geçerlidir). Kenar SMA için malzeme listesinde tek satır vardır: "SMA erkek – IP67 SMA dişi panel kablosu". Boyu, parça ile konnektör arası mesafe + 25 mm bükme payından (V) büyük ilk standart boydur (50, 100, 150, 200, 300 mm). Takımın kesim ölçüsü çizimden doğrulanana kadar SMA panel tipinin değerleri kullanılır (D 6,5 / 6,1, SW 7,94, en kalın panel 2,7 mm; fazla et içten lambayla inceltilir). Panel ucu içten takılır, somunu dıştan sıkılır. Kütüphanede karşılığı olmayan panel yolunda (BNC, M12) port ayarına panel deliği verisi girilene kadar IP-PORT-PANEL hata verir. Konum ve rakor boyutu port ayarından değişir.
- *Kapaklı açıklık:* Konnektör ön yüzünün dış yüzeye uzaklığı (`recess`) 1,5 mm'yi aşmıyorsa açıklık konnektör kesitinden açılır.
  - Aşıyorsa açıklık karşı fişin gövdesine göre açılır: max(kesit, zarf) + `cutout_clearance_xy`. Zarfın uzun kenarı kesitin uzun kenarına paraleldir.
  - Zarf önce kullanıcının fiş ölçüsünden, yoksa `web/rules/plugs.json` tablosundan gelir. V2.9–V2.10'da tabloda yalnızca kaynaklı tip vardı (USB-C 12,35 × 6,5 mm [M36]) ve zarf bilinmiyorsa PORT-PLUG hata veriyordu. V2.11'de tablo konnektör ailelerinin hepsini kapsar (mikro-B, mini-B, USB-A, USB-B, RJ45, HDMI, mikro-HDMI, DC jak, ses, microSD; USB-C ve microSD kartı [M56] dışındakiler varsayım, V). Aile tanınmazsa genel yedek kullanılır (kesit + kenar başına 2 mm, boy 30 mm). Zarf varsayımsa PORT-PLUG uyarı verir ve "Fiş ölçüsü gir" ile "Servise çevir"i önerir. IP dışında PORT-RECESS uyarısı "Fiş zarfına göre büyüt"ü önerir.
  - Fiş gövdesinin kavranabileceği en büyük ön yüz derinliği fiş boyu − kavrama payıdır (`grip_min` 10 mm, V; USB-C 15 mm, microSD 5 mm; V2.9–V2.10'da sabit 5 mm). Aşılırsa PORT-PLUG-REACH verilir (IP'de hata) ve köşe payı ekseni ya da servis kullanımı önerilir.
  - FDM'de 10 mm'den geniş kapaklı açıklığın üst köşeleri 45° pahlanır. Düz köprü 10 mm kalır (FDM-BRIDGE'in önerisi); açıklık kapağın altında kaldığı için biçimi görünmez.
- *Kapak:* Duvarın dış yüzüne oturan düz, köşeleri yuvarlatılmış plakadır.
  - Kalınlık T = max(kutu kapağı kalınlığı; kanal derinliği + kapak sürecinin en az eti). Malzeme ve süreç kutu kapağınınkidir.
  - O-ring kanalı kapağın iç yüzündedir; gövdede yalnızca düz oturma yüzü ve iki delik kalır. Kanal kesiti kutunun IP seviyesindekiyle aynıdır.
  - Kanalın iç duvarı açıklığı en az yan pay (`land`), vida deliklerini en az 0,5 × d kadar etle sarar ([M37], V). İç köşe radyüsü ≥ 3 × kesittir [M1].
  - O-ring iç duvar çevresinden V2.8 kuralıyla seçilir: iç duvara oturur, en çok %5 gerilir, dış basınçta doğru taraftır [M31]. Halka iç duvarı sardığı için kapak ters tutulsa da düşmez. Uygun ölçü yoksa kordon kalır ve IP-COVER-ORING uyarı verir.
  - Enjeksiyonda dış yüz çıkma açısıyla eğik olduğundan, yan maça kapak bölgesinde dikey bir oturma cebi açar.
- *Vidalar:* İki vida halkanın içinde, açıklığın iki yanındadır; sığmazsa üstte ve altta denenir.
  - Vida tipi kutu kapağının vidasıdır (metrik ve kombi değilse; değilse ISO 7045). Boyut, bağlantısı ete sığıyorsa kutu kapağının boyutudur, değilse sığan en büyük boyut (en küçüğü M2). Isıyla gömülen burcun boyu ≤ et, CNC'de diş ≥ 1,5 d; vida ucu iç yüzü geçmez.
  - Her vida başının altına sızdırmazlık pulu konur. Havşa başlıda pul yoktur, havşaya sıvı sızdırmazlık sürülür.
- *Yerleşim:* Kapak duvar yüzünde kalır: dikey kenarlardan dış köşe radyüsü + 0,5 mm, tabandan ve duvar üst kenarından 0,5 mm içeride.
  - Delikler kanal etine, öteki açıklıklara, panel parçalarına ve kapaklara girmez; burç ve vida ucu karta çarpmaz. Kulak çakışma denetimi kapaklı portta kapağın kenarlarını kullanır.
  - Aynı duvarda binen ya da aralarında 2 mm'den az kalan kapaklar birleşir. Kapak vidaları arası p_max'ı (kapak plakasının kalınlığıyla, aşağıda) aşarsa ara vida eklenir; sığmazsa plaka kalınlaşır (V2.11).
  - Yerleşmeyen kapak üretilmez; IP-COVER-FIT hata verir ve uygulanabiliyorsa üst boşluk önerilir.
- *Çıktılar:*
  - 3B: kapak, O-ring'i, vidalar ve pullar. Patlat'ta kapak duvar normali boyunca dışa gider, halka yarı yolda kalır.
  - STEP: "Port kapağı N — <portlar>" ayrı gövdedir. Montaj STEP'inde halka, vida, pul ve burçlar da bulunur. FDM'de STL ZIP'inde kapak STL'i baskı yönündedir.
  - Teknik resim: "Port kapakları" paftası. Her kapak için dış yüz görünüşü, vidalardan geçen kesit ve kanal detayı (ISO 5455 10:1 / 5:1 / 2:1) çizilir; O-ring serbest hâlde, sıkışma yazıyla verilir. Kapak başına not: O-ring, vida, pul, malzeme, radyüsler.
  - Montaj paftası ve malzeme listesi: kapak, O-ring, vida, burç ve pul satırları.
- *Kurallar:* IP-OPEN-PORT kalktı. Yeni kurallar IP-PORT-SEAL, IP-PORT-PANEL, PORT-PLUG, PORT-PLUG-REACH, IP-COVER-FIT ve IP-COVER-ORING; kural sayısı 144 (§6.1).
- *Örnek kart, FDM PETG, IP65, Anında tasarımdan sonra:* Hata 0, uyarı 0 (V2.10; V2.9'da uyarı 1); katı model kurulur.
  - USB-C vidalı kapaklıdır. Ön yüz 3,94 mm içeridedir; köşe payı Y ekseninde (X'te 11,1 mm olurdu). Açıklık 13,21 × 7,36 mm ve pahlıdır. Kapak 32,9 × 16,5 × 4 mm; kanal 1,75 × 1,2 mm; O-ring 21,5 × 1,5 EPDM 70 (%2,2 gerili, %20 sıkışır); 2 × ISO 7045 M3 × 8, RX-M3Sx4.0 burç, sızdırmazlık pulu.
  - SMA panel parçası yolundadır: IP67 SMA kablo takımı, içte 50 mm. Klemens rakor yolundadır: M12 rakor (kablo Ø3,5–7 mm).
  - USB-C kart kenarından 1,2 mm taşar, kart–duvar boşluğu 1,14 mm'dir; ön yüz iç duvar düzlemini 0,06 mm geçer. V2.9'da bu PORT-INSERT uyarısı olarak kalıyordu:
    - Çentik IP'de conta kanalını keser.
    - İçeri alma kaviteyi kart boşluğu kadar büyütür; fişin derinliği 5,14 mm'ye çıkar (> 5 mm, PORT-PLUG-REACH hatası). Arama bu yüzden içeri almayı seçmez.
    - V2.10'da kaydırarak takma yolu sınanır (§5, Portlar): gereken kayma 0,06 + 0,5 = 0,56 mm, açık yol 1,14 mm (+X'te içeri alınmış SMA gövdesi ile duvar arası). PORT-INSERT-SLIDE bilgisi verilir, montaj paftasına "Takma sırası" notu yazılır; kavite büyümez (68,27 mm), ön yüz 3,94 mm içeride kalır.

**IP portlarının kullanımı (V2.11).** V2.10'a kadar her konnektöre adından bir yol veriliyordu; çoğuna vidalı kapaklı açıklık açılıyordu. Örnek kart dışındaki 4 kartın hiçbirinde IP65 kutu tasarlanamadı (`docs/IP65-LITERATUR.md` §1.1). Literatür ve ticari IP65 kutular ters yoldan gider: kart kutunun içinde kalır, duvara yalnız gereken bağlantılar açılır, her penetrasyon gerekçelendirilir; her delik, konnektör ve rakor bir sızıntı yoludur [M54], [M55]; su geçirmez kutunun genel ilkeleri [M50]. V2.11'de her portun bir **kullanımı** vardır; sızdırmazlık yolu kullanımdan türetilir (`web/js/ipport.js`).

| Kullanım | Anlamı | Duvarda | Yol |
|---|---|---|---|
| Kullanılmıyor | kutu kapalıyken kullanılmaz | açıklık yok | — |
| Servis (kapak açılarak) | programlama, SD kart gibi ara sıra işler | açıklık yok | kutu kapağı |
| Kalıcı kablo | kablo sürekli takılı | açıklık yok, konnektör içeride | kablo rakoru [M22] |
| Sahada tak-çıkar | kutu kapalıyken takılıp çıkarılır | IP67 panel parçası | panel parçası [M35] |
| Dışarıdan servis | kutu kapalıyken erişilir, sonra kapatılır | fiş zarfına göre açıklık | O-ring'li vidalı port kapağı |
| Açık (IP yok) | yalnız kullanıcı seçerse | açıklık | yok; IP-PORT-SEAL hatası |

- *Varsayılan (en az penetrasyon):* RF koaksiyel (SMA, RP-SMA, BNC, M12) sahada tak-çıkar; kablo ucu (klemens, Phoenix, JST, Molex, XT) kalıcı kablo; kartın güç girişi kalıcı kablo; diğer bütün konnektörler kullanılmıyor. Güç girişi en çok bir porttur: DC jak; DC jak yoksa ve kablo ucu varsa yok (güç kablo ucundan gelir); ikisi de yoksa ilk USB cihaz portu (USB-C > mikro-B > mini-B > USB-B).
- *Öncelik:* kullanıcının seçimi > kapatılmış port (kullanılmıyor) > eski projedeki yol alanı (`seal`, V2.9–V2.10; eski proje aynı geometriyi verir) > elle eklenen port (dışarıdan servis) > senaryo (`usageAll`, bütün portlara aynı kullanım; yalnız proje dosyasından, korpus için) > varsayılan. Seçim Gelişmiş görünümde port listesinde, Temel görünümde kontrol listesinde port başına yapılır. IP-PORT-USAGE bilgisi her portun kullanımını ve varsayılan olup olmadığını yazar. Anında tasarım yalnız varsayılan kullanımı değiştirebilir (§6.10).
- *Port adı (görülmemiş kartlar):* varsayılan olarak port sayılan parça, adında dış arayüz türü olan (USB, RJ45 ya da Ethernet, HDMI, jak, SD, SIM, buton, klemens…) ve iç ara bağlantı sınıfında olmayan parçadır (`web/js/ports.js` `isPortName`). İç ara bağlantılar kartın üstünden ya da altından takılır, duvardan erişilmez: pin başlığı, köprü, pin soketi, IDC, FFC/FPC, kart-kart, mezzanine, SO-DIMM. Kablo ucu üreticileri (Phoenix, JST, Molex, XT, klemens) kart parçasına da "header" dediği için bu sınıftan çıkarılır. Türünü söylemeyen "Conn_…" adı port sayılmaz; kullanıcı açarsa fiş zarfının genel yedeği uygulanır. Konnektör ailesi önce arayüz adıyla aranır: "HDMI Type A/D" HDMI ailesidir, USB-A sanılmaz.
- *Fiş zarfı:* aile tablosundan (`web/rules/plugs.json`; USB-C zarfı [M36] ve microSD kart ölçüsü [M56]; diğer zarflar ve öbür fiş boyları (V)); aile bilinmiyorsa genel yedek (kesit + her yanda 2 mm, boy 30 mm) ve PORT-PLUG uyarısı ("Fiş ölçüsü gir"). Fişin kavranabileceği en büyük ön yüz derinliği fiş boyu − 10 mm'dir (`grip_min`, V): USB-C 15 mm, microSD kartı 5 mm.
- *Fiş bölgesi (IP-PLUG-ZONE):* kart içeride kaldığı için servis, kalıcı kablo ve sahada tak-çıkar kullanımında fiş gövdesi ve gerilme gidericisi de içeride kalır. Konnektörün önünde fiş boyu kadar boş hacim bırakılır; kalıcı kabloda rakorun iç boyu, sahada panel parçasının iç boyu eklenir. Kalabalık kenarda (iki kalıcı kablo portunun orta noktaları rakorun anahtar ağzı köşe ölçüsü + 3 mm'den yakın, V) rakorlar konnektörlerin orta noktalarının ortalaması çevresinde bu aralıkla dağıtılır; kablo konnektör ekseninden kaydığı için kalıcı kablolara bükme payı (`PLUG_BEND` 10 mm, V) da eklenir. Kavite o kenarda bu hacmi kapsayacak kadar uzar. Fişi rakordan geçmeyen önceden fişlenmiş kabloda bölünebilen kablo girişi kullanılır [M51], [M52].
- *Sığmayan port kapağı (IP-COVER-FIT):* nedene göre üst boşluk, kartı yükseltme (standoff), o kenarda kenar payı (`sideRoom`: kavite uzar; iki uçtan taşan kapakta iki kenar birlikte) ya da komşu kapakla birleştirme önerilir; son seçenek her zaman servis kullanımıdır. Sığmayan rakor ya da panel parçasında (PNL-AUTO-FAIL) kenar payı önerilir.

**Kapak sıkıştırması (IP-CLAMP-PITCH, V2.11).** Kapak kenarı iki sıkıştırma noktası (vida) arasında iki ucu ankastre bir kiriş gibi eğilir: δ = q·p⁴ / (384·E·I). Aralığın ortasında conta statik bandın altına inmemelidir: δ ≤ d·(ε − ε_min). Buradan iki vida arası en büyük aralık p_max = ⌊(384·E·I·d·(ε − ε_min) / q)^¼⌋ (`web/js/ipcalc.js`):

- q, O-ring'in birim boydaki tepkisidir: q = E_s·d·(1,25·ε^1,5 + 50·ε^6), Lindley [M46]. E_s elastomerin modülüdür, Shore A sertliği S'den Gent bağıntısıyla: E_s = 0,0981·(56 + 7,62336·S) / (0,137505·(254 − 2,54·S)) MPa [M47]; 70 Shore A → ≈ 5,5 MPa. d = 1,5 mm, ε = %20 → q ≈ 0,95 N/mm; değer Parker'ın 0,070" kesit grafiğiyle mertebe olarak uyuşur (IP65-LITERATUR §3.2).
- ε_min = %10, statik contada izin verilen bandın alt sınırıdır [M48] (`sealing.json` `squeeze_min`).
- E kapak malzemesinin çekme modülüdür (kural dosyasında `tensile_modulus_mpa`; yoksa bilinen en esnek değer 1500 MPa ve bulguda not). I = b·t³/12; b kenar şeridi (et kalınlığı), t kapak kalınlığıdır. Kapağın iç kısmının rijitliğe katkısı sayılmaz (ihtiyatlı).
- FDM PETG kapakta (t = 4 mm, b = 4 mm) IP65 için p_max ≈ 37 mm. V2.10'daki sabit 80 mm sınırı plastik kapakta gevşek, alüminyumda sıkıydı; FDM sonucu ~35 mm pratiğiyle uyuşur [M50].
- *Kutu kapağı:* vidalı (kartın vidalarıyla) kapakta aralık aşılırsa "Köşe vidaları" önerilir. Köşe vidalı kapakta bir kenarın vidaları arası p_max'ı aşarsa o duvara kenar boss'u ve vidası eklenir: önce eşit aralıklı ⌈L/p_max⌉ − 1 nokta, engel varsa açgözlü yerleşim (`planEdgeSpots`). Açıklıklar, rakorlar, panel parçaları, fiş bölgesi ve kart parçaları engeldir. Boss'lar için kavite o kenarda uzar; boss'a yer kalmayan duvar bulguda nedeniyle yazılır. Kalan aralık için eti (kenar şeridi ve aynı malzemede kapak) kalınlaştırma önerilir; IP gereğinden (IP-RIM ya da en büyük conta aralığını karşılayan en ince et) en çok 0,5 mm kalın et GEN-WALL-RANGE'de gerekçesiyle bilgi verir.
- *Port kapağı:* iki vidası arası p_max'ı (plakanın kalınlığıyla) aşarsa ara vida eklenir. Ara vidaya yer yoksa yalnız kapak plakası kalınlaşır: p_max'ı karşılayan en ince plaka, en çok ilk kalınlığın 2 katı (V). O da yetmezse ortadaki port için servis kullanımı önerilir.

**Isı (IP-THERMAL, V2.11).** Sızdırmaz kutuda hava değişimi yoktur; ısı yalnız duvarlardan çıkar. İç sıcaklık artışı ΔT ≈ 0,21·Q/A + 0,6 °C'dir (Q ısı yükü W, A dış yüzey m²; [M15] bağıntısının metrik karşılığı, [M53]). Kullanıcı ısı yükü ve en yüksek çalışma sıcaklığı girerse en yüksek ortam + ΔT, gövde ve kapak malzemesinin sürekli kullanım sıcaklığıyla karşılaştırılır. Aşılırsa uyarı verilir; metin bu ısıyı atmak için gereken dış yüzeyi ve seçenekleri yazar: daha büyük kutu, metal gövde, sıcak bileşenden duvara ısı yolu. Isı yükü girilmediyse bilgi verilir. Bağıntı doğal taşınım ve ışınımla soğuyan, ısısı dağılmış kutu içindir; tek sıcak bileşenin yerel sıcaklığını vermez.

**Korpus kapısı (V2.11).** IP kuralları örnek karta göre ayarlanmasın diye her değişiklik bütün örnek kartlarda sınanır (`tools/corpus.ps1`, rapor `docs/KORPUS.md`). 9 kart × {FDM PETG, CNC Al 6061} × {IP65, IP67} × 4 senaryo = 144 hücre: port başına varsayılan kullanım ve bütün portlara aynı kullanım (servis, dışarıdan servis, kalıcı kablo). Her hücrede Anında tasarım çalışır; ayrıca her kart IP65 FDM varsayılanda katı modele dönüştürülür. Kabul:

- İlk 5 kartta Anında tasarımdan sonra hata kalmaz; kalan her uyarının düzeltmesi vardır ya da bilgi düzeyindedir.
- 4 görülmemiş kart (Pico W, BeagleBone Black, Olimex ESP32-EVB, Jetson Nano) kurallar bittikten sonra eklenir ve düzeltmesiz koşulur; sonuç olduğu gibi raporlanır. Bir başarısızlık genel bir kural eksikliği gösteriyorsa kural genel olarak düzeltilir ve bütün korpus yeniden koşulur; karta özel ayar yapılmaz.
- Varsayılan IP65 FDM'de 9 kartın hepsi katı modele dönüşür.

V2.11 sonucu ve görülmemiş kartlarda bulunan genel eksikler (port adı sınıfı, RF adı, konnektör ailesi sırası) `docs/KORPUS.md` notlarındadır.

### 9.3 Havalandırma ve yoğuşma

Sıcaklık ya da rakım değişimine açık IP65 ve üstü kutuya, düşey yan duvarın üst kısmında membranlı basınç dengeleme elemanı konur; bu elemanla IP68 hedeflenmez [M4] ✓. Ikra IP65, IP66 ve IP67 seçildiğinde bu elemanı panel önerisi olarak sunar (IP-VENT); IP68 için nefes alan eleman önerilmez, eklenmişse uyarı verilir (bugün IP68 seçeneği yoktur). Yoğuşma bekleniyorsa takılı konumdaki en alt noktaya tahliye konur; tahliyelerin çoğu IPx5'tir ve IP sınıfını sınırlar [M4] ✓. Çiy noktası Magnus formülüyle (b = 17,625; c = 243,04 °C) hesaplanmalıdır; kaynağın örnek değerleri hatalıdır: 30 °C'de %70 nemde çiy noktası ~23,9 °C (~6 K), %40'ta ~14,9 °C (~15 K). Kendi ısısıyla biraz sıcak kalan kutuda yoğuşma olmaz; havalandırma nem almaz ve soğutmaz [M4] ✎.

### 9.4 Açıklık sınırları

Açıklık, etkin koşulların en kısıtlayıcısına göre boyutlanır:

| Koşul | Sınır | Kaynak |
|---|---|---|
| IP3X / IP4X | en küçük ölçü < 2,5 / < 1,0 mm | [M2] ✓ |
| Yangın muhafazası, üst ve yan (PIS üstü koni) | hiçbir ölçü > 5 mm değil ya da genişlik ≤ 1 mm; aksi hâlde iğne alev testi | [M6] ✓ |
| Yangın muhafazası, alt | ≤ 3 mm ya da ≤ 1 mm genişlik; V-1 parça altında ≤ 6 / ≤ 2 mm; PIS altında 30 mm silindir; 3. baskıda 5° aşağı izdüşüm (15 mm'ye kadar), kafes seçeneği kaldırıldı | [M6] ✓, [M8] ✓ |
| Yabancı cisim (Ek P): PS2/PS3 üstü, yerden < 1,8 m | ≤ 5 mm ya da ≤ 1 mm; ya da IP3X/IPX4; ya da panjur | [M6] ✓ |
| EMC (metal gövde) | §9.8 | [M17] ✓ |

1 mm'den dar yarık IP4X, üst açıklık ve Ek P'yi birlikte sağlar; 3 mm delik alt sınırı sağlar ama IP3X/IP4X'i sağlamaz. Ikra bu sürümde havalandırma yarığı üretmez; kurallar bu özellik eklendiğinde etkinleşecek ve bağlayıcı koşul adıyla raporlanacaktır.

### 9.5 Termal kaba tahmin ve sıcaklık gereksinimi

Sızdırmaz kutuda Q = k · A · ΔT, sac çelikte k = 5,5 W/m²K [M13] ✓; altı yüzü serbest kutuda ΔT [K] ≈ 0,21 · q [W/m²] + 0,6 [M15] ✓. Plastik için dolaşan k ≈ 3,5 W/m²K doğrulanmamıştır, kullanılmaz. Fanla V [m³/h] = f · Q / ΔT, f rakıma göre 3,1–3,5 m³K/Wh [M14] ✓. Isıl ped tüm tolerans aralığında %10–30 sıkışmalı, ~6,9 N/cm² (10 psi) basınç; pedler tek kullanımlıktır [M16] ✓. Ölçüt: en yüksek ortam + ΔT, en düşük sınırın (bileşen, pil, `max_service_temp_c`) payla altında kalmalıdır; aşılırsa sırasıyla duvara ısı yolu, yüzey büyütme, RF/EMC izin veriyorsa metal gövde, §9.4 sınırlarında havalandırma, en son fan. ΔT denetimi V2.11'de IP kutuda, kullanıcı ısı yükü girerse etkindir (IP-THERMAL, §9.2); IP'siz kutuda etkin değildir.

IP'siz kutuda etkin olan tek ısıl denetim REQ-TEMP'tir (§5): kullanıcının yazdığı en yüksek çalışma sıcaklığı malzemenin kural dosyasındaki sürekli kullanım sıcaklığıyla karşılaştırılır. Sürekli kullanım sınırı UL 746B bağıl sıcaklık indeksi (RTI) ya da üretici veri sayfasındaki uzun süreli kullanım sıcaklığıdır; RTI yalnızca incelenen özellik (elektriksel, darbeli ya da darbesiz mekanik) için geçerlidir ve ısıl şekil değiştirme sıcaklığı (HDT) yük altında sürekli kullanım sınırı yerine geçmez [M29] ○, [M30] ○, [N8]. Kendi ısınmasıyla oluşan ΔT bu karşılaştırmaya eklenmez.

### 9.6 Yangın ve malzeme sınıfı

PS1 ≤ 15 W, PS2 ≤ 100 W, PS3 > 100 W. PS2 yangın muhafazası gerektirmez; ancak gövde dahil yanıcı parçalar her potansiyel tutuşma kaynağından (PIS) 13 mm / 50 mm yangın konisi mesafesinde olmalı, değilse V-1 ya da V-0 gerekir; HB gövde yalnızca mesafe sağlanırsa kabul edilir. PS3 varsa ve yayılmayı kontrol yöntemi kullanılıyorsa kutu yangın muhafazasıdır, en az V-1 gerekir [M7] ✓. 1750 mm³'ten küçük ya da 4 g'dan hafif yanıcı parçalar muaftır; yanıcı parçalar kendiliğinden tutuşma sıcaklığının %90'ının (ya da 300 °C) altında kalmalıdır [M7, M8] ✓. UL 94: V-0 ≤ 10 s, V-1/V-2 ≤ 30 s (V-2'de alevli damla serbest), HB en düşük, 5VA delinmesiz [M9] ✓. Sınıf yalnızca test edilen kalınlık ve üstünde geçerlidir; en ince et listelenen kalınlıktan az olmamalıdır ○ (bu bilgi [M9]'da yoktur, ikincil kaynaklardandır). Kural dosyalarında alev sınıfı alanı henüz yoktur.

### 9.7 Yalıtım: hava aralığı ve yüzey kaçak yolu

Bu kurallar gerilim ve kirlilik derecesi girdisi gelince etkinleşecektir; bugün metal gövdede yalnızca bilgi notu verilir (GEN-CONDUCTIVE). ES1 ≤ 60 V DC, ES2 ≤ 120 V DC, şebeke ES3; ES3 ile erişilebilir parça arasında güçlendirilmiş yalıtım gerekir [M10] ✓.

Yüzey kaçak yolu, temel yalıtım, mm (IEC 60664-1 Tablo F.4); 63, 400 ve 800 V satırları [M10] ✓, 250 V satırı [M12] ○:

| Gerilim (RMS) | KD1 | KD2 MG I | KD2 MG II | KD2 MG III |
|---|---|---|---|---|
| 63 V | 0,20 | 0,63 | 0,90 | 1,25 |
| 250 V | — | 1,25 | 1,8 | 2,5 |
| 400 V | 1,0 | 2,0 | 2,8 | 4,0 |
| 800 V | 2,4 | 4,0 | 5,6 | 8,0 |

KD: kirlilik derecesi (KD1 sızdırmaz/kaplanmış kart, KD2 ofis, KD3 endüstri, KD4 dış ortam); MG: malzeme grubu, bilinmiyorsa IIIb. Güçlendirilmişte değer iki katıdır; satırlar arası doğrusal ara değer alınır. **Hava aralığı:** OVC II'de darbe gerilimi ≤ 150 V şebekede 1500 V, ≤ 300 V'ta 2500 V; KD2 temel yalıtımda 1,5 kV için 0,5 mm (IEC 62368-1: 0,76), 2,5 kV için 1,5 mm (1,8), 4,0 kV için 3,0 mm (3,8); güçlendirilmişte bir üst kademe; 3000 m'de katsayı 1,14 [M10] ✓. **Katı yalıtım:** plastik duvar tek yalıtımsa güçlendirilmişte ≥ 0,4 mm [M11] ✓; ince ya da katman boşluklu FDM duvar katı yalıtım sayılmaz. ES3 iletkeninden birleşim yerleri, yarıklar ve dışa uzanan metal vidalar üzerinden giden yollar güçlendirilmiş değerleri sağlamalıdır ○. Eksik girdide varsayım: MG IIIb, KD2, 2000 m, OVC II.

### 9.8 EMC (metal gövde)

SE = 20 · log10(λ / 2L) − 20 · log10(n), L ≤ λ/2 için; 100 MHz'de açıklık ≤ 10 mm [M17] ✓. 1 GHz'de 40 dB için ~1,5 mm, 2,45 GHz'de 20 dB için ~6,1 mm; iki vida arası en az vida aralığı boyunda bir açıklık sayılır; dalga kılavuzu kesimi f_c [GHz] = 150 / g [mm] [R15] ✓. Kapalı metal ekrandan gerçekçi beklenti 30–40 dB'dir [R12] ✓. Eloksal yalıtkandır; temas ve topraklama yüzeyleri maskelenir [C17] ○. Frekans girdisi olmadığından etkin değildir.

## 10. Anten ve RF kuralları

### 10.1 Yasak bölge

| Durum | Mesafe | Kaynak |
|---|---|---|
| ESP32 modül PCB anteni, kutu içinde tüm yönlerde | ≥ 15 mm | [R1] ✓ |
| Microchip WBZ45 tipi iz anteni: genel / metal aralayıcı | ≥ 10 / ≥ 31,75 mm | [R3] ✓ |
| Esnek PCB anten: metal, bileşen, toprak / diğer metal | ≥ 20 önerilen / ≥ 4 mm | [R8] ✎ |
| Metal yüzey yakını | < 10 mm ciddi kayıp, 10–15 mm uygulanabilir, > 15 mm kabul; kayıp 3–10 dB | [R14] ✓ |
| Metal şasi, standoff, insert, vida | ≥ 25,4 mm | [R4] ○ |
| Çip anten üstü/altı toprak, pil, metal plaka | > 6 mm | [R6] ✓ |
| GNSS yama: kapak / 3 mm'den yüksek bileşen / modül kenarı | ≥ 5 / ≥ 10 / ≥ 10 mm | [R13] ✓ |
| Hücresel gömülü anten, diğer metal | 20 mm | [R9] ✓ |

**Seçim:** önce modülün veri sayfası, sonra üretici ailesi, en son genel kural. Değerler ortalanmaz; özgüllük eşitse en tutucusu alınır. Mesafeler bant ve parçaya özgüdür (çoğu 2,4 GHz, GNSS L1, LTE); başka bantlara milimetre ölçeklenerek değil dalga boyu kurallarıyla taşınır. **RF-KEEPOUT-METAL** anten (ad belirteçleriyle tanınan anten parçası; yoksa RF modülü ya da kablosuz yonga) çevresinde 15 mm içindeki metal parçaları arar: metal vida, pirinç insert, Helicoil, somun, metal aralayıcı, tabandaki montaj vidası ve DIN rayı. 15 mm, Espressif modüllerinin genel değeridir [R1] ve `design.js` içinde sabittir; modüle özgü değer girilemez, metal için daha büyük üretici değerleri (20 / 25,4 / 31,75 mm) §11'deki iki bölgeli modele bırakılmıştır. Düzeltme önerisi plastik vida ya da deliği kullanmamaktır.

### 10.2 Metal gövde ve malzeme

İletken gövdede (ör. CNC 6061) iç anten varsa **RF-METAL-BODY** hata verir ve şu çözümlerden birini önerir: panel SMA ile dış anten (önden takılan örnekte Ø6,40 mm D delik, 5,99 mm düzlük, panel ≤ 2,90 mm [R18] ✓; arkadan takılanda Ø6,35 ± 0,05 mm, panel ≤ 10,5 mm [R19] ✓); en uzun kenarı ≥ λ0/2 olan yalıtkan RF penceresi (2,45 GHz'de 61 mm, 1575,42 MHz'de 95 mm, 868 MHz'de 173 mm) [R14] ✓; ya da plastik kapak. Metal gövde ve plastik kapakta bilgi (anten yalnızca kapak yönünde yayın yapar), plastik gövde ve iletken kapakta uyarı verilir; panel RF konnektörü varsa geçer. Metal kaplama ya da iletken conta antenin üstünü örtmez; RF penceresi açıklık sınırından muaftır.

*V2.11:* Kullanıcı kapak malzemesi seçmediyse ilk düzeltme RF geçirgen kapaktır: gövdenin sürecindeki ilk bulunan malzeme, sıra PC, ASA, PETG, ABS (V; PC darbe ve sıcaklık dayanımıyla IP muhafaza kapaklarında yaygındır). Kapak seçilince hata bilgiye düşer. Panel SMA konnektörü kartta RF çıkışı (u.FL) ister; ikinci seçenek olarak kalır. RF parçası adla tanınır: anten adları ve kablosuz yonga ve modül aileleri (Espressif ESP32/ESP8266, WROOM/WROVER, Infineon CYW43, Broadcom BCM43, Nordic nRF, TI CC1101/CC13xx/CC25xx/CC26xx/CC32xx, Semtech SX126x/SX127x/LLCC68, HopeRF RFM, XBee, STM32WB/WL, EFR32, RTL87xx, WL18xx, ATWINC; WLAN, wireless, Zigbee; V, üreticilerin ürün aileleri [R24]). Ada bağlı olmayan güvenlik ağı: iletken gövdede adla tanınan anten ya da kablosuz modül yoksa RF-METAL-BODY bilgi verir; kartta radyo varsa gövde sinyali keser.

Plastik antene dielektrik yük bindirir: 2,4 GHz'de plastik kasadaki MIFA anten 100–200 MHz aşağı kaymıştır [R5] ✓. TI örneğinde 868 MHz anten kasaya 1 mm uzaklıkta 862,875 MHz'e kaymış (SWR 2,53:1, %18 güç kaybı), elde 847 MHz'e (SWR 6,61:1, ~%50 kayıp); TI kaymanın öngörülemeyeceğini, ölçülmesi gerektiğini belirtir [R7] ✓. Esnek antenlerin çoğu 2–3 mm ABS'ye göre ayarlanır; anten üstündeki et ve malzeme ayar koşuluyla aynı kalmalı, karbon siyahı ve nem çeken naylondan kaçınılmalıdır [R8] ✓. **RF-LOSSY-MATERIAL** yalnızca karbon elyaf dolgulu malzemeleri (PA-CF, PETG-CF ya da kural dosyasında `carbon_filled`) anten bölgesinde işaretler [R16] ○; karbon siyahı ve naylon için yalnız bu not vardır [R8] ✓, denetim yoktur. 1 MHz dielektrik sabitleri (ABS 3,2–3,3; PC 2,9; POM 3,7) yalnızca sıralama içindir [R22] ○. FDM dolgu oranı εr'yi güçlü değiştirir (3,5 GHz'de PLA %100'de 2,89, %25'te 1,60) [R23] ○; anten üstü duvar tam dolu basılmalıdır.

### 10.3 Yerleşim

Anten kart kenarında, özelliksiz bir duvara ya da kapağa bakar; kenar tutucu, kart kılavuzu ya da kulak anten kenarının önüne gelmez [R1] ○, [R4] ○. DIN rayı ve metal pano antenin yakınındaki metal sayılır; kapalı metal panoda dış anten önerilir [R7] ○. U.FL fişinin takılı yüksekliği en çok 2,5 mm'dir; 1,13 mm koaksiyelde bükme yarıçapı tek bükümde ≥ 5, sürekli esnemede ≥ 30 mm [R20] ✓, [R21] ✓; kablo < 150 mm, döngüsüz [R8] ✓.

### 10.4 Doğrulama planı

Ikra'nın RF kuralları yalnızca geometrik ön koşulları denetler; kutunun anteni kaydırdığı ve bunun öngörülemeyeceği konusunda kaynaklar birleşir [R7]. Şu ölçümler her durumda gereklidir:

- Bant boyunca S11 ≤ −10 dB; serbest uzayda, kutuda ve elde ya da takılı konumda (vücut yerine 0,33 L su şişesi) [R17] ○.
- Tam dizilmiş kart son kutudayken eşleştirme devresinin yeniden ayarı [R5] ○; son üründe veri hızı ve menzil testi [R1] ○.
- Hücresel üründe anten verimi (ABD, PCB > 107 mm) alt bantta ≥ %32, üstte ≥ %50, Avrupa'da ≥ %20; bant kenarında geri dönüş kaybı ≥ 4 dB [R10] ✓; kutu kapalı TRP/TIS hedefleri, ör. GSM850 TRP ≥ 26 dBm, TIS ≤ −99 dBm [R9] ✓.
- GNSS hücresel vericinin yanındaysa ≥ 40 dB yalıtım; 10 dB yalnızca ana ve çeşitleme hücresel anten çifti içindir [R12] ✎.

## 11. Bilinen sınırlar ve sonraki aşamalar

| Konu | Bugün | Sonraki adım |
|---|---|---|
| Gereksinim girişi (gerilim, güç, ortam, rakım, RF bandı, kirlilik, UV, adet) | Yalnızca en yüksek çalışma sıcaklığı (REQ-TEMP) ve IP kutusunda ısı yükü (IP-THERMAL, V2.11); yalıtım, yangın ve EMC kuralları etkin değil. | 2. adımın (Üretim ve sabitleme) gereksinim girdilerinin genişletilmesi; eksik girdide tutucu varsayılan ve "varsayım" işareti. |
| Katı üzerinde et haritası | Yok; son inceleme yalnızca işlem raporunu (kenar işlemi, çıkma açısı, kurulum) denetler. | Işın örneklemesiyle et haritası; ince, kalın, değişken bölgeler [A22]. |
| Boss oyma, nervür, gusset, köşe bloklarının boşaltılması | Üretilmiyor; INJ-BOSS-WALL ve INJ-UNIFORM-WALL yalnız uyarır; köşe boss'u ve kenar tutucu pedleri dolu. | Özellik üreticileri [K2, K4, K10]. |
| 3B bulgu işaretçileri | "Göster" PCB bileşenine ya da gövde, kapak, klips düzeyine odaklanır; özellik düzeyinde işaretçi yok. | Gövde özelliklerine kimlik; bulgudan modele git [A1, A20]. |
| 3B önizleme görünümü | Renkler doğal renk varsayımı (bir kısmı kaynaklı), opaklık ve parlaklık temsilî; kullanıcı renk seçemez; yüzey deseni gerçek pürüz değil, görsel; görünüm teknik resme ve STEP'e aktarılmaz. | Kullanıcı rengi ve RAL seçimi; kalıp doku sınıfı (VDI 3400, MT) girdisiyle desen; görünümün montaj STEP rengine aktarılması. |
| Doku çıkma açısı | Doku girdisi yok. | Doku derinliğine göre ek açı [K13]. |
| Anten yasak bölgesi | Sabit 15 mm; modüle özgü değer girilemiyor. Anten katısı olmayan kartta (ör. Pico W, anten bakır izdir) bölgenin merkezi kablosuz yongadır (V). | Metal ve dielektrik için iki bölgeli model; kart üstünde anten bölgesi girişi. |
| RF tanıma (V2.11) | RF parçası yalnız adla tanınır: anten adları ile kablosuz yonga ve modül aileleri (V). Liste eksik kalabilir; adla tanınmayan radyo için yalnız iletken gövdede bilgi verilir. Radyosuz bir aile üyesini (ör. ESP32-P4) RF sayabilir. | ECAD niteliklerinden RF bileşeni; kullanıcının parçayı RF olarak işaretlemesi. |
| Conta | Vida aralığı V2.11'den beri kapak şeridinin sehim modeliyle (p_max). Bağıntılar ikincil kaynaklıdır, kapağın iç kısmının rijitliği sayılmaz (ihtiyatlı) ve model deneyle doğrulanmadı. Kenar boss'u rakorların arasına ya da üstüne konmaz; duvarı rakor ve fiş bölgesiyle dolu kenarda aralık sınırı aşılabilir (Jetson Nano, kalıcı kablo; `docs/KORPUS.md`). Doluluk alt sınırı (%60) ve hedefi (%75) veride yok; IP68 seçeneği yok. | Kapak sehimi ve sızdırmazlık deneyiyle doğrulama; rakor aralarına ya da üstüne kenar boss'u; Parker penceresinin tamamı. |
| Isı (V2.11) | IP-THERMAL kutu ortalamasıdır: doğal taşınım ve ışınım, ısı dağılmış kabul edilir. Tek sıcak bileşenin yerel sıcaklığı, güneş ışınımı ve iç fan hesaba girmez; ısı yükü kullanıcı girdisidir. | Bileşen bazlı ısıl model; dış ortam girdisiyle güneş yükü. |
| FDM sarkma özellikleri | Yalnızca pencere köprüsü ve büyük yatay delik notu; damla delik ve kurban katman yok; baskı yönü sabit. | Özellik taramasıyla sarkma ve köprü denetimi. |
| CNC kurulum, ham malzeme, özellikler arası takım erişimi | Bağlama ve stok yalnızca bilgi; tek freze çapı tüm özellikler için (frezeden dar port açıklıkları yalnızca uyarıyla ayrı freze ister). | Özellik başına takım seçimi; yeni CNC kuralları [C1, C2]. |
| Tolerans zinciri | Yalnızca kapak geçmesinde. | En kötü durum ve RSS tablosu. |
| Bulgu izleme | Kararlı parmak izi ve eşleşmeyen muafiyet listesi var; metni değişen bulgunun muafiyeti yeniden bağlanmaz, ölçüsü ya da sınırı kötüleşen bulgunun muafiyeti onu örtmez; önceki çalıştırmaya göre yeni/değişmemiş etiketi, SARIF benzeri dışa aktarım ve kural başına seviye ayarı yok. | [A13], [A1] |
| Katalog yakınsama denetimi | Her hatanın düzeltmesi olduğu ve zıt yönlü düzeltme bulunmadığı yüklemede denetlenmiyor. | Statik katalog denetimi [A7]. |
| Katı model oluşturma | Başlamış bir oluşturma iptal edilemez; yalnızca en son değişiklik sıraya alınır. | Çekirdeğin kesilebilir çalıştırılması. |
| Geçmeli kapak | Yalnızca kapakta konsol kol ve gövde duvarında pencere var. Takma ve sökme kuvveti Bayer formülüyle bulunan üst tahmindir: veri sayfasındaki çekme modülü sekant modülden büyüktür, sürtünme katsayısı tablo aralığıdır ve tabloda olmayan plastiklerde vekil satır kullanılır. Sürünme, yorulma ve sıcaklık ile nemin uzamaya ve modüle etkisi hesaplanmıyor. Kalıpta geçiş penceresi modele çizilmiyor, yalnızca bilgi olarak yazılıyor. Bazı malzeme değerleri doğrulanmadı ([D4]–[D6], [D19]). | İzokron gerilme–uzama eğrisinden sekant modül; sıcaklık ve neme göre modül; gövde duvarında kol; geçiş penceresi geometrisi; ilk parça testi. |
| IP portları (V2.9–V2.11) | Fiş zarfı tablosunda yalnızca USB-C zarfı [M36] ve microSD kart ölçüsü [M56] kaynaklıdır; diğer aileler, öbür fiş boyları ve kavrama payı (10 mm) varsayımdır. Kablo bükme payı panel parçası kablosunda 25 mm, kalabalık kenarda fiş bölgesinde 10 mm varsayımdır. Ailesi tanınmayan portta (klemens dahil) genel fiş boyu 30 mm (V) kullanılır; örnek kartın kutusunu +Y'de ≈ 36 mm büyüten, klemense giren kablonun bu genel boyu ve rakorun iç boyudur. Dışarıdan servis kullanımında kısa fiş (microSD kartı, erişim 5 mm) kapak, et ve fiş bölgesinin arkasında kalınca kavranamaz (PORT-PLUG-REACH hatası; `docs/KORPUS.md`). IP67 SMA kablo takımının kesim ölçüsü çizimden doğrulanmadı (SMA panel tipinin değerleri). Takma yolu (V2.10) yalnızca tek duvara kaydırma olarak sınanır; eğik sokma (anakartlardaki gibi) modellenmez. Kaymada kart ve parçaları yalnız kutu öğelerine karşı sınanır; panel parçaları, rakorlar ve port kapaklarının karttan sonra takıldığı varsayımdır (V). İçeri almada konnektörün önünde kart boşluğu kadar yer kalır; fiş derinliği bu kadar artar. Kapak düz dikdörtgen plakadır, kavisli yüze ya da köşeye oturmaz. | Fiş zarflarının üretici çizimleriyle doğrulanması, D-sub ve diğer aileler; klemens için kablo soyma ve bükme yarıçapına dayalı ayrı bir fiş bölgesi; kısa fiş için duvar cebi ya da parmak oyuğu; eğik sokma yolu; içeri alınan kapaklı konnektörün önünde yalnızca takma payı; kablo takımı çiziminden kesim ölçüsü. |
| Port adı (V2.11) | Port adla tanınır (arayüz türü sözcüğü; iç ara bağlantı sınıfları hariç). Yalnız parça numarasıyla adlanan konnektör (ör. Olimex LAN1, PWR1, CON1) port sayılmaz, kullanıcı açar; adında "Ethernet" geçen pin başlığı (Jetson J38 PoE) RJ45 sayılır; alt türü yazılmamış USB'nin ("USB_Host") ailesi yoktur, PORT-PLUG fiş ölçüsünü sorar. | Parça kitaplığından ya da BOM'dan konnektör türü. |
| Çentik dolgu dili (V2.12) | 1 mm alt sınırı varsayımdır (V). Dil ucunda giriş pahı yoktur; kapak takılırken dil çentiğe yanlardaki kapak boşluğuyla girer. Port başına dil kapatılamaz (dilsiz çentik seçeneği yok). Teknik resimde dil ayrıca ölçülendirilmez. | Dil ucuna giriş pahı; port başına dil seçeneği; teknik resimde dil ölçüsü. |
| Kart yönü (V2.13) | X ya da Y eksenine dik kart ±90° döndürülür (orient.js). Eksenlere eğik duran kart döndürülmez. Z'ye dik ama ters duran kart (yüksek bileşenleri altta) bugünkü gibi çevrilmez. Kartın kendi düzleminde dönüş yok. Ölçüler, kutu, STL ve teknik resim döndürülmüş konumda; yalnız STEP çıktısı kartın asıl konumuna döner. | Eğik kart için PCB düzleminden dönüş; ters kartı çevirme seçeneği. |
| Plaka kalınlığı (V2.13) | Kalınlık plakanın en büyük iki karşılıklı düz yüzünden ölçülür (plate.js). Her yüz kartın sınır kutusu alanının en az %30'u olmalı (V); tutmazsa sınır kutusu kullanılır. Plakadan 0,2 mm'den az taşan yüz (bakır, lehim maskesi, ince pad) plakaya sayılır (V). Çıkıntının türü ayırt edilmez; hepsi "lehim/pad çıkıntısı" adıyla engeldir. Kart tespiti sınır kutusuyla yapılır: çıkıntılarla 6 mm'yi aşan gövde kart sayılmaz. Kapak borusu sınaması kartın üstündeki her engeli sayar; deliğin yanında boru ucundan alçak bir lehim olsa da boru kurulmaz (güvenli taraf). | Çıkıntıyı türüne göre ayırmak (lehim, pin ucu, pad); boru ucunun altında kalan alçak çıkıntıyı engel saymamak. |
| Anında tasarım | Yalnızca ön inceleme bulguları; uyarılar eşit ağırlıklı; hamleler yalnızca bulguların düzeltme seçeneklerinden; karar bedelleri ve en az delik sayısı proje varsayımı; budama sezgisel. Seçtiği port kullanımı (V2.11) port girdisine yazılır; sonraki çalıştırmada kullanıcının seçimi gibi korunur. | Kural önceliğine göre uyarı ağırlığı; katı model sonrası bulguların aramaya alınması; aralayıcı malzemesi gibi yeni seçenekler; aramanın seçtiği kullanımın kullanıcı seçiminden ayrı tutulması. |
| Korpus (V2.11) | 9 örnek kart, yayımlanmış belgelerden kutu gövdeli basit modeller; parça adları belgelerdeki etiketlerdir, gerçek ECAD dışa aktarımı değildir. Dört görülmemiş kart kural yazımında görüldü; şu an görülmemiş kart yok. | Gerçek ECAD dışa aktarımlarıyla korpus; her sürümde yeni görülmemiş kart. |
| Titreşim, DFA | Yok. | Steinberg yaklaşımı [M23]; parça sayısı ve tek yönlü montaj [A28, M24]. |

## 12. Sorumluluk notu

Ikra'nın raporu ve DFM paftası yalnızca şunu söyler: **"Tasarım niyeti belirtilen kurallarla uyumludur; üretim öncesi üretici onayı gerekir."** Hiçbir zaman "sertifikalı", "standarda uygun" ya da "onaylı" demez. IEC 62368-1 baskıları arasındaki farklar ve IEC 60529 test ayrıntıları laboratuvar onayı gerektirir.

Kurallar yayımlanmış kılavuzların tipik değerleridir; üretici (baskı servisi, atölye, kalıpçı) kendi sınırlarını uygular ve nihai karar üreticinin DFM incelemesi ile prototip testleriyle verilir. Otomatik uyarı parçanın yapılamayacağının kanıtı değildir [A14]; geçen bir denetim de kusursuzluk güvencesi vermez. Kozmetik yüz, yolluk girişi (gate) ya da ayırma çizgisi gibi seçimler mühendis incelemesine bırakılır; sürümden önce son katı model ayrıca incelenmelidir [A19].

## 13. Sürüm geçmişi

- **V2.15 (Aralık 2026):** Örnek kartların gerçekçi çizimi (algoritma ve uygulama kodu değişmedi).
  - Sorun: dokuz örnek kartın bütün bileşenleri düz kutuydu; kullanıcı çizimlerin daha ayrıntılı görünmesini istedi. Üçüncü taraf modeller (GrabCAD) lisans ve boyut yüzünden siteye konamaz.
  - Çözüm: üreteç (`tools/make-sample-step.ps1`, biçimler `tools/sample-shapes.ps1`) her bileşen kutusunu türüne göre tek katı gövde olarak yazar. Kök prizma kutunun ayak izini doldurur; çıkıntılar ve cepler kutunun içinde kalır (ebeveyn dış hattına en az 0,05 mm); en yüksek çıkıntı kutunun üstüne, kök öbür yüzlere değer, böylece her ağın sınır kutusu V2.14'teki kutuyla aynıdır. Kart kenarına 0,75 mm'den yakın ya da duvarı geçen konnektörün ön dış hattı tam kalır, ağız yüze oyulur; port analizinin (`ports.js` sectionBeyond) baktığı kesit eski kutuyla aynıdır. Kartın altındaki konnektörler aşağı bakar. Dosya küçük kalsın diye aynı nokta, yön, vektör, düzlem ve renk kaydı bir kez yazılır; çıktı her koşuda aynıdır. İç ölçüler (ağız, dil, pin, kanatçık) tipik parça çizimlerinden yaklaşıktır (V); analize girmez.
  - Doğrulama, dosya: `web/test/samples.html` her örneği uygulamanın STEP işçisiyle okur ve V2.14 dosyalarından kaydedilen kutularla (`web/test/sample-boxes.json`) karşılaştırır: parça adları ve sırası, parça başına ağ sayısı, ağ kutuları (±0,001 mm), her B-rep yüzün üçgenlenmesi, kenardaki gövdelerin port kesiti, kart dışı her parçada ayrıntı, boyut en çok 1 MB. 9 kart × 7 = 63 sınama geçer. Kenar kesiti sınaması, Jetson J40'ta (kart kenarına 0,58 mm) düz başlığın CNC ve enjeksiyon payındaki ön diliminin yalnız taban yüksekliğinde kaldığını yakaladı; üst pin çiftine köprü eklendi (V).
  - Doğrulama, korpus: 9 kart × 3 süreç, Anında tasarımla: 27/27 sonuç V2.14 ile aynı, karar farkı 0. Katı model (FDM) 9 kartta kurulur; hacimler, sınırlar ve dosyalar V2.14 ile aynı. Üreteç iki kez koşuldu, dokuz dosyanın karması aynı. 701 birim testi geçer.
  - Boyut ve okuma: 47 KB (Pico W) ile 815 KB (BeagleBone Black) arası, toplam 0,87 MB'tan 3,95 MB'a; okuma 0,05–0,75 sn (görünmez Edge). Uygulama yalnız seçilen örneği indirir.
- **V2.14 (Aralık 2026):** Kartın dengeli tutulması ve hazır aralayıcı önerisi (§6.1, §6.10).
  - Sorun: V2.13'te GrabCAD UNO modelinde "Bu deliği kullanma" ile inceleme 0 hata, 0 uyarı veriyordu; ama kalan iki delik kartın aynı kenarındaydı, karşı kenar boşta kalıyordu ve bunu uyaran kural yoktu. FAS-COLLIDE yalnız deliği bırakmayı öneriyordu; sığacak boss çapı engellerin en yakınından değil, listede ilk çakışandan hesaplanıyordu.
  - Çözüm, FAS-HOLE-SPREAD (`edgehold.js` holdSpread, holdSpreadCheck; design.js çağırır): kullanılan delikler ve açık kenar tutucunun alt destekleri kartı tutan noktalardır. En az 3 nokta; yayılım (noktaların eksenlere paralel sınır dikdörtgeni / kart alanı) ve en dar genişlik (dışbükey zarfın en dar genişliği / kartın kısa kenarı) en az 0,25 (V). Kaynak [M57] (en az üç delik, kuvvetin eşit dağılımı) ve [M28] ○. Uyarının düzeltmesi "Kart kenarı tutucu"dur; delikli kartta kenar tutucu vidalara ek alt destek koyar, en az üç destek istenmez, kapak baskısı yeri yoksa bilgi verilir. Kural, kontrol listesindeki "Kart sığıyor" satırına (FIT_RULES) girer; 150 kural.
  - Çözüm, FAS-COLLIDE: sınır kartın altındaki en yakın engelden hesaplanır, bulgu o engeli gösterir. Seçili vida boyutunda hazır altıgen aralayıcı (köşeden köşeye = anahtar ağzı × 1,155) bu çapa sığıyorsa ikinci seçenek olarak önerilir. Aralayıcı tipi bütün deliklere uygulandığından seçenek "yalnız kullanıcıya" işaretlidir (`manual: true`): Anında tasarım onu hamle saymaz (`instant.js` movesOf), kalan bulgunun gerekçesi bunu yazar. Toolbox'ta dişi-dişi aralayıcıya M2 eklendi (anahtar ağzı 4 mm, boylar 5–15 mm; Würth WA-SBRII [T15]).
  - Doğrulama, birim testleri: dört köşe deliği dengeli; aynı kenarda iki delik uyarı verir ve kenar tutucu önerilir; köşegen ya da sıra üzerindeki üç delik "doğru", bir köşede toplanmış üç delik "bölge" uyarısı verir; iki delik ve açık kenar tutucu birlikte dengelidir; kenar bandında yer olmayan kartta EDGE-SUPPORT uyarı, EDGE-PRESSER bilgi verir, FAS-HOLE-SPREAD uyarısı düzeltme önermez (kenar tutucu zaten açık). FAS-COLLIDE en yakın engeli seçer; M3 aralayıcı engel 3,5 mm'deyken sığar, 3,2 mm'deyken sığmaz; M2 kütüphaneden gelir; standoff yönteminde ya da kütüphanede olmayan boyutta öneri yoktur. Arama "yalnız kullanıcıya" düzeltmeyi denemez. 701 test, 0 başarısız.
  - Doğrulama, korpus: 9 kart × 3 süreç, yerelde duran gerçek kart × 3 ve GrabCAD UNO × 3 (V2.13 karşılığı 877186a'dan yeniden koşuldu). 33/33 sonuçta Anında tasarım kararları ve son durum V2.13 ile aynı. ESP32-DevKitC'de delik olmadığı için sonuç birebir aynıdır. Diğer 30 sonuçta tek fark yeni FAS-HOLE-SPREAD satırıdır; hepsi dengeli (en küçük yayılım 0,44, en küçük genişlik oranı 0,44). GrabCAD UNO FDM'de FAS-COLLIDE metni hazır M2 aralayıcıyı da anar; sınır (Ø5,56) aynıdır.
  - Doğrulama, tarayıcı (GrabCAD UNO, FDM): Anında tasarım yine DC jakı deliğinde durur; gerekçe aralayıcı kararının kullanıcıda olduğunu yazar. "Bu deliği kullanma" ile kart 2 noktadan tutulur ve uyarı çıkar; "Kart kenarı tutucu" ile 2 delik ve 4 kenar desteği (yayılım 0,92) dengelidir, inceleme 0 hata 0 uyarı verir, katı model kurulur. "Hazır aralayıcı (M2)" ile FAS-COLLIDE kalkar; inceleme döngüsü PCB altı yüksekliğini 8 mm'ye çıkarır (FAS-LENGTH), tabandan çıkan vida başı için uyarı kalır (havşa baş ya da lastik ayak).
- **V2.13 (Aralık 2026):** Kart yönü ve plaka kalınlığı (§11).
  - Sorun: SolidWorks gibi Y ekseni yukarı bakan araçlardan gelen montajda kart Y eksenine dik geliyordu. Yükseklikler Y'ye göre hesaplanıyordu. Delik bulucu yalnız Z'ye dik kartta çalıştığı için delik bulunmuyordu. Kutu tasarımı GEN-INPUT hatasıyla duruyordu.
  - Çözüm: yüklemede kart X ya da Y eksenine dikse ağlar tam ±90° dönüşle döndürülür (`orient.js`). Kart yatay olur, yüksek bileşenler yukarıda kalır; analiz yeniden yapılır. Yüksek taraf, kartın iki yanındaki en yüksek bileşen karşılaştırılarak seçilir; eşitse kartın + yüzü yukarı bakar. Bilgi notu dönüşü yazar ve STEP çıktısının asıl konuma döndüğünü söyler.
  - Çıktılar: ölçüler, kutu, STL ve teknik resim yatay konumdadır (baskı ve okuma için). STEP çıktısında gövde, kapak, klips, port kapakları ve montaj ters dönüşle modelin asıl eksenlerine döner.
  - Doğrulama, birim testleri: Y, ters Y ve X'e dik yapay kart döndürülünce Z'ye dik referansla aynı sonucu verir (kart kutusu, kalınlık, yükseklikler, delikler, parçalar). Z'ye dik kart değişmez. Ters dönüş ağları asıl yerine getirir. Tasarım aynı dış ölçüyü verir.
  - Plaka kalınlığı, sorun: aynı modelde kart gövdesine lehim bağlantıları modellenmiş; plakadan üstte 0,65 mm'ye, altta 0,8 mm'ye kadar taşıyor. Kalınlık sınır kutusundan 3,1 mm ölçülüyordu; asıl plaka 1,65 mm. Delik bulucu delik duvarının kalınlığın en az %60'ı olmasını istediği için dört Ø3,175 mm montaj deliğinin hepsi eleniyor, kart kenar desteğiyle tutuluyordu. Destek ve baskılar da plakaya değil lehim seviyesine göre konuyordu.
  - Plaka kalınlığı, çözüm (`plate.js`): kartın üst ve alt yüzü, kart eksenine dik üçgenlerin (|n| ≥ 0,9999) düzlem düzlem toplanan alanında yukarı ve aşağı bakan en büyük iki düzlemdir. Her biri kartın sınır kutusu alanının en az %30'u olmalı (V); tutmazsa sınır kutusu kullanılır. Plakadan 0,2 mm ve daha çok taşan B-rep yüzleri (V) taraf taraf adalara toplanır; eşik yüz başınadır, daha alçak yüz (pad, bakır döküm) adalara girmez ve lehimleri birbirine bağlamaz. Her ada "lehim/pad çıkıntısı" adıyla yükseklik hesabına ve tasarımdaki engellere girer: standoff çakışması, kenar desteği ve baskı, vida başı, kapak borusu, köşe boss'u. Delik bulucu plaka kalınlığını kullanır; çıkıntılar delik doluluğuna girmez. Kaydırarak takmada kartın hareket eden kutusu gövdenin tüm yüksekliğidir. Rapordaki PCB satırı kalınlığın nereden ölçüldüğünü yazar; bilgi notu çıkıntı sayısını ve en büyük yüksekliklerini verir.
  - Doğrulama, birim testleri (plaka): 1,6 mm plaka, altta iki ve üstte bir lehim, 0,05 mm pad aynı gövdede. Kalınlık 1,6 mm, dört delik bulunur, alttaki en büyük yükseklik lehimdir, pad çıkıntı sayılmaz. Geniş ama alçak bir yüzün (0,05 mm bakır döküm) üstündeki iki lehim ayrı ada kalır. Standoff altındaki lehim FAS-COLLIDE verir. Temiz plakada analiz sınır kutusuyla birebir aynıdır; düz yüzü olmayan gövdede sınır kutusuna düşülür. 687 test, 0 başarısız.
  - Doğrulama, korpus: 9 kart × 3 süreç (FDM PETG, CNC Al 6061, enjeksiyon ABS), Anında tasarımla. 27/27 sonuç sürüm damgası dışında V2.12 ile aynı; örnek kartların gövdesi yalnız plakadır. Yerelde duran, depoya girmeyen bir gerçek kart da 3 süreçte V2.12 ile aynı sonucu verir, FDM katı modeli kurulur.
  - Doğrulama, gerçek model: GrabCAD'den indirilen Arduino UNO R3 SolidWorks modeli (61,6 MB). Kişisel kullanım lisanslıdır; yalnız yerelde denendi, depoya girmez. Kart X ekseni etrafında +90° döner. Plaka 1,65 mm ölçülür (sınır kutusu 3,1 mm), 173 çıkıntı bulunur. Dört Ø3,175 mm montaj deliği bulunur. USB-B ve DC jakı -Y duvarında çentik olarak açılır; STEP sınır kutusunda kutunun dikey ekseni Y'dir.
  - Aynı modelde kullanıcıya kalan karar: Anında tasarım M2 seçer ve pin başlığının yanındaki deliği kullanmaz (oluşturulmuş UNO örneğindeki gibi). DC jakının arkasındaki delikte (-2,54; 13,97) Ø6,4 boss sığmaz: en çok Ø5,56 (FAS-COLLIDE). Sınırı jakın pin ağının sınır kutusu verir; asıl pin daha uzakta. Ama kartın altındaki bir lehim çıkıntısı da deliğe 3,28 mm'de; 0,2 mm boşlukla Ø6,4 yine sığmaz. En az üç delik korunduğu için arama burada durur; deliği bırakmak ya da daha küçük aralayıcı seçmek kullanıcının kararıdır. Denendi: "Bu deliği kullanma" ile inceleme 0 hata, 0 uyarı verir ve katı model kurulur. Ama kalan iki delik kartın aynı kenarındadır (y = 66,04); karşı kenar boşta kalır ve bunu uyaran kural henüz yoktur.
- **V2.12 (Aralık 2026):** Çentik dolgu dili (§5, Portlar). FDM'de görülen eksik: gövdede port çentiği açılıyor, kapak düz plaka olduğu için çentiğin açıklık üstündeki kısmı boş kalıyordu. Kapaktan inen dil bu boşluğu doldurur; ölçüleri, komşu açıklık kuralı ve süreç farkları (CNC'de ve enjeksiyonda kapak dilinin kesilmesi) §5'te. Yeni kural LID-NOTCH-TAB (bilgi); PORT-INSERT ve PORT-AUTO-NOTCH metinleri dolgu dilini anar. IP kutu değişmez.
  - Doğrulama: 9 kart × 3 süreç (FDM PETG, CNC Al 6061, enjeksiyon ABS), IP'siz, Anında tasarımla: 27/27 katı model kurulur, hata yok. 73 çentiğin 51'i dil alır; dil almayanlarda konnektör kutunun en yüksek parçasıdır (çentik kapağa kadar uzanır, ör. Arduino USB-B ve DC jakı, Raspberry Pi 4 USB-A yığınları) ya da arkasındaki yüksek parça dilin altını kapağın üstüne iter (Jetson microSD yuvası, modül). V2.11'e göre ön incelemede tek fark LID-NOTCH-TAB bilgisidir; dış ölçü, açıklıklar ve diğer bulgular aynıdır. IP korpusu (`docs/KORPUS.md`) değişmez.
- **V2.11 (Aralık 2026):** IP portlarının kullanımı, kapak sıkıştırmasının hesabı, ısı ve görülmemiş kartlarla korpus (§6.1, §6.10, §9.2, §10.2).
  - Örnek kart dışındaki dört kartta IP65 kutu tasarlanamıyordu: her konnektöre adından bir yol (çoğuna kapaklı açıklık) veriliyor, iç ara bağlantılar da port sayılıyordu. Literatür taraması (`docs/IP65-LITERATUR.md`) ve ticari IP65 kutuların uygulamasıyla her porta bir kullanım verildi; sızdırmazlık yolu kullanımdan türer, varsayılan en az penetrasyondur. Yeni kurallar IP-PORT-USAGE, IP-PLUG-ZONE, IP-THERMAL; kural sayısı 148.
  - Fiş zarfı aile tablosu, kavrama derinliği (fiş boyu − 10 mm), fiş bölgesi, kablo çapından rakor ölçüsü ve kalabalık kenarda rakor dağıtımı; IP-COVER-FIT nedene göre düzeltme önerir, son seçenek servistir.
  - IP-CLAMP-PITCH'in sabit tablosu yerine kapak kenarının sehim hesabı (Lindley, Gent, ε_min %10; FDM PETG IP65'te ≈ 37 mm). Köşe vidalı kapakta kenar boss'ları ve vidaları, port kapağında ara vida ya da kalın plaka otomatiktir. Al 6061 kural dosyasına çekme modülü eklendi.
  - Anında tasarım port kullanımı, kenar payı ve kapak malzemesi kararlarını seçebilir; kullanıcının seçtiği kullanımı değiştirmez ve kalan bulguda bunu yazar. En iyi aday hâlâ hata içeriyorsa arama en çok 800 hesap daha sürer [A33].
  - Port adı, RF tanıma ve konnektör ailesi genelleştirildi (§9.2, §10.2): port yalnız arayüz türü adıyla açılır, iç ara bağlantılar dışarıda kalır; kablosuz yonga aileleri RF sayılır; iletken gövdede ada bağlı olmayan RF-METAL-BODY bilgisi ve RF geçirgen kapak önerisi.
  - Korpus kapısı: 9 kart × 16 = 144 hücre, 138'i hatasız; 9 kartın hepsinde varsayılan IP65 FDM katı model kurulur. Eski beş kart 80 / 80; görülmemiş dört kart ilk koşuda 57 / 64, genel düzeltmelerden sonra 58 / 64 (`docs/KORPUS.md`).
  - Örnek kart FDM PETG IP65'in varsayılanı değişti: USB-C kullanılmıyor (V2.10'da vidalı kapaklı açıklık); klemens güç girişidir, M12 rakorla kalıcı kablodur ve önünde 37 mm fiş bölgesi kalır; kapakta 4 köşe vidasına 8 kenar vidası eklenir. Kutu 76,3 × 66,1 × 30,7 mm'den 91,8 × 102 × 29,9 mm'ye büyür; O-ring 112 × 1,5 EPDM 70; 0 hata, 0 uyarı.
- **V2.10 (Aralık 2026):** kaydırarak takma yolu (§5, Portlar; §9.2).
  - Duvar düzlemini geçen konnektörün açıklığı kapalı pencereyse (IP'de zorunlu) takma yolu artık sınanıyor: kart karşı duvara kaydırılmış olarak indirilir, sonra konnektör ekseni boyunca pencereye itilir. Gereken kayma en büyük geçme + PCB–duvar boşluğudur; yol kavite duvarı ve iç köşe yayına, köşe boss'larına, kart altı parçaların önündeki standoff ve kenar desteklerine, yan duvar açıklıklarının kenarına karşı hesaplanır (`web/js/insertpath.js`).
  - Yol açıksa yeni **PORT-INSERT-SLIDE** bilgisi verilir ve montaj paftasına "Takma sırası" notu yazılır. Kapalıysa PORT-INSERT uyarısı yolu kesen engeli ve kalan yolu yazar. IP'de yolu duvar ya da köşe boss'u kesiyorsa yeni **Kaydırma payı aç** düzeltmesi (`insertRoom`) o duvarı eksik yol kadar uzatır; Anında arama da bu düzeltmeyi seçebilir. Kural sayısı 145.
  - Örnek kart FDM PETG IP65'te Anında tasarımdan sonra 0 hata, 0 uyarı (V2.9'da 1 uyarı, PORT-INSERT); kavite ve ön yüz derinliği değişmedi.
  - Karar, IEC 60529'un yapım kuralı vermemesi ve sızdırmaz konnektör ve kutu üreticilerinin uygulamasıyla verildi (KAYNAKLAR [N9], [N10], [M38]–[M45], [A32]).

- **V2.9 (Aralık 2026):** IP portları (§9.2).
  - IP seçildiğinde her portun bir sızdırmazlık yolu vardır: IP67 panel parçası, kablo rakoru, O-ring'li vidalı kapak ya da açık. Varsayılan bileşen adından gelir (SMA → panel, klemens ve kablo konnektörleri → rakor, diğerleri → kapak). Seçim Gelişmiş'te port listesinden, Temel'de kontrol listesinin port satırından değişir; arama yolu değiştirmez.
  - Panel ve rakor yolunda kart konnektörüne açıklık açılmaz. Konnektör kutunun içine alınır; duvara IP67 SMA kablo takımı ya da M12 rakor otomatik eklenir (panel listesinde "otomatik (port)").
  - Kapak yolunda ön yüzü 1,5 mm'den derin konnektörün açıklığı karşı fiş gövdesine göre açılır (USB-C 12,35 × 6,5 mm, USB-IF; `web/rules/plugs.json`). FDM'de geniş açıklığın üstü pahlanır. Açıklığı duvarın dış yüzüne oturan, iç yüzünde O-ring kanalı olan ve halkanın içinden iki vidayla (sızdırmazlık pullu) bağlanan düz bir kapak kapatır.
  - Kapak 3B'de, Patlat'ta, STEP'te (ayrı gövde), montaj STEP'inde, FDM STL ZIP'inde, yeni "Port kapakları" paftasında (dış yüz, kesit, kanal detayı), montaj paftasında ve malzeme listesinde görünür.
  - IP-OPEN-PORT kalktı. Yeni kurallar IP-PORT-SEAL, IP-PORT-PANEL, PORT-PLUG, PORT-PLUG-REACH, IP-COVER-FIT, IP-COVER-ORING; kural sayısı 144.
  - Örnek kart FDM PETG IP65'te Anında tasarımdan sonra 0 hata, 1 uyarı (PORT-INSERT, §9.2). V2.8'de aynı kart IP65'te 7 uyarı veriyordu.

- **V2.8 (Aralık 2026):** O-ring (§9.2).
  - IP65, IP66 ve IP67'de kanala "Ø1,5 kordon, uçlar yapıştırılarak halka yapılır" yerine standart metrik O-ring seçilir: kanal iç duvar çevresinden, ISO 3601-1 B iç çap toleransıyla, gevşemeyen ve en çok %5 gerilen en büyük iç çap. Örnek kart IP65'te 75 × 1,5 EPDM 70 (%1,4 gerilme).
  - Malzeme ortamdan ve en yüksek çalışma sıcaklığından seçilir (NBR 70, EPDM 70, VMQ 70); contalı kutu dış ortam sayıldığından varsayılan EPDM 70.
  - Enjeksiyonda seçim, çıkma açısıyla dışa kayan kanala göre yapılır.
  - O-ring malzeme listesinde, gövde paftası notunda, montaj STEP'inde (kanalda ayrı katı), montaj paftasında (patlatılmış görünüşte gövdeyle kapağın arasında, parça listesinde ayrı satır), 3B görünümde ve Patlat'ta kendi katmanıyla görünür.
  - Uygun ölçü yoksa kordon yolu kalır ve uyarı verilir. Ölçü listesi ve malzemeler `web/rules/orings.json`'dadır.
  - Yeni kurallar IP-ORING ve IP-ORING-MAT; kural sayısı 139. Kanal kesiti ve et kalınlığı değişmedi.
- **V2.7.3 (Aralık 2026):** 3B görünüm düzeltmeleri (§6.8, 3B önizleme).
  - Kılavuzlar (PCB ve zarf kutuları, montaj deliği işaretleri) her adımda açık kalıyordu: bitmiş tasarımda gövdenin ve kapağın içinden geçiyor, patlatılmış görünüşte kartla birlikte kalkıyordu. Düğmeleri yalnızca Gelişmiş'te olduğundan Temel'de kapatılamıyordu. Artık yalnız kart gösterilirken açık, kutu gösterilirken kapalı başlar; Kılavuzlar düğmesi (G) o anki bağlamın ayarını değiştirir.
  - Şeffaflaştır kapalıyken kutu malzemenin doğal opaklığıyla çiziliyordu: önerilen PETG'de (0,82) kutu yarı saydam görünüyordu. Saydam çizim derinlik yazmadığından yüzlerin çizim sırasına göre bazı duvarlar ötekilerden saydam görünüyordu. Artık kapalıyken her malzeme opaktır; açıkken davranış aynıdır (en çok 0,32).
  - "İçini göster" düğmesinin adı eylemi anlatan "Şeffaflaştır" oldu (CAD programlarındaki saydamlık komutu gibi); kısayol yine I.
  - Tasarımlar, bulgular, çıktılar ve kural sayısı değişmedi (137).
- **V2.7.2 (Aralık 2026):** takma yolu düzeltmesi (§6, Portlar).
  - Kart kutuya yukarıdan indirilir; duvar düzlemini geçen konnektörlere varsayılan olarak üstü kapalı pencere açılıyordu ve parça pencerenin üstündeki duvara çarpıyordu. İnceleme bunu denetlemiyordu: örnek kartta SMA +X duvarını 5,5 mm, USB-C −X duvarını 0,7 mm, klemens +Y duvarını 1 mm geçiyordu ve kontrol "sorun yok" diyordu. Raspberry Pi 4'te RJ45 ile −Y'deki USB-C, mikro HDMI ve ses jakı, Nucleo-64'te mini USB aynı durumdaydı.
  - Duvardan geçen parçanın açıklığı, kullanıcı biçim seçmediyse artık üstten açık çentiktir; kapak üstünü kapatır. IP'de pencere kalır.
  - Yeni kural **PORT-INSERT**: kendiliğinden çentikte bilgi (geçme miktarıyla). Kapalı pencereden geçen parçalar tek duvardaysa uyarı (eğik ya da kaydırarak takma, doğrulanmadı), birden çok duvardaysa hata. Düzeltme çentiktir; IP'de düzeltme önerilmez.
  - "Kart sığıyor" cevabı PORT-INSERT ve PORT-CROSS-CLOSED bulgularını da sayar.
  - Kural sayısı 137.

- **V2.7.1 (Aralık 2026):** iki düzeltme.
  - MNT-EAR-CONFLICT'in "2 kulak" düzeltmesi yalnızca 2 kulaklı yerleşim farklı çakışma sayısını azaltıyorsa önerilir (§6.10). Raspberry Pi 4'te 2 kulak, −Y'deki USB-C çakışmasını +X'teki USB yığınına taşıyordu.
  - "Kutuyu tasarla" ilk açılışta kurallar inerken de basılabilir: "Tasarlanıyor…" gösterir, kurallar inince çalışır (§6.8). Önceden düğme kapalıydı ve basış sessizce kayboluyordu.
  - Ölçü hesapları ve kural sayısı değişmedi (136).

- **V2.7 (Aralık 2026):** arayüz yenileme (§6.8).
  - Yedi aşama üç adıma indi: Kart, Üretim ve sabitleme, Kutu.
  - Temel ve Gelişmiş görünüm eklendi. Temel'de 3. adım durum başlığını, karar çiplerini ve kontrol listesini (üç cevap ve sorun satırları) gösterir; Gelişmiş'te ayrıntı kartları ve Kontrol paneli vardır.
  - Anında tasarım 2. adımın "Kutuyu tasarla" düğmesine taşındı. Kulak sayısını ve montaj vidasını da karar olarak ele alır (`mountCount`, `mountSize`; yalnızca uyarı düzeltmesiyle).
  - Yeni kartta sabitleme 4 kulak, M4 ile başlar.
  - 3B görünüme "Montaj yerleri" vurgusu ve durum etiketi eklendi.
  - 3B baskıda STL'ler tek sıkıştırmasız ZIP'te indirilir; ZIP biçimi PKWARE APPNOTE'a göredir [U5].
  - MNT-EARS uyarılarına iki düzeltme seçeneği eklendi: 2 kulak ve bir küçük montaj vidası. Ölçü hesapları ve kural sayısı değişmedi (136).

- **V2.6 (Aralık 2026):** 3B önizleme (§6.8). Katmanlı patlatılmış görünüş: burç ve aralayıcı, kart, pul ve vidalar, kapak, alttan elemanlar, kare somun, panel elemanları ve DIN klipsi montaj sırasıyla ayrılır; yumuşak geçiş, sığdırma, kesik montaj yolu, E kısayolu. Malzemeye göre görünüm: renk, parlaklık, metal ve saydamlık tek tablodan, üstüne üretim yönteminin yüzeyi (FDM katman izi, fırçalanmış alüminyum, kalıp dokusu); ayrı kapak malzemesi kendi görünümünü alır [V1]–[V6]. Anında tasarım düğmesi üst çubuğa taşındı. Muhafaza "Göster" vurgusu Escape ile kalkınca görünüm hemen yenilenir. Görünüm ve patlatma yalnızca görseldir: tasarımlar, bulgular, çıktılar ve kural sayısı değişmedi (136).
- **V2.5 (Aralık 2026):** anında tasarım (§6.10). Üretim yöntemi, malzeme ve gereksinimlerden sonra delik seçimi, kapak bağlantısı, geçme kancası, vida, gövde tarafı, kapak geçmesi, kart kenarı tutucu, freze çapı ve port biçimi gibi kesikli kararlar belirlenimci en iyi önce aramasıyla verilir [A29]–[A31]. Hatasız ve uyarısız tasarım, yoksa en az hatalı ve uyarılı olan tek geri alınabilir adımda uygulanır; kararlar nedenleriyle, kalan bulgular gerekçeleriyle raporlanır. Kilitler, elle yazılmış freze çapı, gereksinimler, port girdileri ve muafiyetler korunur; kart için 4 delikte en az 3 delik kalır. Yeni düzeltme seçenekleri: FAS-HEAD-CLEAR'da başı sığan küçük vida boyutu ve deliği kullanmamak, CNC-POCKET-DEPTH uyarısında oranı 4 × Ø'ye indiren standart freze, RF-KEEPOUT-METAL'de plastik vida ve deliği kullanmamak birlikte. Örnek kartlarda tasarımlar, bulgular ve seviyeler değişmedi; kural sayısı değişmedi (136).
- **V2.4 (Aralık 2026):** geçme kancası takma ve sökme kuvveti. Kol eğme kuvveti P = b·h²·E·ε/(6·l), takma kuvveti W = P·(μ + tan α)/(1 − μ·tan α) (giriş 30°), sökme kuvveti aynı formülle tutma yüzü açısında (45°) hesaplanır; 90° kalıcı kanca kendiliğinden kilitlenir [K19]. Sürtünme katsayısı Bayer Tablo 3'ten malzeme çiftine göre alınır: aynı plastikte tablodaki çarpanla, iki farklı plastikte iki satırın zarfı, metal gövdede tablo değeri; tabloda olmayan plastikler vekil satırla. 24 plastik kural dosyasına kaynaklı çekme modülü eklendi (`tensile_modulus_mpa`, `tensile_modulus_src`; FDM'de basılı numune, verilmişse Z yönü) [D1], [D8]–[D21]. Yeni bilgi kuralı: LID-SNAP-FORCE (toplam 136). Kuvvet kanca seçeneklerinde, inceleme bulgusunda ve teknik resim notunda, çekme modülü malzeme özelliklerinde görünür. Bayer sekant modülü kullandığı için değerler üst tahmindir. Kanca geometrisi ve diğer bulgular değişmedi.
- **V2.3 (Aralık 2026):** geçmeli kapak. Kapak bağlantısına "Geçme kancası" seçeneği eklendi. Kapaktan inen konsol kollar FDM ve enjeksiyonda incelen, CNC'de sabit kesitlidir; gövde duvarına kanca pencereleri açılır, kapak dili kol yanlarında kesilir. Kanca tipi sökülebilir (45°) ya da kalıcı (90°), sayısı otomatik, 2 ya da 4 seçilir. Uzama ve l/h denetlenir; yer yetmezse üst boşluk düzeltmesi önerilir. Enjeksiyonda kola çıkma açısı verilir ve kol açılı cebe göre kaydırılır; CNC'de pencere yüksekliği freze çapına göre ayarlanır. İzin verilen geçme uzaması tek tabloda tutulur (`snap.js`; ATI 1119 ve malzeme veri sayfaları). DIN klipsi de bu tabloyu kullanır; örneğin ABS %2'den %2,5'e çıktı. Yedi yeni kural eklendi: LID-SNAP-STRAIN, LID-SNAP-LH, LID-SNAP-PLACE, LID-SNAP-MATERIAL, LID-SNAP-FDM, LID-SNAP-PROCESS ve LID-SNAP-IP (toplam 135). Kapak INJ-DRAFT incelemesinde kanca kolları ayrı yüzeydir. Kaynaklardan [F22], [F23] ve [K19] doğrulandı; [K21] ve [D1]–[D7] eklendi.
- **V2.2 (Aralık 2026):** port düzeltme. Kullanıcı her port için ek pay p (0–10 mm), karşı fişin gövdesi (en × yükseklik; boş: konnektör kesiti) ve fiş merkezinin konnektör merkezinden kayması (±30 mm) girebilir. Düzeltilmiş kesit, konnektör kesiti ile fiş dikdörtgeninin birleşimidir ve her yanda p kadar büyütülür; kural boşlukları ve köşe radyüsü payı bunun üstüne eklenir, yani açıklık hiçbir zaman konnektörden küçük olmaz. Kapak dudağı fiş yolu koridorları da düzeltilmiş kesiti kullanır. Otomatik bulunmayan bir bileşen için seçilen duvarda elle açıklık açılabilir: kesit, bileşenin duvar yükseklik aralığındaki gövdelerinin o duvara izdüşümüdür (sınır kutuları); adaylar duvara uzaklığa göre sıralanır, varsayılan duvar en yakın olandır. PORT-RECESS uyarısı düzeltme alanlarını açan "Fiş ölçüsü gir" önerisini taşır (başka çözüm önerilmediğinde); fiş gövdesi girilmiş bir portta bulgu bilgiye döner, çünkü açıklık fişin duvardan geçeceği ölçüyle açılmıştır. Düzeltmeler port geçersiz kılmasında (portOverrides) tutulur; geri al / yinele, proje dosyası ve JSON raporu bunları içerir. Kural sayısı değişmedi (128).
- **V2.1 (Kasım 2026):** Toolbox vida kataloğu 18 tipe (ISO 7047 ve ISO 7051 bombeli havşa, ISO 7048, DIN 7985, ISO 10644 kombi vida); Phillips (H) / Pozidriv (Z) iz seçimi; bombeli havşada bombe f kapak ve taban üstü çıkıntı olarak hesaba katılır (tabandan çıkan bombe için düz havşa karşılığı önerilir); kombi vidada takılı pul oturma, boy, tork, panel engeli ve taban izi hesabına girer; eski DIN karşılıkları. Geometriyi değiştirmeyen vida seçimleri (iz, aynı delikli tip, malzeme) güncel katı modelde yeniden oluşturma olmadan 3B görünüme, teknik resme ve montaj STEP'ine yansır. Kural sayısı değişmedi (128); FAS-CSK ve FAS-WASHER gerekçeleri ve kaynakları genişletildi ([KAYNAKLAR.md](KAYNAKLAR.md) [T1]–[T14]).

- **V2.0 (Kasım 2026):** kaynaklı kural kataloğu (128 kural), tabu ile süren düzeltme döngüsü ve ayrık durma nedenleri, işlem raporu sözleşmesi A sürüm 2 ve GEO kuralları, katı model sonrası son inceleme ve birleştirme, tek çıkma açısı formülü ve kapakta yüzey başına sınırlar, CNC freze çapı seçeneği ve somun cebi oturma sınaması, REQ-TEMP, gerekçeli ve ölçüsü izlenen muafiyetler, üç kararlı durum, DFM rapor paftası ve inceleme odaklı arayüz; freze çapından türetilen köşe, cep derinliği (10×D ve Ø1 mm sınırı), port açıklığı ve somun cebi denetimleri, kavite büyüyünce duvara ulaşmayan konnektörlerin korunması, açıklık köşe payı, köşe boss'u radyüsünden uzak kart baskıları, enjeksiyonda açılı kart destekleri, baskı dilleri ve dil uçları.
