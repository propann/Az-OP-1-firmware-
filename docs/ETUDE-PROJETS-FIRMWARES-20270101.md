# Étude globale — projets & firmwares OP-1 disponibles localement — 2027-01-01

Inventaire réel de `~/Work` (tailles mesurées, git log consulté en lecture seule).
**Rappel contrainte** : OTP, dump NAND, te-boot.ldr, clés/certs ne sont jamais ouverts/copiés/affichés
(présents dans `op1-runtime/`, on ne les touche pas).

## 1. Firmwares bruts (corpus de travail)

| Fichier | Taille | SHA-256 | Rôle |
|---|---|---|---|
| `op1-workbench-20270101/data/official/firmware/op1_246.op1` | 13 039 128 o | `c5315218f825f143b415ca554516541898abee843d3a236df0b54c04e1fb13a9` | firmware officiel R246 (conteneur LZMA-ALONE → tar yaffs2, 117 membres) |
| `op1-workbench-20270101/data/official/firmware/OP1_vdk-decrypted.ldr` | 2 171 624 o | `8adb56a8…76450b7b` (rapport) | core ADI LDR déchiffré (VDK) extrait du conteneur |
| `op1-workbench-20270101/data/hundekraft/firmware/boot-hk.ldr` | 2 701 104 o | `364cc2d88f5b7e746683e6ed99b730fab5243bff66a2f80d511f3eb8bf1a719b` | firmware hundekraft (mod communautaire) |

## 2. Projets de décompilation (ateliers)

| Projet | Taille | Contenu clé |
|---|---|---|
| `op1-decompile-official/` (2,4 Go) | atelier **firmware officiel R246** : `firmware/` (op1_246.op1 + LDR déchiffré + logs extract/decrypt), `elf/`, `disasm/`, `notes/` dont `RAPPORT-DECOMPILATION-OFFICIEL.md` |
| `op1-decompile/` (1,2 Go) | atelier **hundekraft** : `firmware/boot-hk.ldr` + SHA256SUMS, `disasm/` (TSV Ghidra/linéaire/safe/v2), `notes/` crosschecks + `final-*-decompiled.c` |
| `op1-workbench-20270101/data/official/` (156 Mo) | copie de synthèse : firmware, elf (official-flow/flow2/full), disasm bcore, export C (`export/functions/fn_*.c`), notes JSON de vérification, plans, scripts, tools |
| `op1-workbench-20270101/data/hundekraft/` (7,8 Mo) | synthèse hundekraft : disasm + map (`blocks.json`, `targets.json`, `summary.json`) + notes crosscheck |

**Verdict décompilation officielle** (rapport 2026-12-31, statut `ok_with_limits`) :
4 788 fonctions → 4 788 fichiers C produits sans échec, reproductibles (SHA identiques) ;
798/798 blocs vérifiés, 23 314 335/23 314 335 octets mappés, fuite après FINAL : aucune.
Limites mesurées : 634 930 o exécutables candidats indéfinis, 41 768 o définis hors fonction,
tables de saut non récupérées. Entrée `0xFFA00000`, image de référence `official-flow2.elf`
(SHA `3d47e9b1…da3`).

**Hundekraft** : modules décompilés et cross-checkés — `metronome`, `key-dispatch`, `sequencer`,
`player`, `midi`, `seq-octave`, `l1-original` (+ versions `-safe`, `-v2`, `-wide`), avec
`final-*-decompiled.c` et crosschecks JSON.

## 3. Émulateur & runtime

| Projet | Remote / état | Rôle |
|---|---|---|
| `op1emu/` (903 Mo) | `github.com/op1emu/op1emu`, HEAD détachée sur `2649570` (main) | **upstream — ne pas modifier** ; copie jetable `/tmp/op1emu-run` avec patch SPI/SD : build OK, ctest 4/4, `op1-usb-storage-test` 1/1, `op1-usb-record-test` 1/1 |
| `bcore-meta/` + `workbench/data/bcore-meta/` | `github.com/op1emu/bcore`, main `df7aee6` | métadonnées/paramètres du traducteur bcore (wasm) utilisé par la décompilation |
| `op1-runtime/` (1,9 Go) | atelier d'exécution hundekraft : `run-hundekraft.sh`, `boot.mjs`, wasm web op1emu (`op1emu-web.wasm`), screenshots, logs make build/test. **Contient otp.bin/nand.bin/te-boot.ldr : interdits de lecture.** |
| `workbench/upstream/` | ghidra-install ×2, ghidra-projects hundekraft/officiel, op1emu, op1-runtime, hundekraft-reference | environnements Ghidra de référence |

