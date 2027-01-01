# Intégration firmware R246 — SD sur SPI0 (2027-01-01)

Fichiers : `sdspi.[ch]` (protocole SD), `sdspi_bfin.[ch]` (registres), `sdspi_bfin_hw.[ch]` (bus cible), `op1_sd_fs.[ch]` (FatFs/diskio), `storage_policy.[ch]`, `op1_storage.[ch]`, `op1_record.[ch]`.

## À brancher dans le firmware
1. Au boot, après init GPIO/PORTF : `BfinSpi bus = bfin_spi0_target(); bfin_spi_init(&bus, BAUD);` puis `SdCard sd; sd.img = ...; op1_sd_fs_bind(&sd);` et `op1_fs_mount_sd(&sd, &fs)` → monte `/sd` si carte OK.
2. `REC` : `Op1Storage st; op1_storage_init(&st, &sd, sd_present); Op1Recorder rec; rec_begin(&rec,&st, lba)` puis `rec_write(...)` sur le flux audio, `rec_close`. Chemin rendu : `/sd/recordings/take_XXXX.wav`. Sans SD, `rec_begin` échoue → ne pas écrire sur `/disk`.
3. Samples/presets : garder `/disk/content/audio` (NAND), ne jamais router vers `/sd`.
4. Compile cible : définir `SDSPI_TARGET_BFIN` et fournir `f_mount` (FatFs) ; host tests via `tools/run_sd_tests.sh`.
