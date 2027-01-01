# Index mod SD OP-1 — 2027-01-01

Commande unique : `tools/run_sd_tests.sh` (Python + tests C hôte + simu WAV) → `ALL SD TESTS OK`.

## Chaîne livrée
- Émulateur : `patches/op1emu-spi-sd-20270101.patch` (HEAD pristine) + `patches/op1emu-spi-sd-20270101.working-tree.patch` (zéro conflit arbre courant) ; device `SPI0 0xFFC00400` + `SdCard`, `OP1EMU_SD_IMAGE`, ctest 4/4 en copie jetable.
- Firmware hôte-testable : `firmware/sdspi/` (`sdspi`, `sdspi_bfin`, `storage_policy`, `op1_storage`, `op1_record`) + `tools/test_*host.c` + `tools/op1_fw_sim.c` (WAV 2 s vérifié, crc).
- Politique : NAND interne `/disk/content/audio` = sons ; SD `/sd/recordings/take_XXXX.wav` = enregistrements ; pas de SD → pas de REC. Prototype FAT16 avec vrais `/recordings`, `/exports` (`tools/proto_spi_sd.py`, tests 4/4).
- Hardware design only : `hardware/microsd-3v3/` (BOM/netlist/SVG, 3V3 strict) + `docs/PLAN-CABLAGE-SD-OP1-20270101.md` + `docs/MODULES-MICROSD-PREFAITS-20270101.md` + `docs/pcb-images/` (README URLs/SHA + images.patch).
- Veille : `docs/VEILLE-PROJETS-IDENTIQUES-20270101.md` (aucun mod SD public documenté ; USB stock = device ; plan B RP2040/Pico).

## Ordre recommandé
1. `tools/run_sd_tests.sh` doit passer.
2. Copie jetable d’op1emu + patch working-tree → build + ctest.
3. Confirmer pins BF524/3V3 sur PCB (images + HRM + multimètre) avant toute soudure.
4. Porter `firmware/sdspi` sur `SPI0` + FatFs `/sd`, compiler `bfin-elf-gcc`, tester `OP1EMU_SD_IMAGE` puis hardware lecture seule d’abord.

## USB host (émulation acquise, hardware “dur”)
Voir `docs/USB-HOST-OP1-PLAN-20270101.md` : op1emu a déjà USB host/MSC/FatFs (`op1-usb-storage-test` 1/1 en copie patchée) ; hardware nécessite VBUS/ID/OTG + stack host + 5 V limités — gate de décision avant soudure. Chemin `/usb/recordings` déjà routé en plan B.

## USB via trappe latérale
Voir `docs/USB-TRAPPE-OP1-20270101.md` : adaptateur OTG → USB-A + hub auto-alimenté si besoin, VBUS 5 V fourni par l’OP-1 (`USB_VBUS` AB20), ID à tirer à la masse côté host ; test ému 100% (`op1-usb-record-test`), code `/usb` OK, hardware gate = ID/VBUS/courant.

## Mise à jour 2027-01-01 (soir)
- Clé USB **vierge** par défaut : `tools/prepare_usb_key.sh` (option `--dirs`) + `docs/PREPARE-USB-KEY-20270101.md` ; image `op1-workbench-20270101/usb-op1.img` (512M FAT32 OP1USB, fsck RC=0).
- Inventaire global de tous les projets/firmwares locaux : `docs/ETUDE-PROJETS-FIRMWARES-20270101.md`.
- Synthèse état du chantier (vérifié vs hypothèse) : `docs/ETAT-CHANTIER-20270101.md`.
