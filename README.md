# Ikra Enclosure Engine

PCB'nin STEP montajından, seçilen üretim yöntemine ve malzemeye uygun muhafaza (enclosure) tasarımı üreten motor.
Tamamen tarayıcıda çalışır: STEP dosyası hiçbir sunucuya gönderilmez, sunucu maliyeti yoktur.
GitHub Pages gibi statik bir barındırmada link ile paylaşılabilir.

## Tasarım akışı: tasarla → incele → düzelt → sun

Muhafaza doğrudan çizilip gösterilmez. Her tasarım kaynaklı bir DFM kural setinden geçer, kural tabanlı
inceleme modülü tarafından değerlendirilir, güvenli düzeltmeler küçük bir döngüde otomatik uygulanır ve ancak bundan sonra
katı model olarak sunulur. Algoritmanın ayrıntısı [docs/TASARIM-ALGORITMASI.md](docs/TASARIM-ALGORITMASI.md),
kuralların dayandığı kaynaklar [docs/KAYNAKLAR.md](docs/KAYNAKLAR.md) belgesindedir.

Üst çubuktaki adım çubuğu akışı üç adımda gösterir. Her adımın simgesi durumunu verir: ✓ tamam, ! uyarı, × hata; numara, adımın henüz tamamlanmadığını gösterir. Adımlar arasında serbestçe gidilir.

