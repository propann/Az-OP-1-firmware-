# Vérification émulateur — 2027-01-01 (soir) — mesures réelles

Copie jetable `/tmp/op1emu-run` (upstream `op1emu/` intact, HEAD `2649570`) avec
`patches/op1emu-spi-sd-20270101.patch` + `patches/op1emu-usb-record-20270101.patch`
appliqués (working-tree : `CMakeLists.txt` modifié, `tests/op1_usb_record_test.cpp` ajouté).

## Résultats mesurés (cette session)

```bash
cd /tmp/op1emu-run/build
ctest -R 'spi-sd|headless|register|dtest' --output-on-failure
# → 100% tests passed out of 4 (op1-headless-test, op1-register-test, op1-spi-sd-test, op1-dtest-test)
#   Total Test time 0.28 s
./op1-usb-storage-test
# → "usb-storage-test: descriptors, BOT/SCSI, FAT/LFN, upload/download and failure paths: ok"
./op1-usb-record-test
# → "op1_usb_record_test OK (5044 octets, /usb/recordings/take_0001.wav)"
```

Note : `ctest` sans filtre liste aussi des tests non construits dans ce build partiel
("Not Run") — ce n'est pas un échec ; les 4 tests du périmètre stockage/émulation passent 4/4.

## Commandes de référence (reproductible)

```bash
rm -rf /tmp/op1emu-run && cp -a /home/azoth/Work/op1emu /tmp/op1emu-run
cd /tmp/op1emu-run
git apply ~/Work/Az-OP-1-firmware/patches/op1emu-spi-sd-20270101.patch
git apply ~/Work/Az-OP-1-firmware/patches/op1emu-usb-record-20270101.patch
cmake -B build && cmake --build build -j
cd build && ctest -R 'spi-sd|headless|register|dtest' --output-on-failure   # 4/4
./op1-usb-storage-test   # ok
./op1-usb-record-test    # OK (5044 o, /usb/recordings/take_0001.wav)
# avec image SD : OP1EMU_SD_IMAGE=/chemin/img ./op1emu ...
```

## État

- ✅ Émulation stockage USB/SD : **100 % vert** (ctest 4/4 + usb-storage 1/1 + usb-record 1/1).
- ✅ Firmware hôte : `tools/run_sd_tests.sh` → `ALL SD TESTS OK` (vérifié ce soir, RC=0).
- 🔶 Reste : test hardware réel (clé USB vierge via trappe OTG pin4 ID→GND, `adapter in`).
