# Modules microSD “tout faits” pour le mod OP-1 (2027-01-01)

Règle d’or : OP-1 / BF524 = **3,3 V uniquement**. Une carte SD et toute entrée du BF524 ne doivent jamais voir > ~3,6 V. Donc on privilégie les breakouts **3,3 V natifs**, ou un module 5 V **uniquement après mesures** (aucune broche > 3,6 V, pull-ups vers 3,3 V, pas vers 5 V).

## Sélection recommandée

| Module | Logique | Alim carte | Recommandation OP-1 | Pourquoi |
|---|---|---|---|---|
| **Breakout microSD 3 V ONLY** (ex. Adafruit “MicroSD SPI/SDIO breakout — 3V ONLY”) | 3,3 V native, **pas de level shifter** | 3,3 V | ✅ préféré | aucun risque de 5 V, SPI direct, pins `CS/CLK/DO/DI/3V/GND` |
| **SparkFun microSD Transflash breakout** (version sans level shifter) | 3,3 V native | 3,3 V | ✅ préféré | 3,3 V direct, SPI jusqu’à ~25 MHz |
| **SparkFun microSD Sniffer** | 3,3 V SPI | 3,3 V | ✅ debug | mêmes signaux + points de sonde pour analyseur logique pendant `sd_init` |
| **DIY minimal** (support microSD + 10 kΩ + 100 nF), ex. projet KiCad `isaacmatt/SD_Card_Breakout_Board` | 3,3 V native | 3,3 V | ✅ si on veut un PCB propre | Gerber/KiCad prêts, pas de régulateur inutile |
| **Modules Arduino courants type HW-125/Catalex** (AMS1117-3.3 + 74LVC125A) | 5 V tolérant, sortie 3,3 V | 5 V → 3,3 V | ⚠️ seulement si VCC=3,3 V **et** mesures OK | ne pas alimenter en 5 V depuis l’OP-1 ; vérifier au multimètre qu’aucune broche ne dépasse 3,6 V et que les pull-ups ne tirent pas vers 5 V |

## Câblage module → OP-1 (pins BF524 encore à confirmer sur le PCB)

| Module | OP-1 / BF524 | Note |
|---|---|---|
| `3V3/VCC` | rail **3,3 V** OP-1 | 100 nF au plus près du support SD ; mesurer à vide puis en charge |
| `GND` | GND OP-1 proche | fil court, torsadé avec SCK si possible |
| `CLK/SCK` | `SPI0_SCK` (pin TBD) | série 22–33 Ω côté OP-1 |
| `DI/MOSI/CMD` | `SPI0_MOSI` (pin TBD) | série 22–33 Ω |
| `DO/MISO/DAT0` | `SPI0_MISO` (pin TBD) | pull-up 10 kΩ vers 3,3 V si le module n’en a pas |
| `CS` | `SPI0_SSEL` ou GPIO libre | pull-up 10 kΩ vers 3,3 V |
| `CD` (si présent) | GPIO libre | optionnel, sinon détection par CMD0 |

## Procédure de sécurité avant de souder

1. Tester le module **hors OP-1** sur alim de labo 3,3 V limitée à ~100 mA, carte SD insérée, mesurer toutes les broches (<3,6 V).
2. Mesurer continuité GND/3V3 entre module et points OP-1, repérer pins BF524 avec l’image `TE-OP1-board-useful-pins.jpg` + HRM BF52x.
3. Câbler d’abord **GND + 3V3 + SCK/MOSI/MISO**, CS sur GPIO connue ; analyseur logique 1–5 MHz pendant `sd_init`.
4. Lecture seule d’abord (CMD17), surveiller courant ; écriture (CMD24) seulement après.
5. Fils < 10 cm, masse entre chaque signal si possible, pas de 5 V, jamais USB 5 V injecté.

## Sources

- Adafruit Learning System “MicroSD SPI or SDIO Card Breakout — 3V ONLY” (pinout `CS/CLK/DO/DI/3V/GND`, 3 V only) ; Adafruit product 254 = version 5 V avec régulateur/level shifter (à éviter ici).
- SparkFun Learn “MicroSD Breakout With Level Shifter” (version 5 V) vs Transflash/Sniffer 3,3 V.
- Catalex/HW-125 : AMS1117-3.3 + 74LVC125A (doc tutos) — acceptable seulement en 3,3 V vérifié.
- GitHub `isaacmatt/SD_Card_Breakout_Board` (KiCad minimal 3,3 V, Gerber) ; EasyEDA modules “Micro SD Card Module 3V3 SPI”.
