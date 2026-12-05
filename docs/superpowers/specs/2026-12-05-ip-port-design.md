# IP port sızdırmazlığı: port başına yol, panel parçası, kablo rakoru ve vidalı port kapağı (V2.9) — tasarım

Tarih: 2026-12-05 · Durum: onaylandı ("Onayla, plana geç"). Plan: `docs/superpowers/plans/2026-12-05-ip-port.md`;
planlamada verilen kararlar oradaki "Plan kararları" bölümünde ve aşağıda ilgili yerlerde.

İşaretler: **(K)** kullanıcının kararı. **(B)** benim kararım; değiştirilebilir. **(V)** varsayım: yayımlanmış kaynak
yok, kurum değeri olarak kaydedilir. İşaretsiz satırlar bunlardan doğrudan çıkar.

## 1. Amaç ve gerekçe

Kullanıcı: "örnek kartta IP65 seçtiğimizde bir sürü hata meydana geliyor. … Bizim amacımız bir sistem kurmak. … bu
tasarım mantıklı bir tasarım değil. DFM mantığı yok. O kadar derindeki soketlere gerçek hayatta bir şey sokamıyoruz
çünkü." **(K)**

Bugün (V2.8; örnek kart, FDM PETG, IP65) Anında tasarım hataları sıfırlıyor ama 7 uyarı bırakıyor: PORT-RECESS × 3
(USB-C 11,1 mm, SMA 6,3 mm, klemens 3,64 mm içeride), PORT-INSERT, FDM-BRIDGE, FAS-CORNER-AXIS, IP-OPEN-PORT. Nedenleri:

1. Et 4 mm. Bu kalınlık yalnızca duvar tepesindeki conta kanalı için gerekiyor (IP-RIM: kanal genişliği + 2 × yan pay,
   FDM'de nozul katına yuvarlanır).
2. Kapağı contaya bastıran köşe vidalarının burçları PCB köşelerine çarpmasın diye kavite X ekseninde her uçta 7,16 mm
   uzatılıyor. USB-C ve SMA bu duvarlarda. Y seçilirse klemensin duvarı uzaklaşıyor.
3. Arama derin soketi öteki uyarılarla eşit sayıyor. İki eksen de eşit sayıda uyarı bıraktığı için X'te kalıyor.
4. IP'li kutuda sızdırmaz olmayan bir konnektörün önündeki açık pencere kutuyu IP65 yapmaz. Sistem bunu yalnızca genel bir
   uyarıyla (IP-OPEN-PORT) söylüyor, çözüm tasarlamıyor.

Amaç: IP seçildiğinde her port için bir sızdırmazlık yolu seçmek ve o yolu sistemin tasarlaması: geometri, parçalar,
malzeme listesi, teknik resim ve Kontrol.

## 2. Hedefler, hedef dışı, anti-hedefler

- **Hedefler:**
  - Port başına yol **(K: "Port başına seçsin")**: panel parçası, kablo rakoru ya da vidalı kapak. Varsayılan konnektör
    tipinden gelir, kullanıcı port listesinden değiştirir.
  - Panel ve rakor yolu: kart konnektörüne açıklık açılmaz; panel parçası kendiliğinden eklenir ve yerleşir; içteki
    bağlantı malzeme listesine girer.
  - Vidalı kapak yolu **(K: "Vidalı kapak")**: açıklık fiş gövdesine göre açılır; üstüne O-ring'li düz bir kapak iki
    vidayla bağlanır. Kapak 3B görünümde, STEP ve STL'de, montajda, teknik resimde ve malzeme listesinde yer alır.
  - Kontrol ve arama: IP'de açık kalan port hata; fişin yetişemediği kapaklı port hata; köşe payı kapaklı portu olmayan
    eksene gider; IP-OPEN-PORT'un yerini port başına bulgular alır.
  - Fiş zarfı tablosu IP dışında da kullanılır: PORT-RECESS uyarısı, tabloda zarfı olan konnektörde "Fiş zarfına göre
    büyüt" düzeltmesini önerir **(B)**.
- **Hedef dışı:**
  - Sızdırmaz buton (silikon körük, membran), kapaktaki ışık borusu deliğinin sızdırmazlığı, IP68.
  - Duvarı inceltip conta kanalını dışa taşan bir flanşa almak (§3, ayrı iş).
  - USB için hazır IP67 panel uzatması kütüphane parçası. Gerekirse "Özel delik" ile girilir.
  - Rakordan geçen kablonun seçimi. Malzeme listesine rakorun sıkma aralığı yazılır, kablo kullanıcıya aittir.
  - Aramanın sızdırmazlık yolunu değiştirmesi: yol bir ürün kararıdır, kullanıcıya kalır **(B)**.
- **Anti-hedefler:**
  - Kapak takılı değilken IP iddiası. Kontrol, gövde paftası ve DFM paftası "IP65 yalnızca port kapakları takılı ve
    vidaları sıkılıyken" der.
  - Sığmayan kapağı ya da karta bağlanamayan panel parçasını sessizce üretmek: ikisi de hata verir.
  - Kaynağı olmayan fiş ölçüsünü kaynaklıymış gibi göstermek: tabloda yalnızca kaynağı olan ölçüler bulunur.

## 3. Yaklaşımlar

1. **Port başına sızdırmazlık planı** (seçilen; K: "Evet, yaz"). Yol her port için ayrıdır. Panel ve rakor yolu bugünkü
   panel elemanı altyapısını (yerleşim, çakışma, lamba, katı model deliği, 3B, malzeme listesi) kullanır; kapak yeni bir
   parçadır.
2. **Yalnızca uyarı ve malzeme listesi.** Geometri değişmez, kutu IP olmaz; sistem tasarım yapmamış olur. Elendi.
3. **Her porta hazır panel parçası** (USB için IP67 USB-C uzatması). Port başına seçim kararına aykırı; USB'de pahalıdır
   ve kablo ister. Elendi.
4. **İnce duvar ve dışa taşan conta flanşı.** Derinliği azaltır ama USB-C fişinin gövdesi yine duvara girer, kapak yine
   gerekir. Büyük bir geometri değişikliğidir; ayrı iş olarak kalır.

Kapatma biçimi **(K: "Vidalı kapak")**: O-ring'li vidalı kapak. Elastomer tıpa (IP67 iddiası zayıf, zamanla gevşer) ve
dişli tapa (dışa taşan boyun; enjeksiyonda yatay diş ek kalıp hareketi ister) elendi.

Teslim **(B)**: tek sürüm, V2.9. Örnek kart ancak üç yol birlikte çalışınca uyarısız çıkar; plan görevlere bölünür.

## 4. Kararlar

### 4.1 Port başına yol

- Yollar: `panel` (IP67 panel parçası), `gland` (kablo rakoru), `cover` (vidalı kapak), `open` (açık). IP yokken yol
  yoktur, bugünkü davranış sürer.
- Varsayılan, bileşen adından (`ports.js` konnektör adları) **(tip eşlemesi B)**:
  - RF: `sma` (RP-SMA dahil) → `panel`, IP67 SMA. `bnc`, `m12` → `panel`, ama kütüphanede parçası yok: "Özel delik"
    verisi girilene kadar hata ve "Veri gir" düzeltmesi.
  - Kabloyla bağlanan: `terminal`, `phoenix`, `jst`, `molex`, `xt30`, `xt60` → `gland`.
  - Diğer bütün konnektörler ve elle eklenen portlar → `cover` (USB, Ethernet, HDMI, DC jak, SD/SIM, D-sub, buton).
- Kullanıcının seçimi `portOverrides` içinde porta yazılır (`seal`) ve proje dosyasında saklanır. Gelişmiş görünümde port
  listesinde, IP seçiliyken "Sızdırmazlık" seçimi bulunur. Temel görünümde kontrol listesinde port başına bir satır olur.
- `open` yalnızca kullanıcı seçerse olur ve IP'de hata verir (IP-PORT-SEAL). Açıklığı kapatılmış (devre dışı) port yol
  gerektirmez.
- Arama yolu değiştirmez; yol Anında tasarımın "korunanlar" listesine eklenir **(B)**.

### 4.2 Panel ve rakor yolu

- Kart konnektörüne açıklık açılmaz. Konnektör iç duvar düzlemine giriyorsa kavite onu içine alacak kadar büyür (bugünkü
  "İçeri al" mekanizması, `encloseOverrides`); böylece kart dik iner. Bu büyüme köşe payından önce hesaplanır.
- Panel parçası otomatik eklenir. Kullanıcının panel listesine yazılmaz, her hesapta porttan türetilir ve listede
  "otomatik (port)" etiketiyle görünür. Yeri ve boyutu port ayarından değiştirilebilir.
  - RF: yeni tipler `sma-bh-ip67` ve `rpsma-bh-ip67`: "SMA erkek – IP67 SMA dişi panel kablosu (O-ring'li)" kablo
    takımı. Panel ucu önden takılır, arkadan somunludur. Kesim ölçüsü kablo takımının veri sayfasından alınır (§5);
    bulunamazsa mevcut SMA panel verisi (D 6,5/6,1, `panelMax` 2,7) kalır ve 4 mm ette lamba açılır **(B, planda)**.
  - Kabloyla bağlanan konnektör: mevcut `gland`. Varsayılan boyut M12 (sıkma 3,5–7 mm), XT güç konnektörlerinde M16
    **(B)**.
- Yerleşim: aynı duvar. Tercih edilen konum, konnektörün duvar boyunca orta noktası ve yüksekliğidir. Orası çoğunlukla
  doludur, çünkü parçanın iç gövdesi kart konnektörüne çarpar; o zaman bugünkü panel yerleşim aramasıyla en yakın boş yer
  seçilir. Hiç yer yoksa bugünkü PNL-PLACE hatası verilir. Bugünkü PNL-* çakışma ve kenar kontrolleri aynen geçerlidir.
  Rakorun iç ucuyla konnektör arasında kablo bükme payı bırakılır **(V, değer planda)**.
- İç bağlantı (malzeme listesi):
  - SMA kenar konnektörü → tek satır "SMA erkek – IP67 SMA dişi panel kablosu (O-ring'li)"; panel jakı kablo
    takımının parçasıdır **(B, planda)**. Boy, parçayla konnektör arası mesafe + bükme payından (25 mm, V) büyük ilk
    standart boydur (`PIGTAIL_LENGTHS`: 50, 100, 150, 200, 300 mm).
  - Rakor → "kablo, dış çap 3,5–7 mm (M12 rakorun sıkma aralığı)".
- Kontrol: IP-PORT-PANEL (bilgi), ör. "SMA_Edge_Mount: IP için kart konnektörüne açıklık açılmadı; +X duvarına IP67 panel
  SMA, içte 100 mm SMA kablosu."

### 4.3 Vidalı kapak yolu

**Açıklık.**

- Konnektör ön yüzünün dış yüzeye uzaklığı (`recess`) 1,5 mm'yi aşmıyorsa açıklık bugünkü gibi konnektör kesitinden
  açılır.
- Aşıyorsa açıklık fiş zarfı kadardır: max(konnektör kesiti, fiş zarfı) + açıklık boşluğu (`cutout_clearance_xy`),
  konnektör kesitinin ortasında. Zarfın uzun kenarı kesitin uzun kenarına paraleldir.
- Fiş zarfı önce kullanıcının girdiği fiş ölçüsünden (bugünkü "Fiş ölçüsü gir"), yoksa yeni `web/rules/plugs.json`
  tablosundan alınır. Tabloda yalnızca kaynağı olan tipler bulunur. İlk sürümde tek satır vardır: USB-C, en çok
  12,35 × 6,5 mm [USB-IF].
- Zarf bilinmiyorsa hata verilir (PORT-PLUG) ve "Fiş ölçüsü gir" önerilir; açıklık o zamana kadar konnektör kesitinden
  açılır. IP dışında aynı durumu bugünkü PORT-RECESS uyarısı söyler; iki bulgu birlikte çıkmaz.
- Fişin yetişmesi: `recess` > `reach_max` ise fiş gövdesi kavranamayacak kadar duvara girer; IP'de hata verilir
  (PORT-PLUG-REACH). `reach_max` = 5 mm **(V)**. Örnek kartta köşe payı X'teyken 11,1 mm hata verir, arama Y'yi seçer
  ve derinlik 3,94 mm'ye iner.
- Konnektör iç duvar düzlemini geçiyorsa (PORT-INSERT) bugünkü "İçeri al" düzeltmesi geçerlidir. İçeri alma derinliği
  artırır; derinlik `reach_max`'ı aşarsa PORT-PLUG-REACH hatası çıkacağı için arama bu düzeltmeyi kendiliğinden seçmez.
- IP-PORT-BRIDGE bugünkü gibi büyümüş açıklığa göre hesaplanır; gerekirse üst boşluk artırılır.
- FDM'de açıklığın üst kenarı köprüdür. Kapaklı portta açıklık 10 mm'den genişse üst köşeleri 45° yukarı doğru pahlanır:
  düz kalan köprü 10 mm olur ve FDM-BRIDGE bilgi düzeyine iner **(B)**. Bu, kuralın kendi önerisidir ("üst kenara
  pah/kemer"); açıklık kapağın altında kaldığı için biçimi görünmez. Örnek kartta USB-C zarfı 12,35 mm'dir, açıklık
  boşlukla 10 mm'yi aşar.

**Kapak.**

- Duvarın dış yüzüne oturan düz, köşeleri yuvarlatılmış dikdörtgen plaka. Kapak duvarın dış düzlemine oturur ve
  eksene paraleldir. Enjeksiyonda dış yüz çekme açısıyla eğik olduğundan yan maça kapak bölgesinde dikey bir oturma
  cebi açar: düzlem = dış düzlem + dir · (kapak alt kenarı − z0) · tanδ **(B, planda)**. Kalınlık T = max(kutu kapağı
  kalınlığı; kanal derinliği + kapak sürecinin en az eti) **(B)**.
- O-ring kanalı kapağın iç yüzündedir **(B)**. Böylece gövdede yalnızca düz bir oturma yüzü ve iki delik kalır. Gövde
  karmaşık parçadır; enjeksiyonda bu yüz ve delikler açıklığın zaten istediği yan maçadan çıkar. Kapak her süreçte basit,
  düz bir parçadır.
- Kanal kesiti kutunun IP seviyesindekiyle aynıdır (`sealing.json`: derinlik = kordon × (1 − sıkıştırma), genişlik
  doluluk sınırından). Kanalın iç duvarı, açıklığı en az yan pay (`land`) kadar etle, vida deliklerini en az 0,5 × d
  kadar etle **(V)** saran yuvarlatılmış dikdörtgendir. İç köşe radyüsü ≥ 3 × kesit [M1].
- O-ring `oring.js` ile kanalın iç duvar çevresinden seçilir (V2.8 kuralı: halka iç duvara oturur, en çok %5 gerilir;
  dış basınçta birincil ölçü iç duvardır [M31]). Malzeme kutu O-ring'inin malzemesidir. Halka iç duvarı sardığı için
  kapak ters tutulsa da düşmez. Uygun ölçü yoksa V2.8'deki gibi kordon kalır ve uyarı verilir.
- Vidalar **(B)**: iki vida, O-ring halkasının içinde, açıklığın iki yanında, açıklık ortasından geçen çizgi üzerinde.
  Her vida başının altına sızdırmazlık pulu konur (kutu kapağındaki IP-SEAL-WASHER düzeninin aynısı; vida boyutu
  aynıysa malzeme listesinde satırlar birleşir). Gerekçe: 4 mm ette kör delik bir burcu alacak kadar derin değildir. Halkanın içindeki vidanın deliği
  kaviteye açılabilir, böylece içte kabartma gerekmez.
- Vida boyutu **(B)**: kutu kapağının vidası, bağlantısı ete sığıyorsa. Sığmıyorsa sığan en büyük boyut seçilir, en
  küçüğü M2.
  - FDM ve enjeksiyonda ısıyla gömülen burcun boyu ≤ et olmalıdır (ör. 4 mm ette RX-M2x4).
  - CNC'de diş boyu ≥ 1,5 d olmalıdır.
  - Vida ucu iç yüzü geçmez. Boy standart boylardan, bugünkü FAS kurallarıyla seçilir.
- Yerleşim:
  - Kapak duvar yüzünde kalır: dikey kenarlardan dış köşe radyüsü + 0,5 mm, kutu tabanından 0,5 mm, duvar üst
    kenarından 0,5 mm içeride.
  - Vida delikleri kapak conta kanalının etine, başka açıklıklara, panel parçalarına ve öteki kapaklara girmez.
  - Kapak montaj kulaklarına binmez: kulak çakışma kontrolü (MNT-EAR-CONFLICT) kapaklı portta açıklık yerine kapağın
    kenarlarını kullanır.
  - Burç ve vida ucu arkada karta ve bileşenlere çarpmaz.
  - Yan yana sığmazsa vidalar üstte ve altta denenir. Hiçbiri olmazsa hata verilir (IP-COVER-FIT); uygulanabiliyorsa üst
    boşluk düzeltmesi önerilir.
- Birleştirme **(B)**: aynı duvarda birbirine binen ya da aralarında 2 mm'den az kalan kapaklar tek kapak olur. Vidalar
  uçlara konur; conta boyunca vida aralığı `max_clamp_pitch`'i aşarsa ara vida eklenir.
- Malzeme ve süreç kutu kapağınınkidir. Enjeksiyonda kapak ayrı bir kalıp ister (bilgi). FDM'de oturma yüzü dik basılmış
  duvar yüzüdür: IP-FDM-POROSITY notuna "port kapağının oturduğu yüz düzeltilmeli ya da sızdırmazlık maddesi sürülmeli"
  eklenir.

### 4.4 Kontrol ve arama

| Kural | Seviye | Ne zaman |
|---|---|---|
| IP-PORT-SEAL | hata | IP'de yolu `open` olan port |
| IP-PORT-PANEL | bilgi | panel ya da rakor yolu uygulandı |
| PORT-PLUG | hata (yalnızca IP) | kapaklı portta `recess` > 1,5 mm ve fiş zarfı bilinmiyor |
| PORT-PLUG-REACH | IP'de hata, değilse uyarı | açıklığı fiş zarfına göre açılmış portta `recess` > `reach_max` |
| IP-COVER-FIT | hata | kapak ya da vidaları yerleşemiyor |
| IP-COVER-ORING | uyarı | kapak kanalına uygun O-ring yok (kordon kalır) |

- IP-OPEN-PORT kalkar, yerini IP-PORT-SEAL alır. Kural sayısı 139 → 144 **(B, planda kesinleşir)**.
- PORT-RECESS: açıklık fiş zarfına göre açıldıysa bilgi verir (IP'de kapaklı port; IP dışında "Fiş zarfına göre büyüt"
  uygulanmış port). IP dışında, tabloda zarfı olan konnektörde bu düzeltmeyi önerir; arama uygulayabilir. IP'de zarfı
  bilinmeyen kapaklı portta susar, yerine PORT-PLUG hata verir.
- PORT-PLUG-REACH'in düzeltmeleri: köşe payı ekseni (arama uygular) ve IP'de "Yolu değiştir" (yalnızca kullanıcı).
- FDM-BRIDGE kapaklı portun pahlı açıklığında düz kalan köprüye bakar (§4.3).
- FAS-CORNER-AXIS ve köşe payı ekseni seçimi yalnızca `cover` ve `open` portları sayar.
- Panel ve rakor yolundaki portlarda açıklık kuralları (PORT-INSERT, FDM-BRIDGE, PORT-WEB, INJ-SIDE-ACTION…) çalışmaz,
  çünkü açıklık yoktur.
- Kabul: örnek kart, FDM PETG, IP65, Anında tasarım sonrası hata 0. Hedef uyarı sayısı da 0'dır; köşe payı Y'de, USB-C
  kapaklı, SMA panel parçasıyla, klemens rakorla. Kalan bir uyarı olursa gerçek bir geometri sınırından gelmeli; gerekçesi
  rapora ve belgeye yazılır.

### 4.5 Çıktılar

- **3B:** kapak (kapak malzemesinin görünümüyle), kapak O-ring'i, vidalar ve pullar, otomatik panel parçaları. Patlat'ta
  kapak duvar normali boyunca dışa gider, O-ring yarı yolda kalır **(B)**.
- **STEP ve STL:** normal STEP'te kapak ayrı gövdedir ("Port kapağı 1 — USB_C_Receptacle"). FDM'de STL ZIP'ine kapak
  STL'i eklenir. Montaj STEP'inde kapak, O-ring'i, vidalar, pullar ve burçlar bulunur.
- **Teknik resim:** kapak varsa yeni pafta "Port kapakları" eklenir. Her kapak için dış yüz görünüşü, vidalardan geçen
  kesit, kanal ölçüsü ve not (O-ring, vida, pul, malzeme) yer alır. Gövde paftasında açıklık ve delikler kendiliğinden
  görünür; montaj paftasında kapak satırları ve balonları bulunur.
- **Malzeme listesi** (örnek kart için beklenen): "1 × Port kapağı (USB_C_Receptacle), PETG", "1 × O-ring … EPDM 70 —
  port kapağında", "2 × ISO 7045 M3 × 8 — port kapağı" ve "2 × RX-M3Sx4.0" (kutu kapağı M3 ise; L 4,0 burç 4 mm ete
  sığar), sızdırmazlık pulu satırı aynı boyuttaki kutu kapağı satırıyla birleşir, "1 × SMA erkek – IP67 SMA dişi panel
  kablosu (O-ring'li), … mm", "1 × M12×1,5 kablo rakoru (kablo Ø3,5–7 mm, IP68)".
- **Rapor:** `sealing.ports = [{ key, name, side, path, auto }]`, `sealing.covers = [{ id, face, ports, rect, T, groove,
  oring, screws }]`.
- **Belgeler:** TASARIM-ALGORITMASI §9.2'ye "IP portları" alt bölümü, §6.10 korunanlar, §9.1 karşı fiş zarfı satırı,
  §11 sınırlar, §13; KAYNAKLAR'a yeni kaynaklar; README.

## 5. Kaynaklar ve doğrulama durumu

- [M1], [M31] Parker yüz contası: kanal kesiti, iç köşe radyüsü ≥ 3 × kesit, dış basınçta halka iç duvara oturur.
  <https://parker.com/promotionsite/oring-ehandbook/us/en/ehome/Face-Type-Seals>
- **USB-IF**, *USB Type-C Connectors and Cable Assemblies Compliance Document* rev 1.2 ve rev 2.0: fiş gövdesi
  (overmold) en çok 12,35 × 6,5 mm.
  <https://www.usb.org/sites/default/files/USB_Type-C_Compliance_Document_rev_1_2.pdf>,
  <https://www.usb.org/sites/default/files/USB%20Type-C_Compliance%20Document_rev_2_0_April_29_2020.pdf>.
  Durum: değer belge metninden arama aracıyla okundu, belge bu oturumda açılmadı. Daha yeni bir revizyonun zarfı
  12,85 × 7,0 mm'ye büyüttüğü bir açık kaynak projesinde yazıyor
  (<https://github.com/crimpdeq/crimpdeq-case/pull/7>), birincil kaynakta doğrulanamadı. Uygulamada belge açılıp yeniden
  doğrulanır.
- [M22] Lapp SKINTOP: rakor sıkma aralıkları (mevcut kaynak; doğrulanmadı).
- IP67 SMA panel konnektörü, adaylar:
  - Würth WR-SMA 60312052111533: panel ≤ 4,4 mm, kesim Ø6,5 ± 0,05.
    <https://www.we-online.com/components/products/datasheet/60312052111533.pdf>
  - GCT RFPC-SMA35-FN: panel 0,7–4,5 mm, O-ring'li.
    <https://www.tme.eu/Document/bf312404cb35753fbe10d9732a2ecde1/RFPC-SMA35-FN.pdf>
  - Planlamada bulundu: ikisi de karta lehimlenen THT panel jakıdır; kartın kenar SMA'sına kabloyla bağlanamaz. Bu
    yüzden IP67 panel uçlu SMA kablo takımı seçildi (§4.2); veri sayfası uygulamada aranır (plan Görev 3).
- Kanal ile vida deliği arası ≥ 0,5 × d: mühendislik forumundaki pratik kural **(V)**; yayımlanmış kaynak bulunamadı.
  <https://www.eng-tips.com/threads/o-ring-grooves-design.492655>
- `reach_max` 5 mm ve rakor bükme payı **(V)**.

## 6. Kurucuya kalan

- Port listesindeki seçimin yerleşimi ve metinler; Temel görünümdeki özet satırın biçimi.
- Kapak paftasının yerleşimi ve ölçülendirme ayrıntısı.
- Patlatma mesafeleri; montaj paftasında görünmeyen duvardaki kapağın balonu.
- Vida yerleşim denemelerinin sırası; birleştirme eşiğinin (2 mm) ince ayarı.
- `plugs.json` alan adları; kablo boyu için bükme payı ve rakor kablo payının değeri.
- IP67 SMA veri sayfası seçimi (§5).
- Yolun kavite büyümesinden önce bilinmesi: port, kavite kesinleşince bulunur; panel ve rakor yolunda içeri alma ondan
  önce gerektiğinden yol parça adından ve `partId|kenar` anahtarlı kullanıcı seçiminden türetilir.
- Kapağın kenar işlemleri (kutu kapağının politikası) ve FDM'de baskı yönü (dış yüz tablada, kanal yukarı).
