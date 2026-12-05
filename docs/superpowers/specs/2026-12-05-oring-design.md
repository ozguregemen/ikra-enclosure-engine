# O-ring: standart ölçü seçimi, malzeme, malzeme listesi, teknik resim ve 3B halka (V2.8) — kısa tasarım

Tarih: 2026-12-05 · Durum: onaylandı ("Onayla, başla"). IP port mantığı ayrı bir iştir, bunun ardından konuşulacak.

İşaretler: **(K)** kullanıcının kararı. **(B)** benim kararım; değiştirilebilir. İşaretsiz satırlar ikisinden doğrudan çıkar.

## 1. Amaç ve gerekçe

IP65, IP66 ve IP67'de gövde duvarının üstünde conta kanalı açılıyor, ama kanala giren parça "Ø1,5 silikon kordon, uçlar
yapıştırılarak halka yapılır". Bu satın alınabilir bir parça değil ve yapıştırma ek yeri sızdırmazlığın zayıf noktası.
Kullanıcı: "IP65 ve IP67 tasarımlarımızda o-ring kanalı var fakat o-ring yok. Tasarıma o-ring ekleyelim. boyutunu da
seçelim hatta. teknik resimde de bunu belirtelim. örneğin 36x2 nbr o-ring gibisinden." **(K)**

Amaç: kanal geometrisinden standart bir metrik O-ring'i (iç çap × kesit, malzeme) sistemin kaynaklı bir kuralla seçmesi.
Seçim malzeme listesinde, teknik resimde, 3B görünümde ve Kontrol'de görünmeli.

## 2. Hedefler, hedef dışı, anti-hedefler

- **Hedef:** ölçü seçimi; malzeme seçimi (ortam ve en yüksek çalışma sıcaklığı); malzeme listesi satırı ve parça
  kaydı; gövde paftasında not; 3B halka ve kendi patlatma katmanı; Kontrol'de iki kural.
- **Hedef dışı:**
  - Kanal kesiti değişmez. Kesit seviye başına aynı kalır **(K)**: IP65 1,5 mm, IP66 ve IP67 2,0 mm. Kanal genişliği,
    derinliği ve et kalınlığı da değişmez.
  - Port sızdırmazlığı ayrı iştir **(K)**.
  - Yağlı ya da kimyasal ortam için ayrı bir seçim yok (uygulamada böyle bir girdi yok).
- **Anti-hedef:**
  - Kanalda gevşek kalan halka.
  - Gerçekte bulunmayan "uydurma" bir ölçü.
  - Uyarı sayısını gereksiz artırmak: seçim başarılıysa Kontrol'de "geçti" satırı olarak görünür.

## 3. Yaklaşımlar

1. **Standart O-ring ve seçim kuralı (seçilen).** Gerçek bir satın alma kalemi verir. Kural kaynaklıdır ve kanal
   geometrisi değişmez.
2. **Bugünkü kordon ve yapıştırma.** Her çevre uzunluğuna uyar, ama ek yeri zayıf ve IP67'de risklidir. Yalnızca standart
   ölçü bulunamazsa yedek yol olarak kalır **(K)**.
3. **Kanalı standart O-ring'e göre kaydırmak.** Geometri ölçüye uydurulur, ama yan et payları bozulur ve tasarım döngüsü
   karmaşıklaşır. Metrik seriler 1 mm adımlı olduğundan gerek yok.

## 4. Kararlar

### 4.1 Ölçü seçimi

- Yağmur, su jeti ve daldırmada basınç dışarıdan gelir. Bu durumda halka kanalın **iç** duvarına oturur ve hafifçe
  gerilir: kanal iç çapı birincil ölçüdür, kanal iç çapı ≈ O-ring iç çapı +%1, gerilme en çok %5 [M1][M31].
