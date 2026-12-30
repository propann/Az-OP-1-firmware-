# Atelier OP-1 — application de bureau

Le labo web existe aussi en **application de bureau** (Electron) : elle rassemble sous une seule
fenêtre la découverte de firmware, l'inspection d'archives, l'import de plugins `.knl`, la
préparation et le repack — sans réseau autre que les hôtes autorisés, et **sans jamais flasher
l'appareil**.

- Onglet **Atelier local** : ce que fait la machine avec vos fichiers (firmware, plugins, archives).
- Onglet **Studio plugins** : catalogue, création, écran, vérification, préparation.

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

Ce qui n'existe pas encore **dans l'application**, c'est le **démarrage du firmware applicatif** :
l'onglet charge le module officiel avec te-boot, qui s'arrête sur son menu (envoi par câble USB ou
actions destructrices). **Headless, le firmware 2.45 démarre désormais** (2026-12-30) : LDR en
clair + NAND provisionné + OTP à ECC recalculé, module patché — preuves et recette dans
`docs/EMULATION-OP1EMU.md`. Brancher ce module patché dans l'onglet est la prochaine étape
(`AGENTS.md` §9.3) ; le chemin par l'OTP décrit dans `docs/BOOT.md` n'est plus le seul.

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

Les messages ne font pas encore **sonner** l'émulateur : le son de la machine ne s'obtient pas par
l'USB (voir la section suivante), il faut le jack. En revanche, ils **pilotent bien le cœur Blackfin
émulé** : mesuré, `t1` (bank 3, pin 6) fait passer l'écran émulé de `TE-BOOT v2.28` à
`=== Firmware Upload ===`. Le clavier du panneau, les notes MIDI et les impulsions d'encodeur
arrivent tous par `op1_key(bank, pin, pressed, instantMs)` — le 4ᵉ argument est un **instant de temps
invité en millisecondes**, pas un délai : passer `0` programme l'appui avant le menu, et rien ne
semble se produire.

## Le son de la machine : l'entrée ligne

Mesuré sur l'appareil branché : l'OP-1 n'expose à l'ordinateur **qu'une sortie**
(« Haut-parleurs (OP-1) », une seule interface `MI_00` en classe MEDIA ; `enumerateDevices()` ne
renvoie que des `audiooutput`). Il reçoit du son du PC, il n'en envoie pas par l'USB. Le son de la
machine sort donc par son **jack**, à brancher sur l'entrée ligne du PC.

Le panneau « Le son de la machine, par le jack » (onglet *Écran*) fait le reste :

| Commande | Effet |
|---|---|
| choix de l'entrée | la liste réelle du système ; l'entrée ligne est proposée d'office |
| ouvrir l'entrée | capture à 44 100 Hz mono, sans réduction de bruit ni gain automatique |
| écouter | renvoie le signal vers les haut-parleurs (muet par défaut) |
| enregistrer | écrit un WAV dans `recordings/` de l'espace de travail, avec son SHA-256 |

Ce que le panneau ne fait pas : fabriquer du son. Le moteur de synthèse de l'application reste muet
par défaut (`src/audio/engine.ts`) — il n'y a qu'un seul son, celui de l'appareil.

### Nommer le bruit

Sous le niveau, le panneau nomme ce qu'il entend : raie dominante, part du secteur (50/100/150 Hz)
et ce que ça implique. Mesure de Goertzel sur une fenêtre de 8192 échantillons (~186 ms), continu
retiré — sans ça, le 50 Hz tombait dans le même bin que l'offset et la mesure désignait 40 Hz.

