# Korpus: örnek kartlarda IP kutusu

Üretildi: 2026-12-08 · `tools/corpus.ps1` · 9 kart × 2 süreç × 2 IP × 4 senaryo = 144 hücre (+ 9 katı model).

Her hücre örnek kartla `selftest.ps1 -Build 0 -Instant 1` koşar; sayılar Anında tasarımdan sonraki ön incelemedir. Senaryo `default`: port başına varsayılan kullanım; `service`, `access`, `cable`: arayüz türü adlı ya da aileli bütün portlara aynı kullanım (`usageAll`; pin başlığı, köprü gibi iç ara bağlantılar hariç). Karta özel ayar yoktur.

| Kart | Süreç | IP | Senaryo | Hata | Uyarı | Kalan (kural:düzey) | Kararlar |
|---|---|---|---|---|---|---|---|
| arduino-uno-r3 | fdm/petg | IP65 | default | 0 | 0 | — | holeOff, lidMode, screwSize |
| arduino-uno-r3 | fdm/petg | IP65 | service | 0 | 0 | — | holeOff, lidMode, screwSize, setParam |
| arduino-uno-r3 | fdm/petg | IP65 | access | 0 | 1 | PORT-PLUG:warn | holeOff, lidMode, portEnclose, screwSize, sideRoom |
| arduino-uno-r3 | fdm/petg | IP65 | cable | 0 | 0 | — | holeOff, lidMode, screwSize |
| arduino-uno-r3 | fdm/petg | IP67 | default | 0 | 0 | — | holeOff, lidMode, screwSize |
| arduino-uno-r3 | fdm/petg | IP67 | service | 0 | 0 | — | holeOff, lidMode, screwSize, setParam |
| arduino-uno-r3 | fdm/petg | IP67 | access | 0 | 1 | PORT-PLUG:warn | holeOff, lidMode, portEnclose, screwSize, sideRoom |
| arduino-uno-r3 | fdm/petg | IP67 | cable | 0 | 0 | — | holeOff, lidMode, screwSize |
| arduino-uno-r3 | cnc/al6061 | IP65 | default | 0 | 0 | — | lidMode, screwSize, toolDiameter |
| arduino-uno-r3 | cnc/al6061 | IP65 | service | 0 | 0 | — | lidMode, screwSize, toolDiameter |
| arduino-uno-r3 | cnc/al6061 | IP65 | access | 0 | 1 | PORT-PLUG:warn | lidMode, portEnclose, screwSize, sideRoom, toolDiameter |
| arduino-uno-r3 | cnc/al6061 | IP65 | cable | 0 | 0 | — | lidMode, screwSize, toolDiameter |
| arduino-uno-r3 | cnc/al6061 | IP67 | default | 0 | 0 | — | lidMode, screwSize, toolDiameter |
| arduino-uno-r3 | cnc/al6061 | IP67 | service | 0 | 0 | — | lidMode, screwSize, toolDiameter |
| arduino-uno-r3 | cnc/al6061 | IP67 | access | 0 | 1 | PORT-PLUG:warn | lidMode, portEnclose, screwSize, sideRoom, toolDiameter |
| arduino-uno-r3 | cnc/al6061 | IP67 | cable | 0 | 0 | — | lidMode, screwSize, toolDiameter |
| beaglebone-black | fdm/petg | IP65 | default | 0 | 0 | — | holeOff, lidMode, screwSize |
| beaglebone-black | fdm/petg | IP65 | service | 0 | 0 | — | holeOff, lidMode, screwSize |
| beaglebone-black | fdm/petg | IP65 | access | 1 | 6 | PORT-PLUG:warn, PORT-PLUG-REACH:error, PORT-PLUG:warn, PORT-PLUG:warn, PORT-PLUG:warn, PORT-WEB:warn, PORT-WEB:warn | holeOff, lidMode, portEnclose×2, screwSize, setParam×5, sideRoom |
| beaglebone-black | fdm/petg | IP65 | cable | 0 | 0 | — | holeOff, lidMode, screwSize, sideRoom×2 |
| beaglebone-black | fdm/petg | IP67 | default | 0 | 0 | — | holeOff, lidMode, screwSize |
| beaglebone-black | fdm/petg | IP67 | service | 0 | 0 | — | holeOff, lidMode, screwSize, setParam×2 |
| beaglebone-black | fdm/petg | IP67 | access | 1 | 6 | PORT-PLUG:warn, PORT-PLUG-REACH:error, PORT-PLUG:warn, PORT-PLUG:warn, PORT-PLUG:warn, PORT-WEB:warn, PORT-WEB:warn | holeOff, lidMode, portEnclose×2, screwSize, setParam×5, sideRoom |
| beaglebone-black | fdm/petg | IP67 | cable | 0 | 0 | — | holeOff, lidMode, screwSize, sideRoom×2 |
| beaglebone-black | cnc/al6061 | IP65 | default | 0 | 0 | — | lidMode, screwSize, toolDiameter |
| beaglebone-black | cnc/al6061 | IP65 | service | 0 | 0 | — | lidMode, screwSize, toolDiameter |
| beaglebone-black | cnc/al6061 | IP65 | access | 0 | 9 | CNC-POCKET-DEPTH:warn, PORT-PLUG:warn, CNC-CUTOUT-TOOL:warn, PORT-PLUG:warn, PORT-PLUG:warn, PORT-CLIPPED:warn, PORT-PLUG:warn, PORT-WEB:warn, PORT-WEB:warn | lidMode, portEnclose, screwSize, sideRoom |
| beaglebone-black | cnc/al6061 | IP65 | cable | 0 | 0 | — | lidMode, screwSize, toolDiameter |
| beaglebone-black | cnc/al6061 | IP67 | default | 0 | 0 | — | lidMode, screwSize, toolDiameter |
| beaglebone-black | cnc/al6061 | IP67 | service | 0 | 0 | — | lidMode, screwSize, toolDiameter |
| beaglebone-black | cnc/al6061 | IP67 | access | 1 | 7 | PORT-PLUG:warn, PORT-PLUG-REACH:error, CNC-CUTOUT-TOOL:warn, PORT-PLUG:warn, PORT-PLUG:warn, PORT-PLUG:warn, PORT-WEB:warn, PORT-WEB:warn | holeOff, lidMode, portEnclose, sideRoom, toolDiameter |
| beaglebone-black | cnc/al6061 | IP67 | cable | 0 | 0 | — | lidMode, screwSize, sideRoom, toolDiameter |
| esp32-devkitc | fdm/petg | IP65 | default | 0 | 0 | — | lidMode, sideRoom×2 |
| esp32-devkitc | fdm/petg | IP65 | service | 0 | 0 | — | lidMode, sideRoom×2 |
| esp32-devkitc | fdm/petg | IP65 | access | 0 | 1 | PORT-PLUG:warn | lidMode, setParam×3, sideRoom |
| esp32-devkitc | fdm/petg | IP65 | cable | 0 | 0 | — | lidMode, sideRoom×2 |
| esp32-devkitc | fdm/petg | IP67 | default | 0 | 0 | — | lidMode, sideRoom×2 |
| esp32-devkitc | fdm/petg | IP67 | service | 0 | 0 | — | lidMode, setParam, sideRoom×2 |
| esp32-devkitc | fdm/petg | IP67 | access | 0 | 1 | PORT-PLUG:warn | lidMode, sideRoom |
| esp32-devkitc | fdm/petg | IP67 | cable | 0 | 0 | — | lidMode, sideRoom×2 |
| esp32-devkitc | cnc/al6061 | IP65 | default | 0 | 0 | — | lidMode, lidSel, sideRoom×2, toolDiameter |
| esp32-devkitc | cnc/al6061 | IP65 | service | 0 | 0 | — | lidMode, lidSel, screwMaterial, toolDiameter |
| esp32-devkitc | cnc/al6061 | IP65 | access | 0 | 1 | PORT-PLUG:warn | lidMode, lidSel, sideRoom×3, toolDiameter |
| esp32-devkitc | cnc/al6061 | IP65 | cable | 0 | 0 | — | lidMode, lidSel, sideRoom×2, toolDiameter |
| esp32-devkitc | cnc/al6061 | IP67 | default | 0 | 0 | — | lidMode, lidSel, screwMaterial, toolDiameter |
| esp32-devkitc | cnc/al6061 | IP67 | service | 0 | 0 | — | lidMode, lidSel, screwMaterial, toolDiameter |
| esp32-devkitc | cnc/al6061 | IP67 | access | 0 | 1 | PORT-PLUG:warn | lidMode, lidSel, sideRoom×2, toolDiameter |
| esp32-devkitc | cnc/al6061 | IP67 | cable | 0 | 0 | — | lidMode, lidSel, screwMaterial, toolDiameter |
| jetson-nano | fdm/petg | IP65 | default | 0 | 0 | — | holeOff, lidMode |
| jetson-nano | fdm/petg | IP65 | service | 0 | 0 | — | holeOff, lidMode |
| jetson-nano | fdm/petg | IP65 | access | 1 | 10 | PORT-PLUG:warn, PORT-PLUG:warn, PORT-PLUG:warn, PORT-PLUG:warn, PORT-PLUG-REACH:error, PORT-PLUG:warn, PORT-WEB:warn, PORT-WEB:warn, PORT-WEB:warn, IP-CLAMP-PITCH:warn, IP-CLAMP-PITCH:warn | holeOff, lidMode, portEnclose, sideRoom |
| jetson-nano | fdm/petg | IP65 | cable | 0 | 1 | IP-CLAMP-PITCH:warn | holeOff, lidMode, sideRoom |
| jetson-nano | fdm/petg | IP67 | default | 0 | 0 | — | holeOff, lidMode |
| jetson-nano | fdm/petg | IP67 | service | 0 | 0 | — | holeOff, lidMode |
| jetson-nano | fdm/petg | IP67 | access | 0 | 13 | PORT-PLUG:warn, PORT-PLUG:warn, PORT-PLUG:warn, PORT-PLUG:warn, PORT-PLUG:warn, PORT-PLUG:warn, PORT-WEB:warn, PORT-WEB:warn, PORT-WEB:warn, PORT-WEB:warn, FAS-LENGTH:warn, IP-CLAMP-PITCH:warn, IP-CLAMP-PITCH:warn | holeOff, sideRoom |
| jetson-nano | fdm/petg | IP67 | cable | 0 | 1 | IP-CLAMP-PITCH:warn | holeOff, lidMode, sideRoom |
| jetson-nano | cnc/al6061 | IP65 | default | 0 | 0 | — | lidMode, toolDiameter |
| jetson-nano | cnc/al6061 | IP65 | service | 0 | 0 | — | lidMode, toolDiameter |
| jetson-nano | cnc/al6061 | IP65 | access | 1 | 12 | PORT-PLUG:warn, PORT-PLUG:warn, PORT-PLUG:warn, PORT-PLUG:warn, PORT-PLUG:warn, PORT-PLUG-REACH:error, CNC-CUTOUT-TOOL:warn, PORT-PLUG:warn, PORT-WEB:warn, PORT-WEB:warn, PORT-WEB:warn, PORT-WEB:warn, PORT-WEB:warn | lidMode, sideRoom, toolDiameter |
| jetson-nano | cnc/al6061 | IP65 | cable | 0 | 0 | — | lidMode, sideRoom, toolDiameter |
| jetson-nano | cnc/al6061 | IP67 | default | 0 | 0 | — | lidMode, toolDiameter |
| jetson-nano | cnc/al6061 | IP67 | service | 0 | 0 | — | lidMode, toolDiameter |
| jetson-nano | cnc/al6061 | IP67 | access | 1 | 12 | CNC-POCKET-DEPTH:warn, PORT-PLUG:warn, PORT-PLUG:warn, PORT-PLUG:warn, PORT-PLUG:warn, PORT-PLUG:warn, PORT-PLUG-REACH:error, CNC-CUTOUT-TOOL:warn, PORT-PLUG:warn, PORT-WEB:warn, PORT-WEB:warn, PORT-WEB:warn, PORT-WEB:warn | lidMode, sideRoom, toolDiameter |
| jetson-nano | cnc/al6061 | IP67 | cable | 0 | 0 | — | lidMode, sideRoom, toolDiameter |
| nucleo-64 | fdm/petg | IP65 | default | 0 | 0 | — | lidMode, screwSize |
| nucleo-64 | fdm/petg | IP65 | service | 0 | 0 | — | lidMode, screwSize |
| nucleo-64 | fdm/petg | IP65 | access | 0 | 1 | PORT-PLUG:warn | lidMode, screwSize |
| nucleo-64 | fdm/petg | IP65 | cable | 0 | 0 | — | lidMode, screwSize |
| nucleo-64 | fdm/petg | IP67 | default | 0 | 0 | — | lidMode, screwSize |
| nucleo-64 | fdm/petg | IP67 | service | 0 | 0 | — | lidMode, screwSize |
| nucleo-64 | fdm/petg | IP67 | access | 0 | 1 | PORT-PLUG:warn | lidMode, screwSize |
| nucleo-64 | fdm/petg | IP67 | cable | 0 | 0 | — | lidMode, screwSize |
| nucleo-64 | cnc/al6061 | IP65 | default | 0 | 0 | — | lidMode, screwSize, toolDiameter |
| nucleo-64 | cnc/al6061 | IP65 | service | 0 | 0 | — | lidMode, screwSize, toolDiameter |
| nucleo-64 | cnc/al6061 | IP65 | access | 0 | 1 | PORT-PLUG:warn | lidMode, screwSize, toolDiameter |
| nucleo-64 | cnc/al6061 | IP65 | cable | 0 | 0 | — | lidMode, screwSize, toolDiameter |
| nucleo-64 | cnc/al6061 | IP67 | default | 0 | 0 | — | lidMode, screwSize, toolDiameter |
| nucleo-64 | cnc/al6061 | IP67 | service | 0 | 0 | — | lidMode, screwSize, toolDiameter |
| nucleo-64 | cnc/al6061 | IP67 | access | 0 | 1 | PORT-PLUG:warn | lidMode, screwSize, toolDiameter |
| nucleo-64 | cnc/al6061 | IP67 | cable | 0 | 0 | — | lidMode, screwSize, toolDiameter |
| olimex-esp32-evb | fdm/petg | IP65 | default | 0 | 0 | — | lidMode, sideRoom |
| olimex-esp32-evb | fdm/petg | IP65 | service | 0 | 0 | — | lidMode, sideRoom |
| olimex-esp32-evb | fdm/petg | IP65 | access | 0 | 2 | PORT-PLUG:warn, IP-CLAMP-PITCH:warn | sideRoom |
| olimex-esp32-evb | fdm/petg | IP65 | cable | 0 | 0 | — | lidMode, sideRoom |
| olimex-esp32-evb | fdm/petg | IP67 | default | 0 | 0 | — | lidMode, sideRoom |
| olimex-esp32-evb | fdm/petg | IP67 | service | 0 | 0 | — | lidMode, sideRoom |
| olimex-esp32-evb | fdm/petg | IP67 | access | 0 | 2 | PORT-PLUG:warn, IP-CLAMP-PITCH:warn | sideRoom |
| olimex-esp32-evb | fdm/petg | IP67 | cable | 0 | 0 | — | lidMode, sideRoom |
| olimex-esp32-evb | cnc/al6061 | IP65 | default | 0 | 0 | — | lidMode, lidSel, screwMaterial, toolDiameter |
| olimex-esp32-evb | cnc/al6061 | IP65 | service | 0 | 0 | — | lidMode, lidSel, screwMaterial, toolDiameter |
| olimex-esp32-evb | cnc/al6061 | IP65 | access | 0 | 2 | PORT-PLUG:warn, IP-CLAMP-PITCH:warn | lidSel, sideRoom, toolDiameter |
| olimex-esp32-evb | cnc/al6061 | IP65 | cable | 0 | 0 | — | lidMode, lidSel, screwMaterial, toolDiameter |
| olimex-esp32-evb | cnc/al6061 | IP67 | default | 0 | 0 | — | lidMode, lidSel, sideRoom, toolDiameter |
| olimex-esp32-evb | cnc/al6061 | IP67 | service | 0 | 0 | — | lidMode, lidSel, screwMaterial, toolDiameter |
| olimex-esp32-evb | cnc/al6061 | IP67 | access | 0 | 2 | PORT-PLUG:warn, IP-CLAMP-PITCH:warn | lidSel, sideRoom, toolDiameter |
| olimex-esp32-evb | cnc/al6061 | IP67 | cable | 0 | 0 | — | lidMode, lidSel, screwMaterial, toolDiameter |
| ornek-kart | fdm/petg | IP65 | default | 0 | 0 | — | lidMode |
| ornek-kart | fdm/petg | IP65 | service | 0 | 0 | — | lidMode |
| ornek-kart | fdm/petg | IP65 | access | 0 | 3 | PORT-PLUG:warn, PORT-PLUG:warn, FAS-CORNER-AXIS:warn | lidMode, setParam×2 |
| ornek-kart | fdm/petg | IP65 | cable | 0 | 0 | — | lidMode |
| ornek-kart | fdm/petg | IP67 | default | 0 | 0 | — | lidMode |
| ornek-kart | fdm/petg | IP67 | service | 0 | 0 | — | lidMode |
| ornek-kart | fdm/petg | IP67 | access | 0 | 3 | PORT-PLUG:warn, PORT-PLUG:warn, FAS-CORNER-AXIS:warn | lidMode, setParam×3, sideRoom |
| ornek-kart | fdm/petg | IP67 | cable | 0 | 0 | — | lidMode |
| ornek-kart | cnc/al6061 | IP65 | default | 0 | 0 | — | lidMode, toolDiameter |
| ornek-kart | cnc/al6061 | IP65 | service | 0 | 0 | — | lidMode, toolDiameter |
| ornek-kart | cnc/al6061 | IP65 | access | 0 | 1 | PORT-PLUG:warn | portEnclose, sideRoom, toolDiameter |
| ornek-kart | cnc/al6061 | IP65 | cable | 0 | 0 | — | lidMode, toolDiameter |
| ornek-kart | cnc/al6061 | IP67 | default | 0 | 0 | — | lidMode, toolDiameter |
| ornek-kart | cnc/al6061 | IP67 | service | 0 | 0 | — | lidMode, toolDiameter |
| ornek-kart | cnc/al6061 | IP67 | access | 0 | 4 | CNC-POCKET-DEPTH:warn, PORT-PLUG:warn, PORT-PLUG:warn, FAS-CORNER-AXIS:warn | cornerAxis, insertRoom, lidMode, setParam×2, sideRoom |
| ornek-kart | cnc/al6061 | IP67 | cable | 0 | 0 | — | lidMode, toolDiameter |
| pico-w | fdm/petg | IP65 | default | 0 | 2 | RF-KEEPOUT-METAL:warn, FAS-HEAD-CLEAR:warn | holeOff, lidMode |
| pico-w | fdm/petg | IP65 | service | 0 | 2 | RF-KEEPOUT-METAL:warn, FAS-HEAD-CLEAR:warn | holeOff, lidMode |
| pico-w | fdm/petg | IP65 | access | 0 | 3 | RF-KEEPOUT-METAL:warn, PORT-PLUG:warn, FAS-HEAD-CLEAR:warn | holeOff, lidMode, sideRoom |
| pico-w | fdm/petg | IP65 | cable | 0 | 2 | RF-KEEPOUT-METAL:warn, FAS-HEAD-CLEAR:warn | holeOff, lidMode |
| pico-w | fdm/petg | IP67 | default | 0 | 2 | RF-KEEPOUT-METAL:warn, FAS-HEAD-CLEAR:warn | holeOff, lidMode |
| pico-w | fdm/petg | IP67 | service | 0 | 2 | RF-KEEPOUT-METAL:warn, FAS-HEAD-CLEAR:warn | holeOff, lidMode, setParam×2 |
| pico-w | fdm/petg | IP67 | access | 0 | 3 | RF-KEEPOUT-METAL:warn, PORT-PLUG:warn, FAS-HEAD-CLEAR:warn | holeOff, lidMode, sideRoom |
| pico-w | fdm/petg | IP67 | cable | 0 | 2 | RF-KEEPOUT-METAL:warn, FAS-HEAD-CLEAR:warn | holeOff, lidMode |
| pico-w | cnc/al6061 | IP65 | default | 0 | 1 | FAS-HEAD-CLEAR:warn | holeOff, lidMode, lidSel, screwMaterial, toolDiameter |
| pico-w | cnc/al6061 | IP65 | service | 0 | 1 | FAS-HEAD-CLEAR:warn | holeOff, lidMode, lidSel, screwMaterial |
| pico-w | cnc/al6061 | IP65 | access | 0 | 2 | PORT-PLUG:warn, FAS-HEAD-CLEAR:warn | holeOff, lidMode, lidSel, screwMaterial, sideRoom, toolDiameter |
| pico-w | cnc/al6061 | IP65 | cable | 0 | 1 | FAS-HEAD-CLEAR:warn | holeOff, lidMode, lidSel, screwMaterial, toolDiameter |
| pico-w | cnc/al6061 | IP67 | default | 0 | 1 | FAS-HEAD-CLEAR:warn | holeOff, lidMode, lidSel, screwMaterial, toolDiameter |
| pico-w | cnc/al6061 | IP67 | service | 0 | 1 | FAS-HEAD-CLEAR:warn | holeOff, lidMode, lidSel, screwMaterial |
| pico-w | cnc/al6061 | IP67 | access | 0 | 2 | PORT-PLUG:warn, FAS-HEAD-CLEAR:warn | holeOff, lidMode, lidSel, screwMaterial, setParam×2, sideRoom, toolDiameter |
| pico-w | cnc/al6061 | IP67 | cable | 0 | 1 | FAS-HEAD-CLEAR:warn | holeOff, lidMode, lidSel, screwMaterial, toolDiameter |
| raspberry-pi-4b | fdm/petg | IP65 | default | 0 | 0 | — | holeOff, lidMode |
| raspberry-pi-4b | fdm/petg | IP65 | service | 0 | 0 | — | holeOff, lidMode, setParam |
| raspberry-pi-4b | fdm/petg | IP65 | access | 0 | 6 | PORT-PLUG:warn, PORT-PLUG:warn, PORT-PLUG:warn, PORT-PLUG:warn, FAS-LENGTH:warn, IP-CLAMP-PITCH:warn | holeOff, portEnclose×2, sideRoom |
| raspberry-pi-4b | fdm/petg | IP65 | cable | 0 | 0 | — | holeOff, lidMode, setParam×2 |
| raspberry-pi-4b | fdm/petg | IP67 | default | 0 | 0 | — | holeOff, lidMode |
| raspberry-pi-4b | fdm/petg | IP67 | service | 0 | 0 | — | holeOff, lidMode |
| raspberry-pi-4b | fdm/petg | IP67 | access | 0 | 6 | PORT-PLUG:warn, PORT-PLUG:warn, PORT-PLUG:warn, PORT-PLUG:warn, FAS-CORNER-AXIS:warn, IP-CLAMP-PITCH:warn | holeOff, lidMode, portEnclose×2, setParam×4, sideRoom×2 |
| raspberry-pi-4b | fdm/petg | IP67 | cable | 0 | 0 | — | holeOff, lidMode, setParam×3 |
| raspberry-pi-4b | cnc/al6061 | IP65 | default | 0 | 0 | — | lidMode, lidSel, screwMaterial, toolDiameter |
| raspberry-pi-4b | cnc/al6061 | IP65 | service | 0 | 0 | — | lidMode, lidSel, screwMaterial, toolDiameter |
| raspberry-pi-4b | cnc/al6061 | IP65 | access | 0 | 7 | PORT-PLUG:warn, PORT-PLUG:warn, PORT-PLUG:warn, PORT-PLUG:warn, FAS-LENGTH:warn, LID-TUBE-SLENDER:warn, IP-CLAMP-PITCH:warn | holeOff, lidSel, portEnclose, sideRoom, toolDiameter |
| raspberry-pi-4b | cnc/al6061 | IP65 | cable | 0 | 0 | — | lidMode, lidSel, screwMaterial, setParam, toolDiameter |
| raspberry-pi-4b | cnc/al6061 | IP67 | default | 0 | 0 | — | lidMode, lidSel, screwMaterial, toolDiameter |
| raspberry-pi-4b | cnc/al6061 | IP67 | service | 0 | 0 | — | lidMode, lidSel, screwMaterial, setParam, toolDiameter |
| raspberry-pi-4b | cnc/al6061 | IP67 | access | 0 | 9 | CNC-POCKET-DEPTH:warn, CNC-POCKET-DEPTH:warn, PORT-PLUG:warn, PORT-PLUG:warn, PORT-PLUG:warn, PORT-PLUG:warn, FAS-LENGTH:warn, LID-TUBE-SLENDER:warn, IP-CLAMP-PITCH:warn | lidSel, portEnclose×2, screwMaterial, sideRoom |
| raspberry-pi-4b | cnc/al6061 | IP67 | cable | 0 | 0 | — | lidMode, lidSel, screwMaterial, setParam×2, toolDiameter |