- **Kanal iç duvar çevresi.** Orta çizgi, L × W boyutlu ve r radyüslü bir yuvarlatılmış dikdörtgendir; w kanal
  genişliğidir.
  - r ≥ w/2 ise: P = 2(L + W) − 8r + 2πr − πw.
  - r < w/2 ise iç köşe keskindir: P = 2(L + W) − 4w.
  - Eşdeğer kanal çapı D = P / π. Anma gerilmesi s = D / ID − 1.
- **İç çap toleransı.** ISO 3601-1 B sınıfına (Ek A.4) göre t = ±(0,009 · ID^0,95 + 0,11) mm [M33]. Örnek: ID 80 → ±0,69,
  ID 160 → ±1,23. Kaynağın yazdığı üs 0,93'tür, ama kaynağın kendi tablosunu 0,95 verir. Daha geniş (tutucu) değer
  olduğu için 0,95 kullanılır **(B)**.
- **Kural (B):** listedeki kesit ölçüleri içinden, iki koşulu sağlayan en büyük iç çap seçilir:
  - toleransın en büyük halkasında bile gerilme ≥ 0, yani D / (ID + t) − 1 ≥ 0;
  - anma gerilmesi ≤ %5.

  Böylece her halka iç duvarı sarar ve gevşemez. Gerilme de olabildiğince az kalır: genelde %1–2,5, Parker'ın +%1'ine
  yakın.
- **Örnek kart, IP65.** P = 238,98 mm, D = 76,07 mm.
  - 76 × 1,5 elenir: toleransın büyük ucunda −%0,8 ile gevşek kalır.
  - **75 × 1,5 seçilir:** anma gerilmesi %1,4, toleransla %0,6–2,3.
- Gerilmenin kesiti inceltmesi hesaba katılmaz; gerilme küçük tutulur **(B)**.
- **Enjeksiyon (B, uygulamada eklendi):** kanal yan yüzleri gövdenin çıkma açısını aldığından katı modelde kanal orta
  çizgisi dışa kayar: kayma = (iç derinlik + dış yükseklik) · tan(açı) / 2. Seçim bu kaymış "oturma" kanalına göre
  yapılır (`sealing.seat`); yoksa derin kutuda halka %5'in üstünde gerilirdi. FDM ve CNC'de oturma kanalı kanalın
  kendisidir.
- **Uygun ölçü yoksa:** kordon yedek yolu kullanılır ve IP-ORING uyarı verir. Uyarı, ölçü tablosuna ölçü eklemeyi ya da
  kutu ölçüsünü değiştirmeyi önerir **(K)**.

### 4.2 Ölçü tablosu: `web/rules/orings.json` (K: kurala göre düzenlenebilir)

- Kesitler 1,5 / 2 / 2,5 / 3 mm. İç çaplar aralık ve adımla yazılır: 50 mm'ye kadar 0,5 mm, üstünde 1 mm adım.
- Tek tek iç çap listesi de yazılabilir; böylece kurum kendi stoğunu girebilir.
- Varsayılan liste kurum varsayılanıdır ve tedarikçi stoğuyla doğrulanmalıdır. Örnek olarak 75 × 1,5 NBR 70 bir
  dağıtıcıda listelidir [M34] **(B)**.
- Tolerans katsayıları ve en büyük gerilme (%5) de dosyadadır.

### 4.3 Malzeme

Malzemeler tercih sırasıyla [M32]:

| Malzeme | Sıcaklık | Notlar |
|---|---|---|
| NBR 70 | −34…100 °C | Ozona, UV'ye ve hava koşullarına dayanıksız. |
| EPDM 70 | −57…150 °C | Ozona ve hava koşullarına dayanıklı. Madeni yağ ve yakıtla uyumsuz, bu yüzden montajda silikon gres kullanılır. |
| VMQ 70 (silikon) | −54…204 °C | Yalnız statik conta; yırtılma dayanımı düşük. |

**Kural:**

