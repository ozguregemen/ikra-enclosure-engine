# Kart takma yolu: duvara giren konnektörde kaydırarak takma (PORT-INSERT) — tasarım

Tarih: 2026-12-05 · Durum: onaylandı ("Onayla, plana geç"). Plan: `docs/superpowers/plans/2026-12-05-port-insert-slide.md`.

İşaretler: **(K)** kullanıcının kararı. **(B)** benim kararım; değiştirilebilir. **(V)** varsayım: yayımlanmış kaynak
yok. İşaretsiz satırlar bunlardan doğrudan çıkar.

## 1. Amaç ve gerekçe

V2.9'dan sonra örnek kart (FDM PETG, IP65) tek uyarı bırakıyor: PORT-INSERT. USB-C'nin ön yüzü −X iç duvar düzlemini
0,063 mm geçiyor. IP'de çentik yok, açıklık üstü kapalı bir pencere; kart yukarıdan dik inemiyor. Bugünkü uyarı "eğik
sokulup ya da kaydırılarak takılmalı, bu takma yolu modelde doğrulanmadı" diyor ve sistem yolu tasarlamıyor.

Kullanıcı: "literatürü tara. ıso vb. kuruluşların bu konudaki standartlarını incele. genelde bu tarz sızdırmaz kutu
tasarımlarında ne yapılıyorsa kararı ona göre ver." **(K)**

Amaç: duvar düzlemini geçen konnektörü olan kartın takma yolunu sistemin tasarlaması ve doğrulaması.

## 2. Hedefler, hedef dışı, anti-hedefler

Hedefler:

- Tek duvarda düzlemi geçen pencere için kaydırarak takma: gereken kayma `s` ile boş yol `F` hesaplanır. `F ≥ s` ise
  uyarı yerine bilgi verilir ve montaj paftasına takma notu düşer.
- Yolu karşı duvar kesiyorsa eksik kadar kavite uzatan bir düzeltme önerilir. Anlık DFM bunu seçebilir.
- Yolu iç özellik (standoff, kenar desteği) kesiyorsa uyarı neyin kestiğini ve kaç mm eksik olduğunu söyler.
- Örnek kart IP65'te uyarı kalmaz. Soket derinliği 3,94 mm'de kalır.

Hedef dışı:

- Eğik sokma (tilt-in) modeli. Kaydırma daha tutucu, doğrulaması da daha basit.
- İki duvarda geçme: komşu duvarda çapraz kaydırma, karşı duvarda imkânsız. Bugünkü gibi hata kalır.
- IP'siz tasarımda otomatik çentik davranışı değişmez. Kullanıcı pencereyi kendisi seçtiyse yol yine doğrulanır.
- Soketi dış yüze yaklaştırmak için port çevresinde duvarı inceltmek (cep). Ayrı iş.

Anti-hedefler:

- Soketi daha derine itmek (önceki seçenek B). Kaynaklar soket ağzının dış yüze yakın tutulmasını, derin soketin ise fişin
  tam oturmamasına yol açtığını gösteriyor (§5).
- Toleransa dayanan bir "yok say" eşiği koymak.

## 3. Standartlar, uygulama ve yaklaşımlar

**Standartlar.** IEC 60529 (ve karayolu taşıtları için ISO 20653) koruma derecelerini, işaretlerini ve deneylerini
tanımlar. Yapım kuralları kapsam dışıdır [S1]. Kutu malzemesi seçimi için de yol göstermez [S2]. Bu yüzden takma yolu
kararı standarttan değil, konnektör üreticilerinin belgelerinden, USB-IF ölçülerinden ve DFA kaynaklarından çıkar.

**Uygulama.**

1. Sızdırmaz kart ve panel konnektörlerinin gövdesi duvar deliğinden geçer. Conta, konnektör flanşı ile panel arasında
   ya da duvarın iç yüzünde sıkışır. Konnektör içeriden, kendi ekseni boyunca takılır [S5, S6, S7].
2. USB-C fişinin gövdesi en çok 12,35 × 6,5 mm'dir [S3]. Ağız dış yüze yakın tutulur. Geride kalan sokette açıklık fiş
   gövdesini almazsa fiş tam oturmaz; sahada bu yüzden kablo takılamayan kutu örnekleri var [S4a, S4b].
3. Açıklıktan G/Ç çıkan kart kutuya ya eğik sokulup indirilir (PC anakartı G/Ç paneli [S8]) ya da kaydırılır (raylı
   ekstrüzyon kutular, uç paneller sonradan [S9]; TE DEUTSCH PCB kutusu [S10]).
4. DFA'ya göre parçalar yukarıdan, düz bir hareketle takılmalı ve takma yönü az olmalıdır [S11, M24]. Bu yüzden ek
   hareket kısa ve tek eksenli tutulur, modelde doğrulanır.

