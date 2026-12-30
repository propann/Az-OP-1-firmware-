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

## Où ça en est, et ce qui avait été mal dit

Avec le LDR, l'émulateur affiche le **menu `TE-BOOT v2.28`** et **attend une touche**. Ce n'est pas
un blocage : 400 frames ont été produites sur 14 s de temps invité (~8 s réelles par seconde
invitée). Le warning `MT29F4G08: Unknown command 0x50` apparaît mais n'empêche pas l'affichage.

> Correction du 2026-12-30 : la version précédente de ce document présentait ce warning et le
> « firmware 2.41 formaté vide » comme la cause d'un arrêt. C'était faux — l'écran restait sur le
> menu, faute d'entrée clavier.

Sans LDR, en revanche, l'émulateur tourne mais n'affiche **jamais** une frame.

## L'entrée clavier fonctionne, c'est prouvé

`op1_key(bank, pin, pressed, instantMs)` — attention, le 4ᵉ argument est un **instant de temps
invité en millisecondes**, pas un délai : passer `0` programme l'appui au début du boot, avant que
le menu n'existe, et rien ne se passe.

| Touche envoyée | GPIO | Effet mesuré |
|---|---|---|
| `t1` (bouton T1 du panneau) | bank 3, pin 6 | le menu `TE-BOOT v2.28` laisse place à `=== Firmware Upload ===` |
| touches du clavier (f3…f4) | — | aucun effet sur ce menu (normal) |

C'est la preuve que l'appareil branché en MIDI **contrôle** le cœur émulé : une note MIDI devient
un appui sur la touche correspondante, et l'écran change.

## Ce qui reste hors de portée

- **Sortir du menu TE-BOOT** : ses options supposent un câble USB (« Upload firmware ») ou
  détruisent le NAND (format, factory reset).
- **Recompiler l'émulateur** pour corriger le `0x50` : `bcore/CMakeLists.txt` fait un
  `find_package(LLVM 23 REQUIRED)` inconditionnel et, pour WebAssembly, il faut LLVM **compilé pour
  wasm**. Emscripten seul (installé ici, 7.0.5) ne suffit pas.
- **Le NAND complet** : l'OP-1 branché est en mode MIDI, pas en disk mode ; le dump utilisé est un
  firmware 2.41 formaté vide.

## L'émulateur tourne maintenant dans l'atelier

Démarré **à la demande** depuis l'onglet *Écran* (« démarrer l'émulateur »), dans un **worker** :
un slice peut durer plusieurs secondes quand un bloc est compilé, et la fenêtre ne doit pas se
figer.

Mesuré sur l'app, avec `OP1_EMU_DIR` pointant sur les binaires :

| Élément | Résultat |
|---|---|
| Fichiers exigés | `op1emu-web.mjs` 153 981 o, `op1emu-web.wasm` 45 586 655 o, `nand.bin` 553 648 128 o, `otp.bin` 8 192 o, `bootrom.bin` 32 768 o, `boot.ldr` 258 708 o |
| État | `en marche`, **19 images** reçues, écran **200 × 400** tourné dans la découpe 2:1 |
| Affichage | l'image émulée **remplace le SVG** dans la découpe du panneau : le texte du firmware apparaît à l'écran |
| Arrêt | le worker est terminé à la fermeture (`before-quit`), sinon il garde le processus en vie |

Le MIDI de l'appareil y entre par **`op1_key(bank, pin, pressed)`** : chaque note est traduite en
touche du panneau (`controlForNote`), chaque CC 1..4 en impulsions d'encodeur
(`OP1_ENCODERS`, `encoderSteps`). Quand l'émulateur est arrêté, l'appel IPC répond simplement
« arrêté » — rien ne casse.

Ce qui manque encore pour un boot complet : la commande NAND `0x50` (non gérée, le firmware
l'attend) et un NAND avec firmware complet côté contenu utilisateur.

## Ce que ça change

1. **Il existe un framebuffer réel** là où QEMU n'en a aucun : la comparaison « rendu émulé vs
   rendu sur appareil » redevient possible, et l'écran de l'atelier montre désormais l'un ou
   l'autre sans ambiguïté (SVG étiqueté « rendu statique », émulateur étiqueté « cœur émulé »).
2. **Le clavier passe par `op1_key(bank, pin, pressed, delayMs)`** et `gui/ui.json` donne le GPIO
   de chaque bouton : c'est le point d'entrée exact du MIDI, sans passer par l'interface.
3. Le chemin d'intégration ne demande plus de compiler quoi que ce soit : le module wasm et son
   `.wasm` se chargent depuis un worker.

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