1. Ortam dışarıysa dış ortama dayanıksız malzemeler elenir.
2. Gereksinimlerdeki en yüksek çalışma sıcaklığı malzemenin üst sınırını aşmamalıdır.
3. Kalanlardan ilki seçilir.
4. Hiçbiri uymazsa üst sınırı en yüksek malzeme seçilir ve IP-ORING-MAT uyarı verir.

**Ortam (B):** ortam kartlarında conta yalnız "Dış mekân" (IP65, IP66) ve "Su geçirmez" (IP67) ile geliyor. Bu yüzden
contalı kutu dış ortam sayılır ve varsayılan malzeme **EPDM 70** olur. Kullanıcının örneğindeki NBR, Parker'a göre ozona
ve hava koşullarına dayanıksızdır. NBR iki durumda seçilir: ileride iç mekân contası tanımlanırsa ya da kurum tabloyu
değiştirirse.

### 4.4 Gösterim

- **Malzeme listesi:** "1 × O-ring 75 × 1,5 EPDM 70 — duvar üstü kanalda, iç duvara %1,4 gerili". Parça kaydı:
  `kind 'seal'`, `name 'O-ring'`, `size '75 × 1,5'`, `material 'EPDM 70'`. Yedek yolda bugünkü kordon satırları kalır.
- **Gövde paftası notu:** "Conta kanalı w × d mm, duvar üstünde orta eksende; O-ring 75 × 1,5 EPDM 70 (%20 sıkışma, iç
  duvara %1,4 gerilme), IP65." Malzeme listesi satırı "BAĞLANTI ELEMANLARI" bölümünde de görünür.
- **3B görünüm:**
  - Halka kanal iç duvarını sarar: kesit kadar çaplı, kanal tabanına oturan bir kauçuk halka. Rengi NBR ve EPDM'de siyah,
    VMQ'da kiremit kırmızısıdır.
  - Halka gövdeyle birlikte görünür.
  - Patlat'ta kendi katmanı vardır. Montaj sırasına göre kart vidalarından sonra, kapaktan önce gelir **(B)**. Patlatma
    çizgisi çizilmez, çünkü halkanın merkezinden çıkan çizgi kartın içinden geçerdi.
- **Kontrol:** iki yeni kural eklenir; kural sayısı 137 → 139.
  - **IP-ORING:** ölçü ve gerilme. Uygun ölçü varsa "geçti", yoksa uyarı.
  - **IP-ORING-MAT:** malzemenin gerekçesi. Sıcaklık hiçbir malzemeye uymazsa uyarı.
- **Rapor:** `sealing.oring = { id, cs, grooveD, stretch, stretchMin, stretchMax, tol, material, materialId }`. Yedek yolda
  `null` olur ve `cordLength` kalır. Seçimin yapıldığı kanal `sealing.seat`, iç duvar çevresi `sealing.innerPerimeter`.
- **Montaj paftası ve montaj STEP'i** (sonradan eklendi, kullanıcı kararı): halka 3B'dekiyle aynı geometridir
  (`sealRingOf`). Montaj STEP'inde kanalda, ölçüsü ve malzemesiyle adlı ayrı katıdır. Montaj paftasının patlatılmış
  görünüşünde kapak kaydırmasının yarısı kadar kalkar (`assemblyLift('seal', e) = e/2`) ve gövdeyle kapağın arasında
  görünür. Parça listesinde ayrı satırdır, balon halkayı gösterir, not kaydırmayı yazar.
- **Seçenekler:** `orings` (tablo) ve `tempMax` tasarıma girer. Döngü önbelleğinin anahtarına da eklenir; yoksa sıcaklık
  değişince malzeme güncellenmez.

## 5. Kurucuya kalan

- 3B halkanın örnekleme sayısı.
- Bulgu metinlerinin tam dili.
- Malzeme listesi ve not satırlarında sayı biçimi (uygulamanın Türkçe ondalık virgülü).
