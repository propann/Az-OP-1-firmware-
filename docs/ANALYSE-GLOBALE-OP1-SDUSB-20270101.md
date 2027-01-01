# Analyse globale OP-1 — stockage SD/USB, firmware, formats (2027-01-01)

Sources croisées : notes Drive (`docs/DRIVE-NOTES-OP1-20270101.md`, `docs/ANALYSE-NOTES-DRIVE-OP1-20270101.md`), décompilé R246 (workbench), veille (`docs/VEILLE-*`), notre stack (`firmware/sdspi`, `firmware/usbmsc`, patches op1emu).

## Carte d'identité matérielle
- DSP `OP-1 DSP TE002EA001D` = **ADSP-BF524** ; UI/alim `TE002EA003C` ; rails 1.15/1.8/2.75/**3.3VA**/4.6/SYS ; points TP203–TP214 ; **pas de SDIO/SDMMC** routé → SD interne = SPI bit-bang/GPIO, risqué.
- Stockage interne : **512 Mo**, YAFFS2 (`/yaffs2/user/...`, `/yaffs2/content/...`, `album/side_a|b.aif`) ; accès disque interne en **USB device MSC** (Shift+COM → T4 Disk), éjection logicielle obligatoire.

## Décision stockage
| Chemin | Statut | Conditions | Recommandation |
|---|---|---|---|
| **USB OTG via trappe** (Mini-USB OTG pin4 ID→GND, FAT32, ≤500 mA, pas de hub) | **marche** (OPUS 2 beta 5 débloque host ; `menu>usb` = `adapter in`) | clef USB nano / lecteur microSD-USB, firmware mod/host | ✅ **chemin principal** pour samples + enregistrements/exports |
| SD interne SPI soudée | non documenté, SDIO absent, châssis alu plein | pilote bloc+FAT, 3.3VA, usinage | ⚠️ plan B seulement |
| NAND interne | sons/système/presets | /yaffs2 | ✅ garder pour sons, ne pas y mettre les REC |

## Formats audio (notes AIFF + nos outils)
- OP-1 attend **AIFF/AIFC big-endian, 44,1 kHz, 16 bits signés** ; mono pour `synth/`, `drum/`, `tape/`, stéréo réservé à `album/` ; plafonds ~6 s (synth) / 12 s (drum) ; ≤ **42 patches** par dossier ; `APPL` + `op-1` + JSON UTF-8, padding pair ; drum: 24 tranches (start/end/pitch/playmode/reverse/volume).
- Nos outils : `tools/op1aiff.py` (parse AIFF/preset, lecture seule), tests REC WAV côté SD/USB (émulation) — à compléter par un writer AIFF conforme si besoin.

## Où on en est (preuves)
- Émulateur : patch SPI/SD ctest 4/4 ; `op1-usb-record-test` 1/1 (USB MSC → `/recordings/take_0001.aif`).
- Code hôte : `tools/run_sd_tests.sh` → ALL SD TESTS OK (SD `/sd`, USB `/usb`, policy multi, WAV record crc).
- En ligne : `feat/plugin-studio` à jour (dernier push `10467be` + ce doc).

## Prochaines actions sûres
1. Cible USB trappe : adaptateur OTG pin4 ID→GND, vérifier `menu>usb` = `adapter in`, FAT32, ≤500 mA, pas de hub.
2. Firmware : host MSC (OPUS2-like/TinyUSB) monte `/usb`, REC → `/usb/recordings/take_XXXX.aif` (policy déjà prête), sons restent `/yaffs2`.
3. Ému : rejouer record sur image USB virtuelle, puis boot R246 patché avec `OP1EMU_USB_IMAGE`.
4. Hardware interne SD : ne pas faire sans preuve de pins SPI libres + 3.3VA (notes : aucun mod validé).
