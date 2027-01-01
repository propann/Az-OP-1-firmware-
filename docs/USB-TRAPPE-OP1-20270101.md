# USB via la trappe latérale (sans ouvrir) — 2027-01-01

Idée : au lieu d’un slot interne, utiliser **la porte/trappe USB existante** de l’OP-1 avec un adaptateur OTG → USB-A femelle (et éventuellement un hub auto-alimenté). Aucun démontage si le firmware adapté fait host MSC.

## Ce qui est déjà acquis
- Émulation 100% : `patches/op1emu-usb-record-20270101.patch` → `op1-usb-record-test` 1/1 (monte clef USB virtuelle, écrit/lit `/recordings/take_0001.aif`).
- Code hôte : `firmware/usbmsc/op1_usb_fs.[ch]` monte `/usb` ; policy `/sd` > `/usb/recordings/take_XXXX.aif`.
- `USB_VBUS` est présent sur la carte E/S (`AB20` sur l’image `TE-OP1-board-useful-pins.jpg`).

## Câblage via la trappe
- Connecteur : port USB latéral de l’OP-1 original derrière la trappe (type à vérifier mini/micro sur le PCB) → adaptateur **OTG host** (mini/micro USB OTG → USB-A femelle) → clef USB ou hub.
- Rôle host : dans l’adaptateur OTG, `ID` doit être tiré à la masse côté OP-1 pour forcer host ; mesurer `ID`/`VBUS` au multimètre avant.
- Alimentation : l’OP-1 doit fournir `VBUS` 5 V. Budget/conso à mesurer ; préférer une clef peu gourmande ou un **hub auto-alimenté** (évite de tirer sur la batterie). Ne jamais injecter de 5 V externe dans l’OP-1.
- Ordre de test : host stack dans le firmware adapté → énumération MSC (lecture seule) → mount `/usb` → REC vers `/usb/recordings` → lecture seule d’abord, écriture ensuite.

## Garde-fous
- Si `ID` n’est pas câblé ou si VBUS ne peut pas fournir assez de courant → abandonner la trappe USB, rester sur SD interne.
- Toujours teste avec limite de courant (alim labo 5 V/500 mA sur VBUS via adaptateur de test) avant de brancher une vraie clef.
- Ne jamais toucher `VPPOTP`/OTP/JTAG.

## Confirmé par les notes Drive (2027-01-01)
Les notes `OP-1 v1 - Inventaire des Mods Firmware & Étude Stockage` confirment un chemin USB fonctionnel : firmware mod **OPUS 2 beta 5** débloque l’USB Host OTG du BF524 ; adaptateur **Mini-USB mâle → USB-A femelle OTG avec broche 4 (ID) à GND**, `menu > usb` affiche `adapter in`, stockage **FAT32**, **500 mA max**, **pas de hub**, clef USB nano ou lecteur microSD-USB. Voir `docs/ANALYSE-NOTES-DRIVE-OP1-20270101.md`.
