# Atelier OP-1 — application de bureau

Le labo web existe aussi en **application de bureau** (Electron) : elle rassemble sous une seule
fenêtre la découverte de firmware, l'inspection d'archives, l'import de plugins `.knl`, la
préparation et le repack — sans réseau autre que les hôtes autorisés, et **sans jamais flasher
l'appareil**.

- Parcours **Source → Modifications → Contrôle / export** : les outils existants sont regroupés par tâche.
- **Avancé** : appareil, écran, plugins installés, catalogue détaillé et outils de diagnostic.
- [Guide du parcours simplifié et limites de qualification](ATELIER-SIMPLE-2026-12-30.md).

## Ce dont elle a besoin

| Élément | Détail |
|---|---|
| Node.js | ≥ 20 (pour lancer depuis les sources) |
| Python | 3.9+ dans le `PATH` — l'app appelle la boîte à outils `tools/op1lab.py` |
| Système | Windows 10/11, ou Linux (AppImage) |

Aucune dépendance Python externe n'est requise pour l'inspection d'archives et le repack.

## Lancer depuis les sources

```bash
npm install
npm run desktop        # build du front puis Electron
npm run desktop:dev    # idem, sortie de debug conservée
```

## Espace de travail

Tout ce que l'app écrit reste dans un dossier dédié, jamais dans le dépôt :

| Système | Chemin |
|---|---|
| Windows | `%APPDATA%\az-op-1-firmware\workspace` |
| Linux | `~/.config/az-op-1-firmware/workspace` |

```
workspace/
├── firmware/   archives .op1 téléchargées ou importées
├── plugins/    .knl importés, prêts à être installés
└── study/      extractions, comparaisons, brouillons
```

Le chemin est calculé par Electron (`app.getPath('userData')`) : les chemins envoyés au processus
principal sont toujours **relatifs** à ce dossier, et refusés s'ils en sortent.

## Ce que fait l'atelier

1. **Découvrir** un firmware : l'app lit une page autorisée (`teenage.engineering`, GitHub,
   archive.org) et propose les archives trouvées.
2. **Télécharger** : 40 candidats maximum, 96 Mio par fichier, hôtes en liste blanche uniquement.
3. **Inspecter / extraire / recompresser** avec `op1lab.py` (format `op1-container`, CRC32 vérifié).
4. **Importer un plugin** `.knl` (512 Kio maximum), l'installer dans la copie de travail du
   firmware, comparer deux états.
5. **Éditer l'étude, fichier par fichier** : remplacer un son, une image d'écran ou un `.knl` dans
   `content/`, supprimer ce qui ne doit pas partir — chaque écriture est relue et comparée par SHA-256.
6. **Envoyer les plugins** quand le montage expose l'arbre firmware : plan relu, écriture vérifiée,
   retrait. En disk mode standard, le dossier des plugins n'est pas visible et l'atelier refuse.
7. **Déposer un firmware préparé** à la racine de l'appareil, prêt pour son menu de démarrage.

## Garde-fous

| Risque | Mesure |
|---|---|
| Téléchargement arbitraire | liste blanche d'hôtes, 96 Mio max, 40 candidats max |
| Écriture hors workspace | `assertInsidePath` sur chaque chemin, entrées IPC bornées |
| Exécution arbitraire | `spawn` sans shell, script Python en liste blanche (`op1lab.py`), 180 s max |
| Flash accidentel | aucune commande de flash dans l'app |
| Noms de fichiers piégés | `safeName` supprime `..` et les préfixes `^[._]+` |
| Fenêtre aveugle au runtime | `contextIsolation`, `nodeIntegration: false`, pont `preload` minimal |

## Auto-test (CI locale)

Deux crochets, utiles pour vérifier un binaire fraîchement construit :

```bash
# démarre, écrit smoke.json, quitte
OP1_SMOKE=1 npm run desktop

# + passe un vrai firmware dans le pipeline complet (inspect)
OP1_SMOKE=1 OP1_SELFTEST=/chemin/op1_246.op1 npm run desktop
```

Rapport écrit dans `%APPDATA%\az-op-1-firmware\smoke.json` :

```json
{ "smoke": "ok", "platform": "win32", "electron": "33.4.11", "packaged": true }
```

Avec `OP1_SELFTEST`, le rapport ajoute le résultat de `op1lab inspect` (code de sortie, validité
du CRC32, nombre de membres, format).

## Construire les paquets