| Ce qui s'affiche | Ce que ça veut dire |
|---|---|
| `fond de bruit — ronflement du secteur capté par l'entrée (rien ne joue)` | jack vide : le −64 dBFS entendu est la prise qui capte le secteur, pas une panne |
| `ronflement du secteur — boucle de masse probable (USB + jack)` | signal utile **et** secteur dominant : l'alimentation USB et le câble audio forment une boucle |
| `bruit concentré autour de N Hz` | pas de secteur, mais une raie : écran, alimentation à découpage, ventilateur |
| `bruit continu, sans raie dominante` | souffle large bande (gain d'entrée trop haut, préampli micro) |

Deux garde-fous de plus, nés d'un « je n'entends toujours rien » :

- **test de sortie** : 440 Hz puis 880 Hz, 300 ms chacun, en fondu, sur le haut-parleur par défaut.
  S'il s'entend, la chaîne de sortie du PC est bonne et ce qui manque est le signal de l'appareil ;
  s'il ne s'entend pas, c'est le périphérique de sortie Windows, pas l'atelier.
- **entrée muette** : une entrée ouverte qui reste sous −48 dBFS pendant une seconde et demie
  affiche « cette entrée ne reçoit rien d'exploitable — la machine n'envoie pas de son ici », au
  lieu de laisser croire à un réglage de volume. Le seuil est en temps réel, pas en nombre de
  mesures : une fenêtre masquée étrangle ses minuteurs (mesuré).

Une case **couper le ronflement du secteur** insère trois coupe-bandes (50 / 100 / 150 Hz, Q = 12)
sur le signal écouté et enregistré. Elle est décochée par défaut : le signal brut est la vérité,
le filtre est un dépannage, pas un maquillage. Un coupe-bande étroit retire le ronflement sans
manger les basses de l'appareil (le 40 Hz du kick reste).

Relevé jack vide, 2026-12-30 : `bruit dominant 50 Hz (-64,5 dBFS) · secteur 78 %`.

### L'USB, jusqu'où il peut aller

### Ce que dit la documentation officielle

Notes de version officielles, `teenage.engineering/downloads/op-1/original`, recopiées le 2026-12-30 :

| OS | Date | Ce que ça dit de l'audio |
|---|---|---|
| **#246** | 2022.12.13 | « fixed line in/mic/radio recording noise » — dernière version |
| **#245** | 2022.09.09 | affichages de dernière révision, réduction du clic de boucle |
| **#243** | 2021.07.14 | « **added usb audio device in & out, allowing direct digital recording to and from your favorite pod application or daw** » |

Le communiqué de presse du 14 juillet 2021 ajoute : « OP-1 is now capable of streaming stereo audio
over usb… sampling and recording directly from usb audio and **live audio streaming to usb host**…
a handy usb sound card, for easy recording straight to a computer », PC, Mac, iOS et Android.

Autrement dit : **depuis #243, l'OP-1 peut être la carte son** — son propre son part vers
l'ordinateur par l'USB, sans câble analogique, donc sans boucle de masse.

### Comparaison qui tranche : l'écran USB AUDIO est propre à Hundekraft

| Chaîne cherchée dans `OP1_vdk.ldr` | TE 2.46 (`f79d299f…`) | Hundekraft 3.3.3 (`06fdfae1…`) |
|---|---|---|
| `usbout` | 0 | **4** |
| `USB AUDIO` | 0 | **1** |
| `TRACKS FROM` | 0 | **1** |
| `MASTER+TRACKS` | 0 | **1** |
| `gain.usb` | 0 | **1** |
| `usbtracks` (réglage 0..2) | 0 | **4** |
| `micusbgain` | 1 | 1 |

Autrement dit : le routage USB de sortie (`TRACKS FROM`, `PRE/POST FADER`, `MASTER ONLY`,
`MASTER+TRACKS`, réglage persistant `usbtracks` de 0 à 2) est **ajouté par Hundekraft** ; le
firmware officiel 2.46 n'en a aucune trace. C'est donc sur cet écran de la machine que se décide
ce qui part vers l'ordinateur — et c'est la première chose à vérifier quand Windows ne voit
aucune entrée.

### Guetteur d'entrée

Pour savoir **si et quand** l'appareil expose son entrée, sans relancer l'application à l'aveugle :

```bash
OP1_SMOKE=1 OP1_INPUT_WATCH=90 ./node_modules/.bin/electron .
```

Le guetteur ouvre une entrée pour débloquer les libellés, puis relit `enumerateDevices()` chaque
seconde pendant la durée demandée et consigne **chaque changement** de liste avec son horodatage.
Si une entrée au nom de la machine apparaît pendant qu'on change un réglage, elle est datée.

### Ce que le firmware de la machine contient vraiment

Le core du firmware installé (`hundekraft-3.3.3.op1`, `OP1_vdk.ldr`, 2,70 Mo, SHA-256 `06fdfae1…`)
porte l'implémentation et les réglages :

| Chaîne trouvée dans le core | Ce qu'elle implique |
|---|---|
| `USB AUDIO`, `usbout`, `usbout.svg` | un écran de réglage de la sortie USB |
| `TRACKS FROM`, `PRE FADER`, `POST FADER`, `MASTER ONLY`, `MASTER+TRACKS` | le choix de ce qui part en USB |
| `_usb_tracks_live`, `_usbout_save`, `gain.usb` | envoi temps réel et gain USB |
| `INSERT OR REPLACE INTO op1rsettings VALUES ('usbtracks',0..2)` | le réglage est persistant (0, 1 ou 2 pistes) |

Le core TE 2.46 (`f79d299f…`, 2,17 Mo) ne contient **aucune** de ces chaînes : l'audio USB n'y est
pas exposé de la même façon. La machine a donc bien de quoi sortir son son par l'USB.

Reste le point bloquant, mesuré : Windows ne voit **aucun** appareil `VID_2367` (27 périphériques USB
présents, zéro OP-1), et `enumerateDevices()` ne renvoie aucune entrée. Tant que le lien USB n'est pas
établi, aucune entrée ne peut être ouverte — c'est le câble, le port ou le mode de l'appareil.

Dès qu'un périphérique d'entrée nommé d'après la machine apparaît, il est **choisi d'office** par le
panneau (avant l'entrée ligne) : c'est du numérique, sans le bourdonnement du jack.

### Mesure quand l'USB est enfin branché (2026-12-30, 11 h 52)

Trois couches, trois réponses identiques :

| Couche | Ce qu'elle dit |
|---|---|
| PnP (Windows) | composite `USB\VID_2367&PID_0004` avec **une seule** interface : `MI_00`, classe MEDIA, « OP-1 » |
| Endpoints audio PnP | **« Haut-parleurs (OP-1) »** seulement — aucune entrée, aucun « Synthétiseur (OP-1) » vivant |
| Chromium (`enumerateDevices`) | 2 `audiooutput` (Haut-parleurs + Communications), **0 `audioinput`** |

Détail qui mérite d'être noté : le registre Windows garde une entrée de capture **« Synthétiseur
(OP-1) »** (`MMDevices\Audio\Capture\{0d48ce87-…}`, `DeviceState = 0x10000001`) **sans appareil
derrière** — une trace d'une entrée que Windows a connue un jour, pas un endpoint utilisable. C'est
exactement le genre de chose qu'une liste de « périphériques désactivés » ferait croire à tort : il
n'y a rien à activer, et la pastille Chromium a raison.

Les descripteurs USB sont **fixes par compilation** : si ce firmware déclarait une entrée
isochrone, Windows créerait l'endpoint à chaque branchement. Il ne le crée pas — donc, en l'état,
cet appareil envoie du son **vers** lui-même et pas vers l'ordinateur.

### La bonne piste, confirmée par les forums : l'entrée est désactivée dans Windows

Deux recherches indépendantes sur « OP-1 usb audio » sous Windows donnent la même réponse : l'entrée
de la machine apparaît dans l'onglet **Enregistrement** sous le nom **« Synthétiseur (OP-1) »**, et
elle est **souvent désactivée par défaut** ; il faut la réactiver (clic droit → Activer). C'est
exactement le nom de l'entrée qu'on trouve dans le registre. Marche à suivre, sans admin :

Son → onglet **Enregistrement** → clic droit dans la liste → **Afficher les périphériques
désactivés** → **Synthétiseur (OP-1)** → **Activer**.

L'atelier suit le branchement tout seul : il écoute `devicechange` et rafraîchit sa liste, donc
l'entrée apparaît dans le panneau dès qu'elle s'active, sans relancer l'application. Et quand aucune
entrée au nom de la machine n'existe, le panneau affiche cette marche à suivre au lieu de laisser
croire à un câble débranché.

Reste une porte, et elle est côté machine : l'écran **`USB AUDIO`** du firmware (voir plus haut).
Si ce réglage existe et qu'il coupe l'envoi, le rebrancher après l'avoir activé fera réénumérer
l'appareil — et l'entrée apparaîtra. À vérifier sur l'appareil ; en attendant, le jack est le seul
chemin, avec son bourdonnement mesuré.

Le crochet qui scanne **toutes** les entrées, une par une, dit laquelle est la moins bruitée :

```bash
OP1_SMOKE=1 OP1_INPUT_SCAN=1200 ./node_modules/.bin/electron .
```

Relevé du 2026-12-30, rien de branché sur l'OP-1 :

| Entrée | Crête | Dominante | Secteur |
|---|---|---|---|
| Entrée ligne (High Definition Audio) | −62,0 dBFS | 50 Hz | 24 % |
| Microphone (Razer Barracuda X) | −60,2 dBFS | 300 Hz | 0 % |
| Microphone (EMEET PIXY 2K) | −20,0 dBFS | 300 Hz | 0 % |
| EMEET Virtual Audio | −90,5 dBFS | 1500 Hz | 0 % |

Les micros à −20/−25 dBFS captent la pièce : ce sont des entrées à fort gain, à éviter pour une
ligne. L'entrée ligne est la plus silencieuse en valeur absolue.

### Le bourdonnement mesuré sur l'entrée ligne (2026-12-30, 10 h 41)

Jack branché côté machine, **USB non branché** (aucun `VID_2367` dans le gestionnaire de
périphériques), capture de 4,83 s sur `Entrée ligne` :

| Mesure | Valeur |
|---|---|
| crête / RMS | −21,2 / −34,2 dBFS |
| profil sur 20 tranches | −29 à −40 dBFS, sans trou : continu |
| énergie 0–100 Hz | 0,4 % |
| énergie 100–300 Hz | 0,1 % |
| énergie 300–1 000 Hz | **70,5 %** |
| énergie 1–4 kHz | 26,6 % |
| énergie 10–22 kHz | 0,2 % |
| secteur (50/100/150 Hz) | **0 %** |
| platitude spectrale | 0,011 (loin d'un bruit blanc) |
| raies | ≈ 493, 555, 740, 1 477, 1 660, 2 215 Hz — série harmonique de **f ≈ 61,7 Hz**, fondamentale absente |

Trois choses que ça dit, et une que ça ne dit pas :

- ce **n'est pas** un ronflement du secteur : 0 % à 50 Hz, et la case « couper le ronflement » n'y
  changera rien. Elle est faite pour une boucle de masse, pas pour ça ;
- ce **n'est pas** de la musique : le niveau est plat sur 4,8 s et les raies sont fixes ;
- c'est un bourdonnement harmonique de milieu de bande, du type bruit d'écran / d'alimentation de
  la machine qui arrive par le câble ;
- **ce qui n'est pas établi** : son origine exacte. Trois expériences le diront, chacune suivie de
  `OP1_INPUT_TEST=5000` :

1. débrancher le jack côté machine → si le niveau retombe vers −62 dBFS, il vient de la machine ou
   du câble ; s'il reste, il vient du PC ;
2. monter puis baisser le volume de la machine → s'il suit le volume, il traverse l'étage de sortie ;
   sinon c'est du couplage de masse dans le câble ;
3. refaire la mesure avec un autre câble, puis machine sur batterie (USB débranché) → isole le câble
   et l'alimentation.

La case « couper le ronflement » (coupe-bandes 50/100/150 Hz) n'a d'effet que sur un vrai ronflement
secteur : sa logique est testée, son effet audio n'est pas mesuré ici (il n'y avait rien à couper).

Relevé du 2026-12-30, **jack non branché** : `peak 0.00076`, `-62.4 dBFS`, verdict « signal très
faible — vérifier le câble et le volume de la machine ». Autrement dit : le plancher de bruit de
l'entrée. C'est exactement ce qu'on doit lire quand le câble manque ; ce n'est pas une panne de
capture. WAV vérifié par le module `wave` de Python et par l'empreinte rendue par l'IPC
(`2c094def…`), 61 440 trames, 122 924 octets.

Sans fenêtre, la même mesure passe par le crochet :

```bash
OP1_SMOKE=1 OP1_INPUT_TEST=3000 ./node_modules/.bin/electron .
```

Le crochet enregistre puis écrit le WAV **par le pont preload et `ipcMain`**, comme le bouton : il
prouve le chemin complet, pas seulement la capture.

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
