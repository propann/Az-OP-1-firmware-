# Partitions rythmiques : ce qui existe, ce qu'on a récupéré, ce qui reste à créer

> État au 2026-12-30. Ce fichier est la **carte des sources** du séquenceur `rythmes` : d'où vient
> chaque barre, ce que la machine contenait vraiment, et la liste de ce qui n'est pas encore écrit.

## 1. La recherche, mesurée (pas supposée)

| Cherché | Où | Commande | Résultat |
|---|---|---|---|
| fichiers MIDI | tout `PROJETS/` | `find . -iname '*.mid'` | **0** |
| fichiers MIDI | `Téléchargements` | `find . -iname '*.mid'` | **0** |
| motifs textuels | `PROJETS/` | `grep -rl '\|x...x...x...x...\|'` | **2 fichiers**, les nôtres (`docs/PLUGIN-RYTHMES.md`, `docs/RYTHMES-GRILLES.md`) |
| presets OP-1 | `patches/` | `find . -iname '*.aif'` | **1 074** fichiers AIFF — des **sons** (`type: sampler` ou `type: drum`), aucun champ de séquence |
| séquenceurs du SDK | `ext/kennel/synth_sdk/plugins/{euclid,dots,oracle,peal}` | `wc -l` | **23, 25, 22, 17 lignes** : chacun ne fait qu'enregistrer son type, aucune table de motif |
| partitions communautaires | `docs/catalogue/` | — | **351 entrées** de plugins (`.knl`, `.op1p`, `.opmod`) : des moteurs, pas des rythmes |

**Conclusion honnête : la machine ne contient aucune partition rythmique récupérable.** Les kits de
batterie sont des sons (163 kits de bibliothèque, 19 sur l'appareil, mesurés dans
`docs/ETUDE-SONS-OP1.md` et `docs/ETUDE-SONS-MACHINE.md`), pas des motifs. Le SDK ne transporte pas
de banque de patterns. Il n'y a rien à extraire de plus : le reste doit être **écrit**, et c'est ce
que fait `tools/op1rhythms.py`.

## 2. Les sources réellement utilisées

