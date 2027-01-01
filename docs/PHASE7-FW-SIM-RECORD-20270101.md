# Phase 7 — simulateur firmware adapté : enregistrement WAV réel sur image SD (2027-01-01)

`tools/op1_fw_sim.c` enchaîne tout le flux REC côté hôte : image SD (brute, niveau bloc) → `sd_init` → `op1_storage_init` → `rec_begin` (`/sd/recordings/take_0001.wav`) → `rec_write` header WAV RIFF/fmt/data + PCM 16 bits 44,1 kHz (2 s, sinus 220 Hz) → `rec_close` → sauvegarde image → rechargement → relecture bloc par bloc → vérif `RIFF/WAVE/data`, taille data, CRC identique.

## Run

- `gcc -std=c99 -O2 -Wall -Wextra -I firmware/sdspi tools/op1_fw_sim.c firmware/sdspi/sdspi.c firmware/sdspi/storage_policy.c firmware/sdspi/op1_storage.c firmware/sdspi/op1_record.c -lm -o /tmp/op1_fw_sim`
- `/tmp/op1_fw_sim /tmp/op1_fw_sim_sd.img 2`
- Sortie observée :
  - `record -> /sd/recordings/take_0001.wav (lba=8)`
  - `saved /tmp/op1_fw_sim_sd.img bytes=176444 crc=9e545b90`
  - `verify OK: WAV 2 s, data=176400 bytes, crc=9e545b90, path=/sd/recordings/take_0001.wav`

C’est la preuve de code “firmware adapté” en hôte ; le portage Blackfin branche les mêmes appels sur `SPI0` `0xFFC00400` puis écrit le WAV via FatFs dans `/sd/recordings/`.
