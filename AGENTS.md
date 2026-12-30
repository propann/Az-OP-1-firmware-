# AGENTS.md — Atelier OP-1

> Contexte pour tout agent qui reprend ce dépôt. **Répondre en français**, ton direct, sans
> affirmer un succès non mesuré. Dernière mise à jour : 2026-12-30.

Ce fichier remplace le guide précédent en gardant ses contrats de format : ils sont toujours
valables, tout ce qui suit les complète.

---

## 1. Le projet en une page

Un atelier de bureau (Electron + React + Vite) pour **l'OP-1 original de Teenage Engineering**
(cœur **ADSP-BF524C2**, écran **320 × 160**) : charger un firmware `.op1`, l'inspecter, le
modifier, préparer des plugins, dessiner la machine, et **parler à l'appareil branché en USB MIDI**.

Deux surfaces, une seule base de code :

| Surface | Entrée | Ce qu'elle apporte |
|---|---|---|
| Web (Vite/React) | `npm run dev` | l'interface seule, sans disque ni MIDI |
| Bureau (Electron) | `npm run desktop` | disque, workspace, appareil, MIDI, captures de vérification |
| Outils Python | `tools/op1lab.py` | inspection et repack `.op1`, appelés par l'app |

## 2. Contrats de vérité (ne pas affaiblir)

- `.op1` = CRC32 little-endian du payload + **LZMA-Alone** + **TAR**. `.ldr` = blocs ADI BF52x,
  en-tête 16 octets dans l'ordre *code, adresse, taille, argument*.
- Une hypothèse se marque `HYPOTHÈSE` ; une affirmation matérielle cite une source ou une trace
  reproductible. Aucun opcode, MMIO ou échec ne devient silencieusement un NOP.
- **Ne jamais écrire dans l'OTP.** Ne jamais modifier `te-boot.ldr`. Aucune fonction de flash dans
  l'atelier : l'appareil reste maître de son installation.