| Adım | Ne olur |
|---|---|
| 1 Kart | STEP analiz edilir: PCB, bileşen yükseklikleri, montaj delikleri, kenardaki konnektörler. |
| 2 Üretim ve sabitleme | Seçilenler: üretim yöntemi ve malzeme, kutunun sabitlenmesi, ortam (IP).<br>• Varsayılan malzeme: 3B baskıda PETG, CNC'de POM-C, enjeksiyonda ABS.<br>• Yeni kartta sabitleme 4 kulak, M4 gelir.<br>• Gelişmiş'te ayrıca en yüksek çalışma sıcaklığı ve kapak malzemesi girilir. Sıcaklık malzemenin sürekli kullanım sıcaklığını aşarsa inceleme hatası verilir ve uygun malzeme önerilir.<br>• **Kutuyu tasarla**, kalan kesikli kararları verir (Anında tasarım) ve 3. adımı açar. |
| 3 Kutu | Ölçüler kural setinden üretilir, tasarım incelenir ve katı model oluşturulur.<br>• Başlık kutunun durumunu, çipler kararların özetini gösterir.<br>• Kontrol listesi kartın sığdığını, toleransları ve montaj yerlerini gösterir.<br>• Alt çubuk: **STL indir** (3B baskıda gövde, kapak ve varsa DIN klipsi tek ZIP'te) ya da **STEP indir**; ayrıca **Teknik resim** ve **Diğer dosyalar**. |

3. adımın arkasında işlem hattı çalışır; ayrıntıları Gelişmiş görünümün Kontrol panelindedir:

- **İnceleme döngüsü:** kaynaklı kural kataloğuyla inceleme. Yalnızca değeri artıran güvenli sayısal düzeltmeler uygulanır ve tasarım yeniden incelenir. Turlar, düzeltmeler, reddedilen denemeler ve durma nedeni zaman çizelgesindedir.
- **Katı model:** OpenCascade ile gövde, kapak ve (varsa) DIN klipsi; kenar işlemleri ve kalıp çıkma açısı dahil. Düzenlemeden yarım saniye sonra kendiliğinden yeniden oluşturulur.
- **Son inceleme:** katı modelde gerçekten uygulanan radyüs, pah, çıkma açısı ve Boole işlemleri incelemeyle karşılaştırılır; "Kenar işlemleri" tablosu.
- **Çıktılar:** Gelişmiş'te "Dosyalar ve rapor" kartındadır:
  - özet ölçüler;
  - STEP, STL ve montaj STEP'i;
  - PDF teknik resim (DFM inceleme raporu paftasıyla);
  - BOM;
  - analiz ve inceleme raporu (JSON).

**Arayüz (V2.7):** Yedi aşama üç adıma indi.

- **Üç tıkla dosya.** Örnek kart yüklendikten sonra Temel görünümde kulaklı kutunun dosyası alınır: "Devam et" → "Kutuyu tasarla" → "STL indir".
- **Temel | Gelişmiş.** Üst çubuktaki seçim yalnızca neyin gösterildiğini değiştirir ve tarayıcıda hatırlanır. Tasarım, geri alma geçmişi ve seçili adım değişmez.
- **Temel'de 3. adım** durum başlığını, karar çiplerini ve üç cevaplı kontrol listesini gösterir: kart sığıyor mu, toleranslar, montaj yerleri. Sorunlu satırda düzeltme, "Göster" ya da "Gelişmiş'te düzenle" bulunur.
- **Temel'de kapak malzemesi ve bağlantılar (V2.19).** 2. adımda kapak gövdeyle aynı ya da farklı malzemeden seçilir (kısa süreç adları, yaygın malzemeler ve "Diğer malzemeler"); kapak farklıysa çipler "PETG gövde · PC kapak" olur. 3. adımda kontrol listesinin altındaki **Bağlantılar** yan duvar, kapak ve taban bağlantılarını öbekler: yan duvarda onay kutusu, kapak ve tabanda Kapalı / İçeride fişli / Kapaktan (Tabandan) aç; IP'de kullanım. Açıklığın ölçüsü, tipi ve takma yönü Gelişmiş'tedir.
- **Gelişmiş'te** tüm ayrıntı kartları ve sağda Kontrol paneli vardır.
- **Kulaklar.** Yeni kartta sabitleme 4 kulak, M4 gelir. Anında tasarım, bir kural uyarısı gerektirirse kulak sayısını ve montaj vidasını da değiştirir: duvar kısaysa 2 kulak, kulak köşe radyüsüne biniyorsa bir küçük vida.
- **3B görünüm.** "Şeffaflaştır" (I; V2.7.3'e kadar "İçini göster") ve "Montaj yerleri" (M) düğmeleri eklendi; sağ üstte kutunun durum etiketi var. V2.7.3'ten beri kutu Şeffaflaştır kapalıyken her malzemede opaktır; kılavuzlar (PCB ve zarf kutuları, montaj deliği işaretleri) yalnız kart gösterilirken açık başlar.
- **ZIP.** 3B baskıda birincil indirme gövde, kapak ve varsa DIN klipsi STL'lerini tek, sıkıştırmasız ZIP'te verir.

**Anında tasarım (V2.5):** üretim yöntemi, malzeme ve gereksinimler seçildikten sonra tek düğmeyle kalan kesikli kararları (montaj delikleri, kapak bağlantısı, geçme kancası, vida tipi / boyutu / boyu / malzemesi, gövde tarafı, kapak geçmesi, kart kenarı tutucu, CNC freze çapı, port biçimi) kendisi verir. Her aday inceleme döngüsünden geçer; hata ve uyarı bırakmayan tasarım, yoksa en az hata, sonra en az uyarı bırakan seçilir; eşitlikte varsayılandan en az sapan kazanır. Kartın tutulması için delik sayısı tabanın altına inmez (4 delikte 3); kilitli ölçüler, elle yazılmış freze çapı, gereksinimler, port girdileri ve muafiyetler değişmez. Sonuç tek adımda uygulanır ve tek "Geri al" ile döner; Gelişmiş görünümde 3. adımdaki rapor her kararı nedeniyle, kalan bulguları gerekçeleriyle listeler. Ayrıntılı seçimler yerinde kalır. Algoritma: [docs/TASARIM-ALGORITMASI.md](docs/TASARIM-ALGORITMASI.md) §6.10.

**3B önizleme (V2.6):** "Patlat" (ya da 3B görünüm odaktayken E) parçaları montaj sırasıyla katman katman ayırır: taban yerinde kalır; burç ve aralayıcılar, kart, kart pulu ve vidası, O-ring (V2.8), kapak, kapak pulu ve vidası yukarı; alttan vida ve somun ile DIN klipsi aşağı; kare somun yuvasının açıldığı yöne, panel elemanları dışa ayrılır. Geçiş yumuşaktır, patlatılmış hâl ekrana sığmazsa görünüm sığdırılır, bağlantı ve panel elemanlarının montaj yolu kesik çizgiyle gösterilir. Gövde ve kapak seçilen malzemenin varsayılan görünümüyle çizilir: renk, parlaklık, metal ve saydamlık tek tablodan (`web/rules/appearance.json`; doğal renkler kaynaklı olanlarda Ensinger ve Protolabs sayfalarından), üstüne üretim yönteminin yüzeyi: FDM'de kural setinin katman yüksekliğinde katman izi, alüminyumda fırça izi, enjeksiyonda ince kalıp dokusu. Desen yakından görünür, uzaklaştıkça titremeden söner. Ayrı kapak malzemesi seçildiyse kapak kendi görünümünü alır; "Şeffaflaştır" açıkken iki parça da saydamlaşır, kapalıyken kutu her malzemede opaktır (malzemenin doğal saydamlığı tabloda kayıtlıdır, yalnızca Şeffaflaştır açıkken üst sınırdır). Görünüm ve patlatma yalnızca görseldir; katı modele, teknik resme ve hesaplara girmez. V2.7'de Anında tasarım 2. adımın **Kutuyu tasarla** düğmesine taşındı.

**Kontrol paneli** (Gelişmiş görünüm; sağda, 1200 px altında çekmece):
- Karar bandı: **Hazır** (hata ve uyarı yok), **Uyarılarla hazır**, **Üretime uygun değil** (en az bir açık hata; teknik resimdeki DFM paftasında "ÜRETİME UYGUN DEĞİL"); katı modelden önce "ön inceleme",
  sonra "son inceleme" (birleşik karar)
- Döngü günlüğü: tur sayısı, otomatik düzeltme sayısı ve durma nedeni (yakınsadı, kullanıcı kararı gerekiyor, tur sınırı, salınım, ilerleme yok, kilitli dış ölçü)
- Otomatik düzeltmeler (eski → yeni değer, kural, gerekçe); **Geri al** parametreyi önceki değerinde kilitler.
  "Denendi, uygulanmadı" listesi döngünün geri aldığı denemeleri ve doğuracakları yeni bulguları gösterir
- Bulgu kartları düzeye ve kategoriye göre: kural kimliği, ölçülen değer–sınır (ör. `1,6 mm < 1,95 mm`), açıklama,
  **Neden?** altında kuralın gerekçesi ve kaynak bağlantıları; **Uygula** (önerilen düzeltme), **Göster** (3B'de vurgula),
  **Muaf tut** (en az 3 karakterlik gerekçe zorunlu; proje dosyasına, JSON rapora ve teknik resme yazılır), **Muafiyeti kaldır**;
  geçen kontroller "N kontrol geçti" altında toplanır; düzey ve kategori süzgeci
- Aynı kuralın aynı düzeydeki tekrarlanan bulguları tek grup kartında (ör. `PORT-RECESS · 3 bulgu`), her bulgunun düğmeleri ayrı;
  hata grupları açık, uyarı ve bilgi grupları kapalı gelir; açık hata ya da uyarı varken bilgi bölümü kapalıdır.
  Negatif ölçüler tipografik eksiyle (`−0,2 mm`) yazılır
- Otomatik düzeltme satırlarında tetikleyen bulgunun ölçüsü (`neden: 3 mm < 5,5 mm`), döngü bu bilgiyi verdiğinde
- **Eşleşmeyen muafiyetler**: artık bulgusunu örtmeyen muafiyetler gerekçesiyle listelenir ve **Kaldır** ile silinir:
  bulgu kalkmış, metni değişmiş ya da muafiyet verildikten sonra ölçü veya sınır kötüleşmiş olabilir (sayılar bulgu
  kimliğine girmez; muafiyet ölçüyü ve sınırı kaydeder; ölçü kötüleşirse ya da sınır sıkılaşırsa, ör. gereksinim sıcaklığı
  yükseltilirse, bulgu yeniden açılır). Yeni bir sorunu sessizce örtmemesi için başka bulguya aktarılmaz

**Otomatik ve Kilitli parametreler:** otomatik alanları döngü belirler; alana yazılan değer kilitlenir ve döngü dokunmaz
(kilit düğmesiyle yeniden otomatiğe döner). Süreç ya da malzeme değişince kilitli değerler korunur. Alanlar satır içinde
doğrulanır; geçersiz ya da aralık dışı değer uygulanmaz. CNC'de **Freze takım çapı** (0,5–12 mm) kavite köşelerini ve
cepleri bitiren parmak frezenin çapını alır: boşsa kural dosyasının değeri (yer tutucuda), yazılırsa kilitli; geri al / yinele,
proje dosyası ve "Tüm kilitleri kaldır" bu değeri de kapsar. İç köşe radyüsü, port açıklığı köşeleri ve somun cebi köşe
boşaltmasının yanında cep derinliği oranı da (CNC-POCKET-DEPTH: ≤ 4 × Ø önerilir; 10 × Ø'den derin cep ve Ø1 mm ya da
daha küçük frezeyle 9,52 mm'den derin cep işlenemez, hata) bu çapla denetlenir; çok küçük freze derinlik uyarısı ya da hatası
verir, frezeden dar port açıklıkları ayrı freze ister (CNC-CUTOUT-TOOL). Gövde ve kapak ikisi de CNC ise freze önerisi iki
parçanın en derin işlemesini karşılar; iç köşe radyüsü yeni frezeye yetmiyorsa öneri radyüsü de değiştirir.

**Güncellik ve çıktı kapısı:** durum makinesi `idle → designing → building → built | build-error | invalid`
(inceleme ve düzeltme döngüsü `designing` içinde çalışır).
Muaf tutulmamış hata varsa katı model kendiliğinden oluşturulmaz (bilerek "Hatalara rağmen oluştur" seçilebilir);
model tasarımla güncel değilse indirme düğmeleri gerekçesiyle kapalıdır, eski dosya sessizce sunulmaz. Üretime uygun olmayan tasarımda
indirmeden önce açık hatalar listelenip onay istenir. Alttaki durum çubuğu akışı özetler:
`Tasarım ✓ · İnceleme: 2 tur, 1 otomatik düzeltme · Katı model ✓ 1,4 s · Son inceleme ✓`.

**Kullanım kolaylıkları:** 50 adımlı geri al / yinele (`Ctrl+Z`, `Ctrl+Y`, `Ctrl+Shift+Z`; yazı alanında değil),
"Geri al" düğmeli bildirimler, kaydedilmemiş tasarımda dosya değiştirmeden önce onay, açık / koyu / sistem teması,
WCAG 2.2 AA renk ve odak belirteçleri, zorlanmış renk modu, klavyeyle tam kullanım (seçim gruplarında ve menülerde ok tuşları; WAI-ARIA APG radyo grubu ve menü düğmesi desenleri).

## Şu anki durum: V2.21 (teknik resim ISO standartlarına göre: A3 yatay pafta ve ISO 7200 anteti, birinci açı yerleşimi ve hizalı görünüşler, balonlar görünüşün dışında kesişmeyen öncülerle, ISO 3098 yazı boyları, gizli çizgisiz görünüşler, 18 durumda çakışma denetimi, pencerede yakınlaştırma; tolerans notları standardın baskısını anar + IP'de kapaktan geçen ışık borusu contalı olmalı: contasız boru hata, sınıfı yetmeyen contalı boru uyarı; paftada geometrik IP denetimi ile fiziksel IP testi ayrı yazılır + teknik resimde uzun hücreler sarılır, sığmayan tablo ve notlar devam paftasında sürer + dil–ağız tolerans zinciri: gövde ve kapak toleransı ile çalışma aralığının iki ucundaki ısıl fark birlikte, en az / anma / en çok boşluk + kurulum sınırları: en çok dış ölçü (kulaklar dahil) ve mevcut montaj delikleri kilitlenir; döngü kilidi aşan düzeltmeyi uygulamaz, hangi ölçünün ne kadar aşılacağını ve hangi katkının büyüdüğünü yazar + antensiz kartta RF çıkışı denetlenir: metal gövdede kartın RF konnektörü (u.FL, SMA ya da elle seçilen kart tarafı) panel konnektörüne bağlanmadıkça, duvar ya da kapaktaki açıklıktan ya da IP'de rakordan çıkmadıkça RF hatası kalır; u.FL açıklıktan dışarı verilmiş sayılmaz, SMA kılıflı diyot RF konnektörü sayılmaz + RF kart tarafı elle seçilir: adından tanınmayan çıkış, ör. "J5" adlı u.FL, Gelişmiş'teki panel satırından seçilir ve soket türü onaylanır; bulgu "elle seçildi" der, seçim projeye ve geri alma geçmişine yazılır + metal gövdede RF bağlantısı doğrulanır: panel SMA kartın uyumlu RF çıkışına (u.FL, SMA) bağlanmadıkça RF hatası kalır ve kablo listeye girmez + Temel'de kapak malzemesi ve bağlantılar: kapak gövdeyle aynı ya da farklı malzemeden 2. adımda, yan duvar, kapak ve taban açıklıklarının aç/kapa seçimi 3. adımda + takma yönü ve kapak açıklığı: her konnektörün ve düğmenin takma yönü addan, aile tablosundan ve geometriden bulunur; üstten takılana kapakta, alttan takılana tabanda açıklık, yan açıklık yalnız yandan takılana; FFC'ye şerit yarığı + CSS adresi sürümlü: yayından sonra yeni sayfa önbellekteki eski CSS'le açılmaz + yeni logo: patlatılmış muhafaza; insert'li gövde, USB-C soketli kart, kapak ve vidalar; üst çubukta ve sekmede + eksen üçlüsü gölgeli oklarla: silindir gövde, koni uç, ortada küre, küpün ışığıyla + yön küpü: pahlı ve gölgeli SVG küp, 26 yönün hepsi görünür, bir yüze hizalıyken komşu yüze oklar, klavyeyle Görünümler menüsü; eksen üçlüsü sol alt köşede + örnek kartların gerçekçi çizimi: dokuz örnek kartta konnektörler ağzı ve diliyle, pinler tek tek, renk malzemeye göre; analiz aynı + kartın dengeli tutulması: kart en az üç noktadan, bir doğru üzerinde olmadan ve karta yayılarak tutulur; standoff bir bileşene çarparsa sığan hazır aralayıcı önerilir + kart yönü: X ya da Y eksenine dik gelen kart, ör. SolidWorks montajı, yatay konuma döndürülür; STEP çıktısı kartın asıl konumunda; plaka kalınlığı: kart gövdesine modellenmiş lehim kalınlığa girmez, yükseklik ve engel sayılır + çentik dolgu dili: IP'siz kutuda üstten açık port çentiğini kapaktan inen dil doldurur, kutuda boşluk kalmaz + IP portlarının kullanımı: kart kutunun içinde kalır, duvara yalnız kullanılan bağlantılar açılır; fişin kutuda kalan bölgesi, kapak sıkıştırmasının hesabı ve kenar vidaları, sızdırmaz kutuda ısı, 9 kartlık korpusla doğrulama + kaydırarak takma yolu: duvarı geçen konnektörlü kart karşı duvara kaydırılmış indirilip pencereye itilir, yol hesaplanır, gerekirse Kaydırma payı aç + IP portları: port başına sızdırmazlık yolu, O-ring'li vidalı port kapağı, otomatik IP67 panel parçası ve kablo rakoru, karşı fiş zarfına göre açıklık + IP contasında standart metrik O-ring: ölçü ve malzeme seçimi + üç adımlı arayüz, Temel ve Gelişmiş görünüm, kontrol listesi ve tek tıkla STL ZIP'i + kaynaklı DFM incelemesi ve düzeltme döngüsü + anında tasarım: uyarısız kararları kendisi seçer, kulak sayısı ve montaj vidası dahil + katmanlı patlatma ve malzemeye göre 3B görünüm + geçmeli kapak: kanca kolu, duvar penceresi, takma ve sökme kuvveti + port düzeltme: ek pay, fiş gövdesi, elle açıklık + Toolbox: 18 vida tipi, Phillips / Pozidriv, eski DIN karşılıkları + malzeme kütüphanesi + proje dosyası + kutunun sabitlenmesi + kapak malzemesi + kart kenarı tutucu + DIN ray klipsi)

**Analiz**
- STEP (.step / .stp) yükleme: dosya seçme ya da sürükle-bırak
- OpenCascade (WebAssembly) ile okuma, three.js ile 3B önizleme
- PCB tespiti (ince ve geniş plaka + isim ipucu), kart ölçüsü ve kalınlığı
- Kart yönü (V2.13): kart X ya da Y eksenine dikse (ör. SolidWorks'te Y ekseni yukarı) montaj, kart yatay ve yüksek
  bileşenler yukarıda olacak biçimde ±90° döndürülür ve bir notla bildirilir. Ölçüler, kutu ve STL bu konumda; STEP çıktısı
  ters dönüşle kartın asıl konumuna döner, kullanıcının montajında kartla aynı yere oturur
- Plaka kalınlığı (V2.13): kalınlık, kartın üst ve alt yüzü plakanın en büyük iki karşılıklı düz yüzünden ölçülür. Kart
  gövdesine modellenmiş lehim ve pad (plakadan 0,2 mm ve daha çok taşan) kalınlığa girmez; yükseklik olarak ve tasarımda
  engel olarak sayılır (standoff, kenar desteği, kapak baskısı, vida başı). Düz yüz bulunamazsa sınır kutusu kullanılır
- Üst yüzeyden en yüksek bileşen, alt yüzeyden taşan bileşen/pin
- Bileşen zarfı (taşan konnektörler dahil), kenara yakın/taşan bileşenler
- Tek parçaya düzleştirilmiş montajlarda (ör. SolidWorks "parça olarak kaydet") bileşenleri gövde adlarından gruplama
- Analiz raporunu JSON olarak indirme

**Muhafaza**
- Üretim yöntemi (3D baskı, CNC, enjeksiyon) ve malzeme seçimi
- Kural dosyalarından gelen et kalınlığı, boşluk, köşe radyüsü; kullanıcı değiştirebilir
- Alt gövde + kapak (kenar başına konumlandırma dili; yüksek bileşen varsa kısaltılır/kaldırılır, duvara ulaşmayan
  konnektörün önünde fiş yolunu kapatmasın diye bölünür ya da fiş yolunun üstünde biter)
- Geçmeli kapak (V2.3): kapak bağlantısında "Geçme kancası" seçilirse kapaktan inen konsol kanca kolları gövde
  duvarındaki pencerelere oturur. Kol FDM ve enjeksiyonda incelen, CNC'de sabit kesitlidir; kanca tipi sökülebilir
  (45°) ya da kalıcı (90°), sayısı otomatik, 2 ya da 4 seçilir. Kol boyu, takarken kökteki uzamanın malzemenin
  izin verilen değerini (Bayer ATI 1119 ve veri sayfaları; sık sökmede × 0,6, FDM'de Z yönü × 0,5) ve l/h ≥ 5'i
  aşmayacağı en kısa boydur. Kol kartın ve bileşenlerin üstünde biter, kapak dili kol yanlarında kesilir; yer
  yetmezse üst boşluk düzeltmesi önerilir. Enjeksiyonda kol çıkma açılıdır, pencereler yan maça ister
  (LID-SNAP-PROCESS); contalı kapakta ve metal kapakta hata verir. Pencereler teknik resim notunda ölçülüdür
- Geçme kancası takma ve sökme kuvveti (V2.4): kol eğme kuvveti P = b·h²·E·ε/(6·l) (E kapak malzemesinin veri
  sayfasındaki çekme modülü), takma kuvveti W = P·(μ + tan α)/(1 − μ·tan α) (giriş 30°), sökme kuvveti aynı formülle
  45° tutma yüzünde; 90° kalıcı kanca kendiliğinden kilitlenir (Bayer). Sürtünme katsayısı malzeme çiftine göre Bayer
  Tablo 3'ten alınır. Kuvvet kanca seçeneklerinde, inceleme bulgusunda (LID-SNAP-FORCE) ve teknik resim notunda üst
  tahmin olarak yazılır. Kural dosyalarına `tensile_modulus_mpa` ve `tensile_modulus_src` eklendi
- DFM kontrolleri: et kalınlığı aralığı, nozzle katı (FDM), takım yarıçapı ve cep derinliği (CNC),
  draft ve çöküntü riski (enjeksiyon), metal muhafazada RF uyarısı, duvardan geçen konnektörler
- STEP (gövde + kapak, PCB ile aynı koordinatlarda) ve STL indirme

**Bağlantı**
- PCB gövdesindeki montaj deliklerini tespit (pin delikleri ayıklanır), delik çapından vida boyutu (M2–M4)
- Gövdede standoff: FDM'de ısıyla gömülen insert, CNC'de kılavuz veya insert, enjeksiyonda sac vidası ön deliği
- Kapakta PCB'ye inen vida boruları: aynı vida kapağı ve kartı birlikte sıkıştırır (deliğin üstü doluysa yalnızca PCB vidası)
- Standart vida boyu seçimi; PCB altı yükseklik insert derinliği ve vida boyuna göre otomatik ayarlanır
- Bağlantı elemanları listesi (vida, insert/kılavuz), uyarılarda tek tıkla uygulanan öneriler

**Port açıklıkları ve DFM paneli**
- Duvardan geçen gövdeler üçgen ağın duvar düzlemindeki kesitiyle bulunur: yalnızca duvara taşan kısım
  (ör. modül içindeki RJ45) açıklığı belirler, kart altındaki pinler hesaba katılmaz
- Duvara dayalı konnektörler (USB, jack, terminal…) aday olarak listelenir; diğer kenar bileşenleri kapalı gelir
- Açıklık tipi: pencere veya üstten açık çentik (üstünü kapaktan inen dolgu dili kapatır). Kart yukarıdan indirildiği
  için duvarı geçen konnektörde varsayılan çentik (V2.7.2; kapalı pencerede konnektör pencerenin üstündeki duvara
  çarpar, IP'de pencere kalır). Üstte ince duvar kalırsa otomatik çentik; enjeksiyonda yan maça gerektirmemesi için
  varsayılan çentik. CNC'de köşe radyüsü takım yarıçapına göre
- Çentik dolgu dili (V2.12, LID-NOTCH-TAB): çentiğin açıklık üstünde kalan kısmını kapaktan inen bir dil doldurur;
  kutuda boşluk kalmaz. Genişliği çentik − 2 × kapak boşluğu, kalınlığı duvar kadardır (dış yüzü dış duvarla aynı
  düzlemde, iç yüzü iç duvarın kapak boşluğu + 0,3 mm içinde); açıklığın üst kenarından kapağa iner, aynı duvarda altına giren komşu
  açıklık varsa onun üstünde biter. Kalan boşluk ya da dil genişliği 1 mm'den azsa eklenmez (V). FDM'de düz blok, kapak
  diliyle kaynaşır. CNC'de de düz blok (kapak kalınlığı + dil boyu stoktan işlenir, derinliği CNC-POCKET-DEPTH denetler);
  dil ile dolgu dili arasındaki dikey iç köşe keskin işlenemediği için kapak dili dolgu dilinin iki yanında freze çapı +
  0,2 mm açılır. Enjeksiyonda dil gövde çentiğinin açısını izleyip uca doğru incelir (kapak INJ-DRAFT) ve kapak dili dolgu
  dilinin arkasında kesilir (birleşim kalın kesit olmasın, K1). IP kutuda çentik olmadığından değişmez
- Kontroller: konnektör ön yüzünün duvar içinde kalma payı, köşeye yakınlık, komşu açıklıklar arası duvar,
  FDM köprü uzunluğu, kapalı bırakılmış ama duvardan geçen bileşen, takma yolu (PORT-INSERT: duvarı geçen
  konnektöre kapalı pencere birden çok duvardaysa hata; tek duvardaysa V2.10'dan beri kaydırarak takma yolu
  hesaplanır: açıksa PORT-INSERT-SLIDE bilgisi ve montaj paftasında takma sırası, kapalıysa uyarı ve IP'de
  "Kaydırma payı aç")
- Port düzeltme (V2.2): "Ayarla" ile her yanda ek pay (0–10 mm, kural boşluğuna eklenir), karşı fişin gövdesi
  (en × yükseklik; boş: konnektör kesiti) ve fiş merkezinin kaydırılması (±30 mm). Açıklık konnektör kesiti ile fiş
  gövdesinin birleşimini kapsar, konnektörden küçük olmaz. PORT-RECESS uyarısındaki "Fiş ölçüsü gir" bu alanları açar;
  fiş ölçüsü girilince bulgu bilgiye döner
- Otomatik bulunmayan bileşene elle açıklık: "Açıklık ekle" ile bileşen (duvara uzaklığıyla listelenir) ve duvar
  (varsayılan en yakın) seçilir, açıklık bileşenin o duvara izdüşümüyle açılır; "Kaldır" ile silinir.
  Düzeltmeler geri al / yinele, proje dosyası ve JSON raporuna girer
- Takma yönü ve kapak açıklığı (V2.18): her konnektörün ve düğmenin takma yönü (±X, ±Y, ±Z) addan (KiCad KLC ekleri,
  açılı ifadeler, JST B/S, referans harfleri), aile tablosundan (`web/rules/mating.json`), geometriden (parçaya beş yönden
  bakan derinlik haritası: ağız, delik, pin izi) ve biçimden bulunur; güveni yüksek, orta ya da düşüktür. Yan duvar
  açıklığı yalnız yandan takılana açılır (takma yönü başka bir yönse PORT-MATE-DIR); zayıf kanıtta ya da ad ile geometri
  çelişince PORT-MATE-GUESS yönün satırdan doğrulanmasını ister. Üstten takılan (pin başlığı ve soketi, dik FFC, dik USB)
  ve üstten basılan düğme kapak listesine, alttan takılan taban listesine geçer: varsayılan kapalı; "Kapaktan aç" ile
  plakada açıklık (pencere ya da kenara açık; aralarında ince et kalanlar birleşir), "İçeride fişli" ile fiş kapağın
  altına sığacak kadar fiş bölgesi. Açıklık karşı fişe göre: jumper gövdesi satır × 2,54 mm, IDC, FFC'de şerit yarığı
  (uzun kenarda gövde ile 16 mm şerit eninin küçüğü), tel-kart. Kavrama (PORT-LID-REACH), et (PORT-LID-WEB), basma
  derinliği (PORT-LID-PRESS) ve fiş bölgesi (PORT-LID-ZONE) denetlenir; IP'de kullanım kullanılmıyor, servis ya da açık.
  Teknik resimde kapak ve taban paftasına AÇIKLIK TABLOSU eklenir
- DFM paneli: kategorilere ayrılmış kontroller (genel, süreç, port, kapak, bağlantı, kutunun sabitlenmesi, panel, IP, RF,
  katı model), seviye sayaçları,
  üzerine gelince ilgili bileşenin 3B'de vurgulanması

**IP sızdırmazlık ve teknik resim**
- IP65 / IP66 / IP67: duvar üstünde kordon conta kanalı (derinlik = çap × (1 − sıkıştırma), genişlik doluluk
  sınırına göre); et kalınlığı kanal + iki yan et payına göre otomatik (FDM'de nozul katına yuvarlanır)
- IP'de port açıklıkları pencere olur ve üstünde kanal için duvar payı bırakılır (gerekirse üst boşluk artırılır)
- IP portlarının kullanımı (V2.11): kart kutunun içinde kalır, duvara yalnız kullanılan bağlantılar açılır. Her portun
  bir kullanımı vardır ve sızdırmazlık yolu ondan türetilir: kullanılmıyor (açıklık yok), servis (kapak açılarak),
  kalıcı kablo (rakor), sahada tak-çıkar (IP67 panel parçası), dışarıdan servis (O-ring'li vidalı port kapağı), açık
  (yalnız kullanıcı seçerse; hata). Varsayılan en az penetrasyondur: RF koaksiyel sahada tak-çıkar, kablo ucu (klemens,
  JST, Molex, XT) ve kartın güç girişi kalıcı kablo, diğer konnektörler kullanılmıyor. Kullanım Gelişmiş'te port
  listesinden, Temel'de kontrol listesinden port başına seçilir; Anında tasarım kullanıcının seçtiğini değiştirmez
  - Port adla tanınır: adında arayüz türü (USB, RJ45, HDMI, jak, SD, buton, klemens…) olan ve iç ara bağlantı sınıfında
    olmayan parça (pin başlığı, köprü, IDC, FFC/FPC, kart-kart, SO-DIMM duvardan erişilmez)
  - Fiş bölgesi: servis, kalıcı kablo ve sahada tak-çıkarda fiş ve kablosu kutunun içinde kalır; konnektörün önünde fiş
    boyu (+ rakorun ya da panel parçasının iç boyu) kadar yer bırakılır, kavite o kenarda uzar. Fiş zarfları ve boyları
    aile tablosundan (`web/rules/plugs.json`; USB-C zarfı ve microSD kart ölçüsü kaynaklı, diğerleri varsayım); fiş, boyu − 10 mm'den derine yetişmez
  - Kalıcı kablonun rakoru kablo çapından seçilir (M12–M25); kalabalık kenarda rakorlar dağıtılır
  - Kapak sıkıştırması: iki vida arasındaki en büyük aralık sabit tablo yerine kapak kenarının sehiminden hesaplanır
    (Lindley O-ring tepkisi, Gent sertlik–modül bağıntısı; FDM PETG kapakta IP65 için ≈ 37 mm). Köşe vidalı kapakta
    aralık aşılırsa kenar boss'ları ve vidaları otomatik eklenir; port kapağında ara vida ya da kalın plaka
  - Isı: sızdırmaz kutuda iç sıcaklık artışı ΔT ≈ 0,21·Q/A + 0,6 °C; ısı yükü girilirse malzemenin sürekli kullanım
    sıcaklığıyla karşılaştırılır (IP-THERMAL)
  - Örnek kartın varsayılan çıktısı değişti (FDM PETG IP65, Anında tasarımdan sonra; ikisinde de 0 hata, 0 uyarı):
    USB-C artık kullanılmıyor (V2.10'da O-ring'li vidalı kapaklı açıklık); klemens güç girişidir ve M12 rakorla kalıcı
    kablodur, önünde 37 mm fiş bölgesi kalır (genel fiş boyu 30 mm, varsayım + rakorun iç boyu 7 mm); kapakta 4 köşe
    vidasına 8 kenar vidası eklenir. Kutu 76,3 × 66,1 × 30,7 mm'den 91,8 × 102 × 29,9 mm'ye büyür, O-ring 80 × 1,5'ten
    112 × 1,5 EPDM 70'e geçer
- IP portları (V2.9): her portun bir sızdırmazlık yolu vardır; V2.9–V2.10'da varsayılanı bileşen adından geliyordu,
  V2.11'den beri portun kullanımından türetilir (yukarıda). Anında tasarım yolu değiştirmez
  - Panel parçası (SMA): kart konnektörüne açıklık açılmaz, konnektör kutunun içine alınır; duvara IP67 SMA kablo
    takımı (panel ucu O-ring'li) otomatik eklenir, içteki kablo boyu mesafeden seçilir. Kütüphanede olmayan panel
    parçası (BNC, M12) için port ayarına panel deliği verisi girilir
  - Kablo rakoru (klemens, JST, Molex, XT): açıklık yok, duvara M12 rakor (XT'de M16) otomatik eklenir
  - Vidalı kapak (USB, Ethernet, HDMI, DC jak…): ön yüzü 1,5 mm'den derin konnektörün açıklığı karşı fiş gövdesine
    göre açılır (`web/rules/plugs.json`; USB-C 12,35 × 6,5 mm, USB-IF); fiş, boyu − 10 mm'den derine yetişmez
    (varsayım; V2.10'a kadar sabit 5 mm).
    Açıklığı duvarın dış yüzüne oturan düz kapak kapatır: iç yüzünde O-ring kanalı (O-ring kanal iç duvarından
    seçilir), halkanın içinden iki vida ve sızdırmazlık pulu; FDM'de geniş açıklığın üstü pahlanır
  - Açık: yalnızca kullanıcı seçerse; IP'de hata verir
  - Kapak 3B'de, Patlat'ta, STEP'te ayrı gövde, montaj STEP'inde, STL ZIP'inde, "Port kapakları" paftasında ve
    malzeme listesinde görünür. Örnek kart FDM PETG IP65'te Anında tasarımdan sonra V2.9'da 0 hata, 1 uyarı (USB-C iç
    duvarı 0,06 mm geçiyordu), V2.10'da kaydırarak takma yoluyla 0 uyarı; V2.11'de USB-C kullanılmıyor, kapak yok
- Kontroller: kapak sıkıştırma aralığı, vida başı sızdırmazlık pulu, port sızdırmazlık yolları ve port kapakları,
  FDM'de katmanlar arası sızma; malzeme listesine O-ring ve pullar eklenir
- O-ring (V2.8): kanal iç duvar çevresinden standart metrik ölçü (iç çap × kesit) seçilir; halka iç duvara oturur,
  ISO 3601-1 iç çap toleransıyla gevşemez ve en çok %5 gerilir. Malzeme ortamdan ve en yüksek çalışma sıcaklığından
  (NBR 70, EPDM 70, VMQ 70; contalı kutuda varsayılan EPDM 70). Örnek kart IP65: V2.8'de 75 × 1,5 EPDM 70 (%1,4 gerili); V2.9'da SMA ve klemens kutunun içine
  alındığından kavite büyür ve 80 × 1,5 EPDM 70 seçilir (%1,1 gerili); V2.11'de kenar boss'ları ve klemensin fiş
  bölgesiyle kavite 83,8 × 94 mm olur, 112 × 1,5 EPDM 70 seçilir (%1,4 gerili).
  Malzeme listesinde, gövde paftası notunda, montaj STEP'inde (kanalda ayrı katı), montaj paftasında (patlatılmış
  görünüşte gövdeyle kapak arasında, parça listesinde ayrı satır) ve 3B'de görünür; uygun ölçü yoksa kordon kalır, uyarı verilir
- Teknik resim (V2.21'den beri ISO'ya göre, `docs/TASARIM-ALGORITMASI.md` §6.11): A3 yatay paftalar (ISO 5457 çerçevesi,
  ortalama işaretleri, ızgara, ölçek çubuğu), ISO 7200 anteti ve birinci açı simgesi; gövde ve kapakta birinci açı
  yerleşimi (ISO 5456-2, ISO 128-3), aynı X ve Z'de hizalı görünüşler, gizli çizgi yok, sığmayınca ok yöntemi; ÖN ve
  ÜST her zaman, öteki yükseltiler yalnız o yüzde port ya da delik varsa; toplam ölçüler ve koordinat başlangıcı
  (ISO 129-1), delik ve açıklık tabloları; balonlar görünüşün dışındaki bantlarda, toplam öncü uzunluğunu en aza
  indiren kesişmesiz eşlemeyle (ISO 6433; Bekos 2007), hepsi aynı çapta; ISO 3098 yazı boyları; ölçek ISO 5455
  dizisinden; çakışma denetimi (`drawing-audit.js`) 9 kart × 2 yapılandırmada her paftada sıfır; tolerans notları
  standardın baskısını anar (ISO 2768-1:1989, ISO 20457:2018); pencerede yakınlaştırma (−, Sığdır, +, Ctrl + tekerlek).
  Süreç tolerans notları, bağlantı elemanları, montaj paftası (patlatılmış izometrik);
  IP'de port kapağı varsa "Port kapakları" paftası (dış yüz görünüşü, vidalardan geçen kesit, kanal ve O-ring
  detayı, kapak başına not; V2.9); tarayıcıda önizleme ve Türkçe fontlu PDF (jsPDF + svg2pdf.js + DejaVu Sans);
  yazı genişliği yazı tipinin ölçüleriyle hesaplanır, uzun hücreler sütunda sarılır, sığmayan tablo ve notlar
  "(devam)" paftasında eksiksiz sürer, pafta numarası sıra / toplam (V2.20)

**Toolbox · vidalar (V1.1–V1.2, V2.1)**
- SolidWorks Toolbox benzeri standart bağlantı elemanı kütüphanesi: ISO › Cıvata ve vidalar, 18 tip
  (parantezde eski DIN karşılığı):

  | Grup | Tipler |
  |---|---|
  | Yıldız (Phillips / Pozidriv) | ISO 7045 bombe baş (DIN 7985), ISO 7046-1 havşa baş (DIN 965), ISO 7047 bombeli havşa baş (DIN 966), ISO 7048 silindir baş (M2,5–M6), DIN 7985 yuvarlak silindir baş (geri çekilmiş, yerine ISO 7045), ISO 10644 bombe baş kombi vida, kaybolmaz düz pullu (M2,5–M6; DIN 6900-1) |
  | Düz (tornavida) | ISO 1207 silindir baş (DIN 84), ISO 1580 bombe baş (DIN 85), ISO 2009 havşa baş (DIN 963) |
  | İmbus | ISO 4762 silindir baş (DIN 912), ISO 7380-1 mercimek baş, ISO 10642 havşa baş (DIN 7991) |
  | Torx | ISO 14580 silindir baş, ISO 14583 bombe baş, ISO 14581 havşa baş |
  | Sac vidası (ST) | ISO 7049 bombe baş (DIN 7981), ISO 7050 havşa baş (DIN 7982), ISO 7051 bombeli havşa baş (DIN 7983) |

- Vida tipi, boyut (M2–M6, sac vidasında ST2.2–ST4.2) ve boy seçimi; ölçülü önizleme çizimi (dk, k, L, diş,
  tahrik izi) ve "ISO 7049 - ST2.9 × 13 - C - H" gibi tanım
- Yıldız izi seçimi (V2.1): Phillips (H) ya da Pozidriv (Z); uç no. iki izde aynıdır (PH1 / PZ1), iz çapı m tablodan.
  Seçim tanıma ("ISO 7045 - M3 × 12 - Z"), malzeme listesine, teknik resme, montaja, 3B izine (Pozidriv çentikleri)
  ve proje dosyasına yazılır; alanı olmayan eski projeler H ile açılır, izi desteklemeyen tipe geçilince tipin varsayılanı alınır.
  Katı model güncelken geometriyi değiştirmeyen seçimler (iz, aynı delikli vida tipi, malzeme) yeniden oluşturma olmadan
  3B görünüme, teknik resme ve montaj STEP'ine yansır
- Bombeli havşa (ISO 7047, ISO 7051): havşa kısmı ISO 7046-1 / ISO 7050 ile aynıdır, kapağa aynı havşa açılır; bombe f
  (0,5–1,4 mm) yüzeyden çıkar, boy bombeyi kapsamaz (ISO 7047:1994 Şekil 1). Bombe 3B'de, ölçü çiziminde (f), montaj STEP'inde,
  teknik resim notunda, aralayıcı altındaki vida başında (ayak yüksekliği; düz havşa karşılığı önerilir) ve FAS-CSK bilgi notunda
  hesaba katılır
- Kombi vida (ISO 10644, S3 = ISO 7045 başı, ISO 10673 tip N pul): pul vidaya takılıdır; oturma yüzeyi (tork),
  sıkıştırılan boy, panel engeli, taban izi, 3B modeli ve ölçü çizimi pulla hesaplanır; ayrıca seçilen baş altı pulu yok sayılır
  (FAS-WASHER bilgisi); malzeme listesinde tek kalemdir ("ISO 10644 - M3 × 10 - H - S3 - N - 200 HV", ISO 10644:2009 madde 7).
  ISO 10644 yalnızca çelik vidaları kapsadığı için malzeme 4.8 galvaniz, pul 200 HV'dir. M2 kombi vida boyları kaynaklarda
  bulunamadığı için tanımlanmadı
- Eski DIN karşılıkları (V2.1): Toolbox araması DIN numarasını da bulur ("965", "DIN 965", "7981"); ayrıntı panelinde
  "Eşdeğer: DIN 965" ve M2–M6 ölçü farkı yazılır (pullar ve somunlar dahil: DIN 125-1 A, DIN 433-1, DIN 9021, DIN 934,
  DIN 439-2, DIN 985); ölçü eşdeğerliği doğrulanmayan karşılık "Eski DIN" diye gösterilir (DIN 6900-1), katalogda DIN
  ölçüsüyle tutulan satırlar ölçünün yanında "(DIN 7985 ölçüsü)" gibi işaretlidir. Arama yıldız izi adını ("Pozidriv", "PZ",
  "Phillips") ve kombi vidanın pul standardını ("10673") da bulur
- Sac vidası seçilince gövdede insert/kılavuz yerine ön delik açılır (diş vidayla açılır, ≥ 2·d tutunma, boss ≥ 2,5 × ön delik);
  enjeksiyonda metrik vida seçiliyse sac vidası, metal gövdede sac vidası seçiliyse metrik vida önerilir
- Her boy için bu karttaki durum canlı hesaplanır: uygun / kısa / standoff uyarlanır. Uzun vida seçilirse
  PCB altı yükseklik kendiliğinden artar; PCB deliğinden geçmeyen boyutlar kapalıdır
- Havşa başlıda kapağa 90° havşa açılır (baş kapakla aynı hizada); 3B önizlemede başlar tipine göre çizilir
- Malzeme listesi, teknik resim delik tablosu ve DFM uyarıları seçilen vidaya göre güncellenir
- Kısayol `T`; Bağlantı kartında seçili vida görünür

**Dişli burçlar (V1.3)** — Toolbox › DIN · üretici › Dişli burçlar
- Isıyla gömülen pirinç insert (ruthex RX serisi, M2–M4; standart ve kısa boy): delik çapı, dış çap ve en az et veri
  sayfasından; boss çapı d1 + 2·et'e göre büyür
- Helicoil tel dişli burç (HELICOIL Plus Free Running, DIN 8140, M2–M4; 1d…3d): STI matkap çapı, yuva dişi, girişte 90° havşa
  (katı modelde de açılır); kör delik derinliği burç boyu + kılavuz payı; vida burcun tamamını kavrar
- Gövde tarafı: Otomatik (kural dosyası) / ısıyla gömülen insert / Helicoil / doğrudan kılavuz; Bağlantı kartında ayrı satır
- Kural dosyalarında `fastening: "helicoil"` ve `helicoil_length_d` (Al 1,5·d, POM/PEEK/ABS 2·d, PTFE 2,5·d);
  CNC'ye PEEK ve Teflon (PTFE) malzemeleri eklendi (varsayılan Helicoil)
- Uyumluluk uyarıları ve tek tık önerileri: metale ısıyla insert olmaz, PTFE'de insert/doğrudan diş tutmaz,
  baskıda doğrudan diş aşınır, enjeksiyonda Helicoil sonradan işleme ister; sac vidası seçiliyse burç kullanılmaz
- 3B önizlemede pirinç insert ve Helicoil standoff içinde; malzeme listesi ve teknik resim notları burca göre

**Pullar, malzeme ve sıkma torku (V1.4)**
- Pullar (Toolbox › ISO › Pullar): ISO 7089 normal, ISO 7092 küçük, ISO 7093-1 geniş seri; DIN 6798 A tırtıllı ve
  DIN 127 B yaylı (geri çekilmiş standartlar, uyarıyla). Pul kalınlığı vida boyu hesabına girer; havşa başta pul yok;
  PA66 yalıtım pulu seçeneği
- Vida malzemesi/kaplaması tipe göre: A2-70, A4-80, 4.8 / 8.8 / 10.9 galvaniz, 12.9 siyah oksit, pirinç, PA66;
  tanım, malzeme listesi ve 3B renk buna göre
- Sıkma torku önerisi (VDI 2230 yaklaşımı): vida dayanımı, kapakta/PCB'de baş-pul yüzey basıncı ve gövdede diş /
  insert / Helicoil sıyırma sınırlarının en küçüğü; sınırlayan etken ve ön yük gösterilir, geniş pul önerisi tek tıkla
- Kontroller: alüminyumda paslanmaz/pirinç vida (galvanik), metal gövdede şase bağlantısı, anten/GNSS yakınında
  manyetik vida, PA66 vidanın sınırları, yalnızca PCB vidasının baş/pulunun bileşene çarpması
- Kural dosyalarına `tensile_strength_mpa` ve `bearing_pressure_mpa`; malzeme verisi `rules/toolbox/fastener-materials.json`

**Somunlar ve hazır aralayıcılar (V1.5)**
- Somunlar (Toolbox › ISO › Somunlar): ISO 4032, ISO 4035 ince, ISO 10511 naylon kilitli, DIN 562 kare (fasten.it tabloları)
- Gövde tarafında "somun cebi": altıgen somun tabandan cebe (cep derinliği seçilen vida boyuna göre, uç somundan 1,5·P taşar,
  tabandan çıkmaz), kare somun standoff yanındaki yuvaya (kavite tarafına açık); boss köşeden köşeye ölçüye göre büyür;
  tork sınırı somunun gövdeye baskısı
- Hazır altıgen aralayıcı (Toolbox › DIN · üretici › Aralayıcılar): dişi-dişi (alttan vida, havşa başta tabana havşa) ve
  erkek-dişi (tabandan geçen erkek diş + ISO 4032 somun); M2.5 ve M3 (dişi-dişide M2 de, V2.14), pirinç Ni / çelik galvaniz / PA66; gövdede boss yok,
  aralayıcı boyu = PCB altı yükseklik (standart seri, uymazsa bir sonraki standart boy önerilir)
- 3B'de altıgen/kare/naylon kilitli somun, aralayıcı, alt vida ve alt somun; malzeme listesi ve teknik resim notları

**Köşe kapak vidaları ve gömme baş (V1.6)**
- Kapak bağlantısı: PCB vidalarıyla ortak (sandviç) / **köşe vidaları** / vidasız. Köşe modunda kapak 4 köşedeki,
  duvarlara yaslı boss'lara bağlanır (insert / Helicoil / kılavuz / sac vidası gövde tarafı seçimine göre); PCB vidaları
  yalnızca kartı tutar. Boss'lar PCB köşesine çarpmasın diye kavite bir eksende uzatılır: otomatik seçimde konnektör
  olmayan kenarlar tercih edilir, X/Y elle seçilebilir; kapak dilleri boss'lardan önce biter
- Köşe vidası için ayrı Toolbox seçimi (Vida grubu: PCB / köşe kapak); boy, kapak kalınlığına ve burç boyuna göre
- Gömme baş (oyuk): silindir/bombe başlar için kapakta Ø ≈ dk + 1 (M3 imbus 6,5; M4 8) oyuk; kapak inceyse altına
  boss'a oturan yastık eklenir, sandviç vidasında boru çapı büyür. Havşa başlı köşe vidasında da gerekirse yastık
- Tornavida/anahtar erişimi: yalnızca PCB vidasının başının üstünde bileşen varsa uyarı
- IP'de kapak sıkıştırma aralığı yetmezse köşe vidaları önerisi; teknik resimde C# köşe delikleri

**Panel elemanları (V1.7)** — Toolbox › Panel elemanları ve Tasarım › Panel elemanları kartı
- SMA / RP-SMA dişi panel konnektörü (arkadan somunlu, u.FL pigtail): Ø6,5 D-delik (6,1 düzlük üstte, dönmeyi önler),
  5/16" somun; kablonun karttaki ucu (u.FL / MHF I, SMA ya da RP-SMA soketi) adından bulunur ya da satırdaki "Kart tarafı"
  seçimiyle elle seçilir, ad soket türünü vermiyorsa kullanıcı onaylar (V2.19.2); otomatik yerleşimde bağlı çıkışa
  (bağlantı yoksa RF bileşenine) en yakın duvar seçilir, pigtail boyu (50/100/150… mm) önerilir
- Kablo rakoru M12/M16/M20/M25 ×1,5 (kablo sıkma aralığı Lapp SKINTOP ST-M), kontra somun için anahtar payı;
  basınç dengeleme elemanı M12×1,5 (IP65–IP67 kutularda önerilir, IP68 iddiasıyla birlikte kullanılmaz; membran yönü uyarısı)
- Işık borusu Ø3/Ø5: kartta adında "LED" geçen her bileşenin üstüne kapakta delik, boru boyu hesaplanır;
  kart kenarındaki LED'de (boru duvar üstüne biniyorsa) delik açılmaz, uyarılır
- IP'de kapaktan geçen ışık borusu (V2.20, IP-PANEL-PASS): standart boru preste oturur ve contasızdır; IP kutuda hata,
  öneri "Contalı ışık borusu seç". Contalı boru (Bivar PLTR2 türü: somun ve conta, standart boylar) üreticinin delik
  ölçüsüyle açılır; sınıfı istenen düzeyi karşılamıyorsa uyarı (IEC 60529: IPX7/IPX8 su jetini kapsamaz). Montaj
  paftasında IP geometrik denetim sonucu ile "Fiziksel IP testi yapılmadı" notu ayrı ve bir kez yazılır
- Lastik ayak (taban köşeleri): tabandan çıkan vida başı/somundan yüksek olmalı; yoksa ayak önerisi
- Özel delik: veri sayfasından delik Ø, düzlük, somun SW, en kalın panel, iç boy (N, BNC, TNC, M8/M12 sensör, buton…)
- Yerleşim: yüz ve konum boş bırakılırsa çakışmayan en uygun yere konur (bileşenler, PCB, kapak dili, standoff,
  köşe boss'u, port açıklıkları, diğer panel elemanları, conta kanalı, taban/köşe mesafesi); duvara sığmayan rakor
  kapağa alınır ve duvar için gereken üst boşluk önerilir. Elle konumda çakışma varsa "otomatik konuma al" önerisi
- Et kalınlığı parçanın en kalın panel sınırını aşarsa yerel lamba (FDM/enjeksiyon: içten, CNC: dıştan) açılır
- Katı modelde D/yuvarlak delikler ve lambalar; 3B'de SMA, rakor, basınç elemanı, ışık borusu, ayak modelleri;
  malzeme listesi ve teknik resimde "PANEL DELİKLERİ" tablosu (E#) ile kapakta E#/L# satırları
- Değerler tipik başlangıç değerleridir (SMA kesimi Würth/Amphenol yaygın değerleri; rakor anahtar ağzı ve en kalın
  panel yaklaşık): seçilen parçanın veri sayfasıyla doğrulanmalıdır

**Çıktılar ve şirket listesi (V1.8)**
- M5 ve M6: 11 metrik vida tipi, pullar, somunlar (fasten.it DIN EN ISO tabloları; havşa başlarda teorik dk ISO 2009
  tablosundan), ruthex RX-M5x9,5 / RX-M5Sx5,8 / RX-M6x12,7 insert, Helicoil M5/M6 (Böllhoff kataloğu),
  geçiş deliği ISO 273 orta (5,5 / 6,6). Boy serileri yaygın katalog boylarıdır
- Montaj STEP'i: gövde + kapak + vidalar, pullar, insert/Helicoil, somun, aralayıcı, panel elemanları ve IP'de O-ring
  (basitleştirilmiş katı, her biri adlı ayrı gövde); istek üzerine ayrı üretilir, normal STEP'i yavaşlatmaz
- Teknik resimde 3. pafta "Montaj": patlatılmış izometrik görünüş, poz balonları ve parça listesi
- BOM (CSV): Excel için `;` ayraçlı, ondalık virgüllü, UTF-8; poz numaraları montaj paftasıyla aynı
  (1 gövde, 2 kapak, sonra elemanlar); stok kodu ve "tercihli" sütunları
- Tercihli parça listesi: şirket stok listesi CSV olarak yüklenir (Standart; Boyut; Boy; Malzeme; Stok kodu; Açıklama,
  boş alan "hepsi"); Toolbox'ta tercihli tip/boyut/boy ★ ile işaretlenir, Çıktılar'da listede olmayan kalemler gösterilir;
  "Şablon indir" bu tasarımın parçalarıyla doldurulmuş boş şablon verir. Liste yalnızca tarayıcıda (localStorage) saklanır
- Toolbox'ta arama: kod (7045), eski DIN numarası (965, DIN 7981; V2.1), ad (imbus, rakor, cıvata) ya da boyut (M5); Türkçe karakter duyarsız, Enter ilk sonucu açar

**Malzeme kütüphanesi ve geçmeler (V1.9)**
- FDM (8): PLA, PETG, ABS, ASA, PC, naylon (PA11/PA12), PA-CF, PETG-CF — yoğunluk, HDT, çekme (katmanlar arası),
  su emme üretici veri sayfalarından (Bambu Lab, Prusament, Polymaker); insert havya sıcaklığı (CNC Kitchen: baskı +10–20 °C)
- CNC (15): POM-C, POM-H (Delrin), PA6, PA66, PET (Ertalyte), PEEK, PEI (Ultem), PTFE, UHMW-PE, PP, PC, PMMA, PVC, ABS,
  6061 alüminyum — Ensinger / Mitsubishi Chemical AM / Röchling / Perspex veri sayfaları (iki kaynak farklıysa muhafazakâr olan);
  ısıl genleşme, suda doygunluk, sürekli kullanım sıcaklığı, %2 basma gerilmesinden vida başı altı izin verilen basınç
- Her malzemenin tolerans bloğu: genel ±, 100 mm başına ek ± (çekme, ısıl genleşme, nem), FDM delik telafisi,
  sıkı / normal / bol çapsal geçme boşlukları, kapak dili ek payı (FDM: Bambu/CCI-UAL, Sovol, Hubs rehberleri;
  CNC: Protolabs ISO 2768-m, Boedeker %0,1–0,2 kuralı, Xometry PTFE/UHMW ±0,25, Ensinger nem etkisi)
- Tasarım › "Toleranslar ve geçmeler": kapak geçmesi (sıkı/normal/bol), vida geçiş deliği ISO 273 ince/orta/kaba,
  sonuç ölçüleri; değerler kendi yazıcı/atölye ölçümüyle düzeltilebilir (tarayıcıda malzemeye özel saklanır)
- Geçmenin uygulandığı yerler: kapak dili boşluğu (iki yüzey sapması + boy payı), geçiş/kılavuz/ön delikler (FDM telafisi),
  somun cebi, gömme baş oyuğu, ışık borusu (sıkı), panel kesimleri; vidasız kapakta sıkı geçme önerisi; teknik resim notları
- Dil–ağız tolerans zinciri (V2.20, LID-FIT-STACK): her eksende ağız ve dil açıklığının toleransları (genel + 100 mm
  başına pay; aynı malzemede payın dörtte biri (V)) ve çalışma aralığının iki ucundaki ısıl fark (referans 20 °C, ISO 1)
  yığılır; kenar başına en az / anma / en çok ve RSS boşluk. Anma en kötü < 0 hata, RSS < 0 uyarı, en az < 0 bilgi
  (sıkışma riski); "bol geçme" yalnızca her eksende RSS ≥ 0 sağlıyorsa önerilir. En düşük çalışma sıcaklığı Malzeme
  kartında isteğe bağlıdır (varsayılan aralık −20…60 °C, eski ΔT 40 K ile aynı); teknik resim notu zinciri yazar
- Değerler başlangıç değeridir: FDM'de yazıcı, nozul ve dilimleyici ayarına göre değişir; ilk parçada ölçüp düzeltin

**Proje dosyası (V1.10)**
- Üst çubukta **Kaydet** (Ctrl+S) / **Aç** (Ctrl+O); proje `.ikra.json` olarak indirilir, sürükle-bırak ile de açılır
- Kaydedilenler: süreç ve malzeme, parametreler, vida/burç/köşe vidası seçimleri, delik ve port seçimleri, IP seviyesi,
  panel elemanları, geçme sınıfları ve o malzeme için tolerans düzeltmeleri
- Kartın STEP'i isteğe bağlı olarak projeye gömülür (tek dosyada taşınır); gömülmezse proje açılınca aynı STEP istenir.
  Kart kimliği SHA-256 ile kontrol edilir, farklı STEP yüklenirse uyarılır. Açılan proje hatasızsa muhafaza hemen oluşturulur

**Kutunun sabitlenmesi (V1.11)** — Gereksinimler › Kutunun sabitlenmesi
- Montaj kulağı: taban hizasında (kutu yüzeye düz oturur), 2 ya da 4 kulak, M3–M6, yuvarlak ya da uzun (hizalama) delik;
  delik ISO 273 serisi + FDM telafisi, delik merkezi duvardan vida başı/pul + tornavida payı kadar uzakta, kalınlık
  ≥ max(3 mm; 1,5·et; 0,8·d). Otomatik duvar seçimi kulak üstünde port/panel elemanı çakışması olmayan çifti seçer
- Tabandan içten vida: kart takılmadan önce içeriden sıkılır; delikler standoff ve köşe boss'larından uzak konur,
  vida başı PCB altına sığmazsa PCB altı yükseklik kendiliğinden artar; IP'de sızdırmazlık pulu uyarısı
- Kontroller: kulak üstündeki fiş/panel elemanı, ayakla birlikte kullanım, tabandan çıkan vida başı, CNC stok boyu
- Teknik resimde M# delik satırları, delik aralığı notu ve kulaklı taban izi ölçüsü; malzeme listesinde montaj satırı
- Kurulum sınırları (V2.20, Sabitleme kartı, isteğe bağlı): en çok dış L / W (kulaklar, ayak ve DIN klipsi dahil) / H ve
  mevcut montaj deliklerinin koordinatları kilitlenir. REQ-ENVELOPE aşılan her ölçüyü fazlalığı ve katkılarıyla (kart,
  fiş bölgesi, kulaklar, et, boşluklar) bildirir; REQ-MOUNT-HOLES delikleri ASME Y14.5 sabit bağlantı payıyla
  ((H − F)/2, uzun delikte eksen boyunca yarım boy) eşler: ortak kayma uyarı, eşleşmeyen, eksik ya da vidadan küçük delik
  hata. Döngü kilitli ölçüyü büyütecek düzeltmeyi uygulamaz; "Denendi, uygulanmadı" satırı ve DFM paftası hangi
  ölçünün ne kadar aşılacağını ve hangi katkının büyüdüğünü yazar

**DIN ray klipsi (V1.14)** — Gereksinimler › Kutunun sabitlenmesi › DIN ray (TS35)
- EN 60715 TS35×7,5 ray için ayrı parça klips (45 mm ray boyunca): +v tarafında boydan boya sabit kanca, −v tarafında
  plaka düzleminde esneyen iki kilit dili ve rampalı dudak (flanşın 1 mm altına biner, kancalar flanş kenarından 0,2 mm
  boşluklu). Takma: sabit kancayı flanşa geçirip kutuyu bastır; sökme: tornavidayı plaka ucundan dil yarığına sokup çevir
- Ray yönü otomatik (kısa kenar raya paralel, kutu klipsten kısaysa uzun kenar) ya da X / Y
- Kutuya içeriden 2 × M3 (aralık 30 mm, standoff ve boss'lardan uzak konur): FDM'de klipste ısıyla gömülen insert,
  CNC'de kılavuz, kalıpta diş açan vida; delikler ray kanalına inen boss'larda. Vida boyu taban + diş boyuna göre
  standart seriden; vida başı PCB altına sığmazsa PCB altı yükseklik artar
- Kilit dili genişliği malzemenin yaklaşık izin verilen geçme uzamasına göre (ε ≈ 1,5·t·δ/L², 1,6–2,5 mm); aşılırsa
  uyarı, alüminyumda ticari yaylı klips önerisi; düşük HDT'li malzemede pano sıcaklığı uyarısı. İzin değerleri başlangıç
  değeridir (test baskısıyla doğrulanmalı)
- Klips STL'si ayrı indirilir (üst yüzü tablaya, kancalar yukarı, desteksiz), STEP'te ve montaj STEP'inde ayrı gövde;
  3B görünümde ve montaj paftasında patlatılmış olarak altta; kütle ve BOM'da (klips, vidalar, insertler) yer alır
- Kontroller: IP'de sızdırmazlık pulu, ayakla birlikte kullanım, tabandan çıkan vida başı, rayda kapladığı yer (18 mm modül)

**Kapak malzemesi ve örnek kartlar (V1.12)**
- Üretim kartında "Kapak malzemesi: Gövdeyle aynı / Farklı malzeme": kapak ayrı süreç ve malzemeden seçilebilir
  (ör. CNC alüminyum gövde + akrilik kapak, FDM gövde + CNC PMMA kapak). Kapak kalınlığı en az kapak malzemesinin et
  kalınlığı; kapak dili, kapak boruları, kapaktaki geçiş delikleri, havşa/oyuk, ışık borusu ve kapak panel delikleri
  kapak malzemesinin toleransıyla; kapak dili boşluğu iki malzemenin ortalaması + ısıl genleşme farkı payı (ΔT 40 K;
  V2.20'den beri çalışma aralığının iki ucunda, tolerans zinciriyle birlikte);
  vida başı altı basınç sınırı kapak malzemesinden; kütle iki yoğunlukla; teknik resimde kapak paftası, BOM ve proje
  dosyası kapak malzemesiyle. Metal gövde + plastik kapakta RF notu kapağı işaret eder
- Örnek kartlar: Arduino UNO R3, Raspberry Pi 4 B, ESP32-DevKitC, STM32 Nucleo-64 (kart ölçüsü, montaj delikleri ve
  konnektör konumları üretici mekanik çizimlerinden: Arduino A000066 CAD ve veri sayfası, Raspberry Pi 4 mekanik çizimi,
  Espressif DevKitC V4 boyut çizimi ve WROOM-32E veri sayfası, ST UM1724); korpus için V2.11'de Pico W, BeagleBone
  Black, Olimex ESP32-EVB ve Jetson Nano eklendi. Bileşenler V2.15'ten beri türüne göre çizilir (aşağıda).
  Modeller tools/make-sample-step.ps1 ile üretilir, üretici CAD dosyası dağıtılmaz. Resmi çizimde olmayan bileşen
  yükseklikleri ve PCB kalınlıkları yaklaşıktır (üreteçte işaretli). Standoff bir bileşene çarparsa hata, o noktaya
  sığacak en büyük boss çapını (en yakın engelden, V2.14) ve "Bu deliği kullanma" düzeltmesini gösterir; o çapa hazır
  altıgen aralayıcı sığıyorsa ikinci seçenek olarak onu da önerir (V2.14)

**Örnek kartların çizimi (V2.15)**
- Dokuz örnek kartın bileşenleri türüne göre tanınır biçimde: USB-A / B / C, mikro ve mini USB, RJ45 (kilit yuvası, LED
  pencereleri), HDMI ve DisplayPort, SMA, DC ve ses jakı, microSD, FPC ve SO-DIMM ağzı ve diliyle; pin başlıkları ve
  soketler tek tek pinle, kartın altındaki uçlar dahil; DIP, QFN, LQFP, kapaklı SoC, kalkanlı modül ve altın anten
  kıvrımı; klemens (vida ve kablo girişi), röle, elektrolitik kondansatör, kristal, buton, LED, bobin, soğutucu
  kanatçıkları. Renk malzemeye göre (metal, altın, plastik, ferrit); Raspberry Pi 4 kartının köşeleri R3
- Analiz değişmez: her bileşen tek katı gövdedir, sınır kutusu V2.14'teki kutuyla birebir aynıdır; parça adları, sırası
  ve ağ sayısı aynı. Kart kenarındaki ve duvarı geçen konnektörlerin ön kesiti tam kalır, port analizi aynı sonucu verir
- Dosyalar 47–815 KB (sınır 1 MB; aynı nokta, yön, vektör ve düzlem kaydı bir kez yazılır), okuma 0,05–0,75 sn; çıktı
  her koşuda aynı. Küçük SMD parçalar, yazılar ve gerçek kart dış hattı (UNO'nun basamaklı kenarı gibi) kapsam dışı
- Test: `web/test/samples.html` (kart başına 7 sınama: adlar ve sıra, ağ sayısı, ağ kutuları ±0,001 mm, her yüz
  üçgenlenir, kenardaki gövdelerin port kesiti, kart dışı her parçada ayrıntı, boyut)

**Kartın dengeli tutulması (V2.14)** — FAS-HOLE-SPREAD
- Kart en az üç noktadan tutulmalı; kullanılan montaj delikleri ve kenar destekleri tek bir doğru üzerinde olmamalı ve
  karta yayılmalı (MOKO montaj deliği kılavuzu). Yayılım: noktaları çevreleyen dikdörtgenin kart alanına oranı; en dar
  genişlik: noktaların dışbükey zarfının en dar genişliğinin kartın kısa kenarına oranı; ikisi de en az 0,25 (varsayım)
- İki nokta, bir doğru ya da kartın bir bölgesinde toplanmış noktalar uyarı verir; düzeltme "Kart kenarı tutucu"
  (vidalara ek alt destek). Hiç delik kullanılmıyorsa kural çalışmaz, kart kenar tutucunun kendi kurallarıyla sınanır
- Hazır aralayıcı önerisi bütün deliklere uygulandığı için Anında tasarım onu denemez; kalan bulguda "karar kullanıcınındır"
  notu yazılır. Toolbox: dişi-dişi aralayıcıya M2 eklendi (anahtar ağzı 4 mm, boylar 5–15 mm, Würth WA-SBRII)

**Kart kenarı tutucu (V1.13)** — Tasarım › Kartın tutulması › Kart kenarı tutucu (Otomatik / Açık / Kapalı)
- Montaj deliği olmayan kartlarda kendiliğinden: tabana ve duvara bağlı alt destekler kartı kenar bandından (2 mm, gerekirse
  1,5 / 1,2 mm) taşır, kapaktan inen baskı dilleri kapak kapanınca üstten sıkıştırır; yerler kenar bandında altında / üstünde
  bileşen, standoff, boss, kapak borusu, ışık borusu ve kapak panel elemanı olmayan noktalardan köşelere yayılarak seçilir
- En az 3 destek bulunamazsa hata; baskı yeri yoksa köpük bant önerisi; yanal konum kavite duvarlarıyla
- Montaj deliği olan kartta açılırsa (elle ya da FAS-HOLE-SPREAD düzeltmesiyle, V2.14) vidalara ek alt destek koyar: en az 3 destek istenmez, vida ve desteklerin
  dağılımı birlikte sınanır (FAS-HOLE-SPREAD); kapak baskısı için yer yoksa yalnız bilgi verilir (kartı vidalar sıkıştırır)
- Kartın dışına taşan PCB anteni (ad içinde anten/antenna/ant) duvardan açıklık açmak yerine kutunun içine alınır;
  diğer taşan parçalar port listesinde "İçeri al" ile, geri almak için "Duvardan çıkar"

**Arayüz**
- Yön küpü (ViewCube): pahlı, ışıkla gölgelenmiş SVG küp; 26 yönün her biri (6 yüz, 12 kenar, 8 köşe) görünür ve
  tıklanabilir, tutup sürükleyince model eşzamanlı döner; bir yüze tam hizalıyken dört ok komşu yüze geçirir; ana
  görünüm, sığdır ve Görünümler menüsü (ana görünüm ve altı dik görünüm, klavyeyle, o anki görünüm işaretli); renkler
  tema belirteçlerinden, yumuşak kamera geçişleri
- Eksen üçlüsü: görüntüleyicinin sol alt köşesinde, ekrana sabit X / Y / Z okları; silindir gövde ve koni uç, ortada
  küre, hepsi küpün ışığıyla gölgeli (arkaya bakan eksen zemine solar; ekrana dik eksen sana bakıyorsa koni ucu,
  içeri bakıyorsa küreyi çevreleyen halka; harfler zemin renginde haleli); tıklanmaz, dar görüntüleyicide görünüm
  çubuğunun üstüne çıkar
- Aşama çubuğu (Kart → Gereksinimler → Tasarım → İnceleme döngüsü → Katı model → Son inceleme → Çıktılar), katlanır ve
  durum noktalı kartlar, sağda tasarım incelemesi, altta işlem durum çubuğu; 768 px altında dikey yığın
- Gerçekçi bağlantı elemanları (yalnızca görsel): vidalarda helisel ISO dişi (metrikte pahlı, sac vidasında sivri uç),
  başa oyulmuş yıldız/yarık/imbus/torx izi, imbus başta tırtıl; pirinç insertte ters yönlü tırtıl bantları ve iç diş,
  Helicoil'de helisel tel; metal yüzeyler ortam yansımalı (PBR)
- Kısayollar (tek tuşlar yalnızca 3B görünüm odaktayken): `H` ana görünüm, `F` sığdır, `1…6` ön/arka/sol/sağ/üst/alt,
  `G` kılavuzlar, `T` Toolbox; her yerde `Ctrl+S` projeyi kaydet, `Ctrl+O` aç, `Ctrl+Z` / `Ctrl+Y` geri al / yinele (yardım: üst çubuktaki `?`)

## Kural dosyaları

`web/rules/<süreç>/<malzeme>.json` dosyaları süreç × malzeme kural setlerini tutar
(`min_wall`, `recommended_wall_min/max`, `pcb_clearance_xy`, `corner_radius_min`, `draft_angle_min`, `shrink_factor`,
`tolerance` { `general`, `per_100mm`, `hole_comp`, `lid_extra`, `fits` { `press`, `normal`, `loose` } } …).
Malzeme özellikleri (yoğunluk, HDT, ısıl genleşme, su emme, dayanım) veri sayfalarındandır, kaynak her dosyanın notlarında;
diğer değerler genel endüstri pratiğine dayanan başlangıç değerleridir;
kurum standardına göre düzenlenmesi beklenir. Yeni malzeme eklemek için dosyayı oluşturup `web/rules/index.json`'a ekle.
Vida ölçüleri (geçiş deliği, kılavuz matkabı, insert deliği/boyu, baş ölçüleri, standart boylar) `web/rules/fasteners.json`,
IP seviyelerinin kordon çapı, sıkıştırma, et payı ve kapak sıkıştırma aralığı `web/rules/sealing.json` içindedir.
O-ring ölçü listesi (kesit başına iç çaplar, aralık ve adımla ya da tek tek), iç çap toleransı, en büyük gerilme ve malzemeler
`web/rules/orings.json` içindedir; liste kurum varsayılanıdır, kendi stoğunuza göre düzenlenebilir.
Karşı fiş gövdesi zarfları (IP'de kapaklı portun açıklığı ve fiş bölgesi) `web/rules/plugs.json` içindedir (sürüm 3):
konnektör ailesi başına (`id`: usb-c, micro-b, mini-b, usb-a, usb-b, rj45, hdmi, micro-hdmi, dc, audio, sd; aile bileşen
adından kodda tanınır) en × yükseklik (`w`, `h`), fiş boyu (`len`), kablo çapı (`cable_d`), varsayım işareti (`v`) ve
kaynak. `generic` aile tanınmazsa kullanılan genel yedektir (konnektör kesiti + kenar başına `pad`, `len`, `cable_d`);
`grip_min` fişin kavrama payıdır, fiş en çok boyu − `grip_min` derinliğe yetişir (varsayım). Karta dik takılan fişler
(V2.18, kapak ve taban açıklığı): `dupont` ve `idc` adımla (`pitch`, kesit satır × adım + kenar başına `pad`), `ffc`
şerit eni ve kalınlığıyla (`w`, `t`), `wtb` parça kesiti + `pad`; `cable` tel ya da şerit (şeritte bükme payı 10 × `t`).
Takma yönü aileleri `web/rules/mating.json` içindedir (V2.18): satırlar sırayla denenir, parçanın adına ilk uyan desen
(`re`) ailesidir; `orient` side (fiş duvardan) ya da vertical (karta dik), rol (`connector`, `button`, `internal` …), ikinci
yön (`alt`), karşı fiş ailesi (`plug`, plugs.json satırı), varsayım işareti ve kaynak. Geometri eşikleri `web/js/mating.js`
içindeki `GEOM` sabitlerindedir (örnek kartlarda seçilmiş varsayımlar).
Toolbox kütüphanesi `web/rules/toolbox/iso-screws.json` (gruplar › tipler): vida tipi başına baş ölçüleri (dk, k), diş adımı, tahrik ölçüsü
ve standart boy serisi. Yeni vida tipi eklemek için bu dosyaya bir `types` kaydı eklemek yeterli. İsteğe bağlı alanlar:
`recesses` (izinli yıldız izleri, ör. `["H", "Z"]`) ve boyutta `mZ` (Pozidriv iz çapı), `raised` + boyutta `f` / `rf`
(bombeli havşa), boyutta `v` / `rf` / `k_nom` (DIN 7985 yuvarlak silindir baş), `combi` + `washer_hardness` + boyutta
`washer` { `type`, `d1`, `d2`, `s` } (kombi vida, pul sertlik sınıfı tanıma yazılır), `din` / `din_note` (eski DIN karşılığı ve
M2–M6 farkı), `din_verified: false` (yalnızca eski DIN adı bilinir, ölçü eşdeğerliği doğrulanmadı), boyutta `dim_src`
(o satırın ölçüleri ISO yerine eski DIN standardından), `note` (Toolbox ayrıntısında gösterilen tip notu), `withdrawn`
(geri çekilmiş standardın yerine gelen).
Dişli burçlar `web/rules/toolbox/inserts.json`: insert varyantları (boy, dış çap, delik, en az et) ve Helicoil boyutları
(matkap, yuva dişi, 1d…3d boyları).

## Sürüm geçmişi

| Sürüm | İçerik |
|---|---|
| İlk sürüm: analiz | STEP yükle, 3B göster, PCB ve bileşen analizi |
| İlk sürüm: muhafaza | Kural dosyaları (süreç × malzeme), parametrik alt gövde + kapak, STEP/STL indir |
| İlk sürüm: bağlantı | Kart montaj deliklerini tanıma, standoff/boss ve vida noktaları |
| İlk sürüm: portlar | Port açıklıkları (kenar bileşenlerinden), DFM uyarı paneli |
| İlk sürüm: IP | IP65/66/67 conta kanalı, temel PDF teknik resim |
| V1.1 | Toolbox: ISO vidalar (tip, boyut, boy), havşa |
| V1.2 | Toolbox 13 tipe: yıldız, düz, imbus, torx, sac vidası (ST) |
| V1.3 | Dişli burçlar: ısıyla gömülen insert, Helicoil; CNC'ye PEEK ve PTFE |
| V1.4 | Pullar, vida malzemesi/kaplaması, sıkma torku önerisi |
| V1.5 | Somun cebi (altıgen/kare), hazır altıgen aralayıcılar |
| V1.6 | Köşe kapak vidaları, ayrı vida grupları, gömme baş, tornavida erişimi |
| V1.7 | Panel elemanları: SMA/RP-SMA (D-delik), kablo rakoru, basınç dengeleme, ışık borusu, lastik ayak, özel delik |
| V1.8 | M5–M6, montaj STEP'i, montaj paftası (balon + parça listesi), BOM CSV, tercihli parça listesi, Toolbox araması |
| V1.9 | Malzeme kütüphanesi (8 FDM filamenti, 15 CNC malzemesi), malzemeye özel tolerans ve sıkı/normal/bol geçme, ISO 273 delik serileri |
| V1.10 | Proje kaydet / aç (.ikra.json): tüm tasarım ayarları, STEP isteğe bağlı gömülü, kart kimliği (SHA-256) kontrolü |
| V1.11 | Montaj: taban hizasında montaj kulakları (2/4, yuvarlak ya da uzun delik, M3–M6) ya da tabandan içten vidalı delikler |
| V1.12 | Kapak için ayrı süreç/malzeme (ısıl genleşme farkı dahil), örnek kartlar: Arduino UNO R3, Raspberry Pi 4 B, ESP32-DevKitC, STM32 Nucleo-64 |
| V1.13 | Kart kenarı tutucu (alt destek + kapak baskısı), taşan anten/parçaları kutunun içine alma |
| V1.14 | DIN ray klipsi (EN 60715 TS35): ayrı parça, esnek kilit dili, kutuya içeriden 2 × M3 |
| V2.0 | Kaynaklı DFM kural kataloğu, inceleme ve güvenli otomatik düzeltme döngüsü, katı modelde kenar işlemleri ve kalıp çıkma açısı, son inceleme, muafiyetler, DFM rapor paftası, freze takım çapı seçimi |
| V2.1 | Toolbox 18 vida tipine: ISO 7047 bombeli havşa, ISO 7048 silindir, DIN 7985 (geri çekilmiş), ISO 10644 kombi vida (takılı pul), ISO 7051 bombeli havşa sac vidası; Phillips (H) / Pozidriv (Z) iz seçimi; eski DIN karşılıkları ve DIN numarasıyla arama |
| V2.2 | Port düzeltme: açıklığa ek pay, karşı fiş gövdesi ölçüsü ve kayması; otomatik bulunmayan bileşene elle açıklık ekleme ve kaldırma; PORT-RECESS uyarısından düzeltme alanlarına geçiş |
| V2.3 | Geçmeli kapak: kapaktan inen incelen kanca kolları, gövde duvarında kanca pencereleri, kol yanlarında kesilen kapak dili; uzama, l/h ve yerleşim denetimi, yer yetmezse üst boşluk düzeltmesi; enjeksiyonda kol çıkma açısı, CNC'de freze çapına göre pencere; izin verilen geçme uzaması tek tabloda (DIN klipsi de kullanır); 7 yeni kural (135) |
| V2.4 | Geçme kancası takma ve sökme kuvveti: kol eğme kuvveti ve W = P·(μ + tan α)/(1 − μ·tan α) (Bayer), sürtünme katsayısı malzeme çiftine göre (Bayer Tablo 3), kalıcı kancada kendiliğinden kilitlenme; 24 plastik kural dosyasına kaynaklı çekme modülü; kuvvet kanca seçeneklerinde, inceleme bulgusunda ve teknik resim notunda; 1 yeni kural (136) |
| **V2.5** | Anında tasarım: üretim yöntemi ve gereksinimlerden sonra kesikli kararlar (montaj delikleri, kapak bağlantısı, vida, gövde tarafı, freze çapı, port biçimi) belirlenimci en iyi önce aramasıyla verilir; hatasız ve uyarısız tasarım, yoksa en az hatalı ve uyarılı olan tek geri alınabilir adımda uygulanır; kararlar nedenleriyle, kalan bulgular gerekçeleriyle raporlanır; kilitler, elle yazılmış freze çapı, gereksinimler, port girdileri ve muafiyetler korunur. Yeni düzeltme seçenekleri: FAS-HEAD-CLEAR (başı sığan vida boyutu, deliği kullanmamak), CNC-POCKET-DEPTH uyarısı (oranı 4 × Ø'ye indiren standart freze), RF-KEEPOUT-METAL (plastik vida ve deliği kullanmamak birlikte); kural sayısı aynı (136) |
| **V2.6** | 3B önizleme: katmanlı patlatılmış görünüş (montaj sırasıyla burç ve aralayıcı, kart, pul ve vidalar, kapak; alttan elemanlar ve DIN klipsi aşağı; kare somun ve panel elemanları yana; yumuşak geçiş, sığdırma, kesik montaj yolu, E kısayolu); malzemeye göre görünüm (renk, parlaklık, metal, saydamlık; FDM katman izi, fırçalanmış alüminyum, kalıp dokusu; ayrı kapak malzemesi kendi görünümüyle); Anında tasarım üst çubukta birincil düğme; muhafaza "Göster" vurgusu Escape ile hemen kalkar; kural sayısı aynı (136) |
| **V2.7** | Arayüz yenileme: yedi aşama üç adıma (Kart, Üretim ve sabitleme, Kutu); Temel ve Gelişmiş görünüm (tarayıcıda hatırlanır); 3. adımda durum başlığı, karar çipleri, kontrol listesi (kart sığıyor, toleranslar, montaj yerleri) ve tek birincil indirme (3B baskıda STL'ler tek ZIP'te, diğerlerinde STEP); Gelişmiş'te sağda Kontrol paneli; yeni kartta 4 kulak, M4; Anında tasarım kulak sayısını ve montaj vidasını da seçer; 3B'de İçini göster (I), Montaj yerleri (M) ve durum etiketi; kapalı menü öğeleri odaklanabilir (WAI-ARIA APG); kural sayısı aynı (136) |
| **V2.7.1** | Düzeltmeler: kulak üstünde port uyarısı "2 kulak"ı yalnızca çakışmayı gerçekten azaltıyorsa önerir (Raspberry Pi 4'te çakışmayı başka bir porta taşıyordu); "Kutuyu tasarla" ilk açılışta kurallar inerken de basılabilir, "Tasarlanıyor…" gösterir ve kurallar inince çalışır; kural sayısı aynı (136) |
| **V2.7.2** | Takma yolu düzeltmesi: kart yukarıdan indirildiği için duvarı geçen konnektörün açıklığı varsayılan olarak üstten açık çentik (örnek kartta SMA +X duvarını 5,5 mm geçiyor, kapalı pencerenin üstündeki duvara çarpıyordu; Raspberry Pi 4 ve Nucleo-64'te de vardı); yeni kural PORT-INSERT: kendiliğinden çentikte bilgi, kapalı pencere tek duvardaysa uyarı, birden çok duvardaysa hata, IP'de düzeltmesiz; "Kart sığıyor" cevabı takma yolunu da sayar; 1 yeni kural (137) |
| **V2.7.3** | 3B görünüm düzeltmeleri: kılavuzlar (PCB ve zarf kutuları, montaj deliği işaretleri) yalnız kart gösterilirken açık, kutu gösterilirken kapalı başlar (bitmiş ve patlatılmış tasarımda kutunun içinden geçiyordu; Gelişmiş'teki Kılavuzlar düğmesi o anki bağlamın ayarını değiştirir); Şeffaflaştır kapalıyken kutu her malzemede opak (önerilen PETG'de kutu düğme kapalıyken de yarı saydam görünüyor, bazı duvarlar ötekilerden saydam çiziliyordu); "İçini göster" düğmesinin adı "Şeffaflaştır" oldu; kural sayısı aynı (137) |
| **V2.8** | IP contasında standart metrik O-ring: kanal iç duvar çevresinden iç çap × kesit seçimi (halka iç duvara oturur; ISO 3601-1 B iç çap toleransıyla gevşemez, en çok %5 gerilir; enjeksiyonda çıkma açısıyla kayan kanala göre), malzeme ortamdan ve en yüksek çalışma sıcaklığından (NBR 70, EPDM 70, VMQ 70; contalı kutuda EPDM 70); malzeme listesi satırı, gövde paftası notu, montaj STEP'inde kanalda ayrı katı, montaj paftasında patlatılmış görünüşte gövdeyle kapak arasında halka ve parça listesi satırı, 3B halka ve Patlat'ta kendi katmanı; uygun ölçü yoksa kordon kalır ve uyarı verilir; ölçü listesi `web/rules/orings.json`; 2 yeni kural (139) |
| **V2.9** | IP portları: port başına sızdırmazlık yolu (IP67 panel parçası, kablo rakoru, O-ring'li vidalı kapak, açık; varsayılan bileşen adından, Gelişmiş'te port listesinden ve Temel'de kontrol listesinden değişir, arama değiştirmez); panel ve rakor yolunda açıklık yerine konnektör kutunun içine alınır ve duvara IP67 SMA kablo takımı ya da M12 rakor otomatik eklenir (panel listesinde "otomatik (port)"); kapak yolunda açıklık karşı fiş zarfına göre (`web/rules/plugs.json`, USB-C USB-IF), FDM'de geniş açıklığın üstü pahlı; duvarın dış yüzüne oturan, iç yüzünde O-ring kanalı olan, halkanın içinden iki vida ve sızdırmazlık puluyla bağlanan port kapağı (3B, Patlat, STEP, montaj STEP'i, STL ZIP'i, "Port kapakları" paftası, montaj paftası, malzeme listesi); IP-OPEN-PORT yerine 6 yeni kural (144) |
| **V2.10** | Kaydırarak takma yolu: duvar düzlemini geçen konnektörün kapalı penceresi tek duvardaysa kart karşı duvara kaydırılmış olarak indirilip konnektör ekseni boyunca pencereye itilir; gereken kayma (geçme + PCB–duvar boşluğu) ile açık yol kavite duvarı ve iç köşe yayı, köşe boss'ları, standoff ve kenar destekleri, yan duvar açıklıklarına karşı hesaplanır (`web/js/insertpath.js`); yol açıksa PORT-INSERT-SLIDE bilgisi ve montaj paftasında "Takma sırası" notu, kapalıysa PORT-INSERT uyarısı; IP'de yolu duvar ya da köşe boss'u kesiyorsa "Kaydırma payı aç" (`insertRoom`, Anında arama da seçer); örnek kart IP65'te 0 uyarı; 1 yeni kural (145) |
| **V2.11** | IP portlarının kullanımı: kart kutunun içinde kalır, duvara yalnız kullanılan bağlantılar açılır. Örnek kart dışındaki dört kartta IP65 kutu tasarlanamıyordu; nedeni her konnektöre adından bir yol (çoğuna kapaklı açıklık) verilmesi ve iç ara bağlantıların port sayılmasıydı (`docs/IP65-LITERATUR.md`). Her portun bir kullanımı (kullanılmıyor, servis, kalıcı kablo, sahada tak-çıkar, dışarıdan servis, açık) ve ondan türeyen sızdırmazlık yolu vardır; varsayılan en az penetrasyondur (RF sahada tak-çıkar, kablo ucu ve kartın güç girişi kalıcı kablo, diğerleri kullanılmıyor); kullanıcının seçimi korunur (Anında tasarım yalnız varsayılanı değiştirir, kalan bulguda "Kullanıcı kararı gerekir"). Fiş zarfı aile tablosu (11 aile; USB-C zarfı ve microSD kart ölçüsü dışındakiler varsayım), kavrama derinliği fiş boyu − 10 mm, fişin kutuda kalan bölgesi (IP-PLUG-ZONE), kablo çapından rakor ölçüsü, kalabalık kenarda rakor dağıtımı. Kapak sıkıştırması sabit tablo yerine kapak kenarının sehiminden (Lindley, Gent; IP-CLAMP-PITCH); köşe vidalı kapakta otomatik kenar boss'ları ve vidaları, port kapağında ara vida ya da kalın plaka. Sızdırmaz kutuda ısı (IP-THERMAL). Port adı ve RF tanıma genelleştirildi: port yalnız arayüz türü adıyla açılır, iç ara bağlantılar (pin başlığı, köprü, IDC, FFC/FPC, kart-kart, SO-DIMM) port sayılmaz; kablosuz yonga aileleri RF sayılır; iletken gövdede ada bağlı olmayan RF-METAL-BODY bilgisi ve RF geçirgen kapak önerisi; "HDMI Type A" USB-A sanılmaz. Anında tasarıma port kullanımı, kenar payı ve kapak malzemesi kararları; hata kalırsa arama uzatılır. IP'siz tasarımda kullanım, fiş bölgesi, kenar boss'u ve ısı kuralı devreye girmez; iki fark kalır: aile tablosu, tanıdığı her ailede gömük konnektörün PORT-RECESS uyarısına "Fiş zarfına göre büyüt" ekler (V2.10'da yalnız USB-C) ve Anında bunu uygular; kablosuz yongalı kartta RF kuralları çalışır. Eski beş kartın IP'siz çıktısı V2.10 ile aynıdır; görülmemiş dört kartta kutu aynı kalır, gömük konnektörlerin açıklığı fiş zarfına göre büyür. 9 kartlık korpus (`tools/corpus.ps1`, `docs/KORPUS.md`; Pico W, BeagleBone Black, Olimex ESP32-EVB ve Jetson Nano yeni örnek kartlar): 144 hücrenin 138'i hatasız, 9 kartın hepsinde varsayılan IP65 FDM katı model kurulur; eski beş kart 80 / 80; görülmemiş dört kart ilk koşuda 57 / 64, genel düzeltmelerden sonra 58 / 64 (kalan 6 hata: dışarıdan servis senaryosunda microSD yuvası kavranamıyor, "Servise çevir"). Örnek kartın varsayılanı değişti: USB-C kullanılmıyor, klemense M12 rakor ve 37 mm fiş bölgesi, kapakta 8 kenar vidası; kutu 76,3 × 66,1 mm'den 91,8 × 102 mm'ye büyür. 3 yeni kural (148) |
| **V2.12** | Çentik dolgu dili: FDM'de görülen eksik giderildi; gövdede port çentiği açılıyor, kapak düz plaka olduğu için çentiğin açıklık üstündeki kısmı boş kalıyordu. IP'siz kutuda her çentiğe kapaktan bir dil iner: genişliği çentik − 2 × kapak boşluğu, dış yüzü dış duvarla aynı düzlemde, iç yüzü iç duvarın kapak boşluğu + 0,3 mm içinde; alt kenarı açıklığın üstü, aynı duvarda altına giren komşu açıklık varsa onun üstü; kalan boşluk ya da genişlik 1 mm'den azsa dil eklenmez (V). FDM'de düz blok; CNC'de düz blok ve kapak dili dolgu dilinin iki yanında freze çapı + 0,2 mm açılır (dikey iç köşe keskin işlenemez, C5); enjeksiyonda dil gövde çentiğinin açısını izleyip incelir (kapak INJ-DRAFT `limits.tab`) ve kapak dili arkasında kesilir (kalın kesit olmasın, K1). Yeni kural LID-NOTCH-TAB (149 kural); PORT-INSERT ve PORT-AUTO-NOTCH metinleri dolgu dilini anar; özet tablosunda "Çentik dolgu dili" satırı. 9 kart × 3 süreç IP'siz: 27/27 katı model kurulur, hata yok; 73 çentiğin 51'i dil alır (dil almayanlarda konnektör kutunun en yüksek parçası ya da arkasında yüksek parça var). V2.11'e göre ön incelemede tek fark LID-NOTCH-TAB bilgisi; dış ölçü ve açıklıklar aynı. IP kutu değişmez |
| **V2.13** | Kart yönü: SolidWorks gibi Y ekseni yukarı bakan araçlardan gelen montajda kart Y eksenine dik geliyor, kutu tasarımı GEN-INPUT hatasıyla duruyordu (delik bulucu da yalnız Z'ye dik kartta çalışır). Yüklemede kart X ya da Y eksenine dikse ağlar tam ±90° dönüşle (yalnız 0 ve ±1, yuvarlama yok) kart yatay, yüksek bileşenleri yukarıda kalacak biçimde döndürülür ve analiz yeniden yapılır (`js/orient.js`); bilgi notu dönüşü yazar. Ölçüler, görünüm, kutu, STL ve teknik resim yatay konumda; STEP çıktısı (gövde, kapak, klips, port kapakları, montaj) ters dönüşle kartın asıl konumuna döner. Eğik kart döndürülmez, Z'ye dik ters kart çevrilmez, kartın kendi düzleminde dönüş yok. Analiz raporunda `orientation` alanı. 9 kart × 3 süreç: 27/27 sonuç V2.12 ile aynı. Plaka kalınlığı: kalınlık plakanın en büyük iki karşılıklı düz yüzünden ölçülür (`js/plate.js`; her yüz kart alanının en az %30'u, V). Gövdeye modellenmiş lehim ve pad (plakadan 0,2 mm ve daha çok taşan, V) kalınlığa girmez; yükseklik ve tasarımda engel sayılır (standoff, kenar desteği, kapak baskısı, vida başı, kapak borusu). Raporda `boardBumps` alanı; PCB satırı kalınlığın kaynağını yazar. GrabCAD'den indirilen gerçek bir Arduino UNO SolidWorks modeli (yerelde denendi, depoda yok): kart yatay döner, plaka 1,65 mm ölçülür (sınır kutusu 3,1 mm), dört montaj deliği bulunur; USB-B ve DC jakı -Y duvarında çentik, STEP'te kutunun dikey ekseni modelin Y ekseni. DC jakının arkasındaki delikte Ø6,4 boss sığmadığı için (FAS-COLLIDE) Anında tasarım kararı kullanıcıya bırakır. 687 test |
| **V2.14** | Kartın dengeli tutulması: GrabCAD UNO'da "Bu deliği kullanma" sonrası kalan iki delik kartın aynı kenarındaydı, karşı kenar boşta kalıyordu ve uyarı yoktu. Yeni kural FAS-HOLE-SPREAD (150 kural; MOKO montaj deliği kılavuzu): kart en az üç noktadan tutulur (kullanılan delikler + açık kenar tutucunun alt destekleri); yayılım (noktaların sınır dikdörtgeni / kart alanı) ve dışbükey zarfın en dar genişliğinin kısa kenara oranı en az 0,25 (V). Uyarının düzeltmesi "Kart kenarı tutucu": delikli kartta vidalara ek alt destek koyar, en az üç destek istenmez. FAS-COLLIDE: sığacak boss çapı en yakın engelden; o çapa hazır altıgen aralayıcı sığıyorsa ikinci seçenek olarak önerilir. Aralayıcı tipi bütün deliklere uygulandığı için seçenek "yalnız kullanıcıya" işaretli; Anında tasarım denemez, kalan bulgunun gerekçesinde yazar. Toolbox'ta dişi-dişi aralayıcıya M2 (anahtar ağzı 4 mm, Würth WA-SBRII). 9 kart × 3 süreç, yerel gerçek kart ve GrabCAD UNO: 33/33 Anında tasarım kararı V2.13 ile aynı; delikli kartların hepsi dengeli (en küçük yayılım 0,44). GrabCAD UNO'da "Kart kenarı tutucu" ile 2 delik + 4 destek dengeli ve katı model kurulur; "Hazır aralayıcı (M2)" ile FAS-COLLIDE kalkar. 701 test |
| **V2.15** | Örnek kartların gerçekçi çizimi: dokuz örnek kartın bütün bileşenleri düz kutuydu. Üreteç (`tools/make-sample-step.ps1`, biçimler yeni `tools/sample-shapes.ps1`) bileşenleri türüne göre çizer: konnektör ağzı ve dili, tek tek pinler (kartın altındaki uçlar dahil), malzemeye göre renk; Raspberry Pi 4 kartında R3 köşe. Her bileşen tek katı gövde, sınır kutusu V2.14'tekiyle birebir; parça adları, sırası, ağ sayısı ve ağ kutuları aynı, kart kenarındaki konnektörlerin ön kesiti tam. Uygulama kodu değişmedi. Yeni test sayfası `web/test/samples.html` (9 kart × 7 = 63 sınama; V2.14 kutuları `web/test/sample-boxes.json`); kenar kesiti sınaması Jetson J40'ta kart kenarına 0,58 mm yakın başlığın ön diliminin kısa kaldığını yakaladı, üst pin çiftine köprü eklendi (V). 9 kart × 3 süreç: 27/27 sonuç V2.14 ile aynı; 9 kartta FDM katı model aynı hacimle kurulur. Dosyalar 47–815 KB (toplam 0,87 MB'tan 3,95 MB'a; yalnız seçilen örnek indirilir), okuma en çok 0,75 sn; çıktı her koşuda aynı. Küçük SMD parçalar, yazılar ve gerçek kart dış hattı kapsam dışı. 701 + 63 test |
| **V2.16** | Yön küpünün yenilenmesi: küp three.js ile ayrı bir WebGL tuvaliydi; eksen üçlüsü çerçeveden taşıp kırpılıyor, 26 yönün 20'si (kenar ve köşe) yalnız fare üstüne gelince beliriyor, bir yüze hizalıyken komşu yüze tek tıkla geçilemiyor, küpe klavyeyle erişilemiyor ve açık temada kenar çizgisi zeminle 2,6:1 kalıyordu. Yeni küp SVG (`js/viewcube.js`; geometri saf işlevler olarak `js/viewcube-geom.js`): pahlı küp (pah 0,3; 26 yüzeyin normali 26 bakış yönü), ekrana sabit yukarı-sol-önden ışıkla gölgeleme (renkler `color-mix()` ile tema belirteçlerinden; tema geçişinde yeniden çizim yok), siluet `--border-control` (3,1:1 / 4,7:1), yüz yazıları yüz düzleminde, hizalı yüzün yazısı vurgulu; basılıyken vurgu bırakınca seçilecek yüzeyde kalır (dokunmatikte de). Bir yüze 1,8° içinde hizalıyken dört ok komşu yüze götürür (FreeCAD ve Onshape küplerindeki gibi); eksen üçlüsü ekrana sabit, kırpılmaz, arkaya bakan eksen kesikli, Y yeşili 3,7:1. Görünümler menüsü (küp simgesi): ana görünüm ve altı dik görünüm, WAI-ARIA APG menü deseni, o anki görünüm işaretli (`ikra:viewchange` olayı); küpün soluna açılır, kısa görüntüleyicide kırpılmaz. Zorlanmış renk modu kuralları eklendi. Yeni test sayfası `web/test/viewcube.html` (22 sınama: yüzeyler, siluet alanı = görünür yüzey alanları toplamı, hiza, oklar, eksen üçlüsü, gölge, yazı yönü, DOM, olaylar ve basılı vurgu). Analiz kodu değişmedi. 701 + 63 + 22 test |
| **V2.16.1** | Yön küpü düzeltmeleri ve eksen üçlüsü ayrı köşede. Basış askıda kalmaz: fare tuşu pencerenin dışında bırakılıp tarayıcı bırakışı iletmezse küp tuşsuz harekette dönmeyi sürdürüyordu; artık ana tuşu basılı olmayan ilk hareket ya da küpün işaretçi yakalamasını yitirmesi basışı bitirir (dokunmada tarayıcının basılan yüzeyi örtük yakalaması bundan etkilenmez). Oklar küpün altında çizilir: yüze hizalıyken okun 24 × 24 tıklama alanı küpe biniyordu (düz görünümde kenar şeridinin dış 2 px'i, ekran yukarısı dönmüş üst görünümde köşe yönünde 9 px'e kadar); artık küpün çizildiği yere tıklanınca görünen yüzey seçilir, okların görünüşü aynı. İki parmakla dokunma: basış son dokunan parmağa geçiyor, öbür parmağın hareketi ona göre ölçülüp kamerayı fırlatıyordu; artık basış birincil işaretçinindir (fare, ilk parmak, kalem), öbür parmaklar yok sayılır ve yeni birincil basış askıda kalmış eski basışı devralır. Eksen üçlüsü küpten ayrıldı: küp çerçevesinin kenarında 10 px'lik kollarla küçük kalıyor, belli olmuyordu; artık görüntüleyicinin sol alt köşesinde 72 px'lik kendi alanında, 22 px kollu, kalın ve zemin renginde haleli harflerle. Tıklanmaz, altındaki model dönmeye devam eder. Görüntüleyici 680 px'ten darsa görünüm çubuğunun üstüne çıkar; ne kadar çıkacağı çubuğun gerçek yüksekliğidir (sığmayan çubukta yatay kaydırma çubuğu belirince çubuk uzar), çubuk gizliyse köşesinde kalır; telefonda 0,8 boyutta. Yön küpü testi 35 sınama. Analiz kodu değişmedi. 701 + 63 + 35 test |
| **V2.16.2** | Eksen üçlüsü gölgeli oklarla: üçlü düz çizgi ve harften ibaretti, yanındaki gölgeli küple aynı dili konuşmuyordu. Artık her eksen silindir gövdeli, koni uçlu bir ok; ortada küpün malzemesinden küçük bir küre; hepsi küpün ekrana sabit ışığıyla gölgelenir (gövde ve koni ekranda oka dik 9 duraklı geçişle; renkler `color-mix()` ile eksen renginden ve yeni `--axis-lit` / `--axis-shade` belirteçlerinden, tema geçişinde yeniden çizim yok). Alan 72 px'ten 96 px'e, ok 32 px. Arkaya bakan eksen kesik çizgi yerine zemine %30 solar (saydamlık değil renk karışımı; parçalar birbirinin içinden görünmez). Ekrana dik eksen sana bakıyorsa 12 dilimli koni ucu, içeri bakıyorsa küreyi çevreleyen halka olur; koni bu eşikte sıçramaz. Görünüm çubuğunun üstüne çıkma eşiği yeni boyuta göre 728 px. Zorlanmış renk modunda oklar ve harfler eksen renginde kalıyordu (kural özgüllükte yeniliyordu, V2.16.1'den beri); artık CanvasText tonlarında, küre Canvas dolgulu. Yön küpü testi 43 sınama. Analiz kodu değişmedi. 701 + 63 + 43 test |
| **V2.17** | Yeni logo: eski işaret karo üstünde düz çizgili bir izometrik küptü ve uygulamanın ne ürettiğini anlatmıyordu. Yeni logo patlatılmış bir muhafaza: yuvarlak köşeli gövde, köşelerde boss'lar ve üstlerinde pirinç insert'ler, dört deliği altın halkalı kart, kartın ön kenarında USB-C soket ve gövdede ona hizalı delik (her yanda 0,15 pay), havşalı kapak ve yıldız başlı dört vida. 2:1 dimetrik iz düşümü; yüzeyler dilim dilim gölgelenir, her dolgu kendi renginde ince bir çizgiyle çizildiği için dilimler arasında dikiş kalmaz. Çizimi `js/brand-logo.js` üretir (DOM'suz saf modül; üç ayrıntı düzeyi: 0 tam, 1 üst çubuk 28 px, 2 sekme simgesi 16 px). `index.html` çıktıyı durağan taşır; logo ilk boyamada, JS olmadan görünür. Üreteç değişince `tools/brand.ps1` işaretlemeyi yeniden yazar. Karo rengi temadan gelir (`--brand-tile`: açıkta #0b7285, koyuda #0c8599); sekme simgesi data-URI'dir, karosu sabit. Yüksek karşıtlıkta logo kendi renkleriyle kalır (`forced-color-adjust: none`; tek renge zorlanırsa okunmaz). Yeni test sayfası `web/test/brand.html` (16 sınama: soket–delik hizası, boyama sırası, deliğin üstündeki kenar şeridinde koyu piksel olmaması, ayrıntı düzeyleri, karoya sığma, `index.html`'deki işaretlemenin üreteçle birebir aynı olması, CSS). Analiz kodu değişmedi. 701 + 63 + 43 + 16 test |
| **V2.17.1** | CSS adresi sürümlü: GitHub Pages dosyaları 10 dakika önbellekte tutar ve normal yenilemede tarayıcı yalnız sayfanın kendisini yeniden ister. V2.17 yayınlandıktan hemen sonra yeni sayfa önbellekteki eski CSS'le açıldı ve logo bozuk göründü: eski CSS'in `.brand-mark path` kuralı çizimin her parçasını içi boş, kalın, tek renkli bir çizgiyle çizdiriyordu (eski kurallar sayfaya eklenerek aynı görünüm üretildi; Ctrl+F5 düzeltiyordu). `index.html` CSS'i artık `css/style.css?v=<sürüm>` adresinden ister; sürüm `js/main.js`'teki `APP_VERSION`'dır ve her yayında değiştiği için yeni sayfa yeni CSS'i indirir. `test/brand.html`'e eşleşme sınaması eklendi (17 sınama): sürüm değişip bağlantı güncellenmezse test kalır. JS adresleri sürümsüz kaldı; yalnız `main.js`'i sürümlemek onu önbellekteki eski modüllerle buluşturabilirdi. Analiz kodu değişmedi. 701 + 63 + 43 + 17 test |
| **V2.18** | Takma yönü ve kapak açıklığı: araç her konnektöre yalnız yan duvarda (X ve Y) açıklık açıyordu; UNO'nun pin soketlerine ve Pi'nin GPIO, kamera ve ekran konnektörlerine kablo yandan giremez, üstten girer. Kusur yapısaldı: açıklık modeli takma yönünü bilmiyordu. Literatür ve açık kaynak kutular tarandı (KiCad KLC, JST, I-PEX, YAPP_Box, Ultimate Box Maker, resmî Pi 4 kutusu, Pibow, Printables Pi ve UNO kutuları; `docs/KAYNAKLAR.md` [Y1]–[Y15]). Yeni `js/mating.js`: takma yönü addan (KLC ekleri, açılı ifadeler, JST B/S, referans harfleri), aile tablosundan (`rules/mating.json`), geometriden (parçaya beş yönden bakan derinlik haritası; erişilebilirlik analizi [Y15]) ve biçimden; güven yüksek, orta ya da düşük, eşikler örnek kartlarda seçildi (V). Yan açıklık yalnız yandan takılana açılır; üstten takılan ve basılan kapak listesine, alttan takılan taban listesine geçer (varsayılan kapalı; "Kapaktan aç", "İçeride fişli", IP'de kullanım). Açıklık karşı fişe göre (`plugs.json` sürüm 3: jumper, IDC, FFC şerit yarığı, tel-kart); aralarında ince et kalanlar birleşir, kenara yakın olan kenara açılır; kapak dili bölünür, geçme kolu ve panel parçaları kaçar, vida, boss ve dolgu diliyle çakışma hatadır. Yedi yeni kural (157 kural): PORT-MATE-DIR, PORT-MATE-GUESS, PORT-LID-OPEN, PORT-LID-REACH, PORT-LID-WEB, PORT-LID-PRESS, PORT-LID-ZONE; CNC-CUTOUT-TOOL kapak ve taban açıklığını da denetler. Teknik resimde kapak ve taban paftasına AÇIKLIK TABLOSU. Doğrulama: dokuz örnek kartta 74 konnektör ve düğmenin doğru yön tablosu, tam ve ad gizli kipte emin yanlış 0; iki yerel gerçek kartta emin yanlış 0. Varsayılan çıktıda 25 fark, hepsi kapalı yan satırın kapak ya da taban listesine geçmesi; IP korpusu aynı (138/144). UNO, Pi 4, Jetson ve Nucleo kapak açıklıkları üç süreçte kurulur (12/12; Pi ve Jetson CNC'de V2.17.1'de de olan RF ve cep derinliği hatası kendi düzeltmesiyle). 740 + 141 + 63 + 43 + 17 test |
| **V2.19** | Temel görünümde kapak malzemesi ve bağlantılar: V2.7'den beri kapak malzemesi ve açılacak bağlantılar listesi yalnız Gelişmiş'teydi. V2.18'de kapak ve taban açıklıkları varsayılan kapalı gelince Temel'de UNO'nun soketleri açılamıyor, Al gövdenin RF hatası PC kapakla Temel'den giderilemiyordu. 2. adımda "Kapak malzemesi: Gövdeyle aynı / Farklı malzeme" iki görünümde: Temel'de kısa süreç adları, yaygın malzemeler ve "Diğer malzemeler (n)" (sürecin varsayılanında "önerilen"); Gelişmiş'te uzun adlar, tam liste ve özellikler. Kapak farklıysa özet çipleri "PETG gövde · PC kapak" (kapağın süreci farklıysa "PMMA kapak (CNC işleme)"), tolerans satırı "Toleranslar PETG gövde ve PC kapak için ayarlandı". 3. adımda kontrol listesinin altında Bağlantılar (yalnız Temel): Yan duvarlar, Kapak ve Taban öbekleri başlıkta sayıyla; yan duvarda onay kutusu, kapak ve tabanda Kapalı / İçeride fişli / Kapaktan (Tabandan) aç, IP'de Kullanılmıyor / Servis / Açık; çakışmada not; satır 3B'de vurgulanır; "Gelişmiş'te düzenle" Port açıklıkları kartını açar. Gelişmiş'in 1. adım listesi de kapak ve taban öbekleriyle aynı biçimde. Seçimler Port açıklıkları kartıyla aynı geçersiz kılma yolundan geçer ve geri alınır; algoritma ve kurallar değişmedi. Doğrulama: dokuz örnek kartta liste çizilir, konsol temiz; UNO'da soket "Kapaktan aç" ile kapak yarığı 3B'de; Pi 4'te CNC Al gövde ve PC kapak RF hatasını kaldırır; IP65, klavye (yeniden çizimde odak aynı seçimde), 375 px, açık ve koyu tema. 750 + 141 + 63 + 43 + 17 test |
| **V2.19.1** | Metal gövdede RF bağlantısının doğrulanması: Pico W'de (dahili anten, RF çıkışı yok) CNC 6061 Al gövde ve aynı kapakla "SMA panel konnektörü ekle" uygulanıp SMA sığınca RF hatası kalkıyor, STEP indirme açılıyor ve malzeme listesine u.FL – SMA pigtail giriyordu; kontrol yalnız panelde RF parçası olup olmadığına bakıyordu. Artık kartın RF çıkışı adından tanınır (u.FL ve I-PEX MHF I birbirine takılır [R25]; kenar SMA, RP-SMA; W.FL, MHF4 ve SMA kılıflı diyot ayrılır) ve panel tipinin kablosu ona uymalıdır (pigtail'li SMA → u.FL, IP67 kablo takımı → kartın SMA soketi). Sığma ve bağlantı ayrı: RF-METAL-BODY yalnız bağlı ve hatasız yerleşmiş konnektörle geçer; bağlantı yoksa hata "Kartta uyumlu RF çıkışı doğrulanmadı" der, kablo listeye girmez, PNL-RF-CABLE ve panel satırı uyarır, dışa aktarma kapalı kalır. Bağlıysa konnektör o çıkışa en yakın duvara konur, kablo boyu ona ölçülür. Panelde RF parçası yokken SMA önerisi sürer, tipi kartın çıkışından seçilir. RF geçirgen kapak akışı değişmedi. Doğrulama: önizlemede Pico W yeniden üretimi (hata ve mesaj kalır, STEP indir kapalı; PC kapakla bilgi, STEP indir açık); dokuz örnek kart CNC Al'da SMA'sız ve SMA + 4 / 12 mm ile önceki sürümle karşılaştırmalı: radyolu dört kartta önceden geçen kontrol artık hata verir ve pigtail listeye girmez, radyosuz kartlarda bağlanmamış SMA uyarısı eklenir; iki yerel kartta aynı sonuç. 759 + 141 + 63 + 43 + 17 test |
| **V2.19.2** | RF kart tarafının elle seçilmesi: V2.19.1'de kablonun karttaki ucu yalnız parça adından tanınıyordu; adı "J5" olan bir u.FL tanınmadığından metal gövdede RF hatası SMA ile giderilemiyor, yalnız RF geçirgen kapak kalıyordu. Artık Gelişmiş › Panel elemanları'nda RF satırının "Kart tarafı" seçimi Otomatik (ad eşleşmesi) ya da kartın bir parçasıdır: önce adından RF çıkışları (kablonun ucuna uyan önce), sonra konnektörler (adından ya da J, P, X, CN referansından; düğme ve anahtar değil), sonra diğerleri; duvardan açılan port listelenmez. Ad soket türünü vermiyorsa "Soket" seçimiyle u.FL / I-PEX MHF I, SMA ya da RP-SMA onaylanır; onaysız bağlantı sayılmaz, adın verdiği tür onaydan önce gelir. Elle seçim otomatikten önce gelir, bir çıkışa tek kablo bağlanır; bağlanamayan seçimin nedeni (bulunamadı, başka konnektöre bağlı, port, onay bekliyor, uyumsuz) bulguda ve satırda yazılır. RF-METAL-BODY ve PNL-RF-CABLE bağlıysa "elle seçildi" der; değilse "Kart tarafını seç" düzeltmesi Gelişmiş'teki satıra götürür. Seçim proje dosyasına ve geri alma geçmişine yazılır, yeni kart açılınca otomatiğe döner. Doğrulama: önizlemede Pico W (CNC Al, SMA): bulgudan satıra gidiş, seçim, soket onayı, geri al / yinele; dokuz örnek kart önceki sürümle karşılaştırmalı: SMA'sız tasarım aynı, SMA'lıda tek fark yeni düzeltme; radyolu dört kartta anten bölgesi parçası seçilip u.FL onaylanınca RF kontrolü geçer ve pigtail listeye girer, onaysız seçim değişiklik yapmaz; iki yerel kartta aynı sonuç. 769 + 141 + 63 + 43 + 17 test |
| **V2.19.3** | Antensiz kartta RF çıkışının denetlenmesi: kartta anten ya da kablosuz modül adıyla tanınmadığında metal gövdede RF kontrolü, kartta adıyla tanınan bir RF konnektörü olduğu sürece koşulsuz geçiyordu; kartın ortasındaki u.FL kapalı alüminyum kutuda kalsa da. Artık kartın RF çıkışı (u.FL, SMA, RP-SMA ya da panel satırında elle seçilen kart tarafı) gövdeden bir yolla çıkmalıdır: panel RF konnektörüne bağlantı, duvarda açık port (IP'de "Açık"; "Dışarıdan servis"te port kapağı dış anteni engeller), kapak ya da taban açıklığı ya da IP'de "Kalıcı kablo" rakoru. u.FL açıklıktan dışarı verilmiş sayılmaz (kart içi bağlantı). Yol yoksa hata; öneriler: panel SMA (tipi çıkışın türünden), IP'de "Sahada tak-çıkar", kapatılmış SMA portunda "Açıklığı aç" (yalnız kullanıcıya), "Kart tarafını seç". RF geçirgen kapak antensiz kartta çözüm sayılmaz. SMA kılıflı diyot (D_SMA) RF konnektörü sayılmaz. Doğrulama: önizlemede örnek kart (CNC Al): açıklık metni, kapatılan açıklıkta hata ve "Açıklığı aç", geri al; dokuz örnek kart önceki sürümle karşılaştırmalı (5 ayar, 45 hücre): yalnız örnek kartın IP65 + "Dışarıdan servis" hücresi değişti (RF geçişten hataya), diğer farklar yalnız örnek kartın RF metninde; anında tasarım bu hücrede port kullanımına dokunmaz, hata kullanıcı kararı olarak kalır; iki yerel kartta 10 hücrenin hepsi birebir aynı. 779 + 141 + 63 + 43 + 17 test |
| **V2.20** | Mekanik gözden geçirme. (1) IP67 kutuda kapaktan geçen standart (preste oturan, contasız) ışık borusu IP bulgusu vermiyordu. Artık IP-PANEL-PASS: IP'de contasız boru hata ("Contalı ışık borusu seç"); contalı borunun (Bivar PLTR2 türü: somun ve conta) sınıfı istenen düzeyi karşılamıyorsa uyarı (IEC 60529: IPX7/IPX8 su jetini kapsamaz). Montaj paftasında geometrik IP denetimi ile "Fiziksel IP testi yapılmadı" notu ayrı yazılır. (2) IP67 çiziminde uzun hücreler ve notlar sağ sütundan taşıyor ya da eksik kalıyordu. Yazı genişliği DejaVu Sans ölçüleriyle hesaplanır, hücreler sarılır, sığmayan tablo ve notlar "(devam)" paftasında sürer, pafta numarası sıra / toplam. (3) Dil–ağız boşluğu yalnız anma değeriyle değerlendiriliyordu. LID-FIT-STACK gövde ve kapak toleransını ve çalışma aralığının iki ucundaki ısıl farkı (ISO 1, 20 °C) yığar: en az / anma / en çok ve RSS; en düşük çalışma sıcaklığı girdisi eklendi. Kurulum sınırları: en çok dış ölçü (kulaklar dahil) ve mevcut montaj delikleri kilitlenir (REQ-ENVELOPE, REQ-MOUNT-HOLES; ASME Y14.5 sabit bağlantı payı). Döngü kilidi aşan düzeltmeyi uygulamaz, nedenini ölçü, fazlalık ve büyüyen katkıyla yazar (durma nedeni "kilitli dış ölçü"). Doğrulama: örnek kartta iç mekân 4 kulak 89 × 45 mm ve IP67 94,2 × 128 mm senaryosu; IP67 iç mekân ölçülerine kilitlenince iki ölçü hatası katkılarıyla ve bir delik hatası. İç mekân ve kilitli IP67 PDF'leri gözle denetlendi (5 ve 9 pafta). Dokuz örnek kart önceki sürümle karşılaştırıldı (5 ayar, 45 hücre + IP67 standart boru): hata sayıları aynı, LID-FIT-STACK eklendi, anında tasarımda tek fark 13 hücrede "bol geçme"; IP67 standart boruda LED'li iki kartta yeni IP-PANEL-PASS hatası. İki yerel kartta IP'siz hücrelerin hata sayısı aynı; birinde contalı boru, birbirine yakın LED'lerde komşu borunun deliğiyle çakışır (gerçek kısıt). 823 + 141 + 63 + 43 + 17 test |
| **V2.21** | Teknik resim ISO standartlarına göre. 0.41.0'ın IP67 gövde paftasında balonlar şeklin içinde kalıp şekli örtüyordu, ön, arka, sağ ve sol görünüşler hizasızdı ve resim hiçbir teknik resim standardını anmıyordu. 9 örnek kartın IP67 gövdesinde 163 balonun 85'i şekle biniyor, 104'ü görünüşün içindeydi. Standartlar (ISO 5457, 7200, 128-1/-2/-3, 5456-2, 129-1, 5455, 6433, 3098-1) baskı ve durumlarıyla iso.org'dan doğrulandı; etiket yerleştirme literatürü tarandı (Bekos 2007 ve 2019, Christensen 1995, Hartmann 2005, Ruy ve Yang 2010). Paftalar A3 yatay (ISO 5457 çerçevesi, ISO 7200 anteti, birinci açı simgesi); görünüşler birinci açı dizilişinde ve hizalı, gizli çizgisiz, sığmayınca ok yöntemiyle; balonlar görünüşü çevreleyen bantlarda, toplam öncü uzunluğunu en aza indiren kesişmesiz eşlemeyle, hepsi aynı çapta; ISO 3098 yazı boyları; toplam ölçüler ölçülen geometriden, değer çakışınca çizgi boyunca kayar; ölçek, düzen ve ikinci sıra birlikte aranır. Port kapağı paftası da A3 ve ölçülerek yerleşir; açılmayan porta balon konmaz; pencerede yakınlaştırma. Tolerans notları baskıyı anar: ISO 2768-1:1989 2026-11'de geri çekildi, ISO 20457'nin 2. baskısı 2026-08'de çıktı. Yeni çakışma denetimi (`drawing-audit.js`) ve `test/drawing.html`: 9 kart × varsayılan ve IP67, 63 paftanın hepsinde çakışma sıfır (IP67 gövde: şekle binen 85 → 0, görünüş içinde 104 → 0, başlığa binen 14 → 0, balona binen 19 → 0, kesişen öncü 5 → 0); Gövde/Kapak ölçeği 36 karşılaştırmanın 16'sında büyüdü, hiçbirinde küçülmedi. 874 + 100 + 141 + 63 + 43 + 17 test |

## Yerelde çalıştırma

Node.js veya Python gerekmez. PowerShell'de proje klasöründen:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File tools/serve.ps1
```

Sonra tarayıcıda `http://localhost:8080/` adresini aç. (Sayfa `file://` ile doğrudan açılırsa Web Worker çalışmaz.)

## GitHub Pages'e yayınlama

1. Bu klasörü bir GitHub reposuna gönder (`main` dalı).
2. Repo ayarları → **Pages** → **Source: GitHub Actions** seç.
3. `main`'e her gönderimde `.github/workflows/pages.yml` iş akışı `web/` klasörünü yayınlar.

Önbellek: Pages dosyaları 10 dakika önbellekte tutar (`Cache-Control: max-age=600`); yayından sonraki ilk dakikalarda
tarayıcı eski sürümü gösterebilir, Ctrl+F5 hemen yeniler. Normal yenilemede tarayıcı yalnız sayfanın kendisini yeniden
istediği için CSS adresi sürümlüdür (`css/style.css?v=<sürüm>`): her yayında `web/js/main.js`'teki `APP_VERSION` ile
`web/index.html`'deki bu sürüm birlikte değişir, `test/brand.html` ikisinin aynı olduğunu denetler.

Not: Ücretsiz planda Pages yalnızca public repolarda çalışır. Repo private kalmalıysa GitHub Pro/Team gerekir
ya da aynı `web/` klasörü Cloudflare Pages / Netlify gibi başka bir statik barındırmaya konabilir.

## Klasör yapısı

```
web/                  Yayınlanan statik site
  index.html
  css/style.css
  js/main.js          Arayüz akışı
  js/ui-mode.js       Görünüm düzeyi (Temel / Gelişmiş): okuma ve yazma (saf fonksiyonlar)
  js/steps.js         Üç adım: adım modeli ve durumu, eski aşamaların karşılığı, 2. adımın seçim kartları, karar çipleri (saf fonksiyonlar)
  js/checklist.js     3. adımın durum başlığı ve kontrol listesi (saf fonksiyonlar)
  js/zip.js           Sıkıştırmasız ZIP yazıcı (STL'ler tek dosyada), CRC-32 ve dosya adı temizleme
  js/step-worker.js   STEP okuma (Web Worker, occt-import-js)
  js/step-names.js    Düzleştirilmiş montajlarda gövde adlarını kurtarma
  js/analysis.js      PCB / bileşen analizi (saf fonksiyonlar)
  js/orient.js        Kart yönü: X ya da Y eksenine dik kartı yatay konuma döndürme (saf fonksiyonlar)
  js/plate.js         Plaka kalınlığı: kart gövdesinin plaka yüzleri ve plakadan taşan lehim/pad çıkıntıları
  js/holes.js         Montaj deliği tespiti (B-rep yüzlerine çember uydurma)
  js/ports.js         Port açıklığı tespiti (ağların duvar düzlemindeki kesiti)
  js/mating.js        Takma yönü: addan, aile tablosundan, geometriden (derinlik haritası) ve biçimden yön ve güven (saf fonksiyonlar, V2.18)
  js/design.js        Muhafaza ölçüleri ve DFM kontrolleri (saf fonksiyonlar)
  js/design-ui.js     2. ve 3. adımın panelleri, kontrol listesi, Kontrol paneli, durum makinesi, katı model, çıktı kapısı, geri al
  js/dfm/             Kural kataloğu (catalog.js), inceleme (review.js), tasarım döngüsü (loop.js), anında tasarım (instant.js)
  js/treat.js         Kenar işlemi ve kalıp çıkma açısı politikası (saf fonksiyon)
  js/cad-worker.js    Katı model üretimi, STEP/STL çıktısı, teknik resim izdüşümleri (Web Worker, replicad)
  js/drawing.js       Teknik resim paftaları (SVG) ve PDF çıktısı
  js/viewer.js        3B önizleme (three.js)
  js/explode.js       Patlatılmış görünüş yerleşimi: montaj sırasıyla katmanlı ayırma (saf fonksiyon)
  js/appearance.js    Malzemeye göre görünüm: tablo çözümü ve denetimi (saf fonksiyonlar)
  js/surface.js       Gövde ve kapak yüzeyi: malzeme görünümü ve üretim yöntemi deseni (three.js gölgelendirici)
  js/viewcube.js      Yön küpü (SVG): çizim, işaretçi ve ikra:viewchange olayı
  js/viewcube-geom.js Yön küpü geometrisi: pahlı küp, iz düşüm, gölge, hiza, oklar (saf fonksiyonlar)
  js/axis-triad.js    Eksen üçlüsü (SVG, sol alt köşe): gölgeli okların geometrisi ve ışığı, çizim, görünüm çubuğunun üstüne çıkma
  js/brand-logo.js    Logo üreteci: patlatılmış muhafaza, üç ayrıntı düzeyi, sekme simgesi adresi (saf fonksiyonlar; uygulama yüklemez, çıktısı index.html'de)
  js/toolbox.js       Toolbox penceresi ve ölçülü vida önizlemesi
  js/screw-shapes.js  Vida başı ve tahrik izi geometrisi (3B ve çizim ortak)
  js/fastener-meshes.js  Dişli vida, insert, Helicoil ve panel elemanı 3B modelleri (three.js)
  js/panel.js         Panel elemanları: yerleşim, çakışma/kenar kontrolleri, D-delik ve lamba (saf fonksiyonlar)
  js/assembly.js      Montaj: bağlantı/panel elemanlarının basit katı tanımları (montaj STEP ve paftası)
  js/bom.js           BOM CSV ve tercihli parça (stok kodu) listesi
  js/fits.js          Tolerans ve geçme modeli (malzeme + sıkı/normal/bol, ISO 273, FDM delik telafisi)
  js/mount.js         Montaj: taban hizasında kulaklar, tabandan içten vidalı delikler, DIN ray klipsi (saf fonksiyonlar)
  js/edgehold.js      Kart kenarı tutucu: alt destek ve kapak baskısı yerleşimi (saf fonksiyonlar)
  rules/              Süreç × malzeme kural dosyaları
  rules/toolbox/      Toolbox kütüphaneleri (ISO vidalar/pullar/somunlar, dişli burçlar/aralayıcılar, panel elemanları)
  rules/appearance.json  Malzemeye göre 3B görünüm (renk, parlaklık, metal, saydamlık, yüzey)
  rules/mating.json   Takma yönü aile tablosu: ad deseni, yön, rol, karşı fiş ailesi ve kaynak (V2.18)
  samples/            Örnek STEP dosyaları (ornek-kart, arduino-uno-r3, raspberry-pi-4b, esp32-devkitc, nucleo-64,
                      pico-w, beaglebone-black, olimex-esp32-evb, jetson-nano; tools/make-sample-step.ps1 üretir)
  test/brand.html     Logo: model, boyama sırası, deliğin üstündeki kenarın pikselleri, düzeyler, sığma, index.html eşleşmesi ve CSS (V2.17); CSS bağlantısının sürümü (V2.17.1)
  test/catalog.html   Kural kataloğu ve birim testleri
  test/mating.html    Takma yönü: yapay ağlarla yön bulma, ad kuralları, dokuz örnek kartta doğru yön tablosu; ?local=1 ile yerel kartlar (V2.18)
  test/mating-truth.json  Dokuz örnek kartta konnektör ve düğmelerin gerçek takma yönü (üretici çiziminden ya da KLC adından, V2.18)
  test/samples.html   Örnek kart dosyalarının sınaması (V2.14 kutuları test/sample-boxes.json'da, V2.15)
  test/viewcube.html  Yön küpü ve eksen üçlüsü: geometri, gölge, hiza, oklar, yerleşim ve DOM davranışı (V2.16, V2.16.1, V2.16.2)
tools/
  serve.ps1           Yerel statik sunucu
  selftest.ps1        Uygulamayı görünmez Edge'de çalıştırıp tasarım / inceleme / katı model sonucunu JSON verir
  testpage.ps1        Test sayfasını görünmez Edge'de çalıştırır (varsayılan test/catalog.html; -Page test/samples.html, test/viewcube.html, test/brand.html ya da test/mating.html)
  corpus.ps1          Korpus koşusu: örnek kart × süreç × IP × senaryo, sonuç docs/KORPUS.md'ye (V2.11)
  make-sample-step.ps1  Örnek kart STEP üreteci (-Board all / kart adı, -OutDir)
  sample-shapes.ps1   Örnek kart bileşen biçimleri: konnektör, pin, yonga, modül (make-sample-step.ps1 kullanır, V2.15)
  brand.ps1           Logoyu index.html'e yazar: test/brand.html'i çalıştırıp üretilmiş üst çubuk SVG'sini ve sekme simgesini yerine koyar (V2.17)
```

## Kullanılan açık kaynak bileşenler

- [OpenCascade Technology](https://dev.opencascade.org) (LGPL 2.1 + istisna), WebAssembly olarak:
  okuma için [occt-import-js](https://github.com/kovacsv/occt-import-js), modelleme için [replicad](https://replicad.xyz) (MIT) + replicad-opencascadejs
- [three.js](https://threejs.org) (MIT)

- [jsPDF](https://github.com/parallax/jsPDF) (MIT), [svg2pdf.js](https://github.com/yWorks/svg2pdf.js) (MIT), [DejaVu fontları](https://dejavu-fonts.github.io) (serbest lisans)

Hepsi jsDelivr CDN'den sabit sürümle yüklenir. CAD modelleme çekirdeği (~6 MB) yalnızca muhafaza oluşturulurken,
PDF kütüphanesi ve font (~2 MB) yalnızca PDF indirilirken indirilir.
