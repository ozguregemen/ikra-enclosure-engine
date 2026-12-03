# Katmanlı patlatma, malzeme görünümü, üst çubukta Anında tasarım (V2.6) — kısa tasarım

Tarih: 2026-12-04 · Durum: kullanıcı onayladı ("Evet, başla"), A önerisinin yazılı hâli.

## Amaç ve gerekçe

Kullanıcı geri bildirimi (v0.26.0, ornek-kart, FDM PETG):

- **Patlat** yalnızca kapağı (kapak vidalarıyla) kaldırıyor; burçlar, kart vidaları ve kart yerinde kalıyor.
- Gövde ve kapak, malzemeden bağımsız tek bir tema rengiyle çiziliyor. SolidWorks'te olduğu gibi seçilen malzemenin
  varsayılan rengi ve dokusu gelmeli.
- **Anında tasarım** düğmesi Gereksinimler panelinin dibinde; kolay bulunmuyor. Üst çubukta, temanın yanında görünür
  olmalı.

Hedef: 3B önizleme montajı SolidWorks'teki patlatılmış görünüş gibi okunur kılsın, malzeme seçimi görünüşe yansısın,
Anında tasarım kart yüklenir yüklenmez göze çarpsın.

## Hedefler

1. Patlat, parçaları montaj sırasıyla ve çakışmadan ayırır; geçiş yumuşaktır.
2. Gövde ve kapak, seçilen malzemenin varsayılan görünümünü (renk, parlaklık, metal, saydamlık) ve üretim yönteminin
   yüzeyini (FDM katman izi, fırçalanmış alüminyum, enjeksiyon mat dokusu) alır.
3. Anında tasarım üst çubukta birincil düğmedir.

## Hedef dışı

- PDF montaj paftasının patlatması (assembly.js, drawing.js) değişmez.
- Genel arayüz elden geçirmesi (öneri B) bu sürümde yok; kullanıcının yönlendirmesi bekleniyor.
- Kullanıcının renk ya da doku seçmesi yok; yalnızca malzemeden gelen varsayılan görünüm.
- Katı model, BOM, hesaplar ve inceleme değişmez (yalnızca görsel).

## Kısıtlar

- Statik site, derleme adımı yok; three.js 0.170 (CDN). OCCT ağlarında UV yok; doku görüntü dosyası kullanılmaz.
- viewer.js yalnızca gösterir, geometri hesabı yapmaz.
- `prefers-reduced-motion`: animasyon yok, anında geçiş.

## Yaklaşımlar

Patlatma:

- **Seçilen — görüntüleyicide katman yığını.** Her elemanın dinlenme sınır kutusundan, montaj sırasıyla gereken en küçük
  ayrılma hesaplanır; boşluk kutu yüksekliğiyle ölçeklenir. Her parça tipine (burç, aralayıcı, somun, pul, panel
  elemanı) aynı yolla uyar. Hesap three.js'siz saf bir modülde (`web/js/explode.js`) olur, sınanabilir.
- Sabit çarpanlar (kapak 1·e, kart 0,5·e …): basit; uzun vidada ya da alçak kutuda parçalar çakışır.
- Tasarım verisinden (vida boyu, burç boyu) design-ui'da hesap: aynı mantık iki yerde, görüntüleyici tasarımı bilir hâle
  gelir.

Malzeme görünümü:

- **Seçilen — tek tablo (`web/rules/appearance.json`) + yordamsal yüzey.** Yüzey deseni gölgelendiricide parça
  koordinatından üretilir (`onBeforeCompile`); görüntü dosyası ve UV gerekmez, ölçek gerçek (mm).
- Her kural dosyasına görünüm bloğu: 25 dosyaya dağılır, gözden geçirmesi zor.
- Doku görüntüleri (PNG): UV yok, ek dosya indirme, ölçek ve tekrar sorunu.

Anında tasarım düğmesi: tek makul yol, üst çubukta birincil düğme (mevcut `data-instant` işleyicisi).

## Tasarım

### Katmanlı patlatma

Katmanlar, alttan üste; her biri bir öncekinden ayrılır:

