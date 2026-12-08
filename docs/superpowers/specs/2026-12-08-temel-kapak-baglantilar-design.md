# Temel görünümde kapak malzemesi ve bağlantılar (V2.19) — tasarım

Durum: onaylandı 2026-12-08. Yerleşim kullanıcının seçimi ("3. adımda"). Küçük değişiklik; kısa tasarım notu.
İşaretler: **(K)** kullanıcının kararı, **(B)** benim kararım.

## 1. Sorun

Kullanıcı Temel görünümde iki eksik bildirdi:

1. Kapakla gövdeyi farklı malzemeden yapma seçimi yok.
2. Port açıklıkları yok.

İkisi de V2.7'de Gelişmiş'e konmuştu (`2026-12-05-arayuz-temel-gelismis-design.md` §7.3):

- Kapak malzemesi 2. adımda, Malzeme grubunun Gelişmiş bölümündedir (`.req-adv`). Temel'de yalnız bir bulgunun
  düzeltmesi onu değiştirebilir (ör. RF-METAL-BODY → PC kapak). Kullanıcı seçimi göremez, geri alamaz.
- 1. adımdaki "Açılacak bağlantılar" ve 3. adımdaki Port açıklıkları kartı yalnız Gelişmiş'tedir. Temel'de yalnız IP
  seçiliyken kontrol listesinde port satırı vardır; onun "Değiştir" düğmesi Gelişmiş'e geçirir.

V2.18'den sonra ikinci eksik ağırlaştı: kapak ve taban açıklıkları varsayılan olarak kapalıdır. Temel kullanıcısı
UNO'nun soketlerini ya da Pi'nin GPIO'sunu kapaktan açamaz.

## 2. Hedefler, hedef dışı, başarısızlık sayılacaklar

**Hedefler:**

- Temel'de kapak için ayrı süreç ve malzeme seçilir; seçim görünür ve geri alınır.
- Temel'de her bağlantının açıklığı 3. adımda açılıp kapanır; kutu 3B'de hemen yenilenir.

**Hedef dışı:**

- Açıklık ölçüsü, ek pay, fiş ölçüsü, takma yönü, açıklık tipi, elle açıklık ve IP sızdırmazlık yolu Gelişmiş'te kalır.
- Tasarım, DFM ve CAD hesabı değişmez; değişiklik yalnız arayüzdedir.

**Başarısızlık sayılacaklar:**

- Temel'in 3. adımı ince ayarla kalabalıklaşır.
- Aynı seçim iki yerde farklı davranır. Temel listesi, 1. adım listesi ve Port açıklıkları kartı aynı geçersiz kılma
  yolunu (`portOverrides`) kullanmalıdır.
- Gelişmiş'ten bir şey eksilir.

## 3. Yaklaşımlar

- **A.** 1. adımdaki "Açılacak bağlantılar" iki görünümde de görünür; kontrol listesindeki bir satır oraya götürür.
  1. adımda 3B yalnız kartı gösterir; açıklığın kutudaki sonucu görünmez.
- **B (seçilen, K).** Temel'de 3. adımda, kontrol listesinin altında bir "Bağlantılar" bölümü olur. Seçim kutu
  görünürken yapılır, sonuç hemen görünür. Böylece açıklıkların yeri iki görünümde de 3. adımdır; Gelişmiş'te bu yer
  Port açıklıkları kartıdır.

## 4. Tasarım

### 4.1 Kapak malzemesi (2. adım, iki görünümde)

- "Kapak malzemesi" başlığı ve "Gövdeyle aynı | Farklı malzeme" seçimi `.req-adv` dışına, Malzeme grubunun sonuna
  taşınır. Temel'de malzeme özetinin altında, Gelişmiş'te malzeme ayrıntılarının (özellikler, sıcaklık, ısı yükü,
  notlar) altında durur. **(B)**
- "Farklı malzeme" seçilince şunlar görünür:
  - **Kapak üretim yöntemi:** tek seçim, iki etiket. Temel'de kısa adlar (3B baskı, CNC işleme, Enjeksiyon),
    Gelişmiş'te bugünkü uzun adlar. **(B)**
  - **Kapak malzemesi çipleri:** Temel'de gövdedeki gibi yaygın malzemeler ve "Diğer malzemeler (n)"
    (`materialChoices`; sürecin varsayılanında "önerilen" rozeti). Gelişmiş'te bugünkü gruplu tam liste.
  - **Kapak malzemesinin özellikleri** (`#lid-mat-props`): yalnız Gelişmiş'te.
- Varsayılan seçim bugünkü gibidir: aynı süreçte PMMA varsa o, yoksa gövdeden farklı ilk malzeme.
- **3. adımın özet çipleri:** kapak farklıysa malzeme çipi "PETG gövde" olur, ardından "PC kapak" çipi gelir. Kapağın
  süreci gövdeninkinden farklıysa çip "PMMA kapak (CNC işleme)" olur. **(B)**
