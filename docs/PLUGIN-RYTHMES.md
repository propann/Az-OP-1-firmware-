# Plugin `rythmes` — 1 488 rythmes prêts à jouer pour l'OP-1

Un **plugin de type *feature*** pour le firmware Hundekraft (canal 3.3.3) : il ajoute un
séquenceur de batterie dans la liste des séquenceurs de la machine. Il ne flashe rien, n'écrit
rien : c'est un fichier `.knl` que l'appareil charge comme ses autres plugins.

**Ce qu'il y a dedans : 62 styles × 24 variations = 1 488 barres écrites, une par touche du
clavier.** Pas deux boucles : une bibliothèque. Le style se choisit au vert, la touche choisit la
barre, le tempo est celui de la machine.

| Où regarder | Quoi |
|---|---|
| ce fichier | le mode d'emploi, les gestes, les preuves, les limites |
| [`docs/RYTHMES-CARTES.md`](RYTHMES-CARTES.md) | **le catalogue** : une carte par style, ses 4 squelettes et ses 6 couleurs |
| [`docs/RYTHMES-GRILLES.md`](RYTHMES-GRILLES.md) | les 1 488 barres telles qu'elles sonnent (sortie du binaire de test) |
| [`docs/CONVENTION-SONS-OP1.md`](CONVENTION-SONS-OP1.md) | les six pads à donner à chaque ligne, kit par kit |
| [`docs/PARTITIONS-SOURCES.md`](PARTITIONS-SOURCES.md) | **d'où viennent les partitions** : ce que la machine contenait (rien de récupérable, mesuré), les sources retenues, la liste de ce qui reste à créer |

## Démarrage : trois gestes