| Katman | Hareket | En küçük ayrılma |
|---|---|---|
| DIN klipsi | aşağı | bugünkü gibi |
| Aralayıcının alttan vidası / somunu | aşağı | eleman boyu + g |
| Altıgen somun (tabandan cep) | aşağı | cepten çıkacak kadar + g |
| Kare somun (yan yuva) | yuvanın açıldığı yönde yatay | somun genişliğinin 1,6 katı + g |
| Gövde | sabit | — |
| Burç ve aralayıcı | yukarı | en uzun burç + g |
| Kart (PCB ve kılavuzlar) | yukarı | alt yüzü burç katmanının üstünde + g |
| Kart pulu | yukarı | kart üst yüzünün g üstünde |
| Kart vidası | yukarı | ucu pulun g üstünde |
| Kapak (kapak panel elemanlarıyla) | yukarı | alt yüzü altındaki her şeyin (patlatılmış) g üstünde; en az ağız payı |
| Kapak pulu, kapak vidası | yukarı | kapaktaki gibi |
| Gövde panel elemanları | kendi dış yönünde | eleman derinliği + g |

- g (boşluk) = 0,12 · H, 2,5–10 mm arası (H: gövde + kapak yüksekliği).
- Geçiş 450 ms, yumuşak (easeInOut). Patlatılmış montaj ekrana sığmıyorsa görünüm bakış yönü korunarak sığdırılır.
- Patlatma çizgileri: her bağlantı ekseninde ve panel elemanının yönünde kesik çizgi (SolidWorks'teki patlatma çizgisi
  gibi). *Benim kararım; onaylanan öneride yoktu, okunurluğu artırdığı için eklendi.*
- Kart: `modelGroup` ve kılavuzlar aynı ofsetle taşınır; seçme ve odak dünya koordinatıyla çalışmaya devam eder.
- Görünürlük anahtarları (Gövde, Kapak, PCB) bugünkü gibi; elemanlar ait oldukları parçayla gizlenir.

### Malzeme görünümü

- `web/rules/appearance.json`: kural kimliğine (`fdm/petg`) göre renk (sRGB), pürüzlülük, metal, opaklık ve yüzey.
- Renk kuralı: polimerin katkısız (doğal) rengi; karbon fiber katkılı malzemeler siyah; alüminyum metal. Doğal hâli
  saydam olanlar (PC, PMMA) saydam, yarı saydam olanlar (PETG, PP, PEI) yarı saydam. Renkler temsilîdir; filaman ya da
  levha rengi tedarikçiye göre değişir.
- Yüzeyler: FDM → katman izi (katman yüksekliği kural setindeki `process_params.layer_height`); CNC plastik → düz
  (saten); CNC alüminyum → fırçalanmış; enjeksiyon → ince mat doku (kıvılcım aşındırma dokusuna benzer).
- Desen yalnızca yakından görünür: piksel başına düşen desen sıklığı büyüyünce söner (titreme ve hare yok).
- Gövde ve DIN klipsi gövde malzemesini, kapak ayrı malzeme seçildiyse kendi malzemesini alır. Kenar çizgisi rengi
  malzemenin açıklığına göre koyu ya da açık seçilir.
- **Şeffaf** açıkken opaklık 0,32 (bugünkü gibi); kapalıyken malzemenin kendi opaklığı.
- Malzeme rengi temadan bağımsızdır. Tablo yüklenemezse bugünkü tema rengi kullanılır.

### Anında tasarım düğmesi

- Üst çubukta, İnceleme ve Tema düğmelerinin solunda birincil (vurgu renkli) düğme: şimşek simgesi + "Anında tasarım".
  Dar ekranda yalnızca simge görünür (erişilebilir ad korunur).
- Kart yokken devre dışı; çalışırken `aria-busy`. Mevcut `data-instant` işleyicisi kullanılır.
- Gereksinimler panelindeki büyük düğme kalkar; yerine üst çubuğu gösteren kısa bir yönlendirme kalır. Tasarım
  başlığındaki küçük düğme kalır.
- Kısayol: **E** = Patlat (yardım tablosuna eklenir).

## Uygulayıcıya kalanlar

Kesin renk değerleri, desen genlikleri ve boşluk katsayısı tarayıcıda göz kararıyla ayarlanır.

## Doğrulama

- `web/test/catalog.html`: her malzemenin görünüm kaydı var ve alanları geçerli; patlatma katmanları çakışmasız ve
  sıralı (saf `explode.js` üzerinden).
- Tarayıcı: ornek-kart ile FDM PETG, CNC POM, CNC alüminyum, enjeksiyon ABS; ayrı kapak malzemesi; açık ve koyu tema;
  Şeffaf açık/kapalı; ekran görüntüsü.
