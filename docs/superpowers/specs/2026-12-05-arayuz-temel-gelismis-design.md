# Arayüz yenileme: üç adım, Temel ve Gelişmiş görünüm (öneri B, V2.7) — tasarım

Tarih: 2026-12-05 · Durum: onay bekliyor. Kullanıcı yapıyı tıklanabilir prototipte gördü ve "Evet, belgeye geç" dedi.
Bu belge o yapının yazılı hâlidir.

Görünüş referansı: [prototip](https://claude.ai/artifact/GEkd7eGYPmsnPk8tT2TZJ7#play-Main). Uygulamanın renk ve yazı
belirteçleriyle çizildi, 1440 × 900. Prototipteki kart ve port ölçüleri örnektir; uygulamada değerler tasarımdan gelir.

İşaretler: **(K)** kullanıcının konuşmada verdiği karar. **(B)** benim kararım; onay sırasında değiştirilebilir.
İşaretsiz satırlar bu ikisinden doğrudan çıkan ayrıntılardır.

## 1. Amaç ve gerekçe

Kullanıcılar, kullanıcının sözleriyle: "PCB çizen ama 3D tasarım bilmeyen mühendisler, muhafaza tasarımı yapmayı bilen
ama vakti olmayan mekanik tasarımcılar, mekanik tasarım mühendisleri, hobi projesi yapan her yaştan maker'lar."

İlk birkaç dakikada başarılması gerekenler, kullanıcının sırasıyla:

1. Kutu tasarlanabilmeli.
2. Kutu çalışmalı: toleranslar doğru olmalı, kart sığmalı.
3. Montaj yerleri (kulakçık vb.) görünmeli. "Bizim anında tasarım kısmında bu biraz eksik. Kulakçık olmadan geliyor."

Kullanıcının tespiti: "Bu uygulama aslında sanıldığı kadar karışık olmamalı. Ama insanlar arayüz içinde kaybolmamalılar
da. Sanki şu an arayüz, içinde kaybolmaya müsait gibi hissettiriyor." UI/UX ilkelerine uygun, profesyonel bir arayüz
isteniyor. Temel ve Gelişmiş ayarların seçilebilmesini sevdi.

Bugünkü arayüzde kaybolma hissinin nedenleri (v0.27.0 incelemesi):

- **Ekran yanlış yeri gösteriyor.** Kart yüklenince tasarım, inceleme ve katı model kendiliğinden çalışıyor ve kutu
  birkaç saniyede hazır oluyor. Ama ekran "Aşama 1/7 · Kart" yazıp PCB ölçü tablosunu gösteriyor.
- **Adımların üçü otomatik.** Yedi aşamanın üçü (İnceleme döngüsü, Katı model, Son inceleme) kullanıcının yaptığı bir
  adım değil, kendiliğinden çalışan kontrol.
- **Yoğunluk.** Tasarım aşamasında 63, Gereksinimler'de 37 düğme ve alan var. İnceleme paneli ilk açılışta kural
  kodlarıyla ("FDM-INSERT-DEPTH", "tur 2") konuşuyor.
- **Kulakçık yok.** Sabitleme, Gereksinimler'de kapalı bir kartın içinde ve varsayılanı "Yok" (`state.mount.type =
  'none'`). Anında tasarım montaj tipini ve sayısını kullanıcıya bırakıyor; yalnızca kulak duvarını (`mountAxis`) seçiyor.

## 2. Hedefler

1. Örnek kart yüklendikten sonra Temel görünümde üç tıkla kulaklı kutunun dosyası alınır: "Devam et" → "Kutuyu tasarla"
   → "STL indir" (CNC ve enjeksiyonda "STEP indir").
2. Yeni kartta ilk tasarım montaj kulaklarıyla gelir. Kulak sayısı, montaj vidası boyutu ve kulak duvarı Anında
   tasarımın kararıdır.
3. 3. adım, Temel görünümde ilk üç sorunun cevabını tek bakışta verir: kutu hazır mı, kart sığıyor mu (toleranslarla),
   montaj yerleri nerede. Her cevabın 3B görünümde "Göster"i vardır.
4. Akış iki görünümde de aynı üç adımdır: 1 Kart, 2 Üretim ve sabitleme, 3 Kutu. "Aşama n/7" kalkar.
5. Temel | Gelişmiş anahtarı üst çubukta durur ve her adımda geçerlidir. Seçim tarayıcıda hatırlanır. Görünüm
   değiştirmek tasarımı değiştirmez.
6. Gelişmiş görünümde bugünkü her ayar, bulgu, eylem ve çıktı erişilebilir kalır; hiçbir yetenek kaybolmaz.
7. Görünüş prototiptekiyle aynı düzeydedir. Uygulamanın kendi belirteçleri (web/css/style.css), açık ve koyu tema,
   klavye ve ekran okuyucuyla tam kullanım, dar ekran düzeni.

## 3. Hedef dışı

- Geometri, DFM kuralları ve kaynakları, inceleme döngüsü, katı model (cad-worker.js) ve dosya içerikleri (STEP, STL,
  PDF, BOM) değişmez. Tek istisna: Anında tasarım kulak sayısını ve montaj vidası boyutunu da karar olarak ele alır
  (7.10).
- Tanıtım turu, sihirbaz baloncukları, video yok.
- Proje dosyası biçimi değişmez. Görünüm seçimi projeye yazılmaz.
- Yeni üretim özelliği yok. Kural metinleri için katalogda ayrı bir "düz dil" alanı bu sürümde yok.
- Elle verilen kesikli kararların (kapak tipi, vida vb.) Anında tasarımda korunması yok; bugünkü gibi yeniden aranırlar.
  Kulak duvarı, kulak sayısı ve montaj vidası bunun dışındadır (7.10). Sonraki sürüm için adaydır (10).
- Çok dil, kullanıcı hesabı, bulut yok.

## 4. Başarısızlık sayılacaklar

Teknik olarak çalışsa bile şunlar başarısızlıktır:

- **Temel bir sorunu saklar.** Açık (muaf tutulmamış) her hata ve uyarı Temel'deki kontrol listesinde görünmeli. Durum
  etiketindeki sayı, Kontrol panelindeki açık hata ve uyarı sayısına eşit olmalı.
- **Görünüm değiştirmek bir değeri değiştirir** ya da sıfırlar, ya da geri alma geçmişine kayıt düşer.
- **Gelişmiş'te bugün var olan bir ayar ya da çıktı bulunamaz.**
- **Kullanıcı yönünü kaybeder.** Bir adımda birden çok birincil düğme olur ya da kullanıcı hangi adımda olduğunu göremez.
- **Görünüş düşer.** Arayüz tel kafes ya da sıradan yönetim paneli görünümüne iner, prototipin düzeyinin altında kalır.
- **Varsayılan kulaklar sessizce sorun çıkarır.** Kulak bir porta ya da panel elemanına çakışırsa ya da kısa duvara
  sığmazsa bu kontrol listesinde görünmeli ve Anında tasarım çözmeli (7.10).
- **İlk kutu gecikir.** Kart yüklemeden ilk kutuya kadar ek bekleme ya da ek hesap girer.

## 5. Kısıtlar

- Statik GitHub Pages: derleme adımı yok, yeni bağımlılık yok. ES modülleri, three.js 0.170.0, replicad/OCCT çalışanı.
- Satır sonları: main.js, index.html, style.css, catalog.html, README.md ve docs/*.md CRLF. viewer.js, design-ui.js,
  explode.js, appearance.js ve yeni JS modülleri LF.
- Testler web/test/catalog.html'de, başsız Edge ile çalışır:
  `powershell -NoProfile -ExecutionPolicy Bypass -File tools/testpage.ps1` (bugün 401 test, 0 başarısız).
  Saf mantık modüllerde tutulur ve orada sınanır. DOM davranışı tarayıcı önizlemesinde ("ikra-test", port 8081)
  doğrulanır.
- Arayüz Türkçe; terimler yardım penceresindeki Sözlük'le tutarlı.
- Erişilebilirlik desenleri korunur: seçim grupları (role="radio"), başlık + düğme açılır bölüm, canlı bölge, dar ekranda
  inert çekmece.
- Gizlilik: her hesap tarayıcıda. localStorage yalnızca tercih için kullanılır.
- Mevcut kısayollar aynı kalır: H, F, 1–6, G, E, T, Ctrl+Z/Y/S/O.

## 6. Yaklaşımlar

Kullanıcıya inceleme bulgularıyla birlikte sunulanlar:

- **A) Hızlı yol önde, ayrıntılar bir tık geride.** Kart yüklenince üç adım gelir: kart özeti; nasıl üretilecek ve
  nereye sabitlenecek (resimli seçimler); kulaklı kutu, kontrol kartı ve İndir. Ayrıntılı kartlar bir tık geride durur.
  Üç kontrol aşaması ayrı adım olmaktan çıkıp her zaman görünen bir durum göstergesine döner. En çok işi bu getirir;
  ama üç hedefle bire bir örtüşür ve mekanik mühendis bir şey kaybetmez.
- **B) Mevcut akışı sadeleştirmek.** Yedi aşama dörde iner, kontroller durum paneline taşınır, dil sadeleşir, ileri
  ayarlar kapalı gelir. Daha az iş; ama maker yine yoğun Tasarım kartlarından geçmek zorunda kalır.
- **C) Basit/Uzman anahtarı.** Yedi aşama kalır, Basit modda ileri alanlar gizlenir. En ucuzu budur. Ama kaybolmanın
  asıl nedeni olan yedi adımlı yapı yerinde kalır, üstüne "ayar nereye gitti?" karışıklığı eklenir.

Kullanıcı A'yı seçti ("A: hızlı yol"). İlk akış çizimini görünce Temel/Gelişmiş seçiminin mantığını sevdi, çizimin
görünüşünü ise reddetti: "birebir bu şemadaki gibi tasarım yapacaksan çok kötü bir arayüz olur".

Sonuç: A'nın üç adımı üzerinde, C'den alınan tek bir genel Temel | Gelişmiş anahtarı **(K)**. C'nin sakıncası burada
yok: iki görünümde adımlar aynı, ayarlar aynı yerde, Gelişmiş yalnızca ekler. Görünüş, uygulamanın belirteçleriyle
yapılan yüksek doğruluklu prototiptir; kullanıcı onu görüp "Evet, belgeye geç" dedi **(K)**.

## 7. Tasarım

### 7.1 Yerleşim

Geniş ekranda (≥ 1200 px) dört bölge vardır (prototip):

- **Üst çubuk.**
  - Sol: Ikra adı; dosya etiketi (kart dosyası ya da proje adı; tıklanınca menü: "Başka kart aç…", "Proje aç…");
    Kaydet; Geri al; Yinele.
  - Orta: adım çubuğu.
  - Sağ: Temel | Gelişmiş; Kontrol düğmesi (yalnız Gelişmiş, rozetli); Toolbox (yalnız Gelişmiş); tema menüsü; yardım;
    sürüm.
  - **(B)** Prototipin üst çubuğu sadeleştirilmiş çizimdi. Kaydet, Geri al ve Yinele iki görünümde de kalır, çünkü iş
    kaybını önlerler.
- **Sol adım paneli** (≈ 368–400 px): adım başlığı, içerik, panelin dibine yapışık alt çubuk. Alt çubukta adımın tek
  birincil düğmesi durur.
- **3B görünüm** ortadadır: sağ üstte durum etiketi, altta görünüm çubuğu.
- **Sağ Kontrol paneli** (≈ 300–340 px) yalnız Gelişmiş görünümde, kart yüklendikten sonra her adımda görünür (bugünkü
  inceleme paneli gibi). **(B)** Prototipte yalnız 3. adımdaydı; Gelişmiş kullanıcı gereksinimleri değiştirirken de
  bulguları görmek ister, bugünkü düzen de böyledir.

Durum çubuğu (#statusbar): Gelişmiş'te işlem hattı (#pipeline) kalır; bağlantıları artık Kontrol panelinin ilgili
bölümünü açar. Temel'de yalnız ileti alanı (#sb-msg) görünür. **(B)**

### 7.2 Adımlar ve bugünkü aşamaların karşılığı (K)

| Bugün | Yeni yer |
|---|---|
| 1 Kart (#panel-kart) | Adım 1 · Kart |
| 2 Gereksinimler (#panel-req) | Adım 2 · Üretim ve sabitleme |
| 3 Tasarım (#panel-design) | Adım 3 · Kutu (kartlar yalnız Gelişmiş'te) |
| 4 İnceleme döngüsü (#panel-loop) | Kontrol paneli › İnceleme döngüsü (Gelişmiş) |
| 5 Katı model (#panel-solid) | 3B durum etiketi (iki görünüm) + Kontrol paneli › Katı model (Gelişmiş) |
| 6 Son inceleme (#panel-final) | Kontrol listesi (Temel) + Kontrol paneli › Son inceleme (Gelişmiş) |
| 7 Çıktılar (#panel-output) | 3. adımın alt çubuğu (iki görünüm) + Dosyalar ve rapor kartı (Gelişmiş) |
| Üst çubuktaki "Anında tasarım" (#instant-top) ve Tasarım başlığındaki düğme | 2. adımın "Kutuyu tasarla" düğmesi |
| "İnceleme" düğmesi (#review-toggle) | "Kontrol" düğmesi (Gelişmiş) |

Adım çubuğu:

- Üç numaralı düğmedir; seçili olan `aria-current="step"` taşır.
- Durum simgeleri (tamam ✓, uyarı !, hata ×) bugünkü aşama simgeleriyle aynı mantıkla hesaplanır:
  - 1. adım: kart analizinden.
  - 2. adım: süreç, IP, montaj ve RF kategorilerinden (bugünkü `STAGE_CATS.req`).
  - 3. adım: kalan kategorilerden ve katı model durumundan.
- Kart yüklenmeden 2. ve 3. adım kapalıdır. Kart yüklenince 1. adım açılır; proje dosyası açılınca 3. adım.
- Adımlar arasında serbestçe gidilir.

### 7.3 Temel ve Gelişmiş (K)

- Anahtar üst çubukta iki seçenekli bir seçim grubudur ("Görünüm düzeyi").
- Seçim `localStorage['ikra.uiMode']` içinde `'basic'` ya da `'advanced'` olarak saklanır. İlk açılışta ya da değer
  okunamazsa Temel gelir. **(B)** Varsayılan herkes için Temel; bir tıkla değişir ve hatırlanır.
- Görünüm yalnızca neyin gösterildiğini değiştirir: `<html data-mode="basic|advanced">` ile `.adv-only` ve
  `.basic-only` sınıfları. Tasarım durumu, geri alma geçmişi ve seçili adım değişmez.
- Odak gizlenen bir öğedeyse anahtara geçer. Canlı bölgede duyurulur: "Gelişmiş görünüm: tüm ayarlar gösteriliyor." ya
  da "Temel görünüm: yalnızca temel kararlar gösteriliyor."
- Temel'de düzeltmesi olmayan bir bulgunun satırında "Gelişmiş'te düzenle" bağlantısı olur. Bağlantı Gelişmiş'e geçer
  (seçim hatırlanır), ilgili kartı açar ve odaklar. **(B)**

Adım başına gösterilenler:

| Adım | Temel | Gelişmiş'te ek olarak |
|---|---|---|
| 1 Kart | dosya kartı, "Kart okundu" özeti, analiz uyarıları, "Başka bir kart mı?", Devam et | ayrıntılı özet (#summary-panel), Bileşenler tablosu (#parts-panel), "Açılacak bağlantılar" anahtarları |
| 2 Üretim ve sabitleme | yöntem, malzeme (yaygın olanlar), sabitleme, ortam; Kutuyu tasarla | malzeme özellikleri ve kural notları, tam malzeme listesi, sıcaklık gereksinimi, kapak malzemesi, tüm IP sınıfları, sabitleme ayrıntıları ve tablosu |
| 3 Kutu | durum başlığı, özet çipleri, kontrol listesi, alt çubuk | Anında tasarım raporu, ayrıntı kartları (kontrol listesinin yerine), Dosyalar ve rapor, sağda Kontrol paneli |

### 7.4 Adım 1 · Kart

- **Kart yüklenmeden:** başlangıç paneli kalır (bırakma alanı, örnek kartlar, gizlilik notu). Yedi maddelik "Tasarım
  akışı" listesi üç maddeye iner: Kart, Üretim ve sabitleme, Kutu.
- **Yüklenince:**
  - Dosya kartı.
  - "Kart okundu" özeti: kart ölçüsü ve kalınlığı, montaj delikleri (sayı × çap), en yüksek parça (üst ve alt), kenar
    bağlantıları (adlarıyla).
  - Analiz uyarıları, bugünkü metinleriyle.
  - "Başka bir kart mı?" küçük bırakma alanı.
  - Birincil düğme "Devam et" (→ 2. adım).
- **Gelişmiş'te ek olarak:** ayrıntılı özet ve Bileşenler tablosu (bugünkü gibi, satır seçimi 3B vurgusuyla).
  "Açılacak bağlantılar" anahtarları da burada durur (port açık/kapalı); 3. adımdaki Port açıklıkları kartıyla aynı
  durumu değiştirirler.
- **3B:** yalnız kart görünür (gövde ve kapak gizli, kılavuzlar açık). **(B)**

### 7.5 Adım 2 · Üretim ve sabitleme

Başlık altı satırı: "Seçimler et kalınlığını ve toleransları belirler."

Temel'de dört grup:

1. **Üretim yöntemi:** üç resimli seçim kartı. Kısa adlar süreç kimliğine göre yazılır (fdm, cnc, injection);
   index.json'daki uzun adlar Gelişmiş'te kalır.
   - "3B baskı": Hızlı ve ucuz; tek adetten küçük seriye.
   - "CNC işleme": Metal ya da plastik; dayanıklı ve hassas.
   - "Enjeksiyon": Kalıp pahalı; binlerce adette parça ucuz.
2. **Malzeme:** seçim çipleri.
   - Her süreçte dört yaygın malzeme gösterilir (index.json'da `common: true`); geri kalanlar "Diğer malzemeler (n)"
     açılır bölümündedir. Seçili malzeme yaygın değilse onun çipi de görünür. **(B)**
     - 3B baskı: PETG, PLA, ASA, ABS.
     - CNC: POM-C, 6061 Alüminyum, ABS, PC.
     - Enjeksiyon: ABS, PC/ABS.
   - Sürecin varsayılan malzemesinde "önerilen" rozeti vardır. Varsayılan bugünkü kuraldan gelir (`DEFAULT_MATERIAL`,
     yoksa listedeki ilk malzeme): 3B baskıda PETG, CNC'de POM-C, enjeksiyonda ABS.
   - Çiplerin altında seçili malzemenin tek satırlık özeti durur. Özet index.json'daki `title` alanının " — "
     işaretinden sonraki kısmıdır (ör. "darbe ve nem dayanımlı, genel amaçlı"). Yeni metin yazılmaz.
3. **Sabitleme:** 2 × 2 çizgi resimli seçim kartı.
   - "Kulakçıkla": Kutunun iki yanına vida kulağı eklenir.
   - "Tabandan vida": Tabana vida delikleri açılır; vidalar içeriden takılır.
   - "DIN ray": Tabana 35 mm DIN ray klipsi eklenir.
   - "Serbest": Kutu bir yere bağlanmaz.
   - Yeni kartta "Kulakçıkla" seçili gelir **(K)**.
4. **Ortam:** üç seçim kartı.
   - "İç mekân": Kuru ortam; conta gerekmez. → `none`.
   - "Dış mekân · IP65": Kapağa conta eklenir; toz ve su jetine karşı. → `IP65`.
   - "Su geçirmez · IP67": Conta ve sızdırmaz geçişler; kısa süre suya batabilir. → `IP67`.
   - IP66 seçiliyse "Dış mekân" kartı seçili görünür ve üzerinde "IP66" yazar.
   - **(B)** Prototipteki IP54 örnekti. Sızdırmazlık düzeyleri sealing.json'dan gelir: Yok, IP65, IP66, IP67.

Gelişmiş'te ek olarak:

- malzeme özellikleri ve kural notları (#mat-props, #rule-notes), gruplu tam malzeme listesi;
- sıcaklık gereksinimi (#req-temp);
- kapak malzemesi (#lid-mat-mode, #lid-mat);
- tüm IP sınıfları (#ip-level);
- sabitleme ayrıntıları: vida boyutu, kulak sayısı, kulak duvarı ya da ray yönü, delik biçimi, ve #mount-info tablosu.
  Altında tek satır: "Anında tasarım bu değerleri yalnızca bir uyarıyı gidermek için değiştirir." (7.10)

Alt çubuk:

- Birincil düğme "Kutuyu tasarla".
- Altındaki satır, Temel'de: "Ayrıntılar otomatik seçilir; sonra değiştirebilirsin."
- Gelişmiş'te: "Kararlar yeniden seçilir; kilitli ölçüler ve gereksinimler korunur. Tek adımda geri alınır."

"Kutuyu tasarla", bugünkü Anında tasarımın aynısıdır:

- Kararları arar, tek geri alma adımıyla uygular ve bildirimini gösterir.
- Sonra 3. adıma geçer ve adımın başlığına odaklanır.
- Sürerken düğme meşguldür ve "Tasarlanıyor…" yazar.
- Hata olursa 2. adımda kalınır ve uyarı gösterilir (bugünkü gibi).
- Üst çubuktaki "Anında tasarım" düğmesi ve Tasarım başlığındaki düğme kalkar **(K)**.

3B: kutu önizlemesi; seçimler değiştikçe bugünkü gibi yenilenir.

### 7.6 Adım 3 · Kutu

**Başlık** durumla değişir. Altında özet çipleri durur (ör. "3B baskı · PETG · 4 kulak, M4 · İç mekân").

Durumlar öncelik sırasıyla; ilk uyan satır geçerlidir:

| Durum | Başlık | Alt satır |
|---|---|---|
| tasarım geçersiz (`design.error`) | Kutu tasarlanamadı | tasarımın hata metni |
| katı model hazırlanıyor (phase `building`) | Kutu hazırlanıyor… | Son kontrol model bitince yapılır. |
| katı model kurulamadı (phase `build-error`) | Kutu oluşturulamadı | [Yeniden dene] |
| açık hata var (ön ya da son inceleme) | Kutu üretime hazır değil | Kontrol: N hata |
| son inceleme, uyarı yok | Kutun hazır | Kontrol: sorun yok |
| son inceleme, uyarılarla | Kutun hazır | Kontrol: N uyarı |

Anında tasarım bu kartta hiç çalışmadıysa ve kutu proje dosyasından açılmadıysa başlığın altında bir şerit görünür:
"Bu kutu varsayılan kararlarla. Ikra'nın kararları vermesi için: [Kutuyu tasarla]". Şeritteki düğme ikincil
biçimdedir; adımın tek birincil düğmesi alt çubuktaki indirme düğmesidir. **(B)**

**Temel:** kontrol listesi (7.7).

**Gelişmiş:**

- Anında tasarım raporu (#instant-report).
- Ayrıntı kartları, bu sırayla:
  - Ölçüler ve et kalınlığı (bugünkü Parametreler);
  - Kartın tutulması;
  - Kapak bağlantısı;
  - Port açıklıkları;
  - Panel elemanları;
  - Toleranslar ve geçmeler;
  - Dosyalar ve rapor: bugünkü Çıktılar aşamasının içeriği (indirme kapısı, özet ölçüler, tüm indirme düğmeleri,
    kenar işlemleri, BOM, tercih edilen parçalar, analiz raporu).
- Kartlar açılır bölümdür; durum noktaları bugünkü gibi çalışır (renderCardStatus).
- Sayısal değerlerde bugünkü "Otomatik / Kilitli" düzeni kalır. **(B)** Prototipteki kısa "oto / elle" etiketleri
  bugünkü adlarla yazılır, çünkü yardım penceresi bu adları anlatıyor.

**Alt çubuk** (iki görünümde):

- **Birincil düğme, sürece göre:**
  - 3B baskıda "STL indir": basılacak parçaların STL'leri tek ZIP'te (gövde, kapak, varsa DIN klipsi). Dosya adı
    `<proje ya da kart adı>-stl.zip`. **(B)** Birden çok dosyayı ayrı ayrı indirmek tarayıcıda "birden çok indirme"
    izni sordurur; ZIP bunu önler. ZIP sıkıştırmasız (store) yazılır; bağımlılık gerekmez.
  - CNC ve enjeksiyonda "STEP indir": gövde + kapak STEP'i (bugünkü #dl-step).
- **İkincil:** "Teknik resim" (bugünkü PDF penceresi).
- **"Diğer dosyalar" menüsü:** STEP gövde + kapak, STEP montaj, STL gövde, STL kapak, STL klips, BOM (CSV), analiz
  raporu (JSON).
- **Bağlantı:** "Kararları değiştir" (→ 2. adım).
- İndirmeler bugünkü kapıdan geçer: gateState ve açık hatada onay penceresi. Onay penceresindeki "Hataları göster"
  Temel'de kontrol listesine, Gelişmiş'te Kontrol paneline götürür.
- Düğme kapalıyken nedeni alt çubukta tek satır yazar (ör. "Katı model hazırlanıyor…").

### 7.7 Kontrol listesi (Temel)

Saf işlev: yeni `web/js/checklist.js` içinde `buildChecklist(input) → { head, items }`.

- Girdi: inceleme (`state.review`), görünür durum (`phase`), tasarım, sabitleme seçimi, malzeme adı, tolerans değerleri,
  kart boşlukları.
- Çıktı DOM'a bağlı değildir; design-ui.js çizer.

Satırların sırası:

1. **Sorunlar:** açık (muaf tutulmamış) hatalar, sonra uyarılar.
   - Aynı kural ve düzeydeki birden çok bulgu tek satırda toplanır: başlık, ilk bulgunun metni ve "ve N yerde daha".
     Düzeltme ve Göster ilk bulguya uygulanır; o giderilince sıradaki görünür.
   - Satırda şunlar var:
     - düzey simgesi (biçim ve renk);
     - başlık: bulgunun `title`'ı;
     - metin: bulgunun `text`'i;
     - birincil düzeltme düğmesi: ilk düzeltme, bugünkü etiketiyle;
     - "Göster": bugünkü `canShow` koşuluyla.
   - Düzeltme yoksa "Gelişmiş'te düzenle" bağlantısı.
   - Kural kodu, ölçü satırı, "Neden?", muaf tutma ve ikincil düzeltmeler gösterilmez (bunlar Gelişmiş'te).
2. **Cevaplar:** her zaman, bu sırayla.
   - **Kart.**
     - Düzey: FIT kurallarındaki en kötü açık bulgu; yoksa tamam.
     - Başlık: tamamsa "Kart sığıyor"; uyarıda "Kart sığıyor, uyarıya bak"; hatada "Kart sığmıyor".
     - Metin: "Her yanda {yan} mm boşluk; en yüksek parça ile kapak arası {üst} mm."
     - Göster: İçini göster açılır, kamera karta yaklaşır.
   - **Toleranslar.**
     - Düzey: her zaman tamam.
     - Başlık: "Toleranslar {malzeme} için ayarlandı".
     - Metin: "Kapak boşluğu {k} mm, delik telafisi +{d} mm." Tolerans elle değiştirildiyse sona "(elle
       değiştirildi)" eklenir.
     - Değerler, bugünkü Toleranslar kartının hesabından gelir (renderTolerance).
   - **Montaj.**
     - Düzey: montaj kategorisindeki en kötü açık bulgu.
     - Başlık:
       - kulakta "Montaj yerleri: {n} kulak, {M}";
       - tabandan vidada "Montaj yerleri: tabandan {n} × {M}";
       - DIN rayda "Montaj yeri: DIN ray klipsi".
     - Göster: Montaj yerleri vurgusu açılır, kamera taban izini çerçeveler.
     - Sabitleme yoksa bilgi düzeyinde "Sabitleme yok" görünür. Metni: "Kutu masada serbest durur; istersen 2. adımda
       montaj seç." Düğmesi "Değiştir" (→ 2. adım).
3. Bilgi düzeyindeki bulgular Temel'de gösterilmez.

FIT kuralları, kartın ya da bileşenlerin kutuya fiziksel olarak sığmasıyla ilgili kurallardır. Başlangıç kümesi:
GEN-CORNER-CLEARANCE, GEN-STANDOFF-BELOW, GEN-STANDOFF-GAP, FAS-COLLIDE, FAS-HEAD-CLEAR, EDGE-SUPPORT, EDGE-PRESSER,
EDGE-LATERAL. Uygulayıcı kümeyi katalogdan tamamlar.

Testle korunan değişmezler:

- Her açık hata ve uyarı tam olarak bir sorun satırında görünür.
- Muaf tutulan bulgular görünmez.
- Hiçbir satır metni katalogdaki bir kural kimliğini içermez.
- Başlıktaki hata ve uyarı sayıları inceleme sayaçlarıyla (`counts.error`, `counts.warn`) aynıdır.

### 7.8 Kontrol paneli (Gelişmiş)

Bugünkü "Tasarım incelemesi" paneli (#review) "Kontrol" adını alır. İçeriği aynı kalır:

- karar ve döngü özeti;
- otomatik düzeltmeler ve denenip uygulanmayanlar;
- düzey ve kategori süzgeci;
- bulgu kartları ve grupları, "Neden?" ve kaynaklar;
- muaf tutma ve eşleşmeyen muafiyetler;
- geçen kontroller.

Bugünkü aşama panellerinden üç açılır bölüm taşınır; kimlikler korunur:

- "İnceleme döngüsü" (#loop-timeline);
- "Katı model" (#solid-state, #generate-btn, #force-build-btn);
- "Son inceleme" (#final-review, #treat-final).

768–1199 px'te panel bugünkü gibi çekmecedir. Üst çubuktaki Kontrol düğmesi ve 3B durum etiketi çekmeceyi açar.

### 7.9 3B görünüm

- **Görünüm çubuğu.**
  - Temel: "İçini göster" (bugünkü Şeffaf, kısayol I), "Montaj yerleri" (yeni, kısayol M), "Patlat" (E).
  - Gelişmiş'te ek olarak: Kılavuzlar (G), Gövde, Kapak, PCB.
  - Kılavuzlar bugünkü gibi açık başlar; düğmesi yalnız Gelişmiş'te görünür (G kısayolu iki görünümde de çalışır).
- **İçini göster varsayılanı kapalı. (B)** Bugün açık geliyor. Kapalıyken kutu malzeme görünümüyle (V2.6) opak
  görünür; kartın sığdığı "Göster" ile ya da düğmeyle görülür.
- **Adıma göre görünüm.**
  - 1. adımda yalnız kart görünür; 2. ve 3. adımda kutu.
  - 1. adımda görünüm çubuğunda kutuya ait düğmeler (İçini göster, Montaj yerleri, Patlat, Gövde, Kapak) gizlidir.
  - 1. adımın gizlemesi geçicidir: kullanıcının Gövde, Kapak ve PCB tercihleri adım değişince korunur.
- **Montaj yerleri vurgusu.**
  - Tasarım çıktısındaki mevcut verilerden çizilen bir üst katmandır: `design.geometry.ears` (her kulağın merkezi, yönü,
    genişliği, çıkıntısı, kalınlığı, z0), `design.geometry.mountHoles` (tabandan vida delikleri), `design.geometry.din`
    ve `design.mount` (holes, info). Yeni geometri çıktısı gerekmez.
  - Kulakların üstüne odak renginde yarı saydam bir kabuk çizilir ve delik merkezlerine halka konur. Tabandan vidada
    delik halkaları çizilir; DIN rayda klips vurgulanır.
  - Katı model değişmez (kulaklar gövdenin parçası olarak kalır).
  - Sabitleme "Serbest" ise ya da tasarım yoksa düğme kapalıdır; ipucu: "Sabitleme seçilmedi".
- **Durum etiketi** (sağ üst).
  - Durumlar: "Kutu hazırlanıyor…" (dönen simgeyle), "Kontrol: sorun yok", "Kontrol: N uyarı", "Kontrol: N hata",
    "Kutu oluşturulamadı".
  - Durum renk, simge ve metinle gösterilir.
  - Tıklanınca: Temel'de 3. adıma geçer ve kontrol listesinin başlığına odaklanır; Gelişmiş'te Kontrol panelini açar.
- Bulguların "Göster"i bugünkü `viewer.focus` ile çalışır.

### 7.10 Montaj varsayılanı ve Anında tasarım

Varsayılanlar:

- Sabitlemenin başlangıç değeri kulak olur **(K)**. design-ui.js'teki başlangıç durumu:
  `mount: { type: 'ears', size: 'M4', count: 4, axis: 'auto', hole: 'round' }`. Yeni kart yüklemesi bu değeri bugünkü
  gibi kullanır.
- Proje dosyası açılırken (importState) `mount` alanı yoksa bugünkü gibi `'none'` kullanılır; eski projeler aynı açılır.

Anında tasarım kulak sayısını ve montaj vidası boyutunu da karar olarak ele alır **(K: sayıyı ve vidayı Anında tasarım
seçer)**.

- Yöntem, bugünkü kulak duvarı (`mountAxis`) kararıyla aynıdır **(B)**:
  - Arama, o anki sabitleme seçiminden başlar (yeni kartta 4 kulak, M4). Aday tasarımda `mountCount` ve `mountSize`
    alanları `null` başlar; `null`, o anki değerin korunması demektir.
  - Bir kural uyarısının düzeltmesi bu anahtarlardaysa arama onu dener; değer ancak böyle değişir.
  - Yeni bir boyutlandırma sezgisi eklenmez. Kullanıcının Gelişmiş'te seçtiği sayı ve boyut da bir uyarı olmadıkça
    korunur.
- mount.js'e eklenecek düzeltmeler (bugün bu iki uyarı `layout()` notlarında düzeltmesiz):
  - "Duvar dört kulak için kısa" uyarısına `{ key: 'mountCount', value: 2, label: '2 kulak (duvar ortasında)' }`.
  - "Kulak genişliği … köşe radyüsüne biner" uyarısına, vida M3'ten büyükse bir küçük boy:
    `{ key: 'mountSize', value: <bir küçük>, label: '<boy> montaj vidası' }`.
- dfm/instant.js:
  - INSTANT_KEYS'e `mountCount` ve `mountSize` eklenir.
  - instantBase aday tasarıma `mountCount: null` ve `mountSize: null` ekler.
  - applyMove, specKey, instantOptions ve instantCost bu iki anahtarı işler. Bedelleri `other` (1).
  - Dosya başındaki açıklama güncellenir.
- design-ui.js:
  - applyInstant, `null` olmayan değerleri `state.mount`'a yazar.
  - applyFix `mountSize`'ı işler.
  - describeMove'a iki metin eklenir: "Kulak sayısı: 2", "Montaj vidası: M3".

Değişmeyenler:

- Kulak duvarı (`mountAxis`) ve port çakışması (MNT-EAR-CONFLICT) bugünkü gibi çalışır.
- Montaj tipi (Kulakçıkla, Tabandan vida, DIN ray, Serbest) kullanıcının gereksinimidir; Anında tasarım onu değiştirmez.

### 7.11 Erişilebilirlik ve klavye

- **Adım çubuğu:** `<nav aria-label="Adımlar"><ol>` içinde düğmeler; seçili olanda `aria-current="step"`. Durum
  simgelerinin görsel olarak gizli metin karşılığı vardır: "tamam", "uyarı var", "hata var".
- **Seçim grupları:** görünüm anahtarı ile yöntem, malzeme, sabitleme ve ortam kartları `role="radiogroup"` ve
  `role="radio"` kullanır; ok tuşlarıyla gezilir (bugünkü seçim grubu deseni).
- **Adım değişimi:** odak adım panelinin başlığına geçer; canlı bölgede adım adı duyurulur.
- **Kontrol listesi:** bir `<ul>`'dir. Her eylem düğmesi `aria-describedby` ile satır başlığına bağlıdır. Düzey yalnız
  renkle değil, biçim ve metinle de gösterilir.
- **Gizlenen öğeler** `display: none` ya da `hidden` ile sekme sırasından çıkar.
- **Kontrast:** yeni renk eşleşmeleri (durum etiketi, rozetler) açık ve koyu temada ≥ 4,5:1.
- **Kısayollar:** I (İçini göster) ve M (Montaj yerleri) eklenir. Yardımdaki kısayol tablosu ve "aşama çubuğu" satırı
  güncellenir.

### 7.12 Dar ekran

- **768–1199 px:** sol panel ve 3B görünüm yan yana; Kontrol paneli (Gelişmiş) çekmece.
- **< 768 px:** tek sütun (bugünkü gibi).
  - Üst çubukta Ikra adı, görünüm anahtarı ve bir taşma menüsü kalır (dosya, kaydet, geri al, yinele, tema, yardım).
  - Adım çubuğu numaralara iner; altında "Adım 2/3 · Üretim ve sabitleme" yazar (bugünkü rail-caption'ın yerine).
  - Alt çubuk ekranın dibine yapışıktır.

### 7.13 Metinler (birebir)

| Yer | Metin |
|---|---|
| Adımlar | Kart · Üretim ve sabitleme · Kutu |
| Görünüm anahtarı | Temel · Gelişmiş (grup adı: Görünüm düzeyi) |
| Adım 1 | Kart okundu · Başka bir kart mı? · Devam et |
| Adım 2 başlık altı | Seçimler et kalınlığını ve toleransları belirler. |
| Adım 2 grup adları | Üretim yöntemi · Malzeme · Sabitleme · Ortam |
| Adım 2 düğmesi | Kutuyu tasarla (sürerken: Tasarlanıyor…) |
| Adım 3 | Kutun hazır · Kararları değiştir · STL indir / STEP indir · Teknik resim · Diğer dosyalar |
| Görünüm çubuğu | İçini göster · Montaj yerleri · Patlat |
| Durum etiketi | Kontrol: sorun yok · Kontrol: N uyarı · Kontrol: N hata · Kutu hazırlanıyor… |
| Sağ panel | Kontrol |
| Bağlantı | Gelişmiş'te düzenle |

### 7.14 Kod yapısı

Yeni saf modüller (LF; catalog.html'de sınanır):

- `web/js/ui-mode.js`:
  - `UI_MODES = ['basic', 'advanced']`;
  - `readUiMode(storage)`: `'basic'` ya da `'advanced'` döner; depolama yoksa ya da hata verirse Temel;
  - `writeUiMode(storage, mode)`.
- `web/js/steps.js`:
  - `STEPS = ['kart', 'uretim', 'kutu']`;
  - `stepOfStage(id)`: eski aşama kimliğini adıma çevirir;
  - `stepStatus(stepId, { findings, phase, analysis })`.
- `web/js/checklist.js`: `FIT_RULES` ve `buildChecklist(input)`.
- `web/js/zip.js`: `crc32(bytes)` ve `zipStore(files, date) → Uint8Array` (sıkıştırmasız ZIP).

Değişen dosyalar:

- **main.js:**
  - STAGES yerine STEPS; yeni `selectStep(id)`.
  - `ui.selectStage(id)` eski kimlikleri kabul eden bir kapı olarak kalır, böylece design-ui.js çağrıları kırılmaz:
    - 'req' → uretim;
    - 'design' ve 'output' → kutu;
    - 'loop', 'solid' ve 'final' → kutu, Gelişmiş'te ayrıca Kontrol panelinin ilgili bölümü.
- **index.html:**
  - Dikey aşama çubuğu (#rail) kalkar; adım çubuğu üst çubuğa girer.
  - Paneller üç adıma göre yeniden gruplanır.
  - Mevcut kimlikler korunur ve düğümler yeni yerlerine taşınır; render işlevleri değişmeden çalışır.
  - Kart ve grup bölümleri `data-cat` taşımaya devam eder. Durum noktaları (renderCardStatus) ve "Gelişmiş'te düzenle"
    hedefi buna dayanır: bulgunun kategorisi (`ctrlCat`) 2. adımdaki bir gruba ya da 3. adımdaki bir karta götürür.
  - Yardım penceresine "Temel ve Gelişmiş" bölümü eklenir; "Tasarım akışı" üç adıma iner.
- **style.css:** yeni bileşenler mevcut belirteçlerle yazılır: adım çubuğu, görünüm anahtarı, resimli seçim kartları,
  kontrol listesi, durum etiketi, yapışık alt çubuk.
- **viewer.js:** `setMountMarks(mount)` ve `setMountHighlight(on)` eklenir; şeffaflık varsayılanı kapanır.
- **index.json:** malzemelere `common: true` eklenir (7.5).

Sürüm V2.7, 0.28.0 **(B)**. README ve yardım penceresi üç adıma göre güncellenir.

## 8. Uygulayıcıya kalanlar

- Görsel ayrıntılar: aralıklar, simge çizimleri, geçişler. Referans prototiptir; belirteçlerin dışına çıkılmaz.
- FIT kural kümesinin katalogdan tamamlanması; her kural için bir gerekçe satırıyla.
- Kart boşluğu ve tolerans değerlerinin hangi tasarım alanlarından okunacağı.
- HTML'in yeniden düzeninde düğümlerin taşınma sırası (kimlikler korunduğu sürece).
- ZIP içindeki dosya adları.

## 9. Doğrulama

Otomatik (catalog.html):

- **ui-mode:** okuma ve yazma; geçersiz değer ya da depolama hatası Temel döndürür.
- **steps:** eski aşama → adım eşlemesi ve adım durumu.
- **checklist:**
  - 7.7'deki dört değişmez, sentetik kartta üç süreçle;
  - kulak, taban, DIN ve serbest için başlıklar;
  - FIT kurallarının hepsi katalogda tanımlı.
- **instant:**
  - kısa duvarlı kutuda 2 kulak seçilir ve MNT-EARS uyarısı kalmaz;
  - çakışmasız kutuda 4 × M4 korunur;
  - yeni düzeltmeler mount.js'ten çıkar.
- **zip:** `crc32("123456789") = 0xCBF43926`; yazılan arşivin başlıkları geri okunur; dosya adları ve boyları doğrudur.
- **index.json:** her süreçte en az bir, en çok dört `common` malzeme vardır; varsayılan malzeme `common`'dır; her
  malzemenin `title`'ı " — " içerir (özet satırı buradan alınır).
- Mevcut 401 test geçmeye devam eder.

Tarayıcıda (ikra-test, 8081):

- Her örnek kartta Temel görünümde:
  - üç tıkla ZIP ya da STEP iner;
  - kutu kulaklıdır;
  - kontrol listesi üç cevabı gösterir;
  - durum etiketindeki sayı Kontrol paneliyle aynıdır.
- Görünüm anahtarı 10 kez değiştirilince proje JSON'u ve geri alma geçmişi aynı kalır.
- Gelişmiş'te bugünkü kimlikler listesindeki (ayar, düğme, çıktı) her öğe görünür ve kullanılabilir.
- Açık ve koyu tema; 1440, 1024 ve 390 px genişlik.
- Yalnız klavyeyle uçtan uca kullanım; erişilebilirlik ağacında adlar doğru.
- Konsolda hata yok.

## 10. Kararlarım (gözden geçirmen için)

1. Varsayılan görünüm herkes için Temel; seçim `ikra.uiMode` anahtarında, projeye yazılmaz.
2. Kontrol paneli Gelişmiş'te bugünkü gibi her adımda görünür; Temel'de sağ panel yok, kontrol listesi 3. adımda.
3. Anında tasarım kulak sayısını ve vidayı kural düzeltmeleriyle seçer: o anki seçimden başlar (yeni kartta 4 × M4);
   kısa duvarda 2 kulağa, köşeye binen kulakta bir küçük vidaya iner. Yeni sezgi yok.
4. Eski proje dosyaları sabitlemesiz açılır (kulak eklenmez).
5. Ortam kartları: İç mekân (yok), Dış mekân (IP65), Su geçirmez (IP67); IP66 Gelişmiş'te.
6. 3B'de İçini göster kapalı başlar; 1. adımda yalnız kart görünür.
7. 3B baskıda "STL indir" tüm parçaları tek ZIP'te verir.
8. Temel'de bilgi düzeyindeki bulgular ve muaf tutma yok; düzeltmesi olmayan bulgu "Gelişmiş'te düzenle" ile açılır.
9. "Otomatik / Kilitli" adları kalır (prototipteki "oto / elle" yerine).
10. Malzeme listesinde Temel'de süreç başına dört yaygın malzeme, kalanlar "Diğer malzemeler" altında.
11. Sürüm V2.7 (0.28.0).

Sonraki sürüm için aday: elle verilen kesikli kararların (kapak tipi, vida vb.) "Kutuyu tasarla"da korunması. Bugün
yeniden aranırlar; tek adımda geri alınabilir.
