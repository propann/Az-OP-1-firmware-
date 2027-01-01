# Préparer une clé USB pour l'OP-1 (FAT32) — 2027-01-01

Script : `tools/prepare_usb_key.sh /chemin/usb-op1.img [taille] [--dirs]` (taille défaut 512M).

- **Par défaut : tout est effacé** — image neuve `mkfs.vfat -F 32 -n OP1USB`,
  aucun dossier ni fichier, seul le label volume `OP1USB` reste (root vide, fsck propre).
- Option `--dirs` : recrée à la racine les dossiers LFN `recordings`, `exports`, `samples`,
  chacun avec un cluster alloué (2 FATs à jour, entrées `.`/`..`, FSInfo free_count à jour).
- Vérification `fsck.vfat -vn` en fin de script (exit non nul si image non propre).
- Image générée : `op1-workbench-20270101/usb-op1.img` (512M, FAT32, **vierge**, label OP1USB) — fsck RC=0.

## Usage
- Clé/image : `dd if=usb-op1.img of=/dev/sdX bs=4M conv=fsync status=progress` (**vérifier la cible !**)
  ou formater une vraie clé en FAT32 (label OP1USB) et **ne rien mettre dessus**.
- Côté OP-1 (notes Drive, OPUS2 beta5) : adaptateur **Mini-USB OTG pin4 ID→GND**,
  `menu>usb` = `adapter in`, FAT32, **≤500 mA**, **pas de hub**.
- Les enregistrements se créent tout seuls côté OP-1/firmware : policy
  `/usb/recordings/take_XXXX.aif` (voir `firmware/sdspi/storage_policy.c`,
  `firmware/usbmsc/op1_usb_fs.c`) — pas besoin de pré-créer les dossiers.
