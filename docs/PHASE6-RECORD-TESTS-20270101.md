# Phase 6 — tests d’enregistrement “firmware adapté” (hôte, 2027-01-01)

Objectif : prouver le flux REC d’un firmware adapté **sans matériel** : `rec_begin` → `rec_write` (WAV en flux continu, blocs 512 o, padding uniquement à la fermeture) → `rec_close` → relecture SD bloc par bloc et comparaison octet pour octet + CRC. NAND interne réservée aux sons (`/disk`) ; SD = `/sd/recordings/take_XXXX.wav` ; sans SD, `rec_begin` échoue.

## Code

- `firmware/sdspi/op1_record.[ch]` : `Op1Recorder` avec buffer `pend[512]` pour garder un flux continu entre appels `rec_write` ; `rec_close` padde le dernier bloc.
- `tools/test_op1_record_host.c` : WAV synthétique (header 44 o + 5000 o payload), écrit en 2 appels non alignés, relu depuis la SD, `memcmp` OK, CRC affiché ; cas “pas de SD” → refus.

## Résultat

- `gcc -std=c99 -Wall -Wextra -I firmware/sdspi tools/test_op1_record_host.c firmware/sdspi/sdspi.c firmware/sdspi/storage_policy.c firmware/sdspi/op1_storage.c firmware/sdspi/op1_record.c -o /tmp/test_op1_record_host && /tmp/test_op1_record_host`
- → `record /sd/recordings/take_0001.wav bytes=5044 crc=18c858fc OK` puis **`op1_record_host_test OK`**.

## Portage cible

Sur Blackfin, `rec_write` fera les mêmes `sd_write_block` via `SPI0` (`0xFFC00400`) puis `fs_front`/FatFs écrira le vrai WAV dans `/sd/recordings/` ; `OP1EMU_SD_IMAGE` sert de SD virtuelle pour rejouer ces tests en boot émulé.
