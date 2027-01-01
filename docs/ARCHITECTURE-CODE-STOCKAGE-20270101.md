# Architecture du code de stockage OP-1 (SD SPI + USB MSC) — 2027-01-01

Tout le code est hôte-testable (gcc) et portable cible Blackfin (`SDSPI_TARGET_BFIN`).
~490 lignes C au total dans `firmware/` (dont writer AIFF `op1_aiff.[ch]`).

## Couches (bas → haut)

```
┌──────────────────────────────────────────────────────────────┐
│ op1_record.c        REC : rec_begin / rec_write / rec_close   │  flux audio → blocs 512 o
│ op1_storage.c       op1_storage_init / record_begin (chemin)  │
├──────────────────────────────────────────────────────────────┤
│ storage_policy.c    qui-va-où : sons internes, REC SD/USB    │  /yaffs2/user/audio, /sd, /usb
├──────────────────────────────────────────────────────────────┤
│ op1_sd_fs.c         diskio pdrv=1 → f_mount("/sd")             │  FatFs sur SdCard
│ usbmsc/op1_usb_fs.c diskio pdrv=2 → f_mount("/usb")  (OP1_USB_PDRV=2) │ USB MSC host
├──────────────────────────────────────────────────────────────┤
│ sdspi.c             SdCard : sd_init, sd_transfer, sd_cmd,   │  protocole SD SPI brut
│                     sd_read_block, sd_write_block            │
├──────────────────────────────────────────────────────────────┤
│ sdspi_bfin.c/.h     bfin_spi_init / bfin_spi_xfer             │  glue registres Blackfin
│ sdspi_bfin_hw.c     bfin_spi0_target()  → SPI0 @ 0xFFC00400   │  cible (SDSPI_TARGET_BFIN)
└──────────────────────────────────────────────────────────────┘
```

## Fichiers et API (signatures réelles)

| Fichier | API | Rôle |
|---|---|---|
| `firmware/sdspi/sdspi.h/.c` (100 l) | `sd_init`, `sd_transfer`, `sd_cmd`, `sd_read_block`, `sd_write_block` | carte SD en SPI brut (1 octet MOSI→MISO) |
| `firmware/sdspi/sdspi_bfin.h/.c` | `bfin_spi_init(s, baud)`, `bfin_spi_xfer(s, out)` | glue SPI Blackfin |
| `firmware/sdspi/sdspi_bfin_hw.h/.c` | `bfin_spi0_target()` | instance SPI0, registre `0xFFC00400` |
| `firmware/sdspi/storage_policy.h/.c` | `policy_sound_logical` → `/yaffs2/user/audio/<name>` ; `policy_record_logical` → `/sd/recordings/take_%04u.wav` ; `policy_route_recording(sd_present, take)` ; `policy_route_recording_multi(sd, usb, take)` → `/sd` puis `/usb` puis rien | **politique de stockage** |
| `firmware/sdspi/op1_storage.h/.c` | `op1_storage_init(st, card, sd_present)`, `op1_storage_record_begin(st, path, n)` | init + nommage du take |
| `firmware/sdspi/op1_record.h/.c` | `rec_begin(r, st, start_lba)`, `rec_write(r, data, n)` (bufferise, écrit des blocs 512), `rec_close(r, &bytes)` (pad dernier bloc à 512) | enregistreur bloc-à-bloc |
| `firmware/sdspi/op1_aiff.h/.c` | `op1_aiff_header(out, frames, channels)` (54 o), `op1_aiff_rate_extended` (80-bit), `op1_aiff_put_sample` (BE), `op1_aiff_data_bytes` | **writer AIFF** conforme spec OP-1 (.aif, 44,1 kHz, 16 bits, mono/stéréo) |
| `firmware/sdspi/op1_sd_fs.h/.c` | `op1_sd_fs_bind(card)`, `sd_disk_status/initialize/read/write/ioctl(pdrv=1)`, `op1_fs_mount_sd(card, fs)` → `f_mount("/sd")` | FatFs sur SD |
| `firmware/usbmsc/op1_usb_fs.h/.c` | `UsbDisk{read_sectors,write_sectors,sector_count,ctx}`, `op1_usb_fs_bind`, `usb_disk_*(pdrv=2)`, `op1_fs_mount_usb(disk, fs)` → `f_mount("/usb")` | FatFs sur clef USB MSC |

## Flux d'un enregistrement (REC)

```
REC pressé
 → policy_route_recording_multi(sd_present, usb_present, take)
      → "/sd/recordings/take_0001.aif"  (SD prioritaire, **AIFF** spec OP-1)
      → "/usb/recordings/take_0001.aif" (sinon USB — chemin principal prouvé)
      → aucun stockage → pas de REC
 → op1_storage_record_begin → chemin logique
 → rec_begin(start_lba) → rec_write(en-tête AIFF 54 o via `op1_aiff_header` + flux audio BE 16 bits bloc par bloc, 512 o)
 → rec_close → dernier bloc paddé, taille réelle retournée
 → si FatFs monté : écriture fichier WAV via diskio (pdrv 1 = SD, pdrv 2 = USB)
```

## Lien avec l'émulateur (patch)

`patches/op1emu-spi-sd-20270101.patch` ajoute dans op1emu : device **SPI0 `0xFFC00400`** +
`SdCard` branché dessus + variable d'env **`OP1EMU_SD_IMAGE`** (image disque émulée).
Même adresse `0xFFC00400` que `bfin_spi0_target()` côté firmware réel → le code
`sdspi_bfin_hw.c` cible le même contrôleur émulé. Tests : `op1-usb-storage-test` 1/1,
`op1-usb-record-test` 1/1 (`patches/op1emu-usb-record-20270101.patch`, record vers
`/recordings/take_0001.aif`).

## Build / checks

- `make -C firmware/sdspi host-check` : 7 binaires de test C compilés et exécutés (gcc hôte).
- `make -C firmware/sdspi target-check` : `-fsyntax-only -DSDSPI_TARGET_BFIN` (cible Blackfin).
- `make -C firmware/sdspi test` = host-check + `tools/run_sd_tests.sh`.
- Bout en bout : `tools/op1_fw_sim_aiff.c` enregistre un **.aif 2 s mono 44,1 kHz/16 bits** dans une image SD via `sdspi`+`op1_record`+`op1_aiff` (crc `e45b99ad`), extrait puis validé par `tools/test_op1_aiff_parse.py`.