```bash
npm run dist:win     # portable + installeur NSIS -> release/
npm run dist:linux   # AppImage -> release/
```

Sur Windows, la signature edite l'exe et échoue sans privilège : le build du dépôt ajoute
`-c.win.signAndEditExecutable=false`. L'installeur s'installe par utilisateur, sans droits admin :

```
%LOCALAPPDATA%\Programs\az-op-1-firmware\
```

Désinstallation : *Paramètres → Applications*, ou `Uninstall Atelier OP-1.exe` dans ce dossier.

## L'appareil, concrètement

Relevé sur un OP-1 réellement branché (voir `docs/OP1-APPAREIL-RELEVE.md`) : le **disk mode**
n'expose que la partition utilisateur.

```
F:├── album/   2 fichiers
├── tape/    4 fichiers
├── drum/   19 fichiers (drum/user/*.aif)
└── synth/  43 fichiers (synth/user/*.aif, synth/snapshot/)
```

Pas de `content/`, pas de `plugins/`, pas de `.ldr`. Or le firmware lit ses plugins dans
`/yaffs2/plugins` puis `/yaffs2/content` (`ext/kennel/synth_sdk/kennel/kn_boot.c`), deux dossiers
internes que ce montage ne montre pas. L'atelier en tire deux comportements distincts :

| Montage reconnu | Indices | Ce qui est possible |
|---|---|---|
| `user` (disk mode réel) | `album/`, `drum/`, `synth/`, `tape/` | état complet de l'appareil, dépôt d'un `.op1`, **pas** d'envoi de plugin |
| `firmware` (arbre complet) | `content/` + `plugins/` et/ou `.ldr` | tout le reste, dont l'envoi vérifié de `.knl` dans `plugins/` |

En disk mode, l'onglet Plugins l'explique et refuse d'écrire : un `.knl` déposé à la racine ne
serait jamais chargé. L'envoi de plugins demande le **USB MIDI (SysEx)** du firmware — hors
périmètre pour l'instant.

## État de la machine

L'onglet **Machine** lit l'appareil et affiche : volume, type de montage, nombre de fichiers,
occupation et espace libre, contenu dossier par dossier, fichiers les plus récents, espace
réellement inscriptible. C'est une lecture seule : rien n'est écrit sans action explicite.

## Charger un firmware

Onglet **Machine** → « Charger un firmware sur l'appareil » : le `.op1` est copié à la racine en
`.part`, relu, comparé par SHA-256, puis renommé. Les étapes restantes (éjection, menu de démarrage
de l'OP-1) sont affichées après le dépôt ; aucune n'est pilotée depuis l'ordinateur.

## Navigation : trois entrées, quatre onglets

L'interface a été resserrée. Il n'y a plus ni grille de cartes, ni pastilles décoratives, ni barre
redondante.

| Niveau | Entrées | Ce qui est derrière |
|---|---|---|
| Application | **Atelier**, **Plugins**, **Outils ▾**, **Console matérielle** | les cinq vues historiques (cockpit, firmware & rack, modifications, studio, pipeline) sont dans le menu *Outils* |
| Atelier | **Appareil**, **Écran**, **Firmware**, **Plugins** | l'édition d'étude vit dans *Firmware*, le journal est une bande repliée en bas |

Rangée d'onglets et état de la machine sur **une seule barre** : onglets à gauche, pastilles et
*actualiser* à droite. Les quatre barres empilées d'avant (en-tête, navigation, pastilles, onglets)
faisaient un fouillis. Le bouton « Console matérielle » a été retiré de la navigation : l'en-tête a
déjà « Laboratoire Matériel », deux boutons pour la même vue, c'est un de trop.

Règle appliquée : une action dominante par écran, et tout ce qui est décoratif ou redondant est
supprimé. Les extractions transitoires (identité du core, écrans) vont dans le dossier temporaire du
système, plus dans l'espace de travail ; les dossiers de comparaison restent dans
`study/.compare-*`, hors des listes, et sont balayés s'ils datent de plus de six heures.

## Compatibilité Hundekraft

L'OP-1 de l'atelier tourne sous un firmware Hundekraft. Leur format n'est **pas** celui que
suggèrent les extensions — vérifié sur leur dépôt :

| Fichier | Ce que c'est réellement |
|---|---|
| `variants/<mask>/content_*.knl` | des **SVG d'écran** 320 × 160, malgré l'extension `.knl` |
| `data/plugins/*.op1p` (op1r) | du XML/SVG, pas un binaire de plugin |
| `catalog.json` | le vrai contrat : `schema: 1`, `base`, `synths`, `effects`, `utilities`, `op1r_plugins`, `core_options` |
| `base/manifest.json` | firmware R246 reconstruit : 2 fichiers patchés (`OP1_vdk.ldr`, `content/op1_factory.db`) + 37 fichiers ajoutés, chacun avec son SHA-256 |

L'onglet **Firmware → Compatibilité Hundekraft** lit ces deux fichiers et n'écrit rien :

- résumé du catalogue (schéma, base, familles) et du manifest (titre, nombre de fichiers) ;
- fichiers du catalogue **absents** de l'espace de travail ;
- **vérification d'un firmware contre le manifest** : chaque chemin listé est comparé par SHA-256
  (extraction temporaire, puis suppression).

Mesuré sur leur atelier : catalogue `kennel30-plugins` (4 synth · 2 fx · 4 util · 46 op1r),
manifest de 39 fichiers. Le 2.46 **stock** donne **0/39 conforme** — c'est normal et c'est la preuve
que la vérification discrimine : le firmware Hundekraft a un core patché et 37 fichiers d'écrans en
plus.

## Onglet Écran : machine et écrans réels

L'onglet **Écran** dessine la machine (quatre encodeurs aux couleurs de l'appareil, 24 touches,
transport) avec un écran aux **dimensions réelles : 320 × 160**.