## Özet

- Hatasız hücre: **138 / 144**.
- Hatalı hücreler:
  - beaglebone-black fdm/petg IP65 access: PORT-PLUG-REACH (Kullanıcı kararı gerekir (seçilen port kullanımı korunur): Servise çevir.)
  - beaglebone-black fdm/petg IP67 access: PORT-PLUG-REACH (Kullanıcı kararı gerekir (seçilen port kullanımı korunur): Servise çevir.)
  - beaglebone-black cnc/al6061 IP67 access: PORT-PLUG-REACH (Kullanıcı kararı gerekir (seçilen port kullanımı korunur): Servise çevir.)
  - jetson-nano fdm/petg IP65 access: PORT-PLUG-REACH (Kullanıcı kararı gerekir (seçilen port kullanımı korunur): Servise çevir.)
  - jetson-nano cnc/al6061 IP65 access: PORT-PLUG-REACH (Kullanıcı kararı gerekir (seçilen port kullanımı korunur): Servise çevir.)
  - jetson-nano cnc/al6061 IP67 access: PORT-PLUG-REACH (Kullanıcı kararı gerekir (seçilen port kullanımı korunur): Servise çevir.)
- Kalan uyarılar (kural, hücre sayısı, ilk nedeni); düzeltmesi olmayan: **32**:
  - CNC-CUTOUT-TOOL (4 hücre): Bu kararlarla giderilemiyor (gereksinim ya da kart geometrisi). — beaglebone-black cnc/al6061 IP65 access; beaglebone-black cnc/al6061 IP67 access; jetson-nano cnc/al6061 IP65 access; jetson-nano cnc/al6061 IP67 access
  - CNC-POCKET-DEPTH (4 hücre): Önerilen çözüm denendi; toplamda daha iyi sonuç vermedi. — beaglebone-black cnc/al6061 IP65 access; jetson-nano cnc/al6061 IP67 access; ornek-kart cnc/al6061 IP67 access; raspberry-pi-4b cnc/al6061 IP67 access
  - FAS-CORNER-AXIS (4 hücre): Önerilen çözüm denendi; toplamda daha iyi sonuç vermedi. — ornek-kart fdm/petg IP65 access; ornek-kart fdm/petg IP67 access; ornek-kart cnc/al6061 IP67 access; raspberry-pi-4b fdm/petg IP67 access
  - FAS-HEAD-CLEAR (16 hücre): Kart tutması için en az 3 montaj deliği korunur. — pico-w fdm/petg IP65 default; pico-w fdm/petg IP65 service; pico-w fdm/petg IP65 access; pico-w fdm/petg IP65 cable; pico-w fdm/petg IP67 default; pico-w fdm/petg IP67 service; pico-w fdm/petg IP67 access; pico-w fdm/petg IP67 cable; pico-w cnc/al6061 IP65 default; pico-w cnc/al6061 IP65 service; pico-w cnc/al6061 IP65 access; pico-w cnc/al6061 IP65 cable; pico-w cnc/al6061 IP67 default; pico-w cnc/al6061 IP67 service; pico-w cnc/al6061 IP67 access; pico-w cnc/al6061 IP67 cable
  - FAS-LENGTH (4 hücre): Önerilen çözüm denendi; toplamda daha iyi sonuç vermedi. — jetson-nano fdm/petg IP67 access; raspberry-pi-4b fdm/petg IP65 access; raspberry-pi-4b cnc/al6061 IP65 access; raspberry-pi-4b cnc/al6061 IP67 access
  - IP-CLAMP-PITCH (12 hücre): Bu kararlarla giderilemiyor (gereksinim ya da kart geometrisi). — jetson-nano fdm/petg IP65 access; jetson-nano fdm/petg IP65 cable; jetson-nano fdm/petg IP67 access; jetson-nano fdm/petg IP67 cable; olimex-esp32-evb fdm/petg IP65 access; olimex-esp32-evb fdm/petg IP67 access; olimex-esp32-evb cnc/al6061 IP65 access; olimex-esp32-evb cnc/al6061 IP67 access; raspberry-pi-4b fdm/petg IP65 access; raspberry-pi-4b fdm/petg IP67 access; raspberry-pi-4b cnc/al6061 IP65 access; raspberry-pi-4b cnc/al6061 IP67 access
  - LID-TUBE-SLENDER (2 hücre): Önerilen çözüm denendi; toplamda daha iyi sonuç vermedi. — raspberry-pi-4b cnc/al6061 IP65 access; raspberry-pi-4b cnc/al6061 IP67 access
  - PORT-CLIPPED (1 hücre): Bu kararlarla giderilemiyor (gereksinim ya da kart geometrisi). — beaglebone-black cnc/al6061 IP65 access
  - PORT-PLUG (36 hücre): Kullanıcı girdisi gerekir: Fiş ölçüsü gir. — arduino-uno-r3 fdm/petg IP65 access; arduino-uno-r3 fdm/petg IP67 access; arduino-uno-r3 cnc/al6061 IP65 access; arduino-uno-r3 cnc/al6061 IP67 access; beaglebone-black fdm/petg IP65 access; beaglebone-black fdm/petg IP67 access; beaglebone-black cnc/al6061 IP65 access; beaglebone-black cnc/al6061 IP67 access; esp32-devkitc fdm/petg IP65 access; esp32-devkitc fdm/petg IP67 access; esp32-devkitc cnc/al6061 IP65 access; esp32-devkitc cnc/al6061 IP67 access; jetson-nano fdm/petg IP65 access; jetson-nano fdm/petg IP67 access; jetson-nano cnc/al6061 IP65 access; jetson-nano cnc/al6061 IP67 access; nucleo-64 fdm/petg IP65 access; nucleo-64 fdm/petg IP67 access; nucleo-64 cnc/al6061 IP65 access; nucleo-64 cnc/al6061 IP67 access; olimex-esp32-evb fdm/petg IP65 access; olimex-esp32-evb fdm/petg IP67 access; olimex-esp32-evb cnc/al6061 IP65 access; olimex-esp32-evb cnc/al6061 IP67 access; ornek-kart fdm/petg IP65 access; ornek-kart fdm/petg IP67 access; ornek-kart cnc/al6061 IP65 access; ornek-kart cnc/al6061 IP67 access; pico-w fdm/petg IP65 access; pico-w fdm/petg IP67 access; pico-w cnc/al6061 IP65 access; pico-w cnc/al6061 IP67 access; raspberry-pi-4b fdm/petg IP65 access; raspberry-pi-4b fdm/petg IP67 access; raspberry-pi-4b cnc/al6061 IP65 access; raspberry-pi-4b cnc/al6061 IP67 access
  - PORT-WEB (8 hücre): Bu kararlarla giderilemiyor (gereksinim ya da kart geometrisi). — beaglebone-black fdm/petg IP65 access; beaglebone-black fdm/petg IP67 access; beaglebone-black cnc/al6061 IP65 access; beaglebone-black cnc/al6061 IP67 access; jetson-nano fdm/petg IP65 access; jetson-nano fdm/petg IP67 access; jetson-nano cnc/al6061 IP65 access; jetson-nano cnc/al6061 IP67 access
  - RF-KEEPOUT-METAL (8 hücre): Kart tutması için en az 3 montaj deliği korunur. — pico-w fdm/petg IP65 default; pico-w fdm/petg IP65 service; pico-w fdm/petg IP65 access; pico-w fdm/petg IP65 cable; pico-w fdm/petg IP67 default; pico-w fdm/petg IP67 service; pico-w fdm/petg IP67 access; pico-w fdm/petg IP67 cable