1. **encodeur vert** — choisir le style (l'écran écrit le nom, la barre et le rang : `AMAPIANO A/24  6/62`) ;
2. **une touche du clavier** — jouer la barre (A à X) ;
3. **appui sur le bleu** — tenir la lecture sans garder le doigt.

Le reste (swing, tenue, fills, pads) se règle après, et se garde.

## La bibliothèque : 62 styles, 1 488 barres

| # | Style | BPM | Famille | Ce qui fait le genre |
|---|---|---|---|---|
| 1 | **HOUSE** | 124 | four-on-the-floor | grosse caisse sur chaque temps, shaker en doubles-croches, clap sur 2 et 4 |
| 2 | **TECHNO** | 134 | driving | quatre temps secs, charleston en croches accentué sur les temps, clap 2 et 4 |
| 3 | **HARDTECH** | 150 | hard | grosse caisse martelée, doubles-croches pleines, clap en retour |
| 4 | **MELODIC** | 124 | melodic | quatre temps, charleston clairsemé, tom en fin de phrase |
| 5 | **AFROHOUS** | 122 | afro house | quatre temps avec poussées syncopées, shaker en doubles-croches, conga |
| 6 | **AMAPIANO** | 112 | amapiano | log drum (tom) syncopé, grosse caisse qui respire, shaker, clap discret |
| 7 | **AFROBEAT** | 108 | afrobeats | grosse caisse 3-3-2, congas, clap en retour, shaker |
| 8 | **DRILL** | 142 | uk drill | 808 (tom) en glissade, caisse claire sur le 3, charleston clairsemé |
| 9 | **TRAP** | 140 | trap | 808 (tom), caisse claire sur le 3, charleston en doubles-croches |
| 10 | **PHONK** | 130 | phonk | cowbell (charleston) en croches syncopées, caisse claire sur le 3, 808 |
| 11 | **JERSEY** | 140 | jersey club | grosse caisse syncopée, bed squeak (charleston) en croches, clap 2 et 4 |
| 12 | **BAILE** | 130 | baile funk | tamborzão : grosse caisse syncopée, agogô (charleston) en doubles-croches |
| 13 | **DEMBOW** | 96 | reggaeton | dembow : grosse caisse sur 1 et 3, caisse claire 3-6-11-14, clap en retour |
| 14 | **DANCEHAL** | 100 | dancehall | riddim : grosse caisse 1 et 3, cross-stick 2 et 4, percussions |
| 15 | **DNB** | 174 | drum and bass | two-step : grosse caisse 1 et 3&, caisse claire 2 et 4, charleston en croches |
| 16 | **JUNGLE** | 160 | jungle | break choppé : grosse caisse déplacée, caisse claire 2 et 4 avec fantômes, tom |
| 17 | **UKGAR** | 132 | uk garage | 2-step : grosse caisse 1 et 3&, caisse claire 2 et 4, charleston shuffle (swing) |
| 18 | **BREAK** | 136 | breakbeat | breakbeat funk : grosse caisse déplacée, caisse claire 2 et 4 et fantômes, tom |
| 19 | **BOOMBAP** | 90 | boom bap | boom bap : grosse caisse derrière le temps, caisse claire 2 et 4, charleston shuffle |
| 20 | **DISCO** | 120 | disco | disco : quatre temps, charleston ouvert sur les contretemps, clap 2 et 4, tom |
| 21 | **CHIHOUSE** | 122 | chicago house | quatre temps, shaker en doubles-croches, clap 2 et 4 |
| 22 | **DEEP** | 118 | deep house | quatre temps feutrés, charleston en croches, shaker fantôme, clap 2 et 4 |
| 23 | **TECHH** | 126 | tech house | quatre temps punchy, charleston ouvert sur les contretemps, tom en réponse |
| 24 | **MINIMAL** | 128 | minimal | presque rien : quatre temps, un charleston sur les contretemps, un rim |
| 25 | **ACID** | 130 | acid house | quatre temps, charleston en doubles-croches, clap 2 et 4 |
| 26 | **DETROIT** | 130 | detroit techno | quatre temps, shaker, conga en réponse, clap 2 et 4 |
| 27 | **PHILLY** | 130 | philly club | kick 1 et 3&, tambourin en doubles-croches, clap 2 et 4 |
| 28 | **BALTIMOR** | 130 | baltimore club | kick 1, 2& et 3&, tambourin serré, clap 2 et 4 |
| 29 | **GHETTO** | 145 | ghetto tech | kick syncopé rapide, caisse claire en retour, charleston en doubles |
| 30 | **FOOTWORK** | 160 | footwork | kick rare, caisse claire sur le 3, charleston en rafale, tom fantôme |
| 31 | **UKFUNK** | 130 | uk funky | kick syncopé, caisse claire 2 et 4, conga, charleston en croches |
| 32 | **MOOMBAH** | 108 | moombahton | dembow lent : kick 1 et 3, caisse claire 3-6-11-14, charleston en croches |
| 33 | **GUARACHA** | 130 | guaracha | quatre temps, caisse claire dembow, guacharaca (charleston) syncopée |
| 34 | **AFRODRILL** | 110 | afro drill | caisse claire drill sur le 3, conga afro, kick syncopé, shaker |
| 35 | **NYDRILL** | 145 | ny drill | 808 (tom) en glissade, caisse claire sur le 3, charleston clairsemé |
| 36 | **HYPERPOP** | 160 | hyperpop | kick quatre temps, charleston en doubles serré, clap 2 et 4 |
| 37 | **LOFI** | 85 | lo-fi hip hop | boom bap feutré : kick derrière le temps, caisse claire 2 et 4, charleston shuffle |
| 38 | **TRIPHOP** | 90 | trip hop | half-time : caisse claire sur le 3, charleston en croches, tom fantôme |
| 39 | **BIGBEAT** | 128 | big beat | breakbeat lourd : kick appuyé, caisse claire 2 et 4, tom en levée |
| 40 | **ELECTRO** | 128 | electro | kick 808 syncopé, clap 2 et 4, charleston en doubles |
| 41 | **AMEN** | 170 | breakbeat classique | grille publiée du Amen break : kick 1, 3, 3& et 4, caisse claire 2 et 4, fantômes |
| 42 | **FUNKYDR** | 105 | breakbeat classique | grille publiée de Funky Drummer : kick 1, 3 et 3&, caisse claire 2 et 4, fantômes, hat ouvert |
| 43 | **GO-GO** | 100 | go-go | go-go de Washington : kick 1 et 3, caisse claire 2 et 4 très fantômée, congas |
| 44 | **FUNK44** | 105 | funk | funk 4/4 : kick 1, 2& et 3&, caisse claire 2 et 4, charleston en doubles |
| 45 | **SOUL** | 95 | soul 60s | soul : kick 1 et 3, caisse claire 2 et 4 avec fantômes, tambourin, tom en levée |
| 46 | **CUMBIA** | 95 | cumbia | cumbia : kick 1 et 3, guacharaca (charleston) syncopée, conga, rim |
| 47 | **SALSA** | 180 | salsa | salsa : clave 3-2 (charleston), tumbao (conga), kick 1 et 3 |
| 48 | **MERENGUE** | 140 | merengue | merengue : kick 1 et 3, tambora (conga) en croches, guiro (charleston) en doubles |
| 49 | **SAMBA** | 100 | samba | samba : surdo (kick) 1 et 3, tamborim (charleston) syncopé, agogô |
| 50 | **BOSSA** | 130 | bossa nova | bossa : kick 1 et 3, rim (clap), shaker en doubles, charleston feutré |
| 51 | **SOCA** | 130 | soca | soca : kick 1 et 3, cowbell (charleston) en croches, caisse claire 2 et 4 |
| 52 | **KUDURO** | 130 | kuduro | kuduro : kick 1, 2& et 3&, caisse claire 2 et 4, conga syncopée |
| 53 | **ZOUK** | 120 | zouk | zouk : kick 1 et 3&, caisse claire 2 et 4, conga, charleston en croches |
| 54 | **COUPE** | 125 | coupé-décalé | coupé-décalé : kick syncopé, caisse claire 2 et 4, percussions, charleston |
| 55 | **HARDTEKK** | 165 | hardtek | hardtek : grosse caisse martelée, caisse claire 2 et 4, charleston en doubles |
| 56 | **SCHRANZ** | 150 | schranz | schranz : quatre temps, charleston ouvert, clap 2 et 4, tom |
| 57 | **TRANCE** | 138 | trance | trance : quatre temps, basse offbeat (tom), charleston en doubles, clap 2 et 4 |
| 58 | **RIDDIM** | 140 | dubstep / riddim | riddim : kick 1 et 3&, caisse claire sur le 3, sub (tom), charleston clairsemé |
| 59 | **TRAPEDM** | 150 | trap EDM | trap EDM : kick quatre temps, caisse claire sur le 3, charleston en rafale |
| 60 | **LATINTRAP** | 130 | latin trap | latin trap : kick 1 et 3, caisse claire dembow, 808 (tom), charleston |
| 61 | **AFROSWING** | 105 | afroswing | afroswing : kick syncopé, caisse claire 2 et 4, shaker, conga |
| 62 | **IDM** | 120 | idm / glitch | IDM : kick décalé, caisse claire hors temps, charleston en motif irrégulier |

Les BPM sont des **repères de genre** : le plugin suit le tempo de la machine, il ne l'impose pas.
Un HOUSE à 100 BPM reste un HOUSE, plus lent.

## Les 24 touches : quatre squelettes × six couleurs

| Touches | Ce qu'on obtient |
|---|---|
| **A-F** | squelette 1 et ses six couleurs |
| **G-L** | squelette 2 |
| **M-R** | squelette 3 |
| **S-X** | squelette 4 |

Et, dans chaque groupe, la couleur de la touche :

| Rang | Couche | Ce qu'elle ajoute |
|---|---|---|
| 1re | **sec** | rien : le squelette nu (kick + caisse claire + percussion du style) |
| 2e | **charleston** | le charleston fermé léger du style |
| 3e | **doubles** | le charleston dense |
| 4e | **ouvert** | charleston léger + charleston ouvert |
| 5e | **clap** | charleston léger + clap sur les contretemps |
| 6e | **tom et fill** | charleston léger + clap + un fill de tom sur le dernier temps |

Donc, dans un style, on ne quitte jamais le genre : on change de grosse caisse (A→G→M→S) ou de
couleur (F→L→R→X). Le détail des 62 cartes est dans [`docs/RYTHMES-CARTES.md`](RYTHMES-CARTES.md).

## Lire une barre

16 colonnes = 16 doubles-croches = une mesure de 4/4. `x` frappe, `X` frappe accentuée,
`o` note fantôme, `.` silence. Trois exemples réels, sortis du binaire de test :

```text
HOUSE B                                     DEMBOW A
  kick  |X...x...x...x...|                    kick  |X.......x.......|
  snare |................|                    snare |...x..x....x..x.|
  chat  |xoxoxoxoxoxoxoxo|                    chat  |................|
  ohat  |................|                    ohat  |................|
  clap  |................|                    clap  |................|
  tom   |................|                    tom   |................|
```

`HOUSE B` = la grosse caisse sur les quatre temps, un shaker en doubles-croches. `DEMBOW A` = le
dembow nu : kick sur 1 et 3, la caisse claire en 3-6-11-14, rien d'autre — la base à habiller.

```text
AMAPIANO F                                  BOOMBAP S
  kick  |X...x...x...x...|                    kick  |X......x.....x..|
  snare |................|                    snare |....X.......X.o.|
  chat  |x.oxx.oxx.oxx.ox|                    chat  |................|
  ohat  |................|                    ohat  |................|
  clap  |....X.......X...|                    clap  |................|
  tom   |x..x..x...x.xxxX|                    tom   |..............x.|
```

`AMAPIANO F` = le log drum (tom) en avant, le shaker, le clap, et un fill de tom sur le dernier
temps. `BOOMBAP S` = le squelette 4 : kick derrière le temps, caisse claire 2 et 4 avec un
fantôme juste avant le 4, tom en levée.

## Le geste complet

| Ce qu'on veut | Ce qu'on touche |
|---|---|
| choisir le style | encodeur **vert** : le potentiomètre, un cran = un style |
| sauter 5 styles | **Shift + appui bleu** = +5, **Shift + appui blanc** = -5 |
| choisir la barre | en mode batterie, **une des 24 touches** (A à X) |
| entendre sans tenir la touche | appui sur l'encodeur **bleu** (bascule tenir) |
| régler le pad d'une ligne | encodeur **bleu**, ligne choisie par **Shift + bleu** (1 à 6) |
| repartir d'une disposition connue | appui sur **vert** = STOCK, appui sur **rouge** = PACKED |
| balancer le groove | encodeur **blanc** (swing 0-100 %, appui = 50 %) |
| raccourcir les notes | **Shift + blanc** (tenue 5-100 %) |
| remplir le dernier temps | encodeur **rouge** (fills 0-3, appui = retour à la barre écrite) |

**En mode batterie seulement** : le clavier prend les 24 touches pour choisir les barres. En mode
synthèse il garde ses notes et le séquenceur continue sa barre — le plugin ne vole rien.

Deux détails qui ont coûté cher, écrits ici pour ne pas les « corriger » à tort :

- le crochet `key()` du plugin ne prend **rien**, exprès : il reçoit les codes du KeyHandler
  (`0x27`, `0x0D`, `0x28`…, voir `latch.c` `key_index`) **avant** le player ; consommer là
  empêcherait le player de voir la touche, donc de changer de barre. Le clavier est pris par
  `down()`/`up()`, qui reçoivent l'index de touche 0..23 (`op1_feature_seq.h`) ;
- les 24 touches sont l'index du clavier, pas le numéro de note : `key_down(key 0..23)`.

## Les pads : chaque kit range ses sons où il veut

Un kit de batterie de l'OP-1 remplit **24 pads** (le SDK : `OP1_DRUM_PADS 24`,
`pad + 0x35 + 12 × DRUM_OCT()`). Ce que contient chaque pad dépend du **fichier du kit** : le kit
d'usine place kick 1, snare 3, clap 6, charleston 9, charleston ouvert 11, tom bas 13 ; un kit
communautaire range souvent ses échantillons à la suite depuis le premier pad.

