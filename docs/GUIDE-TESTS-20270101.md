# Guide de tests pas à pas — chantier stockage OP-1 — 2027-01-01

Toutes les commandes partent de la racine du dépôt `Az-OP-1-firmware`.
Résultat attendu en fin de chaque bloc est indiqué.

## 1. Tests hôte du firmware SD/USB (rapide, ~quelques secondes)

```bash
tools/run_sd_tests.sh
```
Lance dans l'ordre :
1. `python3 -m unittest tools.test_proto_spi_sd -v` → prototype SPI/SD + FAT16 avec vrais
   sous-dossiers `/recordings` → **5/5 OK** ;
2. tests C hôte (gcc) : `test_sdspi_host`, `test_sdspi_bfin_host` (glue registres SPI0),
   `test_op1_storage_host`, `test_op1_record_host`, `op1_fw_sim` (WAV 2 s sur image SD,
   crc `9e545b90`), `test_policy_multi_host` (SD puis USB), `test_op1_usb_fs_host`
   (USB MSC → `/usb`), `test_op1_aiff_host` + `tools/test_op1_aiff_parse.py`
   (writer AIFF 44,1 kHz/16 bits vérifié par parseur indépendant) ;
4. bout en bout : `op1_fw_sim_aiff` enregistre un `.aif` 2 s dans une image SD (chemin rendu `/sd/recordings/take_0001.aif`), extrait + parsé par `test_op1_aiff_parse.py` ;
3. vérifie la présence des patches op1emu.
→ doit finir par **`ALL SD TESTS OK`**.

Alternative via Makefile :
```bash
make -C firmware/sdspi host-check    # 7 tests C
make -C firmware/sdspi target-check    # syntaxe cible Blackfin (-DSDSPI_TARGET_BFIN)
make -C firmware/sdspi test            # host-check + run_sd_tests.sh
```

## 2. Émulateur op1emu patché (copie jetable, upstream intact)

```bash
rm -rf /tmp/op1emu-run && cp -a /home/azoth/Work/op1emu /tmp/op1emu-run
cd /tmp/op1emu-run
git apply /home/azoth/Work/Az-OP-1-firmware/patches/op1emu-spi-sd-20270101.patch
git apply /home/azoth/Work/Az-OP-1-firmware/patches/op1emu-usb-record-20270101.patch
cmake -B build && cmake --build build -j
cd build && ctest --output-on-failure        # → 4/4 OK (spi-sd, headless, register, dtest)
./op1-usb-storage-test                       # → 1/1 OK
./op1-usb-record-test                        # → 1/1 OK, écrit /recordings/take_0001.aif
```
(avec image SD : `OP1EMU_SD_IMAGE=/chemin/image.img ./op1emu …`)

## 3. Préparer la clé USB (vierge par défaut)

```bash
tools/prepare_usb_key.sh /home/azoth/Work/op1-workbench-20270101/usb-op1.img 512M
# → image FAT32 label OP1USB, AUCUN contenu, fsck.vfat -vn RC=0
# option --dirs pour recréer recordings/exports/samples
# flash réel : dd if=usb-op1.img of=/dev/sdX bs=4M conv=fsync status=progress (vérifier sdX !)
```

## 4. Test hardware OP-1 (quand on branche la machine — aucun flash)

1. Clé USB vierge + adaptateur **Mini-USB OTG pin4 ID→GND** dans la trappe.
2. OP-1 : `menu > usb` = **`adapter in`** ; FAT32, ≤500 mA, **pas de hub**.
3. REC → vérifier que `recordings/take_0001.aif` apparaît sur la clé.
4. SD interne (piste secondaire) : confirmer les pins au multimètre (photos
   `docs/pcb-images/`), design 3,3 V (`hardware/microsd-3v3/`), câblage sous le cache
   plastique (`docs/PLAN-CABLAGE-SD-OP1-20270101.md`), **lecture seule d'abord**.

## 5. Contraintes / sécurité

- Ne jamais ouvrir/copier OTP, dump NAND, te-boot.ldr, clés/certs.
- Ne pas modifier `main`, tags, `recovery/*`, ni l'upstream `op1emu/` (copie jetable uniquement).
- Push en ligne uniquement via connecteur GitHub App, branche `feat/plugin-studio`.

## 6. Démo visuelle de l'émulateur (headless, aucun fichier sensible)

```bash
tools/demo_emulation.sh /tmp/op1emu-run/build/op1emu /tmp/demo.log   # RC=0
# captures réelles + bannière : docs/assets/ (voir docs/DEMO-EMULATION-20270101.md)
```
