# Politique de stockage OP-1 — NAND interne pour les sons, SD pour les enregistrements (2027-01-01)

Règle produit : **la machine (NAND interne) est réservée au système et aux sons** (samples, kits, presets, `content/audio`). **La carte SD sert aux enregistrements** et aux exports. On ne laisse pas les prises remplir la NAND.

## Montage / chemins

| Zone | Montage | Rôle | Exemples |
|---|---|---|---|
| NAND interne | `/disk` | système, sons, presets, ressources usine | `/disk/content/audio/kick.aif`, presets |
| Carte SD (si présente) | `/sd` | enregistrements + exports | `/sd/recordings/take_0001.aif`, `/sd/exports/...` |

- SD détectée → icône SD, `REC` écrit dans `/sd/recordings/take_XXXX.aif` (numérotation auto).
- Pas de SD → enregistrement désactivé ou proposé en “export différé” ; **pas d’écriture de prises dans `/disk`** pour réserver la machine aux sons.
- Import de samples/presets → toujours vers `/disk` (interne), jamais vers `/sd`.

## Côté prototype (testé)

- `tools/proto_spi_sd.py` : `StoragePolicy` + `make_sd_image_layout()`.
  - `internal_sound_logical('kick.aif')` → `/disk/content/audio/kick.aif`
  - `sd_record_logical(1)` → `/sd/recordings/take_0001.aif`
  - `route_recording(sd_present=False, ...)` → `None` (refus plutôt que polluer la NAND)
  - prototype FAT16 racine : les prises SD sont `Rxxxxx.WAV` à la racine (le vrai firmware montera `/sd` et utilisera `/recordings`).
- Tests : `python3 -m unittest tools.test_proto_spi_sd -v` → **3/3 OK**, dont `StoragePolicyTests` : écriture/lecture d’une prise sur SD, aucun son interne sur la SD, bloc SD lisible via SPI.

## Côté émulateur

- `OP1EMU_SD_IMAGE=/chemin/sd.img` branche la SD virtuelle (patch `patches/op1emu-spi-sd-20270101.working-tree.patch`, zéro conflit, ctest 3/3 OK en copie jetable).
- Le montage `/sd` et le routage `REC → /sd/recordings` restent à implémenter dans le firmware C/Blackfin ; l’émulateur fournit déjà le périphérique SPI + image FAT.

## Prochaines étapes

1. Boot R246 émulé avec image SD `make_sd_image_layout`, monter `/sd`, créer/lire `/sd/recordings/take_0001.aif`.
2. Porter `StoragePolicy` en C dans le firmware : détection SD, montage optionnel, bouton REC routé vers `/sd`, import sons vers `/disk`.
3. UI minimale : indicateur SD, message “insérer une SD pour enregistrer”, export vers USB depuis `/sd`.

## Mise à jour FAT16 (2027-01-01, phase 8)

Le prototype FAT16 gère maintenant de vrais sous-répertoires : `make_sd_image_layout()` crée `/recordings` et `/exports`, et `Fat16.write_file_path()` / `read_file_path()` lisent/écrivent `/recordings/take_0001.aif` (entrée de répertoire + cluster chaîné), pas un faux nom à la racine. Tests : `python3 -m unittest tools.test_proto_spi_sd -v` → **4/4 OK**.

## Correction chemins réels R246 (2027-01-01)

Le dump R246 montre que le stockage interne est **YAFFS2**, pas un simple `/disk` : `/yaffs2/user/audio/...`, `/yaffs2/content/audio/factory_...`, tape `/album/side_a.aif`, monteur `src/bf/fs_front.c` (`fn_19a5e68`), I/O `src/disk/disk_io.h`, USB MSC `src/bf/usb_ms_yaffs.cpp`. La policy est corrigée : interne = `/yaffs2/user/audio` (sons), SD = `/sd/recordings` (prises). Tests C/Python mises à jour et `run_sd_tests.sh` → ALL SD TESTS OK.