C'est mesuré, pas supposé : **163 kits lus, 3 459 tranches, le son le plus grave au pad 1 dans
35 kits sur 161 seulement** — [`docs/ETUDE-SONS-OP1.md`](ETUDE-SONS-OP1.md). Les 19 kits présents
sur l'appareil sont mesurés à part : [`docs/ETUDE-SONS-MACHINE.md`](ETUDE-SONS-MACHINE.md).

D'où deux réglages, et pas une supposition :

- **vert** (appui) ou **Shift + vert** — disposition `STOCK` (kit d'usine) ;
- **rouge** (appui) ou **Shift + rouge** — disposition `PACKED` (rangé à la suite) ;
- **Shift + bleu** — la ligne à régler (1 à 6), puis **bleu** — son pad, de 1 à 24.

La table des six lignes est sauvegardée avec le son et l'écran écrit la ligne et son pad
(`KICK PAD 11`) : on voit ce qu'on règle. Les valeurs déjà calculées pour les kits de l'appareil
sont dans [`docs/CONVENTION-SONS-OP1.md`](CONVENTION-SONS-OP1.md) et `data/convention-pads.json`.

## L'écran

- **le potentiomètre** : une piste de 62 crans sous les réglages, un cran long tous les 7 (les
  familles), l'aiguille rouge sur le style courant — on voit sa position dans la bibliothèque ;
- le style, la barre et le nombre de touches : `AMAPIANO A/24`, et le rang du style `6/62` ;
- les trois réglages : `SWING 50 GATE 70 FILL 0` ;
- la ligne qu'on règle et son pad : `KICK PAD 11` ;
- la grille des 16 pas, le pas courant en rouge ;
- les deux batteurs du SVG : kick à gauche sur 1 et 3, caisse claire à droite sur 2 et 4.

## Sauvegarde

Par mode (synthèse, batterie) : style, barre, swing, tenue, fills, tenir, la ligne réglée et les
six pads. Format v3 (14 entiers) dans la table SQLite `rythmes` ; les sauvegardes v1 et v2 sont
relues. Un style ou une barre hors bornes est refusé au chargement, pas rabattu en silence.

## Ce qui est prouvé, et comment

| Preuve | Commande | Résultat |
|---|---|---|
| grille, bornes, accents, pads, potentiomètre | `./build.sh test` | **29 886 contrôles, 0 échec** |
| 62 styles × 24 barres non vides et distinctes | inclus | oui, 1 488 |
| kick sur le temps 1 dans les 1 488 barres | inclus | oui |
| masque → ligne → masque | inclus | identique |
| swing : pas pairs intacts, 50 % = 6 ticks, 100 % = 12 | inclus | oui |
| fills déterministes, dernier pas tenu | inclus | oui |
| une touche = une barre, rien hors 0..23 | inclus | oui |
| syntaxe contre les en-têtes du SDK | `./build.sh check` | **0 erreur, 0 avertissement** |
| description des styles ↔ `rythmes_bars.h` | `python tools/op1rhythms.py --check` | aucune dérive |
| 16 tests du générateur | `make test-plugin` | OK |
| `.knl` contre un lien `bfin-elf-ld` | `tools/verify_knl.py` (DELTA) | identique octet pour octet, 2 bases |
| `.knl` relu par l'atelier | `validateKnl` | `ok`, 0 erreur |

Compteurs du binaire de test : **1 488 barres, 26 845 notes** (frappes et fantômes).

## Le `.knl` : construit et vérifié le 2026-12-30

Chaîne `bfin-elf` (binutils 2.42 + gcc 13.3.0, recette `docs/TOOLCHAIN.md`) construite sur
**DELTA**, dans `/opt/bfin-elf` ; le plugin y est copié dans
`/root/op1/hundekraft-3.3.3-src/ext/kennel/synth_sdk/plugins/rythmes`.

    cd /root/op1/hundekraft-3.3.3-src/ext/kennel
    PATH=/opt/bfin-elf/bin:$PATH python3 tools/kennel/pack.py synth_sdk/plugins/rythmes -o /root/rythmes.knl

| Mesure | Valeur |
|---|---|
| fichier | **47 336 octets** |
| SHA-256 | `980f7295aef8b4538274c97349085c64b78b93dcb08ca64c3054bf3a6b254237` |
| sections | `.text 5 452`, `.rodata 36 888` (les 1 488 barres), `.data 72`, `.bss 624` |
| image chargée | **42 412 octets**, 265 relocations, 10 imports |
| en-tête | `KNPL` v1, api 1, sorte `feature`, `type rythmes`, **à l'offset 1 400** |
| CRC32 de l'image (`KNPL`) | `0xC009E6BA` |
| CRC-32 du fichier (celui de `BEGIN`) | `0xC83AA83C` |
| entrée / écran | `0x1584` / `0x1604` dans l'image |
| lien `ld` à `0x0299F000` | 42 412 octets identiques, entrée `0x029A0584` |
| lien `ld` à `0x02A40000` | 42 412 octets identiques, entrée `0x02A41584` |

Deux pièges à retenir, tous deux mesurés sur ce fichier :

- **Le SVG d'écran est en tête.** Le fichier commence par `<?xml` ; l'en-tête de 144 octets vient
  après (aligné sur 4). Un `struct.unpack` sur les 8 premiers octets lit `<?xm` et déclare le
  magic faux. C'est `kn_load.c` (`header_offset`) qui a raison, et l'atelier l'imite.
- **Les 4 premiers octets ne disent pas le format.** `detectPluginKind` classe ce `.knl` en
  `op1r-xml` ; seule la recherche de l'en-tête `KNPL` après le SVG dit la vérité
  (`headerOffset` + `parseKnlHeader`).

Le test du SDK (`tools/kennel/test_plugin_format.py`) empaquette **tous** les plugins ; pour un
seul, `tools/verify_knl.py` du dépôt reprend `pack.compile_plugin` + `pack.link_relocatable` +
`reloc.relocate` et compare au lien `bfin-elf-ld` aux deux bases :

    PATH=/opt/bfin-elf/bin:$PATH python3 tools/verify_knl.py \
        --sdk /root/op1/hundekraft-3.3.3-src/ext/kennel/synth_sdk \
        --out /root/rythmes.knl \
        /root/op1/hundekraft-3.3.3-src/ext/kennel/synth_sdk/plugins/rythmes

Deux constructions du même dossier donnent le **même SHA-256** : le `.knl` se reconstruit depuis
les sources. Le fichier construit pour GAMMA vit **hors dépôt** :
`PROJETS/OP1/build/rythmes.knl`.

## Ce qui reste, dans l'ordre

1. **Charger sur la machine** : le loader lit `/yaffs2/plugins` et `/yaffs2/content` — des chemins
   **YAFFS internes gérés par l'updater**, pas des dossiers à créer sur le volume du mode disque
   (`F:`, qui porte `album`, `drum`, `synth`, `tape`). Le guide du SDK le dit explicitement :
   « internal YAFFS paths managed by the updater, not folders to create on the ordinary disk-mode
   volume ». Le chemin d'installation est donc l'update SysEx (`devupd`), qui prend
   `plugins/<fichier>.knl` : la page **Your plugins** de l'atelier Hundekraft
   (`hundekraft.github.io/op1-workshop`) envoie le fichier, l'appareil redémarre et le charge.
   Le **transport `devupd` de ce dépôt est écrit et testé hors matériel**
   (`src/studio/devupd.ts`, [`docs/INSTALLATION-SYSEX.md`](INSTALLATION-SYSEX.md)) ; il reste à le
   brancher sur le port MIDI de l'interface — l'atelier ne l'envoie donc pas encore. L'identité du
   fichier pour `BEGIN` est sa taille, **47 336 octets**, et son CRC-32 de fichier
   **`0xC83AA83C`** (à ne pas confondre avec le CRC de l'en-tête `KNPL`, `0xC009E6BA`).
   Ensuite seulement la vérification sur l'appareil : le nom apparaît dans les séquenceurs, chaque
   touche change de barre, le swing s'entend, l'écran montre `A/24`, le potentiomètre, les deux
   batteurs et la grille. **Aucune de ces choses n'est prouvée aujourd'hui**, et l'installation est
   une action de l'opérateur, pas de l'agent.
2. **Juger à l'oreille, style par style** : les barres suivent les règles mesurables du genre
   (kick sur le temps 1, contretemps accentués, densité, swing), mais une grille n'est pas un
   disque. Si un style sonne faux, c'est **une cellule** à corriger dans
   `tools/op1rhythms.py` (`kicks`, `snares`, `percs`, `chats`, `ohat`, `clap`), puis
   `--write` : les 24 barres du style suivent.
3. **Écouter ce que le kit fait des pads** : la disposition dépend du kit ; un kit remanié
   déplacera les frappes (voir `docs/CONVENTION-SONS-OP1.md`).
