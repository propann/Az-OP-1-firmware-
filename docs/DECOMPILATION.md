# Décompilation du firmware OP-1 original — méthode et état

Ce document décrit comment le dépôt passe d'un `.op1` fourni par son
propriétaire à un désassemblage complet et à un pseudo-C navigable, ce qui est
**prouvé**, ce qui est **inféré**, et ce qui reste hors d'atteinte.

Aucun binaire Teenage Engineering n'est versionné. Les outils produisent leurs
sorties dans un dossier de travail ignoré par Git (`firmware/`, `corpus/`).

## 1. Chaîne d'outils

| Étape | Outil | Rôle |
|---|---|---|
| Conteneur | `tools/op1lab.py` | CRC32 + LZMA + TAR, extraction stricte |
| Régions | `tools/op1dis.py regions` | blocs LDR → images plates par région mémoire |
| Décodage | `bfin-elf-objdump` (binutils, cible `bfin-elf`) | décodeur Blackfin de référence |
| Fonctions | `tools/op1dis.py all` | descente récursive, carte des fonctions, couverture |
| L1 chiffrée | `tools/op1l1.py` | reconstruction avec provenance, à partir d'une version en clair |
| Pseudo-C | `tools/op1dec.py` | levée des instructions vers un C syntaxiquement valide |

Le décodeur Blackfin n'est pas réécrit : `bfin-elf-objdump` est la référence
`PROUVÉ` pour la longueur et la sémantique textuelle de chaque instruction. Ce
que le dépôt ajoute, c'est ce que binutils ne fait pas : reconstruire les
fonctions depuis des points d'entrée, classer chaque octet, et rendre la
couverture mesurable.

Installation de la chaîne : `native/build-bfin-toolchain.sh` (binutils 2.42 +
GCC 13.3.0, cible `bfin-elf`). L'outil accepte aussi `--objdump` ou
`BFIN_OBJDUMP` pour réutiliser une chaîne déjà construite.

## 2. Ce que contient réellement `OP1_vdk.ldr`

Mesuré sur R246 (`op1_246.op1`, payload CRC32 `CC08445C`) :

| Région | Base | Écrit par le LDR | Contenu |
|---|---|---|---|
| `sdram` | `0x01000000` | ~2 Mio de blocs + remplissages | application principale |
| `async2` | `0x02000000` | quelques blocs | données / tables |
| `l1_data` | `0xFF800000` | ~40 Kio | données et blocs chiffrés |
| `l1_code` | `0xFFA00000` | 49 076 o | image L1 (code des moteurs) |

Deux pièges de `objdump` faussent un désassemblage naïf et sont traités par
`tools/op1dis.py` :

1. les instructions multi-émises de 6 ou 8 octets sont imprimées sur une ligne
   suivie d'une **ligne de continuation sans mnémonique** ; ignorer cette ligne
   désynchronise tout le flux ;
2. `objdump` élide les blocs de zéros par `...` ; il faut `-z` pour obtenir
   chaque octet.

Preuve de non-régression : `tools/test_op1dis.py` vérifie qu'aucune
instruction n'a de texte vide et que les adresses se succèdent exactement.

## 3. La zone L1 est chiffrée en XTEA — et récupérable

Dans `OP1_vdk.ldr`, les blocs portant `BFLAG_CALLBACK` sont chiffrés : 45 blocs
au total, dont l'image L1 de 49 076 octets à `0xFFA00000`.

Géométrie mesurée : par groupes de **24 octets**, les **8 premiers** sont
chiffrés, les **16 suivants** sont en clair. La clé XTEA (128 bits) vit dans
l'OTP du Blackfin page `0xD0` : elle n'est pas disponible sans dump matériel,
et ce dépôt ne la cherche pas.

Preuve de la géométrie (reproductible) : l'entropie par position modulo 24
tombe à ~6,0–6,8 bits sur les positions 8–23 (code) et monte à ~7,9 bits sur
les positions 0–7 (chiffré). Une inversion XTEA n'est donc pas nécessaire pour
lire les deux tiers de l'image.

Les firmwares **R243 et R245 stockent la même image L1 en clair** (bloc
`0x0006`, 49 076 octets). C'est la base de la reconstruction :

- `tools/op1l1.py` reprend la tête de chaque groupe dans la version en clair et
  conserve la queue de la cible ;
- un groupe est **confirmé** quand sa queue est identique à celle de la
  référence : la probabilité que la tête le soit aussi a été mesurée sur le
  couple R245/R243 en clair, soit **93,4 %** (698/747) ;
- un groupe **non confirmé** (queue modifiée entre versions) est signalé : sa
  tête est une inférence, et `--strict` la met à zéro au lieu de l'inventer.

La copie produite n'est **pas flashable** : le drapeau `BFLAG_CALLBACK` est
retiré pour que l'outil de désassemblage la traite comme du code ordinaire.
Elle sert à l'étude, jamais à un OP-1.

## 4. Reconstruction des fonctions

La carte des fonctions est construite par descente récursive depuis des
graines justifiées :

- le point d'entrée du bloc `FINAL` ;
- tous les prologues `LINK` (`00 E8 imm16`, immédiat en mots) des régions de
  code ;
- les symboles locaux fournis par l'opérateur (`--symbols`, format
  `{"0xADDR": "nom"}`) — jamais versionnés ;
- les cibles des `CALL` et des sauts rencontrés.

Chaque fonction est bornée par la graine suivante : sans cette borne, un
dispatcher qui saute dans le corps d'une autre fonction absorberait des
mégaoctets et fausserait la carte (constaté, puis corrigé).

## 5. Classification des octets

