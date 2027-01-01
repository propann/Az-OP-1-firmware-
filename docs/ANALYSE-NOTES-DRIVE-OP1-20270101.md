# Analyse des notes Drive OP-1 — le chemin USB marche (2027-01-01)

Sources analysées (copies dans `op1-workbench-20270101/data/drive-notes/`, index `docs/DRIVE-NOTES-OP1-20270101.md`) :
- `OP-1 v1 - Inventaire des Mods Firmware & Étude Stockage (USB Host ／ SD).docx`
- `OP-1 — Spécification Technique & Convention des Fichiers Audio (.aif／.aiff).docx`

## Ce que disent les notes (extraits nettoyés)
- Matériel : DSP `OP-1 DSP TE002EA001D` avec **ADSP-BF524** ; UI/alimentation `TE002EA003C` avec points de test TP203–TP214 ; firmware de base **R246** ; stockage interne **512 Mo**.
- **Chemin USB qui marche** : firmware mod **OPUS 2 beta 5** débloque l’**USB Host OTG** du BF524. Avec un adaptateur **Mini-USB mâle → USB-A femelle OTG** dont la **broche 4 (ID) est reliée à GND**, l’OP-1 monte une clé USB / mini-lecteur microSD-USB en **FAT32**. Vérification : `menu > usb` affiche **`adapter in`**. Budget : **500 mA max** sur VBUS (batterie interne), **pas de hub**, pas de disque mécanique.
- Usages : stockage/chargement banques, patches, **Tape Undo 2.0 sur support externe** (jusqu’à 50 étapes).
- Piste microSD interne en SPI : aucun mod validé/documenté ; pas de SDIO, nécessite GPIO/SPI libres + pilote bloc/FAT + adaptateur 3,3 V + usinage châssis alu plein → **non recommandé** vs USB OTG.
- Stock R246 : accès disque interne via **USB device MSC** (Shift+COM puis T4 Disk), éjection logicielle obligatoire avant rebascule ; `album/` = `side_a.aif` / `side_b.aif`.

## Convergence avec notre travail
- Nos notes “veille” disaient “stock = USB device only” : confirmé, **mais** un firmware mod (OPUS 2 beta 5) débloque l’host → le chemin USB via la trappe marche réellement.
- Côté émulateur : `op1-usb-record-test` 1/1 et code `/usb` (`firmware/usbmsc`) valident le même flux ; on peut rejouer `take_0001.wav` sur `/usb/recordings`.
- Recommandation produit : **USB via trappe = chemin principal “clé USB / lecteur microSD-USB”**, avec adaptateur OTG pin4 ID→GND, FAT32, ≤500 mA, pas de hub ; la SD interne en SPI reste un plan B risqué (pas de mod documenté).
