# Çentik dolgu dili (V2.12) — kısa tasarım

**Durum:** onaylandı ("Evet, böyle", 2026-12-06). Yaklaşım ve tasarım sohbette onaylandı; bu not onu yazıya geçirir.
"(karar)" ile işaretli maddeler sohbette konuşulmadı; uygulayıcının çağrısıdır, plan incelemesinde kullanıcı görür.

## Amaç

IP'siz kutuda duvarı geçen konnektör için gövde duvarına üstten açık çentik açılır: kart yukarıdan
indirilebilsin (PORT-INSERT) ya da açıklığın üstünde ince köprü kalmasın (PORT-AUTO-NOTCH) diye. Kapak ise
düz plaka olduğundan konnektörün üstünde, çentik boyunca açık bir boşluk kalır (Raspberry Pi 4, FDM: 7 çentik,
17,43 mm yükseklik). Kullanıcı: "alt kapaktaki boşluğu üst kapak tamamlayabilir; kutuda boşluk olmasına gerek
yok." Kapak, her çentiğin konnektör üstündeki kısmını kendinden inen bir dille doldurur.

## Hedefler

- Her çentiğe kapaktan inen bir **dolgu dili**. Kapak kapanınca açıklık yine konnektör + pay kadar olur;
  kutuda başka boşluk kalmaz.
- Tüm süreçlerde: FDM'de düz blok, CNC'de kapak dili gibi plakadan işlenir, enjeksiyonda çıkma açılı.
- Dil, port bölgesinde kartı üstten de tutar (ek kazanç; ayrı bir kural değil).

## Kapsam dışı

- IP'li kutu: IP'de çentik yoktur (IP-PORT-NOTCH hata); dil eklenmez, IP çıktısı değişmez.
- Teknik resim (drawing.js kapak dilini zaten çizmez), dil ucu giriş pahı, kullanıcıya "dilsiz çentik"
  seçeneği: bu sürümde yok.

## Yaklaşımlar

1. **Kapaktan inen dolgu dili (seçilen).** Gövde değişmez; çentik aynı kalır, kapak tamamlar. Her yükseklikte
   konnektöre uyar, takma yolu bozulmaz.
2. Kapağı yarım kabuk yapıp ayırma çizgisini konnektör yüksekliğine indirmek: farklı yükseklikteki
   konnektörlerde yine boşluk kalır; reddedildi.
3. Kartı yandan kaydırarak takmak (çentik yerine pencere): iki duvarında konnektör olan kartta (RPi 4)
   çalışmaz; reddedildi.

## Onaylanan kurallar

- Genişlik: çentik genişliği eksi her yanda kapak boşluğu (`fit`; kapak geçmesiyle aynı pay). Sohbette
  "0,2 mm" diye anıldı; değer zaten `fit`'tir (lidGap).
- Kalınlık: duvar kalınlığı; dış yüz dış duvarla aynı düzlemde.
- Yükseklik: kapaktan (cavTop) açıklığın gerçek üst kenarına (`pathTop` = konnektör üstü + açıklık payı).
- Kalan boşluk 1 mm'den azsa dil yok (V).
- Yalnız IP'siz tasarım (`!seal`), açık (`enabled`, `cut !== false`) ve `style === 'notch'` olan portlar:
  takma çentiği, ince köprü çentiği, enjeksiyonun varsayılan çentiği ve kullanıcının seçtiği çentik.

## Uygulayıcının kararları

- **İçe uzama (karar):** dil iç duvar yüzünden `fit + 0,3` mm içeri uzar. Böylece arkasından geçen kapak diline
  0,3 mm gömülerek kaynaşır. Bu, `lipSolid`'deki 0,3 mm gömme payıyla aynıdır. Aradaki `fit` genişliğindeki ince
  yarık CNC'de işlenemez, enjeksiyonda kalıpta ince çelik bıçak olurdu.
