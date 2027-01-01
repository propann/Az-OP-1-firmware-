# État du chantier OP-1 (mod stockage SD/USB) — 2027-01-01

Document de synthèse à jour. Chaque ligne est classée **VÉRIFIÉ** (mesuré/testé ici)
ou **HYPOTHÈSE** (documenté ailleurs, pas encore prouvé sur machine).

## ✅ VÉRIFIÉ (mesures / tests passés sur cette machine)

| Fait | Preuve |
|---|---|
| Émulateur op1emu boote le firmware réel et les touches atteignent le firmware | `docs/EMULATION_STATUS.md`, `docs/EMULATION-OP1EMU.md` |
| Patch SPI/SD appliqué en copie jetable `/tmp/op1emu-run` : build OK, **ctest 4/4** | `patches/op1emu-spi-sd-20270101.patch` (+ `.working-tree.patch`), `docs/PHASE3/PHASE5-…md` |
| USB mass-storage émulé : `op1-usb-storage-test` **1/1** | `docs/PHASE6-RECORD-TESTS-20270101.md` |
| Enregistrement émulé USB MSC → `/recordings/take_0001.aif` : `op1-usb-record-test` **1/1** | `patches/op1emu-usb-record-20270101.patch` |
| Driver SD SPI hôte : `tools/run_sd_tests.sh` → **ALL SD TESTS OK** ; prototype FAT16 avec vrais sous-dossiers `/recordings` (`tools/proto_spi_sd.py`, tests **5/5**) | `docs/PHASE2/PHASE4-…md`, `firmware/sdspi/` |
| Simu firmware record : WAV 2 s généré, crc `9e545b90` (`tools/op1_fw_sim.c`) | `docs/PHASE7-FW-SIM-RECORD-20270101.md` |
| Record bout en bout **AIFF** sur image SD : `op1_fw_sim_aiff` → `/sd/recordings/take_0001.aif` (2 s, 44,1 kHz/16 b, crc `e45b99ad`), validé par parseur Python indépendant | `tools/op1_fw_sim_aiff.c`, `firmware/sdspi/op1_aiff.[ch]` |
| Writer AIFF conforme spec OP-1 (.aif) + policy `take_XXXX.aif` (SD/USB) | `firmware/sdspi/op1_aiff.[ch]`, `storage_policy.c`, tests hôte |
| Démo émulateur headless reproductible (`tools/demo_emulation.sh`, LDR synthétique, RC=0) + captures réelles + bannière dans `docs/assets/` | `docs/DEMO-EMULATION-20270101.md` |
| Clé USB préparée **vierge** : `usb-op1.img` 512 Mo FAT32 label `OP1USB`, aucun contenu, `fsck.vfat -vn` **RC=0** | `tools/prepare_usb_key.sh`, `docs/PREPARE-USB-KEY-20270101.md` |
| Firmware officiel R246 décompilé de façon reproductible : **4 788 fonctions → 4 788 fichiers C**, 798/798 blocs, aucune fuite (statut `ok_with_limits`) | `workbench data/official/notes/RAPPORT-DECOMPILATION-OFFICIEL.md`, `docs/DECOMPILATION-FIRMWARE-246.md` |
| Hundekraft : modules cœur décompilés + cross-checkés (`metronome`, `key-dispatch`, `sequencer`, `player`, `midi`, `seq-octave`, `l1-original`) | `workbench data/hundekraft/`, `docs/HUNDEKRAFT-ANALYSE.md` |

## 🔶 HYPOTHÈSE / documenté, pas encore prouvé hardware

| Sujet | Source | Doc |
|---|---|---|
| USB host via la trappe latérale : OPUS2 beta5, adaptateur Mini-USB OTG **pin4 ID→GND**, `menu>usb` = `adapter in`, FAT32, **≤500 mA, pas de hub** | notes Drive (2 docx) | `docs/USB-TRAPPE-OP1-20270101.md`, `docs/ANALYSE-NOTES-DRIVE-OP1-20270101.md` |
| Chemin SD interne en SPI sur le PCB (points à confirmer au multimètre) | photos PCB Tolsi/ifixit + plan câblage | `docs/PLAN-CABLAGE-SD-OP1-20270101.md`, `docs/PCB-IMAGES-20270101.md`, `hardware/microsd-3v3/` |
| Aucun mod SD public documenté ; plan B = RP2040/Pico en pont | veille communautaire | `docs/VEILLE-PROJETS-IDENTIQUES-20270101.md`, `docs/VEILLE-STOCKAGE-OP1-20270101.md` |
| Spec audio : AIFF 44,1 kHz / 16 bits, mono (synth/drum/tape), stéréo (album), limites 6/12 s | notes Drive | `docs/ANALYSE-NOTES-DRIVE-OP1-20270101.md`, `docs/AUDIO-OP1.md` |

## Politique de stockage retenue (code)

`firmware/sdspi/storage_policy.c` + `firmware/usbmsc/op1_usb_fs.c` :
- interne NAND `/yaffs2/user/audio` (ou `/disk/content/audio`) = **sons/presets** (inchangé)
- SD `/sd/recordings/take_XXXX.aif` = enregistrements SD **AIFF** (spec OP-1 : 44,1 kHz, 16 bits, mono/stéréo)
- USB `/usb/recordings/take_XXXX.aif` = enregistrements USB **AIFF** (chemin principal)
- `policy_route_recording_multi()` route selon disponibilité.

## Ordre des opérations (prochaines étapes)

1. **USB d'abord** (100 % émulé, chemin prouvé) : clé vierge `usb-op1.img` (ou vraie clé FAT32 vide)
   → `dd if=usb-op1.img of=/dev/sdX bs=4M conv=fsync` (vérifier la cible) → adaptateur OTG
   pin4 ID→GND dans la trappe → `menu>usb` = `adapter in` → REC → vérifier `recordings/take_0001.aif`.
2. **SD interne ensuite** (hardware) : confirmer les pins au multimètre (photos PCB), design 3,3 V
   (`hardware/microsd-3v3/`), câblage sous le cache plastique, **lecture seule d'abord**, aucun flash.
3. Ne jamais toucher : OTP, dump NAND, te-boot.ldr, clés/certs ; ne pas modifier `main`, tags,
   `recovery/*`, upstream `op1emu/`. Push uniquement via connecteur GitHub App sur `feat/plugin-studio`.

## Index des docs du chantier (2027-01-01)

`INDEX-SD-MOD-20270101.md` (entrée SD), `USB-TRAPPE-OP1-20270101.md` + `USB-HOST-OP1-PLAN-20270101.md` (USB),
`CHEMINS-STOCKAGE-USB-SD-20270101.md`, `POLITIQUE-STOCKAGE-OP1-20270101.md`, `PLAN-CABLAGE-SD-OP1-20270101.md`,
`PREPARE-USB-KEY-20270101.md`, `ETUDE-PROJETS-FIRMWARES-20270101.md` (inventaire global),
`ANALYSE-GLOBALE-OP1-SDUSB-20270101.md`, `PHASE1…PHASE7-…md` (déroulé), `DEMO-EMULATION-20270101.md` (démo visuelle), `ETAT-CHANTIER-20270101.md` (ce doc).