- Ne jamais committer firmware, LDR, dump NAND/OTP, clé, ni fichier propriétaire.
- Ne jamais écrire « émulateur fonctionnel » au-delà de ce qui est prouvé dans
  `docs/EMULATION-OP1EMU.md` (voir §6 pour l'état réel).
- Deux moteurs candidats, à ne pas confondre : le patch **QEMU `op1-bf524`** (`vapier/qemu`
  branche `bfin`, commit épinglé par le script de build) qui exécute du Blackfin sans PPI/NAND, et
  **`op1emu`** qui implémente PPI, NAND, DMA et sort un framebuffer. Le cœur TypeScript reste une
  fixture expérimentale, pas un émulateur.

## 3. Règles opérationnelles (apprises à la dure)

1. **Aucune fenêtre ne s'ouvre pendant une vérification.** `OP1_SMOKE=1` crée une fenêtre cachée
   (`show: false`, `paintWhenInitiallyHidden`, `skipTaskbar`). Ne jamais lancer l'app sans
   `OP1_SMOKE=1` sur la machine de l'opérateur.
2. **Une seule installation par lot.** `electron-builder` met ~8 min par installeur. Entre deux
   versions, vérifier le paquet **sans installer** : comparer `resources/app` au dépôt
   (`cmp` fichier par fichier, `find` pour l'arborescence).
3. **Une seule sauvegarde par chose modifiée**, et supprimer les brouillons une fois le déploiement
   prouvé. Pas d'instantané d'un composant qu'on ne touche pas.
4. **Une fenêtre cachée ne recompose pas** : une capture en `OP1_SMOKE` montre le premier rendu,
   pas la touche qui vient de s'allumer. Prouver un état dynamique par `shotText` (texte lu dans
   la page) ou par un test unitaire, jamais par l'image seule.
5. **Windows + NODEFS** : `/host${path.resolve(f)}` donne `/hostC:\…` et échoue. Monter le dossier
   directement et convertir avec `split(path.sep).join('/')` (voir `tools/op1emu/boot.mjs`).
6. **Ne pas toucher** aux services de la machine (worker node-002, Ollama, pool llama.cpp, tâches
   planifiées, pare-feu), ni à `main`, aux tags, aux branches `recovery/*`.
7. Les binaires lourds (module wasm 45 Mo, NAND 528 Mo) restent **hors dépôt**, dans
   `PROJETS/OP1/emu/` ; le dépôt ne contient que le script et la recette.

## 4. Où lire quoi

| Fichier | Contenu |
|---|---|
| `README.md` | présentation et usage de la boîte à outils |
| `docs/DESKTOP.md` | **l'application de bureau** : workspace, appareil, panneau, MIDI, crochets de capture |
| `docs/EMULATION-OP1EMU.md` | ce que l'émulateur fait vraiment, mesures et limites |
| `docs/HUNDEKRAFT-ANALYSE.md` | le format réel du firmware Hundekraft (à ne pas confondre avec les extensions) |
| `docs/POINT-FIRMWARE.md` | point complet des fonctions du firmware |
| `docs/CORPUS-FIRMWARES.md` | comparaisons mesurées entre versions |
| `docs/OP1-APPAREIL-RELEVE.md` | relevé de l'appareil de l'opérateur |
| `docs/DEVELOPER_GUIDE.md`, `docs/EMULATION_STATUS.md`, `docs/ROADMAP.md` | développement, critères d'émulation, plan |

Hors dépôt : `C:\Users\azoth\RAPPORT-OP1-*.md` (rapports d'analyse), `%APPDATA%\az-op-1-firmware\`
(workspace, `smoke.json`).

## 5. Carte du code utile

```
src/midi/midiMessages.ts     décodage Web MIDI (ne jette jamais), CC 1..4 → encodeurs
src/midi/useOp1Midi.ts       hook : port d'entrée + port de sortie, historique, notes tenues, tempo
src/midi/MidiContext.tsx     un seul état MIDI partagé par toute l'app
src/midi/keyLayout.ts        clavier f3 → e5, ancre F3 = note 53
src/midi/panelGeometry.ts    géométrie du panneau réel (écran, encodeurs, 24 touches, arcs)
src/midi/outgoing.ts         note-on/off, CC, demande d'identité SysEx
src/midi/tempo.ts            tempo mesuré sur une noire complète (24 intervalles / 25 impulsions)
src/components/Op1Machine.tsx    le panneau, allumé par l'appareil, clavier jouable
src/components/MachineScreenPanel.tsx  onglet Écran : écran du firmware, moniteur, envois
electron/main.cjs            fenêtre, IPC, workspace, appareil, MIDI de vérification, captures
public/op1/panel.svg          panneau réel de l'OP-1 (op1emu, MIT) — voir §7
tools/op1emu/boot.mjs        boot headless de l'émulateur, hors de l'app
```

## 6. État vérifié (2026-12-30)

**Fonctionne, avec preuves :**

- App de bureau installée : `packaged: true`, workspace, corpus de firmwares, appareil.
- OP-1 branché **en mode MIDI** (`USB\VID_2367&PID_0004&MI_00`, aucun volume disque) : Web MIDI
  opérationnel, port `OP-1` en entrée et en sortie, **120 BPM** déduits de l'horloge.
- Panneau réel piloté : touches allumées, arcs d'encodeurs, écran du firmware dans la découpe
  exacte (231 × 115,5 pour du 320 × 160). Clavier jouable à la souris.
- Envoi MIDI accepté (note test, CC 1..4, SysEx d'identité) — « envoyé », jamais « joué ».
- **Émulateur `op1emu` dans l'application** : worker + IPC, démarrage manuel depuis l'onglet
  *Écran*, **19 images** reçues, écran 200 × 400 tourné dans la découpe du panneau, le texte du
  firmware s'affiche à la place du SVG. `Start executing DXE` → `Finished executing DXE`.
- Le MIDI de l'appareil entre dans l'émulateur par `op1_key(bank, pin, pressed)` : notes → touches,
  CC 1..4 → impulsions d'encodeur. **Prouvé** : `t1` (bank 3, pin 6) fait passer l'écran émulé du
  menu `TE-BOOT v2.28` à `=== Firmware Upload ===`.
- `tsc` 0 erreur, **250 tests** verts sur 27 fichiers. Le panneau entrée ligne nomme le bruit
  (Goertzel, fenêtre 8192, continu retiré) et offre un coupe-bande 50/100/150 Hz, décoché par
  défaut. Mesure jack vide : `50 Hz, -64,5 dBFS, secteur 78 %` → « fond de bruit », pas une panne.
- Scan de toutes les entrées (`OP1_INPUT_SCAN`) : l'entrée ligne est la plus silencieuse
  (`-62 dBFS`), les micros casque/caméra sont à `-20/-25 dBFS` (ils captent la pièce — à éviter
  pour une ligne).
- **Audio USB** : officiel, OS **#243** = « usb audio device in & out », « live audio streaming to
  usb host » (communiqué TE du 2021-07-14). Le core du firmware de la machine
  (`hundekraft-3.3.3`, SHA-256 `06fdfae1…`) contient `USB AUDIO`, `usbout`, `TRACKS FROM`,
  `PRE/POST FADER`, `MASTER ONLY`, `MASTER+TRACKS`, `_usb_tracks_live`, `gain.usb` : la sortie USB
  existe et se règle sur l'appareil. Le core TE 2.46 n'a aucune de ces chaînes.
- **Mesuré, USB branché** (11 h 52) : composite `VID_2367&PID_0004` avec **une seule** interface
  `MI_00` (MEDIA), un seul endpoint PnP « Haut-parleurs (OP-1) », et `enumerateDevices` → 0 entrée.
  Le registre garde un `Synthétiseur (OP-1)` en capture (`{0d48ce87-…}`, `DeviceState
  0x10000001`) **sans appareil derrière** : trace, pas endpoint. Les descripteurs USB étant fixes
  par compilation, ce firmware n'a pas de sortie audio USB vers l'ordinateur en l'état. Porte
  restante : l'écran `USB AUDIO` de l'appareil, puis rebrancher (réénumération).
- `pickInput` choisit d'office une entrée nommée d'après la machine **avant** l'entrée ligne :
  dès que l'USB audio fonctionnera, ce sera le son numérique, sans bourdonnement.
- **Entrée ligne — le son de la machine** (onglet *Écran*, panneau « Le son de la machine, par le
  jack »). Mesuré : l'OP-1 n'expose **aucune entrée** audio USB (une seule interface `MI_00`, classe
  MEDIA ; `enumerateDevices` ne voit que « Haut-parleurs (OP-1) »). Le son ne remonte donc **pas**
  par l'USB : il faut le jack vers l'entrée ligne du PC. Le PC en a une :
  `Entrée ligne (2- High Definition Audio Device)`. Capture mesurée à **44 100 Hz mono**, sans
  réduction de bruit ni gain automatique, WAV écrit dans `recordings/` de l'atelier — vérifié par
  `wave` de Python **et** par l'empreinte SHA-256 rendue par l'IPC. Jack débranché, le plancher de
  bruit mesure `-62 dBFS` : c'est le signe qu'il manque le câble, pas une panne.
- Permission : l'atelier n'accorde que `media` (audio seul, jamais la caméra), `midi` et `midiSysex`,
  et **seulement** à sa propre fenêtre. Un `setPermissionRequestHandler` trop strict avait cassé le
  MIDI (`The request is not allowed…`) — vu à la capture, corrigé le 2026-12-30.

**Ne fonctionne pas / pas prouvé :**

- Le boot s'arrête sur le **menu `TE-BOOT v2.28`**, parce qu'il attend une touche — ce n'est pas un
  blocage. Le corriger : envoyer la touche voulue (mais « Upload firmware » attend ensuite un câble
  USB que l'émulateur n'a pas).
- Le warning `MT29F4G08: Unknown command 0x50` reste présent mais **n'empêche pas l'affichage** :
  400 frames ont été produites en 14 s de temps invité. Ne pas le présenter comme la cause d'un
  blocage (erreur commise le 2026-12-30, corrigée).
- Sans le LDR `te-boot`, en revanche, aucune frame.
- Aucune écriture sur l'appareil : pas de flash, pas de dépôt de plugin sans ordre explicite.

## 7. Ce qui vient d'ailleurs (licences)

- `public/op1/panel.svg` + `layout.json` : projet **op1emu**, licence MIT, copie dans
  `public/op1/LICENSE-op1emu.txt`. C'est la source des positions réelles des contrôles.
- Module `op1emu-web.*.mjs/.wasm` : même projet, **non versionné** ici.
- Dump NAND et OTP : dépôt `Tolsi/op1dumps`, **jamais versionnés**, présents dans
  `PROJETS/OP1/repos/Tolsi_op1dumps` et reconstitués dans `PROJETS/OP1/emu/`.

## 8. Vérifier et livrer

```bash
make test               # tout le dépôt : web, outils Python, ressources, plugins
make build

npm run lint            # tsc --noEmit
npm run test            # vitest run  (attendre 250 tests)
npm run build           # tsc + vite

# capture sans fenêtre (jamais sans OP1_SMOKE)
OP1_SMOKE=1 OP1_SHOT=/tmp/x.png OP1_SHOT_TAB=ecran OP1_SHOT_HEIGHT=1250 \
  ./node_modules/.bin/electron .

# entrée ligne : mesure le signal, écrit le WAV dans l'atelier (même chemin que le bouton)
OP1_SMOKE=1 OP1_INPUT_TEST=2000 ./node_modules/.bin/electron .

# installeur — une seule fois par lot
./node_modules/.bin/electron-builder --win nsis -c.win.signAndEditExecutable=false
./release/"Atelier OP-1 Setup 1.0.0.exe" /S
```

Crochets de développement (détail dans `docs/DESKTOP.md`) : `OP1_SMOKE`, `OP1_SHOT`,
`OP1_SHOT_TAB`, `OP1_SHOT_HEIGHT`, `OP1_SHOT_CLICK` (joué **juste avant** la photo),
`OP1_SELFTEST`, `OP1_DEVICE_TEST`, `OP1_MIDI_TEST`, `OP1_HUNDEKRAFT_TEST`, `OP1_SCREENS_TEST`,
`OP1_INPUT_TEST` (millisecondes de mesure de l'entrée ligne ; `OP1_INPUT_DEVICE` pour forcer une
entrée), `OP1_INPUT_SCAN` (mesure toutes les entrées), `OP1_SHOT_WAIT` (délai avant la photo),
`OP1_SHOT_TEXT` (sélecteur du texte lu dans la page), `OP1_WORKSHOP_DIR`.

Commits : message utile + pied obligatoire

```
Generated by Mistral Vibe.
Co-Authored-By: Mistral Vibe <vibe@mistral.ai>
```

## 9. Prochaines étapes, dans l'ordre

1. **Brancher le jack** : sortie casque de l'OP-1 → entrée ligne du PC, puis
   `OP1_SMOKE=1 OP1_INPUT_TEST=3000 electron .` (ou le bouton « ouvrir l'entrée »). Attendu : la
   crête passe très au-dessus de `-62 dBFS` et le verdict devient « signal présent ». Sans câble,
   c'est le plancher de bruit qu'on mesure — ne pas le lire comme un échec de capture.
2. **Envoyer le WAV de l'entrée ligne vers l'OP-1** (album, cassette) une fois le disk mode
   disponible : le même encodeur WAV mono 16 bits 44,1 kHz sert des deux côtés.
3. **Sortir du menu TE-BOOT** : il n'offre que des actions qui supposent un câble USB (upload) ou
   détruisent le NAND (format, reset). Le chemin utile est de laisser te-boot charger le firmware
   sans intervention, ce qui demande un NAND dont l'OTP 0xD8 autorise le démarrage direct.
4. **Corriger le `0x50`** dans `src/peripheral/MT29F4G08.cpp` d'op1emu — mais recompiler exige
   **LLVM 23 compilé pour wasm** (`find_package(LLVM 23 REQUIRED)` inconditionnel), hors de portée :
   Emscripten seul ne suffit pas.
5. **Choisir le NAND depuis l'interface** au lieu de `OP1_EMU_DIR`, et proposer la copie des
   572 Mo de binaires dans `%APPDATA%`.
6. Reste du carnet : `.opmod` (`OPMD` v1), import des 443 presets, lecture des bases SQLite,
   écran éditable, SysEx `devupd`.
