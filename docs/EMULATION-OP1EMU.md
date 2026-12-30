# L'émulateur boote : ce qui a été mesuré

> Résultat reproductible, obtenu le 2026-12-30 sur GAMMA. Le splash du firmware apparaît dans le
> framebuffer de l'émulateur. Le boot ne va pas plus loin, et la raison est identifiée.

## Ce qui tourne

`op1emu` (MIT) compilé en **WebAssembly** par ses auteurs, lancé **sous Node** sans fenêtre :

| Élément | Valeur mesurée |
|---|---|
| Module | `op1emu-web.97cb9daeec72.mjs` (153 981 o) + `op1emu-web.97cb9daeec72.wasm` (45 586 655 o) |
| NAND | `nand.bin`, **553 648 128 o** — taille exacte attendue par l'émulateur (dump Tolsi, fw 2.41) |
| OTP | `otp.bin`, 8 192 o construit depuis `TE-OP-1-BF524-OTP-dump.txt` ; la page 7 relit `ADSP-BF524C2`, ce qui valide la conversion little-endian |
| Boot ROM | `bootrom.bin`, 32 768 o extrait de `ext/bfin_sim/bf526-0.2.h` |
| LDR | `boot.ldr` = `te-boot-otp-ops-2.28-10.ldr` (258 708 o) |
| Exécution | `Start executing DXE` → `Finished executing DXE`, puis 1,06 s de temps invité en 5,21 s réels |
| Écran | **2 frames reçues, 200 × 400**, affichant `R. 00241` — le splash du firmware 2.41 |

Le panneau est rendu **tourné d'un quart de tour** (200 × 400 pour un écran 320 × 160) : c'est le
sens dans lequel `gui/ui.json` place l'écran, il faut donc pivoter l'image pour l'afficher.

## Où ça s'arrête, et pourquoi

Sans LDR, l'émulateur tourne (10,5 s de temps invité) mais n'affiche **jamais** une frame.
Avec le LDR, il affiche le splash puis reste bloqué. Deux causes identifiées dans la sortie :

- `MT29F4G08: Unknown command 0x50` — une commande NAND que l'émulateur ne gère pas ; le firmware
  l'attend et n'avance plus ;
- le dump utilisé est un **firmware 2.41 formaté vide** : il boote, mais il n'a pas de contenu
  utilisateur à charger.

Le NAND de l'OP-1 branché n'est pas accessible : l'appareil est en mode MIDI, pas en disk mode.
Un dump complet d'un appareil utilisé serait nécessaire pour aller plus loin avec certitude.

## Ce que ça change pour l'atelier

1. **Il existe un framebuffer réel** là où QEMU n'en a aucun : la comparaison « rendu émulé vs
   rendu sur appareil » redevient possible, au moins pour le splash.
2. **Le clavier passe par `op1_key(bank, pin, pressed, delayMs)`** et `gui/ui.json` donne le GPIO
   de chaque bouton : c'est le point d'entrée exact pour brancher le MIDI de l'OP-1 sur
   l'émulateur, sans passer par l'interface.
3. Le chemin d'intégration ne demande plus de compiler quoi que ce soit : le module wasm et son
   `.wasm` se chargent depuis un worker, comme dans leur page.

## Reproduire

Les binaires (572 Mo) ne sont pas dans le dépôt. Ils se reconstituent ainsi :

```bash
# 1. module et wasm officiels
curl -O https://op1emu.github.io/op1emu/op1emu-web.97cb9daeec72.mjs
curl -O https://op1emu.github.io/op1emu/op1emu-web.97cb9daeec72.wasm

# 2. NAND (553 648 128 o) depuis le zip de Tolsi, OTP 8 192 o, boot ROM 32 768 o et LDR te-boot
python -c "import zipfile; zipfile.ZipFile('...BIN.zip').extractall('.')"

# 3. boot headless, image dans frame.png
node tools/op1emu/boot.mjs --frames 2 --guest-seconds 60 --out frame.png
```

`tools/op1emu/boot.mjs` corrige au passage un défaut du lanceur amont : il monte
`/host${path.resolve(file)}`, ce qui donne `/hostC:\…` sous Windows et fait échouer l'ouverture du
NAND. Ici le dossier est monté directement (`/store`), et le script refuse de démarrer si un
fichier n'a pas la taille attendue.