- Katı model (FDM PETG, IP65, varsayılan kullanım, Anında tasarımdan sonra):
  - arduino-uno-r3: üretildi; son inceleme temiz
  - beaglebone-black: üretildi; son inceleme temiz
  - esp32-devkitc: üretildi; son inceleme temiz
  - jetson-nano: üretildi; son inceleme temiz
  - nucleo-64: üretildi; son inceleme temiz
  - olimex-esp32-evb: üretildi; son inceleme temiz
  - ornek-kart: üretildi; son inceleme temiz
  - pico-w: üretildi; son inceleme temiz
  - raspberry-pi-4b: üretildi; son inceleme temiz

<!-- korpus-notlar -->

## Görülmemiş kartlar (spec §4.9)

Dört kart kurallar bitene kadar korpusa alınmadı: Raspberry Pi Pico W, BeagleBone Black (Rev C), Olimex ESP32-EVB (Rev L) ve NVIDIA Jetson Nano geliştirme kiti (P3449 taşıyıcı kart). Her biri üreticinin yayımladığı belgelerden `tools/make-sample-step.ps1` ile kutu gövdeli STEP olarak modellendi (kaynaklar: `docs/KAYNAKLAR.md`, "Örnek kartlar"):

- *Pico W:* veri sayfasındaki kart ve delik ölçüleri, bileşen yerleşim çizimi. Anten bakır izdir; ayrı anten katısı yoktur. Kablosuz çip (CYW43439) kalkanın altındadır.
- *BeagleBone Black:* SRM'nin mekanik çizimleri ve konnektör listesi; P8/P9 genişleme başlıkları alt uçlarıyla.
- *Olimex ESP32-EVB:* üreticinin KiCad kart dosyası. Parçalar başvuru kodu ve BOM değeriyle adlıdır (ör. `LAN1_RJLBC-060TC1_LPJ4013EDNL`).
- *Jetson Nano:* delikler NVIDIA forumundaki P3449 PCB çiziminden; konnektör konumları kullanıcı kılavuzunun üst ve ön görünüşlerinden ölçekle (±2 mm).