- **Kontrol listesinin tolerans satırı:** kapak farklıysa başlık "Toleranslar PETG gövde ve PC kapak için ayarlandı"
  olur. **(B)**

### 4.2 Bağlantılar (3. adım, yalnız Temel)

- **Yer:** kontrol listesinin altında bir "Bağlantılar" bölümü. Tasarım yoksa ya da hatalıysa bölüm gizlidir. Satır
  yoksa şu yazar: "Duvara, kapağa ya da tabana açılacak bağlantı yok."
- **Öbekler:** sırayla Yan duvarlar, Kapak, Taban; boş öbek gösterilmez. Başlığın yanında sayı durur, Gelişmiş'teki
  biçimde ("Kapak · 5, 2 açık"). Bu liste Temel'in ana denetimi olduğu için öbekler kapanmaz. **(B)**
- **Yan duvar satırı:** onay kutusu, ad ve duvar etiketi. Bugünkü 1. adım satırıyla aynıdır:
  - IP'siz: açıklık açık ya da kapalı.
  - IP'de: kullanılıyor ya da kullanılmıyor. Kapalı → Kullanılmıyor. Açık → varsayılan kullanım; varsayılan
    Kullanılmıyor ise Dışarıdan servis.
- **Kapak ve taban satırı:** ad ve bir seçim.
  - IP'siz: Kapalı / İçeride fişli (yalnız kapaktaki konnektörde) / Kapaktan aç (tabanda Tabandan aç).
  - IP'de: Kullanılmıyor / Servis (kapak açılarak) (yalnız kapaktaki konnektörde) / Açık (IP yok).
  - Açıklık açılamadıysa satırın altında şu yazar: "Açılamadı: <özellik> ile çakışıyor."
- **3B vurgu:** satırın üstüne gelince ya da satır odaklanınca parça 3B'de vurgulanır.
- **Değişiklik:** seçim değişince tasarım yenilenir. Geri alma geçmişine bugünkü etiketle yazılır.
- **Bölümün sonu:** "Açıklığın ölçüsü, tipi ve takma yönü Gelişmiş'te." satırı ve "Gelişmiş'te düzenle" bağlantısı.
  Bağlantı Gelişmiş'e geçer, Port açıklıkları kartını açar ve odaklar.
- **IP:** kontrol listesindeki port satırları kalır. Sızdırmazlık yolunu gösterirler; "Değiştir" bugünkü gibi Gelişmiş'e
  geçirir.

### 4.3 Gelişmiş

- 1. adımdaki "Açılacak bağlantılar" aynı satırları kullanır; kapak ve taban öbekleri eklenir.
- Notu şu olur: "Kapatılan bağlantıya açıklık açılmaz. Açıklığın ölçüsü ve tipi Kutu adımındaki Port açıklıkları
  kartındadır."
- Port açıklıkları kartı değişmez.

### 4.4 Kod

- **`steps.js`:**
  - Yeni saf işlev `connectionGroups(design) → [{ id: 'wall'|'lid'|'base', title, count, rows }]`. Satırlar:
    - duvar: `{ key, partId, name, kind: 'wall', side, on, ip }`;
    - kapak ve taban: `{ key, partId, name, kind: 'face', part, ip, value, options: [[değer, etiket]], note }`.
  - `summaryChips` isteğe bağlı `lidLabel` ve `lidProcess` alır.
- **`checklist.js`:** `buildChecklist` isteğe bağlı `lidMaterialLabel` alır.
- **`design-ui.js`:** iki liste (`#kart-ports-list`, `#kutu-ports-list`) aynı modelden çizilir ve aynı işleyiciyi
  kullanır.
- **`index.html`, `style.css`:** kapak bloğunun yeri, Temel kapak çipleri, Bağlantılar bölümü.

## 5. Doğrulama

- **Birim testleri** (`catalog.html`):
  - `connectionGroups`: IP'siz, IP'li, boş;
  - özet çipleri ve tolerans satırı, kapaklı ve kapaksız;
  - `index.html` işaretlemesi: görünüm sınıfları ve sıra.
- **Önizleme:**
  - Dokuz örnek kartta Temel 3. adım listesi hatasız çizilir.
  - UNO'da bir soket "Kapaktan aç" yapılınca kapak kesimi oluşur ve 3B'de görünür.
  - Pi 4, CNC Al: Temel'de PC kapak seçilince RF hatası kalkar ve çipler değişir.
  - IP65'te seçimler çalışır.
  - Gelişmiş'in 1. adım listesi kapak ve taban öbekleriyle çizilir.
  - 375, 768 ve 1366 px'te, açık ve koyu temada denenir; klavyeyle kullanılır; konsolda hata olmaz.
- **Test sayfaları:** hepsi 0 kalanla geçer.

## 6. Sürüm

