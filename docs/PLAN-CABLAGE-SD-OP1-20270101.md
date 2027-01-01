# Plan de câblage microSD (SPI) pour OP-1 original — BROUILLON À VERrouiller (2027-01-01)

État : **soft/émulation OK** (patch op1emu + tests REC), mais **câblage non final** : aucune source publique officielle ne donne le schéma OP-1 ni les test-points ; les snippets web sur les pins PORTF de SPI0 sont contradictoires (PF0–PF3 vs PF6–PF8 vs PG2). Donc : plan prêt à être rempli, **ne pas souder avant la check-list**.

## Signal map (niveau carte SD / adaptateur microSD)

| Broche microSD | Nom | Destination OP-1 | Notes |
|---|---|---|---|
| 1 | CS/DAT3 | GPIO ou SPI0_SSEL du BF524 | tirer à 3,3 V via 10 kΩ ; sélection carte |
| 2 | CMD/MOSI | SPI0_MOSI | série 22–33 Ω optionnelle |
| 3 | VSS1 | GND OP-1 | masse commune impérative |
| 4 | VDD | rail **3,3 V** OP-1 | jamais de 5 V ; découplage 100 nF au plus près |
| 5 | SCK | SPI0_SCK | série 22–33 Ω optionnelle |
| 6 | VSS2 | GND OP-1 | |
| 7 | DAT0/MISO | SPI0_MISO | pull-up 10 kΩ vers 3,3 V recommandé |
| 8 | DAT1 | non connecté | mode SPI 1 bit |
| 9 | DAT2 | non connecté | mode SPI 1 bit |
| (CD) | card detect | GPIO libre si dispo | optionnel ; sinon détection par essai CMD0 |

## Hypothèses à confirmer (HYPOTHÈSE, pas preuve)

- Contrôleur : ADSP-BF524, SPI0 mappé en registres à `0xFFC00400` (patch émulateur) — **base à confirmer datasheet/HRM**.
- Pins PORTF exacts de `SCK/MOSI/MISO/SSEL` : **à lire dans le tableau PORTF_MUX du HRM BF52x puis à retrouver au multimètre sur le PCB** (les recherches web donnent des mappings contradictoires).
- Alim : rail 3,3 V interne de l’OP-1 ; vérifier tension à vide et en charge avant de brancher la carte.
- Masse : utiliser une masse proche du connecteur/PCB, pas une masse éloignée.

## Check-list avant soudure

1. Ouvrir l’OP-1 **hors tension**, photo PCB haut/bas, repérer BF524, rails 3,3 V, GND, éventuels pads/test-points JTAG (ne pas toucher OTP/NAND/te-boot).
2. Au multimètre : continuité GND carte ↔ GND OP-1 ; identifier le rail 3,3 V (ne pas injecter).
3. Datasheet/HRM BF52x : relever PORTF_MUX pour SPI0, noter pins candidates.
4. Tracer ces pins sur le PCB (loupe/multimètre) jusqu’à des pads accessibles ; si aucun pad, choisir soudure sur via/pad proche avec colle de maintien.
5. Câbler d’abord **SCK/MOSI/MISO + GND + 3,3 V**, CS sur GPIO connue ; analyser au logic analyzer (1–5 MHz) pendant `sd_init` émulé/réel.
6. Pull-ups 10 kΩ sur CS/MISO (et MOSI si bus partagé), 100 nF sur VDD, résistances série 22–33 Ω sur SCK/MOSI/CS.
7. Tester d’abord en **lecture seule** (CMD17) avant toute écriture (CMD24) ; monitorer courant 3,3 V.
8. Firmware adapté : `sdspi_bfin` (base `0xFFC00400`) + `op1_storage`/`op1_record` ; monter `/sd`, REC → `/sd/recordings/...`.

## Statut

- Prêt : routage logiciel, politique `/disk` vs `/sd`, tests REC, émulateur avec SD virtuelle.
- **Non prêt** : pins exacts OP-1, points de soudure, schéma officiel (inexistant publiquement), validation alim.

## Module microSD tout fait

Voir `docs/MODULES-MICROSD-PREFAITS-20270101.md` : préférer un breakout **3,3 V natif** (Adafruit 3V-only, SparkFun Transflash/Sniffer, DIY KiCad) ; modules Arduino 5 V type HW-125 seulement si alimentés en 3,3 V et après mesures (<3,6 V sur toutes les broches). Câblage identique au tableau ci-dessus, fils <10 cm, 100 nF, pull-ups 10 kΩ.

## Sous le cache plastique (2027-01-01)

- Démontage (iFixit OP-1) : fond / vis cruciformes #00, débrancher **batterie 3,7 V 1800 mAh** avant la DSP board ; DSP board (BF524) tenue par 2 vis, connector board par 3 vis ; ne pas perdre la rondelle.
- Image `docs/pcb-images/Tolsi__TE-OP1-board-useful-pins.jpg` (dessous carte E/S) montre : `USB_VBUS (AB20)`, `VPPOTP` (**ne jamais alimenter/toucher : OTP**), `VODINT (F5)`, pads JTAG `EMU/GND/SCL/SDA/VCC/TMS/TCK/TRST/TDI/TDO`, `CPU7 resistor`.
- Implantation conseillée : support microSD dans l’espace libre près de la carte connecteur / bord de cavité batterie, câbles courts vers les pads SPI du BF524 sur la DSP board ; éloigner de `VPPOTP` et des pads JTAG. USB host : `USB_VBUS` existe (AB20) mais il faudra ID/OTG + 5 V limité (voir plan USB).