## 4. Dépôts externes de référence (métadonnées seules)

- `op1dumps-meta/` → `github.com/Tolsi/op1dumps` master `e42843c` : `patch_my_op1_246.py`
  (patch boot fw246, workaround OTP D0→E0, version-gated) — **métadonnées/scripts uniquement**.
- `workbench/data/drive-notes/` : 2 docx récupérées du Drive (sha indexés dans le manifest) :
  spec audio OP-1 (AIFF 44,1 kHz/16 bits) + inventaire des mods firmware & étude stockage USB/SD.

## 5. Notre dépôt — `Az-OP-1-firmware` (branche `feat/plugin-studio`)

- `firmware/sdspi/` : driver SD SPI Blackfin (`sdspi*`, `sdspi_bfin*`), `storage_policy.[ch]`
  (interne yaffs2 / SD `/sd/recordings` / USB `/usb/recordings`), `op1_storage/record/sd_fs.[ch]`, Makefile, README.
- `firmware/usbmsc/op1_usb_fs.[ch]` : diskio pdrv=2 → `f_mount("/usb")`.
- `patches/` : `op1emu-spi-sd-20270101.patch` (+ working-tree), `op1emu-usb-record-20270101.patch`.
- `tools/` : `run_sd_tests.sh`, `proto_spi_sd.py` + tests 5/5, `test_*host.c`, `op1_fw_sim.c`
  (WAV 2 s crc `9e545b90`), `prepare_usb_key.sh` (image FAT32 **vierge** par défaut, `--dirs` optionnel).
- `hardware/microsd-3v3/` : design 3,3 V (bom/netlist/schematic) ; `docs/pcb-images/` : photos PCB Tolsi/ifixit.
- `docs/` : ~50 études (décompilation, émulation, stockage USB/SD, câblage, veille, phases 1–7, USB key…).

## 6. Chaîne de travail constatée (qui produit quoi)

```
op1_246.op1 ──extract/decrypt──▶ OP1_vdk-decrypted.ldr ──▶ op1-decompile-official (Ghidra+bcore)
                                                                    │ 4 788 fn C, ok_with_limits
boot-hk.ldr ─────────────────────▶ op1-decompile (hundekraft) ──────┘ modules *-decompiled.c
        │                                            │
        ▼                                            ▼
op1-runtime (exécution wasm/web)          op1emu + /tmp/op1emu-run (patch SPI/SD, ctest 4/4)
                                                     │
                                                     ▼
                                    Az-OP-1-firmware feat/plugin-studio
                                    (firmware sdspi/usbmsc, patches, tools, docs, clé USB vierge)
```

## 7. Conclusions d'étude

1. **Firmware officiel R246** : conteneur 117 membres, seul `OP1_vdk.ldr` change entre 2.45 et 2.46 ;
   décompilation reproductible mais pas sémantiquement complète (limites chiffrées ci-dessus).
2. **Hundekraft** : modules cœur décompilés/cross-checkés — base solide pour un firmware alternatif.
3. **Émulation** : op1emu + patch SPI/SD fonctionne (ctest 4/4 + tests USB record/storage 1/1).
4. **Stockage externe** : chemin **USB via trappe** (OPUS2 beta5, OTG pin4 ID→GND, FAT32, ≤500 mA,
   pas de hub) = chemin principal prouvé ; la clé préparée est **vierge** (`usb-op1.img`, label OP1USB),
   les dossiers d'enregistrement se créent tout seuls (`/usb/recordings/take_XXXX.wav`).
5. **Chemin SD interne SPI** : non documenté côté constructeur, design 3,3 V dispo
   (`hardware/microsd-3v3/`, plan de câblage sous le cache plastique) — piste matérielle secondaire.
