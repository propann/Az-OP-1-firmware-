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
  `docs/EMULATION-OP1EMU.md` (voir §7 pour l'état réel).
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
7. **Installation d'un plugin = update SysEx, pas le mode disque.** Le loader lit
   `/yaffs2/plugins` et `/yaffs2/content`, des chemins YAFFS **internes gérés par l'updater** ; le
   volume du mode disque (`F:`) ne les expose pas. Créer `F:\plugins` ne sert à rien. Le chemin
   réel est `devupd` (`plugins/<fichier>.knl`, page *Your plugins* de l'atelier Hundekraft). Le
   transport est **écrit et testé hors matériel** (`src/studio/devupd.ts`,
   `docs/INSTALLATION-SYSEX.md`) ; l'interface ne le branche pas encore, et **rien n'a été envoyé à
   un appareil**. Ne jamais écrire « installé » avant le `COMMIT` à 0.
8. Les binaires lourds (module wasm 45 Mo, NAND 528 Mo) restent **hors dépôt**, dans
   `PROJETS/OP1/emu/` ; le dépôt ne contient que le script et la recette.

## 4. Où lire quoi

| Fichier | Contenu |
|---|---|
| `README.md` | présentation et usage de la boîte à outils |
| `docs/DESKTOP.md` | **l'application de bureau** : parcours Source → Modifications → Contrôle / export, Avancé, workspace, appareil, panneau, MIDI, crochets de capture |
| `docs/ATELIER-SIMPLE-2026-12-30.md` | **le parcours simple de l'atelier** (autre IA, fusionné) : chaque étape, ses limites, la recette navigateur |
| `docs/ATELIER-PARCOURS-REEL-2026-12-31.md` | **import → extraction → remplacement → repack → relecture** (autre IA, fusionné) : ce qui est réellement branché, et les corrections de fond |
| `docs/AUDIT-EMULATION-BF524-2026-12-30.md` | **audit de l'émulation BF524** (autre IA, fusionné) : chargeur LDR, FINAL/INIT/FILL, reset, causes classées P0/P1 |
| `docs/COMPARATIF-EMULATEURS-OP1-2026-12-30.md` | les émulateurs OP-1 existants et leurs forks, comparés |
| `docs/AUDIO-OP1.md` | **le son de l'appareil** : USB vs jack, doc officielle, endpoints Windows, spectre du bourdonnement, guetteur |
| `docs/EMULATION-OP1EMU.md` | ce que l'émulateur fait vraiment, mesures et limites |
| `docs/ETUDE-SONS-OP1.md` | **où sont les sons des kits** : 163 kits de la bibliothèque, 3 459 tranches, positions mesurées (outil `tools/op1drumstudy.py`) |
| `docs/ETUDE-SONS-MACHINE.md` | **les 19 kits réellement sur l'appareil** (mode disque `F:`), pad par pad, mesure du 2026-12-30 |
| `docs/CONVENTION-KITS-BATTERIE.md` | **la convention de stockage des kits** : emplacements NAND, registres SQLite, formats `.raw`/`.aif`, unité des positions (2³¹ ticks / 12 s), récupération par `tools/op1kitdump.py` |
| `docs/INSTALLATION-SYSEX.md` | **installer un plugin par USB MIDI** : la trame `devupd`, notre session (`src/studio/devupd.ts`), les 11 tests, ce qui reste (port MIDI, essai opérateur) |
| `docs/PLUGIN-RYTHMES.md` | **le plugin `rythmes`** : séquenceur 62 styles × 24 variations (une par touche), gestes, preuves, ce qui reste |
| `docs/PARTITIONS-SOURCES.md` | **d'où viennent les partitions** : recherche mesurée (aucun MIDI sur la machine, SDK sans tables), sources retenues, liste de ce qui reste à créer (mètres ternaires, styles manquants, breaks à vérifier) |
| `docs/RYTHMES-CARTES.md` | **le catalogue du plugin** : 62 cartes, une par style, ses 4 squelettes et ses 6 couleurs (engendré) |
| `docs/RYTHMES-GRILLES.md` | les 1 488 barres du plugin et la table des 62 styles, sortie du binaire de test (pas une illustration) |
| `docs/HUNDEKRAFT-ANALYSE.md` | le format réel du firmware Hundekraft (à ne pas confondre avec les extensions) |
| `docs/POINT-FIRMWARE.md` | point complet des fonctions du firmware |
| `docs/CORPUS-FIRMWARES.md` | comparaisons mesurées entre versions |
| `docs/OP1-APPAREIL-RELEVE.md` | relevé de l'appareil de l'opérateur |
| `docs/DEVELOPER_GUIDE.md`, `docs/EMULATION_STATUS.md`, `docs/ROADMAP.md` | développement, critères d'émulation, plan |

Hors dépôt : `C:\Users\azoth\RAPPORT-OP1-*.md` (rapports d'analyse), `%APPDATA%\az-op-1-firmware\`
(workspace, `smoke.json`), et pour l'audio : `C:\Users\azoth\OP1-usb-audio-capture-avant.reg`
(sauvegarde de la clé avant la tentative d'activation) et `OP1-usb-audio.log` (sa réponse).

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
public/op1/panel.svg          panneau réel de l'OP-1 (op1emu, MIT) — voir §8
tools/op1emu/boot.mjs        boot headless de l'émulateur, hors de l'app
tools/verify_knl.py          un plugin kennel contre un lien bfin-elf-ld (à lancer là où la chaîne existe)
tools/op1rhythms.py          la musique du plugin : 62 styles × 24 variations, engendre rythmes_bars.h
src/studio/devupd.ts         l'installation d'un plugin par SysEx (trame, session, acquittements)
src/editor/workspaceFlow.ts  les étapes du parcours simple, leurs conditions et leurs blocages
electron/firmware-import.cjs l'import d'un .op1 dans le corpus, par lien exclusif, avec empreinte
electron/study-files.cjs     la copie d'étude : lecture, remplacement, suppression, relecture
tools/recipes/workspace_ui.py la recette navigateur (Playwright) : parcours web + IPC simulé
```

## 6. Convention des sons (batterie) — à respecter

Un kit de batterie de l'OP-1 ne place pas ses sons deux fois au même endroit. Mesuré le
2026-12-30 sur les **19 kits de l'appareil** (`docs/ETUDE-SONS-MACHINE.md`) : le son le plus grave
tombe au pad 1 sur certains kits, au 2, 4, 8 ou 20 sur d'autres ; 13 kits remplissent les 24 pads.
Le guide officiel TE ne définit aucun ordre : en mode batterie, chaque touche reçoit une tranche
du sample.

La règle du projet est donc : **une ligne du séquenceur = un pad, réglé par kit**, jamais un pad
supposé. La table est engendrée par `tools/op1padconvention.py` à partir des mesures
(`tools/op1drumstudy.py`) et publiée en deux endroits :

| Fichier | Rôle |
|---|---|
| `docs/CONVENTION-SONS-OP1.md` | la table pour l'œil, avec la mesure qui justifie chaque pad |
| `data/convention-pads.json` | la même table, lisible par l'application |
| `data/kits-machine-2026-12-30.json` | la mesure brute des 19 kits de l'appareil (369 tranches) |

Règles d'attribution, dans l'ordre : grosse caisse = grave le plus court (≤ 450 ms) sinon le plus
grave ; tom = grave suivant ; charleston fermé = aigu le plus court ; charleston ouvert = aigu le
plus long ; caisse claire = médium 150-2 500 Hz le plus bruité (80-700 ms) ; clap = le suivant. Une
ligne sans candidat s'écrit `0` et se signale : on ne met jamais un son au hasard.

Dans le plugin, ces six valeurs se saisissent à l'encodeur bleu (Shift + bleu pour changer de
ligne) et sont **sauvegardées avec le son** (format v3, les sauvegardes v1 et v2 restent relues).

## 7. État vérifié (2026-12-30)

**Fonctionne, avec preuves :**

- App de bureau installée : `packaged: true`, workspace, corpus de firmwares, appareil.
- **L'application se construit et démarre, mesuré le 2026-12-30** : `npm run build` (tsc + vite,
  834,6 kB de JS, avertissement de taille non bloquant), `OP1_SMOKE=1 npx electron .` →
  `{"smoke":"ok", electron 33.4.11, preload true, dist true}` **sans fenêtre**. `make test`
  passe sur Windows : **285 tests TypeScript (31 fichiers)** + 11 + 17 + 16 + 12 tests Python.
  La recette navigateur passe aussi : `python tools/recipes/workspace_ui.py --browser
  "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe"` → `PASS WEB` + `PASS IPC
  simulé`, source intacte. Deux corrections Windows ont été nécessaires : `make build` appelle
  `npm run build` (les scripts `node_modules/.bin` ne s'exécutent pas en Git Bash) et la recette
  lance vite par `node` et ne garde `--single-process/--no-zygote` que sous Linux.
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
- **Le firmware 2.45 tourne dans l'émulateur** (2026-12-30, headless, `emu/test-050/`) : le LDR du
  firmware en clair (`boot245.ldr`) booté directement sur un NAND provisionné avec le contenu
  d'usine (`nand245.bin`) et un `otp.bin` à ECC recalculé. UI dessinée (40 frames / 2 s invitées,
  `prov245.png`). Correctif complet : `patches/op1emu-050-tolerant-nand-et-windows.patch`
  (`0x50` NAND toléré, trace 64 événements, split-module Windows, provision YAFFS2 multi-blocs).
  Détail et recette : `docs/EMULATION-OP1EMU.md`.
- **Banc de firmwares à cases à cocher** (2026-12-30 soir) : l'onglet *Écran* liste les firmwares
  de `emu/profiles.json` (Hundekraft NOTRE_FIRMWARE_1, usine 2.45, te-boot) — on coche, on
  démarre, l'émulateur boote ce profil (`OP1_EMU_PROFILE` pour le crochet sans fenêtre).
- **Le 2.46 et Hundekraft démarrent** (2026-12-30 soir) : leurs blocs L1 `CALLBACK|INDIRECT`
  sont **chiffrés XTEA** (46 blocs, 8 octets par tranche de 24, alignés par bloc) — cause du
  double fault. Déchiffrés avec `tools/ldr_decrypt.py` (clé = ligne `!0xd0` de l'OTP Tolsi,
  ordre u32 affiché ; validée 31/40 fenêtres exactes contre le 2.45 clair). Splash dessiné,
  plus de double fault ; NAND Hundekraft provisionné depuis son `content/` (0,5 s).
- **Le firmware 2.45 tourne dans l'application** (2026-12-30) : l'onglet *Écran* boote le firmware
  avec `OP1_EMU_DIR=…/emu/test-050 OP1_EMU_LDR=boot245.ldr` — mesuré sans fenêtre, **132 images**,
  écran final 5 540 px structurés (`app-fw245.png`). L'émulateur tourne désormais dans un
  **processus Node fils** (JSON sur stdio) : le V8 d'Electron 33 crashe en natif sur le module
  recompilé (tas ~1,1 Go ; le même boot tient en 539 Mo sous Node 26), et le fils isole l'atelier
  d'un crash. `node` requis sur le `PATH` (ou `OP1_EMU_NODE`). Régression vérifiée : le mode
  officiel te-boot fonctionne inchangé.
- `tsc` 0 erreur, **258 tests** verts sur 27 fichiers. Le panneau entrée ligne nomme le bruit
  (Goertzel, fenêtre 8192, continu retiré) et offre un coupe-bande 50/100/150 Hz, décoché par
  défaut. Mesure jack vide : `50 Hz, -64,5 dBFS, secteur 78 %` → « fond de bruit », pas une panne.
  **Stéréo gardée** : les blocs capturés restent entrelacés et `encodeWav(chunks, rate, channels)`
  écrit un WAV 2 canaux (alignement 4) quand la source en donne deux ; l'analyse de bruit, elle,
  moyenne les canaux pour ne pas doubler la fréquence lue. **Écoute** : `pickOutput()` route le son
  vers la sortie par défaut, ou vers une autre sortie si la machine est la sortie par défaut, et
  refuse si elle est la seule — jamais de larsen, jamais toucher au micro par défaut.
- **Plugin `rythmes`** (`plugins/rythmes/`) : séquenceur de rythmes *feature* pour le firmware
  Hundekraft, **62 styles × 24 variations = 1 488 barres**, une variation par touche du clavier
  (24 touches, en mode batterie seulement), swing, tenue, fills. Trois vagues : la veille 2026
  (HOUSE, TECHNO, HARDTECH, MELODIC, AFROHOUS, AMAPIANO, AFROBEAT, DRILL, TRAP, PHONK, JERSEY,
  BAILE, DEMBOW, DANCEHAL, DNB, JUNGLE, UKGAR, BREAK, BOOMBAP, DISCO) puis les maisons et clubs
  (CHIHOUSE, DEEP, TECHH, MINIMAL, ACID, DETROIT, PHILLY, BALTIMOR, GHETTO, FOOTWORK, UKFUNK,
  MOOMBAH, GUARACHA, AFRODRILL, NYDRILL, HYPERPOP, LOFI, TRIPHOP, BIGBEAT, ELECTRO) puis les
  breaks documentés (AMEN, FUNKYDR) et les musiques du monde et la nuit européenne (GO-GO,
  FUNK44, SOUL, CUMBIA, SALSA, MERENGUE, SAMBA, BOSSA, SOCA, KUDURO, ZOUK, COUPE, HARDTEKK,
  SCHRANZ, TRANCE, RIDDIM, TRAPEDM, LATINTRAP, AFROSWING, IDM). Dans un style, les 24 barres = 4 squelettes
  × 6 couches (sec, charleston, doubles, ouvert, clap, tom et fill) : même genre, autre couleur.
  Gestes (quatre encodeurs) : **bleu** = pad de la ligne courante, Shift+bleu = ligne (6 lignes de
  frappe), appui = marche/arrêt ; **vert** = le potentiomètre des styles (un cran = un style),
  Shift+vert ou appui = disposition STOCK, **Shift+appui bleu = +5 styles**, **Shift+appui blanc =
  -5** (crans rapides, `rg_style_step`) ;
  **blanc** = swing, Shift+blanc = tenue (gate), appui = 50 % / 70 % ; **rouge** = fills 0-3,
  Shift+rouge ou appui = disposition PACKED ; l'écran écrit la ligne réglée et son pad
  (`KICK PAD 11`) et le potentiomètre (piste de 62 crans, aiguille rouge). **Le clavier est pris par `down()`/`up()` du player (index 0..23) ; le crochet
  `key()` ne prend rien** — il voit les codes du KeyHandler avant le player, consommer là empêche
  le changement de barre (piège noté dans le code).
  Preuves : `./build.sh test` → **29 886 contrôles, 0 échec** ; `./build.sh check` → syntaxe
  conforme aux en-têtes du SDK 3.3.3 (`gcc -m32`, 0 avertissement) ; `make test-plugin` →
  `tools/op1rhythms.py --check` + 16 tests Python (aucune dérive entre la description des styles
  et `rythmes_bars.h`). **Le `.knl` existe** : construit sur DELTA avec la chaîne `bfin-elf`
  13.3.0 + binutils 2.42 (`/opt/bfin-elf`), **47 336 octets**, SHA-256 `980f7299…6b254237`,
  `.text 5 452 / .rodata 36 888 / .data 72 / .bss 624`, image 42 412 octets, 265 relocations,
  10 imports, en-tête `KNPL` v1 **après le SVG** (offset 1 400), CRC32 `0xC009E6BA`. Vérifié deux
  fois : identique octet pour octet à un lien `bfin-elf-ld` aux bases `0x0299F000` et `0x02A40000`,
  et relu par `validateKnl` de l'atelier (`ok`, 0 erreur). Le `.knl` se reconstruit depuis les
  sources (même dossier → même SHA-256). Fichier hors dépôt :
  `PROJETS/OP1/build/rythmes.knl`. **Rien n'a tourné sur l'appareil.**
  Détail : `docs/PLUGIN-RYTHMES.md`, barres : `docs/RYTHMES-GRILLES.md`.
- **Étude des placements de pads** (`tools/op1drumstudy.py`, 7 tests) : 163 kits de batterie lus,
  **3 459 tranches distinctes**, médiane 24 sons par kit, 122 kits remplissent les 24 pads. Aucune
  place n'est universelle (le son le plus grave est au pad 1 dans 35 kits sur 161, au pad 2 dans 15 ;
  le plus aigu au pad 9 dans 18). Le rapport `docs/ETUDE-SONS-OP1.md` est engendré par l'outil.
  Le JSON complet des mesures reste hors dépôt : `PROJETS/OP1/etude-kits.json`. **Les kits de
  l'appareil** (19 fichiers, mode disque `F:`, 369 tranches) sont mesurés dans
  `docs/ETUDE-SONS-MACHINE.md` : aucune place universelle là non plus (le plus grave au pad 2 dans
  3 kits sur 18, au pad 1 dans 2). Le guide TE ne définit aucun ordre : en mode batterie chaque
  touche reçoit une tranche, et l'ordre est celui du fichier du kit.
- Scan de toutes les entrées (`OP1_INPUT_SCAN`) : l'entrée ligne est la plus silencieuse
  (`-62 dBFS`), les micros casque/caméra sont à `-20/-25 dBFS` (ils captent la pièce — à éviter
  pour une ligne).
- **Audio USB** : officiel, OS **#243** = « usb audio device in & out », « live audio streaming to
  usb host » (communiqué TE du 2021-07-14). Le core du firmware de la machine
  (`hundekraft-3.3.3`, SHA-256 `06fdfae1…`) contient `USB AUDIO`, `usbout`, `TRACKS FROM`,
  `PRE/POST FADER`, `MASTER ONLY`, `MASTER+TRACKS`, `_usb_tracks_live`, `gain.usb` : la sortie USB
  existe et se règle sur l'appareil. Le core TE 2.46 n'a aucune de ces chaînes.
- **Mesuré à 11 h 52** : composite `VID_2367&PID_0004`, une seule interface `MI_00` (MEDIA), un
  seul endpoint « Haut-parleurs (OP-1) », `enumerateDevices` → 0 entrée. Le `Synthétiseur (OP-1)`
  du registre (`{0d48ce87-…}`, `DeviceState 0x10000001`) n'avait alors aucun appareil derrière.
- **Mesuré à 14 h** : après activation côté Windows, l'entrée `Synthétiseur (OP-1) (2367:0004)`
  existe et se capture — la conclusion « pas de sortie USB » du matin était donc prématurée.
- `pickInput` choisit d'office une entrée nommée d'après la machine **avant** l'entrée ligne :
  dès que l'USB audio fonctionnera, ce sera le son numérique, sans bourdonnement.
- **L'entrée USB de la machine existe** (mesuré 2026-12-30 14 h) : `Synthétiseur (OP-1) (2367:0004)`
  apparaît dans `enumerateDevices`, s'ouvre, se capture à 44,1 kHz et s'écrit en WAV. Elle est
  **muette** (−76 dBFS, silence numérique) tant que le réglage `TRACKS FROM` / `gain.usb` de
  l'écran `USB AUDIO` de l'appareil n'envoie rien. Le micro reste intact : 7 entrées coexistent.
- Apparence : une seule barre pour les onglets et l'état, badge de l'onglet *Écran* corrigé (il
  niait l'exécution), récit du panneau passé de « le jack est le seul chemin » à « USB d'abord ».
  Bug trouvé à l'image : `MACHINE_HINTS` contenait un backspace (0x08) au lieu de ``, donc la
  machine n'était jamais reconnue — extrait en `isMachineInput`, testé.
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

- ~~Les touches n'atteignent pas le firmware~~ **Corrigé le 2026-12-30 nuit** (voir
  `docs/EMULATION-OP1EMU.md`) : les trois défauts MCP23017 de l'audit (BANK=1, ODR,
  INTCAP) cassaient la cascade d'interruption, et nos harnais passaient l'horloge invité
  comme délai à `op1_key` (le délai est **relatif**) — les taps atterrissaient après la
  fin du run. Corrigé : l'ISR lit la touche (`0x23 : bf` = T1), l'écran change au tap
  synth (dans l'app aussi, preuve smoke), et la note jouée sort dans le SPORT (do
  130,8 Hz, harmoniques mesurés ; `note.wav`). Le MIDI suit la même voie `op1_key`.
- L'identification fine des écrans du firmware (quel mode, quel menu) reste à faire : le
  décodeur de police ne reconnaît pas tous les glyphes. ~~L'audio émulé n'est pas prouvé~~
  **prouvé le 2026-12-30** : le SPORT coule dès l'écran synth, la note c4 y est mesurée,
  et l'atelier la joue (l'audio n'est **pas temps réel** : régime établi à 1,38×, la note
  sort par tronçons à la bonne hauteur).
- **Aucune écriture sur l'appareil** : pas de flash, pas de dépôt de plugin sans ordre explicite.
- Le firmware **hybride 2.46** (`analysis/OP1_vdk_246_hybridL1.ldr`) crashe dans l'émulateur
  (`Data alignment fault` sur les tranches incertaines) — réservé à l'analyse, ne pas booter avec.

## 8. Ce qui vient d'ailleurs (licences)

- `public/op1/panel.svg` + `layout.json` : projet **op1emu**, licence MIT, copie dans
  `public/op1/LICENSE-op1emu.txt`. C'est la source des positions réelles des contrôles.
- Module `op1emu-web.*.mjs/.wasm` : même projet, **non versionné** ici.
- Dump NAND et OTP : dépôt `Tolsi/op1dumps`, **jamais versionnés**, présents dans
  `PROJETS/OP1/repos/Tolsi_op1dumps` et reconstitués dans `PROJETS/OP1/emu/`.

## 9. Vérifier et livrer

```bash
make test               # tout le dépôt : web, outils Python, ressources, plugins
make build

npm run lint            # tsc --noEmit
npm run test            # vitest run  (attendre 258 tests)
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
`OP1_SHOT_TEXT` (sélecteur du texte lu dans la page), `OP1_WORKSHOP_DIR`,
`OP1_EMU_TEST` (démarre l'émulateur et rapporte images + PNG), `OP1_EMU_FRAMES` (cible en images,
défaut 3), `OP1_EMU_WAIT_MS` (attente max, défaut 45 000), `OP1_EMU_SHOT` (PNG de la dernière
image), `OP1_EMU_KEEP` (laisse l'émulateur tourner), `OP1_EMU_DIR` (dossier des binaires),
`OP1_EMU_LDR` (loader à booter, défaut `boot.ldr` — `boot245.ldr` pour le firmware),
`OP1_EMU_NODE` (binaire node du processus fils), `OP1_EMU_DIAG` (journal tas du fils),
`OP1_EMU_PROFILE` (profil du banc `profiles.json` à démarrer dans le crochet).

Commits : message utile + pied obligatoire

```
Generated by Mistral Vibe.
Co-Authored-By: Mistral Vibe <vibe@mistral.ai>
```

## 10. Prochaines étapes, dans l'ordre

1. **Brancher le jack** : sortie casque de l'OP-1 → entrée ligne du PC, puis
   `OP1_SMOKE=1 OP1_INPUT_TEST=3000 electron .` (ou le bouton « ouvrir l'entrée »). Attendu : la
   crête passe très au-dessus de `-62 dBFS` et le verdict devient « signal présent ». Sans câble,
   c'est le plancher de bruit qu'on mesure — ne pas le lire comme un échec de capture.
2. **Envoyer le WAV de l'entrée ligne vers l'OP-1** (album, cassette) une fois le disk mode
   disponible : le même encodeur WAV mono 16 bits 44,1 kHz sert des deux côtés.
3. **Corriger la chaîne INT du clavier dans op1emu** : le firmware ne lit que `0x20`/`0x27` en
   boucle et attend les interruptions des expanders clavier (`0x21`-`0x26`) ; le câblage
   INTA → Port G0 dans `src/cpu/cpu.cpp` est un FIXME deviné et ne délivre pas (mesuré : aucune
   lecture INTCAP/INTF après un tap). Instrumenter `SetPinInput` → INTF → `ForwardConnections` →
   Port G pour trouver le maillon mort, corriger, reconstruire le module wasm — puis la preuve
   touche→écran de l'app suivra (le crochet `OP1_EMU_TAP` est prêt).
4. **Identifier les écrans** du firmware (splash, mode par défaut) en complétant
   le décodeur de police — les PNG de preuve sont dans `emu/test-050/`.
5. **Copier les binaires dans `%APPDATA%`** pour l'app packagée (les profils du banc exigent
   aujourd'hui `OP1_EMU_DIR` ; le choix du firmware est déjà dans l'interface).
6. Reste du carnet : `.opmod` (`OPMD` v1), import des 443 presets, lecture des bases SQLite,
   écran éditable, SysEx `devupd`.
