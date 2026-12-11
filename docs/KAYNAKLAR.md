# Kaynaklar

[TASARIM-ALGORITMASI.md](TASARIM-ALGORITMASI.md) ve kural kataloğunda (`web/js/dfm/catalog.js`, 161 kural) atıf yapılan kaynaklar. V2.11'deki IP65 literatür taramasının tam listesi `docs/IP65-LITERATUR.md` §9'dadır; burada yalnızca atıf yapılanlar vardır. Her girdi: anahtar, yayıncı, başlık, bağlantı, Ikra'da ne için kullanıldığı ve doğrulama durumu. Katalogdaki kaynak adlarının bu anahtarlarla eşlemesi sondaki "Katalog anahtarları" tablosundadır; uygulamada her bulgunun "Neden?" bölümü ve DFM rapor paftasının kaynak listesi aynı başlık ve bağlantıları gösterir.

**Doğrulama durumu.** Kurallar kaynaklardan çıkarıldıktan sonra ayrı bir doğrulama adımında kaynağın kendisiyle karşılaştırıldı.

| Durum | Anlamı |
|---|---|
| Doğrulandı | Kaynaktan alınan en az bir kural kaynağın metniyle birebir karşılaştırıldı ve onaylandı. |
| Düzeltildi | Doğrulamada değer ya da atıf düzeltildi; belgede düzeltilmiş hâli kullanılır. |
| Kontrol edilmedi | Kaynaktan alınan kurallar ayrıca doğrulanmadı. Bu kaynağa dayanan sayılar belgede ○ ile işaretlidir. Böyle bir kaynak hata seviyesindeki bir kuralda yalnızca bağlam verir: hata seviyesi doğrulanmış bir eşikten, modelden ölçülen geometrik çakışmadan (ör. GEN-STANDOFF-BELOW, FAS-COLLIDE, PORT-CROSS-CLOSED), eksik veriden ya da kullanıcının açık gereksiniminden (REQ-TEMP) gelir; düşük güvenli hiçbir kural hata seviyesinde tanımlı değildir. |
| Açılamadı / okunmadı | Doğrulayıcı kaynağa erişemedi ya da kaynağı okumadı. |

Bir kaynağın bazı maddeleri doğrulanıp bazıları doğrulanmamışsa ayrıntı "Durum" alanında belirtilmiştir. V2.0'da eklenen [F23], [C25], [M26]–[M30] ve [N1]–[N8] için araştırma notlarında doğrulama kaydı yoktu. [F23] V2.3'te doğrulandı; diğerleri "kontrol edilmedi" durumundadır.

## FDM (3B baskı)

- **[F1]** UltiMaker — *How to design for FFF 3D printing* (kılavuz v2.00, 2019). <https://ultimaker.com/wp-content/uploads/2024/06/How-to-design-for-FFF-1.pdf>
  Kullanım: nozul çapı et alt sınırı; tabla kenarında radyüs yerine pah; taban köşelerini yuvarlatma; 45° sarkma; baskı yönü. Durum: doğrulandı (baskı yönü maddesi kontrol edilmedi).
- **[F2]** Prusa Research — *Modeling with 3D printing in mind*. <https://help.prusa3d.com/article/modeling-with-3d-printing-in-mind_164135>
  Kullanım: çevre genişliği katları; tablaya bakan kenarda pah; sarkma açısı; desteksiz baskı ve parçalama; giriş pahı. Durum: doğrulandı (giriş pahı ve hareketli geçme maddeleri kontrol edilmedi).
- **[F3]** Prusa Research — *Elephant foot compensation*. <https://help.prusa3d.com/article/elephant-foot-compensation_114487>
  Kullanım: 0,4 mm nozulda ~0,2 mm fil ayağı; tabla pahının alt sınırı. Durum: doğrulandı.
- **[F4]** Prusa Research — *Warping*. <https://help.prusa3d.com/en/article/warping_2011>
  Kullanım: ABS, ASA, PC çarpılma önlemleri (sonraki çarpılma kuralı için). Durum: kontrol edilmedi.
- **[F5]** Formlabs — *Minimum Wall Thickness for 3D Printing*. <https://formlabs.com/blog/minimum-wall-thickness-3d-printing/>
  Kullanım: FDM'de 1,0 mm alt sınır; 0,4 mm katları (1,2 mm). Durum: doğrulandı (yazı derinliği maddesi kontrol edilmedi).
- **[F6]** Formlabs — *How to Design and 3D Print Snap-Fit Joints for Enclosures, Boxes, Lids, and More*. <https://formlabs.com/blog/designing-3d-printed-snap-fit-enclosures>
  Kullanım: kart yalnız duvarla konumlanıyorsa 1,5–2,0 mm boşluk; Z yönünde zayıflık. Durum: kontrol edilmedi.
- **[F7]** Stratasys Direct — *FDM Design Guide* (DG_SDM_FDM_0725). <https://www.stratasys.com/siteassets/sdm/content---website-storage/design-guides/dg_sdm_fdm_0725a.pdf>
  Kullanım: ≈ 4 × katman et tablosu; insert çevresinde 2,03 mm et; radyüsün gerilme yığılmasını azaltması. Durum: doğrulandı; r_o = r_i + t bağıntısının bu kaynağa atfı düzeltildi (bağıntı enjeksiyon kaynaklarındandır, bkz. [K7], [K9]).
- **[F8]** Hubs (Protolabs Network) — *How to design parts for FDM 3D printing*. <https://www.hubs.com/knowledge-base/how-design-parts-fdm-3d-printing/>
  Kullanım: tablaya değen kenarda 45° pah ya da radyüs; köşe ≈ nozul çapı; 45° sarkma; 5 mm köprü. Durum: doğrulandı; yatay delik maddesi düzeltildi (damla biçimli tavan bu kaynakta yok); ince pim maddesi kontrol edilmedi.
- **[F9]** Hubs — *Selecting the optimal shell and infill parameters for FDM 3D printing*. <https://www.hubs.com/knowledge-base/selecting-optimal-shell-and-infill-parameters-fdm-3d-printing/>
  Kullanım: kabuk 2 × nozul (0,8 mm). Durum: doğrulandı (bağlantı bölgesinde %50 dolgu maddesi kontrol edilmedi).
- **[F10]** Hubs — *Enclosure design for 3D printing: a step-by-step guide*. <https://www.hubs.com/knowledge-base/enclosure-design-3d-printing-step-step-guide/>
  Kullanım: ≥ 2 mm muhafaza duvarı; boşluk deliği d + 0,25, diş açılacak delik d − 0,25. Durum: doğrulandı (iç boşluk 0,5 mm, port 1 mm/yan, nervür oranı, tırnak genişliği maddeleri kontrol edilmedi).
- **[F11]** Hubs — *How to assemble 3D printed parts with threaded fasteners*. <https://www.hubs.com/knowledge-base/how-assemble-3d-printed-parts-threaded-fasteners/>
  Kullanım: M5 altında basılı diş yok; somun yuvası; diş açan vida çevresinde et. Durum: kontrol edilmedi.
- **[F12]** Hubs — *How to design interlocking joints for 3D printed parts*. <https://www.hubs.com/knowledge-base/how-design-interlocking-joints-fastening-3d-printed-parts>
  Kullanım: kapak geçmesi toplam 0,5 mm. Durum: kontrol edilmedi.
- **[F13]** Hubs — *What is the dimensional accuracy of 3D printed parts?* <https://www.hubs.com/knowledge-base/dimensional-accuracy-3d-printed-parts/>
  Kullanım: masaüstü ve endüstriyel FDM tolerans bantları (sonraki tolerans zinciri için). Durum: kontrol edilmedi.
- **[F14]** Xometry — *Fused Deposition Modeling (FDM) Mini-Guide*. <https://www.xometry.com/blog/fdm-mini-guide>
  Kullanım: taşıyıcı duvar 1,2–1,5 mm. Durum: doğrulandı (nervür alt sınırı kontrol edilmedi).
- **[F15]** University of Zurich, Additive Manufacturing Facility — *Design Guideline FDM*. <https://www.amf.uzh.ch/dam/jcr:fd1ee024-1a98-488b-89ec-ffd85befa786/Design-Guideline-FDM.pdf>
  Kullanım: en küçük delik 2,0 mm, özellik 2,0 mm, pim 3,0 mm; 1,0 mm duvar. Durum: doğrulandı.
- **[F16]** He, Zhu, Zhang, Yang — *Investigation on Bridging Defects in 3D-Printed Polylactic Acid Beams Using Fused Filament Fabrication*, Polymers 2026, 18(2):261. <https://pmc.ncbi.nlm.nih.gov/articles/PMC12845589>
  Kullanım: ~10 mm pratik köprü sınırı; ISO/ASTM 52910'da açık sınır olmaması. Durum: doğrulandı (PMC sayfası CAPTCHA korumalı olduğundan tam metin Europe PMC üzerinden okundu).
- **[F17]** CNC Kitchen — *Tips & Tricks for Heat-Set Inserts used in 3D printing*. <https://www.cnckitchen.com/blog/tipps-amp-tricks-fr-gewindeeinstze-im-3d-druck-3awey>
  Kullanım: düz (konik olmayan) delik; kenar pahının gereksizliği; kör delik insert boyu + ~1 mm; takma sıcaklığı. Durum: doğrulandı; delik kalibrasyon adımı düzeltildi (0,1 mm adım yalnız reçine bölümünde).
- **[F18]** CNC Kitchen (3DJake satış sayfası) — *Threaded Inserts Set - Standard*, ölçü tablosu. <https://3djake.com/cnc-kitchen/threaded-inserts-set-standard>
  Kullanım: M2–M6 insert boyu, dış çapı, delik çapı ve en az et. Durum: doğrulandı (sayfada birim yok; mm varsayıldı).
- **[F19]** ruthex (3DJake satış sayfası) — *Threaded Insert M3 (M3x5.7)*. <https://3djake.com/ruthex/threaded-insert-m3-100-pieces>
  Kullanım: M3 insert ölçüleri. Durum: doğrulandı (yalnız M3 karşılaştırıldı).
- **[F20]** SPIROL — *How to select a threaded insert for your 3D printed assembly*. <https://www.spirol.com/resources/white-papers/how-to-select-a-threaded-insert-for-your-3d-printed-assembly/>
  Kullanım: boss ≥ 1,5 × (en iyi 2 ×) tırtıl çapı. Durum: doğrulandı.
- **[F21]** Fictiv — *Solving Common Problems with 3D Printed Inserts*. <https://www.fictiv.com/articles/solving-common-problems-with-3d-printed-inserts>
  Kullanım: insertin serbest kenardan en az yarım insert çapı uzakta olması. Durum: doğrulandı.
- **[F22]** Hubs — *How to design snap-fit joints for 3D printing*. <https://hubs.com/knowledge-base/how-design-snap-fit-joints-3d-printing>
  Kullanım: FDM'de geçme boşluğu 0,5 mm (SLA, SLS, MJF'de 0,3 mm); kök radyüsü ≥ 0,5 × kök kalınlığı; kol genişliği ≥ 5 mm; Z yönünde basılan konsoldan kaçınma; PLA'nın gevrekliği (ABS, PETG, naylon tercih edilir). Kullanıldığı kurallar: geçme kancası penceresi, kök radyüsü ve genişliği (LID-SNAP-PLACE, LID-SNAP-FDM), malzeme uyarısı (LID-SNAP-MATERIAL), DIN kilit dili kökü (MNT-DIN-SNAP). Durum: doğrulandı (V2.3, sayfa okundu).
- **[F23]** Fictiv — *How to Design Snap Fit Components*. <https://www.fictiv.com/articles/how-to-design-snap-fit-components>
  Kullanım: Z yönünde basılan konsolda izin verilen gerilme ya da uzamanın %50 azaltılması (LID-SNAP-STRAIN, LID-SNAP-FDM); yakın geçme boşluğu 0,3 mm (CNC ve enjeksiyon kanca penceresi); geçme kollarında 1–2° çıkma açısı; diş alt kesiminin geçiş penceresiyle (pass-through) kalıplanması (LID-SNAP-PROCESS). Durum: doğrulandı (V2.3, sayfa tarayıcıda okundu).

## CNC talaşlı imalat

- **[C1]** Hubs (Protolabs Network) — *How to design parts for CNC machining*. <https://www.hubs.com/knowledge-base/how-design-parts-cnc-machining/>
  Kullanım: iç köşe ≥ derinlik/3; taban radyüsü 0 / 0,5 / 1 mm; cep 3–4 × D; et (metal 0,8/0,5, plastik 1,5/1,0 mm); delik derinliği; 2,5 mm takım; diş ≥ M2. Durum: doğrulandı.
- **[C2]** Hubs — *Reducing CNC machining costs: 13 design tips*. <https://www.hubs.com/knowledge-base/reducing-cnc-machining-costs-13-design-tips/>
  Kullanım: 12 mm cepte R5 örneği; serbest çıkıntıda 4:1. Durum: doğrulandı (ham malzeme maddesi kontrol edilmedi).
- **[C3]** Hubs — *Sharp corners in CNC machining*. <https://www.hubs.com/knowledge-base/sharp-corners-in-cnc-machining/>
  Kullanım: cep derinliği 2–3 × takım çapı. Durum: doğrulandı (dog-bone maddesi kontrol edilmedi).
- **[C4]** Xometry — *CNC Machining Design Guide* (PDF). <https://xometry.pro/wp-content/uploads/2023/07/TR-EN-CNC-Machining-Design-Guide.pdf>
  Kullanım: iç köşe 1,3 × takım yarıçapı; 1:4 ideal, 1:8 mümkün; cep ≤ 4 × genişlik; taban radyüsü; standart matkap; kör delik + %25; kenar mesafesi; kılavuz altında ≥ 0,5 d. Durum: doğrulandı.
- **[C5]** Xometry — *CNC Machining: Optimizing Internal Corner Radii*. <https://www.xometry.com/resources/machining/cnc-machining-optimizing-internal-corner-radii/>
  Kullanım: köşe radyüsünü takım yarıçapından biraz büyük seçme. V2.12'de CNC kapakta kapak dili çentik dolgu dilinin iki yanında freze çapı + 0,2 mm açılır: dikey iç köşe en az takım yarıçapıyla kalır, keskin işlenemez (LID-NOTCH-TAB). Durum: doğrulandı.
- **[C6]** Xometry — *CNC Machining Thin Walls*. <https://www.xometry.com/resources/machining/cnc-machining-thin-walls/>
  Kullanım: duvar yükseklik/kalınlık ≤ 10:1. Durum: doğrulandı.
- **[C7]** Xometry — *The machining costs you should consider when designing with chamfers and fillets*. <https://www.xometry.com/blog/the-machining-costs-you-should-consider-when-designing-with-chamfers-and-fillets>
  Kullanım: dış kenarda 45° pahın varsayılan olması. Durum: kontrol edilmedi.
- **[C8]** Ensinger — *Design for manufacturing for plastic machined parts*. <https://www.ensingerplastics.com/en-us/injection-molding/blog/design-for-manufacturing-for-plastic-machined-parts>
  Kullanım: iç köşe 1,3 × takım yarıçapı; plastikte 1,5 mm et. Durum: doğrulandı.
- **[C9]** Protocase — *CNC Milling Constraints*. <https://www.protocase.com/products/cnc-machining/cnc-milling/constraints.php>
  Kullanım: derinliğe göre en az ve önerilen iç köşe radyüsü tablosu. Durum: doğrulandı (aynı firmanın blogunda en derin satır farklıdır).
- **[C10]** Protocase — *How corner radius affects CNC machining*. <https://www.protocase.com/blog/2020/03/6/how-corner-radius-affects-cnc-machining/>
  Kullanım: takım yarıçapının %200'ü en iyi, %120'si ideal değil. Durum: doğrulandı.
- **[C11]** Protolabs — *Design Guidelines: CNC Milling*. <https://www.protolabs.com/services/cnc-machining/cnc-milling/design-guidelines/>
  Kullanım: tek taraftan en çok 50,8 mm; 0,51 mm ince eleman, 1,02 mm nominal; M2–M12. Durum: doğrulandı.
- **[C12]** Protolabs — *Mastering complex features on machined parts*. <https://www.protolabs.com/resources/design-tips/mastering-complex-features-on-machined-parts/>
  Kullanım: Ø1 mm takım ve 9,52 mm cep derinliği (CNC-POCKET-DEPTH hata sınırı; CNC-CUTOUT-TOOL dar açıklıkta en küçük freze). Durum: doğrulandı.
- **[C13]** Protolabs — *6 mistakes to avoid when designing machined parts*. <https://www.protolabs.com/en-gb/resources/design-tips/6-mistakes-to-avoid-when-designing-machined-parts/>
  Kullanım: 0,51 mm ve altındaki duvarların kırılması. Durum: doğrulandı.
- **[C14]** Protolabs — *Threading: Standard holes*. <https://protolabs.com/services/cnc-machining/threaded-holes-guidelines/standard-holes>
  Kullanım: en çok diş derinlikleri; modellenecek ön delik çapları. Durum: doğrulandı.
- **[C15]** Protolabs — *Threading: Coil inserts*. <https://protolabs.com/services/cnc-machining/threaded-holes-guidelines/coil-inserts>
  Kullanım: Helicoil delik çapı ve derinliği. Durum: doğrulandı.
- **[C16]** Protolabs — *Fillets vs. chamfers: how to handle edges and corners in CNC machining design*. <https://www.protolabs.com/resources/blog/fillets-and-chamfers/>
  Kullanım: vida deliğinde 60° giriş pahı; metalde 0,25 × 45° kenar kırma. Durum: 60° maddesi doğrulandı, kenar kırma maddesi kontrol edilmedi.
- **[C17]** Protolabs — *The Definitive Guide to CNC Machining* (PDF). <https://www.protolabs.com/media/yswj4qnm/cnc-definitive-guide.pdf>
  Kullanım: eloksalda temas yüzeylerinin maskelenmesi. Durum: kontrol edilmedi.
- **[C18]** Fictiv — *Optimizing part design for CNC machining*. <https://www.fictiv.com/?p=20227>
  Kullanım: 5 × D standart, 10 × D uzun takım. Durum: doğrulandı.
- **[C19]** Fictiv — *DFM Feedback Glossary*. <https://www.fictiv.com/articles/dfm-action-steps>
  Kullanım: 10 × D üstü cep (CNC-POCKET-DEPTH hata sınırı); 0,25 mm metal alt sınırının muhafaza için kullanılmaması. Durum: doğrulandı.
- **[C20]** NASA — *JSC-67701 JSC Fabrication Tolerances and Practices* (Basic DCN001). <https://standards.nasa.gov/system/files/tmp/JSC-67701_JSC_Fabrication_Tolerances_and_Practices_Basic_DCN001_Final.pdf>
  Kullanım: kılavuz ek derinliği 5 P … 5 P + 1,52 mm; kılavuzdan önce 80–120° havşa; derin delik tanımı; belirtilmemiş kenar kırma 0,13–0,51 mm. Durum: ilk üç madde doğrulandı, kenar kırma ve iç köşe maddeleri kontrol edilmedi.
- **[C21]** Bossard — *Length of engaged thread* (teknik bilgi, 01-2025). <https://assets.eu.ctfassets.net/0vp0u5uh75zd/3wPlDC2XQOYT3XOdwCk6lz/9a9282ffd29746a7a7f6b0149509f1cf/052_Length_engaged_thread_Fastening_EN_01_2025.pdf>
  Kullanım: alüminyumda vida tutunma boyu. Durum: düzeltildi (10.9 sütunu bir satır kaymıştı; değerler M6–M16 denemelerine dayanır, küçük vidalara dış değer biçilmiştir).
- **[C22]** Mitsubishi Chemical Group — *Machinist's Toolkit* (EU metric, PDF). <https://www.mcam.com/mam/41701/MCG-Machinist-Toolkit-A4-EU-metric.pdf>
  Kullanım: plastikte delmede ısı birikimi ve deliğin daralması; insert gereksinimi. Durum: düzeltildi (insert her plastikte gerekmez; titreşim ve sık sökme durumunda önerilir).
- **[C23]** Boedeker Plastics — *Plastic Machining Guidelines*. <https://www.boedeker.com/Technical-Resources/Plastic-Machining-Guidelines>
  Kullanım: işlenmiş plastikte tolerans ve ısıl genleşme (sonraki tolerans kuralları için). Durum: kontrol edilmedi.