Ce que l'écran affiche n'est pas une illustration : ce sont les SVG de
`content/display` du firmware choisi (`adsr.svg`, `album.svg`, `bode.svg`… 61 fichiers dans un
2.46), rendus tels quels. C'est le dessin que l'appareil exécute pour cet écran.

### Ce que ce n'est pas — corrigé le 2026-12-30

L'onglet affiche **deux choses distinctes**, et l'interface le dit :

- le **cœur émulé** (`op1emu`, WebAssembly) tourne pour de vrai — Blackfin, PPI, NAND, DMA — et son
  framebuffer est lu dans la mémoire émulée (RGB565 200 × 400, tourné à l'affichage). Mesuré :
  **400 images** produites sur 14,3 s de temps invité, écran `TE-BOOT v2.28` ;
- les **SVG de `content/display`** restent le dessin statique du firmware, utile pour juger un écran
  sans rien exécuter.

Ce qui n'existe pas encore **par défaut**, c'est le **démarrage du firmware applicatif** :
sans réglage, l'onglet charge te-boot (`boot.ldr`) et s'arrête sur son menu. **Le firmware 2.45
démarré dans l'onglet est prouvé le 2026-12-30** : `OP1_EMU_DIR=…/emu/test-050
OP1_EMU_LDR=boot245.ldr` (132 images mesurées sans fenêtre, écran final structuré — voir
`docs/EMULATION-OP1EMU.md`). L'émulateur tourne dans un **processus Node fils** : le V8
d'Electron crashe en natif sur le module recompilé, et le fils isole l'atelier d'un crash.

### L'audio du firmware sort (preuve du 2026-12-30)

Le SPORT du Blackfin est câblé jusqu'aux haut-parleurs du panneau : le worker relit la mémoire
audio dans un anneau de 20 ms et pousse des salves float32 (~100 ms de temps invité) sur le canal
`emulator:audio`, l'atelier les joue dans un AudioContext 44,1 kHz (repris au clic
« démarrer »). Preuve de transport : `tools/test-worker-audio.mjs` mesure **11 salves,
50 700 frames SPORT** en un run. L'état du panneau affiche le compteur « N salve(s) SPORT » et le
rapport smoke remonte `audioSalves` / `audioFrames`. La note jouée sur le synth sort à la bonne
hauteur mais **pas en temps réel** : régime établi mesuré à 1,38× (tier chaud), le son arrive par
tronçons.

## MIDI : l'OP-1 branché pilote l'atelier

L'OP-1 se présente à Windows comme **une interface MIDI**, pas comme un disque : `VID_2367`
(`Teenage Engineering`) `PID_0004`, `MidiEndpoint OP-1`, `MEDIA OP-1`. En disk mode il montre
`album/ drum/ synth/ tape/` ; en mode MIDI il n'y a **aucun volume**, et c'est cet état qui est
exploité ici.

Web MIDI est disponible dans Electron : la sonde `OP1_MIDI_TEST=1` l'a confirmé en écrivant dans
`smoke.json` :

```json
{"supported":true,
 "inputs":[{"id":"input-0","name":"OP-1","state":"connected"}],
 "outputs":[{"id":"output-1","name":"OP-1"}]}
```

Le bandeau sous l'en-tête montre l'état réel : pastille, port choisi, canal, compteur de messages
et dernier message décodé. Sur l'appareil branché, il affiche **« MIDI prêt », port `OP-1`, 328
message(s), dernier : `horloge`** — l'OP-1 émet donc son horloge en continu, même sans jouer.

| Ce que l'appareil envoie | Ce que l'atelier en fait |
|---|---|
| note-on / note-off | joue le **moteur de synthèse de l'app** (Web Audio), vélocité incluse |
| CC 1 à 4 | les quatre **encodeurs** bleu / vert / blanc / orange, valeur 0–127 ramenée sur 0–100 |
| pitch-bend, aftertouch, program change, horloge, transport, SysEx | décodés et affichés (nom, canal, valeur) |

Le décodeur (`src/midi/midiMessages.ts`) ne jette jamais : un message court, inconnu ou un SysEx
tronqué retourne `null` au lieu de casser l'écoute. `useOp1Midi` choisit le port par expression
`/op-?1/i`, garde les gestionnaires dans une `ref` (donc toujours à jour), et n'ouvre le port
qu'après un clic sur **« écouter l'OP-1 »** — pas de demande d'accès MIDI au démarrage.

### La machine dessinée suit l'appareil

L'onglet **Écran** ne dessine plus la machine à main levée : il affiche le **panneau réel de
l'OP-1**, repris du projet [op1emu](https://github.com/op1emu/op1emu) (MIT, copie et licence dans
`public/op1/`). Ce panneau fait 1204 × 434 et son `layout.json` donne la position de chaque
contrôle, ce qui a trois conséquences concrètes :

- la découpe de l'écran est **celle du dessin** (231 × 115,5 pour du 320 × 160, ratio 2:1) ;
- les 24 touches sont nommées comme sur l'appareil, **f3 → e5** — ce qui fixe l'ancre du clavier :
  F3 = note 53, C4 sur la huitième touche, seconde octave à partir de F4 ;
- l'allumage se fait sur la bonne touche, pas sur une case d'une grille approchante.

| Geste sur l'OP-1 | Ce qui s'allume dans l'atelier |
|---|---|
| appuyer sur une touche | cette touche, tenue jusqu'au relâchement |
| tourner un encodeur (CC 1..4) | un arc de course autour de l'encodeur bleu / vert / blanc / orange |
| lancer la lecture | le tempo, déduit des impulsions d'horloge |

Le clavier dessiné est aussi **jouable à la souris** : un clic joue le moteur de synthèse de
l'atelier et, si l'appareil est branché, envoie la note à l'OP-1.

### Le tempo : mesuré, pas deviné

Mesurer l'écart entre deux impulsions ne tient pas : le port USB livre les messages par rafales,
et l'affichage dérivait de 120 à 137 BPM sans que l'appareil change de tempo. La mesure compte
donc **une noire complète**, soit 24 intervalles (25 impulsions) — `src/midi/tempo.ts`. Résultat
sur l'appareil branché, au repos : **120 BPM**, stable. Les fenêtres implausibles (moins de 150 ms
ou plus de 4 s pour une noire) sont jetées au lieu d'être affichées.

### Envoyer aussi

Trois boutons écrivent sur le port de sortie, tous documentés par ce qu'ils valent réellement :

| Bouton | Ce qui part | Ce qui est prouvé |
|---|---|---|
| note test C4 | `90 3C 64` puis `80 3C 00` | l'écriture sur le port est acceptée (« envoyé : note off 60 · canal 1 ») |
| pousser les encodeurs | `B0 01 64` à `B0 04 64` | idem, les quatre CC partent |
| demander l'identité | SysEx universel `F0 7E 7F 06 01 F7` | l'appareil peut ne pas répondre |

Aucune confirmation ne remonte : les libellés disent « envoyé », jamais « joué ».

### Ce que ce n'est pas

Le son de la machine ne s'obtient pas par l'USB (voir la section suivante), il faut le jack —
mais les messages **font bien sonner l'émulateur** désormais : le clavier du panneau, les notes
MIDI et les impulsions d'encodeur arrivent tous par `op1_key(bank, pin, pressed, delayMs)`, la
même voie que la preuve de touche (`t1` fait passer l'écran émulé de `TE-BOOT v2.28` à
`=== Firmware Upload ===` ; sur le firmware 2.45, un tap synth déclenche la note c4, do
130,8 Hz mesuré dans le SPORT — voir `docs/EMULATION-OP1EMU.md`). Le 4ᵉ argument est un
**délai relatif en millisecondes** (« après le prochain regard du CPU »), pas un instant de
temps invité : passer `0` presse la touche à la fois ; lui passer l'horloge invité repoussait
l'appui après la fin du run — c'était notre bug d'harnais, corrigé le 2026-12-30.

## Le son de la machine

Deux chemins, un seul but : entendre l'appareil tel qu'il est.

| Chemin | État mesuré (2026-12-30) |
|---|---|
| **USB** — carte son depuis l'OS #243, entrée `Synthétiseur (OP-1)` | l'entrée existe, s'ouvre à 44,1 kHz et s'écrit en WAV ; **muette** tant que le réglage `TRACKS FROM` de l'écran `USB AUDIO` de l'appareil n'envoie rien (−76 dBFS) |
| **Jack** — sortie casque vers l'entrée ligne du PC | fonctionne (−34 dBFS avec du signal), avec un bourdonnement harmonique de 61,7 Hz et **0 % de secteur** : ce n'est pas une boucle de masse |

Le panneau est dans l'onglet *Écran* : il choisit d'office l'entrée de la machine quand elle existe,
mesure, nomme le bruit, peut écouter et enregistrer en WAV. Il ne fabrique aucun son.

Tout le détail — doc officielle #243/#245/#246, comparaison des cores TE 2.46 et Hundekraft, états
des endpoints Windows, spectre du bourdonnement, guetteur, garde-fous — est dans
**`docs/AUDIO-OP1.md`**.
## Corpus et dissection

L'onglet **Firmware** ne se contente pas de télécharger :

| Fonction | Ce qu'elle donne |
|---|---|
| Corpus local | chaque `.op1` inspecté : taille, membres, CRC32, SHA-256 (cache par date de modification) |
| Comparer A → B | extraction des deux dans `study/.compare-<stamp>`, puis diffé fichier par fichier : ajoutés, retirés, modifiés, identiques (20 premiers chemins affichés) |
| Identité du core | extrait `OP1_vdk.ldr`, calcule son SHA-256 et le nomme s'il est connu : `core 2.45 stock`, `core 2.46 stock`, `core 2.46 patché Hundekraft` |

Résultats déjà mesurés (voir `docs/CORPUS-FIRMWARES.md`) : 2.46 ne change que `OP1_vdk.ldr` par
rapport à 2.45, et l'empreinte du core 2.46 correspond exactement à celle publiée dans le manifest
Hundekraft.

## Liens profonds et captures (dev)

Les onglets s'ouvrent par le fragment d'URL : `#appareil`, `#ecran`, `#firmware`, `#plugins`.
C'est ce qui permet de rejouer une vue précise dans les tests.

En mode `OP1_SMOKE=1`, trois variables supplémentaires :

| Variable | Effet |
|---|---|
| `OP1_SHOT` | capture la fenêtre en PNG à ce chemin et le consigne dans `smoke.json` |
| `OP1_SHOT_TAB` | bascule sur un onglet avant la capture |
| `OP1_SHOT_HEIGHT` | agrandit la fenêtre pour photographier toute une page |
| `OP1_INPUT_TEST` | millisecondes de mesure de l'entrée ligne, puis WAV écrit par le pont IPC |
| `OP1_INPUT_DEVICE` | force l'entrée à ouvrir (identifiant de périphérique) |
| `OP1_INPUT_SCAN` | millisecondes par entrée ; mesure **toutes** les entrées et rend leur bruit |
| `OP1_SHOT_WAIT` | délai après le clic avant la photo (défaut 400 ms) |
| `OP1_SHOT_TEXT` | sélecteur CSS du texte à lire dans la page (défaut `[data-machine-legend]`) |

Ces captures ont déjà servi : elles ont révélé une **page blanche** dans le paquet (assets en
`/assets/...` absolu, que `file://` ne résout pas). `base: './'` corrige, et la vérification se
refait à l'œil, pas au jugé.

**La fenêtre ne s'ouvre plus pendant ces vérifications** : en `OP1_SMOKE=1`, elle naît cachée
(`show: false`, `paintWhenInitiallyHidden`, `skipTaskbar`) et le rendu reste actif
(`backgroundThrottling: false`). Deux conséquences à connaître :

- le clic de capture (`OP1_SHOT_CLICK`) est joué **juste avant la photo**, sinon l'état visé
  (touche allumée, message envoyé) a déjà expiré ;
- une fenêtre cachée ne recompose pas ses mises à jour : l'image montre l'état du premier rendu.
  Le crochet écrit donc aussi `shotText` (le texte réel de la légende de la machine), ce qui
  permet de prouver un changement d'état sans rouvrir de fenêtre.

## Ce qui a été vérifié

| Quoi | Où | Résultat |
|---|---|---|
| Installeur NSIS | Windows 11 | installé dans `%LOCALAPPDATA%\Programs\az-op-1-firmware`, l'exe démarre (`packaged: true`) |
| Exe portable | Windows 11 | 73 Mo, contenu embarqué `dist/`, `electron/`, `tools/` présent |
| Découverte du firmware | page OP-1 officielle | 1 candidat retenu : `op1_246.op1`, hôte autorisé |
| Téléchargement | teenage.engineering | 13 039 128 octets, sha256 identique au fichier de référence |
| Inspection | Windows + Debian 13 | `crc32_valid: true`, 117 membres, `op1-container` |
| Cycle de modification | Windows + Debian 13 | extraire → ajouter un `.knl` → repack → `crc32_valid: true`, 118 membres |
| Aller-retour | Windows | 107 fichiers extraits, repack, ré-extraction : 0 ajouté, 0 perdu, 0 modifié |
| Interface | paquet installé | onglets *Atelier local* et *Studio plugins* présents dans le bundle |
| Reconnaissance d'appareil | volume factice `Z:`/`Y:` (`subst`) | volume retenu sur 3 indices (content/, plugins/, .ldr), 4 volumes scannés, 1 reconnu |
| Envoi de plugins | même volume, app du dépôt | 2 plugins écrits, SHA-256 identiques, second plan « 2 inchangé(s) » |
| Refus de remplacement | même volume | plan « 1 refusé(s) » et envoi qui échoue : l'ancien fichier reste intact (14 664 octets) |
| Remplacement autorisé | même volume | écriture confirmée (14 665 octets), plan suivant « 1 inchangé(s) » |
| Retrait | même volume | plugin supprimé, liste rechargée |
| Dépôt de firmware | même volume | `plus1.op1` (12 134 206 octets) à la racine, SHA-256 `c47ea78a…` identique à la source |
| Chaîne complète | **app installée** | volume trouvé, 1 plugin envoyé, vérifié, plan suivant « inchangé » |
| Entrée ligne | Windows 11, jack non branché | entrée `Entrée ligne (2- High Definition Audio Device)` ouverte à 44 100 Hz, 61 440 trames, WAV 122 924 octets, SHA-256 identique à celui rendu par l'IPC, pic `-62.4 dBFS` (plancher de bruit) |
| Émulateur + MIDI | app du dépôt, fenêtre cachée | 400 images en 14,3 s de temps invité, `t1` ouvre `Firmware Upload` (écran émulé photographié) |

Un repack reconstruit l'archive : le **contenu** est identique (107 fichiers comparés par SHA-256),
mais le fichier n'est pas identique octet pour octet — l'arbre est recompressé en LZMA, d'où un
`.op1` de 12,1 Mo au lieu de 13,0 Mo. Le CRC32 est recalculé et validé par l'inspecteur.

## Limites connues

- **Shell Electron sous Linux** : le moteur Python est prouvé sur Debian 13, mais la fenêtre
  Electron n'a pas encore été lancée sur une machine Linux.
- **AppImage** : `npm run dist:linux` doit tourner **sur Linux**. Depuis Windows, electron-builder
  échoue sur un privilège de lien symbolique (comme pour la signature de l'exe).
- **Repack non validé sur matériel** : l'archive produite passe notre inspecteur, elle n'a pas été
  installée sur un OP-1 réel. Ne pas flasher sans sauvegarde.
- Pas de signature de code : Windows SmartScreen demandera une confirmation au premier lancement.
- L'atelier ne flashe pas et ne pilote pas le menu de démarrage : il dépose le fichier, l'appareil
  reste maître de l'installation.
- Les `.knl` ne sont **pas** injectés dans le conteneur `.op1` : le firmware les charge depuis son
  disque (voir plus haut). Les copier dans `study/<essai>/plugins` ne les installe pas.
- Aucun test sur un OP-1 réel : toute la chaîne appareil a été validée sur un volume factice
  (`subst`), jamais sur un appareil branché.
