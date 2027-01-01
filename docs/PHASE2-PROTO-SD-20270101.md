# Phase 2 — prototype SD/SPI hors op1emu + points d’insertion émulateur (2027-01-01)

Aucun flash, aucun OTP. Le code ajouté est un **prototype de spec** exécutable en Python, pas un driver Blackfin.

## 1. Ce que montre op1emu aujourd’hui

- `src/cpu/spi.h` existe mais est **vide** ; aucun périphérique SPI n’est enregistré dans `src/cpu/cpu.cpp`.
- Devices déjà mappés dans `cpu.cpp` : USB `0xFFC03800`, NFC `0xFFC03700`, OTP `0xFFC03600`, EBIU `0xFFC00A00`, SPORT0/1 `0xFFC00800/900`, GPTimer `0xFFC00600`, PORTF `0xFFC00700`, PPI `0xFFC01000`, DMA `0xFFC00C00`, PORTG `0xFFC01500`, PORTH `0xFFC01700`, TWI `0xFFC01400`.
- **Point d’insertion** : ajouter un device `SPI` au voisinage de `0xFFC00400` (base SPI0 à confirmer dans la datasheet BF52x) dans `cpu.cpp`, implémenter les registres dans `src/cpu/spi.*`, puis attacher une `SdCard` en périphérique SPI comme `TWI::AttachPeripheral` pour les MCP23017.

## 2. Prototype ajouté et testé

- `tools/proto_spi_sd.py` : modèle de carte SD en SPI (CMD0/CMD8/CMD58/ACMD41/CMD16/CMD17/CMD24, blocs 512 o) + mini FAT16 (création image, écriture/lecture fichier chaîné).
- `tools/test_proto_spi_sd.py` : **2 tests OK** (`python3 -m unittest tools.test_proto_spi_sd -v`, 0,143 s) :
  - init SPI SD puis lecture bloc 0 (signature `55 AA`), écriture/lecture bloc 2048 ;
  - image FAT16 : écrit puis relit `HELLO.TXT` (900 o) identique.

Interprétation : la séquence SPI SD et le niveau bloc/FAT sont validés hors émulateur. Reste à brancher ça dans `op1emu` via un vrai device MMIO SPI, puis à porter en C côté firmware.

## 3. Prochaines étapes concrètes

1. Confirmer base/registres SPI BF524 (datasheet) et pins OP-1 (FCC + continuité).
2. Implémenter `SPI` dans une copie de travail d’`op1emu` (pas l’upstream) + `SdCard`, test unitaire type `tests/spi_sd_test.cpp`.
3. Boot R246 émulé avec image FAT sur la SD virtuelle, monter `/sd`, lire un fichier.
4. Porter le driver en C/Blackfin dans une branche d’étude, tests unitaires, revue, puis seulement hardware.