- **[C24]** ISO 13715:2017 *Technical product documentation — Edges of undefined shape* (önizleme kopyası, Zeiss Quality Forum). <https://qualityforum.zeiss.com/migration/images/1125_cad718ab03258942de4de01b28242c05.pdf>
  Kullanım: teknik resimde genel kenar notu (GEO-EDGE-BREAK). Durum: kontrol edilmedi.
- **[C25]** Boedeker Plastics — *Plastic Drilling Machining Guidelines*. <https://www.boedeker.com/Technical-Resources/Plastic-Machining-Guidelines/Plastic-Drilling-Machining-Guidelines>
  Kullanım: işlenmiş plastikte sac vidası yerine kılavuz ya da insert (FAS-SCREW-PROCESS). Durum: kontrol edilmedi.
- **[C26]** Parmak freze katalogları — Hoffmann Group *DIN 6535 HA saplı parmak freze* ürün sayfası ve Gühring *Milling cutters* kataloğu (2017). <https://hoffmann-group.com/IE/en/brownlo/p/202480-6>, <https://guehring.com/wp-content/uploads/2018/dokumente/EN/milling-cutters/Katalog_Fraeswerkzeuge_EN_2017_lowres.pdf>
  Kullanım: standart freze çaplarının Ø6'dan sonra Ø8, Ø10, Ø12 ile sürmesi (`treat.js` `STD_CUTTERS`; 24–48 mm'lik kutu ceplerinde CNC-POCKET-DEPTH önerisi). Durum: **varsayım (V)**; arama bu seriyi bir normda ya da katalog tablosunda doğrulamadı, çaplar yaygın katalog çapları olarak alındı (V2.11).

## Enjeksiyon kalıplama

- **[K1]** Protolabs — *Injection Molding Wall Thickness Guidelines*. <https://www.protolabs.com/resources/design-tips/improving-part-design-with-uniform-wall-thickness/>
  Kullanım: malzemeye göre nominal et aralığı; ince etin komşunun %40–60'ı olması. V2.12'den beri enjeksiyon kapağında kapak dili çentik dolgu dilinin arkasında kesilir: dil ile dolgu dilinin birleşimi bu sınırı aşan kalın kesit olurdu (LID-NOTCH-TAB). Durum: doğrulandı; istisna listesi ve ±%10 düzgünlük hedefi düzeltildi (bu kaynakta yok).
- **[K2]** Protolabs — *Design Stronger Molded Parts with Ribs, Gussets, and Durable Materials*. <https://www.protolabs.com/resources/design-tips/design-stronger-molded-parts/>
  Kullanım: boyuta göre nominal et; 1,5–2,5 mm kararlı aralık; ≥ 3,8 mm çöküntü; nervür ≤ 0,6 t. Durum: doğrulandı.
- **[K3]** Protolabs — *Injection Molding Basics*. <https://www.protolabs.com/resources/design-tips/injection-molding-basics/>
  Kullanım: nervür kalınlığı 0,4–0,6 t. Durum: doğrulandı.
- **[K4]** Protolabs — *Plastic Boss Design on Molded Parts*. <https://www.protolabs.com/resources/design-tips/plastic-boss-design-on-molded-parts/>
  Kullanım: boss eti nominal etin %40–60'ı (INJ-BOSS-WALL). Durum: doğrulandı.
- **[K5]** Protolabs — *Draft Angle Guidelines for Injection Molding*. <https://protolabs.com/resources/design-tips/improving-part-moldability-with-draft/>
  Kullanım: en az 0,5°, 1–2° iyi, 25,4 mm başına ~1°; derinlik ve ete göre çıkma açısı tablosu (INJ-DRAFT, `treat.js injectionDraft`; V2.12'de çentik dolgu dili de kapak borusu formülüyle, `lidTubeDraft`). Durum: doğrulandı.
- **[K6]** Protolabs — *Designing for Mouldability, Volume 1* (PDF). <https://www.protolabs.com/media/949709/dfm1-english.pdf>
  Kullanım: derin duvarda çıkma açısı (50–101 mm'de 3° ya da 3 mm et; `injectionDraft`'ta 50,8 mm üstü 3°), çekirdek–kavitede ≥ 2°; sürgülü kapamada 3°; yan maça (INJ-SIDE-ACTION, MNT-DIN-PROCESS). Durum: doğrulandı (kapama 3° maddesi dahil; yan maça, tolerans ve yolluk maddeleri kontrol edilmedi).
- **[K7]** Protolabs — *Cutting corners on injection molded parts*. <https://www.protolabs.com/resources/design-tips/cutting-corners-on-injection-molded-parts/>
  Kullanım: r_i ≥ 0,5 t, r_o = 1,5 t bağıntısının eşleşen kaynağı (INJ-CORNER-RADIUS). Durum: kontrol edilmedi (doğrulayıcının atıf düzeltmesinde önerdiği kaynak).
- **[K8]** DuPont — *General Design Principles for DuPont Engineering Polymers*, Module I (Stellenbosch Üniv. kopyası). <https://academic.sun.ac.za/mad/catalogs/dfmguidelines/dupontgeneraldesignprinciples.pdf>
  Kullanım: iç radyüs 0,5 t; yarı kristal malzemelerde düşük draft; boss dış çapı 2–3 × delik; sac vidası seçimi. Durum: doğrulandı.
- **[K9]** Ticona (Celanese) — *Designing With Plastic: The Fundamentals* (TDM-1). <https://res.cloudinary.com/engineering-com/image/upload/v1639229518/tips/Designing_With_Plastics_-_Ticona_Brochure_vghwzt.pdf>
  Kullanım: dış radyüs = iç radyüs + t; 0,5 mm / 0,13 mm radyüs alt sınırları; gerilme yığılma katsayıları; kapama yüzeyinde 5°; nervür yüksekliği; paralel draft. Durum: doğrulandı; nervür draftı ve kökü düzeltildi; paralel draft, UL 94 kalınlığı ve delik L/d maddeleri kontrol edilmedi.
- **[K10]** Avient — *Best Practices for Reducing Stress Cracking in Molded Plastic Parts* (ESCR Design Guide). <https://avient.com/sites/default/files/2022-08/Environmental%20Stress%20Cracking%20Resistance%20_ESCR_%20Design%20Guide%20%281%29.pdf>
  Kullanım: boss ayrıntısı (dış draft 1°, iç 0,5°, kök 0,25 t, 45° giriş pahı); gusset oranları; nervür aralığı ≥ 3 t. Durum: doğrulandı; nervür aralığı düzeltildi.
- **[K11]** Böllhoff — *Self-tapping fasteners* katalogu (EJOT PT, DELTA PT, AMTEC tasarım önerileri). <https://media.boellhoff.com/files/pdf13/8705-self-tapping-fasteners-en.pdf>
  Kullanım: malzemeye göre sac vidası ön deliği, boss çapı, dalma boyu. Durum: doğrulandı.
- **[K12]** P. R. Bonenberger — *The First Snap-Fit Handbook*, 2. baskı (Hanser), bölüm 4. <https://s3.amazonaws.com/gc-p/files/128686/The%20First%20Snap-Fit%20Handbook%202E_Bonenberger.pdf>
  Kullanım: çıkıntıların (kapak dili) draft ve kök radyüsü; çıkıntı tabanında %120 hacim kuralı. Durum: doğrulandı.
- **[K13]** Stratasys Direct — *Injection Molding Design Guidelines* (2017). <https://stratasys.com/siteassets/sdm/resources/design-guidelines/injection-molding/injection_molding_design_guidelines_2017.pdf>
  Kullanım: doku derinliğine göre ek draft (0,025 mm başına 1,5°). Durum: doğrulandı; nervür yüksekliği maddesi düzeltildi (sınır nervürün kendi kalınlığına göredir).
- **[K14]** Fathom — *Design Guide for Injection Molding*. <https://fathommfg.com/app/uploads/2025/12/Design-Guidelines-for-Injection-Molding.pdf>
  Kullanım: kalın bölgelerin oyulması; boss deliğinin taban seviyesine inmesi. Durum: doğrulandı.
- **[K15]** Xometry — *An Overview of Injection Molded Surface Finishes*. <https://www.xometry.com/resources/injection-molding/choosing-the-right-finish-for-your-injection-molded/>
  Kullanım: adlandırılmış dokular için en az draft (sonraki doku girdisi için). Durum: doğrulandı.
- **[K16]** Hubs — *How to design parts for injection molding*. <https://www.hubs.com/knowledge-base/how-design-parts-injection-molding/>
  Kullanım: kalınlık geçişinde 3:1. Durum: doğrulandı.
- **[K17]** Fictiv — *Enclosure Design for Injection Molding*. <https://www.fictiv.com/articles/enclosure-design-for-injection-molding>
  Kullanım: ayırma çizgisinin keskin kenarda ve açık kutuda ağızda olması; kozmetik kenarın ayırma çizgisinden uzakta radyüslenmesi (GEO-FILLET-OUTER). Durum: kontrol edilmedi.
- **[K18]** Fictiv — *Injection Molding Specifications*. <https://www.fictiv.com/specifications/injection-molding>
  Kullanım: malzemelere göre çekme payları (sonraki tolerans kuralları için). Durum: kontrol edilmedi.
- **[K19]** Bayer MaterialScience (Covestro) — *Snap-Fit Joints for Plastics: A Design Guide* (MIT ders kopyası). <https://fab.cba.mit.edu/classes/S62.12/people/vernelle.noel/Plastic_Snap_fit_design.pdf>
  Kullanım: incelen konsol (tasarım tipi 2, h → h/2) y = 1,09·ε·l²/h, sabit kesit y = 0,67·ε·l²/h; örnekte giriş açısı 30°; kök radyüsü R/h ≈ 0,6'dan sonra kazanç azdır, kalın kök çöküntü yapar, en az 0,015 in (0,38 mm); Tablo 2'de PC/ABS %2,5 (LID-SNAP-STRAIN, MNT-DIN-SNAP). Kol eğme kuvveti P = b·h²·E_s·ε/(6·l) (Tablo 1, dikdörtgen kesit; E_s sekant modülü); takma kuvveti W = P·(μ + tan α)/(1 − μ·tan α), ayırma kuvveti aynı formülde tutma yüzü açısıyla; μ·tan α ≥ 1'de geçme kendiliğinden kilitlenir; örnek: P 32,5 N, μ 0,5 × 1,2 = 0,6, α 30° → W 58,5 N. Tablo 3 sürtünme katsayıları: plastik–çelik aralıkları; aynı plastik çiftinde çarpan (PE sert × 2; PP, POM, PA × 1,5; PS, PC, PMMA, ABS, PE esnek × 1,2; PVC × 1); iki farklı plastikte değer eşit ya da biraz düşüktür (LID-SNAP-FORCE). Durum: doğrulandı (V2.3, PDF metni okundu; V2.4'te kuvvet formülleri, örnek ve Tablo 3 okundu).
- **[K20]** Covestro — *Engineering Polymers Part and Mold Design: Thermoplastics, A Design Guide*. <https://solutions.covestro.com/-/media/covestro/solution-center/brands/downloads/imported/1557214249.pdf>
  Kullanım: kullanılmadı. Durum: açılamadı (HTTP 403); kural kaynağı yapılmadı.
- **[K21]** Bayer AG — *Snap Joints and Springs in Plastics* (ATI 1119, SlideShare kopyası). <https://de.slideshare.net/slideshow/bayer-snap-joints/66789292>
  Kullanım: Tablo 1, 23 °C'de bir kez takılan geçmede izin verilen uzama (PP, POM %6; PE %8; PA kuru %4; PVC %2; ABS %2,5; PC %4); sık sökülüp takılan geçmede bu değerin ≈ %60'ı; tabloda olmayan malzemede yarı kristal ≈ akma uzaması, amorf ≈ akma uzamasının %70'i, cam elyaflı ≈ kopma uzamasının %50'si; l/h < 5'te kayma şekil değiştirmesi (LID-SNAP-STRAIN, LID-SNAP-LH, LID-SNAP-MATERIAL, MNT-DIN-SNAP). Durum: doğrulandı (V2.3, metin okundu).

## Malzeme veri sayfaları (geçme uzaması V2.3, çekme modülü V2.4)

ATI 1119 Tablo 1'de [K21] bulunmayan malzemelerde izin verilen geçme uzaması veri sayfasındaki akma uzamasından ATI 1119 kuralıyla türetilir: yarı kristal ≈ εy, amorf ≈ 0,7 εy. Değerler `web/js/snap.js` `SNAP_STRAIN` tablosundadır; katalogda tek kaynak (`snapTds`) olarak anılır.

V2.4'te geçme kancasının takma ve sökme kuvveti için plastik kural dosyalarına çekme modülü (`tensile_modulus_mpa`) ve kaynağı (`tensile_modulus_src`) eklendi. FDM filamentlerinde basılı numune değeri alınır: Z yönünde çekme değeri verilmişse o (kanca kolu Z yönünde yükselir), yoksa yatay basılı numune. CNC ve enjeksiyon malzemelerinde ISO 527 çekme modülü kullanılır. Bu kaynaklar katalogda tek kaynak (`snapModulus`) olarak anılır. Alüminyumda değer yoktur, çünkü metal kapakta esnek kanca yapılmaz.

- **[D1]** Prusa Polymers — *Prusament PETG teknik veri sayfası*. <https://storage.googleapis.com/prusa3d-content-prod-14e8-wordpress-prusament-prod/2023/10/9f8d2165-tds_prusament-petg_n_en.pdf>
  Kullanım: basılı numunede akma uzaması %5,1 (ISO 527-1) → PETG 0,7 × 5,1 ≈ %3,5; çekme modülü yatay basılı numunede 1,5 GPa (dikey 1,6 GPa, ISO 527-1) → PETG E 1500 MPa (V2.4, LID-SNAP-FORCE). Durum: doğrulandı.
