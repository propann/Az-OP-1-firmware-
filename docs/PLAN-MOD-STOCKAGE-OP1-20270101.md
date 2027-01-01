# Plan de travail — OP-1 original R246 : documenter → vérifier → sourcer → connecter → firmware → émulation

Date : 2027-01-01. Portée : **lecture/analyse/émulation d’abord**, aucun flash, aucune écriture OTP, aucune modification de `te-boot.ldr`.

## 1. Données rassemblées et vérifiées

Workbench local : `/home/azoth/Work/op1-workbench-20270101/`
- `manifest.tsv` : 5 664 entrées, SHA-256 pour chaque fichier copié.
- Vérifié : hashes identiques source↔workbench pour `op1_246.op1`, LDR déchiffré, ELF `official-flow2/flow/full`, bcore, TSV, index C, plans.
- Clés : container R246 `c5315218f825f143b415ca554516541898abee843d3a236df0b54c04e1fb13a9` ; LDR déchiffré `8adb56a8afa783a4d64b8fb3b3095e2bb6f61f9699e2719b55bcd4dd76450b7b` ; ELF segmenté `official-flow2.elf` `3d47e9b11ec39b03a0146d6d369d7ffa9c2211a3118500739d1beada8deecda3`.
- Export C : **4 788 fonctions / 4 788 fichiers C** (`data/official/export/functions`), index `export/index.jsonl`.
- Exclusions sécurité : pas d’OTP, pas de dump NAND, pas de bootrom, pas de clés/certs privés, pas de `.env` dans le workbench.

## 2. Peut-on bien émuler l’officiel R246 aujourd’hui ?

Oui au niveau **boot/écran/splash**, pas encore au niveau « machine utilisable temps réel » :

- `op1emu` fait tourner le firmware (NAND provisionné, LDR déchiffré) et documente des démarrages R246 ; l’atelier local a prouvé 2.45/2.46/Hundekraft qui démarrent, écran dessiné, pas de double fault après déchiffrement XTEA des blocs L1.
- Limites connues : audio **non temps réel** (régime ~1,38×), certains écrans non identifiés, touches corrigées mais chaîne INT encore à fiabiliser, pas de modèle BF524 complet parfait.
- Conclusion : on peut émuler suffisamment pour prototyper un driver de stockage et valider le boot + lecture de fichiers avant toute soudure.

## 3. Où se connecter (hardware) — pistes à cartographier

Cible : OP-1 original, FCC `Z23TE2A1`, CPU ADSP-BF524.

| Bus | Pourquoi | Où chercher | État |
|---|---|---|---|
| **SPI** | microSD en SPI (BF524 a SPI ; pas de SDH/MMC trouvé) | pins SPI du BF524 (Port F selon datasheet), test-points PCB, composants existants sur SPI | **prioritaire** |
| USB OTG | host MSC possible sur le papier (BF524 OTG host/device) | connecteur USB : D+, D-, ID, VBUS 5 V ; vérifier si VBUS/ID câblés | plan B, plus conso/CEM |
| EBIU/SDRAM | plus de RAM = nouvelle carte | non retenu pour un mod « dans le ventre » | rejeté |
| NAND | remplacement BGA risqué, OTP/ECC | réparation uniquement (Tolsi/op1dumps), pas un produit | rejeté |

Socket microSD en SPI : `VCC 3,3 V`, `GND`, `CLK`, `MOSI` (CMD), `MISO` (DAT0), `CS` (GPIO). Besoin d’un analyseur logique + multimètre en continuité depuis les photos FCC/iFixit.

## 4. Sourcing / BOM minimale (recherche, pas achat)

- support microSD push-push ou à souder + nappe courte ;
- régulateur 3,3 V dédié si le rail est faible ; condensateurs découplage ;
- fils Dupont / nappe fine ; colle chaude mécanique **hors pistes** ;
- analyseur logique 8 canaux ; multimètre ; loupe/station air chaud uniquement si NAND (hors périmètre produit).

## 5. Firmware : partir de l’officiel, ne rien flasher

1. Base : container officiel R246 (hash ci-dessus) → extraction LZMA+TAR via `op1repacker`/outils atelier ; ne jamais publier le binaire modifié.
2. Émulation d’abord : `op1emu` + NAND provisionné + LDR R246 ; capture boot, écran, logs.
3. Prototype stockage en émulation : émuler un périphérique SPI « SD » + FAT, monter `/sd`, lire/écrire un sample.
4. Implémentation réelle : driver SD SPI minimal (CMD0/CMD8/CMD58/ACMD41/CMD16/CMD17/CMD24) → couche bloc → FAT/exFAT existant → montage optionnel `/sd` ; détourner `content`, presets, tape, plugins vers `/sd` si présent.
5. Distribution : via `devupd`/plugins OPUS/Hundekraft si possible, plutôt que patch core ; sinon patch propre sur branche dédiée, tests, doc.

## 6. Ordre d’exécution proposé

1. Vérifier hashes workbench (fait) et rejouer boot R246 dans `op1emu` avec capture.
2. Cartographier PCB : SPI/USB/test-points depuis FCC + datasheet BF524 + continuité.
3. Choisir microSD SPI si pins libres, sinon USB OTG host si VBUS/ID OK.
4. Émuler le périphérique, prouver lecture FAT.
5. Écrire le driver, tester en émulation, revue de code.
6. Seulement ensuite : prototype hardware sur une unité de test, avec sauvegarde NAND, batterie débranchée, ESD, aucune écriture OTP.

## 7. Risques / conformité

- OTP immutable ; bootrom/NAND à sauvegarder ; brick possible.
- Firmware TE propriétaire : produit vendable = firmware propre/clean-room ou licence compatible ; vérifier GPL/AGPL d’op1emu/Hundekraft.
- Vente = CE/FCC/EMC, doc, SAV, garantie.
- Toujours distinguer `HYPOTHÈSE` vs preuve mesurée dans les rapports.
