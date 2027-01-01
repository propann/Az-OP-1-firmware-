# Phase 4 — driver C portable SD-over-SPI + politique de routage (2027-01-01)

Objectif : avoir un **code C testable sur hôte** avant de toucher le Blackfin. Le driver parle octet par octet (`sd_transfer`) et ne connaît pas les registres : la cible branchera ça sur `SPI0` à `0xFFC00400` (patch op1emu déjà livré), l’hôte branche un mock.

## Fichiers

- `firmware/sdspi/sdspi.h` / `sdspi.c` : état SD minimal (CMD0/8/55/ACMD41/58/16/13/17/24), `sd_init`, `sd_read_block`, `sd_write_block`, blocs 512 o, image en mémoire.
- `firmware/sdspi/storage_policy.h` / `.c` : `policy_sound_logical()` → `/disk/content/audio/<name>` ; `policy_record_logical()` → `/sd/recordings/take_XXXX.wav` ; `policy_route_recording()` renvoie “pas de SD” si absent (on ne remplit pas la NAND de prises).
- `tools/test_sdspi_host.c` : test hôte.

## Vérification hôte

- `gcc -std=c99 -Wall -Wextra -I firmware/sdspi tools/test_sdspi_host.c firmware/sdspi/sdspi.c firmware/sdspi/storage_policy.c -o /tmp/test_sdspi_host && /tmp/test_sdspi_host`
- Résultat : **`sdspi_host_test OK`** (init SD, lecture bloc 0 = pattern 0..255, écriture bloc 1 puis relecture identique, chemins `/disk/...` vs `/sd/recordings/take_0001.wav`, pas de SD → pas d’enregistrement).
- Tests Python existants toujours OK : `python3 -m unittest tools.test_proto_spi_sd` → 3/3 OK.

## Branchement Blackfin restant

- Remplacer `sd_transfer` côté cible par : écrire `TDBR` (`0xFFC0040C`), attendre `STAT.RXS/SPIF`, lire `RDBR` (`0xFFC00410`), avec `CTL` `MSTR|SPE` et `BAUD`.
- Au boot : détecter SD, monter FAT en `/sd`, router `REC` via `policy_route_recording`, laisser samples/presets en `/disk`.

## Glue registres Blackfin (phase 4B)

- `firmware/sdspi/sdspi_bfin.[ch]` : `BFIN_SPI0_BASE=0xFFC00400`, offsets `CTL/FLG/STAT/TDBR/RDBR/BAUD`, `bfin_spi_init` (`BAUD`, `CTL=MSTR|SPE`), `bfin_spi_xfer` (écrit `TDBR`, poll `STAT.RXS|SPIF`, lit `RDBR`).
- Test hôte registre : `gcc -std=c99 -Wall -Wextra -I firmware/sdspi tools/test_sdspi_bfin_host.c firmware/sdspi/sdspi.c firmware/sdspi/sdspi_bfin.c firmware/sdspi/storage_policy.c -o /tmp/test_sdspi_bfin_host && /tmp/test_sdspi_bfin_host` → **`sdspi_bfin_host_test OK`** (CMD0 via registres → R1=0x01, CTL/BAUD OK).
- Sur cible Blackfin : `BfinSpi.regs = (volatile uint32_t*)BFIN_SPI0_BASE`, `card = NULL` (le matériel fait le transfert), puis `sd_*` pilotent la carte via `bfin_spi_xfer`.

## Couche stockage OP-1 (phase 4C)

- `firmware/sdspi/op1_storage.[ch]` : `op1_storage_init` (SD présente ou non), `op1_storage_record_begin` → `policy_route_recording` (`/sd/recordings/take_XXXX.wav`), renvoie “pas de SD” si absente.
- Test hôte bout-en-bloc : `gcc -std=c99 -Wall -Wextra -I firmware/sdspi tools/test_op1_storage_host.c firmware/sdspi/sdspi.c firmware/sdspi/storage_policy.c firmware/sdspi/op1_storage.c -o /tmp/test_op1_storage_host && /tmp/test_op1_storage_host` → **`op1_storage_host_test OK`** (boot sector `55 AA` lu, bloc 8 écrit/relu identique, `record_begin` OK avec SD et refusé sans SD).
- Intégration firmware réelle : monter le FS via `src/bf/fs_front.c` + FatFs (`f_mount`/`f_open` vus dans le dump) en passant nos callbacks bloc `sd_read_block/sd_write_block` sur `/sd` ; `REC` appelle `op1_storage_record_begin`.