V2.19: `APP_VERSION = '0.40.0 (V2.19)'`, CSS bağlantısı `css/style.css?v=0.40.0`.

## 7. Doğrulama (V2.19)

- **Test sayfaları:** catalog 750 (157 kural), mating 141, samples 63, viewcube 43, brand 17; hepsinde kalan 0.
  V2.19 bölümünde 10 yeni test: `connectionGroups` için altı (dışa aktarma, öbek sırası ve sayıları, yan duvar
  satırı, IP'siz seçenekler ve çakışma notu, IP'li seçenekler, boş tasarım), özet çipleri, tolerans başlığı, iki
  işaretleme testi.
- **Dokuz örnek kart, Temel 3. adım** (öbek başına satır):

  | Kart | Yan duvarlar | Kapak | Taban |
  |---|---|---|---|
  | Örnek kart | 3 | 2 | – |
  | Arduino UNO R3 | 2 | 6 | – |
  | Raspberry Pi 4 B | 7 | 4 | – |
  | ESP32-DevKitC | 2 | 3 | 2 |
  | STM32 Nucleo-64 | 1 | 8 | – |
  | Raspberry Pi Pico W | 1 | 1 | – |
  | BeagleBone Black | 6 | 6 | – |
  | Olimex ESP32-EVB | 7 | 1 | – |
  | Jetson Nano Dev Kit | 8 | 7 | – |

  Her kartta liste çizildi; konsolda hata yok.
- **Kapak malzemesi (Pi 4):** Temel'de "Farklı malzeme" kısa süreç adlarını, yaygın malzemeleri ve "Diğer malzemeler
  (4)" düğmesini gösterir (FDM'de varsayılan seçim PLA). CNC'de 6061 Al gövde ve aynı kapakla "İletken gövde ve dahili
  anten" (RF-METAL-BODY) hatası var. PC kapak seçilince hata kalkar, çipler "CNC işleme · 6061 Alüminyum gövde · PC
  (polikarbonat) kapak" olur, tolerans başlığı kapaklıdır. "Gövdeyle aynı"ya dönüş tek "Geri al" ile geri gelir.
  Gelişmiş'te uzun adlar, tam liste ve özellikler görünür. Gelişmiş'te seçilen FDM PA-CF, Temel'de yaygın çiplerin
  sonunda seçili durur. "Diğer"den seçilen PETG-CF'de odak yaygınlardaki çipe geçer.
- **Bağlantılar (UNO):** "Yan duvarlar · 2", "Kapak · 6". Klavyeyle ok tuşu soketi "İçeride fişli", sonra "Kapaktan
  aç" yapar; yeniden çizimden sonra odak aynı seçimde kalır, sayı "6, 1 açık" olur. Kontrol listesine kavrama uyarısı
  (PORT-LID-REACH) gelir. "Kutuyu tasarla" sonrası katı modelde kapak yarığı görünür. Geri alma seçimi geri getirir.
- **IP65 (UNO):** kapak satırlarında Kullanılmıyor / Servis (kapak açılarak) / Açık (IP yok); düğmede Servis yok.
  Yan duvar onay kutusu kullanıma çevrilir ("Dışarıdan servis"); kontrol listesinin IP port satırları durur.
- **Gelişmiş:** 1. adım listesi kapak öbeğiyle çizilir, değerler Port açıklıkları kartıyla aynıdır; 1. adımdan
  yapılan seçim iki listeye ve karta yansır. "Gelişmiş'te düzenle" Gelişmiş'e geçer, Port açıklıkları kartını açar ve
  odaklar.
- **Ekran:** Jetson 375 px'te 15 satır taşmaz; 768 ve 1366 px'te taşma yok; açık ve koyu tema.
- **İki yerel gerçek kart** (git dışı; adlar ve içerik yazılmaz): üç durumda (FDM PETG; PETG gövde ve CNC PC kapak;
  PETG ve IP67) liste kurulur, 28/28 denetim geçer: öbek sırası, her satırda ad, kapak değeri seçeneklerde, sayılar
  tasarımla aynı, farklı kapak malzemesi bağlantı sayılarını değiştirmez.
- **Doğrulamada eklenen kararlar:**
  - Kapak ve taban seçimi sabit genişlikte (12.5em, en çok %60). IP'de üç seçenekli ve iki seçenekli seçimler farklı
    genişlikte çıkıyordu (149 ve 102 px); liste hizalı durur.
  - Bölümün gizlenmesi `renderKutu`'da, özet çipleriyle aynı koşulla (tasarım yoksa ya da hatalıysa gizli).
  - Özet çipi kural dosyasının adını kullanır; CNC'de PC'nin adı "PC (polikarbonat)" olduğundan çip "PC (polikarbonat)
    kapak" yazar.
  - Uygulama içi yardımda Temel ve Gelişmiş maddeleri güncellendi: kapak malzemesi artık iki görünümde, Bağlantılar
    Temel'in 3. adımında.