**Yaklaşımlar.**

- **A. Kaydırarak takma (seçildi, (B), (K)'ye dayanarak).** Konnektör kart tasarımcısının koyduğu yerde kalır. Kart
  karşı duvara doğru kaydırılmış olarak indirilir, sonra konnektör ekseni boyunca pencereye itilir.
  - Uygulama 1 ve 3 ile aynı, 2'ye uygun.
  - DFA bedeli bir kısa yatay itme.
  - Kutu büyürse karşı tarafta ve yalnızca eksik kadar büyür.
- **B. İçeri al, önünde yalnızca kart–duvar boşluğu.** Kart dik iner ama soket 4,5 mm derine gider ve kutu konnektör
  tarafında 0,56 mm uzar.
  - Elendi: uygulama 2'ye ve kullanıcının ilk şikâyetine ("O kadar derindeki soketlere … bir şey sokamıyoruz") ters.
  - Tipik bir kartta (geçme 1,5 mm, karşı boşluk 0,5 mm) B kutuyu 2,0 mm büyütüp soketi derinleştirir. A ise 1,5 mm
    büyütür ve soketi olduğu yerde bırakır.
- **C. Tolerans eşiği.** Elendi: FDM sapması 0,06 mm'den büyük. Bir eşik takmanın mümkün olduğunu kanıtlamaz.
- **Uç panel ya da bölünmüş gövde.** Ekstrüzyon kutularda olağan [S9], ama tek parça gövde ile kapak mimarimize uymuyor.
  Hedef dışı.

## 4. Kararlar

### 4.1 Ne zaman

Açıklığı pencere olan ve ön yüzü iç duvar düzlemini geçen (`crossing`) portlar. Hepsi aynı duvardaysa kaydırma
modellenir. Birden çok duvardaysa bugünkü hata kalır.

### 4.2 Gereken kayma

`s = max(protrude) + pcb_clearance_xy` (PETG 0,5 mm) **(B)**.

Kart dik inerken konnektörün önü ile duvarın iç yüzü arasında kart–duvar boşluğu kadar pay kalmalıdır. Bu pay
kart kenarı, konnektör yerleşimi ve süreç sapmalarından oluşan aynı tolerans zincirini karşılar ([M20] ○, [F6] ○).

### 4.3 Boş yol

`F`: kaydırma yönünde (geçilen duvarın tersi), kartla birlikte hareket edenlerin çarpmadan gidebildiği en küçük mesafe.

- **Hareket edenler:** kart plakası ve bütün bileşen kutuları, içeri alınmış parçalar da dahil.
- **Engeller:**
  - kavite sınırı: karşı duvar ve yuvarlak iç köşeler (köşedeki bir nokta için yay sınırı);
  - köşe boss'ları (tabandan boss tepesine);
  - standoff'lar ve kenar destekleri. Tepeleri kart altında kaldığı için yalnızca kart altı bileşenleri keserler.
- **Engel kuralı:** Engelin tepesi, hareket eden kutunun son konumdaki alt yüzünden yüksekse ve kayma eksenine dik yönde
  örtüşüyorsa engel sayılır. Bu kural hem inişi hem de kaymayı kapsar. Silindirler sınır kutusuyla alınır (tutucu).
- **Sayılmayanlar:**
  - Kapak, kapak boruları, dudak ve presler: kapakla sonradan gelirler.
  - Panel parçaları, rakorlar, havalandırma tıpası ve port kapakları: karttan sonra takılırlar **(V)**, V2.9'daki
    varsayımla aynı.
- `F` ile birlikte onu bağlayan engelin adı raporlanır.

### 4.4 Sonuç

- **`F ≥ s`:** **PORT-INSERT-SLIDE** (bilgi). Örnek metin: "USB_C_Receptacle −X duvarına 0,06 mm giriyor. Kart +X yönüne
  en az 0,56 mm kaydırılmış olarak indirilir, sonra −X yönüne itilerek konnektör pencereye oturtulur; yol açık (F mm)."
  Uyarı verilmez.
- **`F < s`, bağlayan engel karşı duvar, onun köşe yayı ya da köşe boss'u:** PORT-INSERT uyarısı. Gereken ve var olan
  yol mm olarak yazılır. Düzeltme **"Kaydırma payı aç"**: kavite karşı tarafta `s − F` kadar uzatılır **(B)**.
  - Yalnızca zarfı büyüten güvenli adım sayılır [A3], Anlık DFM'nin güvenli listesine girer.
  - Arama bu adımı karşı duvardaki portların derinlik kurallarıyla (PORT-RECESS, PORT-PLUG-REACH) birlikte tartar.
    Uzatma o portları bozuyorsa seçmez.
- **`F < s`, bağlayan engel standoff ya da kenar desteği:** PORT-INSERT uyarısı, neyin kestiği ve kaç mm eksik olduğu
  ile. Kapak yolunda bugünkü "İçeri al" düzeltmesi kalır.
- **IP'siz kutuda kullanıcı pencereyi seçtiyse:** aynı doğrulama yapılır. `F < s` ise düzeltme bugünkü gibi
  "Çentik yap" olur; kart dik iner.

### 4.5 Çıktılar

- `report.ports[i].insert = { mode: 'slide', dir, need: s, free: F, by }`.
- Montaj paftasının NOTLAR bölümüne takma sırası için bir satır.
- Kontrol listesinde bilgi satırı. Bilgi, Anlık DFM puanına girmez.
- Kural kataloğuna bir kural eklenir: PORT-INSERT-SLIDE (bilgi). PORT-INSERT'in metni ve düzeltmesi güncellenir.
  Toplam 145 kural.
- Belgeler:
  - TASARIM-ALGORITMASI: §9.2'deki örnek sonuç, §11'deki IP portları satırı, kural tablosu.
  - KAYNAKLAR: §5'teki kaynaklar, doğrulama durumlarıyla.
- Sürüm V2.10 (0.31.0) **(B)**.

### 4.6 Örnek kart beklentisi

- `s = 0,063 + 0,5 = 0,563 mm`.
- +X tarafında SMA'nın önü duvara 1,14 mm uzakta, yani `F ≤ 1,14`. Köşe boss'ları ve standoff'lar uygulamada
  hesapla sınanır.
- Beklenen sonuç: uyarı 0, soket derinliği 3,94 mm, kutu boyu değişmez.

## 5. Kaynaklar ve doğrulama durumu

"Okundu": sayfayı kendim okudum. "Özet": yalnızca arama özetinden. PDF'leri izin almadan açmadım.

- [S1] NEMA — ANSI/IEC 60529-2020 içindekiler ve kapsam (PDF). Özet: kapsam yapım kurallarını dışarıda bırakır.
- [S2] BEAMA — IP rehberi (PDF). Özet: kutu malzemesi seçimine rehberlik etmez.
- [S3] USB-IF — USB Type-C Connectors and Cable Assemblies Compliance Document rev 1.2 (PDF). Özet: fiş gövdesi en çok
  12,35 × 6,5 mm, fiş boyu 6,65 mm. Amphenol Socapex SSS aynı değerleri veriyor (özet).
- [S4a] GitHub, dudgeon/count-fidget #4. Okundu, ikincil: USB Type-C şartnamesi R2.0'dan Datum A'nın ağzın 6,20 mm
  gerisinde olduğunu aktarıyor. Açıklık fiş gövdesini almıyorsa ağız dış yüze ≈0,3 mm yaklaşmalı (Şekil 3-80).
- [S4b] GitHub, crimpdeq/crimpdeq-case PR #7. Okundu, ikincil: fiş gövdesi için duvara cep açılıyor, gövde soket
  yüzünün 0,3 mm önünde duruyor. 12,85 × 7,0 mm güncellemesi doğrulanmadı.
- [S5] GCT USB4725, IP67 USB-C. Özet: conta yüzde 30–40 sıkışır, panel ile gövde arasında en az 0,45 mm.
- [S6] Assmann WSW su geçirmez konnektör eğitimi (DigiKey). Özet: konnektör panel deliğine arkadan girer, önden somunla
  sıkılır; conta flanş ile panel arasında kalır.
- [S7] Bulgin PX0845 (L-com). Özet: arka panelden takılan, kart pinli sızdırmaz USB.
- [S8] Tom's Hardware ve TechRadar anakart takma kılavuzları. Özet: kart, G/Ç portları panelden geçecek şekilde eğik
  sokulur, sonra standoff'lara indirilir.
- [S9] Hammond 1455/1457. Özet: kart iç raylara kayar, konnektörler uç panellerden çıkar.
- [S10] TE DEUTSCH PCB kutuları. Özet: kart kutuya kaydırılır, başlık ile kutu kilitlenene kadar itilir.
- [S11] Design for Assembly (Boothroyd–Dewhurst özeti, Wikipedia). Özet: yukarıdan takma, en az yön değişimi.
  [M24] Whitney (mevcut, ○).

## 6. Kurucuya kalan

- Köşe yayı hesabının ve kutu süpürme sınamasının kodu.
- Uzatmanın hesaplanacağı yer: erken bir geçiş ya da ikinci tasarım geçişi.
- Mesajların son metni ve test kurgusu. Test kurgusu en az şu üç durumu kapsamalı:
  - yol açık;
  - karşı duvar yetmiyor, düzeltme sonrası açık;
  - standoff kesiyor.
- KAYNAKLAR'daki yeni anahtar adları.
