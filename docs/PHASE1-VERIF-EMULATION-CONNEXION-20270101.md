# Phase 1 — vérification, sources, points de connexion, base firmware (2027-01-01)

Rappel sécurité : aucun flash, aucune écriture OTP, aucune modification de `te-boot.ldr`. Travail en local uniquement.

## 1. Vérifications exécutées maintenant

- Émulateur `op1emu` binaire natif présent et fonctionnel : `build-native/op1emu --help` OK.
- Tests synthétiques headless : `ctest -R 'headless-test|time-source-test|ldr-smoke'` → **3/3 passed** en 0,34 s (`op1-headless-test`, `op1-time-source-test`, `op1-ldr-smoke`).
- Suite atelier Az : `final-make-test.log` → **248 tests passed / 28 fichiers** (vitest + `test_op1lab.py`), incluant import/extraction/repack sûrs.
- Base firmware officielle inspectée depuis le workbench (sans extraction) :
  - `op1_246.op1` : `valid=true`, CRC OK, `format=op1-container`, 117 membres, `sha256=c5315218f825f143b415ca554516541898abee843d3a236df0b54c04e1fb13a9`, `payload_sha256=67964d75…`, taille 13 039 128 o.
  - `OP1_vdk-decrypted.ldr` : `valid=true`, `format=ldr-bf52x`, `entry_point=0xFFA00000`, `sha256=8adb56a8afa783a4d64b8fb3b3095e2bb6f61f9699e2719b55bcd4dd76450b7b`.
  - Rapports JSON : `op1lab-inspect-R246.json` (`7d8f3d71…`), `op1lab-inspect-LDR.json` (`c42ae61a…`) dans le workbench.

## 2. Où en est l’émulation de l’officiel R246 ?

Prouvé dans la doc/atelier : `op1emu` fait démarrer les firmwares (2.45, 2.46/Hundekraft, R246 documenté) avec NAND provisionné : splash/écran dessinés, pas de double fault après déchiffrement XTEA des blocs L1 chiffrés.

Limites réelles : audio non temps réel (~1,38×), identification d’écrans incomplète, chaîne INT clavier encore perfectible. **Assez pour prototyper un stockage SD en émulation ; pas une preuve de machine jouable complète.**

Commande type (à lancer avec un NAND provisionné proprement, jamais un dump copié) :

```bash
./build-native/op1emu nand-provisioned.bin OP1_vdk-decrypted.ldr --nand-snapshot --headless --deterministic
```

## 3. Points de connexion candidats (sans ouvrir la machine pour l’instant)

| Signal | Rôle | Où chercher sur OP-1 | Statut |
|---|---|---|---|
| USB D+, D− | USB OTG data | connecteur USB existant | à mesurer |
| USB ID | rôle host/device OTG | near contrôleur USB / pull | inconnu, à mesurer |
| USB VBUS 5 V | alim host pour clef/SD reader | connecteur USB / régulateur | inconnu |
| SPI CLK/MOSI/MISO | bus microSD SPI | pins BF524 (voir datasheet) + test-points PCB | à cartographier (FCC Z23TE2A1 + continuité) |
| SPI CS / GPIO | chip-select SD | GPIO libres ou test-points | à cartographier |
| 3,3 V / GND | alim carte SD | rails PCB, points de test alim | à mesurer (budget conso) |

microSD en SPI : `VCC=3,3 V`, `GND`, `CLK`, `CMD=MOSI`, `DAT0=MISO`, `CS`. Le BF524 n’a pas de SDH/MMC trouvé dans le firmware → **SPI obligatoire**, pas de mode SD natif 4 bits.

Règle : aucun branchement tant que la continuité + datasheet + photo FCC ne donnent pas la même réponse 2 fois.

## 4. Base firmware de travail (officiel, local, sans flash)

Depuis le workbench : `/home/azoth/Work/op1-workbench-20270101/data/official/firmware/`

Commandes sûres `tools/op1lab.py` :

```bash
python3 tools/op1lab.py inspect <fichier.op1|ldr> --summary
python3 tools/op1lab.py unpack op1_246.op1 -o /tmp/r246 --expected-sha256 c5315218…
python3 tools/op1lab.py repack /tmp/r246 -o /tmp/r246-repack.op1
python3 tools/op1lab.py corpus <dossier-corpus> -o corpus.json
```

Le repack revalide CRC + structure ; ne jamais pousser de `.op1` modifié. Pour un produit : branche dédiée, tests, doc, revue.

## 5. Prototype SD/SPI côté émulation (prochaine brique)

1. Ajouter dans `op1emu` un périphérique SPI virtuel « SD card » (image FAT) branché sur les mêmes registres SPI que le BF524.
2. Boot R246 émulé → monter `/sd` → lire/écrire un fichier test → logs + hash.
3. Si OK en émulation, porter le driver en C/Blackfin dans le firmware d’étude, test unitaire, puis revue.
4. Hardware seulement après tout ça.
