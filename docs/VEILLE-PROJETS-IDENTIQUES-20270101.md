# Veille projets identiques / voisins — stockage & enregistrement OP-1 (2027-01-01)

Rappel sécurité : on ne récupère **jamais** OTP, dump NAND, te-boot.ldr, clés/certs privés, `.env`. On ne cite que des docs/images publiques ou des métadonnées.

## Constats clés (avec niveau de preuve)

| Thème | Constat | Niveau | Sources |
|---|---|---|---|
| OP-1 original = stockage interne NAND ~512 Mo, ~18 min d’enregistrement ; OP-1 Field annoncé > 5,7 Go | fact.device | Reddit r/OP1users `7k1ggo`, `uxsya3`, `16l63x4` |
| Limite samples souvent citée : 42 drum + 42 melodic, imposée par le firmware plus que par la NAND | communauté, à vérifier contre R246 | Reddit `9jnlig` |
| Aucun mod public **documenté et fonctionnel** de slot SD soudé sur OP-1 original ; stockage externe surtout via USB device (mode disque `F:`) ou hub externe | veille négative | op1hacks/docs, op1emu (USB = device `2367:0002`), forums/Reddit `9jnlig`, VEILLE-STOCKAGE-OP1 |
| Rumeurs "OP-1 en USB host OTG MSC" : contradictoires ; op1hacks/op1emu indiquent **USB device only** côté stock | à rejeter tant que non prouvé | op1hacks/docs hardware.md, op1emu ; fil OP-Forums `4283` p.43 (non fiable) |
| op1r / OPUS / op1-mod enrichissent le firmware R246 (sample editor, tape, USB audio out) mais restent bornés par NAND 512 Mo + arène plugin | doc projet, pas preuve hardware | github pcppcp/op1r, pcppcp/zentreq op1r-src, LizardMan245/opus |
| Chemin contenu audio dans le firmware : `content/audio/...`, montage via `fs_front.c` / FatFs (`f_mount`, `f_open`) ; `fatsync` SQLite track `was_mounted` | décompilé R246 (nos exports) + docs publiques | nos `data/official/export` (`fs_front.c`, `fatsync`), op1hacks/docs |
| Pattern viable pour enregistreur externe : coprocesseur RP2040/Pico + microSD en SPI + FatFS, ex. `no-OS-FatFS-SD-SPI-RPi-Pico`, enregistreur S/PDIF→WAV, USB gadget via Pico-PIO-USB | projets publics voisins | carlk3/no-OS-FatFS-SD-SPI-RPi-Pico, DigiKey/Mischianti Pico SD, osrtos S/PDIF recorder, sekigon-gonnoc/Pico-PIO-USB |
| Notre piste native (BF524 SPI0 `0xFFC00400` + SD SPI + `/sd` pour REC) reste inédite côté OP-1 ; elle évite un coprocesseur si les pins/3V3 sont accessibles | hypothèse forte, à valider PCB | ce dépôt (PLAN-CABLAGE, PHASE4-6), image `TE-OP1-board-useful-pins.jpg` |

## Projets voisins retenus comme références d’architecture

- **RP2040/Pico + SD SPI + FatFS** : preuve que l’enregistrement WAV direct sur SD en SPI est robuste (classes 10/V30 selon débit). Réutilisable comme plan B si le BF524 n’expose pas de SPI libre.
- **Pico-PIO-USB** : USB host/device logiciel sur RP2040 — utile si on fait un **pont externe** OP-1 ↔ Pico ↔ SD/USB plutôt qu’un mod interne.
- **Deluge / M8 / Roland MC** : streaming depuis SD carte, mais samples chargés en RAM ; l’OP-1 original a déjà assez de SDRAM (~64 Mo) pour bufferiser des prises courtes.
- **OP-1 Field** : simple upgrade commercial de stockage (>5,7 Go) — montre que le besoin est réel, mais ce n’est pas un mod.

## Conséquences pour nous

1. Garder la priorité **microSD en SPI natif sur BF524** (pas de coprocesseur) tant que pins/3V3 sont confirmés sur le PCB.
2. Politique inchangée : NAND interne = sons/système (`/disk/content/audio`), SD = enregistrements (`/sd/recordings/take_XXXX.wav`).
3. Ne pas croire aux rumeurs USB-host/SD externe sans preuve ; exiger un log `lsusb`/comportement MSC côté host.
4. Prototype déjà en place : patch op1emu (SPI/SD, ctest 4/4), driver C hôte (`sdspi_host_test`, `op1_record_host_test`), plan de câblage brouillon + images PCB indexées.

## Sources principales

- op1hacks/docs `hardware.md` ; op1hacks/op1repacker ; op1emu (USB device `2367:0002`) ; Tolsi/op1dumps **image seule** `TE-OP1-board-useful-pins.jpg`.
- pcppcp/op1r + op1r-src (zentreq/FlanGrande/Hundekraft mirrors) ; LizardMan245/opus ; OP-Forums threads `4293`, `4283`, `32014`.
- Reddit r/OP1users `7k1ggo`, `9jnlig`, `16l63x4`, `uxsya3`.
- RP2040 : carlk3/no-OS-FatFS-SD-SPI-RPi-Pico ; DigiKey/Mischianti Pico SD ; osrtos S/PDIF recorder ; sekigon-gonnoc/Pico-PIO-USB.
