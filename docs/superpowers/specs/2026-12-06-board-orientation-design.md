# Kart yönü (V2.13) — kısa tasarım

**Durum:** onaylandı ("Evet, düzelt", 2026-12-06). Onaylanan öneri: "Kart yatay değilse Ikra montajı kart yatay, bileşenler
yukarıda kalacak biçimde döndürür ve bunu bir notla bildirir." "(karar)" ile işaretli maddeler uygulayıcının çağrısıdır.

## Amaç

SolidWorks'te Y ekseni varsayılan olarak yukarı bakar. GrabCAD'den indirilen Arduino UNO R3 montajında (SolidWorks 2020,
61,6 MB, 48 parça) kart bu yüzden Y eksenine dik geliyor. Ikra kartı dik görüyor ve montaj deliklerini bulamıyor, çünkü
holes.js yalnız Z'ye bakıyor. Tasarım da GEN-INPUT hatasıyla duruyor: "M1 şimdilik yalnızca Z eksenine dik (yatay) kartları
destekliyor." SolidWorks'ten gelen her gerçek montaj aynı yerde takılır.

## Hedefler

- Kart X ya da Y eksenine dikse montaj, kart yatay olacak (Z'ye dik) biçimde döndürülür. Analiz, 3B görünüm, delik bulma,
  tasarım ve inceleme döndürülmüş montajla bugünkü gibi çalışır.
- Bileşenler yukarıda: kartın iki yüzünden en yüksek bileşeni taşıyan yüz +Z'ye bakar. Yükseklikler eşitse kartın + yüzü
  yukarı bakar.
- "Kart okundu" panelinde neyin yapıldığını söyleyen bir bilgi notu çıkar.

## Kapsam dışı

- Z'ye dik kart değişmez: ters duran kart (bileşenleri altta) bugünkü gibi çevrilmez.
- Eksenlere göre eğik duran kart döndürülmez; PCB algısı eksen hizalı kutuya dayanır.
- Kartın kendi düzleminde 90° döndürülmesi (uzun kenarı X'e almak) yapılmaz.

## Yaklaşımlar

1. **Yüklemeden hemen sonra ağları döndürmek (seçilen).** Analiz, delikler, portlar, görünüm, tasarım ve katı model bugünkü
   Z varsayımıyla değişmeden çalışır.
2. Analizi ve tasarımı eksenden bağımsız yazmak: holes.js, design.js ve cad-worker.js'te çok sayıda Z varsayımı var, hepsi
   değişirdi. Reddedildi.

## Kararlar

- **Dönüşüm (karar):** X ya da Y ekseni etrafında tek bir ±90° dönüş. Kesin işaret ve eksen değişimiyle uygulanır, yuvarlama
  hatası oluşmaz. Konumlar ve normaller birlikte döner.
- **Analiz (karar):** analiz iki kez koşar. İlki kartın yönünü bulur, ikincisi döndürülmüş ağlarla yapılır.
- **Dışa aktarım (karar):** STEP çıktısı (gövde, kapak ve montaj) ters döndürülür, böylece kullanıcının asıl montajında kartla
  aynı yere oturur. STL yatay konumda kalır, baskıya hazırdır.
- **Bilgi notu (karar):** kartın hangi eksene dik geldiği, hangi eksen etrafında kaç derece döndürüldüğü ve STEP'in asıl konuma
  geri döndüğü yazılır.

## Doğrulama

- Testler (catalog.html), sentetik kart üzerinde:
  - Kart Y'ye, ters Y'ye ve X'e dik olacak biçimde döndürülür.
  - Yönlendirmeden sonra kart, delikler ve yükseklikler özgün Z'li analizle aynı çıkmalı.
  - Z'ye dik kartta ağlar hiç değişmemeli.
- GrabCAD UNO yeniden koşulur: kart yatay görünmeli; delikler, portlar ve tasarım sonucu incelenir.
- Dokuz örnek kartın hepsi zaten Z'ye dik. Çıktıları V2.12 ile aynı kalmalı.

## Sonuç

- Testler: 677 geçti, 0 başarısız (149 kural).
- Dokuz kart × 3 süreç: 27/27 sonuç sürüm damgası dışında V2.12 ile aynı.
- GrabCAD UNO: kart X etrafında +90° döner, FDM kutu kurulur. USB-B ve DC jakı -Y duvarında çentik olarak açılır. STEP sınır
  kutusunda kutunun dikey ekseni Y'dir.
- Bu modelde kalan sorun: kart gövdesine lehim bağlantıları modellenmiş. Kalınlık sınır kutusundan 3,1 mm ölçülüyordu; asıl
  plaka 1,65 mm. Delik duvarı bu kalınlığın %60'ından kısa kaldığı için dört montaj deliği bulunmuyordu. Aynı sürümde plaka
  kalınlığıyla giderildi: `2026-12-06-board-plate-thickness-design.md`.