| Source | Ce qu'on en tire | Statut |
|---|---|---|
| **veille 2026** (BPM et pratiques des genres) | la première vague : amapiano 108-116, afrobeats ~114, afro house 118-126, drill 138-152, hard techno 148-165, jersey club 135-155, phonk ~130, reggaeton/dembow 90-100, DnB 174, jungle 160, UK garage 132 | écrit, testé |
| **conventions de genre** (grilles de batterie documentées : kick sur le temps 1, contretemps accentués, densité, swing) | les 40 styles écrits à la main dans `tools/op1rhythms.py` | écrit, testé |
| **grilles publiées de breaks** | `AMEN` et `FUNKYDR`, transcrits en 16 pas depuis des grilles publiées (Club 174 pour l'Amen, Drum Faster pour Funky Drummer) | écrit — **source unique, à confirmer à l'oreille** |
| **nos propres mesures** | la convention des six pads par kit (`docs/CONVENTION-SONS-OP1.md`) : c'est ce qui décide *où* tombent les frappes | mesuré sur 163 + 19 kits |

Ce qui n'est **pas** une source : les web-recherches de grilles sont des transcriptions
communautaires, pas des relevés sur bande. Un style écrit « d'après la grille publiée » peut se
tromper d'un pas ; c'est dit ici, et c'est l'oreille qui tranche.

## 3. Comment une partition devient une barre jouable

Une barre = **16 pas** (doubles-croches, 4/4) × **6 pistes** : kick, caisse claire, charleston
fermé, charleston ouvert, clap, tom. `x` frappe, `X` accent, `o` fantôme, `.` silence.

Un style = **4 squelettes** (kick + caisse claire + percussion identitaire) et **6 couches** :

| Couche | Ajout |
|---|---|
| sec | le squelette nu |
| charleston | le charleston fermé léger du style |
| doubles | le charleston dense |
| ouvert | charleston léger + charleston ouvert |
| clap | charleston léger + clap sur les contretemps |
| tom et fill | charleston léger + clap + fill de tom sur le dernier temps |

24 touches = 4 squelettes × 6 couches. Ajouter un style = écrire 13 lignes dans
`tools/op1rhythms.py` (`kicks`, `snares`, `percs`, `chats`, `ohat`, `clap`), puis `--write` :
24 barres jouables, sans toucher au C.

## 4. Ce qui est écrit aujourd'hui : 42 styles, 1 008 barres

| Vague | Styles | Barres |
|---|---|---|
| 1 — la veille 2026 | HOUSE, TECHNO, HARDTECH, MELODIC, AFROHOUS, AMAPIANO, AFROBEAT, DRILL, TRAP, PHONK, JERSEY, BAILE, DEMBOW, DANCEHAL, DNB, JUNGLE, UKGAR, BREAK, BOOMBAP, DISCO | 480 |
| 2 — les maisons et les clubs | CHIHOUSE, DEEP, TECHH, MINIMAL, ACID, DETROIT, PHILLY, BALTIMOR, GHETTO, FOOTWORK, UKFUNK, MOOMBAH, GUARACHA, AFRODRILL, NYDRILL, HYPERPOP, LOFI, TRIPHOP, BIGBEAT, ELECTRO | 480 |
| 3 — les breaks documentés | AMEN, FUNKYDR | 48 |

Détail de chaque style : `docs/RYTHMES-CARTES.md`. Les 1 008 barres telles qu'elles sonnent :
`docs/RYTHMES-GRILLES.md`. Total mesuré par le binaire de test : **1 008 barres, 17 701 notes**
(frappes et fantômes).

## 5. La liste de ce qui reste à créer

Rien de tout ça n'existe encore : c'est le carnet de commandes, dans l'ordre où ça sert.

### 5.1 Mètres qui ne rentrent pas dans la grille actuelle (bloqués par le code, pas par la musique)

| À créer | Pourquoi ça bloque | Ce qu'il faudrait |
|---|---|---|
| valse 3/4, mazurka | 16 pas = 4/4 | une longueur de barre par style (12 pas) |
| afro-cubain 6/8, bembe | triolets, pas doubles-croches | un mode ternaire (12 pas de triolet) |
| shuffle profond (75 %), swing jazz | le swing du plugin est un retard fixe par pas | un swing par style, pas un réglage global |
| patterns de 2 mesures (breaks, Amen complet) | une barre = 16 pas | une longueur de 32 pas, ou deux barres liées |

### 5.2 Styles à écrire (même modèle, aucune ligne de C à toucher)

| Priorité | Styles | Pourquoi |
|---|---|---|
| haute | GO-GO, FUNK44, SOUL, SECOND LINE | la base du sampling hip-hop ; gros manque à côté de BOOMBAP |
| haute | CUMBIA, SALSA, MERENGUE, SAMBA, BOSSA | l'Amérique latine au-delà du dembow |
| haute | SOCA, KUDURO, ZOUK, COUPÉ-DÉCALÉ | afro-caribéen dansant, très demandé en club |
| moyenne | HARDTEKK, SCHRANZ, TEKNO FR, EURODANCE | la nuit européenne, au-delà de HARDTECH |
| moyenne | TRANCE (basse offbeat en tom), HAPPY HARDCORE, BREAKCORE | tempos hauts, autre vocabulaire de hats |
| moyenne | RIDDIM 140, TRAP-EDM, DRIFT PHONK, BRAZILIAN PHONK | les dérivés de TRAP et PHONK déjà là |
| moyenne | LATIN TRAP, REGGAETON-DRILL, AFROSWING, ALTÉ | les fusions actuelles |
| basse | IDM / GLITCH, AMBIENT PERCUSSIF | utile pour la texture, hors dancefloor |
| basse | TRIBAL / TECNO-INDÍGENA | percussions en boucle, proche de AFROBEAT |

### 5.3 Breaks à transcrire (il faut une grille vérifiée avant d'écrire)

`THINK`, `APACHE`, `HOT PANTS`, `IMPEACH THE PRESIDENT`, `SIDEWINDER`, `ASHLEY'S ROACHCLIP`,
`GET UP GET INTO IT`, `HIHACHE`, `SHACK UP`, `SYNCOPATED SHEILA`.

Règle : **deux sources concordantes** ou un relevé à l'oreille avant de publier un break sous son
nom. `AMEN` et `FUNKYDR` sont en place avec une seule source et le disent.

## 6. Vérifier ce fichier

```bash
python tools/op1rhythms.py --check          # la description et le .h sont d'accord
python tools/op1rhythms.py --cards docs/RYTHMES-CARTES.md
python -m unittest tools/test_op1rhythms.py # 11 tests : 42 styles, 24 barres, accents, bornes
cd plugins/rythmes && ./build.sh test       # 20 258 contrôles sur la grille C
```
