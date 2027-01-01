# Breakout microSD 3,3 V pour mod OP-1 (design only, 2027-01-01)

Cible : OP-1 original / BF524, **3,3 V strict**, bus SPI0 (pins OP-1 à confirmer sur PCB). Aucun 5 V. Fichiers : `bom.csv`, `netlist.csv`, `schematic.svg`. À router en PCB simple 2 couches, fils courts (<10 cm vers OP-1), plan de masse sous le bus.

## Brochage connecteur J2 (vers OP-1)
1 `3V3` (rail OP-1) — 100 nF + 10 µF au support SD
2 `GND`
3 `SCK`  → BF524 `SPI0_SCK` (pin TBD)
4 `MOSI` → BF524 `SPI0_MOSI` (pin TBD)
5 `MISO` ← BF524 `SPI0_MISO` (pin TBD)
6 `CS`   → BF524 `SPI0_SSEL` ou GPIO (pin TBD)
7 `CD`   → GPIO libre (optionnel)
8 `GND`

## Règles
- Support microSD 9 broches push-push (empreinte à vérifier selon fabricant).
- Pull-up 10 kΩ vers 3,3 V sur `CS`, `MOSI`, `MISO` (pas sur SCK).
- Série 22 Ω sur `SCK`, `MOSI`, `CS` côté OP-1.
- Découplage : 100 nF céramique au plus près du support + 10 µF bulk.
- Ne jamais alimenter en 5 V ; tester d’abord sur alim 3,3 V limitée 100 mA, mesurer <3,6 V sur toutes les broches.