Chaque octet d'une région de code reçoit une catégorie, et le total doit
correspondre exactement à la taille de la région :

| Catégorie | Signification | Niveau |
|---|---|---|
| `function_bytes` | décodé par descente depuis une graine | `PROUVÉ` (atteignable) |
| `fragment_bytes` | binutils décode, mais aucune entrée prouvée | `OBSERVÉ` |
| `undecodable_bytes` | donnée ou alignement refusé par binutils | — |
| `zero_bytes` | remplissage à zéro écrit par un bloc `FILL` | — |
| `unwritten_bytes` | jamais écrit par le LDR | — |

Les fragments sont désassemblés eux aussi : le fichier `disassembly.S` couvre
donc **tout octet que binutils reconnaît comme instruction**, et le rapport
distingue sans ambiguïté ce qui est rattaché à une fonction de ce qui ne l'est
pas. Un octet n'est jamais silencieusement transformé en NOP.

## 6. Pseudo-C

`tools/op1dec.py` relève les expressions instruction par instruction
(registres R0–R7, P0–P5, A0/A1, accumulateurs, pointeurs mémoire, paires
`Rx.L`/`Rx.H`, appels, sauts conditionnels, cadres `LINK`/`UNLINK`) et écrit un
C syntaxiquement valide. Deux règles :

- une instruction non relevée devient un **commentaire fidèle** et compte dans
  le taux de couverture (`decompile.json`) ;
- rien n'est inventé : pas de sémantique DSP inventée, pas de valeur de retour
  devinée.

Le fichier produit se vérifie avec `gcc -fsyntax-only` (le préambule définit
`uint32_t`, `uintptr_t` et les macros `IO8/IO16/IO32`).

## 7. Reproduire

```bash
native/build-bfin-toolchain.sh                  # une fois : binutils + GCC bfin-elf

# 1. copie d'étude avec la zone L1 reconstruite (référence R245 en clair)
python3 tools/op1l1.py reconstruct firmware/op1_246/OP1_vdk.ldr \
    --reference firmware/op1_245/OP1_vdk.ldr \
    -o firmware/etude/OP1_vdk_r246_l1.ldr

# 2. carte des fonctions, désassemblage complet, couverture
python3 tools/op1dis.py all firmware/etude/OP1_vdk_r246_l1.ldr \
    -o firmware/etude/decomp --symbols symbols-locaux.json

# 3. pseudo-C
python3 tools/op1dec.py firmware/etude/decomp
```

Sorties : `regions.json`, `functions.json`, `disassembly.S`,
`instructions.txt`, `coverage.json`, `decompile.json`, `decompiled/page_*.c`.

## 8. Résultats mesurés sur R246 (OP1_vdk.ldr)

Recette : reconstruction L1 depuis R245, puis `op1dis all` avec des symboles
locaux, puis `op1dec`. Aucune donnée de firmware n'est versionnée.

| Mesure | Valeur |
|---|---|
| fonctions reconstruites | **7 660** |
| instructions désassemblées | **675 009** |
| octets couverts par une fonction | 1 798 942 |
| arrêts sur instruction refusée par binutils | **73** |
| conflits de longueur entre fenêtres de décodage | 345 (0,05 %) |
| trous de décodage linéaire | 64 |

Répartition des octets des régions de code :

| Région | Fonctions | Fragments | Indécodable | Zéro |
|---|---|---|---|---|
| `l1_code` (49 076 o) | 24 888 | 21 554 | **4** | 2 630 |
| `sdram` (14,7 Mo) | 1 774 054 | 464 374 | 134 628 | 12 306 804 |
| `async2` (8,4 Mo) | 0 | 514 | 3 468 | 8 274 806 |

La zone L1 passe donc de « un tiers chiffré, donc indécodable » à **4 octets
non décodés** après reconstruction — le reste est du code que binutils
reconnaît, attribué (fonction) ou non (fragment).

Reconstruction L1 mesurée :

| Mesure | Valeur |
|---|---|
| blocs `BFLAG_CALLBACK` | 45 |
| octets chiffrés | 79 872 (3 328 groupes de 24 o) |
| groupes confirmés (queue identique à R245) | 3 056 (**91,8 %**) |
| groupes non confirmés | 272 (2 176 octets), dont 157 dans l'image de code L1 |
| fiabilité mesurée « queue identique ⇒ tête identique » | **93,4 %** (698/747 sur R245/R243) |

Pseudo-C :

| Mesure | Valeur |
|---|---|
| unités traitées (fonctions + fragments) | 48 606 |
| instructions traitées | 843 539 |
| instructions levées | 595 928 (**70,7 %**) |
| instructions annotées (sans équivalent C, mais comprises) | 216 046 |
| couverture levée + annotée | **96,3 %** |
| fichiers produits | 37 (`page_*.c`, 35 Mo) |
| vérification | `gcc -fsyntax-only` : **0 erreur** sur les 37 fichiers |

Les 3,7 % restants sont des formes DSP réelles (`A1 = A1 + R0.H * R1.H`,
saturations vidéo) : elles restent en commentaire, jamais inventées.

## 9. Limites assumées

- La clé XTEA n'est pas recherchée : la tête des groupes L1 est **inférée**
  (93,4 % de réussite mesurée) et les groupes non confirmés restent signalés.
- Les fonctions atteintes uniquement par un pointeur calculé restent des
  fragments : c'est mesuré, pas masqué.
- Le pseudo-C n'est pas recompilable en firmware : c'est une vue d'étude.
- Aucun test ne prétend qu'un firmware démarre. Voir `EMULATION_STATUS.md`.
