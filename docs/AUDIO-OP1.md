# Le son de l'OP-1 — deux chemins, ce qui est mesuré

L'atelier ne fabrique aucun son : il ouvre une entrée de l'ordinateur et la rend fidèlement.
Deux chemins existent, et un seul est numérique.

| Chemin | Ce que c'est | État mesuré (2026-12-30) |
|---|---|---|
| **USB** | depuis l'OS #243 l'OP-1 est une carte son ; son entrée s'appelle `Synthétiseur (OP-1)` | l'entrée **existe**, s'ouvre et s'écrit en WAV ; **muette** tant que l'appareil n'envoie rien |
| **Jack** | sortie casque de la machine vers l'entrée ligne du PC | fonctionne (−34 dBFS avec du signal), avec un bourdonnement harmonique de 61,7 Hz |

Tout ce qui suit vient de mesures, pas de suppositions. Les dates et les chiffres sont ceux des
relevés ; quand une conclusion a été corrigée, l'erreur est écrite aussi.

## Le panneau de l'atelier

L'atelier ne choisit pas à votre place : il prend l'entrée qui porte le nom de la machine si elle
existe (`Synthétiseur (OP-1)`), sinon l'entrée ligne. Une entrée nommée d'après la machine est
toujours préférée, parce que c'est du numérique et qu'il n'y a rien à nettoyer.

Ce que le panneau propose (onglet *Écran*, section « Le son de la machine ») :

| Commande | Effet |
|---|---|
| choix de l'entrée | la liste réelle du système ; l'entrée de la machine est proposée d'office, sinon l'entrée ligne |
| ouvrir l'entrée | capture à 44 100 Hz mono, sans réduction de bruit ni gain automatique |
| écouter | renvoie le signal vers les haut-parleurs (muet par défaut) |
| enregistrer | écrit un WAV dans `recordings/` de l'espace de travail, avec son SHA-256 |

Ce que le panneau ne fait pas : fabriquer du son. Le moteur de synthèse de l'application reste muet
par défaut (`src/audio/engine.ts`) — il n'y a qu'un seul son, celui de l'appareil.

## Nommer le bruit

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

## Le bourdonnement mesuré sur l'entrée ligne (2026-12-30, 10 h 41)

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

## Ce que dit la documentation officielle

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

## Comparaison qui tranche : l'écran USB AUDIO est propre à Hundekraft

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

## Ce que le firmware de la machine contient vraiment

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

## Mesure quand l'USB est enfin branché (2026-12-30, 11 h 52)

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

## La bonne piste, confirmée par les forums : l'entrée est désactivée dans Windows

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

## Stéréo : ce que la machine envoie est gardé

L'USB de la machine sort en **deux canaux**. Le panneau ne mélange plus en mono : la capture garde
les canaux séparés dans un bloc entrelacé, et `encodeWav()` écrit un WAV **2 canaux** (alignement 4,
44100 Hz) quand la source en fournit deux, un WAV mono sinon. Le panneau affiche la vraie nature de
la source (`mono` / `stéréo`), lue sur `MediaStreamTrack.getSettings().channelCount` puis confirmée
par chaque bloc capturé.

Un seul cas force le mono : le **jack**, dont la sortie est mono et qui arrive sur une entrée mono.
L'analyse de bruit, elle, se fait toujours sur un **mélange des canaux** — lire un flux entrelacé
comme une piste unique doublerait la fréquence et décalerait tout le spectre.

Vérifié par le test « garde deux pistes quand la source est stéréo » : bloc
`[0.5, −0.5, 0.25, 0.75]` → canaux 2, alignement 4, octets de données 8, échantillons
`[16384, −16384, 8192, 24575]`.

Mesuré sur l'appareil branché, application **installée**, fenêtre cachée (2026-12-30) :

| Ce qui est lu | Valeur |
|---|---|
| entrée choisie | `Synthétiseur (OP-1) (2367:0004)` |
| nature de la source | **stéréo** (lue dans le panneau et dans `getSettings()`) |
| capture | 2 canaux, 44 100 Hz, 126 976 trames, 507 948 octets |
| canal gauche | crête −60,5 dBFS · rms −65,7 dBFS |
| canal droit | crête −58,7 dBFS · rms −63,8 dBFS |
| trames où les canaux diffèrent | **98,4 %** (124 916 / 126 976) |

Deux pistes qui diffèrent sur presque toutes les trames, ce n'est pas du mono dupliqué : le chemin
stéréo est réel. Le niveau, lui, reste à −59 dBFS — c'est le silence de la machine, pas la capture.

## Écouter sans réinjecter dans la machine

Écouter l'entrée de l'OP-1 dans la sortie de l'OP-1 ferait une boucle : larsen immédiat. Le bouton
**écouter** vérifie donc où va le son avant de l'ouvrir :

1. la sortie par défaut de Windows, si ce n'est pas la machine → le son y va, rien à changer ;
2. si la sortie par défaut **est** l'OP-1 → le panneau route l'écoute sur une autre sortie
   (`AudioContext.setSinkId`) et écrit laquelle ;
3. si la machine est la **seule** sortie → l'écoute est refusée avec la raison, plutôt que de
   laisser hurler un larsen.

`pickOutput()` est la règle, testée sur quatre cas (défaut normal, défaut = machine, machine seule,
aucune sortie). Mesuré en fenêtre cachée sur GAMMA : après « ouvrir l'entrée » puis « écouter »,
le panneau écrit `le son sort sur « Default - Haut-parleurs (Razer Barracuda X 2.4) »` — le casque,
pas l'appareil. Le microphone par défaut n'est jamais touché.

## Le réglage `USB AUDIO` n'est pas dans le NAND

Piste fermée, et c'est un résultat utile. Le dump de la mémoire de masse
(`PROJETS/OP1/emu/nand.bin`, 528 Mo) se lit très bien — `yaffs` ×500, `tape`, `album`, `TE-BOOT` —
mais il ne contient **aucune** occurrence de `usbtracks`, `op1rsettings`, `gain.usb` ni
`USB AUDIO` ; un seul en-tête SQLite à l'offset `0xa3118`, avec un en-tête incohérent.

Conclusion : ce réglage n'est pas sur le disque visible de la machine. Il n'y a donc rien à lire
par ce chemin, et aucune raison d'y revenir — le seul moyen de le changer reste l'écran de
l'appareil.

## Guetteur d'entrée

Pour savoir **si et quand** l'appareil expose son entrée, sans relancer l'application à l'aveugle :

```bash
OP1_SMOKE=1 OP1_INPUT_WATCH=90 ./node_modules/.bin/electron .
```

Le guetteur ouvre une entrée pour débloquer les libellés, puis relit `enumerateDevices()` chaque
seconde pendant la durée demandée et consigne **chaque changement** de liste avec son horodatage.
Si une entrée au nom de la machine apparaît pendant qu'on change un réglage, elle est datée.

## Ce qui reste

1. Sur l'appareil : `SHIFT + COM` → `USB AUDIO` → `TRACKS FROM` ≠ arrêt, puis débrancher /
   rebrancher l'USB. L'entrée est déjà ouverte et prête côté atelier : elle doit cesser d'être à
   −76 dBFS.
2. Vérifier que le **périphérique de communication en sortie** reste le casque et pas l'OP-1 —
   sinon les visios sont muettes (l'entrée, elle, n'est jamais touchée).
3. Filtrer le bourdonnement du jack si l'USB ne suffit pas : la case existe (coupe-bandes
   50/100/150 Hz), mais elle ne vise que le secteur — mesuré à 0 % ici.
