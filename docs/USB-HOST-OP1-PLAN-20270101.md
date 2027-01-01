# USB host sur OP-1 — plan “dur” (2027-01-01)

## Acquis côté émulation (100%)
- `op1emu` embarque un vrai chemin **USB host → MSC (BOT/SCSI) → FatFs** : `web/src/storage/usb_host.cpp`, `usb_msc.cpp`, `fat_storage.cpp`, `fat_diskio.cpp`.
- En copie patchée `/tmp/op1emu-run` : `ctest -R op1-usb-storage-test` → **1/1 OK** (voir sortie conservée). Donc l’émulation sait monter une clef USB virtuelle, lire/écrire des fichiers via FatFs.
- Côté politique, `/usb/recordings/take_XXXX.wav` est déjà routé en plan B après `/sd` (`docs/CHEMINS-STOCKAGE-USB-SD-20270101.md`).

## Ce qui bloque le hardware réel
- Le firmware stock R246 n’a qu’une stack **USB device** (`smx_usbd`, `usb_ms_yaffs.cpp` pour le mode disque `F:`). Aucun host MSC actif documenté.
- Le BF524 a un contrôleur **USB OTG** (registres `0xFFC03800` côté op1emu), mais sur le PCB OP-1 le connecteur est câblé device ; il faut vérifier au multimètre : `D+`, `D-`, `ID` (OTG), `VBUS` 5 V.
- Host MSC exige : VBUS 5 V fourni par l’OP-1 (battery → boost 5 V, budget conso), ID correctement tiré pour rôle host, D+/D- vers le connecteur, et une stack **host** (TinyUSB host MSC ou port smx host) dans le firmware adapté.

## Plan d’attaque
1. **Mesures PCB** (hors tension) : continuité `ID`, `VBUS`, `D+`, `D-` du connecteur vers BF524 ; photo + `TE-OP1-board-useful-pins.jpg`. Si `ID`/`VBUS` non câblés → abandonner USB host interne, garder USB device/émulation.
2. **Émulation d’abord** : brancher une image USB virtuelle dans op1emu, faire monter `/usb` par un firmware adapté (host stack), enregistrer `take_0001.wav` en `/usb/recordings`, relire/vérifier CRC.
3. **Firmware** : porter TinyUSB host + MSC sur BF524 (ou activer host smx si présent), `f_mount("/usb")` via nos callbacks `disk_*`, REC → `policy_route_recording_multi`.
4. **Hardware** : seulement si 1 OK — injecter 5 V VBUS limité en courant (fusible/l alim labo 500 mA), tester énumération MSC lecture seule, puis écriture.

## Garde-fous
- Jamais de 5 V injecté sans limite de courant ; pas d’USB host si `ID` absent.
- Priorité reste la **SD SPI** (plus simple, 3,3 V) ; USB = plan B.
- Aucun accès OTP/NAND/te-boot pour ça.

## Preuve 100% émulée avec notre flux REC
- Patch `patches/op1emu-usb-record-20270101.patch` ajoute `op1-usb-record-test` : monte une clef USB virtuelle MSC, `f_mkdir("0:/recordings")`, écrit `/recordings/take_0001.wav` (WAV 5044 o), relit + `List` → OK.
- En copie `/tmp/op1emu-run` : `ctest -R op1-usb-record-test` → **1/1 OK** ; `git apply --check` du patch sur clone de la copie → OK.