- **Komşu açıklık (karar):** dilin duvar boyu aralığına giren aynı duvardaki her başka port, dilin altını kendi
  üst kenarına yükseltir. Çentik için bu kenar `pathTop`, pencere için `zHi + roof`, kapalı port için
  `z1 + cutout_clearance_z`'dir. Dil, komşu konnektörün üstüne inmez.
- **Enjeksiyon (karar):**
  - Dil gövdenin çıkma açısını izler: yan yüzler çentikle aynı açıda, dış yüz gövde dış yüzüyle aynı
    düzlemde. Uç anma kutusu kökte açı kadar büyür (`presserSolid` gibi), yani yan boşluk her yükseklikte
    `fit` kalır.
  - Gövde açısızsa (farklı süreçte kapak) kök anma ölçüsündedir, uç açı kadar incelir.
  - Kapak dili, dolgu dilinin arkasında kesilir. Uçlarda dil kalınlığı kadar bindirme kalır ki birleşim
    kaynaşsın. Gerekçe: dil + dolgu dili birleşimi ~3,3 mm kesit olur (anma 2 mm). Komşu et %40–60 kuralını
    aşar, çöküntü izi bırakır (K1 `protolabsWall`).
  - FDM'de kapak dili değişmez, dolgu diliyle kaynaşır.
- **CNC (karar, son incelemede eklendi):** kapak dili ile dolgu dili arasındaki dikey iç köşe keskin işlenemez; en az
  freze yarıçapı kadar malzeme kalır ve CNC kapak boşluğu (0,05 mm) olan gövdedeki çentik kenarına çarpar, kapak
  oturmaz. Bu yüzden CNC kapakta kapak dili dolgu dilinin iki yanında kapak frezesi çapı + 0,2 mm açılır (geçme kancası
  kolundaki `snap.js gapL` ile aynı). Dolgu dili yalnız plakaya bağlı kalır; dikey kenarlarının hepsi dış köşedir.
- **Derinlik tüketicileri (karar):** dil boyu kapaktan inen en uzun özellik hesabına girer:
  - `lidFeatH` (CNC kapak takım derinliği),
  - kapak INJ-DRAFT sınırı (`limits.tab`),
  - treat.js kapak derinliği,
  - review.js `depthOf('lid')`.

  Sonuç: CNC'de kapak plakası `lidT + dil boyu` kalınlıktan işlenir; var olan derinlik kontrolü bunu raporlar.
- **Kural (karar):** `LID-NOTCH-TAB` (kapak, tüm süreçler, info). Dolgu dili eklenen portları ve dil boylarını
  listeler. Dilin kendisi tasarım tercihidir (V); enjeksiyon kesim gerekçesi K1.
- **Metinler (karar):** PORT-INSERT, PORT-AUTO-NOTCH ve katalog gerekçesindeki "kapak üstünü kapatır" ifadesi
  dolgu diline göre güncellenir.
- **Dar çentik (karar):** dil genişliği (çentik − 2·`fit`) 1 mm'den azsa da dil yok (V); yükseklik eşiğiyle aynı.
- **Kapsanan diğer yerler (karar):** özet satırı "Çentik dolgu dili N" ve dışa aktarım. Geçmeli kapak kolları
  (snap.js `evalAt`) ve duvar panel parçaları (panel.js `portRects`) port açıklığından zaten kaçar. Dil çentik
  aralığında kaldığı için onlara ek bağlantı yapılmaz.

## Doğrulama

- Testler: catalog.html, yeni blok.
- Dokuz kartın hepsi (örnek kart dahil, görülmemiş dört kart dahil):
  - IP'siz FDM, CNC ve enjeksiyon; Anında açık; katı model kurulur (`selftest -Build 1`).
  - Çentik ve dil sayıları ile dil boyları tablo olarak gösterilir.
- IP matrisi (corpus.ps1) V2.11 ile aynı kalmalı.
- IP'siz çıktı 2aa6735 ile karşılaştırılır. Farklar yalnız çentikli portlarda beklenir: dil, bulgu metinleri,
  kapak derinliği ve enjeksiyonda kapak dili.
- RPi 4 FDM kutusunun ekran görüntüsü.