Parça adı, başvuru kodu ile üreticinin o parçaya verdiği etikettir; algılama kurallarına bakılarak seçilmedi. İlk koşudan sonra STEP dosyalarına ve parça adlarına dokunulmadı.

### İlk koşu (düzeltmesiz)

4 kart × 16 hücre: **57 / 64** hatasız. Varsayılan IP65 FDM'de dört kartın da katı modeli kuruldu; son inceleme temiz. Düzeltmesi olmayan uyarı: 25.

| Kart | Hatasız | Hatalı hücreler (hepsi `access`) |
|---|---|---|
| pico-w | 16 / 16 | — |
| olimex-esp32-evb | 16 / 16 | — |
| beaglebone-black | 12 / 16 | FDM IP65, IP67: PORT-PLUG-REACH (microSD); CNC IP65, IP67: IP-RIM ve IP-COVER-FIT (et 2 mm; conta kanalı 3,8 mm, port kapağı vidası 3,7 mm ister) |
| jetson-nano | 13 / 16 | FDM IP65; CNC IP65, IP67: PORT-PLUG-REACH (microSD; FDM IP65'te yuva dış yüzden 12,8 mm içeride) |

Sessiz kaçaklar (hata vermeyen ama yanlış sonuç):

- Pico W'nin `SH1_U19_CYW43439` ve Olimex'in `U3_ESP32-WROOM-32E-N4` parçaları RF sayılmadı. RF kuralları koşmadı; CNC alüminyum gövde uyarısız önerildi.
- Jetson'un `J6_HDMI_Type_A_and_DP_stacked` parçası USB-A ailesine girdi ("Type A" alt türü HDMI arayüz sözcüğünden önce eşleşti); fiş zarfı yanlıştı.

### Nedenler ve genel düzeltmeler

1. **İç ara bağlantı dış port sayıldı.** Yan port adındaki "conn" sözcüğüyle de açılıyordu; oysa "conn" her konnektörün sınıf sözcüğüdür (KiCad `Connector_*` kitaplıkları, IPC adları). BBB'nin P8/P9 `Expansion_Connector` (2 × 23 pin başlığı), Jetson'un J40 `Button_Header` ve J48 `Power_Jack_USB_Power_Select_Jumper` parçaları yan port oldu. `access` senaryosunda bunlara kapaklı açıklık açıldı. Kapak geçmesi düzeltmeleri kaviteyi microSD tarafında büyüttü; BBB CNC'de duvar kalınlaşamadı. *Düzeltme:* port adla yalnızca arayüz türü sözcüğüyle açılır (usb, rj45/ethernet, hdmi, jack, terminal, sma, sd, button…). İç ara bağlantı sınıfları (header, jumper, pin socket, IDC, FFC/FPC, board-to-board, mezzanine, DIMM) bunu engeller. Kablo ucu konnektörleri (terminal, Phoenix, JST, Molex, XT) üreticisi karttaki parçaya "header" dese de port kalır. `usageAll` kapsamı aynı yüklemi kullanır. Fiş zarfının genel yedeği her konnektör sınıfına uygulanmaya devam eder (kullanıcının açtığı portun da fişi vardır).
2. **Kablosuz çip adla tanınmadı.** *Düzeltme:* kablosuz SoC ve modül aileleri RF sayılır (V, üretici ürün hattı adları): Espressif ESP32/ESP8266/WROOM/WROVER, Infineon CYW43, Broadcom BCM43, Nordic nRF, TI CC1101/CC13xx/CC25xx/CC26xx/CC32xx, Semtech SX126x/SX127x/LLCC68, HopeRF RFM, XBee, STM32WB/WL, EFR32, RTL87xx, WL18xx, ATWINC; WLAN, wireless, Zigbee. Ada bağlı olmayan güvenlik ağı: iletken gövdede adla tanınan RF parçası yoksa RF-METAL-BODY bilgi verir ("kartta radyo varsa gövde onu keser"). Panel RF hedef listesinde anten adlı parçalar önce gelir.
3. **Konnektör ailesinde sıra.** *Düzeltme:* önce arayüz sözcüğüne, sonra alt tür harfine bakılır (HDMI, USB'den önce: "HDMI Type A/C" → hdmi, "Type D" → micro-hdmi). Alt tür ve arayüz iki sırada da tanınır ("Micro-B USB", "Mini-B USB").

Testler `web/test/catalog.html` içindeki "V2.11 görülmemiş kartlar (spec §4.9)" bölümündedir (`v211g`): port adı, konnektör ailesi, RF adı, RF-METAL-BODY davranışı ve aşağıdaki neden metni. Her biri önce kırmızı, sonra yeşil koştu.

**Kalan neden metni.** Anında tasarım kullanıcının seçtiği port kullanımını (port başına seçim, kapatılan ya da elle eklenen port, senaryo `usageAll`) değiştirmez. Bu yüzden önerilen "Servise çevir" düzeltmesi hiç denenmez; rapor yine de "Önerilen çözüm denendi; toplamda daha iyi sonuç vermedi" diyordu. Artık "Kullanıcı kararı gerekir (seçilen port kullanımı korunur): Servise çevir." yazar. Tasarım değişmedi, yalnızca metin.

**Sızıntı.** Üç düzeltme görülmemiş kartlar görüldükten sonra yazıldı. Bundan sonra bu dört kart korpusun parçasıdır, görülmemiş değildir. Genellemenin ölçüsü yukarıdaki ilk koşudur; düzeltme sonrası sayılar görülmemiş kart ölçüsü değildir. Karta özel kural ya da ayar yoktur; düzeltmeler bütün kartlara aynı uygulanır ve eski beş kartın sonucu değişmedi.

**Düzeltilmeyenler (rapor edilir).**

- Olimex'in yalnızca parça numarasıyla adlanmış parçaları (LAN1 RJ45, PWR1 DC jakı, CON1/CON2 klemens, BAT1 pil konnektörü) port olarak tanınmaz; varsayılan IP tasarımında güç için rakor yoktur. Kullanıcı bunları port listesinden açar.
- Jetson'un `J38_POE_Power_over_Ethernet` parçası (gerçekte pin başlığı) adındaki "Ethernet" sözcüğüyle RJ45 portu sayılır.
- BBB'nin `P3_USB_Host` ve `P4_USB_Client` parçalarının ailesi yoktur (alt tür sözcüğü yok); PORT-PLUG fiş ölçüsünü sorar.
- Pico W'de (2; 16,2) deliğinin M2 vida başı (Ø4) `J1_micro_USB_port` ile çakışır (FAS-HEAD-CLEAR). Kartı tutmak için en az 3 delik korunur; aramanın kararları içinde çözümü yoktur.

### Düzeltmelerden sonra (9 kart)

- **138 / 144** hatasız. 9 kartın hepsinde varsayılan IP65 FDM katı modeli kuruldu, son inceleme temiz. Eski beş kart önceki raporla aynıdır (80 / 80, düzeltmesi olmayan uyarı 0).
- Görülmemiş kartlar **58 / 64**: Pico W 16 / 16, Olimex 16 / 16, BBB 13 / 16 (ilk koşuda 12), Jetson 13 / 16 (aynı üç hücre). BBB CNC `access` hücrelerindeki IP-RIM ve IP-COVER-FIT, pin başlıkları port sayılmayınca kalktı.
- Kalan 6 hatanın hepsi `access` senaryosunda microSD yuvasındaki PORT-PLUG-REACH'tir. microSD kartın gövdesi 15 mm, kavrama payı 10 mm (V); kart en çok 5 mm derine itilebilir. Yuva dış yüzden 6,6–15,5 mm içeridedir: duvar ve conta eti, port kapağı ve fiş bölgesi payı; altı hücrenin beşinde kenar boss'ları o kenarı 4–7,6 mm daha uzatır. Kural eksikliği değildir: `access` her porta kapak açar, Anında tasarım kullanıcının seçtiği kullanımı değiştirmez, bulgu "Servise çevir" önerir. Literatürde SD kart kapak açılarak kullanılır (IP-PORT-USAGE, varsayılan kullanım "kullanılmıyor" ya da servis).
- Düzeltmesi olmayan 32 uyarının hepsi görülmemiş kartlardadır (BBB 11, Jetson 21). Çoğu kart geometrisidir: komşu açıklıklar arasında ince duvar (PORT-WEB), frezeden dar açıklık (CNC-CUTOUT-TOOL), alt yüzdeki konnektörün tabana inen açıklığı (PORT-CLIPPED). Jetson FDM `cable` hücrelerinde IP-CLAMP-PITCH kalır: conta boyunca en büyük aralık 122,8 mm, sınır 37 mm; −Y duvarı rakorlar ve fiş bölgesiyle dolu, kenar boss'una yer kalmıyor. Açık konu: rakorların arasına ya da üstüne kenar boss'u.
- Olimex `access` hücrelerinde IP-CLAMP-PITCH kalır (191,3 mm, contaya yakın 2 vida); köşe vidası düzeltmesi denendi, toplamda daha iyi sonuç vermedi.
- Pico W FDM hücrelerinde yeni RF-KEEPOUT-METAL uyarısı (ilk koşuda sessiz kaçaktı): CYW43439 çevresindeki 15 mm içinde 5 metal bağlantı parçası var, en yakını 5,9 mm'deki M2 vida. Anten katısı olmadığından yasak bölgenin merkezi kablosuz çiptir (V). En az 3 delik korunduğundan arama bu delikleri bırakamaz; FDM'de ısıl gömme insertler metal kalır. CNC'de Anında tasarım PA66 vida ve PC kapak seçer; RF-METAL-BODY bilgiye düşer.