- **[D2]** SABIC — *ULTEM 1000 (PEI) veri sayfası* (Protolabs kopyası). <https://www.protolabs.com/media/cpkl05ij/ultem-1000-natural.pdf>
  Kullanım: akma uzaması %6 (ISO 527, 50 mm/dk; ASTM D638'de %7) → PEI 0,7 × 6 = %4,2. Durum: doğrulandı.
- **[D3]** Mitsubishi Chemical Advanced Materials — *Ertalyte PET-P veri sayfası*. <https://www.mcam.com/mam/51036/Bronymec-GEP-Ertalyte%C2%AE%20PET-P_en_US.pdf>
  Kullanım: akma uzaması %4 (ISO 527) → yarı kristal PET %4. Durum: doğrulandı.
- **[D4]** INEOS Styrolution — *Luran S 757R (ASA) veri sayfası* (Material Data Center). <https://www.materialdatacenter.com/ms/en/Luran>
  Kullanım: akma uzaması %3,1 (ISO 527) → ASA 0,7 × 3,1 ≈ %2,2. Durum: kontrol edilmedi (değer arama sonucundan; sayfa okunamadı).
- **[D5]** Victrex — *VICTREX PEEK 450G veri sayfası*. <https://www.victrex.com/-/media/ul-datasheet/victrex-450g-mic-peek-polymer.pdf>
  Kullanım: akma uzaması ≈ %5 → yarı kristal PEEK %5. Durum: kontrol edilmedi (PDF metni çıkarılamadı).
- **[D6]** Prusa Polymers — *Prusament PLA teknik veri sayfası*. <https://cdn.shopify.com/s/files/1/1745/6181/files/PRUSA_PLA_TechSheet_ENG.pdf>
  Kullanım: basılı numunede akma uzaması %2,9 → PLA 0,7 × 2,9 ≈ %2 (düşük olan seçildi). Durum: kontrol edilmedi (PDF yazı tipi kodlaması okunamadı).
- **[D7]** GEHR — *ECO-FIL-A-GEHR PLA teknik veri sayfası* (NatureWorks Ingeo). <https://cdn.shopify.com/s/files/1/0672/7306/4714/files/ECO-FIL-A-GEHR-PLA_en.pdf>
  Kullanım: akma uzaması %5 (ISO 527); PLA için ikinci değer, düşük olan [D6] kullanılır. Durum: doğrulandı.
- **[D8]** Ensinger — *Yarı mamul ürün sayfaları, teknik değerler* (TECAFORM AH ve AD, TECAMID 6, 66 ve 12, TECANAT, TECADUR PET, TECAPEI, TECAPEEK, TECARAN ABS). <https://www.ensingerplastics.com/en/shapes/acetal-tecaform-ah-natural>; diğer sayfalar aynı dizinde: `acetal-tecaform-ad-natural-`, `pa6-tecamid-6-natural`, `pa66-tecamid-66-natural`, `pa12-tecamid-12-natural`, `polycarbonate-tecanat-natural`, `polyester-tecadur-pet-natural`, `tecapei-natural`, `peek-tecapeek-natural`, `tecaran-abs-grey`.
  Kullanım: çekme modülü (DIN EN ISO 527-2, 1 mm/dk): POM-C 2800, POM-H 3400, PA6 3300, PA66 3500, PC 2200, PET 3300, PEI 3200, PEEK 4200, ABS 1700 MPa (CNC kural dosyaları); PA12 1800 MPa, FDM PA12 için vekil (basılı numune verisi bulunamadı). Durum: doğrulandı (V2.4, sayfa metni okundu).
- **[D9]** Ensinger — *TECAFLON PTFE veri sayfası* (10/05, üçüncü taraf kopyası). <https://hisse-et-oh.com/store/medias/sailing/5f9/c41/d63/original/5f9c41d639819f7e183d79a3.pdf>
  Kullanım: çekme elastisite modülü 700 MPa (ISO 527 / ASTM D638) → CNC PTFE. Durum: doğrulandı (PDF metni okundu; güncel ürün sayfasında değer bulunamadı).
- **[D10]** Ensinger — *PE 1000 veri sayfası*. <https://www.ensingerplastics.com/-/media/ensinger/files/document-teaser-files/uk-documents/datasheet-pe1000-en.ashx>
  Kullanım: çekme elastisite modülü 680 MPa (DIN EN ISO 527) → CNC UHMW-PE. Durum: doğrulandı.
- **[D11]** Röchling — *Polystone P homopolymer natural pressed, Technical Data Sheet (EN)*. <https://www.roechling.com/fileadmin/assets/10/10/Polystone%C2%AE%20P%20homopolymer%20natural%20pressed%20%E2%80%93%20Technical%20Data%20Sheet%20(EN)%20%5B591010%5D.pdf>
  Kullanım: çekme elastisite modülü > 1500 MPa (DIN EN ISO 527) → CNC PP 1500 MPa (alt sınır). Durum: doğrulandı.
- **[D12]** Röchling — *Trovidur EC-N, Technical Data Sheet (EN)*. <https://www.roechling.com/fileadmin/assets/40/37/Trovidur%C2%AE%20EC-N%20-%20ASTM%20%E2%80%93%20Technical%20Data%20Sheet%20(EN)%20%5B753740%5D.pdf>
  Kullanım: çekme elastisite modülü 3000 MPa (DIN EN ISO 527) → CNC PVC. Durum: doğrulandı.
- **[D13]** Perspex — *Perspex Acrylic Typical Physical Properties*. <https://www.perspex.co.uk/Perspex/media/General/technical-library/Typical%20Physical%20Properties/Perspex-Acrylic-Typical-Physical-Properties.pdf>
  Kullanım: eğilme modülü 3210 MPa (ISO 178, 2 mm/dk); çekme modülü verilmediği için CNC PMMA'da vekil. Durum: doğrulandı.
- **[D14]** INEOS Styrolution — *Terluran GP-35 veri sayfası* (plasticker kopyası). <https://plasticker.de/docs/recybase/40629_1772783736.pdf>
  Kullanım: çekme modülü 2300 MPa (ISO 527) → enjeksiyon ABS. Durum: doğrulandı.
- **[D15]** Covestro — *Bayblend T85 XF teknik veri sayfası*. <https://customer.covestro.com/api/product/v1/tds/00942879-bayblend-en-ep-hkkohcls/document>
  Kullanım: çekme modülü 2300 MPa (ISO 527-1,-2, 1 mm/dk) → enjeksiyon PC/ABS. Durum: doğrulandı.
- **[D16]** Polymaker — *PolyLite ABS teknik veri sayfası* (wiki). <https://wiki.polymaker.com/polymaker-products/more-about-our-products/documents/technical-data-sheets/abs-asa/polylite-tm-abs>
  Kullanım: basılı numunede Young modülü X-Y 2246,6 MPa, Z 2080,9 MPa (ISO 527) → FDM ABS 2081 MPa (Z). Durum: doğrulandı.
- **[D17]** Prusa Polymers — *Prusament ASA teknik veri sayfası* (Almanca). <https://storage.googleapis.com/prusa3d-content-prod-14e8-wordpress-prusament-prod/2024/05/86987011-tds_prusament-asa_2024_de.pdf>
  Kullanım: çekme modülü yatay basılı numunede 1,6 GPa, dikey 1,7 GPa (ISO 527-1) → FDM ASA 1600 MPa. Durum: doğrulandı.
- **[D18]** Prusa Polymers — *Prusament PC Blend teknik veri sayfası* (Çekçe, bayi kopyası). <https://www.materialpro3d.cz/user/related_files/technicky-list-prusament_pcblend.pdf>
  Kullanım: çekme modülü yatay basılı numunede 1,9 GPa, dikey 2,0 GPa (ISO 527-1) → FDM PC 1900 MPa. Durum: doğrulandı.
- **[D19]** Polymaker — *Fiberon PA6-CF20 teknik veri sayfası V1.0*. <https://fiberon.polymaker.com/wp-content/uploads/TDS_FIBERON-PA6-CF20_V1.0_EN.pdf>
  Kullanım: kuru basılı numunede Young modülü Z 3759,5 MPa, X-Y 8636,5 MPa (ISO 527) → FDM PA-CF 3760 MPa (Z). Durum: kontrol edilmedi (PDF'te değerler etiketlerden ayrı akışta; eşleme tablo sırasından yapıldı, X-Y değeri ürün sayfasındaki "8,6 GPa üstü" ifadesiyle uyumlu).
- **[D20]** Bambu Lab — *PETG-CF teknik veri sayfası*. <https://cdn.shopify.com/s/files/1/0380/5149/files/Bambu_PETG-CF_Technical_Data_Sheet.pdf>
  Kullanım: basılı numunede Young modülü X-Y 2460 MPa, Z 1340 MPa (ISO 527) → FDM PETG-CF 1340 MPa (Z). Durum: doğrulandı.
- **[D21]** Bambu Lab — *PLA Basic teknik veri sayfası*. <https://cdn.shopify.com/s/files/1/0380/5149/files/Bambu_PLA_Basic_Technical_Data_Sheet.pdf>
  Kullanım: basılı numunede Young modülü X-Y 2680 MPa, Z 2160 MPa (ISO 527) → FDM PLA 2160 MPa (Z). Durum: doğrulandı.
- **[D22]** ASM Aerospace Specification Metals — *Aluminum 6061-T6* (MatWeb veri sayfası).
  Kullanım: elastisite modülü 68,9 GPa → CNC Al 6061 `tensile_modulus_mpa` 68 900 (IP-CLAMP-PITCH'te alüminyum kapağın E'si). Durum: yaygın referans değeri; sayfa bu sürümde açılmadı, bağlantı doğrulanmadı (V2.11).

## Malzeme görünümü (V2.6, yalnızca 3B önizleme)

Bu kaynaklar yalnızca 3B önizlemedeki varsayılan renkler için kullanıldı (`web/rules/appearance.json`, kayıtlardaki `src`); DFM kurallarına, çıktılara ve hesaplara girmez. Kaynağı olmayan renkler ile tüm opaklık, parlaklık ve yüzey deseni değerleri temsilîdir.

- **[V1]** Ensinger — *TECAFORM AH natural (POM-C)* ürün sayfası. <https://www.ensingerplastics.com/en/shapes/acetal-tecaform-ah-natural>
  Kullanım: POM-C doğal rengi beyaz → CNC POM-C. Durum: renk kaynakta okundu (V2.6).
- **[V2]** Ensinger — *TECAPEEK natural (PEEK)* ürün sayfası. <https://www.ensingerplastics.com/en/shapes/peek-tecapeek-natural>
  Kullanım: PEEK doğal rengi bej → CNC PEEK. Durum: renk kaynakta okundu (V2.6).
- **[V3]** Ensinger — *TECAMID 6 natural (PA 6)* ürün sayfası. <https://www.ensingerplastics.com/en/shapes/pa6-tecamid-6-natural>
  Kullanım: PA 6 doğal rengi fildişi → CNC PA 6. Durum: renk kaynakta okundu (V2.6).
- **[V4]** Ensinger — *TECAMID 66 natural (PA 66)* ürün sayfası. <https://www.ensingerplastics.com/en/shapes/pa66-tecamid-66-natural>
  Kullanım: PA 66 doğal rengi fildişi → CNC PA 66. Durum: renk kaynakta okundu (V2.6).
- **[V5]** Ensinger — *TECAFLON PTFE natural* ürün sayfası. <https://www.ensingerplastics.com/en/shapes/tecaflon-ptfe-natural>
  Kullanım: PTFE doğal rengi beyaz → CNC PTFE. Durum: renk kaynakta okundu (V2.6).
- **[V6]** Protolabs — *Plastic CNC Machining Service* (malzeme tablosu). <https://www.protolabs.com/services/cnc-machining/plastics/>
  Kullanım: PC "doğal saydamlık", PMMA saydam, PEI (Ultem 1000) yarı saydam kehribar → CNC PC, PMMA ve PEI. Durum: tanımlar kaynakta okundu (V2.6).

## Elektronik muhafaza, IP ve güvenlik

- **[M1]** Parker Hannifin O-Ring Division — *Parker O-Ring Handbook ORD 5700* (Arizona Üniv. kopyası). <https://nfc.arizona.edu/sites/default/files/2022-02/parker_o-ring_handbook.pdf>
  Kullanım: sıkıştırma penceresi; en az 0,2 mm; kanal doluluğu; uzama; yüz contası kanal tablosu; kanal köşe radyüsü ≥ 3 W (IP-GROOVE-RADIUS); yüzey pürüzlülüğü. Durum: doğrulandı; %30 sıkıştırmanın mutlak sınır değil "en çok önerilen" olduğu düzeltildi.
- **[M2]** Element Materials Technology — *Electrotechnology Enclosure Testing: IEC 60529 and NEMA 250*. <https://www.element.com/resources/articles/electrotechnology-enclosure-testing-iec-60529-and-nema-250>
  Kullanım: IP prob ölçüleri; toz ve su test parametreleri; V2.11'de IP-PORT-USAGE kuralının IP kodu dayanağı (bu kullanım kural metniyle birebir karşılaştırılmadı). Durum: doğrulandı; IPX3 süresi IEC 60529 parametrelerine göre düzeltildi.
- **[M3]** Rogers Corporation — *The Mechanics of Enclosure Seal Design: Gap, Spacing, CFD and Compressibility*. <https://rogerscorp.com/blog/2025/the-mechanics-of-enclosure-seal-design-gap-spacing-cfd-and-compressibility>
  Kullanım: köpük contada %25–35 sıkıştırma; plastik gövdede düşük sıkıştırma kuvveti. Durum: doğrulandı; vida aralığı ve kapak sehim yöntemi bu kaynakta yok (doğrulanamadı).
- **[M4]** RST — *Expertise: Pressure equalisation*. <https://www.rst.eu/en/products/pressure-equalisation/expertise-pbe.html>
  Kullanım: membran elemanının yeri; IP65 ve üstünde önerilmesi, IP68 ile birlikte kullanılmaması (IP-VENT, PNL-VENT); tahliye yeri ve IPx5 sınırı; yoğuşma ilkeleri. Durum: doğrulandı; çiy noktası örnek değerleri psikrometrik olarak hatalı olduğundan Magnus formülüyle düzeltildi.
- **[M5]** W. L. Gore & Associates — *FAQ GORE Protective Vents*. <https://www.gore.com/resources/faq-gore-protective-vents>
  Kullanım: membran geçirgenliğinin 70 mbar'da tanımlanması. Durum: okunmadı.
- **[M6]** UL — *IEC 62368-1's Treatment of Enclosure Openings* (teknik not). <https://japan.ul.com/wp-content/uploads/sites/27/2014/06/1_techbrief_treatment_of_enclosure_openings.pdf>
  Kullanım: yangın muhafazasında üst, yan ve alt açıklık sınırları; Ek P yabancı cisim kuralı. Durum: doğrulandı (not 1. baskıya dayanır; 3. baskı farkları için [M8]).
- **[M7]** UL Solutions — *IEC 62368-1 Ask the Engineers Q&A*. <https://www.ul.com/vi/node/206146>
  Kullanım: PS1/PS2/PS3 sınıfları; yangın konisi mesafeleri; V-1 gereksinimi; küçük parça muafiyeti; tutuşma sıcaklığı sınırı. Durum: doğrulandı.
- **[M8]** TÜV Rheinland — *The evolution of IEC 62368-1, 3rd edition* (teknik ürün notu). <https://media.go.tuv.com/Web/TUVRheinlandAG/%7B73d23bd3-a64c-4168-b067-832362b95455%7D_62368-1_Technical_Product_Sheet_AV-IT_9.20.19.pdf>
  Kullanım: alt açıklıkta 5° / 15 mm kuralı; kafes seçeneğinin kaldırılması; 550 °C kızgın tel. Durum: doğrulandı.
- **[M9]** HUMMEL AG (Sealcon barındırıyor) — *UL94 vs. UL746C*. <https://www.sealconusa.com/pdf/ul94-versus-ul746c.pdf>
  Kullanım: UL 94 sınıf tanımları. Durum: doğrulandı (sınıfın kalınlığa bağlılığı bu belgede yok, ikincil kaynaklardandır).
- **[M10]** Texas Instruments — *Demystifying clearance and creepage distance for high-voltage end equipment* (SLUP421). <https://www.ti.com/lit/pdf/SLUP421>
  Kullanım: ES sınıfları; yüzey kaçak yolu (IEC 60664-1 F.4); darbe gerilimi ve hava aralığı (F.1, F.2); rakım katsayıları; kirlilik derecesi. Durum: doğrulandı.
- **[M11]** Texas Instruments — *Isolation in safety standards* (SLLA563). <https://ti.com/document-viewer/lit/html/SLLA563/GUID-A26A8BF1-0AA9-4DB6-9517-AC5574D7E3FF>
  Kullanım: güçlendirilmiş yalıtımda en az 0,4 mm katı yalıtım. Durum: doğrulandı.
- **[M12]** Power Integrations — *Minimum PCB spacing for spark gaps in adapter designs* (Apps Memo). <https://www.power.com/sites/default/files/knowledgebase/files/Apps%20Memo%20-%20ESD%20Spark%20gap%20spacing%20-%20Rev%20B.pdf>
  Kullanım: 250 V yüzey kaçak yolu satırı. Durum: okunmadı (değer başka bir IEC 60664-1 uygulamasıyla tutarlı bulundu).
- **[M13]** Rittal — *System Technology Handbook, Climate control*, s. 6. <https://www.rittal.de/downloads/eBook/TSH/EN/climate_control/pubData/SEO/Page_6.html>
  Kullanım: Q = k · A · ΔT, sac çelikte k = 5,5 W/m²K. Durum: doğrulandı.
- **[M14]** Rittal — *System Technology Handbook, Climate control*, s. 7. <https://www.rittal.de/downloads/eBook/TSH/EN/climate_control/pubData/SEO/Page_7.html>
  Kullanım: rakıma göre fan debisi katsayısı. Durum: doğrulandı.
- **[M15]** AutomationDirect — *Enclosure environment* (teknik destek notu). <https://support.automationdirect.com/notes/enclosure_environment.html>
  Kullanım: altı yüzü serbest kutuda ampirik sıcaklık artışı; V2.11'de IP-THERMAL bağıntısı ΔT = 4,08·Q/A + 1,1 (°F, ft²), metrik karşılığı 0,21·Q/A + 0,6 °C (Q W, A m²), [M53] ile birlikte. Durum: doğrulandı.
- **[M16]** Würth Elektronik — *UG011 Thermal Gap Filler Pad WE-TGF* (kullanım kılavuzu). <https://www.we-online.com/components/products/media/489339>
  Kullanım: ısıl pedde %10–30 sıkışma, 6,9 N/cm² basınç, tek kullanım. Durum: doğrulandı.
- **[M17]** R. Brewer, G. Fenical — *Shielding: The Hole Problem* (Electronic Design). <https://www.electronicdesign.com/home/article/21200214/shielding-the-hole-problem>
  Kullanım: açıklık ekranlama etkinliği bağıntısı; 100 MHz'de 10 mm. Durum: doğrulandı (bal peteği havalandırma bağıntısı kontrol edilmedi).
- **[M18]** Parker Chomerics — *Theory of Shielding and Gasketing*. <https://discover.parker.com/chomerics-tech-info-emi-shielding-theory>
  Kullanım: metal gövdede dikiş ve vida aralığı (sonraki EMC kuralları için). Durum: kontrol edilmedi.
- **[M19]** Texas Instruments — *System-Level ESD Protection Guide* (SLAA530B), kutu açıklıkları. <https://ti.com/document-viewer/lit/html/SLAA530B/GUID-E3CFA29E-30BA-4095-B82E-8792304F5CF9>
  Kullanım: plastik gövdede ESD yolu (sonraki aşama). Durum: kontrol edilmedi.
- **[M20]** PCBWay — *PCB Enclosure Design Guide: Materials, IP Ratings and DFM Considerations*. <https://www.pcbway.com/blog/PCB_Design_Layout/PCB_Enclosure_Design_Guide_Materials_IP_Ratings_and_DFM_Considerations_3349fb77.html>
  Kullanım: PCB–duvar 0,5 mm; port açıklığı payları; inceleme kategorileri. Durum: kontrol edilmedi.
- **[M21]** OBO Bettermann — *Hat profile rail 35 × 7.5 mm, DIN EN 60715* (2069 T60 FS veri sayfası). <https://www.obo-bettermann.com/datasheet/en-xi/1115380/2069_T60_FS-1115380-en_GB.pdf>
  Kullanım: DIN klipsinin oturduğu TS35 ray ölçüleri. Durum: kontrol edilmedi.
- **[M22]** Lapp — *T21 Technical Tables* (kablo rakorları). <https://contentmedia.lappcdn.com/e/lapp/M54SitxM8Gk9LnRHkhruMw~~>
  Kullanım: rakor delik çapı, aralığı ve sıkma momenti; V2.11'de rakorun iç boyu ve anahtar ağzı (fiş bölgesi, kalabalık kenarda rakor aralığı; IP-PLUG-ZONE). Durum: kontrol edilmedi; rakor ölçüleri `toolbox` panel tipi ve `ipport.js` yedek tablosundadır (sıkma aralıkları SKINTOP ST-M).
- **[M23]** Universidad de Sevilla — *Vibration analysis of PCBs*, bölüm 7 (Steinberg yaklaşımının özeti). <https://ereding.etsi.us.es/bibing/proyectos/abreproy/4124/fichero/Proyecto%252F7+-+SPECIFIC+SOLUTIONS.pdf>
  Kullanım: titreşimde kart destek aralığı (sonraki aşama). Durum: kontrol edilmedi.
- **[M24]** D. E. Whitney — *Design for Assembly*, MIT OpenCourseWare 2.875. <https://ocw.mit.edu/courses/2-875-mechanical-assembly-and-its-role-in-product-development-fall-2004/319a0f903d70a1a731d869d2a1c70c7c_class16_dfa04.pdf>
  Kullanım: tek yönden montaj, giriş pahları, parça ve vida çeşidi (sonraki DFA kuralları). Durum: kontrol edilmedi.
- **[M25]** Best Technology — *PCB standoffs* (blog). <https://www.bestpcbs.com/blog/2026/07/pcb-standoffs/>
  Kullanım: kart altında ≥ 1 mm hava payı (GEN-STANDOFF-GAP; GEN-STANDOFF-BELOW'da yalnızca bağlam). Durum: kontrol edilmedi (düşük güven).
- **[M26]** fasten.it — *DIN EN ISO 7089* düz pul ölçüleri. <https://fasten.it/Norms/Norm/DIN_EN_ISO_7089>
  Kullanım: pul dış çapları (FAS-HEAD-CLEAR, FAS-WASHER, MNT-EARS, MNT-HEAD-ROOM). Durum: kontrol edilmedi.
- **[M27]** RS DesignSpark — *Mounting holes: how to set copper pour clearance*. <https://www.rs-online.com/designspark/mounting-holes-how-to-set-copper-pour-clearance>
  Kullanım: montaj deliği çevresinde bakır ve bileşensiz halka (FAS-SCREW-FIT, FAS-COLLIDE, FAS-HEAD-CLEAR, FAS-CHASSIS). Durum: kontrol edilmedi.
- **[M28]** MacroFab — *PCB Mounting Holes and What to Watch Out For*. <https://www.macrofab.com/blog/attaching-your-project-to-things-mounting-holes-and-what-to-watch-out-for/>
  Kullanım: delik çevresindeki bileşenler, takım erişim silindiri, kart tutma (FAS-SCREW-FIT, FAS-COLLIDE, FAS-TOOL-ACCESS, FAS-STANDOFF, FAS-NO-HOLES; V2.14'te [M57] ile birlikte FAS-HOLE-SPREAD). Durum: kontrol edilmedi.
- **[M29]** UL Solutions — *Thermal Aging Tests for Plastics* (UL 746B bağıl sıcaklık indeksi, RTI). <https://www.ul.com/services/thermal-aging-tests-plastics>
  Kullanım: sürekli kullanım sıcaklığı sınırı; RTI'nin özelliğe bağlı olması (REQ-TEMP). Durum: kontrol edilmedi (araştırma notlarında yok).
- **[M30]** Ensinger — *High temperature plastics* (sürekli kullanım sıcaklığı ve HDT). <https://ensingerplastics.com/en/plastic-material-selection/high-temperature-plastics>
  Kullanım: sürekli kullanım sıcaklığı ile HDT ayrımı (REQ-TEMP). Durum: kontrol edilmedi (araştırma notlarında yok).
- **[M31]** Parker Hannifin — *Face Type Seals* (Parker O-Ring Handbook, e-el kitabı). <https://www.parker.com/us/en/divisions/o-ring-and-engineered-seals-division/resources/oring-ehandbook/static-oring-sealing/face-type-seals.html>
  Kullanım: yüz contasında basınç yönü; dış basınçta halka kanalın iç duvarına oturur, kanal iç çapı ≈ O-ring iç çapı + %1, gerilme en çok %5 (IP-ORING). Durum: doğrulandı (V2.8).
- **[M32]** Parker Hannifin — *Material Selection Guide* ve NBR, EPDM, silikon sayfaları (Parker O-Ring Handbook, e-el kitabı). <https://www.parker.com/us/en/divisions/o-ring-and-engineered-seals-division/resources/oring-ehandbook/oring-elastomers/material-selection-guide.html>, <https://www.parker.com/us/en/divisions/o-ring-and-engineered-seals-division/resources/oring-ehandbook/oring-elastomers/material-selection-guide/acrylonitrile-butadiene.html>, <https://www.parker.com/us/en/divisions/o-ring-and-engineered-seals-division/resources/oring-ehandbook/oring-elastomers/material-selection-guide/ethylene-propylene-rubber.html>, <https://www.parker.com/us/en/divisions/o-ring-and-engineered-seals-division/resources/oring-ehandbook/oring-elastomers/material-selection-guide/silicone.html>
  Kullanım: NBR −34…100 °C, ozona ve hava koşullarına dayanıksız; EPDM −57…150 °C, ozona ve hava koşullarına dayanıklı, madeni yağla uyumsuz; silikon −54…204 °C, yırtılma ve aşınma dayanımı düşük, statik conta (IP-ORING-MAT, `web/rules/orings.json`). Durum: doğrulandı (V2.8).
- **[M33]** PSP — *Tolerances for Metric O-Rings* (ISO 3601-1 B sınıfı, Ek A.4). <https://www.pspglobal.com/tolerances-for-metric-o-rings.html>
  Kullanım: iç çap toleransı ±(0,009 · ID^0,95 + 0,11) mm (IP-ORING). Durum: doğrulandı (V2.8); sayfanın formülünde üs 0,93 yazar, kendi tablosu 0,95'i verir; geniş olan 0,95 kullanıldı.
- **[M34]** APG — *1.5 x 75 mm Metric O-Ring, Buna-N, 70A* (dağıtıcı ürün sayfası, SKU H1.5X75). <https://callapg.com/15-mm-cs-x-75-mm-id>
  Kullanım: örnek kartın 75 × 1,5 ölçüsünün NBR 70'te satın alınabildiği; ölçü listesi kurum varsayılanıdır, tedarikçi stoğuyla doğrulanmalıdır. Durum: sayfa okundu (V2.8); EPDM 70'i bu sayfada yok.
- **[M35]** Amphenol RF — *SMA Straight Plug to SMA Straight Bulkhead Jack IP67 RG-316* (095-902-569 serisi; ürün sayfası ve duyurusu). <https://www.amphenolrf.com/en-us/part/095-902-569m025/9310>, <https://www.amphenolrf.com/en-us/resources/articles/expand-outside-safely-with-ip67-sma-bulkhead-cable-assemblies/>
  Kullanım: IP sınıfında kartın kenar SMA'sı için panel yolu (IP-PORT-PANEL, `sma-bh-ip67` / `rpsma-bh-ip67` tipleri): bir ucu SMA erkek fiş, öteki ucu takılı ve boşta IP67 sınanmış SMA dişi panel jakı olan hazır kablo takımı; malzeme listesinde tek satır. Durum: ürün sayfası ve duyuru okundu (V2.9). Kesim ölçüsü, en kalın panel ve montaj yönü takımın müşteri çiziminde ve veri sayfasındadır (PDF, bu oturumda indirilmedi); değerler doğrulanana kadar SMA panel tipinden (D 6,5 / 6,1, SW 7,94, en kalın panel 2,7 mm; fazla et içten lamba ile inceltilir) kalır. SMA erkek fiş Ø6,5 delikten geçmediği için panel ucu içten takılır, somunu dıştan sıkılır (geometriden çıkarım). Boy seçenekleri (`PIGTAIL_LENGTHS` 50–300 mm) bu serinin standart boylarıyla (250 mm, 750 mm, 1 m, inç boyları) karşılaştırılmalıdır.
  Elenen adaylar: Würth WR-SMA 60312052111533 (panel ≤ 4,4 mm, kesim Ø6,5 ± 0,05) <https://www.we-online.com/components/products/datasheet/60312052111533.pdf> ve GCT RFPC-SMA35-FN (panel 0,7–4,5 mm, O-ring'li) <https://www.tme.eu/Document/bf312404cb35753fbe10d9732a2ecde1/RFPC-SMA35-FN.pdf>. Planlamada görüldü: ikisi de karta lehimlenen THT panel jakıdır, kartın kenar SMA'sına kabloyla bağlanamaz; bu yüzden panel uçlu kablo takımı seçildi. Değerleri arama özetinden okundu, PDF'ler açılmadı.
- **[M36]** USB-IF — *USB Type-C Connectors and Cable Assemblies Compliance Document* rev 1.2 ve rev 2.0. <https://www.usb.org/sites/default/files/USB_Type-C_Compliance_Document_rev_1_2.pdf>, <https://www.usb.org/sites/default/files/USB%20Type-C_Compliance%20Document_rev_2_0_April_29_2020.pdf>
  Kullanım: USB Type-C fiş gövdesi (overmold) zarfı en çok 12,35 × 6,5 mm (`web/rules/plugs.json`, PORT-PLUG, PORT-PLUG-REACH; kapaklı portun açıklığı). Durum: değer belge metninden arama aracıyla okundu; belge açılmadı (usb.org PDF'i tarayıcıda indirme penceresi açar, indirme izni istenmedi). Daha yeni bir revizyonun zarfı 12,85 × 7,0 mm'ye büyüttüğü bir açık kaynak projesinde yazıyor (<https://github.com/crimpdeq/crimpdeq-case/pull/7>), birincil kaynakta doğrulanamadı. Belge açılıp yeniden doğrulanmalıdır; zarf büyürse açıklık ve kapak birkaç onda bir milimetre büyür.
- **[M37]** Eng-Tips forumu — *O-ring grooves design* (mühendislik forumu başlığı). <https://www.eng-tips.com/threads/o-ring-grooves-design.492655>
  Kullanım: port kapağında kanal ile vida deliği arası en az 0,5 × vida çapı et (IP-COVER-FIT). Durum: **varsayım (V)**; forumdaki pratik kuraldır, yayımlanmış bir kaynak bulunamadı. Fişin kavranabileceği derinlik (V2.9–V2.10'da `reach_max` 5 mm; V2.11'de fiş boyu − `grip_min` 10 mm) ve kablo bükme payı (panel parçası kablosunda 25 mm, V2.11 fiş bölgesinde 10 mm) için de yayımlanmış değer bulunamadı; hepsi varsayımdır.
- **[M38]** GitHub — dudgeon/count-fidget, konu #4 (USB-C ağzının duvara göre konumu). <https://github.com/dudgeon/count-fidget/issues/4>
  Kullanım: USB Type-C şartnamesi R2.0'a göre fişin dayanma düzlemi (Datum A) ağzın 6,20 mm gerisindedir; açıklık fiş gövdesini almıyorsa ağız dış yüze ≈0,3 mm yaklaşmalıdır (Şekil 3-80). Kapaklı portun açıklığı fiş zarfına göre açıldığından (PORT-PLUG) ön yüz derinliği PORT-PLUG-REACH ile sınırlıdır; kaydırarak takma ağzı duvarın gerisine çekmeden konnektörün kartla takılmasını sağlar (PORT-INSERT-SLIDE). Durum: okundu, ikincil kaynak (V2.10); şartname açılmadı.
- **[M39]** GitHub — crimpdeq/crimpdeq-case, PR #7 (USB-C fiş gövdesi için duvar cebi). <https://github.com/crimpdeq/crimpdeq-case/pull/7>
  Kullanım: açık kaynak bir kutuda fiş gövdesi için duvara cep açılması, gövdenin soket yüzünün 0,3 mm önünde durması (uygulama örneği). Durum: okundu, ikincil (V2.10); PR'daki 12,85 × 7,0 mm zarf güncellemesi birincil kaynakta doğrulanmadı ([M36] notu).
- **[M40]** GCT — *USB4725 USB Type-C IP67 rating connector* (DigiKey ürün tanıtımı). <https://www.digikey.co.za/en/product-highlight/g/gct/usb4725-usb-type-c-with-ip67-rating-connector>
  Kullanım: sızdırmaz kart konnektörünün panel deliğine arkadan girmesi; panel contası %30–40 sıkışır, panel ile konnektör gövdesi arasında en az 0,45 mm kalır (PORT-INSERT-SLIDE uygulama örneği). Durum: arama özetinden (V2.10); veri sayfası açılmadı.
- **[M41]** Assmann WSW — *Waterproof connectors* eğitimi (DigiKey ürün eğitim modülü). <https://www.digikey.com/es/ptm/a/assmann-wsw-components/waterproof-connectors/tutorial?slide=13>
  Kullanım: su geçirmez konnektör panel deliğine arkadan girer, önden somunla sıkılır; conta flanş ile panel arasında kalır (PORT-INSERT-SLIDE uygulama örneği). Durum: arama özetinden (V2.10).
- **[M42]** Bulgin — *PX0845 rear panel mount sealed USB* (L-com ürün sayfası). <https://www.l-com.com/px0845-series-rear-panel-mount-usb-connector-sealed-b-socket-front-panel-pcb-mount-contacts-px0845-b>
  Kullanım: arka panelden takılan, kart pinli sızdırmaz USB: kart konnektörü duvara içeriden yaklaştırılarak takılır (PORT-INSERT-SLIDE uygulama örneği). Durum: arama özetinden (V2.10).
- **[M43]** Tom's Hardware ve TechRadar — anakart takma kılavuzları. <https://www.tomshardware.com/uk/pc-components/motherboards/how-to-install-a-motherboard>, <https://www.techradar.com/news/computing-components/motherboards/how-to-install-a-motherboard-910443>
  Kullanım: G/Ç portlu kartın portlar arka panelden geçecek şekilde eğik sokulup standoff'lara indirilmesi; takma yolunun yaygın uygulaması (Ikra eğik sokmayı modellemez, kaydırmayı modeller; §11). Durum: arama özetinden (V2.10).
- **[M44]** Hammond Manufacturing — *1455 ve 1457 ekstrüzyon alüminyum kutular*. <https://www.hammfg.com/1455>, <https://www.hammfg.com/1457.htm>
  Kullanım: kartın iç raylara kaydırılarak takılması, konnektörlerin uç panellerden çıkması (PORT-INSERT-SLIDE). Durum: arama özetinden (V2.10).
- **[M45]** TE Connectivity — *DEUTSCH PCB enclosures and headers*. <https://te.com/en/products/connectors/automotive-connectors/intersection/deutsch-pcb-enclosures-and-headers.html>
  Kullanım: kartın kutuya kaydırılıp başlık ile kutu kilitlenene kadar itilmesi (kaydırarak takmanın endüstriyel örneği, PORT-INSERT-SLIDE). Durum: arama özetinden (V2.10).
- **[M46]** XMB Seal — *How to calculate rubber seal compression force* (Lindley 1967 bağıntısı ve örnek hesap; ikincil kaynak). <https://www.xmbestseal.com/info/how-to-calculate-rubber-seal-compression-force-103529791.html>
  Kullanım: O-ring'in birim boydaki tepkisi q = E_s·d·(1,25·ε^1,5 + 50·ε^6) (IP-CLAMP-PITCH, `web/js/ipcalc.js`, §9.2). Durum: V2.11 literatür taramasından (IP65-LITERATUR §9); özgün makale (P. B. Lindley, *Compression characteristics of laterally unrestrained rubber O-rings*, J. IRI, 1967) okunamadı. Mertebesi Parker'ın 0,070" kesit grafiğiyle karşılaştırıldı (IP65-LITERATUR §3.2, §7).
- **[M47]** Wikipedia — *Shore durometer* (Gent bağıntısı). <https://en.wikipedia.org/wiki/Shore_durometer>
  Kullanım: Shore A sertliğinden elastomer modülü E_s = 0,0981·(56 + 7,62336·S) / (0,137505·(254 − 2,54·S)) MPa; 70 Shore A → ≈ 5,5 MPa (IP-CLAMP-PITCH). Durum: V2.11 literatür taramasından (IP65-LITERATUR §9); ikincil kaynak, A. N. Gent'in özgün makalesi okunmadı.
- **[M48]** Apple Rubber — *Seal Design Guide: Seal Compression / Squeeze*. <https://www.applerubber.com/seal-design-guide/operating-environment-factors/seal-compression-squeeze/>
  Kullanım: statik contada izin verilen sıkışma bandı (~%10–40); alt sınırı ε_min %10 (`sealing.json` `squeeze_min`; IP-CLAMP-PITCH). Durum: V2.11 literatür taramasından (IP65-LITERATUR §3.1, §9); kural metniyle birebir karşılaştırılmadı.
- **[M49]** Marco Rubber — *O-Ring Gland General Design Considerations* (PDF). <https://www.marcorubber.com/downloads/Marco-O-Ring-Gland-General-Design-Considerations.pdf>
  Kullanım: yüz contasında önerilen sıkıştırma %20–30 ([M1] ile aynı aralık; §9.2 conta tablosu). Yalnızca TASARIM-ALGORITMASI.md'de; katalogda kaynak değil. Durum: V2.11 literatür taramasından (IP65-LITERATUR §3.1, §9); kural metniyle birebir karşılaştırılmadı.
- **[M50]** Wevolver / Jiga — *Designing a Waterproof Enclosure: A Simple Guide*. <https://www.wevolver.com/article/designing-a-waterproof-enclosure-a-simple-guide>
  Kullanım: su geçirmez kutunun genel ilkeleri (tek ve sürekli conta halkası, köşe radyüsü, düz oturma yüzeyi; IP-PORT-USAGE) ve plastik el cihazında bağlantı elemanları arası en çok ~35 mm pratiği (IP-CLAMP-PITCH'in FDM sonucuyla karşılaştırma, §9.2). Durum: V2.11 literatür taramasından (IP65-LITERATUR §3.1, §3.2, §9); kural metniyle birebir karşılaştırılmadı.
- **[M51]** icotek — *KEL-FG-ER* (önceden fişlenmiş kablo için bölünebilen kablo girişi; ürün sayfası). <https://www.icotek.com/en/products/cable-entry-systems/kel-fg-er>
  Kullanım: fişi rakordan geçmeyen kabloda bölünebilen kablo girişi (IP-PLUG-ZONE; malzeme listesi ve montaj notu). Durum: V2.11 literatür taramasından (IP65-LITERATUR §3.3, §9); kural metniyle birebir karşılaştırılmadı.
- **[M52]** Phoenix Contact — *CES kablo girişi sistemi* (Mouser tanıtım sayfası). <https://www.mouser.in/new/phoenix-contact/PhoenixCES/>
  Kullanım: [M51] ile aynı (fişli kablo için kablo girişi). Durum: V2.11 literatür taramasından (IP65-LITERATUR §3.3, §9); kural metniyle birebir karşılaştırılmadı.
- **[M53]** Polycase — *How to calculate temperature rise inside enclosures*. <https://www.polycase.com/techtalk/aluminum-enclosures/how-to-calculate-temperature-rise-inside-enclosures.html>
  Kullanım: kapalı kutuda sıcaklık artışı bağıntısı ([M15] ile birlikte; IP-THERMAL). Durum: V2.11 literatür taramasından (IP65-LITERATUR §3.5, §9); kural metniyle birebir karşılaştırılmadı.
- **[M54]** AIM Processing — *4 Tips for Waterproofing Electronic Enclosures*. <https://www.aimprocessing.com/blog/4-tips-for-waterproofing-electronic-enclosures>
  Kullanım: her delik, vida, konnektör ve rakor bir sızıntı yoludur, sayıları en aza indirilir (IP-PORT-USAGE varsayılanı: en az penetrasyon). Durum: V2.11 literatür taramasından (IP65-LITERATUR §3.3, §9); kural metniyle birebir karşılaştırılmadı.
- **[M55]** Bud Industries — *Selecting an IP67 Enclosure for Outdoor Electronics Applications* (2026). <https://www.budind.com/blog/2026/04/selecting-an-ip67-enclosure-for-outdoor-electronics-applications/>
  Kullanım: [M54] ile aynı. Durum: V2.11 literatür taramasından (IP65-LITERATUR §3.3, §9); kural metniyle birebir karşılaştırılmadı.
- **[M56]** SD Association — microSD kart ölçüsü (SD Physical Layer Specification, mekanik bölüm: microSD 11 × 15 × 1,0 mm).
  Kullanım: `plugs.json` `sd` satırı (w 11, h 1, len 15; `v: false`): microSD açıklığı kart kesitine göre açılır, kartın kavranabileceği derinlik 15 − 10 = 5 mm (PORT-PLUG-REACH; kavrama payı varsayım). Durum: yaygın standart ölçüsü (spec §4.3 tablosu); belge bu sürümde açılmadı, bağlantı verilmedi (V2.11).
- **[M57]** MOKO Technology — *A Complete Guide to PCB Mounting Holes* (W. Li, 11 Mayıs 2026). <https://www.mokotechnology.com/guide-to-pcb-mounting-holes/>
  Kullanım: kart en az üç delikten tutulur; üç noktalı tutma mekanik gerilmeyi eşit dağıtır, kartın oynamasını ve titreşimini önler; delikler kuvveti eşit dağıtacak biçimde, özellikle köşelere ve ağır bileşenlerin çevresine yerleştirilir (FAS-HOLE-SPREAD, V2.14). Yayılım ve en dar genişlik eşikleri (0,25) kaynaktan değil, proje varsayımıdır (V). Durum: doğrulandı (V2.14; sayfa okundu, üç delik ve kuvvetin eşit dağılımı maddeleri kural metniyle karşılaştırıldı; eşik vermez).
- **[M58]** Bivar — *Light Pipe, 3.5mm, IP67: PLTR2-XXX-PRX* müşteri çizimi rev. F (PDF). <https://www.bivar.com/parts_content/Datasheets/PLTR2-XXX-PRX.pdf>
  Kullanım: contalı (IP67) ışık borusunun kapak geçişi: panel deliği Ø3,30 +0,05/−0,03 mm, panel kalınlığı 1,19–2,36 mm, conta dışta başın altında, içte pul ve M3 × 0,5 naylon somun (Ø7); standart boylar (IP-PANEL-PASS, `panel-parts.json` `lightpipe-ip67`, V2.20). Durum: doğrulandı (V2.20; çizim kullanıcı izniyle indirilip okundu, değerler panel elemanı satırıyla karşılaştırıldı).
- **[M59]** Schneider Electric — *IP rating: second characteristic numeral 7 or 8 and water jets* (SSS FAQ000208326). <https://www.se.com/za/en/faqs/FAQ000208326/>
  Kullanım: IEC 60529'da daldırma sınıfı (7, 8) su jetini (5, 6) kapsamaz; ikisini birden karşılayan parça çift kodlanır (ör. IP66/IP67). Contalı geçişin sınıfı kutunun seviyesini kapsamıyorsa uyarı (IP-PANEL-PASS, V2.20). Durum: arama özeti (V2.20; sayfa açılmadı); IEC 60529 metniyle ayrıca karşılaştırılmadı ([N6]).

## Anten ve RF

- **[R1]** Espressif Systems — *ESP Hardware Design Guidelines (ESP32): PCB Layout Design*. <https://docs.espressif.com/projects/esp-hardware-design-guidelines/en/latest/esp32/pcb-layout-design.html>
  Kullanım: kutu içinde anten çevresinde tüm yönlerde ≥ 15 mm (RF-KEEPOUT-METAL; `design.js`'teki sabit değer); taşan anteni kutuya alma (PORT-ENCLOSED); anten yerleşimi; son ürün testi (RF-DETUNE). Durum: 15 mm doğrulandı, yerleşim ve test maddeleri kontrol edilmedi.
- **[R2]** Espressif Systems — *ESP Hardware Design Guidelines (ESP32-S3): PCB Layout Design*. <https://docs.espressif.com/projects/esp-hardware-design-guidelines/en/latest/esp32s3/pcb-layout-design.html>
  Kullanım: kart kenarında anten yerleşimi. Durum: kontrol edilmedi.
- **[R3]** Microchip — *PIC32CX-BZ2 and WBZ45 Family Data Sheet: Module Placement Guidelines*. <https://onlinedocs.microchip.com/oxy/GUID-BF0CC5BA-1C78-4CCE-9C55-E847CB1F91C0-en-US-5/GUID-4DA5C0BD-495A-4865-8E33-07EA41067338.html>
  Kullanım: genel 10 mm, metal aralayıcılar için 31,75 mm. Durum: doğrulandı.
- **[R4]** Digi International — *Design notes for PCB antenna devices*. <https://docs.digi.com/resources/documentation/Digidocs/90002002/Reference/r_design_notes_pcb.htm>
  Kullanım: metal parçalarla antenin arasında 25,4 mm; anten kenarında engel olmaması (RF-METAL-BODY ve RF-MAGNETIC'te ikincil kaynak). Durum: kontrol edilmedi.
- **[R5]** Infineon (Cypress) — *AN91445 Antenna Design and RF Layout Guidelines*. <https://www.infineon.com/dgdl/Infineon-AN91445_Antenna_Design_and_RF_Layout_Guidelines-ApplicationNotes-v09_00-EN.pdf>
  Kullanım: plastik kasada 2,4 GHz'de 100–200 MHz kayma; eşleştirme devresi. Durum: kayma ve toprak boşluğu maddeleri doğrulandı, diğerleri kontrol edilmedi.
- **[R6]** Würth Elektronik — *ANP057 WE-MCA Multilayer Chip Antenna Placement & Matching*. <https://www.we-online.com/components/media/o139357v410%20ANP057a_WE-MCA%20Multilayer%20Chip%20Antenna%20Placement%20%26%20Matching_EN.pdf>
  Kullanım: çip antenin üstünde ya da altında metal için > 6 mm. Durum: doğrulandı.
- **[R7]** Texas Instruments — *Antenna Impedance Measurement and Matching* (SWRA726). <https://ti.com/lit/swra726>
  Kullanım: 868 MHz kayma örneği; kaymanın ölçülmesi gerekliliği (RF-DETUNE). Durum: doğrulandı (metal yüzeye yerleştirme maddesi kontrol edilmedi).
- **[R8]** Taoglas — *APN-11-8-004/C Flexible PCB Antenna with Cable*. <https://www.taoglas.com/wp-content/uploads/pdf/APN-11-8-004.C.pdf>
  Kullanım: metalden ≥ 20 mm (en az 4 mm); 2–3 mm ABS ayar koşulu; karbon siyahı ve naylon uyarısı (RF-LOSSY-MATERIAL'de not; denetim yalnızca karbon elyaf dolgulu malzemelerde); iletken gövdede dış anten (RF-METAL-BODY); kablo uzunluğu ve döngü (PNL-RF-CABLE). Durum: doğrulandı; bazı aralıklar başka Taoglas belgelerine ait olduğundan düzeltildi.
- **[R9]** Taoglas — *Guidelines for achieving highest RF performance and passing select regulatory approvals for cellular devices with internal antennas* (white paper). <https://www.taoglas.com/assets/whitepapers/Guidelines-for-achieving-highest-RF-performance-and-passing-select-regulatory-approvals-for-cellular-devices-with-internal-antennas-White-Paper.pdf>
  Kullanım: hücresel antende 20 mm metal mesafesi; TRP/TIS hedefleri. Durum: doğrulandı.
- **[R10]** Taoglas — *Antenna Integration Application Note* (nRF9160 ile Taoglas antenleri). <https://www.taoglas.com/datasheets/NordicApplicationNote.pdf>
  Kullanım: anten verimi ve geri dönüş kaybı hedefleri. Durum: doğrulandı.
- **[R11]** Taoglas — *APN-12-8-002/B GPS Patch Integration Application Note*. <https://www.taoglas.com/wp-content/uploads/pdf/TAOGLAS-GPS-Patch-Antenna-Integration-Application-NoteAPN-12-8-002.B.pdf>
  Kullanım: pasif GNSS yama çevresinde 4–10 mm; yama boyutuna göre bant genişliği. Durum: doğrulandı.
- **[R12]** u-blox — *GNSS antennas: RF design considerations for u-blox GNSS receivers* (UBX-15030289). <https://content.u-blox.com/sites/default/files/products/documents/GNSS-Antennas_AppNote_%28UBX-15030289%29.pdf>
  Kullanım: gerçekçi ekranlama 30–40 dB; GNSS ile hücresel verici arasında ≥ 40 dB yalıtım. Durum: doğrulandı (40 dB değeri doğrulama sırasında bu kaynaktan alındı).
- **[R13]** u-blox — *SAM-M10Q Integration manual* (UBX-22020019). <https://content.u-blox.com/sites/default/files/documents/SAM-M10Q_IntegrationManual_UBX-22020019.pdf>
  Kullanım: GNSS yama modülünde kapak ≥ 5 mm, yüksek bileşen ve modül kenarı ≥ 10 mm. Durum: doğrulandı.
- **[R14]** Antenova — *Techniques to integrate an antenna on a metal surface*. <https://www.antenova.com/techniques-to-integrate-an-antenna-on-a-metal-surface>
  Kullanım: metal yüzeye mesafe kademeleri ve 3–10 dB kayıp (RF-KEEPOUT-METAL); RF penceresi ≥ λ0/2 (RF-METAL-BODY). Durum: doğrulandı.
- **[R15]** K. Armstrong — *Design Techniques for EMC, Part 4: Shielding (Screening), part 1* (EMC Journal; KEK kopyası). <https://www-esys.kek.jp/r-and-d/emc/keitharmstrong/design-techniques-for-emc-part-4-shielding-screening-part-1/@@download/file/EMC%20Compliance%20Club4-1.pdf>
  Kullanım: açıklık boyutu ve ekranlama; vida aralığının açıklık sayılması; dalga kılavuzu kesim frekansı. Durum: doğrulandı (yazar bağıntıları kaba yaklaşım olarak niteler).
- **[R16]** Johanson Technology — *Understanding Chip Antennas Handbook*. <https://johansontechnology.com/docs/4565/johanson-antenna-handbook.pdf>
  Kullanım: anten üstünde iletken malzeme, metalik boya ve karbon elyaf yasağı (RF-LOSSY-MATERIAL); anten yakınında metal ve manyetik parça (RF-MAGNETIC). Durum: kontrol edilmedi.
- **[R17]** Texas Instruments — *AN058 Antenna Selection Guide* (SWRA161B). <https://ti.com/lit/swra161>
  Kullanım: bant boyunca S11 ≤ −10 dB; su şişesiyle el benzetimi. Durum: kontrol edilmedi.
- **[R18]** Pasternack — *PE4354 SMA Male Bulkhead Mount Connector* veri sayfası. <https://pasternack.com/images/ProductPDF/PE4354.pdf>
  Kullanım: önden takılan SMA için D delik ve panel kalınlığı. Durum: doğrulandı.
- **[R19]** Würth Elektronik — *WR-SMA PCB THT Jack Rear Mount Bulkhead 60312042641504* veri sayfası. <https://www.we-online.com/components/products/datasheet/60312042641504.pdf>
  Kullanım: arkadan takılan SMA için panel deliği ve kalınlığı. Durum: doğrulandı.
- **[R20]** Hirose Electric — *U.FL Series* katalogu (Digi-Key kopyası). <https://mm.digikey.com/Volume0/opasdata/d220001/medias/docus/8850/PdfFile_828479.pdf>
  Kullanım: takılı U.FL fiş yüksekliği; V2.19.3'ten beri antensiz kartta u.FL'nin duvar ya da kapak açıklığından dış antene bağlanmadığı gerekçesinde (RF-METAL-BODY: takılı yükseklik en çok 2,5 mm; kart içi bağlantı olduğu varsayımdır, V). Durum: doğrulandı (yükseklik).
- **[R21]** TE Connectivity — *UMCC cable assemblies* veri sayfası (üçüncü taraf kopyası, DESY). <https://www.zeuthen.desy.de/~sulanke/Projects/ICECUBE/mDOM/PMT_base/datasheets/cable_assembly_UMCC_TE.pdf>
  Kullanım: 1,13 mm koaksiyelde bükme yarıçapı. Durum: doğrulandı.
- **[R22]** Professional Plastics — *Electrical Properties of Plastic Materials*. <https://www.professionalplastics.com/professionalplastics/content/downloads/ElectricalPropertiesofPlastics.pdf>
  Kullanım: 1 MHz dielektrik sabitleriyle malzeme sıralaması. Durum: kontrol edilmedi.
- **[R23]** Journal of Microwaves, Optoelectronics and Electromagnetic Applications (SciELO) — *Characterization of the Dielectric Properties of 3D Printing Filaments Using Cavity Perturbation Technique for 5G Applications*. <https://www.scielo.br/j/jmoea/a/LfyhQSc9nZZzpRwtYbKCTNs/?lang=en>
  Kullanım: FDM dolgu oranına göre dielektrik sabiti. Durum: kontrol edilmedi.
- **[R24]** Kablosuz yonga ve modül aile adları (üreticilerin ürün hatları; iç mühendislik notu).
  Kullanım: RF parçasının adından tanınması (`design.js` `RF_FAMILY`): Espressif ESP32/ESP8266 ve WROOM/WROVER, Infineon CYW43, Broadcom BCM43, Nordic nRF24/51–54/70/91, TI CC1101/CC13xx/CC25xx/CC26xx/CC32xx ve WL18xx, Semtech SX126x/SX127x ve LLCC68, HopeRF RFM, Digi XBee, ST STM32WB/WL, Silicon Labs EFR32, Realtek RTL87xx, Microchip ATWINC; genel sözcükler WLAN, wireless, Zigbee (RF-METAL-BODY, RF-KEEPOUT-METAL, RF-LOSSY-MATERIAL). Örnekler: Pico W veri sayfası kablosuz yongayı "CYW43439" diye [B1], Olimex ESP32-EVB kart dosyası modülü "ESP32-WROOM-32E" diye adlandırır [B3]. Durum: **varsayım (V)**; liste eksik kalabilir (adından tanınmayan radyo için iletken gövdede bilgi verilir) ya da radyosuz bir aile üyesini RF sayabilir (ör. ESP32-P4).
- **[R25]** GCT — *Demystifying Coaxial Micro Connector Intermatability – Hirose U.FL and I-PEX MHF*. <https://gct.co/rf-products/demystifying-coaxial-micro-connector-intermatability-hirose-ufl-ipex-mhf>
  Kullanım: panel RF konnektörünün pigtail ucunun karttaki konnektöre takılması: u.FL ile I-PEX MHF I birbirine takılır (GCT ve I-PEX'in sekiz testlik karşılaştırması) (PNL-RF-CABLE, RF-METAL-BODY; `design.js` `rfOutputFamily`). Daha küçük kuşakların (W.FL, MHF II/III/4) u.FL fişine uymaması, SMA kılıflı diyotun (D_SMA) ayrılması ve birden çok uyumlu çıkışta boştaki ilkinin seçilmesi **varsayım (V)**. Durum: doğrulandı (sayfa metni okundu).

## Algoritma ve raporlama

Bu gruptaki kaynaklar sayısal eşik değil, yöntem ve sunum ilkesi için kullanılır. Doğrulayıcı bu gruptaki maddeleri ayrıca kontrol etmedi.

- **[A1]** KiCad projesi — *KiCad 8.0 PCB Editor* kılavuzu (Design Rule Checker, Violation Severity, Custom Design Rules, DRC report). <https://docs.kicad.org/8.0/en/pcbnew/pcbnew.html>
  Kullanım: kimlikli ve seviyeli kural kataloğu; özgül kuralın kazanması; tek bulgunun hariç tutulması; rapor.
- **[A2]** Altium — *Defining, Scoping & Managing PCB Design Rules*. <https://www.altium.com/documentation/altium-designer/pcb/defining-scoping-managing-design-rules>
  Kullanım: kural kapsamı ve önceliği; çevrimiçi (parametrik) ve toplu (katı model) denetim ayrımı.
- **[A3]** OpenJS Foundation — *ESLint: Custom Rules*. <https://eslint.org/docs/latest/extend/custom-rules>
  Kullanım: otomatik düzeltme ile öneri ayrımı; en çok 10 düzeltme turu; turda tek düzeltme.
- **[A4]** OpenJS Foundation — *ESLint: Circular fixes detected*. <https://eslint.org/docs/head/use/troubleshooting/circular-fixes>
  Kullanım: salınım algılama ve çatışan kural çiftinin raporlanması.
- **[A5]** Y. Gil, E. Melz — KAW96, propose-and-revise bilgi rolleri (Calgary Üniv. KSI). <https://ksi.cpsc.ucalgary.ca/KAW/KAW96/gil/node3.html>
  Kullanım: öner ve düzelt şeması; düzeltmelerin ihlale katkı veren parametrelerle sınırlanması.
- **[A6]** Z. Zdrahal, E. Motta — KAW96, *Improving competence by integrating case-based reasoning and heuristic search*. <https://ksi.cpsc.ucalgary.ca/KAW/KAW96/zdrahal/cbr.html>
  Kullanım: açgözlü onarımın sınırı (VT denemeleri); adayların maliyet sırasıyla denenmesi.
- **[A7]** S. Marcus, J. Stout, J. McDermott — *VT: An Expert Elevator Designer That Uses Knowledge-Based Backtracking* (AI Magazine; AITopics özeti). <https://aitopics.org/doc/journals:AA86382B>
  Kullanım: katalogun yakınsama açısından statik denetimi (sonraki aşama).
- **[A8]** B. Chandrasekaran — *Design Problem Solving: A Task Analysis* (AI Magazine 11(4), 1990; AITopics özeti). <https://aitopics.org/doc/journals:70DAAE67>
  Kullanım: her alt probleme uygun çözüm yöntemi.
- **[A9]** Wikipedia — *Design structure matrix*. <https://en.wikipedia.org/wiki/Design_structure_matrix>
  Kullanım: bağımlılık blokları (B1, B2, B3) ve yırtma.
- **[A10]** Wikipedia — *Data-flow analysis*. <https://en.wikipedia.org/wiki/Data-flow_analysis>
  Kullanım: tek yönlü adımlarla sabit noktaya ulaşma benzetmesi.
- **[A11]** Wikipedia — *Min-conflicts algorithm*. <https://en.wikipedia.org/wiki/Min-conflicts_algorithm>
  Kullanım: sözlük sıralı ihlal skoru.
- **[A12]** A. Borning, B. Freeman-Benson, M. Wilson — *Constraint Hierarchies* (1992; Washington Üniv.). <https://constraints.cs.washington.edu/theory/hierarchies-92.html>
  Kullanım: katı ve yumuşak kural ayrımı.
- **[A13]** OASIS SARIF TC — *SARIF 2.1.0 JSON schema* (SchemaStore kopyası). <https://www.schemastore.org/sarif-2.1.0.json>
  Kullanım: bulgu şeması; "geçti" türü; gerekçeli muafiyet.
- **[A14]** GitHub Docs — *SARIF support for code scanning*. <https://docs.github.com/en/code-security/reference/code-scanning/sarif-files/sarif-support>
  Kullanım: mesajın ilk cümlesinin tek başına anlaşılır olması; denetimin kesinlik derecesi.
- **[A15]** Protolabs — *Design Tip: Navigating Manufacturing Analysis*. <https://www.protolabs.com/resources/design-tips/navigating-manufacturing-analysis/>
  Kullanım: gerekli ve öneri niteliğindeki değişikliklerin sabit anlamı.
- **[A16]** Protolabs — *Help Center: Manufacturing Analysis*. <https://protolabs.com/help-center/manufacturing-analysis>
  Kullanım: öneriye üç yönlü yanıt.
- **[A17]** Protolabs — *Design Tip: Navigating ProtoQuote*. <https://www.protolabs.com/resources/design-tips/navigating-protoquote/>
  Kullanım: açık zorunlu değişiklik varken tasarıma "nihai" denmemesi.
- **[A18]** Fictiv — *DFM report help*. <https://www.fictiv.com/?p=20808>
  Kullanım: yeşil, turuncu, kırmızı sonuçlar; konuya göre gruplama.
- **[A19]** Fictiv — *Design validation that's disrupting injection molding*. <https://www.fictiv.com/articles/design-validation-thats-disrupting-injection-molding>
  Kullanım: otomatik incelemenin mühendis incelemesiyle tamamlanması.
- **[A20]** Siemens Digital Industries Software — *NX Tips & Tricks: DFM Advisor*. <https://blogs.sw.siemens.com/nx-design/nx-tips-tricks-dfm-advisor/>
  Kullanım: geçen denetimlerin de listelenmesi; denetim başına belge sayfası.
- **[A21]** Dassault Systèmes — *SOLIDWORKS Tech Tip: Using DFMXpress*. <http://blogs.solidworks.com/products/solidworks/solidworks-tech-tip-using-dfmxpress>
  Kullanım: süreç başına kural grupları.
- **[A22]** Autodesk — *DFM help: Wall thickness*. <https://help.autodesk.com/cloudhelp/2015/ENU/DFM/files/GUID-CFC1BEF6-FD8D-4A66-9D16-5A6BBFEA7BBA.htm>
  Kullanım: gerçekleşen geometrinin denetimi (GEO-TREAT, GEO-BUILD; katı model sonrası inceleme); et kalınlığı haritası (sonraki aşama).
- **[A23]** Altium Resources — *Design for Manufacturing and Assembly (DFM/A) or Predictive Engineering*. <https://resources.altium.com/p/design-manufacturing-and-assembly-dfma-or-predictive-engineering>
  Kullanım: maliyetin %75–85'inin tasarımda belirlenmesi; uygulanamayan kenar işleminin ve özelliğin raporlanması gerekçesi (GEO-TREAT, GEO-BUILD).
- **[A24]** Nielsen Norman Group — *Error-Message Guidelines*. <https://www.nngroup.com/articles/error-message-guidelines/>
  Kullanım: mesaj dili; rengin tek başına kullanılmaması; kalıcı pencerenin yalnızca engelleyici durumda kullanılması.
- **[A25]** Nielsen Norman Group — *10 Usability Heuristics for User Interface Design*. <https://www.nngroup.com/articles/ten-usability-heuristics/>
  Kullanım: döngü durumunun görünür olması; düzeltmelerin geri alınabilmesi.
- **[A26]** Nielsen Norman Group — *Progressive Disclosure*. <https://www.nngroup.com/articles/progressive-disclosure/>
  Kullanım: raporun en çok iki kademeli sunumu.
- **[A27]** Wikipedia — *Design rationale*. <https://en.wikipedia.org/wiki/Design_rationale>
  Kullanım: karar kaydı.
- **[A28]** Boothroyd Dewhurst, Inc. — *Part Consolidation*. <https://www.dfma.com/resources/part-consolidation.asp>
  Kullanım: DFA en az parça sayısı testi (sonraki aşama).
- **[A29]** Wikipedia — *Best-first search* (J. Pearl, *Heuristics*, 1984 tanımıyla). <https://en.wikipedia.org/wiki/Best-first_search>
  Kullanım: anında tasarımda en umut verici adayın önce genişletilmesi (§6.10). Durum: tanım kaynakta okundu (V2.5).
- **[A30]** Wikipedia — *Branch and bound* (A. Land, A. Doig, 1960). <https://en.wikipedia.org/wiki/Branch_and_bound>
  Kullanım: çözüm bulunduktan sonra daha iyi sonuç veremeyecek dalların budanması (§6.10). Durum: tanım kaynakta okundu (V2.5).
- **[A31]** Wikipedia — *Lexicographic optimization*. <https://en.wikipedia.org/wiki/Lexicographic_optimization>
  Kullanım: hata, uyarı ve karar bedelinin öncelik sırasıyla karşılaştırılması (§6.10). Durum: tanım kaynakta okundu (V2.5).
- **[A32]** Wikipedia — *Design for assembly* (Boothroyd–Dewhurst yöntemi). <https://en.wikipedia.org/wiki/Design_for_assembly>
  Kullanım: yukarıdan takma ve en az yön değişimi ilkesi; kaydırarak takma tek ek hareket ekler (PORT-INSERT-SLIDE, [M24] ile birlikte). Durum: arama özetinden (V2.10).
- **[A33]** S. Zilberstein — *Using Anytime Algorithms in Intelligent Systems*, AI Magazine 17(3), 1996.
  Kullanım: anytime arama: taban bütçe bitince en iyi aday hâlâ hata içeriyorsa Anında tasarım en çok 800 hesap daha sürer (`INSTANT_EXTEND`, §6.10). Durum: yalnızca atıf; makale bu sürümde açılmadı, bağlantı verilmedi (V2.11).

## Geometri çekirdeği

Bu kaynaklar katı model denetiminde (geometri incelemesi) kullanıldı; doğrulayıcı ayrıca kontrol etmedi. replicad 1.2.1 API'si ayrıca paketin dağıtım tiplerinden (replicad.d.ts) okundu.

- **[G1]** replicad — *Modifications* (fillet, chamfer, shell, bulucular) eğitimi. <https://replicad.xyz/docs/tutorial-overview/modifications>
  Kullanım: kenar işlemi çağrıları ve kenar seçimi.
- **[G2]** Open CASCADE forumu — *BRepFilletAPI_MakeFillet crash StdFail_NotDone*. <https://dev.opencascade.org/content/brepfilletapimakefillet-crash-stdfailnotdone-brepapi-command-not-done>
  Kullanım: boolean sonrası radyüs hataları; işlem sırası ve geri düşüş gerekçesi.
- **[G3]** Open CASCADE hata izleyicisi — kayıt 33877. <https://tracker.dev.opencascade.org/view.php?id=33877>
  Kullanım: radyüs işleminin yarıçapa duyarlılığı.

## Arayüz, erişilebilirlik ve dosya biçimi (V2.7)

Bu kaynaklar V2.7 arayüz yenilemesinde denetim davranışı, kontrast ve indirilen ZIP dosyasının biçimi için okundu. DFM kurallarına ve hesaplara girmez. Okumada uygulamayla çelişen noktalar yayından önce düzeltildi; "Durum" alanı hangisinin düzeltildiğini yazar.

- **[U1]** W3C WAI — *ARIA Authoring Practices Guide (APG): Radio Group Pattern*. <https://www.w3.org/WAI/ARIA/apg/patterns/radio/>
  Kullanım: Temel / Gelişmiş seçimi ve 2. adımdaki seçim grupları. Gruplar radiogroup rolünde ve adlıdır, düğmelerde aria-checked vardır, sekme sırası dolaşandır: Tab gruba seçili düğmeden girer, oklar odağı taşır ve seçer, sondan başa döner. Durum: okundu (V2.7). Uygulama desene uyar; Home ve End desende yoktur, ek olarak ilk ve son düğmeyi seçer.
- **[U2]** W3C WAI — *APG: Menu Button Pattern* ve *Menu and Menubar Pattern*. <https://www.w3.org/WAI/ARIA/apg/patterns/menu-button/> , <https://www.w3.org/WAI/ARIA/apg/patterns/menubar/>
  Kullanım: "Diğer dosyalar", dosya, tema ve dar ekran menüleri. Düğmede aria-haspopup, aria-expanded ve aria-controls bulunur. Enter, Boşluk ve Aşağı ok menüyü açıp ilk öğeye, Yukarı ok son öğeye gider. Escape menüyü kapatıp odağı düğmeye döndürür, Tab menüyü kapatır. Durum: okundu (V2.7), düzeltildi. Desendeki "kapalı menü öğeleri odaklanabilir ama etkinleştirilemez" notu uygulamayla çelişiyordu; menü öğeleri artık disabled yerine aria-disabled taşır.
- **[U3]** W3C — *Web Content Accessibility Guidelines (WCAG) 2.2*, başarı ölçütü 1.4.3 Kontrast (En Az), AA. <https://www.w3.org/TR/WCAG22/#contrast-minimum>
  Kullanım: metin kontrastı en az 4,5:1; büyük metinde en az 3:1, etkin olmayan bileşenler muaf. Durum etiketi tonları, kontrol listesi satırları, çipler ve alt çubuk iki temada ölçüldü. Durum: okundu (V2.7).
- **[U4]** W3C — *WCAG 2.2*, başarı ölçütü 2.4.11 Odak Gizlenmez (En Az), AA; *Understanding SC 2.4.11* (C43 tekniği, F110 hatası). <https://www.w3.org/TR/WCAG22/#focus-not-obscured-minimum> , <https://www.w3.org/WAI/WCAG22/Understanding/focus-not-obscured-minimum.html>
  Kullanım: adım panelinin yapışık alt çubuğu, odaklanan öğeyi tümüyle örtmemeli. Panelde alt çubuğun ölçülen yüksekliği kadar `scroll-padding-bottom` kullanılır (C43). Durum: okundu (V2.7). Uygulama C43'ü zaten kullanıyordu.
- **[U5]** PKWARE — *APPNOTE.TXT .ZIP File Format Specification*, sürüm 6.3.10 (1 Kasım 2022). <https://pkware.cachefly.net/webdocs/casestudies/APPNOTE.TXT>
  Kullanım: `zip.js` sıkıştırmasız ZIP yazıcısı. Okunan bölümler:
  - yerel dosya başlığı (4.3.7), merkez dizin (4.3.12), merkez dizin sonu (4.3.16);
  - CRC-32 (4.4.7): 0xFFFFFFFF ile başlar, sonda tümleyeni alınır;
  - MS-DOS tarih ve saat (4.4.6);
  - UTF-8 ad bayrağı (4.4.4 bit 11, Ek D);
  - ad kuralları (4.4.17.1).

  Durum: okundu (V2.7), düzeltildi. İki çelişki giderildi:
  - "Gereken sürüm" store için 1.0 olmalı (4.4.3.1); önce 2.0 yazılıyordu. "Yapan sürüm" 6.3 (MS-DOS) oldu.
  - ZIP içi adlarda ters bölü olmamalı (4.4.17.1); önce kart dosyasının adından gelebiliyordu.

## Standartlar ve iç mühendislik notları

Katalogda bağlantısız anılan standartlar ve iç notlar. Standart metinleri bu çalışmada okunmadı; değerler kodda iç mühendislik modeli olarak kullanılır (tablolar `web/rules/` ve `fits.js` içindedir). Durum: hepsi kontrol edilmedi.

- **[N1]** VDI 2230 Blatt 1 — yüksek zorlanmalı cıvata bağlantılarının sistematik hesabı (ön yük, sıkma torku). Kullanım: sıkma torku sınırı, pul ve kilit pulu notları (FAS-TORQUE, FAS-WASHER, FAS-LOCK-WASHER, FAS-PLASTIC-SCREW).
- **[N2]** ISO 273 — cıvatalar için geçiş delikleri (ince / orta / kaba seri). Kullanım: geçiş deliği çapları ve vida geçme sınıfı (FAS-SCREW-FIT, MNT-DATA).
- **[N3]** EN 60715 — alçak gerilim şalt düzenlerinin montaj ölçüleri (TS35 rayı). Kullanım: DIN klipsi (MNT-DIN).
- **[N4]** ISO 7045 / ISO 7046 / ISO 7047 / ISO 7048 / ISO 7049 / ISO 7051 / ISO 14580 — vida baş ve boy serileri (Toolbox kütüphanesi). Kullanım: vida tipi ve boyut tanımı, havşa (FAS-TYPE-SIZE, FAS-CSK). V2.1'de eklenen tiplerin tabloları [T1]–[T14]'tedir.
- **[N5]** DIN 974-1 — silindir başlı vidalar için gömme baş oyukları. Kullanım: gömme oyuk (FAS-CBORE).
- **[N6]** IEC 60529 — muhafazaların koruma dereceleri (IP kodu). Kullanım: IP iddiasının testle doğrulanması (IP-TEST); test parametreleri [M2] üzerinden.
- **[N7]** Galvanik seri ve metal çiftleri (DIN EN ISO 8044 terimleri; iç mühendislik notu). Kullanım: alüminyum gövdede metal vida (FAS-GALVANIC).
- **[N8]** Malzeme teknik veri sayfaları (kural dosyası notlarındaki kaynak: HDT, sürekli kullanım sıcaklığı, yoğunluk, çekme dayanımı). Kullanım: `max_service_temp_c` (REQ-TEMP), pano içi sıcaklık (MNT-DIN-HDT), plastik vida (FAS-PLASTIC-SCREW).
- **[N9]** NEMA — *ANSI/IEC 60529-2020 Degrees of Protection Provided by Enclosures (IP Code)*, içindekiler ve kapsam önizlemesi (PDF). <https://webstore.ansi.org/preview-pages/NEMA/preview_IEC+60529+ELRRGBA.pdf>
  Kullanım: IP kodu koruma derecelerini ve deneyleri tanımlar, kutunun yapım kurallarını kapsam dışında bırakır; takma yolu kararı bu yüzden uygulamadan verildi (V2.10, PORT-INSERT-SLIDE). Durum: arama özetinden; PDF açılmadı.
- **[N10]** BEAMA — IP kodu rehberi (PDF). <https://www.beama.org.uk/static/uploaded/40d16894-02a6-40f0-b15e126ffa4f1ccb.pdf>
  Kullanım: IP rehberinin kutu yapımına ve malzeme seçimine rehberlik etmediği ([N9] ile aynı sonuç, V2.10). Durum: arama özetinden; PDF açılmadı.

## Bağlantı elemanı tabloları (Toolbox V2.1)

`web/rules/toolbox/iso-screws.json` içine V2.1'de eklenen tiplerin (ISO 7047, ISO 7048, DIN 7985, ISO 10644, ISO 7051), Pozidriv iz çaplarının (mZ) ve eski DIN karşılıklarının (din, din_note) kaynakları. ISO örnek sayfalarındaki (iTeh) taranmış tablolar okunarak alındı, 2011 baskıları için fasten.it tablolarıyla karşılaştırıldı. Durum: [T1]–[T6] ve [T14] ISO örnek sayfalarıdır, tablo değerleri okundu ve ikinci kaynakla karşılaştırıldı ([T14]'teki Aspen DIN 9021 sayfası tedarikçi verisidir); [T7]–[T13] ikinci kaynak ya da tedarikçi verisidir (Würth DIN-EN-ISO broşürünün Tabelle 2 ve Tabelle 8 değerleri PDF metninden okundu, bazı Würth sayfaları yalnızca arama özetinden görüldü).

- **[T1]** ISO 7047:1994 — yıldız bombeli havşa başlı vidalar (H/Z), örnek sayfa: https://cdn.standards.iteh.ai/samples/13614/380d3cd0adfe41a887be3ba971f0ccc4/ISO-7047-1994.pdf ; kapsam (M1,6–M10, 2011 baskısı): https://www.iso.org/standard/57375.html ; 2011 örnek sayfası (b = l − (k + a)): https://cdn.standards.iteh.ai/samples/57375/7d0f38c9922c413eb66bf84468fb777b/ISO-7047-2011.pdf . Kullanım: dk teorik/gerçek, k, f, rf, uç no., m (H/Z), boy tanımı (bombe boya dahil değil; FAS-CSK). M3 f için ISO değeri 0,7 alındı (fasten.it 0,75 = DIN 966).
- **[T2]** ISO 7048:1998 — yıldız silindir başlı vidalar, örnek sayfa: https://cdn.standards.iteh.ai/samples/13615/c02794ae754c49d79bf60d391ffa088e/ISO-7048-1998.pdf ; 2011 kapsamı (M2,5–M8, baş ISO 1207 ile aynı): https://cdn.standards.iteh.ai/samples/iso/iso-7048-2011/d050c7b8c070436bbaf04bcd25c6129e/iso-7048-2011.pdf . Kullanım: dk, k, uç no. (M3 PH2), m (H/Z), boylar (35 mm 2011 tablosundan).
- **[T3]** ISO 7051:2011 — yıldız bombeli havşa başlı sac vidaları, örnek sayfa: https://cdn.standards.iteh.ai/samples/54048/a93f31981df541ef9e32125db04fe444/ISO-7051-2011.pdf ; 1983 baskısı: https://cdn.standards.iteh.ai/samples/13618/44229a7394b5416c9a8875f87fd4f0db/ISO-7051-1983.pdf ; aynı havşa ISO 7050:2011: https://cdn.standards.iteh.ai/samples/54047/05c26c8a28aa4141812f5e6c5b314364/ISO-7050-2011.pdf . Kullanım: dk, k, f, rf, uç no., m (H/Z), Z izine izin.
- **[T4]** ISO 10644:2009 — vida ve düz pul takımları (kombi vida), örnek sayfa: https://cdn.standards.iteh.ai/samples/44116/23614ba4a8aa4d898a5a895e2e81cc62/ISO-10644-2009.pdf ; 1998 baskısı (tanım örnekleri S1 - N): https://cdn.standards.iteh.ai/samples/18739/521c1daeaaff425da0536d1f5684eb79/ISO-10644-1998.pdf . Kullanım: S3 = ISO 7045 başı, yalnız N/L pul, boy baş altından ölçülür ve pul kalınlığı boya eklenmez (pul boyun içindedir), kapsam yalnızca çelik vidalar (10.9'a kadar) ve 200 HV / 300 HV pullar (madde 1; 8.8'e kadar 200 HV ya da 300 HV), tanım öğeleri (madde 7: standart, vida özellikleri, vida sembolü, pul sembolü, pul sertlik sınıfı; FAS-WASHER). "- H - S3 - N - 200 HV" sırası 2009 madde 7 öğelerinden ve 1998 örneğinden çıkarıldı. A2 kombi vidalar standart dışıdır, katalogda yalnızca 4.8 galvaniz vardır.
- **[T5]** ISO 10673:1998 — vida ve pul takımları için düz pullar (S/N/L), örnek sayfa: https://cdn.standards.iteh.ai/samples/18763/16a1a118133a4b0aa5161e1c887b05bd/ISO-10673-1998.pdf ; fasten.it: https://www.fasten.it/norms/norm/din_en_iso_10673 . Kullanım: kombi vida pulu tip N d1, d2, s.
- **[T6]** ISO 7045:1994 ve ISO 7046-1:1994 örnek sayfaları (H ve Z iz çapı m): https://cdn.standards.iteh.ai/samples/13608/caed16a7f73145ffab7712aa5196142c/ISO-7045-1994.pdf , https://cdn.standards.iteh.ai/samples/13611/15b0d9158085481f8554d9b962dafc70/ISO-7046-1-1994.pdf ; ISO 7045:2011: https://cdn.standards.iteh.ai/samples/57372/fafe91d8504049fc8953281401736c79/ISO-7045-2011.pdf . Kullanım: mZ değerleri; uç no. H ve Z'de aynı.
- **[T7]** fasten.it DIN ve DIN EN ISO norm tabloları (ör. https://www.fasten.it/Norms/Norm/DIN_7985 , https://www.fasten.it/Norms/Norm/DIN_EN_ISO_7047 , https://www.fasten.it/Norms/Norm/DIN_EN_ISO_7048 , https://fasten.it/norms/norm/din_en_iso_7051 , https://www.fasten.it/norms/norm/din_en_iso_10644 ve DIN 965, 966, 84, 85, 963, 912, 7991, 7981, 7982, 7983, 125, 433, 9021, 934, 439-2, 985 sayfaları). Kullanım: 2011 karşılaştırması, DIN → ISO "yerine geçti" satırları, M2–M6 farkları (din_note). fasten.it'in DIN EN ISO 7045 sayfası M3/M5 baş ölçülerinde DIN 7985 değerlerini gösterir; ISO örnek sayfası esas alındı.
- **[T8]** Würth: DINO teknik bölüm 3 (DIN ↔ ISO eşlemesi, "baş ölçüleri değişti" notları): https://prueflabor.wuerth-industrie.com/web/media/en/pictures/wuerthindustrie/technikportal/dinokapitel/Kapitel_03_DINO_techn_Teil.pdf ; DIN-EN-ISO normalizasyon broşürü (DIN 7985 geri çekilmiş, değiştirilebilir): https://prueflabor.wuerth-industrie.com/web/media/de/pictures/wuerthindustrie/unternehmen/download_center/Broschuere_DIN-EN-ISO_Normung_DE.pdf . Kullanım: din alanı, DIN 7985 durumu.
- **[T9]** Westfield Fasteners standart sayfaları: DIN 7985 tablosu https://westfieldfasteners.co.uk/Standards/ScrewBolt-PhilRaPan-M.pdf ; ISO 7047 / DIN 966 boy tanımı https://www.westfieldfasteners.co.uk/Standards/ScrewBolt_PoziRaCsk_M.html ; DIN 912 = ISO 4762 https://westfieldfasteners.co.uk/Standards/ScrewBolt-SHCap-M.html . Kullanım: DIN 7985 k (anma ± tolerans → en büyük), rf, v; bombeli havşada boy tanımı.
- **[T10]** DIN Media: DIN 7985:1990-08 geri çekilmiş, yerine DIN EN ISO 7045:1994-10 https://www.dinmedia.de/de/norm/din-7985/3166488 ; DIN 6900-1 yerine DIN EN ISO 10644 https://www.dinmedia.de/en/standard/din-6900-1/1635208 ; ISO 7380-1'in DIN öncülü yok https://dinmedia.de/en/standard/din-en-iso-7380-1/141435645 . Kullanım: withdrawn alanı, din / din_note.
- **[T11]** boltport / ferrobend DIN 7985 tablosu (k anma/en büyük, rf, v, H ve Z m): https://www.boltport.com.ferrobend.com/standards/din-7985 .
- **[T12]** Kombi vida stokları: A.R.T. SEMS kataloğu https://artcomponents.com/media/static/pdf/Kombischrauben(MZ18-34).pdf ; Bossard BN 1719 https://www.bossard.com/eshop/ch-en/screws-and-bolts-with-internal-drive/phillips-pan-head-assembled-sems-screws-form-h-with-captive-flat-washer-din6902a/p/1719 . Kullanım: ISO 10644 boy serileri (M2,5–M6), malzeme (4.8 galvaniz; tedarikçilerin A2 kombi vidaları ISO 10644 kapsamı dışında kaldığı için katalogda yoktur). M2 boy serisi bulunamadı, M2 tanımlanmadı.
- **[T13]** Keller & Kalmbach veri sayfaları: ISO 7048 M3 (dk 5,5, k 2, H2) https://www.keller-kalmbach.de/p/I7048ADACAC312/pdf ; ISO 7049 / DIN 7981 baş farkı https://www.keller-kalmbach.de/p/I7049RAACT04213/pdf , https://www.keller-kalmbach.de/p/2079817428/pdf .
- **[T14]** ISO 10511 (1997) örnek sayfası (M3 h 3,9; DIN 985 karşılaştırması): https://cdn.standards.iteh.ai/samples/18580/3c6637cfdcd44b2d82aaa7e9dd0beecc/ISO-10511-1997.pdf ; Aspen DIN 9021 (M5 s 1,2): https://www.aspenfasteners.com/content/pdf/Metric_DIN_9021_spec.pdf .
- **[T15]** Würth Elektronik WA-SBRII pirinç altıgen aralayıcı, dişi-dişi (üretici ürün sayfası): https://www.we-online.com/en/components/products/SBRII_BRASS_SPACER_STUD_METRIC_INTERNAL_INTERNAL ; M2: anahtar ağzı 4 mm, boylar 5, 6, 8, 10, 12, 15 mm (970050244, 970060244, 970080244, 970100244, 970120244, 970150244). Kullanım: `inserts.json` dişi-dişi aralayıcının M2 satırı ve FAS-COLLIDE hazır aralayıcı önerisi (köşeden köşeye = anahtar ağzı × 1,155; V2.14). Durum: doğrulandı (V2.14, ürün sayfası okundu).

Kaynaklarda bulunan, bu sürümde düzeltilmeyen veri notları: mevcut ISO 7045 M5 başı (dk 10, k 3,8) DIN 7985 değeridir (ISO 7045: 9,5 / 3,7); ISO 7049 satırları DIN 7981 değerlerini taşır (ISO 7049 ST2.2 dk 4,0 k 1,6 PH0 …); ISO 4032 M6 m 5,0 DIN 934 değeridir (ISO 4032: en büyük 5,2). Mevcut tasarımlar değişmesin diye bu değerler V2.1'de korunmuştur; bu satırlar katalogda `dim_src` alanıyla işaretlidir ve Toolbox'ta ölçünün yanında "(DIN 7985 ölçüsü)" gibi gösterilir, din_note metinleri de bunu yazar. ISO 7049 ST2,2'nin Pozidriv iz çapı (mZ 2,4) da satırın uç no.'su (PH1/PZ1) gibi DIN 7981'den alınmıştır (fasten.it DIN 7981: uç no. 1, m H 2,6, m Z 2,4).

V2.1 inceleme düzeltmeleri: DIN 7985 M2 uç no. PH1 (boltport [T11]: no. 1, m H 2,5, m Z 2,4), ISO 7045 M2 PH0 (ISO 7045:2011 Tablo 1: no. 0, m H 1,9) — ISO 7045 notu M2 farkını yazar. DIN 963 M6 k en büyük 3 (Würth broşürü Tabelle 2 [T8]: 0,96 / 1,2 / 1,5 / 1,65 / 1,93 / 2,2 / 2,5 / 3 / 4 / 5; fasten.it DIN 965 de 3 verir, fasten.it DIN 963 sayfasındaki 3,3 ISO değeridir) — ISO 2009 notu DIN 965/966 notlarıyla aynı "M6 dk/k 11/3→11,3/3,3" biçimindedir.

## Örnek kartlar (korpus, V2.11)

Görülmemiş dört örnek kartın (`web/samples/`, `tools/make-sample-step.ps1`) modellendiği belgeler. Kart ölçüleri, delikler, konnektör konumları ve parça adları bunlardandır; kaynaksız ölçüler üretici betiğinde `YAKLASIK` diye işaretlidir. Sonuçlar `docs/KORPUS.md`'dedir.

- **[B1]** Raspberry Pi — *Raspberry Pi Pico W Datasheet* (RP-008312-DS-2). <https://pip-assets.raspberrypi.com/categories/686-raspberry-pi-pico-w/documents/RP-008312-DS-2-pico-w-datasheet.pdf>
  Kullanım: kart 51 × 21 × 1 mm, 4 × Ø2,1 delik (Şekil 3), bileşen yerleşimi (Ek C, Şekil 14), anten bölgesinde malzeme olmaması, parça etiketleri. Durum: PDF (≈ 20 MB) indirilip okundu, depoya eklenmedi (V2.11).
- **[B2]** BeagleBoard.org — *BeagleBone Black System Reference Manual*: genel bakış, konnektörler ve mekanik bölümler. <https://docs.beagleboard.io/boards/beaglebone/black/ch04.html>, <https://docs.beagleboard.io/boards/beaglebone/black/ch07.html>, <https://docs.beagleboard.io/boards/beaglebone/black/ch09.html>
  Kullanım: kart 86,36 × 54,61 mm, delik konumları ve konnektör gövdeleri (mekanik çizimler), parça etiketleri (Şekil 430; P8/P9 için "Expansion Connectors"). Durum: sayfalar okundu (V2.11); delik çapı ve yükseklikler yaklaşık.
- **[B3]** Olimex — *ESP32-EVB* Rev. L KiCad kart dosyası (GitHub OLIMEX/ESP32-EVB). <https://github.com/OLIMEX/ESP32-EVB>, <https://raw.githubusercontent.com/OLIMEX/ESP32-EVB/master/HARDWARE/REV-L/ESP32-EVB_Rev_L.kicad_pcb>
  Kullanım: kart 75,184 × 74,676 mm, 3 × Ø3,3 delik (MH1–MH3), ayak izlerinden parça konumları, parça adları (başvuru kodu + BOM değeri). Durum: dosya tarayıcıda okundu, kaydedilmedi (V2.11); yükseklikler yaklaşık.
- **[B4]** NVIDIA — *Jetson Nano Developer Kit User Guide* (DA_09402_003). <https://developer.download.nvidia.com/embedded/L4T/r32-3-1_Release_v1.0/Jetson_Nano_Developer_Kit_User_Guide.pdf>
  Kullanım: konnektör konumları ve etiketleri (üst ve ön görünüş çizimlerinden ölçekle, ±2 mm). Durum: PDF indirilip okundu, depoya eklenmedi (V2.11).
- **[B5]** Farnell — *NVIDIA Jetson Nano Developer Kit* veri sayfası (3799946). <https://www.farnell.com/datasheets/3799946.pdf>
  Kullanım: kit ölçüsü 100 × 79 × 30,21 mm. Durum: PDF indirilip okundu, depoya eklenmedi (V2.11).
- **[B6]** NVIDIA Developer Forums — *Jetson Nano Dev kit mounting holes?* (2023; P3449 PCB çizimi), *Jetson Nano Hole Layout (Developer Kit)*, *Jetson Nano mounting holes pattern schematic*. <https://forums.developer.nvidia.com/t/jetson-nano-dev-kit-mounting-holes/239242>, <https://forums.developer.nvidia.com/t/jetson-nano-hole-layout-developer-kit/73624>, <https://forums.developer.nvidia.com/t/jetson-nano-mounting-holes-pattern-schematic/75437>; çizim: <https://global.discourse-cdn.com/nvidia/original/3X/f/f/ffeda5153dce60b64d4447e915e688e8fbd2033d.jpeg>
  Kullanım: taşıyıcı kartın 4 × Ø2,75 NPTH deliği, 86 × 58 desen, sol kenardan 4, G/Ç kenarından 17 mm (NVIDIA'nın taşıyıcı kart belirtiminde delik konumu yok). Durum: başlıklar ve çizim okundu; ikincil kaynak (V2.11).

## Takma yönü ve kapak açıklığı (V2.18)

Konnektörün takma yönü (`web/js/mating.js`, aile tablosu `web/rules/mating.json`), kapak ve taban açıklığı ve fiş ölçüsü tablosu (`web/rules/plugs.json` sürüm 3) için. Tasarım belgesi: `docs/superpowers/specs/2026-12-07-port-mating-direction-design.md` §7 ve §12. Durum alanında "okundu" sayfanın açılıp okunduğunu, "arama özeti" sayfa açılamadığı için (bot denetimi ya da izin) bilginin arama sonucundan alındığını, "ikincil" birincil kaynağı aktaran başka bir kaynağı anlatır. Bu bölümün kuralları ayrı bir doğrulama adımından geçmedi; eşikler varsayımdır (V).

- **[Y1]** KiCad — *KiCad Library Convention* F3.6, konnektör ayak izi adlandırması. <https://klc.kicad.org/footprint/f3/f3.6.html>
  Kullanım: ad ipucu; yön alanı `_Vertical` karta dik takılır (üst yüzde kapağa, alt yüzde tabana), `_Horizontal` yandan (PORT-MATE-DIR, PORT-MATE-GUESS). Durum: arama özeti (V2.18).
- **[Y2]** JST — *XH Connector* veri sayfası (kopya) <https://pcb.mit.edu/labs/lab_01_KiCAD/eXH.pdf>; Future Electronics S2B-XH-A satırı ("Side Entry") <https://www.futureelectronics.com/p/interconnect--connectors-pcb--header-plug-board-mount/s2b-xh-a-lf-sn-jst-2832053>
  Kullanım: ad ipucu; `B<n>B-` üstten, `S<n>B-` yandan girişli başlık. XH dışındaki serilerin aynı kuralı izlediği varsayımdır (V). Durum: arama özeti ve dağıtıcı sayfası (V2.18).
- **[Y3]** I-PEX — *Mating Direction of Connectors*. <https://i-pex.com/library/article/mating-direction-of-connectors>
  Kullanım: dik ve yatay takmalı konnektör ayrımı; erişim açıklığının takma yönündeki yüzde olması (PORT-MATE-DIR). Durum: arama özeti (V2.18).
- **[Y4]** *Reference designator* (IEEE 315-1975, ASME Y14.44-2008 sınıf harfleri). <https://en.wikipedia.org/wiki/Reference_designator>
  Kullanım: J, P, X konnektör, S anahtar ve düğme; adı yalnız referans tanımlayıcısı olan parçada da yön aranır (CN, CON, TB, SW, BTN yaygın kullanım, V). Durum: ikincil (V2.18).
- **[Y5]** mrWheel — *YAPP_Box* <https://github.com/mrWheel/YAPP_Box>; belgeler <https://mrwheel-docs.gitbook.io/yappgenerator_en/>
  Kullanım: açık kaynak karşılaştırması (altı yüzün hepsine kart koordinatında kesik; kapaktan basılan düğme `buttonSlack` 0,25, `buttonWall` 2,0; ışık borusu); PORT-LID-PRESS tasarım örneği. Durum: okundu (V2.18).
- **[Y6]** *Ultimate Box Maker* <https://github.com/jbebel/Ultimate-Box-Maker>; *Advanced Ultimate Box Maker* <https://github.com/M-oster/Advanced-Ultimate-Box-Maker>
  Kullanım: açık kaynak karşılaştırması (kesik yalnız ön ve arka panelde ve tabanda; kapakta ve yanlarda yok; hepsi elle). Durum: okundu (V2.18).
- **[Y7]** Pimoroni — Raspberry Pi 4 resmî kutusu. <https://shop.pimoroni.com/products/raspberry-pi-4-official-case>
  Kullanım: yandan takılanlar yan duvarda; GPIO ve kameraya kapak çıkınca erişilir. Üstten takılanın kapak listesinde kapalı başlaması (PORT-MATE-DIR). Durum: okundu (V2.18).
- **[Y8]** Pimoroni — *Pibow Coupé 4*. <https://shop.pimoroni.com/products/pibow-coupe-4>
  Kullanım: açık kaynak karşılaştırması (GPIO, kamera ve ekran hep erişilebilir; üstü açık katmanlı kutu, koruma az). Durum: okundu (V2.18).
- **[Y9]** Printables Raspberry Pi 4 kutuları: 95600 <https://printables.com/model/95600-raspberry-pi4-case-with-camera-ribbon-slot-and-arm>, 161101 <https://printables.com/model/161101-raspberry-pi-4-case-remix>, 60956 <https://printables.com/model/60956-argon-neo-top-with-raspberry-pi-camera-ribbon-cabl>
  Kullanım: kapakta ya da arka kenarda kamera ve ekran şeridi yarığı, GPIO açıklığı (PORT-MATE-DIR; kenara açık kapak açıklığı; FFC açıklığının şerit yarığı olması). Durum: arama özeti (V2.18).
- **[Y10]** Arduino UNO kutuları: MakerWorld 2310203 <https://makerworld.com/models/2310203>; KKSB UNO R4 <https://thepihut.com/products/kksb-arduino-uno-r4-case>; Printables 238672 yorumları <https://printables.com/model/238672-arduino-case/comments>
  Kullanım: kapakta başlık sıraları boyunca jumper açıklığı; açıklıksız kutularda pin erişimi isteyen kullanıcı yorumları (karşılaştırma). Durum: arama özeti ve okundu (V2.18).
- **[Y11]** Pololu — 0,1" (2,54 mm) kıvırma konnektör gövdesi. <https://pololu.com/product/1901>
  Kullanım: `plugs.json` `dupont` satırı, gövde kesiti satır sayısı × 2,54 mm (PORT-LID-OPEN, PORT-LID-ZONE); boy ≈ 14 mm varsayımdır (V). Durum: okundu (V2.18).
- **[Y12]** Raspberry Pi — *RP-008146-DS-1 standart kamera kablosu (200 mm) referans çizimi*. <https://pip-assets.raspberrypi.com/categories/652-raspberry-pi-camera-module-2/documents/RP-008146-DS-1-standard-camera-cable-200mm-reference-drawing.pdf>
  Kullanım: `plugs.json` `ffc` satırı, kamera kablosu eni 16,0 mm; FFC kapak yarığının uzun kenarı (PORT-LID-OPEN). Durum: arama özeti; PDF açılmadı (V2.18).
- **[Y13]** Teledyne FLIR — *What is the bend radius of my flex cable*. <https://flir.com/support-center/iis/machine-vision/knowledge-base/what-is-the-bend-radius-of-my-flex-cable>
  Kullanım: şerit kablonun bükme yarıçapı ≈ 10 × kalınlık; içeride fişli FFC'de kapak altındaki kablo payı (PORT-LID-ZONE). Durum: ikincil (V2.18).
- **[Y14]** MIL-STD-1472 konnektör aralığı (çıplak parmakla 25 mm, eldivenle 32 mm), eng-tips alıntısı. <https://www.eng-tips.com/threads/circular-connector-spacing.466588>
  Kullanım: parmakla kavranan fiş için bağlam; kavrama payı 10 mm varsayımdır (`plugs.json` `grip_min`, V; PORT-LID-REACH). Durum: ikincil, standardın revizyonu belirsiz (V2.18).
- **[Y15]** A. J. Spyridi, A. A. G. Requicha — *Accessibility analysis for the automatic inspection of mechanical parts by coordinate measuring machines*, IEEE ICRA 1990, s. 1284–1289.
  Kullanım: geometriyle yön bulmanın kavramı: bir yüze hangi yönlerden ulaşılabildiği; Ikra bunu parça kutusunun beş yüzünden çıkarılan derinlik haritasıyla uygular (PORT-MATE-GUESS). Durum: kavram kaynağı; ızgara ve eşikler varsayımdır (V2.18).

Var olan iki kaynak da kullanıldı: [N6] IEC 60529 (kapak ya da tabandaki açık delikte düşey damla ve toz notu, IP-PORT-SEAL) ve [M6] UL'nin IEC 62368-1 açıklık notu (üst açıklık sınırları; kartın gerilim sınıfı bilinmediği için denetlenmez, kapsam dışı).

## Tolerans zinciri ve kurulum ölçüleri (V2.20)

Dil–ağız tolerans zinciri (`design.js` `lidFitStack`, LID-FIT-STACK), çalışma sıcaklığı aralığına bağlı ısıl genleşme payı, kilitli dış ölçüler (REQ-ENVELOPE) ve kilitli montaj deliği koordinatları (REQ-MOUNT-HOLES) için.

- **[Z1]** ISO — *ISO 1:2022 Geometrical product specifications (GPS): Standard reference temperature for the specification of geometrical and dimensional properties*. <https://www.iso.org/standard/80702.html>; iTeh önizlemesi <https://cdn.standards.iteh.ai/samples/80702/17080fbc3edd438f98fb84b33a40e1da/ISO-1-2022.pdf>
  Kullanım: ölçüler 20 °C referans sıcaklığında tanımlıdır; farklı malzemeden kapakta ağız ile dilin çap farkı (αgövde − αkapak) · L · (T − 20) kadar değişir ve çalışma aralığının iki ucunda alınır (LID-FIT-STACK, LID-MIXED). Aralık girilmezse −20…60 °C (önceki sabit ΔT = 40 K ile aynı; V). Durum: ISO sayfasının özeti okundu (V2.20: standart, geometrik ve boyutsal özelliklerin belirtildiği standart referans sıcaklığının değerini tanımlar); 20 °C değeri arama özetinden, standart metni okunmadı.
- **[Z2]** *Tolerance analysis*, Wikipedia. <https://en.wikipedia.org/wiki/Tolerance_analysis>
  Kullanım: en kötü durum (aritmetik toplam: bütün parçalar birden sınırda) ve istatistiksel RSS (karelerin toplamının kökü; bağımsız, merkezli, normal dağılım) yığma yöntemleri (LID-FIT-STACK). Durum: okundu (V2.20, tarayıcıda); düzey eşikleri (anma < 0 hata, RSS < 0 uyarı, yalnız en kötü durum < 0 bilgi) kaynaktan değil, proje kararıdır (V).
- **[Z3]** PTC — *Types of Tolerance Stackup Analyses* (Creo EZ Tolerance Analysis yardımı). <https://support.ptc.com/help/creo/creo_pma/usascii/model_analysis/eztol/types_of_tol_stackup.html>
  Kullanım: [Z2] ile aynı (en kötü durum ve RSS). Durum: arama özeti (V2.20).
- **[Z4]** Engineers Edge — *GD&T Fixed Fastener Condition Tolerance Calculator* (ASME Y14.5 Ek B). <https://engineersedge.com/fixed_fastener.htm>
  Kullanım: sabit bağlantı elemanı formülü H = F + T1 + T2; mevcut delikler tam yerinde (T2 = 0) sayılınca kutunun geçiş deliğinde konum sapması izni kenar başına (H − F)/2; uzun delikte uzun eksende uzamanın yarısı eklenir (REQ-MOUNT-HOLES; eşleme ve ortak kayma ayrımı proje kararı, V). Durum: arama özeti (V2.20); formül ASME Y14.5 Ek B'deki biçimiyle tutarlı, standart metni okunmadı.

## Teknik resim (V2.21)

Bu kaynaklar teknik resim paftası, görünüş yerleşimi, ölçü, balon ve yazı içindir (`web/js/drawing.js`, `drawing-layout.js`, `drawing-label.js`, `drawing-audit.js`; TASARIM §6.11).
- Standartların baskıları ve durumları 2026-12-11'de iso.org katalog sayfalarından doğrulandı.
- Standart metinleri satın alınmadı ve okunmadı. Değerler katalog özetinden, ikincil alıntılardan ve ücretsiz önizlemelerden alındı; tam metinden doğrulanamayanlar TASARIM'da (V) ile işaretlidir.
- Literatür arama aracıyla, özet ve kaynakça kaydı üzerinden okundu; tam metinler açılmadı.

- **[P1]** ISO — *ISO 5457:1999 Technical product documentation — Sizes and layout of drawing sheets* ve *Amd 1:2010*. <https://www.iso.org/standard/29017.html>; değişiklik <https://www.iso.org/standard/46218.html>
  - Kullanım: A3 yatay pafta (420 × 297), sol kenar 20 mm, öteki kenarlar 10 mm, çerçeve 0,7 mm, ortalama işaretleri, ızgara.
  - Durum: katalog sayfası (2026'da teyit edildi, güncel). Ortalama işaretinin uzunluğu, ızgaranın ve ölçek çubuğunun ayrıntıları ikincil alıntılardan (V).
- **[P2]** ISO — *ISO 7200:2004 Technical product documentation — Data fields in title blocks and document headers*. <https://www.iso.org/standard/35446.html>
  - Kullanım: antet alanları (yasal sahip, hazırlayan, onaylayan, belge türü, başlık, tanıtım numarası, revizyon, yayın tarihi, pafta numarası, dil); antet genişliği 180 mm.
  - Durum: katalog sayfası (2. baskı, 2025'te teyit; 1984 baskısının yerine). Hangi alanların zorunlu olduğu tam metinden doğrulanmadı (V).
- **[P3]** ISO — *ISO 128-1:2020 Technical product documentation (TPD) — General principles of representation — Part 1: Introduction and fundamental requirements*. <https://www.iso.org/standard/65296.html>
  - Kullanım: genel ilkeler.
  - Durum: katalog sayfası (2. baskı, 2003 baskısının yerine).
- **[P4]** ISO — *ISO 128-2:2022 … Part 2: Basic conventions for lines*. <https://www.iso.org/standard/83355.html>
  - Kullanım: çizgi grubu 0,35 / 0,18 (2:1); öncü çizgisi ve malzemede biten nokta ucu (eski ISO 128-22'nin öncü kuralları bu baskıdadır).
  - Durum: katalog sayfası (2020 baskısının yerine).
- **[P5]** ISO — *ISO 128-3:2022 … Part 3: Views, sections and cuts*. <https://www.iso.org/standard/83356.html>
  - Kullanım: birinci açı düzeni, ok yöntemi, en az görünüş, gizli çizgiden kaçınma, kesit adları (eski ISO 128-30'un görünüş kuralları bu baskıdadır).
  - Durum: katalog sayfası (2020 baskısının yerine).
- **[P6]** ISO — *ISO 5456-2:1996 Technical drawings — Projection methods — Part 2: Orthographic representations*. <https://www.iso.org/standard/11502.html>
  - Kullanım: birinci açı yöntemi ve antetteki simgesi.
  - Durum: katalog sayfası (2025'te teyit). Simgenin orantıları (V).
- **[P7]** ISO — *ISO 129-1:2018 Technical product documentation (TPD) — Presentation of dimensions and tolerances — Part 1: General principles* ve *Amd 1:2020*. <https://www.iso.org/standard/64007.html>; değişiklik <https://www.iso.org/standard/75971.html>
  - Kullanım:
    - toplam ölçüler;
    - ölçü değeri ölçü çizgisine koşut, üstünde ve ortasına yakın;
    - uzatma çizgisi ölçülen geometriden;
    - tabloyla koordinat ölçülendirme ve başlangıç.
  - Durum: katalog sayfası. Yeni baskı hazırlık aşamasında (ISO/AWI 129-1, <https://www.iso.org/standard/89306.html>).
- **[P8]** ISO — *ISO 5455:1979 Technical drawings — Scales*. <https://www.iso.org/standard/11500.html>
  - Kullanım: ölçek dizisi 2:1, 1:1, 1:2, 1:5, 1:10.
  - Durum: katalog sayfası (2025'te teyit; sistematik gözden geçirmede).
- **[P9]** ISO — *ISO 6433:2012 Technical product documentation — Part references*. <https://www.iso.org/standard/51527.html>
  - Kullanım: balonlar satır ve sütunda; öncüler kısa ve kesişmez; paftadaki bütün balonlar aynı boyda.
  - Durum: katalog sayfası (2023'te teyit).
- **[P10]** ISO — *ISO 3098-1:2015 Technical product documentation — Lettering — Part 1: General requirements*. <https://www.iso.org/standard/65679.html>
  - Kullanım: büyük harf yüksekliği h dizisi 1,8 / 2,5 / 3,5 / 5 / 7 mm. DejaVu Sans'ta büyük harf yüksekliği 0,729 em olduğundan yazı tipi boyu h / 0,729'dur (yazı tipinin ölçüsü; standart dışı).
  - Durum: katalog sayfası (2. baskı, ISO 3098-0:1997'nin yerine, 2025'te teyit).
- **[P11]** ISO — *ISO 2768-1:1989 General tolerances — Part 1: Tolerances for linear and angular dimensions without individual tolerance indications*. <https://www.iso.org/standard/7748.html>
  - Kullanım: CNC paftasının notu "ISO 2768-m (ISO 2768-1:1989)".
  - Durum: **2026-11'de geri çekildi**, yerine [P12]. Not eski baskıyı adıyla anar.
- **[P12]** ISO — *ISO 2768:2026 Geometrical product specifications (GPS) — Dimensional tolerancing — Tolerance limits for general specification of linear and angular sizes*. <https://www.iso.org/standard/85741.html>
  - Kullanım: yok (bilgi).
  - Durum: katalog sayfası. Sınıf adları ve resim üstü gösterimi doğrulanamadı: ISO'nun çevrimiçi önizlemesi kullanım koşullarının kabulünü istiyor ve kullanıcı onayı olmadan açılmadı. Notlar sınıf eşlemesi doğrulanınca bu baskıya geçecek.
- **[P13]** ISO — *ISO 20457:2018 Plastics moulded parts — Tolerances and acceptance conditions*. <https://www.iso.org/standard/68097.html>
  - Kullanım: enjeksiyon paftasının notu "ISO 20457 TG6 (ISO 20457:2018)".
  - Durum: 2026-08'de 2. baskısı çıktı ([P14]). Not eski baskıyı adıyla anar.
- **[P14]** ISO — *ISO 20457:2026* (2. baskı). <https://www.iso.org/standard/90304.html>
  - Kullanım: yok (bilgi).
  - Durum: katalog sayfası. TG derecelerinin eşlemesi doğrulanamadı ([P12] ile aynı neden).
- **[P15]** ISO 22081:2021 — genel geometrik ve genel boyut belirtimleri; ISO 2768-2:1989'un yerine.
  - Kullanım: yok (bilgi).
  - Durum: arama özeti (SIS ve DIN kayıtları); bağlantı kaydedilmedi.
- **[P16]** M. A. Bekos, M. Kaufmann, A. Symvonis, A. Wolff — *Boundary labeling: Models and efficient algorithms for rectangular maps*, Computational Geometry: Theory and Applications 36(3), 2007, s. 215–236. <https://dblp.org/rec/journals/comgeo/BekosKSW07>
  - Kullanım:
    - dış etiketleme modeli: etiketler görünüşü çevreleyen bantlarda, düz öncülerle (`drawing-label.js`);
    - toplam öncü uzunluğunu en aza indiren ikili eşlemede öncüler kesişmez, çünkü kesişen iki öncünün uçları takas edilince toplam üçgen eşitsizliğiyle kısalır;
    - Ikra eşlemeyi Macar yöntemiyle çözer, engel yüzünden kalan kesişmeyi ayrıca giderir.
  - Durum: özet ve kaynakça kaydı.
- **[P17]** M. A. Bekos, B. Niedermann, M. Nöllenburg — *External Labeling Techniques: A Taxonomy and Survey*, Computer Graphics Forum 38(3), 2019, s. 833–860. doi:10.1111/cgf.13729; arXiv:1902.01454.
  - Kullanım: dış etiketleme yöntemlerinin sınıflaması; kalite ölçütleri (öncü uzunluğu, kesişme, bükülme, etiket düzeni).
  - Durum: özet ve kaynakça kaydı.
- **[P18]** J. Christensen, J. Marks, S. Shieber — *An empirical study of algorithms for point-feature label placement*, ACM Transactions on Graphics 14(3), 1995.
  - Kullanım: noktaya etiket yerleştirme NP-zordur; büyük problemlerde tavlama benzetimi en iyi sonucu verir. Ikra'nın görünüş başına en çok birkaç düzine balonunda kesin eşleme yeterli olduğundan sezgisel arama kullanılmadı.
  - Durum: özet.
- **[P19]** K. Hartmann, T. Götzelmann, K. Ali, T. Strothotte — *Metrics for Functional and Aesthetic Label Layouts*, Smart Graphics 2005, LNCS 3638, s. 115–126. doi:10.1007/11536482_10.
  - Kullanım: denetimin ölçütleri (okunurluk, belirsizlik olmaması, çakışma, öncü uzunluğu); `drawing.html` özeti toplam ve en uzun öncüyü raporlar.
  - Durum: özet.
- **[P20]** W.-S. Ruy, Y.-S. Yang — *Overlap-avoidance algorithm for automatic generation of ship assembly drawings*, Journal of Marine Science and Technology 15, 2010, s. 386–394. doi:10.1007/s00773-010-0103-0.
  - Kullanım: üretim resimlerinde balon çakışmasının bilinen bir sorun olduğu ve sonradan (genetik algoritma ve tavlamayla) düzeltilmesinin pahalı olduğu; Ikra balonları baştan çakışmasız yerleştirir.
  - Durum: özet.
- **[P21]** Dassault Systèmes — SOLIDWORKS yardımı, *Auto Balloon PropertyManager*. <https://help.solidworks.com/2017/English/SolidWorks/Sldworks/HIDD_DVE_AUTO_BALLOON.htm>
  - Kullanım: balon düzenleri (kare, dairesel, üst, alt, sol, sağ) ve mıknatıslı çizgiler; ISO 6433'teki satır ve sütun düzeninin CAD karşılığı.
  - Durum: arama özeti.

ISO 273 ([N2]) teknik resimde değişmeden kullanılır (1979, 2024'te teyit).

## Kullanılmayan ya da erişilemeyen kaynaklar

- GlobalSpec'in Ensinger veri sayfası listesi güvenlik denetimi (403) gösterdi; okunmadı. Yerine Ensinger'in kendi ürün sayfaları okundu ([V1]–[V5]).
- Covestro *Part and Mold Design* kılavuzu HTTP 403 verdi; kural kaynağı yapılmadı ([K20]).
- aPriori, DFMPro ve Xometry'nin DFM özellik açıklamaları (403 ve DNS hataları), Silicon Labs AN1088 ve modül veri sayfaları ile Semtech sayfaları (403 ve yönlendirme) okunamadı; atıf yapılmadı.
- Enjeksiyonda et düzgünlüğü için anılan PT Online makalesi açılamadı; ±%10 düzgünlük hedefi bu yüzden kullanılmadı.
- FDM'de damla biçimli yatay delik ve 8 mm'ye kadar desteksiz yatay delik bilgisi doğrulayıcının andığı Makerverse FDM kılavuzundadır; bağlantısı kayıtlı olmadığından atıf yapılmadı.
- ISO'nun çevrimiçi önizleme platformu (OBP) ISO 2768:2026 ve ISO 20457:2026 için kullanım koşullarının kabulünü istiyor; kullanıcı onayı olmadan açılmadı (V2.21, [P12], [P14]). PTC Creo'nun balon ve ölçü temizleme ile çakışma denetimi düzeyleri arama özetinde görüldü; bağlantısı kayıtlı olmadığından atıf yapılmadı.

## Katalog anahtarları

`catalog.js`'teki kaynak adları (`S.<ad>`) ile bu belgedeki anahtarlar. Tabloda olmayan anahtarlar yalnızca TASARIM-ALGORITMASI.md'de kullanılır.

| Grup | Eşleme |
|---|---|
| FDM | F1 `ultimaker`, F2 `prusaModel`, F3 `prusaElephant`, F4 `prusaWarp`, F5 `formlabsWall`, F7 `stratasysFdm`, F8 `hubsFdm`, F9 `hubsShell`, F10 `hubsEnclosure`, F11 `hubsThreaded`, F12 `hubsInterlock`, F13 `hubsAccuracy`, F16 `heBridge`, F17 `cncKitchen`, F18 `cncKitchenTable`, F20 `spirol`, F22 `hubsSnap`, F23 `fictivSnap` |
| CNC | C1 `hubsCnc`, C2 `hubsCncCost`, C4 `xometryCnc`, C5 `xometryCorner`, C7 `xometryChamfer`, C8 `ensinger`, C11 `protolabsMill`, C12 `protolabsComplex`, C16 `protolabsFillet`, C18 `fictivCnc`, C19 `fictivGlossary`, C20 `nasa`, C21 `bossard`, C22 `mcam`, C23 `boedeker`, C24 `iso13715`, C25 `boedekerDrill` |
| Enjeksiyon | K1 `protolabsWall`, K2 `protolabsStronger`, K3 `protolabsBasics`, K4 `protolabsBoss`, K5 `protolabsDraft`, K6 `protolabsDfm1`, K7 `protolabsCorners`, K8 `dupont`, K9 `ticona`, K10 `avient`, K11 `boellhoff`, K12 `bonenberger`, K14 `fathom`, K17 `fictivEnclosure`, K18 `fictivImSpec`, K19 `bayerSnap`, K21 `bayerAti` |
| Muhafaza | M1 `parker`, M2 `element`, M3 `rogers`, M4 `rst`, M5 `gore`, M15 `automationDirect`, M20 `pcbway`, M21 `obo`, M22 `lapp`, M23 `sevilla`, M24 `mitDfa`, M25 `standoffBlog`, M26 `iso7089`, M27 `rsMount`, M28 `macrofab`, M29 `ulRti`, M30 `ensingerTemp`, M31 `parkerFace`, M32 `parkerMat`, M33 `oringTol`, M35 `sma67`, M36 `usbif`, M44 `hammondSlide`, M46 `lindley`, M47 `gent`, M48 `appleRubber`, M50 `wevolver`, M51 `icotek`, M52 `phoenixCes`, M53 `polycase`, M54 `aim`, M55 `bud`, M57 `moko`, M58 `bivarPltr2`, M59 `seIpJet` (V2.20) |
| RF | R1 `espressif`, R3 `microchip`, R4 `digi`, R7 `tiMatch`, R8 `taoglasFlex`, R14 `antenova`, R16 `johanson`, R18 `pasternack`, R25 `uflMhf` (V2.19.1) |
| Algoritma | A1 `kicad`, A22 `autodeskDfm`, A23 `altiumDfma` |
| Standartlar | N1 `vdi2230`, N2 `iso273`, N3 `en60715`, N4 `isoScrews`, N5 `din974`, N6 `iec60529`, N7 `galvanic`, N8 `materialTds` |
| Bağlantı elemanı (V2.1) | T1 `iso7047` (FAS-CSK), T4 `iso10644` (FAS-WASHER) |
| Malzeme veri sayfaları (V2.3) | D1–D7 `snapTds` (LID-SNAP-STRAIN, LID-SNAP-MATERIAL, MNT-DIN-SNAP) |
| Malzeme veri sayfaları (V2.4) | D1, D8–D21 `snapModulus` (LID-SNAP-FORCE) |
| Tolerans zinciri ve kurulum ölçüleri (V2.20) | Z1 `iso1` (LID-FIT-STACK, REQ-ENVELOPE), Z2 `tolAnalysis`, Z3 `ptcStack` (LID-FIT-STACK), Z4 `fixedFastener` (REQ-MOUNT-HOLES) |
| Takma yönü ve kapak açıklığı (V2.18) | Y1 `klcF36`, Y2 `jstXh`, Y3 `ipexMate`, Y4 `refDes`, Y5 `yapp`, Y7 `rpi4Case`, Y9 `prnPi`, Y11 `pololuHousing`, Y12 `rpiCamCable`, Y13 `flirBend`, Y14 `mil1472`, Y15 `spyridi` |

## Sürüm geçmişi

- **V2.21 (Aralık 2026):** teknik resim için kaynaklar; yeni "Teknik resim" bölümü ([P1]–[P21]).
  - Standartlar: pafta, antet, çizgi, görünüş, izdüşüm, ölçü, ölçek, balon ve yazı ([P1]–[P10]); baskı ve durumları iso.org'dan doğrulandı, metinleri okunmadı.
  - Tolerans notlarındaki iki standardın durumu: ISO 2768-1:1989 geri çekildi ([P11] → [P12]); ISO 20457'nin 2. baskısı çıktı ([P13] → [P14]); ayrıca ISO 22081 ([P15]).
  - Etiket yerleştirme literatürü ([P16]–[P20]) ve SOLIDWORKS balon düzenleri ([P21]).
  - Katalog anahtarı eklenmedi; kural sayısı değişmedi (161).

- **V2.20 (Aralık 2026):** mekanik gözden geçirme. IP67 kapak geçişi için [M58] Bivar PLTR2 müşteri çizimi (kullanıcı izniyle indirilip okundu) ve [M59] Schneider Electric SSS (daldırma sınıfı su jetini kapsamaz; arama özeti); yeni "Tolerans zinciri ve kurulum ölçüleri" bölümü ([Z1] ISO 1:2022 referans sıcaklığı, [Z2] tolerans analizi (okundu), [Z3] PTC yığma türleri, [Z4] ASME Y14.5 Ek B sabit bağlantı elemanı). Aynı malzemede boy payının dörtte birinin ilişkisiz sayılması, bulgu düzeyi eşikleri, girilmeyen aralığın −20…60 °C alınması ve delik eşlemesi varsayımdır (V). Katalogda altı kaynak anahtarı ve dört kural eklendi (IP-PANEL-PASS, LID-FIT-STACK, REQ-ENVELOPE, REQ-MOUNT-HOLES): 161 kural.

- **V2.19.3 (Aralık 2026):** antensiz kartta RF çıkışının denetlenmesi. Yeni kaynak yok; [R20] Hirose U.FL katalogunun kullanımına RF-METAL-BODY'nin antensiz dalı eklendi (takılı yükseklik doğrulandı; u.FL'nin kart içi bağlantı sayılması V). Katalog anahtarı eklenmedi; kural sayısı değişmedi (157).

- **V2.19.1 (Aralık 2026):** panel RF konnektörünün kart tarafı için kaynak. [R25] GCT u.FL / I-PEX MHF I takılabilirlik karşılaştırması eklendi ve okundu; katalogda `uflMhf` anahtarı (PNL-RF-CABLE, RF-METAL-BODY). Kural sayısı değişmedi (157).

- **V2.18 (Aralık 2026):** takma yönü ve kapak açıklığı için kaynaklar; yeni "Takma yönü ve kapak açıklığı" bölümü ([Y1]–[Y15]). Açık kaynak kutu tasarımları (YAPP, Ultimate Box Maker, resmî Pi 4 kutusu, Pibow, Printables Pi ve UNO kutuları) artı ve eksi yönleriyle karşılaştırıldı; ortak ders: üstten takılan konnektöre yan duvardan açıklık açan bir tasarım yok. KiCad, JST veri sayfası, I-PEX, Printables ve Pi kamera kablosu çizimi açılamadı (arama özeti); FLIR, MIL-STD-1472 alıntısı ve referans tanımlayıcısı ikincil. Fiş boyu 14 mm, tel payı 5 mm, kavrama payı 10 mm, düğme derinliği 1 mm ve geometri ızgarasıyla oranları varsayımdır (V). Katalogda 12 kaynak anahtarı ve yedi kural eklendi (PORT-MATE-DIR, PORT-MATE-GUESS, PORT-LID-OPEN, PORT-LID-REACH, PORT-LID-WEB, PORT-LID-ZONE, PORT-LID-PRESS): 157 kural.

- **V2.14 (Aralık 2026):** kartın dengeli tutulması ve hazır aralayıcı önerisi için kaynaklar. [M57] MOKO montaj deliği kılavuzu eklendi ve doğrulandı (en az üç delik, kuvvetin eşit dağılımı; eşik vermez, eşikler V). [M28] MacroFab kullanımına FAS-HOLE-SPREAD eklendi (kontrol edilmedi). [T15] Würth WA-SBRII: dişi-dişi aralayıcıya M2 (anahtar ağzı 4 mm) eklendi. Katalogda `moko` kaynağı eklendi; FAS-HOLE-SPREAD ile 150 kural (V2.12'de LID-NOTCH-TAB ile 149).

- **V2.11 (Aralık 2026):** IP portlarının kullanımı, kapak sıkıştırmasının hesabı, ısı ve görülmemiş kartlar için kaynaklar. Literatür taramasının tam listesi `docs/IP65-LITERATUR.md` §9'dadır. Atıf yapılanlar eklendi: [M46] Lindley (ikincil, özgün okunamadı), [M47] Gent, [M48] Apple Rubber, [M49] Marco, [M50] Wevolver, [M51] icotek, [M52] Phoenix CES, [M53] Polycase, [M54] AIM, [M55] Bud, [M56] SD Association (microSD kart ölçüsü; belge açılmadı); [M15] IP-THERMAL'de kullanıldı. [R24] kablosuz yonga aile adları (V), [A33] Zilberstein (yalnızca atıf), [C26] freze çapı serisi (V; arama doğrulamadı), [D22] Al 6061 modülü. Yeni "Örnek kartlar" bölümü ([B1]–[B6]): Pico W ve Jetson PDF'leri indirilip okundu, depoya eklenmedi; Olimex kart dosyası tarayıcıda okundu. Katalogda `lindley`, `gent`, `appleRubber`, `wevolver`, `aim`, `bud`, `icotek`, `phoenixCes`, `automationDirect`, `polycase` kaynakları eklendi; IP-PORT-USAGE, IP-PLUG-ZONE ve IP-THERMAL eklendi (148 kural).

- **V2.10 (Aralık 2026):** kaydırarak takma yolu için kaynaklar. IP standartları ve rehberleri yapım kuralı vermez ([N9], [N10]); karar sızdırmaz konnektör ve kutu üreticilerinin uygulamasından ([M40]–[M45]) ve DFA ilkesinden ([A32], [M24]) çıkarıldı. [M38] ve [M39] okundu (ikincil); diğerleri arama özetinden, PDF'ler açılmadı. Katalogda `hammondSlide` eklendi; PORT-INSERT-SLIDE eklendi (145 kural).

- **V2.9 (Aralık 2026):** IP portları için kaynaklar. [M35] Amphenol RF IP67 SMA kablo takımı (ürün sayfası ve duyuru okundu; çizim açılmadı), [M36] USB-IF Type-C uyumluluk belgesi (fiş gövdesi zarfı; arama aracıyla okundu) ve [M37] Eng-Tips forumu (kanal–vida eti; varsayım) eklendi. Würth ve GCT IP67 SMA panel jakları elendi ([M35] notu). Katalogda `sma67` ve `usbif` kaynakları eklendi; IP-OPEN-PORT kalktı, IP-PORT-SEAL, IP-PORT-PANEL, PORT-PLUG, PORT-PLUG-REACH, IP-COVER-FIT, IP-COVER-ORING eklendi (144 kural).

- **V2.8 (Aralık 2026):** O-ring seçimi için kaynaklar. [M31] Parker yüz contası sayfası (basınç yönü, iç duvara oturma, gerilme), [M32] Parker malzeme seçim kılavuzu ve NBR, EPDM, silikon sayfaları, [M33] PSP metrik O-ring toleransları (ISO 3601-1 B) ve [M34] 75 × 1,5 NBR 70 dağıtıcı sayfası eklendi. Katalogda `parkerFace`, `parkerMat` ve `oringTol` kaynakları eklendi; IP-ORING ve IP-ORING-MAT (139 kural).

- **V2.7 (Aralık 2026):** arayüz, erişilebilirlik ve dosya biçimi bölümü ([U1]–[U5]). Kaynaklar şunlar için okundu: WAI-ARIA APG radyo grubu ve menü düğmesi desenleri, WCAG 2.2 1.4.3 ve 2.4.11, PKWARE APPNOTE 6.3.10. Okumada üç düzeltme yapıldı: kapalı menü öğeleri odaklanabilir oldu, ZIP'te gereken sürüm 1.0 yazılıyor, ZIP içi adlar temizleniyor. Katalog ve kural sayısı değişmedi (136).

- **V2.6 (Aralık 2026):** malzeme görünümü bölümü ([V1]–[V6]): 3B önizlemedeki doğal renkler için Ensinger ürün sayfaları ve Protolabs malzeme tablosu. Yalnızca görsel; katalog ve kural sayısı değişmedi (136).

- **V2.4 (Aralık 2026):** geçme kancası takma ve sökme kuvveti için kaynaklar. [K19] kullanımı kol eğme kuvveti P, takma ve ayırma kuvveti W, kendiliğinden kilitlenme ve Tablo 3 sürtünme katsayılarıyla genişletildi (LID-SNAP-FORCE). Kural dosyalarındaki çekme modülleri için [D1] kullanımı genişletildi, [D8]–[D21] eklendi ([D19] kontrol edilmedi). Katalogda `snapModulus` kaynağı eklendi (136 kural).

- **V2.3 (Aralık 2026):** geçmeli kapak için kaynaklar. [F22] Hubs, [F23] Fictiv ve [K19] Bayer kılavuzu doğrulandı ve kullanımları geçme kancası kurallarıyla genişletildi. [K21] Bayer ATI 1119 eklendi (izin verilen uzama tablosu, sık sökme azaltması, l/h sınırı). Malzeme veri sayfaları bölümü eklendi ([D1]–[D7]; [D4]–[D6] kontrol edilmedi). Katalogda `hubsSnap`, `bayerAti` ve `snapTds` kaynakları eklendi (135 kural).

- **V2.1 (Kasım 2026):** bağlantı elemanı tabloları bölümü ([T1]–[T14]): ISO 7047, ISO 7048, DIN 7985, ISO 10644 / ISO 10673, ISO 7051, Pozidriv iz çapları ve eski DIN karşılıkları; katalogda `iso7047` (FAS-CSK) ve `iso10644` (FAS-WASHER) kaynakları eklendi; [N4] başlığı yeni tiplerle güncellendi.

- **V2.0 (Kasım 2026):** katalogla eşleme tablosu (C12 `protolabsComplex` ve C19 `fictivGlossary` katalogda CNC-POCKET-DEPTH ve CNC-CUTOUT-TOOL kaynağı olarak eklendi); katalogda kullanılıp listede olmayan kaynaklar eklendi ([F23], [C25], [M26]–[M30], [N1]–[N8]); [K7] durumu ve "kontrol edilmedi" tanımı düzeltildi; kaynak kullanımları kural kimlikleriyle güncellendi.
