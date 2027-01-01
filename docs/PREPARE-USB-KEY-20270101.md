# Préparer une clé USB pour l'OP-1 (FAT32) — 2027-01-01

Script : `tools/prepare_usb_key.sh /chemin/usb-op1.img [taille]` (défaut 512M).

- image sparse + `mkfs.vfat -F 32 -n OP1USB`
- dossiers **LFN** `recordings`, `exports`, `samples` à la racine, chacun avec un
  cluster alloué (2 FATs mises à jour, entrées `.`/`..`, FSInfo free_count à jour)
- vérification `fsck.vfat -vn` en fin de script (exit non nul si image non propre)
- image générée : `op1-workbench-20270101/usb-op1.img` (512M, FAT32, label OP1USB,
  4 fichiers, clusters 3/4/5 pour les 3 dossiers) — testée propre (fsck RC=0)

## Usage
- Clé/image : `dd if=usb-op1.img of=/dev/sdX bs=4M conv=fsync status=progress` (**vérifier la cible !**)
  ou formater une vraie clé en FAT32 (label OP1USB) et créer les 3 dossiers.
- Côté OP-1 (notes Drive, OPUS2 beta5) : adaptateur **Mini-USB OTG pin4 ID→GND**,
  `menu>usb` = `adapter in`, FAT32, **≤500 mA**, **pas de hub**.
- Enregistrements/exports côté firmware : policy `/usb/recordings/take_XXXX.wav`
  (voir `firmware/sdspi/storage_policy.c`, `firmware/usbmsc/op1_usb_fs.c`).
